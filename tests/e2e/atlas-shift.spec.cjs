'use strict';

/*
 * ATLAS SHIFT HSE — behavioral (E2E) test suite.
 *
 * These tests run the real app in a real browser and assert DOM outcomes, not
 * the mere presence of a string. They implement the acceptance matrix the
 * mission demands:
 *
 *   every menu -> its own content      | back/forward                | restart
 *   never fall back to dashboard        | offline mode                | backup/restore
 *
 * Run with:  npx playwright test -c tests/e2e/playwright.config.cjs
 * (Playwright + a Chromium build are required: `npx playwright install chromium`.)
 *
 * The suite is dependency-free on the app side: it loads index.html over a local
 * static server (see static-server.cjs) and drives the shipped SPA.
 */

const { test, expect } = require('@playwright/test');

/* ── View markers ─────────────────────────────────────────────────────────
 * Each view renders a stable, view-specific node into #sectionView. The
 * primary invariant that catches the historical "dashboard instead of
 * content" bug: on a NON-dashboard view, #dashboard carries .route-hidden and
 * #sectionView is visible AND carries the view's marker.
 * ────────────────────────────────────────────────────────────────────────── */

const VIEW_MARKERS = {
  employees: { marker: '.module-page-head h2', has: /کارکنان/ },
  missions:  { marker: '.module-page-head h2', has: /مأموریت/ },
  leaves:    { marker: '.module-page-head h2', has: /مرخصی/ },
  vehicles:  { marker: '.module-page-head h2', has: /خودرو/ },
  stations:  { marker: '.module-page-head h2', has: /ایستگاه/ },
  gasmeters: { marker: '.module-page-head h2', has: /گازسنج/ },
  notes:     { marker: '.module-page-head h2', has: /یادداشت/ },
  programs:  { marker: '.module-page-head h2', has: /برنامه/ },
  shifts:    { marker: '.module-page-head h2', has: /برنامه‌ریزی شیفت/ },
  reports:   { marker: '.module-page-head h2', has: /گزارش‌ها و آمار/ },
  phonebook: { marker: '.module-page-head h2', has: /دفترچه تلفن سازمانی/ },
  settings:  { marker: '.module-page-head h2', has: /تنظیمات/ },
};

// Menus reachable from the side navigation, mapped to the view they must open.
const MENU = [
  { label: 'کارکنان',   view: 'employees' },
  { label: 'شیفت',     view: 'shifts' },
  { label: 'مأموریت',   view: 'missions' },
  { label: 'مرخصی',     view: 'leaves' },
  { label: 'خودرو',     view: 'vehicles' },
  { label: 'ایستگاه',   view: 'stations' },
  { label: 'گازسنج',    view: 'gasmeters' },
  { label: 'یادداشت',  view: 'notes' },
  { label: 'برنامه',    view: 'programs' },
  { label: 'دفترچه',    view: 'phonebook' },
  { label: 'گزارش',     view: 'reports' },
  { label: 'تنظیمات',   view: 'settings' },
];

/** True when the app is actually showing the dashboard.
 * Checks the COMPUTED display, not just the .route-hidden class: on mobile the
 * dashboard also carries .free-layout, and a higher-specificity mobile rule
 * (android-mobile.css: #dashboard.free-layout) used to re-display it even while
 * route-hidden was set — the "portrait always shows dashboard" bug. */
async function dashboardVisible(page) {
  return await page.locator('#dashboard').evaluate(
    (el) => getComputedStyle(el).display !== 'none');
}

/** Assert a non-dashboard view is actually rendered (the anti-fallback check).
 * Navigation proof = section view is visible AND the dashboard is hidden.
 * The view's content marker only needs to exist in the DOM: some shipped
 * skins (e.g. flat) intentionally hide the page-head h2 via CSS, which is a
 * style choice, not a routing failure. */
async function expectView(page, view) {
  const m = VIEW_MARKERS[view];
  const section = page.locator('#sectionView');
  await expect(section).toBeVisible({ timeout: 15_000 });
  // The view's own content marker must be in the DOM. .first() keeps the
  // assertion strict-mode safe when the marker matches several elements
  // (the reports view renders one card per module).
  const heading = section.locator(m.marker).first();
  await expect(heading).toBeAttached({ timeout: 15_000 });
  // Assert the selected route and its own Persian page title, not a generic node
  // that could also exist after an incorrect navigation.
  await page.waitForFunction((expected) => window.ATLAS_CURRENT_VIEW === expected, view);
  await expect(heading).toContainText(m.has, { timeout: 15_000 });
  await expect(page.locator('.app-menu-item[aria-current="page"]'))
    .toHaveAttribute('data-route-view', view);
  // And the dashboard must be hidden for every non-dashboard view.
  expect(await dashboardVisible(page)).toBe(false);
}

