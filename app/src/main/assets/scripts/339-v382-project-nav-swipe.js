/* ===== v3.8.2 (339 script): 프로젝트 내부 하단 메뉴 실시간 2D 뷰페이저 스와이프 =====
   - 사용자 제보/요청(v3.8.1 실기기 캡처): 프로젝트 화면에서 옆으로 스와이프하면 반대쪽 화면이 들어오지 않고
     까만 빈 공간만 보였고, 메모·다른 하단 메뉴로 넘어가지 않았다.
       "내가 말을 잘못한게, 생각해보니 프로젝트 내부 하단 메뉴는 메인 메뉴랑 달랐었네...ㅋ
        프로젝트 내부에서도 하단 메뉴를 스와이프 할 수 있게해줘"
       "개요에서 스와이프하면 메뉴로, 작업공간에서 스와이프해도 메뉴로!"
   - v3.8.1 의 338(개요 ↔ 작업 공간 상단 탭 스와이프)은 완전히 끄고(338 은 비활성 스텁),
     프로젝트 컨텍스트의 **하단 메뉴** 를 순서대로 스와이프한다:
        ORDER = ['home', 'memo', 'music', 'backup']
        · home   = 프로젝트 안 하단 '홈' 화면(허브 착지: 개요 / 작업 공간 어느 상단 탭이든)
        · memo   = 하단 '메모' (독립 메모 화면, 프로젝트 컨텍스트 유지)
        · music  = 하단 '음악' (프로젝트 색 컨텍스트 유지)
        · backup = 하단 '백업' (내보내기 화면 · studioProjectBackupOnly)
      '내보내기/휴지통'(trash) 버튼은 파괴적 목록(휴지통)으로 바로 들어가는 액션 버튼이라 스와이프 대상에서 뺀다.
   - 흐름:
       · 개요·작업 공간 어느 쪽에 있어도 왼쪽으로 스와이프(dx<0) → 다음 하단 메뉴 '메모'
         (상단 개요↔작업 공간 은 직접 탭해서만 전환 — 스와이프로는 절대 바뀌지 않는다)
       · 메모에서 오른쪽으로 스와이프(dx>0) → '프로젝트' 버튼(.click()) → 직전에 보던 상단 탭(개요/작업 공간)과
         스크롤 위치 그대로 프로젝트 홈으로 복귀 (127 returnFromMemo 경로 그대로)
       · 메모 ↔ 음악 ↔ 백업 도 같은 방식(확정 시 실제 하단 메뉴 버튼 .click() → 119/127 기존 경로 100% 그대로)
   - v3.8.0 홈 4탭(336)과 같은 '실제 DOM' 실시간 2D 뷰페이저:
       · 드래그 중 현재 화면의 흐름 레이어(+고정 하단 바는 자기 자신에만)가 dx 와 1:1 로 움직이고,
         이동 방향의 다음/이전 하단 메뉴 섹션의 **실제 DOM**(#projects / #studioStandaloneMemo / #music / #backupTrash)을
         뷰포트 전체 크기의 임시 고정 스테이지(#csProjNavStage > #csProjNavSheet > #csProjNavInner, position:fixed)로
         옮겨 반대쪽에서 함께 들여온다. 복제(cloneNode) 없음 · 문서 폭을 넓히지 않음(스테이지는 fixed, sheet overflow:hidden).
       · ★ v3.8.1 빈 까만 화면의 원인(실측): 338 은 미리보기 판(#csProjPagerPane)을 #projectView 안에
         position:absolute 로 두고 문서 좌표에 놓은 뒤 +화면폭 만큼 translate 해 끌어왔다. 그 결과
         ① 문서 가로 폭이 화면 절반만큼 늘고(실측 docScrollWidth 345 → 567px), Android WebView(useWideViewPort +
         loadWithOverviewMode)에서는 이 넘침 때문에 드래그와 함께 화면 전체(히어로·탭·허브 — 사용자 캡처)가
         가로로 밀려나고 미리보기 판은 화면 밖으로 밀려나 자리만 남았다(오른쪽 = body 배경 --bg = 까만 빈 공간).
         ② 미리보기 판은 #studioHub id 를 복제해 renderHub 를 한 번 더 태우는 방식이라 대상이 '개요↔작업 공간'
         두 탭뿐이었고, 길게 스크롤한 화면에서는 판 위치도 어긋났다.
       → 339 는 ① fixed 스테이지(문서 폭 증가 0) ② 드래그 락 동안 touchmove preventDefault(WebView 자체 가로 스크롤 차단)
         ③ 실제 섹션 DOM 이동(336 v3.8.0 에서 검증된 방식)으로 같은 문제가 재발하지 않게 했다.
   - 비활성(스와이프 완전 무시):
       · 프로젝트 하위 메뉴(studioWorkspaceDetail — 썰·설정·캐릭터·장문·연재본 등), 허브 착지가 아닌 상태
       · 떠 있는 팝업·드롭다운·시트(csOverlayDismiss 337) · 모달 · 입력칸/range · 가로 스크롤 컨테이너 · 드래그 정렬 ·
         멀티터치 · 화면 가장자리 18px · 선택모드(bulkSelecting / standaloneMemoSelecting / 음악 선택모드) ·
         뷰어/게임/일기 캘린더(studioCalendarActive) · 프로젝트 휴지통(studioProjectTrashOpen · trash 패널) ·
         임베디드 작업 공간 입력 중
       · 프로젝트 밖(홈 4탭)에서는 동작하지 않는다(336 이 담당).
   - 고정 요소 원칙(v3.7.3/v3.8.0): 고정 하단 바는 조상 transform 없이 자기 자신에만 translate3d(dx,0,0)(Y=0),
     드래그 중에는 stage(z 250) 아래로 z-index 만 잠시 낮춘다. 하단 내비는 body.csTabPagerActive 에서 z 400.
   - 인라인 transform/transition/will-change/z-index 는 끝나면 100% 원래 값으로 되돌리고 스테이지는 제거한다. */
