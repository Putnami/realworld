import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../../specs/e2e/playwright.base';

const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:3300';
process.env.TEST_MODE ??= 'ssr';
process.env.API_BASE ??= `${baseURL}/api`;

/** The oracles of the change requests, against a server that runs. `run.sh` starts one and calls this. */
export default defineConfig({
  ...baseConfig,
  testDir: '.',
  reporter: [['list']],
  retries: 0,
  outputDir: process.env.PLAYWRIGHT_OUTPUT ?? '/tmp/conduit-oracles',
  use: { ...baseConfig.use, baseURL, trace: 'off', screenshot: 'off' },
});
