import { ensureUser } from "@/lib/projects/users";
import { listPendingInvitationsForUser } from "@/lib/projects/service";
import { jsonError, jsonOk } from "@/lib/projects/http";

export const instant = false;

export async function GET() {
  try {
    const user = await ensureUser();
    const invitations = await listPendingInvitationsForUser(user);
    return jsonOk({ invitations });
  } catch (error) {
    return jsonError(error);
  }
}
