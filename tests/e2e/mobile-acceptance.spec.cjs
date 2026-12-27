'use strict';

const { test, expect } = require('@playwright/test');

const VIEWPORTS = [
  { name: 'portrait', width: 390, height: 844 },
  { name: 'landscape', width: 844, height: 390 },
];
const THEMES = ['flat', 'theme-two', 'office-light'];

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
    const appTheme = selectedTheme === 'flat' ? 'cloud-glass' : selectedTheme;
    window.AtlasDesign.apply(appTheme, false);
  }, theme);
  await page.waitForTimeout(100);
}

for (const viewport of VIEWPORTS) {
  for (const theme of THEMES) {
    test.describe('Mobile ' + viewport.name + ' / ' + theme, () => {
      test.beforeEach(async ({ page }) => {
        await prepare(page, viewport, theme);
      });

      test('quick registration uses a fluid, gap-filling icon grid', async ({ page }) => {
        const grid = page.locator('#dashboardQuickAdd .quick-add-grid');
        await expect(grid).toBeVisible();
        const layout = await grid.evaluate((el) => ({
          columns: getComputedStyle(el).gridTemplateColumns.split(/\s+/).length,
          flow: getComputedStyle(el).gridAutoFlow,
          buttons: Array.from(el.querySelectorAll('.quick-add-btn')).map((button) => {
            const rect = button.getBoundingClientRect();
            return { width: rect.width, height: rect.height };
          }),
        }));
        expect(layout.columns).toBeGreaterThanOrEqual(2);
        expect(layout.flow).toContain('dense');
        expect(layout.buttons.length).toBeGreaterThan(2);
        expect(layout.buttons.every((button) => button.width > 0 && button.height >= 60)).toBe(true);
        expect(Math.max(...layout.buttons.map((button) => button.width)) -
          Math.min(...layout.buttons.map((button) => button.width))).toBeLessThan(3);
      });

      test('app viewport scrolls above a persistent bottom navigation dock', async ({ page }) => {
        const menu = await page.locator('body > .app-menu').boundingBox();
        const header = await page.locator('body > header.topbar').boundingBox();
        const shell = await page.locator('body > main.shell').boundingBox();
        expect(menu).not.toBeNull();
        expect(header).not.toBeNull();
        expect(shell).not.toBeNull();
        expect(header.y + header.height).toBeLessThanOrEqual(shell.y + 3);
        expect(shell.y + shell.height).toBeLessThanOrEqual(menu.y + 3);
        expect(menu.y + menu.height).toBeGreaterThanOrEqual(viewport.height - 2);
        const before = menu.y;
        await page.locator('body > main.shell').evaluate((el) => { el.scrollTop = el.scrollHeight; });
        await expect.poll(async () => (await page.locator('body > .app-menu').boundingBox()).y).toBe(before);
      });

      test('phonebook contact editor keeps phone fields and save controls accessible above the bottom dock', async ({ page }) => {
        await page.locator('.app-menu-item[href*="view=phonebook"]').click();
        await page.waitForFunction(() => window.ATLAS_CURRENT_VIEW === 'phonebook');
        await page.locator('#atlasPbNew').click();

        const modal = page.locator('.atlas-pb-modal:not([hidden])');
        await expect(modal).toBeVisible();
        const body = modal.locator('.atlas-modal-body');
        const phoneRows = modal.locator('#atlasPbPhoneRows');
        const actions = modal.locator('.atlas-pb-actions');
        await expect(phoneRows).toBeAttached();
        await body.evaluate((el) => { el.scrollTop = el.scrollHeight; });
        await expect(phoneRows).toBeInViewport();
        await expect(actions.locator('button[type="submit"]')).toBeVisible();
        await expect(actions.locator('#atlasPbCancel')).toBeVisible();

        const bounds = await modal.evaluate((el) => {
          const dock = document.querySelector('body > aside.app-menu');
          const actionsRect = el.querySelector('.atlas-pb-actions').getBoundingClientRect();
          const dockRect = dock.getBoundingClientRect();
          const modalRect = el.getBoundingClientRect();
          return { modalBottom: modalRect.bottom, dockTop: dockRect.top,
            actionsBottom: actionsRect.bottom, actionsTop: actionsRect.top };
        });
        expect(bounds.modalBottom).toBeLessThanOrEqual(bounds.dockTop + 1);
        expect(bounds.dockTop - bounds.modalBottom).toBeLessThanOrEqual(2);
        expect(bounds.actionsBottom).toBeLessThanOrEqual(bounds.dockTop + 1);
      });

      test('employee registration dialog and action buttons stay above the bottom dock', async ({ page }) => {
        await page.locator('.app-menu-item[href*="view=employees"]').click();
        await page.waitForFunction(() => window.ATLAS_CURRENT_VIEW === 'employees');
        await page.locator('#sectionView [data-module-action="new"]').click();
        const backdrop = page.locator('.atlas-modal-backdrop[data-modal-backdrop]:visible');
        const dialog = backdrop.locator('.atlas-modal');
        const actions = backdrop.locator('.module-form-actions').last();
        await expect(dialog).toBeVisible();
        await expect(actions.locator('button[data-module-action="cancel"]')).toBeVisible();
        await expect(actions.locator('button[type="submit"]')).toBeVisible();
        const bounds = await backdrop.evaluate((el) => {
          const dock = document.querySelector('body > aside.app-menu').getBoundingClientRect();
          const modal = el.querySelector('.atlas-modal').getBoundingClientRect();
          const actionRows = Array.from(el.querySelectorAll('.module-form-actions'));
          const actions = actionRows[actionRows.length - 1].getBoundingClientRect();
          return { modalBottom: modal.bottom, dockTop: dock.top, actionsBottom: actions.bottom };
        });
        expect(bounds.modalBottom).toBeLessThanOrEqual(bounds.dockTop + 1);
        expect(bounds.dockTop - bounds.modalBottom).toBeLessThanOrEqual(2);
        expect(bounds.actionsBottom).toBeLessThanOrEqual(bounds.dockTop + 1);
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
            address: 'اهواز، مسیر آزمایشی',
            status: 'فعال',
            personInCharge: 'مسئول آزمایش',
            description: 'توضیحات تکمیلی ایستگاه آزمایش',
            distances: [{ city: 'آبادان', km: 120 }],
            branches: [{ line: 'خط آزمایش', order: 1 }],
          });
          await window.ATLAS_MODULES.saveNow();
        });
        await page.reload();
        await appReady(page);
        await page.evaluate((selectedTheme) => {
          const appTheme = selectedTheme === 'flat' ? 'cloud-glass' : selectedTheme;
          window.AtlasDesign.apply(appTheme, false);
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
        await expect(page.locator('.station-info-modal')).toContainText('اهواز، مسیر آزمایشی');
        await expect(page.locator('.station-info-modal')).toContainText('توضیحات تکمیلی ایستگاه آزمایش');
        await expect(page.locator('.station-info-modal')).toContainText('آبادان');
      });

      test('one touch scrolls the app pane; two touches pan on both axes and pinch to zoom', async ({ page }) => {
        const map = page.locator('#dashboard [data-widget="stations"] [data-station-map]');
        await expect(map).toBeVisible();
        await map.locator('[data-map-zoom="in"]').click();
        await map.locator('[data-map-zoom="in"]').click();
        await map.evaluate((el) => el._atlasZoom.zoomTo(4));
        const before = await map.evaluate((el) => ({
          x: el._atlasZoom.state.vx,
          y: el._atlasZoom.state.vy,
          scale: el._atlasZoom.state.scale,
          scrollTop: document.querySelector('main.shell').scrollTop,
        }));
        await map.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const dispatch = (type, id, x, y) => el.dispatchEvent(new PointerEvent(type, {
            bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 1,
            clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1,
          }));
          const x = rect.left + rect.width * 0.5;
          const y = rect.top + rect.height * 0.5;
          dispatch('pointerdown', 1, x, y);
          dispatch('pointermove', 1, x, y - 70);
          dispatch('pointerup', 1, x, y - 70);
        });
        const afterOne = await map.evaluate((el) => ({
          x: el._atlasZoom.state.vx,
          y: el._atlasZoom.state.vy,
          scale: el._atlasZoom.state.scale,
          scrollTop: document.querySelector('main.shell').scrollTop,
        }));
        expect(afterOne.x).toBeCloseTo(before.x, 3);
        expect(afterOne.y).toBeCloseTo(before.y, 3);
        expect(afterOne.scale).toBeCloseTo(before.scale, 3);
        expect(afterOne.scrollTop).toBeGreaterThan(before.scrollTop);

        await map.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const dispatch = (type, id, x, y) => el.dispatchEvent(new PointerEvent(type, {
            bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 1,
            clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1,
          }));
          const x = rect.left, y = rect.top;
          dispatch('pointerdown', 1, x + rect.width * 0.35, y + rect.height * 0.35);
          dispatch('pointerdown', 2, x + rect.width * 0.65, y + rect.height * 0.35);
          dispatch('pointermove', 1, x + rect.width * 0.15, y + rect.height * 0.20);
          dispatch('pointermove', 2, x + rect.width * 0.55, y + rect.height * 0.60);
          dispatch('pointerup', 1, x + rect.width * 0.15, y + rect.height * 0.20);
          dispatch('pointerup', 2, x + rect.width * 0.55, y + rect.height * 0.60);
        });
        const afterTwo = await map.evaluate((el) => ({
          x: el._atlasZoom.state.vx,
          y: el._atlasZoom.state.vy,
          scale: el._atlasZoom.state.scale,
        }));
        expect(afterTwo.x).not.toBeCloseTo(afterOne.x, 3);
        expect(afterTwo.y).not.toBeCloseTo(afterOne.y, 3);
        expect(afterTwo.scale).toBeGreaterThan(afterOne.scale);
      });

      test('stations added in the management view appear on its own map', async ({ page }) => {
        await page.evaluate(async () => {
          const data = window.ATLAS_MODULES.getData();
          data.stations.push({
            id: 'stations-view-live-map-test',
            name: 'ایستگاه نقشه منو',
            placeType: 'ایستگاه عملیاتی',
            place: 'محل آزمایشی',
            city: 'اصفهان',
            province: 'isfahan',
            status: 'فعال',
            branches: [{ line: 'خط آزمایش منو', order: 1 }],
          });
          await window.ATLAS_MODULES.saveNow();
        });
        await page.locator('.app-menu-item[data-route-view="stations"]').click();
        await page.waitForFunction(() => window.ATLAS_CURRENT_VIEW === 'stations');
        await expect(page.locator('#sectionView [data-station-map] .station-node[data-station-id="stations-view-live-map-test"]')).toBeVisible();
      });

      test('one-second touch hold enables station marker repositioning', async ({ page }) => {
        await page.evaluate(async () => {
          const data = window.ATLAS_MODULES.getData();
          data.stations.push({
            id: 'stations-touch-hold-test',
            name: 'ایستگاه جابه‌جایی لمسی',
            placeType: 'ایستگاه عملیاتی',
            place: 'محل آزمایشی',
            city: 'اهواز',
            status: 'فعال',
            branches: [{ line: 'خط تست لمس', order: 1, x: 34, y: 38 }],
            mapX: 34,
            mapY: 38,
          });
          await window.ATLAS_MODULES.saveNow();
        });
        await page.locator('.app-menu-item[data-route-view="stations"]').click();
        await page.waitForFunction(() => window.ATLAS_CURRENT_VIEW === 'stations');
        const map = page.locator('#sectionView [data-station-map]');
        const node = map.locator('.station-node[data-station-id="stations-touch-hold-test"]');
        await expect(node).toBeVisible();
        const before = Number(await node.getAttribute('data-map-x'));
        await node.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          el.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true, cancelable: true, pointerId: 71, pointerType: 'touch',
            isPrimary: true, clientX: rect.left + rect.width / 2,
            clientY: rect.top + rect.height / 2, buttons: 1,
          }));
        });
        await page.waitForTimeout(1050);
        await map.evaluate((el) => {
          const frame = el.querySelector('[data-station-frame]').getBoundingClientRect();
          const x = frame.left + frame.width * 0.72;
          const y = frame.top + frame.height * 0.66;
          el.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true, cancelable: true, pointerId: 71, pointerType: 'touch',
            isPrimary: true, clientX: x, clientY: y, buttons: 1,
          }));
          el.dispatchEvent(new PointerEvent('pointerup', {
            bubbles: true, cancelable: true, pointerId: 71, pointerType: 'touch',
            isPrimary: true, clientX: x, clientY: y, buttons: 0,
          }));
        });
        await expect.poll(() => page.evaluate(() => {
          const record = window.ATLAS_MODULES.getData().stations.find(item => item.id === 'stations-touch-hold-test');
          return record ? Number(record.mapX) : NaN;
        }), { timeout: 8000 }).not.toBe(before);
      });

      test('vertical page scrolling works when the gesture starts over a dashboard card', async ({ page }) => {
        const card = page.locator('#dashboard .widget[data-widget="roster"]');
        const shell = page.locator('body > main.shell');
        await shell.evaluate((el) => { el.scrollTop = 0; });
        // The dashboard card can initially sit below the visible shell, especially
        // in landscape. Bring it into the pane before sending the wheel input.
        await card.scrollIntoViewIfNeeded();
        const hit = await card.evaluate((el) => {
          const cardRect = el.getBoundingClientRect();
          const shellRect = document.querySelector('body > main.shell').getBoundingClientRect();
          const top = Math.max(cardRect.top, shellRect.top + 8);
          const bottom = Math.min(cardRect.bottom, shellRect.bottom - 8);
          return {
            x: Math.max(shellRect.left + 8, Math.min(cardRect.left + cardRect.width / 2, shellRect.right - 8)),
            y: (top + bottom) / 2,
            height: bottom - top,
          };
        });
        expect(hit.height).toBeGreaterThan(0);
        const before = await shell.evaluate((el) => el.scrollTop);
        await page.mouse.move(hit.x, hit.y);
        await page.mouse.wheel(0, 320);
        await expect.poll(() => shell.evaluate((el) => el.scrollTop), { timeout: 5000 }).toBeGreaterThan(before);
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

      if (theme === 'office-light') {
        test('office-light theme uses readable white panels and persists after reload', async ({ page }) => {
          await page.locator('.app-menu-item[data-route-view="settings"]').click();
          await page.waitForFunction(() => window.ATLAS_CURRENT_VIEW === 'settings');
          await page.locator('[data-settings-tab="appearance"]').click();
          await page.locator('button[data-app-theme="office-light"]').click();
          await expect(page.locator('html')).toHaveAttribute('data-app-theme', 'office-light');
          const appearance = await page.evaluate(() => ({
            theme: localStorage.getItem('atlasShiftAppTheme'),
            panel: getComputedStyle(document.querySelector('.widget')).backgroundColor,
            text: getComputedStyle(document.querySelector('.widget')).color,
            surface: getComputedStyle(document.documentElement).getPropertyValue('--panel').trim(),
          }));
          expect(appearance.theme).toBe('office-light');
          expect(appearance.panel).toBe('rgb(255, 255, 255)');
          expect(appearance.surface).toBe('#ffffff');
          expect(appearance.text).not.toBe('rgb(255, 255, 255)');
          await page.reload();
          await appReady(page);
          await expect(page.locator('html')).toHaveAttribute('data-app-theme', 'office-light');
        });
      }

      if (theme === 'theme-two') {
        test('option manager scroll is isolated and does not move the page behind it', async ({ page }) => {
          await page.locator('.app-menu-item[data-route-view="settings"]').click();
          await page.waitForFunction(() => window.ATLAS_CURRENT_VIEW === 'settings');
          await page.locator('[data-settings-tab="appearance"]').click();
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
        // An open fixed-position option panel may cover the next field on a short
        // landscape viewport. Switch fields using the supported keyboard action.
        await combos.nth(1).focus();
        await combos.nth(1).press('Enter');
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(1);
        await combos.nth(0).focus();
        await combos.nth(0).press('Enter');
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(1);
        await page.locator('.atlas-combo-panel:visible .atlas-combo-option').nth(1).click();
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(0);

        // Visit each searchable field without changing its value or its dependent visibility.
        for (let index = 0; index < comboCount; index += 1) {
          const button = combos.nth(index);
          await button.click();
          await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(1);
          const overlapsTrigger = await button.evaluate((trigger) => {
            const panel = document.querySelector('.atlas-combo-panel:not([hidden])');
            if (!panel) return true;
            const a = trigger.getBoundingClientRect();
            const b = panel.getBoundingClientRect();
            return b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top;
          });
          expect(overlapsTrigger).toBe(false);
          await button.click();
          await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(0);
        }
        // A subsequent scroll must not reopen a panel that was already closed.
        await page.evaluate(() => document.dispatchEvent(new Event('scroll', { bubbles: true })));
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(0);

        await dateButton.click();
        await expect(page.locator('.jalali-popover')).toBeVisible();
        // Keyboard activation reaches a field even when the calendar visually
        // covers its pointer hit-area; the combo opener must still close it.
        await combos.nth(1).evaluate((button) => button.click());
        await expect(page.locator('.jalali-popover')).toBeHidden();
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(1);

        await dateButton.click();
        await expect(page.locator('.jalali-popover')).toBeVisible();
        await expect(page.locator('.atlas-combo-panel:visible')).toHaveCount(0);
      });
    });
  }
}
