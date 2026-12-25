
// ===== fix25 stable: 창작형 프로젝트 직접 정렬 (프로젝트 진입 이후에만 동작) =====
(function(){
  const creativeTypes=new Set(['advanced','general','short','fanwork']);
  const groupedKinds=['settings','characters','stories'];
  const allKinds=['settings','characters','relations','stories'];
  const labels={settings:'설정 그룹',characters:'캐릭터 그룹',stories:'썰 / 장문 폴더',relations:'관계도'};
  const state={top:'',innerKind:'',innerKey:'',panelLimits:{},itemLimits:{}};
  function panelLimit(kind){return Number(state.panelLimits[kind]||20)}
  // 그룹/폴더 안 항목은 개수 제한 없이 스크롤 영역에서 모두 표시합니다. (내부 더 보기 제거)
  function itemLimit(kind,key){return Infinity}
  function morePanels(kind){state.panelLimits[kind]=panelLimit(kind)+20;renderKind(kind)}
  function moreGroupItems(kind,keyEnc){renderKind(kind)}
  window.fix25MorePanelsStable=morePanels;
  window.fix25MoreGroupItemsStable=moreGroupItems;

  function isCreative(){return !!currentProjectId && creativeTypes.has(currentProjectType())}
  function project(){return (db.projects||[]).find(p=>p.id===currentProjectId)}
  function storeName(kind){return kind==='settings'?'settingGroups':kind==='characters'?'characterGroups':'storyFolders'}
  function itemTitle(kind,x){return kind==='characters'?(x.name||'이름 없음'):(x.title||'제목 없음')}
  function groupKey(kind,g){return g?'g:'+g.id:'__none'}
  function groupLabel(kind,g){return g?.name||(kind==='stories'?'폴더 없음':'미분류')}
  function rawGroups(kind){return (db[storeName(kind)]||[]).filter(g=>g.project===currentProjectId).slice().sort((a,b)=>(a.created||0)-(b.created||0))}
  function groupItems(kind,g){
    const src=(db[kind]||[]).filter(x=>x.project===currentProjectId);
    if(!g)return kind==='stories'?src.filter(x=>!x.folderId):src.filter(x=>!String(x.group||'').trim());
    return kind==='stories'?src.filter(x=>x.folderId===g.id):src.filter(x=>String(x.group||'').trim()===g.name);
  }
  function defs(kind){
    const out=rawGroups(kind).map(g=>({key:groupKey(kind,g),label:groupLabel(kind,g),group:g}));
    if(groupItems(kind,null).length)out.push({key:'__none',label:groupLabel(kind,null),group:null});
    return out;
  }
  function groupOrder(kind){
    const p=project();if(!p)return [];
    p.categoryGroupOrder=p.categoryGroupOrder||{};
    const ds=defs(kind),valid=new Set(ds.map(d=>d.key));
    const saved=(Array.isArray(p.categoryGroupOrder[kind])?p.categoryGroupOrder[kind]:[]).filter(k=>valid.has(k));
    for(const d of ds)if(!saved.includes(d.key))saved.push(d.key);
    p.categoryGroupOrder[kind]=saved;
    return saved;
  }
  function orderedDefs(kind){
    const ds=defs(kind),mode=v(kind+'Sort')||'latest';
    if(mode==='manual'){const m=new Map(ds.map(d=>[d.key,d]));return groupOrder(kind).map(k=>m.get(k)).filter(Boolean)}
    const stamp=d=>{if(d?.group)return Number(d.group.updated||d.group.created||0);const items=groupItems(kind,null);if(!items.length)return 0;const times=items.map(x=>Number(x.updated||x.created||0));return mode==='oldest'?Math.min(...times):Math.max(...times)};
    return ds.slice().sort((a,b)=>{if(a.key==='__none'&&b.key!=='__none')return 1;if(b.key==='__none'&&a.key!=='__none')return -1;if(mode==='name')return String(a.label||'').localeCompare(String(b.label||''),'ko');const av=stamp(a),bv=stamp(b);return mode==='oldest'?(av-bv||String(a.label||'').localeCompare(String(b.label||''),'ko')):(bv-av||String(a.label||'').localeCompare(String(b.label||''),'ko'))})
  }
  function ensureItemOrder(kind){
    const arr=(db[kind]||[]).filter(x=>x.project===currentProjectId);if(!arr.length)return;
    let max=-1,changed=false;
    for(const x of arr){const n=Number(x.displayOrder);if(Number.isFinite(n))max=Math.max(max,n)}
    for(const x of arr){if(!(x.displayOrder!==null&&x.displayOrder!==undefined&&x.displayOrder!==''&&Number.isFinite(Number(x.displayOrder)))){x.displayOrder=++max;changed=true}}
    if(changed)persist();
  }
  function orderedItems(kind,def){
    ensureItemOrder(kind);
    return groupItems(kind,def?.group||null).slice().sort((a,b)=>Number(a.displayOrder)-Number(b.displayOrder)||(a.created||0)-(b.created||0));
  }
  function flattenGrouped(kind){
    const flat=[];for(const d of orderedDefs(kind))flat.push(...orderedItems(kind,d));
    flat.forEach((x,i)=>x.displayOrder=i);persist();
  }
  function orderedFlat(kind,pid=currentProjectId){
    const arr=(db[kind]||[]).filter(x=>x.project===pid).slice();
    let max=-1;for(const x of arr){const n=Number(x.displayOrder);if(Number.isFinite(n))max=Math.max(max,n)}
    let changed=false;for(const x of arr)if(!(x.displayOrder!==null&&x.displayOrder!==undefined&&x.displayOrder!==''&&Number.isFinite(Number(x.displayOrder)))){x.displayOrder=++max;changed=true}
    if(changed)persist();
    return arr.sort((a,b)=>Number(a.displayOrder)-Number(b.displayOrder)||(a.created||0)-(b.created||0));
  }

  // 그룹/폴더형 카테고리는 자동정렬도 상위 묶음이 기준입니다.
  // 내부 항목은 자동정렬과 무관하게 displayOrder(직접정렬)를 유지합니다.
  const baseListData=listData;
  listData=function(kind,fields){
    if(!isCreative()||!allKinds.includes(kind))return baseListData(kind,fields);
    const mode=v(kind+'Sort')||'latest',grouped=groupedKinds.includes(kind);
    const q=v(kind+'Search').toLowerCase(),tg=v(kind+'Tag');
    if(grouped&&mode!=='manual'&&(q||tg))return baseListData(kind,fields);
    if(!grouped&&mode!=='manual')return baseListData(kind,fields);
    let all=(db[kind]||[]).filter(x=>x.project===currentProjectId);
    const tagSet=[...new Set(all.flatMap(x=>String(x.tags||'').split(',').map(t=>t.trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b,'ko'));
    const tagSel=document.getElementById(kind+'Tag');if(tagSel){const old=tagSel.value;tagSel.innerHTML='<option value="">모든 태그</option>'+tagSet.map(t=>`<option value="${esc(t)}">#${esc(t)}</option>`).join('');if(tagSet.includes(old))tagSel.value=old}
    let arr=orderedFlat(kind).filter(x=>fields.map(f=>x[f]||'').join(' ').toLowerCase().includes(q)&&(!tg||String(x.tags||'').split(',').map(t=>t.trim()).includes(tg)));
    const count=document.getElementById(kind+'Count');if(count)count.textContent=`이 프로젝트에 ${all.length}개`;
    if(grouped){toggleMore(kind+'More',0,999999);return arr}
    toggleMore(kind+'More',arr.length,limits[kind]);return arr.slice(0,limits[kind]);
  };

  function installButton(kind){
    const host=document.getElementById('project'+cap(kind));if(!host)return;
    // 그룹 관리 바가 추가되어도 '+ 새 항목' 버튼을 기준으로 정확히 같은 줄에 붙입니다.
    const add=[...host.querySelectorAll('button')].find(b=>/새 항목|새 설정|새 캐릭터|새 관계|새 썰/.test((b.textContent||'').trim()));
    const toolbar=add?.closest('.toolbar')||[...host.querySelectorAll('.toolbar')][0];
    if(!toolbar)return;
    let btn=document.getElementById('fix25Sort_'+kind);
    if(btn && btn.parentElement!==toolbar)btn.remove();
    btn=document.getElementById('fix25Sort_'+kind);
    if(!btn){btn=document.createElement('button');btn.id='fix25Sort_'+kind;btn.type='button';btn.onclick=()=>toggleTop(kind);if(add)add.before(btn);else toolbar.appendChild(btn)}
    btn.textContent=state.top===kind?'정렬 완료':'직접 정렬';btn.classList.toggle('primary',state.top===kind);
    const sel=document.getElementById(kind+'Sort');
    if(sel&&!sel.querySelector('option[value="manual"]'))sel.insertAdjacentHTML('afterbegin','<option value="manual">직접 정렬순</option>');
    if(sel&&sel.dataset.fix25Manual!=='1'){sel.dataset.fix25Manual='1';try{syncAppSelect?.(sel)}catch(_){ }}
  }
  function installAll(){if(!isCreative())return;allKinds.forEach(installButton)}

  function groupVisible(kind,d){
    if(kind!=='settings')return true;
    const f=window.csSettingsGroupFilter;
    if(typeof f!=='function')return true;
    try{return !!f(d&&d.group?d.group:null);}catch(_){return true;}
  }
  function renderTop(kind){
    const list=document.getElementById(kind+'List');if(!list)return;
    if(kind==='relations'){
      const arr=orderedFlat(kind);list.innerHTML=`<div class="categorySortNotice">↑ ↓ 버튼으로 관계도 순서를 바꿉니다.</div><div class="fix25OrderList">${arr.map((x,i)=>orderRow(kind,x.id,itemTitle(kind,x),i,arr.length,'')).join('')}</div>`;return;
    }
    // v3.0.2: 설정 직접 정렬 화면도 현재 탭·분류 칩에 보이는 그룹만 나열한다(순서 배열 자체는 그대로 유지).
    const ds=orderedDefs(kind).filter(d=>groupVisible(kind,d));list.innerHTML=`<div class="categorySortNotice">↑ ↓ 버튼으로 ${labels[kind]} 순서를 바꿉니다. 그룹/폴더 안의 항목은 펼친 뒤 따로 정렬합니다.</div><div class="fix25OrderList">${ds.map((d,i)=>`<div class="fix25OrderRow"><div><b>${esc(d.label)}</b><div class="meta">${i+1} / ${ds.length}</div></div><div class="fix25OrderBtns"><button ${i===0?'disabled':''} onclick="fix25MoveGroupStable('${kind}','${encodeURIComponent(d.key)}',-1)">↑</button><button ${i===ds.length-1?'disabled':''} onclick="fix25MoveGroupStable('${kind}','${encodeURIComponent(d.key)}',1)">↓</button></div></div>`).join('')}</div>`;
  }
  function orderRow(kind,id,title,i,total,key){return `<div class="fix25OrderRow"><div><b>${esc(title)}</b><div class="meta">${i+1} / ${total}</div></div><div class="fix25OrderBtns"><button ${i===0?'disabled':''} onclick="fix25MoveItemStable('${kind}','${id}',-1,'${encodeURIComponent(key||'')}')">↑</button><button ${i===total-1?'disabled':''} onclick="fix25MoveItemStable('${kind}','${id}',1,'${encodeURIComponent(key||'')}')">↓</button></div></div>`}
  function toggleTop(kind){
    if(!isCreative())return;
    state.top=state.top===kind?'':kind;state.innerKind='';state.innerKey='';
    if(state.top===kind){const sel=document.getElementById(kind+'Sort');if(sel){sel.value='manual';try{syncAppSelect?.(sel)}catch(_){ }try{window.csSortPrefSave?.(kind,'manual')}catch(_){ }}}
    if(groupedKinds.includes(kind)){groupOrder(kind);flattenGrouped(kind)}else ensureItemOrder(kind);
    if(state.top===kind)renderTop(kind);else renderKind(kind);
    installAll();
  }
  window.fix25ToggleTopStable=toggleTop;
  // v3.0.2: 탭 전환 등으로 직접 정렬 편집 상태를 빠져나갈 때 사용
  window.fix25ResetTopSort=function(){if(!state.top)return false;state.top='';state.innerKind='';state.innerKey='';try{installAll()}catch(_){ }return true;};
  window.fix25MoveGroupStable=function(kind,keyEnc,dir){
    const p=project();if(!p)return;const key=decodeURIComponent(keyEnc),order=groupOrder(kind),i=order.indexOf(key);if(i<0)return;
    if(kind==='settings'){
      // v3.0.2: 보이는 그룹끼리만 한 칸씩 교환 — 숨김 그룹(다른 탭·분류)의 위치와 상대 순서는 그대로 보존한다.
      const vis=orderedDefs(kind).filter(d=>groupVisible(kind,d));
      const vi=vis.findIndex(d=>d.key===key),vj=vi+Number(dir);
      if(vi<0||vj<0||vj>=vis.length)return;
      const other=vis[vj].key,oi=order.indexOf(other);if(oi<0)return;
      const tmp=order[i];order[i]=order[oi];order[oi]=tmp;
    }else{
      const j=i+Number(dir);if(j<0||j>=order.length)return;
      [order[i],order[j]]=[order[j],order[i]];
    }
    p.categoryGroupOrder[kind]=order;flattenGrouped(kind);renderTop(kind);
  };
  window.fix25MoveItemStable=function(kind,id,dir,keyEnc){
    let arr,key=decodeURIComponent(keyEnc||'');
    let def=null;
    if(key&&groupedKinds.includes(kind)){def=defs(kind).find(x=>x.key===key);if(!def)return;arr=orderedItems(kind,def)}else arr=orderedFlat(kind);
    const i=arr.findIndex(x=>x.id===id),j=i+Number(dir);if(i<0||j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]];
    if(key&&groupedKinds.includes(kind)){
      arr.forEach((x,n)=>x.displayOrder=n);
    }else arr.forEach((x,n)=>x.displayOrder=n);
    persist();
    if(state.innerKind===kind&&state.innerKey===key&&def){
      // 전체 카테고리를 다시 그리지 않고 현재 정렬 목록만 갱신해 화면 깜빡임/지직거림을 줄입니다.
      const list=document.getElementById(kind+'List');
      const panel=[...(list?.querySelectorAll(':scope > .groupPanel')||[])].find(p=>(p.querySelector('.groupPanelTitle')?.textContent||'').trim()===def.label);
      const scroller=panel?.querySelector('.groupPanelItemsScroll');
      if(scroller){
        const top=scroller.scrollTop;
        scroller.innerHTML=`<div class="fix25OrderList">${arr.map((x,n)=>orderRow(kind,x.id,itemTitle(kind,x),n,arr.length,key)).join('')}</div>`;
        scroller.scrollTop=top;
        return;
      }
    }
    if(state.top===kind)renderTop(kind);else renderKind(kind);
  };

  function panelDef(kind,panel){const title=(panel.querySelector('.groupPanelTitle')?.textContent||'').trim();return defs(kind).find(d=>d.label===title)}
  function applyGroupedMore(kind,list,panels){
    // 카테고리 바깥 더보기: 그룹/폴더 자체가 20개를 넘을 때만 표시합니다.
    list.querySelector(':scope > .fix25GroupMore')?.remove();
    const ordered=[...panels];
    const lim=panelLimit(kind);
    ordered.forEach((p,i)=>p.style.display=i<lim?'':'none');
    if(ordered.length>lim){
      const b=document.createElement('button');b.type='button';b.className='loadMore fix25GroupMore';b.textContent=`더 보기 +${Math.min(20,ordered.length-lim)}`;b.onclick=()=>morePanels(kind);list.appendChild(b);
    }
  }
  function applyInnerMore(kind,d,panel,scroll,active){
    // 그룹/폴더 안 항목은 10개 제한과 '더 보기' 없이 전부 렌더하고, .groupPanelItemsScroll 안에서 스크롤해 봅니다.
    panel.querySelectorAll('.fix25InnerMore').forEach(b=>b.remove());
    if(active)return;
    for(const el of scroll.children){if(el.classList?.contains('item')&&el.style.display==='none')el.style.display='';}
  }
  function enhancePanels(kind){
    if(!isCreative()||state.top===kind)return;
    const list=document.getElementById(kind+'List');if(!list)return;
    const panels=[...list.querySelectorAll(':scope > .groupPanel')];if(!panels.length)return;
    const map=new Map(panels.map(p=>[(p.querySelector('.groupPanelTitle')?.textContent||'').trim(),p]));
    const sorted=[];
    for(const d of orderedDefs(kind)){const p=map.get(d.label);if(p){list.appendChild(p);sorted.push(p)}}
    applyGroupedMore(kind,list,sorted);
    for(const panel of sorted){
      if(!panel.classList.contains('open'))continue;
      const d=panelDef(kind,panel);if(!d)continue;
      const body=panel.querySelector('.groupPanelBody'),scroll=panel.querySelector('.groupPanelItemsScroll');if(!body||!scroll)continue;
      let bar=body.querySelector('.fix25InnerBar');
      if(!bar){bar=document.createElement('div');bar.className='fix25InnerBar';body.insertBefore(bar,scroll)}
      const active=state.innerKind===kind&&state.innerKey===d.key;
      bar.innerHTML=`<button type="button" class="${active?'primary':''}" onclick="fix25ToggleInnerStable('${kind}','${encodeURIComponent(d.key)}')">${active?'정렬 완료':'직접 정렬'}</button>`;
      if(active){
        const arr=orderedItems(kind,d);
        scroll.innerHTML=`<div class="fix25OrderList">${arr.map((x,i)=>orderRow(kind,x.id,itemTitle(kind,x),i,arr.length,d.key)).join('')}</div>`;
      }
      applyInnerMore(kind,d,panel,scroll,active);
    }
  }
  window.fix25ToggleInnerStable=function(kind,keyEnc){const key=decodeURIComponent(keyEnc);if(state.innerKind===kind&&state.innerKey===key){state.innerKind='';state.innerKey=''}else{state.innerKind=kind;state.innerKey=key}renderKind(kind)};

  const baseRenderSettings=renderSettings,baseRenderCharacters=renderCharacters,baseRenderStories=renderStories,baseRenderRelations=renderRelations;
  function filterActive(kind){return !!String(v(kind+'Search')||'').trim() || !!v(kind+'Tag')}
  function filteredRows(kind,fields){
    let arr=listData(kind,fields);
    // 직접 정렬순에서는 그룹형 listData가 전체 결과를 반환하므로 검색 결과도 일반 목록처럼 20개 단위로 제한합니다.
    if(v(kind+'Sort')==='manual'&&groupedKinds.includes(kind)){
      toggleMore(kind+'More',arr.length,limits[kind]);arr=arr.slice(0,limits[kind]);
    }
    document.getElementById(kind+'List')?.querySelectorAll(':scope > .fix25GroupMore').forEach(x=>x.remove());
    return arr;
  }
  function renderSettingsFiltered(){
    const a=filteredRows('settings',['title','type','tags','body','status','group']);
    settingsList.innerHTML=a.length?a.map(x=>`<div class="item ${x.favorite?'favorite':''}" onclick="viewDoc('settings','${x.id}')">${itemTop(x.title,creativeStatusValue(x.status),`${esc(x.type)} · ${fmt(x.updated)}`,'settings',x)}<div class="itemBody"><div class="chips"><span class="pill">그룹 · ${esc(groupName(x))}</span></div>${tags(x.tags)}<div class="chips">${linkedChips(x.linkedIds)}</div>${isAdvancedProject()&&(x.musicTracks||[]).length?`<div class="meta">🎵 음악 ${(x.musicTracks||[]).length}곡</div>`:''}<div class="snippet">${esc(x.body||'내용 없음')}</div></div></div>`).join(''):'<div class="empty">검색 결과가 없습니다.</div>';
  }
  async function renderCharactersFiltered(){
    const a=filteredRows('characters',['name','alias','role','tags','body','status','group']),rows=[];
    for(const c of a){
      const portrait=c.portraitId?await getFile(c.portraitId):'',race=getDoc('settings',c.raceId)?.title,region=getDoc('settings',c.regionId)?.title,classification=getDoc('settings',c.classificationId)?.title,rels=(c.relationIds||[]).map(id=>{let r=getDoc('relations',id);return r?`${r.title}${c.relationRanks?.[id]?' · '+c.relationRanks[id]:''}`:''}).filter(Boolean);
      rows.push(`<div class="item ${c.favorite?'favorite':''}" onclick="viewDoc('characters','${c.id}')"><div class="characterCardTop ${portrait?'':'characterCardNoImage'}">${portrait?`<img class="characterPortraitBig" src="${portrait}">`:''}<div class="characterSummary"><div class="itemTitleLine"><span class="itemTitle">${esc(c.name)}</span><span class="status">${esc(c.status||'아이디어')}</span></div><div class="meta itemMeta">${esc(c.age||'나이 미정')} · ${esc(c.role||'역할 미정')} · <span class="studioCharacterUpdated">${fmt(c.updated)}</span></div>${c.alias?`<div class="meta" style="margin-top:5px">별칭 · ${esc(c.alias)}</div>`:''}</div><div class="characterFav">${favButton('characters',c)}</div></div><div class="itemBody"><div class="chips"><span class="pill">그룹 · ${esc(groupName(c))}</span>${race?`<span class="pill">종족 · ${esc(race)}</span>`:''}${region?`<span class="pill">지역 · ${esc(region)}</span>`:''}${classification?`<span class="pill">분류 · ${esc(classification)}</span>`:''}${(isAdvancedProject()||currentProjectType()==='fanwork')&&(c.musicTracks||[]).length?`<span class="pill">🎵 캐릭터송 ${(c.musicTracks||[]).length}곡</span>`:''}</div>${tags(c.tags)}${rels.length?`<div class="meta">관계/소속 · ${rels.map(esc).join(' · ')}</div>`:''}<div class="chips">${linkedChips(c.linkedIds)}</div><div class="snippet">${esc(c.body||'설정 없음')}</div></div></div>`)
    }
    charactersList.innerHTML=rows.length?rows.join(''):'<div class="empty">검색 결과가 없습니다.</div>';
  }
  async function renderStoriesFiltered(){
    let a=filteredRows('stories',['title','tags','body','status']);
    const folder=v('storiesFolderFilter');if(folder==='__none')a=a.filter(x=>!x.folderId);else if(folder)a=a.filter(x=>x.folderId===folder);
    const rows=[];
    for(const x of a){let thumbs=[];for(const iid of(x.imageIds||[]).slice(0,4)){const d=await getFile(iid);if(d)thumbs.push(`<img class="storyThumb" src="${d}">`)}const folderName=storyFolderName(x.folderId);rows.push(`<div class="item ${x.favorite?'favorite':''}" onclick="viewDoc('stories','${x.id}')">${itemTop(x.title,creativeStatusValue(x.status),`${folderName?esc(folderName)+' · ':''}${fmt(x.updated)} · ${(x.body||'').length.toLocaleString()}자`,'stories',x)}<div class="itemBody">${folderName?`<div class="chips"><span class="pill storyFolderPill">${folderColorIcon(x.folderId)}${esc(folderName)}</span></div>`:''}${tags(x.tags)}<div class="chips">${linkedChips(x.linkedIds)}</div><div class="snippet">${esc(x.body||'내용 없음')}</div>${thumbs.length?`<div class="thumbRow">${thumbs.join('')}</div>`:''}</div></div>`)}
    storiesList.innerHTML=rows.length?rows.join(''):'<div class="empty">검색 결과가 없습니다.</div>';
  }
  renderSettings=function(){
    if(filterActive('settings')){state.top='';state.innerKind='';state.innerKey='';renderSettingsFiltered();setTimeout(()=>installButton('settings'),0);return}
    if(state.top==='settings'){renderTop('settings');setTimeout(()=>installButton('settings'),0);return}
    const r=baseRenderSettings();setTimeout(()=>{enhancePanels('settings');installButton('settings')},0);return r
  };
  renderCharacters=async function(){
    if(filterActive('characters')){state.top='';state.innerKind='';state.innerKey='';await renderCharactersFiltered();setTimeout(()=>installButton('characters'),0);return}
    if(state.top==='characters'){renderTop('characters');setTimeout(()=>installButton('characters'),0);return}
    const r=await baseRenderCharacters();setTimeout(()=>{enhancePanels('characters');installButton('characters')},0);return r
  };
  renderStories=async function(){
    if(filterActive('stories')){state.top='';state.innerKind='';state.innerKey='';await renderStoriesFiltered();setTimeout(()=>installButton('stories'),0);return}
    if(state.top==='stories'){renderTop('stories');setTimeout(()=>installButton('stories'),0);return}
    const r=await baseRenderStories();setTimeout(()=>{enhancePanels('stories');installButton('stories')},0);return r
  };
  renderRelations=function(){if(state.top==='relations'){renderTop('relations');setTimeout(()=>installButton('relations'),0);return}const r=baseRenderRelations();setTimeout(()=>installButton('relations'),0);return r};
  function renderKind(kind){({settings:renderSettings,characters:renderCharacters,relations:renderRelations,stories:renderStories}[kind])?.();setTimeout(installAll,0)}

  // PDF/TXT 생성 직전에 해당 프로젝트 배열만 저장된 순서로 임시 정렬합니다.
  function withOrderedArrays(pid,fn){
    const originals={};for(const kind of allKinds){originals[kind]=db[kind];const own=(db[kind]||[]).filter(x=>x.project===pid).slice().sort((a,b)=>Number(a.displayOrder??1e9)-Number(b.displayOrder??1e9)||(a.created||0)-(b.created||0));db[kind]=[...own,...(db[kind]||[]).filter(x=>x.project!==pid)]}
    try{return fn()}finally{for(const kind of allKinds)db[kind]=originals[kind]}
  }
  const baseBuildTxt=buildTxt;buildTxt=function(pid){return withOrderedArrays(pid,()=>baseBuildTxt(pid))};
  const baseProjectPdfHtml=projectPdfHtml;projectPdfHtml=async function(pid){const originals={};for(const kind of allKinds){originals[kind]=db[kind];const own=(db[kind]||[]).filter(x=>x.project===pid).slice().sort((a,b)=>Number(a.displayOrder??1e9)-Number(b.displayOrder??1e9)||(a.created||0)-(b.created||0));db[kind]=[...own,...(db[kind]||[]).filter(x=>x.project!==pid)]}try{return await baseProjectPdfHtml(pid)}finally{for(const kind of allKinds)db[kind]=originals[kind]}};

  const baseOpenProjectStable=openProject;
  openProject=async function(id){
    const r=await baseOpenProjectStable(id);
    if(currentProjectId===id&&isCreative()){
      // 프로젝트 진입 시 현재 선택된 자동/직접 정렬값을 유지합니다.
      setTimeout(()=>{installAll();for(const kind of groupedKinds)renderKind(kind);renderRelations()},30);
    }
    return r;
  };

  const style=document.createElement('style');style.textContent=`
    .fix25OrderList{display:grid;gap:9px}.fix25OrderRow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:12px 13px;border:1px solid var(--line);border-radius:14px;background:var(--card)}
    .fix25OrderRow b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fix25OrderBtns{display:flex;gap:6px}.fix25OrderBtns button{min-width:44px;padding:7px 11px}.fix25OrderBtns button:disabled{opacity:.3}
    .fix25InnerBar{display:flex;justify-content:flex-end;margin:0 0 10px}.fix25InnerBar button{min-width:110px}
    .fix25InnerMore{width:100%;margin-top:10px}.fix25GroupMore{width:100%;margin-top:4px}
    .groupPanelItemsScroll{overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
    @media(max-width:560px){.fix25InnerBar button{width:100%}}
  `;document.head.appendChild(style);


  // ===== fix25 long writing helpers phase 1: reader / find-replace / scene divider =====
  const longFindStates={};
  const longSavedRanges={};
  function longEditorEl(id){return document.getElementById(id)}
  window.rememberLongEditorSelection=function(id){
    const ed=longEditorEl(id),sel=window.getSelection();if(!ed||!sel||!sel.rangeCount)return;
    const r=sel.getRangeAt(0);if(ed.contains(r.commonAncestorContainer))longSavedRanges[id]=r.cloneRange();
  };
  function restoreLongEditorSelection(id){
    const ed=longEditorEl(id),sel=window.getSelection();if(!ed||!sel)return false;
    ed.focus({preventScroll:true});const r=longSavedRanges[id];
    if(r){try{sel.removeAllRanges();sel.addRange(r);return true}catch(_){}}
    const nr=document.createRange();nr.selectNodeContents(ed);nr.collapse(false);sel.removeAllRanges();sel.addRange(nr);return true;
  }
  function longTextNodes(ed){
    const out=[];if(!ed)return out;const w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())out.push(n);return out;
  }
  function longTextMap(ed){
    const nodes=longTextNodes(ed),parts=[];let total='';for(const n of nodes){const start=total.length;total+=n.nodeValue||'';parts.push({n,start,end:total.length})}return {nodes:parts,text:total};
  }
  function longRangeAt(ed,start,end){
    const map=longTextMap(ed);let a=null,b=null,ao=0,bo=0;
    for(const q of map.nodes){if(a===null&&start>=q.start&&start<=q.end){a=q.n;ao=Math.max(0,Math.min((q.n.nodeValue||'').length,start-q.start))}if(end>=q.start&&end<=q.end){b=q.n;bo=Math.max(0,Math.min((q.n.nodeValue||'').length,end-q.start));break}}
    if(!a||!b)return null;const r=document.createRange();try{r.setStart(a,ao);r.setEnd(b,bo);return r}catch(_){return null}
  }
  function longSelectRange(ed,r){if(!r)return;const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);const node=r.startContainer?.parentElement;node?.scrollIntoView?.({block:'center',behavior:'smooth'})}
  window.openLongFindReplace=function(editorId){
    const ed=longEditorEl(editorId);if(!ed)return;
    let old=document.getElementById('longFindReplacePanel');old?.remove();
    const host=ed.closest('.serialEditorWrap,.richWrap')||ed;
    const box=document.createElement('div');box.id='longFindReplacePanel';box.className='longFindReplacePanel';
    box.innerHTML=`<div class="longFindInputs"><input id="longFindText" placeholder="찾을 단어 / 문장"><input id="longReplaceText" placeholder="바꿀 내용"></div><div class="longFindActions"><button type="button" onclick="longFindMove('${editorId}',-1)">이전</button><button type="button" onclick="longFindMove('${editorId}',1)">다음</button><button type="button" onclick="longReplaceCurrent('${editorId}')">현재 바꾸기</button><button type="button" onclick="longReplaceAll('${editorId}')">모두 바꾸기</button><button type="button" onclick="document.getElementById('longFindReplacePanel')?.remove()">닫기</button></div><div id="longFindStatus" class="meta">현재 편집 중인 문서에서만 찾습니다.</div>`;
    host.insertAdjacentElement('afterend',box);longFindStates[editorId]={query:'',index:-1,start:-1,end:-1};
    setTimeout(()=>document.getElementById('longFindText')?.focus(),30);
  };
  function longFindOccurrences(text,q){const out=[];if(!q)return out;let i=0;while((i=text.indexOf(q,i))!==-1){out.push(i);i+=Math.max(q.length,1)}return out}
  window.longFindMove=function(editorId,dir){
    const ed=longEditorEl(editorId),q=v('longFindText');if(!ed||!q)return;
    const map=longTextMap(ed),hits=longFindOccurrences(map.text,q),st=longFindStates[editorId]||(longFindStates[editorId]={query:'',index:-1});
    if(!hits.length){const s=document.getElementById('longFindStatus');if(s)s.textContent='찾는 내용이 없습니다.';st.query=q;st.index=-1;return}
    if(st.query!==q){st.query=q;st.index=dir<0?0:-1}
    st.index=(st.index+dir+hits.length)%hits.length;st.start=hits[st.index];st.end=st.start+q.length;
    longSelectRange(ed,longRangeAt(ed,st.start,st.end));const s=document.getElementById('longFindStatus');if(s)s.textContent=`${st.index+1} / ${hits.length}`;
  };
  window.longReplaceCurrent=function(editorId){
    const ed=longEditorEl(editorId),q=v('longFindText'),rep=v('longReplaceText'),st=longFindStates[editorId];if(!ed||!q)return;
    if(!st||st.query!==q||st.start<0){longFindMove(editorId,1);return}
    const r=longRangeAt(ed,st.start,st.end);if(!r)return;r.deleteContents();r.insertNode(document.createTextNode(rep));
    ed.dispatchEvent(new Event('input',{bubbles:true}));st.query='';st.index=-1;rememberLongEditorSelection(editorId);longFindMove(editorId,1);
  };
  window.longReplaceAll=function(editorId){
    const ed=longEditorEl(editorId),q=v('longFindText'),rep=v('longReplaceText');if(!ed||!q)return;
    const before=longTextMap(ed).text,count=longFindOccurrences(before,q).length;if(!count)return alert('바꿀 내용이 없습니다.');
    if(!confirm(`'${q}' 항목 ${count}개를 모두 바꿀까요?`))return;
    let changed=0;for(const n of longTextNodes(ed)){const src=n.nodeValue||'',hits=longFindOccurrences(src,q).length;if(hits){n.nodeValue=src.split(q).join(rep);changed+=hits}}
    ed.dispatchEvent(new Event('input',{bubbles:true}));longFindStates[editorId]={query:'',index:-1,start:-1,end:-1};const s=document.getElementById('longFindStatus');if(s)s.textContent=`${changed}개를 바꿨습니다.`;
  };
  window.insertLongSceneDivider=function(editorId){
    const ed=longEditorEl(editorId);if(!ed)return;restoreLongEditorSelection(editorId);
    try{document.execCommand('insertHTML',false,'<div>* * *</div><div><br></div>')}catch(_){ed.insertAdjacentHTML('beforeend','<div>* * *</div><div><br></div>')}
    ed.dispatchEvent(new Event('input',{bubbles:true}));rememberLongEditorSelection(editorId);
  };
  function installLongEditorHelpers(editorId,kind,id){
    const ed=longEditorEl(editorId);if(!ed||document.getElementById('longHelper_'+editorId))return;
    ['keyup','mouseup','touchend','input','focus'].forEach(ev=>ed.addEventListener(ev,()=>setTimeout(()=>rememberLongEditorSelection(editorId),0)));
    const host=ed.closest('.serialEditorWrap,.richWrap')||ed;
    const bar=document.createElement('div');bar.id='longHelper_'+editorId;bar.className='longWritingHelperBar';
    bar.innerHTML=`<button type="button" ${id?`onclick="openLongReader('${kind}','${id}')"`:'disabled title="저장 후 읽기 전용 보기를 사용할 수 있습니다."'}>읽기 전용</button><button type="button" onclick="openLongFindReplace('${editorId}')">찾기 / 바꾸기</button><button type="button" onpointerdown="rememberLongEditorSelection('${editorId}')" onclick="insertLongSceneDivider('${editorId}')">장면 구분선</button>`;
    host.insertAdjacentElement('afterend',bar);
  }
  function longReaderBody(kind,x){
    const raw=kind==='serials'?(x.bodyHtml?sanitizeSerialHtml(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>')):(x.bodyHtml?sanitizeRich(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>'));
    const t=document.createElement('template');t.innerHTML=raw;
    for(const el of t.content.querySelectorAll('div,p'))if(['* * *','────────','---'].includes((el.textContent||'').trim())){el.classList.add('longSceneDividerRead');el.textContent='* * *'}
    return t.innerHTML;
  }
  window.openLongReader=async function(kind,id){
    const x=getDoc(kind,id);if(!x)return alert('문서를 찾을 수 없습니다.');
    const isStory=kind==='stories',title=x.title||'제목 없음';let media='';
    if(isStory){for(const iid of(x.imageIds||[])){const d=await getFile(iid);if(d)media+=`<img class="longReaderImage" src="${d}" alt="">`}}
    const links=isStory&&Array.isArray(x.linkedIds)&&x.linkedIds.length?`<div class="longReaderLinks"><div class="meta">관련 문서</div><div class="chips">${linkedChips(x.linkedIds)}</div></div>`:'';
    openModal(`<div class="longReader"><div class="longReaderHead"><div><div class="meta">${isStory?'썰 / 장문':'연재분'} · 읽기 전용</div><h2>${esc(title)}</h2>${!isStory&&x.episode?`<div class="meta">${esc(x.episode)}</div>`:''}</div></div>${media?`<div class="longReaderMedia">${media}</div>`:''}<article class="longReaderBody">${longReaderBody(kind,x)}</article>${links}<div class="longReaderFooter"><button onclick="closeModal()">닫기</button><button class="primary" onclick="closeModal();setTimeout(()=>${isStory?`newStory(getDoc('stories','${id}'))`:`newSerial(getDoc('serials','${id}'))`},220)">편집</button></div></div>`);
  };

  const longBaseNewStory=newStory;
  newStory=async function(x){const obj=typeof x==='string'?decodeObj(x):(x||{}),r=await longBaseNewStory(x);setTimeout(()=>installLongEditorHelpers('tbody','stories',obj.id||''),0);return r};
  const longBaseNewSerial=newSerial;
  newSerial=function(x){const obj=typeof x==='string'?decodeObj(x):(x||{}),r=longBaseNewSerial(x);setTimeout(()=>installLongEditorHelpers('serialBody','serials',obj.id||''),0);return r};
  const longBaseViewDoc=viewDoc;
  viewDoc=async function(kind,id){const r=await longBaseViewDoc(kind,id);if(kind==='stories'){setTimeout(()=>{const foot=document.getElementById('modalCard')?.querySelector('.detailFooter');if(foot&&!foot.querySelector('.longReadBtn')){const b=document.createElement('button');b.className='longReadBtn';b.textContent='읽기';b.onclick=()=>openLongReader('stories',id);foot.insertBefore(b,foot.firstChild)}},0)}return r};
  const longBaseViewSerial=viewSerial;
  viewSerial=function(id){const r=longBaseViewSerial(id);setTimeout(()=>{const foot=document.getElementById('modalCard')?.querySelector('.detailFooter');if(foot&&!foot.querySelector('.longReadBtn')){const b=document.createElement('button');b.className='longReadBtn';b.textContent='읽기';b.onclick=()=>openLongReader('serials',id);foot.insertBefore(b,foot.firstChild)}},0);return r};

  const longStyle=document.createElement('style');longStyle.textContent=`
    .longWritingHelperBar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}.longWritingHelperBar button{min-height:40px}
    .longFindReplacePanel{border:1px solid var(--line);border-radius:14px;background:var(--card);padding:12px;display:grid;gap:9px;margin-top:10px}.longFindInputs{display:grid;grid-template-columns:1fr 1fr;gap:8px}.longFindActions{display:flex;gap:7px;flex-wrap:wrap}.longFindActions button{flex:1;min-width:105px}
    .longReader{max-width:760px;margin:0 auto;padding:4px 2px 10px}.longReaderHead{padding:8px 4px 18px;border-bottom:1px solid var(--line)}.longReaderHead h2{font-size:24px;margin:3px 0;line-height:1.35}.longReaderBody{font-size:16px;line-height:1.95;padding:24px 4px;word-break:break-word;overflow-wrap:anywhere}.longReaderBody p,.longReaderBody div{margin:.65em 0}.longSceneDividerRead{text-align:center!important;letter-spacing:.55em;color:var(--muted);margin:28px 0!important;font-weight:700}.longReaderMedia{display:grid;gap:10px;margin-top:18px}.longReaderImage{width:100%;max-height:70vh;object-fit:contain;border-radius:14px;border:1px solid var(--line);background:var(--soft)}.longReaderLinks{border-top:1px solid var(--line);padding-top:14px}.longReaderFooter{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:18px;position:sticky;bottom:0;background:linear-gradient(180deg,transparent,var(--card) 24%);padding-top:18px}
    @media(max-width:600px){.longWritingHelperBar{grid-template-columns:1fr}.longFindInputs{grid-template-columns:1fr}.longReaderBody{font-size:15px;padding-top:18px}.longReaderHead h2{font-size:21px}}
  `;document.head.appendChild(longStyle);
})();
