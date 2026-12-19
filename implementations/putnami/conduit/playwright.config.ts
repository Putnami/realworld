import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../specs/e2e/playwright.base';

const port = Number(process.env['E2E_PORT'] ?? 3000);
const baseURL = `http://localhost:${port}`;

/**
 * The shared RealWorld E2E suite, unmodified, in `ssr` mode against this app.
 * Run with TEST_MODE=ssr API_BASE=http://localhost:3000/api (see README.md).
 */
export default defineConfig({
  ...baseConfig,
  testDir: '../../../specs/e2e',
  outputDir: '.e2e/results',
  reporter: [['list'], ['html', { outputFolder: '.e2e/report', open: 'never' }]],
  use: { ...baseConfig.use, baseURL },
  webServer: {
    command: `putnami serve conduit --port ${port}`,
    url: `${baseURL}/api/tags`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
