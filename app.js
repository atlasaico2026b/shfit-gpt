(()=>{
  const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
  const dashboard=$('#dashboard'), widgets=()=>$$('.widget',dashboard);
  let showUnreadOnly=false, toastTimer;
  const toast=(msg)=>{const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2400)};
  const safeRead=(key)=>{try{return localStorage.getItem(key)}catch(e){return null}};
  const safeWrite=(key,value)=>{try{localStorage.setItem(key,value)}catch(e){}}
  // مرورگر روی کادرهای متنی «نام/آدرس» پاپ‌آپ «Manage addresses» و پیشنهاد خودکار باز می‌کند و
  // مقدارهای بی‌ربط (شهر، خیابان، نام) را داخل فیلد «واحد» و «سمت سازمانی» می‌نویسد.
  // این ترکیب پیشنهاد خودکار مرورگر را خاموش می‌کند (همان الگوی فرم‌های ماژول).
  const NO_AUTOFILL='autocomplete="new-password" autocorrect="off" autocapitalize="off" spellcheck="false" data-form-type="other"';
  function applySavedLayout(){
    // چیدمان داشبورد از این پس در تنظیمات › «تنظیمات داشبورد» تعیین می‌شود.
    if(window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.applyDashboardLayout==='function'){window.ATLAS_MODULES.applyDashboardLayout();return}
    let saved;try{saved=JSON.parse(safeRead('atlasShiftLayout')||'null')}catch(e){saved=null}
    if(saved&&Array.isArray(saved.order)){
      saved.order.forEach(id=>{const node=$(`[data-widget="${id}"]`);if(node)dashboard.appendChild(node)});
      // Keep newly-added widgets visible when loading a layout saved by an older version.
      widgets().forEach(w=>{if(!saved.order.includes(w.dataset.widget))dashboard.appendChild(w);if(saved.sizes&&saved.sizes[w.dataset.widget])w.dataset.size=saved.sizes[w.dataset.widget]});
    }
    paintSizeButtons();
  }
  function paintSizeButtons(){widgets().forEach(w=>$$('[data-size-action]',w).forEach(b=>b.classList.toggle('selected',b.dataset.sizeAction===w.dataset.size)))}
  // Keep the widgets' glass reflection responsive to the pointer.
  widgets().forEach(w=>{w.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=w.getBoundingClientRect();w.style.setProperty('--mx',(e.clientX-r.left)+'px');w.style.setProperty('--my',(e.clientY-r.top)+'px')});w.addEventListener('pointerleave',()=>{w.style.setProperty('--mx','50%');w.style.setProperty('--my','0')})});
  applySavedLayout();

  // ── widget-dock: ذخیره و بازیابی ترتیب + درگ ───────────────────────────
  const DOCK_STORAGE_KEY = 'atlasShiftWidgetDockOrderV1';
  const DEFAULT_DOCK_ORDER = ['roster','shift-coverage','missions','alerts','fleet','calendar','equipment','operations','stations'];

  function loadDockOrder() {
    try {
      const saved = JSON.parse(safeRead(DOCK_STORAGE_KEY) || '[]');
      return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
    } catch (_) { return []; }
  }

  function saveDockOrder(order) {
    try {
      safeWrite(DOCK_STORAGE_KEY, JSON.stringify(order));
      return true;
    } catch (_) { return false; }
  }

  function applyDockOrder() {
    const dock = $('.widget-dock');
    if (!dock) return;
    const savedOrder = loadDockOrder();
    if (!savedOrder.length) return;
    const items = $$('.widget-dock-item', dock);
    const byId = new Map(items.map(item => [item.dataset.targetWidget, item]));
    const seen = new Set();
    savedOrder.forEach(id => {
      const item = byId.get(id);
      if (!item || seen.has(id)) return;
      seen.add(id);
      dock.appendChild(item);
    });
    items.forEach(item => { if (!seen.has(item.dataset.targetWidget)) dock.appendChild(item); });
  }

  function attachDockDrag() {
    const dock = $('.widget-dock');
    if (!dock || !window.AtlasDragReorder) return;
    window.AtlasDragReorder.attach(dock, {
      itemSelector: '.widget-dock-item',
      injectHandle: false,
      touchMode: 'longpress',
      onReorder: function (list) {
        const order = Array.from(list.querySelectorAll('.widget-dock-item')).map(item => item.dataset.targetWidget);
        saveDockOrder(order);
      }
    });
  }

  // اجرا
  applyDockOrder();
  attachDockDrag();
  // Notifications: open, read/unread filter, and local read state.
  function updateNotificationBadge(){const count=$$('.notice-card.unread').length;const badge=$('#notificationCount');badge.textContent=String(count).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);badge.style.display=count?'flex':'none';}
  function openDrawer(){document.body.classList.add('notifications-open');$('#notificationDrawer').setAttribute('aria-hidden','false');$('#settingsPanel').classList.remove('open');$('#settingsPanel').setAttribute('aria-hidden','true');$('#settingsButton').setAttribute('aria-expanded','false')}
  function closeDrawer(){document.body.classList.remove('notifications-open');$('#notificationDrawer').setAttribute('aria-hidden','true')}
  $('#notificationButton').addEventListener('click',openDrawer);$('#seeAllAlerts').addEventListener('click',openDrawer);$('#closeDrawer').addEventListener('click',closeDrawer);$('#drawerBackdrop').addEventListener('click',closeDrawer);
  $('#markAllRead').addEventListener('click',()=>{$$('.notice-card').forEach(n=>{n.classList.remove('unread');$('.notice-unread',n)?.remove()});updateNotificationBadge();toast('همه اعلان‌ها خوانده‌شده علامت خوردند.')});
  $('#onlyUnread').addEventListener('click',()=>{showUnreadOnly=!showUnreadOnly;$('#onlyUnread').textContent=showUnreadOnly?'نمایش همه اعلان‌ها':'فقط خوانده‌نشده‌ها';$$('.notice-card').forEach(n=>n.style.display=(!showUnreadOnly||n.classList.contains('unread'))?'flex':'none');$$('.notice-group').forEach(g=>{const any=$$('.notice-card',g).some(n=>n.style.display!=='none');g.style.display=any?'':'none'});const any=$$('.notice-card').some(n=>n.style.display!=='none');let empty=$('.empty-notices');if(!any&&!empty){empty=document.createElement('div');empty.className='empty-notices';empty.textContent='اعلان خوانده‌نشده‌ای باقی نمانده است.';$('#noticeList').appendChild(empty)}else if(any&&empty)empty.remove()});
  $$('.notice-card').forEach(n=>n.addEventListener('click',()=>{n.classList.remove('unread');$('.notice-unread',n)?.remove();updateNotificationBadge()}));
  updateNotificationBadge();
  // طراحی و پوسته در design/ نگهداری می‌شود؛ این فایل فقط انتخاب کاربر را می‌فرستد.
  function applyTheme(name,persist=true){
    if(window.AtlasDesign)window.AtlasDesign.apply(name,persist);
  }
  $$('[data-app-theme]:not([disabled])').forEach(option=>option.addEventListener('click',()=>{
    applyTheme(option.dataset.appTheme);
    toast('تم برنامه اعمال شد.');
  }));
  applyTheme(safeRead('atlasShiftAppTheme')||'cloud-glass',false);

  // Custom, locally saved cloud-gradient colors; no remote images or services.
  function defaultCloudBackground(){
    if(window.AtlasDesign)return window.AtlasDesign.cloudDefaults();
    const read=(name,fallback)=>{const value=getComputedStyle(document.documentElement).getPropertyValue(name).trim();return value||fallback;};
    return {
      colors:[read('--cloud-default-1',''),read('--cloud-default-2',''),read('--cloud-default-3','')],
      strength:Number(read('--cloud-default-strength','32'))||32
    };
  }
  function cloudHexToRgb(hex){
    const match=/^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(String(hex||''));
    return match?match.slice(1).map(part=>parseInt(part,16)).join(','):'124,140,255';
  }
  function applyCloudBackground(settings,persist=true){
    const defaults=defaultCloudBackground();
    const source=settings&&typeof settings==='object'?settings:{};
    const sourceColors=Array.isArray(source.colors)?source.colors:[];
    const colors=defaults.colors.map((fallback,index)=>{
      const candidate=String(sourceColors[index]||fallback);
      return /^#[\da-f]{6}$/i.test(candidate)?candidate:fallback;
    });
    const requestedStrength=Number(source.strength);
    const strength=Number.isFinite(requestedStrength)?Math.max(8,Math.min(38,requestedStrength)):defaults.strength;
    colors.forEach((color,index)=>{
      document.documentElement.style.setProperty('--cloud-'+(index+1)+'-rgb',cloudHexToRgb(color));
      const input=$('#cloudColor'+(index+1));
      if(input)input.value=color;
    });
    document.documentElement.style.setProperty('--cloud-opacity',(strength/100).toFixed(2));
    document.documentElement.style.setProperty('--cloud-opacity-soft',(strength*.68/100).toFixed(3));
    document.documentElement.style.setProperty('--cloud-opacity-subtle',(strength*.82/100).toFixed(3));
    const strengthInput=$('#cloudStrength');
    const strengthLabel=$('#cloudStrengthValue');
    if(strengthInput)strengthInput.value=String(strength);
    if(strengthLabel)strengthLabel.textContent=String(strength).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d])+'٪';
    if(persist)safeWrite('atlasShiftCloudBackground',JSON.stringify({colors,strength}));
  }
  let savedCloudBackground=null;
  try{savedCloudBackground=JSON.parse(safeRead('atlasShiftCloudBackground')||'null')}catch(e){}
  applyCloudBackground(savedCloudBackground||defaultCloudBackground(),false);
  window.addEventListener('atlas-shift-ui-settings-restored',()=>{
    applyTheme(safeRead('atlasShiftAppTheme')||'cloud-glass',false);
    let restoredBackground=null;
    try{restoredBackground=JSON.parse(safeRead('atlasShiftCloudBackground')||'null')}catch(e){}
    applyCloudBackground(restoredBackground||defaultCloudBackground(),false);
    applySavedLayout();
  });
  const syncCloudBackground=()=>applyCloudBackground({
    colors:[$('#cloudColor1').value,$('#cloudColor2').value,$('#cloudColor3').value],
    strength:$('#cloudStrength').value
  });
  $$('.cloud-color-input').forEach(input=>input.addEventListener('input',syncCloudBackground));
  $('#cloudStrength').addEventListener('input',syncCloudBackground);
  $('#resetCloudBackground').addEventListener('click',()=>{applyCloudBackground(defaultCloudBackground());toast('پس‌زمینه به رنگ‌های پیش‌فرض برگشت.')});
  const settingsPanel=$('#settingsPanel'),settingsButton=$('#settingsButton');
  const voiceDefaults={enabled:false,input:true,reply:false,confirm:true};
  let voiceSettings=voiceDefaults;
  try{voiceSettings=Object.assign({},voiceDefaults,JSON.parse(localStorage.getItem('atlasShiftVoiceV2')||'{}'));}catch(_){}
  $('#voiceEnabled').checked=!!voiceSettings.enabled;
  $('#voiceInput').checked=voiceSettings.input!==false;
  $('#voiceReply').checked=!!voiceSettings.reply;
  $('#voiceConfirm').checked=voiceSettings.confirm!==false;
  $('#saveVoiceSettings').addEventListener('click',()=>{
    const value={enabled:$('#voiceEnabled').checked,input:$('#voiceInput').checked,reply:$('#voiceReply').checked,confirm:$('#voiceConfirm').checked};
    try{localStorage.setItem('atlasShiftVoiceV2',JSON.stringify(value));}catch(_){}
    const toast=$('#toast');if(toast){toast.textContent='تنظیمات دستیار ذخیره شد.';toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),1800);}
  });
  // شخصی‌سازی عنوان اتاق فرمان و توضیح زیر آن.
  const dashboardTitleInput=$('#dashboardTitleInput'),dashboardSubtitleInput=$('#dashboardSubtitleInput');
  function syncDashboardHeading(){
    const data=window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.getData==='function'?window.ATLAS_MODULES.getData():null;
    const settings=(data&&data.settings)||{};
    if(dashboardTitleInput)dashboardTitleInput.value=settings.dashboardTitle||'';
    if(dashboardSubtitleInput)dashboardSubtitleInput.value=settings.dashboardSubtitle||'';
  }
  async function saveDashboardHeading(patch){
    if(!window.ATLAS_MODULES||typeof window.ATLAS_MODULES.updateSettings!=='function')return;
    await window.ATLAS_MODULES.updateSettings(patch);
    syncDashboardHeading();
    renderRoute(window.location.search.includes('view=')?new URLSearchParams(window.location.search).get('view')||'dashboard':'dashboard');
    const toast=$('#toast');if(toast){toast.textContent='عنوان اتاق فرمان ذخیره شد.';toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),1800);}
  }
  if($('#saveDashboardHeading'))$('#saveDashboardHeading').addEventListener('click',()=>saveDashboardHeading({dashboardTitle:(dashboardTitleInput.value||'').trim(),dashboardSubtitle:(dashboardSubtitleInput.value||'').trim()}));
  if($('#resetDashboardHeading'))$('#resetDashboardHeading').addEventListener('click',()=>saveDashboardHeading({dashboardTitle:'',dashboardSubtitle:''}));
  syncDashboardHeading();
  const phonebookCategory=$('#phonebookOptionCategory'),phonebookValue=$('#phonebookOptionValue'),phonebookList=$('#phonebookOptionList');
  const phonebookOptionLabels={phoneLabel:'عنوان شماره تماس',area:'حوزه',city:'شهر',complex:'مجتمع / محل استقرار',transferCenter:'مرکز انتقال نفت',station:'ایستگاه مخابراتی',building:'ساختمان',unit:'واحد شغلی',position:'سمت سازمانی',supervision:'سرپرستی'};
  if(phonebookCategory){
    phonebookCategory.innerHTML='';
    Object.entries(phonebookOptionLabels).forEach(([value,label])=>{
      const option=document.createElement('option');option.value=value;option.textContent=label;phonebookCategory.appendChild(option);
    });
  }
  function readPhonebookOptionData(){
    // استفاده از ماژول مشترک اگر موجود باشد
    const pbModule=window.AtlasPhonebookOptions;
    if(pbModule&&typeof pbModule.load==='function'){
      return pbModule.load();
    }
    // Fallback: خواندن مستقیم از localStorage
    try{
      const saved=JSON.parse(localStorage.getItem('atlasShiftPhonebookOptionsV1')||'{}');
      return saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{};
    }catch(_){return {};}
  }
  let phonebookOptionData=readPhonebookOptionData();

  // نقشه‌ی فیلدهای دفترچه به کلیدهای مرجع مشترک (برای همگام‌سازی با مدیریت منوها)
  const phonebookRefMap={city:'workplaces',complex:'deploymentLocations',unit:'jobUnits',position:'jobTitles'};
  // توابع کمکی برای خواندن مقادیر مرجع مشترک (مشابه linkedOptions در renderPhonebook)
  function getLinkedOptions(key){
    const api=window.ATLAS_MODULES;
    const data=api&&typeof api.getData==='function'?api.getData():null;
    if(!data)return [];
    const refs=data.references||{};
    const clean=list=>[...new Set((list||[]).map(v=>String(v==null?'':v).trim()).filter(Boolean))];
    if(key==='position') return clean(refs.jobTitles||[]);
    if(key==='city') return clean([...(refs.workplaces||[]),...(refs.places||[])]);
    if(key==='complex') return clean([...(refs.deploymentLocations||[]),...(refs.maneuverLocations||[])]);
    if(key==='unit') return clean(refs.jobUnits||[]);
    if(key==='station') return clean((data.stations||[]).map(st=>st.name||st.title||st.code));
    return [];
  }
  // ترکیب مقادیر محلی و مرجع مشترک (مشابه fieldOptions در renderPhonebook)
  function getCombinedOptions(key){
    const local=Array.isArray(phonebookOptionData[key])?phonebookOptionData[key]:[];
    const linked=getLinkedOptions(key);
    return [...new Set([...local,...linked])].sort((a,b)=>a.localeCompare(b,'fa'));
  }
  const pbTreeType=$('#pbTreeType'),pbTreeParent=$('#pbTreeParent'),pbTreeName=$('#pbTreeName'),pbLocationTreeView=$('#pbLocationTreeView'),pbOrgTreeView=$('#pbOrgTreeView');
  const pbTreeLabels={area:'حوزه',city:'شهر',complex:'مجتمع',transferCenter:'مرکز انتقال نفت',station:'ایستگاه مخابراتی',building:'ساختمان',supervision:'سرپرستی',unit:'واحد',unitHead:'رئیس واحد',position:'سمت سازمانی'};
  const pbTreeParents={area:[],city:['area'],complex:['city'],transferCenter:['city'],station:['city'],building:['complex','transferCenter','station'],supervision:[],unit:['supervision'],unitHead:['unit'],position:['unit']};
  let pbTreeNodes=[];try{const saved=JSON.parse(localStorage.getItem('atlasShiftPhonebookTreeV1')||'[]');if(Array.isArray(saved))pbTreeNodes=saved;}catch(_){}
  // Migrate older records: organization nodes and stricter city -> site hierarchy remain user-editable.
  pbTreeNodes=pbTreeNodes.filter(n=>n&&n.id&&pbTreeLabels[n.type]).map(n=>({...n,parentId:n.parentId||''}));
  function pbTreeSave(){try{localStorage.setItem('atlasShiftPhonebookTreeV1',JSON.stringify(pbTreeNodes));}catch(_){toast('ذخیره ساختار درختی انجام نشد.');}}
  function savePhonebookOptionData(){
    // استفاده از ماژول مشترک اگر موجود باشد
    const pbModule=window.AtlasPhonebookOptions;
    if(pbModule&&typeof pbModule.save==='function'){
      return pbModule.save(phonebookOptionData);
    }
    // Fallback: ذخیره مستقیم در localStorage
    try{
      localStorage.setItem('atlasShiftPhonebookOptionsV1',JSON.stringify(phonebookOptionData));
      document.dispatchEvent(new CustomEvent('atlas-phonebook-options-updated'));
      return true;
    }catch(_){toast('ذخیره فهرست انجام نشد.');return false;}
  }
  function syncPhonebookOptionData(){
    phonebookOptionData=readPhonebookOptionData();
    renderPhonebookOptionList();
  }
  document.addEventListener('atlas-phonebook-options-updated',syncPhonebookOptionData);
  function pbTreeSyncOptions(){
    const types=['area','city','complex','transferCenter','station','building','supervision','unit','unitHead','position'];
    types.forEach(type=>{
      const existing=Array.isArray(phonebookOptionData[type])?phonebookOptionData[type]:[];
      const structural=pbTreeNodes.filter(n=>n.type===type).map(n=>n.name);
      phonebookOptionData[type]=[...new Set([...existing,...structural])].sort((a,b)=>a.localeCompare(b,'fa'));
    });
    savePhonebookOptionData();
    // واحدهای «ساختار سازمانی» همان واحدهای شغلی‌اند و به فهرست مشترک «واحدهای شغلی» هم می‌روند
    // تا در فرم کارمند قابل انتخاب باشند.
    if(window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.addReferenceValue==='function'){
      pbTreeNodes.filter(n=>n.type==='unit').forEach(n=>{if(n.name)window.ATLAS_MODULES.addReferenceValue('jobUnits',n.name);});
    }
  }
  function pbTreeRefresh(){
    const type=pbTreeType.value,allowed=pbTreeParents[type]||[],previous=pbTreeParent.value;
    pbTreeParent.innerHTML='<option value="">'+(allowed.length?'انتخاب والد الزامی است':'بدون والد (ریشه)')+'</option>';
    pbTreeNodes.filter(n=>allowed.includes(n.type)).sort((a,b)=>a.name.localeCompare(b.name,'fa')).forEach(n=>{
      const o=document.createElement('option');o.value=n.id;o.textContent=pbTreeLabels[n.type]+' · '+n.name;pbTreeParent.appendChild(o);
    });
    if([...pbTreeParent.options].some(o=>o.value===previous))pbTreeParent.value=previous;
    const childrenOf=id=>pbTreeNodes.filter(n=>n.parentId===id).sort((a,b)=>a.name.localeCompare(b.name,'fa'));
    const locationTypes=['area','city','complex','transferCenter','station','building'];
    const orgTypes=['supervision','unit','unitHead','position'];
    const renderNode=(node,depth)=>'<div class="atlas-pb-option-row" style="margin-right:'+(depth*14)+'px"><span>↳ '+pbTreeLabels[node.type]+': '+escTree(node.name)+'</span><div style="display:flex;gap:6px"><button class="secondary-btn" type="button" data-pbt-edit="'+escTree(node.id)+'">اصلاح</button><button class="secondary-btn" type="button" data-pbt-delete="'+escTree(node.id)+'">حذف</button></div></div>'+childrenOf(node.id).map(n=>renderNode(n,depth+1)).join('');
    const renderGroup=(view,types)=>{
      if(!view)return;
      view.innerHTML=pbTreeNodes.filter(n=>types.includes(n.type)&&!pbTreeNodes.some(p=>p.id===n.parentId)).sort((a,b)=>a.name.localeCompare(b.name,'fa')).map(n=>renderNode(n,0)).join('')||'<div class="atlas-pb-empty">هنوز موردی تعریف نشده است.</div>';
    };
    renderGroup(pbLocationTreeView,locationTypes);
    renderGroup(pbOrgTreeView,orgTypes);
  }
  function escTree(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  let pbTreeEditingId='';
  const pbTreeAddButton=$('#pbTreeAdd'),pbTreeCancelEdit=$('#pbTreeCancelEdit');
  function pbTreeResetEditor(){
    pbTreeEditingId='';
    pbTreeAddButton.textContent='+ افزودن';
    pbTreeCancelEdit.style.display='none';
    pbTreeName.value='';
    pbTreeRefresh();
  }
  function pbTreeStartEdit(id){
    const node=pbTreeNodes.find(n=>n.id===id);if(!node)return;
    pbTreeEditingId=id;
    pbTreeType.value=node.type;
    pbTreeRefresh();
    pbTreeParent.value=node.parentId||'';
    pbTreeName.value=node.name;
    pbTreeAddButton.textContent='ذخیره اصلاحات';
    pbTreeCancelEdit.style.display='inline-flex';
    pbTreeName.focus();
  }
  pbTreeType.addEventListener('change',pbTreeRefresh);
  pbTreeCancelEdit.addEventListener('click',pbTreeResetEditor);
  pbTreeAddButton.addEventListener('click',()=>{
    const type=pbTreeType.value,name=pbTreeName.value.trim(),parentId=pbTreeParent.value||'',allowed=pbTreeParents[type]||[];
    if(!name){pbTreeName.focus();return;}
    if(allowed.length&&!parentId){toast('برای این مورد، والد مربوط را انتخاب کن.');return;}
    if(!allowed.length&&parentId){toast('این مورد باید در ریشه ساختار باشد.');return;}
    if(parentId&&!pbTreeNodes.some(n=>n.id===parentId&&allowed.includes(n.type))){toast('والد انتخاب‌شده معتبر نیست.');return;}
    if(type==='unitHead'&&pbTreeNodes.some(n=>n.id!==pbTreeEditingId&&n.type==='unitHead'&&n.parentId===parentId)){toast('برای این واحد، رئیس واحد از قبل تعریف شده است.');return;}
    if(pbTreeNodes.some(n=>n.id!==pbTreeEditingId&&n.type===type&&n.name===name&&n.parentId===parentId)){toast('این مورد در همین شاخه از قبل وجود دارد.');return;}
    if(pbTreeEditingId){
      const node=pbTreeNodes.find(n=>n.id===pbTreeEditingId);if(!node){pbTreeResetEditor();return;}
      node.type=type;node.name=name;node.parentId=parentId;
      pbTreeSave();pbTreeSyncOptions();pbTreeResetEditor();toast('مورد و ارتباط بالادست آن اصلاح شد.');
      return;
    }
    pbTreeNodes.push({id:'pbt-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),type,name,parentId});
    pbTreeSave();pbTreeSyncOptions();pbTreeName.value='';pbTreeRefresh();toast('مورد به ساختار مرتبط افزوده شد.');
  });
  [pbLocationTreeView,pbOrgTreeView].forEach(treeView=>treeView.addEventListener('click',async event=>{
    const edit=event.target.closest('[data-pbt-edit]'),del=event.target.closest('[data-pbt-delete]');
    if(edit){pbTreeStartEdit(edit.dataset.pbtEdit);return;}
    if(!del)return;const id=del.dataset.pbtDelete;if(pbTreeNodes.some(n=>n.parentId===id)){toast('ابتدا زیرمجموعه‌های این مورد را حذف یا جابه‌جا کن.');return;}
    if(!(await window.ATLAS_MODULES.confirm({title:'حذف از ساختار مرتبط',message:'این مورد از ساختار مرتبط حذف شود؟',confirmLabel:'حذف',danger:true})))return;pbTreeNodes=pbTreeNodes.filter(n=>n.id!==id);pbTreeSave();pbTreeSyncOptions();pbTreeRefresh();
  }));
  function renderPhonebookOptionList(){
    const key=phonebookCategory.value;
    const values=getCombinedOptions(key);
    const localValues=Array.isArray(phonebookOptionData[key])?phonebookOptionData[key]:[];
    phonebookList.innerHTML=values.length?values.map((value,i)=>{
      const isLocal=localValues.includes(value);
      const sourceBadge=isLocal?'':'<span class="atlas-pb-chip atlas-pb-chip-source" style="font-size:10px;padding:2px 6px;margin-right:8px">مشترک</span>';
      const editBtn=isLocal?'<button class="secondary-btn" type="button" data-pbo-edit="'+i+'">اصلاح</button>':'';
      const delBtn=isLocal?'<button class="secondary-btn" type="button" data-pbo-delete="'+i+'">حذف</button>':'';
      return '<div class="atlas-pb-option-row"><span>'+sourceBadge+escTree(value)+'</span><div style="display:flex;gap:6px">'+editBtn+delBtn+'</div></div>';
    }).join(''):'<div class="atlas-pb-empty">هنوز مقداری ثبت نشده است.</div>';
  }
  phonebookCategory.addEventListener('change',()=>{phonebookValue.value='';renderPhonebookOptionList();});
  $('#phonebookOptionAdd').addEventListener('click',()=>{
    const key=phonebookCategory.value,value=phonebookValue.value.trim();
    if(!value){phonebookValue.focus();return;}
    if(!Array.isArray(phonebookOptionData[key]))phonebookOptionData[key]=[];
    if(!phonebookOptionData[key].includes(value))phonebookOptionData[key].push(value);
    phonebookOptionData[key]=[...new Set(phonebookOptionData[key])].sort((a,b)=>a.localeCompare(b,'fa'));
    phonebookValue.value='';savePhonebookOptionData();
    // همگام‌سازی با مرجع مشترک برای فیلدهای اشتراکی
    const refKey=phonebookRefMap[key];
    if(refKey&&window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.addReferenceValue==='function'){
      window.ATLAS_MODULES.addReferenceValue(refKey,value);
    }
  });
  phonebookList.addEventListener('click',async event=>{
    const edit=event.target.closest('[data-pbo-edit]'),del=event.target.closest('[data-pbo-delete]'),key=phonebookCategory.value;
    const localValues=Array.isArray(phonebookOptionData[key])?phonebookOptionData[key]:[];
    if(edit){
      const i=Number(edit.dataset.pboEdit);
      if(localValues[i]===undefined)return;
      const next=await window.ATLAS_MODULES.prompt({title:'ویرایش مقدار',label:'مقدار جدید',value:localValues[i],confirmLabel:'ذخیره'});
      if(next===null)return;
      const oldValue=localValues[i];
      localValues[i]=next;
      phonebookOptionData[key]=[...new Set(localValues)].sort((a,b)=>a.localeCompare(b,'fa'));
      savePhonebookOptionData();
      // اگر در مرجع مشترک هم هست، آنجا هم آپدیت کن
      const refKey=phonebookRefMap[key];
      if(refKey&&window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.addReferenceValue==='function'){
        const api=window.ATLAS_MODULES;
        const data=api.getData?api.getData():null;
        if(data&&data.references&&Array.isArray(data.references[refKey])){
          const idx=data.references[refKey].indexOf(oldValue);
          if(idx>=0){data.references[refKey][idx]=next;data.references[refKey].sort((a,b)=>a.localeCompare(b,'fa'));await api.saveState?api.saveState():Promise.resolve();}
        }
      }
    }else if(del){
      const i=Number(del.dataset.pboDelete);
      if(localValues[i]===undefined)return;
      if(!(await window.ATLAS_MODULES.confirm({title:'حذف مقدار',message:'این مقدار از فهرست دفترچه تلفن حذف شود؟ (مقادیر مشترک در سایر بخش‌ها باقی می‌مانند)',confirmLabel:'حذف',danger:true})))return;
      const removed=localValues.splice(i,1)[0];
      phonebookOptionData[key]=localValues;
      savePhonebookOptionData();
    }
  });
  pbTreeRefresh();renderPhonebookOptionList();
  settingsButton.addEventListener('click',e=>{e.stopPropagation();const opening=!settingsPanel.classList.contains('open');settingsPanel.classList.toggle('open',opening);settingsPanel.setAttribute('aria-hidden',String(!opening));settingsButton.setAttribute('aria-expanded',String(opening));closeDrawer()});
  document.addEventListener('click',e=>{if(!e.target.closest('#settingsPanel')&&!e.target.closest('#settingsButton')){settingsPanel.classList.remove('open');settingsPanel.setAttribute('aria-hidden','true');settingsButton.setAttribute('aria-expanded','false')}});
  // Persian calendar and range presets for the dashboard's top-level filter bar.
  const faDigits = s => String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
  const rangeNames = {today:'امروز',yesterday:'دیروز',threeDays:'۳ روز اخیر',week:'هفته اخیر',tenDays:'۱۰ روز اخیر',month:'ماه جاری',threeMonths:'۳ ماه اخیر',sixMonths:'۶ ماه اخیر',year:'سال جاری',custom:'بازه دلخواه'};
  let activeRange='today', rangeStart=null, rangeEnd=null, calendarAnchor=new Date();
  const jalaliPartsFormat = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric'});
  const jalaliMonthFormat = new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'long',year:'numeric'});
  const jalaliDateFormat = new Intl.DateTimeFormat('fa-IR-u-ca-persian',{day:'numeric',month:'long',year:'numeric'});
  const dayOnly = date => new Date(date.getFullYear(),date.getMonth(),date.getDate());
  const addDays = (date,n) => { const d=dayOnly(date); d.setDate(d.getDate()+n); return d; };
  const jParts = date => { const p=jalaliPartsFormat.formatToParts(date); const value=t=>Number(p.find(x=>x.type===t)?.value||0); return {year:value('year'),month:value('month'),day:value('day')}; };
  const formatJDate = date => date ? jalaliDateFormat.format(date) : '—';
  const isoDay = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  function jalaliMonthDates(anchor){
    const target=jParts(anchor), found=[];
    for(let offset=-40;offset<=40;offset++){
      const d=addDays(anchor,offset), p=jParts(d);
      if(p.year===target.year&&p.month===target.month)found.push(d);
    }
    return found.sort((a,b)=>a-b);
  }
  function persianYearStart(anchor){
    for(let offset=-220;offset<=220;offset++){
      const d=addDays(anchor,offset), p=jParts(d);
      if(p.month===1&&p.day===1)return d;
    }
    return jalaliMonthDates(anchor)[0]||dayOnly(anchor);
  }
  function publishDashboardRange(){
    window.dispatchEvent(new CustomEvent('atlas-shift-range-changed',{detail:{
      name:activeRange,
      start:rangeStart?isoDay(rangeStart):null,
      end:rangeEnd?isoDay(rangeEnd):null
    }}));
  }
  function updateRangeSummary(){
    const label=$('#selectedRangeLabel');
    $$('.range-chip').forEach(b=>b.classList.toggle('active',b.dataset.rangePreset===activeRange));
    if(rangeStart&&rangeEnd) label.textContent=`${rangeNames[activeRange]||rangeNames.custom} · ${formatJDate(rangeStart)} تا ${formatJDate(rangeEnd)}`;
    else if(rangeStart) label.textContent=`${rangeNames[activeRange]||rangeNames.custom} · از ${formatJDate(rangeStart)} تا …`;
    else label.textContent=rangeNames[activeRange]||rangeNames.custom;
    $('#calendarSelectionDates').textContent=rangeStart?(rangeEnd?`${formatJDate(rangeStart)}
تا
${formatJDate(rangeEnd)}`:`شروع: ${formatJDate(rangeStart)}`):'انتخاب روز شروع';
    $('#calendarSelectionHelp').textContent=!rangeStart?'برای شروع، یک روز را از تقویم انتخاب کن.':!rangeEnd?'حالا روز پایان را انتخاب کن. اگر روزی زودتر از شروع انتخاب شود، ترتیب تاریخ‌ها به‌صورت خودکار اصلاح می‌شود.':'بازه آماده است. با «اعمال بازه» آن را برای نمای داشبورد انتخاب کن.';
    $('#applyCustomRange').disabled=!(rangeStart&&rangeEnd);
  }
  function renderCalendar(){
    $('#calendarMonthLabel').textContent=jalaliMonthFormat.format(calendarAnchor);
    const grid=$('#calendarGrid');grid.innerHTML='';
    const dates=jalaliMonthDates(calendarAnchor);if(!dates.length)return;
    const leading=(dates[0].getDay()+1)%7;
    for(let i=0;i<leading;i++){const blank=document.createElement('span');blank.className='day-empty';grid.appendChild(blank)}
    const todayIso=isoDay(new Date()), startIso=rangeStart?isoDay(rangeStart):'', endIso=rangeEnd?isoDay(rangeEnd):'';
    dates.forEach(date=>{
      const btn=document.createElement('button');btn.type='button';btn.className='calendar-day';btn.textContent=faDigits(jParts(date).day);btn.dataset.date=isoDay(date);btn.setAttribute('aria-label',formatJDate(date));
      const id=isoDay(date);if(id===todayIso)btn.classList.add('today');
      if(startIso&&id===startIso)btn.classList.add('range-start','selected');
      if(endIso&&id===endIso)btn.classList.add('range-end','selected');
      if(rangeStart&&rangeEnd&&date>=rangeStart&&date<=rangeEnd)btn.classList.add('in-range');
      if(id===startIso||id===endIso)btn.setAttribute('aria-pressed','true');else btn.setAttribute('aria-pressed','false');
      btn.addEventListener('click',()=>chooseCalendarDate(date));grid.appendChild(btn);
    });
  }
  function chooseCalendarDate(date){
    const picked=dayOnly(date);
    if(!rangeStart||rangeEnd){rangeStart=picked;rangeEnd=null;activeRange='custom'}
    else if(picked<rangeStart){rangeEnd=rangeStart;rangeStart=picked;activeRange='custom'}
    else {rangeEnd=picked;activeRange='custom'}
    calendarAnchor=picked;updateRangeSummary();renderCalendar();
  }
  function applyRangePreset(name){
    activeRange=name;const today=dayOnly(new Date());let start=today,end=today;
    if(name==='yesterday'){start=addDays(today,-1);end=start}
    else if(name==='threeDays')start=addDays(today,-2);
    else if(name==='week')start=addDays(today,-6);
    else if(name==='tenDays')start=addDays(today,-9);
    else if(name==='month')start=jalaliMonthDates(today)[0]||today;
    else if(name==='threeMonths')start=jalaliMonthDates(addDays(today,-62))[0]||addDays(today,-62);
    else if(name==='sixMonths')start=jalaliMonthDates(addDays(today,-155))[0]||addDays(today,-155);
    else if(name==='year')start=persianYearStart(today);
    else if(name==='custom'){
      $('#calendarPanel').classList.add('open');$('#calendarPanel').setAttribute('aria-hidden','false');$('#calendarToggle').setAttribute('aria-expanded','true');
      calendarAnchor=rangeStart||today;updateRangeSummary();renderCalendar();return;
    }
    rangeStart=dayOnly(start);rangeEnd=dayOnly(end);calendarAnchor=rangeEnd;updateRangeSummary();renderCalendar();publishDashboardRange();
    $('#calendarPanel').classList.remove('open');$('#calendarPanel').setAttribute('aria-hidden','true');$('#calendarToggle').setAttribute('aria-expanded','false');
  }
  const calendarPanel=$('#calendarPanel'), calendarToggle=$('#calendarToggle');
  calendarToggle.addEventListener('click',()=>{const opening=!calendarPanel.classList.contains('open');calendarPanel.classList.toggle('open',opening);calendarPanel.setAttribute('aria-hidden',String(!opening));calendarToggle.setAttribute('aria-expanded',String(opening));if(opening){calendarAnchor=rangeStart||new Date();renderCalendar()}});
  $('#closeCalendar').addEventListener('click',()=>{calendarPanel.classList.remove('open');calendarPanel.setAttribute('aria-hidden','true');calendarToggle.setAttribute('aria-expanded','false')});
  $('#calendarPrev').addEventListener('click',()=>{calendarAnchor=addDays(calendarAnchor,-32);renderCalendar()});
  $('#calendarNext').addEventListener('click',()=>{calendarAnchor=addDays(calendarAnchor,32);renderCalendar()});
  $('#clearCalendarSelection').addEventListener('click',()=>{rangeStart=null;rangeEnd=null;activeRange='custom';updateRangeSummary();renderCalendar();publishDashboardRange()});
  $('#applyCustomRange').addEventListener('click',()=>{if(!rangeStart||!rangeEnd)return;activeRange='custom';updateRangeSummary();publishDashboardRange();calendarPanel.classList.remove('open');calendarPanel.setAttribute('aria-hidden','true');calendarToggle.setAttribute('aria-expanded','false');toast('بازهٔ زمانی دلخواه انتخاب شد.')});
  $$('.range-chip').forEach(button=>button.addEventListener('click',()=>applyRangePreset(button.dataset.rangePreset)));
  rangeStart=dayOnly(new Date());rangeEnd=dayOnly(new Date());updateRangeSummary();renderCalendar();publishDashboardRange();

  // Nine visible shortcut tabs scroll to their corresponding information-only panes.
  let dockFocusTimer;
  $$('[data-target-widget]').forEach(button=>button.addEventListener('click',()=>{
    const target=$(`[data-widget="${button.dataset.targetWidget}"]`);if(!target)return;
    $$('[data-target-widget]').forEach(item=>item.classList.toggle('active',item===button));
    target.scrollIntoView({behavior:'smooth',block:'center'});target.classList.add('dock-focus');
    clearTimeout(dockFocusTimer);dockFocusTimer=setTimeout(()=>target.classList.remove('dock-focus'),1500);
  }));

  function updateClock(){
    const now=new Date();
    const setText=(id,value)=>{const element=$('#'+id);if(element)element.textContent=value};
    try{
      setText('clockText',faDigits(new Intl.DateTimeFormat('fa-IR',{hour:'2-digit',minute:'2-digit',hour12:false}).format(now)));
    }catch(e){
      setText('clockText',faDigits(now.toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})));
    }
    try{
      const parts=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).formatToParts(now);
      const get=type=>parts.find(part=>part.type===type)?.value||'';
      setText('dateText',`${get('weekday')}، ${get('day')} ${get('month')} ${get('year')}`);
      setText('persianDay',get('day'));
      setText('persianMonth',`${get('month')} ${get('year')}`);
      setText('weekDay',get('weekday'));
    }catch(e){
      setText('dateText',faDigits(now.toLocaleDateString('fa-IR')));
    }
  }
  updateClock();setInterval(updateClock,15000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateClock()});
  window.addEventListener('pageshow',updateClock);

  // Single-shell navigation: all menu sections use this same UI. Unbuilt modules show an honest in-theme placeholder.
  const viewInfo = {
    dashboard:{title:'اتاق فرمان <span style="color:var(--tone-4)">عملیات</span>',subtitle:'نمایی یکپارچه از نیروی انسانی، مأموریت‌ها، ناوگان و وضعیت تجهیزات ایمنی',kicker:'مرکز پایش عملیات / LIVE OVERVIEW'},
    employees:{title:'مدیریت <span style="color:var(--tone-1)">کارکنان</span>',subtitle:'پرونده پرسنلی، وضعیت کاری و محل خدمت',kicker:'مدیریت عملیات / کارکنان',icon:'♙',note:'در این بخش، کارت پرسنلی، نوع استخدام، محل سازمانی و محل خدمت فعلی ساخته خواهد شد.'},
    shifts:{title:'برنامه‌ریزی <span style="color:var(--tone-4)">شیفت‌ها</span>',subtitle:'تخصیص کارکنان، روش کاری، ساعت کاری، قالب چرخش و تقویم بازه‌ای',kicker:'مدیریت عملیات / شیفت‌ها',icon:'◷',note:'تخصیص کارکنان بر اساس شهر و ایستگاه، روش‌های کاری و قوانین ساعت کاری، قالب‌های چرخش، و خروجی بازه‌ای هر نفر یا هر ایستگاه.'},
    missions:{title:'مدیریت <span style="color:var(--tone-6)">مأموریت‌ها</span>',subtitle:'مأموریت‌های شهری و بین‌شهری، مسیر، کیلومتر و فعالیت میدانی',kicker:'مدیریت عملیات / مأموریت‌ها',icon:'↗',note:'فرم‌های ثبت مأموریت، مبدأ و مقصد، تاریخ، خودرو، نفرات و گزارش‌های دوره‌ای در همین بخش پیاده‌سازی خواهند شد.'},
    leaves:{title:'مدیریت <span style="color:var(--tone-2)">مرخصی‌ها</span>',subtitle:'برنامه‌ریزی مرخصی و مشاهده وضعیت نیروها',kicker:'مدیریت عملیات / مرخصی‌ها',icon:'◷',note:'ثبت بازه مرخصی، پیوند آن با برنامه شیفت و گزارش مرخصی‌ها در این بخش پیاده‌سازی خواهد شد.'},
    vehicles:{title:'مدیریت <span style="color:var(--tone-5)">خودروها</span>',subtitle:'وضعیت ناوگان، محل استقرار، سرنشینان و سرویس دوره‌ای',kicker:'مدیریت عملیات / خودروها',icon:'▰',note:'کارت خودرو، پلاک‌ها، خرابی‌ها، تجهیزات همراه، کیلومتر و سوابق تعمیرات در همین بخش ساخته خواهد شد.'},
    maintenance:{title:'دفتر سرویس <span style="color:var(--tone-5)">خودروها</span>',subtitle:'سوابق سرویس و تعمیر هر خودرو با تاریخ، کیلومتر و سرویس بعدی',kicker:'مدیریت عملیات / دفتر سرویس',icon:'⚙',note:'هر خودرو سوابق سرویس خودش را دارد؛ سرویس‌ها با تاریخ و کیلومتر ثبت و قابل خروجی‌اند.'},
    faults:{title:'اشکالات <span style="color:var(--tone-7)">و رفع اشکال</span>',subtitle:'ثبت اشکال خودرو، گازسنج و تجهیزات با روند رفع، درصد پیشرفت و اعلان تا بسته‌شدن',kicker:'مدیریت عملیات / اشکالات',icon:'⚠',note:'هر اشکال تا رفع کامل در اعلان‌ها می‌ماند و روند اقدامش ثبت می‌شود.'},
    stations:{title:'ایستگاه‌ها و <span style="color:var(--tone-1)">مراکز</span>',subtitle:'نوع محل، محل مکان، جایگاه روی خطوط انتقال، مخازن، تجهیزات دوار و وضعیت عملیاتی',kicker:'مدیریت عملیات / ایستگاه‌ها و مراکز',icon:'⌘',note:'افزودن و حذف ایستگاه و مرکز، تعیین جایگاه روی نقشه و مشاهدهٔ اطلاعات هر مکان. مدیریت مکان‌ها در تنظیمات است.'},
    gasmeters:{title:'مدیریت <span style="color:var(--tone-7)">گازسنج‌ها</span>',subtitle:'وضعیت تجهیزات، گازهای قابل‌اندازه‌گیری و سررسید کالیبراسیون',kicker:'مدیریت عملیات / تجهیزات',icon:'◉',note:'ثبت کد و سریال، نوع گاز، محل استقرار، وضعیت دستگاه و محاسبه سررسید کالیبراسیون در این بخش پیاده‌سازی خواهد شد.'},
    programs:{title:'برنامه‌ها و <span style="color:var(--tone-6)">اهداف</span>',subtitle:'اهداف، برنامه‌های فعالیت، مانور، روتین و دوره‌های آموزشی با مراحل و درصد پیشرفت',kicker:'مدیریت عملیات / برنامه‌ها',icon:'◎',note:'هر برنامه از چند مرحله تشکیل می‌شود و درصد پیشرفت از نسبت مراحل انجام‌شده به کل مراحل محاسبه می‌شود.'},
    notes:{title:'یادداشت‌ها و <span style="color:var(--tone-3)">پیگیری‌ها</span>',subtitle:'یادداشت‌های کاری و نکات پیگیری عملیات',kicker:'مدیریت عملیات / یادداشت‌ها',icon:'▤',note:'یادداشت‌های قابل ویرایش و حذف، تاریخ و ارجاع مرتبط در این بخش ساخته خواهد شد.'},
    reports:{title:'گزارش‌ها و <span style="color:var(--tone-2)">آمار</span>',subtitle:'گزارش‌های روزانه و دوره‌ای بر اساس تاریخ، شهر و نوع فعالیت',kicker:'مدیریت عملیات / گزارشات',icon:'▥',note:'فیلتر تاریخ شمسی، شمارش مأموریت‌ها و گزارش‌های قابل چاپ و خروجی در این بخش پیاده‌سازی خواهد شد.'},
    settings:{title:'تنظیمات <span style="color:var(--tone-3)">برنامه</span>',subtitle:'ظاهر، چیدمان پنجره‌ها، مدیریت مکان‌ها و فهرست‌های کشویی',kicker:'فضای کاری / تنظیمات',icon:'⚙',note:'مدیریت مکان‌ها (افزودن، تغییر نام و حذف هر مکان زیرمجموعهٔ نوع محل)، فهرست‌های کشویی، فیلدهای سفارشی و پشتیبان‌گیری.'},
    phonebook:{title:'دفترچه <span style="color:var(--tone-1)">تلفن سازمانی</span>',subtitle:'حوزه، شهر، مجتمع، واحد، سمت، اشخاص و شماره‌های تماس',kicker:'مدیریت عملیات / دفترچه تلفن',icon:'☎',note:'دفترچه تلفن محلی با جست‌وجو، فیلتر، ثبت و ویرایش اطلاعات.'}
  };

  const PHONEBOOK_KEY='atlasShiftPhonebookV2';
  const PHONEBOOK_OPTIONS_KEY='atlasShiftPhonebookOptionsV1';
  const PHONEBOOK_OPTION_FIELDS={
    area:'حوزه',city:'شهر',complex:'مجتمع',transferCenter:'مرکز انتقال نفت',
    station:'نام ایستگاه',building:'ساختمان',unit:'واحد',position:'سمت سازمانی',supervision:'سرپرستی',phoneLabel:'عنوان شماره تماس'
  };
  const PHONEBOOK_DEFAULT_OPTIONS={
    area:[],city:[],complex:[],transferCenter:[],station:[],building:[],unit:[],position:[],supervision:['مدیریت','معاونت فنی','معاونت عملیات','معاونت مخابرات'],
    phoneLabel:['تلفن دفتر','تلفن همراه','تلفن منشی','فکس','سایر']
  };
  function phonebookOptionsLoad(){
    // استفاده از ماژول مشترک اگر موجود باشد، در غیر این صورت fallback به localStorage مستقیم
    const pbModule=window.AtlasPhonebookOptions;
    if(pbModule&&typeof pbModule.load==='function'){
      return pbModule.load();
    }
    // Fallback: خواندن مستقیم از localStorage
    try{
      const saved=JSON.parse(localStorage.getItem(PHONEBOOK_OPTIONS_KEY)||'{}');
      const result={};
      Object.keys(PHONEBOOK_OPTION_FIELDS).forEach(key=>{
        const incoming=Array.isArray(saved[key])?saved[key]:PHONEBOOK_DEFAULT_OPTIONS[key];
        result[key]=[...new Set(incoming.map(v=>String(v).trim()).filter(Boolean))];
      });
      return result;
    }catch(_){return JSON.parse(JSON.stringify(PHONEBOOK_DEFAULT_OPTIONS));}
  }
  function phonebookOptionsSave(options){
    // استفاده از ماژول مشترک اگر موجود باشد، در غیر این صورت fallback به localStorage مستقیم
    const pbModule=window.AtlasPhonebookOptions;
    if(pbModule&&typeof pbModule.save==='function'){
      return pbModule.save(options);
    }
    // Fallback: ذخیره مستقیم در localStorage
    try{
      const stored=JSON.parse(localStorage.getItem(PHONEBOOK_OPTIONS_KEY)||'{}');
      const current=stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{};
      localStorage.setItem(PHONEBOOK_OPTIONS_KEY,JSON.stringify({...current,...options}));
      document.dispatchEvent(new CustomEvent('atlas-phonebook-options-updated'));
      return true;
    }catch(_){toast('ذخیره فهرست انجام نشد؛ فضای ذخیره‌سازی مرورگر را بررسی کنید.');return false;}
  }
  // عنوان شماره‌ها: «تلفن اصلی» قدیمی به «تلفن دفتر» یا «تلفن همراه» تبدیل می‌شود
  // تا نوع هر شماره از روی عنوانش هم مشخص باشد.
  const PHONEBOOK_GENERIC_LABELS=['تلفن اصلی','تلفن','شماره','شماره تماس','اصلی','تلفن ثابت','تلفن همراه'];
  function phonebookPhoneLabel(kind,label){
    const raw=String(label||'').trim();
    if(kind!=='office')return 'تلفن همراه';
    if(!raw||PHONEBOOK_GENERIC_LABELS.includes(raw))return 'تلفن دفتر';
    return raw;
  }
  function phonebookNormalize(value){
    const x=value&&typeof value==='object'?value:{};
    const phoneNumbers=Array.isArray(x.phoneNumbers)?x.phoneNumbers.map(p=>{
      const kind=p&&p.kind==='office'?'office':'mobile';
      return {kind,label:phonebookPhoneLabel(kind,p&&p.label),prefix:String(p&&p.prefix||''),value:String(p&&(p.value||p.number)||''),secretary:String(p&&p.secretary||'')};
    }).filter(p=>p.value):[];
    if(!phoneNumbers.length){
      const oldMobile=String(x.mobile||x.mobileNumber||'').trim();
      if(oldMobile)phoneNumbers.push({kind:'mobile',label:'تلفن همراه',value:oldMobile});
      const oldOffice=String(x.officePhone||x.office||'').trim();
      if(oldOffice)phoneNumbers.push({kind:'office',label:'تلفن دفتر',value:oldOffice});
      const oldNumbers=Array.isArray(x.numbers)?x.numbers.map(n=>Array.isArray(n)?{label:String(n[0]||'سایر'),value:String(n[1]||'')}:{label:String(n&&n.type||'سایر'),value:String(n&&(n.value||n.number)||'')}):[];
      oldNumbers.filter(p=>p.value).forEach(p=>phoneNumbers.push({kind:'office',label:p.label,value:p.value}));
      if(!oldNumbers.length&&x.phones)phoneNumbers.push({kind:'office',label:'سایر',value:String(x.phones)});
    }
    const normalized = {name:String(x.name||x.person||x.fullName||''),phoneNumbers,extension:String(x.extension||x.shortNumber||x.fourDigitNumber||''),area:String(x.area||x.region||''),city:String(x.city||''),complex:String(x.complex||x.site||''),transferCenter:String(x.transferCenter||x.oilTransferCenter||''),station:String(x.station||''),building:String(x.building||''),unit:String(x.unit||''),position:String(x.position||x.jobTitle||''),supervision:String(x.supervision||x.management||''),numbers:[]};
    // پیوند با کارمند و وضعیت «در انتظار تکمیل» باید در همهٔ بازخوانی‌ها حفظ شود.
    normalized.personnelId=String(x.personnelId||'');
    normalized.nationalId=String(x.nationalId||'');
    normalized.sourceEmployeeId=String(x.sourceEmployeeId||'');
    normalized.origin=String(x.origin||'');
    normalized.pending=!!x.pending;
    return normalized;
  }
  function phonebookLoad(){
    try{
      const current=localStorage.getItem(PHONEBOOK_KEY);
      if(current!==null){const data=JSON.parse(current);return Array.isArray(data)?data.map(phonebookNormalize):[];}
      for(const key of ['atlas-shift-phonebook','atlasShiftPhonebookV1']){
        const raw=localStorage.getItem(key);if(raw===null)continue;
        const data=JSON.parse(raw);if(Array.isArray(data)){const migrated=data.map(phonebookNormalize);localStorage.setItem(PHONEBOOK_KEY,JSON.stringify(migrated));return migrated;}
      }
    }catch(_){}
    return [];
  }
  // پاپ‌آپ ثبت/ویرایش مخاطب در سطح صفحه ساخته می‌شود تا با رندر دوبارهٔ بخش از بین نرود.
  let phonebookModalView=null;
  function closePhonebookModal(){
    if(!phonebookModalView)return;
    try{phonebookModalView();}catch(_){}
    phonebookModalView=null;
  }
  function renderPhonebook(section){
    let contacts=phonebookLoad(),editIndex=-1,options=phonebookOptionsLoad(),syncPhonebookOptions=null;
    const escPb=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const fields=[
      ['name','نام و نام خانوادگی','text',true,false],
      ['personnelId','شمارهٔ پرسنلی (برای لینک با کارمند)','text',false,false],
      ['nationalId','کد ملی (برای لینک با کارمند)','text',false,false],
      ['extension','شماره داخلی چهاررقمی','tel',false,false],
      ['area','حوزه','text',false,true],['city','شهر','text',false,true],
      ['complex','مجتمع','text',false,true],['transferCenter','نام مرکز انتقال نفت','text',false,true],
      ['station','نام ایستگاه','text',false,true],['building','ساختمان','text',false,true],
      ['unit','واحد','text',false,true],['position','سمت سازمانی','text',false,true],['supervision','سرپرستی','text',false,true]
    ];
    function fieldMarkup(field){
      const [key,label,type,required,dropdown]=field;
      // نام کادرها عمداً «آدرس‌مانند» نیست (city/area/building/...): کروم روی همین نام‌ها
      // پاپ‌آپ «Manage addresses» را باز می‌کند و مقدار خیابان را داخل «واحد» می‌نویسد.
      const input='<input id="atlasPb_'+key+'" name="atlasPb_'+key+'" type="'+type+'" '+(required?'required ':'')+NO_AUTOFILL+' placeholder="'+label+'">';
      return '<div class="atlas-pb-field"><label for="atlasPb_'+key+'">'+label+'</label>'+(dropdown?
        '<div class="atlas-pb-combo">'+input+'<button type="button" class="atlas-pb-add-option" data-pb-add-option="'+key+'" title="افزودن مقدار تایپ‌شده به فهرست" aria-label="افزودن '+label+' به فهرست">+</button></div><datalist id="atlasPbList_'+key+'"></datalist>':
        input)+'</div>';
    }
    const formMarkup='<form class="atlas-pb-form" id="atlasPbForm" autocomplete="off" data-form-type="other" data-lpignore="true">'+fields.map(fieldMarkup).join('')+'<div class="atlas-pb-phone-editor"><div class="atlas-pb-phone-head"><strong>شماره‌های تماس</strong><button type="button" class="secondary-btn" id="atlasPbAddPhone">+ افزودن شماره</button></div><div id="atlasPbPhoneRows"></div></div><p class="atlas-pb-form-error" id="atlasPbFormError" role="alert" hidden></p><div class="atlas-pb-actions"><button class="primary-btn" type="submit">ذخیره اطلاعات</button><button class="secondary-btn" type="button" id="atlasPbCancel">انصراف</button></div></form>';
        section.innerHTML='<div class="module-root"><header class="module-page-head"><div><h2>دفترچه تلفن سازمانی</h2><p>حوزه ← شهر ← مجتمع ← مرکز انتقال نفت ← ایستگاه ← ساختمان ← واحد ← سمت ← شخص</p></div><div class="module-page-actions"><button type="button" class="secondary-btn module-backup-btn" data-module-action="backup-section" data-view="phonebook" title="پشتیبان‌گیری فقط از دفترچه تلفن"><span class="module-backup-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg></span> پشتیبان‌گیری این بخش</button></div></header><section class="module-list-panel"><div class="module-list-head"><div><h3>جست‌وجو و فیلتر</h3><p>فهرست‌ها از تنظیمات دفترچه تلفن مدیریت می‌شوند.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="primary-btn" id="atlasPbNew">+ ثبت شخص</button></div></div><div class="atlas-pb-toolbar module-list-tools"><div class="list-search-row"><span class="list-search-icon" aria-hidden="true">⌕</span><input id="atlasPbSearch" type="search" placeholder="جست‌وجوی نام، شماره یا مشخصات" aria-label="جست‌وجو در دفترچه تلفن"></div><div class="list-filter-row" role="group" aria-label="فیلترها"><label class="list-chip list-chip-filter"><span class="list-chip-label">شهر</span><select id="atlasPbCityFilter"><option value="">همه</option></select></label><label class="list-chip list-chip-filter"><span class="list-chip-label">مجتمع</span><select id="atlasPbSiteFilter"><option value="">همه</option></select></label><label class="list-chip list-chip-filter"><span class="list-chip-label">ایستگاه</span><select id="atlasPbStationFilter"><option value="">همه</option></select></label></div></div><div class="atlas-pb-results" id="atlasPbResults"></div></section></div>';
    // پنجرهٔ ثبت/ویرایش مخاطب: پاپ‌آپ روی کل صفحه، مستقل از رندر بخش
    closePhonebookModal();
    const modal=document.createElement('div');
    modal.className='atlas-modal-backdrop atlas-pb-modal';
    modal.hidden=true;
    modal.innerHTML='<div class="atlas-modal" role="dialog" aria-modal="true" aria-labelledby="atlasPbModalTitle">'+
      '<div class="atlas-modal-head"><div><h3 id="atlasPbModalTitle">ثبت شخص جدید</h3><p>اطلاعات تماس و جایگاه سازمانی این شخص را کامل کن.</p></div>'+
      '<button type="button" class="atlas-modal-close" data-pb-modal-close aria-label="بستن پنجره">×</button></div>'+
      '<div class="atlas-modal-body">'+formMarkup+'</div></div>';
    document.body.appendChild(modal);
    const fieldEl=key=>modal.querySelector('#atlasPb_'+key);
    const modalTitle=modal.querySelector('#atlasPbModalTitle');
    function openForm(title,submitLabel){
      modalTitle.textContent=title||'ثبت شخص جدید';
      const submit=modal.querySelector('#atlasPbForm [type=submit]');
      if(submit)submit.textContent=submitLabel||'ذخیره اطلاعات';
      modal.hidden=false;
      document.body.classList.add('atlas-pb-modal-open');
      // فوکوس خودکار روی کادر «نام» همان لحظه پاپ‌آپ پیشنهاد آدرس مرورگر را باز می‌کرد؛
      // به‌جای آن خود پنجره فوکوس می‌گیرد تا کاربر خودش کادر مورد نظر را انتخاب کند.
      const dialog=modal.querySelector('.atlas-modal');
      if(dialog){dialog.setAttribute('tabindex','-1');dialog.focus({preventScroll:true});}
    }
    function closeForm(){
      modal.hidden=true;
      document.body.classList.remove('atlas-pb-modal-open');
    }
    const onModalKey=event=>{
      if(modal.hidden||event.key!=='Escape')return;
      event.preventDefault();
      event.stopPropagation();
      reset();
    };
    document.addEventListener('keydown',onModalKey,true);
    modal.addEventListener('click',event=>{if(event.target===modal)reset();});
    modal.querySelector('[data-pb-modal-close]').addEventListener('click',()=>reset());
    phonebookModalView=()=>{
      document.removeEventListener('keydown',onModalKey,true);
      if(syncPhonebookOptions)document.removeEventListener('atlas-phonebook-options-updated',syncPhonebookOptions);
      document.body.classList.remove('atlas-pb-modal-open');
      modal.remove();
    };

    const form=modal.querySelector('#atlasPbForm'),search=section.querySelector('#atlasPbSearch');
    const cityFilter=section.querySelector('#atlasPbCityFilter'),siteFilter=section.querySelector('#atlasPbSiteFilter'),stationFilter=section.querySelector('#atlasPbStationFilter');
    fields.filter(f=>f[4]).forEach(([key])=>{const input=form.querySelector('#atlasPb_'+key);input.setAttribute('list','atlasPbList_'+key);});
    const phoneRows=form.querySelector('#atlasPbPhoneRows');
    const formError=form.querySelector('#atlasPbFormError');
    const showFormError=message=>{if(!formError)return false;formError.textContent=String(message||'');formError.hidden=!message;return !!message;};
    const clearFormError=()=>showFormError('');
    function renderPhoneRows(items=[]){
      phoneRows.innerHTML='';
      const rows=items.length?items:[{kind:'mobile',label:'تلفن همراه',prefix:'',value:'',secretary:''}];
      const labelOptions=[...new Set([...(options.phoneLabel||PHONEBOOK_DEFAULT_OPTIONS.phoneLabel),'تلفن منشی'].filter(Boolean))].filter(v=>!PHONEBOOK_GENERIC_LABELS.includes(v));
      rows.forEach((item,index)=>{
        const row=document.createElement('div');row.className='atlas-pb-phone-row';
        const kind=document.createElement('select');kind.setAttribute('aria-label','نوع شماره تماس');
        [['mobile','موبایل'],['office','تلفن دفتر']].forEach(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;kind.appendChild(o)});kind.value=item.kind==='office'?'office':'mobile';
        const label=document.createElement('select');label.setAttribute('aria-label','عنوان شماره تماس');
        const labels=[...new Set(['تلفن همراه','تلفن دفتر',...labelOptions,String(item.label||'')].filter(Boolean))];
        labels.forEach(v=>{const o=document.createElement('option');o.value=v;o.textContent=v;label.appendChild(o)});
        label.value=phonebookPhoneLabel(item.kind==='office'?'office':'mobile',item.label);

        const prefix=document.createElement('input');
        prefix.type='tel';prefix.className='atlas-pb-prefix';prefix.dir='ltr';
        prefix.setAttribute('autocomplete','new-password');
        prefix.setAttribute('inputmode','numeric');
        prefix.setAttribute('spellcheck','false');
        prefix.setAttribute('data-form-type','other');
        prefix.placeholder='پیش‌شماره';prefix.value=item.prefix||'';prefix.setAttribute('aria-label','پیش‌شمارهٔ تلفن');

        const value=document.createElement('input');
        value.type='tel';value.setAttribute('autocomplete','new-password');value.setAttribute('inputmode','tel');
        value.setAttribute('spellcheck','false');value.setAttribute('data-form-type','other');
        value.placeholder='شماره تماس';value.value=item.value||'';value.setAttribute('aria-label','شماره تماس');

        const secretary=document.createElement('input');
        secretary.type='text';secretary.className='atlas-pb-secretary';
        secretary.setAttribute('autocomplete','new-password');
        secretary.setAttribute('spellcheck','false');
        secretary.setAttribute('data-form-type','other');
        secretary.placeholder='نام منشی';secretary.value=item.secretary||'';secretary.setAttribute('aria-label','نام منشی');

        const numbers=document.createElement('div');numbers.className='atlas-pb-phone-inputs';
        numbers.append(prefix,value,secretary);

        const applyVisibility=()=>{
          const isOffice=kind.value==='office';
          label.disabled=!isOffice;
          if(!isOffice)label.value='تلفن همراه';
          else if(!label.value||PHONEBOOK_GENERIC_LABELS.includes(label.value))label.value='تلفن دفتر';
          prefix.hidden=!isOffice;
          secretary.hidden=!(isOffice&&/منشی/.test(label.value||''));
        };
        kind.addEventListener('change',applyVisibility);
        label.addEventListener('change',applyVisibility);

        const remove=document.createElement('button');remove.type='button';remove.className='secondary-btn';remove.textContent='حذف';remove.setAttribute('aria-label','حذف شماره تماس '+(index+1));
        remove.addEventListener('click',()=>{
          if(row.querySelector('.atlas-pb-delete-question'))return;
          const question=document.createElement('span');question.className='atlas-pb-delete-question';question.textContent='از حذف این شماره مطمئن هستید؟';
          const confirmDelete=document.createElement('button');confirmDelete.type='button';confirmDelete.className='secondary-btn atlas-pb-delete-confirm';confirmDelete.textContent='بله، حذف شود';
          const cancelDelete=document.createElement('button');cancelDelete.type='button';cancelDelete.className='secondary-btn atlas-pb-delete-cancel';cancelDelete.textContent='خیر، انصراف';
          confirmDelete.addEventListener('click',()=>{row.remove();if(!phoneRows.children.length)renderPhoneRows([])});
          cancelDelete.addEventListener('click',()=>{question.remove();confirmDelete.remove();cancelDelete.remove();remove.hidden=false;});
          remove.hidden=true;row.append(question,confirmDelete,cancelDelete);
        });
        row.append(kind,label,numbers,remove);phoneRows.appendChild(row);
        applyVisibility();
      });
    }
    function readPhoneRows(){
      return [...phoneRows.querySelectorAll('.atlas-pb-phone-row')].map(row=>{
        const inputs=row.querySelectorAll('.atlas-pb-phone-inputs input');
        const kind=row.children[0].value==='office'?'office':'mobile';
        return {
          kind,
          label:phonebookPhoneLabel(kind,row.children[1].value),
          prefix:kind==='office'?String(inputs[0]&&inputs[0].value||'').trim():'',
          value:String(inputs[1]&&inputs[1].value||'').trim(),
          secretary:kind==='office'?String(inputs[2]&&inputs[2].value||'').trim():''
        };
      }).filter(p=>p.value);
    }
    ['position','city','station','complex','unit'].forEach(key=>{
      const input=section.querySelector('#atlasPb_'+key);
      if(input)input.addEventListener('focus',fillDatalists);
    });
    form.querySelector('#atlasPbAddPhone').addEventListener('click',()=>{const current=readPhoneRows();current.push({kind:'mobile',label:'تلفن همراه',value:''});renderPhoneRows(current);phoneRows.lastElementChild?.querySelector('input')?.focus();});
    function normalizePhoneForCheck(value){
      let v=String(value||'').trim().replace(/[\s().\-\/]+/g,'');
      v=v.replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
      if(v.startsWith('+'))v='+'+v.slice(1).replace(/\D/g,'');else v=v.replace(/\D/g,'');
      if(v.startsWith('0098'))v='0'+v.slice(4);
      else if(v.startsWith('+98'))v='0'+v.slice(3);
      else if(v.startsWith('98')&&v.length>=12)v='0'+v.slice(2);
      return v;
    }
    function duplicatePhoneInContacts(value,skipIndex=-1){
      const candidate=normalizePhoneForCheck(value);if(!candidate)return null;
      for(let ci=0;ci<contacts.length;ci++){
        if(ci===skipIndex)continue;
        const c=contacts[ci];
        for(const p of (c.phoneNumbers||[])){
          if(normalizePhoneForCheck(phoneFull(p))===candidate)return {contact:c,phone:p,index:ci};
        }
        if(normalizePhoneForCheck(c.extension)===candidate)return {contact:c,phone:{value:c.extension,label:'شماره داخلی چهاررقمی'},index:ci};
      }
      return null;
    }
    function phoneFull(p){return String((p&&p.prefix?p.prefix:'')+''+(p&&p.value?p.value:''));}
    function duplicatePhoneInForm(){
      const rows=readPhoneRows(),seen=new Set();
      for(const p of rows){
        const key=normalizePhoneForCheck(phoneFull(p));if(!key)continue;
        if(seen.has(key))return {value:p.value,insideForm:true};
        seen.add(key);
        const existing=duplicatePhoneInContacts(phoneFull(p),editIndex);
        if(existing)return {value:phoneFull(p),contact:existing.contact,insideForm:false};
      }
      const ext=normalizePhoneForCheck(fieldEl('extension').value);
      if(ext){
        if(seen.has(ext))return {value:fieldEl('extension').value,insideForm:true};
        const existing=duplicatePhoneInContacts(fieldEl('extension').value,editIndex);
        if(existing)return {value:fieldEl('extension').value,contact:existing.contact,insideForm:false};
      }
      return null;
    }
    function persist(){try{localStorage.setItem(PHONEBOOK_KEY,JSON.stringify(contacts));return true;}catch(_){showFormError('ذخیره‌سازی انجام نشد؛ فضای ذخیره‌سازی مرورگر را بررسی کن. اطلاعات فرم پاک نمی‌شود.');return false;}}
    // گزینه‌های پیوندخورده: سمت از کارکنان، شهر از محل‌ها و ایستگاه از ایستگاه‌های ثبت‌شده می‌آید
    // تا هر چه در منوهای مرتبط ساخته شود، همین‌جا هم قابل انتخاب باشد.
    function linkedOptions(key){
      const api=window.ATLAS_MODULES;
      const data=api&&typeof api.getData==='function'?api.getData():null;
      if(!data)return [];
      const refs=data.references||{};
      const clean=list=>[...new Set((list||[]).map(v=>String(v==null?'':v).trim()).filter(Boolean))];
      if(key==='position'){
        return clean([...(refs.jobTitles||[]),...(data.employees||[]).map(e=>e.jobTitle)]);
      }
      if(key==='city'){
        return clean([...(refs.workplaces||[]),...(refs.places||[])]);
      }
      if(key==='station'){
        return clean((data.stations||[]).map(st=>st.name||st.title||st.code));
      }
      if(key==='complex'){
        return clean([...(refs.deploymentLocations||[]),...(refs.maneuverLocations||[])]);
      }
      if(key==='unit'){
        // «واحد» واحد شغلی است؛ گزینه‌هایش از فهرست واحدهای شغلی و واحدهای ثبت‌شدهٔ کارکنان می‌آید.
        return clean([...(refs.jobUnits||[]),...(data.employees||[]).map(e=>e.unit)]);
      }
      return [];
    }
    function fieldOptions(key){
      return [...new Set([...(options[key]||[]),...linkedOptions(key)])].sort((a,b)=>a.localeCompare(b,'fa'));
    }
    function fillDatalists(){
      fields.filter(f=>f[4]).forEach(([key])=>{
        const list=form.querySelector('#atlasPbList_'+key);if(!list)return;
        list.innerHTML=fieldOptions(key).map(value=>'<option value="'+escPb(value)+'"></option>').join('');
      });
    }
    syncPhonebookOptions=()=>{
      options=phonebookOptionsLoad();
      fillDatalists();
    };
    document.addEventListener('atlas-phonebook-options-updated',syncPhonebookOptions);
    function refillFilters(){
      [[cityFilter,'city','همه شهرها'],[siteFilter,'complex','همه مجتمع‌ها'],[stationFilter,'station','همه ایستگاه‌ها']].forEach(([el,key,label])=>{
        const previous=el.value;el.innerHTML='';const first=document.createElement('option');first.value='';first.textContent=label;el.appendChild(first);
        [...new Set(contacts.map(c=>c[key].trim()).filter(Boolean))].sort().forEach(v=>{const o=document.createElement('option');o.value=v;o.textContent=v;el.appendChild(o);});
        if([...el.options].some(o=>o.value===previous))el.value=previous;
      });
    }
    function draw(){
      const q=search.value.trim().toLocaleLowerCase();
      const found=contacts.map((c,i)=>({c,i})).filter(({c})=>{
        const hay=[c.name,c.extension,c.position,c.supervision,c.area,c.city,c.complex,c.transferCenter,c.station,c.building,c.unit,...c.phoneNumbers.map(p=>[p.kind==='office'?'تلفن دفتر':'موبایل',p.label,p.prefix||'',p.value,p.secretary||''].join(' '))].join(' ').toLocaleLowerCase();
        return(!q||hay.includes(q))&&(!cityFilter.value||c.city===cityFilter.value)&&(!siteFilter.value||c.complex===siteFilter.value)&&(!stationFilter.value||c.station===stationFilter.value);
      });
      found.sort((a,b)=>String(a.c.name||'').localeCompare(String(b.c.name||''),'fa',{numeric:true,sensitivity:'base'}));
      // پیوند مخاطب با بخش‌های دیگر: کارمند، ایستگاه، مسئولیت ایستگاه، گازسنج، مأموریت، مرخصی و پیگیری‌ها
      const crossLinks=c=>{
        const api=window.ATLAS_MODULES;
        const data=api&&typeof api.getData==='function'?api.getData():null;
        if(!data)return [];
        const norm=v=>String(v==null?'':v).replace(/\s+/g,' ').trim();
        const digits=v=>String(v==null?'':v).replace(/\D/g,'');
        const name=norm(c.name);
        const phones=(c.phoneNumbers||[]).map(p=>digits(p.value)).filter(Boolean);
        const employees=data.employees||[];
        const emp=(c.sourceEmployeeId?employees.find(e=>String(e.id)===String(c.sourceEmployeeId)):null)||
          (norm(c.personnelId)?employees.find(e=>norm(e.personnelId)&&norm(e.personnelId)===norm(c.personnelId)):null)||
          (norm(c.nationalId)?employees.find(e=>norm(e.nationalId)&&norm(e.nationalId)===norm(c.nationalId)):null)||
          (name?employees.find(e=>norm((e.firstName||'')+' '+(e.lastName||''))===name):null)||
          employees.find(e=>digits(e.mobile)&&phones.includes(digits(e.mobile)));
        const out=[];
        if(emp)out.push({tone:'ok',label:'کارمند',value:[emp.jobTitle,emp.workplace,emp.status].filter(Boolean).join(' · '),href:'./index.html?view=employees'});
        const stations=data.stations||[];
        const station=stations.find(s=>norm(s.name)&&(norm(s.name)===norm(c.station)||norm(s.name)===norm(c.transferCenter)||norm(s.name)===norm(c.complex)));
        if(station)out.push({tone:'info',label:'ایستگاه',value:[station.placeType,station.city,station.status].filter(Boolean).join(' · '),href:'./index.html?view=stations'});
        const inCharge=name?stations.filter(s=>norm(s.personInCharge)===name):[];
        if(inCharge.length)out.push({tone:'warn',label:'مسئول ایستگاه',value:inCharge.map(s=>s.name).slice(0,2).join('، ')+(inCharge.length>2?' و '+(inCharge.length-2)+' مورد دیگر':''),href:'./index.html?view=stations'});
        if(station&&norm(station.personInCharge)&&norm(station.personInCharge)!==name)out.push({tone:'info',label:'رئیس ایستگاه',value:norm(station.personInCharge),href:'./index.html?view=stations'});
        if(emp){
          const gas=(data.gasmeters||[]).filter(g=>g.responsibleId&&String(g.responsibleId)===String(emp.id));
          if(gas.length)out.push({tone:'special',label:'گازسنج',value:gas.length+' دستگاه',href:'./index.html?view=gasmeters'});
          const missions=(data.missions||[]).filter(m=>Array.isArray(m.crewIds)&&m.crewIds.map(String).includes(String(emp.id))&&['در جریان','برنامه‌ریزی‌شده'].includes(m.status));
          if(missions.length)out.push({tone:'info',label:'مأموریت',value:missions.length+' مورد فعال',href:'./index.html?view=missions'});
          const leaves=(data.leaves||[]).filter(l=>String(l.employeeId)===String(emp.id)&&['در انتظار بررسی','تأییدشده'].includes(l.status));
          if(leaves.length)out.push({tone:'warn',label:'مرخصی',value:leaves[0].leaveType+' · '+leaves[0].status,href:'./index.html?view=leaves'});
          const notes=(data.notes||[]).filter(n=>n.responsibleId&&String(n.responsibleId)===String(emp.id)&&!['تکمیل‌شده','لغوشده'].includes(n.status));
          if(notes.length)out.push({tone:'special',label:'پیگیری',value:notes.length+' مورد باز',href:'./index.html?view=notes'});
        }
        return out;
      };
      const renderCard=({c,i})=>{
        const office=c.phoneNumbers.filter(p=>p.kind==='office');
        const mobile=c.phoneNumbers.filter(p=>p.kind!=='office');
        const ext=String(c.extension||'').trim();
        const chip=(tone,label,value,opts)=>{
          const o=opts||{};
          const body='<span class="atlas-pb-chip-label">'+escPb(label)+'</span><b class="atlas-pb-chip-value'+(o.valueClass?' '+o.valueClass:'')+'"'+(o.ltr?' dir="ltr"':'')+'>'+escPb(value)+'</b>';
          const call=o.dial?'<a class="atlas-pb-call" href="tel:'+escPb(o.dial)+'" title="تماس" aria-label="تماس با '+escPb(value)+'">تماس</a>':'';
          const smsNumber=String(o.sms||'').replace(/[^\d+]/g,'');
          const sms=smsNumber?'<a class="atlas-pb-call" href="smsto:'+encodeURIComponent(smsNumber)+'" title="پیامک" aria-label="پیامک به '+escPb(value)+'">پیامک</a>':'';
          const note=o.note?'<small class="atlas-pb-chip-note">'+escPb(o.note)+'</small>':'';
          return '<span class="atlas-pb-chip atlas-pb-chip-'+tone+'" title="'+escPb(label+': '+value)+'">'+body+call+sms+note+'</span>';
        };
        // ترتیب اولویت نمایش: داخلی چهاررقمی ← تلفن دفتر ← تلفن همراه ← سمت ← سرپرستی ← واحد
        const chips=[];
        if(ext)chips.push(chip('ext','داخلی',ext,{ltr:true}));
        office.forEach(p=>{const digits=String(p.value||'').replace(/\D/g,'');chips.push(chip('office',phonebookPhoneLabel('office',p.label),(p.prefix?p.prefix+' ':'')+p.value,{ltr:true,dial:String((p.prefix||'')+(p.value||'')).replace(/[^\d+]/g,''),note:p.secretary?'منشی: '+p.secretary:'',valueClass:digits.length===5?'is-office-5':''}));});
        mobile.forEach(p=>chips.push(chip('mobile',phonebookPhoneLabel('mobile',p.label),p.value,{ltr:true,dial:String(p.value||'').replace(/[^\d+]/g,''),sms:String(p.value||'').replace(/[^\d+]/g,'')})));
        if(c.position)chips.push(chip('pos','سمت',c.position));
        if(c.supervision)chips.push(chip('sup','سرپرستی',c.supervision));
        if(c.unit)chips.push(chip('unit','واحد',c.unit));
        if(c.pending)chips.push('<span class="atlas-pb-chip atlas-pb-chip-source" title="این مخاطب با ایجاد کارمند ساخته شده و هنوز تکمیل نشده است">از کارمند · در انتظار تکمیل</span>');
        if(!ext&&!office.length&&!mobile.length)chips.push('<span class="atlas-pb-chip atlas-pb-chip-missing">بدون شماره تماس</span>');
        const pathParts=[['حوزه',c.area],['شهر',c.city],['مجتمع',c.complex],['مرکز انتقال نفت',c.transferCenter],['ایستگاه',c.station],['ساختمان',c.building]].filter(p=>p[1]);
        const path=pathParts.map(p=>'<span class="atlas-pb-path-item"><i>'+escPb(p[0])+'</i>'+escPb(p[1])+'</span>').join('');
        const pathTitle=pathParts.map(p=>p[0]+': '+p[1]).join(' · ');
        const links=crossLinks(c).map(l=>'<a class="atlas-pb-link atlas-pb-link-'+l.tone+'" href="'+escPb(l.href)+'"><b>'+escPb(l.label)+'</b>'+(l.value?'<span>'+escPb(l.value)+'</span>':'')+'</a>').join('');
        return '<article class="atlas-pb-card'+(c.pending?' is-from-employee':'')+'"><h3 class="atlas-pb-name" title="'+escPb(c.name||'بدون نام')+'">'+escPb(c.name||'بدون نام')+'</h3><div class="atlas-pb-line">'+chips.join('')+(path?'<span class="atlas-pb-path" title="'+escPb(pathTitle)+'">'+path+'</span>':'')+(links?'<span class="atlas-pb-links">'+links+'</span>':'')+'</div><div class="atlas-pb-card-actions"><button type="button" class="secondary-btn" data-pb-file="'+i+'">مشاهدهٔ پرونده</button><button type="button" class="secondary-btn" data-pb-edit="'+i+'">ویرایش</button><button type="button" class="secondary-btn atlas-pb-delete" data-pb-delete="'+i+'">حذف</button></div></article>';
      };
      if(!found.length){section.querySelector('#atlasPbResults').innerHTML='<div class="atlas-pb-empty">موردی با این مشخصات پیدا نشد.</div>';return;}
      section.querySelector('#atlasPbResults').innerHTML=found.map(renderCard).join('');
    }
    function reset(){form.reset();editIndex=-1;form.classList.remove('open');clearFormError();const submit=form.querySelector('[type=submit]');if(submit)submit.textContent='ذخیره اطلاعات';closeForm();}
    section.querySelector('#atlasPbNew').onclick=()=>{reset();renderPhoneRows([]);form.classList.add('open');openForm('ثبت شخص جدید','ذخیره اطلاعات');};
    form.querySelector('#atlasPbCancel').onclick=reset;
    form.querySelectorAll('[data-pb-add-option]').forEach(button=>button.addEventListener('click',()=>{
      const key=button.dataset.pbAddOption,input=fieldEl(key),value=String(input.value||'').trim();
      if(!value){input.focus();return;}
      if(!(options[key]||[]).includes(value)){options[key].push(value);options[key].sort((a,b)=>a.localeCompare(b,'fa'));phonebookOptionsSave(options);fillDatalists();}
      // مقدار تازهٔ «سمت»، «شهر» و «واحد» به فهرست‌های مشترک برنامه هم اضافه می‌شود.
      // «واحد» واحد شغلی است و به فهرست واحدهای شغلی می‌رود، نه به فهرست مکان‌ها.
      if(window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.addReferenceValue==='function'){
        if(key==='position')window.ATLAS_MODULES.addReferenceValue('jobTitles',value);
        else if(key==='city')window.ATLAS_MODULES.addReferenceValue('workplaces',value);
        else if(key==='complex')window.ATLAS_MODULES.addReferenceValue('deploymentLocations',value);
        else if(key==='unit')window.ATLAS_MODULES.addReferenceValue('jobUnits',value);
      }
      input.value=value;input.focus();
    }));
    form.onsubmit=event=>{
      event.preventDefault();
      clearFormError();
      const record={};
      fields.forEach(([key])=>record[key]=String((fieldEl(key)&&fieldEl(key).value)||'').trim());
      record.phoneNumbers=readPhoneRows();
      record.numbers=[];
      if(record.extension&&!/^[0-9۰-۹٠-٩]{4}$/.test(record.extension)){showFormError('شماره داخلی باید دقیقاً چهار رقم باشد.');fieldEl('extension').focus();return;}
      const duplicate=duplicatePhoneInForm();
      if(duplicate){
        const message=duplicate.insideForm
          ? 'این شماره در همین فرم بیش از یک بار وارد شده است: '+duplicate.value
          : 'این شماره قبلاً برای مخاطب «'+duplicate.contact.name+'» ثبت شده است: '+duplicate.value+' — شماره تکراری قابل ذخیره نیست.';
        showFormError(message);
        const target=[...phoneRows.querySelectorAll('input[type="tel"]')].find(input=>normalizePhoneForCheck(input.value)===normalizePhoneForCheck(duplicate.value));
        (target||fieldEl('extension')).focus();
        return;
      }
      const previousRecord=editIndex>=0?contacts[editIndex]:null;
      // اطلاعات پیوند با کارمند (شمارهٔ پرسنلی/کد ملی/منبع) با ویرایش دستی حفظ می‌شود و
      // به‌محض اصلاح و تکمیل، رنگ زرد «در انتظار تکمیل» برداشته می‌شود.
      const merged=Object.assign({},previousRecord||{},record);
      merged.personnelId=String(record.personnelId||(previousRecord&&previousRecord.personnelId)||'');
      merged.nationalId=String(record.nationalId||(previousRecord&&previousRecord.nationalId)||'');
      merged.sourceEmployeeId=String((previousRecord&&previousRecord.sourceEmployeeId)||'');
      merged.origin=String((previousRecord&&previousRecord.origin)||'');
      merged.pending=false;
      if(editIndex>=0)contacts[editIndex]=merged;else contacts.push(merged);
      if(!persist()){
        if(editIndex>=0)contacts[editIndex]=previousRecord;else contacts.pop();
        return;
      }
      refillFilters();draw();reset();
    };
    section.querySelector('#atlasPbResults').onclick=async event=>{
      const edit=event.target.closest('[data-pb-edit]'),del=event.target.closest('[data-pb-delete]'),file=event.target.closest('[data-pb-file]');
      if(file){
        const i=Number(file.dataset.pbFile);if(!Number.isInteger(i)||!contacts[i])return;
        document.dispatchEvent(new CustomEvent('atlas-open-file',{detail:{contact:contacts[i]}}));
      }else if(edit){
        editIndex=Number(edit.dataset.pbEdit);const c=contacts[editIndex];if(!c)return;
        fields.forEach(([key])=>{const el=fieldEl(key);if(el)el.value=c[key]||'';});
        renderPhoneRows(c.phoneNumbers||[]);
        form.classList.add('open');openForm('ویرایش '+(c.name||'مخاطب'),'ذخیره تغییرات');
      }else if(del){
        const i=Number(del.dataset.pbDelete);if(!Number.isInteger(i)||!contacts[i])return;
        if(!(await window.ATLAS_MODULES.confirm({title:'حذف مخاطب',message:'«'+(contacts[i].name||'این مخاطب')+'» حذف شود؟',confirmLabel:'حذف',danger:true})))return;
        const removed=contacts.splice(i,1)[0];
        if(!persist()){contacts.splice(i,0,removed);return;}
        refillFilters();draw();reset();
      }
    };
    [search,cityFilter,siteFilter,stationFilter].forEach(el=>{el.addEventListener('input',draw);el.addEventListener('change',draw);});
    // پل دفترچه تلفن برای پشتیبان‌گیری/بازیابی بخش‌به‌بخش: فقط مخاطبان همین بخش
    // خوانده یا ادغام می‌شوند و هیچ بخش دیگری دست نمی‌خورد.
    window.ATLAS_PHONEBOOK={
      snapshot:()=>({contacts:JSON.parse(JSON.stringify(contacts)),options:JSON.parse(JSON.stringify(options))}),
      merge:(incoming,incomingOptions)=>{
        const keyOf=c=>String(c&&c.id||'').trim()||((c&&c.name||'')+'|'+((c&&c.phoneNumbers||[]).map(p=>p.value).join(',')));
        const byKey={};contacts.forEach(c=>{byKey[keyOf(c)]=c;});
        let added=0,updated=0;
        (Array.isArray(incoming)?incoming:[]).forEach(raw=>{
          if(!raw||typeof raw!=='object')return;
          const record=Object.assign({},raw);if(!record.phoneNumbers)record.phoneNumbers=[];
          const key=keyOf(record);
          if(byKey[key]){Object.assign(byKey[key],record);updated+=1;}else{contacts.push(record);byKey[key]=record;added+=1;}
        });
        if(incomingOptions&&typeof incomingOptions==='object'){
          Object.keys(incomingOptions).forEach(key=>{
            if(!Array.isArray(incomingOptions[key]))return;
            const merged=[...new Set([...(options[key]||[]),...incomingOptions[key].map(v=>String(v).trim()).filter(Boolean)])];
            options[key]=merged.sort((a,b)=>a.localeCompare(b,'fa'));
          });
          phonebookOptionsSave(options);
        }
        if(!persist())return {added:0,updated:0};
        refillFilters();draw();
        return {added:added,updated:updated};
      }
    };
    document.addEventListener('atlas-phonebook-options-updated',()=>{options=phonebookOptionsLoad();fillDatalists();renderPhoneRows(readPhoneRows());});
    renderPhoneRows([]);fillDatalists();refillFilters();draw();
  }
  function renderRoute(requestedView){
    let view='dashboard';
    try{
      view=(typeof requestedView==='string'&&requestedView.trim())
        ? requestedView.trim()
        : (new URLSearchParams(window.location.search).get('view')||'dashboard');
    }catch(e){}
    // «سوابق گازسنج» حالا زیرتب گازسنج‌ها است؛ آدرس قدیمی همان‌جا باز می‌شود.
    const gasLogsAlias=view==='gaslogs';
    if(gasLogsAlias)view='gasmeters';
    // «اشکالات» حالا زیرتب خودروها است؛ آدرس قدیمی روی تب سوابق اشکالات باز می‌شود.
    const faultsAlias=view==='faults';
    if(faultsAlias)view='vehicles';
    // «دفتر سرویس» هم زیرتب خودروها است؛ آدرس قدیمی روی همان تب باز می‌شود.
    const serviceAlias=view==='maintenance';
    if(serviceAlias)view='vehicles';
    if(!Object.prototype.hasOwnProperty.call(viewInfo,view))view='dashboard';
    // Keep the selected route independent from WebView URL/history behavior.
    window.ATLAS_CURRENT_VIEW=view;
    if(document.documentElement)document.documentElement.dataset.atlasView=view;
    if(view!=='phonebook')closePhonebookModal();
    if(gasLogsAlias&&window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.setGasTab==='function')window.ATLAS_MODULES.setGasTab('logs');
    if(faultsAlias&&window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.setVehicleTab==='function')window.ATLAS_MODULES.setVehicleTab('history');
    if(serviceAlias&&window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.setVehicleTab==='function')window.ATLAS_MODULES.setVehicleTab('service');
    const info=viewInfo[view], isDashboard=view==='dashboard';
    const hideSelectors=['.dashboard-controls','#dashboardQuickAdd','.widget-dock','.layout-hint','#dashboard','.footnote'];
    hideSelectors.forEach(sel=>{const el=$(sel);if(el)el.classList.toggle('route-hidden',!isDashboard)});
    const section=$('#sectionView');
    section.hidden=isDashboard;
    document.querySelectorAll('.app-menu-item').forEach(link=>{
      let target='dashboard';
      try{target=link.dataset.routeView||new URL(link.getAttribute('href'),window.location.href).searchParams.get('view')||'dashboard'}catch(e){}
      link.classList.toggle('active',target===view);
      if(target===view)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
    });
    const h=$('.hero h1'),p=$('.hero p'),k=$('.hero .kicker');
    const customHeading=(isDashboard&&window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.getData==='function')?window.ATLAS_MODULES.getData().settings||{}:{};
    if(h){ if(isDashboard&&customHeading.dashboardTitle)h.textContent=customHeading.dashboardTitle; else h.innerHTML=info.title; }
    if(p)p.textContent=(isDashboard&&customHeading.dashboardSubtitle)?customHeading.dashboardSubtitle:info.subtitle;
    if(k)k.textContent=info.kicker;
    if(view==='phonebook'){
      renderPhonebook(section);
    }else if(window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.render==='function'){
      window.ATLAS_MODULES.render(view,section);
    }else if(!isDashboard){
      section.innerHTML='<article class="section-placeholder"><span class="section-badge">'+(info.icon||'✧')+' &nbsp; فضای کاری یکپارچه</span><h2>'+info.title.replace(/<[^>]*>/g,'')+'</h2><p>'+info.subtitle+'</p><div class="section-note">'+info.note+'</div><p>این صفحه هنوز در حال آماده‌سازی است.</p><div class="section-actions"><a class="primary" href="./index.html">بازگشت به داشبورد</a></div></article>';
    }else{section.innerHTML='';}
    if(view==='settings'){
      settingsPanel.classList.add('open');settingsPanel.setAttribute('aria-hidden','false');settingsButton.setAttribute('aria-expanded','true');
    }else{
      settingsPanel.classList.remove('open');settingsPanel.setAttribute('aria-hidden','true');settingsButton.setAttribute('aria-expanded','false');
    }
    // داشبورد همیشه با تازه‌ترین داده و تنظیمات (از جمله استان‌های انتخاب‌شدهٔ نقشه)
    // بازسازی می‌شود؛ بدون این، تغییرات فقط با رفرش صفحه دیده می‌شدند.
    if(isDashboard&&window.ATLAS_MODULES&&typeof window.ATLAS_MODULES.refreshDashboard==='function')window.ATLAS_MODULES.refreshDashboard();
  }
  window.ATLAS_ROUTE=renderRoute;
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-open-settings-panel]')){
      settingsPanel.classList.add('open');settingsPanel.setAttribute('aria-hidden','false');settingsButton.setAttribute('aria-expanded','true');
    }
  });
  // Navigate the main menu inside the existing app shell so query routes update reliably.
  // Keep the original single-page route flow used by the first working Android build.
  // WebViewAssetLoader serves the local document; changing its URL with pushState and
  // immediately rendering the requested view avoids a full reload back to the dashboard.
  document.addEventListener('click',event=>{
    const eventTarget=event.target&&event.target.nodeType===1?event.target:(event.target&&event.target.parentElement);
    const link=eventTarget&&typeof eventTarget.closest==='function'?eventTarget.closest('a.app-menu-item'):null;
    // Android WebView can synthesize a primary click without a numeric button value.
    // Reject only an explicit non-primary mouse button; keep touch/keyboard activation routable.
    if(!link||(typeof event.button==='number'&&event.button>0)||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    if(link.target&&link.target!=='_self')return;
    let destination;
    try{destination=new URL(link.href||link.getAttribute('href'),window.location.href)}catch(e){return}
    if(destination.origin!==window.location.origin)return;
    const nextView=(link.dataset&&link.dataset.routeView)||destination.searchParams.get('view')||'dashboard';
    event.preventDefault();
    const nextUrl=destination.pathname+destination.search+destination.hash;
    try{
      window.history.pushState({atlasShiftView:nextView},'',nextUrl);
    }catch(pushError){
      // Some embedded WebViews restrict pushState; replaceState is a safe URL-only fallback.
      try{window.history.replaceState({atlasShiftView:nextView},'',nextUrl)}catch(replaceError){}
    }
    // Rendering must never depend on a successful URL update or a full WebView reload.
    renderRoute(nextView);
    try{window.scrollTo({top:0,behavior:'smooth'})}catch(scrollError){}
  },true);
  // popstate supplies an event object, not a route name; always re-read the URL.
  window.addEventListener('popstate',()=>renderRoute());
  renderRoute();

  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDrawer();calendarPanel.classList.remove('open');calendarPanel.setAttribute('aria-hidden','true');calendarToggle.setAttribute('aria-expanded','false');settingsPanel.classList.remove('open');settingsPanel.setAttribute('aria-hidden','true');settingsButton.setAttribute('aria-expanded','false')}});
})();
