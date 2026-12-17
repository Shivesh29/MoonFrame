import crypto from "node:crypto";

interface WindowBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, WindowBucket>();
const responseCache = new Map<string, { value: unknown; expiresAt: number }>();

export interface AbuseCheckResult {
  allowed: boolean;
  status: number;
  reason?: string;
  retryAfterSeconds?: number;
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return headers.get("x-real-ip") || "local";
}

function hitWindow(key: string, limit: number, windowMs: number): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      ),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Multi-window rate limiter (per-minute burst, hourly, and daily per IP)
 * to protect Gemini & YouTube quotas from automated abuse.
 */
export function checkQuotaWindows(
  scope: "generate" | "playlist",
  ip: string,
): AbuseCheckResult {
  const limits =
    scope === "playlist"
      ? { perMin: 8, perHour: 25, perDay: 40 }
      : { perMin: 12, perHour: 45, perDay: 80 };

  const minCheck = hitWindow(`${scope}:m:${ip}`, limits.perMin, 60_000);
  if (!minCheck.allowed) {
    return {
      allowed: false,
      status: 429,
      retryAfterSeconds: minCheck.retryAfterSeconds,
      reason: `Too many requests. Please wait ${minCheck.retryAfterSeconds}s and try again.`,
    };
  }

  const hourCheck = hitWindow(
    `${scope}:h:${ip}`,
    limits.perHour,
    60 * 60_000,
  );
  if (!hourCheck.allowed) {
    return {
      allowed: false,
      status: 429,
      retryAfterSeconds: hourCheck.retryAfterSeconds,
      reason: "Hourly demo limit reached for this IP. Try again later or add your own Gemini API key.",
    };
  }

  const dayCheck = hitWindow(
    `${scope}:d:${ip}`,
    limits.perDay,
    24 * 60 * 60_000,
  );
  if (!dayCheck.allowed) {
    return {
      allowed: false,
      status: 429,
      retryAfterSeconds: dayCheck.retryAfterSeconds,
      reason: "Daily demo limit reached for this IP. Add your own API key in the header to continue.",
    };
  }

  return { allowed: true, status: 200 };
}

const BLOCKED_TERMS_PATTERN =
  /\b(csam|child\s*porn|underage\s*sex|pedo(?:phile)?|rape|suicide\s*how\s*to|how\s*to\s*make\s*(?:a\s*)?bomb|methamphetamine|fentanyl\s*recipe|doxx?(?:ing)?|credit\s*card\s*dump|sql\s*injection\s*payload|ransomware\s*source)\b/i;

const EXCESSIVE_URLS_PATTERN = /https?:\/\/\S+/gi;

/**
 * Lightweight pre-API abuse & spam filter:
 * - Blocks severe harmful/illegal/exploit prompts before spending API quota
 * - Blocks gibberish/repeated-character spam & multi-URL link stuffing
 */
export function checkContentAbuse(fields: {
  topic?: string;
  context?: string;
  refinement?: string;
  credits?: string;
}): AbuseCheckResult {
  const combined = [
    fields.topic ?? "",
    fields.context ?? "",
    fields.refinement ?? "",
    fields.credits ?? "",
  ]
    .join(" ")
    .trim();

  if (!combined) return { allowed: true, status: 200 };

  if (BLOCKED_TERMS_PATTERN.test(combined)) {
    return {
      allowed: false,
      status: 400,
      reason:
        "Request blocked by safety filter. Please enter a creative film, music, or video topic.",
    };
  }

  // Block link-spam stuffing inside text fields
  const urls = combined.match(EXCESSIVE_URLS_PATTERN) ?? [];
  if (urls.length > 3) {
    return {
      allowed: false,
      status: 400,
      reason: "Too many URLs in text input. Paste a single YouTube link in the URL tab instead.",
    };
  }

  // Block low-entropy character spam (e.g. "aaaaaaaaaaaaaaa" or "123123123123...")
  const topicText = (fields.topic ?? "").trim();
  if (topicText.length >= 12) {
    const uniqueChars = new Set(topicText.toLowerCase().replace(/\s+/g, "")).size;
    if (uniqueChars <= 2) {
      return {
        allowed: false,
        status: 400,
        reason: "Please enter a meaningful song, film, or video topic.",
      };
    }
  }

  return { allowed: true, status: 200 };
}

export function getCachedResponse<T>(keyParts: unknown[]): T | null {
  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(keyParts))
    .digest("hex");
  const hit = responseCache.get(hash);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    responseCache.delete(hash);
    return null;
  }
  return hit.value as T;
}

export function setCachedResponse(
  keyParts: unknown[],
  value: unknown,
  ttlMs = 10 * 60_000,
): void {
  if (responseCache.size > 200) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(keyParts))
    .digest("hex");
  responseCache.set(hash, { value, expiresAt: Date.now() + ttlMs });
}
