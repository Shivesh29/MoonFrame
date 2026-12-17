import { NextResponse } from "next/server";
import {
  resolveGeminiApiKey,
  runStructuredGemini,
} from "@/lib/gemini-client";
import {
  buildGeneratePrompt,
  RELEASE_KIT_JSON_SCHEMA,
  STUDIO_SYSTEM_INSTRUCTION,
} from "@/lib/gemini-schema";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { GenerateRequestBody, ReleaseKit } from "@/lib/types";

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
  const ip = getClientIp(req.headers);
  const rate = checkRateLimit(`generate:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit reached. Please wait ${rate.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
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
    body.topic.trim().length < 5
  ) {
    return NextResponse.json(
      { error: "Please enter a song or film concept (at least 5 characters)." },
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

  const isRefinement = Boolean(
    body.refinement?.trim() && body.previousInteractionId,
  );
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

    return NextResponse.json({
      kit: normalizeKit(result.data),
      interactionId: result.interactionId,
      model: result.model,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to generate release kit.";
    const status =
      message.includes("API_KEY_INVALID") || message.includes("401")
        ? 401
        : message.includes("429") || message.includes("RESOURCE_EXHAUSTED")
          ? 429
          : 502;

    return NextResponse.json({ error: message }, { status });
  }
}
