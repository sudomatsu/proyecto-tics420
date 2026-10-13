import { currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/db";
import { unauthorized } from "./errors";

export async function ensureUser() {
  const clerk = await currentUser();
  if (!clerk) {
    throw unauthorized();
  }

  const email =
    clerk.primaryEmailAddress?.emailAddress ??
    clerk.emailAddresses[0]?.emailAddress;

  if (!email) {
    throw unauthorized("Authenticated user has no email");
  }

  const normalizedEmail = email.trim().toLowerCase();

  return prisma.user.upsert({
    where: { clerkUserId: clerk.id },
    create: {
      clerkUserId: clerk.id,
      email: normalizedEmail,
    },
    update: {
      email: normalizedEmail,
    },
  });
}
