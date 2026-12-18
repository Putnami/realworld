// Runs the shared RealWorld E2E suite (specs/e2e) against this app in `ssr`
// mode. Start the app with `encore run` first, or let webServer start it.
import { defineConfig } from "@playwright/test";
import { baseConfig } from "../../specs/e2e/playwright.base";

// Under `encore run`, the browser reaches the `web` gateway at
// web.localhost:4000 (Chromium resolves *.localhost itself). The test runner's
// API calls go through Node, which does not, so they use the path form
// localhost:4000/web of the same gateway.
const baseURL = process.env.BASE_URL ?? "http://web.localhost:4000";

process.env.TEST_MODE ??= "ssr";
process.env.API_BASE ??= "http://localhost:4000/web/api";

export default defineConfig({
  ...baseConfig,
  testDir: "../../specs/e2e",
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",
  use: { ...baseConfig.use, baseURL },
  webServer: {
    command: "encore run --ui plain",
    url: "http://localhost:4000/web/healthz",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
