(() => {
  'use strict';

  const STORAGE_KEY = 'atlasShiftMainMenuConfigV1';
  const DEFAULTS = [
    { id: 'dashboard', title: 'داشبورد', icon: 'dashboard', href: './index.html', fixed: true },
    { id: 'employees', title: 'کارکنان', icon: 'employees', href: './index.html?view=employees' },
    { id: 'shifts', title: 'شیفت‌ها', icon: 'shifts', href: './index.html?view=shifts' },
    { id: 'missions', title: 'مأموریت‌ها', icon: 'missions', href: './index.html?view=missions' },
    { id: 'leaves', title: 'مرخصی‌ها', icon: 'leaves', href: './index.html?view=leaves' },
    { id: 'vehicles', title: 'خودروها', icon: 'vehicles', href: './index.html?view=vehicles' },
    { id: 'stations', title: 'ایستگاه‌ها', icon: 'stations', href: './index.html?view=stations' },
    { id: 'gasmeters', title: 'گازسنج‌ها', icon: 'gasmeters', href: './index.html?view=gasmeters' },
    { id: 'notes', title: 'یادداشت‌ها', icon: 'notes', href: './index.html?view=notes' },
    { id: 'programs', title: 'برنامه‌ها و پرونده‌ها', icon: 'programs', href: './index.html?view=programs' },
    { id: 'phonebook', title: 'دفترچه تلفن', icon: 'phonebook', href: './index.html?view=phonebook' },
    { id: 'reports', title: 'گزارشات', icon: 'reports', href: './index.html?view=reports' },
    { id: 'settings', title: 'تنظیمات', icon: 'settings', href: './index.html?view=settings', fixed: true }
  ];
  const TARGETS = {
    dashboard: './index.html', employees: './index.html?view=employees',
    shifts: './index.html?view=shifts',
    missions: './index.html?view=missions', leaves: './index.html?view=leaves',
    vehicles: './index.html?view=vehicles', stations: './index.html?view=stations', gasmeters: './index.html?view=gasmeters',
    maintenance: './index.html?view=maintenance', faults: './index.html?view=faults',
    gaslogs: './index.html?view=gaslogs',
    notes: './index.html?view=notes', programs: './index.html?view=programs',
    phonebook: './index.html?view=phonebook', reports: './index.html?view=reports'
  };
  const ICONS = Object.fromEntries(DEFAULTS.map(item => [item.id, item.icon]));
  let config = load();

  function load() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch (_) {}
    const hidden = Array.isArray(saved.hidden) ? saved.hidden.filter(id => typeof id === 'string') : [];
    const labels = saved.labels && typeof saved.labels === 'object' ? saved.labels : {};
    const custom = Array.isArray(saved.custom) ? saved.custom.filter(item =>
      item && typeof item.id === 'string' && typeof item.title === 'string' && TARGETS[item.target]
    ) : [];
    const savedOrder = Array.isArray(saved.order) ? saved.order.filter(id => typeof id === 'string') : [];
    const defaultOrder = DEFAULTS.map(item => item.id);
    // ترتیب ذخیره‌شده باید همان‌طور که کاربر چیده بازگردد؛ منوهای تازهٔ همین نسخه
    // که در فهرست ذخیره‌شده نیستند به انتهای فهرست اضافه می‌شوند.
    const known = new Set(defaultOrder.concat(custom.map(item => item.id)));
    const order = [];
    savedOrder.concat(defaultOrder).forEach(function (id) {
      if (!known.has(id) || order.indexOf(id) >= 0) return;
      order.push(id);
    });
    return { hidden: hidden.filter(id => !['dashboard', 'settings'].includes(id)), labels, custom, order };
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
      return true;
    } catch (_) {
      status('ذخیره‌سازی انجام نشد؛ فضای ذخیره‌سازی مرورگر را بررسی کنید.');
      return false;
    }
  }

  function status(message) {
    const el = document.getElementById('mainMenuStatus');
    if (el) el.textContent = message || '';
  }

  function allItems() {
    const items = DEFAULTS.map(item => ({
      ...item,
      title: String(config.labels[item.id] || item.title),
      hidden: config.hidden.includes(item.id),
      custom: false
    }));
    config.custom.forEach(item => items.push({
      id: item.id, title: item.title, icon: '+', href: TARGETS[item.target],
      hidden: false, custom: true, target: item.target
    }));
    const rank = new Map(config.order.map((id, index) => [id, index]));
    return items.sort((a, b) => {
      const ar = rank.has(a.id) ? rank.get(a.id) : 1000 + DEFAULTS.findIndex(x => x.id === a.id);
      const br = rank.has(b.id) ? rank.get(b.id) : 1000 + DEFAULTS.findIndex(x => x.id === b.id);
      return ar - br;
    });
  }

  function renderNav(items) {
    const nav = document.querySelector('.app-menu-nav');
    if (!nav) return;
    const fragment = document.createDocumentFragment();
    items.filter(item => !item.hidden).forEach(item => {
      const a = document.createElement('a');
      a.className = 'app-menu-item';
      a.href = item.href;
      a.dataset.menuId = item.id;
      try { a.dataset.routeView = item.target || new URL(item.href, window.location.href).searchParams.get('view') || 'dashboard'; }
      catch (_) { a.dataset.routeView = item.target || item.id || 'dashboard'; }
      if (item.fixed) a.dataset.dragLocked = '';
      const icon = document.createElement('span');
      icon.className = 'nav-ico';
      if (window.atlasIcon && window.ATLAS_ICONS && window.ATLAS_ICONS[item.icon]) {
        icon.innerHTML = window.atlasIcon(item.icon);
      } else {
        icon.textContent = item.icon;
      }
      a.append(icon, document.createTextNode(item.title));
      fragment.appendChild(a);
    });
    nav.replaceChildren(fragment);
    // app.js resolves a cold-start ?view= route before this deferred menu
    // renderer runs. Re-apply the active route after replacing the nav DOM.
    const currentView = window.ATLAS_CURRENT_VIEW ||
      new URLSearchParams(window.location.search).get('view') || 'dashboard';
    nav.querySelectorAll('a.app-menu-item').forEach(function (link) {
      const target = link.dataset.routeView || 'dashboard';
      const active = target === currentView;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    attachNavDrag(nav);
  }

  // ترتیب منوی کنار صفحه با درگ عوض می‌شود و بلافاصله ذخیره می‌شود.
  // چیزی که روی صفحه می‌بینی همان ترتیب فرزندان nav است.
  function applyNavOrder(nav) {
    const shown = Array.from(nav.querySelectorAll('[data-menu-id]')).map(a => a.dataset.menuId);
    const known = new Set(allItems().map(item => item.id));
    const rest = config.order.filter(id => known.has(id) && shown.indexOf(id) < 0);
    const ordered = shown.concat(rest);
    if (ordered.length !== known.size) return;
    config.order = ordered;
    if (save()) renderManager();
  }

  function attachNavDrag(nav) {
    if (!window.AtlasDragReorder || !nav) return;
    window.AtlasDragReorder.attach(nav, {
      itemSelector: '.app-menu-item',
      injectHandle: false,
      touchMode: 'longpress',
      lockedSelector: '[data-drag-locked]',
      onReorder: applyNavOrder
    });
  }

  function button(text, action, disabled = false) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.dataset.menuAction = action;
    b.disabled = disabled;
    b.style.cssText = 'padding:6px 9px;border-radius:8px;border:1px solid rgba(140,210,255,.25);background:rgba(80,150,210,.1);color:inherit;font:inherit;font-size:12px;cursor:pointer';
    return b;
  }

  function renderManager() {
    const list = document.getElementById('mainMenuList');
    if (!list) return;
    const items = allItems();
    list.replaceChildren();
    items.forEach((item, index) => {
      const row = document.createElement('div');
      row.dataset.menuRow = item.id;
      row.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:9px;border:1px solid rgba(140,210,255,.18);border-radius:10px;background:rgba(80,140,200,.05)';
      const main = document.createElement('div');
      main.dataset.dragHandleSlot = '';
      main.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:0';
      const label = document.createElement('label');
      label.textContent = item.custom ? 'عنوان منوی سفارشی' : 'عنوان منو';
      label.style.cssText = 'display:grid;gap:6px;min-width:0;flex:1;font-size:11px;color:var(--muted)';
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 40;
      input.value = item.title;
      input.dataset.menuLabel = item.id;
      input.setAttribute('aria-label', 'عنوان منو: ' + item.title);
      input.style.cssText = 'width:100%;box-sizing:border-box;padding:8px;border-radius:8px;background:rgba(0,0,0,.16);color:inherit;border:1px solid rgba(140,210,255,.2);font:inherit';
      label.appendChild(input);
      main.appendChild(label);
      const controls = document.createElement('div');
      controls.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;align-items:center';
      controls.appendChild(button('↑', 'up:' + item.id, index === 0 || item.id === 'dashboard'));
      controls.appendChild(button('↓', 'down:' + item.id, index === items.length - 1 || item.id === 'settings'));
      if (item.custom) controls.appendChild(button('حذف', 'delete:' + item.id));
      else {
        const visible = document.createElement('label');
        visible.style.cssText = 'display:flex;align-items:center;gap:5px;font-size:11px;white-space:nowrap';
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.checked = !item.hidden;
        check.disabled = !!item.fixed;
        check.dataset.menuVisible = item.id;
        visible.append(check, document.createTextNode('نمایش'));
        controls.appendChild(visible);
      }
      row.append(main, controls);
      list.appendChild(row);
    });
    attachDrag(list);
  }

  // ترتیب ردیف‌ها در DOM همان ترتیب منو است؛ بعد از هر درگ همان را ذخیره می‌کنیم.
  function applyDragOrder(list) {
    const ids = Array.from(list.querySelectorAll('[data-menu-row]')).map(row => row.dataset.menuRow);
    const byId = new Map(allItems().map(item => [item.id, item]));
    const ordered = ids.map(id => byId.get(id)).filter(Boolean);
    if (!ordered.length || ordered.length !== ids.length) return;
    config.order = ordered.map(item => item.id);
    save();
  }

  function attachDrag(list) {
    if (!window.AtlasDragReorder) return;
    window.AtlasDragReorder.attach(list, {
      itemSelector: '[data-menu-row]',
      onReorder: applyDragOrder
    });
  }

  function render() {
    const items = allItems();
    renderNav(items);
    renderManager();
  }

  function resetToDefault() {
    config.hidden = [];
    config.labels = {};
    config.custom = [];
    config.order = DEFAULTS.map(item => item.id);
    save();
    render();
    status('منوها به حالت پیش‌فرض بازگردانده شد.');
  }

  function bind() {
    const add = document.getElementById('addMainMenu');
    if (add && add.dataset.bound !== '1') {
      add.dataset.bound = '1';
      add.addEventListener('click', () => {
        const titleField = document.getElementById('newMenuTitle');
        const targetField = document.getElementById('newMenuTarget');
        const title = titleField.value.trim();
        const target = targetField.value;
        if (!title) { status('ابتدا عنوان منو را وارد کنید.'); titleField.focus(); return; }
        const id = 'custom-' + Date.now().toString(36);
        config.custom.push({ id, title, target });
        config.order.push(id);
        if (!save()) { config.custom = config.custom.filter(item => item.id !== id); return; }
        titleField.value = '';
        render();
        status('منو اضافه شد. برای استفاده، آن را از نوار منو باز کنید.');
      });
    }

    const reset = document.getElementById('resetMainMenu');
    if (reset && reset.dataset.bound !== '1') {
      reset.dataset.bound = '1';
      reset.addEventListener('click', () => {
        const ok = confirm('آیا مطمئن هستید که می‌خواهید منوها را به حالت پیش‌فرض برگردانید؟');
        if (ok) resetToDefault();
      });
    }

    const list = document.getElementById('mainMenuList');
    if (list && list.dataset.bound !== '1') {
      list.dataset.bound = '1';
      list.addEventListener('change', event => {
        const check = event.target.closest('[data-menu-visible]');
        const label = event.target.closest('[data-menu-label]');
        if (check) {
          const id = check.dataset.menuVisible;
          config.hidden = check.checked ? config.hidden.filter(value => value !== id) : [...new Set([...config.hidden, id])];
          if (save()) { render(); status('وضعیت نمایش منو ذخیره شد.'); }
        } else if (label) {
          const id = label.dataset.menuLabel;
          const value = label.value.trim();
          if (!value) { status('عنوان منو نمی‌تواند خالی باشد.'); renderManager(); return; }
          if (config.custom.some(item => item.id === id)) {
            config.custom = config.custom.map(item => item.id === id ? { ...item, title: value } : item);
          } else config.labels[id] = value;
          if (save()) { renderNav(allItems()); status('عنوان منو ذخیره شد.'); }
        }
      });
      list.addEventListener('click', async event => {
        const b = event.target.closest('[data-menu-action]');
        if (!b || b.disabled) return;
        const [action, id] = b.dataset.menuAction.split(':');
        const items = allItems();
        const index = items.findIndex(item => item.id === id);
        if (index < 0) return;
        if (action === 'delete') {
          const item = config.custom.find(entry => entry.id === id);
          if (!item) return;
          const ok = await window.ATLAS_MODULES.confirm({
            title: 'حذف میان‌بر منو',
            message: 'این میان‌بر منو حذف شود؟ اطلاعات صفحهٔ مقصد حذف نمی‌شود.',
            confirmLabel: 'حذف میان‌بر',
            danger: true
          });
          if (!ok) return;
          config.custom = config.custom.filter(entry => entry.id !== id);
          config.order = config.order.filter(value => value !== id);
          if (save()) { render(); status('میان‌بر حذف شد؛ اطلاعات بخش مقصد دست‌نخورده باقی ماند.'); }
          return;
        }
        const next = action === 'up' ? index - 1 : index + 1;
        if (next < 0 || next >= items.length) return;
        if (items[index].id === 'dashboard' || items[next].id === 'dashboard' || items[index].id === 'settings' || items[next].id === 'settings') return;
        [items[index], items[next]] = [items[next], items[index]];
        config.order = items.map(item => item.id);
        if (save()) { render(); status('ترتیب منوها ذخیره شد.'); }
      });
    }
  }

  function init() {
    if (!document.querySelector('.app-menu-nav') || !document.getElementById('mainMenuList')) return;
    bind();
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();