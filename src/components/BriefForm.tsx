"use client";

import { ChevronDown, ChevronUp, Link2, Loader2, Music, Type } from "lucide-react";
import { useState } from "react";
import {
  FORMAT_OPTIONS,
  STUDIO_PRESETS,
  type StudioPreset,
  TONE_OPTIONS,
} from "@/lib/studio-presets";
import type {
  PackagingTone,
  ReferenceClipFilter,
  ReferenceMatchMode,
  ReleaseFormat,
} from "@/lib/types";

export interface BriefValues {
  mode: "topic" | "link";
  matchMode: ReferenceMatchMode;
  format: ReleaseFormat;
  tone: PackagingTone;
  topic: string;
  referenceUrl: string;
  clipFilter: ReferenceClipFilter;
  context: string;
  credits: string;
  duration: string;
}

interface BriefFormProps {
  values: BriefValues;
  isGenerating: boolean;
  onChange: (next: BriefValues) => void;
  onSubmit: () => void;
  onApplyPreset: (preset: StudioPreset) => void;
}

const CLIP_FILTERS: { value: ReferenceClipFilter; label: string }[] = [
  { value: "all", label: "Videos & Shorts" },
  { value: "shorts", label: "Shorts Only" },
  { value: "videos", label: "Full Videos" },
];

const SAMPLE_YT_LINK = "https://www.youtube.com/watch?v=To6oC53ZU14";

export function BriefForm({
  values,
  isGenerating,
  onChange,
  onSubmit,
  onApplyPreset,
}: BriefFormProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const canSubmit =
    values.mode === "topic"
      ? values.topic.trim().length >= 3
      : values.referenceUrl.trim().length >= 8;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
      className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/70"
    >
      <div>
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
          Build a YouTube Playlist &amp; Release Kit
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Choose how to start: describe a topic or paste an existing YouTube
          video/Short link.
        </p>
      </div>

      {/* Prominent 2-Way Input Switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-950">
        <button
          type="button"
          onClick={() => onChange({ ...values, mode: "topic" })}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
            values.mode === "topic"
              ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
          }`}
        >
          <Type className="h-3.5 w-3.5" />
          <span>By Topic</span>
        </button>
        <button
          type="button"
          onClick={() => onChange({ ...values, mode: "link" })}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
            values.mode === "link"
              ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          <span>From YouTube Link</span>
        </button>
      </div>

      {values.mode === "topic" ? (
        <>
          {/* Quick Examples */}
          <div>
            <span className="mb-1.5 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Try an example
            </span>
            <div className="flex flex-wrap gap-1.5">
              {STUDIO_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Topic */}
          <div>
            <label
              htmlFor="studio-topic"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Topic or vibe
            </label>
            <textarea
              id="studio-topic"
              rows={3}
              value={values.topic}
              onChange={(e) => onChange({ ...values, topic: e.target.value })}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && canSubmit) {
                  e.preventDefault();
                  onSubmit();
                }
              }}
              placeholder="e.g. amv, cyberpunk synthwave night drive, sci-fi short film..."
              className="w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-600 dark:focus:border-zinc-600"
            />
          </div>
        </>
      ) : (
        <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="reference-url"
              className="text-xs font-semibold text-zinc-900 dark:text-white"
            >
              YouTube Video or Short URL
            </label>
            <button
              type="button"
              onClick={() =>
                onChange({ ...values, referenceUrl: SAMPLE_YT_LINK })
              }
              className="text-[11px] font-medium text-zinc-600 underline underline-offset-2 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              Try sample link
            </button>
          </div>
          <input
            id="reference-url"
            type="url"
            value={values.referenceUrl}
            onChange={(e) =>
              onChange({ ...values, referenceUrl: e.target.value })
            }
            placeholder="https://youtube.com/shorts/... or https://youtube.com/watch?v=..."
            className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:placeholder:text-zinc-600 dark:focus:border-zinc-600"
          />
          <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            Paste any public YouTube video or Short. We&apos;ll analyze it and
            build a playlist of similar clips.
          </p>

          <div className="pt-1">
            <span className="mb-1.5 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              Match playlist by
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onChange({ ...values, matchMode: "topic" })}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  values.matchMode === "topic"
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                    : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
              >
                Topic &amp; Visuals
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...values, matchMode: "music" })}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  values.matchMode === "music"
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                    : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
              >
                <Music className="h-3.5 w-3.5" />
                <span>Music &amp; Audio</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Playlist Clip Filter */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Playlist clips to include
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {CLIP_FILTERS.map((f) => {
            const active = values.clipFilter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => onChange({ ...values, clipFilter: f.value })}
                className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Release Kit Controls */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          <span>Release kit options (format, tone, credits)</span>
          {showAdvanced ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {showAdvanced && (
          <div className="space-y-3 border-t border-zinc-200 p-3.5 dark:border-zinc-800">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Format
                </label>
                <select
                  value={values.format}
                  onChange={(e) =>
                    onChange({
                      ...values,
                      format: e.target.value as ReleaseFormat,
                    })
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {FORMAT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Tone
                </label>
                <select
                  value={values.tone}
                  onChange={(e) =>
                    onChange({
                      ...values,
                      tone: e.target.value as PackagingTone,
                    })
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {TONE_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Lyrics, script notes, or beats
              </label>
              <textarea
                rows={2}
                value={values.context}
                onChange={(e) =>
                  onChange({ ...values, context: e.target.value })
                }
                placeholder="Optional lyrics or scene details..."
                className="w-full resize-none rounded-lg border border-zinc-200 bg-zinc-50 p-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-600"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Credits
                </label>
                <input
                  type="text"
                  value={values.credits}
                  onChange={(e) =>
                    onChange({ ...values, credits: e.target.value })
                  }
                  placeholder="Dir: Moon Studio | Suno"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Runtime
                </label>
                <input
                  type="text"
                  value={values.duration}
                  onChange={(e) =>
                    onChange({ ...values, duration: e.target.value })
                  }
                  placeholder="03:20"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-600"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={isGenerating || !canSubmit}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        {isGenerating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Generating Playlist &amp; Kit...</span>
          </>
        ) : (
          <span>Generate Playlist &amp; Release Kit</span>
        )}
      </button>
    </form>
  );
}
