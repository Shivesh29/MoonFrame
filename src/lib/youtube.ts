import crypto from "node:crypto";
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

export interface YouTubeAuth {
  apiKey?: string | null;
  accessToken?: string | null;
}

export async function fetchYouTubeVideosByIds(
  ids: string[],
  auth: YouTubeAuth,
): Promise<
  Array<ReferenceVideoItem & { description: string; tags: string[] }>
> {
  if (ids.length === 0) return [];
  const params = new URLSearchParams({
    part: "snippet,contentDetails,statistics",
    id: ids.slice(0, 25).join(","),
  });
  const headers: Record<string, string> = {};
  if (auth.apiKey) {
    params.set("key", auth.apiKey);
  } else if (auth.accessToken) {
    headers.Authorization = `Bearer ${auth.accessToken}`;
  }

  const res = await fetch(`${YOUTUBE_API_BASE}/videos?${params.toString()}`, {
    headers,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`YouTube videos.list failed (${res.status}): ${errText.slice(0, 240)}`);
  }

  const data = (await res.json()) as { items?: YouTubeVideoApiItem[] };
  return (data.items ?? []).map(mapVideoItem);
}

export async function searchYouTubeVideos(
  query: string,
  clipFilter: ReferenceClipFilter,
  auth: YouTubeAuth,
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
  });

  if (clipFilter === "shorts") {
    params.set("videoDuration", "short");
  } else if (clipFilter === "videos") {
    params.set("videoDuration", "medium");
  }

  const headers: Record<string, string> = {};
  if (auth.apiKey) {
    params.set("key", auth.apiKey);
  } else if (auth.accessToken) {
    headers.Authorization = `Bearer ${auth.accessToken}`;
  }

  const res = await fetch(`${YOUTUBE_API_BASE}/search?${params.toString()}`, {
    headers,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`YouTube search.list failed (${res.status}): ${errText.slice(0, 240)}`);
  }

  const data = (await res.json()) as {
    items?: Array<{ id?: { videoId?: string } }>;
  };

  return (data.items ?? [])
    .map((item) => item.id?.videoId)
    .filter((id): id is string => Boolean(id));
}

// --- Lightweight Signed Cookie Session for Google OAuth ---

export const YT_SESSION_COOKIE = "moonframe_yt_session";
export const YT_OAUTH_STATE_COOKIE = "moonframe_yt_oauth_state";

export interface YouTubeOAuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  channelId?: string;
  channelTitle?: string;
  userName?: string;
  avatarUrl?: string;
}

export function isOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

function getEncryptionKey(): Buffer {
  const secret =
    process.env.OAUTH_SESSION_SECRET?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    "moonframe-dev-fallback-secret-change-in-prod";
  return crypto.createHash("sha256").update(secret).digest();
}

export function sealSession(session: YouTubeOAuthSession): string {
  const iv = crypto.randomBytes(12);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const json = JSON.stringify(session);
  const encrypted = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function unsealSession(token: string): YouTubeOAuthSession | null {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 28) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return JSON.parse(decrypted.toString("utf8")) as YouTubeOAuthSession;
  } catch {
    return null;
  }
}

export async function refreshGoogleAccessToken(
  session: YouTubeOAuthSession,
): Promise<YouTubeOAuthSession> {
  if (Date.now() < session.expiresAt - 60_000) {
    return session;
  }

  if (!session.refreshToken) {
    return session;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return session;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: session.refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    return session;
  }

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) return session;

  return {
    ...session,
    accessToken: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
}
