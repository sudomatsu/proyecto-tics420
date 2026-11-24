import { expect, test } from "@playwright/test";

test.describe("smoke público", () => {
  test("GET /api/health responde ok", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, service: "ideator" });
  });

  test("homepage carga con marca Ideator", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Ideator/i);
    await expect(page.getByText(/Ideator/i).first()).toBeVisible({
      timeout: 15_000,
    });
  });
});
