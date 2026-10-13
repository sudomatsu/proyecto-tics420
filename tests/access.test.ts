import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    project: {
      findUnique: vi.fn(),
    },
    projectMember: {
      findUnique: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import { assertCanEdit, assertCanView } from "@/lib/projects/access";
import type { User } from "@/generated/prisma/client";

const user = {
  id: "user_1",
  clerkUserId: "clerk_1",
  email: "a@example.com",
  createdAt: new Date(),
} satisfies User;

describe("project access guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws FORBIDDEN when project exists but user is not a member", async () => {
    vi.mocked(prisma.project.findUnique).mockResolvedValue({
      id: "proj_1",
    } as never);
    vi.mocked(prisma.projectMember.findUnique).mockResolvedValue(null);

    await expect(assertCanView("proj_1", user)).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("allows VIEWER to view but not edit", async () => {
    vi.mocked(prisma.project.findUnique).mockResolvedValue({
      id: "proj_1",
    } as never);
    vi.mocked(prisma.projectMember.findUnique).mockResolvedValue({
      id: "mem_1",
      projectId: "proj_1",
      userId: user.id,
      role: "VIEWER",
      createdAt: new Date(),
      user,
    } as never);

    await expect(assertCanView("proj_1", user)).resolves.toBeTruthy();
    await expect(assertCanEdit("proj_1", user)).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("allows EDITOR to edit", async () => {
    vi.mocked(prisma.project.findUnique).mockResolvedValue({
      id: "proj_1",
    } as never);
    vi.mocked(prisma.projectMember.findUnique).mockResolvedValue({
      id: "mem_1",
      projectId: "proj_1",
      userId: user.id,
      role: "EDITOR",
      createdAt: new Date(),
      user,
    } as never);

    await expect(assertCanEdit("proj_1", user)).resolves.toMatchObject({
      member: { role: "EDITOR" },
    });
  });

  it("throws NOT_FOUND when project does not exist", async () => {
    vi.mocked(prisma.project.findUnique).mockResolvedValue(null);

    await expect(assertCanView("missing", user)).rejects.toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
  });
});
