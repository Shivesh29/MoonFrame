import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isOAuthConfigured, YT_OAUTH_STATE_COOKIE } from "@/lib/youtube";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;

  if (!isOAuthConfigured()) {
    return NextResponse.redirect(`${origin}/?yt_error=oauth_not_configured`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID!.trim();
  const redirectUri = `${origin}/api/auth/callback/google`;
  const state = crypto.randomBytes(24).toString("hex");

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set(
    "scope",
    "https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/userinfo.profile",
  );
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("state", state);

  const isHttps =
    url.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https";

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set(YT_OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 600,
  });

  return res;
}
