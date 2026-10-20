import type { MemberRole } from "@/generated/prisma/client";

export const EDIT_ROLES: MemberRole[] = ["OWNER", "EDITOR"];

export function canEditRole(role: MemberRole) {
  return EDIT_ROLES.includes(role);
}
