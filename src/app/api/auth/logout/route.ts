import { NextResponse } from "next/server";
import { YT_SESSION_COOKIE } from "@/lib/youtube";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(YT_SESSION_COOKIE);
  return res;
}
