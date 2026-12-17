import { NextResponse } from "next/server";
import {
  checkContentAbuse,
  checkQuotaWindows,
  getCachedResponse,
  getClientIp,
  setCachedResponse,
} from "@/lib/abuse-guard";
import {
  resolveGeminiApiKey,
  runStructuredGemini,
} from "@/lib/gemini-client";
import {
  buildGeneratePrompt,
  RELEASE_KIT_JSON_SCHEMA,
  STUDIO_SYSTEM_INSTRUCTION,
} from "@/lib/gemini-schema";
import type {
  GenerateRequestBody,
  GenerateResponseBody,
  ReleaseKit,
} from "@/lib/types";

function normalizeKit(raw: ReleaseKit): ReleaseKit {
  return {
    ...raw,
    titles: (raw.titles ?? []).map((item) => ({
      ...item,
      charCount: item.title.length,
    })),
    hashtags: (raw.hashtags ?? []).map((tag) => {
      const cleaned = tag.trim().replace(/\s+/g, "");
      return cleaned.startsWith("#") ? cleaned : `#${cleaned}`;
    }),
    seoTags: (raw.seoTags ?? []).map((tag) => tag.trim().replace(/^#/, "")),
  };
}

export async function POST(req: Request) {
  const usingCustomKey = Boolean(req.headers.get("x-gemini-api-key")?.trim());
  const ip = getClientIp(req.headers);

  if (!usingCustomKey) {
    const quota = checkQuotaWindows("generate", ip);
    if (!quota.allowed) {
      return NextResponse.json(
        { error: quota.reason },
        {
          status: quota.status,
          headers: quota.retryAfterSeconds
            ? { "Retry-After": String(quota.retryAfterSeconds) }
            : undefined,
        },
      );
    }
  }

  const apiKey = resolveGeminiApiKey(req);
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "No Gemini API key configured. Add your key via the API Key button in the header or set GEMINI_API_KEY on the server.",
        code: "MISSING_API_KEY",
      },
      { status: 401 },
    );
  }

  let body: GenerateRequestBody;
  try {
    body = (await req.json()) as GenerateRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (
    !body.topic ||
    typeof body.topic !== "string" ||
    body.topic.trim().length < 3
  ) {
    return NextResponse.json(
      { error: "Please enter a song or film concept (at least 3 characters)." },
      { status: 400 },
    );
  }

  if (
    body.topic.length > 2000 ||
    (body.context && body.context.length > 6000)
  ) {
    return NextResponse.json(
      { error: "Input exceeds maximum allowed length." },
      { status: 400 },
    );
  }

  const abuse = checkContentAbuse({
    topic: body.topic,
    context: body.context,
    refinement: body.refinement,
    credits: body.credits,
  });
  if (!abuse.allowed) {
    return NextResponse.json({ error: abuse.reason }, { status: abuse.status });
  }

  const isRefinement = Boolean(
    body.refinement?.trim() && body.previousInteractionId,
  );

  // Serve repeated identical non-refinement requests (e.g. preset clicks) from short-TTL cache
  const cacheKey = [
    "generate",
    body.format,
    body.tone,
    body.topic.trim().toLowerCase(),
    (body.context ?? "").trim().toLowerCase(),
    (body.credits ?? "").trim().toLowerCase(),
    (body.duration ?? "").trim().toLowerCase(),
  ];
  if (!isRefinement && !body.refinement?.trim() && !usingCustomKey) {
    const cached = getCachedResponse<GenerateResponseBody>(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }
  }

  const basePrompt = buildGeneratePrompt(body);

  try {
    const result = await runStructuredGemini<ReleaseKit>({
      apiKey,
      systemInstruction: STUDIO_SYSTEM_INSTRUCTION,
      input: isRefinement
        ? `Refine the previous release kit with this creative direction while keeping the full structured JSON format:\n${body.refinement!.trim()}`
        : body.refinement?.trim()
          ? `${basePrompt}\n\nAdditional direction: ${body.refinement.trim()}`
          : basePrompt,
      fallbackInput: body.refinement?.trim()
        ? `${basePrompt}\n\nAdditional refinement direction: ${body.refinement.trim()}`
        : basePrompt,
      previousInteractionId: isRefinement
        ? body.previousInteractionId
        : undefined,
      schema: RELEASE_KIT_JSON_SCHEMA,
    });

    const payload: GenerateResponseBody = {
      kit: normalizeKit(result.data),
      interactionId: result.interactionId,
      model: result.model,
    };

    if (!isRefinement && !body.refinement?.trim() && !usingCustomKey) {
      setCachedResponse(cacheKey, payload);
    }

    return NextResponse.json(payload);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to generate release kit.";
    const status =
      message.includes("API_KEY_INVALID") || message.includes("401")
        ? 401
        : message.includes("PROHIBITED_CONTENT") || message.includes("SAFETY")
          ? 400
          : message.includes("429") || message.includes("RESOURCE_EXHAUSTED")
            ? 429
            : 502;

    return NextResponse.json({ error: message }, { status });
  }
}
