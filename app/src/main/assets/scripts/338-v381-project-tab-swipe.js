/* ===== v3.8.1 (338 script): 프로젝트 안 [개요 ↔ 작업 공간] 실시간 2D 뷰페이저 스와이프 =====
   - 사용자 요청: "스와이프 되는거, 프로젝트를 들어가고, 개요와 작업 공간에서도 스와이프 되게 할 수 있을까?
     메뉴에 들어가면 안되는걸로..."
   - v3.8.0 홈 4탭 뷰페이저(336)와 같은 감각으로 동작한다:
       · 드래그 중(touchmove): 현재 탭(개요 또는 작업 공간) 내용이 손가락 dx 와 1:1 로 움직이고,
         동시에 반대 탭의 실제 DOM(복제 아님 — renderHub 가 그 탭을 실제로 그린 결과)이 반대쪽에서 함께 들어온다.
       · 손을 떼면 거리 ≥ 화면폭 23% 또는 플릭(>=60px · >=0.35px/ms)이면 확정(240ms cubic-bezier(.22,.61,.36,1)),
         못 넘으면 200ms 탄성 복귀. 확정 시에는 실제 허브 탭 버튼을 .click() 해서 119 renderHub 경로를 그대로 탄다
         → 활성 탭 표시·허브 상태·뒤로가기 라우팅(121/127/184/333)이 100% 기존과 같다.
       · 양 끝(개요에서 오른쪽 · 작업 공간에서 왼쪽)은 고무줄 저항(dx*0.16 · 최대 ±28px)만.
   - 반드시 지키는 경계(사용자: "메뉴에 들어가면 안되는걸로"):
       · 프로젝트 허브 착지 화면(studioHubLanding)에서, 하위 메뉴(studioWorkspaceDetail)나 하위 탭 패널이 열려 있지 않고,
         현재 탭이 개요/작업 공간일 때만 동작한다. 설정·캐릭터·썰·장문·연재본·조직도·떡밥·타임라인·휴지통·가계부 등
         어떤 하위 화면에서도 절대 동작하지 않는다.
       · 떠 있는 팝업·드롭다운·시트(337 레지스트리) · 모달 · 입력칸/range · 가로 스크롤 영역 · 드래그 정렬 ·
         멀티터치 · 화면 가장자리 18px(안드로이드 뒤로가기 제스처) · 선택모드/뷰어/게임 등은 무시한다.
       · 임베디드 작업 공간(빠른 메모·일기·SNS·가계부 프로젝트: 실제 편집기를 허브로 옮겨 쓰는 유형)은
         라이브 편집기를 움직이지 않기 위해 스와이프를 끈다(#studioHubEmbeddedSlot 존재 시).
       · 홈 4탭 스와이프(336)는 프로젝트가 열려 있으면 이미 동작하지 않고(currentTab()===null),
         이 스크립트도 프로젝트 허브 밖에서는 동작하지 않는다 → 둘이 겹치지 않는다.
   - 고정 요소 원칙(v3.7.3/v3.8.0): 화면 이동은 #studioHub 안의 흐름 레이어와 미리보기 판(pane)에만 transform 을 걸고,
     position:fixed 요소(하단 내비·작성 바·플레이어)는 건드리지 않는다(세로 들썩임 0px). 미리보기 판은
     페이지 흐름 좌표계에 absolute 로 놓여 스크롤 위치와 무관하게 같은 높이에 맞는다.
   - 인라인 transform/transition/will-change 는 끝나면 100% 원래 값으로 되돌리고, 미리보기 판은 제거한다. */
