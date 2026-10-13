import { ensureUser } from "@/lib/projects/users";
import { listAudit } from "@/lib/projects/service";
import { jsonError, jsonOk } from "@/lib/projects/http";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const events = await listAudit(user, id);
    return jsonOk({ events });
  } catch (error) {
    return jsonError(error);
  }
}
