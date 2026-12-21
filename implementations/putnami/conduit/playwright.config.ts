import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../specs/e2e/playwright.base';

/**
 * The shared RealWorld E2E suite, in `ssr` mode, against this application:
 * TEST_MODE=ssr API_BASE=http://127.0.0.1:3000/api, with the app served on port 3000
 * (`putnami serve conduit --port 3000`, or the production executable with PORT=3000).
 */
const baseURL = process.env['BASE_URL'] ?? 'http://127.0.0.1:3000';

export default defineConfig({
  ...baseConfig,
  testDir: '../../../specs/e2e',
  reporter: [['list']],
  // Outside the project, so that a serve that watches it does not restart on each report.
  outputDir: '../.e2e-results',
  use: { ...baseConfig.use, baseURL },
  webServer: {
    command: 'putnami serve conduit --port 3000 --no-watch',
    url: `${baseURL}/api/tags`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
