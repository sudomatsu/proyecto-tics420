import { expect, test } from "@playwright/test";

test.describe("autenticación", () => {
  test("API /api/me sin sesión → 401", async ({ request }) => {
    const res = await request.get("/api/me");
    expect(res.status()).toBe(401);
  });

  test("API proyecto sin sesión → 401", async ({ request }) => {
    const res = await request.get("/api/projects/proj_missing");
    expect(res.status()).toBe(401);
  });

  test("dashboard sin sesión redirige a sign-in", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/sign-in|clerk|\.accounts\./i, { timeout: 30_000 });
    expect(page.url()).toMatch(/sign-in|clerk|accounts/i);
  });
});
