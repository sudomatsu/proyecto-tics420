import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";

loadEnv({ path: resolve(process.cwd(), ".env.local") });

/**
 * Bind: 0.0.0.0 (next start en 127.0.0.1 cuelga HTTP en este entorno).
 * Health/baseURL: 127.0.0.1 (evitar localhost → ::1).
 */
const HEALTH_HOST = "127.0.0.1";
const PORT = 3000;
const baseURL =
  process.env.PLAYWRIGHT_BASE_URL ?? `http://${HEALTH_HOST}:${PORT}`;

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
        command:
          process.env.PLAYWRIGHT_WEB_SERVER_CMD ??
          "bash scripts/e2e-webserver.sh",
        url: `http://${HEALTH_HOST}:${PORT}/api/health`,
        reuseExistingServer: !process.env.CI,
        timeout: 240_000,
        stdout: "pipe",
        stderr: "pipe",
        env: {
          ...process.env,
          ANTHROPIC_API_KEY: "",
          E2E_BIND_HOST: "0.0.0.0",
          E2E_PORT: String(PORT),
        },
      },
});
