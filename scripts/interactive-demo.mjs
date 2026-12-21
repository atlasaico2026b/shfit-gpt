import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';

const out='product-demo';
const base='http://127.0.0.1:4173/index.html';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({
  viewport:{width:1920,height:1080},deviceScaleFactor:1,
  recordVideo:{dir:out,size:{width:1920,height:1080}}
});
await context.addInitScript(()=>localStorage.setItem('atlasShiftStorageMode','test'));
const page=await context.newPage();
page.on('pageerror',e=>console.error('PAGE_ERROR',e.message));
page.on('console',m=>{if(m.type()==='error')console.error('CONSOLE_ERROR',m.text())});
const wait=ms=>page.waitForTimeout(ms);
async function caption(kicker,title,detail){
 await page.evaluate(({kicker,title,detail})=>{
  let el=document.getElementById('atlas-promo-overlay');
  if(!el){el=document.createElement('div');el.id='atlas-promo-overlay';document.body.appendChild(el);}
  el.innerHTML='<div class="promo-kicker"></div><div class="promo-title"></div><div class="promo-detail"></div><div class="promo-line"></div>';
  el.querySelector('.promo-kicker').textContent=kicker;
  el.querySelector('.promo-title').textContent=title;
  el.querySelector('.promo-detail').textContent=detail;
  el.style.cssText='position:fixed;z-index:999999;right:55px;bottom:48px;width:720px;padding:26px 32px 30px;background:linear-gradient(110deg,rgba(5,18,38,.96),rgba(8,57,76,.88));border:1px solid rgba(103,231,218,.65);border-radius:20px;box-shadow:0 20px 70px #0008;color:white;direction:rtl;font-family:Arial,sans-serif;animation:promoIn .55s cubic-bezier(.2,.8,.2,1) both;pointer-events:none';
  if(!document.getElementById('atlas-promo-style')){const st=document.createElement('style');st.id='atlas-promo-style';st.textContent='@keyframes promoIn{from{opacity:0;transform:translateY(35px) scale(.96)}to{opacity:1;transform:none}}.promo-kicker{font-size:17px;color:#76e7d8;letter-spacing:1px;font-weight:bold}.promo-title{font-size:36px;font-weight:800;margin:9px 0}.promo-detail{font-size:21px;color:#d4e5f1;line-height:1.7}.promo-line{height:3px;width:100%;margin-top:15px;background:linear-gradient(90deg,#6de7d8,transparent);transform-origin:right;animation:lineIn 1s both}@keyframes lineIn{from{transform:scaleX(0)}to{transform:scaleX(1)}}';document.head.appendChild(st);}
 },{kicker,title,detail});
 await wait(1000);
}
async function removeCaption(){await page.evaluate(()=>document.getElementById('atlas-promo-overlay')?.remove());}
async function shot(name){await page.screenshot({path:path.join(out,name),fullPage:false});}
async function go(view){await page.goto(view==='dashboard'?base:base+'?view='+view,{waitUntil:'domcontentloaded',timeout:60000});await wait(1500);}
async function openNew(view){await page.locator('[data-module-action="new"][data-view="'+view+'"]').first().click();await page.locator('[data-module-form][data-view="'+view+'"]').waitFor({state:'visible',timeout:10000});}
async function setSelect(name,preferred){
 const el=page.locator('[data-module-form] select[name="'+name+'"]').first();
 if(await el.count() && await el.isVisible()){
  const opts=await el.locator('option').evaluateAll(os=>os.map(o=>({v:o.value,t:o.textContent.trim()})).filter(o=>o.v));
  if(opts.length){const match=preferred?opts.find(o=>o.t.includes(preferred)):null;await el.selectOption(match?match.v:opts[0].v);}
 }
}
async function fillText(name,value){
 const el=page.locator('[data-module-form] [name="'+name+'"]').first();
 if(await el.count() && await el.isVisible()) await el.fill(String(value));
}
async function fillRequiredSelects(){
 const names=await page.locator('[data-module-form] select[required]:visible').evaluateAll(es=>es.map(e=>e.name));
 for(const name of names) await setSelect(name);
}
async function submitForm(view){
 await page.locator('[data-module-form] button[type="submit"],button[form="atlasModuleForm"][type="submit"]').first().click();
 await page.locator('[data-module-form]').waitFor({state:'detached',timeout:12000});
 await wait(700);
}
await go('dashboard');
await caption('ATLAS SHIFT 1.0.2','مدیریت عملیات؛ از ثبت تا تصمیم','یک محیط واحد برای نیروی انسانی، مأموریت‌ها، ناوگان و تجهیزات ایمنی');
await shot('14-demo-opening.png');
await removeCaption();

