import {
  listUnitTests,
  replaceUnitTests,
} from "@/lib/export";
import { jsonError, jsonOk } from "@/lib/projects/http";
import { ensureUser } from "@/lib/projects/users";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const payload = await listUnitTests(user, id);
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const body = (await request.json()) as { unitTests?: unknown };
    const payload = await replaceUnitTests(user, id, body.unitTests ?? []);
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}
