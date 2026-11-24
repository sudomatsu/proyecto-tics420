/**
 * Variables esperadas para E2E (ver README Sprint 10).
 * Playwright arranca `next dev` con ANTHROPIC_API_KEY vacío → generadores deterministas.
 */
export function requireBaseUrl(): string {
  return process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
}

export function hasClerkKeys(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
      process.env.CLERK_SECRET_KEY,
  );
}

/** Testing Token de Clerk (opcional). Sin él, los specs autenticados se saltan. */
export function clerkTestingToken(): string | undefined {
  return process.env.CLERK_TESTING_TOKEN || undefined;
}
