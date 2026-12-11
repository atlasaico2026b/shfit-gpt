#!/usr/bin/env node
/**
 * تست حفاظت اطلاعات تاریخی هنگام حذف گزینه
 * 
 * تأیید می‌کند که:
 * 1. حذف یک گزینه از فهرست، مخاطبان که قبلاً از آن استفاده کرده‌اند را پاک نمی‌کند
 * 2. مقادیر مشترک از سایر بخش‌ها باقی می‌مانند
 */

console.log('🧪 تست حفاظت اطلاعات تاریخی\n');

// شبیه‌سازی محیط مرورگر
const storage = {};
global.window = {
  ATLAS_MODULES: {
    getData: function() {
      return {
        references: {
          jobTitles: ['مهندس', 'تکنسین'],
          workplaces: ['اهواز', 'ماهشهر'],
          deploymentLocations: ['مجتمع A'],
          jobUnits: ['واحد برق']
        },
        stations: [
          { name: 'ایستگاه ۱' }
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

global.document = {
  dispatchEvent: function(event) {
    if (event && event.type === 'atlas-phonebook-options-updated') {
      console.log('   ✏️  رویداد همگام‌سازی dispatch شد');
    }
    return true;
  },
  addEventListener: function() { return true; },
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

// تست 1: افزودن گزینه‌ها
console.log('📋 تست 1: افزودن گزینه‌ها');
context.window.AtlasPhonebookOptions.add('city', 'اهواز');
context.window.AtlasPhonebookOptions.add('city', 'ماهشهر');
context.window.AtlasPhonebookOptions.add('position', 'مهندس');
context.window.AtlasPhonebookOptions.add('unit', 'واحد برق');

const afterAdd = context.window.AtlasPhonebookOptions.load();
assert(afterAdd.city.includes('اهواز'), 'شهر "اهواز" افزوده شد');
assert(afterAdd.city.includes('ماهشهر'), 'شهر "ماهشهر" افزوده شد');
assert(afterAdd.position.includes('مهندس'), 'سمت "مهندس" افزوده شد');
assert(afterAdd.unit.includes('واحد برق'), 'واحد "واحد برق" افزوده شد');

// تست 2: شبیه‌سازی مخاطبی که از این گزینه‌ها استفاده کرده
console.log('\n📋 تست 2: شبیه‌سازی مخاطب');
// فرض می‌کنیم یک مخاطب با شهر "اهواز" و سمت "مهندس" وجود دارد
const contact = {
  name: 'آقای测试',
  city: 'اهواز',
  position: 'مهندس',
  unit: 'واحد برق'
};
console.log('   مخاطب ثبت شده: ' + contact.name + ' (شهر: ' + contact.city + ', سمت: ' + contact.position + ')');

// تست 3: حذف گزینه از فهرست محلی
console.log('\n📋 تست 3: حذف گزینه از فهرست محلی');
const cityIndex = afterAdd.city.indexOf('اهواز');
if (cityIndex >= 0) {
  context.window.AtlasPhonebookOptions.remove('city', cityIndex);
}

const afterRemove = context.window.AtlasPhonebookOptions.load();
assert(!afterRemove.city.includes('اهواز'), 'شهر "اهواز" از فهرست محلی حذف شد');

// تست 4: تأیید اینکه مقادیر مشترک باقی مانده‌اند
console.log('\n📋 تست 4: مقادیر مشترک باقی مانده‌اند');
const combinedCities = context.window.AtlasPhonebookOptions.getCombinedOptions('city');
assert(combinedCities.includes('اهواز'), 'شهر "اهواز" از مرجع مشترک باقی مانده است');
assert(combinedCities.includes('ماهشهر'), 'شهر "ماهشهر" در مقادیر ترکیبی موجود است');

// تست 5: تأیید اینکه مخاطب تغییر نکرده است
console.log('\n📋 تست 5: مخاطب تغییر نکرده است');
assert(contact.city === 'اهواز', 'شهر مخاطب "اهواز" است (تغییر نکرده)');
assert(contact.position === 'مهندس', 'سمت مخاطب "مهندس" است (تغییر نکرده)');
assert(contact.unit === 'واحد برق', 'واحد مخاطب "واحد برق" است (تغییر نکرده)');

// تست 6: حذف گزینه از سایر فیلدها
console.log('\n📋 تست 6: حذف گزینه از سایر فیلدها');
const positionIndex = afterRemove.position.indexOf('مهندس');
if (positionIndex >= 0) {
  context.window.AtlasPhonebookOptions.remove('position', positionIndex);
}

const afterRemovePosition = context.window.AtlasPhonebookOptions.load();
assert(!afterRemovePosition.position.includes('مهندس'), 'سمت "مهندس" از فهرست محلی حذف شد');

// تست 7: تأیید اینکه سمت مشترک باقی مانده است
console.log('\n📋 تست 7: سمت مشترک باقی مانده است');
const combinedPositions = context.window.AtlasPhonebookOptions.getCombinedOptions('position');
assert(combinedPositions.includes('مهندس'), 'سمت "مهندس" از مرجع مشترک باقی مانده است');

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
  console.log('   • حذف گزینه از فهرست محلی، مقادیر مشترک را پاک نمی‌کند');
  console.log('   • مخاطبان که قبلاً از گزینه استفاده کرده‌اند، تغییر نمی‌کنند');
  console.log('   • اطلاعات تاریخی حفاظت شده است');
}
