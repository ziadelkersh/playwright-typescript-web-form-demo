import { defineConfig, devices } from '@playwright/test';
import env from './src/config/env.js';

/**
 * All values come from src/config/env.ts.
 *
 * Parallelism has three knobs here: fullyParallel (tests inside a file run in
 * parallel), workers (how many at once), and --shard (split across machines).
 */
export default defineConfig({
  testDir: './tests',
  outputDir: env.outputDir,

  fullyParallel: true,
  forbidOnly: env.isCI,
  retries: env.retries,
  workers: env.workers ?? (env.isCI ? 4 : undefined),

  timeout: env.testTimeout,
  expect: { timeout: env.expectTimeout },

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: `${env.outputDir}/results.json` }],
  ],

  use: {
    baseURL: env.baseURL,
    actionTimeout: env.actionTimeout,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
