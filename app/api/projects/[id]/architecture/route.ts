import {
  getArchitectureSpec,
  updateArchitectureSpec,
  type ArchitectureSpecDocument,
} from "@/lib/architecture";
import { jsonError, jsonOk } from "@/lib/projects/http";
import { ensureUser } from "@/lib/projects/users";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const payload = await getArchitectureSpec(user, id);
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const body = (await request.json()) as Partial<ArchitectureSpecDocument> & {
      version?: number;
      selectedId?: string;
    };
    const payload = await updateArchitectureSpec(
      user,
      id,
      {
        explanation: body.explanation,
        catalog: body.catalog,
        selectedId: body.selectedId,
        stack: body.stack,
        observability: body.observability,
        security: body.security,
      },
      body.version ?? 0,
    );
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}
