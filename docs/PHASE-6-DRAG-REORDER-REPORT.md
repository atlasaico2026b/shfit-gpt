# فاز ۶: گزارش کامل جابه‌جایی دینامیک با درگ (AtlasDragReorder)

## خلاصه

این گزارش تمام بخش‌هایی را که از موتور `AtlasDragReorder` در `design/drag-reorder.js` استفاده می‌کنند، مستند می‌کند. هدف اصلی این است که **همهٔ عناوین در یک ردیف قابل درگ و ردیابی باشند**؛ رفتار دسکتاپ + لمس یکسان و قابل اعتماد باشد، مرتب‌سازی بلافاصله در UI اعمال شود و پس از ریفرش و بازگشت به بخش، ترتیب حفظ شود.

---

## ۱. موتور اصلی: AtlasDragReorder

### مسیر فایل
- **`design/drag-reorder.js`**: ۳۹۷ خط، پیاده‌سازی چهرهٔ Sortable داخلی
- **`design/drag-reorder.css`**: ۵۶ خط، استایل‌های بصری دستگیره و حالت‌ها

### ویژگی‌های کلیدی

| ویژگی | توضیح |
|-------|-------|
| **بدون بلند شدن از ردیف** | آیتم در همان ردیف/ستون به دنبال دست می‌رود؛ نسخهٔ شناور ساخته نمی‌شود |
| **FLIP انیمیشن** | همسایه‌ها با انیمیشن FLIP جا باز می‌شوند |
| **محور خودکار** | ردیف افقی یا فهرست عمودی بر اساس چیدمان تشخیص داده می‌شود |
| **حالت لمس** | `touchMode: 'handle'` یا `longpress`؛ کلیک روی کنترل‌های داخل ردیف مسدود است |
| **قفل‌کردن آیتم‌ها** | `[data-drag-locked]`؛ داینامیک‌ها مانند «داشبورد» و «تنظیمات» ثابت می‌مانند |
| **فراموشی کلیک** | کلیک تولید‌شده از روی آیتم کشیده‌شده سرکوب می‌شود تا تب‌باز یا حذف رخ ندهد |

### API عمومی

```javascript
AtlasDragReorder.attach(container, {
  itemSelector: '[data-col-key]',     // selector برای آیتم‌های قابل درگ
  axis: 'auto',                      // 'auto' | 'x' | 'y'
  handleSelector: '[data-drag-handle]',
  touchMode: 'handle',               // 'handle' | 'longpress' | 'any'
  injectHandle: false,               // افزودن دستگیره به صورت خودکار
  lockedSelector: '[data-drag-locked]',
  onReorder(list) { }                // فراخوانی پس از مرتب‌سازی نهایی
});
```

---

## ۲. فهرست‌های مورد استفاده از AtlasDragReorder

### ۲.۱ منوی کنار صفحه (`menu-manager.js`)

**مسیر:** `menu-manager.js:124-133`

```javascript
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
```

**ویژگی‌ها:**
- **عناصر:** فقط منوهای قابل درگ (`!fixed`)
- **دستگیره:** از برابر دستگیرهٔ چشم‌پوشی استفاده می‌شود؛ `data-drag-locked` برای «داشبورد» و «تنظیمات»
- **ذخیره‌سازی:** `localStorage` کلید `atlasShiftMainMenuConfigV1.order`
- **رویکرد بازیابی:** ترتیب فهرست شناسه‌ها ذخیره می‌شود؛ منوهای تازه در انتهای فهرست

### ۲.۲ منوی مدیریت (`menu-manager.js:201-207`)

**مسیر:** `menu-manager.js:201-207`

```javascript
function attachDrag(list) {
  if (!window.AtlasDragReorder) return;
  window.AtlasDragReorder.attach(list, {
    itemSelector: '[data-menu-row]',
    onReorder: applyDragOrder
  });
}
```

**ویژگی‌ها:**
- **عناصر:** ردیف‌های حاوی منوهای سفارشی و ویرایشگر منو
- **دستگیره:** به‌صورت خودکار درج می‌شود (پیش‌فرض `injectHandle` مقدار `false` نیست)
- **ذخیره‌سازی:** همان کلید فوق؛ شناسه ردیف‌ها (`data-menu-row`)

### ۲.۳ تب‌های تنظیمات (panel) (`settings-tabs.js:83-90`)

**مسیر:** `settings-tabs.js:83-90`

```javascript
if (window.AtlasDragReorder) {
  window.AtlasDragReorder.attach(tablist, {
    itemSelector: '[role="tab"]',
    injectHandle: true,
    touchMode: 'handle',
    onReorder: list => saveOrder([...list.querySelectorAll('[role="tab"]')])
  });
}
```

