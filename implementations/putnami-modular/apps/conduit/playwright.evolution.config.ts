import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import config from './playwright.config';

/** The bookmarks evolution suite, unmodified, with the same server and options as the RealWorld suite. */
export default defineConfig({
  ...config,
  testDir: join(__dirname, '../../../../experiments/next-vs-putnami/evolution'),
});
