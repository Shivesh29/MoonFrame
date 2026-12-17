import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  resolveGeminiApiKey,
  runStructuredGemini,
} from "@/lib/gemini-client";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type {
  DetectedMusicInfo,
  ReferenceClipFilter,
  ReferenceMatchMode,
  ReferencePlaylistData,
} from "@/lib/types";
import {
  extractYouTubeVideoId,
  fetchYouTubeVideosByIds,
  refreshGoogleAccessToken,
  resolveYouTubeApiKey,
  searchYouTubeVideos,
  unsealSession,
  YT_SESSION_COOKIE,
  type YouTubeAuth,
} from "@/lib/youtube";

const PLAYLIST_CURATION_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: [
    "playlistTitle",
    "playlistDescription",
    "searchQueries",
    "inferredTopic",
  ],
  properties: {
    playlistTitle: {
      type: "string",
      description:
        "Curated playlist title (e.g. 'Neon Rain // Synth Violin AMV References').",
    },
    playlistDescription: {
      type: "string",
      description:
        "1-2 sentence curation note explaining the direction of this playlist.",
    },
    searchQueries: {
      type: "array",
      minItems: 2,
      maxItems: 2,
      description:
        "Exactly 2 clean YouTube search queries to discover matching creative videos or Shorts.",
      items: { type: "string" },
    },
    inferredTopic: {
      type: "string",
      description:
        "A concise 1-sentence creative concept summarizing the vibe/topic for release packaging.",
    },
  },
};

const MUSIC_CURATION_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: [
    "playlistTitle",
    "playlistDescription",
    "searchQueries",
    "inferredTopic",
    "detectedMusic",
  ],
  properties: {
    ...(PLAYLIST_CURATION_SCHEMA.properties as Record<string, unknown>),
    detectedMusic: {
      type: "object",
      additionalProperties: false,
      required: ["songTitle", "artist", "genreAndMood", "confidence"],
      properties: {
        songTitle: {
          type: "string",
          description:
            "Recognized song title playing in the video, or 'Original / Uncredited Track' if unknown.",
        },
        artist: {
          type: "string",
          description:
            "Artist or composer name if known, or 'Independent / Unknown' if uncredited.",
        },
        genreAndMood: {
          type: "string",
          description:
            "Concise musical style, instrumentation, tempo feel, and mood (e.g. 'Dreamy synth-pop, ~120 BPM, melancholic').",
        },
        confidence: {
          type: "string",
          enum: ["identified", "vibe_inferred"],
        },
      },
    },
  },
};

const PLAYLIST_SYSTEM_INSTRUCTION = `You are a Creative Director & Reference Curator at an AI film and music studio.
Given a creative topic/description and/or a reference YouTube video's metadata, craft:
1. A sharp Reference Playlist Title and 1-2 sentence Moodboard Note.
2. Exactly 2 distinct, high-signal YouTube search queries that will return authentic visual, music, AMV, or short-film references matching the aesthetic, pacing, and mood (avoid spam keywords).
3. A crisp 1-sentence inferredTopic summarizing the creative concept.`;

const MUSIC_SYSTEM_INSTRUCTION = `You are a Music Supervisor & Reference Curator at an AI film and music studio.
Listen closely to the audio/soundtrack in the provided YouTube video (and inspect its title/description clues):
1. Identify the exact songTitle and artist playing in the video if recognizable (set confidence="identified"). If the audio is original or unidentifiable, set songTitle="Original / Uncredited Track", artist="Independent / Unknown", confidence="vibe_inferred", and describe the exact genre, instrumentation, tempo, and mood in genreAndMood.
2. Craft a playlistTitle and 1-2 sentence playlistDescription focused on that music / soundscape.
3. Generate EXACTLY 2 targeted YouTube search queries to find other edits, AMVs, Shorts, or videos featuring this same song (or matching musical genre/soundtrack vibe if the track is uncredited).
4. Write a concise 1-sentence inferredTopic capturing both the music vibe and visual style.`;

