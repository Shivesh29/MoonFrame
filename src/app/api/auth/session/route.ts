import { cookies } from "next/headers";
import { connection, NextResponse } from "next/server";
import {
  isOAuthConfigured,
  resolveYouTubeApiKey,
  unsealSession,
  YT_SESSION_COOKIE,
} from "@/lib/youtube";

export async function GET() {
  await connection();
  const cookieStore = await cookies();
  const raw = cookieStore.get(YT_SESSION_COOKIE)?.value;
  const session = raw ? unsealSession(raw) : null;

  return NextResponse.json({
    oauthConfigured: isOAuthConfigured(),
    youtubeApiConfigured: Boolean(resolveYouTubeApiKey()),
    connected: Boolean(session?.accessToken),
    channelId: session?.channelId ?? null,
    channelTitle: session?.channelTitle ?? null,
    userName: session?.userName ?? null,
    avatarUrl: session?.avatarUrl ?? null,
  });
}
