"use client";

import { Clock, Trash2, X } from "lucide-react";
import { FORMAT_OPTIONS } from "@/lib/studio-presets";
import type { HistoryEntry } from "@/lib/types";

interface HistoryDrawerProps {
  open: boolean;
  entries: HistoryEntry[];
  activeId: string | null;
  onSelect: (entry: HistoryEntry) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}

export function HistoryDrawer({
  open,
  entries,
  activeId,
  onSelect,
  onDelete,
  onClear,
  onClose,
}: HistoryDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              History ({entries.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="rounded-lg px-2.5 py-1 text-xs text-zinc-500 transition hover:bg-zinc-100 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-red-400"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
              aria-label="Close history"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 p-8 text-center dark:border-zinc-800">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                No saved playlists yet
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Generated playlists and release kits are saved locally here.
              </p>
            </div>
          ) : (
            entries.map((entry) => {
              const formatLabel =
                FORMAT_OPTIONS.find((f) => f.value === entry.format)
                  ?.shortLabel ?? entry.format;
              const isActive = entry.id === activeId;
              return (
                <div
                  key={entry.id}
                  className={`group rounded-xl border p-3.5 transition ${
                    isActive
                      ? "border-zinc-900 bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-900"
                      : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(entry);
                        onClose();
                      }}
                      className="flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {formatLabel}
                        </span>
                        <span className="text-[11px] text-zinc-500">
                          {new Date(entry.createdAt).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-1 text-sm font-medium text-zinc-900 dark:text-white">
                        {entry.referencePlaylist?.playlistTitle ||
                          entry.kit.titles[0]?.title ||
                          entry.kit.projectWorkingTitle}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">
                        {entry.topic}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(entry.id)}
                      className="rounded-lg p-1.5 text-zinc-400 opacity-0 transition hover:text-red-600 group-hover:opacity-100 dark:hover:text-red-400"
                      aria-label="Delete item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
