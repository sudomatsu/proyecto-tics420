import { ensureUser } from "@/lib/projects/users";
import { getProjectForUser, updateProjectName } from "@/lib/projects/service";
import { jsonError, jsonOk } from "@/lib/projects/http";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const project = await getProjectForUser(user, id);
    return jsonOk({ project });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const body = (await request.json()) as { name?: string; version?: number };
    const project = await updateProjectName(
      user,
      id,
      body.name ?? "",
      body.version ?? 0,
    );
    return jsonOk({ project });
  } catch (error) {
    return jsonError(error);
  }
}