// Employees: enter twenty fictional records through the real modal form.
await go('employees');
await caption('01 / مدیریت سرمایه انسانی','از پرونده پراکنده تا بانک اطلاعاتی منظم','ثبت سریع مشخصات، عنوان شغلی، محل خدمت، نوع استخدام و الگوی کاری');
await shot('15-employees-empty.png');
const people=[
['آرمان','کاظمی'],['رضا','مرادی'],['مهدی','حسینی'],['علی','محمدی'],['امیر','جعفری'],
['حامد','اکبری'],['سعید','رحیمی'],['محمد','موسوی'],['میلاد','کریمی'],['یاسر','صادقی'],
['پویا','نوری'],['فرهاد','قاسمی'],['مجید','اسدی'],['حسین','زارع'],['بهزاد','یوسفی'],
['امین','احمدی'],['وحید','نجفی'],['کامران','شریفی'],['بابک','رستمی'],['نوید','ابراهیمی']
];
const jobs=['کارشناس ایمنی','تکنسین','اپراتور','راننده','سرپرست شیفت'];
for(let i=0;i<people.length;i++){
 await openNew('employees');
 await fillText('firstName',people[i][0]);
 await fillText('lastName',people[i][1]);
 await fillText('personnelId',String(7100+i));
 await fillText('nationalId',String(1000000000+i));
 await fillText('mobile','0912000'+String(1000+i));
 await setSelect('jobTitle',jobs[i%jobs.length]);
 await setSelect('employmentType',i%3===0?'رسمی':i%3===1?'پیمانی':'قراردادی');
 await setSelect('workplace','اهواز');
 await setSelect('unit',i%2===0?'ایمنی و آتش‌نشانی':'بهره‌برداری');
 await setSelect('workType',i%2===0?'شیفت کاری':'روزکار ثابت');
 if(await page.locator('[data-module-form] select[name="shiftPattern"]').isVisible().catch(()=>false)) await setSelect('shiftPattern','۱۲ ساعته روز/شب');
 await fillText('hireDate','۱۴۰۲/۰۱/۰۱');
 await fillRequiredSelects();
 await submitForm('employees');
 if(i===0||i===9||i===19){await caption('ثبت اطلاعات کارکنان',''+(i+1)+' پرونده ثبت شد','فرم واقعی برنامه؛ اطلاعات نمونه و کاملاً فرضی');await shot('employee-progress-'+String(i+1).padStart(2,'0')+'.png');await removeCaption();}
}
await caption('بانک اطلاعات پرسنلی','۲۰ کارمند؛ یک فهرست قابل مدیریت','جست‌وجو، فیلتر و مرتب‌سازی بر اساس عنوان شغلی، شماره پرسنلی و محل خدمت');
await shot('16-employees-20.png');
for(const key of ['jobTitle','personnelId','workplace']){const h=page.locator('[data-sort-key="'+key+'"]').first();if(await h.count()){await h.click();await wait(550);}}
await caption('مرتب‌سازی هوشمند','از عنوان شغلی تا محل خدمت','با انتخاب سرستون، ترتیب فهرست تغییر می‌کند؛ دوباره کلیک کن تا جهت مرتب‌سازی عوض شود');
await shot('17-employees-sorted.png');
const search=page.locator('[data-module-search][data-view="employees"]');if(await search.count()){await search.fill('کارشناس');await wait(700);await search.clear();await wait(400);}
const dlPromise=page.waitForEvent('download',{timeout:10000}).catch(()=>null);
await page.locator('[data-module-action="export-toggle"]').first().click();
await page.locator('[data-module-action="export"][data-format="csv"][data-view="employees"]').click();
const dl=await dlPromise;if(dl)await dl.saveAs(path.join(out,'employees-sample-export.csv'));
await caption('خروجی قابل استفاده','Excel، CSV، Word، تصویر و چاپ PDF','خروجی از همان فهرست فیلترشده و با ترتیب انتخاب‌شده تهیه می‌شود');
await shot('18-employees-export.png');await removeCaption();

