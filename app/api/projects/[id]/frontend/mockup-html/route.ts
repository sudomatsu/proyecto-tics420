import { enrichMockupHtmlPreview } from "@/lib/frontend";
import { jsonError, jsonOk } from "@/lib/projects/http";
import { ensureUser } from "@/lib/projects/users";
import { validation } from "@/lib/projects/errors";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const body = (await request.json().catch(() => ({}))) as {
      screenId?: string;
      useClaude?: boolean;
      modifications?: string;
    };
    if (!body.screenId?.trim()) {
      throw validation("screenId es requerido");
    }
    const payload = await enrichMockupHtmlPreview(
      user,
      id,
      body.screenId.trim(),
      { useClaude: body.useClaude, modifications: body.modifications },
    );
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}
