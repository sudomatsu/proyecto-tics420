import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    project: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      updateMany: vi.fn(),
    },
    projectMember: {
      findUnique: vi.fn(),
    },
    auditEvent: {
      create: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import { updateProjectName } from "@/lib/projects/service";
import type { User } from "@/generated/prisma/client";

const user = {
  id: "user_1",
  clerkUserId: "clerk_1",
  email: "owner@example.com",
  createdAt: new Date(),
} satisfies User;

describe("updateProjectName concurrency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.project.findUnique).mockResolvedValue({
      id: "proj_1",
    } as never);
    vi.mocked(prisma.projectMember.findUnique).mockResolvedValue({
      id: "mem_1",
      projectId: "proj_1",
      userId: user.id,
      role: "OWNER",
      createdAt: new Date(),
      user,
    } as never);
  });

  it("returns CONFLICT when version does not match", async () => {
    vi.mocked(prisma.project.updateMany).mockResolvedValue({ count: 0 });

    await expect(
      updateProjectName(user, "proj_1", "Nuevo nombre", 1),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      status: 409,
    });
  });

  it("increments version on successful update", async () => {
    vi.mocked(prisma.project.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.project.findUniqueOrThrow).mockResolvedValue({
      id: "proj_1",
      name: "Nuevo nombre",
      createdById: user.id,
      version: 2,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);
    vi.mocked(prisma.auditEvent.create).mockResolvedValue({
      id: "aud_1",
      projectId: "proj_1",
      actorUserId: user.id,
      action: "project.updated",
      summary: 'Nombre actualizado a "Nuevo nombre"',
      createdAt: new Date(),
    } as never);

    const project = await updateProjectName(
      user,
      "proj_1",
      "Nuevo nombre",
      1,
    );
    expect(project.version).toBe(2);
    expect(prisma.auditEvent.create).toHaveBeenCalled();
  });
});
