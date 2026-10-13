import { auth } from "@clerk/nextjs/server";

/**
 * Returns the authenticated Clerk user id, or null when there is no session.
 */
export async function getAuthenticatedUserId(): Promise<string | null> {
  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated || !userId) {
    return null;
  }
  return userId;
}
