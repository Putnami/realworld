import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../specs/e2e/playwright.base';

// `putnami test --projects conduit --e2e` serves the app on a free port with a fresh
// database and hands its address in BASE_URL; the suite reaches the API at API_BASE.
const baseURL = process.env['BASE_URL'] ?? 'http://127.0.0.1:3000';
// The suite reads these when its helpers load, in the workers this process starts.
process.env['TEST_MODE'] ??= 'ssr';
process.env['API_BASE'] ??= `${baseURL}/api`;

export default defineConfig({
  ...baseConfig,
  testDir: '../../../specs/e2e',
  outputDir: './.e2e/results',
  reporter: [['list'], ['html', { outputFolder: './.e2e/report', open: 'never' }]],
  use: { ...baseConfig.use, baseURL },
});
