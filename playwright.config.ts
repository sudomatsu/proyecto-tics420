import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";

loadEnv({ path: resolve(process.cwd(), ".env.local") });

// Forzar IPv4: `localhost` → ::1 choca si Next solo escucha en 127.0.0.1.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  timeout: 60_000,
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        // Escucha en 0.0.0.0 para aceptar 127.0.0.1 y evitar ECONNRESET IPv6.
        command:
          process.env.PLAYWRIGHT_WEB_SERVER_CMD ??
          "npx next start --hostname 0.0.0.0 --port 3000",
        url: `${baseURL}/api/health`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        env: {
          ...process.env,
          // Deterministic generators in e2e (no Claude spend).
          ANTHROPIC_API_KEY: "",
          CI: process.env.CI ?? "1",
        },
      },
});
