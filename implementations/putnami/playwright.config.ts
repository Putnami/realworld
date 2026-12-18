import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../specs/e2e/playwright.base';

/**
 * The shared RealWorld E2E suite, unmodified, against this app in `ssr` mode.
 * BASE_URL names a running server; without it, the production executable starts on port 3100
 * (build it first with `putnami build --projects conduit --types --compile`; DATABASE_URL names the database).
 */
const port = Number(process.env['E2E_PORT'] ?? 3100);
const baseURL = process.env['BASE_URL'] ?? `http://localhost:${port}`;

process.env['TEST_MODE'] ??= 'ssr';
process.env['API_BASE'] ??= `${baseURL}/api`;

export default defineConfig({
  ...baseConfig,
  testDir: '../../specs/e2e',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: { ...baseConfig.use, baseURL },
  webServer: process.env['BASE_URL']
    ? undefined
    : {
        command: `cd conduit && NODE_ENV=production PORT=${port} ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64`,
        url: `${baseURL}/api/tags`,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
