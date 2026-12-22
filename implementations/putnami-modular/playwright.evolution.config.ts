import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** The evolution task's bookmarks suite, with the same server and browser settings as the shared suite. */
export default defineConfig({
  ...base,
  testDir: '../../experiments/next-vs-putnami/evolution',
});
