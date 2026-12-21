import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../../specs/e2e/playwright.base';

const port = process.env['PORT'] ?? '3100';
const baseURL = process.env['BASE_URL'] ?? `http://127.0.0.1:${port}`;

/**
 * The shared RealWorld E2E suite, unmodified, in `ssr` mode against the conduit application.
 * Start the application first (`putnami serve conduit --port 3100`, or the production executable), then run
 * `TEST_MODE=ssr API_BASE=http://127.0.0.1:3100/api playwright test` from apps/conduit, with NODE_PATH=node_modules so that the suite resolves @playwright/test.
 */
export default defineConfig({
  ...baseConfig,
  testDir: '../../../../specs/e2e',
  reporter: [['list']],
  // Outside the project: `putnami serve` watches the project folder and restarts on every new file.
  outputDir: '../../.playwright/test-results',
  use: { ...baseConfig.use, baseURL },
});
