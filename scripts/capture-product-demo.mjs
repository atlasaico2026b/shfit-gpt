import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = 'http://127.0.0.1:4173/index.html';
const out = 'product-demo';
await fs.mkdir(out, { recursive: true });
const scenes = [
  ['dashboard','داشبورد و اتاق فرمان','نمای یکپارچه وضعیت عملیات، نیروی انسانی، مأموریت‌ها و تجهیزات'],
  ['employees','پرسنل','مدیریت پرونده و اطلاعات کارکنان'],
  ['shifts','شیفت‌ها','طراحی الگوها، تخصیص کارکنان و مشاهده تقویم شیفت'],
  ['missions','مأموریت‌ها','ثبت و پیگیری مأموریت‌های سازمانی'],
  ['leaves','مرخصی‌ها','ثبت و کنترل درخواست‌ها و سوابق مرخصی'],
  ['vehicles','خودروها','مدیریت ناوگان و اطلاعات خودروها'],
  ['stations','ایستگاه‌ها و مراکز','نمایش و مدیریت مراکز و محل‌های خدمت'],
  ['gasmeters','گازسنج‌ها','مدیریت تجهیزات و اعتبار کالیبراسیون'],
  ['notes','یادداشت‌ها','ثبت موارد و پیگیری اقدامات'],
  ['programs','برنامه‌ها و پرونده‌ها','مدیریت برنامه‌ها و پرونده‌های کاری'],
  ['phonebook','دفترچه تلفن','دسترسی به اطلاعات تماس سازمانی'],
  ['reports','گزارش‌ها','تهیه و خروجی گرفتن از گزارش‌ها'],
  ['settings','تنظیمات','مدیریت فهرست‌ها، ظاهر و پیکربندی برنامه']
];
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.error('PAGE_ERROR', e.message));
for (let i=0; i<scenes.length; i++) {
  const [view,title,desc] = scenes[i];
  const url = view === 'dashboard' ? base : base + '?view=' + view;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2800);
  await page.screenshot({ path: path.join(out, String(i+1).padStart(2,'0') + '-' + view + '.png') });
}
await page.setViewportSize({ width: 1080, height: 1350 });
const dashboard = await fs.readFile(path.join(out,'01-dashboard.png'));
const hero = 'data:image/png;base64,' + dashboard.toString('base64');
const poster = `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1080px;height:1350px;background:#071426;color:#fff;font-family:Arial,sans-serif;overflow:hidden}
.hero{height:690px;position:relative;background:#0a1a2e;overflow:hidden}.hero img{width:100%;height:100%;object-fit:cover;object-position:center top;filter:brightness(.72) saturate(.9)}
.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(3,13,28,.15),#071426 98%)}
.brand{position:absolute;z-index:2;top:48px;right:58px;left:58px;display:flex;justify-content:space-between;align-items:center;font-size:23px;letter-spacing:2px;color:#8ce8ff}
h1{position:absolute;z-index:2;right:58px;bottom:55px;margin:0;font-size:74px;line-height:1.2}.sub{position:absolute;z-index:2;right:62px;bottom:5px;font-size:27px;color:#d4e5f5}
.content{padding:42px 62px}.tag{color:#70e1d0;font-size:25px;font-weight:bold}.headline{font-size:39px;font-weight:bold;margin:20px 0}.body{font-size:27px;line-height:1.9;color:#d6e5f2}.pill{display:inline-block;margin:22px 10px 0 0;padding:13px 22px;border:1px solid #2e7185;border-radius:22px;color:#a6f1e7;font-size:22px}.foot{position:absolute;bottom:38px;right:62px;left:62px;border-top:1px solid #24445e;padding-top:20px;color:#9eb4c9;font-size:19px;display:flex;justify-content:space-between}
</style><body><div class="hero"><img src="${hero}"><div class="brand"><b>ATLAS SHIFT</b><span>سامانه مدیریت عملیات سازمانی</span></div><h1>مدیریت یکپارچه<br>عملیات و نیروی انسانی</h1><div class="sub">نسخه 1.0.2 | اجرای محلی و کنترل داده در محیط سازمان</div></div><div class="content"><div class="tag">LOCAL-FIRST • ORGANIZATIONAL CONTROL</div><div class="headline">اطلاعات سازمان، در اختیار سازمان</div><div class="body">مدیریت پرسنل، شیفت‌ها، مأموریت‌ها، ناوگان، ایستگاه‌ها، تجهیزات ایمنی و گزارش‌ها در یک محیط یکپارچه. داده‌ها به‌صورت محلی نگهداری می‌شوند و لایه ذخیره‌سازی برنامه از رمزنگاری AES‑GCM 256 استفاده می‌کند.</div><span class="pill">ذخیره‌سازی محلی</span><span class="pill">رمزنگاری داده‌ها</span><span class="pill">پشتیبان‌گیری و بازیابی</span><div class="foot"><span>ATLAS SHIFT 1.0.2</span><span>معرفی محصول | نسخه نمایشی</span></div></div></body></html>`;
await page.setContent(poster, { waitUntil: 'load' });
await page.screenshot({ path: path.join(out,'ATLAS-SHIFT-Poster.png'), fullPage: true });
await browser.close();
await fs.writeFile(path.join(out,'storyboard-fa.md'), `# سناریوی موشن معرفی ATLAS SHIFT 1.0.2\n\nمدت هدف: ۶۰ تا ۷۵ ثانیه | نسبت تصویر: 16:9 | زبان: فارسی\n\n## روایت\n\n**۰–۶ ثانیه | معرفی:** ATLAS SHIFT؛ سامانه یکپارچه مدیریت عملیات و نیروی انسانی.\n\n**۶–۱۳ ثانیه | امنیت و استقرار محلی:** داده‌های عملیاتی در فضای ذخیره‌سازی محلی برنامه نگهداری می‌شوند. ماژول secure-store.js از AES-GCM 256 برای رمزنگاری داده استفاده می‌کند؛ کلید دستگاه در IndexedDB نگهداری می‌شود.\n\n**۱۳–۴۸ ثانیه | گردش در صفحات واقعی:** داشبورد، پرسنل، شیفت‌ها، مأموریت‌ها، مرخصی‌ها، خودروها، ایستگاه‌ها، گازسنج‌ها، یادداشت‌ها، برنامه‌ها، دفترچه تلفن، گزارش‌ها و تنظیمات.\n\n**۴۸–۶۰ ثانیه | پشتیبان‌گیری و کنترل:** نمایش جریان پشتیبان‌گیری/بازیابی در محیط برنامه و تأکید بر نگهداری نسخه پشتیبان در محل امن سازمان.\n\n**۶۰–۷۰ ثانیه | پایان:** ATLAS SHIFT؛ دید یکپارچه، مدیریت محلی، کنترل سازمانی.\n\n## نکات صحت‌سنجی\n\n- تصاویر صفحات از اجرای واقعی نسخه موجود در همین مخزن و با مسیرهای واقعی منو گرفته می‌شوند.\n- از داده شخصی واقعی استفاده نکنید؛ تصاویر باید با داده آزمایشی یا محیط پاک ثبت شوند.\n- عبارت «بدون اینترنت» فقط در صورتی گفته شود که تمام سناریوهای مورد نمایش و نیازمندی‌های استقرار آفلاین در آزمون عملی تأیید شده باشند.\n- رمزنگاری AES-GCM 256 در کد secure-store.js پیاده‌سازی شده؛ ادعای رمزنگاری همه فایل‌های خروجی/پشتیبان یا حفاظت در برابر بدافزار و دسترسی مدیر سیستم از این موضوع نتیجه نمی‌شود.\n- برای موشن نهایی، روی هر اسکرین‌شات حرکت آرام زوم/پن، هایلایت بخش مربوط و زیرنویس کوتاه اجرا شود؛ متن گوینده با همین سناریو ضبط شود.\n`);
console.log('Captured ' + scenes.length + ' real app views and poster.');