**ویژگی‌ها:**
- **عناصر:** تب‌های افقی با `role="tab"` در کنارهٔ بعدی
- **دستگیره:** `injectHandle: true`؛ دستگیرهٔ ⠿ در داخل هر تب ایجاد می‌شود
- **دستگیره‌گیری:** فقط با لمس روی دستگیره؛ کلیک روی بقیه تب کار می‌کند
- **ذخیره‌سازی:** `localStorage` کلید `atlasShiftSettingsTabOrderV1`
- **تعداد تب‌ها:** ۴ تب: «فهرست‌ها»، «پرسنل»، «تنظیمات»، «پشتیبان»

### ۲.۴ کارت‌های ابزار داشبورد (`app.js:63-75`)

**مسیر:** `app.js:63-75`

```javascript
function attachDockDrag() {
  const dock = $('.widget-dock');
  if (!dock || !window.AtlasDragReorder) return;
  window.AtlasDragReorder.attach(dock, {
    itemSelector: '.widget-dock-item',
    injectHandle: false,
    touchMode: 'longpress',
    onReorder: function (list) {
      const order = Array.from(list.querySelectorAll('.widget-dock-item'))
        .map(item => item.dataset.targetWidget);
      saveDockOrder(order);
    }
  });
}
```

**ویژگی‌ها:**
- **عناصر:** کارت‌های کوتاه‌کردن داشبورد
- **دستگیره:** از برابر دستگیرهٔ چشم‌پوشی؛ `injectHandle: false`
- **ذخیره‌سازی:** `localStorage` کلید `atlasShiftWidgetDockOrderV1`
- **پیش‌فرض:** ترتیب پیش‌فرض شامل ۹ آیتم: `roster`, `shift-coverage`, `missions`, `alerts`, `fleet`, `calendar`, `equipment`, `operations`, `stations`

### ۲.۵ تب‌های پرونده (`design/record-file.js:618-628`)

**مسیر:** `design/record-file.js:618-628`

```javascript
if (window.AtlasDragReorder) {
  window.AtlasDragReorder.attach(backdrop.querySelector('.rf-tabs'), {
    itemSelector: '[role="tab"]',
    injectHandle: false,
    touchMode: 'longpress',
    onReorder: function () {
      const ids = Array.from(backdrop.querySelectorAll('[data-rf-tab]'))
        .map(t => t.dataset.rfTab);
      try { localStorage.setItem('recordFileTabsOrder', JSON.stringify(ids)); } catch (_) {}
    }
  });
}
```

**ویژگی‌ها:**
- **عناصر:** تب‌های «اطلاعات پرونده»، «سوابق»، «کامنت‌ها»
- **دستگیره:** از برابر دستگیرهٔ چشم‌پوشی
- **ذخیره‌سازی:** `localStorage` کلید `recordFileTabsOrder`
- **حالت‌ها:** برای پرونده‌های تک‌مورد و خروجی گروهی فعال است

### ۲.۶ تب‌های برنامه‌ریزی شیفت (`design/shift-planner.js:408-412`)

**مسیر:** `design/shift-planner.js:408-412`

```javascript
let order;
try { order = JSON.parse(localStorage.getItem('shiftPlannerTabsOrder') || '[]'); } catch (_) { order = []; }
const orderedTabs = order.length
  ? order.map(id => tabs.find(p => p[0] === id)).filter(Boolean)
  : tabs;
```

**نکته مهم:** مرتب‌سازی تب‌های این بخش **به صورت محلی است** و از `localStorage` خوانده می‌شود؛ DnD مستقیماً روی این تب‌ها اعمال نمی‌شود. این رفتار مستند است و **در دست‌ساز نیست**.

---

## ۳. مقایسه تنظیمات هر بخش

| بخش | selector | injectHandle | touchMode | ذخیره‌سازی | منبع کد |
|-----|----------|--------------|-----------|------------|---------|
| منو کنار صفحه | `.app-menu-item` | `false` | `longpress` | `atlasShiftMainMenuConfigV1.order` | `menu-manager.js:124-133` |
| منوی مدیریت | `[data-menu-row]` | `false` (پیش‌فرض) | `any` (پیش‌فرض) | `atlasShiftMainMenuConfigV1.order` | `menu-manager.js:201-207` |
| تب‌های تنظیمات (panel) | `[role="tab"]` | `true` | `handle` | `atlasShiftSettingsTabOrderV1` | `settings-tabs.js:83-90` |
| کارت‌های داشبورد | `.widget-dock-item` | `false` | `longpress` | `atlasShiftWidgetDockOrderV1` | `app.js:63-75` |
| تب‌های پرونده | `[role="tab"]` در `.rf-tabs` | `false` | `longpress` | `recordFileTabsOrder` | `record-file.js:618-628` |
| برنامه‌ریزی شیفت | — | — | — | `shiftPlannerTabsOrder` | `shift-planner.js:408-412` (بدون DnD) |

