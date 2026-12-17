export type ReleaseFormat =
  | "short_film"
  | "anime_mv"
  | "music_track"
  | "web_series";

export type PackagingTone =
  | "cinematic"
  | "high_ctr"
  | "lore_driven"
  | "minimalist_indie";

export type ReferenceClipFilter = "all" | "shorts" | "videos";

export type ReferenceMatchMode = "topic" | "music";

export interface DetectedMusicInfo {
  songTitle: string;
  artist: string;
  genreAndMood: string;
  confidence: "identified" | "vibe_inferred";
}

export interface ReferenceVideoItem {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  publishedAt: string;
  durationLabel: string;
  durationSeconds: number;
  isShort: boolean;
  viewCount: number;
  url: string;
}

export interface ReferencePlaylistData {
  playlistTitle: string;
  playlistDescription: string;
  searchQueries: string[];
  inferredTopic: string;
  matchMode?: ReferenceMatchMode;
  detectedMusic?: DetectedMusicInfo | null;
  seedVideo?: ReferenceVideoItem | null;
  items: ReferenceVideoItem[];
}

export interface TitleOption {
  angle: "High-CTR Hook" | "Cinematic Brand" | "Search Discovery";
  title: string;
  rationale: string;
  charCount: number;
}

export interface ChapterItem {
  timestamp: string;
  label: string;
}

export interface DistributionKit {
  discordAnnouncement: string;
  shortsAndReelsCaption: string;
  xLaunchPost: string;
}

export interface ReleaseKit {
  projectWorkingTitle: string;
  logline: string;
  titles: TitleOption[];
  youtubeDescription: string;
  chapters: ChapterItem[];
  pinnedComment: string;
  hashtags: string[];
  seoTags: string[];
  distribution: DistributionKit;
}

export interface GenerateRequestBody {
  format: ReleaseFormat;
  tone: PackagingTone;
  topic: string;
  context?: string;
  credits?: string;
  duration?: string;
  refinement?: string;
  previousInteractionId?: string;
}

export interface GenerateResponseBody {
  kit: ReleaseKit;
  interactionId: string;
  model: string;
}

export interface HistoryEntry {
  id: string;
  createdAt: string;
  format: ReleaseFormat;
  tone: PackagingTone;
  topic: string;
  referenceUrl?: string;
  clipFilter?: ReferenceClipFilter;
  matchMode?: ReferenceMatchMode;
  interactionId: string;
  kit: ReleaseKit;
  referencePlaylist?: ReferencePlaylistData | null;
}
