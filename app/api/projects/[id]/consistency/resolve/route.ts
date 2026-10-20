import { resolveConsistencyFinding } from "@/lib/consistency";
import { jsonError, jsonOk } from "@/lib/projects/http";
import { ensureUser } from "@/lib/projects/users";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const body = (await request.json()) as {
      findingId?: string;
      resolution?: string;
      version?: number;
    };
    const payload = await resolveConsistencyFinding(
      user,
      id,
      body.findingId ?? "",
      body.resolution ?? "",
      body.version ?? 0,
    );
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}