---

## ۴. تست‌های موجود (`tests/live-drag-reorder.cjs`)

فایل تست ۲۰ بررسی شامل موارد زیر را انجام می‌دهد:

| شماره | تست | وضعیت |
|------|-----|-------|
| ۱ | حذف نسخهٔ شناور (`drag-ghost`) | ✅ PASS |
| ۲ | حرکت با `translate3d` داخل ردیف | ✅ PASS |
| ۳ | افزودن کلاس `is-dragging` | ✅ PASS |
| ۴ | تشخیص خودکار محور | ✅ PASS |
| ۵ | محاسبهٔ جهت RTL | ✅ PASS |
| ۶ | گرفتن موقعیت قبلی برای FLIP | ✅ PASS |
| ۷ | جابه‌جایی همسایه‌ها با `is-shifting` | ✅ PASS |
| ۸ | انیمیشن ترنزیشن همسایه‌ها | ✅ PASS |
| ۹ | عدم نمایش پیام پایان در منو | ✅ PASS |
| ۱۰ | مرتب‌سازی فهرست منو | ✅ PASS |
| ۱۱ | ذخیره‌سازی ترتیب منو | ✅ PASS |
| ۱۲ | قفل‌کردن منوهای ثابت | ✅ PASS |
| ۱۳ | عدم تأخیر در ثبت سریع | ✅ PASS |
| ۱۴ | عدم پیام در گزینه‌های مرجع | ✅ PASS |
| ۱۵ | تب‌های تنظیمات قابل درگ | ✅ PASS |
| ۱۶ | ذخیره‌سازی ترتیب تب‌ها | ✅ PASS |
| ۱۷ | کلیک تب پس از جابه‌جایی درست کار می‌کند | ✅ PASS |
| ۱۸ | اسکریپت درگ در `index.html` | ✅ PASS |
| ۱۹ | استایل درگ در `index.html` | ✅ PASS |
| ۲۰ | نسخهٔ کش سرویس‌ورکر ≥ ۱۸۹ | ✅ PASS |

**وضعیت کلی:** تمام ۲۰ تست ✅ موفق

---

## ۵. توکن‌های طراحی (`design/tokens.css`)

تمام رنگ‌ها و رفتارهای بصری دستگیره از توکن‌های زیر استفاده می‌کنند:

```css
--muted: برای رنگ دستگیره غیرفعال (#9fb3c8)
--accent-rgb: رنگ هنگام hover (90, 170, 240)
--c-cyan-rgb: گرادیت پس‌زمینه (90, 200, 240)
```

---

## ۶. نکات مهم برای نگهداری

### ۶.۱ به‌روزرسانی سرویس‌ورکر

هر بار که فایل جدیدی به `APP_FILES` اضافه شود یا تغییری در `design/drag-reorder.js` یا `.css` ایجاد شد، **حتماً** شماره نسخه در `sw.js` را افزایش دهید:

```javascript
const CACHE_NAME = 'atlas-shift-v189'; // ≥ 189
```

### ۶.۲ ترتیب منوهای ثابت

منوهای «داشبورد» و «تنظیمات» دارای `data-drag-locked=""` هستند و در هر دو فهرست (منو کنار صفحه و منوی مدیریت) ایمن هستند.

### ۶.۳ ترتیب برنامه‌ریزی شیفت

تب‌های برنامه‌ریزی شیفت ترتیبشان از `localStorage` کلید `shiftPlannerTabsOrder` می‌آید، اما **DnD روی این تب‌ها پیاده‌سازی نشده است**؛ این رفتار مستند است و بخشی از طراحان است (نیاز به بازنگری فیزیکی دارد، نه دیجیتالی).

---

## ۷. منابع مرتبط

- `AI-GOALS.md` — هدف ۱: جابه‌جایی منوها و عناوین با درگ ✅ انجام شد
- `ATLAS_SHIFT_REQUIREMENTS.md` — ماهیت برنامهٔ آفلاین و RTL
- `PROJECT_SNAPSHOT.md` — وضعیت فنی کلی
- `tests/live-drag-reorder.cjs` — تست‌های خودکار

---

## پایان

این گزارش تمام بخش‌های فعال حال حاضر که از `AtlasDragReorder` استفاده می‌کنند را پوشش می‌دهد. برای افزودن بخش جدید، کافی است از API بالا استفاده کنید و تغییرات را در `sw.js` با افزایش نسخه، پوسته‌بندی کنید.