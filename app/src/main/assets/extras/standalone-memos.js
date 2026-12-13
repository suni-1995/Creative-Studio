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
function memoColors(value){
 const hex=palette.find(p=>p[0]===value)?.[0];if(!hex)return null;
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=0.04045?x/12.92:Math.pow((x+0.055)/1.055,2.4));
 const lum=rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;
 return {bg:hex,ink:lum>0.179?'#000000':'#ffffff'};
}
const lightMemoColors={'#a84b54':'#f6cbd0','#b56836':'#f9d9bc','#e2c46c':'#fff0b3','#638e69':'#cde8cd','#5988b8':'#cfe4fa','#414b89':'#d6daf5','#8c6bb1':'#e6d5f5','#25252b':'#d7d7df'};
function paint(el,value){const c=memoColors(value);if(c){el.classList.add('standaloneMemoColored');el.style.setProperty('--memo-color',c.bg);el.style.setProperty('--memo-ink',c.ink);el.style.setProperty('--memo-light-color',lightMemoColors[value]||c.bg);}}
host.innerHTML='<div class="standaloneMemoHeader"><h2>메모</h2><input id="standaloneMemoSearch" type="search" placeholder="메모 검색..." aria-label="메모 검색"><button type="button" id="standaloneCalendarOpen">캘린더 가기</button></div><div id="standaloneMemoList"></div><div class="standaloneMemoComposer"><div class="standaloneMemoSelectionBar hidden" id="standaloneMemoSelectionBar"><button type="button" id="standaloneMemoSelectionClose">닫기</button><button type="button" id="standaloneMemoSelectAll">모두선택</button><button type="button" class="danger" id="standaloneMemoDeleteSelected">전체삭제</button></div><div id="standaloneMemoPalette" class="standaloneMemoPalette" role="group" aria-label="메모 색상"></div><div class="standaloneMemoInputRow"><textarea id="standaloneMemoInput" rows="2" placeholder="간단한 메모를 작성하세요..." aria-label="메모 내용"></textarea><button type="button" class="primary" id="standaloneMemoSave">저장</button></div></div>';
const list=host.querySelector('#standaloneMemoList'),search=host.querySelector('#standaloneMemoSearch'),input=host.querySelector('#standaloneMemoInput');
const paletteHost=host.querySelector('#standaloneMemoPalette');
for(const [value,label,swatch] of palette){
 const b=document.createElement('button');b.type='button';b.className='standaloneMemoSwatch';b.style.setProperty('--swatch',swatch);b.style.setProperty('--swatch-light',lightMemoColors[value]||'#e4e1e8');b.dataset.color=value;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(value===selectedColor));b.title=label;
 b.onclick=()=>{selectedColor=value;for(const item of paletteHost.children)item.setAttribute('aria-pressed',String(item.dataset.color===value));};paletteHost.append(b);
}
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
function makeCard(m){
 const card=document.createElement('article');card.className='standaloneMemoCard card';card.dataset.memoId=m.id;paint(card,m.color);
 const content=document.createElement('button');content.type='button';content.className='standaloneMemoBody';const excerpt=document.createElement('span');excerpt.className='standaloneMemoExcerpt';excerpt.textContent=hiddenMemo(m)?'🔒 잠긴 메모':m.text||'';content.append(excerpt);content.onclick=()=>preview(m.id);
 const foot=document.createElement('div');foot.className='standaloneMemoFoot';
 const date=document.createElement('span');date.className='meta';date.textContent=fmt(m.created||m.updated);
 const actions=document.createElement('div');actions.className='standaloneMemoCardActions';
 const editButton=document.createElement('button');editButton.type='button';editButton.textContent='수정';editButton.onclick=()=>edit(m.id);
 actions.append(editButton);foot.append(date,actions);card.append(content,foot);card.addEventListener('click',e=>{if(!e.target.closest('button'))preview(m.id);});return card;
}
function fit(){
 if(host.classList.contains('hidden'))return;
 const nav=document.getElementById('studioBottomNav'),vv=window.visualViewport;
 const inset=vv?Math.max(0,window.innerHeight-vv.height-vv.offsetTop):0;
 const composer=host.querySelector('.standaloneMemoComposer');
 host.style.setProperty('--memo-bottom',Math.ceil((nav?.getBoundingClientRect().height||64)+inset)+'px');
 host.style.setProperty('--memo-composer-height',Math.ceil(composer.getBoundingClientRect().height)+'px');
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
 const body=editing?'<textarea id="standaloneMemoEdit" aria-label="메모 내용">'+esc(m.text||'')+'</textarea>':'<div class="standaloneMemoPreviewText">'+esc(m.text||'')+'</div><div class="meta standaloneMemoPreviewDate">'+esc(fmt(m.created||m.updated))+'</div>';
 openModal('<div class="stack standaloneMemoDialog"><h2>'+title+'</h2>'+body+'<div class="standaloneMemoDialogActions"><button type="button" id="standaloneMemoDialogClose">닫기</button><button type="button" class="primary" id="standaloneMemoDialogPrimary">'+(editing?'저장':'수정')+'</button><button type="button" class="danger" id="standaloneMemoDialogDelete">삭제</button></div></div>');
 const dialog=document.querySelector('#modalCard .standaloneMemoDialog');
 if(!editing)paint(dialog.querySelector('.standaloneMemoPreviewText'),m.color);
 document.getElementById('standaloneMemoDialogClose').onclick=()=>closeModal();
 document.getElementById('standaloneMemoDialogDelete').onclick=()=>remove(m.id,true);
 document.getElementById('standaloneMemoDialogPrimary').onclick=()=>{
   if(!editing){modalMemo(m,true);return;}
   const value=document.getElementById('standaloneMemoEdit').value.trim();if(!value)return;
   const previous={text:m.text,updated:m.updated};m.text=value;m.updated=Date.now();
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
function migrateCalendar(d){
 if(!Array.isArray(d[archive]))d[archive]=[];
 const old=(d.projects||[]).filter(p=>p.projectType==='diary');
 const seen=new Set(d[archive].map(p=>p.id));
 for(const p of old)if(!seen.has(p.id)){d[archive].push({...p});seen.add(p.id);}
 if(old.length)d.projects=d.projects.filter(p=>p.projectType!=='diary');
 return d;
}
const previousNormalizeCalendar=normalize;
normalize=function(d){return migrateCalendar(previousNormalizeCalendar(d));};
const previousPersistCalendar=persist;
persist=function(){migrateCalendar(db);return previousPersistCalendar.apply(this,arguments);};
const owners=()=>db[archive]||[];
const owner=id=>owners().find(p=>p.id===id);
const owns=id=>id===calendarId||!!owner(id);
const active=()=>memo.classList.contains('studioCalendarActive')&&!memo.classList.contains('hidden');
window.studioCalendarActive=active;
window.studioCalendarOwns=owns;
window.studioCalendarRecordOwner=old=>active()?(owns(old)?old:calendarId):currentProjectId;
window.studioCalendarTrash=t=>calendarKinds.has(t?.kind)&&owns(t.data?.project);
window.studioCalendarTrashTitle=t=>{const p=owner(t.data?.project);return p&&(p.lockEnabled||p.secretMode)?'잠긴 캘린더 기록':String(t.data?.title||'캘린더 기록');};
async function authorize(p){return !p?.lockEnabled||!!(await window.requestStandaloneCalendarPin?.(p));}
async function authorizeOwners(list){for(const p of list)if(!(await authorize(p)))return false;return true;}
const priorRestore=window.restoreTrash,priorPurge=window.purgeTrash,priorEmpty=window.emptyTrash;
window.restoreTrash=function(id){
 const t=(db.trash||[]).find(x=>x.id===id);
 if(!window.studioCalendarTrash(t)||currentProjectId)return priorRestore.apply(this,arguments);
 return (async()=>{if(!(await authorize(owner(t.data.project))))return;
 await priorRestore.call(this,id);
 if(t.kind==='diarySchedules'&&!(db.trash||[]).some(x=>x.id===id))window.studioRearmCalendarSchedule?.(t.data);
 })();
};
window.purgeTrash=function(id){
 const t=(db.trash||[]).find(x=>x.id===id);
 if(!window.studioCalendarTrash(t)||currentProjectId)return priorPurge.apply(this,arguments);
 return (async()=>{if(await authorize(owner(t.data.project)))return priorPurge.call(this,id);})();
};
window.emptyTrash=function(){
 if(currentProjectId)return priorEmpty.apply(this,arguments);
 const ids=new Set((db.trash||[]).filter(window.studioCalendarTrash).map(t=>t.data.project));
 if(!ids.size)return priorEmpty.apply(this,arguments);
 return (async()=>{if(await authorizeOwners(owners().filter(p=>ids.has(p.id))))return priorEmpty.call(this);})();
};
const priorFiles=window.collectBackupFileIds;
if(typeof priorFiles==='function')window.collectBackupFileIds=function(){
 const ids=new Set(priorFiles.apply(this,arguments));
 const add=id=>{if(id)ids.add(id);};
 const addTimeline=x=>{add(x.timelineImageId);for(const id of(x.diaryImageIds||[]))add(id);for(const sub of(x.subitems||[]))for(const id of(sub.imageIds||[]))add(id);};
 for(const p of owners()){add(p.coverImageId);add(p.specialCoverImageId);}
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
panel.innerHTML='<div class="studioCalendarHeader"><h2>캘린더</h2><button type="button" id="studioCalendarBack">메모 가기</button></div><div id="studioCalendarSlot"></div>';
memo.appendChild(panel);
calendar.classList.remove('subsec','hidden','studioHubEmbedded','studioWorkspaceActive');
panel.querySelector('#studioCalendarSlot').appendChild(calendar);
let opening=false,scrollY=0;
function leave(){
 if(!memo.classList.contains('studioCalendarActive'))return;
 window.diaryCancelSelection?.();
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
  if(document.getElementById('diarySelectionBar')?.classList.contains('show')){window.diaryCancelSelection?.();return 'handled';}
  leave();return 'handled';
 }
 return typeof priorBack==='function'?priorBack.apply(this,arguments):'exit';
};
document.addEventListener('click',e=>{if(active()&&e.target.closest('#studioBottomNav [data-studio-nav]'))leave();},true);
new MutationObserver(()=>{if(memo.classList.contains('hidden'))leave();}).observe(memo,{attributes:true,attributeFilter:['class']});
const priorRender=renderAll;
renderAll=function(){const result=priorRender.apply(this,arguments);if(active())renderDiaryCalendar();return result;};
const oldNotification=window.openAlarmProjectFromNotification;
window.openAlarmProjectFromNotification=function(id){if(owner(id))return window.studioOpenCalendar();return oldNotification?.apply(this,arguments);};
const needsMigration=(db.projects||[]).some(p=>p.projectType==='diary');
migrateCalendar(db);if(needsMigration){persist();renderAll();}
})();
