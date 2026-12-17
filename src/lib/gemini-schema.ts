import { FORMAT_OPTIONS, TONE_OPTIONS } from "./studio-presets";
import type { GenerateRequestBody } from "./types";

export const STUDIO_SYSTEM_INSTRUCTION = `You are the Creative Packaging Director at an independent AI film and music studio (like The Moon Devs in Bangalore, known for anime-inspired cinema, AI short films, original music videos, and web series).

Your job is to turn a raw song or film idea into a complete, upload-ready YouTube Release Kit that saves a director or music producer 30+ minutes of packaging work.

Quality rules:
1. Never write generic YouTube slop ("You won't believe what happens!", "MUST WATCH", excessive emojis, or hollow buzzwords).
2. Tailor every title, hook, chapter, and prompt specifically to the creative format and tone requested.
3. For titles, generate EXACTLY 3 distinct angles:
   - "High-CTR Hook": punchy curiosity or emotional tension under 60 characters.
   - "Cinematic Brand": evocative, prestige-studio title (clean typography vibe).
   - "Search Discovery": natural viewer search intent keywords woven seamlessly.
4. For youtubeDescription:
   - Line 1-2: Strong above-the-fold hook that earns the click/watch.
   - Short narrative synopsis or track mood note.
   - Clean chapter timestamps if relevant.
   - Formatted "Studio & AI Pipeline Credits" section using any provided credits (or tasteful placeholders).
   - Brief subscribe/community CTA.
5. For distribution: write crisp, native posts for Discord (#releases announcement with clean Markdown), YouTube Shorts / Reels vertical teaser caption, and an X/Twitter launch post.`;

export const RELEASE_KIT_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: [
    "projectWorkingTitle",
    "logline",
    "titles",
    "youtubeDescription",
    "chapters",
    "pinnedComment",
    "hashtags",
    "seoTags",
    "distribution",
  ],
  properties: {
    projectWorkingTitle: {
      type: "string",
      description: "Short internal working title for this release.",
    },
    logline: {
      type: "string",
      description: "One-sentence pitch capturing the film or track's core hook.",
    },
    titles: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      description: "Exactly three strategic YouTube title options.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["angle", "title", "rationale", "charCount"],
        properties: {
          angle: {
            type: "string",
            enum: ["High-CTR Hook", "Cinematic Brand", "Search Discovery"],
          },
          title: {
            type: "string",
            description: "The YouTube video title.",
          },
          rationale: {
            type: "string",
            description: "Why this title works for the target audience.",
          },
          charCount: {
            type: "integer",
            description: "Character length of the title.",
          },
        },
      },
    },
    youtubeDescription: {
      type: "string",
      description:
        "Complete YouTube description with hook, synopsis, credits, and call-to-action.",
    },
    chapters: {
      type: "array",
      minItems: 3,
      maxItems: 6,
      description: "Suggested YouTube timestamp chapters matching the duration.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["timestamp", "label"],
        properties: {
          timestamp: { type: "string", description: "e.g. 00:00" },
          label: { type: "string", description: "Short chapter beat name" },
        },
      },
    },
    pinnedComment: {
      type: "string",
      description:
        "A high-engagement pinned comment prompt to spark viewer discussion.",
    },
    hashtags: {
      type: "array",
      minItems: 5,
      maxItems: 8,
      description: "5 to 8 YouTube hashtags starting with #.",
      items: { type: "string" },
    },
    seoTags: {
      type: "array",
      minItems: 8,
      maxItems: 14,
      description: "Comma-ready YouTube Studio search tags without #.",
      items: { type: "string" },
    },
    distribution: {
      type: "object",
      additionalProperties: false,
      required: [
        "discordAnnouncement",
        "shortsAndReelsCaption",
        "xLaunchPost",
      ],
      properties: {
        discordAnnouncement: {
          type: "string",
          description: "Discord #releases markdown announcement.",
        },
        shortsAndReelsCaption: {
          type: "string",
          description: "Vertical teaser caption for Shorts / Reels.",
        },
        xLaunchPost: {
          type: "string",
          description: "Concise launch post for X / Twitter under 280 chars.",
        },
      },
    },
  },
};

export function buildGeneratePrompt(body: GenerateRequestBody): string {
  const formatMeta =
    FORMAT_OPTIONS.find((f) => f.value === body.format) ?? FORMAT_OPTIONS[0];
  const toneMeta =
    TONE_OPTIONS.find((t) => t.value === body.tone) ?? TONE_OPTIONS[0];

  const lines = [
    `Format: ${formatMeta.label} (${formatMeta.hint})`,
    `Tone & Positioning: ${toneMeta.label} — ${toneMeta.description}`,
    `Core Concept / Topic: ${body.topic.trim()}`,
  ];

  if (body.duration?.trim()) {
    lines.push(`Target Runtime: ${body.duration.trim()}`);
  }
  if (body.context?.trim()) {
    lines.push(`Additional Lyrics / Script / Beats:\n${body.context.trim()}`);
  }
  if (body.credits?.trim()) {
    lines.push(`Studio & AI Stack Credits: ${body.credits.trim()}`);
  }

  lines.push(
    "Generate the complete structured JSON release kit now. Ensure titles are under 65 characters where possible and chapters fit the runtime.",
  );

  return lines.join("\n\n");
}
