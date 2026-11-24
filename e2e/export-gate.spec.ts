import { expect, test } from "@playwright/test";
import {
  authSkipReason,
  hasAuthCredentials,
  signInWithPassword,
} from "./helpers/auth";

/**
 * Gate de export: sin proyecto válido → 422 (autenticado).
 * Sin sesión sigue siendo 401 (ver export-api.spec.ts).
 */
test.describe("export gate (autenticado)", () => {
  test.beforeEach(({ }, testInfo) => {
    if (!hasAuthCredentials()) {
      testInfo.skip(true, authSkipReason());
    }
  });

  test("generate export de proyecto inexistente → 403/404 (no 200)", async ({
    page,
    request,
  }) => {
    await signInWithPassword(page);
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const res = await request.post(
      "/api/projects/proj_missing_gate/export/generate",
      { headers: { Cookie: cookieHeader } },
    );
    expect([403, 404]).toContain(res.status());
  });

  test("crear proyecto y generate sin pipeline → 422", async ({
    page,
    request,
  }) => {
    await signInWithPassword(page);
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");

    const create = await request.post("/api/projects", {
      headers: {
        Cookie: cookieHeader,
        "Content-Type": "application/json",
      },
      data: { name: `E2E Gate ${Date.now()}` },
    });
    expect(create.status()).toBeLessThan(300);
    const created = await create.json();
    const projectId = created.project?.id as string | undefined;
    expect(projectId).toBeTruthy();

    const gen = await request.post(
      `/api/projects/${projectId}/export/generate`,
      { headers: { Cookie: cookieHeader } },
    );
    expect(gen.status()).toBe(422);
    const body = await gen.json();
    expect(String(body.error ?? body.message ?? "")).toMatch(
      /bloquead|gate|válid|valid|export/i,
    );
  });
});
