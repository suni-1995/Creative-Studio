
(function(){
 const TYPES=['All','본편','외전','IF','기타'];let active='All';
 const baseSetup=setupSections,baseRender=renderSerials,baseNew=newSerial;
 function creative(){return !!currentProjectId&&['advanced','general','short','fanwork'].includes(currentProjectType())}
 function category(x){const t=String(x?.writingType||'').trim();return TYPES.includes(t)?t:(t==='잡썰'?'기타':'본편')}
 function layout(){
  if(!creative())return;
  const host=document.getElementById('projectSerials');if(!host)return;
  const head=[...host.querySelectorAll('.toolbar')].find(e=>e.querySelector('h3'));if(!head)return;
  head.classList.add('serialUnifiedHead');
  const add=[...head.querySelectorAll('button')].find(b=>b.textContent.includes('새 항목'));
  if(add){
   let actions=head.querySelector('.serialUnifiedActions');if(!actions){actions=document.createElement('div');actions.className='serialUnifiedActions';head.append(actions)}
   // v2.4.6: 파일 내부에서 직접 정렬하므로 상단 헤더의 '순서 정렬' 버튼은 두지 않는다.
   for(const [id,label,fn] of [['serialUnifiedFile','파일 관리','fix28OpenSerialFolderManager']]){
    let b=document.getElementById(id);if(!b){b=document.createElement('button');b.id=id;b.type='button';b.textContent=label;b.onclick=()=>window[fn]?.()}
    if(b.parentElement!==actions)actions.append(b);
   }
   document.getElementById('serialUnifiedOrder')?.remove();
   if(add.parentElement!==actions)actions.append(add);
  }
  const tag=document.getElementById('serialsTag'),sort=document.getElementById('serialsSort'),search=document.getElementById('serialsSearch');
  if(tag&&sort&&search){
   let row=host.querySelector('.serialUnifiedFilters');if(!row){row=document.createElement('div');row.className='serialUnifiedFilters';head.after(row)}
   for(const select of [tag,sort]){
    const companion=select.nextElementSibling?.classList.contains('appSelectButton')?select.nextElementSibling:null;
    if(select.parentElement!==row)row.append(select);
    if(companion&&companion.parentElement!==row)row.append(companion);
    if(!companion)try{syncAppSelect(select)}catch(_){}
   }
   if(search.parentElement!==row)row.append(search);
  }
  let strip=host.querySelector('.serialCategoryStrip');
  if(!strip){strip=document.createElement('div');strip.className='serialCategoryStrip';(host.querySelector('.serialUnifiedFilters')||head).after(strip)}
  for(const t of TYPES){
   let b=[...strip.children].find(x=>x.dataset.serialCategory===t);
   if(!b){b=document.createElement('button');b.type='button';b.dataset.serialCategory=t;b.textContent=t;strip.append(b)}
   b.classList.toggle('active',t===active);b.onclick=()=>{active=t;renderSerials()};
  }
 }
 setupSections=function(){const r=baseSetup();active='All';queueMicrotask(layout);return r};
 renderSerials=function(){
  const r=baseRender.apply(this,arguments);
  if(!creative())return r;
  layout();
  const list=document.getElementById('serialsList');if(!list)return r;
  if(active!=='All'){
   for(const card of list.querySelectorAll('.item')){
    const id=(card.getAttribute('data-bulk-id')||card.getAttribute('onclick')?.match(/viewSerial\('([^']+)'/)?.[1]);
    const doc=(db.serials||[]).find(x=>x.id===id&&x.project===currentProjectId);
    if(doc&&category(doc)!==active)card.remove();
   }
   for(const folder of list.querySelectorAll('.serialFolderPanel')){
    const count=folder.querySelectorAll('.groupPanelItemsScroll .item').length;
    if(!count){folder.remove();continue}
    const meta=folder.querySelector('.fix28SerialFolderCount');if(meta)meta.textContent=count+'화';
   }
   for(const loose of list.querySelectorAll('.fix28SerialUnfiled'))if(!loose.querySelector('.item'))loose.remove();
  }
  return r;
 };
 newSerial=function(){
  const result=baseNew.apply(this,arguments);
  if(!creative())return result;
  setTimeout(()=>{
   const sel=document.getElementById('serialWritingType');if(!sel)return;
   for(const o of [...sel.options])if(o.value==='잡썰'||o.textContent.trim()==='잡썰')o.remove();
   if(sel.value==='잡썰')sel.value='기타';
   try{syncAppSelect(sel)}catch(_){}
  },0);
  return result;
 };
 // Workspace breadcrumb is created by a separate late-bound navigation handler.
 const view=document.getElementById('projectView');
 if(view)view.addEventListener('click',e=>{
  if(!e.target.closest('[data-hub-open="stories"]'))return;
  setTimeout(()=>{
   // v3.1.4: 121이 이미 '장문'으로 맞춰 두므로 바뀔 때만 고친다(textContent 재대입은 텍스트 노드를 다시 만들어 10ms 뒤 깜박임).
   const back=document.getElementById('studioWorkspaceBack');
   if(back&&back.textContent.includes('썰 / 장문'))back.textContent=back.textContent.replace('썰 / 장문','장문');
  },10);
 });
})();
