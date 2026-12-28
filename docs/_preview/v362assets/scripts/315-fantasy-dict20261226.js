// ===== v3.0.7: 판타지 사전 UI/로직 (데이터는 314-fantasy-dict-data20261226.js) =====
// - 도구함의 '판타지 사전' 카드에서만 연다(더보기 메뉴의 중복 버튼은 v3.0.6에서 제거).
// - 통합 검색(이름·별칭·출처·태그·본문) · 분류 필터 칩 · 랜덤 소재 뽑기(결과 상자 ✕ 닫기 버튼 포함) · 즐겨찾기(localStorage)
// - 상세 화면의 '연결된 소재'는 relatedIds(정방향) + 다른 항목이 이 id를 가리키는 역방향을 합쳐 자동 계산한다.
// - 상세 → 연결 소재 이동은 히스토리(경로)를 쌓고, 상단 뒤로 버튼 · Android 뒤로가기 모두 한 단계씩 돌아간다.
// - 창작소 다크/라이트 토큰(var(--card) · var(--line) · var(--theme) · var(--ink) · var(--muted)) 사용.
// - 302 복귀 검은 화면 보호 대상: .wrap > .tabsec 으로 두고, 복귀 시 빈 화면이면 다시 그린다.
(function(){
  'use strict';
  if(window.StudioFantasyDictionary) return;
  const DATA=window.StudioFantasyDictData;
  const wrap=document.querySelector('.wrap');
  if(!DATA||!Array.isArray(DATA.entries)||!wrap) return;

  const ENTRIES=DATA.entries;
  const BY_ID=new Map();
  for(const e of ENTRIES){ if(e&&e.id) BY_ID.set(e.id,e); }
  const CAT_IDS=(DATA.categories||[]).map(c=>c.id);
  function catLabel(id){ const c=(DATA.categories||[]).find(x=>x.id===id); return c?c.label:String(id||''); }
  function escp(v){ return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function trim(v){ return String(v==null?'':v).trim(); }

  // 역방향 링크 계산: 다른 항목의 relatedIds가 이 id를 가리키면 연결로 본다.
  const reverseMap=new Map();
  for(const e of ENTRIES){
    if(!e||!e.id) continue;
    for(const rid of (e.relatedIds||[])){
      if(!BY_ID.has(rid)||rid===e.id) continue;
      if(!reverseMap.has(rid)) reverseMap.set(rid,[]);
      const list=reverseMap.get(rid);
      if(!list.includes(e.id)) list.push(e.id);
    }
  }
  function relatedOf(id){
    const e=BY_ID.get(id);
    if(!e) return [];
    const direct=[];
    for(const rid of (e.relatedIds||[])){ if(rid!==e.id&&BY_ID.has(rid)&&!direct.includes(rid)) direct.push(rid); }
    const reverse=(reverseMap.get(id)||[]).filter(rid=>rid!==id&&!direct.includes(rid));
    const out=[]; const seen=new Set();
    for(const rid of direct){ if(seen.has(rid)) continue; seen.add(rid); out.push({ entry:BY_ID.get(rid), reverse:false }); }
    for(const rid of reverse){ if(seen.has(rid)) continue; seen.add(rid); out.push({ entry:BY_ID.get(rid), reverse:true }); }
    return out;
  }

  const FAV_KEY='creativeStudioFantasyDictFavorites_v1';
  const state={ query:'', cat:'all', favs:new Set(), detailId:null, history:[], trail:[], randomId:null, prevSection:null };

  function loadFavs(){
    try{
      const raw=localStorage.getItem(FAV_KEY);
      const arr=raw?JSON.parse(raw):[];
      if(Array.isArray(arr)) for(const id of arr) if(BY_ID.has(id)) state.favs.add(id);
    }catch(_){ }
  }
  function saveFavs(){ try{ localStorage.setItem(FAV_KEY,JSON.stringify([...state.favs])); }catch(_){ } }

  /* ---------- DOM ---------- */
  const root=document.createElement('section');
  root.id='studioFantasyDict';
  root.className='tabsec hidden';
  root.setAttribute('aria-label','판타지 사전');
  root.innerHTML=
    '<div class="fdHeader">'
    +'<button type="button" class="fdBackBtn" id="fdBackBtn" aria-label="뒤로">‹</button>'
    +'<div class="fdHeaderText"><h2>판타지 사전</h2><p class="fdSub">신화·전설·몬스터·유물에서 창작 소재를 찾아보세요</p></div>'
    +'<span class="fdCount" id="fdCount"></span>'
    +'</div>'
    +'<div id="fdListView">'
    +'<div class="fdTools">'
    +'<input id="fdSearch" type="search" placeholder="이름·별칭·태그·본문 검색" aria-label="판타지 사전 검색" autocomplete="off" spellcheck="false">'
    +'<div class="fdChips" id="fdChips" role="group" aria-label="판타지 사전 분류"></div>'
    +'<div class="fdRandomRow"><button type="button" class="primary" id="fdRandomBtn">✨ 랜덤 소재 뽑기</button></div>'
    +'<div class="fdRandomBox hidden" id="fdRandomBox" role="status" aria-live="polite"></div>'
    +'</div>'
    +'<div id="fdList" class="fdList"></div>'
    +'</div>'
    +'<div id="fdDetailView" class="hidden"></div>';
  wrap.appendChild(root);

  const listView=root.querySelector('#fdListView');
  const detailView=root.querySelector('#fdDetailView');
  const listEl=root.querySelector('#fdList');
  const chipsEl=root.querySelector('#fdChips');
  const searchEl=root.querySelector('#fdSearch');
  const countEl=root.querySelector('#fdCount');
  const randomBox=root.querySelector('#fdRandomBox');
  const backBtn=root.querySelector('#fdBackBtn');

  /* ---------- 검색/필터 ---------- */
  function queryTokens(q){
    return trim(q).toLowerCase().split(/\s+/).map(t=>t.replace(/^#/,'')).filter(Boolean);
  }
  function haystack(e){
    return [e.name,e.alias,e.origin,catLabel(e.category),(e.tags||[]).join(' '),e.summary,e.hook].join(' ').toLowerCase();
  }
  function filtered(){
    const tokens=queryTokens(state.query);
    return ENTRIES.filter(e=>{
      if(!e||!e.id) return false;
      if(state.cat==='__fav__'){ if(!state.favs.has(e.id)) return false; }
      else if(state.cat!=='all' && e.category!==state.cat) return false;
      if(!tokens.length) return true;
      const hay=haystack(e);
      return tokens.every(t=>hay.includes(t));
    });
  }

  function renderChips(){
    const favCount=state.favs.size;
    const chips=[['all','전체',ENTRIES.length]]
      .concat(CAT_IDS.map(id=>[id,catLabel(id),ENTRIES.filter(e=>e.category===id).length]))
      .concat([['__fav__','★ 즐겨찾기',favCount]]);
    chipsEl.innerHTML=chips.map(([id,label,count])=>
      `<button type="button" class="fdChip${state.cat===id?' active':''}" data-fd-cat="${escp(id)}" aria-pressed="${state.cat===id?'true':'false'}">${escp(label)} <span class="fdChipCount">${count}</span></button>`
    ).join('');
  }

  function cardHtml(e){
    const fav=state.favs.has(e.id);
    const related=relatedOf(e.id).length;
    return `<article class="fdCard${state.randomId===e.id?' fdPicked':''}" data-fd-card="${escp(e.id)}" data-cat="${escp(e.category)}">`
      +`<div class="fdCardTop"><div class="fdCardTitles">`
      +`<span class="fdCat" data-cat="${escp(e.category)}">${escp(catLabel(e.category))}</span>`
      +`<h3 class="fdCardName"><button type="button" class="fdCardOpen" data-fd-open="${escp(e.id)}">${escp(e.name)}</button></h3>`
      +`<div class="fdCardAlias">${escp(e.alias||'')}${e.origin?` · ${escp(e.origin)}`:''}</div>`
      +`</div><button type="button" class="fdFav${fav?' active':''}" data-fd-fav="${escp(e.id)}" aria-pressed="${fav?'true':'false'}" aria-label="${escp(e.name)} 즐겨찾기 ${fav?'해제':'추가'}">${fav?'★':'☆'}</button></div>`
      +`<p class="fdCardSummary">${escp(e.summary)}</p>`
      +`<div class="fdCardTags">${(e.tags||[]).map(t=>`<span class="fdTag">#${escp(t)}</span>`).join('')}${related?`<span class="fdRelatedCount">연결 ${related}</span>`:''}</div>`
      +`</article>`;
  }

  function renderList(){
    const rows=filtered();
    countEl.textContent=`${rows.length}개 항목`;
    listEl.innerHTML=rows.length
      ? rows.map(cardHtml).join('')
      : `<div class="empty fdEmpty">조건에 맞는 소재가 없습니다.<br>검색어를 바꾸거나 다른 분류를 골라 보세요.</div>`;
    renderRandomBox();
  }

  /* ---------- 랜덤 소재 뽑기 ---------- */
  const randomCloseHtml=`<button type="button" class="fdRandomClose" id="fdRandomClose" aria-label="랜덤 소재 결과 닫기" title="닫기">✕</button>`;
  function closeRandom(){
    state.randomId=null;
    renderRandomBox();
    renderList();
  }
  function renderRandomBox(){
    if(!state.randomId){ randomBox.classList.add('hidden'); randomBox.innerHTML=''; return; }
    const e=BY_ID.get(state.randomId);
    if(!e){ state.randomId=null; randomBox.classList.add('hidden'); randomBox.innerHTML=''; return; }
    randomBox.classList.remove('hidden');
    randomBox.innerHTML=randomCloseHtml+`<div class="fdRandomHead"><span class="fdCat" data-cat="${escp(e.category)}">${escp(catLabel(e.category))}</span><span class="fdRandomLabel">랜덤 소재</span></div>`
      +`<h3 class="fdRandomName">${escp(e.name)}</h3>`
      +`<div class="fdRandomAlias">${escp(e.alias||'')}${e.origin?` · ${escp(e.origin)}`:''}</div>`
      +`<p class="fdRandomSummary">${escp(e.summary)}</p>`
      +(e.hook?`<p class="fdRandomHook"><b>창작 포인트</b> ${escp(e.hook)}</p>`:'')
      +`<div class="fdRandomActions"><button type="button" id="fdRandomAgain">다른 소재 뽑기</button><button type="button" class="primary" data-fd-open-random="${escp(e.id)}">자세히 보기</button></div>`;
  }
  function randomPick(){
    const pool=filtered();
    if(!pool.length){
      state.randomId=null;
      randomBox.classList.remove('hidden');
      randomBox.innerHTML=randomCloseHtml+'<div class="fdRandomEmpty">지금 조건에는 고를 소재가 없어요. 검색어나 분류를 바꿔 보세요.</div>';
      return null;
    }
    let choices=pool;
    if(pool.length>1&&state.randomId) choices=pool.filter(e=>e.id!==state.randomId);
    if(!choices.length) choices=pool;
    const pick=choices[Math.floor(Math.random()*choices.length)];
    state.randomId=pick.id;
    renderList();
    try{ randomBox.scrollIntoView({block:'nearest',behavior:'smooth'}); }catch(_){ }
    return pick.id;
  }

  /* ---------- 상세 · 히스토리 ---------- */
  function trailHtml(){
    if(!state.trail.length) return '';
    const parts=state.trail.map((id,idx)=>{
      const e=BY_ID.get(id);
      return `<button type="button" class="fdTrailItem" data-fd-trail="${escp(id)}" data-fd-trail-index="${idx}">${escp(e?e.name:id)}</button>`;
    });
    return `<div class="fdTrail" aria-label="이동 경로">${parts.join('<span class="fdTrailSep" aria-hidden="true">›</span>')}<span class="fdTrailSep" aria-hidden="true">›</span><span class="fdTrailCurrent">${escp(BY_ID.get(state.detailId)?.name||'')}</span></div>`;
  }
  function renderDetail(){
    const e=BY_ID.get(state.detailId);
    if(!e) return;
    const fav=state.favs.has(e.id);
    const rel=relatedOf(e.id);
    detailView.innerHTML=`<div class="fdDetailTop">`
      +`<button type="button" class="fdDetailBack" id="fdDetailBack">‹ ${state.history.length?'뒤로':'목록으로'}</button>`
      +trailHtml()
      +`</div>`
      +`<article class="fdDetailCard" data-fd-detail="${escp(e.id)}" data-cat="${escp(e.category)}">`
      +`<div class="fdDetailHead"><div class="fdDetailTitles">`
      +`<span class="fdCat" data-cat="${escp(e.category)}">${escp(catLabel(e.category))}</span>`
      +`<h2 class="fdDetailName">${escp(e.name)}</h2>`
      +`<div class="fdDetailAlias">${escp(e.alias||'')}</div>`
      +`<div class="fdDetailOrigin">출처 · ${escp(e.origin||'미분류')}</div>`
      +`</div><button type="button" class="fdFav fdDetailFav${fav?' active':''}" data-fd-fav="${escp(e.id)}" aria-pressed="${fav?'true':'false'}" aria-label="${escp(e.name)} 즐겨찾기 ${fav?'해제':'추가'}">${fav?'★':'☆'}</button></div>`
      +`<div class="fdCardTags">${(e.tags||[]).map(t=>`<span class="fdTag">#${escp(t)}</span>`).join('')}</div>`
      +`<section class="fdSection"><h3>소개</h3><p class="fdDetailSummary">${escp(e.summary)}</p></section>`
      +(e.hook?`<section class="fdSection fdHook"><h3>창작 포인트</h3><p>${escp(e.hook)}</p></section>`:'')
      +`<section class="fdSection fdRelatedSection"><div class="fdRelatedHead"><h3>연결된 소재</h3><span class="fdRelatedCount">${rel.length}개</span></div>`
      +(rel.length
        ? `<div class="fdRelatedList">${rel.map(({entry:r,reverse})=>`<button type="button" class="fdRelatedItem" data-fd-related="${escp(r.id)}" data-cat="${escp(r.category)}"${reverse?' data-fd-reverse="1"':''}><span class="fdCat" data-cat="${escp(r.category)}">${escp(catLabel(r.category))}</span><span class="fdRelatedName">${escp(r.name)}</span><span class="fdRelatedAlias">${escp(r.alias||r.origin||'')}</span></button>`).join('')}</div>`
        : '<div class="meta">연결된 소재가 아직 없습니다.</div>')
      +`</section></article>`;
  }
  function openDetail(id,opts){
    if(!BY_ID.has(id)) return false;
    opts=opts||{};
    if(opts.fromList){ state.history=[]; state.trail=[]; }
    else if(state.detailId&&state.detailId!==id){ state.history.push(state.detailId); state.trail.push(state.detailId); }
    state.detailId=id;
    listView.classList.add('hidden');
    detailView.classList.remove('hidden');
    renderDetail();
    try{ window.scrollTo(0,0); }catch(_){ }
    return true;
  }
  function showList(){
    state.detailId=null; state.history=[]; state.trail=[];
    detailView.classList.add('hidden');
    listView.classList.remove('hidden');
    renderChips();
    renderList();
  }
  function stepDetailBack(){
    if(!state.detailId) return false;
    if(state.history.length){
      state.detailId=state.history.pop();
      if(state.trail.length) state.trail.pop();
      renderDetail();
      try{ window.scrollTo(0,0); }catch(_){ }
      return true;
    }
    showList();
    return true;
  }
  function jumpTrail(id,index){
    if(!BY_ID.has(id)) return;
    const idx=Number(index);
    if(!Number.isFinite(idx)||idx<0) return;
    state.history=state.trail.slice(0,idx);
    state.trail=state.trail.slice(0,idx);
    state.detailId=id;
    renderDetail();
  }
  function toggleFavorite(id){
    if(!BY_ID.has(id)) return;
    if(state.favs.has(id)) state.favs.delete(id); else state.favs.add(id);
    saveFavs();
    renderChips();
    renderList();
    if(state.detailId===id) renderDetail();
  }

  /* ---------- 열기/닫기 ---------- */
  function open(opts){
    opts=opts||{};
    if(!root.classList.contains('hidden')) return true;
    const visible=[...document.querySelectorAll('.wrap > .tabsec')].filter(el=>el!==root&&!el.classList.contains('hidden'));
    state.prevSection=visible[0]||null;
    state.detailId=null; state.history=[]; state.trail=[];
    document.querySelectorAll('.wrap > .tabsec').forEach(el=>el.classList.add('hidden'));
    root.classList.remove('hidden');
    document.body.classList.add('studioFantasyActive');
    detailView.classList.add('hidden');
    listView.classList.remove('hidden');
    renderChips();
    renderList();
    try{ window.scrollTo(0,0); }catch(_){ }
    return true;
  }
  function close(){
    if(root.classList.contains('hidden')) return false;
    root.classList.add('hidden');
    document.body.classList.remove('studioFantasyActive');
    const prev=state.prevSection; state.prevSection=null;
    state.detailId=null; state.history=[]; state.trail=[];
    if(prev&&prev.id==='studioToolbox'){ prev.classList.remove('hidden'); document.body.classList.add('studioToolboxActive'); }
    else if(window.StudioToolbox&&typeof window.StudioToolbox.open==='function'){ try{ window.StudioToolbox.open(); }catch(_){ } }
    else if(typeof window.studioSwitchPage==='function'){ window.studioSwitchPage('more'); }
    else if(prev){ prev.classList.remove('hidden'); }
    return true;
  }
  function handleBack(){
    if(!root.classList.contains('hidden')&&state.detailId) return stepDetailBack();
    if(!root.classList.contains('hidden')){ close(); return true; }
    return false;
  }

  /* ---------- 이벤트 ---------- */
  searchEl.addEventListener('input',()=>{ state.query=searchEl.value; state.randomId=null; renderList(); });
  chipsEl.addEventListener('click',e=>{
    const chip=e.target.closest('[data-fd-cat]'); if(!chip) return;
    state.cat=chip.getAttribute('data-fd-cat')||'all';
    state.randomId=null;
    renderChips(); renderList();
  });
  root.querySelector('#fdRandomBtn').addEventListener('click',()=>randomPick());
  randomBox.addEventListener('click',e=>{
    if(e.target.closest('#fdRandomClose')){ closeRandom(); return; }
    if(e.target.closest('#fdRandomAgain')){ randomPick(); return; }
    const openBtn=e.target.closest('[data-fd-open-random]');
    if(openBtn) openDetail(openBtn.getAttribute('data-fd-open-random'),{fromList:true});
  });
  listEl.addEventListener('click',e=>{
    const fav=e.target.closest('[data-fd-fav]');
    if(fav){ e.preventDefault(); toggleFavorite(fav.getAttribute('data-fd-fav')); return; }
    const card=e.target.closest('[data-fd-card]');
    if(card) openDetail(card.getAttribute('data-fd-card'),{fromList:true});
  });
  detailView.addEventListener('click',e=>{
    const fav=e.target.closest('[data-fd-fav]');
    if(fav){ e.preventDefault(); toggleFavorite(fav.getAttribute('data-fd-fav')); return; }
    const rel=e.target.closest('[data-fd-related]');
    if(rel){ openDetail(rel.getAttribute('data-fd-related')); return; }
    const trail=e.target.closest('[data-fd-trail]');
    if(trail){ jumpTrail(trail.getAttribute('data-fd-trail'),trail.getAttribute('data-fd-trail-index')); return; }
    if(e.target.closest('#fdDetailBack')){ stepDetailBack(); return; }
  });
  backBtn.addEventListener('click',handleBack);

  // 다른 화면으로 전환돼 숨겨지면 상태를 정리한다.
  new MutationObserver(()=>{
    if(root.classList.contains('hidden')){
      document.body.classList.remove('studioFantasyActive');
      state.detailId=null; state.history=[]; state.trail=[]; state.prevSection=null;
    }
  }).observe(root,{attributes:true,attributeFilter:['class']});

  // Android 뒤로가기: 상세 → 이전 상세(히스토리) → 목록 → 도구함 순으로 한 단계씩.
  const prevBack=window.handleNativeBack;
  window.handleNativeBack=function(){
    if(!root.classList.contains('hidden')){
      const modal=document.getElementById('modal');
      if(modal&&!modal.classList.contains('hidden')) return typeof prevBack==='function'?prevBack.apply(this,arguments):'exit';
      handleBack();
      return 'handled';
    }
    return typeof prevBack==='function'?prevBack.apply(this,arguments):'exit';
  };

  // 302 복귀 보호와 같은 목적: 화면이 비어 있으면 다시 그린다.
  function ensureRendered(){
    if(root.classList.contains('hidden')) return false;
    if(state.detailId){ if(!detailView.querySelector('.fdDetailCard')){ renderDetail(); return true; } }
    else if(!listEl.querySelector('.fdCard')&&!listEl.querySelector('.fdEmpty')){ renderChips(); renderList(); return true; }
    return false;
  }
  const prevRepair=window.studioResumeRepair;
  window.studioResumeRepair=function(){
    let r=false;
    try{ r=typeof prevRepair==='function'?prevRepair.apply(this,arguments):false; }catch(_){ }
    try{ ensureRendered(); }catch(_){ }
    return r;
  };
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') try{ ensureRendered(); }catch(_){ } });
  window.addEventListener('pageshow',()=>{ try{ ensureRendered(); }catch(_){ } });

  loadFavs();
  renderChips();
  renderList();

  window.StudioFantasyDictionary={
    root, entries:ENTRIES, categories:DATA.categories,
    open, close, isOpen:()=>!root.classList.contains('hidden'),
    openDetail, back:handleBack, stepDetailBack, showList,
    randomPick, closeRandom, toggleFavorite, relatedOf, filtered,
    setQuery(q){ state.query=String(q==null?'':q); searchEl.value=state.query; state.randomId=null; renderList(); },
    setCategory(c){ state.cat=String(c||'all'); state.randomId=null; renderChips(); renderList(); },
    getState:()=>({ query:state.query, cat:state.cat, favorites:[...state.favs], detailId:state.detailId, history:state.history.slice(), trail:state.trail.slice(), randomId:state.randomId })
  };
})();
