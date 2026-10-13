import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    productDefinition: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    blockingQuestion: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    project: {
      findUnique: vi.fn(),
    },
    projectMember: {
      findUnique: vi.fn(),
    },
    auditEvent: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/db";
import {
  markDefinitionReady,
  updateDefinition,
} from "@/lib/definition/service";
import type { User } from "@/generated/prisma/client";
import { EMPTY_SECTIONS } from "@/lib/definition/schema";

const user = {
  id: "user_1",
  clerkUserId: "clerk_1",
  email: "owner@example.com",
  createdAt: new Date(),
} satisfies User;

describe("definition service guards", () => {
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

  it("devuelve CONFLICT cuando la versión no coincide", async () => {
    vi.mocked(prisma.productDefinition.findUnique).mockResolvedValue({
      id: "def_1",
      projectId: "proj_1",
      status: "BLOCKED",
      version: 3,
      sections: EMPTY_SECTIONS,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);

    await expect(
      updateDefinition(user, "proj_1", { problema: "X" }, 1),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      status: 409,
    });
  });

  it("devuelve UNPROCESSABLE al marcar ready con blockers", async () => {
    vi.mocked(prisma.productDefinition.findUnique).mockResolvedValue({
      id: "def_1",
      projectId: "proj_1",
      status: "BLOCKED",
      version: 1,
      sections: EMPTY_SECTIONS,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);

    await expect(markDefinitionReady(user, "proj_1")).rejects.toMatchObject({
      code: "UNPROCESSABLE",
      status: 422,
    });
  });

  it("devuelve FORBIDDEN si el usuario no es miembro", async () => {
    vi.mocked(prisma.projectMember.findUnique).mockResolvedValue(null);

    await expect(
      updateDefinition(user, "proj_1", { problema: "X" }, 1),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });
});