/** Navigate to a menu item by its (partial) label, then assert its view. */
async function openMenu(page, menu) {
  await page.locator('.app-menu-item', { hasText: new RegExp(menu.label) })
    .first()
    .click();
  await expectView(page, menu.view);
}

/** Wait for the offline storage layer to be ready so views render from data. */
async function appReady(page) {
  await page.waitForFunction(() =>
    window.ATLAS_MODULES && window.ATLAS_MODULES.isReady(),
    undefined, { timeout: 30_000 });
}

/* ────────────────────────────────────────────────────────────────────────── */

test.describe('ATLAS SHIFT HSE — Android WebView navigation', () => {

  test.beforeEach(async ({ page }) => {
    // Fresh storage per test so each scenario is independent.
    await page.goto('/index.html');
    await page.evaluate(() => { localStorage.clear(); });
    await page.goto('/index.html');
    await appReady(page);
  });

  test('dashboard is the landing view on cold start', async ({ page }) => {
    await expect(page.locator('#dashboard')).toBeVisible();
    await expect(page.locator('#sectionView')).toBeHidden();
    // Live clock/hero render.
    await expect(page.locator('.hero h1')).toBeVisible();
  });

  test('clicking every menu shows its own content, never the dashboard', async ({ page }) => {
    for (const menu of MENU) {
      await openMenu(page, menu);
    }
    // Round back to the dashboard — it must be reachable again.
    await page.locator('.app-menu-item', { hasText: /داشبورد/ }).first().click();
    expect(await dashboardVisible(page)).toBe(true);
  });

  test('moving between every menu in sequence never silently returns to dashboard', async ({ page }) => {
    // Alternate dashboard and each module view; the module view must always
    // beat the dashboard. This is the exact regression the mission targets.
    const sequence = [
      { view: 'employees', via: 'employees' },
      { view: 'stations', via: 'stations' },
      { view: 'vehicles', via: 'vehicles' },
      { view: 'missions', via: 'missions' },
      { view: 'shifts', via: 'shifts' },
      { view: 'settings', via: 'settings' },
    ];
    for (const step of sequence) {
      const menu = MENU.find((m) => m.view === step.via) || { label: 'تنظیمات', view: 'settings' };
      await openMenu(page, menu);
      // After each navigation, assert we are NOT back on the dashboard.
      expect(await dashboardVisible(page)).toBe(false);
    }
  });

  test('back and forward restore the correct views', async ({ page }) => {
    await openMenu(page, MENU.find((m) => m.view === 'employees'));
    await openMenu(page, MENU.find((m) => m.view === 'missions'));

    await page.goBack();
    await expectView(page, 'employees');

    await page.goBack();
    // Back from the first module returns to the dashboard.
    expect(await dashboardVisible(page)).toBe(true);

    await page.goForward();
    await expectView(page, 'employees');

    await page.goForward();
    await expectView(page, 'missions');
  });

  test('opening a page directly by URL cold-starts the right content', async ({ page }) => {
    for (const view of Object.keys(VIEW_MARKERS)) {
      await page.goto('/index.html?view=' + view);
      await appReady(page);
      await expectView(page, view);
    }
  });

  test('data entered on a view persists across a full app restart', async ({ page }) => {
    // Seed one employee through the public module API and persist to local storage.
    await openMenu(page, MENU.find((m) => m.view === 'employees'));
    await page.evaluate(() => {
      const data = window.ATLAS_MODULES.getData();
      data.employees.push({
        id: 'persist-1',
        firstName: 'آزما',
        lastName: 'شوندگی',
        personnelId: 'TST-1',
        jobTitle: 'اپراتور',
        employmentType: 'رسمی',
        workplace: 'اهواز',
        status: 'آماده‌کار',
        createdAt: new Date().toISOString(),
      });
      return window.ATLAS_MODULES.saveNow();
    }).then((r) => { if (r === false) throw new Error('data did not persist'); });
    await page.waitForFunction(() =>
      window.ATLAS_MODULES.getData().employees.some((e) => e.id === 'persist-1'));

    // Simulate a full cold restart of the app (fresh document, same storage).
    await page.goto('/index.html?view=employees');
    await appReady(page);
    const found = await page.evaluate(() =>
      window.ATLAS_MODULES.getData().employees.some((e) => e.id === 'persist-1'));
    expect(found).toBe(true);
  });

});

