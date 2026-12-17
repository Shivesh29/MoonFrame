"use client";

import { AlertCircle, Clock, KeyRound, PlayCircle } from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ApiKeyModal } from "@/components/ApiKeyModal";
import { BriefForm, type BriefValues } from "@/components/BriefForm";
import { HistoryDrawer } from "@/components/HistoryDrawer";
import type { YouTubeSessionState } from "@/components/ReferencePlaylistPanel";
import { ReleaseKitView } from "@/components/ReleaseKitView";
import { ThemeToggle } from "@/components/ThemeToggle";
import { FORMAT_OPTIONS, type StudioPreset } from "@/lib/studio-presets";
import type {
  GenerateResponseBody,
  HistoryEntry,
  ReferencePlaylistData,
  ReleaseKit,
} from "@/lib/types";

const STORAGE_KEY_HISTORY = "moonframe_history_v1";
const STORAGE_KEY_API = "moonframe_gemini_key_v1";
const STORAGE_KEY_YT_API = "moonframe_youtube_key_v1";
const STORAGE_EVENT = "moonframe-storage";

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function getApiKeySnapshot(): string {
  return localStorage.getItem(STORAGE_KEY_API) ?? "";
}

function getYoutubeKeySnapshot(): string {
  return localStorage.getItem(STORAGE_KEY_YT_API) ?? "";
}

function getHistorySnapshot(): string {
  return localStorage.getItem(STORAGE_KEY_HISTORY) ?? "[]";
}

function getEmptyStringSnapshot(): string {
  return "";
}

function getEmptyArraySnapshot(): string {
  return "[]";
}

const DEFAULT_BRIEF: BriefValues = {
  mode: "topic",
  matchMode: "topic",
  format: "anime_mv",
  tone: "cinematic",
  topic: "",
  referenceUrl: "",
  clipFilter: "all",
  context: "",
  credits: "",
  duration: "",
};

const DEFAULT_YT_SESSION: YouTubeSessionState = {
  oauthConfigured: false,
  youtubeApiConfigured: false,
  connected: false,
  channelId: null,
  channelTitle: null,
  userName: null,
  avatarUrl: null,
};

