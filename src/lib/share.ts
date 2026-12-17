import type { ReferencePlaylistData, ReleaseKit } from "./types";

export interface SharePayload {
  v: 1;
  formatLabel: string;
  kit: ReleaseKit;
  referencePlaylist?: ReferencePlaylistData | null;
}

export function encodeSharePayload(payload: SharePayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSharePayload(encoded: string): SharePayload | null {
  try {
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as SharePayload;
    if (!parsed || parsed.v !== 1 || !parsed.kit) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function kitToMarkdown(
  kit: ReleaseKit,
  selectedTitleIndex = 0,
  referencePlaylist?: ReferencePlaylistData | null,
): string {
  const primaryTitle =
    kit.titles[selectedTitleIndex]?.title ??
    kit.titles[0]?.title ??
    kit.projectWorkingTitle;

  const lines: string[] = [
    `# ${primaryTitle}`,
    "",
    `> ${kit.logline}`,
    "",
  ];

  if (referencePlaylist && referencePlaylist.items.length > 0) {
    const instantUrl = `https://www.youtube.com/watch_videos?video_ids=${referencePlaylist.items.map((v) => v.videoId).join(",")}`;
    lines.push(
      `## Reference Moodboard Playlist: ${referencePlaylist.playlistTitle}`,
      referencePlaylist.playlistDescription,
      "",
      `**Instant YouTube Playlist Link:** ${instantUrl}`,
      "",
      ...referencePlaylist.items.map(
        (v, idx) =>
          `${idx + 1}. [${v.title}](${v.url}) — ${v.channelTitle} (${v.durationLabel})`,
      ),
      "",
    );
  }

  lines.push(
    "## Title Options",
    ...kit.titles.map(
      (t, idx) =>
        `${idx + 1}. **[${t.angle}]** ${t.title} (${t.charCount} chars) — _${t.rationale}_`,
    ),
    "",
    "## YouTube Description",
    "```",
    kit.youtubeDescription,
    "```",
    "",
  );

  if (kit.chapters.length > 0) {
    lines.push(
      "## Chapters",
      ...kit.chapters.map((c) => `- \`${c.timestamp}\` ${c.label}`),
      "",
    );
  }

  lines.push(
    "## Pinned Comment",
    `> ${kit.pinnedComment}`,
    "",
    "## Hashtags",
    kit.hashtags.join(" "),
    "",
    "## YouTube SEO Tags",
    kit.seoTags.join(", "),
    "",
    "## Distribution Kit",
    "### Discord Announcement",
    kit.distribution.discordAnnouncement,
    "",
    "### YouTube Shorts / Reels Caption",
    kit.distribution.shortsAndReelsCaption,
    "",
    "### X / Twitter Launch Post",
    kit.distribution.xLaunchPost,
  );

  return lines.join("\n");
}