// Leave requests: real form records linked to employees.
await go('leaves');
await caption('02 / مدیریت مرخصی','درخواست‌ها را یک‌جا ببینید','ثبت نوع مرخصی، بازه زمانی، وضعیت بررسی و تاریخ بازگشت');
for(let i=0;i<5;i++){
 await openNew('leaves');
 await setSelect('employeeId');
 await setSelect('leaveType',i%2?'استحقاقی':'استعلاجی');
 await fillText('startDate','۱۴۰۵/۱۰/'+String(2+i*3).padStart(2,'0'));
 await fillText('endDate','۱۴۰۵/۱۰/'+String(3+i*3).padStart(2,'0'));
 await fillText('expectedReturn','۱۴۰۵/۱۰/'+String(4+i*3).padStart(2,'0'));
 await setSelect('status',i%2?'در انتظار بررسی':'تأییدشده');
 await fillText('reason','نمونه نمایشی — برنامه‌ریزی مرخصی کارکنان');
 await fillRequiredSelects();
 await submitForm('leaves');
}
await caption('نمای کنترل مرخصی','۵ درخواست نمونه ثبت شد','تفکیک درخواست‌های تأییدشده و در انتظار بررسی');
await shot('19-leaves-list.png');
const leaveSort=page.locator('[data-sort-key="status"]').first();if(await leaveSort.count())await leaveSort.click();
const leaveDl=page.waitForEvent('download',{timeout:10000}).catch(()=>null);
await page.locator('[data-module-action="export-toggle"]').first().click();
await page.locator('[data-module-action="export"][data-format="csv"][data-view="leaves"]').click();
const ld=await leaveDl;if(ld)await ld.saveAs(path.join(out,'leaves-sample-export.csv'));
await shot('20-leaves-sorted-export.png');

// Missions: records with a real employee link and operational fields.
await go('missions');
await caption('03 / مدیریت مأموریت','هر اعزام، یک پرونده قابل پیگیری','ثبت مسئول مأموریت، نوع فعالیت، محدوده، زمان و نتیجه عملیات');
for(let i=0;i<4;i++){
 await openNew('missions');
 await setSelect('employeeId');
 await setSelect('title',i%2?'بازدید دوره‌ای خط':'پایش ایمنی');
 await setSelect('missionType',i%2?'بازدید ایمنی':'بازدید ایستگاه');
 await setSelect('status',i%2?'انجام‌شده':'در جریان');
 await setSelect('operationalRange','ایستگاه مخابراتی');
 await fillText('startAt','۱۴۰۵/۱۰/'+String(10+i).padStart(2,'0')+' ۰۸:۰۰');
 await fillText('endAt','۱۴۰۵/۱۰/'+String(10+i).padStart(2,'0')+' ۱۶:۰۰');
 await setSelect('hasPollution','ندارد');
 await fillText('result','نمونه نمایشی: بازدید ایمنی و ثبت نتیجه عملیات');
 await fillRequiredSelects();
 await submitForm('missions');
}
await caption('کنترل مأموریت‌ها','۴ مأموریت نمونه ثبت شد','وضعیت، زمان، محدوده و نتیجه در یک فهرست قابل جست‌وجو');
await shot('21-missions-list.png');
const missionSort=page.locator('[data-sort-key="status"]').first();if(await missionSort.count())await missionSort.click();
const missionDl=page.waitForEvent('download',{timeout:10000}).catch(()=>null);
await page.locator('[data-module-action="export-toggle"]').first().click();
await page.locator('[data-module-action="export"][data-format="csv"][data-view="missions"]').click();
const md=await missionDl;if(md)await md.saveAs(path.join(out,'missions-sample-export.csv'));
await shot('22-missions-sorted-export.png');

// Remaining menus: real route and page content, with animated title overlays.
const other=[
['shifts','04 / برنامه‌ریزی شیفت','الگوهای چرخش، تخصیص نفرات و تقویم پوشش کاری'],
['vehicles','05 / مدیریت ناوگان','مشخصات خودرو، وضعیت عملیاتی، سرویس و سوابق مأموریت'],
['stations','06 / ایستگاه‌ها و مراکز','نمایش مراکز خدمت و موقعیت‌های عملیاتی'],
['gasmeters','07 / تجهیزات پایش گاز','کنترل شناسنامه تجهیزات و اعتبار کالیبراسیون'],
['notes','08 / یادداشت‌ها و پیگیری','ثبت اقدام، مسئول پیگیری و موعد انجام'],
['programs','09 / برنامه‌ها و پرونده‌ها','سامان‌دهی برنامه‌ها و مستندات سازمانی'],
['phonebook','10 / دفترچه تلفن سازمانی','دسترسی سریع به مخاطبان و اطلاعات تماس'],
['reports','11 / گزارش‌های مدیریتی','تجمیع اطلاعات و تهیه خروجی‌های قابل ارائه'],
['settings','12 / تنظیمات و شخصی‌سازی','مدیریت فهرست‌ها، گزینه‌ها و تنظیمات محیط']
];
let n=23;
for(const [view,title,detail] of other){
 await go(view);await caption(title,detail,'صفحه واقعی برنامه — نسخه نمایشی با داده‌های آزمایشی');
 await shot(String(n).padStart(2,'0')+'-'+view+'.png');await removeCaption();n++;
}

