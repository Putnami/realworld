import { defineConfig } from "@playwright/test";
import { baseConfig } from "../../specs/e2e/playwright.base";

const port = Number(process.env.PORT ?? 3000);
const baseURL = `http://localhost:${port}`;

/**
 * Runs the shared RealWorld E2E suite (../../specs/e2e) against this app in `ssr` mode:
 *   TEST_MODE=ssr API_BASE=http://localhost:3000/api npm run test:e2e
 * The web server is the production build (`npm run build` first).
 */
export default defineConfig({
  ...baseConfig,
  testDir: "../../specs/e2e",
  outputDir: "./test-results",
  reporter: [["list"], ["html", { outputFolder: "./playwright-report", open: "never" }]],
  use: { ...baseConfig.use, baseURL },
  webServer: {
    command: `npm run start -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
