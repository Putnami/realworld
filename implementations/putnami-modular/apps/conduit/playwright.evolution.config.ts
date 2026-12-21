import { defineConfig } from '@playwright/test';
import config from './playwright.config';

/** The evolution task's oracle (article bookmarks), on the same settings as the shared suite. */
export default defineConfig({
  ...config,
  testDir: '../../../../experiments/next-vs-putnami/evolution',
});
