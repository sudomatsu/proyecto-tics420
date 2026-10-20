import Anthropic from "@anthropic-ai/sdk";
import { extractJson } from "./parse";

const DEFAULT_MODEL = "claude-sonnet-5-5";
/** Cap wait so stage routes fall back to the deterministic generator instead of hanging. */
const DEFAULT_TIMEOUT_MS = 40_000;

export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export function getAnthropicModel(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
}

function getClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY no configurada. Agrégala en .env.local para usar Claude.",
    );
  }
  return new Anthropic({ apiKey, timeout: DEFAULT_TIMEOUT_MS });
}

/** Sonnet/Haiku 5.x default to high effort + adaptive thinking (slow for JSON). */
function wantsLowLatencyJson(model: string): boolean {
  return /claude-(sonnet|haiku)-5/.test(model);
}

export async function completeText(input: {
  system: string;
  user: string;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<string> {
  const client = getClient();
  const model = getAnthropicModel();
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const params: Anthropic.MessageCreateParams = {
    model,
    max_tokens: input.maxTokens ?? 8192,
    system: input.system,
    messages: [{ role: "user", content: input.user }],
  };

  // Sonnet/Haiku 5.x: temperature is rejected; use low effort + no up-front thinking.
  if (wantsLowLatencyJson(model)) {
    params.thinking = { type: "between_tools" };
    params.output_config = { effort: "low" };
  } else {
    params.temperature = 0.2;
  }

  const response = await client.messages.create(params, { timeout: timeoutMs });

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("\n")
    .trim();

  if (!text) {
    throw new Error("Claude devolvió una respuesta vacía");
  }
  return text;
}

export async function completeJson<T>(input: {
  system: string;
  user: string;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<T> {
  const text = await completeText({
    ...input,
    system: `${input.system}\n\nResponde ÚNICAMENTE con JSON válido (sin markdown ni explicación).`,
  });
  return extractJson(text) as T;
}
