import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** The evolution task's bookmarks spec, with the same server and the same @playwright/test. */
export default defineConfig({
  ...base,
  testDir: resolve(__dirname, '../../../../experiments/next-vs-putnami/evolution'),
});
