import { defineConfig, devices } from '@playwright/test';

// Visual snapshots are only comparable when rendered with the same fonts: run them in the Playwright
// Docker image (CI does, and `npm run test:e2e:docker` locally). Elsewhere they are skipped.
export const DOCKER = !!process.env['PW_DOCKER'];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4173/manga-ui/', trace: 'retain-on-failure' },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] }, grepInvert: /@visual\b(?!-)/ },
    // the other engines ship in the Docker image only; the committed snapshots are Chromium renders, so they skip those
    ...(DOCKER
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grepInvert: /@visual\b(?!-)/ },
          { name: 'webkit', use: { ...devices['Desktop Safari'] }, grepInvert: /@visual\b(?!-)/ },
          { name: 'iphone', use: { ...devices['iPhone 15'] }, grepInvert: /@visual\b(?!-)/ },
        ]
      : []),
  ],
  webServer: {
    command: 'npm run docs:build && npx vitepress preview docs --port 4173',
    url: 'http://localhost:4173/manga-ui/',
    reuseExistingServer: !process.env['CI'],
    timeout: 180_000,
  },
});
