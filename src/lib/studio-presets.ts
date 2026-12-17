import type { PackagingTone, ReleaseFormat } from "./types";

export const FORMAT_OPTIONS: {
  value: ReleaseFormat;
  label: string;
  shortLabel: string;
  hint: string;
}[] = [
  {
    value: "short_film",
    label: "AI Short Film",
    shortLabel: "Short Film",
    hint: "Narrative cinema, sci-fi shorts, AI-directed trailers",
  },
  {
    value: "anime_mv",
    label: "Anime Music Video",
    shortLabel: "Anime MV",
    hint: "AMVs, stylized visualizers, lyric-synced animation",
  },
  {
    value: "music_track",
    label: "Original Music Track",
    shortLabel: "Music Track",
    hint: "AI-produced singles, synthwave, ambient & OSTs",
  },
  {
    value: "web_series",
    label: "Web Series Episode",
    shortLabel: "Web Series",
    hint: "Episodic worldbuilding, serialized AI lore drops",
  },
];

export const TONE_OPTIONS: {
  value: PackagingTone;
  label: string;
  description: string;
}[] = [
  {
    value: "cinematic",
    label: "Cinematic Prestige",
    description: "A24 / indie studio feel — evocative, clean, zero clickbait",
  },
  {
    value: "high_ctr",
    label: "High-CTR Curiosity",
    description: "Punchy contrast & tension built to win YouTube Browse",
  },
  {
    value: "lore_driven",
    label: "Lore & Worldbuilding",
    description: "Deep universe hooks for sci-fi, fantasy & anime fans",
  },
  {
    value: "minimalist_indie",
    label: "Minimalist Indie",
    description: "Lowercase/clean aesthetic for late-night music & art drops",
  },
];

export interface StudioPreset {
  id: string;
  badge: string;
  label: string;
  format: ReleaseFormat;
  tone: PackagingTone;
  topic: string;
  context: string;
  credits: string;
  duration: string;
}

export const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: "neo-bangalore-amv",
    badge: "Anime MV",
    label: "Cyberpunk Synth Violinist",
    format: "anime_mv",
    tone: "high_ctr",
    topic:
      "Cyberpunk anime music video set in rain-soaked Neo-Bangalore where a rogue synth violinist hacks an AI censor grid through live frequency resonance",
    context:
      "Chorus lyrics: 'Cut the static in the monsoon rain / Neon strings on a copper vein'. Fast anime sakuga cuts synced to a 128 BPM darksynth drop.",
    credits: "Direction: Moon Studio | Visuals: Kling + Midjourney | Audio: Suno + Ableton",
    duration: "03:18",
  },
  {
    id: "orbital-archivist",
    badge: "Short Film",
    label: "The Last Film Archivist",
    format: "short_film",
    tone: "cinematic",
    topic:
      "3-minute sci-fi short film about the last human film archivist recovering corrupted memory reels aboard a decaying orbital station above Earth",
    context:
      "Opening beat: silent EVA drift into the vault. Climax: projecting 35mm memories onto frost-covered glass as orbit decays.",
    credits: "Written & Directed by The Moon Devs | Video: Runway + Veo | Score: Original AI + Foley",
    duration: "03:45",
  },
  {
    id: "late-night-darkwave",
    badge: "Music Track",
    label: "Monsoon Static (Darkwave)",
    format: "music_track",
    tone: "minimalist_indie",
    topic:
      "Melancholic darkwave synth-pop single at 114 BPM about building dreams at 3 AM while rain hits a Bangalore apartment window",
    context:
      "Analog Juno pads, crisp gated snare, moody baritone vocal hook. Great for late-night coding, driving, and study playlists.",
    credits: "Prod. Moon Audio Lab | Mix & Master: Studio Tape Chain | Cover Art: Nano Banana",
    duration: "02:54",
  },
];

export const REFINEMENT_CHIPS = [
  "Make titles punchier & under 52 chars",
  "Lean darker and more atmospheric",
  "Add subtle Hindi/Indian pop-culture hooks",
  "Optimize description for YouTube Search SEO",
];
