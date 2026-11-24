import { expect, test } from "@playwright/test";
import {
  authSkipReason,
  hasAuthCredentials,
  signInWithPassword,
} from "./helpers/auth";

test.describe("flujos autenticados", () => {
  test.beforeEach(({ }, testInfo) => {
    if (!hasAuthCredentials()) {
      testInfo.skip(true, authSkipReason());
    }
  });

  test("con sesión llega al dashboard", async ({ page }) => {
    await signInWithPassword(page);
    await expect(page.getByText(/Ideator|proyectos|proyecto/i).first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test("API /api/me con sesión → 200", async ({ page, request }) => {
    await signInWithPassword(page);
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const res = await request.get("/api/me", {
      headers: { Cookie: cookieHeader },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.userId).toBeTruthy();
  });

  test("proyecto ajeno inexistente para el usuario → 403 o 404", async ({
    page,
    request,
  }) => {
    await signInWithPassword(page);
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const res = await request.get("/api/projects/proj_definitely_not_yours", {
      headers: { Cookie: cookieHeader },
    });
    // Anti-IDOR: proyecto inexistente → 404; si existiera sin membership → 403.
    expect([403, 404]).toContain(res.status());
  });
});
