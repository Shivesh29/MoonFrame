import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  isOAuthConfigured,
  sealSession,
  YT_OAUTH_STATE_COOKIE,
  YT_SESSION_COOKIE,
} from "@/lib/youtube";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      `${origin}/?yt_error=${encodeURIComponent(oauthError)}`,
    );
  }

  if (!isOAuthConfigured() || !code || !state) {
    return NextResponse.redirect(`${origin}/?yt_error=invalid_oauth_callback`);
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get(YT_OAUTH_STATE_COOKIE)?.value;
  if (!savedState || savedState !== state) {
    return NextResponse.redirect(`${origin}/?yt_error=oauth_state_mismatch`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID!.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET!.trim();
  const redirectUri = `${origin}/api/auth/callback/google`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${origin}/?yt_error=token_exchange_failed`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    let channelId: string | undefined;
    let channelTitle: string | undefined;
    let userName: string | undefined;
    let avatarUrl: string | undefined;

    const [channelRes, userRes] = await Promise.all([
      fetch(
        "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
        {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        },
      ),
      fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }),
    ]);

    if (channelRes.ok) {
      const chJson = (await channelRes.json()) as {
        items?: Array<{
          id?: string;
          snippet?: { title?: string; thumbnails?: { default?: { url?: string } } };
        }>;
      };
      const first = chJson.items?.[0];
      if (first) {
        channelId = first.id;
        channelTitle = first.snippet?.title;
        avatarUrl = first.snippet?.thumbnails?.default?.url;
      }
    }

    if (userRes.ok) {
      const uJson = (await userRes.json()) as {
        name?: string;
        picture?: string;
      };
      userName = uJson.name;
      if (!avatarUrl) avatarUrl = uJson.picture;
    }

    const sealed = sealSession({
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresAt: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
      channelId,
      channelTitle,
      userName,
      avatarUrl,
    });

    const isHttps =
      url.protocol === "https:" ||
      req.headers.get("x-forwarded-proto") === "https";

    const res = NextResponse.redirect(`${origin}/?yt_connected=1`);
    res.cookies.delete(YT_OAUTH_STATE_COOKIE);
    res.cookies.set(YT_SESSION_COOKIE, sealed, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.redirect(`${origin}/?yt_error=oauth_unexpected_error`);
  }
}
