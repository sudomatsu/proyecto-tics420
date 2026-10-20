import { assistDefinitionWithClaude } from "@/lib/definition";
import { jsonError, jsonOk } from "@/lib/projects/http";
import { ensureUser } from "@/lib/projects/users";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const body = (await request.json()) as {
      idea?: string;
      version?: number;
      modifications?: string;
    };
    const payload = await assistDefinitionWithClaude(
      user,
      id,
      body.idea ?? "",
      body.version ?? 0,
      body.modifications,
    );
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}
