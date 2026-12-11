/* ── مدیریت گزینه‌های مشترک دفترچه تلفن ──────────────────────
   این ماژول منبع داده مشترک برای فهرست‌های قابل انتخاب در دفترچه تلفن است.
   هر دو تنظیمات و دفترچه از همین ماژول استفاده می‌کنند تا تغییرات بلافاصله
   و دوسویه منعکس شوند.

   کلید localStorage: atlasShiftPhonebookOptionsV1
   رویداد همگام‌سازی: atlas-phonebook-options-updated
*/

(function () {
  'use strict';

  const STORAGE_KEY = 'atlasShiftPhonebookOptionsV1';
  const EVENT_NAME = 'atlas-phonebook-options-updated';

  // فیلدهای قابل انتخاب در دفترچه تلفن
  const OPTION_FIELDS = {
    phoneLabel: { label: 'عنوان شماره تماس', required: false },
    area: { label: 'حوزه', required: false },
    city: { label: 'شهر', required: false },
    complex: { label: 'مجتمع / محل استقرار', required: false },
    transferCenter: { label: 'مرکز انتقال نفت', required: false },
    station: { label: 'ایستگاه مخابراتی', required: false },
    building: { label: 'ساختمان', required: false },
    unit: { label: 'واحد شغلی', required: false },
    position: { label: 'سمت سازمانی', required: false },
    supervision: { label: 'سرپرستی', required: false }
  };

  // گزینه‌های پیش‌فرض — دقیقاً مطابق PHONEBOOK_DEFAULT_OPTIONS در app.js (سمت فیلوبک)
  const DEFAULT_OPTIONS = {
    phoneLabel: ['تلفن دفتر', 'تلفن همراه', 'تلفن منشی', 'فکس', 'سایر'],
    area: [],
    city: [],
    complex: [],
    transferCenter: [],
    station: [],
    building: [],
    unit: [],
    position: [],
    supervision: ['مدیریت', 'معاونت فنی', 'معاونت عملیات', 'معاونت مخابرات']
  };

  // خواندن داده‌ها از localStorage
  // کلیدی که در دادهٔ قدیمی موجود نیست، به پیش‌فرض برمی‌گردد (نه آرایهٔ خالی)؛
  // مقادیر صریحِ ذخیره‌شده (حتی آرایهٔ خالی) احترام گذاشته می‌شود.
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(DEFAULT_OPTIONS);
      const parsed = JSON.parse(raw);
      const result = clone(DEFAULT_OPTIONS);
      Object.keys(OPTION_FIELDS).forEach(function (key) {
        const values = Array.isArray(parsed[key]) ? parsed[key] : (DEFAULT_OPTIONS[key] || []);
        result[key] = [...new Set(values.map(function (v) { return String(v || '').trim(); }).filter(Boolean))];
      });
      return result;
    } catch (_) {
      return clone(DEFAULT_OPTIONS);
    }
  }

  // ذخیره داده‌ها در localStorage
  function save(options) {
    try {
      const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      const merged = { ...current, ...options };
      // پاک‌سازی مقادیر
      Object.keys(OPTION_FIELDS).forEach(function (key) {
        if (Array.isArray(merged[key])) {
          merged[key] = [...new Set(merged[key].map(function (v) { return String(v || '').trim(); }).filter(Boolean))];
        } else {
          merged[key] = [];
        }
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      document.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: options }));
      return true;
    } catch (_) {
      console.error('Error saving phonebook options');
      return false;
    }
  }

  // افزودن یک گزینه جدید (اگر وجود نداشته باشد)
  function add(key, value) {
    const clean = String(value || '').trim();
    if (!clean || !OPTION_FIELDS[key]) return false;
    const current = load();
    if (!Array.isArray(current[key])) current[key] = [];
    if (!current[key].includes(clean)) {
      current[key].push(clean);
      current[key].sort(function (a, b) { return a.localeCompare(b, 'fa'); });
      save({ [key]: current[key] });
      return true;
    }
    return false;
  }

  // ویرایش یک گزینه موجود
  function edit(key, oldIndex, newValue) {
    const clean = String(newValue || '').trim();
    if (!clean || !OPTION_FIELDS[key] || oldIndex < 0) return false;
    const current = load();
    if (!Array.isArray(current[key]) || current[key].length <= oldIndex) return false;
    const oldValue = current[key][oldIndex];
    current[key][oldIndex] = clean;
    current[key] = [...new Set(current[key])].sort(function (a, b) { return a.localeCompare(b, 'fa'); });
    save({ [key]: current[key], oldValue: oldValue, newValue: clean, edited: true });
    return true;
  }

  // حذف یک گزینه (مقادیر مشترک از سایر بخش‌ها پاک نمی‌شوند)
  function remove(key, index) {
    if (!OPTION_FIELDS[key] || index < 0) return false;
    const current = load();
    if (!Array.isArray(current[key]) || current[key].length <= index) return false;
    const removed = current[key][index];
    current[key].splice(index, 1);
    save({ [key]: current[key], removed: removed });
    return true;
  }

  // خواندن مقادیر مشترک از سایر بخش‌ها (ایستگاه‌ها، واحدهای شغلی، و...)
  function getLinkedOptions(key) {
    const api = window.ATLAS_MODULES;
    if (!api || typeof api.getData !== 'function') return [];
    const data = api.getData();
    if (!data) return [];
    const refs = data.references || {};
    const clean = function (list) {
      return [...new Set((list || []).map(function (v) { return String(v || '').trim(); }).filter(Boolean))];
    };
    switch (key) {
      case 'city':
        return clean([...(refs.workplaces || []), ...(refs.places || [])]);
      case 'complex':
        return clean([...(refs.deploymentLocations || []), ...(refs.maneuverLocations || [])]);
      case 'unit':
        return clean(refs.jobUnits || []);
      case 'position':
        return clean(refs.jobTitles || []);
      case 'station':
        return clean((data.stations || []).map(function (st) { return st.name || st.title || st.code; }));
      default:
        return [];
    }
  }

  // ترکیب مقادیر محلی و مشترک
  function getCombinedOptions(key) {
    const local = load()[key] || [];
    const linked = getLinkedOptions(key);
    return [...new Set([...local, ...linked])].sort(function (a, b) { return a.localeCompare(b, 'fa'); });
  }

  // کپی عمیق
  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // API عمومی
  window.AtlasPhonebookOptions = {
    load: load,
    save: save,
    add: add,
    edit: edit,
    remove: remove,
    getCombinedOptions: getCombinedOptions,
    getLinkedOptions: getLinkedOptions,
    OPTION_FIELDS: OPTION_FIELDS,
    DEFAULT_OPTIONS: DEFAULT_OPTIONS,
    EVENT_NAME: EVENT_NAME,
    STORAGE_KEY: STORAGE_KEY
  };

})();
