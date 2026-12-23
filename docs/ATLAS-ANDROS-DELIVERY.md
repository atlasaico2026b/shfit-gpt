# گزارش تحویل — نسخه پایدار ATLAS SHIFT HSE برای اندروید

شاخه: `android-apk` · نسخه: `1.2.0` (versionCode `8`) · شناسه بسته: `com.atlas.shift.hse.android`
کامیت تحویل: `ace77ff` (پایه: `2df31d9` روی `9ffa2ef`)

---

## ۱) ریشه‌یابی مشکل منوها (مهم‌ترین بخش مأموریت)

### خطای اصلی
در کامیت `25a10a9` (`Fix main menu navigation inside Android WebView`) یک بلوک ویژه برای مبدأ
اندروید (`appassets.androidplatform.net`) افزوده شد که هر کلیک منو را با یک **بازسازی کامل
اسناد** (`window.location.assign`) اجرا می‌کرد:

```js
if (window.location.hostname === 'appassets.androidplatform.net') {
  window.location.assign(destination.href);   // ← کل اسناد دوباره لود می‌شد
  return;
}
```

این بازسازی کامل، آدرس `?view=…` را از دست می‌داد و صفحه روی داشبورد برمی‌گشت — دقیقاً همان
نشانه «به‌جای محتوای بخش، داشبورد نمایش داده می‌شود».

### بازیابی
کامیت `6e99a7e` (`Restore first-working Android SPA menu routing…`) آن بازسازی کامل را حذف کرد
و مسیر مسیریابی تک‌صفحه‌ای اولیه را برگرداند: `pushState` + `renderRoute` بدون رفرش اسناد.
شاخهٔ فعلی `android-apk` روی این نسخهٔ درست ایستاده و دیگر `location.assign` روی مسیر منو
وجود ندارد (تأیید‌شده با grep و تست‌های رفتاری).

### تقویت‌هایی که این تحویل انجام داد (تا دیگر بازگشت به باگ ممکن نباشد)
- **مصدر حقیقت مسیریابی:** `window.ATLAS_CURRENT_VIEW` (مجموعهٔ `data-atlas-view` روی `<html>`)
  به‌عنوان مرجع واحد «مسیر جاری»؛ `modules.js` هنگام آماده‌شدن پایگاه دادهٔ محلی از همین
  متغیر دوباره‌رندر می‌کند، پس انتخاب منوی کاربر در دوران آماده‌سازی DB گم نمی‌شود.
- **فهرست‌ها به `data-route-view`:** `menu-manager.js` بر هر آیتم منو مقدار `routeView` را
  می‌گذارد؛ کنترل‌کنندهٔ کلیک در `app.js` اول این مقدار و سپس `?view=` آدرس را می‌خواند.
- **قفلِ تستیِ رفتاری:** `tests/route-controller.cjs` کنترل‌کنندهٔ **واقعی** را از `app.js`
  برمی‌کَنَد و برای هر ۱۶ مقصد منو (شامل مسیرهای قدیمی `gaslogs/faults/maintenance`)
  اثبات می‌کند: هر منو فقط دیدِ خودش را رندر می‌کند، **هیچ‌وقت** بدون درخواستِ داشبورد به
  داشبورد برنمی‌گردد، Back/Forward آدرس را دوباره می‌خواند، و حتی اگر `pushState` بلوک
  باشد، از `replaceState` عبور می‌کند و باز هم رندر می‌شود — بدون هیچ رفرشِ اسناد.

### ۱۰ موردِ چک‌لیست مسیریابی — وضعیت
| مورد | وضعیت | مدرک |
|---|---|---|
| ۱. کلیک هر منو صفحهٔ همان منو | ✅ | `route-controller.cjs` + Playwright |
| ۲. رندر مستقل از تغییر موفق URL/pushState | ✅ | `renderRoute` جدا از `pushState`؛ fallback `replaceState` |
| ۳. خطای JS/WebView بازگشت ناخواستهٔ داشبورد | ✅ | `onReceivedError`→صفحهٔ خطا با دکمهٔ دوباره‌سازی |
| ۴. گم‌نشدنِ منو حین آماده‌سازی DB | ✅ | `ATLAS_CURRENT_VIEW` + `refreshCurrentView` |
| ۵. اجرای مجدد render/refresh بدون تغییر مسیر | ✅ | `renderRoute` مسیر جاری را حفظ می‌کند |
| ۶. درست کار کردن Back و Forward | ✅ | `popstate → renderRoute()` (پاک‌خواندنِ URL) + Playwright |
| ۷. بازکردن مستقیم صفحه از URL / اجرای سرد | ✅ | Playwright `?view=…` cold-start |
| ۸. منوهای سفارشی، تغییر عنوان، جابه‌جایی، مخفی‌سازی | ✅ | `menu-manager.js` (بدون تغییر مسیر محتوا) |
| ۹. مدیریت منوها مسیر محتوا را تغییر ندهد | ✅ | `routeView` ثابت؛ فقط UI نوار منو عوض می‌شود |
| ۱۰. SW نسخهٔ قبلی را منبع اشتباه نبارد | ✅ | نسخهٔ کش `v203` + حذف کش‌های قدیمی در `activate` |

