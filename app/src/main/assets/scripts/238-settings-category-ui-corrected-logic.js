
(function(){
 const TYPES=['All','세계관','지역','조직','종족','아이템','분류','스킬','기타'];
 let active='All';
 const baseSetup=setupSections,baseRender=renderSettings,baseList=listData,baseNew=newSetting,baseSave=saveSetting;
 const baseManager=openManagedGroupManager,baseOptions=managedGroupOptions;
 function creative(){return !!currentProjectId && ['advanced','general','short','fanwork'].includes(currentProjectType())}
 function cat(x){return TYPES.includes(x?.type)?x.type:'기타'}
 function groups(){return (db.settingGroups||[]).filter(g=>g.project===currentProjectId)}
 function decorate(){
  if(!creative())return;
  const host=document.getElementById('projectSettings'),head=host?.querySelector('.toolbar');if(!head)return;
  head.classList.add('settingsMainHeader');
  const add=[...host.querySelectorAll('button')].find(b=>(b.textContent||'').trim()==='+ 새 항목');
  if(add){
   let actions=head.querySelector('.settingsHeaderActions');
   if(!actions){actions=document.createElement('div');actions.className='settingsHeaderActions';head.append(actions)}
   const sort=document.getElementById('fix25Sort_settings');if(sort&&sort.parentElement!==actions)actions.append(sort);
   let manage=document.getElementById('settingsSingleGroupButton');
   if(!manage){manage=document.createElement('button');manage.id='settingsSingleGroupButton';manage.type='button';manage.textContent='그룹 관리';manage.onclick=()=>openManagedGroupManager('settings')}
   if(manage.parentElement!==actions)actions.append(manage);
   if(add.parentElement!==actions)actions.append(add);
  }
  host.querySelector('#settingGroupManageBar')?.remove();
  const tag=document.getElementById('settingsTag'),sort=document.getElementById('settingsSort'),search=document.getElementById('settingsSearch');
  if(tag&&sort&&search){
   let line=host.querySelector('.settingsFilterLine');
   if(!line){line=document.createElement('div');line.className='settingsFilterLine';head.after(line)}
   for(const select of [tag,sort]){
    // Native selects are hidden by the existing custom-select system. Move their visible companions too.
    const companion=select.nextElementSibling?.classList.contains('appSelectButton')?select.nextElementSibling:null;
    if(select.parentElement!==line)line.append(select);
    if(companion&&companion.parentElement!==line)line.append(companion);
    else try{syncAppSelect(select)}catch(_){}
   }
   if(search.parentElement!==line)line.append(search);
   for(const toolbar of [...host.querySelectorAll('.toolbar')])if(toolbar!==head&&!toolbar.contains(tag)&&!toolbar.contains(sort)&&!toolbar.contains(search))toolbar.classList.add('settingsOldFilterToolbar');
  }
  let strip=host.querySelector('.settingsCategoryStrip');
  if(!strip){strip=document.createElement('div');strip.className='settingsCategoryStrip';(host.querySelector('.settingsFilterLine')||head).after(strip)}
  for(const type of TYPES){
   let btn=[...strip.children].find(b=>b.dataset.category===type);
   if(!btn){btn=document.createElement('button');btn.type='button';btn.dataset.category=type;btn.textContent=type;strip.append(btn)}
   btn.classList.toggle('active',type===active);
   btn.onclick=()=>{active=type;resetLimit('settings');renderSettings()};
  }
 }
 setupSections=function(){const r=baseSetup();active='All';decorate();return r};
 // Reapply after project navigation recreates the settings markup.
 const baseOpenProject=typeof openProject==='function'?openProject:null;
 if(baseOpenProject)openProject=function(){const result=baseOpenProject.apply(this,arguments);queueMicrotask(()=>{if(creative()){decorate();renderSettings()}});return result};
 document.addEventListener('click',function(e){if(e.target.closest('[data-setting-category]'))return;const host=document.getElementById('projectSettings');if(host&&!host.classList.contains('hidden')&&creative()&&!host.querySelector('.settingsCategoryStrip'))queueMicrotask(()=>{decorate();renderSettings()})},true);
 listData=function(kind,fields){const result=baseList(kind,fields);return kind==='settings'&&creative()&&active!=='All'?result.filter(x=>cat(x)===active):result};
 function item(x){return '<div class="item '+(x.favorite?'favorite':'')+'" onclick="viewDoc(\'settings\',\''+x.id+'\')">'+itemTop(x.title,creativeStatusValue(x.status),esc(x.type)+' · '+fmt(x.updated),'settings',x)+'<div class="itemBody">'+tags(x.tags)+'<div class="chips">'+linkedChips(x.linkedIds)+'</div><div class="snippet">'+esc(x.body||'내용 없음')+'</div></div></div>'}
 renderSettings=function(){
  if(!creative())return baseRender();
  // Keep the existing input node stable while typing; rebuilding the toolbar blurs Android keyboards.
  // Keep the existing direct-sort interface intact.
  if(document.getElementById('fix25Sort_settings')?.textContent?.trim()==='정렬 완료')return baseRender();
  const arr=listData('settings',['title','type','tags','body','status','group']);
  const host=document.getElementById('settingsList');if(!host)return;
  const byGroup=new Map(),plain=[];
  for(const x of arr){const name=String(x.group||'').trim();if(!name){plain.push(x);continue}if(!byGroup.has(name))byGroup.set(name,[]);byGroup.get(name).push(x)}
  const rendered=plain.map(item).join('');
  // Show all saved groups in All, and only matching groups in a category.
  const visibleGroups=groups().filter(g=>active==='All'||g.category===active||(!g.category&&(db.settings||[]).some(x=>x.project===currentProjectId&&x.group===g.name&&cat(x)===active)));
  const panels=visibleGroups.map(g=>{
   const docs=(byGroup.get(g.name)||[]).filter(x=>active==='All'||cat(x)===active);
   byGroup.delete(g.name);
   return window.settingsGroupPanelHtml('settings',g.id,esc(g.name),docs.length+'개',docs.map(item).join(''),g.linkedIds||[],'',g.externalLinks||[]);
  }).join('')+[...byGroup].map(([name,docs])=>window.settingsGroupPanelHtml('settings',name,esc(name),docs.length+'개',docs.map(item).join(''),[])).join('');
  host.innerHTML=rendered+panels||'<div class="empty">등록된 설정 문서가 없습니다.</div>';
 };
 function chosen(){return document.getElementById('stype')?.value|| (active==='All'?'세계관':active)}
 managedGroupOptions=function(kind,selected=''){
  if(kind!=='settings'||!creative())return baseOptions(kind,selected);
  const type=chosen();
  const available=groups().filter(g=>g.category===type||(!g.category&&(db.settings||[]).some(x=>x.project===currentProjectId&&x.group===g.name&&cat(x)===type)));
  return '<option value="">그룹 없음</option>'+available.map(g=>'<option value="'+esc(g.name)+'" '+(selected===g.name?'selected':'')+'>'+esc(g.name)+'</option>').join('');
 };
 function updateEditorGroups(){
  const sel=document.getElementById('sgroup');if(!sel)return;
  const previous=sel.value;
  if(sel.tagName!=='SELECT'){const replacement=document.createElement('select');replacement.id='sgroup';sel.replaceWith(replacement)}
  const target=document.getElementById('sgroup');
  target.innerHTML=managedGroupOptions('settings',previous);
  if([...target.options].some(o=>o.value===previous))target.value=previous;
  else if(previous){target.insertAdjacentHTML('beforeend','<option value="'+esc(previous)+'">'+esc(previous)+' (기존 소속 · 변경 필요)</option>');target.value=previous}
  try{syncAppSelect(target)}catch(_){}
 }
 newSetting=async function(x){
  const obj=typeof x==='string'?decodeObj(x):x;
  const r=await baseNew(x);if(!creative())return r;
  const type=document.getElementById('stype');
  if(type){
   for(const o of [...type.options])if(o.value==='연표'||o.textContent==='연표')o.remove();
   if(!obj&&active!=='All')type.value=active;
   type.addEventListener('change',updateEditorGroups);
   try{syncAppSelect(type)}catch(_){}
  }
  updateEditorGroups();return r;
 };
 saveSetting=function(id){
  if(creative()){
   const g=groups().find(g=>g.name===document.getElementById('sgroup')?.value);
   const chosenGroup=document.getElementById('sgroup')?.value||'';
   const docType=document.getElementById('stype')?.value;
   if(chosenGroup&&(!g|| (g.category&&g.category!==docType)||(!g.category&&(db.settings||[]).some(x=>x.project===currentProjectId&&x.group===chosenGroup&&cat(x)!==docType)))){alert('해당 분류에 속하는 그룹만 선택할 수 있습니다.');return}
  }
  return baseSave(id);
 };
 openManagedGroupManager=function(kind){
  if(kind!=='settings'||!creative())return baseManager(kind);
  const current=active==='All'?'세계관':active;
  openModal('<div class="stack"><h2>그룹 관리</h2><select id="settingGroupCategory" onchange="settingsGroupRefresh()">'+TYPES.slice(1).map(t=>'<option value="'+t+'" '+(t===current?'selected':'')+'>'+t+'</option>').join('')+'</select><div class="row"><input id="settingGroupNewName" placeholder="그룹 이름"><button class="primary" onclick="settingsGroupAdd()">+ 그룹 추가</button></div><div id="settingsGroupRows"></div><div class="right"><button onclick="closeModal()">닫기</button></div></div>');
  try{syncAppSelect(document.getElementById('settingGroupCategory'))}catch(_){}
  settingsGroupRefresh();
 };
 window.settingsGroupRefresh=function(){
  const type=document.getElementById('settingGroupCategory')?.value,el=document.getElementById('settingsGroupRows');if(!el)return;
  const arr=groups().filter(g=>g.category===type||(!g.category&&(db.settings||[]).some(x=>x.project===currentProjectId&&x.group===g.name&&cat(x)===type)));
  el.innerHTML=arr.map(g=>'<div class="managedGroupRow settingsManagedGroupRow"><b>'+esc(g.name)+'</b><button onclick="openGroupLinksModal(\'settings\',\''+g.id+'\')">수정</button><button class="danger" onclick="settingsGroupDelete(\''+g.id+'\')">삭제</button></div>').join('')||'<div class="empty">이 분류에 그룹이 없습니다.</div>';
 };
 window.settingsGroupAdd=function(){
  const name=document.getElementById('settingGroupNewName')?.value.trim(),type=document.getElementById('settingGroupCategory')?.value;
  if(!name)return;
  if(groups().some(g=>g.name===name))return alert('이미 사용 중인 그룹 이름입니다.');
  if(!Array.isArray(db.settingGroups))db.settingGroups=[];
  db.settingGroups.push({id:uid(),name,category:type,project:currentProjectId,created:Date.now(),linkedIds:[]});
  persist();settingsGroupRefresh();renderSettings();
 };
 window.settingsGroupDelete=function(id){
  const g=groups().find(g=>g.id===id);if(!g||!confirm('그룹을 삭제할까요? 문서는 유지됩니다.'))return;
  for(const x of db.settings)if(x.project===currentProjectId&&x.group===g.name)x.group='';
  db.settingGroups=db.settingGroups.filter(x=>x.id!==id);persist();settingsGroupRefresh();renderSettings();
 };
 const originalGroupSave=window.saveGroupLinksModal;
 if(typeof originalGroupSave==='function')window.saveGroupLinksModal=function(kind,id){
  const category=kind==='settings'?(groups().find(g=>g.id===id)?.category||document.getElementById('settingGroupCategory')?.value||active):'';
  const result=originalGroupSave.apply(this,arguments);
  if(kind==='settings'&&category&&category!=='All'){
   const g=groups().find(g=>g.id===id);if(g&&!g.category){g.category=category;persist()}
  }
  return result;
 };
})();
