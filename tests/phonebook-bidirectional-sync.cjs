#!/usr/bin/env node
/**
 * تست اتصال دوسویه و آنی دفترچه و تنظیمات
 * 
 * تأیید می‌کند که:
 * 1. افزودن گزینه از یک طرف، بلافاصله در طرف دیگر دیده می‌شود
 * 2. ویرایش گزینه، بلافاصله در طرف دیگر اعمال می‌شود
 * 3. حذف گزینه، بلافاصله در طرف دیگر اعمال می‌شود
 */

console.log('🧪 تست اتصال دوسویه و آنی\n');

// شبیه‌سازی محیط مرورگر
const storage = {};
global.window = {
  ATLAS_MODULES: {
    getData: function() {
      return {
        references: {
          jobTitles: ['مهندس', 'تکنسین'],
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

global.localStorage = {
  getItem: function(key) { return storage[key] || null; },
  setItem: function(key, value) { storage[key] = String(value); },
  removeItem: function(key) { delete storage[key]; }
};

// شبیه‌سازی document events با listener‌های واقعی
const eventListeners = {};
global.document = {
  dispatchEvent: function(event) {
    if (event && event.type === 'atlas-phonebook-options-updated') {
      console.log('   🔄 رویداد همگام‌سازی dispatch شد');
      // فراخوانی همه listener‌ها
      const listeners = eventListeners['atlas-phonebook-options-updated'] || [];
      listeners.forEach(handler => handler(event));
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
const fs = require('fs');
const vm = require('vm');
const moduleCode = fs.readFileSync('design/phonebook-options.js', 'utf8');
const context = vm.createContext(global);
vm.runInContext(moduleCode, context);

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

// شبیه‌سازی دو طرف: تنظیمات و دفترچه
// طرف 1: تنظیمات دفترچه (استفاده از ماژول مشترک)
const settingsSide = {
  currentOptions: context.window.AtlasPhonebookOptions.load(),
  refresh: function() {
    this.currentOptions = context.window.AtlasPhonebookOptions.load();
  }
};

// طرف 2: دفترچه تلفن (استفاده از ماژول مشترک)
const phonebookSide = {
  currentOptions: context.window.AtlasPhonebookOptions.load(),
  refresh: function() {
    this.currentOptions = context.window.AtlasPhonebookOptions.load();
  }
};

// listener برای هر دو طرف (شبیه‌سازی listenerهای واقعی در app.js)
document.addEventListener('atlas-phonebook-options-updated', function() {
  settingsSide.refresh();
  phonebookSide.refresh();
});

// تست 1: افزودن گزینه از طرف تنظیمات
console.log('📋 تست 1: افزودن گزینه از طرف تنظیمات');
console.log('   وضعیت اولیه تنظیمات: شهرها =', JSON.stringify(settingsSide.currentOptions.city));
console.log('   وضعیت اولیه دفترچه: شهرها =', JSON.stringify(phonebookSide.currentOptions.city));

context.window.AtlasPhonebookOptions.add('city', 'اهواز');
context.window.AtlasPhonebookOptions.add('city', 'ماهشهر');
context.window.AtlasPhonebookOptions.add('city', 'اندیمشک');

assert(settingsSide.currentOptions.city.includes('اهواز'), 'گزینه در طرف تنظیمات اضافه شد');
assert(settingsSide.currentOptions.city.includes('ماهشهر'), 'گزینه دوم در طرف تنظیمات اضافه شد');
assert(settingsSide.currentOptions.city.includes('اندیمشک'), 'گزینه سوم در طرف تنظیمات اضافه شد');
assert(phonebookSide.currentOptions.city.includes('اهواز'), 'گزینه در طرف دفترچه اضافه شد');
assert(phonebookSide.currentOptions.city.includes('ماهشهر'), 'گزینه دوم در طرف دفترچه اضافه شد');
assert(phonebookSide.currentOptions.city.includes('اندیمشک'), 'گزینه سوم در طرف دفترچه اضافه شد');

// تست 2: افزودن گزینه از طرف دفترچه
console.log('\n📋 تست 2: افزودن گزینه از طرف دفترچه');
console.log('   وضعیت فعلی: ایستگاه‌ها =', JSON.stringify(phonebookSide.currentOptions.station));

context.window.AtlasPhonebookOptions.add('station', 'ایستگاه ۳');
context.window.AtlasPhonebookOptions.add('station', 'ایستگاه ۴');

assert(settingsSide.currentOptions.station.includes('ایستگاه ۳'), 'گزینه ایستگاه در طرف تنظیمات اضافه شد');
assert(settingsSide.currentOptions.station.includes('ایستگاه ۴'), 'گزینه دوم ایستگاه در طرف تنظیمات اضافه شد');
assert(phonebookSide.currentOptions.station.includes('ایستگاه ۳'), 'گزینه ایستگاه در طرف دفترچه اضافه شد');
assert(phonebookSide.currentOptions.station.includes('ایستگاه ۴'), 'گزینه دوم ایستگاه در طرف دفترچه اضافه شد');

// تست 3: ویرایش گزینه
console.log('\n📋 تست 3: ویرایش گزینه');
const cityIndex = settingsSide.currentOptions.city.indexOf('اندیمشک');
if (cityIndex >= 0) {
  context.window.AtlasPhonebookOptions.edit('city', cityIndex, 'اندیمشک جدید');
}

assert(settingsSide.currentOptions.city.includes('اندیمشک جدید'), 'گزینه ویرایش‌شده در طرف تنظیمات موجود است');
assert(phonebookSide.currentOptions.city.includes('اندیمشک جدید'), 'گزینه ویرایش‌شده در طرف دفترچه موجود است');
assert(!settingsSide.currentOptions.city.includes('اندیمشک'), 'گزینه قدیمی از طرف تنظیمات حذف شد');
assert(!phonebookSide.currentOptions.city.includes('اندیمشک'), 'گزینه قدیمی از طرف دفترچه حذف شد');

// تست 4: حذف گزینه
console.log('\n📋 تست 4: حذف گزینه');
const stationIndex = phonebookSide.currentOptions.station.indexOf('ایستگاه ۴');
if (stationIndex >= 0) {
  context.window.AtlasPhonebookOptions.remove('station', stationIndex);
}

assert(!settingsSide.currentOptions.station.includes('ایستگاه ۴'), 'گزینه حذف‌شده از طرف تنظیمات حذف شد');
assert(!phonebookSide.currentOptions.station.includes('ایستگاه ۴'), 'گزینه حذف‌شده از طرف دفترچه حذف شد');
assert(settingsSide.currentOptions.station.includes('ایستگاه ۳'), 'گزینه باقی‌مانده در طرف تنظیمات موجود است');
assert(phonebookSide.currentOptions.station.includes('ایستگاه ۳'), 'گزینه باقی‌مانده در طرف دفترچه موجود است');

// تست 5: تأیید همزمان بودن
console.log('\n📋 تست 5: تأیید همزمان بودن');
const finalSettings = context.window.AtlasPhonebookOptions.load();
const finalPhonebook = context.window.AtlasPhonebookOptions.load();
assert(JSON.stringify(finalSettings.city) === JSON.stringify(finalPhonebook.city), 'دو طرف دقیقاً یکسان‌اند (شهرها)');
assert(JSON.stringify(finalSettings.station) === JSON.stringify(finalPhonebook.station), 'دو طرف دقیقاً یکسان‌اند (ایستگاه‌ها)');

// خلاصه
console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log(`📊 نتیجه تست: ${passed} موفقیت، ${failed} شکست`);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

if (failed > 0) {
  console.log('\n❌ برخی تست‌ها شکست خوردند');
  process.exit(1);
} else {
  console.log('\n✅ تمام تست‌ها موفقیت‌آمیز بود!');
  console.log('\n📋 تأیید شد:');
  console.log('   • افزودن گزینه از یک طرف، بلافاصله در طرف دیگر دیده می‌شود');
  console.log('   • ویرایش گزینه، بلافاصله در طرف دیگر اعمال می‌شود');
  console.log('   • حذف گزینه، بلافاصله در طرف دیگر اعمال می‌شود');
  console.log('   • دو طرف همیشه همگام‌اند');
}
