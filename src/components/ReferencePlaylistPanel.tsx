"use client";

import {
  AlertTriangle,
  Check,
  CheckSquare,
  ExternalLink,
  ListVideo,
  Loader2,
  LogOut,
  Music,
  Play,
  Square,
} from "lucide-react";
import { useState } from "react";
import type { ReferencePlaylistData } from "@/lib/types";
import { CopyButton } from "./CopyButton";

export interface YouTubeSessionState {
  oauthConfigured: boolean;
  youtubeApiConfigured: boolean;
  connected: boolean;
  channelId: string | null;
  channelTitle: string | null;
  userName: string | null;
  avatarUrl: string | null;
}

interface ReferencePlaylistPanelProps {
  playlist: ReferencePlaylistData | null;
  isLoading: boolean;
  error: string | null;
  ytSession: YouTubeSessionState;
  customYoutubeKey: string;
  onSaveCustomYoutubeKey: (key: string) => void;
  onRetrySearch: () => void;
  onDisconnectYouTube: () => void;
  readOnly?: boolean;
}

function formatViews(views: number): string {
  if (!views) return "";
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1_000) return `${Math.round(views / 1_000)}K views`;
  return `${views} views`;
}

export function ReferencePlaylistPanel({
  playlist,
  isLoading,
  error,
  ytSession,
  customYoutubeKey,
  onSaveCustomYoutubeKey,
  onRetrySearch,
  onDisconnectYouTube,
  readOnly = false,
}: ReferencePlaylistPanelProps) {
  const [deselectedIds, setDeselectedIds] = useState<Set<string>>(new Set());
  const [privacyStatus, setPrivacyStatus] = useState<
    "unlisted" | "private" | "public"
  >("unlisted");
  const [savingToYouTube, setSavingToYouTube] = useState(false);
  const [savedResult, setSavedResult] = useState<{
    playlistUrl: string;
    addedCount: number;
    privacyStatus: string;
  } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [ytKeyDraft, setYtKeyDraft] = useState(customYoutubeKey);

  const items = playlist?.items ?? [];
  const selectedIds = items
    .map((item) => item.videoId)
    .filter((id) => !deselectedIds.has(id));
  const instantPlaylistUrl =
    selectedIds.length > 0
      ? `https://www.youtube.com/watch_videos?video_ids=${selectedIds.join(",")}`
      : "";

  function toggleVideo(videoId: string) {
    setDeselectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(videoId)) {
        next.delete(videoId);
      } else {
        next.add(videoId);
      }
      return next;
    });
  }

  async function handleSavePlaylist() {
    if (!playlist || selectedIds.length === 0) return;
    setSaveError(null);
    setSavedResult(null);
    setSavingToYouTube(true);

    try {
      const res = await fetch("/api/youtube/playlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: playlist.playlistTitle,
          description: playlist.playlistDescription,
          privacyStatus,
          videoIds: selectedIds,
        }),
      });
      const data = (await res.json()) as {
        playlistUrl?: string;
        addedCount?: number;
        privacyStatus?: string;
        error?: string;
      };
      if (!res.ok || !data.playlistUrl) {
        setSaveError(data.error || "Could not create YouTube playlist.");
      } else {
        setSavedResult({
          playlistUrl: data.playlistUrl,
          addedCount: data.addedCount ?? selectedIds.length,
          privacyStatus: data.privacyStatus ?? privacyStatus,
        });
      }
    } catch {
      setSaveError("Network error while saving playlist to YouTube.");
    } finally {
      setSavingToYouTube(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-900/70">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-500 dark:text-zinc-400" />
        <p className="mt-3 text-sm font-medium text-zinc-900 dark:text-white">
          Finding matching YouTube videos and Shorts...
        </p>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Building your playlist now.
        </p>
      </div>
    );
  }

  if (error) {
    const needsYoutubeKey =
      error.toLowerCase().includes("youtube data api") ||
      error.toLowerCase().includes("youtube_api_key");
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-900/60 dark:bg-amber-950/20">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
              YouTube search needs a YouTube Data API key
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              {error}
            </p>
            {needsYoutubeKey && !readOnly && (
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="password"
                  value={ytKeyDraft}
                  onChange={(e) => setYtKeyDraft(e.target.value)}
                  placeholder="Paste YouTube Data API v3 key (AIza...)"
                  className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSaveCustomYoutubeKey(ytKeyDraft.trim());
                    setTimeout(onRetrySearch, 50);
                  }}
                  className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  Save Key &amp; Retry
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!playlist) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900/70">
        <ListVideo className="mx-auto h-6 w-6 text-zinc-400" />
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          No playlist generated yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Playlist Action Header */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/70">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Curated Playlist ({selectedIds.length} selected)
              </span>
              {ytSession.connected && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  <Check className="h-3 w-3" />
                  <span>
                    {ytSession.channelTitle || ytSession.userName || "Connected"}
                  </span>
                </span>
              )}
            </div>
            <h3 className="mt-1 text-base font-semibold text-zinc-900 dark:text-white">
              {playlist.playlistTitle}
            </h3>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              {playlist.playlistDescription}
            </p>
          </div>

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-2">
              {instantPlaylistUrl && (
                <a
                  href={instantPlaylistUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Open Playlist on YouTube ({selectedIds.length})</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}

              {ytSession.connected ? (
                <>
                  <select
                    value={privacyStatus}
                    onChange={(e) =>
                      setPrivacyStatus(
                        e.target.value as "unlisted" | "private" | "public",
                      )
                    }
                    className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-800 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
                    aria-label="Playlist visibility"
                  >
                    <option value="unlisted">Unlisted</option>
                    <option value="private">Private</option>
                    <option value="public">Public</option>
                  </select>

                  <button
                    type="button"
                    disabled={savingToYouTube || selectedIds.length === 0}
                    onClick={handleSavePlaylist}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                  >
                    {savingToYouTube ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <ListVideo className="h-3.5 w-3.5" />
                        <span>Save to Channel</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onDisconnectYouTube}
                    title="Disconnect YouTube account"
                    className="rounded-xl border border-zinc-200 p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : ytSession.oauthConfigured ? (
                <a
                  href="/api/auth/google"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <span>Connect Google to Save</span>
                </a>
              ) : null}
            </div>
          )}
        </div>

        {instantPlaylistUrl && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Playlist URL:
            </span>
            <a
              href={instantPlaylistUrl}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 flex-1 truncate font-mono text-xs text-zinc-800 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-950 dark:text-zinc-200 dark:decoration-zinc-700 dark:hover:text-white"
            >
              {instantPlaylistUrl}
            </a>
            <CopyButton text={instantPlaylistUrl} label="Copy Link" />
          </div>
        )}

        {savedResult && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
            <span>
              Saved <strong>{savedResult.addedCount}</strong> videos into a{" "}
              <strong>{savedResult.privacyStatus}</strong> playlist on your
              channel.
            </span>
            <a
              href={savedResult.playlistUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-2"
            >
              <span>Open Saved Playlist</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}

        {saveError && (
          <p className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
            {saveError}
          </p>
        )}
      </section>

      {/* Seed Video ("More Like This") if pasted */}
      {playlist.seedVideo && (
        <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={playlist.seedVideo.thumbnailUrl}
                alt={playlist.seedVideo.title}
                className="h-12 w-20 rounded-lg object-cover"
              />
              <div>
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {playlist.matchMode === "music"
                    ? "Matched by music from"
                    : "Matching videos similar to"}
                </span>
                <p className="line-clamp-1 text-xs font-semibold text-zinc-900 dark:text-white">
                  {playlist.seedVideo.title}
                </p>
                <p className="text-[11px] text-zinc-500">
                  {playlist.seedVideo.channelTitle} •{" "}
                  {playlist.seedVideo.durationLabel}
                </p>
              </div>
            </div>
            <a
              href={playlist.seedVideo.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              <span>Open source</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          {playlist.detectedMusic && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
              <Music className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
              <span className="font-semibold text-zinc-900 dark:text-white">
                {playlist.detectedMusic.songTitle}
              </span>
              <span className="text-zinc-500">by</span>
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {playlist.detectedMusic.artist}
              </span>
              <span className="text-zinc-400">•</span>
              <span className="text-zinc-600 dark:text-zinc-400">
                {playlist.detectedMusic.genreAndMood}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Matched Videos & Shorts Grid */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900/70">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            No matching videos found for that filter. Try switching to
            &ldquo;Videos &amp; Shorts&rdquo; or broadening the topic.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {items.map((item) => {
            const checked = !deselectedIds.has(item.videoId);
            const viewsLabel = formatViews(item.viewCount);
            return (
              <div
                key={item.videoId}
                className={`group flex flex-col overflow-hidden rounded-xl border transition ${
                  checked
                    ? "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/70"
                    : "border-zinc-200/70 bg-zinc-100/60 opacity-55 dark:border-zinc-800/60 dark:bg-zinc-900/30"
                }`}
              >
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="relative aspect-video w-full overflow-hidden bg-zinc-900"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute right-2 bottom-2 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white">
                    {item.isShort
                      ? `Short • ${item.durationLabel}`
                      : item.durationLabel}
                  </span>
                </a>

                <div className="flex flex-1 items-start justify-between gap-2.5 p-3.5">
                  <div className="min-w-0 flex-1">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="line-clamp-2 text-xs font-semibold leading-snug text-zinc-900 hover:underline dark:text-zinc-100"
                    >
                      {item.title}
                    </a>
                    <p className="mt-1 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      {item.channelTitle}
                      {viewsLabel ? ` • ${viewsLabel}` : ""}
                    </p>
                  </div>

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => toggleVideo(item.videoId)}
                      className="mt-0.5 shrink-0 text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                      title={
                        checked
                          ? "Exclude from playlist"
                          : "Include in playlist"
                      }
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-zinc-900 dark:text-zinc-100" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