test.describe('ATLAS SHIFT HSE — offline mode', () => {

  test('after the first online load, the app shell and local data work offline', async ({ browser }) => {
    const context = await browser.newContext({ isMobile: true, hasTouch: true });
    const page = await context.newPage();

    // 1) Online first visit — let the service worker install, activate and take
    //    control of the page. A registration can be non-active right after
    //    install; the reload guarantees the SW controls the controller so the
    //    offline navigation below is intercepted and served from the precache.
    await page.goto('/index.html');
    await page.waitForFunction(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.getRegistration('./sw.js');
      return !!(reg && reg.active);
    }, undefined, { timeout: 30_000 });
    await page.reload();
    // After reload the page's controller is the active SW.
    await page.waitForFunction(() => !!navigator.serviceWorker.controller,
    { timeout: 30_000 });

    // Seed data so offline has something to show.
    await page.evaluate(() => {
      const data = window.ATLAS_MODULES.getData();
      data.missions.push({
        id: 'offline-1', title: 'مأموریت آفلاین', name: 'آزما', status: 'در جریان',
        createdAt: new Date().toISOString(),
      });
      return window.ATLAS_MODULES.saveNow();
    });

    // 2) Cut the network entirely.
    await context.setOffline(true);

    // 3) Reload a specific view offline; the shell must come from the cache and
    //    the module must render from local data — not the dashboard, not a blank.
    await page.goto('/index.html?view=missions');
    await page.waitForFunction(() => window.ATLAS_MODULES && window.ATLAS_MODULES.isReady());
    const section = page.locator('#sectionView');
    await expect(section).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#sectionView .module-page-head h2')).toContainText('مأموریت', { timeout: 30_000 });
    expect(await page.locator('#dashboard').evaluate(
      (el) => el.classList.contains('route-hidden'))).toBe(true);

    // Local data is still reachable offline.
    const offlineData = await page.evaluate(() =>
      window.ATLAS_MODULES.getData().missions.some((m) => m.id === 'offline-1'));
    expect(offlineData).toBe(true);

    await context.close();
  });

});

test.describe('ATLAS SHIFT HSE — backup and restore', () => {

  test('exporting a backup and restoring it round-trips the data without loss', async ({ page }) => {
    await page.goto('/index.html');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/index.html');
    await appReady(page);

    // Seed data to back up.
    await page.evaluate(() => {
      const data = window.ATLAS_MODULES.getData();
      data.notes.push({
        id: 'backup-1', title: 'یادداشت پشتیبان', status: 'باز',
        createdAt: new Date().toISOString(),
      });
      return window.ATLAS_MODULES.saveNow();
    });

    // Open settings → backup tab and export; capture the download.
    await page.locator('.app-menu-item', { hasText: /تنظیمات/ }).first().click();
    await page.locator('[data-settings-tab="backup"]').click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('[data-module-action="backup"]').click(),
    ]);
    const exported = await download.path();
    const exportedJson = JSON.parse(require('node:fs').readFileSync(exported, 'utf8'));
    expect(exportedJson.data.notes.some((n) => n.id === 'backup-1')).toBe(true);

    // Wipe the live data, then restore from the exported file.
    await page.evaluate(() => {
      const data = window.ATLAS_MODULES.getData();
      data.notes = data.notes.filter((n) => n.id !== 'backup-1');
      return window.ATLAS_MODULES.saveNow();
    });
    await page.waitForFunction(() =>
      !window.ATLAS_MODULES.getData().notes.some((n) => n.id === 'backup-1'));

    // Restore via the hidden file input on the backup tab.
    const restoreInput = page.locator('#atlasRestoreFile');
    await restoreInput.setInputFiles(exported);
    // Full-backup restore prompts for confirmation.
    const ok = page.locator('[data-dialog-ok]');
    await Promise.all([
      page.waitForEvent('page', { timeout: 30_000 }).catch(() => {}),
      ok.click({ timeout: 15_000 }).catch(() => {}),
    ]);
    await page.waitForFunction(() =>
      window.ATLAS_MODULES.getData().notes.some((n) => n.id === 'backup-1'),
      undefined, { timeout: 30_000 });

    const restored = await page.evaluate(() =>
      window.ATLAS_MODULES.getData().notes.some((n) => n.id === 'backup-1'));
    expect(restored).toBe(true);
  });

});
