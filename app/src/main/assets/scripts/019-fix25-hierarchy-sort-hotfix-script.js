
(function(){
  // --- 1) 잠금 번호를 4자리 고정으로 변경 ---
  const oldSubmit=window.submitProjectPin;
  window.submitProjectPin=async function(){
    const input=document.getElementById('projectPinGateInput');
    if(input && !/^\d{4}$/.test(String(input.value||''))){
      const err=document.getElementById('projectPinGateError');if(err)err.textContent='4자리 숫자를 입력해 주세요.';return;
    }
    return oldSubmit?.();
  };
  function patchPinGate(){
    const input=document.getElementById('projectPinGateInput');if(!input||input.dataset.fix25FourPin)return;
    input.dataset.fix25FourPin='1';input.maxLength=4;input.placeholder='4자리 숫자';
    input.addEventListener('input',()=>{
      input.value=String(input.value||'').replace(/\D/g,'').slice(0,4);
      const err=document.getElementById('projectPinGateError');if(err)err.textContent='';
      if(input.value.length===4)setTimeout(()=>window.submitProjectPin?.(),30);
    });
    const confirmBtn=[...document.querySelectorAll('#modalCard button')].find(b=>(b.textContent||'').trim()==='확인');
    if(confirmBtn)confirmBtn.style.display='none';
  }
  const pinObserver=new MutationObserver(()=>patchPinGate());
  pinObserver.observe(document.getElementById('modal')||document.body,{childList:true,subtree:true});

  function patchPrivacyEditor(){
    const p1=document.getElementById('pLockPin'),p2=document.getElementById('pLockPinConfirm');
    for(const el of [p1,p2])if(el){el.maxLength=4;el.placeholder=el===p1&&db.projects.find(p=>p.id===currentProjectId)?.lockEnabled?'새 번호 (변경할 때만)':'4자리 숫자';el.oninput=()=>{el.value=String(el.value||'').replace(/\D/g,'').slice(0,4)}}
    const box=document.querySelector('.projectPrivacyBox .privacyHelp');
    const help='프로젝트를 열거나 목록에서 수정할 때 4자리 숫자 번호를 확인합니다. 번호를 잊으면 앱에서 확인할 수 없으니 기억할 수 있는 번호를 사용해 주세요.';
    if(box && box.textContent!==help)box.textContent=help;
  }
  const privacyObserver=new MutationObserver(()=>patchPrivacyEditor());
  privacyObserver.observe(document.getElementById('modal')||document.body,{childList:true,subtree:true});

  // 기존 saveProject 래퍼보다 바깥에서 4자리만 허용합니다.
  const prevSaveProjectFourPin=saveProject;
  saveProject=async function(id){
    const lockOn=!!document.getElementById('pLockEnabled')?.checked;
    const old=db.projects.find(x=>x.id===id),pin=String(document.getElementById('pLockPin')?.value||'');
    if(lockOn && (pin || !old?.lockHash) && !/^\d{4}$/.test(pin))return alert('잠금 번호는 4자리 숫자로 입력해 주세요.');
    return prevSaveProjectFourPin(id);
  };

  // --- 2) 그룹/폴더 계층형 직접 정렬 ---
  const groupedKinds=['settings','characters','stories'];
  window.fix25GroupSortMode=window.fix25GroupSortMode||{settings:false,characters:false,stories:false};
  window.fix25InnerSort=window.fix25InnerSort||{kind:'',key:''};

  function groupStore(kind){return kind==='settings'?'settingGroups':kind==='characters'?'characterGroups':'storyFolders'}
  function groupTitle(kind,g){return g?.name||''}
  function getGroups(kind,pid=currentProjectId){
    const arr=(db[groupStore(kind)]||[]).filter(g=>g.project===pid);
    let changed=false,max=-1;
    for(const g of arr)if(Number.isFinite(Number(g.sortOrder)))max=Math.max(max,Number(g.sortOrder));
    for(const g of arr)if(!Number.isFinite(Number(g.sortOrder))){g.sortOrder=++max;changed=true}
    arr.sort((a,b)=>Number(a.sortOrder)-Number(b.sortOrder)||(a.created||0)-(b.created||0));
    arr.forEach((g,i)=>{if(Number(g.sortOrder)!==i){g.sortOrder=i;changed=true}});
    if(changed)persist();
    return arr;
  }
  function itemBelongs(kind,x,key){
    if(kind==='stories')return (x.folderId||'__none')===key;
    return (String(x.group||'').trim()||'__none')===key;
  }
  function groupKey(kind,g){return g?.id||'__none'}
  function keyForNamedGroup(kind,g){return kind==='stories'?g.id:g.name}
  function virtualKey(){return '__none'}
  function groupDisplayName(kind,key){
    if(key==='__none')return kind==='stories'?'폴더 없음':'미분류';
    const g=getGroups(kind).find(g=>keyForNamedGroup(kind,g)===key);return g?.name||'';
  }
  function orderedItemsInGroup(kind,key,pid=currentProjectId){
    const arr=(db[kind]||[]).filter(x=>x.project===pid&&itemBelongs(kind,x,key));
    arr.sort((a,b)=>(a.displayOrder!=null&&a.displayOrder!==''&&Number.isFinite(Number(a.displayOrder)))&&(b.displayOrder!=null&&b.displayOrder!==''&&Number.isFinite(Number(b.displayOrder)))?Number(a.displayOrder)-Number(b.displayOrder):(b.updated||b.created||0)-(a.updated||a.created||0));
    return arr;
  }
  function flattenOrders(kind,pid=currentProjectId){
    const groups=getGroups(kind,pid),ordered=[];
    for(const g of groups){const key=keyForNamedGroup(kind,g);ordered.push(...orderedItemsInGroup(kind,key,pid))}
    ordered.push(...orderedItemsInGroup(kind,'__none',pid));
    ordered.forEach((x,i)=>x.displayOrder=i);
    if(typeof syncCategoryArrayOrder==='function')try{syncCategoryArrayOrder(kind,pid)}catch(_){ }
    persist();
  }
  for(const kind of groupedKinds)flattenOrders(kind);

  function reorderRenderedPanels(kind){
    const list=document.getElementById(kind+'List');if(!list)return;
    const panels=[...list.querySelectorAll(':scope > .groupPanel')];if(!panels.length)return;
    const desired=getGroups(kind).map(g=>g.name).concat([kind==='stories'?'폴더 없음':'미분류']);
    const byName=new Map(panels.map(p=>[(p.querySelector('.groupPanelTitle')?.textContent||'').trim(),p]));
    for(const name of desired){const p=byName.get(name);if(p)list.appendChild(p)}
  }
  function findPanelKey(kind,panel){
    const name=(panel.querySelector('.groupPanelTitle')?.textContent||'').trim();
    if(name===(kind==='stories'?'폴더 없음':'미분류'))return '__none';
    const g=getGroups(kind).find(g=>g.name===name);return g?keyForNamedGroup(kind,g):'__none';
  }
  function itemTitle(kind,x){return kind==='characters'?(x.name||'이름 없음'):(x.title||'제목 없음')}
  function renderInnerSortPanel(kind,key,panel){
    const scroller=panel.querySelector('.groupPanelItemsScroll');if(!scroller)return;
    const arr=orderedItemsInGroup(kind,key);
    scroller.innerHTML=`<div class="groupInnerManualList">${arr.length?arr.map((x,i)=>`<div class="groupInnerManualRow"><div class="groupInnerManualInfo"><b>${esc(itemTitle(kind,x))}</b><div class="meta">${i+1} / ${arr.length}</div></div><div class="groupInnerManualBtns"><button ${i===0?'disabled':''} onclick="moveInnerGroupItem('${kind}','${encodeURIComponent(key)}','${x.id}',-1)">↑</button><button ${i===arr.length-1?'disabled':''} onclick="moveInnerGroupItem('${kind}','${encodeURIComponent(key)}','${x.id}',1)">↓</button></div></div>`).join(''):'<div class="groupPanelEmpty">정렬할 항목이 없습니다.</div>'}</div>`;
  }
  window.moveInnerGroupItem=function(kind,keyEnc,id,dir){
    const key=decodeURIComponent(keyEnc),arr=orderedItemsInGroup(kind,key),i=arr.findIndex(x=>x.id===id),j=i+Number(dir);if(i<0||j<0||j>=arr.length)return;
    [arr[i],arr[j]]=[arr[j],arr[i]];
    // 이 그룹 안의 상대 순서를 먼저 부여한 뒤 전체 그룹 순서로 평탄화합니다.
    arr.forEach((x,n)=>x.displayOrder=n);
    const groups=getGroups(kind),flat=[];
    for(const g of groups){const k=keyForNamedGroup(kind,g);flat.push(...(k===key?arr:orderedItemsInGroup(kind,k)))}
    flat.push(...(key==='__none'?arr:orderedItemsInGroup(kind,'__none')));
    flat.forEach((x,n)=>x.displayOrder=n);persist();
    renderGroupedKind(kind);
  };
  window.toggleInnerGroupSort=function(kind,keyEnc){
    const key=decodeURIComponent(keyEnc);
    if(window.fix25InnerSort.kind===kind&&window.fix25InnerSort.key===key)window.fix25InnerSort={kind:'',key:''};else window.fix25InnerSort={kind,key};
    renderGroupedKind(kind);
  };
  function enhanceGroupedPanels(kind){
    if(fix25GroupSortMode[kind])return;
    reorderRenderedPanels(kind);
    const list=document.getElementById(kind+'List');if(!list)return;
    for(const panel of list.querySelectorAll(':scope > .groupPanel')){
      if(!panel.classList.contains('open'))continue;
      const key=findPanelKey(kind,panel),body=panel.querySelector('.groupPanelBody');if(!body)continue;
      if(!body.querySelector('.groupInnerSortBar')){
        const bar=document.createElement('div');bar.className='groupInnerSortBar';
        const active=fix25InnerSort.kind===kind&&fix25InnerSort.key===key;
        bar.innerHTML=`<button type="button" class="${active?'primary':''}" onclick="toggleInnerGroupSort('${kind}','${encodeURIComponent(key)}')">${active?'정렬 완료':'내부 직접 정렬'}</button>`;
        body.insertBefore(bar,body.querySelector('.groupPanelItemsScroll'));
      }
      if(fix25InnerSort.kind===kind&&fix25InnerSort.key===key)renderInnerSortPanel(kind,key,panel);
    }
  }
  function renderGroupOrderList(kind){
    const list=document.getElementById(kind+'List');if(!list)return;
    const arr=getGroups(kind),label=kind==='settings'?'설정 그룹':kind==='characters'?'캐릭터 그룹':'썰 / 장문 폴더';
    list.innerHTML=`<div class="categorySortNotice">↑ ↓ 버튼으로 <b>${label}</b>의 표시/PDF 순서를 바꿉니다. 각 그룹 안의 항목 순서는 그룹을 펼친 뒤 ‘내부 직접 정렬’에서 바꿀 수 있습니다.</div><div class="groupOrderManualList">${arr.length?arr.map((g,i)=>`<div class="groupOrderManualRow"><div class="groupOrderManualInfo"><b>${esc(g.name)}</b><div class="meta">${i+1} / ${arr.length}</div></div><div class="groupOrderManualBtns"><button ${i===0?'disabled':''} onclick="moveGroupOrder('${kind}','${g.id}',-1)">↑</button><button ${i===arr.length-1?'disabled':''} onclick="moveGroupOrder('${kind}','${g.id}',1)">↓</button></div></div>`).join(''):'<div class="empty">정렬할 그룹/폴더가 없습니다.</div>'}</div>`;
    const btn=document.getElementById(kind+'ManualSortBtn');if(btn){btn.textContent='정렬 완료';btn.classList.add('primary')}
  }
  window.moveGroupOrder=function(kind,id,dir){
    const arr=getGroups(kind),i=arr.findIndex(g=>g.id===id),j=i+Number(dir);if(i<0||j<0||j>=arr.length)return;
    [arr[i],arr[j]]=[arr[j],arr[i]];arr.forEach((g,n)=>g.sortOrder=n);persist();flattenOrders(kind);renderGroupOrderList(kind);
  };
  function renderGroupedKind(kind){
    ({settings:renderSettings,characters:renderCharacters,stories:renderStories}[kind])?.();
  }

  // 기존 상단 직접정렬 핸들러를 그룹/폴더 정렬용으로 바꿉니다. 관계도는 기존 방식 유지.
  const prevToggleCategoryManualSort=window.toggleCategoryManualSort;
  window.toggleCategoryManualSort=function(kind){
    if(!groupedKinds.includes(kind))return prevToggleCategoryManualSort?.(kind);
    categoryManualSortMode[kind]=false;
    fix25GroupSortMode[kind]=!fix25GroupSortMode[kind];
    fix25InnerSort={kind:'',key:''};
    if(fix25GroupSortMode[kind])renderGroupOrderList(kind);else renderGroupedKind(kind);
  };

  // 최종 렌더러를 한 번 더 감싸서 그룹 순서 및 내부 정렬 버튼을 적용합니다.
  const baseSettings=renderSettings;
  renderSettings=function(){
    if(fix25GroupSortMode.settings){renderGroupOrderList('settings');return}
    const r=baseSettings();setTimeout(()=>enhanceGroupedPanels('settings'),0);return r;
  };
  const baseCharacters=renderCharacters;
  renderCharacters=async function(){
    if(fix25GroupSortMode.characters){renderGroupOrderList('characters');return}
    const r=await baseCharacters();setTimeout(()=>enhanceGroupedPanels('characters'),0);return r;
  };
  const baseStories=renderStories;
  renderStories=async function(){
    if(fix25GroupSortMode.stories){renderGroupOrderList('stories');return}
    const r=await baseStories();setTimeout(()=>enhanceGroupedPanels('stories'),0);return r;
  };

  // 그룹/폴더 편집 후에도 저장된 순서를 유지하고 최종 항목 순서를 다시 계산합니다.
  const prevSaveGroupLinksModal=window.saveGroupLinksModal;
  if(prevSaveGroupLinksModal)window.saveGroupLinksModal=function(kind,id){
    const r=prevSaveGroupLinksModal(kind,id);if(groupedKinds.includes(kind))setTimeout(()=>{getGroups(kind);flattenOrders(kind)},0);return r;
  };

  // 최초 표시에도 버튼/순서 반영.
  setTimeout(()=>{try{enhanceGroupedPanels('settings');enhanceGroupedPanels('characters');enhanceGroupedPanels('stories')}catch(_){}},80);
})();
