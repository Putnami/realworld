import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../../specs/e2e/playwright.base';

/**
 * The shared RealWorld E2E suite, unmodified, in `ssr` mode against this app.
 * `putnami test --projects conduit --e2e` serves the app on a free port and a
 * fresh database, and passes its address in BASE_URL.
 */
const baseURL = process.env['BASE_URL'] ?? 'http://127.0.0.1:3000';
process.env['TEST_MODE'] ??= 'ssr';
process.env['API_BASE'] ??= `${baseURL}/api`;

export default defineConfig({
  ...baseConfig,
  testDir: '../../../../specs/e2e',
  reporter: [['list']],
  use: { ...baseConfig.use, baseURL },
});