(function(){
'use strict';
if(window.csProjectNavSwipe) return;

const ORDER=['home','memo','music','backup'];
const VP={FLIP_RATIO:0.23, FLICK_V:0.35, FLICK_DX:60, DURATION:240, EASE:'cubic-bezier(.22,.61,.36,1)', BACK_MS:200};
const DRAG_START=10, DRAG_RATIO=1.3, EDGE=18, MIN_DX=60, RATIO=1.4, EDGE_RESIST=0.16, EDGE_MAX=28;
const INLINE_KEYS=['transform','opacity','transition','willChange','zIndex'];

let start=null, pager=null, activeFinish=null, lastEnd=null, lastEnter=null, guardBypass=0;

function byId(id){ return document.getElementById(id); }
function vis(el){ return !!el&&!el.classList.contains('hidden'); }
function viewportW(){ return window.innerWidth||document.documentElement.clientWidth||360; }
function round2(n){ return Math.round(n*100)/100; }
function reducedMotion(){
  try{ return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(_){ return false; }
}

function modalOrOverlayOpen(){
  const m=byId('modal');
  if(m&&!m.classList.contains('hidden')) return true;
  try{ if(window.csOverlayDismiss&&typeof window.csOverlayDismiss.anyOpen==='function'&&window.csOverlayDismiss.anyOpen()) return true; }catch(_){}
  try{ if(document.querySelector('.appSelectOverlay')) return true; }catch(_){}
  return false;
}
function blockedBody(){
  const cl=document.body.classList;
  return ['bulkSelecting','studioBreakroomActive','studioToolboxActive','studioFantasyActive',
    'studioNameGenActive','csViewerOpen','snsKeyboardActive','studioProjectTrashOpen',
    'blogProjectActive','studioCalendarActive'].some(function(c){ return cl.contains(c); });
}
function inStage(el){ return !!(pager&&pager.stage&&pager.stage.contains(el)); }
function realHub(){
  const pv=byId('projectView');
  if(pv){ try{ const d=pv.querySelector(':scope > #studioHub'); if(d) return d; }catch(_){ } }
  try{
    const all=[...document.querySelectorAll('#studioHub')];
    for(let i=0;i<all.length;i++){ if(!all[i].closest('#csProjNavStage')) return all[i]; }
  }catch(_){ }
  return null;
}

/* ---------- 지금 스와이프가 가능한 프로젝트 하단 메뉴 탭은 무엇인가 ---------- */
function currentTab(){
  try{
    if(typeof currentProjectId==='undefined'||!currentProjectId) return null;
    if(modalOrOverlayOpen()||blockedBody()) return null;
    const nav=byId('studioBottomNav');
    if(!nav||nav.getAttribute('data-project-context')!=='yes') return null;
    const backup=byId('backupTrash');
    if(vis(backup)&&!inStage(backup)){
      if(!document.body.classList.contains('studioProjectBackupOnly')) return null; /* 프로젝트 백업 컨텍스트만 */
      const trash=byId('trash'), exp=byId('export');
      const mgr=byId('creativeThreadManager'), snsTrash=byId('snsChatTrashPanel');
      if(trash&&!trash.classList.contains('hidden')) return null;
      if(mgr&&!mgr.classList.contains('hidden')) return null;
      if(snsTrash&&!snsTrash.classList.contains('hidden')) return null;
      if(exp&&exp.classList.contains('hidden')) return null;
      return 'backup';
    }
    const music=byId('music');
    if(vis(music)&&!inStage(music)){
      try{ if(music.querySelector('.musicPage.musicSelectionOpen')) return null; }catch(_){ }
      return 'music';
    }
    const memo=byId('studioStandaloneMemo');
    if(vis(memo)&&!inStage(memo)){
      if(memo.classList.contains('studioCalendarActive')) return null; /* 일기 캘린더·가계부 서브뷰 */
      try{ if(memo.querySelector('.standaloneMemoSelecting')) return null; }catch(_){ }
      return 'memo';
    }
    const projects=byId('projects'), pv=byId('projectView');
    if(vis(projects)&&!inStage(projects)&&pv&&vis(pv)){
      if(document.body.classList.contains('studioProjectMusicContext')||document.body.classList.contains('studioProjectBackupOnly')) return null;
      if(pv.classList.contains('studioWorkspaceDetail')) return null;      /* 하위 메뉴(썰·설정·캐릭터 …) */
      if(!pv.classList.contains('studioHubLanding')) return null;
      if(pv.querySelector('.subsec.studioWorkspaceActive')) return null;
      const hub=realHub(); if(!hub||!hub.querySelector('#studioHubTabs')) return null;
      /* 라이브 편집기(빠른 메모·일기·SNS·가계부) 임베디드 작업 공간에서 입력 중이면 잡지 않는다. */
      const slot=hub.querySelector('#studioHubEmbeddedSlot');
      if(slot&&document.activeElement&&document.activeElement.nodeType===1&&slot.contains(document.activeElement)) return null;
      return 'home';
    }
    return null;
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

/* ---------- 인라인 스타일 기록/복원(important 우선순위까지) ---------- */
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
  const css=prop.replace(/[A-Z]/g,function(m){return '-'+m.toLowerCase();});
  try{ el.style.setProperty(css, val, 'important'); }catch(_){ el.style[prop]=val; }
}

/* ---------- v3.7.3 원칙: 고정 하단 바를 품지 않은 흐름 레이어만 움직인다 ---------- */
function isFixedPosition(el){
  if(!el||el.nodeType!==1) return false;
  try{ const cs=window.getComputedStyle(el); return !!cs&&cs.position==='fixed'; }catch(_){ return false; }
}
function computeSlideParts(root){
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

/* 하단 메뉴 탭을 이루는 실제 섹션 */
function tabSections(tab){
  const out=[];
  const add=function(id){ const el=byId(id); if(el) out.push(el); };
  if(tab==='home') add('projects');
  else if(tab==='memo') add('studioStandaloneMemo');
  else if(tab==='music') add('music');
  else if(tab==='backup') add('backupTrash');
  return out;
}
/* 현재 탭에서 함께 움직일 요소 = 흐름 레이어(layers) + 고정 하단 바(fixed: 자기 자신에만 transform) */
function tabMoveParts(tab){
  const parts={layers:[], fixed:[]};
  const secs=tabSections(tab);
  for(let i=0;i<secs.length;i++){
    const sec=secs[i];
    if(sec.classList.contains('hidden')) continue;
    const p=computeSlideParts(sec);
    for(let j=0;j<p.layers.length;j++) parts.layers.push(p.layers[j]);
    for(let j=0;j<p.fixed.length;j++) parts.fixed.push(p.fixed[j]);
  }
  return parts;
}

/* ---------- 실시간 2D 뷰페이저: 뷰포트 전체 고정 스테이지(336 v3.8.0 방식 · 문서 폭 증가 0) ---------- */
function openStage(){
  if(pager&&pager.stage&&pager.stage.parentNode) return pager;
  const stage=document.createElement('div');
  stage.id='csProjNavStage'; stage.className='csTabPagerStage'; stage.setAttribute('aria-hidden','true');
  try{ stage.setAttribute('inert',''); }catch(_){ }
  stage.style.cssText='position:fixed;left:0;top:0;right:0;bottom:0;z-index:250;overflow:hidden;pointer-events:none;';
  const sheet=document.createElement('div');
  sheet.id='csProjNavSheet'; sheet.className='csTabPagerSheet';
  sheet.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;pointer-events:none;will-change:transform;';
  try{
    const bcs=window.getComputedStyle(document.body);
    if(bcs){
      if(bcs.backgroundColor) sheet.style.backgroundColor=bcs.backgroundColor;
      if(bcs.backgroundImage&&bcs.backgroundImage!=='none') sheet.style.backgroundImage=bcs.backgroundImage;
    }
  }catch(_){ }
  const inner=document.createElement('div');
  inner.id='csProjNavInner'; inner.className='csTabPagerInner';
  inner.style.cssText='width:100%;max-width:1100px;margin:0 auto;box-sizing:border-box;';
  sheet.appendChild(inner); stage.appendChild(sheet); document.body.appendChild(stage);
  pager={stage:stage, sheet:sheet, inner:inner, incoming:null};
  return pager;
}

function openIncoming(tab, side){
  const P=openStage();
  if(P.incoming&&P.incoming.tab===tab) return P.incoming;
  closeIncoming();
  const P2=openStage();
  const wrap=document.querySelector('.wrap');
  if(wrap){
    try{
      const wcs=window.getComputedStyle(wrap);
      P2.inner.style.padding=[wcs.paddingTop,wcs.paddingRight,wcs.paddingBottom,wcs.paddingLeft].join(' ');
    }catch(_){ }
  }
  const inc={tab:tab, side:side, items:[]};
  const secs=tabSections(tab);
  for(let i=0;i<secs.length;i++){
    const el=secs[i];
    inc.items.push({el:el, parent:el.parentNode, next:el.nextSibling, hadHidden:el.classList.contains('hidden')});
  }
  for(let i=0;i<inc.items.length;i++){
    const it=inc.items[i];
    P2.inner.appendChild(it.el);
    if(it.hadHidden) it.el.classList.remove('hidden');
  }
  P2.incoming=inc;
  return inc;
}

function closeIncoming(){
  if(!pager) return;
  const inc=pager.incoming;
  pager.incoming=null;
  if(inc){
    for(let i=inc.items.length-1;i>=0;i--){
      const it=inc.items[i], el=it.el;
      if(it.hadHidden) el.classList.add('hidden');
      const parent=it.parent||document.querySelector('.wrap')||document.body;
      try{
        if(it.next&&it.next.parentNode===parent) parent.insertBefore(el, it.next);
        else parent.appendChild(el);
      }catch(_){ try{ parent.appendChild(el); }catch(__){} }
    }
  }
  try{ if(pager.stage&&pager.stage.parentNode) pager.stage.parentNode.removeChild(pager.stage); }catch(_){ }
  pager=null;
}

function setSheetX(px, transition){
  if(!pager||!pager.sheet) return;
  const st=pager.sheet.style;
  if(transition){ st.transition=transition; st.transform='translate3d('+round2(px)+'px,0,0)'; }
  else { st.transition='none'; st.willChange='transform'; st.transform='translate3d('+round2(px)+'px,0,0)'; }
}

function applyCurrentX(s, tx, mode, transition){
  if(!s||!s.moveEls) return;
  const val='translate3d('+round2(tx)+'px,0,0)';
  for(let i=0;i<s.moveEls.length;i++){
    const el=s.moveEls[i].el;
    if(mode==='drag'){
      setImportant(el,'transition','none');
      setImportant(el,'transform',val);
    } else {
      if(transition) setImportant(el,'transition',transition);
      setImportant(el,'transform',val);
    }
  }
}

function releaseDrag(s){
  document.body.classList.remove('csProjNavDragging');
  closeIncoming();
  document.body.classList.remove('csTabPagerActive');
  if(s&&s.orig) restoreInline(s.orig);
}

function navButton(tab){
  const nav=byId('studioBottomNav');
  if(!nav) return null;
  if(tab==='home'){
    return nav.querySelector('[data-studio-nav="projects"]')||nav.querySelector('[data-studio-nav="home"]');
  }
  return nav.querySelector('[data-studio-nav="'+tab+'"]');
}

function completeViewpager(s, nextTab, side, W){
  document.body.classList.remove('csProjNavDragging');
  document.body.classList.add('csTabPagerSliding');
  const dur=VP.DURATION;
  const transition='transform '+dur+'ms '+VP.EASE;
  const curEnd=(side>0?-W:W);
  applyCurrentX(s, curEnd, 'anim', transition);
  if(pager&&pager.sheet){
    pager.sheet.style.willChange='transform';
    pager.sheet.style.transition=transition;
    pager.sheet.style.transform='translate3d(0px,0,0)';
  }
  lastEnter={tab:nextTab,dir:side,kind:'swipe',mode:'viewpager',from:s.tab,ms:dur,at:Date.now()};
  let done=false, timer=null;
  const primary=(s.moveEls&&s.moveEls.length)?s.moveEls[0].el:null;
  function finish(){
    if(done) return; done=true;
    if(timer){ clearTimeout(timer); timer=null; }
    if(primary) primary.removeEventListener('transitionend', onTE);
    if(activeFinish===finish) activeFinish=null;
    closeIncoming();
    const btn=navButton(nextTab);
    if(btn){
      guardBypass++;
      try{ btn.click(); } finally{ guardBypass--; }
    }
    restoreInline(s.orig);
    document.body.classList.remove('csTabPagerSliding');
    document.body.classList.remove('csTabPagerActive');
    document.body.classList.remove('csProjNavDragging');
    start=null;
  }
  function onTE(e){
    if(!e||e.target!==primary) return;
    if(e.propertyName&&e.propertyName!=='transform') return;
    finish();
  }
  if(primary) primary.addEventListener('transitionend', onTE);
  timer=setTimeout(finish, dur+60);
  activeFinish=finish;
}

function springBack(s){
  if(!s||!s.orig) return;
  document.body.classList.remove('csProjNavDragging');
  if(reducedMotion()){ releaseDrag(s); start=null; return; }
  cancelActive();
  document.body.classList.add('csTabPagerSliding');
  const transition='transform '+VP.BACK_MS+'ms '+VP.EASE;
  applyCurrentX(s, 0, 'anim', transition);
  const side=s.side||0, W=viewportW();
  if(pager&&pager.sheet&&pager.incoming){
    pager.sheet.style.willChange='transform';
    pager.sheet.style.transition=transition;
    pager.sheet.style.transform='translate3d('+(side>0?W:-W)+'px,0,0)';
  }
  let done=false, timer=null;
  const primary=(s.moveEls&&s.moveEls.length)?s.moveEls[0].el:null;
  function finish(){
    if(done) return; done=true;
    if(timer){ clearTimeout(timer); timer=null; }
    if(primary) primary.removeEventListener('transitionend', onTE);
    if(activeFinish===finish) activeFinish=null;
    closeIncoming();
    restoreInline(s.orig);
    document.body.classList.remove('csTabPagerSliding');
    document.body.classList.remove('csTabPagerActive');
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

function cancelActive(){
  if(activeFinish){ const f=activeFinish; activeFinish=null; try{ f(); }catch(_){ } }
}

function switchImmediately(nextTab){
  const btn=navButton(nextTab);
  if(!btn) return false;
  guardBypass++;
  try{ btn.click(); } finally{ guardBypass--; }
  return true;
}

/* ---------- 터치 제스처 ---------- */
function onStart(e){
  if(start&&start.locked) releaseDrag(start);
  start=null;
  if(activeFinish) cancelActive();
  if(!e||!e.touches||e.touches.length!==1) return;
  const p=point(e.touches[0]); if(!p) return;
  const tab=currentTab(); if(!tab) return;
  const W=viewportW();
  if(p.x<=EDGE||(W>0&&p.x>=W-EDGE)) return; /* Android 뒤로가기 가장자리 제스처 */
  const target=(e.target&&e.target.nodeType===1)?e.target:(e.target&&e.target.parentElement)||null;
  if(!target) return;
  if(isEditableTarget(target)) return;
  if(hasHorizontalScroller(target)) return;
  if(draggingOrSorting()) return;
  start={x:p.x,y:p.y,t:Date.now(),tab:tab,locked:false,points:[{x:p.x,t:Date.now()}]};
}

function onMove(e){
  if(start&&start.locked){ try{ if(e&&e.cancelable) e.preventDefault(); }catch(_){ } } /* WebView 자체 가로 스크롤 차단 */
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
    if(Math.abs(dx)>DRAG_START&&Math.abs(dx)>Math.abs(dy)*DRAG_RATIO){
      const tab=currentTab();
      if(!tab||tab!==start.tab){ start=null; return; } /* 스와이프 도중 화면이 바뀌면 취소 */
      cancelActive();
      start.locked=true;
      start.i=ORDER.indexOf(tab);
      const parts=tabMoveParts(tab);
      start.moveEls=[];
      for(let i=0;i<parts.layers.length;i++) start.moveEls.push({el:parts.layers[i], fixed:false});
      for(let i=0;i<parts.fixed.length;i++) start.moveEls.push({el:parts.fixed[i], fixed:true});
      if(!start.moveEls.length){ start=null; return; }
      start.orig=recordInline(start.moveEls.map(function(m){ return m.el; }));
      for(let i=0;i<start.moveEls.length;i++){
        const m=start.moveEls[i];
        setImportant(m.el,'willChange','transform');
        setImportant(m.el,'transition','none');
        if(m.fixed) setImportant(m.el,'zIndex','180'); /* 고정 하단 바는 스테이지(z 250) 아래로 */
      }
      document.body.classList.add('csProjNavDragging');
      document.body.classList.add('csTabPagerActive');
    } else return;
  }
  if(!start.moveEls||!start.moveEls.length) return;
  const W=viewportW();
  const i=start.i;
  const side=dx<0?1:-1;
  const ti=i+side;
  const boundary=ti<0||ti>=ORDER.length;
  let tx;
  if(boundary){
    if(pager&&pager.incoming) closeIncoming();
    start.side=0;
    tx=Math.max(-EDGE_MAX,Math.min(EDGE_MAX,dx*EDGE_RESIST));
  } else {
    tx=Math.max(-W,Math.min(W,dx));
    if(!pager||!pager.incoming||pager.incoming.tab!==ORDER[ti]) openIncoming(ORDER[ti], side);
    start.side=side;
    setSheetX(side*W+tx, null);
  }
  start.dx=dx; start.tx=tx;
  applyCurrentX(start, tx, 'drag');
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
  const ct=e&&e.changedTouches&&e.changedTouches[0];
  const p=point(ct);
  const now=Date.now();
  if(!p){ if(s.locked) springBack(s); return; }
  const dx=p.x-s.x, dy=p.y-s.y;
  const W=viewportW();
  const tab=currentTab();
  const i=ORDER.indexOf(s.tab);
  const same=!!tab&&tab===s.tab;
  const absDx=Math.abs(dx), absDy=Math.abs(dy);
  const vel=round2(flickVelocity(s, p.x, now));
  const dirOk=absDx>absDy*RATIO&&absDx>=MIN_DX;
  const distPass=absDx>=W*VP.FLIP_RATIO;
  const flickPass=absDx>=VP.FLICK_DX&&vel>=VP.FLICK_V;
  const passed=same&&dirOk&&(distPass||flickPass);
  const side=dx<0?1:-1;
  const next=passed?ORDER[i+side]:null;
  const hasNext=!!next&&next!==tab;
  lastEnd={dx:dx,dy:dy,tab:tab,from:s.tab,same:same,passed:passed,next:next||null,locked:!!s.locked,
    vel:vel,absDx:absDx,distPass:distPass,flickPass:flickPass,threshold:round2(W*VP.FLIP_RATIO)};
  if(hasNext){
    if(s.locked&&pager&&pager.incoming&&pager.incoming.tab===next){
      completeViewpager(s,next,side,W);
    } else if(s.locked){
      springBack(s);
    } else {
      switchImmediately(next); /* prefers-reduced-motion */
    }
  } else if(s.locked){
    springBack(s);
  }
}

function onCancel(){
  const s=start; start=null;
  if(s&&s.locked) springBack(s);
}

/* 드래그 중 click 이 새어 들어가지 않게 (확정 시 스크립트가 누르는 버튼은 guardBypass 로 통과) */
document.addEventListener('click',function(e){
  if(guardBypass>0) return;
  if(document.body.classList.contains('csProjNavDragging')){
    try{ e.preventDefault(); e.stopPropagation(); }catch(_){ }
  }
},true);

document.addEventListener('touchstart',onStart,{passive:true});
document.addEventListener('touchmove',onMove,{passive:false});
document.addEventListener('touchend',onEnd,{passive:true});
document.addEventListener('touchcancel',onCancel,{passive:true});

window.csProjectNavSwipe={
  ORDER:ORDER.slice(),
  state:currentTab,
  limits:{EDGE:EDGE,MIN_DX:MIN_DX,RATIO:RATIO,DRAG_START:DRAG_START,DRAG_RATIO:DRAG_RATIO,
    EDGE_RESIST:EDGE_RESIST,EDGE_MAX:EDGE_MAX,VP:VP,BACK_MS:VP.BACK_MS,EASE:VP.EASE},
  onStart:onStart,onMove:onMove,onEnd:onEnd,onCancel:onCancel,
  tabSections:tabSections,tabMoveParts:tabMoveParts,computeSlideParts:computeSlideParts,isFixedPosition:isFixedPosition,
  reducedMotion:reducedMotion,cancelActiveTransition:cancelActive,
  navButton:navButton,
  get pager(){ return pager; },
  get pagerIncoming(){ return pager&&pager.incoming?{tab:pager.incoming.tab,side:pager.incoming.side,count:pager.incoming.items.length}:null; },
  get lastEnd(){ return lastEnd; },
  get lastEnter(){ return lastEnter; },
  _clearLastEnter:function(){ lastEnter=null; },
  _isActive:function(){ return !!activeFinish; },
  _diag:function(){
    const pv=byId('projectView');
    return {
      cpid:(typeof currentProjectId==='undefined'?'undef':String(currentProjectId)),
      navCtx:(byId('studioBottomNav')||{getAttribute:function(){return null;}}).getAttribute('data-project-context'),
      modal:(function(){const m=byId('modal');return !!(m&&!m.classList.contains('hidden'))})(),
      overlay:!!(window.csOverlayDismiss&&window.csOverlayDismiss.anyOpen()),
      pvVis:vis(pv), landing:!!(pv&&pv.classList.contains('studioHubLanding')), detail:!!(pv&&pv.classList.contains('studioWorkspaceDetail')),
      projectsVis:vis(byId('projects')), memoVis:vis(byId('studioStandaloneMemo')),
      musicVis:vis(byId('music')), backupVis:vis(byId('backupTrash')),
      body:[...document.body.classList].filter(function(c){ return /cs|studio|blog/.test(c); })
    };
  },
  get _start(){ return start?{tab:start.tab,locked:start.locked,tx:start.tx,side:start.side}:null; }
};
})();
