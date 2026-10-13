import { ensureUser } from "@/lib/projects/users";
import { acceptInvitation } from "@/lib/projects/service";
import { jsonError, jsonOk } from "@/lib/projects/http";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const invitation = await acceptInvitation(user, id);
    return jsonOk({ invitation });
  } catch (error) {
    return jsonError(error);
  }
}
