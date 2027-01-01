/* Creative Studio 2: standalone notes. */
(function(){
'use strict';
const host=document.getElementById('studioStandaloneMemo');
if(!host)return;
const key='standaloneMemos',archive='memoLegacyProjects';
function ensure(d){if(!Array.isArray(d[key]))d[key]=[];if(!Array.isArray(d[archive]))d[archive]=[];return d;}
function migrate(d){
 ensure(d);
 const old=(d.projects||[]).filter(p=>p.projectType==='memo'),ids=new Set(old.map(p=>p.id));
 const owners=new Map(d[archive].map(p=>[p.id,p]));
 for(const p of old)if(!owners.has(p.id)){d[archive].push({...p});owners.set(p.id,p);}
 function convert(m){const item={...m,legacyProjectId:m.project,legacyTitle:m.title||'',text:[m.title,m.text].filter(Boolean).join('\n')};delete item.project;delete item.title;return item;}
 const seen=new Set(d[key].map(m=>m.id));
 for(const m of(d.quickMemos||[]))if(ids.has(m.project)&&!seen.has(m.id)){d[key].push(convert(m));seen.add(m.id);}
 for(const t of(d.trash||[]))if(t.kind==='quickMemos'&&owners.has(t.data?.project)){t.data=convert(t.data);t.kind=key;}
 if(old.length){d.quickMemos=(d.quickMemos||[]).filter(m=>!ids.has(m.project));d.projects=d.projects.filter(p=>!ids.has(p.id));}
 return d;
}
const previousNormalize=normalize;normalize=function(d){return migrate(previousNormalize(d));};
const previousPersist=persist;persist=function(){migrate(db);return previousPersist.apply(this,arguments);};
function owner(m){return (db[archive]||[]).find(p=>p.id===m.legacyProjectId);}
function hiddenMemo(m){const p=owner(m);return !!(p&&(p.lockEnabled||p.secretMode));}
async function authorize(m){const p=owner(m);return !p?.lockEnabled||!!(await window.requestStandaloneMemoPin?.(p));}
window.standaloneMemoTrashTitle=m=>hiddenMemo(m)?'잠긴 메모':String(m.text||'메모').replace(/\s+/g,' ').slice(0,80);
const oldCollect=window.collectBackupFileIds;
if(typeof oldCollect==='function')window.collectBackupFileIds=function(){const ids=new Set(oldCollect.apply(this,arguments));for(const p of(db[archive]||[]))for(const id of[p.coverImageId,p.specialCoverImageId])if(id)ids.add(id);return [...ids];};
const palette=[['','기본','#a6a3ad'],['#a84b54','빨강','#a84b54'],['#b56836','주황','#b56836'],['#e2c46c','노랑','#e2c46c'],['#638e69','초록','#638e69'],['#5988b8','파랑','#5988b8'],['#414b89','남색','#414b89'],['#8c6bb1','보라','#8c6bb1'],['#25252b','검정','#25252b']];
let selectedColor='';
let selectionMode=false,selectionBusy=false;
const selectedIds=new Set();
let visibleRows=[];
let press=null,suppressClickUntil=0;
const CUSTOM_COLOR='__custom__';
const DARK_INK_TARGET='#16131c',LIGHT_INK_TARGET='#ffffff';
function normalizeHex(v){
 const s=String(v==null?'':v).trim();
 const m=/^#?([0-9a-f]{6})$/i.exec(s);if(m)return '#'+m[1].toLowerCase();
 const sh=/^#?([0-9a-f]{3})$/i.exec(s);if(sh)return '#'+sh[1].split('').map(c=>c+c).join('').toLowerCase();
 return '';
}
function hexToRgb(hex){const h=normalizeHex(hex)||'#000000';return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));}
function rgbToHex(rgb){return '#'+rgb.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');}
function relativeLuminance(hex){
 const rgb=hexToRgb(hex).map(v=>v/255).map(x=>x<=0.04045?x/12.92:Math.pow((x+0.055)/1.055,2.4));
 return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;
}
function contrastRatio(a,b){
 const la=relativeLuminance(a),lb=relativeLuminance(b);
 return (Math.max(la,lb)+0.05)/(Math.min(la,lb)+0.05);
}
function mixHex(a,b,t){
 const x=hexToRgb(a),y=hexToRgb(b);
 return rgbToHex(x.map((v,i)=>v+(y[i]-v)*t));
}
// 배경색의 계열(색조)을 유지한 채 목표 명암비(≥4.5:1)를 만족하는 글씨색을 찾는다.
function readableInk(bg,preferLight){
 const target=preferLight?LIGHT_INK_TARGET:DARK_INK_TARGET;
 if(contrastRatio(bg,target)>=5.0){
   let lo=0,hi=1,best=target;
   for(let i=0;i<22;i++){const mid=(lo+hi)/2;const c=mixHex(bg,target,mid);if(contrastRatio(bg,c)>=5.0){best=c;hi=mid;}else lo=mid;}
   return best;
 }
 return target;
}
function autoInk(bg){
 const white=contrastRatio(bg,LIGHT_INK_TARGET),dark=contrastRatio(bg,DARK_INK_TARGET);
 return readableInk(bg,white>=dark);
}
function memoColors(value){
 const v=String(value||'');
 const preset=palette.find(p=>p[0]&&p[0]===v);
 if(preset){
   const bg=preset[2],lightBg=lightMemoColors[v]||bg;
   const lum=relativeLuminance(bg);
   return {bg,ink:lum>0.179?'#000000':'#ffffff',lightBg,lightInk:autoInk(lightBg),custom:false};
 }
 const hex=v===''?'':normalizeHex(v);
 if(!hex)return null;
 const ink=autoInk(hex);
 return {bg:hex,ink,lightBg:hex,lightInk:ink,custom:true};
}
const lightMemoColors={'#a84b54':'#f6cbd0','#b56836':'#f9d9bc','#e2c46c':'#fff0b3','#638e69':'#cde8cd','#5988b8':'#cfe4fa','#414b89':'#d6daf5','#8c6bb1':'#e6d5f5','#25252b':'#d7d7df'};
function paint(el,value){
 const c=memoColors(value);
 if(!c){el.classList.remove('standaloneMemoColored');el.style.removeProperty('--memo-color');el.style.removeProperty('--memo-ink');el.style.removeProperty('--memo-light-color');el.style.removeProperty('--memo-light-ink');return;}
 el.classList.add('standaloneMemoColored');
 el.style.setProperty('--memo-color',c.bg);el.style.setProperty('--memo-ink',c.ink);el.style.setProperty('--memo-light-color',c.lightBg);el.style.setProperty('--memo-light-ink',c.lightInk);
}
function isCustomColor(value){const hex=normalizeHex(value);return !!hex&&!palette.some(p=>p[0]===value);}
function syncPalette(container,value){
 const custom=isCustomColor(value);
 for(const item of container.querySelectorAll('.standaloneMemoSwatch')){
   const rainbow=item.classList.contains('standaloneMemoSwatchRainbow');
   const pressed=rainbow?custom:item.dataset.color===value;
   item.setAttribute('aria-pressed',String(pressed));
   if(rainbow){item.classList.toggle('has-custom',custom);if(custom)item.style.setProperty('--custom-picked',normalizeHex(value));else item.style.removeProperty('--custom-picked');}
 }
}
function buildPalette(container,opts){
 container.replaceChildren();
 const select=v=>{opts.onChange(v);syncPalette(container,opts.value());};
 for(const [value,label,swatch] of palette){
   const b=document.createElement('button');b.type='button';b.className='standaloneMemoSwatch';b.style.setProperty('--swatch',swatch);b.style.setProperty('--swatch-light',lightMemoColors[value]||'#e4e1e8');b.dataset.color=value;b.setAttribute('aria-label',label);b.title=label;
   b.onclick=()=>select(value);container.append(b);
 }
 const rainbow=document.createElement('button');rainbow.type='button';rainbow.className='standaloneMemoSwatch standaloneMemoSwatchRainbow';rainbow.dataset.color=CUSTOM_COLOR;rainbow.setAttribute('aria-label','직접 색 지정');rainbow.title='직접 색 지정';container.append(rainbow);
 const input=document.createElement('input');input.type='color';input.className='standaloneMemoColorInput';input.value='#ff9fc8';input.setAttribute('aria-label','직접 색 지정 값');input.tabIndex=-1;container.append(input);
 rainbow.onclick=()=>{const cur=normalizeHex(opts.value());if(cur)input.value=cur;input.click();};
 const onPick=()=>{const hex=normalizeHex(input.value);if(hex)select(hex);};
 input.addEventListener('input',onPick);input.addEventListener('change',onPick);
 syncPalette(container,opts.value());
 return {sync:()=>syncPalette(container,opts.value()),input};
}
host.innerHTML='<div class="standaloneMemoHeader"><h2>메모</h2><label class="standaloneMemoSearchField"><svg class="smmIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5"/><path d="m15.8 15.8 4.2 4.2"/></svg><input id="standaloneMemoSearch" type="search" placeholder="메모 검색..." aria-label="메모 검색"></label><button type="button" id="standaloneCalendarOpen"><svg class="smmIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg><span>캘린더 가기</span></button></div><div id="standaloneMemoList"></div><div class="standaloneMemoComposer"><div class="standaloneMemoSelectionBar hidden" id="standaloneMemoSelectionBar"><button type="button" id="standaloneMemoSelectionClose">닫기</button><button type="button" id="standaloneMemoSelectAll">모두선택</button><button type="button" class="danger" id="standaloneMemoDeleteSelected">전체삭제</button></div><div id="standaloneMemoPalette" class="standaloneMemoPalette" role="group" aria-label="메모 색상"></div><div class="standaloneMemoInputRow"><textarea id="standaloneMemoInput" rows="2" placeholder="간단한 메모를 작성하세요..." aria-label="메모 내용"></textarea><button type="button" class="primary" id="standaloneMemoSave">저장</button></div></div>';
const list=host.querySelector('#standaloneMemoList'),search=host.querySelector('#standaloneMemoSearch'),input=host.querySelector('#standaloneMemoInput');
const paletteHost=host.querySelector('#standaloneMemoPalette');
buildPalette(paletteHost,{value:()=>selectedColor,onChange:v=>{selectedColor=v;}});
const selectionBar=host.querySelector('#standaloneMemoSelectionBar');
const allButton=host.querySelector('#standaloneMemoSelectAll'),deleteSelectedButton=host.querySelector('#standaloneMemoDeleteSelected');
function updateSelection(){
 host.classList.toggle('standaloneMemoSelecting',selectionMode);
 selectionBar.classList.toggle('hidden',!selectionMode);
 for(const card of list.querySelectorAll('.standaloneMemoCard')){
   const checked=selectionMode&&selectedIds.has(card.dataset.memoId);
   card.classList.toggle('standaloneMemoSelected',checked);
   card.querySelector('.standaloneMemoBody')?.setAttribute('aria-pressed',String(checked));
 }
 const all=visibleRows.length>0&&visibleRows.every(m=>selectedIds.has(m.id));
 allButton.textContent=all?'선택해제':'모두선택';
 allButton.disabled=selectionBusy||!visibleRows.length;
 deleteSelectedButton.disabled=selectionBusy||!selectedIds.size;
 deleteSelectedButton.setAttribute('aria-label','선택한 메모 '+selectedIds.size+'개 삭제');
 host.querySelector('#standaloneMemoSelectionClose').disabled=selectionBusy;
 requestAnimationFrame(fit);
}
function toggleSelected(id){if(selectionBusy)return;if(selectedIds.has(id))selectedIds.delete(id);else selectedIds.add(id);updateSelection();}
function exitSelection(){if(selectionBusy)return;selectionMode=false;selectedIds.clear();updateSelection();}
function clearPress(){if(press){clearTimeout(press.timer);press=null;}}
function startPress(e){
 if(selectionMode||selectionBusy||e.button!==0||e.target.closest('.standaloneMemoCardActions'))return;
 const card=e.target.closest('.standaloneMemoCard');if(!card||!list.contains(card))return;
 clearPress();
 const p={id:card.dataset.memoId,pointer:e.pointerId,x:e.clientX,y:e.clientY,timer:0};
 press=p;p.timer=setTimeout(()=>{
   if(press!==p||host.classList.contains('hidden'))return;
   selectionMode=true;selectedIds.add(p.id);suppressClickUntil=Date.now()+900;updateSelection();
 },500);
}
list.addEventListener('pointerdown',startPress);
window.addEventListener('pointermove',e=>{if(press&&press.pointer===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)clearPress();},{passive:true});
window.addEventListener('pointerup',e=>{if(press&&press.pointer===e.pointerId){if(selectionMode)suppressClickUntil=Date.now()+350;clearPress();}},{passive:true});
window.addEventListener('pointercancel',clearPress,{passive:true});
window.addEventListener('scroll',clearPress,{passive:true,capture:true});
list.addEventListener('contextmenu',e=>{if(e.target.closest('.standaloneMemoCard'))e.preventDefault();});
list.addEventListener('click',e=>{
 const card=e.target.closest('.standaloneMemoCard');if(!card)return;
 if(Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();suppressClickUntil=0;return;}
 if(selectionMode){e.preventDefault();e.stopImmediatePropagation();toggleSelected(card.dataset.memoId);}
},true);
host.querySelector('#standaloneMemoSelectionClose').onclick=exitSelection;
allButton.onclick=()=>{
 if(selectionBusy)return;
 const all=visibleRows.length>0&&visibleRows.every(m=>selectedIds.has(m.id));
 for(const m of visibleRows){if(all)selectedIds.delete(m.id);else selectedIds.add(m.id);}
 updateSelection();
};
deleteSelectedButton.onclick=async()=>{
 if(selectionBusy||!selectedIds.size)return;
 const ids=new Set(selectedIds),rows=db[key].filter(m=>ids.has(m.id));
 if(!rows.length){exitSelection();return;}
 if(!confirm('선택한 메모 '+rows.length+'개를 삭제하시겠습니까? 휴지통에서 복원할 수 있습니다.'))return;
 selectionBusy=true;updateSelection();
 try{
   // Authenticate each protected legacy project once. Cancelling aborts the whole batch.
   const checkedOwners=new Set();
   for(const m of rows){const p=owner(m);if(p?.lockEnabled&&!checkedOwners.has(p.id)){if(!(await authorize(m)))return;checkedOwners.add(p.id);}}
   const before=db[key],trashBefore=db.trash,now=Date.now();
   const moved=before.filter(m=>ids.has(m.id));
   db.trash=[...moved.map(m=>({id:uid(),kind:key,data:{...m},deletedAt:now})),...db.trash];
   db[key]=before.filter(m=>!ids.has(m.id));
   try{persist();}catch(e){db[key]=before;db.trash=trashBefore;alert('메모를 삭제하지 못했습니다.');return;}
   selectionMode=false;selectedIds.clear();render();
 }finally{selectionBusy=false;updateSelection();}
};
/* v4.7.0: 카드 날짜는 짧게(월·일·시:분) — 2열 좁은 카드에서도 한 줄에 들어간다 */
function memoCardDate(t){try{return new Date(t||Date.now()).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}catch(_){return fmt(t)}}
function makeCard(m){
 const card=document.createElement('article');card.className='standaloneMemoCard card';card.dataset.memoId=m.id;paint(card,m.color);
 const content=document.createElement('button');content.type='button';content.className='standaloneMemoBody';const excerpt=document.createElement('span');excerpt.className='standaloneMemoExcerpt';
 if(hiddenMemo(m)){excerpt.innerHTML='<span class="standaloneMemoLockIco" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" focusable="false"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg></span>잠긴 메모';}else excerpt.textContent=m.text||'';
 content.append(excerpt);content.onclick=()=>preview(m.id);
 const foot=document.createElement('div');foot.className='standaloneMemoFoot';
 const date=document.createElement('span');date.className='meta';date.textContent=memoCardDate(m.created||m.updated);
 const actions=document.createElement('div');actions.className='standaloneMemoCardActions';
 const editButton=document.createElement('button');editButton.type='button';editButton.className='standaloneMemoEditBtn';editButton.setAttribute('aria-label','메모 수정');editButton.title='수정';editButton.innerHTML='<svg class="smmEditIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4.5 19.5l.9-4 10.2-10.2a1.8 1.8 0 0 1 2.6 0l.5.5a1.8 1.8 0 0 1 0 2.6L8.5 18.6l-4 .9z"/><path d="M13.8 7l3.2 3.2"/></svg>';editButton.onclick=()=>edit(m.id);
 actions.append(editButton);foot.append(date,actions);card.append(content,foot);card.addEventListener('click',e=>{if(!e.target.closest('button'))preview(m.id);});return card;
}
let lastFitBottom='',lastFitHeight='';
function fit(){
 if(host.classList.contains('hidden'))return;
 const nav=document.getElementById('studioBottomNav'),vv=window.visualViewport;
 const inset=vv?Math.max(0,window.innerHeight-vv.height-vv.offsetTop):0;
 const composer=host.querySelector('.standaloneMemoComposer');
 const bottom=Math.ceil((nav?.getBoundingClientRect().height||64)+inset)+'px';
 const height=Math.ceil(composer.getBoundingClientRect().height)+'px';
 if(bottom!==lastFitBottom){lastFitBottom=bottom;host.style.setProperty('--memo-bottom',bottom);}
 if(height!==lastFitHeight){lastFitHeight=height;host.style.setProperty('--memo-composer-height',height);}
}
function render(){
 ensure(db);const q=search.value.trim().toLowerCase();
 const rows=[...db[key]].filter(m=>!q||(!hiddenMemo(m)&&String(m.text||'').toLowerCase().includes(q))).sort((a,b)=>(b.created||0)-(a.created||0));
 visibleRows=rows;
 const liveIds=new Set(db[key].map(m=>m.id));for(const id of selectedIds)if(!liveIds.has(id))selectedIds.delete(id);
 list.replaceChildren();
 if(!rows.length){const e=document.createElement('div');e.className='empty';e.textContent=q?'검색 결과가 없습니다.':'아직 작성한 메모가 없습니다.';list.append(e);}
 else{const cols=[document.createElement('div'),document.createElement('div')];cols.forEach(c=>c.className='standaloneMemoColumn');rows.forEach((m,i)=>cols[i%2].append(makeCard(m)));list.append(...cols);}
 updateSelection();
}
window.renderStandaloneMemos=render;
function save(){
 if(selectionMode||selectionBusy)return;
 const value=input.value.trim();if(!value)return;
 const now=Date.now(),item={id:uid(),text:value,color:selectedColor,created:now,updated:now};
 ensure(db);db[key].unshift(item);
 try{persist();}catch(e){db[key]=db[key].filter(m=>m!==item);alert('메모를 저장하지 못했습니다.');return;}
 input.value='';search.value='';render();window.scrollTo(0,0);
}
function modalMemo(m,editing){
 const title=editing?'메모 수정':'메모 미리보기';
 let editColor=m.color||'';
 const body=editing?'<textarea id="standaloneMemoEdit" aria-label="메모 내용">'+esc(m.text||'')+'</textarea><div class="standaloneMemoPalette standaloneMemoDialogPalette" id="standaloneMemoEditPalette" role="group" aria-label="메모 색상"></div>':'<div class="standaloneMemoPreviewText">'+esc(m.text||'')+'</div><div class="meta standaloneMemoPreviewDate">'+esc(fmt(m.created||m.updated))+'</div>';
 openModal('<div class="stack standaloneMemoDialog"><h2>'+title+'</h2>'+body+'<div class="standaloneMemoDialogActions"><button type="button" id="standaloneMemoDialogClose">닫기</button><button type="button" class="primary" id="standaloneMemoDialogPrimary">'+(editing?'저장':'수정')+'</button><button type="button" class="danger" id="standaloneMemoDialogDelete">삭제</button></div></div>');
 const dialog=document.querySelector('#modalCard .standaloneMemoDialog');
 if(!editing)paint(dialog.querySelector('.standaloneMemoPreviewText'),m.color);
 if(editing){const editPalette=document.getElementById('standaloneMemoEditPalette');if(editPalette)buildPalette(editPalette,{value:()=>editColor,onChange:v=>{editColor=v;}});}
 document.getElementById('standaloneMemoDialogClose').onclick=()=>closeModal();
 document.getElementById('standaloneMemoDialogDelete').onclick=()=>remove(m.id,true);
 document.getElementById('standaloneMemoDialogPrimary').onclick=()=>{
   if(!editing){modalMemo(m,true);return;}
   const value=document.getElementById('standaloneMemoEdit').value.trim();if(!value)return;
   const previous={text:m.text,updated:m.updated,color:m.color};m.text=value;m.color=editColor;m.updated=Date.now();
   try{persist();}catch(e){Object.assign(m,previous);alert('메모를 저장하지 못했습니다.');return;}
   closeModal();render();
 };
}
async function preview(id){const m=db[key].find(x=>x.id===id);if(!m||!(await authorize(m)))return;modalMemo(m,false);}
async function edit(id){const m=db[key].find(x=>x.id===id);if(!m||!(await authorize(m)))return;modalMemo(m,true);}
async function remove(id,authorized=false){
 const m=db[key].find(x=>x.id===id);if(!m||(!authorized&&!(await authorize(m))))return;
 if(!confirm('메모를 삭제하시겠습니까? 휴지통에서 복원할 수 있습니다.'))return;
 const before=db[key],trashBefore=db.trash;
 db.trash=[{id:uid(),kind:key,data:{...m},deletedAt:Date.now()},...db.trash];db[key]=before.filter(x=>x.id!==id);
 try{persist();}catch(e){db[key]=before;db.trash=trashBefore;alert('메모를 삭제하지 못했습니다.');return;}
 if(authorized)closeModal();render();
}
host.querySelector('#standaloneMemoSave').onclick=save;search.addEventListener('input',render);
window.refreshStandaloneMemoViewport=()=>requestAnimationFrame(fit);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')window.refreshStandaloneMemoViewport();});
window.addEventListener('pageshow',window.refreshStandaloneMemoViewport);
window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);window.visualViewport?.addEventListener('scroll',fit);
if(window.ResizeObserver)new ResizeObserver(fit).observe(host.querySelector('.standaloneMemoComposer'));
new MutationObserver(records=>{if(!records.some(r=>r.oldValue?.split(/\s+/).includes('hidden')!==host.classList.contains('hidden')))return;if(!host.classList.contains('hidden'))render();else{clearPress();if(!selectionBusy){selectionMode=false;selectedIds.clear();}}}).observe(host,{attributes:true,attributeFilter:['class'],attributeOldValue:true});
const priorBack=window.handleNativeBack;
window.handleNativeBack=function(){if(selectionMode&&!host.classList.contains('hidden')&&document.getElementById('modal')?.classList.contains('hidden')){exitSelection();return 'handled';}return typeof priorBack==='function'?priorBack.apply(this,arguments):'exit';};
const previousRenderAll=renderAll;renderAll=function(){const result=previousRenderAll.apply(this,arguments);if(!host.classList.contains('hidden'))render();return result;};
const needsMigration=(db.projects||[]).some(p=>p.projectType==='memo');
migrate(db);if(needsMigration){persist();renderAll();}render();
})();

