import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../specs/e2e/playwright.base';

/**
 * The shared RealWorld E2E suite, unmodified, against this application in `ssr` mode.
 * `BASE_URL` names a running server (default: the production build on port 3000).
 */
const baseURL = process.env['BASE_URL'] ?? 'http://localhost:3000';

export default defineConfig({
  ...baseConfig,
  testDir: '../../../specs/e2e',
  outputDir: './.gen/e2e-results',
  reporter: [['list'], ['html', { outputFolder: './.gen/e2e-report', open: 'never' }]],
  use: { ...baseConfig.use, baseURL },
});