// Return to dashboard for the closing scene.
await go('dashboard');
await caption('ATLAS SHIFT','اطلاعات منسجم؛ تصمیم‌گیری سریع‌تر','مدیریت محلی نیروی انسانی، شیفت‌ها، مأموریت‌ها، ناوگان و تجهیزات');
await shot('35-demo-closing.png');
await removeCaption();
const video=await page.video().path();
await context.close();
await browser.close();
await fs.copyFile(video,path.join(out,'interactive-capture.webm'));
const mp4=path.join(out,'ATLAS-SHIFT-Product-Introduction-Interactive-FA.mp4');
const ff=spawnSync(ffmpegPath,['-y','-i',video,'-vf','scale=1920:1080:flags=lanczos,eq=contrast=1.04:saturation=1.12','-c:v','libx264','-preset','medium','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',mp4],{stdio:'inherit'});
if(ff.status!==0)throw new Error('ffmpeg conversion failed');
await fs.writeFile(path.join(out,'storyboard-fa.md'),`# سناریوی تبلیغاتی عملیاتی ATLAS SHIFT 1.0.2\n\nاین نسخه با Playwright در محیط آزمایشی واقعی برنامه اجرا و ضبط شده است. داده‌های کارکنان، مرخصی‌ها و مأموریت‌ها فرضی‌اند و در فضای sandbox برنامه ثبت شده‌اند.\n\n## روایت پیشنهادی گوینده\n\n«در مدیریت عملیات، زمان و دقت اهمیت حیاتی دارند. ATLAS SHIFT اطلاعات نیروی انسانی و عملیات روزانه را در یک محیط یکپارچه گردآوری می‌کند.\n\nدر بخش کارکنان، پرونده پرسنلی را با مشخصات، عنوان شغلی، نوع استخدام، محل خدمت و الگوی شیفت ثبت کنید. در این نمایش، بیست پرونده نمونه ایجاد می‌شود؛ سپس فهرست را بر اساس عنوان شغلی، شماره پرسنلی یا محل خدمت مرتب و جست‌وجو کنید. در پایان، خروجی CSV، Excel، Word، تصویر یا PDF بگیرید.\n\nدر بخش مرخصی‌ها، درخواست‌ها با نوع، بازه زمانی و وضعیت بررسی ثبت و تفکیک می‌شوند. در بخش مأموریت‌ها، مسئول اعزام، نوع فعالیت، محدوده، زمان و نتیجه عملیات در یک پرونده قابل پیگیری قرار می‌گیرد.\n\nبرنامه‌ریزی شیفت، مدیریت ناوگان، ایستگاه‌ها، تجهیزات گازسنجی، یادداشت‌ها، پرونده‌ها، دفترچه تلفن، گزارش‌ها و تنظیمات نیز در دسترس هستند.\n\nATLAS SHIFT؛ مدیریت منسجم‌تر، دسترسی سریع‌تر و کنترل اطلاعات در محیط محلی سازمان.»\n\n## یادداشت فنی و صحت ادعاها\n- داده‌های نمایشی در فضای آزمایشی مستقل برنامه ذخیره شده‌اند؛ از داده واقعی کارکنان استفاده نشده است.\n- ذخیره‌سازی محلی و ماژول رمزنگاری AES-GCM 256 در کد وجود دارد؛ این موضوع به‌تنهایی به معنای تضمین امنیت مطلق یا رمزنگاری تمام فایل‌های خروجی نیست.\n- این ویدیو ضبط عملی مرورگر با فرم‌های واقعی، ثبت داده آزمایشی، مرتب‌سازی و خروجی CSV است.\n- برای ارائه رسمی، صدای گوینده و موسیقی دارای مجوز را به نسخه نهایی اضافه کنید.\n`);
console.log('Interactive demo captured and rendered: '+mp4);
