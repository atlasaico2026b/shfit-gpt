#!/usr/bin/env node
const fs = require('fs');

console.log('Testing app.js loading...');

// Mock browser global environment
// Stub عنصری که همهٔ روش‌های مصرفی app.js را دارد؛ چون app.js فرض می‌کند DOM واقعی دارد
// (مثلاً $('#dashboard') سپس .querySelectorAll روی آن را صدا می‌زند).
function makeEl() {
  return {
    dataset: {},
    textContent: '',
    innerHTML: '',
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    style: { setProperty: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    appendChild: () => {},
    removeChild: () => {},
    setAttribute: () => {},
    getAttribute: () => null,
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }),
    // stub برای عناصر <select>
    value: '',
    options: []
  };
}
global.window = global;
global.document = {
  addEventListener: () => {},
  removeEventListener: () => {},
  querySelector: () => makeEl(),
  querySelectorAll: () => [],
  getElementById: () => makeEl(),
  getElementsByClassName: () => [],
  createElement: () => makeEl(),
  location: { search: '', href: '', pathname: '' },
  documentElement: makeEl(),
  body: makeEl(),
  dispatchEvent: () => {}
};
global.location = global.document.location;
global.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {}
};
global.navigator = { userAgent: 'node' };
global.CustomEvent = class CustomEvent { constructor(type, detail) { this.type = type; this.detail = detail; } };
// APIهای مرورگری که app.js در سطح بالا از آن‌ها استفاده می‌کند
global.getComputedStyle = () => ({ getPropertyValue: () => '' });
global.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
global.requestAnimationFrame = () => 0;
global.cancelAnimationFrame = () => {};
global.alert = () => {};
global.confirm = () => true;
global.addEventListener = () => {};
global.removeEventListener = () => {};
global.dispatchEvent = () => true;

// First load phonebook-options.js
const pbOptsCode = fs.readFileSync('design/phonebook-options.js', 'utf8');
eval(pbOptsCode);

console.log('window.AtlasPhonebookOptions loaded:', !!window.AtlasPhonebookOptions);

// Now load app.js
const appCode = fs.readFileSync('app.js', 'utf8');
try {
  eval(appCode);
  console.log('✅ app.js loaded successfully without top-level errors!');
  process.exit(0);
} catch (err) {
  console.error('❌ Error loading app.js:', err);
  process.exit(1);
}
