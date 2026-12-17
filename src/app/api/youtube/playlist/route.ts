import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  refreshGoogleAccessToken,
  sealSession,
  unsealSession,
  YT_SESSION_COOKIE,
} from "@/lib/youtube";

interface SavePlaylistBody {
  title?: string;
  description?: string;
  privacyStatus?: "unlisted" | "private" | "public";
  videoIds?: string[];
}

export async function POST(req: Request) {
  const ip = getClientIp(req.headers);
  const rate = checkRateLimit(`yt-playlist:${ip}`, 8, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rate.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  const cookieStore = await cookies();
  const raw = cookieStore.get(YT_SESSION_COOKIE)?.value;
  const parsedSession = raw ? unsealSession(raw) : null;

  if (!parsedSession?.accessToken) {
    return NextResponse.json(
      {
        error: "Connect your Google / YouTube account first to save playlists.",
        code: "YOUTUBE_NOT_CONNECTED",
      },
      { status: 401 },
    );
  }

  let body: SavePlaylistBody;
  try {
    body = (await req.json()) as SavePlaylistBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const title = (body.title?.trim() || "MoonFrame Reference Playlist").slice(
    0,
    140,
  );
  const description = (body.description?.trim() || "").slice(0, 4500);
  const privacyStatus =
    body.privacyStatus === "private" || body.privacyStatus === "public"
      ? body.privacyStatus
      : "unlisted";
  const videoIds = (body.videoIds ?? [])
    .filter((id) => /^[a-zA-Z0-9_-]{11}$/.test(id))
    .slice(0, 15);

  if (videoIds.length === 0) {
    return NextResponse.json(
      { error: "Select at least one video to save to your YouTube playlist." },
      { status: 400 },
    );
  }

  const session = await refreshGoogleAccessToken(parsedSession);

  try {
    // 1. Create the playlist on the connected YouTube channel
    const createRes = await fetch(
      "https://www.googleapis.com/youtube/v3/playlists?part=snippet,status",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          snippet: {
            title,
            description,
          },
          status: {
            privacyStatus,
          },
        }),
      },
    );

    if (!createRes.ok) {
      const errText = await createRes.text();
      return NextResponse.json(
        {
          error: `YouTube rejected playlist creation (${createRes.status}): ${errText.slice(0, 240)}`,
        },
        { status: createRes.status === 401 ? 401 : 502 },
      );
    }

    const created = (await createRes.json()) as { id: string };
    const playlistId = created.id;

    // 2. Insert items sequentially to avoid YouTube 409 conflict errors
    let addedCount = 0;
    let failedCount = 0;

    for (const videoId of videoIds) {
      const itemRes = await fetch(
        "https://www.googleapis.com/youtube/v3/playlistItems?part=snippet",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            snippet: {
              playlistId,
              resourceId: {
                kind: "youtube#video",
                videoId,
              },
            },
          }),
        },
      );

      if (itemRes.ok) {
        addedCount += 1;
      } else {
        failedCount += 1;
      }
    }

    const res = NextResponse.json({
      playlistId,
      playlistUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
      addedCount,
      failedCount,
      privacyStatus,
    });

    const isHttps =
      new URL(req.url).protocol === "https:" ||
      req.headers.get("x-forwarded-proto") === "https";

    if (session.accessToken !== parsedSession.accessToken) {
      res.cookies.set(YT_SESSION_COOKIE, sealSession(session), {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return res;
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to save playlist to YouTube.",
      },
      { status: 502 },
    );
  }
}
