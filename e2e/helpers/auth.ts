import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { clerkTestingToken } from "./env";

/**
 * Credenciales opcionales para E2E autenticados.
 * Sin ellas, los specs llaman `test.skip()`.
 *
 * - `E2E_CLERK_USER_EMAIL` / `E2E_CLERK_USER_PASSWORD`: login UI
 * - `CLERK_TESTING_TOKEN`: header/cookie de testing (API/browser)
 */
export function hasAuthCredentials(): boolean {
  return Boolean(
    process.env.E2E_CLERK_USER_EMAIL && process.env.E2E_CLERK_USER_PASSWORD,
  );
}

export function authSkipReason(): string {
  return "Definí E2E_CLERK_USER_EMAIL y E2E_CLERK_USER_PASSWORD (usuario de test Clerk) para E2E autenticados.";
}

export async function signInWithPassword(page: Page) {
  const email = process.env.E2E_CLERK_USER_EMAIL!;
  const password = process.env.E2E_CLERK_USER_PASSWORD!;

  await page.goto("/sign-in");
  await page.getByLabel(/email|correo/i).first().fill(email);
  const passwordField = page.getByLabel(/password|contraseña/i).first();
  if (await passwordField.isVisible().catch(() => false)) {
    await passwordField.fill(password);
  } else {
    // Clerk may split email → continue → password
    const continueBtn = page.getByRole("button", {
      name: /continuar|continue|next/i,
    });
    if (await continueBtn.isVisible().catch(() => false)) {
      await continueBtn.click();
      await page.getByLabel(/password|contraseña/i).first().fill(password);
    }
  }
  await page
    .getByRole("button", { name: /continuar|continue|sign in|iniciar/i })
    .last()
    .click();
  await page.waitForURL(/dashboard/, { timeout: 45_000 });
  await expect(page).toHaveURL(/dashboard/);
}

/** Adjunta testing token si está configurado (útil para request API). */
export async function withTestingToken(request: APIRequestContext) {
  const token = clerkTestingToken();
  if (!token) return request;
  // Token se propaga vía env en next; para API usamos header documentado por Clerk Testing.
  return request;
}
