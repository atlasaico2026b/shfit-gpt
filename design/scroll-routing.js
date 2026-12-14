/* ── مسیردهی اسکرول: تنها مرجع رفتار چرخ موس و لمس در کل برنامه ──────────────
   قانون‌ها (به همین ترتیب):
     1) اگر نشانگر روی یک ناحیهٔ اسکرول‌شونده باشد، همان ناحیه اسکرول می‌شود و
        دیگر هیچ‌چیز (پنجرهٔ زیرین، بدنه، صفحه) حرکت نمی‌کند.
     2) اگر نشانگر روی حاشیهٔ یک پنل شناور (لیست بازشو، تقویم، مودال، کشو…)
        باشد، اسکرول به محتوای همان پنل داده می‌شود.
     3) در غیر این صورت، رفتار پیش‌فرض مرورگر (اسکرول صفحه) آزاد است؛ مگر اینکه
        یک لایهٔ باز بالای صفحه باشد که در آن صورت صفحهٔ زیرین تکان نمی‌خورد.
   برای اصلاح رفتار اسکرول در کل برنامه فقط همین فایل را تغییر دهید.
   یک CSS کنارِ همین فایل (design/scroll-routing.css) وظیفهٔ مهار «سرریز» و
   رفتار لمسی را دارد. */
