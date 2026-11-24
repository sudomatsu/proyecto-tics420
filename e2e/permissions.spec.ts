import { expect, test } from "@playwright/test";

/**
 * Permisos vía API sin sesión (401).
 * Acceso denegado a proyecto ajeno (403) se valida en checklist manual Sprint 2
 * y en unitarias de access; con Clerk Testing Token se puede ampliar aquí.
 */
test.describe("permisos y colaboración (API)", () => {
  test("invitar sin auth → 401", async ({ request }) => {
    const res = await request.post("/api/projects/proj_x/invitations", {
      data: { email: "viewer@example.com", role: "VIEWER" },
    });
    expect(res.status()).toBe(401);
  });

  test("miembros sin auth → 401", async ({ request }) => {
    const res = await request.get("/api/projects/proj_x/members");
    expect(res.status()).toBe(401);
  });

  test("export generate con id inventado sin auth → 401 (no 422 de gate)", async ({
    request,
  }) => {
    const res = await request.post("/api/projects/proj_missing/export/generate");
    expect(res.status()).toBe(401);
  });
});
