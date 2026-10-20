import { getConsistencyReport } from "@/lib/consistency";
import { jsonError, jsonOk } from "@/lib/projects/http";
import { ensureUser } from "@/lib/projects/users";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const payload = await getConsistencyReport(user, id);
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}
