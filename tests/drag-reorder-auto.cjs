/* دستور کلی درگ ردیف‌ها: هر فهرست ساختاری (عنوان/تب/کارت) که کانتینرش
   data-drag-list داشته باشد، خودکار به موتور درگ عمومی می‌نشیند؛ ترتیب
   data-key ردیف‌ها با data-drag-persist در localStorage ذخیره می‌شود و رندر
   بعدی (مثلاً کارت‌های قالب شیفت/روزکار در برنامه‌ریز) با همان ترتیب
   می‌گردد. ریشهٔ باگ پیشین: درگ فقط روی فهرست‌های خاص attach می‌شد.
   اجرا: node tests/drag-reorder-auto.cjs */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const dragSrc = fs.readFileSync(path.join(root, 'design/drag-reorder.js'), 'utf8');
const plannerSrc = fs.readFileSync(path.join(root, 'design/shift-planner.js'), 'utf8');

const checks = [];
function check(name, ok, detail) { checks.push({ name, ok: Boolean(ok), extra: detail === undefined ? '' : String(detail) }); }

/* ── DOM سبک (همان رویهٔ live-drag-reorder-dom، با افزودنی‌های دستور خودکار) ── */
const W = 100, H = 40, GAP = 10;

function matches(el, selector) {
  const s = String(selector || '').trim();
  if (s === '*') return true;
  if (s.startsWith('.')) return el.className.split(/\s+/).includes(s.slice(1));
  const attr = s.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
  if (attr) {
    const value = el.attrs[attr[1]];
    return attr[2] === undefined ? value !== undefined : value === attr[2];
  }
  return false;
}

function createElement(tag, className) {
  const el = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    className: className || '',
    attrs: {},
    style: {},
    children: [],
    parentNode: null,
    textContent: '',
    offsetWidth: W,
    get firstChild() { return this.children[0] || null; },
    get classList() {
      const self = this;
      return {
        add(name) { const set = new Set(self.className.split(/\s+/).filter(Boolean)); set.add(name); self.className = [...set].join(' '); },
        remove(name) { self.className = self.className.split(/\s+/).filter((c) => c && c !== name).join(' '); },
        contains(name) { return self.className.split(/\s+/).includes(name); }
      };
    },
    setAttribute(name, value) { this.attrs[name] = String(value); },
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; },
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); },
    matches(selector) { return matches(this, selector); },
    closest(selector) {
      let node = this;
      while (node && node.matches) { if (node.matches(selector)) return node; node = node.parentNode; }
      return null;
    },
    querySelector() { return null; },
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    insertBefore(child, ref) {
      if (child.parentNode) child.parentNode.removeChild(child);
      const index = ref ? this.children.indexOf(ref) : this.children.length;
      child.parentNode = this;
      this.children.splice(index < 0 ? this.children.length : index, 0, child);
      return child;
    },
    removeChild(child) {
      const index = this.children.indexOf(child);
      if (index >= 0) this.children.splice(index, 1);
      child.parentNode = null;
      return child;
    },
    contains(node) {
      let cur = node;
      while (cur) { if (cur === this) return true; cur = cur.parentNode; }
      return false;
    },
    get index() { return this.parentNode ? this.parentNode.children.indexOf(this) : -1; },
    get offsetLeft() {
      if (!this.parentNode) return 0;
      return this.parentNode.layout === 'column' ? 0 : this.index * (W + GAP);
    },
    get offsetTop() {
      if (!this.parentNode) return 0;
      return this.parentNode.layout === 'column' ? this.index * (H + GAP) : 0;
    },
    getBoundingClientRect() {
      const left = (this.parentNode ? this.parentNode.left || 0 : 0) + this.offsetLeft;
      const top = (this.parentNode ? this.parentNode.top || 0 : 0) + this.offsetTop;
      return { left, top, right: left + W, bottom: top + H, width: W, height: H };
    }
  };
  return el;
}

function createList(attrs) {
  const el = createElement('div', 'sp-split-list');
  Object.assign(el.attrs, attrs);
  el.nodeType = 1;
  el.layout = 'column';
  el.left = 0;
  el.top = 0;
  el._listeners = new Map();
  el.addEventListener = (type, handler) => {
    if (!el._listeners.has(type)) el._listeners.set(type, []);
    el._listeners.get(type).push(handler);
  };
  el.removeEventListener = () => {};
  return el;
}

