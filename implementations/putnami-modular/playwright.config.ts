import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../specs/e2e/playwright.base';

const port = process.env['PORT'] ?? '3000';
const baseURL = process.env['BASE_URL'] ?? `http://127.0.0.1:${port}`;

/**
 * The shared RealWorld E2E suite against the conduit application, in `ssr` mode.
 * Run from this folder (see REPORT.md): it reuses a running server, or starts the
 * production executable when E2E_START is set.
 */
export default defineConfig({
  ...baseConfig,
  testDir: '../../specs/e2e',
  reporter: [['list'], ['html', { open: 'never', outputFolder: '.putnami/playwright-report' }]],
  outputDir: '.putnami/playwright-results',
  use: { ...baseConfig.use, baseURL },
  webServer: process.env['E2E_START']
    ? {
        command: process.env['E2E_START'],
        url: `${baseURL}/api/tags`,
        reuseExistingServer: true,
        timeout: 120_000,
      }
    : undefined,
});
