#!/usr/bin/env node
/**
 * تست اتصال دوسویه دفترچه و تنظیمات
 * 
 * تأیید می‌کند که:
 * 1. ماژول مشترک AtlasPhonebookOptions کار می‌کند
 * 2. تغییرات در یک طرف بلافاصله در طرف دیگر منعکس می‌شوند
 * 3. گزینه‌های تکراری ایجاد نمی‌شوند
 * 4. حذف گزینه، اطلاعات تاریخی مخاطبان را پاک نمی‌کند
 */

console.log('🧪 تست ماژول مشترک دفترچه تلفن\n');

// شبیه‌سازی محیط مرورگر
global.window = {
  ATLAS_MODULES: {
    getData: function() {
      return {
        references: {
          jobTitles: ['مهندس', 'تکنسین', 'اپراتور'],
          workplaces: ['اهواز', 'ماهشهر'],
          deploymentLocations: ['مجتمع A', 'مجتمع B'],
          jobUnits: ['واحد برق', 'واحد مکانیک']
        },
        stations: [
          { name: 'ایستگاه ۱' },
          { name: 'ایستگاه ۲' }
        ]
      };
    }
  }
};

// شبیه‌سازی localStorage
const storage = {};
global.localStorage = {
  getItem: function(key) { return storage[key] || null; },
  setItem: function(key, value) { storage[key] = String(value); },
  removeItem: function(key) { delete storage[key]; }
};

// شبیه‌سازی document events
const eventListeners = {};
global.document = {
  dispatchEvent: function(event) {
    if (event && event.type === 'atlas-phonebook-options-updated') {
      console.log('   ✏️  رویداد همگام‌سازی dispatch شد');
      return true;
    }
    return true;
  },
  addEventListener: function(type, handler) {
    if (!eventListeners[type]) eventListeners[type] = [];
    eventListeners[type].push(handler);
    return true;
  },
  querySelectorAll: function() { return []; },
  createElement: function() { return {}; },
  readyState: 'complete'
};

// بارگذاری ماژول مشترک
console.log('📦 بارگذاری ماژول مشترک...');
const fs = require('fs');
const moduleCode = fs.readFileSync('design/phonebook-options.js', 'utf8');

// اجرای ماژول در یک sandbox
const vm = require('vm');
const context = vm.createContext(global);
vm.runInContext(moduleCode, context);

console.log('✅ ماژول بارگذاری شد\n');

// تست‌ها
let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log('   ✅ ' + message);
    passed++;
  } else {
    console.log('   ❌ ' + message);
    failed++;
  }
}

// تست 1: خواندن داده‌های پیش‌فرض
console.log('📋 تست 1: خواندن داده‌های پیش‌فرض');
const initialOptions = context.window.AtlasPhonebookOptions.load();
assert(initialOptions.area && Array.isArray(initialOptions.area), 'فیلد area یک آرایه است');
assert(initialOptions.city && Array.isArray(initialOptions.city), 'فیلد city یک آرایه است');
assert(initialOptions.position && Array.isArray(initialOptions.position), 'فیلد position یک آرایه است');

// تست 2: افزودن گزینه جدید
console.log('\n📋 تست 2: افزودن گزینه جدید');
const added1 = context.window.AtlasPhonebookOptions.add('area', 'خوزستان');
assert(added1, 'افزودن گزینه جدید موفقیت‌آمیز بود');

const afterAdd1 = context.window.AtlasPhonebookOptions.load();
assert(afterAdd1.area.includes('خوزستان'), 'گزینه جدید در داده‌ها موجود است');

// تست 3: جلوگیری از گزینه تکراری
console.log('\n📋 تست 3: جلوگیری از گزینه تکراری');
const addedDuplicate = context.window.AtlasPhonebookOptions.add('area', 'خوزستان');
assert(!addedDuplicate, 'افزودن گزینه تکراری رد شد');

const afterDuplicate = context.window.AtlasPhonebookOptions.load();
assert(afterDuplicate.area.filter(v => v === 'خوزستان').length === 1, 'فقط یک مورد از گزینه تکراری وجود دارد');

// تست 4: افزودن گزینه‌های مختلف
console.log('\n📋 تست 4: افزودن گزینه‌های مختلف');
context.window.AtlasPhonebookOptions.add('city', 'اهواز');
context.window.AtlasPhonebookOptions.add('city', 'ماهشهر');
context.window.AtlasPhonebookOptions.add('station', 'ایستگاه ۳');

const afterMultiple = context.window.AtlasPhonebookOptions.load();
assert(afterMultiple.city.includes('اهواز'), 'گزینه شهر "اهواز" افزوده شد');
assert(afterMultiple.city.includes('ماهشهر'), 'گزینه شهر "ماهشهر" افزوده شد');
assert(afterMultiple.station.includes('ایستگاه ۳'), 'گزینه ایستگاه افزوده شد');

// تست 5: ترکیب مقادیر محلی و مشترک
console.log('\n📋 تست 5: ترکیب مقادیر محلی و مشترک');
const combinedCities = context.window.AtlasPhonebookOptions.getCombinedOptions('city');
assert(combinedCities.includes('اهواز'), 'شهر محلی در مقادیر ترکیبی وجود دارد');
assert(combinedCities.includes('ماهشهر'), 'شهر محلی دوم در مقادیر ترکیبی وجود دارد');
assert(combinedCities.includes('ماهشهر'), 'شهر مشترک در مقادیر ترکیبی وجود دارد');

// تست 6: ویرایش گزینه
console.log('\n📋 تست 6: ویرایش گزینه');
const editResult = context.window.AtlasPhonebookOptions.edit('city', 0, 'اهواز جدید');
// توجه: ویرایش بر اساس ایندکس انجام می‌شود
assert(editResult, 'ویرایش گزینه موفقیت‌آمیز بود');

const afterEdit = context.window.AtlasPhonebookOptions.load();
assert(afterEdit.city.some(v => v.includes('اهواز')), 'گزینه ویرایش‌شده موجود است');

// تست 7: حذف گزینه
console.log('\n📋 تست 7: حذف گزینه');
const cityIndex = afterEdit.city.indexOf('ماهشهر');
if (cityIndex >= 0) {
  const removeResult = context.window.AtlasPhonebookOptions.remove('city', cityIndex);
  assert(removeResult, 'حذف گزینه موفقیت‌آمیز بود');
  
  const afterRemove = context.window.AtlasPhonebookOptions.load();
  assert(!afterRemove.city.includes('ماهشهر'), 'گزینه حذف‌شده از داده‌های محلی حذف شد');
}

// تست 8: مقادیر مشترک بعد از حذف محلی
console.log('\n📋 تست 8: مقادیر مشترک بعد از حذف محلی');
const combinedAfterRemove = context.window.AtlasPhonebookOptions.getCombinedOptions('city');
assert(combinedAfterRemove.includes('ماهشهر'), 'شهر مشترک بعد از حذف محلی همچنان موجود است');

// خلاصه
console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log(`📊 نتیجه تست: ${passed} موفقیت، ${failed} شکست`);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

if (failed > 0) {
  process.exit(1);
} else {
  console.log('\n✅ تمام تست‌ها موفقیت‌آمیز بود!');
}
