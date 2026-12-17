import type { ReferenceClipFilter, ReferenceVideoItem } from "./types";

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com"
    ) {
      const v = url.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

      const parts = url.pathname.split("/").filter(Boolean);
      if (
        (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") &&
        parts[1] &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[1])
      ) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function parseIsoDurationSeconds(iso: string): number {
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatDurationLabel(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds < 0) return "0:00";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

interface YouTubeVideoApiItem {
  id: string;
  snippet?: {
    title?: string;
    description?: string;
    channelTitle?: string;
    publishedAt?: string;
    tags?: string[];
    thumbnails?: {
      maxres?: { url: string };
      high?: { url: string };
      medium?: { url: string };
      default?: { url: string };
    };
  };
  contentDetails?: {
    duration?: string;
  };
  statistics?: {
    viewCount?: string;
  };
}

function mapVideoItem(raw: YouTubeVideoApiItem): ReferenceVideoItem & {
  description: string;
  tags: string[];
} {
  const durationSeconds = parseIsoDurationSeconds(
    raw.contentDetails?.duration ?? "",
  );
  const isShort = durationSeconds > 0 && durationSeconds <= 62;
  const thumbs = raw.snippet?.thumbnails;
  const thumbnailUrl =
    thumbs?.high?.url ||
    thumbs?.medium?.url ||
    thumbs?.maxres?.url ||
    thumbs?.default?.url ||
    `https://i.ytimg.com/vi/${raw.id}/hqdefault.jpg`;

  return {
    videoId: raw.id,
    title: raw.snippet?.title ?? "Untitled Video",
    channelTitle: raw.snippet?.channelTitle ?? "YouTube Creator",
    thumbnailUrl,
    publishedAt: raw.snippet?.publishedAt ?? "",
    durationLabel: formatDurationLabel(durationSeconds),
    durationSeconds,
    isShort,
    viewCount: Number(raw.statistics?.viewCount ?? 0),
    url: isShort
      ? `https://www.youtube.com/shorts/${raw.id}`
      : `https://www.youtube.com/watch?v=${raw.id}`,
    description: raw.snippet?.description ?? "",
    tags: raw.snippet?.tags ?? [],
  };
}

export function resolveYouTubeApiKey(): string | null {
  return (
    process.env.YOUTUBE_API_KEY?.trim() ||
    process.env.GOOGLE_YOUTUBE_API_KEY?.trim() ||
    null
  );
}

export async function fetchYouTubeVideosByIds(
  ids: string[],
  apiKey: string,
): Promise<
  Array<ReferenceVideoItem & { description: string; tags: string[] }>
> {
  if (ids.length === 0) return [];
  const params = new URLSearchParams({
    part: "snippet,contentDetails,statistics",
    id: ids.slice(0, 25).join(","),
    key: apiKey,
  });

  const res = await fetch(`${YOUTUBE_API_BASE}/videos?${params.toString()}`);
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `YouTube videos.list failed (${res.status}): ${errText.slice(0, 240)}`,
    );
  }

  const data = (await res.json()) as { items?: YouTubeVideoApiItem[] };
  return (data.items ?? []).map(mapVideoItem);
}

export async function searchYouTubeVideos(
  query: string,
  clipFilter: ReferenceClipFilter,
  apiKey: string,
  maxResults = 8,
): Promise<string[]> {
  const effectiveQuery =
    clipFilter === "shorts" && !query.toLowerCase().includes("#shorts")
      ? `${query} #shorts`
      : query;

  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    maxResults: String(maxResults),
    q: effectiveQuery,
    safeSearch: "moderate",
    key: apiKey,
  });

  if (clipFilter === "shorts") {
    params.set("videoDuration", "short");
  } else if (clipFilter === "videos") {
    params.set("videoDuration", "medium");
  }

  const res = await fetch(`${YOUTUBE_API_BASE}/search?${params.toString()}`);
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `YouTube search.list failed (${res.status}): ${errText.slice(0, 240)}`,
    );
  }

  const data = (await res.json()) as {
    items?: Array<{ id?: { videoId?: string } }>;
  };

  return (data.items ?? [])
    .map((item) => item.id?.videoId)
    .filter((id): id is string => Boolean(id));
}