/* Standalone calendar. Legacy owners and privacy settings remain archived. */
(function(){
'use strict';
const memo=document.getElementById('studioStandaloneMemo'),calendar=document.getElementById('projectCalendar');
if(!memo||!calendar)return;
const calendarId='__creative_studio_calendar__',archive='calendarLegacyProjects';
const calendarKinds=new Set(['diaries','pictureDiaries','timeline','diarySchedules']);

const ledgerId='__creative_studio_ledger__',ledgerArchive='ledgerLegacyProjects';
const ledgerKinds=new Set(['ledgerEntries','ledgerMemos','ledgerCategories','ledgerCards','ledgerSavings','ledgerBudgets']);
function migrateLedger(d){
 if(!Array.isArray(d[ledgerArchive]))d[ledgerArchive]=[];
 const old=(d.projects||[]).filter(p=>p.projectType==='ledger');
 const seen=new Set(d[ledgerArchive].map(p=>p.id));
 for(const p of old)if(!seen.has(p.id)){d[ledgerArchive].push({...p});seen.add(p.id);}
 if(old.length)d.projects=d.projects.filter(p=>p.projectType!=='ledger');
 return d;
}
const ledgerOwners=()=>db[ledgerArchive]||[];
const ledgerOwner=id=>ledgerOwners().find(p=>p.id===id);
const ledgerOwns=id=>id===ledgerId||!!ledgerOwner(id);
window.studioLedgerOwns=ledgerOwns;
window.studioLedgerRecordOwner=old=>window.studioLedgerActive?.()?(ledgerOwns(old)?old:(ledgerOwners()[0]?.id||ledgerId)):currentProjectId;
window.studioLedgerTrash=t=>ledgerKinds.has(t?.kind)&&ledgerOwns(t.data?.project);
window.studioLedgerTrashTitle=t=>{const p=ledgerOwner(t.data?.project);if(p&&(p.lockEnabled||p.secretMode))return '잠긴 가계부 기록';return t.kind==='ledgerEntries'?(t.data.date||'')+' · '+(t.data.note||t.data.category||'가계부 내역')+' · '+ledgerMoney(t.data.amount):String(t.data?.title||t.data?.name||t.data?.body||'가계부 기록').slice(0,80);};

function migrateCalendar(d){
 if(!Array.isArray(d[archive]))d[archive]=[];
 const old=(d.projects||[]).filter(p=>p.projectType==='diary');
 const seen=new Set(d[archive].map(p=>p.id));
 for(const p of old)if(!seen.has(p.id)){d[archive].push({...p});seen.add(p.id);}
 if(old.length)d.projects=d.projects.filter(p=>p.projectType!=='diary');
 return migrateLedger(d);
}
const previousNormalizeCalendar=normalize;
normalize=function(d){return migrateCalendar(previousNormalizeCalendar(d));};
const previousPersistCalendar=persist;
persist=function(){migrateCalendar(db);return previousPersistCalendar.apply(this,arguments);};
const owners=()=>db[archive]||[];
const owner=id=>owners().find(p=>p.id===id);
const owns=id=>id===calendarId||!!owner(id);
const active=()=>memo.classList.contains('studioCalendarActive')&&!memo.classList.contains('hidden');
let mode='diary',ledgerView='calendar';
window.studioCalendarActive=()=>active()&&mode==='diary';
window.studioLedgerActive=()=>active()&&mode==='ledger';
window.studioCalendarOwns=owns;
window.studioCalendarRecordOwner=old=>window.studioCalendarActive()?(owns(old)?old:calendarId):currentProjectId;
window.studioCalendarTrash=t=>calendarKinds.has(t?.kind)&&owns(t.data?.project);
window.studioCalendarTrashTitle=t=>{const p=owner(t.data?.project);return p&&(p.lockEnabled||p.secretMode)?'잠긴 캘린더 기록':String(t.data?.title||'캘린더 기록');};
async function authorize(p){return !p?.lockEnabled||!!(await window.requestStandaloneCalendarPin?.(p));}
async function authorizeOwners(list){for(const p of list)if(!(await authorize(p)))return false;return true;}
const priorRestore=window.restoreTrash,priorPurge=window.purgeTrash,priorEmpty=window.emptyTrash;
window.restoreTrash=function(id){
 const t=(db.trash||[]).find(x=>x.id===id);
 if((!window.studioCalendarTrash(t)&&!window.studioLedgerTrash(t))||currentProjectId)return priorRestore.apply(this,arguments);
 return (async()=>{if(!(await authorize(ledgerOwner(t.data.project)||owner(t.data.project))))return;
 await priorRestore.call(this,id);
 if(!(db.trash||[]).some(x=>x.id===id)){
 if(t.kind==='diarySchedules')window.studioRearmCalendarSchedule?.(t.data);
 if(window.studioLedgerTrash(t)){window.studioRefreshLedgerSavings?.(t.data.project);persist();}
 }
 })();
};
window.purgeTrash=function(id){
 const t=(db.trash||[]).find(x=>x.id===id);
 if((!window.studioCalendarTrash(t)&&!window.studioLedgerTrash(t))||currentProjectId)return priorPurge.apply(this,arguments);
 return (async()=>{if(await authorize(ledgerOwner(t.data.project)||owner(t.data.project)))return priorPurge.call(this,id);})();
};
window.emptyTrash=function(){
 if(currentProjectId)return priorEmpty.apply(this,arguments);
 const ids=new Set((db.trash||[]).filter(t=>window.studioCalendarTrash(t)||window.studioLedgerTrash(t)).map(t=>t.data.project));
 if(!ids.size)return priorEmpty.apply(this,arguments);
 return (async()=>{if(await authorizeOwners([...owners(),...ledgerOwners()].filter(p=>ids.has(p.id))))return priorEmpty.call(this);})();
};
const priorFiles=window.collectBackupFileIds;
if(typeof priorFiles==='function')window.collectBackupFileIds=function(){
 const ids=new Set(priorFiles.apply(this,arguments));
 const add=id=>{if(id)ids.add(id);};
 const addTimeline=x=>{add(x.timelineImageId);for(const id of(x.diaryImageIds||[]))add(id);for(const sub of(x.subitems||[]))for(const id of(sub.imageIds||[]))add(id);};
 for(const p of [...owners(),...ledgerOwners()]){add(p.coverImageId);add(p.specialCoverImageId);}
 for(const x of(db.timeline||[]))if(owns(x.project))addTimeline(x);
 for(const t of(db.trash||[])){
  if(window.studioCalendarTrash(t)){if(t.kind==='pictureDiaries')add(t.data.imageId);if(t.kind==='timeline')addTimeline(t.data);}
  if(t.kind==='project'&&t.data?.project?.projectType==='diary'){
   for(const x of(t.data.items?.pictureDiaries||[]))add(x.imageId);
   for(const x of(t.data.items?.timeline||[]))addTimeline(x);
  }
 }
 return [...ids];
};
const panel=document.createElement('section');
panel.id='studioStandaloneCalendar';panel.className='hidden';
panel.innerHTML='<div class="studioCalendarHeader"><h2>캘린더</h2><div class="studioCalendarButtons"><button type="button" id="studioLedgerMode">가계부 모드</button><button type="button" id="studioCalendarBack">메모 가기</button></div></div><div id="studioCalendarSlot"></div><div id="studioLedgerSlot" class="hidden"></div>';
memo.appendChild(panel);
calendar.classList.remove('subsec','hidden','studioHubEmbedded','studioWorkspaceActive');
panel.querySelector('#studioCalendarSlot').appendChild(calendar);
let opening=false,scrollY=0;

const diarySlot=panel.querySelector('#studioCalendarSlot'),ledgerSlot=panel.querySelector('#studioLedgerSlot'),modeButton=panel.querySelector('#studioLedgerMode');
function clearLedgerSelection(){if(bulkSelection.active)cancelBulkSelection();}
function showMode(next){
 mode=next;
 diarySlot.classList.toggle('hidden',mode!=='diary');
 ledgerSlot.classList.toggle('hidden',mode!=='ledger');
 modeButton.textContent=mode==='ledger'?'캘린더 모드':'가계부 모드';
 if(mode==='ledger')window.studioShowLedgerView('calendar');
 else{ledgerSlot.replaceChildren();renderDiaryCalendar();}
}
window.studioRenderLedgerView=function(){
 if(!window.studioLedgerActive())return;
 if(ledgerView==='day')renderLedgerDay();
 else if(ledgerView==='calculator')renderLedgerCalculator();
 else renderLedgerCalendar();
};
window.studioShowLedgerView=function(view){
 if(!window.studioLedgerActive())return;
 clearLedgerSelection();
 ledgerView=['day','calculator'].includes(view)?view:'calendar';
 const host=document.createElement('div');
 host.id={calendar:'studioLedgerCalendar',day:'studioLedgerDay',calculator:'studioLedgerCalculator'}[ledgerView];
 ledgerSlot.replaceChildren();
 if(ledgerView!=='calendar'){
  const back=document.createElement('button');back.type='button';back.className='studioLedgerViewBack';back.textContent='← 가계부 캘린더';
  back.onclick=()=>window.studioShowLedgerView('calendar');ledgerSlot.appendChild(back);
 }
 ledgerSlot.appendChild(host);
 if(ledgerView==='calculator')window.studioSetLedgerCalculatorDate?.(ledgerSelectedDate);
 if(ledgerView==='calendar'&&ledgerSelectedDate){const p=diaryCalendarParseDate(ledgerSelectedDate);if(p)ledgerCalendarCursor=new Date(p.y,p.m,1);}
 window.studioRenderLedgerView();window.scrollTo(0,0);
};
modeButton.onclick=async()=>{
 if(opening||!active())return;
 opening=true;
 try{
  if(mode==='diary'){
   const original=db;
   if(!(await authorizeOwners(ledgerOwners()))||db!==original||!active())return;
   window.diaryCancelSelection?.();
   ledgerSelectedDate=diaryCalendarSelected||diaryCalendarToday();
   showMode('ledger');
  }else{
   clearLedgerSelection();
   const day=ledgerSelectedDate;
   if(day){diaryCalendarSelected=day;const p=diaryCalendarParseDate(day);if(p)diaryCalendarCursor={y:p.y,m:p.m};}
   showMode('diary');
  }
 }finally{opening=false;}
};
const previousDeleteBulk=deleteBulkSelection;
deleteBulkSelection=function(){
 if(!window.studioLedgerActive())return previousDeleteBulk.apply(this,arguments);
 const rows=[...bulkSelection.items.values()].filter(t=>t.kind==='ledgerEntries'||t.kind==='ledgerMemos').map(t=>({kind:t.kind,data:(db[t.kind]||[]).find(x=>x.id===t.id&&ledgerOwns(x.project))})).filter(t=>t.data);
 if(!rows.length)return cancelBulkSelection();
 if(!confirm(rows.length+'개 내역을 휴지통으로 이동하시겠습니까?'))return;
 for(const t of rows){db.trash.unshift({id:uid(),kind:t.kind,data:t.data,deletedAt:Date.now()});db[t.kind]=db[t.kind].filter(x=>x.id!==t.data.id);}
 window.studioRefreshLedgerSavings?.();persist();cancelBulkSelection();window.studioRenderLedgerView();renderTrash();
};

function leave(){
 if(!memo.classList.contains('studioCalendarActive'))return;
 window.diaryCancelSelection?.();clearLedgerSelection();window.ledgerRegistrationClose?.();
 mode='diary';ledgerView='calendar';modeButton.textContent='가계부 모드';ledgerSlot.replaceChildren();ledgerSlot.classList.add('hidden');diarySlot.classList.remove('hidden');
 memo.classList.remove('studioCalendarActive');panel.classList.add('hidden');
 calendar.replaceChildren();
 window.refreshStandaloneMemoViewport?.();
 if(!memo.classList.contains('hidden'))requestAnimationFrame(()=>{if(!active())window.scrollTo(0,scrollY);});
}
window.studioCloseCalendar=leave;
window.studioOpenCalendar=async function(date,scheduleId){
 if(opening)return false;
 opening=true;
 try{
  if(!active()){
   const initialDb=db;
   if(!(await authorizeOwners(owners())))return false;
   if(db!==initialDb)return false;
   if(memo.classList.contains('hidden')){
    window.studioSwitchPage('memo');
    if(memo.classList.contains('hidden'))return false;
   }
   scrollY=window.scrollY;
   document.activeElement?.blur?.();
   memo.classList.add('studioCalendarActive');panel.classList.remove('hidden');
   calendar.classList.remove('hidden');
  }
  if(mode==='ledger'){clearLedgerSelection();showMode('diary');}
  if(date)diaryCalendarSelect(date);else renderDiaryCalendar();
  window.scrollTo(0,0);
  if(scheduleId)previewDiarySchedule(scheduleId);
  return true;
 }finally{opening=false;}
};
memo.querySelector('#standaloneCalendarOpen').onclick=()=>window.studioOpenCalendar();
panel.querySelector('#studioCalendarBack').onclick=leave;
const priorBack=window.handleNativeBack;
window.handleNativeBack=function(){
 if(active()&&document.getElementById('modal')?.classList.contains('hidden')){
  if(document.getElementById('ledgerRegistrationOverlay')){window.ledgerRegistrationClose?.();return 'handled';}
  if(mode==='ledger'&&bulkSelection.active){clearLedgerSelection();return 'handled';}
  if(mode==='ledger'&&ledgerView!=='calendar'){window.studioShowLedgerView('calendar');return 'handled';}
  if(document.getElementById('diarySelectionBar')?.classList.contains('show')){window.diaryCancelSelection?.();return 'handled';}
  leave();return 'handled';
 }
 return typeof priorBack==='function'?priorBack.apply(this,arguments):'exit';
};
document.addEventListener('click',e=>{if(active()&&e.target.closest('#studioBottomNav [data-studio-nav]'))leave();},true);
new MutationObserver(()=>{if(memo.classList.contains('hidden'))leave();}).observe(memo,{attributes:true,attributeFilter:['class']});
const priorRender=renderAll;
renderAll=function(){const result=priorRender.apply(this,arguments);if(window.studioCalendarActive())renderDiaryCalendar();else if(window.studioLedgerActive())window.studioRenderLedgerView();return result;};
const oldNotification=window.openAlarmProjectFromNotification;
window.openAlarmProjectFromNotification=function(id){if(owner(id))return window.studioOpenCalendar();return oldNotification?.apply(this,arguments);};
const needsMigration=(db.projects||[]).some(p=>p.projectType==='diary'||p.projectType==='ledger');
migrateCalendar(db);if(needsMigration){persist();renderAll();}
})();
