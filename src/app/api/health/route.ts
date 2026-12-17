import { connection, NextResponse } from "next/server";
import { isOAuthConfigured, resolveYouTubeApiKey } from "@/lib/youtube";

export async function GET() {
  await connection();
  const serverKeyConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim(),
  );

  return NextResponse.json({
    ok: true,
    serverKeyConfigured,
    youtubeApiConfigured: Boolean(resolveYouTubeApiKey()),
    oauthConfigured: isOAuthConfigured(),
    models: {
      packaging: "gemini-3.5-flash-lite",
    },
  });
}
