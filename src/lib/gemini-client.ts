import { GoogleGenAI } from "@google/genai";

export const TEXT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite",
  "gemma-4-31b-it",
] as const;

export function resolveGeminiApiKey(req: Request): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  if (headerKey) return headerKey;
  return (
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    null
  );
}

export function isRetryableModelError(err: unknown): boolean {
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: unknown }).status)
      : undefined;
  if (status === 429 || status === 503 || status === 502 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : "";
  return (
    name.includes("Timeout") ||
    msg.includes("timed out") ||
    msg.includes("503") ||
    msg.includes("429") ||
    msg.includes("service_unavailable") ||
    msg.includes("high demand") ||
    msg.includes("RESOURCE_EXHAUSTED")
  );
}

export type GeminiContentInput =
  | string
  | Array<
      | { type: "text"; text: string }
      | { type: "video"; uri: string }
    >;

export interface StructuredInteractionOptions {
  apiKey: string;
  systemInstruction: string;
  input: GeminiContentInput;
  schema: Record<string, unknown>;
  previousInteractionId?: string;
  fallbackInput?: GeminiContentInput;
}

export async function runStructuredGemini<T>({
  apiKey,
  systemInstruction,
  input,
  schema,
  previousInteractionId,
  fallbackInput,
}: StructuredInteractionOptions): Promise<{
  data: T;
  interactionId: string;
  model: string;
}> {
  const isMultimodal = Array.isArray(input);
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: isMultimodal ? 25_000 : 12_000 },
  });
  const responseFormat = {
    type: "text" as const,
    mime_type: "application/json" as const,
    schema,
  };
  // Disable SDK internal request.clone() retry (triggers TypeError: unusable in Node 22 on 503/429)
  const requestOptions = { retries: { strategy: "none" as const } };

  let lastError: unknown = null;

  for (const model of TEXT_MODELS) {
    try {
      let interaction;

      if (previousInteractionId) {
        try {
          interaction = await ai.interactions.create(
            {
              model,
              system_instruction: systemInstruction,
              previous_interaction_id: previousInteractionId,
              input,
              store: true,
              response_format: responseFormat,
            },
            requestOptions,
          );
        } catch (refineErr) {
          if (isRetryableModelError(refineErr)) {
            throw refineErr;
          }
          interaction = await ai.interactions.create(
            {
              model,
              system_instruction: systemInstruction,
              input: fallbackInput ?? input,
              store: true,
              response_format: responseFormat,
            },
            requestOptions,
          );
        }
      } else {
        interaction = await ai.interactions.create(
          {
            model,
            system_instruction: systemInstruction,
            input,
            store: true,
            response_format: responseFormat,
          },
          requestOptions,
        );
      }

      const rawText = interaction.output_text;
      if (!rawText) {
        lastError = new Error(`Model ${model} returned an empty response.`);
        continue;
      }

      return {
        data: JSON.parse(rawText) as T,
        interactionId: interaction.id,
        model,
      };
    } catch (err: unknown) {
      lastError = err;
      if (!isRetryableModelError(err)) {
        break;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini request failed.");
}
