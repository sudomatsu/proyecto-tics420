import type { MemberRole, ProjectMember, User } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { forbidden, notFound, unauthorized } from "./errors";

const EDIT_ROLES: MemberRole[] = ["OWNER", "EDITOR"];

export type ProjectAccess = {
  user: User;
  member: ProjectMember;
};

export async function getProjectAccess(
  projectId: string,
  userId: string,
): Promise<ProjectAccess | null> {
  const member = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId, userId },
    },
    include: { user: true },
  });

  if (!member) {
    return null;
  }

  return { user: member.user, member };
}

export async function assertProjectExists(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true },
  });
  if (!project) {
    throw notFound("Project not found");
  }
  return project;
}

/**
 * Anti-IDOR: if the project exists but the user is not a member, return 403
 * (not 404) so we don't leak existence via timing alone for authenticated users;
 * unauthenticated callers already get 401 from ensureUser.
 */
export async function assertCanView(
  projectId: string,
  user: User,
): Promise<ProjectAccess> {
  await assertProjectExists(projectId);
  const access = await getProjectAccess(projectId, user.id);
  if (!access) {
    throw forbidden("You do not have access to this project");
  }
  return access;
}

export async function assertCanEdit(
  projectId: string,
  user: User,
): Promise<ProjectAccess> {
  const access = await assertCanView(projectId, user);
  if (!EDIT_ROLES.includes(access.member.role)) {
    throw forbidden("You do not have edit permission on this project");
  }
  return access;
}

export function requireUser(user: User | null | undefined): User {
  if (!user) {
    throw unauthorized();
  }
  return user;
}

export function canEditRole(role: MemberRole) {
  return EDIT_ROLES.includes(role);
}
