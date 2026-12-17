# MoonFrame — YouTube Playlist & Release Generator

**Live Demo:** https://moonframe-idea-machine.vercel.app

An AI-first creative reference engine and YouTube release packager built for AI film and music studios.

Type a topic (even `"amv"`) **or** paste any existing YouTube Video/Short URL. **MoonFrame** curates a matching **Reference Playlist** of existing YouTube videos & Shorts (playable directly on YouTube with zero login), while simultaneously generating an upload-ready **Release Kit** powered by the Gemini Interactions API.

## Core Capabilities

- **AI Reference Playlist (Zero-Login YouTube Link)**
  - **By Topic:** Converts a raw topic or vibe into targeted YouTube searches and fetches matching Videos, Shorts Only, or Full Videos.
  - **From YouTube Link ("More Like This"):** Paste any public YouTube Video or Short URL to find matching clips—either by **Topic & Visuals** or **Music & Audio** (using Gemini's native YouTube audio/video understanding to detect the track or soundscape).
  - **1-Click Open on YouTube:** Generates a playable `youtube.com/watch_videos?video_ids=...` link with selected clips.
- **YouTube Release Packaging**
  - **3 Strategic Title Angles** (*High-CTR Hook*, *Cinematic Brand*, *Search Discovery*) with character counts & rationale.
  - **YouTube Description, Timestamp Chapters, Studio Credits, Pinned Comment, Hashtags & SEO Tags**.
- **Distribution Kit**
  - Ready-to-post Discord `#releases` announcement, Shorts/Reels caption, and X launch post.
- **Stateful Refinements & Shareable Kits**
  - Iterate conversationally via Gemini's `previous_interaction_id`, export Markdown/JSON, restore from local History, or share via stateless `/share?kit=...` URLs.

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 (Light & Dark mode) + Lucide Icons
- **AI SDK:** `@google/genai` (Interactions API with JSON Schema structured output, native YouTube URL audio/video analysis, and automatic fallback across `gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-3.1-flash-lite`, `gemma-4-31b-it`)
- **YouTube:** YouTube Data API v3 (`search.list`, `videos.list`)

## Run Locally

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env.local
   ```
   Fill in:
   - `GEMINI_API_KEY` (from Google AI Studio)
   - `YOUTUBE_API_KEY` (from Google Cloud Console with **YouTube Data API v3** enabled)

3. **Start the dev server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
