'use strict';

/* Local-only config: runs the suite against the system-installed Chrome
 * (no Playwright browser download needed on this machine). CI uses the
 * main playwright.config.cjs with npx-installed chromium. */

const main = require('./playwright.config.cjs');

module.exports = {
  ...main,
  use: {
    ...main.use,
    channel: 'chrome',
  },
  projects: [
    {
      name: 'chromium-mobile',
      use: { browserName: 'chromium', channel: 'chrome' },
    },
  ],
};