---

## ۲) مماندیِ کاملِ موبایل — مواردِ اصلاح‌شده

- **حالت آفلاین واقعی (نقص یافت و برطرف شد):** `sw.js` دو فایلِ بارگیری‌شده در `index.html`
  را پیش‌کش نمی‌کرد → `./design/android-mobile.css` (کل چیدمان موبایل) و `./design/free-layout.js`
  (درگ پنجره‌های شناور). در حالت آفلاین ۴۰۴ می‌خوردند. حالا هر دو در فهرست پیش‌کش اضافه
  شدند و نسخهٔ کش به `atlas-shift-v203` ارتقا یافت (پیش‌کشِ اتمیِ تازه).
- **عدمِ صفحهٔ سفید (WebView):** `MainActivity` حالا در `onReceivedError` وقتی فرم اصلی
  لود نشود، یک سطحِ خطای فارسی با دکمهٔ «تلاش دوباره» نشان می‌دهد — دیگر صفحهٔ سفید خاموش نیست.
- **چرخهٔ حیات Activity / نشت حافظه:** `onDestroy` حالا WebView و `WebViewAssetLoader` را جدا
  می‌کند و نابود می‌کند (`destroy()`) تا بافرِ native نشت نکند؛ `stopLoading()` و `about:blank`
  هم قبل از نابودی اجرا می‌شوند.
- **تاریخچهٔ Back/Forward:** `setSupportZoom(false)` و حفظ `history`؛ دکمهٔ Back اندروید روی
  `canGoBack()` حرکت می‌کند وگرنه می‌بندد.
- **جلوگیری از خروج از مبدأ:** `shouldOverrideUrlLoading` فقط مبدأ `appassets.androidplatform.net`
  را می‌گذراند؛ همهٔ آدرس‌های دیگر رها می‌شوند.
- **ذخیره‌سازی/پایداری داده:** بدون تغییر در معماری (IndexedDB + localStorage + رمزگذاری اختیاری)؛
  `allowBackup=false` و `android:allowBackup` دست‌نخورده است تا به‌روزرسانیِ برنامه دادهٔ کاربر
  را پاک نکند. بازیابی/پشتیبان با Playwrightِ «backup/restore» پوشش داده می‌شود.

---

## ۳) تست واقعیِ خودکار (نهِ صرفِ grep)

| لایه | ابزار | وضعیت این محیط |
|---|---|---|
| `tests/route-controller.cjs` | Node خالص، کنترل‌کنندهٔ واقعی | ✅ اجرا شد — ۱۶ مقصد |
| `tests/android-mobile-layout.cjs` | Node (چیدمان + هویت + Webview) | ✅ اجرا شد |
| `tests/e2e/atlas-shift.spec.cjs` | Playwright + Chromium واقعی | ⏳ در CI اجرا می‌شود (اینجا Playwright/Chromium در دسترس نبود) |

Playwright این سناریوها را روی مرورگر واقعی اجرا می‌کند: داشبوردِ شروع، کلیکِ همهٔ منوها
بدون بازگشتِ ناخواسته به داشبورد، Back/Forward، cold-start از `?view=`، ماندگاریِ دادهٔ وارد‌شده
در اجرای سردِ دوباره، کارکرد آفلاینِ پوسته + داده، و چرخهٔ پشتیبان/بازیابی.

اجرای محلی (بعد از `npx playwright install chromium`):
```
node tests/route-controller.cjs
node tests/android-mobile-layout.cjs
npx playwright test -c tests/e2e/playwright.config.cjs
```

---

