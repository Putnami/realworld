import { defineConfig } from '@playwright/test';
import config from './playwright.config';

/** The bookmarks evolution suite, unmodified, with the same server and options as the main suite. */
export default defineConfig({
  ...config,
  testDir: '../../../experiments/next-vs-putnami/evolution',
  outputDir: './.gen/e2e-evolution-results',
});
