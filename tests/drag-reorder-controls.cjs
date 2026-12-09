/* آزمون «دکمه‌های داخل ردیف‌های قابل‌کشیدن باید کلیک‌پذیر بمانند».
   ریشهٔ باگ: در شاخهٔ ماوس، onDown فقط ورودی‌ها را نادیده می‌گرفت و کلیک روی
   دکمه‌های ویرایش/حذفِ درون ردیف را هم شروع درگ حساب می‌کرد؛ setPointerCapture
   روی ردیف، هدفِ رویداد کلیک را از دکمه به ردیف تغییر می‌داد و دکمه هرگز کلیک
   نمی‌شد. در نتیجه ویرایش و حذف در «منوها و فهرست‌ها» و مدیر منو کار نمی‌کرد.
   اجرا: node tests/drag-reorder-controls.cjs */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'design/drag-reorder.js'), 'utf8');

const checks = [];
function check(name, ok) { checks.push({ name, ok: Boolean(ok) }); }

// ۱ · کنترل‌های تعاملی در فهرست پیش‌فرضِ نادیده‌گرفتن هستند
const selectorLine = (src.match(/this\.ignoreSelector\s*=\s*this\.opts\.ignoreSelector\s*\|\|\s*([\s\S]*?);/) || [])[1] || '';
check('ignoreSelector پیش‌فرض دکمه‌ها را نادیده می‌گیرد', /button:not\(\.is-drag-item\)/.test(selectorLine));
check('ignoreSelector پیش‌فرض پیوندها را نادیده می‌گیرد', /a:not\(\.is-drag-item\)/.test(selectorLine));
check('ignoreSelector پیش‌فرض ورودی و select و textarea را نادیده می‌گیرد', /input/.test(selectorLine) && /select/.test(selectorLine) && /textarea/.test(selectorLine));
check('آیتمِ خودِ درگ از استثنا مستثنی نمی‌شود (is-drag-item)', /:not\(\.is-drag-item\)/.test(selectorLine));

// ۲ · این استثنا برای ماوس هم اجرا می‌شود، نه فقط لمس
const guardUsesSelector = /if \(!fromHandle && target\.closest\(this\.ignoreSelector\)\) return;/.test(src);
check('نگهبان کنترل‌های تعاملی به ignoreSelector وصل است', guardUsesSelector);
check('فهرست دستی و تکراری کنترل‌ها در onDown حذف شده', !/target\.closest\('input,select,textarea,button,a:not\(\.is-drag-item\)'\)/.test(src));

// ۳ · نگهبان پیش از گرفتن اشاره‌گر (setPointerCapture) اجرا می‌شود
const guardIndex = src.indexOf('target.closest(this.ignoreSelector)');
const captureIndex = src.indexOf('setPointerCapture');
check('نگهبان پیش از setPointerCapture بررسی می‌شود', guardIndex > 0 && captureIndex > guardIndex);

// ۴ · درگ از دستگیرهٔ ردیف و کل بدنهٔ ردیف همچنان ممکن است
check('درگ از دستگیره همچنان مجاز است', /fromHandle/.test(src) && /data-drag-handle/.test(src));
check('شرط حالت لمسی دستگیره دست‌نخورده مانده', /touchMode === 'handle' && !fromHandle\) return;/.test(src));

const failed = checks.filter((c) => !c.ok);
checks.forEach((c) => console.log((c.ok ? 'PASS ' : 'FAIL ') + c.name));
console.log('\n' + (checks.length - failed.length) + '/' + checks.length + ' بررسی موفق');
process.exit(failed.length ? 1 : 0);
