import { defineConfig } from "@playwright/test";
import config from "./playwright.config";

/**
 * Runs the bookmarks evolution suite (../../experiments/next-vs-putnami/evolution):
 *   npm run test:e2e:evolution
 */
export default defineConfig({
  ...config,
  testDir: "../../experiments/next-vs-putnami/evolution",
  outputDir: "./test-results/evolution",
  reporter: [["list"], ["html", { outputFolder: "./playwright-report/evolution", open: "never" }]],
});
