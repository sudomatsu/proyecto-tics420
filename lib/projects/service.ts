import type { MemberRole, User } from "@/generated/prisma/client";
import { prisma, runTransaction } from "@/lib/db";
import { writeAudit } from "./audit";
import { assertCanEdit, assertCanView } from "./access";
import { conflict, validation } from "./errors";

export async function listProjectsForUser(user: User) {
  return prisma.project.findMany({
    where: {
      members: { some: { userId: user.id } },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      members: {
        where: { userId: user.id },
        select: { role: true },
      },
    },
  });
}

export async function createProject(user: User, name: string) {
  const trimmed = name.trim();
  if (!trimmed) {
    throw validation("Project name is required");
  }

  const project = await runTransaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        name: trimmed,
        createdById: user.id,
        members: {
          create: {
            userId: user.id,
            role: "OWNER",
          },
        },
      },
      include: {
        members: true,
      },
    });

    await tx.auditEvent.create({
      data: {
        projectId: created.id,
        actorUserId: user.id,
        action: "project.created",
        summary: `Proyecto "${created.name}" creado`,
      },
    });

    return created;
  });

  return project;
}

export async function getProjectForUser(user: User, projectId: string) {
  await assertCanView(projectId, user);
  return prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    include: {
      members: {
        include: {
          user: { select: { id: true, email: true, clerkUserId: true } },
        },
      },
    },
  });
}

export async function updateProjectName(
  user: User,
  projectId: string,
  name: string,
  version: number,
) {
  await assertCanEdit(projectId, user);
  const trimmed = name.trim();
  if (!trimmed) {
    throw validation("Project name is required");
  }
  if (!Number.isInteger(version) || version < 1) {
    throw validation("Valid version is required");
  }

  const result = await prisma.project.updateMany({
    where: { id: projectId, version },
    data: {
      name: trimmed,
      version: { increment: 1 },
    },
  });

  if (result.count === 0) {
    throw conflict(
      "El proyecto fue modificado por otro usuario. Recarga e intenta de nuevo.",
    );
  }

  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
  });

  await writeAudit({
    projectId,
    actorUserId: user.id,
    action: "project.updated",
    summary: `Nombre actualizado a "${project.name}"`,
  });

  return project;
}

export async function listMembers(user: User, projectId: string) {
  await assertCanView(projectId, user);
  return prisma.projectMember.findMany({
    where: { projectId },
    include: {
      user: { select: { id: true, email: true, clerkUserId: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function createInvitation(
  user: User,
  projectId: string,
  email: string,
  role: MemberRole,
) {
  await assertCanEdit(projectId, user);

  if (role === "OWNER") {
    throw validation("Cannot invite as OWNER");
  }

  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes("@")) {
    throw validation("Valid email is required");
  }

  const existingMember = await prisma.projectMember.findFirst({
    where: {
      projectId,
      user: { email: normalized },
    },
  });
  if (existingMember) {
    throw conflict("User is already a project member");
  }

  const pending = await prisma.projectInvitation.findFirst({
    where: {
      projectId,
      email: normalized,
      status: "PENDING",
    },
  });
  if (pending) {
    throw conflict("There is already a pending invitation for this email");
  }

  const invitation = await prisma.projectInvitation.create({
    data: {
      projectId,
      email: normalized,
      role,
      invitedById: user.id,
    },
  });

  await writeAudit({
    projectId,
    actorUserId: user.id,
    action: "invitation.created",
    summary: `Invitación enviada a ${normalized} como ${role}`,
  });

  return invitation;
}

export async function listPendingInvitationsForUser(user: User) {
  return prisma.projectInvitation.findMany({
    where: {
      email: user.email.toLowerCase(),
      status: "PENDING",
    },
    include: {
      project: { select: { id: true, name: true } },
      invitedBy: { select: { email: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function acceptInvitation(user: User, invitationId: string) {
  const invitation = await prisma.projectInvitation.findUnique({
    where: { id: invitationId },
  });

  if (!invitation || invitation.status !== "PENDING") {
    throw conflict("Invitation is not available");
  }

  if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
    throw conflict("Invitation email does not match current user");
  }

  const accepted = await runTransaction(async (tx) => {
    const updated = await tx.projectInvitation.update({
      where: { id: invitationId },
      data: { status: "ACCEPTED" },
    });

    await tx.projectMember.upsert({
      where: {
        projectId_userId: {
          projectId: invitation.projectId,
          userId: user.id,
        },
      },
      create: {
        projectId: invitation.projectId,
        userId: user.id,
        role: invitation.role,
      },
      update: {
        role: invitation.role,
      },
    });

    await tx.auditEvent.create({
      data: {
        projectId: invitation.projectId,
        actorUserId: user.id,
        action: "invitation.accepted",
        summary: `${user.email} aceptó la invitación como ${invitation.role}`,
      },
    });

    return updated;
  });

  return accepted;
}

export async function listAudit(user: User, projectId: string) {
  await assertCanView(projectId, user);
  return prisma.auditEvent.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      actor: { select: { email: true } },
    },
  });
}
