# MoonFrame — YouTube Idea Engine & Studio Release Packager

An AI-first creative reference engine and YouTube release packager built for AI film and music studios.

Type a vibe or topic (even as short as `"amv"`) **or** paste any existing YouTube Video/Short URL. **MoonFrame** curates a matching **Reference Playlist** of existing YouTube videos & Shorts (and saves it straight to your connected YouTube channel as an Unlisted playlist via Google OAuth), while simultaneously generating an upload-ready **Release Kit** powered by the Gemini Interactions API.

## Core Capabilities

- **AI Reference Playlist & Live YouTube Save (Primary Workflow)**
  - **By Topic / Vibe:** Converts a raw topic or brief into targeted YouTube searches, fetches real video & Short metadata (`All`, `Shorts Only`, or `Full Videos`), and curates a reference moodboard.
  - **By Reference Link ("More Like This"):** Paste any public YouTube Video or Short URL to find matching reference clips without downloading or re-uploading copyrighted media.
  - **1-Click Save to YouTube:** Connect a Google account via OAuth 2.0 (`https://www.googleapis.com/auth/youtube`) to create an **Unlisted** (or Private/Public) playlist directly on your YouTube channel populated with your selected clips.
- **YouTube Release Packaging**
  - **3 Strategic Title Angles** (*High-CTR Hook*, *Cinematic Brand*, *Search Discovery*) with automatic character counts & rationale.
  - **YouTube Description, Timestamp Chapters, Studio Credits, Pinned Comment, Hashtags & SEO Tags**.
- **Distribution Kit**
  - Ready-to-post Discord `#releases` announcement, Shorts/Reels caption, and X launch post.
- **Stateful Refinements & Shareable Kits**
  - Iterate conversationally via Gemini's `previous_interaction_id`, export Markdown/JSON, restore from local History, or share via stateless `/share?kit=...` URLs.

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + Lucide Icons
- **AI SDK:** `@google/genai` (Interactions API with JSON Schema structured output & automatic fallback across `gemini-4-hydrogen`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemma-4-31b-it`)
- **YouTube & Auth:** YouTube Data API v3 (`search.list`, `videos.list`, `playlists.insert`, `playlistItems.insert`) + AES-256-GCM signed HTTP-only Google OAuth 2.0 session cookies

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
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `OAUTH_SESSION_SECRET` (for 1-click saving playlists to YouTube; set authorized redirect URI to `http://localhost:3000/api/auth/callback/google`)

3. **Start the dev server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

1. Push this repository to GitHub (`.env.local` is gitignored).
2. Import into [Vercel](https://vercel.com) and add `GEMINI_API_KEY`, `YOUTUBE_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `OAUTH_SESSION_SECRET` in **Project Settings → Environment Variables**.
3. Add `https://<your-vercel-domain>/api/auth/callback/google` to your Google Cloud OAuth Authorized Redirect URIs.
