import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    productDefinition: { findUnique: vi.fn() },
    dataModel: { findUnique: vi.fn() },
    apiSpec: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    project: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    auditEvent: { create: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/db";
import {
  generateOrRegenerateApiSpec,
  updateApiSpec,
} from "@/lib/apispec/service";
import type { User } from "@/generated/prisma/client";
import { EMPTY_SECTIONS } from "@/lib/definition/schema";

const user = {
  id: "user_1",
  clerkUserId: "clerk_1",
  email: "owner@example.com",
  createdAt: new Date(),
} satisfies User;

describe("apispec service", () => {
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

  it("422 si el modelo de datos no está APPROVED", async () => {
    vi.mocked(prisma.productDefinition.findUnique).mockResolvedValue({
      id: "def_1",
      projectId: "proj_1",
      status: "READY",
      version: 1,
      sections: EMPTY_SECTIONS,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);
    vi.mocked(prisma.dataModel.findUnique).mockResolvedValue({
      id: "dm_1",
      projectId: "proj_1",
      status: "DRAFT",
      version: 1,
      explanation: "x",
      entities: [],
      relations: [],
      approvedAt: null,
      approvedById: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);

    await expect(
      generateOrRegenerateApiSpec(user, "proj_1"),
    ).rejects.toMatchObject({
      code: "UNPROCESSABLE",
      status: 422,
    });
  });

  it("409 si la versión no coincide", async () => {
    vi.mocked(prisma.productDefinition.findUnique).mockResolvedValue({
      id: "def_1",
      projectId: "proj_1",
      status: "READY",
      version: 1,
      sections: EMPTY_SECTIONS,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);
    vi.mocked(prisma.dataModel.findUnique).mockResolvedValue({
      id: "dm_1",
      projectId: "proj_1",
      status: "APPROVED",
      version: 1,
      explanation: "ok",
      entities: [
        {
          id: "ent_user",
          name: "User",
          justification: "base",
          attributes: [
            {
              name: "id",
              type: "uuid",
              isPk: true,
              isFk: false,
              required: true,
              unique: true,
              indexed: true,
            },
          ],
        },
      ],
      relations: [],
      approvedAt: new Date(),
      approvedById: user.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);
    vi.mocked(prisma.apiSpec.findUnique).mockResolvedValue({
      id: "api_1",
      projectId: "proj_1",
      status: "DRAFT",
      version: 5,
      explanation: "ok",
      endpoints: [],
      approvedAt: null,
      approvedById: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);

    await expect(
      updateApiSpec(user, "proj_1", { explanation: "nuevo" }, 1),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      status: 409,
    });
  });

  it("422 si se intenta editar una API APPROVED", async () => {
    vi.mocked(prisma.productDefinition.findUnique).mockResolvedValue({
      id: "def_1",
      projectId: "proj_1",
      status: "READY",
      version: 1,
      sections: EMPTY_SECTIONS,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);
    vi.mocked(prisma.dataModel.findUnique).mockResolvedValue({
      id: "dm_1",
      projectId: "proj_1",
      status: "APPROVED",
      version: 1,
      explanation: "ok",
      entities: [],
      relations: [],
      approvedAt: new Date(),
      approvedById: user.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);
    vi.mocked(prisma.apiSpec.findUnique).mockResolvedValue({
      id: "api_1",
      projectId: "proj_1",
      status: "APPROVED",
      version: 2,
      explanation: "ok",
      endpoints: [],
      approvedAt: new Date(),
      approvedById: user.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);

    await expect(
      updateApiSpec(user, "proj_1", { explanation: "x" }, 2),
    ).rejects.toMatchObject({
      code: "UNPROCESSABLE",
      status: 422,
    });
  });
});
