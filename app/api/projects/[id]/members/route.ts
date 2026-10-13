import { ensureUser } from "@/lib/projects/users";
import { listMembers } from "@/lib/projects/service";
import { jsonError, jsonOk } from "@/lib/projects/http";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const members = await listMembers(user, id);
    return jsonOk({ members });
  } catch (error) {
    return jsonError(error);
  }
}