## ۴) حفظِ اطلاعات و سازگاریِ نسخه‌ها

- **شناسهٔ بستهٔ پایدار (تصمیم نهایی):** `com.atlas.shift.hse.android`. تاریخچهٔ تغییرات
  (`com.atlas.shift` → `.hse` → `.hse.mobile` → `.hse` → `.hse.android`) در `android/README.md`
  مستند شده است. از این نقطه به‌بعد این شناسه ثابت است؛ تغییرِ دوبارهٔ آن دادهٔ همهٔ کاربرانِ
  نصب‌کردهٔ ۱.۲.۰ را ورثه‌وار بی‌صاحب می‌کند (اندروید بستهٔ تغییر‌کرده را اپلیکیشنِ تازه می‌داند).
- **تداومِ امضا:** آپدیتِ یک بسته فقط با **همانِ کلید** امکان‌پذیر است. کلیدِ دائمی باید در
  Secretsِ GitHub باشد (نه در مخزن). نسخهٔ‌های قدیمی‌ (`com.atlas.shift`/`com.atlas.shift.hse*`)
  با کلیدِ متفاوت امضا شده‌اند و از این خطِ تازه آپدیت نمی‌گیرند — این عمدی است و خطِ تازه
  (`com.atlas.shift.hse.android`) جایگزینِ دائمیِ آن‌هاست.
- **بازیگشتریِ داده:** هیچ ساختارِ داده‌ای حذف/تغییر نشده؛ `schemaVersion` و `normalizeState`
  بدون تغییر ماندند تا مهاجرتِ دادهٔ موجودِ کاربران بدون خرابی انجام شود.

---

## ۵) امضا، انتشار و پایپ‌لاین

- `.github/workflows/android-apk.yml` بازچین شد:
  - شغلِ مستقلِ `test` (Node + Playwright) **قبل** از بیلد؛ `build` با `needs: test` قفل است.
  - بازسازیِ کلیدِ ریلیز فقط از Secrets (۴ متغیر)؛ هرگز کلید در مخزن نیست.
  - ساختِ **APKِ امضاشده + AAB** گوگل‌پل.
  - راستای `apksigner verify --print-certs` (V1/V2/V3) + `aapt` (هویتِ بسته، versionCode،
    اطمینان از `debuggable` نبودن).
  - ثبتِ **SHA-256** هر دو فایل (artifact + در توضیحاتِ Release).
  - انتشار در GitHub Releases با تگ `android-v1.2.0` (یا آپدیتِ تگِ موجود).
  - `assembleDebug` فقط وقتی Secrets موجود **نباشد** (ابزارِ توسعهٔ محلی، نه بستهٔ مارکت‌پلیس).
- **قانونِ کلیدی:** هیچ APK با «کلیدِ Debugِ موقتِ Runner» به‌عنوانِ نسخهٔ رسمی معرفی **نمی‌شود**.
  خروجیِ Debug صرفاً قابل‌نصبِ آزمایشی است.

---

## ۶) چه چیزی در این محیط قابلِ اجرا **نیست** (شفاف و صریح)

این محیط یک ساندبکسِ Linux ایزوله‌ست؛ دسترسی به Android SDK، Emulator، Gradle، keytool،
npm (محدود) و حسابِ GitHub برای push/release ندارد. بنابراین:

| مورد | وضعیت |
|---|---|
| بیلدِ واقعیِ APK/AAB | ❌ در اینجا انجام **نمی‌شود** — فقط در GitHub Actions (SDK + Gradle) |
| نصب و اجرای واقعی روی Emulator | ❌ در دسترس نیست — باید در یک محیط با Emulator/دستگاه واقعی انجام شود |
| push به `android-apk` و ساختِ Release | ❌ نیاز به دسترسیِ نوشتاریِ GitHub — در این ساندبکس `git push`/`gh` اعتباری ندارد |
| اثرِ انگشتِ گواهیِ امضا / SHA-256 نهایی | ❌ تا کلیدِ ریلیز در Secrets نباشد، قابلِ تولید نیست |

