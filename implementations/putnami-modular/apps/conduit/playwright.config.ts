import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../../specs/e2e/playwright.base';

/**
 * The shared RealWorld E2E suite, unmodified, against this application.
 * Run in `ssr` mode: TEST_MODE=ssr API_BASE=http://localhost:3000/api.
 */
const port = Number(process.env['PORT'] ?? 3000);

export default defineConfig({
  ...baseConfig,
  testDir: join(__dirname, '../../../../specs/e2e'),
  // Test artifacts go outside the project: `putnami serve` restarts on any file written under it.
  outputDir: join(__dirname, '../../.putnami/e2e/test-results'),
  reporter: [['list'], ['html', { open: 'never', outputFolder: join(__dirname, '../../.putnami/e2e/report') }]],
  use: { ...baseConfig.use, baseURL: `http://localhost:${port}` },
  webServer: {
    command: `putnami serve conduit --port ${port} --no-watch`,
    url: `http://localhost:${port}/api/tags`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
