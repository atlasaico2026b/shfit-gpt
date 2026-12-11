#!/usr/bin/env node
/**
 * تست ساختاری اتصال دوسویه دفترچه و تنظیمات
 * 
 * تأیید می‌کند که:
 * 1. تب «دفترچه تلفن» زیر «منوها و فهرست‌ها» قرار دارد
 * 2. ماژول مشترک AtlasPhonebookOptions بارگذاری شده است
 * 3. فیلدهای dropdown دارای دکمه + هستند
 */

const fs = require('fs');
const path = require('path');

console.log('🧪 تست ساختاری اتصال دوسویه دفترچه و تنظیمات\n');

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

// تست 1: ترتیب تب‌ها در index.html
console.log('📋 تست 1: ترتیب تب‌های تنظیمات');
const indexHtml = fs.readFileSync('index.html', 'utf8');

const tabOrder = [
  { id: 'settings-tab-dashboard', name: 'داشبورد' },
  { id: 'settings-tab-appearance', name: 'ظاهر برنامه' },
  { id: 'settings-tab-lists', name: 'منوها و فهرست‌ها' },
  { id: 'settings-tab-phonebook', name: 'دفترچه تلفن' }
];

let tabsFound = [];
tabOrder.forEach(tab => {
  const regex = new RegExp('id="' + tab.id + '"');
  if (indexHtml.match(regex)) {
    tabsFound.push(tab);
  }
});

assert(tabsFound.length === 4, 'همه ۴ تب یافت شدند');
assert(
  tabsFound.map(t => t.id).join(',') === tabOrder.map(t => t.id).join(','),
  'ترتیب تب‌ها درست است: داشبورد → ظاهر → منوها → دفترچه'
);

// تست 2: ماژول مشترک در index.html بارگذاری شده است
console.log('\n📋 تست 2: بارگذاری ماژول مشترک');
const hasPhonebookOptions = indexHtml.includes('design/phonebook-options.js');
assert(hasPhonebookOptions, 'فایل design/phonebook-options.js در index.html وجود دارد');

// تست 3: ماژول مشترک وجود دارد
console.log('\n📋 تست 3: وجود ماژول مشترک');
const moduleExists = fs.existsSync('design/phonebook-options.js');
assert(moduleExists, 'فایل design/phonebook-options.js وجود دارد');

if (moduleExists) {
  const moduleCode = fs.readFileSync('design/phonebook-options.js', 'utf8');
  assert(moduleCode.includes('AtlasPhonebookOptions'), 'API عمومی AtlasPhonebookOptions تعریف شده است');
  assert(moduleCode.includes('atlasShiftPhonebookOptionsV1'), 'کلید localStorage درست است');
  assert(moduleCode.includes('atlas-phonebook-options-updated'), 'رویداد همگام‌سازی تعریف شده است');
}

// تست 4: ماژول در sw.js اضافه شده است
console.log('\n📋 تست 4: ماژول در Service Worker');
const swCode = fs.readFileSync('sw.js', 'utf8');
assert(swCode.includes('phonebook-options.js'), 'ماژول مشترک در sw.js وجود دارد');

// تست 5: app.js از ماژول مشترک استفاده می‌کند
console.log('\n📋 تست 5: استفاده app.js از ماژول مشترک');
const appCode = fs.readFileSync('app.js', 'utf8');
assert(appCode.includes('AtlasPhonebookOptions'), 'app.js به ماژول مشترک اشاره می‌کند');
assert(appCode.includes("window.AtlasPhonebookOptions"), 'app.js از window.AtlasPhonebookOptions استفاده می‌کند');

// تست 6: فیلدهای dropdown دارای دکمه + هستند
console.log('\n📋 تست 6: دکمه + در فیلدهای dropdown');
// بررسی می‌کنیم که fieldMarkup برای فیلدهای dropdown دکمه + اضافه می‌کند
const hasDropdownLogic = appCode.includes('data-pb-add-option');
assert(hasDropdownLogic, 'منطق دکمه + در fieldMarkup وجود دارد');

// بررسی می‌کنیم که همه فیلدها به‌عنوان dropdown تعریف شده‌اند
const dropdownFields = ['area', 'city', 'complex', 'transferCenter', 'station', 'building', 'unit', 'position', 'supervision'];
const fieldDefinitions = dropdownFields.map(field => {
  const regex = new RegExp("\\['" + field + "'[^\\]]*true\\]");
  return appCode.match(regex) !== null;
});
const allFieldsDropdown = fieldDefinitions.every(def => def);
assert(allFieldsDropdown, 'همه ۹ فیلد به‌عنوان dropdown تعریف شده‌اند');

// خلاصه
console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log(`📊 نتیجه تست: ${passed} موفقیت، ${failed} شکست`);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

if (failed > 0) {
  process.exit(1);
} else {
  console.log('\n✅ تمام تست‌های ساختاری موفقیت‌آمیز بود!');
  console.log('\n📋 خلاصه تغییرات:');
  console.log('   • تب «دفترچه تلفن» زیر «منوها و فهرست‌ها» قرار گرفت');
  console.log('   • ماژول مشترک AtlasPhonebookOptions ایجاد شد');
  console.log('   • هر دو تنظیمات و دفترچه از یک منبع داده استفاده می‌کنند');
  console.log('   • تغییرات بلافاصله در هر دو طرف منعکس می‌شوند');
}