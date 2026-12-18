import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../specs/e2e/playwright.base';

/**
 * The shared RealWorld E2E suite, run unmodified against this application in `ssr` mode:
 *
 *   TEST_MODE=ssr API_BASE=http://localhost:3000/api NODE_PATH=$PWD/conduit/node_modules \
 *     playwright test --config playwright.config.ts
 *
 * BASE_URL names a server already running (such as `putnami serve`'s http://conduit.localhost:3000);
 * without it, the suite starts the production executable on port 3000.
 */
const baseURL = process.env['BASE_URL'] ?? 'http://localhost:3000';

export default defineConfig({
  ...baseConfig,
  testDir: '../../specs/e2e',
  outputDir: './.playwright/results',
  reporter: [['list'], ['html', { outputFolder: './.playwright/report', open: 'never' }]],
  use: { ...baseConfig.use, baseURL },
  webServer: process.env['BASE_URL']
    ? undefined
    : {
        command: 'cd conduit && NODE_ENV=production PORT=3000 ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64',
        url: 'http://localhost:3000/api/tags',
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
