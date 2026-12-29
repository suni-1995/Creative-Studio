
(function(){
 // ===== v3.0.0: 설정 2탭 분리 ([세계관 설정] | [기본 설정]) =====
 // - 세계관 설정: 세계관 · 지역 · 종족 · 분류 · 문화 · 법칙
 // - 기본 설정: 조직 · 아이템 · 스킬 · 직업 · 특수 · 기타
 // - 탭 전환 시 목록 필터링, 탭 안의 분류 칩(전체 + 6종)으로 세부 필터, '+ 새 항목'은 현재 탭/분류에 맞는 종류가 기본 선택된다.
 // - 기존 설정 데이터(category/type)는 100% 보존하고, 알 수 없는 구 카테고리는 '기타'(기본 설정)로 안전하게 처리한다.
 const TABS=[
  {key:'world',label:'세계관 설정',types:['세계관','지역','종족','분류','문화','법칙','계급']}, // v3.3.0: 계급 추가
  {key:'basic',label:'기본 설정',types:['조직','아이템','스킬','직업','특수','기타']}
 ];
 const ALL_TYPES=TABS.flatMap(t=>t.types);
 let activeTab='world';
 let activeCat='All';
 let stateProject=null;
 const baseSetup=setupSections,baseRender=renderSettings,baseList=listData,baseNew=newSetting,baseSave=saveSetting;
 const baseManager=openManagedGroupManager,baseOptions=managedGroupOptions;
 function creative(){return !!currentProjectId && ['advanced','general','short','fanwork'].includes(currentProjectType())}
 function tabDef(key){return TABS.find(t=>t.key===key)||TABS[0]}
 function tabTypes(key){return tabDef(key).types}
 function tabOfType(type){return TABS[0].types.includes(type)?'world':'basic'}
 function tabLabelOf(type){return tabDef(tabOfType(cat({type}))).label}
 function cat(x){return ALL_TYPES.includes(x?.type)?x.type:'기타'}
 function groups(){return (db.settingGroups||[]).filter(g=>g.project===currentProjectId)}
 function allowedTypes(){return activeCat!=='All'?[activeCat]:tabTypes(activeTab)}
 function groupInView(g,allowed){
  // v3.6.5: 이 프로젝트에 항목이 있는 그룹은 항목의 분류(탭)로 소속을 판단한다 — 다른 탭에만 항목이 있는 그룹이
  //          현재 탭에 0개로 섞이지 않게. 프로젝트에 항목이 아예 없는 빈 그룹은 저장된 분류(없으면 현재 탭)로 보여 준다.
  if(!g)return false;
  const docs=(db.settings||[]).filter(x=>x.project===currentProjectId&&x.group===g.name);
  if(docs.length)return docs.some(x=>allowed.includes(cat(x)));
  if(g.category)return allowed.includes(g.category);
  return true;
 }
 function ensureState(){
  if(stateProject!==currentProjectId){stateProject=currentProjectId;activeTab='world';activeCat='All'}
  if(!TABS.some(t=>t.key===activeTab))activeTab='world';
  if(activeCat!=='All'&&!tabTypes(activeTab).includes(activeCat))activeCat='All';
 }
 function rebuildCategoryBar(host){
  const bar=host.querySelector('.settingsTabBar');if(!bar)return;
  let cats=host.querySelector('.settingsCategoryBar');
  if(!cats){cats=document.createElement('div');cats.className='settingsCategoryBar';cats.setAttribute('role','tablist');cats.setAttribute('aria-label','설정 분류');bar.after(cats)}
  const chips=['All',...tabTypes(activeTab)];
  const want=chips.join('|');
  // 탭이 바뀌면 칩 목록을 탭 카테고리 6종(+전체)으로 다시 구성한다.
  if(cats.dataset.tab!==activeTab||cats.dataset.chips!==want){
   cats.innerHTML='';
   cats.dataset.tab=activeTab;cats.dataset.chips=want;
   for(const type of chips){
    const btn=document.createElement('button');btn.type='button';btn.dataset.category=type;btn.setAttribute('role','tab');
    btn.textContent=type==='All'?'전체':type;
    btn.onclick=()=>{activeCat=type;try{resetLimit('settings')}catch(_){ }refreshBars();renderSettings()};
    cats.append(btn);
   }
  }
 }
 function refreshBars(){
  const host=document.getElementById('projectSettings');if(!host)return;
  rebuildCategoryBar(host);
  const bar=host.querySelector('.settingsTabBar');
  if(bar){[...bar.children].forEach(b=>{const on=b.dataset.settingsTab===activeTab;b.classList.toggle('active',on);b.setAttribute('aria-selected',on?'true':'false')})}
  const cats=host.querySelector('.settingsCategoryBar');
  if(cats){[...cats.children].forEach(b=>{const on=b.dataset.category===activeCat;b.classList.toggle('active',on);b.setAttribute('aria-selected',on?'true':'false')})}
 }
 // v3.0.1: 분류 선택(#stype · 커스텀 select 시트)에는 '현재 탭'(기존 항목 수정 시에는 그 항목이 속한 탭)의 6종만 넣는다.
 // (세계관 설정: 세계관·지역·종족·분류·문화·법칙 / 기본 설정: 조직·아이템·스킬·직업·특수·기타)
 function rebuildTypeSelect(sel,selectedType){
  if(!sel)return;
  const known=!!selectedType&&ALL_TYPES.includes(selectedType);
  const legacy=!!selectedType&&!known;
  const tabKey=known?tabOfType(selectedType):(legacy?'basic':(TABS.some(t=>t.key===activeTab)?activeTab:'world'));
  const types=tabTypes(tabKey);
  sel.innerHTML=types.map(t=>'<option value="'+t+'">'+t+'</option>').join('')
   +(legacy?'<option value="'+esc(selectedType)+'">'+esc(selectedType)+' (기존)</option>':'');
  if(legacy)sel.value=selectedType;
  else if(known&&[...sel.options].some(o=>o.value===selectedType))sel.value=selectedType;
  else sel.value=types[0];
 }
 function decorate(){
  if(!creative())return;
  ensureState();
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
  // v3.0.0: 기존 9버튼 분류 strip → 2탭 전환 ([세계관 설정] | [기본 설정]) + 탭별 분류 칩
  const legacy=host.querySelector('.settingsCategoryStrip');
  if(legacy)legacy.remove();
  let bar=host.querySelector('.settingsTabBar');
  if(!bar){
   bar=document.createElement('div');bar.className='settingsTabBar';bar.setAttribute('role','tablist');bar.setAttribute('aria-label','설정 탭');
   (host.querySelector('.settingsFilterLine')||head).after(bar);
  }
  for(const tab of TABS){
   let btn=[...bar.children].find(b=>b.dataset.settingsTab===tab.key);
   if(!btn){btn=document.createElement('button');btn.type='button';btn.setAttribute('role','tab');btn.dataset.settingsTab=tab.key;btn.textContent=tab.label;bar.append(btn)}
   btn.classList.toggle('active',tab.key===activeTab);
   btn.setAttribute('aria-selected',tab.key===activeTab?'true':'false');
   btn.onclick=()=>{
    if(activeTab!==tab.key){activeTab=tab.key;activeCat='All'}
    try{resetLimit('settings')}catch(_){ }
    refreshBars();renderSettings();
   };
  }
  refreshBars();
 }
 setupSections=function(){const r=baseSetup();ensureState();decorate();return r};
 // Reapply after project navigation recreates the settings markup.
 const baseOpenProject=typeof openProject==='function'?openProject:null;
 if(baseOpenProject)openProject=function(){const result=baseOpenProject.apply(this,arguments);queueMicrotask(()=>{if(creative()){decorate();renderSettings()}});return result};
 document.addEventListener('click',function(e){if(e.target.closest('[data-setting-category]')||e.target.closest('.settingsTabBar')||e.target.closest('.settingsCategoryBar'))return;const host=document.getElementById('projectSettings');if(host&&!host.classList.contains('hidden')&&creative()&&!host.querySelector('.settingsTabBar'))queueMicrotask(()=>{decorate();renderSettings()})},true);
 listData=function(kind,fields){
  const result=baseList(kind,fields);
  if(kind!=='settings'||!creative())return result;
  ensureState();
  const allowed=allowedTypes();
  return result.filter(x=>allowed.includes(cat(x)));
 };
 function item(x){return '<div class="item '+(x.favorite?'favorite':'')+'" onclick="viewDoc(\'settings\',\''+x.id+'\')">'+itemTop(x.title,creativeStatusValue(x.status),esc(x.type)+' · '+fmt(x.updated),'settings',x)+'<div class="itemBody">'+tags(x.tags)+'<div class="chips">'+linkedChips(x.linkedIds)+'</div><div class="snippet">'+esc(x.body||'내용 없음')+'</div></div></div>'}
 renderSettings=function(){
  if(!creative())return baseRender();
  ensureState();
  // Keep the existing input node stable while typing; rebuilding the toolbar blurs Android keyboards.
  // v3.6.6: 버튼이 '정렬 완료'일 때 059의 직접 정렬 화면(renderTop)을 유지하되 —
  //   직접 정렬을 끝내는 순간(toggleTop이 state.top을 먼저 비우고 renderSettings를 부르는 동안 버튼 글자는 아직 '정렬 완료')에는
  //   059→058의 탭 무시 렌더(모든 그룹 노출)가 그대로 남지 않게 아래 탭 필터 렌더로 이어간다.
  //   (v3.6.5에서 groupInView를 고쳐도 이 경로가 058 렌더로 빠져 기본 설정 그룹이 0개로 섞여 보이던 실제 원인)
  if(document.getElementById('fix25Sort_settings')?.textContent?.trim()==='정렬 완료'){
   baseRender();
   const directList=document.querySelector('#settingsList .fix25OrderList, #settingsList .categorySortNotice');
   if(directList)return;
  }
  const arr=listData('settings',['title','type','tags','body','status','group']);
  const host=document.getElementById('settingsList');if(!host)return;
  const allowed=allowedTypes();
  const byGroup=new Map(),plain=[];
  for(const x of arr){const name=String(x.group||'').trim();if(!name){plain.push(x);continue}if(!byGroup.has(name))byGroup.set(name,[]);byGroup.get(name).push(x)}
  const rendered=plain.map(item).join('');
  // Show all saved groups in this tab(category), and only matching groups.
  let visibleGroups=groups().filter(g=>groupInView(g,allowed));
  // v3.6.5: 직접 정렬순이면 저장된 그룹 순서(categoryGroupOrder.settings)의 상대 순서대로 — 다른 탭에 숨긴 그룹의 자리는 건드리지 않는다.
  if(String(v('settingsSort')||'')==='manual'){
   const p=(db.projects||[]).find(x=>x.id===currentProjectId);
   const ord=(p&&p.categoryGroupOrder&&Array.isArray(p.categoryGroupOrder.settings))?p.categoryGroupOrder.settings:[];
   const rank=g=>{const i=ord.indexOf('g:'+g.id);return i<0?99999:i};
   visibleGroups=visibleGroups.slice().sort((a,b)=>rank(a)-rank(b)||((a.created||0)-(b.created||0)));
  }
  const panels=visibleGroups.map(g=>{
   const docs=(byGroup.get(g.name)||[]).filter(x=>allowed.includes(cat(x)));
   byGroup.delete(g.name);
   return window.settingsGroupPanelHtml('settings',g.id,esc(g.name),docs.length+'개',docs.map(item).join(''),g.linkedIds||[],'',g.externalLinks||[]);
  }).join('')+[...byGroup].map(([name,docs])=>window.settingsGroupPanelHtml('settings',name,esc(name),docs.length+'개',docs.map(item).join(''),[])).join('');
  host.innerHTML=rendered+panels||'<div class="empty">'+(activeCat==='All'?esc(tabDef(activeTab).label):esc(activeCat))+'에 등록된 설정 문서가 없습니다.</div>';
 };
 function chosen(){return document.getElementById('stype')?.value|| (activeCat==='All'?tabTypes(activeTab)[0]:activeCat)}
 managedGroupOptions=function(kind,selected=''){
  if(kind!=='settings'||!creative())return baseOptions(kind,selected);
  const type=chosen();
  const available=groups().filter(g=>g.category===type||(!g.category&&(db.settings||[]).some(x=>x.project===currentProjectId&&x.group===g.name&&cat(x)===type)));
  return '<option value="">그룹 없음</option>'+available.map(g=>'<option value="'+esc(g.name)+'" '+(selected===g.name?'selected':'')+'>'+esc(g.name)+'</option>').join('');
 };
 function updateEditorGroups(desired){
  const sel=document.getElementById('sgroup');if(!sel)return;
  // v3.6.7: 계급·문화·법칙·직업·특수는 기존 012 newSetting의 유형 <option>에 없어서
  //   fix15 replaceGroupInputWithSelect가 그룹 선택지를 만들 때 #stype.value를 '세계관'(첫 옵션)으로 읽어
  //   해당 유형의 그룹이 빠졌고, sel.value가 ''로 풀려 수정 창을 열기만 해도 그룹이 '그룹 없음'이 됐다(저장하면 실제 그룹 해제).
  //   유형 목록을 다시 만든 뒤에는 문서의 원래 그룹(desired)을 기준으로 그룹 선택지를 다시 구성하고 선택값을 복원한다.
  const wanted=typeof desired==='string'?desired.trim():'';
  const previous=wanted||sel.value||'';
  if(sel.tagName!=='SELECT'){const replacement=document.createElement('select');replacement.id='sgroup';sel.replaceWith(replacement)}
  const target=document.getElementById('sgroup');
  target.innerHTML=managedGroupOptions('settings',previous);
  if([...target.options].some(o=>o.value===previous))target.value=previous;
  else if(previous){target.insertAdjacentHTML('beforeend','<option value="'+esc(previous)+'">'+esc(previous)+' (기존 소속 · 변경 필요)</option>');target.value=previous}
  try{syncAppSelect(target)}catch(_){}
 }
 newSetting=async function(x){
  const obj=typeof x==='string'?decodeObj(x):x;
  ensureState();
  const r=await baseNew(x);if(!creative())return r;
  const type=document.getElementById('stype');
  if(type){
   const wanted=obj&&obj.type?String(obj.type):null;
   ensureState();
   if(obj&&obj.type){activeTab=tabOfType(cat({type:obj.type}));if(activeCat!=='All'&&activeCat!==cat({type:obj.type}))activeCat='All';refreshBars()}
   rebuildTypeSelect(type,wanted);
   if(!(obj&&obj.type))type.value=activeCat!=='All'?activeCat:tabTypes(activeTab)[0];
   type.addEventListener('change',updateEditorGroups);
   try{syncAppSelect(type)}catch(_){}
  }
  updateEditorGroups(obj&&obj.group?String(obj.group):'');return r;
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
  ensureState();
  // v3.0.2: 그룹 관리 분류 선택도 현재 탭(세계관 설정 / 기본 설정)의 6종만 보여 준다(기타 포함).
  const current=chosen();
  const types=tabTypes(activeTab);
  const selType=types.includes(current)?current:types[0];
  const opts=types.map(t=>'<option value="'+t+'" '+(t===selType?'selected':'')+'>'+t+'</option>').join('');
  openModal('<div class="stack"><h2>그룹 관리</h2><select id="settingGroupCategory" onchange="settingsGroupRefresh()">'+opts+'</select><div class="row"><input id="settingGroupNewName" placeholder="그룹 이름"><button class="primary" onclick="settingsGroupAdd()">+ 그룹 추가</button></div><div id="settingsGroupRows" class="groupManagerList"></div><div class="right"><button onclick="closeModal()">닫기</button></div></div>');
  try{syncAppSelect(document.getElementById('settingGroupCategory'))}catch(_){}
  settingsGroupRefresh();
 };
 window.settingsGroupRefresh=function(){
  const type=document.getElementById('settingGroupCategory')?.value,el=document.getElementById('settingsGroupRows');if(!el)return;
  const arr=groups().filter(g=>g.category===type||(!g.category&&(db.settings||[]).some(x=>x.project===currentProjectId&&x.group===g.name&&cat(x)===type)));
  // v3.4.6: 다른 그룹/폴더 관리 창(캐릭터 그룹 · 썰/장문 폴더)과 같은 콤팩트 1행 카드 — 이름 + 작은 메타(N개 · 링크 N개) + [수정][삭제]
  el.innerHTML=arr.map(g=>{const count=(db.settings||[]).filter(x=>x.project===currentProjectId&&x.group===g.name).length;return '<div class="groupManagerRow managedGroupRow settingsManagedGroupRow"><div class="groupManagerInfo"><div class="groupManagerName">'+esc(g.name)+'</div><div class="groupManagerMeta">'+count+'개 · 링크 '+((g.linkedIds||[]).length)+'개</div></div><div class="groupManagerActions"><button onclick="openGroupLinksModal(\'settings\',\''+g.id+'\')">수정</button><button class="danger" onclick="settingsGroupDelete(\''+g.id+'\')">삭제</button></div></div>'}).join('')||'<div class="empty">이 분류에 그룹이 없습니다.</div>';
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
  // v3.6.5: 항목이 있는 그룹은 실제 항목의 분류를 우선 사용해 현재 탭 분류가 엉뚱하게 덮어쓰지 않게 한다(완전 빈 그룹만 선택 분류 저장)
  const g0=kind==='settings'?groups().find(g=>g.id===id):null;
  const doc=kind==='settings'&&g0?(db.settings||[]).find(x=>x.project===currentProjectId&&x.group===g0.name):null;
  const category=kind==='settings'?(g0?.category||(doc?cat(doc):'')||document.getElementById('settingGroupCategory')?.value||chosen()):'';
  const result=originalGroupSave.apply(this,arguments);
  if(kind==='settings'&&category&&category!=='All'){
   const g=groups().find(g=>g.id===id);if(g&&!g.category){g.category=category;persist()}
  }
  return result;
 };
 // v3.0.2: 직접 정렬(정렬 완료) 화면에서도 현재 탭·분류 칩에 해당하는 그룹만 보이게 하는 필터 — 순서 배열은 건드리지 않는다.
 window.csSettingsGroupFilter=function(g){
  if(!creative())return true;
  try{ensureState();}catch(_){ }
  const allowed=allowedTypes();
  if(g)return groupInView(g,allowed);
  return (db.settings||[]).some(x=>x.project===currentProjectId&&!String(x.group||'').trim()&&allowed.includes(cat(x)));
 };
 window.csSettingsV300={
  TABS,ALL_TYPES,tabOfType,tabLabelOf,cat,tabDef,tabTypes,
  getActiveTab(){ensureState();return activeTab},
  getActiveCat(){ensureState();return activeCat},
  setTab(key){activeTab=TABS.some(t=>t.key===key)?key:'world';if(activeCat!=='All'&&!tabTypes(activeTab).includes(activeCat))activeCat='All';refreshBars()},
  setCategory(type){if(type==='All'||tabTypes(activeTab).includes(type))activeCat=type;refreshBars()},
  focusTabForType(type){
   const t=cat({type});
   activeTab=tabOfType(t);
   if(activeCat!=='All'&&activeCat!==t)activeCat='All';
   refreshBars();
  },
  refreshBars,decorate,rebuildTypeSelect,
  getTypeOptionsForTab(type){
   const known=type&&ALL_TYPES.includes(type);
   return tabTypes(known?tabOfType(type):activeTab).slice();
  }
 };
})();