function makeItems(list, keys) {
  keys.forEach((key) => {
    const item = createElement('li', 'item');
    item.setAttribute('data-key', key);
    list.appendChild(item);
  });
}

/* ── محیط: document + localStorage + رویداد atlas-drag-reordered ── */
const autoLists = [];
const dragEvents = [];
const store = new Map();
const documentHandlers = new Map();

function makeList(attrs) {
  const list = createList(attrs);
  makeItems(list, ['a', 'b', 'c']);
  autoLists.push(list);
  return list;
}

const listPersist = makeList({ 'data-drag-list': '', 'data-drag-item': '.item', 'data-drag-persist': 'shiftTemplatesOrder' });
const listOff = makeList({ 'data-drag-list': '', 'data-drag-item': '.item', 'data-drag-auto': 'off' });
const listNoInject = makeList({ 'data-drag-list': '', 'data-drag-item': '.item', 'data-drag-inject': 'false' });

const docBody = createElement('body', '');
const document = {
  readyState: 'complete',
  body: docBody,
  addEventListener(type, handler) {
    if (!documentHandlers.has(type)) documentHandlers.set(type, []);
    documentHandlers.get(type).push(handler);
  },
  removeEventListener(type, handler) {
    const list = documentHandlers.get(type) || [];
    const i = list.indexOf(handler);
    if (i >= 0) list.splice(i, 1);
  },
  createElement(tag) { return createElement(tag, ''); },
  dispatchEvent(event) { dragEvents.push(event); return true; },
  querySelectorAll(selector) { return selector === '[data-drag-list]' ? autoLists.slice() : []; }
};

const ctx = {
  console,
  Map, WeakMap, WeakSet, Set, Array, Object, String, Number, JSON, Math,
  document,
  CustomEvent: class CustomEvent {
    constructor(type, init) { this.type = type; this.detail = init ? init.detail : undefined; }
  },
  MutationObserver: class MutationObserver {
    constructor(callback) { ctx.__moCallback = callback; }
    observe() {}
  }
};
ctx.window = ctx;
ctx.globalThis = ctx;
ctx.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => { store.set(key, String(value)); },
  removeItem: (key) => { store.delete(key); }
};
ctx.setTimeout = () => 0;
ctx.clearTimeout = () => {};
ctx.requestAnimationFrame = (cb) => { cb(); return 0; };
ctx.matchMedia = () => ({ matches: false });

vm.createContext(ctx);
vm.runInContext(dragSrc, ctx);
const Atlas = ctx.AtlasDragReorder;

function fire(type, coords) {
  const base = { pointerId: 1, pointerType: 'mouse', button: 0, preventDefault() {}, stopPropagation() {} };
  if (type === 'pointerdown') {
    (listPersist._listeners.get(type) || []).forEach((h) => h(Object.assign({}, base, coords)));
  } else {
    (documentHandlers.get(type) || []).forEach((h) => h(Object.assign({}, base, coords)));
  }
}

