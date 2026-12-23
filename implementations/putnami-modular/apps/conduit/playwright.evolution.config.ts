import { defineConfig } from '@playwright/test';
import brief from './playwright.brief.config';

/** The evolution task's suite (bookmarks), with the brief's settings. */
export default defineConfig({
  ...brief,
  testDir: '../../../../experiments/next-vs-putnami/evolution',
});
