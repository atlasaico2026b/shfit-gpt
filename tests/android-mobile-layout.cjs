'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const html = read('index.html');
const mobileCss = read('design/android-mobile.css');
const activity = read('android/app/src/main/java/com/atlas/shift/MainActivity.java');
const app = read('app.js').replace(/\r\n/g, '\n');
const modules = read('modules.js');
const menuManager = read('menu-manager.js');
const gradle = read('android/app/build.gradle');
const iconGenerator = read('tools/generate-android-icons.py');
const iconColors = read('android/app/src/main/res/values/colors.xml');
const phonebookCss = read('design/phonebook.css');
const modalCss = read('design/modals-export.css');
const themeSwitch = read('design/theme-switch.js');
const officeSkin = read('design/skins/office-light.css');
const serviceWorker = read('sw.js');

assert.ok(gradle.includes("applicationId 'com.atlas.shift.hse.android'"), 'new stable Android package avoids conflicts with earlier debug-signed attempts');
assert.match(gradle, /versionCode 14/);
assert.ok(gradle.includes("versionName '1\.2\.5'"));

assert.match(html, /design\/android-mobile\.css/, 'Android mobile stylesheet must be loaded');
assert.match(mobileCss, /#dashboard\.free-layout\s*\{/);
// Portrait regression: #dashboard.free-layout (mobile) must lose to route-hidden,
// otherwise every menu click shows the dashboard in narrow/portrait viewports.
assert.match(read('design/settings-view.css'), /#dashboard\.free-layout\.route-hidden\s*,\s*#dashboard\.free-layout\[hidden\]\s*\{\s*display:\s*none\s*!important/);
assert.match(mobileCss, /#dashboard\.free-layout\s*>\s*\.widget\s*\{[\s\S]*?position:\s*relative\s*!important/);
assert.match(mobileCss, /#dashboard\.free-layout\s*>\s*\.widget\s*>\s*\.free-body\s*\{[\s\S]*?overflow:\s*visible\s*!important/);
assert.match(mobileCss, /touch-action:\s*pan-y/);
assert.match(mobileCss, /\.module-table-wrap\s*\{[\s\S]*?overflow-x:\s*auto\s*!important/);
assert.match(mobileCss, /touch-action:\s*pan-x\s+pan-y/);
assert.match(mobileCss, /\.module-table\s*\{[\s\S]*?min-width:\s*max\(/);
assert.match(mobileCss, /font-size:\s*clamp\(/);

assert.match(activity, /setOnApplyWindowInsetsListener/);
assert.match(activity, /WindowInsets\.Type\.systemBars\(\)/);
assert.match(activity, /view\.setPadding\(/);
assert.match(app, /window\.ATLAS_CURRENT_VIEW\s*=\s*view/);
assert.match(modules, /window\.ATLAS_CURRENT_VIEW\s*\|\|/);
assert.match(menuManager, /a\.dataset\.routeView\s*=/);

const menuComment = app.indexOf('// Navigate the main menu inside the existing app shell');
const handlerStart = app.indexOf("  document.addEventListener('click',event=>{\n    const eventTarget", menuComment);
const popstateCode = "  window.addEventListener('popstate',()=>renderRoute());";
const popstateStart = app.indexOf(popstateCode, handlerStart);
assert.ok(menuComment >= 0 && handlerStart > menuComment && popstateStart > handlerStart, 'Android menu route controller and safe popstate handler must exist');
const handlerSource = app.slice(handlerStart, popstateStart + popstateCode.length);
assert.match(handlerSource, /history\.pushState/);
assert.match(handlerSource, /history\.replaceState/);
assert.match(handlerSource, /renderRoute\(nextView\)/);
assert.doesNotMatch(handlerSource, /location\.assign/, 'route changes must not reload the Android document');
assert.match(handlerSource, /popstate',\(\)=>renderRoute\(\)/, 'back/forward navigation must read the URL, not treat PopStateEvent as a route');

function runMenuClick({ routeView, href, failPushState = false }) {
  let clickHandler = null;
  let popstateHandler = null;
  const calls = { pushed: [], replaced: [], rendered: [], assigned: 0, prevented: false, scrolled: 0 };
  const window = {
    location: { href: 'https://appassets.androidplatform.net/assets/www/index.html', origin: 'https://appassets.androidplatform.net' },
    history: {
      pushState(state, title, url) {
        if (failPushState) throw new Error('pushState blocked by test');
        calls.pushed.push({ state, url });
      },
      replaceState(state, title, url) { calls.replaced.push({ state, url }); }
    },
    addEventListener(name, handler) {
      if (name === 'popstate') popstateHandler = handler;
    },
    scrollTo() { calls.scrolled += 1; }
  };
  window.location.assign = () => { calls.assigned += 1; };
  const link = { href, target: '', dataset: { routeView: routeView || '' }, getAttribute: () => href };
  const document = {
    addEventListener(name, handler) {
      if (name === 'click') clickHandler = handler;
    }
  };
  vm.runInNewContext(handlerSource, {
    document, window, URL,
    renderRoute: (view) => calls.rendered.push(view)
  });
  assert.equal(typeof clickHandler, 'function', 'main menu click listener is registered');
  clickHandler({
    target: { nodeType: 1, closest: () => link },
    button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false,
    preventDefault() { calls.prevented = true; }
  });
  assert.equal(calls.prevented, true, 'menu click prevents browser document navigation');
  assert.equal(calls.rendered.length, 1, 'requested menu is rendered exactly once');
  assert.equal(calls.assigned, 0, 'menu selection never forces a WebView reload');
  assert.equal(calls.scrolled, 1, 'navigation scrolls to the top');
  assert.equal(typeof popstateHandler, 'function', 'back/forward listener is registered');
  popstateHandler({ type: 'popstate' });
  assert.equal(calls.rendered.length, 2, 'back/forward invokes route rendering');
  assert.equal(calls.rendered[1], undefined, 'popstate passes no event object as a route name');
  return calls;
}

const normal = runMenuClick({
  routeView: 'employees',
  href: 'https://appassets.androidplatform.net/assets/www/index.html?view=employees'
});
assert.equal(normal.rendered[0], 'employees');
assert.equal(normal.pushed[0].state.atlasShiftView, 'employees');

const routeFromUrl = runMenuClick({
  routeView: '',
  href: 'https://appassets.androidplatform.net/assets/www/index.html?view=missions'
});
assert.equal(routeFromUrl.rendered[0], 'missions');

const noHistory = runMenuClick({
  routeView: 'stations',
  href: 'https://appassets.androidplatform.net/assets/www/index.html?view=stations',
  failPushState: true
});
assert.equal(noHistory.replaced[0].state.atlasShiftView, 'stations');
assert.equal(noHistory.rendered[0], 'stations');

console.log('Android menu routing behavior checks passed (normal click, URL fallback, blocked pushState, and back/forward).');

// ── Offline cache integrity: every asset index.html loads is precached ────────
// A missing pre-cache entry means a 404 and broken mobile layout offline.
const sw = read('sw.js');
assert.ok(sw.includes("'./design/android-mobile.css'"), 'SW precaches android-mobile.css (mobile layout)');
assert.ok(sw.includes("'./design/free-layout.js'"), 'SW precaches free-layout.js (widget dock reorder)');

// ── WebView lifecycle and error recovery ─────────────────────────────────────
assert.match(activity, /onReceivedError/, 'WebView surfaces main-frame errors (no silent white screen)');
assert.match(activity, /showErrorSurface/, 'WebView shows a recoverable error surface with a retry button');
assert.match(activity, /webView\.destroy\(\)/, 'WebView is destroyed in Activity onDestroy (no leaked native buffer)');
assert.match(activity, /assetLoader\s*=\s*null/, 'WebViewAssetLoader reference is cleared in Activity onDestroy');



// ── v1.2.3 responsive layout, station map and overlay regression guards ────
const mobileLandscapeCss = read('design/android-mobile.css');
const stationMapCss = read('design/stations.css');
const settingsViewCss = read('design/settings-view.css');
const formOverlaySource = read('modules.js');
assert.match(gradle, /versionCode 14/);
assert.ok(gradle.includes("versionName '1.2.6'"));
assert.match(mobileLandscapeCss, /orientation:\s*landscape/);
assert.match(mobileLandscapeCss, /touch-action:\s*pan-x/);
assert.match(mobileLandscapeCss, /reference-group-body\s*\{/);
assert.match(stationMapCss, /aspect-ratio:\s*var\(--station-map-ratio/);
assert.match(settingsViewCss, /reference-group-body\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,1fr\)\s*!important/);
assert.match(formOverlaySource, /closeJalaliPopover\(\);\s*closeOpenCombos\(\);/);
assert.match(formOverlaySource, /function openJalaliPopover\(wrap, opener\)[\s\S]{0,180}closeOpenCombos\(\);/);
console.log('Android 1.2.3 landscape, map geometry and exclusive-overlay guards passed.');


// ── Theme-two nested list overlay scroll isolation ────────────────────────────
const themeTwoSource = read('theme-two.js');
const optionManagerCss = read('design/option-manager.css');
assert.match(mobileLandscapeCss, /body\s*\{[\s\S]{0,180}display:\s*flex\s*!important/);
assert.match(mobileLandscapeCss, /\.app-menu-nav\s*\{[\s\S]{0,240}flex-wrap:\s*nowrap\s*!important/);
assert.match(themeTwoSource, /function closeManager\(\)[\s\S]{0,250}atlas-option-manager-open/);
assert.match(themeTwoSource, /function openManager\(\)[\s\S]{0,280}atlas-option-manager-open/);
assert.match(optionManagerCss, /\.atlas-option-manager-body\s*\{[\s\S]{0,320}overscroll-behavior:\s*contain/);
assert.match(optionManagerCss, /html\.atlas-option-manager-open,[\s\S]{0,120}overflow:\s*hidden\s*!important/);
console.log('Theme-two option manager scroll isolation checks passed.');


assert.match(formOverlaySource, /if \(combinedPanel === panel\) combinedPanel = null/);
assert.match(formOverlaySource, /if \(combinedPanel\.hidden\)\s*\{\s*combinedPanel = null;/);
console.log('Closed combo panels cannot be resurrected by document scroll.');


// ── v1.2.3 bottom dock, map gestures, station inventory and native intents ──
assert.match(gradle, /versionCode 14/);
assert.ok(gradle.includes("versionName '1.2.6'"));
assert.match(mobileCss, /body > aside\.app-menu\s*\{[\s\S]*?order:\s*2\s*!important/);
assert.match(mobileCss, /body > main\.shell\s*\{[\s\S]*?order:\s*1\s*!important[\s\S]*?overflow-y:\s*auto/);
assert.match(mobileCss, /grid-template-columns:\s*repeat\(auto-fit,\s*minmax/);
assert.match(mobileCss, /touch-action:\s*none\s*!important/);
assert.match(modules, /startDistance/);
assert.match(modules, /state\.vy = pan\.anchorY/);
assert.match(modules, /state\.scale = Math\.min\(maxScale/);
assert.match(modules, /scrollElement\.scrollTop = Math\.max/);
assert.match(modules, /event\.__atlasMapGestureMoved/);
assert.match(modules, /if \(pointerType === 'touch'\) \{/);
assert.match(modules, /singleTouch:\s*true/);
assert.match(modules, /function stationMapRecords\(\)[\s\S]{0,700}return stationRecords\(\);/);
assert.match(activity, /Intent\.ACTION_DIAL/);
assert.match(activity, /Intent\.ACTION_SENDTO/);
assert.match(activity, /smsto:/);
assert.doesNotMatch(activity, /android\.permission\.(CALL_PHONE|SEND_SMS)/);
assert.match(read('.github/workflows/android-apk.yml'), /generate-android-icons\.py/);
assert.match(read('tools/generate-android-icons.py'), /design.*icons.*atlas-shift-logo\.png/);
assert.match(mobileCss, /@media \(max-width: 1024px\)[\s\S]*?body > aside\.app-menu/);
assert.match(modules, /const view=currentView\|\|window\.ATLAS_CURRENT_VIEW/);
assert.match(modules, /if\(moduleKey==='stations'&&section\) render\('stations',section\)/);
assert.match(activity, /shouldOverrideUrlLoading\(WebView view, String url\)/);
assert.match(activity, /message\.putExtra\("sms_body", body\)/);
console.log('Android 1.2.6 bottom navigation, fluid grid, map refresh, native phone intents and launcher icon checks passed.');

 // Launcher icons use a white backing on legacy Android and a transparent adaptive foreground.
assert.match(iconGenerator, /\(0, 0, 0, 0\) if foreground else \(255, 255, 255, 255\)/);
assert.match(iconColors, /launcher_background">#FFFFFF/);
assert.match(phonebookCss, /\.atlas-pb-modal \.atlas-pb-actions\{position:sticky;bottom:0/);
assert.match(phonebookCss, /max-height:calc\(100% - 8px\)/);
assert.match(modalCss, /inset: 0 0 calc\(51px \+ env\(safe-area-inset-bottom/);
assert.match(modalCss, /position: sticky;[\s\S]{0,80}bottom: 0/);
console.log('White launcher background, visible phonebook actions and mobile dialog bounds checks passed.');

// ── v1.2.6: touch long-press map editing, reliable native SMS, office palette ──
assert.match(gradle, /versionCode 14/);
assert.ok(gradle.includes("versionName '1.2.6'"));
assert.match(modules, /touchPress\.started\s*=\s*true/);
assert.match(modules, /map\._atlasStationDragActive\s*=\s*true/);
assert.match(modules, /},\s*1000\)/, 'station marker dragging starts after a one-second hold');
assert.match(modules, /clearTouchPress\(event\.pointerId,\s*false\)/);
assert.match(app, /href="smsto:'\+encodeURIComponent\(smsNumber\)/);
assert.match(modules, /href="smsto:'\s*\+\s*encodeURIComponent\(dial\)/);
assert.match(activity, /getEncodedSchemeSpecificPart\(\)/);
assert.match(activity, /extractSmsBody\(encodedPart\)/);
assert.match(activity, /static String extractSmsBody\(String encodedSchemeSpecificPart\)/);
assert.match(activity, /Uri\.decode\(encodedValue\)/);
assert.doesNotMatch(activity, /uri\.getQueryParameter\("body"\)/);
assert.match(themeSwitch, /'office-light'/);
assert.match(html, /data-app-theme="office-light"/);
assert.match(officeSkin, /--bg:\s*#f3f6fa/);
assert.match(officeSkin, /--panel:\s*#ffffff/);
assert.match(modalCss, /calc\(51px \+ env\(safe-area-inset-bottom/);
assert.ok(modalCss.includes('.atlas-pb-modal.atlas-modal-backdrop') && modalCss.includes('calc(59px + env(safe-area-inset-bottom, 0px)) 0;'), 'phonebook dialog has its own dock-safe bottom inset');
assert.match(phonebookCss, /max-height:calc\(100% - 8px\)/);
assert.match(serviceWorker, /atlas-shift-v216-dashboard-station-popup/);
assert.match(modules, /Dashboard map: use the native click activation path/);
assert.match(modules, /openStationInfo\(node\.dataset\.stationId, false\)/);
assert.match(serviceWorker, /design\/skins\/office-light\.css/);
console.log('Android 1.2.6 long-press map positioning, native SMS URI parsing, office-light skin and tight modal-to-dock spacing checks passed.');
