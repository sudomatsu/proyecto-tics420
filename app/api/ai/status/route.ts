import { isAiConfigured, getAnthropicModel } from "@/lib/ai";
import { jsonOk } from "@/lib/projects/http";

export const instant = false;

export async function GET() {
  const configured = isAiConfigured();
  return jsonOk({
    configured,
    provider: "anthropic",
    model: configured ? getAnthropicModel() : null,
  });
}
