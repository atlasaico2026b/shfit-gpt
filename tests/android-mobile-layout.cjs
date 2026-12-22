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

assert.ok(gradle.includes("applicationId 'com.atlas.shift.hse.mobile'"), 'fresh package ID avoids installer conflicts with prior attempts');
assert.match(gradle, /versionCode 6/);
assert.ok(gradle.includes("versionName '1.1.4'"));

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
