import { defineConfig, devices } from "@playwright/test";

/**
 * E2E config. The dev server runs against a throwaway database
 * (CUSTOMSTUDY_DB_PATH) so tests never touch real data. Specs run serially
 * because they share that single database.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      CUSTOMSTUDY_DB_PATH: "data/test-e2e.db",
      ANTHROPIC_API_KEY: "e2e-placeholder-key",
    },
  },
});
