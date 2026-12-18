import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../../specs/e2e/playwright.base';

const port = Number(process.env['PORT'] ?? 3000);
const baseURL = `http://localhost:${port}`;

/**
 * The shared RealWorld E2E suite, unmodified, against this application in `ssr` mode:
 * TEST_MODE=ssr API_BASE=http://localhost:3000/api. It reuses a running server, else
 * starts the production executable (`putnami build --projects conduit --types --compile`).
 */
export default defineConfig({
  ...baseConfig,
  testDir: resolve(__dirname, '../../../../specs/e2e'),
  outputDir: resolve(__dirname, 'test-results'),
  reporter: [['list'], ['html', { outputFolder: resolve(__dirname, 'playwright-report'), open: 'never' }]],
  use: { ...baseConfig.use, baseURL },
  webServer: {
    // The executable reads the client assets from .gen/public of its working directory.
    command: `PORT=${port} ../../.putnami/out/apps/conduit/~build/compile/serve.bundled-linux-x64`,
    cwd: __dirname,
    url: `http://127.0.0.1:${port}/api/tags`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