export default function HomePage() {
  const [brief, setBrief] = useState<BriefValues>(DEFAULT_BRIEF);
  const [kit, setKit] = useState<ReleaseKit | null>(null);
  const [referencePlaylist, setReferencePlaylist] =
    useState<ReferencePlaylistData | null>(null);
  const [activeFormatLabel, setActiveFormatLabel] =
    useState("Anime Music Video");
  const [interactionId, setInteractionId] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlaylistLoading, setIsPlaylistLoading] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playlistError, setPlaylistError] = useState<string | null>(null);
  const [authBanner, setAuthBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [serverKeyConfigured, setServerKeyConfigured] = useState(true);
  const [ytSession, setYtSession] =
    useState<YouTubeSessionState>(DEFAULT_YT_SESSION);

  const apiKey = useSyncExternalStore(
    subscribeStorage,
    getApiKeySnapshot,
    getEmptyStringSnapshot,
  );
  const customYoutubeKey = useSyncExternalStore(
    subscribeStorage,
    getYoutubeKeySnapshot,
    getEmptyStringSnapshot,
  );

  const [apiModalOpen, setApiModalOpen] = useState(false);

  const rawHistory = useSyncExternalStore(
    subscribeStorage,
    getHistorySnapshot,
    getEmptyArraySnapshot,
  );
  const history = useMemo<HistoryEntry[]>(() => {
    try {
      const parsed = JSON.parse(rawHistory) as HistoryEntry[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [rawHistory]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ytConnected = params.get("yt_connected");
    const ytErr = params.get("yt_error");
    if (ytConnected === "1") {
      queueMicrotask(() => {
        setAuthBanner({
          type: "success",
          message:
            "YouTube account connected. You can now save playlists directly to your channel.",
        });
      });
      window.history.replaceState({}, "", "/");
    } else if (ytErr) {
      queueMicrotask(() => {
        setAuthBanner({
          type: "error",
          message:
            ytErr === "oauth_not_configured"
              ? "Google OAuth is not configured on the server yet."
              : `Google sign-in returned: ${ytErr}`,
        });
      });
      window.history.replaceState({}, "", "/");
    }

    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { serverKeyConfigured?: boolean }) => {
        if (typeof data.serverKeyConfigured === "boolean") {
          setServerKeyConfigured(data.serverKeyConfigured);
        }
      })
      .catch(() => {});

    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data: YouTubeSessionState) => {
        if (typeof data.oauthConfigured === "boolean") {
          setYtSession(data);
        }
      })
      .catch(() => {});
  }, []);

  function persistHistory(next: HistoryEntry[]) {
    try {
      localStorage.setItem(
        STORAGE_KEY_HISTORY,
        JSON.stringify(next.slice(0, 20)),
      );
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // ignore storage quota errors
    }
  }

  function saveApiKey(nextKey: string) {
    try {
      if (nextKey) {
        localStorage.setItem(STORAGE_KEY_API, nextKey);
      } else {
        localStorage.removeItem(STORAGE_KEY_API);
      }
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // ignore
    }
  }

  function saveCustomYoutubeKey(nextKey: string) {
    try {
      if (nextKey) {
        localStorage.setItem(STORAGE_KEY_YT_API, nextKey);
      } else {
        localStorage.removeItem(STORAGE_KEY_YT_API);
      }
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // ignore
    }
  }

  async function fetchReferencePlaylist(
    topicOverride?: string,
    ytKeyOverride?: string,
  ): Promise<ReferencePlaylistData | null> {
    setIsPlaylistLoading(true);
    setPlaylistError(null);
    const ytKey = ytKeyOverride ?? customYoutubeKey;

    try {
      const res = await fetch("/api/reference-playlist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { "x-gemini-api-key": apiKey } : {}),
          ...(ytKey ? { "x-youtube-api-key": ytKey } : {}),
        },
        body: JSON.stringify({
          topic:
            brief.mode === "topic"
              ? (topicOverride ?? brief.topic).trim()
              : "",
          referenceUrl:
            brief.mode === "link" ? brief.referenceUrl.trim() : "",
          clipFilter: brief.clipFilter,
          matchMode: brief.mode === "link" ? brief.matchMode : "topic",
        }),
      });
      const data = (await res.json()) as Partial<ReferencePlaylistData> & {
        error?: string;
      };
      if (!res.ok || !data.items) {
        setPlaylistError(data.error || "Could not curate reference playlist.");
        return null;
      }
      const full = data as ReferencePlaylistData;
      setReferencePlaylist(full);
      return full;
    } catch {
      setPlaylistError("Network error connecting to /api/reference-playlist.");
      return null;
    } finally {
      setIsPlaylistLoading(false);
    }
  }

  async function fetchReleaseKit(
    topicToUse: string,
    refinement?: string,
  ): Promise<{
    kit: ReleaseKit;
    interactionId: string | null;
  } | null> {
    const isRefineCall = Boolean(refinement && interactionId);
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { "x-gemini-api-key": apiKey } : {}),
      },
      body: JSON.stringify({
        format: brief.format,
        tone: brief.tone,
        topic: topicToUse,
        context: brief.context,
        credits: brief.credits,
        duration: brief.duration,
        ...(isRefineCall
          ? {
              refinement,
              previousInteractionId: interactionId,
            }
          : {}),
      }),
    });

    const data = (await res.json()) as Partial<GenerateResponseBody> & {
      error?: string;
      code?: string;
    };

    if (!res.ok || !data.kit) {
      if (data.code === "MISSING_API_KEY") {
        setApiModalOpen(true);
      }
      setError(data.error || "Could not generate release kit.");
      return null;
    }

    return {
      kit: data.kit,
      interactionId: data.interactionId ?? null,
    };
  }

  async function runStudioGeneration(refinement?: string) {
    setError(null);
    const isRefineCall = Boolean(refinement && interactionId);

    if (isRefineCall) {
      setIsRefining(true);
      try {
        const result = await fetchReleaseKit(
          brief.topic.trim() ||
            referencePlaylist?.inferredTopic ||
            "Studio Release",
          refinement,
        );
        if (result) {
          setKit(result.kit);
          setInteractionId(result.interactionId);
        }
      } catch {
        setError("Network error refining release kit.");
      } finally {
        setIsRefining(false);
      }
      return;
    }

    setIsGenerating(true);
    setPlaylistError(null);

    const formatLabel =
      FORMAT_OPTIONS.find((f) => f.value === brief.format)?.label ??
      brief.format;
    setActiveFormatLabel(formatLabel);

    try {
      let effectiveTopic = brief.mode === "topic" ? brief.topic.trim() : "";
      let nextPlaylist: ReferencePlaylistData | null = null;

      if (brief.mode === "link" && brief.referenceUrl.trim()) {
        nextPlaylist = await fetchReferencePlaylist("");
        effectiveTopic =
          nextPlaylist?.inferredTopic ||
          nextPlaylist?.seedVideo?.title ||
          "Creative reference inspired release";
      }

      const [playlistOutcome, kitOutcome] = await Promise.all([
        nextPlaylist
          ? Promise.resolve(nextPlaylist)
          : fetchReferencePlaylist(effectiveTopic),
        fetchReleaseKit(effectiveTopic),
      ]);

      if (kitOutcome) {
        setKit(kitOutcome.kit);
        setInteractionId(kitOutcome.interactionId);
      }

      if (kitOutcome || playlistOutcome) {
        const entry: HistoryEntry = {
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          format: brief.format,
          tone: brief.tone,
          topic: effectiveTopic,
          referenceUrl: brief.mode === "link" ? brief.referenceUrl : "",
          clipFilter: brief.clipFilter,
          matchMode: brief.mode === "link" ? brief.matchMode : "topic",
          interactionId: kitOutcome?.interactionId ?? "",
          kit:
            kitOutcome?.kit ??
            ({
              projectWorkingTitle:
                playlistOutcome?.playlistTitle ?? "Reference Playlist",
              logline: playlistOutcome?.playlistDescription ?? "",
              titles: [],
              youtubeDescription: "",
              chapters: [],
              pinnedComment: "",
              hashtags: [],
              seoTags: [],
              distribution: {
                discordAnnouncement: "",
                shortsAndReelsCaption: "",
                xLaunchPost: "",
              },
            } satisfies ReleaseKit),
          referencePlaylist: playlistOutcome,
        };
        setActiveHistoryId(entry.id);
        persistHistory([entry, ...history]);
      }
    } catch {
      setError("Network error running generation.");
    } finally {
      setIsGenerating(false);
    }
  }

  function handleApplyPreset(preset: StudioPreset) {
    setBrief((prev) => ({
      ...prev,
      mode: "topic",
      format: preset.format,
      tone: preset.tone,
      topic: preset.topic,
      context: preset.context,
      credits: preset.credits,
      duration: preset.duration,
    }));
    setError(null);
  }

  function handleSelectHistory(entry: HistoryEntry) {
    const formatLabel =
      FORMAT_OPTIONS.find((f) => f.value === entry.format)?.label ??
      entry.format;
    setBrief((prev) => ({
      ...prev,
      mode: entry.referenceUrl ? "link" : "topic",
      format: entry.format,
      tone: entry.tone,
      topic: entry.topic,
      referenceUrl: entry.referenceUrl ?? "",
      clipFilter: entry.clipFilter ?? "all",
      matchMode: entry.matchMode ?? "topic",
    }));
    setKit(entry.kit.titles.length > 0 ? entry.kit : null);
    setReferencePlaylist(entry.referencePlaylist ?? null);
    setActiveFormatLabel(formatLabel);
    setInteractionId(entry.interactionId || null);
    setActiveHistoryId(entry.id);
    setError(null);
    setPlaylistError(null);
  }

  async function handleDisconnectYouTube() {
    await fetch("/api/auth/logout", { method: "POST" });
    setYtSession((prev) => ({
      ...prev,
      connected: false,
      channelId: null,
      channelTitle: null,
      userName: null,
      avatarUrl: null,
    }));
  }

  const keyReady = serverKeyConfigured || Boolean(apiKey);
  const hasWorkspaceResult =
    Boolean(kit) ||
    Boolean(referencePlaylist) ||
    isPlaylistLoading ||
    Boolean(playlistError);

  return (
    <div className="min-h-screen">
      {/* Clean Top Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-base font-bold tracking-tight text-zinc-900 dark:text-white">
              MoonFrame
            </h1>
            <span className="hidden text-xs text-zinc-500 sm:inline">
              YouTube Playlist &amp; Release Generator
            </span>
          </div>

          <div className="flex items-center gap-2">
            {ytSession.connected ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                <PlayCircle className="h-3.5 w-3.5 text-red-600 dark:text-red-500" />
                <span className="hidden sm:inline">
                  {ytSession.channelTitle || ytSession.userName || "YouTube"}
                </span>
              </span>
            ) : ytSession.oauthConfigured ? (
              <a
                href="/api/auth/google"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <PlayCircle className="h-3.5 w-3.5 text-red-600 dark:text-red-500" />
                <span className="hidden sm:inline">Connect YouTube</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>History</span>
              {history.length > 0 && (
                <span className="font-mono text-[11px] text-zinc-400">
                  ({history.length})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setApiModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                keyReady
                  ? "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  : "border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {keyReady ? "API Key" : "Add API Key"}
              </span>
            </button>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
        {authBanner && (
          <div
            className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
              authBanner.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
            }`}
          >
            <span>{authBanner.message}</span>
            <button
              type="button"
              onClick={() => setAuthBanner(null)}
              className="font-semibold opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Column */}
          <div className="lg:col-span-5 xl:col-span-4">
            <BriefForm
              values={brief}
              isGenerating={isGenerating}
              onChange={setBrief}
              onSubmit={() => runStudioGeneration()}
              onApplyPreset={handleApplyPreset}
            />

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Right Column */}
          <div className="lg:col-span-7 xl:col-span-8">
            {hasWorkspaceResult ? (
              <ReleaseKitView
                kit={kit}
                referencePlaylist={referencePlaylist}
                isPlaylistLoading={isPlaylistLoading}
                playlistError={playlistError}
                ytSession={ytSession}
                customYoutubeKey={customYoutubeKey}
                onSaveCustomYoutubeKey={saveCustomYoutubeKey}
                onRetryPlaylist={() => fetchReferencePlaylist()}
                onDisconnectYouTube={handleDisconnectYouTube}
                formatLabel={activeFormatLabel}
                isRefining={isRefining}
                onRefine={(instruction) => runStudioGeneration(instruction)}
              />
            ) : (
              <div className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/70 sm:p-9">
                <h2 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-2xl">
                  Generate a curated YouTube playlist from any topic or video link.
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  Built for film &amp; music creators who need fast creative
                  references and upload-ready YouTube packaging.
                </p>

                <ol className="mt-6 space-y-3 border-t border-zinc-200 pt-6 text-sm dark:border-zinc-800">
                  <li className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
                      1
                    </span>
                    <div>
                      <p className="font-medium text-zinc-900 dark:text-white">
                        Type a topic or paste a YouTube link
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Enter as little as &ldquo;amv&rdquo; or paste an
                        existing YouTube video/Short URL on the left.
                      </p>
                    </div>
                  </li>

                  <li className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
                      2
                    </span>
                    <div>
                      <p className="font-medium text-zinc-900 dark:text-white">
                        Open or save your matching YouTube playlist
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Review the matched videos and Shorts, uncheck any you
                        don&apos;t want, and open them directly as a playable
                        YouTube playlist in one click.
                      </p>
                    </div>
                  </li>

                  <li className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
                      3
                    </span>
                    <div>
                      <p className="font-medium text-zinc-900 dark:text-white">
                        Copy titles, description, tags &amp; launch posts
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Switch tabs to grab YouTube metadata, hashtags, and
                        Discord/Shorts launch posts.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            )}
          </div>
        </div>
      </main>

      {apiModalOpen && (
        <ApiKeyModal
          open={apiModalOpen}
          serverKeyConfigured={serverKeyConfigured}
          currentKey={apiKey}
          onSave={saveApiKey}
          onClose={() => setApiModalOpen(false)}
        />
      )}

      <HistoryDrawer
        open={historyOpen}
        entries={history}
        activeId={activeHistoryId}
        onSelect={handleSelectHistory}
        onDelete={(id) => persistHistory(history.filter((h) => h.id !== id))}
        onClear={() => persistHistory([])}
        onClose={() => setHistoryOpen(false)}
      />
    </div>
  );
}