export async function POST(req: Request) {
  const ip = getClientIp(req.headers);
  const rate = checkRateLimit(`ref-playlist:${ip}`, 12, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Reference playlist rate limit reached. Try again in ${rate.retryAfterSeconds}s.`,
      },
      { status: 429 },
    );
  }

  const geminiKey = resolveGeminiApiKey(req);
  if (!geminiKey) {
    return NextResponse.json(
      { error: "Missing Gemini API key.", code: "MISSING_API_KEY" },
      { status: 401 },
    );
  }

  const youtubeKey =
    req.headers.get("x-youtube-api-key")?.trim() || resolveYouTubeApiKey();

  let oauthAccessToken: string | null = null;
  if (!youtubeKey) {
    const cookieStore = await cookies();
    const rawSession = cookieStore.get(YT_SESSION_COOKIE)?.value;
    const parsedSession = rawSession ? unsealSession(rawSession) : null;
    if (parsedSession?.accessToken) {
      const refreshed = await refreshGoogleAccessToken(parsedSession);
      oauthAccessToken = refreshed.accessToken;
    }
  }

  if (!youtubeKey && !oauthAccessToken) {
    return NextResponse.json(
      {
        error:
          "Connect your Google/YouTube account (or add YOUTUBE_API_KEY in .env.local) to fetch live matching videos & Shorts.",
        code: "MISSING_YOUTUBE_KEY",
      },
      { status: 503 },
    );
  }

  const ytAuth: YouTubeAuth = {
    apiKey: youtubeKey,
    accessToken: oauthAccessToken,
  };

  let body: {
    topic?: string;
    referenceUrl?: string;
    clipFilter?: ReferenceClipFilter;
    matchMode?: ReferenceMatchMode;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const topic = body.topic?.trim() ?? "";
  const referenceUrl = body.referenceUrl?.trim() ?? "";
  const clipFilter: ReferenceClipFilter =
    body.clipFilter === "shorts" || body.clipFilter === "videos"
      ? body.clipFilter
      : "all";
  const matchMode: ReferenceMatchMode =
    body.matchMode === "music" ? "music" : "topic";

  if (!topic && !referenceUrl) {
    return NextResponse.json(
      { error: "Provide a topic/description or paste a YouTube video/Short URL." },
      { status: 400 },
    );
  }

  let seedVideo:
    | Awaited<ReturnType<typeof fetchYouTubeVideosByIds>>[number]
    | null = null;

  if (referenceUrl) {
    const seedId = extractYouTubeVideoId(referenceUrl);
    if (!seedId) {
      return NextResponse.json(
        {
          error:
            "Could not parse a valid YouTube video or Short URL. Try a link like https://youtube.com/watch?v=... or https://youtube.com/shorts/...",
        },
        { status: 400 },
      );
    }

    try {
      const fetched = await fetchYouTubeVideosByIds([seedId], ytAuth);
      seedVideo = fetched[0] ?? null;
      if (!seedVideo) {
        return NextResponse.json(
          { error: "That YouTube video was not found or is private." },
          { status: 404 },
        );
      }
    } catch (err: unknown) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Failed to read reference video from YouTube.",
        },
        { status: 502 },
      );
    }
  }

  const promptParts: string[] = [];
  if (topic) {
    promptParts.push(`Studio Topic / Vibe: ${topic}`);
  }
  if (seedVideo) {
    promptParts.push(
      `Reference Video Metadata ("More Like This"):\n- Title: ${seedVideo.title}\n- Channel: ${seedVideo.channelTitle}\n- Duration: ${seedVideo.durationLabel} (${seedVideo.isShort ? "YouTube Short" : "Standard Video"})\n- Tags: ${seedVideo.tags.slice(0, 12).join(", ") || "none"}\n- Description excerpt: ${seedVideo.description.slice(0, 700)}`,
    );
  }
  promptParts.push(
    `Target Format Filter: ${
      clipFilter === "shorts"
        ? "YouTube Shorts (vertical / under 60s)"
        : clipFilter === "videos"
          ? "Full YouTube Videos (1-15 min)"
          : "Mix of YouTube Videos & Shorts"
    }`,
  );

  const textPrompt = promptParts.join("\n\n");

  try {
    let curatedData: {
      playlistTitle: string;
      playlistDescription: string;
      searchQueries: string[];
      inferredTopic: string;
      detectedMusic?: DetectedMusicInfo | null;
    };

    if (matchMode === "music" && seedVideo) {
      const canonicalWatchUrl = `https://www.youtube.com/watch?v=${seedVideo.videoId}`;
      try {
        const musicResult = await runStructuredGemini<{
          playlistTitle: string;
          playlistDescription: string;
          searchQueries: string[];
          inferredTopic: string;
          detectedMusic: DetectedMusicInfo;
        }>({
          apiKey: geminiKey,
          systemInstruction: MUSIC_SYSTEM_INSTRUCTION,
          input: [
            {
              type: "text",
              text: `Analyze the music playing in this YouTube video and curate a playlist of videos/Shorts with the same track or matching sound.\n\n${textPrompt}`,
            },
            {
              type: "video",
              uri: canonicalWatchUrl,
            },
          ],
          schema: MUSIC_CURATION_SCHEMA,
        });
        curatedData = musicResult.data;
      } catch {
        // Fallback to metadata-only music curation if direct YouTube URI isn't accessible
        const fallbackResult = await runStructuredGemini<{
          playlistTitle: string;
          playlistDescription: string;
          searchQueries: string[];
          inferredTopic: string;
          detectedMusic: DetectedMusicInfo;
        }>({
          apiKey: geminiKey,
          systemInstruction: MUSIC_SYSTEM_INSTRUCTION,
          input: `Infer the song/artist or musical vibe from this video's metadata and curate matching YouTube references:\n\n${textPrompt}`,
          schema: MUSIC_CURATION_SCHEMA,
        });
        curatedData = fallbackResult.data;
      }
    } else {
      const topicResult = await runStructuredGemini<{
        playlistTitle: string;
        playlistDescription: string;
        searchQueries: string[];
        inferredTopic: string;
      }>({
        apiKey: geminiKey,
        systemInstruction: PLAYLIST_SYSTEM_INSTRUCTION,
        input: textPrompt,
        schema: PLAYLIST_CURATION_SCHEMA,
      });
      curatedData = topicResult.data;
    }

    const queries = curatedData.searchQueries.slice(0, 2);
    const idBatches = await Promise.all(
      queries.map((q) => searchYouTubeVideos(q, clipFilter, ytAuth, 6)),
    );

    const uniqueIds: string[] = [];
    const seen = new Set<string>(seedVideo ? [seedVideo.videoId] : []);
    for (const batch of idBatches) {
      for (const id of batch) {
        if (!seen.has(id)) {
          seen.add(id);
          uniqueIds.push(id);
        }
      }
    }

    const enriched = await fetchYouTubeVideosByIds(
      uniqueIds.slice(0, 12),
      ytAuth,
    );

    const filtered = enriched.filter((item) => {
      if (clipFilter === "shorts") return item.durationSeconds <= 65;
      if (clipFilter === "videos") return item.durationSeconds > 60;
      return true;
    });

    const items = (filtered.length > 0 ? filtered : enriched)
      .slice(0, 8)
      .map((item) => ({
        videoId: item.videoId,
        title: item.title,
        channelTitle: item.channelTitle,
        thumbnailUrl: item.thumbnailUrl,
        publishedAt: item.publishedAt,
        durationLabel: item.durationLabel,
        durationSeconds: item.durationSeconds,
        isShort: item.isShort,
        viewCount: item.viewCount,
        url: item.url,
      }));

    const response: ReferencePlaylistData = {
      playlistTitle: curatedData.playlistTitle,
      playlistDescription: curatedData.playlistDescription,
      searchQueries: queries,
      inferredTopic: curatedData.inferredTopic,
      matchMode,
      detectedMusic: curatedData.detectedMusic ?? null,
      seedVideo: seedVideo
        ? {
            videoId: seedVideo.videoId,
            title: seedVideo.title,
            channelTitle: seedVideo.channelTitle,
            thumbnailUrl: seedVideo.thumbnailUrl,
            publishedAt: seedVideo.publishedAt,
            durationLabel: seedVideo.durationLabel,
            durationSeconds: seedVideo.durationSeconds,
            isShort: seedVideo.isShort,
            viewCount: seedVideo.viewCount,
            url: seedVideo.url,
          }
        : null,
      items,
    };

    return NextResponse.json(response);
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to build reference playlist.",
      },
      { status: 502 },
    );
  }
}
