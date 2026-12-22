'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const html = read('index.html');
const mobileCss = read('design/android-mobile.css');
const activity = read('android/app/src/main/java/com/atlas/shift/MainActivity.java');
const app = read('app.js');
const gradle = read('android/app/build.gradle');

assert.ok(gradle.includes("applicationId 'com.atlas.shift.hse'"), 'fixed installer identity must remain stable for future signed updates');
assert.match(gradle, /versionCode 7/);
assert.ok(gradle.includes("versionName '1.1.5'"));

const menuRouteStart = app.indexOf("  document.addEventListener('click',event=>{\\n    const link=event.target.closest('a.app-menu-item');");
const menuRouteEnd = app.indexOf("  window.addEventListener('popstate',renderRoute);", menuRouteStart);
assert.ok(menuRouteStart >= 0 && menuRouteEnd > menuRouteStart, 'main menu route handler must exist');
const menuRouteHandler = app.slice(menuRouteStart, menuRouteEnd);
assert.match(menuRouteHandler, /history\\.pushState/);
assert.match(menuRouteHandler, /renderRoute\\(nextView\\)/);
assert.doesNotMatch(menuRouteHandler, /appassets\\.androidplatform\\.net/, 'Android menus must not force a full document reload');
assert.match(read('sw.js'), /atlas-shift-v201-restore-spa-menu-routing/);

assert.match(html, /design\/android-mobile\.css/, 'Android mobile stylesheet must be loaded');

assert.match(mobileCss, /#dashboard\.free-layout\s*\{/);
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

assert.match(app, /appassets\.androidplatform\.net/, 'Android WebView route fallback must be enabled');
assert.match(app, /window\.location\.assign\(destination\.href\)/, 'Android menu must navigate using the selected view URL');

console.log('Android mobile layout static checks passed.');
