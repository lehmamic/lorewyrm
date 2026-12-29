import { defineConfig } from '@playwright/test';

import { assertBuildOutputs } from './assert-build-outputs';
import { webPort } from './paths';

assertBuildOutputs();

export default defineConfig({
  testDir: '.',
  testMatch: '*.smoke.ts',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'web',
      testMatch: ['web.smoke.ts', 'print.smoke.ts', 'service-worker.smoke.ts'],
      use: { browserName: 'chromium', headless: true, baseURL: `http://localhost:${webPort}` },
    },
    {
      name: 'studio',
      testMatch: 'studio.smoke.ts',
    },
    {
      name: 'inspect-report',
      testMatch: 'inspect-report.smoke.ts',
      use: { browserName: 'chromium', headless: true },
    },
  ],
  webServer: {
    command: `npm run preview --workspace=@lorewyrm/web -- --port ${webPort} --strictPort --bypass-lock`,
    url: `http://localhost:${webPort}`,
    reuseExistingServer: false,
    timeout: 30_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
