"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ReleaseKitView } from "@/components/ReleaseKitView";
import { ThemeToggle } from "@/components/ThemeToggle";
import { decodeSharePayload } from "@/lib/share";

function ShareContent() {
  const searchParams = useSearchParams();
  const encoded = searchParams.get("kit") ?? "";
  const payload = encoded ? decodeSharePayload(encoded) : null;

  if (!payload) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-white">
            Invalid or Missing Share Link
          </h1>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            This share URL appears incomplete. Return to the app to generate a
            new playlist and release kit.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Open MoonFrame</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <ReleaseKitView
        kit={payload.kit}
        referencePlaylist={payload.referencePlaylist ?? null}
        isPlaylistLoading={false}
        playlistError={null}
        ytSession={{
          oauthConfigured: false,
          youtubeApiConfigured: false,
          connected: false,
          channelId: null,
          channelTitle: null,
          userName: null,
          avatarUrl: null,
        }}
        customYoutubeKey=""
        onSaveCustomYoutubeKey={() => {}}
        onRetryPlaylist={() => {}}
        onDisconnectYouTube={() => {}}
        formatLabel={payload.formatLabel}
        isRefining={false}
        onRefine={() => {}}
        readOnly
      />
    </div>
  );
}

export default function SharePage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-zinc-200 bg-white/90 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-baseline gap-2.5">
            <span className="text-base font-bold text-zinc-900 dark:text-white">
              MoonFrame
            </span>
            <span className="text-xs text-zinc-500">Shared Playlist &amp; Kit</span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Create New</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="py-20 text-center text-sm text-zinc-500">
            Loading shared release kit...
          </div>
        }
      >
        <ShareContent />
      </Suspense>
    </div>
  );
}