function center(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

const listItems = (list) => list.children.filter((el) => el.nodeType === 1 && el.matches('.item'));
const itemKeys = (list) => listItems(list).map((el) => el.getAttribute('data-key'));

/* ── ۱ · خودکار نشستن فهرست‌ها روی موتور (scan ابتدایی) ── */
check('دستور خودکار: فهرستِ data-drag-list خودکار attach می‌شود', Atlas.isBound(listPersist) === true);
check('دستور خودکار: data-drag-auto="off" فهرست را از قاعده خارج می‌کند', Atlas.isBound(listOff) === false);
check('دستور خودکار: علامت data-drag-auto-bound روی فهرستِ متصل‌شده می‌ماند', listPersist.getAttribute('data-drag-auto-bound') === '1');

/* ── ۲ · دستگیرهٔ ⠿ پیش‌فرض تزریق می‌شود مگر data-drag-inject="false" ── */
check('دستگیرهٔ ⠿ به کارت اول تزریق شد', listItems(listPersist)[0].children.some((c) => c.getAttribute && c.getAttribute('data-drag-handle') !== null));
check('data-drag-inject="false": دستگیرهٔ تازه ساخته نمی‌شود', listItems(listNoInject)[0].children.length === 0);

/* ── ۳ · یک درگ واقعی: کارت a از روی دستگیره زیر b رها می‌شود ── */
{
  const items = listItems(listPersist);
  const handle = items[0].children.find((c) => c.getAttribute && c.getAttribute('data-drag-handle') !== null);
  const start = center(items[0]);
  const target = center(items[1]);
  fire('pointerdown', { target: handle, clientX: start.x, clientY: start.y });
  fire('pointermove', { clientX: start.x, clientY: target.y + 5 });
  fire('pointerup', { clientX: start.x, clientY: target.y + 5 });
  check('درگ، ترتیب DOM همان لحظه عوض می‌کند', itemKeys(listPersist).join(',') === 'b,a,c');
}

/* ── ۴ · data-drag-persist: ترتیب data-key در localStorage + رویداد سراسری ── */
check('ترتیب کلیدها در localStorage (کلیدِ data-drag-persist) ذخیره شد', store.get('shiftTemplatesOrder') === JSON.stringify(['b', 'a', 'c']), store.get('shiftTemplatesOrder'));
check('رویداد atlas-drag-reordered روی document با کلیدهای تازه می‌آید',
  dragEvents.length === 1 && dragEvents[0].type === 'atlas-drag-reordered' &&
  dragEvents[0].detail.keys.join(',') === 'b,a,c');

/* ── ۵ · فهرست تازهٔ بعد از رندر (innerHTML) دوباره خودکار می‌نشیند ── */
{
  const list2 = makeList({ 'data-drag-list': '', 'data-drag-item': '.item', 'data-drag-persist': 'shiftMethodsOrder' });
  ctx.__moCallback([{ addedNodes: [list2] }]);
  check('فهرست تازهٔ رندرشده توسط MutationObserver خودکار attach می‌شود', Atlas.isBound(list2) === true);
  check('فهرست تازه هم دستگیرهٔ ⠿ دارد', listItems(list2)[0].children.some((c) => c.getAttribute && c.getAttribute('data-drag-handle') !== null));
}

/* ── ۶ · قرارداد اتصال کارت‌های برنامه‌ریز شیفت (سایس سورس) ── */
check('کارت‌های قالب شیفت: data-drag-list + کلید ذخیرهٔ shiftTemplatesOrder',
  /data-drag-list\s+data-drag-item="\.sp-card"\s+data-drag-persist="shiftTemplatesOrder"/.test(plannerSrc));
check('کارت‌های قالب روزکاری: data-drag-list + کلید ذخیرهٔ shiftMethodsOrder',
  /data-drag-list\s+data-drag-item="\.sp-card"\s+data-drag-persist="shiftMethodsOrder"/.test(plannerSrc));
check('کارت‌ها data-key و جایِ دستگیرهٔ ⠿ دارند',
  plannerSrc.indexOf('data-key="' + "' + esc(item.id)") >= 0 && plannerSrc.indexOf('data-drag-handle-slot') >= 0);
check('رندر بعدی، کارت‌ها را با ترتیبِ ذخیره‌شدهٔ کاربر می‌آورد',
  /sortBySavedKeyOrder\(state\.shiftTemplates \|\| \[\], 'shiftTemplatesOrder'\)/.test(plannerSrc) &&
  /sortBySavedKeyOrder\(state\.shiftMethods \|\| \[\], 'shiftMethodsOrder'\)/.test(plannerSrc));
check('کلید ناشناس ته ترتیب ذخیره‌شده می‌نشیند (خودترمیمی)',
  /ia === undefined \? order\.length : ia/.test(plannerSrc));
check('ترتیب ذخیره‌شده از localStorage خوانده می‌شود',
  /localStorage\.getItem\(key\) \|\| '\[\]'/.test(plannerSrc));

const failed = checks.filter((c) => !c.ok);
checks.forEach((c) => console.log((c.ok ? '✅ PASS' : '❌ FAIL') + ' — ' + c.name + (c.extra ? '  [' + c.extra + ']' : '')));
console.log('\n── summary: ' + (checks.length - failed.length) + '/' + checks.length + ' passed ──');
process.exit(failed.length ? 1 : 0);
