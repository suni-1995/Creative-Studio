// ===== v3.0.9: 이름 및 명칭 생성기 UI/로직 (데이터는 316-name-gen-data20261226.js) =====
// - 도구함의 '이름 및 명칭 생성기' 카드에서만 연다(더보기 메뉴 없음).
// - 생성 유형 6개(인물·국가·지역·조직·무기·스킬) × 분위기 4개(동양풍·서양풍·판타지풍·SF풍) = 24칸.
// - 결과 4개: 이름 + 뜻(어원) 보조 줄 · 복사(클립보드+상태 문구) · 찜(별, localStorage) · 이름 다시 생성(직전 4개와 겹치지 않게).
// - 찜한 이름 보기: 저장한 이름+뜻+유형/분위기 배지, 개별 복사/삭제/전체 비우기, 빈 상태 안내.
// - 창작소 다크/라이트 토큰(var(--bg) · var(--card) · var(--soft) · var(--line) · var(--ink) · var(--muted) · var(--theme) · var(--themeInk)) 사용.
// - 302 복귀 검은 화면 보호 대상: .wrap > .tabsec 으로 두고, 복귀 시 결과가 비어 있으면 다시 뽑는다.
(function(){
  'use strict';
  if(window.StudioNameGenerator) return;
  const DATA=window.StudioNameGenData;
  const wrap=document.querySelector('.wrap');
  if(!DATA||!Array.isArray(DATA.types)||!Array.isArray(DATA.moods)||!DATA.pools||!wrap) return;

  const TYPES=DATA.types, MOODS=DATA.moods, POOLS=DATA.pools;
  const FAV_KEY='creativeStudioNameGenFavorites_v1';
  const RESULT_COUNT=4;

  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function typeLabel(id){ const t=TYPES.find(x=>x.id===id); return t?t.label:String(id||''); }
  function moodLabel(id){ const m=MOODS.find(x=>x.id===id); return m?m.label:String(id||''); }
  function poolOf(type,mood){ return POOLS[type+':'+mood]||null; }

  const state={ type:TYPES[0].id, mood:MOODS[0].id, results:[], favs:[], view:'gen', prevSection:null, statusTimer:0, lastKeys:[] };

  /* ---------- 찜 저장 ---------- */
  function favId(type,mood,name){ return type+':'+mood+':'+name; }
  function loadFavs(){
    try{
      const raw=localStorage.getItem(FAV_KEY);
      const arr=raw?JSON.parse(raw):[];
      if(Array.isArray(arr)){
        for(const f of arr){
          if(!f||!f.name||!f.meaning||!TYPES.some(t=>t.id===f.type)||!MOODS.some(m=>m.id===f.mood)) continue;
          const id=favId(f.type,f.mood,f.name);
          if(!state.favs.some(x=>x.id===id)) state.favs.push({ id, name:String(f.name), meaning:String(f.meaning), type:f.type, mood:f.mood, ts:Number(f.ts)||Date.now() });
        }
      }
    }catch(_){ }
  }
  function saveFavs(){ try{ localStorage.setItem(FAV_KEY,JSON.stringify(state.favs)); }catch(_){ } }
  function isFavResult(r){ const id=favId(state.type,state.mood,r.name); return state.favs.some(f=>f.id===id); }

  /* ---------- DOM ---------- */
  const COPY_SVG='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path></svg>';
  const STAR_SVG='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z"></path></svg>';

  const root=document.createElement('section');
  root.id='studioNameGen';
  root.className='tabsec hidden';
  root.setAttribute('aria-label','이름 및 명칭 생성기');
  root.innerHTML=
    '<div class="nqPanel">'
    +'<div class="nqHeader">'
    +'<button type="button" class="nqBackBtn" id="nqBackBtn" aria-label="도구함으로 돌아가기">‹</button>'
    +'<h2 class="nqTitle">이름 및 명칭 생성기</h2>'
    +'<button type="button" class="nqFavToggle" id="nqFavToggle" aria-pressed="false" aria-label="찜한 이름 보기">찜한 이름 <span class="nqFavCount" id="nqFavCount">0</span></button>'
    +'</div>'
    +'<div id="nqGenView">'
    +'<div class="nqLabel">생성 유형</div>'
    +'<div class="nqTypes" id="nqTypes" role="group" aria-label="생성 유형"></div>'
    +'<div class="nqLabel">분위기</div>'
    +'<div class="nqMoods" id="nqMoods" role="group" aria-label="분위기"></div>'
    +'<div class="nqDivider" aria-hidden="true"></div>'
    +'<div class="nqResults" id="nqResults" aria-live="polite"></div>'
    +'<div class="nqStatus" id="nqStatus" role="status" aria-live="polite"></div>'
    +'<button type="button" class="primary nqRegen" id="nqRegen">이름 다시 생성</button>'
    +'</div>'
    +'<div id="nqFavView" class="hidden">'
    +'<div class="nqFavHead"><b>찜한 이름</b><span class="nqFavSummary" id="nqFavSummary"></span></div>'
    +'<div class="nqFavList" id="nqFavList"></div>'
    +'<div class="nqFavFoot"><button type="button" class="nqFavClear" id="nqFavClear">전체 비우기</button></div>'
    +'</div>'
    +'</div>';
  wrap.appendChild(root);

  const genView=root.querySelector('#nqGenView');
  const favView=root.querySelector('#nqFavView');
  const typesEl=root.querySelector('#nqTypes');
  const moodsEl=root.querySelector('#nqMoods');
  const resultsEl=root.querySelector('#nqResults');
  const statusEl=root.querySelector('#nqStatus');
  const regenBtn=root.querySelector('#nqRegen');
  const favToggle=root.querySelector('#nqFavToggle');
  const favCountEl=root.querySelector('#nqFavCount');
  const favSummaryEl=root.querySelector('#nqFavSummary');
  const favListEl=root.querySelector('#nqFavList');
  const favClearBtn=root.querySelector('#nqFavClear');
  const backBtn=root.querySelector('#nqBackBtn');

  /* ---------- 렌더 ---------- */
  function renderTypes(){
    typesEl.innerHTML=TYPES.map(t=>
      `<button type="button" class="nqChip${state.type===t.id?' active':''}" data-nq-type="${esc(t.id)}" aria-pressed="${state.type===t.id?'true':'false'}">${esc(t.label)}</button>`
    ).join('');
  }
  function renderMoods(){
    moodsEl.innerHTML=MOODS.map(m=>
      `<button type="button" class="nqMood${state.mood===m.id?' active':''}" data-nq-mood="${esc(m.id)}" aria-pressed="${state.mood===m.id?'true':'false'}">${esc(m.label)}</button>`
    ).join('');
  }
  function renderResults(){
    resultsEl.innerHTML=state.results.map((r,i)=>{
      const fav=isFavResult(r);
      return `<div class="nqResult" data-nq-index="${i}" data-nq-name="${esc(r.name)}">`
        +`<div class="nqResultText"><b class="nqName">${esc(r.name)}</b><small class="nqMeaning">${esc(r.meaning)}</small></div>`
        +`<div class="nqResultActions">`
        +`<button type="button" class="nqIconBtn nqCopyBtn" data-nq-copy="${i}" aria-label="${esc(r.name)} 복사" title="복사">${COPY_SVG}</button>`
        +`<button type="button" class="nqIconBtn nqFavBtn${fav?' active':''}" data-nq-fav="${i}" aria-pressed="${fav?'true':'false'}" aria-label="${esc(r.name)} ${fav?'찜 해제':'찜하기'}" title="찜">${STAR_SVG}</button>`
        +`</div></div>`;
    }).join('');
  }
  function renderFavCount(){
    favCountEl.textContent=String(state.favs.length);
    const on=state.view==='fav';
    favToggle.classList.toggle('active',on);
    favToggle.setAttribute('aria-pressed',on?'true':'false');
    favToggle.setAttribute('aria-label',on?'생성기로 돌아가기':'찜한 이름 보기');
  }
  function renderFavs(){
    favSummaryEl.textContent=state.favs.length?`${state.favs.length}개`:'';
    if(!state.favs.length){
      favListEl.innerHTML='<div class="nqEmpty">아직 찜한 이름이 없어요.<br>생성기에서 별을 눌러 마음에 드는 이름을 모아 보세요.</div>';
      favClearBtn.disabled=true;
      return;
    }
    favClearBtn.disabled=false;
    favListEl.innerHTML=state.favs.map((f,i)=>
      `<div class="nqFavItem" data-nq-fav-item="${esc(f.id)}">`
      +`<div class="nqFavTop"><div class="nqFavBadges"><span class="nqBadge nqBadgeType">${esc(typeLabel(f.type))}</span><span class="nqBadge nqBadgeMood">${esc(moodLabel(f.mood))}</span></div></div>`
      +`<b class="nqFavName">${esc(f.name)}</b>`
      +`<small class="nqFavMeaning">${esc(f.meaning)}</small>`
      +`<div class="nqFavItemActions">`
      +`<button type="button" class="nqSmallBtn" data-nq-fav-copy="${i}" aria-label="${esc(f.name)} 복사">${COPY_SVG}<span>복사</span></button>`
      +`<button type="button" class="nqSmallBtn nqSmallDanger" data-nq-fav-remove="${i}" aria-label="${esc(f.name)} 삭제">삭제</button>`
      +`</div></div>`
    ).join('');
  }
  function setView(view){
    state.view=view==='fav'?'fav':'gen';
    genView.classList.toggle('hidden',state.view!=='gen');
    favView.classList.toggle('hidden',state.view==='fav'?false:true);
    if(state.view==='fav') renderFavs();
    renderFavCount();
  }

  /* ---------- 생성 ---------- */
  function makeResults(excludeKeys){
    const pool=poolOf(state.type,state.mood);
    if(!pool||!pool.first.length||!pool.second.length) return [];
    const type=TYPES.find(t=>t.id===state.type);
    const sep=pool.sep!=null?pool.sep:(type&&type.sep!=null?type.sep:' ');
    const nf=pool.first.length, ns=pool.second.length;
    const total=nf*ns;
    const excluded=new Set(excludeKeys||[]);
    const used=new Set();
    const out=[];
    let guard=0;
    while(out.length<RESULT_COUNT&&guard<2000){
      guard++;
      const fi=Math.floor(Math.random()*nf), si=Math.floor(Math.random()*ns);
      const key=fi+'-'+si;
      if(used.has(key)) continue;
      if(excluded.has(key)&&(total-excluded.size)>=(RESULT_COUNT-out.length)&&guard<1500) continue;
      used.add(key);
      const a=pool.first[fi], b=pool.second[si];
      out.push({ key, name:a.t+sep+b.t, meaning:a.m+' · '+b.m });
    }
    return out;
  }
  function regenerate(avoidPrevious){
    const prev=avoidPrevious===false?[]:(state.results||[]).map(r=>r.key);
    state.results=makeResults(prev);
    renderResults();
    return state.results;
  }
  function setType(id){
    if(!TYPES.some(t=>t.id===id)||state.type===id) return false;
    state.type=id; renderTypes(); regenerate(false); clearStatus(); return true;
  }
  function setMood(id){
    if(!MOODS.some(m=>m.id===id)||state.mood===id) return false;
    state.mood=id; renderMoods(); regenerate(false); clearStatus(); return true;
  }

  /* ---------- 복사 · 상태 ---------- */
  function legacyCopy(text){
    try{
      const ta=document.createElement('textarea');
      ta.value=text; ta.setAttribute('readonly','');
      ta.style.position='fixed'; ta.style.top='-1000px'; ta.style.opacity='0';
      document.body.appendChild(ta); ta.select();
      const ok=!!(document.execCommand&&document.execCommand('copy'));
      ta.remove();
      return ok;
    }catch(_){ return false; }
  }
  function copyText(text){
    try{
      if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){
        return navigator.clipboard.writeText(text).then(()=>true,()=>legacyCopy(text));
      }
    }catch(_){ }
    return Promise.resolve(legacyCopy(text));
  }
  function clearStatus(){
    if(state.statusTimer){ clearTimeout(state.statusTimer); state.statusTimer=0; }
    statusEl.textContent='';
    statusEl.classList.remove('show');
  }
  function setStatus(msg){
    if(state.statusTimer){ clearTimeout(state.statusTimer); }
    statusEl.textContent=msg;
    statusEl.classList.add('show');
    state.statusTimer=setTimeout(()=>{ statusEl.classList.remove('show'); state.statusTimer=0; },1900);
  }
  function copyResult(r){
    if(!r) return Promise.resolve(false);
    return copyText(r.name).then(ok=>{
      setStatus(ok?`복사했어요 · ${r.name}`:'복사하지 못했어요. 길게 눌러 직접 복사해 주세요.');
      return ok;
    });
  }
  function copyFavorite(f){
    if(!f) return Promise.resolve(false);
    return copyText(f.name).then(ok=>{
      setStatus(ok?`복사했어요 · ${f.name}`:'복사하지 못했어요. 길게 눌러 직접 복사해 주세요.');
      return ok;
    });
  }

  /* ---------- 찜 ---------- */
  function toggleFavorite(r){
    if(!r) return false;
    const id=favId(state.type,state.mood,r.name);
    const idx=state.favs.findIndex(f=>f.id===id);
    let added;
    if(idx>=0){ state.favs.splice(idx,1); added=false; }
    else{ state.favs.unshift({ id, name:r.name, meaning:r.meaning, type:state.type, mood:state.mood, ts:Date.now() }); added=true; }
    saveFavs(); renderResults(); renderFavCount();
    if(state.view==='fav') renderFavs();
    return added;
  }
  function removeFavorite(id){
    const idx=state.favs.findIndex(f=>f.id===id);
    if(idx<0) return false;
    state.favs.splice(idx,1); saveFavs(); renderResults(); renderFavCount(); renderFavs();
    return true;
  }
  function clearFavorites(){
    if(!state.favs.length) return false;
    state.favs=[]; saveFavs(); renderResults(); renderFavCount(); renderFavs();
    return true;
  }

  /* ---------- 열기/닫기 ---------- */
  function open(){
    if(!root.classList.contains('hidden')) return true;
    const visible=[...document.querySelectorAll('.wrap > .tabsec')].filter(el=>el!==root&&!el.classList.contains('hidden'));
    state.prevSection=visible[0]||null;
    document.querySelectorAll('.wrap > .tabsec').forEach(el=>el.classList.add('hidden'));
    root.classList.remove('hidden');
    document.body.classList.add('studioNameGenActive');
    renderTypes(); renderMoods(); renderFavCount();
    if(!state.results.length) regenerate(false); else renderResults();
    setView('gen');
    try{ window.scrollTo(0,0); }catch(_){ }
    return true;
  }
  function close(){
    if(root.classList.contains('hidden')) return false;
    clearStatus();
    root.classList.add('hidden');
    document.body.classList.remove('studioNameGenActive');
    const prev=state.prevSection; state.prevSection=null;
    state.view='gen';
    if(prev&&prev.id==='studioToolbox'){ prev.classList.remove('hidden'); document.body.classList.add('studioToolboxActive'); }
    else if(window.StudioToolbox&&typeof window.StudioToolbox.open==='function'){ try{ window.StudioToolbox.open(); }catch(_){ } }
    else if(typeof window.studioSwitchPage==='function'){ window.studioSwitchPage('more'); }
    else if(prev){ prev.classList.remove('hidden'); }
    return true;
  }
  function handleBack(){
    if(root.classList.contains('hidden')) return false;
    if(state.view==='fav'){ setView('gen'); return true; }
    close(); return true;
  }

  /* ---------- 이벤트 ---------- */
  root.addEventListener('click',e=>{
    const t=e.target.closest('[data-nq-type]');
    if(t){ setType(t.getAttribute('data-nq-type')); return; }
    const m=e.target.closest('[data-nq-mood]');
    if(m){ setMood(m.getAttribute('data-nq-mood')); return; }
    const c=e.target.closest('[data-nq-copy]');
    if(c){ const r=state.results[Number(c.getAttribute('data-nq-copy'))]; if(r) copyResult(r); return; }
    const f=e.target.closest('[data-nq-fav]');
    if(f){ const r=state.results[Number(f.getAttribute('data-nq-fav'))]; if(r){ const added=toggleFavorite(r); setStatus(added?'찜한 이름에 담았어요.':'찜을 해제했어요.'); } return; }
    if(e.target.closest('#nqRegen')){ regenerate(true); clearStatus(); return; }
    if(e.target.closest('#nqFavToggle')){ setView(state.view==='fav'?'gen':'fav'); return; }
    if(e.target.closest('#nqBackBtn')){ handleBack(); return; }
    const fc=e.target.closest('[data-nq-fav-copy]');
    if(fc){ const item=state.favs[Number(fc.getAttribute('data-nq-fav-copy'))]; if(item) copyFavorite(item); return; }
    const fr=e.target.closest('[data-nq-fav-remove]');
    if(fr){ const item=state.favs[Number(fr.getAttribute('data-nq-fav-remove'))]; if(item) removeFavorite(item.id); return; }
    if(e.target.closest('#nqFavClear')){ if(clearFavorites()) setStatus('찜한 이름을 모두 비웠어요.'); return; }
  });

  // 다른 화면으로 전환돼 숨겨지면 상태를 정리한다.
  new MutationObserver(()=>{
    if(root.classList.contains('hidden')){
      document.body.classList.remove('studioNameGenActive');
      if(state.view!=='gen'){ state.view='gen'; genView.classList.remove('hidden'); favView.classList.add('hidden'); }
      state.prevSection=null;
      clearStatus();
    }
  }).observe(root,{ attributes:true, attributeFilter:['class'] });

  // Android 뒤로가기: 찜 보기 → 생성기 → 도구함 순으로 한 단계씩.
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

  // 302 복귀 보호: 화면이 비어 있으면 다시 그린다(결과 4개가 남아 있으면 그대로 둔다).
  function ensureRendered(){
    if(root.classList.contains('hidden')) return false;
    if(state.view==='gen'){
      if(resultsEl.querySelectorAll('.nqResult').length!==state.results.length||!state.results.length){ regenerate(false); return true; }
      if(!typesEl.querySelector('.nqChip')){ renderTypes(); renderMoods(); return true; }
    }else if(!favListEl.querySelector('.nqFavItem')&&!favListEl.querySelector('.nqEmpty')){ renderFavs(); return true; }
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
  renderTypes(); renderMoods(); renderFavCount(); regenerate(false); setView('gen');

  window.StudioNameGenerator={
    root, data:DATA,
    open, close, isOpen:()=>!root.classList.contains('hidden'),
    regenerate, setType, setMood, setView, handleBack,
    copyText, copyResult, copyFavorite, toggleFavorite, removeFavorite, clearFavorites,
    typeLabel, moodLabel, poolOf,
    getState:()=>({
      type:state.type, mood:state.mood, view:state.view,
      results:state.results.map(r=>({ key:r.key, name:r.name, meaning:r.meaning })),
      favorites:state.favs.map(f=>Object.assign({},f)), count:state.favs.length
    })
  };
})();
