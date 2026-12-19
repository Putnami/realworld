import { defineConfig } from '@playwright/test';
import { baseConfig } from '../../specs/e2e/playwright.base';

/**
 * The shared RealWorld E2E suite in `ssr` mode, against the production
 * executable, on the database DATABASE_URL names. `@playwright/test` resolves from apps/conduit/node_modules:
 * run with `NODE_PATH=apps/conduit/node_modules` (see REPORT.md).
 */
const port = Number(process.env['PORT'] ?? 3000);
const databaseUrl = process.env['DATABASE_URL'] ?? 'postgres://postgres@127.0.0.1:5432/conduit?sslmode=disable';
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  ...baseConfig,
  testDir: '../../specs/e2e',
  reporter: [['list']],
  use: { ...baseConfig.use, baseURL },
  webServer: {
    // The executable `putnami build --projects conduit --types --compile` writes, started from the project directory.
    command: `cd apps/conduit && NODE_ENV=production PORT=${port} DATABASE_URL='${databaseUrl}' ../../.putnami/out/apps/conduit/~build/compile/serve.bundled-linux-x64`,
    url: `${baseURL}/api/tags`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
