import type { MemberRole } from "@/generated/prisma/client";
import { ensureUser } from "@/lib/projects/users";
import { createInvitation } from "@/lib/projects/service";
import { jsonError, jsonOk } from "@/lib/projects/http";
import { validation } from "@/lib/projects/errors";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

const ALLOWED_ROLES: MemberRole[] = ["EDITOR", "VIEWER"];

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const body = (await request.json()) as { email?: string; role?: string };
    const role = body.role as MemberRole | undefined;
    if (!role || !ALLOWED_ROLES.includes(role)) {
      throw validation("role must be EDITOR or VIEWER");
    }
    const invitation = await createInvitation(
      user,
      id,
      body.email ?? "",
      role,
    );
    return jsonOk({ invitation }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
