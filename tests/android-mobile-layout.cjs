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
const app = read('app.js');
const modules = read('modules.js');
const menuManager = read('menu-manager.js');
const gradle = read('android/app/build.gradle');

assert.ok(gradle.includes("applicationId 'com.atlas.shift.hse.android'"), 'new stable Android package avoids conflicts with earlier debug-signed attempts');
assert.match(gradle, /versionCode 8/);
assert.ok(gradle.includes("versionName '1.2.0'"));

assert.match(html, /design\\/android-mobile\\.css/, 'Android mobile stylesheet must be loaded');
assert.match(mobileCss, /#dashboard\\.free-layout\\s*\\{/);
assert.match(mobileCss, /#dashboard\\.free-layout\\s*>\\s*\\.widget\\s*\\{[\\s\\S]*?position:\\s*relative\\s*!important/);
assert.match(mobileCss, /#dashboard\\.free-layout\\s*>\\s*\\.widget\\s*>\\s*\\.free-body\\s*\\{[\\s\\S]*?overflow:\\s*visible\\s*!important/);
assert.match(mobileCss, /touch-action:\\s*pan-y/);
assert.match(mobileCss, /\\.module-table-wrap\\s*\\{[\\s\\S]*?overflow-x:\\s*auto\\s*!important/);
assert.match(mobileCss, /touch-action:\\s*pan-x\\s+pan-y/);
assert.match(mobileCss, /\\.module-table\\s*\\{[\\s\\S]*?min-width:\\s*max\\(/);
assert.match(mobileCss, /font-size:\\s*clamp\\(/);

assert.match(activity, /setOnApplyWindowInsetsListener/);
assert.match(activity, /WindowInsets\\.Type\\.systemBars\\(\\)/);
assert.match(activity, /view\\.setPadding\\(/);
assert.match(app, /window\\.ATLAS_CURRENT_VIEW\\s*=\\s*view/);
assert.match(modules, /window\\.ATLAS_CURRENT_VIEW\\s*\\|\\|/);
assert.match(menuManager, /a\\.dataset\\.routeView\\s*=/);

const menuComment = app.indexOf('// Navigate the main menu inside the existing app shell');
const handlerStart = app.indexOf("  document.addEventListener('click',event=>{\\n    const eventTarget", menuComment);
const popstateStart = app.indexOf("  window.addEventListener('popstate',()=>renderRoute());", handlerStart);
assert.ok(menuComment >= 0 && handlerStart > menuComment && popstateStart > handlerStart, 'Android menu route controller and safe popstate handler must exist');
const handlerSource = app.slice(handlerStart, popstateStart + "  window.addEventListener('popstate',()=>renderRoute());".length);
assert.match(handlerSource, /history\\.pushState/);
assert.match(handlerSource, /history\\.replaceState/);
assert.match(handlerSource, /renderRoute\\(nextView\\)/);
assert.doesNotMatch(handlerSource, /location\\.assign/, 'route changes must not reload the Android document');
assert.match(handlerSource, /popstate',\\(\\)=>renderRoute\\(\\)/, 'back/forward navigation must read the URL, not treat PopStateEvent as a route');

function runMenuClick({ routeView, href, failPushState = false }) {
  let clickHandler = null;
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
    locationAssign() { calls.assigned += 1; },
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

assert.match(app, /window\\.addEventListener\\('popstate',\\(\\)=>renderRoute\\(\\)\\)/);
console.log('Android menu routing behavior checks passed (normal click, URL fallback, blocked pushState, and back/forward handler).');
