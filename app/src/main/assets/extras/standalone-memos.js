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
function memoColors(value){
 const hex=palette.find(p=>p[0]===value)?.[0];if(!hex)return null;
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=0.04045?x/12.92:Math.pow((x+0.055)/1.055,2.4));
 const lum=rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;
 return {bg:hex,ink:lum>0.179?'#000000':'#ffffff'};
}
function paint(el,value){const c=memoColors(value);if(c){el.classList.add('standaloneMemoColored');el.style.setProperty('--memo-color',c.bg);el.style.setProperty('--memo-ink',c.ink);}}
host.innerHTML='<div class="standaloneMemoHeader"><h2>메모</h2><input id="standaloneMemoSearch" type="search" placeholder="메모 검색..." aria-label="메모 검색"></div><div id="standaloneMemoList"></div><div class="standaloneMemoComposer"><div id="standaloneMemoPalette" class="standaloneMemoPalette" role="group" aria-label="메모 색상"></div><div class="standaloneMemoInputRow"><textarea id="standaloneMemoInput" rows="2" placeholder="간단한 메모를 작성하세요..." aria-label="메모 내용"></textarea><button type="button" class="primary" id="standaloneMemoSave">저장</button></div></div>';
const list=host.querySelector('#standaloneMemoList'),search=host.querySelector('#standaloneMemoSearch'),input=host.querySelector('#standaloneMemoInput');
const paletteHost=host.querySelector('#standaloneMemoPalette');
for(const [value,label,swatch] of palette){
 const b=document.createElement('button');b.type='button';b.className='standaloneMemoSwatch';b.style.setProperty('--swatch',swatch);b.dataset.color=value;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(value===selectedColor));b.title=label;
 b.onclick=()=>{selectedColor=value;for(const item of paletteHost.children)item.setAttribute('aria-pressed',String(item.dataset.color===value));};paletteHost.append(b);
}
function makeCard(m){
 const card=document.createElement('article');card.className='standaloneMemoCard card';paint(card,m.color);
 const content=document.createElement('button');content.type='button';content.className='standaloneMemoBody';content.textContent=hiddenMemo(m)?'🔒 잠긴 메모':m.text||'';content.onclick=()=>preview(m.id);
 const foot=document.createElement('div');foot.className='standaloneMemoFoot';
 const date=document.createElement('span');date.className='meta';date.textContent=fmt(m.created||m.updated);
 const actions=document.createElement('div');actions.className='standaloneMemoCardActions';
 const editButton=document.createElement('button');editButton.type='button';editButton.textContent='수정';editButton.onclick=()=>edit(m.id);
 const deleteButton=document.createElement('button');deleteButton.type='button';deleteButton.textContent='삭제';deleteButton.className='standaloneMemoDeleteSmall';deleteButton.onclick=()=>remove(m.id);
 actions.append(editButton,deleteButton);foot.append(date,actions);card.append(content,foot);return card;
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
 list.replaceChildren();
 if(!rows.length){const e=document.createElement('div');e.className='empty';e.textContent=q?'검색 결과가 없습니다.':'아직 작성한 메모가 없습니다.';list.append(e);}
 else{const cols=[document.createElement('div'),document.createElement('div')];cols.forEach(c=>c.className='standaloneMemoColumn');rows.forEach((m,i)=>cols[i%2].append(makeCard(m)));list.append(...cols);}
 requestAnimationFrame(fit);
}
window.renderStandaloneMemos=render;
function save(){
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
new MutationObserver(()=>{if(!host.classList.contains('hidden'))render();}).observe(host,{attributes:true,attributeFilter:['class']});
const previousRenderAll=renderAll;renderAll=function(){const result=previousRenderAll.apply(this,arguments);if(!host.classList.contains('hidden'))render();return result;};
const needsMigration=(db.projects||[]).some(p=>p.projectType==='memo');
migrate(db);if(needsMigration){persist();renderAll();}render();
})();
