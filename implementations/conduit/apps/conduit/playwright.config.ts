import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../../specs/e2e/playwright.base';

const baseURL = process.env['BASE_URL'] ?? 'http://127.0.0.1:3100';

// What the RealWorld suite reads: the pages are server-rendered, and the API is under /api.
process.env['TEST_MODE'] ??= 'ssr';
process.env['API_BASE'] ??= `${baseURL}/api`;

/** The shared RealWorld suite, unmodified, and the application's own specs under e2e/. */
export default defineConfig({
  ...baseConfig,
  reporter: [['list']],
  outputDir: '../../.playwright/test-results',
  use: { ...baseConfig.use, baseURL },
  projects: [
    {
      name: 'realworld',
      testDir: '../../../../specs/e2e',
      testMatch: '**/*.spec.ts',
      use: baseConfig.projects?.[0]?.use,
    },
    { name: 'conduit', testDir: './e2e', testMatch: '**/*.e2e.ts', use: baseConfig.projects?.[0]?.use },
  ],
});