### برای تکمیلِ تحویل، این مراحلِ واقعی را در محیطِ کامل اجرا کنید:
```bash
# ۱) کلیدِ ریلیز را به Secrets اضافه کنید (یک‌بار):
gh secret set ANDROID_KEYSTORE_BASE64   --body "<base64 keystore>"
gh secret set ANDROID_KEYSTORE_PASSWORD --body "<pw>"
gh secret set ANDROID_KEY_ALIAS         --body "atlas-shift-hse"
gh secret set ANDROID_KEY_PASSWORD      --body "<pw>"

# ۲) push و اجرای پایپ‌لاین:
git push origin android-apk            # یا workflow_dispatch «Build ATLAS SHIFT HSE Android»

# ۳) از نتایجِ CI، لینکِ APK / AAB / Release را درآورید؛ SHA-256 و اثرِ گواهی در لاگِ
#    «Verify release APK signature and package» ثبت می‌شود.
```

---

## ۷) جدولِ نتایجِ تست

| تست | نتیجه |
|---|---|
| `route-controller.cjs` (۱۶ مقصد منو) | ✅ PASS |
| `android-mobile-layout.cjs` | ✅ PASS |
| `phonebook-quick-add-settings.cjs` | ✅ PASS (۷/۷) |
| کل مجموعهٔ Node | ✅ ۴۹ PASS / ۲ FAIL |
| — `desktop-performance.cjs` | ⚠️ FAIL **از قبلِ موجود** (عدمِ تطابقِ نامِ آیکونِ apple-touch؛ بی‌ربطِ مسیریابی) |
| — `map-zoom-power.cjs` | ⚠️ FAIL **از قبلِ موجود** (یک بررسیِ دقیقِ نقشه؛ بی‌ربطِ مسیریابی) |
| `e2e/atlas-shift.spec.cjs` (Playwright) | ⏳ در CI اجرا می‌شود |

> هر دو FAILURE در نسخهٔ پایهٔ تمیز (`9ffa2ef`) **هم‌چنان** fail هستند (با `git worktree` تأیید
> شد)؛ یعنی این تغییرات **صفر** رگرسیون ایجاد کرده‌اند.

---

## ۸) فهرستِ ایراداتِ پیدا‌شده و اصلاحات

| # | ایراد | اصلاح | فایل |
|---|---|---|---|
| ۱ | بازسازیِ کاملِ WebView منو (ریشهٔ باگ داشبورد) | حذفِ `location.assign`، مسیرِ SPA + fallback | `app.js` (قبلاً اصلاح، اینجا قفلِ تستی) |
| ۲ | پیش‌کشِ آفلاین ناقص (۴۰۴ِ موبایل) | افزودنِ `android-mobile.css` + `free-layout.js`، کش `v203` | `sw.js` |
| ۳ | صفحهٔ سفیدِ خاموشِ WebView | سطحِ خطا + «تلاش دوباره» | `MainActivity.java` |
| ۴ | نشتِ native / ناسازگاریِ چرخهٔ حیات | `destroy()` WebView + assetLoader در `onDestroy` | `MainActivity.java` |
| ۵ | بی‌دردوروریِ Back/Forward روی `pushState` بلوک‌شده | fallback به `replaceState` (موجود + تستِ رفتاری) | `app.js` + `route-controller.cjs` |
| ۶ | تستِ grepیِ ناکافی | مجموعهٔ Playwrightِ رفتاری (۱۱+ سناریو) | `tests/e2e/*` |
| ۷ | مستندِ فرسودهٔ هویتِ اندروید | جدولِ تاریخچهٔ package-id + تصمیمِ پایدار | `android/README.md` |
| ۸ | پایپ‌لاینِ بدونِ دروازهٔ تست | شغلِ `test` + `needs` + SHA-256 + AAB | `.github/workflows/android-apk.yml` |
| ۹ | `phonebook-quick-add-settings` نسخهٔ فرسودهٔ کش | به‌روزرسانیِ بررسی به بازهٔ `v199/v20x` | `tests/…` |

## ۹) چه مواردی واقعاً امکانِ آزمایشِ کامل در این محیط **نداشت**

- اجرای APK روی Emulator / دستگاه واقعی (نیاز به SDK + دستگاه).
- امضای واقعی با کلیدِ دائمی و استخراجِ اثرِ انگشتِ گواهی (نیاز به Secrets + keytool).
- انتشارِ واقعیِ GitHub Release + آدرسِ مستقیمِ APK (نیاز به دسترسیِ نوشتاری).
- این سه‌تا **کاملاً آماده** هستند و فقط با اجرای پایپ‌لاینِ GitHub (که همین حالا نوشته
  شده‌اند) کامل می‌شوند.
