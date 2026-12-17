"use client";

import {
  Check,
  Download,
  Loader2,
  Share2,
} from "lucide-react";
import { useState } from "react";
import { encodeSharePayload, kitToMarkdown } from "@/lib/share";
import type { ReferencePlaylistData, ReleaseKit } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import {
  ReferencePlaylistPanel,
  type YouTubeSessionState,
} from "./ReferencePlaylistPanel";

interface ReleaseKitViewProps {
  kit: ReleaseKit | null;
  referencePlaylist: ReferencePlaylistData | null;
  isPlaylistLoading: boolean;
  playlistError: string | null;
  ytSession: YouTubeSessionState;
  customYoutubeKey: string;
  onSaveCustomYoutubeKey: (key: string) => void;
  onRetryPlaylist: () => void;
  onDisconnectYouTube: () => void;
  formatLabel: string;
  isRefining: boolean;
  onRefine: (instruction: string) => void;
  readOnly?: boolean;
}

type ActiveTab = "playlist" | "youtube" | "distribution";

export function ReleaseKitView({
  kit,
  referencePlaylist,
  isPlaylistLoading,
  playlistError,
  ytSession,
  customYoutubeKey,
  onSaveCustomYoutubeKey,
  onRetryPlaylist,
  onDisconnectYouTube,
  formatLabel,
  isRefining,
  onRefine,
  readOnly = false,
}: ReleaseKitViewProps) {
  const [tab, setTab] = useState<ActiveTab>("playlist");
  const [selectedTitleIdx, setSelectedTitleIdx] = useState(0);
  const [refineInput, setRefineInput] = useState("");
  const [shareCopied, setShareCopied] = useState(false);

  const fullMarkdown = kit
    ? kitToMarkdown(kit, selectedTitleIdx, referencePlaylist)
    : "";

  async function handleCopyShareLink() {
    if (!kit) return;
    const encoded = encodeSharePayload({
      v: 1,
      formatLabel,
      kit,
      referencePlaylist,
    });
    const url = `${window.location.origin}/share?kit=${encoded}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  function handleDownloadJson() {
    if (!kit) return;
    const blob = new Blob(
      [JSON.stringify({ kit, referencePlaylist }, null, 2)],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${kit.projectWorkingTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-release-kit.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const playlistCount = referencePlaylist?.items.length ?? 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Header Summary + Tabs */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/70">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
              {kit?.projectWorkingTitle ??
                referencePlaylist?.playlistTitle ??
                "Generating..."}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {kit?.logline ?? referencePlaylist?.playlistDescription ?? ""}
            </p>
          </div>

          {kit && (
            <div className="flex flex-wrap items-center gap-1.5">
              <CopyButton
                text={fullMarkdown}
                label="Copy Markdown"
                copiedLabel="Copied MD"
                size="sm"
              />
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  shareCopied
                    ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                {shareCopied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                <span>{shareCopied ? "Link Copied" : "Share"}</span>
              </button>
            </div>
          )}
        </div>

        {/* Clean Tabs */}
        <div className="mt-4 flex flex-wrap gap-1 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setTab("playlist")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === "playlist"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            }`}
          >
            Reference Playlist{playlistCount > 0 ? ` (${playlistCount})` : ""}
          </button>

          <button
            type="button"
            onClick={() => setTab("youtube")}
            disabled={!kit}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-40 ${
              tab === "youtube"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            }`}
          >
            Titles, Description &amp; Tags
          </button>

          <button
            type="button"
            onClick={() => setTab("distribution")}
            disabled={!kit}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-40 ${
              tab === "distribution"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            }`}
          >
            Distribution
          </button>
        </div>
      </div>

      {/* Tab 1: Reference Playlist */}
      {tab === "playlist" && (
        <ReferencePlaylistPanel
          playlist={referencePlaylist}
          isLoading={isPlaylistLoading}
          error={playlistError}
          ytSession={ytSession}
          customYoutubeKey={customYoutubeKey}
          onSaveCustomYoutubeKey={onSaveCustomYoutubeKey}
          onRetrySearch={onRetryPlaylist}
          onDisconnectYouTube={onDisconnectYouTube}
          readOnly={readOnly}
        />
      )}

      {/* Tab 2: Titles, Description & Tags */}
      {tab === "youtube" && kit && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                YouTube Title Options
              </h3>
              <span className="text-[11px] text-zinc-500">
                Click one to select for export
              </span>
            </div>
            <div className="space-y-2.5">
              {kit.titles.map((t, idx) => {
                const isSelected = idx === selectedTitleIdx;
                return (
                  <div
                    key={`${t.angle}-${idx}`}
                    onClick={() => setSelectedTitleIdx(idx)}
                    className={`cursor-pointer rounded-xl border p-3.5 transition ${
                      isSelected
                        ? "border-zinc-900 bg-zinc-50 dark:border-zinc-500 dark:bg-zinc-800/70"
                        : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span className="font-medium text-zinc-700 dark:text-zinc-300">
                          {t.angle}
                        </span>
                        <span>•</span>
                        <span className="font-mono">{t.charCount} chars</span>
                      </div>
                      <div onClick={(e) => e.stopPropagation()}>
                        <CopyButton text={t.title} />
                      </div>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-white">
                      {t.title}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {t.rationale}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 xl:col-span-2 dark:border-zinc-800 dark:bg-zinc-900/70">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                  YouTube Description
                </h3>
                <CopyButton
                  text={kit.youtubeDescription}
                  label="Copy Description"
                />
              </div>
              <pre className="whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-4 font-sans text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                {kit.youtubeDescription}
              </pre>
            </section>

            <div className="space-y-4">
              <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Chapters
                  </h3>
                  <CopyButton
                    text={kit.chapters
                      .map((c) => `${c.timestamp} ${c.label}`)
                      .join("\n")}
                  />
                </div>
                <div className="space-y-1.5">
                  {kit.chapters.map((c, idx) => (
                    <div
                      key={`${c.timestamp}-${idx}`}
                      className="flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <span className="font-mono text-zinc-500 dark:text-zinc-400">
                        {c.timestamp}
                      </span>
                      <span className="text-zinc-800 dark:text-zinc-200">
                        {c.label}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Pinned Comment
                  </h3>
                  <CopyButton text={kit.pinnedComment} />
                </div>
                <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                  {kit.pinnedComment}
                </p>
              </section>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                  Hashtags
                </h3>
                <CopyButton
                  text={kit.hashtags.join(" ")}
                  label="Copy Hashtags"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {kit.hashtags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                  YouTube Search Tags
                </h3>
                <CopyButton
                  text={kit.seoTags.join(", ")}
                  label="Copy Comma List"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {kit.seoTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Tab 3: Distribution */}
      {tab === "distribution" && kit && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Discord Post
              </h3>
              <CopyButton text={kit.distribution.discordAnnouncement} />
            </div>
            <pre className="whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 font-sans text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
              {kit.distribution.discordAnnouncement}
            </pre>
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Shorts / Reels Caption
              </h3>
              <CopyButton text={kit.distribution.shortsAndReelsCaption} />
            </div>
            <pre className="whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 font-sans text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
              {kit.distribution.shortsAndReelsCaption}
            </pre>
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                X / Twitter Post
              </h3>
              <CopyButton text={kit.distribution.xLaunchPost} />
            </div>
            <pre className="whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 font-sans text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
              {kit.distribution.xLaunchPost}
            </pre>
            <p className="mt-2 font-mono text-[10px] text-zinc-500">
              {kit.distribution.xLaunchPost.length} / 280 chars
            </p>
          </section>
        </div>
      )}

      {/* Minimal Refinement Bar */}
      {!readOnly && kit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!refineInput.trim()) return;
            onRefine(refineInput.trim());
            setRefineInput("");
          }}
          className="flex gap-2 rounded-2xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/70"
        >
          <input
            type="text"
            value={refineInput}
            onChange={(e) => setRefineInput(e.target.value)}
            placeholder="Refine kit (e.g. 'Make titles shorter', 'More atmospheric tone')..."
            className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-600"
          />
          <button
            type="submit"
            disabled={isRefining || !refineInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {isRefining ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Refining...</span>
              </>
            ) : (
              <span>Refine</span>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
