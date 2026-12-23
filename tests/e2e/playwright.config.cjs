'use strict';

/* Playwright config for the ATLAS SHIFT HSE behavioral (E2E) suite.
 *
 * This suite runs the REAL app in a real Chromium and asserts DOM outcomes —
 * which menu shows which content, back/forward, cold-start URL routing,
 * offline behavior, data persistence, and backup/restore. It is the automated
 * replacement for the "grep for a string" tests the mission rejects.
 *
 * The suite needs no npm install of app code: it serves the repo root over
 * HTTP (tests/e2e/static-server.cjs) and loads index.html directly. Playwright
 * and its Chromium must be available (npx playwright install chromium).
 */

const path = require('node:path');

module.exports = {
  testDir: __dirname,
  // Each spec file is a self-contained browser test; keep them fast.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: path.resolve(__dirname, '..', '..', 'dist', 'playwright-report'), open: 'never' }]],

  use: {
    baseURL: 'http://127.0.0.1:4173',
    // Match the Android WebView: mobile viewport, no deviceScale tricks.
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    // Keep the service worker active so offline/asset caching is exercised.
    serviceWorkers: 'allow',
    actionTimeout: 15_000,
  },

  projects: [
    {
      name: 'chromium-mobile',
      use: { browserName: 'chromium' },
    },
  ],

  webServer: {
    command: `node ${path.resolve(__dirname, 'static-server.cjs')} 4173`,
    port: 4173,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
};
