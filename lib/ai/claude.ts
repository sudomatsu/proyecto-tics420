import Anthropic from "@anthropic-ai/sdk";
import { extractJson } from "./parse";

/** Haiku 5.5: ~10× más barato que Sonnet para JSON de etapas. Override con ANTHROPIC_MODEL. */
const DEFAULT_MODEL = "claude-haiku-5-5";
/** Cap wait so stage routes fall back to the deterministic generator instead of hanging. */
const DEFAULT_TIMEOUT_MS = 35_000;
const DEFAULT_MAX_TOKENS = 4096;

export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export function getAnthropicModel(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
}

/**
 * Opt-in stages that are expensive and have a solid deterministic fallback.
 * Architecture dumps a full 5-option catalog — off by default.
 * Set ANTHROPIC_ENABLE_ARCHITECTURE=1 to use Claude there.
 */
export function isAiStageEnabled(stage: "architecture"): boolean {
  if (stage === "architecture") {
    return process.env.ANTHROPIC_ENABLE_ARCHITECTURE === "1";
  }
  return true;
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

/** Sonnet/Haiku 5.x default to high effort + adaptive thinking (slow/costly for JSON). */
function wantsLowLatencyJson(model: string): boolean {
  return /claude-(sonnet|haiku)-5/.test(model);
}

function logUsage(
  label: string | undefined,
  model: string,
  usage: Anthropic.Usage | undefined,
  inputChars: number,
) {
  if (!usage) return;
  const inTok = usage.input_tokens ?? 0;
  const outTok = usage.output_tokens ?? 0;
  console.info(
    `[ai] ${label ?? "call"} model=${model} in=${inTok} out=${outTok} total=${inTok + outTok} promptChars≈${inputChars}`,
  );
}

export async function completeText(input: {
  system: string;
  user: string;
  maxTokens?: number;
  timeoutMs?: number;
  /** Etiqueta para logs de costo (ej. apispec, mockup-html). */
  label?: string;
}): Promise<string> {
  const client = getClient();
  const model = getAnthropicModel();
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxTokens = input.maxTokens ?? DEFAULT_MAX_TOKENS;

  const params: Anthropic.MessageCreateParams = {
    model,
    max_tokens: maxTokens,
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

  logUsage(
    input.label,
    model,
    response.usage,
    input.system.length + input.user.length,
  );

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
  label?: string;
}): Promise<T> {
  const text = await completeText({
    ...input,
    system: `${input.system}\nResponde SOLO JSON válido (sin markdown).`,
  });
  return extractJson(text) as T;
}
