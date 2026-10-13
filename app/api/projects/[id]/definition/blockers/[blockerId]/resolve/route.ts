import { resolveBlocker } from "@/lib/definition";
import { jsonError, jsonOk } from "@/lib/projects/http";
import { ensureUser } from "@/lib/projects/users";

export const instant = false;

type RouteContext = {
  params: Promise<{ id: string; blockerId: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id, blockerId } = await context.params;
    const user = await ensureUser();
    const body = (await request.json()) as { answer?: string };
    const payload = await resolveBlocker(
      user,
      id,
      blockerId,
      body.answer ?? "",
    );
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}