(function(){
'use strict';
if(window.csProjectTabSwipe) return;

const ORDER=['overview','workspace'];
const VP={FLIP_RATIO:0.23, FLICK_V:0.35, FLICK_DX:60, DURATION:240, EASE:'cubic-bezier(.22,.61,.36,1)', BACK_MS:200};
const DRAG_START=10, DRAG_RATIO=1.3, EDGE=18, MIN_DX=60, RATIO=1.4, EDGE_RESIST=0.16, EDGE_MAX=28;
const INLINE_KEYS=['transform','transition','willChange','zIndex'];

let start=null, pane=null, activeFinish=null, lastEnd=null, lastEnter=null, savedScroll=0, guardBypass=0;

function byId(id){ return document.getElementById(id); }
/* 미리보기 판(드래그 중에만 존재)이 #studioHub id 를 함께 쓰는 순간에도 실제 허브를 확실히 찾는다. */
function realHub(){
  const pv=byId('projectView');
  if(pv){
    try{ const d=pv.querySelector(':scope > #studioHub'); if(d) return d; }catch(_){ }
  }
  try{
    const all=[...document.querySelectorAll('#studioHub')];
    for(let i=0;i<all.length;i++){ if(!all[i].closest('#csProjPagerPane')) return all[i]; }
    return all[0]||null;
  }catch(_){ return null; }
}
function vis(el){ return !!el&&!el.classList.contains('hidden'); }
function viewportW(){ return window.innerWidth||document.documentElement.clientWidth||360; }
function round2(n){ return Math.round(n*100)/100; }
function reducedMotion(){
  try{ return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(_){ return false; }
}

/* ---------- 지금 개요/작업 공간 스와이프가 가능한 상태인가 ---------- */
function hubState(){
  try{
    if(typeof currentProjectId==='undefined'||!currentProjectId) return null;
    if(window.csOverlayDismiss&&window.csOverlayDismiss.anyOpen()) return null; /* 열린 팝업·드롭다운·시트 */
    const modal=byId('modal');
    if(modal&&!modal.classList.contains('hidden')) return null;
    const pv=byId('projectView'), projects=byId('projects'), trash=byId('backupTrash');
    if(!vis(pv)||!vis(projects)) return null;
    if(vis(trash)) return null;                        /* 프로젝트 휴지통·백업 */
    if(pv.classList.contains('studioWorkspaceDetail')) return null;  /* 하위 메뉴 진입 */
    if(!pv.classList.contains('studioHubLanding')) return null;
    if(pv.querySelector('.subsec.studioWorkspaceActive')) return null;
    const hub=realHub();
    if(!hub||!hub.querySelector('#studioHubTabs')) return null;
    /* 라이브 편집기(빠른 메모·일기·SNS·가계부) 임베디드 작업 공간: 입력 중이면 스와이프를 잡지 않는다.
       (미리보기는 실제 DOM 을 옮기지 않고 renderHub 결과를 판에 담으므로, 숨겨진 편집기를 건드리지 않는다.) */
    const slot=hub.querySelector('#studioHubEmbeddedSlot');
    if(slot&&document.activeElement&&document.activeElement.nodeType===1&&slot.contains(document.activeElement)) return null;
    const active=hub.querySelector('#studioHubTabs [data-hub].active');
    const key=active&&active.dataset?active.dataset.hub:'';
    if(key!=='overview'&&key!=='workspace') return null;
    const blocked=['bulkSelecting','studioBreakroomActive','studioToolboxActive','studioFantasyActive',
      'studioNameGenActive','csViewerOpen','snsKeyboardActive','studioProjectTrashOpen',
      'studioProjectMusicContext','studioProjectBackupOnly','csTabPagerActive','csTabDragging','csTabSliding',
      'blogProjectActive','studioCalendarActive'];
    for(let i=0;i<blocked.length;i++) if(document.body.classList.contains(blocked[i])) return null;
    return key;
  }catch(_){ return null; }
}

function isEditableTarget(t){
  if(!t||t.nodeType!==1) return false;
  return !!(t.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"],[role="slider"]'));
}
function hasHorizontalScroller(el){
  let n=el;
  while(n&&n.nodeType===1&&n!==document.body&&n!==document.documentElement){
    let cs=null; try{ cs=window.getComputedStyle(n); }catch(_){ cs=null; }
    const ox=cs?cs.overflowX:'';
    if((ox==='auto'||ox==='scroll')&&n.scrollWidth>n.clientWidth+2) return true;
    n=n.parentElement;
  }
  return false;
}
function draggingOrSorting(){
  const cl=document.body.classList;
  if(cl.contains('is-dragging')||cl.contains('sorting')||cl.contains('sortMode')) return true;
  try{ return !!document.querySelector('.is-dragging,[data-sort-mode],[data-manual-sort-active]'); }catch(_){ return false; }
}
function point(t){
  return t&&typeof t.clientX==='number'&&typeof t.clientY==='number'?{x:t.clientX,y:t.clientY}:null;
}

/* ---------- 인라인 스타일 기록/복원 ---------- */
function cssProp(k){ return k==='willChange'?'will-change':(k==='zIndex'?'z-index':k); }
function recordInline(els){
  return els.map(function(el){
    const st=el.style, prev={};
    for(let i=0;i<INLINE_KEYS.length;i++){
      const k=INLINE_KEYS[i], p=cssProp(k);
      let v='', pri='';
      try{ v=st.getPropertyValue(p)||''; pri=st.getPropertyPriority(p)||''; }catch(_){ v=st[k]||''; }
      prev[k]={v:v, pri:pri};
    }
    return {el:el, prev:prev};
  });
}
function restoreInline(recs){
  if(!recs) return;
  for(let i=0;i<recs.length;i++){
    const r=recs[i], st=r.el.style;
    for(let j=0;j<INLINE_KEYS.length;j++){
      const k=INLINE_KEYS[j], p=cssProp(k), prev=r.prev[k];
      try{
        if(prev&&prev.v) st.setProperty(p, prev.v, prev.pri||'');
        else st.removeProperty(p);
      }catch(_){ if(!prev||!prev.v){ try{ st[k]=''; }catch(__){} } }
    }
  }
}
function setImportant(el, prop, val){
  const css=prop.replace(/[A-Z]/g,function(m){ return '-'+m.toLowerCase(); });
  try{ el.style.setProperty(css, val, 'important'); }catch(_){ el.style[prop]=val; }
}

/* ---------- 움직일 흐름 레이어(고정 자손은 제외 — v3.7.3 원칙) ---------- */
function isFixedPosition(el){
  if(!el||el.nodeType!==1) return false;
  try{ const cs=window.getComputedStyle(el); return !!cs&&cs.position==='fixed'; }catch(_){ return false; }
}
function computeParts(root){
  const fixed=[];
  if(isFixedPosition(root)){ fixed.push(root); return {layers:[], fixed:fixed}; }
  function analyze(el){
    let hasFixed=false; const layers=[];
    const kids=el.children||[];
    for(let i=0;i<kids.length;i++){
      const c=kids[i];
      if(c.nodeType!==1) continue;
      if(c.classList&&c.classList.contains('hidden')) continue;
      if(isFixedPosition(c)){ fixed.push(c); hasFixed=true; continue; }
      const r=analyze(c);
      if(r.hasFixed){ hasFixed=true; for(let j=0;j<r.layers.length;j++) layers.push(r.layers[j]); }
      else layers.push(c);
    }
    return {hasFixed:hasFixed, layers:layers};
  }
  const res=analyze(root);
  return {layers:res.hasFixed?res.layers:[root], fixed:fixed};
}
function currentParts(){
  const hub=realHub();
  if(!hub) return {layers:[], fixed:[]};
  return computeParts(hub);
}

/* ---------- 미리보기 판(반대 탭 실제 DOM) ---------- */
function dropDuplicateIds(node){
  try{
    const list=[...node.querySelectorAll('[id]')];
    for(let i=0;i<list.length;i++){
      const el=list[i], id=el.id;
      if(!id) continue;
      if(id==='studioHubTabs'){ el.removeAttribute('id'); continue; } /* 중복 id 방지(CSS :has 규칙은 실제 허브가 담당) */
      const other=document.getElementById(id);
      if(other&&other!==el&&!node.contains(other)) el.removeAttribute('id');
    }
  }catch(_){ }
}

function closePane(){
  if(!pane) return;
  try{ pane.remove(); }catch(_){ }
  pane=null;
}
function finishCleanup(recs){
  if(recs) restoreInline(recs);
  else if(start&&start.recs) restoreInline(start.recs);
  closePane();
  document.body.classList.remove('csProjTabDragging');
}

/* 반대 탭을 실제로 그려 미리보기 판에 담는다(복제 없음). */
function openPane(targetTab, side){
  const hub=realHub(), pv=byId('projectView');
  if(!hub||!pv) return null;
  closePane();
  savedScroll=Math.max(0,Math.round(window.scrollY||0));
  const W=viewportW();
  const p=document.createElement('div');
  p.id='csProjPagerPane';
  p.className='csProjPagerPane';
  p.setAttribute('aria-hidden','true');
  try{ p.setAttribute('inert',''); }catch(_){ }
  p.style.cssText='position:absolute;left:0;top:0;z-index:6;overflow:visible;pointer-events:none;will-change:transform;';
  try{
    const bcs=window.getComputedStyle(document.body);
    if(bcs&&bcs.backgroundColor) p.style.backgroundColor=bcs.backgroundColor;
  }catch(_){ }
  pv.appendChild(p);

  /* 판의 기준 좌표를 실제 허브 위치에 맞춘다(스크롤·부모 position 무관). */
  try{
    const pr=p.getBoundingClientRect(), hr=hub.getBoundingClientRect();
    p.style.left=(hr.left-pr.left)+'px';
    p.style.top=(hr.top-pr.top)+'px';
    p.style.width=(hr.width||pr.width||W)+'px';
  }catch(_){ }
  p.style.transform='translate3d('+(side>0?W:-W)+'px,0,0)';
  p.setAttribute('data-cs-pane-tab', targetTab);

  const holder=document.createElement('div');
  holder.id='studioHub';
  holder.dataset.csProjPager='1';
  p.appendChild(holder);

  const realId=hub.id;
  const targetBtn=hub.querySelector('#studioHubTabs [data-hub="'+targetTab+'"]');
  const activeBtn=hub.querySelector('#studioHubTabs [data-hub].active');
  if(!targetBtn||!activeBtn){ closePane(); return null; }
  try{
    hub.id='csProjHubHold';          /* renderHub 가 미리보기 판(holder)에 그리도록 id 를 옮긴다 */
    holder.id='studioHub';
    guardBypass++;
    try{ targetBtn.click(); }finally{ guardBypass--; }   /* 실제 renderHub 경로로 target 탭을 그린다 */
  }finally{
    try{ hub.id=realId; }catch(_){ }
  }
  /* 현재 탭 상태(hubTab)를 되돌리고 실제 허브를 현재 탭으로 다시 그린다(미리보기 판은 그대로 유지).
     이 클릭 순간에는 #studioHub 가 하나만 보이도록 판의 id 를 잠시 비켜 둔다(중복 id 로 renderHub 가 새는 것 방지). */
  try{
    holder.id='csProjPagerHold';
    guardBypass++;
    try{ activeBtn.click(); }finally{ guardBypass--; }
  }catch(_){ }finally{
    try{ holder.id='studioHub'; }catch(_){ }   /* 스타일(#studioHub …)은 판에도 그대로 적용 */
  }
  try{ window.scrollTo(0,savedScroll); }catch(_){ }
  dropDuplicateIds(holder);
  pane=p;
  return p;
}

/* ---------- 이동/정착 ---------- */
function applyCurrent(s, tx, transition){
  if(!s) return;
  const val='translate3d('+round2(tx)+'px,0,0)';
  const els=s.els||[];
  for(let i=0;i<els.length;i++){
    if(!transition) setImportant(els[i],'transition','none');
    else setImportant(els[i],'transition',transition);
    setImportant(els[i],'transform',val);
  }
  if(pane&&s.side) setImportant(pane,'transform','translate3d('+round2((s.side>0?viewportW():-viewportW())+tx)+'px,0,0)');
}
function setPaneX(px, transition){
  if(!pane) return;
  if(transition) setImportant(pane,'transition',transition);
  else setImportant(pane,'transition','none');
  setImportant(pane,'transform','translate3d('+round2(px)+'px,0,0)');
}

function cancelActive(){
  if(activeFinish){ const f=activeFinish; activeFinish=null; try{ f(true); }catch(_){ } }
}

function springBack(s){
  if(!s) return;
  document.body.classList.remove('csProjTabDragging');
  if(reducedMotion()){ finishCleanup(s.recs); document.body.classList.remove('csProjTabSliding'); start=null; return; }
  cancelActive();
  document.body.classList.add('csProjTabSliding');
  const transition='transform '+VP.BACK_MS+'ms '+VP.EASE;
  applyCurrent(s, 0, transition);
  if(pane&&s.side) setPaneX((s.side>0?viewportW():-viewportW()), transition);
  const primary=(s.els&&s.els.length)?s.els[0]:null;
  let done=false, timer=null;
  function finish(){
    if(done) return; done=true;
    if(timer){ clearTimeout(timer); timer=null; }
    if(primary) primary.removeEventListener('transitionend', onTE);
    if(activeFinish===finish) activeFinish=null;
    finishCleanup(s.recs);
    document.body.classList.remove('csProjTabSliding');
    start=null;
  }
  function onTE(e){
    if(!e||e.target!==primary) return;
    if(e.propertyName&&e.propertyName!=='transform') return;
    finish();
  }
  if(primary) primary.addEventListener('transitionend', onTE);
  timer=setTimeout(finish, VP.BACK_MS+60);
  activeFinish=finish;
}

function complete(s, targetTab, side){
  document.body.classList.remove('csProjTabDragging');
  document.body.classList.add('csProjTabSliding');
  cancelActive();
  const W=viewportW();
  const transition='transform '+VP.DURATION+'ms '+VP.EASE;
  applyCurrent(s, (side>0?-W:W), transition);
  if(pane) setPaneX(0, transition);
  lastEnter={tab:targetTab,from:s.tab,dir:side,kind:'swipe',mode:'viewpager',ms:VP.DURATION,at:Date.now()};
  const primary=(s.els&&s.els.length)?s.els[0]:null;
  let done=false, timer=null;
  function finish(){
    if(done) return; done=true;
    if(timer){ clearTimeout(timer); timer=null; }
    if(primary) primary.removeEventListener('transitionend', onTE);
    if(activeFinish===finish) activeFinish=null;
    const recs=s.recs;
    closePane();
    restoreInline(recs);
    document.body.classList.remove('csProjTabSliding');
    document.body.classList.remove('csProjTabDragging');
    /* 실제 허브 탭 버튼 클릭 → 119 renderHub (활성 표시·라우팅·뒤로가기 100% 기존 경로) */
    const hub=realHub();
    const btn=hub&&hub.querySelector('#studioHubTabs [data-hub="'+targetTab+'"]');
    if(btn){
      try{ btn.click(); }catch(_){ }
      try{ window.scrollTo(0,savedScroll); }catch(_){ }
    }
    start=null;
  }
  function onTE(e){
    if(!e||e.target!==primary) return;
    if(e.propertyName&&e.propertyName!=='transform') return;
    finish();
  }
  if(primary) primary.addEventListener('transitionend', onTE);
  timer=setTimeout(finish, VP.DURATION+60);
  activeFinish=finish;
}

function switchImmediately(tab){
  const hub=realHub();
  const btn=hub&&hub.querySelector('#studioHubTabs [data-hub="'+tab+'"]');
  if(!btn) return false;
  try{ btn.click(); }catch(_){ return false; }
  return true;
}

/* ---------- 터치 제스처 ---------- */
function onStart(e){
  if(start) { try{ finishCleanup(); }catch(_){ } start=null; }
  if(activeFinish) cancelActive();
  if(!e||!e.touches||e.touches.length!==1) return;
  const p=point(e.touches[0]); if(!p) return;
  const tab=hubState(); if(!tab) return;
  const W=viewportW();
  if(p.x<=EDGE||(W>0&&p.x>=W-EDGE)) return;
  const target=(e.target&&e.target.nodeType===1)?e.target:(e.target&&e.target.parentElement)||null;
  if(!target) return;
  if(isEditableTarget(target)) return;
  if(hasHorizontalScroller(target)) return;
  if(draggingOrSorting()) return;
  start={x:p.x,y:p.y,t:Date.now(),tab:tab,locked:false,points:[{x:p.x,t:Date.now()}],side:0,tx:0};
}

function onMove(e){
  if(!start) return;
  if(e&&e.touches&&e.touches.length>1){
    const s=start; start=null;
    if(s.locked) springBack(s);
    return;
  }
  if(!e||!e.touches||e.touches.length!==1) return;
  const p=point(e.touches[0]); if(!p) return;
  const now=Date.now();
  start.points.push({x:p.x,t:now});
  if(start.points.length>12) start.points.shift();
  const dx=p.x-start.x, dy=p.y-start.y;
  if(!start.locked){
    if(reducedMotion()) return;
    if(Math.abs(dx)>DRAG_START && Math.abs(dx)>Math.abs(dy)*DRAG_RATIO){
      const tab=hubState();
      if(!tab||tab!==start.tab){ start=null; return; }
      const parts=currentParts();
      if(!parts.layers.length){ start=null; return; }
      start.locked=true;
      start.i=ORDER.indexOf(tab);
      start.els=parts.layers.slice();
      start.recs=recordInline(start.els);
      for(let i=0;i<start.els.length;i++){
        setImportant(start.els[i],'willChange','transform');
        setImportant(start.els[i],'transition','none');
      }
      document.body.classList.add('csProjTabDragging');
    } else return;
  }
  const W=viewportW();
  const i=start.i;
  const side=dx<0?1:-1;
  const ti=i+side;
  let tx;
  if(ti<0||ti>=ORDER.length){
    closePane();
    start.side=0;
    tx=Math.max(-EDGE_MAX,Math.min(EDGE_MAX,dx*EDGE_RESIST));
  } else {
    tx=Math.max(-W,Math.min(W,dx));
    start.side=side;
    if(!pane||pane.getAttribute('data-cs-pane-tab')!==ORDER[ti]) openPane(ORDER[ti], side);
    if(!pane){ /* 미리보기를 못 만들면 안전하게 원점 유지 */
      tx=Math.max(-EDGE_MAX,Math.min(EDGE_MAX,dx*EDGE_RESIST));
      start.side=0;
    }
  }
  start.dx=dx; start.tx=tx;
  applyCurrent(start, tx, null);
}

function flickVelocity(s, endX, endT){
  if(!s) return 0;
  const pts=s.points||[];
  let ref={x:s.x, t:s.t};
  for(let i=pts.length-1;i>=0;i--){
    if(endT-pts[i].t>120) break;
    ref=pts[i];
  }
  const dt=endT-ref.t;
  if(dt<=0) return 0;
  return Math.abs(endX-ref.x)/dt;
}

function onEnd(e){
  const s=start; start=null;
  if(!s) return;
  if(!s.locked) return;
  const ct=e&&e.changedTouches&&e.changedTouches[0];
  const p=point(ct);
  const now=Date.now();
  if(!p){ springBack(s); return; }
  const dx=p.x-s.x, dy=p.y-s.y;
  const W=viewportW();
  const tab=hubState();
  const i=ORDER.indexOf(s.tab);
  const same=!!tab&&tab===s.tab;
  const absDx=Math.abs(dx), absDy=Math.abs(dy);
  const vel=round2(flickVelocity(s,p.x,now));
  const dirOk=absDx>absDy*RATIO && absDx>=MIN_DX;
  const distPass=absDx>=W*VP.FLIP_RATIO;
  const flickPass=absDx>=VP.FLICK_DX && vel>=VP.FLICK_V;
  const passed=same&&dirOk&&(distPass||flickPass);
  const side=dx<0?1:-1;
  const target=passed?ORDER[i+side]:null;
  lastEnd={dx:dx,dy:dy,tab:tab,from:s.tab,same:same,passed:passed,next:target,locked:true,
    vel:vel,absDx:absDx,distPass:distPass,flickPass:flickPass,threshold:round2(W*VP.FLIP_RATIO)};
  if(passed&&target&&pane&&s.side===side){
    complete(s,target,side);
  } else if(passed&&target){
    springBack(s);                       /* 미리보기 판이 없는 예외 → 안전 복귀 */
  } else {
    springBack(s);
  }
}

function onCancel(){
  const s=start; start=null;
  if(s&&s.locked) springBack(s);
}

/* 드래그 중에는 클릭이 새어 들어가 화면이 바뀌지 않도록 막는다(놓는 순간의 click 포함). */
document.addEventListener('click',function(e){
  if(guardBypass>0) return;   /* 이 스크립트가 스스로 누르는 허브 탭은 통과 */
  if(document.body.classList.contains('csProjTabDragging')){
    try{ e.preventDefault(); e.stopPropagation(); }catch(_){ }
  }
},true);

document.addEventListener('touchstart',onStart,{passive:true});
document.addEventListener('touchmove',onMove,{passive:true});
document.addEventListener('touchend',onEnd,{passive:true});
document.addEventListener('touchcancel',onCancel,{passive:true});

window.csProjectTabSwipe={
  ORDER:ORDER.slice(),
  state:hubState,
  limits:{EDGE:EDGE,MIN_DX:MIN_DX,RATIO:RATIO,DRAG_START:DRAG_START,DRAG_RATIO:DRAG_RATIO,
    EDGE_RESIST:EDGE_RESIST,EDGE_MAX:EDGE_MAX,VP:VP,BACK_MS:VP.BACK_MS,EASE:VP.EASE},
  onStart:onStart, onMove:onMove, onEnd:onEnd, onCancel:onCancel,
  computeParts:computeParts, isFixedPosition:isFixedPosition,
  reducedMotion:reducedMotion, cancelActiveTransition:cancelActive,
  get pane(){ return pane; },
  get paneTab(){ return pane?pane.getAttribute('data-cs-pane-tab')||'':''; },
  get lastEnd(){ return lastEnd; },
  get lastEnter(){ return lastEnter; },
  _clearLastEnter:function(){ lastEnter=null; },
  _diag:function(){
    const hub=realHub(), pv=byId('projectView');
    return {
      cpid:(typeof currentProjectId==='undefined'?'undef':String(currentProjectId)),
      overlay:!!(window.csOverlayDismiss&&window.csOverlayDismiss.anyOpen()),
      modal:(function(){const m=byId('modal');return !!(m&&!m.classList.contains('hidden'))})(),
      pvVis:vis(pv), projectsVis:vis(byId('projects')), trashVis:vis(byId('backupTrash')),
      detail:!!(pv&&pv.classList.contains('studioWorkspaceDetail')),
      landing:!!(pv&&pv.classList.contains('studioHubLanding')),
      subsec:!!(pv&&pv.querySelector('.subsec.studioWorkspaceActive')),
      hub:!!hub, tabs:!!(hub&&hub.querySelector('#studioHubTabs')),
      emb:!!byId('studioHubEmbeddedSlot'),
      active:(function(){const a=hub&&hub.querySelector('#studioHubTabs [data-hub].active');return a&&a.dataset?a.dataset.hub:null})(),
      body:[...document.body.classList].filter(function(c){return /cs|studio|blog/.test(c)})
    };
  },
  get _start(){ return start?{tab:start.tab,locked:start.locked,els:(start.els||[]).map(function(e){return e.id||e.className;}),tx:start.tx,side:start.side}:null; },
  _isActive:function(){ return !!activeFinish; }
};
})();
