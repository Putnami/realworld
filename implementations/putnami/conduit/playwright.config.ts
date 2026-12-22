import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../specs/e2e/playwright.base';

/**
 * The shared RealWorld E2E suite, run in `ssr` mode against this app.
 * Start the app first (`putnami serve conduit --port 3000`), or set BASE_URL to where it listens.
 */
const baseURL = process.env['BASE_URL'] ?? 'http://127.0.0.1:3000';

export default defineConfig({
  ...baseConfig,
  testDir: '../../../specs/e2e',
  reporter: [['list']],
  outputDir: '.gen/playwright',
  use: { ...baseConfig.use, baseURL },
});