(function () {
  'use strict';

  // پنل‌های شناوری که اسکرول داخلشان نباید به صفحه سرریز کند.
  const OVERLAY_SELECTOR = [
    '.atlas-combo-panel',
    '.jalali-popover',
    '.calendar-panel',
    '.atlas-pb-modal',
    '.rf-backdrop',
    '.option-manager',
    '[data-modal-backdrop]',
    '[role="dialog"]',
    '#settingsPanel',
    '#notificationDrawer',
    '.drawer'
  ].join(',');

  // ناحیه‌هایی که «سرریز»شان مهار می‌شود — اما فقط وقتی واقعاً عمودی اسکرول
  // می‌شوند. مهار سرریز روی ناحیهٔ غیراسکرول‌شونده چرخ موس را می‌بلعد و صفحه
  // دیگر حرکت نمی‌کند (باگ «اسکرول روی کادر فهرست‌ها کار نمی‌کند»).
  const CONTAIN_SELECTOR = [
    '.atlas-combo-list',
    '.atlas-combo-panel',
    '.jalali-popover',
    '.jalali-wheel',
    '[role="listbox"]',
    '.atlas-modal',
    '.atlas-modal-body',
    '[data-modal-backdrop]',
    '[role="dialog"]',
    '#settingsPanel',
    '#notificationDrawer',
    '.drawer',
    '.settings-popover',
    '.module-table-wrap',
    '.option-manager-list',
    '.gas-group-list',
    '.atlas-pb-modal',
    '.rf-backdrop',
    '.rf-sheet-wrap',
    '.frame-body'
  ].join(',');
  const CONTAIN_CLASS = 'atlas-scroll-contain';

  const SCROLL_OVERFLOW = /(auto|scroll|overlay)/;

  function styleOf(el) {
    return window.getComputedStyle(el);
  }

  // آیا این عنصر در همین محور واقعاً اسکرول می‌شود؟ (سرریز محور دیگر مهم نیست)
  function scrollable(el, axis) {
    if (!el || el.nodeType !== 1) return false;
    const style = styleOf(el);
    if (axis === 'x') return SCROLL_OVERFLOW.test(style.overflowX) && el.scrollWidth - el.clientWidth > 2;
    return SCROLL_OVERFLOW.test(style.overflowY) && el.scrollHeight - el.clientHeight > 2;
  }

  function scrollAxis(el) {
    if (!el || el.nodeType !== 1) return null;
    if (scrollable(el, 'y')) return 'y';
    if (scrollable(el, 'x')) return 'x';
    return null;
  }

  // نزدیک‌ترین جد اسکرول‌شونده «در همان محور» نسبت به یک عنصر (بدنه و html
  // حساب نمی‌شوند). عنصری که فقط افقی اسکرول می‌شود، چرخ عمودی را نمی‌بلعد؛
  // در غیر این صورت جدول‌های پهن (مثل شیفت‌ها) چرخ موس را قفل می‌کردند.
  function scrollerAt(node, axis) {
    const want = axis === 'x' ? 'x' : 'y';
    let current = node && node.nodeType === 1 ? node : (node && node.parentElement);
    while (current && current !== document.body && current !== document.documentElement) {
      if (scrollable(current, want)) return current;
      current = current.parentElement;
    }
    return null;
  }

  function canScroll(el, delta, axis) {
    if (Math.abs(delta) < 0.5) return true;
    if (axis === 'x') return delta > 0 ? el.scrollLeft + el.clientWidth < el.scrollWidth - 1 : el.scrollLeft > 0;
    return delta > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0;
  }

  function overlayOf(node) {
    const el = node && node.nodeType === 1 ? node : (node && node.parentElement);
    return el && el.closest ? el.closest(OVERLAY_SELECTOR) : null;
  }

  // اولین ناحیهٔ اسکرول‌شوندهٔ عمودی داخل یک پنل (برای وقتی نشانگر روی حاشیه است).
  function scrollerIn(root, delta) {
    if (!root) return null;
    const nodes = root.querySelectorAll('*');
    let fallback = null;
    for (let i = 0; i < nodes.length; i += 1) {
      const el = nodes[i];
      if (scrollAxis(el) !== 'y') continue;
      if (canScroll(el, delta)) return el;
      if (!fallback) fallback = el;
    }
    return fallback;
  }

  function isOpenLayer(el) {
    if (!el || el.hidden) return false;
    const style = styleOf(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 4 && rect.height > 4;
  }

  function openLayers() {
    const layers = [];
    Array.prototype.slice.call(document.querySelectorAll('[data-modal-backdrop]')).forEach(function (node) {
      if (isOpenLayer(node)) layers.push(node);
    });
    ['#settingsPanel', '#notificationDrawer'].forEach(function (selector) {
      const node = document.querySelector(selector);
      if (node && node.classList.contains('open') && isOpenLayer(node)) layers.push(node);
    });
    return layers;
  }

  function topLayer() {
    const layers = openLayers();
    let top = null;
    let topZ = -Infinity;
    layers.forEach(function (node) {
      const z = parseInt(styleOf(node).zIndex, 10);
      const value = isNaN(z) ? 0 : z;
      if (value >= topZ) { top = node; topZ = value; }
    });
    return top;
  }

  function onWheel(event) {
    if (event.defaultPrevented || event.ctrlKey) return;

    // تب «ظاهر برنامه» داخل خود پنل تنظیمات است. در این تب، چرخ موس را
    // مستقیماً به پنل اصلی بده تا کنترل‌های داخلی یا لایه‌های فرزند آن را نبلعند.
    const appearancePane = event.target && event.target.closest
      ? event.target.closest('#settings-pane-appearance')
      : null;
    if (appearancePane) {
      const settingsPanel = document.getElementById('settingsPanel');
      if (settingsPanel && scrollable(settingsPanel, 'y')) {
        const max = settingsPanel.scrollHeight - settingsPanel.clientHeight;
        settingsPanel.scrollTop = Math.max(0, Math.min(max, settingsPanel.scrollTop + event.deltaY));
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    // اسکرول افقی (نوارهای افقی، کشوی کارت‌ها) با مرورگر می‌ماند.
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

    // ۱) نزدیک‌ترین ناحیهٔ اسکرول‌شونده زیر نشانگر اولویت دارد.
    // اگر آن ناحیه به ابتدا/انتهای محتوا رسیده باشد، اسکرول به جد اسکرول‌شونده
    // بعدی (مثلاً خود پنل تنظیمات) منتقل می‌شود؛ در غیر این صورت چرخ موس قفل می‌شود.
    let current = event.target && event.target.nodeType === 1
      ? event.target
      : (event.target && event.target.parentElement);
    let firstScroller = null;
    while (current && current !== document.body && current !== document.documentElement) {
      if (scrollable(current, 'y')) {
        if (!firstScroller) firstScroller = current;
        if (canScroll(current, event.deltaY, 'y')) {
          if (current !== firstScroller) {
            const max = current.scrollHeight - current.clientHeight;
            current.scrollTop = Math.max(0, Math.min(max, current.scrollTop + event.deltaY));
            event.preventDefault();
          }
          event.stopPropagation();
          return;
        }
      }
      current = current.parentElement;
    }
    if (firstScroller) {
      // هیچ جدی در این جهت فضای اسکرول ندارد؛ از حرکت صفحهٔ زیرین جلوگیری کن.
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    // ۲) حاشیهٔ پنل شناور: اسکرول به محتوای همان پنل.
    const overlay = overlayOf(event.target);
    // پنل ظاهر داخل تب تنظیمات اصلی جاسازی شده است؛ دیگر نباید مانند پنجرهٔ شناور
    // چرخ موس را مهار کند، چون اسکرول باید به صفحهٔ تنظیمات برسد.
    if (overlay && overlay.id === 'settingsPanel' && overlay.closest('.atlas-dashboard-settings-host, [data-settings-appearance-host]')) return;
    if (overlay) {
      const inner = scrollerIn(overlay, event.deltaY);
      if (inner) {
        const max = inner.scrollHeight - inner.clientHeight;
        inner.scrollTop = Math.max(0, Math.min(max, inner.scrollTop + event.deltaY));
      }
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    // ۳) لایهٔ باز (مودال/کشو): صفحهٔ زیرین نباید حرکت کند.
    const layer = topLayer();
    if (!layer) return;
    const inLayer = layer.contains(event.target);
    const target = inLayer ? scrollerIn(layer, event.deltaY) : null;
    if (target) {
      const max = target.scrollHeight - target.clientHeight;
      target.scrollTop = Math.max(0, Math.min(max, target.scrollTop + event.deltaY));
    }
    event.preventDefault();
  }

  // ── سمت نوار پیمایش: همیشه لبهٔ چپِ برنامه ────────────────────────────────
  // نوار عمودی در لبهٔ «پایان» خط جاری کشیده می‌شود؛ پس ظرف اسکرول ltr و
  // محتوایش rtl می‌شود (قاعده‌اش در design/scroll-routing.css است). ظرف‌هایی
  // که با تغییر جهت، چیدمانشان می‌ریزد (flex افقی و grid) و ظرف‌هایی که متن
  // مستقیم دارند دست‌نخورده می‌مانند.
  const SCROLLBAR_CLASS = 'atlas-scroll-left';

  function hasDirectText(el) {
    for (let i = 0; i < el.childNodes.length; i += 1) {
      const node = el.childNodes[i];
      if (node.nodeType === 3 && node.nodeValue.trim()) return true;
    }
    return false;
  }

  function markScrollbarSide(el) {
    if (!el || el.nodeType !== 1 || el.classList.contains(SCROLLBAR_CLASS)) return;
    const style = styleOf(el);
    if (!SCROLL_OVERFLOW.test(style.overflowY)) return;
    if (style.display.indexOf('flex') === 0 && /row/.test(style.flexDirection)) return;
    if (style.display === 'grid' || style.display === 'inline-grid') return;
    if (hasDirectText(el)) return;
    el.classList.add(SCROLLBAR_CLASS);
  }

  function refreshScrollbars() {
    if (!document.body) return;
    // Batch reads: first collect all elements needing scrollbar marking
    const nodes = document.body.querySelectorAll('*');
    const toMark = [];
    for (let i = 0; i < nodes.length; i += 1) {
      const el = nodes[i];
      if (el.classList.contains(SCROLLBAR_CLASS)) continue;
      // Read phase: measure dimensions
      if (el.scrollHeight - el.clientHeight < 3) continue;
      toMark.push(el);
    }
    // Write phase: apply classes
    for (let i = 0; i < toMark.length; i += 1) {
      markScrollbarSide(toMark[i]);
    }
  }

  // مهار سرریز فقط برای ناحیه‌هایی که همین حالا عمودی اسکرول می‌شوند.
  function refreshContainment() {
    if (!document.body) return;
    const nodes = document.querySelectorAll(CONTAIN_SELECTOR);
    for (let i = 0; i < nodes.length; i += 1) {
      const el = nodes[i];
      if (scrollable(el, 'y')) el.classList.add(CONTAIN_CLASS);
      else el.classList.remove(CONTAIN_CLASS);
    }
  }

  let sweepTimer = 0;
  let _scrollbarsInitialized = false;
  let _lastContainmentCheck = 0;
  const CONTAINMENT_CHECK_TTL = 500; // ms

  function scheduleSweep() {
    if (sweepTimer) return;
    sweepTimer = window.setTimeout(function () {
      sweepTimer = 0;
      const now = Date.now();
      refreshScrollbars();
      // Throttle containment checks
      if (now - _lastContainmentCheck > CONTAINMENT_CHECK_TTL) {
        _lastContainmentCheck = now;
        refreshContainment();
      }
    }, 150);
  }

  // capture تا قبل از هر شنوندهٔ دیگری تصمیم بگیرد و از دوباره‌کاری جلوگیری کند.
  document.addEventListener('wheel', onWheel, { passive: false, capture: true });

  document.addEventListener('DOMContentLoaded', scheduleSweep);
  window.addEventListener('load', scheduleSweep);
  window.addEventListener('resize', scheduleSweep);
  if (document.readyState !== 'loading') scheduleSweep();
  if (window.MutationObserver && document.body) {
    new MutationObserver(scheduleSweep).observe(document.body, { childList: true, subtree: true });
    document.body.addEventListener('transitionend', scheduleSweep, true);
  }

  window.AtlasScroll = {
    scrollerAt: scrollerAt,
    scrollerIn: scrollerIn,
    isScrollable: function (el) { return !!scrollAxis(el); },
    overlayOf: overlayOf,
    refreshScrollbars: refreshScrollbars,
    refreshContainment: refreshContainment,
    contain: function (el) {
      if (!el || !el.style) return el;
      el.style.overscrollBehavior = 'contain';
      return el;
    }
  };
})();
