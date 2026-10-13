import { prisma } from "@/lib/db";

export async function writeAudit(params: {
  projectId: string;
  actorUserId: string;
  action: string;
  summary: string;
}) {
  return prisma.auditEvent.create({
    data: params,
  });
}
