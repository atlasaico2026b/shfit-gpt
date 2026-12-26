'use strict';

const { test, expect } = require('@playwright/test');

const VIEWPORTS = [
  { name: 'portrait', width: 390, height: 844 },
  { name: 'landscape', width: 844, height: 390 },
];
const THEMES = ['flat', 'theme-two'];

async function appReady(page) {
  await page.waitForFunction(
    () => window.ATLAS_MODULES && window.ATLAS_MODULES.isReady(),
    undefined,
    { timeout: 30_000 }
  );
}

async function prepare(page, viewport, theme) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto('/index.html');
  await appReady(page);
  await page.evaluate((selectedTheme) => {
    if (selectedTheme === 'theme-two') {
      document.documentElement.setAttribute('data-atlas-theme', 'theme-two');
    } else {
      document.documentElement.removeAttribute('data-atlas-theme');
    }
  }, theme);
  await page.waitForTimeout(100);
}

for (const viewport of VIEWPORTS) {
  for (const theme of THEMES) {
    test.describe('Mobile ' + viewport.name + ' / ' + theme, () => {
      test.beforeEach(async ({ page }) => {
        await prepare(page, viewport, theme);
      });

      test('quick registration uses a compact three-column grid', async ({ page }) => {
        const grid = page.locator('#dashboardQuickAdd .quick-add-grid');
        await expect(grid).toBeVisible();
        const columns = await grid.evaluate((el) =>
          getComputedStyle(el).gridTemplateColumns.split(/\s+/).length
        );
        expect(columns).toBe(3);
      });

      test('navigation, header and page content occupy separate vertical bands', async ({ page }) => {
        const menu = await page.locator('body > .app-menu').boundingBox();
        const header = await page.locator('body > header.topbar').boundingBox();
        const shell = await page.locator('body > main.shell').boundingBox();
        expect(menu).not.toBeNull();
        expect(header).not.toBeNull();
        expect(shell).not.toBeNull();
        expect(menu.y + menu.height).toBeLessThanOrEqual(header.y + 3);
        expect(header.y + header.height).toBeLessThanOrEqual(shell.y + 3);
      });

      test('dashboard map, station marker and details remain visible', async ({ page }) => {
        await page.evaluate(async () => {
          const data = window.ATLAS_MODULES.getData();
          data.stations.push({
            id: 'mobile-map-test',
            name: 'ایستگاه آزمایش',
            placeType: 'ایستگاه عملیاتی',
            place: 'محل آزمایشی',
            city: 'اهواز',
            status: 'فعال',
            personInCharge: 'مسئول آزمایش',
            branches: [{ line: 'خط آزمایش', order: 1 }],
          });
          await window.ATLAS_MODULES.saveNow();
        });
        await page.reload();
        await appReady(page);
        await page.evaluate((selectedTheme) => {
          if (selectedTheme === 'theme-two') document.documentElement.setAttribute('data-atlas-theme', 'theme-two');
          else document.documentElement.removeAttribute('data-atlas-theme');
        }, theme);
        const map = page.locator('#dashboard [data-widget="stations"] [data-station-map]');
        await expect(map.locator('.station-map-base')).toBeVisible();
        const geometry = await map.locator('.station-map-frame').evaluate((frame) => {
          const rect = frame.getBoundingClientRect();
          const ratio = parseFloat(getComputedStyle(frame).getPropertyValue('--station-map-ratio'));
          return {
            width: rect.width,
            height: rect.height,
            ratio,
            base: frame.querySelector('.station-map-base')?.getBoundingClientRect().height || 0,
            canvas: frame.querySelector('.station-map-canvas')?.getBoundingClientRect().height || 0,
            cityDots: frame.querySelectorAll('.station-city').length,
          };
        });
        expect(geometry.width).toBeGreaterThan(100);
        expect(geometry.height).toBeGreaterThan(150);
        expect(geometry.ratio).toBeGreaterThan(0.5);
        expect(Math.abs(geometry.width / geometry.height - geometry.ratio)).toBeLessThan(0.06);
        expect(geometry.base).toBeGreaterThan(100);
        expect(geometry.canvas).toBeGreaterThan(100);
        expect(geometry.cityDots).toBeGreaterThan(0);
        await expect(page.locator('#dashboard [data-station-caption]')).toContainText('۱ ایستگاه / مرکز ثبت‌شده');
        const node = page.locator('#dashboard .station-node[data-station-id="mobile-map-test"]');
        await expect(node).toBeVisible();
        await node.click();
        await expect(page.locator('.station-info-modal')).toBeVisible();
        await expect(page.locator('.station-info-modal')).toContainText('ایستگاه آزمایش');
        await expect(page.locator('.station-info-modal')).toContainText('مسئول آزمایش');
      });

      test('vertical page scrolling works when the gesture starts over a dashboard card', async ({ page }) => {
        const card = page.locator('#dashboard .widget[data-widget="roster"]');
        const rect = await card.boundingBox();
        expect(rect).not.toBeNull();
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.mouse.move(rect.x + rect.width / 2, rect.y + Math.min(rect.height / 2, 100));
        await page.mouse.wheel(0, 320);
        await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBeGreaterThan(0);
      });

      test('place-list card uses the full width in the landscape settings layout', async ({ page }) => {
        await page.locator('.app-menu-item[data-route-view="settings"]').click();
        await page.waitForFunction(() => window.ATLAS_CURRENT_VIEW === 'settings');
        await page.locator('[data-settings-tab="lists"]').click();
        await page.locator('[data-reference-tab="places"]').click();
        const card = page.locator('#sectionView [data-reference-card="places"]');
        await expect(card).toBeVisible();
        const dimensions = await card.evaluate((el) => ({
          card: el.getBoundingClientRect().width,
          grid: el.parentElement.getBoundingClientRect().width,
        }));
        expect(dimensions.card).toBeGreaterThan(dimensions.grid - 28);
      });

      test('horizontal menu scrolling remains separate from vertical page scrolling', async ({ page }) => {
        const nav = page.locator('.app-menu-nav');
        const metrics = await nav.evaluate((el) => ({
          client: el.clientWidth,
          scroll: el.scrollWidth,
          touchAction: getComputedStyle(el).touchAction,
        }));
        expect(metrics.scroll).toBeGreaterThan(metrics.client);
        expect(metrics.touchAction).toContain('pan-x');
        await nav.evaluate((el) => { el.scrollLeft = -el.scrollWidth; });
        const moved = await nav.evaluate((el) => Math.abs(el.scrollLeft) > 0);
        expect(moved).toBe(true);
        const before = await page.evaluate(() => window.scrollY);
        const card = page.locator('#dashboard .widget[data-widget="roster"]');
        const rect = await card.boundingBox();
        await page.mouse.move(rect.x + rect.width / 2, rect.y + Math.min(rect.height / 2, 100));
        await page.mouse.wheel(0, 280);
        await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBeGreaterThan(before);
      });

      if (theme === 'theme-two') {
        test('option manager scroll is isolated and does not move the page behind it', async ({ page }) => {
          await page.locator('.app-menu-item[data-route-view="settings"]').click();
          await page.waitForFunction(() => window.ATLAS_CURRENT_VIEW === 'settings');
          await expect(page.locator('.atlas-option-manager-button')).toBeVisible();

          await page.evaluate(() => {
            const values = Array.from({ length: 60 }, (_, index) => 'مکان آزمایشی ' + (index + 1));
            localStorage.setItem('atlasShiftOptionRegistryV1', JSON.stringify({
              version: 1,
              categories: {
                location: { label: 'مکان‌ها', values },
                activityType: { label: 'نوع فعالیت‌ها', values },
                workType: { label: 'نوع کار', values },
              },
            }));
          });

          await page.locator('.atlas-option-manager-button').click();
          const overlay = page.locator('#atlasOptionManager.open');
          const body = page.locator('#atlasOptionManagerBody');
          await expect(overlay).toBeVisible();
          await expect.poll(() => body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
          await expect(page.locator('html')).toHaveClass(/atlas-option-manager-open/);
          await expect(page.locator('body')).toHaveClass(/atlas-option-manager-open/);

          const pageScrollBefore = await page.evaluate(() => document.scrollingElement.scrollTop);
          await body.evaluate((el) => { el.scrollTop = el.scrollHeight; });
          await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
          expect(await page.evaluate(() => document.scrollingElement.scrollTop)).toBe(pageScrollBefore);

          await page.locator('#atlasOptionManager .atlas-option-manager-close').click();
          await expect(page.locator('#atlasOptionManager.open')).toHaveCount(0);
          await expect(page.locator('html')).not.toHaveClass(/atlas-option-manager-open/);
          await expect(page.locator('body')).not.toHaveClass(/atlas-option-manager-open/);
        });
      }

      test('all searchable employee fields and the Jalali calendar remain mutually exclusive', async ({ page }) => {
        await page.locator('.app-menu-item[data-route-view="employees"]').click();
        await page.waitForFunction(() => window.ATLAS_CURRENT_VIEW === 'employees');
        await page.locator('#sectionView [data-module-action="new"]').click();
        const form = page.locator('#sectionView form[data-module-form]');
        await expect(form).toBeVisible();
        const combos = form.locator('.atlas-combo-btn:visible');
        const dateButton = form.locator('[data-jalali-open]').first();
        const comboCount = await combos.count();
        expect(comboCount).toBeGreaterThanOrEqual(3);
        await expect(dateButton).toBeVisible();

        await combos.nth(0).click();
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(1);
        await combos.nth(1).click();
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(1);
        await combos.nth(0).click();
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(1);
        await page.locator('.atlas-combo-panel:visible .atlas-combo-option').nth(1).click();
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(0);

        // Visit each searchable field without changing its value or its dependent visibility.
        for (let index = 0; index < comboCount; index += 1) {
          const button = combos.nth(index);
          await button.click();
          await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(1);
          await button.click();
          await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(0);
        }

        await dateButton.click();
        await expect(page.locator('.jalali-popover')).toBeVisible();
        await combos.nth(1).click();
        await expect(page.locator('.jalali-popover')).toBeHidden();
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(1);

        await dateButton.click();
        await expect(page.locator('.jalali-popover')).toBeVisible();
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(0);
      });
    });
  }
}
