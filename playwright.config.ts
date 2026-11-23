import { testOrigin } from './tests/e2e/support/origin';
import { defineConfig, devices } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';

// An isolated runner supplies both synthetic credentials; do not read live local
// configuration when no fallback value is needed.
if (
  (!process.env.LOCAL_ADMIN_EMAIL || !process.env.LOCAL_ADMIN_PASSWORD) &&
  existsSync('.env.local')
) {
  const local = parseEnv(readFileSync('.env.local', 'utf8'));
  for (const key of ['LOCAL_ADMIN_EMAIL', 'LOCAL_ADMIN_PASSWORD']) process.env[key] ??= local[key];
}
process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.cache/ms-playwright');

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: '.artifacts/browser-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['json', { outputFile: '.artifacts/browser-results.json' }]],
  use: {
    baseURL: testOrigin,
    trace: 'off',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
          ? 'msedge'
          : undefined,
      },
    },
  ],
});
