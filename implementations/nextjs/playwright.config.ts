import { defineConfig } from "@playwright/test";
import { baseConfig } from "../../specs/e2e/playwright.base";

const PORT = Number(process.env.PORT ?? 3000);
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  ...baseConfig,
  testDir: "../../specs/e2e",
  reporter: [["list"], ["html", { open: "never" }]],
  use: { ...baseConfig.use, baseURL },
  webServer: {
    // Production server; run `npm run build` first.
    command: `npm run start -- -p ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { INSECURE_COOKIES: "1" },
  },
});
