import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** The evolution task's bookmarks spec, with the settings of the main E2E config. */
export default defineConfig({
  ...base,
  testDir: '../../experiments/next-vs-putnami/evolution',
  outputDir: '.e2e/evolution-results',
  reporter: [['list']],
});
