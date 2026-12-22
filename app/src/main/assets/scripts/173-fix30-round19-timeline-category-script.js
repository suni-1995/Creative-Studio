
(()=>{
  const CATEGORY_PROJECT_TYPES=new Set(['advanced','general','short','fanwork']);
  const categoryFilterByProject=Object.create(null);
  const collapsedCategoryByProject=Object.create(null);
  const expandedCategoryByProject=Object.create(null);
  let timelineCategorySaveBatching=false;

  function projectForTimeline(){return (db.projects||[]).find(x=>x.id===currentProjectId)||null}
  function timelineCategoryEnabled(){const p=projectForTimeline();return !!p&&CATEGORY_PROJECT_TYPES.has(p.projectType||'general')}
  function timelineCategories(project=projectForTimeline()){
    return Array.isArray(project?.timelineCategories)?project.timelineCategories.filter(x=>x&&x.id&&String(x.name||'').trim()):[];
  }
  function timelineCategoryName(id,project=projectForTimeline()){
    if(!id)return '';
    return timelineCategories(project).find(x=>x.id===id)?.name||'';
  }
  const UNCATEGORIZED_FILTER='__uncategorized__';
  function currentCategoryFilter(){return categoryFilterByProject[currentProjectId]||''}
  function setCurrentCategoryFilter(id){categoryFilterByProject[currentProjectId]=id||''}
  function collapsedCategorySet(){
    const pid=currentProjectId||'__none__';
    return collapsedCategoryByProject[pid]||(collapsedCategoryByProject[pid]=new Set());
  }
  function expandedCategorySet(){
    const pid=currentProjectId||'__none__';
    return expandedCategoryByProject[pid]||(expandedCategoryByProject[pid]=new Set());
  }
  // 타임라인 첫 화면에서는 분류 그룹을 접어 둔다. 사용자가 펼친 분류만 펼침 상태로 기억한다.
  function categoryCollapsed(id){return !expandedCategorySet().has(id)}
  function timelineCategorySortMode(){return document.getElementById('timelineSort')?.value||'latest'}
  function sortedTimelineCategoryGroups(groups){
    const mode=timelineCategorySortMode(),cats=timelineCategories(),catMap=new Map(cats.map(c=>[c.id,c]));
    return groups.slice().sort((a,b)=>{
      if(a.id===UNCATEGORIZED_FILTER&&b.id!==UNCATEGORIZED_FILTER)return 1;
      if(b.id===UNCATEGORIZED_FILTER&&a.id!==UNCATEGORIZED_FILTER)return -1;
      if(mode==='manual'){const ai=cats.findIndex(c=>c.id===a.id),bi=cats.findIndex(c=>c.id===b.id);return ai-bi;}
      if(mode==='name')return String(a.name||'').localeCompare(String(b.name||''),'ko');
      const ac=catMap.get(a.id),bc=catMap.get(b.id),av=Number(ac?.updated||ac?.created||0),bv=Number(bc?.updated||bc?.created||0);
      return mode==='oldest'?(av-bv||String(a.name||'').localeCompare(String(b.name||''),'ko')):(bv-av||String(a.name||'').localeCompare(String(b.name||''),'ko'));
    });
  }
  function matchesTimelineCategory(item,filter){
    if(!filter)return true;
    if(filter===UNCATEGORIZED_FILTER)return !item?.categoryId||!timelineCategoryName(item.categoryId);
    return (item?.categoryId||'')===filter;
  }
  function categoryOrderedTimeline(){
    const pid=currentProjectId;
    const all=(db.timeline||[]).filter(x=>x.project===pid).slice().sort((a,b)=>{
      const ao=Number.isFinite(Number(a.displayOrder))?Number(a.displayOrder):999999;
      const bo=Number.isFinite(Number(b.displayOrder))?Number(b.displayOrder):999999;
      return ao-bo||(a.created||0)-(b.created||0);
    });
    const active=currentCategoryFilter();
    return active?all.filter(x=>matchesTimelineCategory(x,active)):all;
  }
  function syncCategoryAwareTimelineOrder(ordered){
    const pid=currentProjectId,indices=[];
    (db.timeline||[]).forEach((x,i)=>{if(x.project===pid)indices.push(i)});
    ordered.forEach((x,i)=>x.displayOrder=i);
    indices.forEach((idx,i)=>{if(ordered[i])db.timeline[idx]=ordered[i]});
  }
  function categoryOptionsHtml(selected=''){
    return `<option value="">분류 없음</option>`+timelineCategories().map(c=>`<option value="${esc(c.id)}" ${c.id===selected?'selected':''}>${esc(c.name)}</option>`).join('');
  }
  function ensureCategoryBar(){
    const host=document.getElementById('projectTimeline');
    if(!host||!timelineCategoryEnabled())return;
    let bar=document.getElementById('timelineCategoryBar');
    if(!bar){
      bar=document.createElement('div');bar.id='timelineCategoryBar';
      const toolbars=host.querySelectorAll(':scope > .toolbar');
      (toolbars[0]||host.firstElementChild)?.insertAdjacentElement('afterend',bar);
    }
    const rawCats=timelineCategories();
    const sortSelect=document.getElementById('timelineSort');
    if(sortSelect&&!sortSelect.querySelector('option[value="manual"]'))sortSelect.insertAdjacentHTML('beforeend','<option value="manual">직접 정렬순</option>');
    const cats=sortedTimelineCategoryGroups(rawCats.map(c=>({id:c.id,name:c.name,items:[]}))).map(g=>rawCats.find(c=>c.id===g.id)).filter(Boolean);
    const hasUncategorized=(db.timeline||[]).some(x=>x.project===currentProjectId&&(!x.categoryId||!timelineCategoryName(x.categoryId)));
    let active=currentCategoryFilter();
    if(active!==UNCATEGORIZED_FILTER&&active&&!cats.some(c=>c.id===active)){active='';setCurrentCategoryFilter('')}
    if(active===UNCATEGORIZED_FILTER&&!hasUncategorized){active='';setCurrentCategoryFilter('')}
    bar.innerHTML=`<button type="button" class="timelineCategorySelector" onclick="fix30OpenTimelineCategoryPicker()"><span>${esc(active===UNCATEGORIZED_FILTER?'분류 없음':(cats.find(c=>c.id===active)?.name||'전체'))}</span><span aria-hidden="true">⌄</span></button><button type="button" class="timelineCategoryManageBtn" onclick="openTimelineCategoryManager()">분류 관리</button>`;
  }
  function buildTimelineCategoryOverview(){
    if(!timelineCategoryEnabled()||currentCategoryFilter())return;
    const list=document.getElementById('timelineList');if(!list)return;
    const line=list.querySelector(':scope > .timelineLine');
    // A concurrent initial render may already have grouped the cards.
    // Reuse those cards instead of replacing a populated overview with empty groups.
    const existingOverview=list.querySelector(':scope > .timelineCategoryOverview');
    const cards=line?[...line.querySelectorAll(':scope > .timelineItem')]:
      existingOverview?[...existingOverview.querySelectorAll('.timelineCategoryGroupBody > .timelineItem')]:[];
    const cardById=new Map();
    cards.forEach(card=>{
      const raw=String(card.getAttribute('onclick')||'');
      const controls=card.querySelector(':scope > .timelineOrderControls');
      const controlRaw=String(controls?.querySelector('.orderButtons button')?.getAttribute('onclick')||'');
      const id=raw.match(/viewDoc\('timeline','([^']+)'\)/)?.[1]||controlRaw.match(/moveTimelineManual\('([^']+)'/)?.[1]||card.dataset.bulkId||'';
      if(id)cardById.set(id,card);
    });
    const visibleIds=new Set(cardById.keys());
    const ordered=categoryOrderedTimeline().filter(x=>visibleIds.has(x.id));
    let groups=timelineCategories().map(c=>({id:c.id,name:c.name,items:ordered.filter(x=>(x.categoryId||'')===c.id)}));
    const uncategorized=ordered.filter(x=>!x.categoryId||!timelineCategoryName(x.categoryId));
    if(uncategorized.length)groups.push({id:UNCATEGORIZED_FILTER,name:'분류 없음',items:uncategorized});
    groups=sortedTimelineCategoryGroups(groups);

    if(line)line.remove();
    const overview=document.createElement('div');overview.className='timelineCategoryOverview';
    const frag=document.createDocumentFragment();
    groups.forEach(group=>{
      const wrap=document.createElement('section');wrap.className='timelineCategoryGroup';wrap.dataset.categoryId=group.id;
      if(categoryCollapsed(group.id))wrap.classList.add('isCollapsed');
      const head=document.createElement('div');head.className='timelineCategoryGroupHead';
      const toggle=document.createElement('button');toggle.type='button';toggle.className='timelineCategoryGroupToggle';
      toggle.innerHTML=`<span class="timelineCategoryGroupChevron">▼</span><span class="timelineCategoryGroupTitle">${esc(group.name)}</span><span class="timelineCategoryGroupMeta">${group.items.length}개</span>`;
      toggle.addEventListener('click',()=>window.fix30ToggleTimelineCategoryGroup(group.id,toggle));
      const orderBox=document.createElement('div');orderBox.className='timelineCategoryGroupOrder';
      if(window.timelineManualSortMode&&group.id!==UNCATEGORIZED_FILTER){
        const movable=groups.filter(g=>g.id!==UNCATEGORIZED_FILTER),idx=movable.findIndex(g=>g.id===group.id);
        orderBox.innerHTML=`<button type="button" ${idx<=0?'disabled':''} onclick="event.stopPropagation();fix30MoveTimelineCategoryManual('${group.id}',-1)">↑</button><button type="button" ${idx<0||idx>=movable.length-1?'disabled':''} onclick="event.stopPropagation();fix30MoveTimelineCategoryManual('${group.id}',1)">↓</button>`;
      }else orderBox.style.display='none';
      const open=document.createElement('button');open.type='button';open.className='timelineCategoryGroupOpen';open.textContent='열기 ›';
      open.addEventListener('click',()=>window.fix30SetTimelineCategoryFilter(group.id));
      head.append(toggle,orderBox,open);
      const body=document.createElement('div');body.className='timelineCategoryGroupBody';
      if(group.items.length){
        let appended=0;
        group.items.forEach(item=>{const card=cardById.get(item.id);if(card){body.appendChild(card);appended++}});
        if(!appended){body.classList.add('isEmpty');body.innerHTML='<div class="timelineCategoryGroupEmpty">사건 목록을 불러오는 중입니다.</div>';}
      }else{
        body.classList.add('isEmpty');body.innerHTML='<div class="timelineCategoryGroupEmpty">등록된 사건이 없습니다.</div>';
      }
      wrap.append(head,body);frag.appendChild(wrap);
    });
    if(!groups.length){
      const empty=document.createElement('div');empty.className='empty';empty.textContent='사건 분류를 만들면 분류별로 타임라인을 나눠 볼 수 있습니다.';frag.appendChild(empty);
    }
    overview.appendChild(frag);
    list.replaceChildren(overview);
  }

  function decorateTimelineCategoryCards(){
    if(!timelineCategoryEnabled())return;
    const list=document.getElementById('timelineList');if(!list)return;
    list.querySelectorAll('.timelineItem').forEach(card=>{
      card.querySelector('.timelineCategoryBadgeRow')?.remove();
      const raw=String(card.getAttribute('onclick')||'');
      const controlRaw=String(card.querySelector(':scope > .timelineOrderControls .orderButtons button')?.getAttribute('onclick')||'');
      const id=raw.match(/viewDoc\('timeline','([^']+)'\)/)?.[1]||controlRaw.match(/moveTimelineManual\('([^']+)'/)?.[1]||card.dataset.bulkId||'';
      const item=id?getDoc('timeline',id):null;
      const name=item?timelineCategoryName(item.categoryId):'';
      if(!name)return;
      const row=document.createElement('div');row.className='timelineCategoryBadgeRow';row.innerHTML=`<span class="timelineCategoryBadge">${esc(name)}</span>`;
      const meta=card.querySelector(':scope > .meta,.itemTop .itemMeta');
      if(meta)meta.insertAdjacentElement('afterend',row);else card.querySelector('.snippet')?.insertAdjacentElement('beforebegin',row);
    });
  }
  function adjustCategoryManualSortControls(){
    if(!window.timelineManualSortMode)return;
    const list=document.getElementById('timelineList');if(!list)return;
    list.querySelectorAll('.timelineItem').forEach(card=>{
      const controls=card.querySelector(':scope > .timelineOrderControls');if(!controls)return;
      const btns=[...controls.querySelectorAll('.orderButtons button')];
      const onclick=btns[0]?.getAttribute('onclick')||'';
      const id=card.dataset.bulkId||onclick.match(/moveTimelineManual\('([^']+)'/)?.[1]||'';
      const item=id?getDoc('timeline',id):null;if(!item)return;
      const active=currentCategoryFilter();
      const categoryId=active||(timelineCategoryName(item.categoryId)?item.categoryId:UNCATEGORIZED_FILTER);
      const local=categoryOrderedTimeline().filter(x=>matchesTimelineCategory(x,categoryId));
      const idx=local.findIndex(x=>x.id===id);if(idx<0)return;
      const name=categoryId===UNCATEGORIZED_FILTER?'분류 없음':(timelineCategoryName(categoryId)||'선택 분류');
      const label=controls.querySelector('.meta');if(label)label.textContent=`${name} ${idx+1} / ${local.length}`;
      if(btns[0]){btns[0].disabled=idx===0;btns[0].setAttribute('onclick',`event.stopPropagation();fix30MoveTimelineWithinCategory('${id}',-1)`)}
      if(btns[1]){btns[1].disabled=idx===local.length-1;btns[1].setAttribute('onclick',`event.stopPropagation();fix30MoveTimelineWithinCategory('${id}',1)`)}
    });
    const notice=list.parentElement?.querySelector('.timelineSortNotice');
    if(notice)notice.textContent=currentCategoryFilter()?'이 분류 안에서 ↑ ↓ 버튼으로 사건 순서를 직접 바꿉니다.':'각 분류 안에서 ↑ ↓ 버튼으로 사건 순서를 직접 바꿉니다.';
  }

  function refreshTimelineCategoryUi(){ensureCategoryBar();buildTimelineCategoryOverview();decorateTimelineCategoryCards();adjustCategoryManualSortControls()}
  function categoryNameExists(name,exceptId=''){const key=String(name||'').trim().toLocaleLowerCase('ko-KR');return timelineCategories().some(c=>c.id!==exceptId&&String(c.name||'').trim().toLocaleLowerCase('ko-KR')===key)}

  window.fix30MoveTimelineCategoryManual=function(id,dir){
    const p=projectForTimeline();if(!p||id===UNCATEGORIZED_FILTER)return;
    let cats=timelineCategories(p).slice();
    const mode=timelineCategorySortMode();
    // 직접 정렬에서는 날짜/이름 자동 정렬을 해제하고 저장된 분류 배열 순서를 사용한다.
    let visible=sortedTimelineCategoryGroups(cats.map(c=>({id:c.id,name:c.name}))).map(g=>cats.find(c=>c.id===g.id));
    const i=visible.findIndex(c=>c.id===id),j=i+Number(dir);if(i<0||j<0||j>=visible.length)return;
    [visible[i],visible[j]]=[visible[j],visible[i]];
    p.timelineCategories=visible.map(c=>({...c}));
    const sel=document.getElementById('timelineSort');
    if(sel){if(!sel.querySelector('option[value="manual"]'))sel.insertAdjacentHTML('beforeend','<option value="manual">직접 정렬순</option>');sel.value='manual';try{syncAppSelect(sel)}catch(_){ }try{window.csSortPrefSave?.('timeline','manual')}catch(_){ }}
    p.updated=Date.now();persist();renderTimeline();
  };

  function moveTimelineWithinCategory(id,dir){
    const item=getDoc('timeline',id);if(!item)return;
    const categoryId=timelineCategoryName(item.categoryId)?item.categoryId:UNCATEGORIZED_FILTER;
    const all=(db.timeline||[]).filter(x=>x.project===item.project).slice().sort((a,b)=>{
      const ao=Number.isFinite(Number(a.displayOrder))?Number(a.displayOrder):999999;
      const bo=Number.isFinite(Number(b.displayOrder))?Number(b.displayOrder):999999;
      return ao-bo||(a.created||0)-(b.created||0);
    });
    const positions=[];all.forEach((x,i)=>{if(matchesTimelineCategory(x,categoryId))positions.push(i)});
    const localIndex=positions.findIndex(pos=>all[pos]?.id===id),target=localIndex+Number(dir);
    if(localIndex<0||target<0||target>=positions.length)return;
    const a=positions[localIndex],b=positions[target];[all[a],all[b]]=[all[b],all[a]];
    all.forEach((x,i)=>x.displayOrder=i);
    // 배열 순서까지 함께 저장하여 기존 타임라인 정렬 초기화 코드와 충돌하지 않게 한다.
    const indices=[];(db.timeline||[]).forEach((x,i)=>{if(x.project===item.project)indices.push(i)});
    indices.forEach((pos,i)=>{if(all[i])db.timeline[pos]=all[i]});
    persist();renderTimeline();
  }
  window.fix30MoveTimelineWithinCategory=moveTimelineWithinCategory;

  window.fix30ToggleTimelineCategoryGroup=function(id,button){
    const group=button?.closest('.timelineCategoryGroup');if(!group)return;
    const set=expandedCategorySet();
    if(group.classList.toggle('isCollapsed'))set.delete(id);else set.add(id);
  };

  window.fix30OpenTimelineCategoryPicker=function(){
    if(!timelineCategoryEnabled())return;
    const cats=sortedTimelineCategoryGroups(timelineCategories().map(c=>({id:c.id,name:c.name,items:[]})));
    const hasUncategorized=(db.timeline||[]).some(x=>x.project===currentProjectId&&(!x.categoryId||!timelineCategoryName(x.categoryId)));
    const active=currentCategoryFilter();
    const options=[{id:'',name:'전체'},...cats.map(c=>({id:c.id,name:c.name})),...(hasUncategorized?[{id:UNCATEGORIZED_FILTER,name:'분류 없음'}]:[])];
    const overlay=document.createElement('div');overlay.className='timelineCategoryPickerOverlay';
    overlay.innerHTML='<div class="timelineCategoryPickerSheet" role="dialog" aria-label="타임라인 분류 선택"><div class="timelineCategoryPickerList">'+options.map((c,i)=>'<button type="button" class="timelineCategoryPickerOption '+(active===c.id?'active':'')+'" data-timeline-picker-index="'+i+'"><span>'+esc(c.name)+'</span>'+(active===c.id?'<span aria-hidden="true">✓</span>':'')+'</button>').join('')+'</div></div>';
    overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove()});
    overlay.querySelectorAll('[data-timeline-picker-index]').forEach(b=>b.onclick=()=>{const c=options[Number(b.dataset.timelinePickerIndex)];overlay.remove();if(c)fix30SetTimelineCategoryFilter(c.id)});
    document.body.appendChild(overlay);
  };
  window.fix30SetTimelineCategoryFilter=function(id){
    setCurrentCategoryFilter(id||'');
    renderTimeline();
  };

  const baseMoveTimelineManual=window.moveTimelineManual;
  window.moveTimelineManual=function(id,dir){
    if(!timelineCategoryEnabled())return baseMoveTimelineManual.apply(this,arguments);
    return moveTimelineWithinCategory(id,dir);
  };
  window.openTimelineCategoryManager=function(){
    if(!timelineCategoryEnabled())return;
    const rows=timelineCategories().map(c=>`<div class="timelineCategoryManageRow"><input id="timelineCategoryName_${c.id}" value="${esc(c.name)}" maxlength="40"><button type="button" onclick="renameTimelineCategory('${c.id}')">수정</button><button type="button" class="danger" onclick="deleteTimelineCategory('${c.id}')">삭제</button></div>`).join('');
    openModal(`<div class="stack"><h2>사건 분류 관리</h2><div class="meta">분류를 삭제해도 사건은 삭제되지 않으며 해당 사건은 분류 없음으로 변경됩니다.</div><div class="timelineCategoryAddRow"><input id="newTimelineCategoryName" maxlength="40" placeholder="새 분류 이름"><button type="button" class="primary" onclick="addTimelineCategory()">추가</button></div><div class="timelineCategoryManageList">${rows||'<div class="empty">등록된 사건 분류가 없습니다.</div>'}</div><div class="right"><button type="button" onclick="closeModal()">닫기</button></div></div>`);
  };
  window.closeQuickTimelineCategoryDialog=function(){document.getElementById('timelineQuickCategoryOverlay')?.remove()};
  window.submitQuickTimelineCategory=function(){
    if(!timelineCategoryEnabled())return;
    const input=document.getElementById('timelineQuickCategoryInput'),err=document.getElementById('timelineQuickCategoryError');
    const name=(input?.value||'').trim();
    if(!name){if(err)err.textContent='분류 이름을 입력해 주세요.';input?.focus();return}
    if(categoryNameExists(name)){if(err)err.textContent='같은 이름의 분류가 이미 있습니다.';input?.focus();return}
    const p=projectForTimeline();if(!p)return;
    if(!Array.isArray(p.timelineCategories))p.timelineCategories=[];
    const now=Date.now(),c={id:uid(),name,created:now,updated:now};p.timelineCategories.push(c);p.updated=now;persist();
    const select=document.getElementById('timelineCategorySelect');
    if(select){select.innerHTML=categoryOptionsHtml(c.id);select.value=c.id;try{syncAppSelect(select)}catch(_){ }}
    closeQuickTimelineCategoryDialog();
  };
  window.quickAddTimelineCategory=function(){
    if(!timelineCategoryEnabled())return;
    closeQuickTimelineCategoryDialog();
    const layer=document.createElement('div');layer.id='timelineQuickCategoryOverlay';layer.className='timelineQuickCategoryOverlay';
    layer.innerHTML=`<div class="timelineQuickCategoryCard" role="dialog" aria-modal="true" aria-labelledby="timelineQuickCategoryTitle"><h3 id="timelineQuickCategoryTitle">새 사건 분류</h3><div class="meta">현재 타임라인 사건에 사용할 분류를 추가합니다.</div><input id="timelineQuickCategoryInput" maxlength="40" placeholder="분류 이름"><div id="timelineQuickCategoryError" class="timelineQuickCategoryError"></div><div class="timelineQuickCategoryActions"><button type="button" onclick="closeQuickTimelineCategoryDialog()">취소</button><button type="button" class="primary" onclick="submitQuickTimelineCategory()">추가</button></div></div>`;
    layer.addEventListener('click',e=>{if(e.target===layer)closeQuickTimelineCategoryDialog()});
    document.body.appendChild(layer);
    const input=document.getElementById('timelineQuickCategoryInput');
    input?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submitQuickTimelineCategory()}else if(e.key==='Escape'){e.preventDefault();closeQuickTimelineCategoryDialog()}});
    requestAnimationFrame(()=>input?.focus());
  };

  window.addTimelineCategory=function(){
    const input=document.getElementById('newTimelineCategoryName'),name=(input?.value||'').trim();
    if(!name)return alert('분류 이름을 입력해 주세요.');
    if(categoryNameExists(name))return alert('같은 이름의 분류가 이미 있습니다.');
    const p=projectForTimeline();if(!p)return;
    if(!Array.isArray(p.timelineCategories))p.timelineCategories=[];
    const now=Date.now();p.timelineCategories.push({id:uid(),name,created:now,updated:now});p.updated=now;persist();
    openTimelineCategoryManager();renderTimeline();
  };
  window.renameTimelineCategory=function(id){
    const p=projectForTimeline();if(!p)return;
    const c=timelineCategories(p).find(x=>x.id===id);if(!c)return;
    const name=(document.getElementById('timelineCategoryName_'+id)?.value||'').trim();
    if(!name)return alert('분류 이름을 입력해 주세요.');
    if(categoryNameExists(name,id))return alert('같은 이름의 분류가 이미 있습니다.');
    c.name=name;c.updated=Date.now();p.updated=Date.now();persist();openTimelineCategoryManager();renderTimeline();
  };
  window.deleteTimelineCategory=function(id){
    const p=projectForTimeline();if(!p)return;
    const c=timelineCategories(p).find(x=>x.id===id);if(!c)return;
    if(!confirm(`'${c.name}' 분류를 삭제할까요?\n이 분류를 사용한 사건은 분류 없음으로 변경됩니다.`))return;
    p.timelineCategories=(p.timelineCategories||[]).filter(x=>x?.id!==id);
    (db.timeline||[]).forEach(x=>{if(x.project===p.id&&x.categoryId===id)x.categoryId=''});
    if(currentCategoryFilter()===id)setCurrentCategoryFilter('');
    p.updated=Date.now();persist();openTimelineCategoryManager();renderTimeline();
  };

  const baseListData=window.listData;
  window.listData=function(kind,fields){
    const out=baseListData.apply(this,arguments);
    if(kind!=='timeline'||!timelineCategoryEnabled())return out;
    const all=(db.timeline||[]).filter(x=>x.project===currentProjectId),q=v('timelineSearch').toLowerCase(),tg=v('timelineTag');
    let arr=categoryOrderedTimeline().filter(x=>fields.map(f=>x[f]||'').join(' ').toLowerCase().includes(q)&&(!tg||String(x.tags||'').split(',').map(t=>t.trim()).includes(tg)));
    const categoryId=currentCategoryFilter();if(categoryId)arr=arr.filter(x=>matchesTimelineCategory(x,categoryId));
    const count=document.getElementById('timelineCount');if(count)count.textContent=`이 프로젝트에 ${all.length}개`;
    toggleMore('timelineMore',arr.length,limits.timeline);return arr.slice(0,limits.timeline);
  };

  const baseNewTimeline=window.newTimeline;
  window.newTimeline=async function(value){
    const obj=typeof value==='string'?decodeObj(value):(value||{});
    const r=await baseNewTimeline.apply(this,arguments);
    if(!timelineCategoryEnabled())return r;
    const card=document.getElementById('modalCard'),title=document.getElementById('lttitle');
    if(!card||!title||document.getElementById('timelineCategorySelect'))return r;
    const field=document.createElement('label');field.className='timelineCategoryField';
    field.innerHTML=`<span>사건 분류</span><div class="timelineCategorySelectWrap"><select id="timelineCategorySelect">${categoryOptionsHtml(obj?.categoryId||'')}</select><button type="button" onclick="quickAddTimelineCategory()">+ 새 분류</button></div>`;
    const source=document.getElementById('fanworkSource')?.closest('.fanworkSourceField');
    (source||title).insertAdjacentElement('afterend',field);
    try{syncAppSelect(document.getElementById('timelineCategorySelect'))}catch(_){ }
    return r;
  };

  function normalizeTimelineOrderValue(value){
    const raw=String(value??'').trim();
    if(raw==='')return null;
    const n=Number(raw);
    return Number.isFinite(n)?n:null;
  }
  function applyTimelineNumericOrder(pid=currentProjectId,categoryId=''){
    const all=(db.timeline||[]).filter(x=>x.project===pid).slice().sort((a,b)=>{
      const ad=Number(a.displayOrder),bd=Number(b.displayOrder);
      const av=Number.isFinite(ad)?ad:999999,bv=Number.isFinite(bd)?bd:999999;
      return av-bv||(a.created||0)-(b.created||0);
    });
    all.forEach((x,i)=>x.displayOrder=i);
    const sameCategory=x=>categoryId?x.categoryId===categoryId:(!x.categoryId||!timelineCategoryName(x.categoryId));
    const slots=[];all.forEach((x,i)=>{if(sameCategory(x))slots.push(i)});
    if(slots.length<2)return;
    const local=slots.map(i=>all[i]);
    local.sort((a,b)=>{
      const ao=normalizeTimelineOrderValue(a.order),bo=normalizeTimelineOrderValue(b.order);
      if(ao!==null||bo!==null){
        if(ao===null)return 1;
        if(bo===null)return -1;
        if(ao!==bo)return ao-bo;
      }
      return Number(a.displayOrder)-Number(b.displayOrder)||(a.created||0)-(b.created||0);
    });
    slots.forEach((slot,i)=>{all[slot]=local[i]});
    all.forEach((x,i)=>x.displayOrder=i);
    syncCategoryAwareTimelineOrder(all);
  }

  const baseSaveTimeline=window.saveTimeline;
  window.saveTimeline=async function(id){
    if(currentProjectType()==='diary'){
      // 일기장 전용 입력 필드(ltbodyDiary)를 사용해 저장한다. 창작형 사건 편집기와 혼용하지 않는다.
      const title=v('lttitle').trim();if(!title)return alert('제목을 입력해 주세요.');
      const old=getDoc('timeline',id)||{},edit=window._editingDiaryTimelineImage||{};
      let imageId=old.timelineImageId||edit.imageId||'';
      if(edit.data){if(!imageId)imageId='dtimeline_'+uid();await putFile(imageId,edit.data)}
      const now=Date.now();
      upsert('timeline',{...old,id:id||uid(),title,dateLabel:v('ltdate')||todayLocal(),order:old.order||'',tags:v('lttags'),body:v('ltbodyDiary'),bodyHtml:'',timelineImageId:imageId,project:currentProjectId,updated:now,...commonData(old)},false);
      window._editingDiaryTimelineImage=null;closeModal();await renderTimeline();renderProjects();return;
    }
    const before=getDoc('timeline',id);
    const oldOrder=String(before?.order??'').trim();
    const oldCategoryId=String(before?.categoryId||'');
    const newOrder=String(document.getElementById('ltorder')?.value??'').trim();
    const orderChanged=oldOrder!==newOrder;
    const categoryId=timelineCategoryEnabled()?(document.getElementById('timelineCategorySelect')?.value||''):'';
    timelineCategorySaveBatching=true;
    let r;
    try{
      r=await baseSaveTimeline.apply(this,arguments);
    }finally{
      timelineCategorySaveBatching=false;
    }
    if(!timelineCategoryEnabled())return r;
    const item=getDoc('timeline',id);if(!item)return r;
    item.categoryId=timelineCategoryName(categoryId)?categoryId:'';
    const savedGroupId=item.categoryId||UNCATEGORIZED_FILTER;
    expandedCategorySet().add(savedGroupId);
    const categoryChanged=oldCategoryId!==String(item.categoryId||'');
    // 숫자형 '정렬 순서' 값은 데이터로 유지하되, 화면 순서는 분류별 직접 정렬(displayOrder)로 관리한다.
    persist();
    await renderTimeline();
    return r;
  };

  function timelineDirectOrderForExport(pid){
    const p=(db.projects||[]).find(x=>x.id===pid);
    const cats=Array.isArray(p?.timelineCategories)?p.timelineCategories.filter(c=>c&&c.id):[];
    const rank=new Map(cats.map((c,i)=>[c.id,i]));
    const fallback=cats.length;
    return (db.timeline||[]).filter(x=>x.project===pid).slice().sort((a,b)=>{
      const ar=rank.has(a.categoryId)?rank.get(a.categoryId):fallback,br=rank.has(b.categoryId)?rank.get(b.categoryId):fallback;
      if(ar!==br)return ar-br;
      const ao=Number.isFinite(Number(a.displayOrder))?Number(a.displayOrder):999999,bo=Number.isFinite(Number(b.displayOrder))?Number(b.displayOrder):999999;
      return ao-bo||(a.created||0)-(b.created||0);
    });
  }
  function withTimelineDirectExportOrder(pid,fn){
    const ordered=timelineDirectOrderForExport(pid),restore=[];
    ordered.forEach((x,i)=>{
      restore.push([x,Object.prototype.hasOwnProperty.call(x,'displayOrder'),x.displayOrder]);
      x.displayOrder=i;
    });
    const restoreNow=()=>{for(const [x,had,val] of restore){if(had)x.displayOrder=val;else delete x.displayOrder}};
    try{
      const r=fn();
      if(r&&typeof r.then==='function')return r.finally(restoreNow);
      restoreNow();return r;
    }catch(e){restoreNow();throw e}
  }
  let timelinePdfCategoryContext=null;
  const baseProjectEntryTimelineCategory=projectEntryHtml;
  projectEntryHtml=async function(kind,x){
    let h=await baseProjectEntryTimelineCategory.apply(this,arguments);
    if(kind==='timeline'&&timelinePdfCategoryContext&&timelinePdfCategoryContext.pid===x?.project){
      const p=(db.projects||[]).find(z=>z.id===x.project),valid=timelineCategoryName(x.categoryId,p);
      const key=valid?x.categoryId:UNCATEGORIZED_FILTER,name=valid||'분류 없음';
      if(timelinePdfCategoryContext.last!==key){timelinePdfCategoryContext.last=key;h=`<div class="timelinePdfCategoryDivider"><span>${esc(name)}</span></div>`+h}
    }
    return h;
  };
  const baseProjectPdfTimelineCategory=projectPdfHtml;
  projectPdfHtml=async function(pid){
    return await withTimelineDirectExportOrder(pid,async()=>{
      const p=(db.projects||[]).find(x=>x.id===pid),prev=timelinePdfCategoryContext;
      timelinePdfCategoryContext=p&&CATEGORY_PROJECT_TYPES.has(p.projectType||'general')?{pid,last:null}:null;
      try{return await baseProjectPdfTimelineCategory(pid)}finally{timelinePdfCategoryContext=prev}
    });
  };
  const baseSelectedEntryTimelineCategory=selectedEntryHtml;
  selectedEntryHtml=async function(kind,x){
    let h=await baseSelectedEntryTimelineCategory.apply(this,arguments);
    if(kind==='timeline'){
      const p=(db.projects||[]).find(z=>z.id===x?.project),name=timelineCategoryName(x?.categoryId,p)||'분류 없음';
      h=`<div class="timelinePdfCategoryDivider compact"><span>${esc(name)}</span></div>`+h;
    }
    return h;
  };
  const basePdfDocumentTimelineCategory=pdfDocumentHtml;
  pdfDocumentHtml=async function(kind,x){
    let h=await basePdfDocumentTimelineCategory.apply(this,arguments);
    if(kind==='timeline'){
      const p=(db.projects||[]).find(z=>z.id===x?.project),name=timelineCategoryName(x?.categoryId,p)||'분류 없음';
      const mark=`<div class="timelinePdfCategorySingle">사건 분류 · ${esc(name)}</div>`;
      const pos=h.indexOf('</header>');h=pos>=0?h.slice(0,pos+9)+mark+h.slice(pos+9):mark+h;
    }
    return h;
  };
  const basePdfPrintCssTimelineCategory=pdfPrintCss;
  pdfPrintCss=function(){return basePdfPrintCssTimelineCategory()+`
.timelinePdfCategoryDivider{margin:16px 0 8px;padding:7px 10px;border-left:4px solid #777582;background:#f3f2f5;font-size:10.5pt;font-weight:800;page-break-after:avoid}.timelinePdfCategoryDivider.compact{margin-top:10px}.timelinePdfCategorySingle{margin:0 0 12px;padding:7px 10px;border:1px solid #dedce3;border-radius:8px;background:#f7f6f8;font-size:9.4pt;font-weight:760}`};
  const baseBuildTxtTimelineCategory=buildTxt;
  buildTxt=function(pid){return withTimelineDirectExportOrder(pid,()=>baseBuildTxtTimelineCategory(pid))};
  const baseRenderSelectedTimelineCategory=renderSelectedExport;
  renderSelectedExport=function(){
    const r=baseRenderSelectedTimelineCategory.apply(this,arguments);
    try{
      const pid=v('exportProject'),category=v('selectExportCategory'),host=document.getElementById('selectExportGroups');
      if(pid&&category==='timeline'&&host){
        const ordered=timelineDirectOrderForExport(pid),rows=[...host.querySelectorAll('label.selectExportRow')],map=new Map(rows.map(row=>[row.querySelector('input[name="pdfPick"]')?.value?.split(':')[1],row]));
        const holder=host.querySelector('.selectExportRows')||host;ordered.forEach(x=>{const row=map.get(x.id);if(row)holder.appendChild(row)});
      }
    }catch(_){ }
    return r;
  };

  const baseSaveTimelineSubeventCategory=window.saveTimelineSubevent;
  if(typeof baseSaveTimelineSubeventCategory==='function')window.saveTimelineSubevent=async function(parentId,subId){
    const parent=getDoc('timeline',parentId),groupId=parent?.categoryId||UNCATEGORIZED_FILTER;
    timelineCategorySaveBatching=true;
    let r;
    try{r=await baseSaveTimelineSubeventCategory.apply(this,arguments)}finally{timelineCategorySaveBatching=false}
    if(timelineCategoryEnabled()){
      expandedCategorySet().add(groupId);
      persist();
      await renderTimeline();
      await viewDoc('timeline',parentId);
    }
    return r;
  };
  const baseDeleteTimelineSubeventCategory=window.deleteTimelineSubevent;
  if(typeof baseDeleteTimelineSubeventCategory==='function')window.deleteTimelineSubevent=async function(parentId,subId){
    const parent=getDoc('timeline',parentId),groupId=parent?.categoryId||UNCATEGORIZED_FILTER;
    timelineCategorySaveBatching=true;
    let r;
    try{r=await baseDeleteTimelineSubeventCategory.apply(this,arguments)}finally{timelineCategorySaveBatching=false}
    if(timelineCategoryEnabled()){
      expandedCategorySet().add(groupId);
      await renderTimeline();
      await viewDoc('timeline',parentId);
    }
    return r;
  };

  const baseRenderTimeline=window.renderTimeline;
  window.renderTimeline=async function(){
    if(timelineCategorySaveBatching)return;
    const enabled=timelineCategoryEnabled();
    const oldLimit=limits.timeline;
    if(enabled){
      // 전체 화면도 모든 사건 카드가 있어야 분류 그룹을 완전하게 구성할 수 있다.
      const total=(db.timeline||[]).filter(x=>x.project===currentProjectId).length;
      limits.timeline=Math.max(Number(oldLimit)||20,total||20);
    }
    try{
      const r=await baseRenderTimeline.apply(this,arguments);
      if(enabled)refreshTimelineCategoryUi();
      else document.getElementById('timelineCategoryBar')?.remove();
      return r;
    }finally{
      if(enabled)limits.timeline=oldLimit;
    }
  };
})();
