import { expect, test } from "@playwright/test";

/**
 * Negativos de export/pipeline vía API sin sesión (401).
 * El happy-path autenticado se cubre en tests/functional (servicios + gate).
 */
test.describe("export y pipeline (API sin sesión)", () => {
  test("export generate sin auth → 401", async ({ request }) => {
    const res = await request.post("/api/projects/proj_x/export/generate");
    expect(res.status()).toBe(401);
  });

  test("export specification sin auth → 401", async ({ request }) => {
    const res = await request.get("/api/projects/proj_x/export/specification");
    expect(res.status()).toBe(401);
  });

  test("datamodel generate sin auth → 401", async ({ request }) => {
    const res = await request.post("/api/projects/proj_x/datamodel/generate");
    expect(res.status()).toBe(401);
  });

  test("definition ready sin auth → 401", async ({ request }) => {
    const res = await request.post("/api/projects/proj_x/definition/ready");
    expect(res.status()).toBe(401);
  });

  test("unit-tests sin auth → 401", async ({ request }) => {
    const res = await request.get("/api/projects/proj_x/export/unit-tests");
    expect(res.status()).toBe(401);
  });

  test("unit-tests suggest sin auth → 401", async ({ request }) => {
    const res = await request.post(
      "/api/projects/proj_x/export/unit-tests/suggest",
    );
    expect(res.status()).toBe(401);
  });
});
