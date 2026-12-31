/* ===== v3.8.3 (339 script 확장): 프로젝트 하단 메뉴 5탭 전체 스와이프(내보내기/휴지통 포함) + 메모→홈 복귀 세로 들썩임 0px =====
   - 사용자 제보(v3.8.2 실기기):
       ① "프로젝트에서 메모로 슬라이드하고 다시 프로젝트로 돌아가면 약간 들썩이는 느낌이 있음."
       ② "프로젝트는 하단 메뉴가 5개인데 백업 다음 휴지통으로 넘어가지 않네... 해당 부분 수정 가능해??"
   - ① 들썩임의 원인(Chromium 360×840 실측 · 1프레임 단위 기록):
       · 메모 → 홈(프로젝트) 스와이프 드래그 중 스테이지에 옮겨진 #projects 는 문서 맨 위(scroll 0) 기준으로 그려지는데,
         확정 후 127 returnFromMemo 가 저장해 둔 프로젝트 스크롤 위치(예: 작업 공간 탭에서 300px)로 window.scrollTo 를
         실행한다 → 미리보기(맨 위)와 착지 화면(스크롤된 위치)이 달라, 슬라이드가 끝나는 프레임에 화면 내용이
         그만큼(실측 300px) 세로로 튀었다(히어로 top 68 → -232).
       · 수정: 메모→홈 미리보기를 열 때 127 의 저장 스크롤 위치(studioMemoReturnState)만큼 스테이지 안쪽을 위로
         translate3d(0,-y,0) 해 둔다 → 드래그 중에도 착지와 똑같은 부분이 보이고, 착지 프레임의 세로 이동 0px.
   - ② ORDER 를 5탭 전체로 확장: ['home','memo','music','backup','trash']
       · trash = 하단 '내보내기/휴지통' 화면(127 trash 액션과 같은 #backupTrash 섹션의 #trash 패널).
         백업(내보내기 · #export 패널)과 휴지통(#trash 패널)은 같은 섹션(#backupTrash)의 두 패널이라
         이 둘 사이 스와이프는 섹션을 통째로 옮기지 않고, 스테이지 안에서 상단 .backupTrashNav 는 제자리에 두고
         두 패널(#export ↔ #trash)만 실제 DOM 그대로 좌우로 맞바꿔 슬라이드한다(복제 없음 · 패널 내부 고정 요소는
         computeSlideParts 로 자기 자신에만 transform). 드래그 중에는 상단 백업/휴지통 버튼 active 도 들어오는
         화면에 맞춰 미리 바뀌고, 취소하면 원래대로 돌아간다.
       · 백업에서 왼쪽 스와이프 → 휴지통, 휴지통에서 오른쪽 스와이프 → 백업. 휴지통에서 왼쪽 스와이프는 양 끝
         고무줄 저항(dx*0.16 · 최대 ±28px).
       · 휴지통 안에서 선택모드(bulkSelecting) · 팝업/모달(337) · 삭제 확인 창 · 가로 스크롤 · 입력칸 등에서는
         기존과 같이 스와이프 비활성.
   - 드래그 방향은 락 순간에 고정한다(중간에 반대로 꺾어도 반대쪽 탭이 끌려오지 않고 0에서 멈춤) → 모드(섹션/패널)
     전환이 드래그 도중 흔들리지 않는다.
   - v3.8.3 127 보강: 스테이지 안(임시로 hidden 이 풀린 인접 화면)은 visible/active 판정에서 제외하고,
     하단 active 표시를 홈·메모·음악·백업·내보내기/휴지통 5개 모두 현재 화면에 맞게 칠한다.
   ===== v3.8.2 (339 script): 프로젝트 내부 하단 메뉴 실시간 2D 뷰페이저 스와이프 =====
   - 사용자 제보/요청(v3.8.1 실기기 캡처): 프로젝트 화면에서 옆으로 스와이프하면 반대쪽 화면이 들어오지 않고
     까만 빈 공간만 보였고, 메모·다른 하단 메뉴로 넘어가지 않았다.
       "내가 말을 잘못한게, 생각해보니 프로젝트 내부 하단 메뉴는 메인 메뉴랑 달랐었네...ㅋ
        프로젝트 내부에서도 하단 메뉴를 스와이프 할 수 있게해줘"
       "개요에서 스와이프하면 메뉴로, 작업공간에서 스와이프해도 메뉴로!"
   - v3.8.1 의 338(개요 ↔ 작업 공간 상단 탭 스와이프)은 완전히 끄고(338 은 비활성 스텁),
     프로젝트 컨텍스트의 **하단 메뉴** 를 순서대로 스와이프한다:
        ORDER(v3.8.2 당시) = ['home', 'memo', 'music', 'backup']  → v3.8.3 에서 'trash' 를 더해 5개 전체
        · home   = 프로젝트 안 하단 '홈' 화면(허브 착지: 개요 / 작업 공간 어느 상단 탭이든)
        · memo   = 하단 '메모' (독립 메모 화면, 프로젝트 컨텍스트 유지)
        · music  = 하단 '음악' (프로젝트 색 컨텍스트 유지)
        · backup = 하단 '백업' (내보내기 화면 · studioProjectBackupOnly)
        · trash  = 하단 '내보내기/휴지통' (v3.8.3 추가 · #backupTrash 의 #trash 패널)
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
   - 인라인 transform/transition/will-change/z-index 는 끝나면 100% 원래 값으로 되돌리고 스테이지는 제거한다.
   ===== v4.4.1 (339 script 확장): 프로젝트 스와이프도 앱 전환·화면 꺼짐으로 touchend 가 누락돼도 즉시 회복 =====
   - 336 과 같은 resetSwipeState() — 드래그·애니메이션·#csProjNavStage·패널 복제 스타일(livePane)·인라인 스타일·body 클래스를
     한 번에 원상복구하고 고아 스테이지를 회수한다. window blur/focus/pageshow · document visibilitychange · touchcancel(capture) 에서 호출.
   - touchstart 스테일 가드(1200ms) · csOverlayDismiss.anyOpen() 포함 · 닫힌 사전/보관함의 잔여 body 클래스 자동 정리 ·
     확정 전환 마무리(btn.click)에서 예외가 나도 인라인 스타일·스테이지는 반드시 정리. */
(function(){
'use strict';
if(window.csProjectNavSwipe) return;

const ORDER=['home','memo','music','backup','trash'];
const VP={FLIP_RATIO:0.23, FLICK_V:0.35, FLICK_DX:60, DURATION:240, EASE:'cubic-bezier(.22,.61,.36,1)', BACK_MS:200};
const DRAG_START=10, DRAG_RATIO=1.3, EDGE=18, MIN_DX=60, RATIO=1.4, EDGE_RESIST=0.16, EDGE_MAX=28;
const INLINE_KEYS=['transform','opacity','transition','willChange','zIndex','pointerEvents'];
const STALE_MS=1200; /* v4.4.1: 이보다 오래 남은 제스처/애니메이션 플래그는 강제 초기화 */

let start=null, pager=null, activeFinish=null, lastEnd=null, lastEnter=null, guardBypass=0;
let activeAt=0;      /* v4.4.1: 진행 중 전환/정착 애니메이션 시작 시각 */
let liveRecs=null;   /* v4.4.1: 화면에 인라인 스타일이 걸려 있는 마지막 기록 */
let livePane=null;   /* v4.4.1: 백업↔휴지통 패널 페이저가 바꿔 둔 스타일 기록(강제 복구용) */
let lastReset=null;  /* v4.4.1 진단용 */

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
    'blogProjectActive','studioCalendarActive','csBgDictActive','csIdeaVaultActive'].some(function(c){ return cl.contains(c); });
}
/* v4.4.1: 사전·도구함·보관함 오버레이를 닫았는데 body 클래스만 남아 스와이프를 막는 경우를 자동 정리 */
function sanitizeOpenGuards(){
  try{
    const cl=document.body.classList;
    const guards=[['studioToolboxActive','studioToolbox'],['studioFantasyActive','studioFantasyDict'],
      ['studioNameGenActive','studioNameGen'],['studioBreakroomActive','studioBreakroom'],
      ['csBgDictActive','csBgDictLayer'],['csIdeaVaultActive','csIdeaVaultLayer']];
    for(let i=0;i<guards.length;i++){
      if(!cl.contains(guards[i][0])) continue;
      const el=byId(guards[i][1]);
      if(!el||el.classList.contains('hidden')) cl.remove(guards[i][0]);
    }
  }catch(_){ }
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

/* ---------- v3.8.3: 백업 ↔ 휴지통 = 같은 #backupTrash 섹션의 두 패널 ---------- */
function isPanePair(a,b){ return (a==='backup'&&b==='trash')||(a==='trash'&&b==='backup'); }
function paneState(){
  const exp=byId('export'), trash=byId('trash'), eb=byId('backupTrashExportBtn'), tb=byId('backupTrashTrashBtn');
  return { expHidden:!!(exp&&exp.classList.contains('hidden')), trashHidden:!!(trash&&trash.classList.contains('hidden')),
    expActive:!!(eb&&eb.classList.contains('active')), trashActive:!!(tb&&tb.classList.contains('active')) };
}
function applyPaneState(st){
  if(!st) return;
  const exp=byId('export'), trash=byId('trash'), eb=byId('backupTrashExportBtn'), tb=byId('backupTrashTrashBtn');
  if(exp) exp.classList.toggle('hidden',!!st.expHidden);
  if(trash) trash.classList.toggle('hidden',!!st.trashHidden);
  if(eb) eb.classList.toggle('active',!!st.expActive);
  if(tb) tb.classList.toggle('active',!!st.trashActive);
}
const PANE_PROPS=['position','top','left','right','margin-top'];
function saveProps(el, props){ const out={}; if(!el||!el.style) return out; for(let i=0;i<props.length;i++){ const p=props[i]; out[p]={v:el.style.getPropertyValue(p)||'', pri:el.style.getPropertyPriority(p)||''}; } return out; }
function restoreProps(el, saved){ if(!el||!el.style||!saved) return; Object.keys(saved).forEach(function(p){ const s=saved[p]; if(s&&s.v) el.style.setProperty(p,s.v,s.pri||''); else el.style.removeProperty(p); }); }

/* ---------- 지금 스와이프가 가능한 프로젝트 하단 메뉴 탭은 무엇인가 ---------- */
function currentTab(){
  try{
    if(typeof currentProjectId==='undefined'||!currentProjectId) return null;
    sanitizeOpenGuards();
    if(modalOrOverlayOpen()||blockedBody()) return null;
    if(pager&&pager.incoming&&pager.incoming.kind==='pane'&&pager.incoming.curTab&&pager.incoming.curTab!==pager.incoming.tab) return pager.incoming.curTab;
    const nav=byId('studioBottomNav');
    if(!nav||nav.getAttribute('data-project-context')!=='yes') return null;
    const backup=byId('backupTrash');
    if(vis(backup)&&!inStage(backup)){
      const trash=byId('trash'), exp=byId('export');
      const mgr=byId('creativeThreadManager'), snsTrash=byId('snsChatTrashPanel');
      if(mgr&&!mgr.classList.contains('hidden')) return null;
      if(snsTrash&&!snsTrash.classList.contains('hidden')) return null;
      if(trash&&!trash.classList.contains('hidden')){
        /* v3.8.3: 휴지통 패널(내보내기/휴지통 화면). 127 trash 액션은 studioProjectBackupOnly 를 지우므로 그 클래스로 막지 않는다. */
        if(exp&&!exp.classList.contains('hidden')) return null; /* 두 패널이 동시에 보이는 예외 상태 */
        return 'trash';
      }
      if(!document.body.classList.contains('studioProjectBackupOnly')) return null; /* 프로젝트 백업 컨텍스트만 */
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
function cssProp(k){ return k==='willChange'?'will-change':(k==='zIndex'?'z-index':(k==='pointerEvents'?'pointer-events':k)); }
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
  else if(tab==='trash') add('backupTrash');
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
  /* v3.8.3: 음악 → 백업 미리보기는 항상 '백업 / 복원'(#export) 패널로 보여 준다(직전에 휴지통 패널이었더라도). */
  if(tab==='backup'){
    try{ inc.paneBefore=paneState(); applyPaneState({expHidden:false,trashHidden:true,expActive:true,trashActive:false}); }catch(_){ }
  }
  /* v3.8.3: 메모 → 홈 미리보기는 127 returnFromMemo 가 복귀할 스크롤 위치만큼 위로 올려 착지 화면과 똑같이 보이게 한다. */
  if(tab==='home'){
    try{
      const st=window.studioMemoReturnState?window.studioMemoReturnState():null;
      let y=(st&&typeof currentProjectId!=='undefined'&&st.id===currentProjectId)?Math.max(0,Number(st.scrollY)||0):0;
      if(y>0){
        const maxOff=Math.max(0,Math.round(P2.inner.getBoundingClientRect().height)-Math.round(P2.stage.clientHeight));
        y=Math.min(y,maxOff);
        if(y>0){ P2.inner.style.transform='translate3d(0,'+(-y)+'px,0)'; inc.offsetY=y; }
      }
    }catch(_){ }
  }
  /* v4.2.0: 음악 미리보기는 저장된 #musicList 스크롤 위치에서 시작한다(착지 화면과 픽셀 일치 · 들썩임 0px). */
  if(tab==='music'){
    try{
      const api=window.csMusicScrollRestore;
      const y=api&&typeof api.applyPreview==='function'?api.applyPreview():0;
      if(y>0){ inc.musicScrollTop=y; inc.offsetY=y; }
    }catch(_){ }
  }
  P2.incoming=inc;
  return inc;
}

/* v3.8.3: 백업 ↔ 휴지통(같은 #backupTrash 섹션의 두 패널) 실시간 2D 패널 페이저.
   - 섹션 #backupTrash 을 스테이지 안으로 옮기고(상단 .backupTrashNav 는 제자리), 현재 패널과 들어오는 패널을
     같은 top 위치에 겹쳐 둔다(들어오는 패널은 position:absolute · left/right 0).
   - 두 패널의 움직임은 computeSlideParts 로 고른 레이어(+고정 자손은 자기 자신에만)에만 건다. */
function paneEls(pane){
  const out=[]; if(!pane) return out;
  const p=computeSlideParts(pane);
  for(let i=0;i<p.layers.length;i++) out.push({el:p.layers[i], fixed:false});
  for(let i=0;i<p.fixed.length;i++) out.push({el:p.fixed[i], fixed:true});
  return out;
}
function openPaneIncoming(curTab, nextTab, side){
  const P=openStage();
  if(P.incoming&&P.incoming.kind==='pane'&&P.incoming.tab===nextTab) return P.incoming;
  closeIncoming();
  const P2=openStage();
  const wrap=document.querySelector('.wrap');
  if(wrap){
    try{
      const wcs=window.getComputedStyle(wrap);
      P2.inner.style.padding=[wcs.paddingTop,wcs.paddingRight,wcs.paddingBottom,wcs.paddingLeft].join(' ');
    }catch(_){ }
  }
  const sec=byId('backupTrash'), exp=byId('export'), trash=byId('trash');
  const curPane=curTab==='trash'?trash:exp;
  const nextPane=nextTab==='trash'?trash:exp;
  if(!sec||!curPane||!nextPane){
    try{ if(P2.stage&&P2.stage.parentNode) P2.stage.parentNode.removeChild(P2.stage); }catch(_){ }
    pager=null; return null;
  }
  const inc={kind:'pane', tab:nextTab, side:side, curTab:curTab, nextTab:nextTab, curPane:curPane, nextPane:nextPane, items:[]};
  inc.items.push({el:sec, parent:sec.parentNode, next:sec.nextSibling, hadHidden:sec.classList.contains('hidden')});
  P2.inner.appendChild(sec);
  if(inc.items[0].hadHidden) sec.classList.remove('hidden');
  inc.paneBefore=paneState();
  inc.secPos=saveProps(sec,PANE_PROPS);
  setImportant(sec,'position','relative');
  inc.nextProps=saveProps(nextPane,PANE_PROPS);
  inc.nextWasHidden=nextPane.classList.contains('hidden');
  /* v3.8.3 세로 들썩임 0px: 착지 상태(대상 패널만 보이는 정적 배치)를 잠깐 만들어 실제 위치를 재 둔다.
     예) #trash 첫 자식 .trashHeader 의 margin-top 은 정적 배치에서는 앞 여백과 합에 접히지만 absolute 에서는 안 접혀
     실측 9px 아래로 그려졌다 → 패널 top 을 착지 시 첫 자식 위치와 같아지도록 보정한다. */
  let relTop=curPane.offsetTop, landFirst=null;
  try{
    applyPaneState({expHidden:nextTab!=='backup',trashHidden:nextTab!=='trash',expActive:nextTab==='backup',trashActive:nextTab==='trash'});
    relTop=nextPane.offsetTop;
    const first=nextPane.firstElementChild;
    landFirst=first?first.getBoundingClientRect().top:null;
  }catch(_){ }
  applyPaneState(inc.paneBefore);
  if(inc.nextWasHidden) nextPane.classList.remove('hidden');
  setImportant(nextPane,'position','absolute');
  setImportant(nextPane,'left','0');
  setImportant(nextPane,'right','0');
  setImportant(nextPane,'top',relTop+'px');
  setImportant(nextPane,'margin-top','0');
  try{ livePane={sec:sec, secPos:inc.secPos, nextPane:nextPane, nextProps:inc.nextProps, nextWasHidden:inc.nextWasHidden, paneBefore:inc.paneBefore}; }catch(_){ }
  inc.landTop=relTop; inc.firstDelta=0;
  if(landFirst!==null){
    try{
      const first=nextPane.firstElementChild;
      const absFirst=first?first.getBoundingClientRect().top:null;
      if(absFirst!==null){ const d=landFirst-absFirst; inc.firstDelta=d; if(Math.abs(d)>0.01) setImportant(nextPane,'top',round2(relTop+d)+'px'); }
    }catch(_){ }
  }
  const eb=byId('backupTrashExportBtn'), tb=byId('backupTrashTrashBtn');
  if(eb) eb.classList.toggle('active',nextTab==='backup');
  if(tb) tb.classList.toggle('active',nextTab==='trash');
  P2.incoming=inc;
  return inc;
}
function setPaneX(s, tx){
  if(!s||s.mode!=='pane') return;
  const W=viewportW();
  const curVal='translate3d('+round2(tx)+'px,0,0)';
  const nextVal='translate3d('+round2(s.dir*W+tx)+'px,0,0)';
  for(let i=0;i<s.curEls.length;i++){ const el=s.curEls[i].el; setImportant(el,'transition','none'); setImportant(el,'transform',curVal); }
  for(let i=0;i<s.nextEls.length;i++){ const el=s.nextEls[i].el; setImportant(el,'transition','none'); setImportant(el,'transform',nextVal); }
}

function closeIncoming(){
  if(!pager) return;
  const inc=pager.incoming;
  pager.incoming=null;
  if(inc){
    if(inc.kind==='pane'){
      try{ restoreProps(inc.items&&inc.items[0]&&inc.items[0].el,inc.secPos); }catch(_){ }
      try{ restoreProps(inc.nextPane,inc.nextProps); }catch(_){ }
      try{ if(inc.nextPane&&inc.nextWasHidden) inc.nextPane.classList.add('hidden'); }catch(_){ }
      if(livePane&&livePane.nextPane===inc.nextPane) livePane=null;
    }
    if(inc.paneBefore){ try{ applyPaneState(inc.paneBefore); }catch(_){ } }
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
  if(s&&s.orig){ restoreInline(s.orig); if(liveRecs===s.orig) liveRecs=null; }
}

/* v4.4.1: 잃어버린 터치·백그라운드 전환·오버레이 잔여 상태에서 프로젝트 스와이프를 100% 초기 상태로 되돌린다. */
function rescueOrphanStage(){
  let stage=null;
  try{ stage=byId('csProjNavStage'); }catch(_){ }
  if(!stage) return false;
  try{
    const inner=stage.querySelector('#csProjNavInner');
    const wrap=document.querySelector('.wrap');
    const ids=['projects','studioStandaloneMemo','music','backupTrash'];
    if(inner&&wrap){
      const kids=[...inner.children];
      for(let i=0;i<kids.length;i++){ if(ids.indexOf(kids[i].id)>=0) wrap.appendChild(kids[i]); }
    }
  }catch(_){ }
  try{ if(stage.parentNode) stage.parentNode.removeChild(stage); }catch(_){ }
  return true;
}
function resetSwipeState(reason){
  let changed=false;
  const s=start; start=null;
  try{
    if(s&&s.locked){ releaseDrag(s); changed=true; }
    else if(s){ changed=true; }
  }catch(_){ try{ if(s&&s.locked) releaseDrag(s); }catch(__){ } }
  try{ if(activeFinish){ cancelActive(); changed=true; } }catch(_){ }
  try{
    if(pager){
      if(pager.incoming) closeIncoming();
      else if(pager.stage&&pager.stage.parentNode) pager.stage.parentNode.removeChild(pager.stage);
      pager=null; changed=true;
    }
  }catch(_){ }
  try{
    if(livePane){
      try{ restoreProps(livePane.sec,livePane.secPos); }catch(_){ }
      try{ restoreProps(livePane.nextPane,livePane.nextProps); }catch(_){ }
      try{ if(livePane.nextPane&&livePane.nextWasHidden) livePane.nextPane.classList.add('hidden'); }catch(_){ }
      try{ if(livePane.paneBefore) applyPaneState(livePane.paneBefore); }catch(_){ }
      livePane=null; changed=true;
    }
  }catch(_){ }
  try{ if(liveRecs){ restoreInline(liveRecs); liveRecs=null; changed=true; } }catch(_){ }
  try{ if(rescueOrphanStage()) changed=true; }catch(_){ }
  try{
    const cl=document.body.classList;
    ['csProjNavDragging','csTabPagerSliding','csTabPagerActive'].forEach(function(c){ if(cl.contains(c)){ cl.remove(c); changed=true; } });
  }catch(_){ }
  activeAt=0;
  sanitizeOpenGuards();
  if(reason) lastReset={reason:reason,at:Date.now(),changed:changed};
  return changed;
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
  if(s.mode==='pane'){
    const curVal='translate3d('+round2(curEnd)+'px,0,0)';
    for(let i=0;i<s.curEls.length;i++){ const el=s.curEls[i].el; setImportant(el,'transition',transition); setImportant(el,'transform',curVal); }
    for(let i=0;i<s.nextEls.length;i++){ const el=s.nextEls[i].el; setImportant(el,'transition',transition); setImportant(el,'transform','translate3d(0px,0,0)'); }
  } else {
    applyCurrentX(s, curEnd, 'anim', transition);
    if(pager&&pager.sheet){
      pager.sheet.style.willChange='transform';
      pager.sheet.style.transition=transition;
      pager.sheet.style.transform='translate3d(0px,0,0)';
    }
  }
  lastEnter={tab:nextTab,dir:side,kind:'swipe',mode:(s.mode==='pane'?'pane':'viewpager'),from:s.tab,ms:dur,at:Date.now()};
  let done=false, timer=null;
  activeAt=Date.now();
  const primary=(s.moveEls&&s.moveEls.length)?s.moveEls[0].el:null;
  function finish(){
    if(done) return; done=true;
    if(timer){ clearTimeout(timer); timer=null; }
    if(primary) primary.removeEventListener('transitionend', onTE);
    if(activeFinish===finish) activeFinish=null;
    try{ closeIncoming(); }catch(_){ }
    try{
      const btn=navButton(nextTab);
      if(btn){
        guardBypass++;
        try{ btn.click(); } finally{ guardBypass--; }
      }
    }catch(_){ }
    try{ restoreInline(s.orig); }catch(_){ }
    if(liveRecs===s.orig) liveRecs=null;
    activeAt=0;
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
  activeAt=Date.now();
  const transition='transform '+VP.BACK_MS+'ms '+VP.EASE;
  const side=s.side||0, W=viewportW();
  if(s.mode==='pane'){
    for(let i=0;i<s.curEls.length;i++){ const el=s.curEls[i].el; setImportant(el,'transition',transition); setImportant(el,'transform','translate3d(0px,0,0)'); }
    if(pager&&pager.incoming){
      const back=(side>0?W:-W);
      for(let i=0;i<s.nextEls.length;i++){ const el=s.nextEls[i].el; setImportant(el,'transition',transition); setImportant(el,'transform','translate3d('+round2(back)+'px,0,0)'); }
    }
  } else {
    applyCurrentX(s, 0, 'anim', transition);
    if(pager&&pager.sheet&&pager.incoming){
      pager.sheet.style.willChange='transform';
      pager.sheet.style.transition=transition;
      pager.sheet.style.transform='translate3d('+(side>0?W:-W)+'px,0,0)';
    }
  }
  let done=false, timer=null;
  const primary=(s.moveEls&&s.moveEls.length)?s.moveEls[0].el:null;
  function finish(){
    if(done) return; done=true;
    if(timer){ clearTimeout(timer); timer=null; }
    if(primary) primary.removeEventListener('transitionend', onTE);
    if(activeFinish===finish) activeFinish=null;
    try{ closeIncoming(); }catch(_){ }
    try{ restoreInline(s.orig); }catch(_){ }
    if(liveRecs===s.orig) liveRecs=null;
    activeAt=0;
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
  try{ btn.click(); } catch(_){ } finally{ guardBypass--; }
  return true;
}

/* ---------- 터치 제스처 ---------- */
function onStart(e){
  /* v4.4.1 스테일 가드: 1200ms 넘게 남은 제스처·애니메이션·스테이지는 강제 초기화하고 새 터치를 정상 수용 */
  const now0=Date.now();
  if(start){
    if(start.locked&&(now0-(start.t||0)>STALE_MS)) resetSwipeState('stale-gesture');
    else if(start.locked) releaseDrag(start);
    start=null;
  }
  if(activeFinish){
    if(activeAt&&now0-activeAt>STALE_MS) resetSwipeState('stale-animation');
    else cancelActive();
  }
  if(pager) resetSwipeState('stale-pager');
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
      start.dir=dx<0?1:-1;             /* v3.8.3: 드래그 방향은 락 순간에 고정 */
      start.mode='section';
      const tiB=start.i+start.dir;
      const nextTab=(tiB>=0&&tiB<ORDER.length)?ORDER[tiB]:null;
      if(nextTab&&isPanePair(tab,nextTab)){
        const inc=openPaneIncoming(tab,nextTab,start.dir);
        if(!inc){ start=null; return; }
        start.mode='pane';
        start.curEls=paneEls(inc.curPane);
        start.nextEls=paneEls(inc.nextPane);
        start.moveEls=start.curEls.concat(start.nextEls);
      } else {
        const parts=tabMoveParts(tab);
        start.moveEls=[];
        for(let i=0;i<parts.layers.length;i++) start.moveEls.push({el:parts.layers[i], fixed:false});
        for(let i=0;i<parts.fixed.length;i++) start.moveEls.push({el:parts.fixed[i], fixed:true});
      }
      if(!start.moveEls.length){
        if(start.mode==='pane'){ try{ closeIncoming(); }catch(_){ } document.body.classList.remove('csTabPagerActive'); }
        start=null; return;
      }
      start.orig=recordInline(start.moveEls.map(function(m){ return m.el; }));
      liveRecs=start.orig;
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
  const side=start.dir;
  const ti=i+side;
  const boundary=ti<0||ti>=ORDER.length;
  let tx;
  if(boundary){
    if(pager&&pager.incoming) closeIncoming();
    start.side=0;
    const raw=(side>0?Math.min(0,dx):Math.max(0,dx));
    tx=Math.max(-EDGE_MAX,Math.min(EDGE_MAX,raw*EDGE_RESIST));
    start.dx=dx; start.tx=tx;
    applyCurrentX(start, tx, 'drag');
    return;
  }
  start.side=side;
  const toward=(side>0?Math.min(0,dx):Math.max(0,dx)); /* 확정 방향과 반대쪽으로 되돌리면 0에서 멈춘다 */
  tx=Math.max(-W,Math.min(W,toward));
  if(start.mode==='pane'){
    setPaneX(start, tx);
  } else {
    if(!pager||!pager.incoming||pager.incoming.tab!==ORDER[ti]) openIncoming(ORDER[ti], side);
    setSheetX(side*W+tx, null);
    applyCurrentX(start, tx, 'drag');
  }
  start.dx=dx; start.tx=tx;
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
  const side=(s.locked&&s.dir)?s.dir:(dx<0?1:-1);
  const dirMatch=!(s.locked&&s.dir)||dx*side<0;
  const dirOk=absDx>absDy*RATIO&&absDx>=MIN_DX;
  const distPass=absDx>=W*VP.FLIP_RATIO;
  const flickPass=absDx>=VP.FLICK_DX&&vel>=VP.FLICK_V;
  const passed=same&&dirMatch&&dirOk&&(distPass||flickPass);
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
/* v4.4.1: touchend/touchcancel 누락(앱 전환·화면 꺼짐·시스템 제스처) 대비 — capture 단계에서 즉시 초기화 */
document.addEventListener('touchcancel',function(){ resetSwipeState('touchcancel'); },{capture:true,passive:true});
function onWindowLifecycle(){ resetSwipeState('lifecycle'); }
window.addEventListener('blur',onWindowLifecycle);
window.addEventListener('focus',onWindowLifecycle);
window.addEventListener('pageshow',onWindowLifecycle);
document.addEventListener('visibilitychange',onWindowLifecycle,true);

window.csProjectNavSwipe={
  ORDER:ORDER.slice(),
  state:currentTab,
  limits:{EDGE:EDGE,MIN_DX:MIN_DX,RATIO:RATIO,DRAG_START:DRAG_START,DRAG_RATIO:DRAG_RATIO,
    EDGE_RESIST:EDGE_RESIST,EDGE_MAX:EDGE_MAX,VP:VP,BACK_MS:VP.BACK_MS,EASE:VP.EASE},
  onStart:onStart,onMove:onMove,onEnd:onEnd,onCancel:onCancel,
  resetSwipeState:resetSwipeState,sanitizeOpenGuards:sanitizeOpenGuards,
  isOverlayOpen:function(){ sanitizeOpenGuards(); return modalOrOverlayOpen()||blockedBody(); },
  get lastReset(){ return lastReset; },
  _staleMs:STALE_MS, _hasLiveRecs:function(){ return !!liveRecs; }, _hasLivePane:function(){ return !!livePane; },
  tabSections:tabSections,tabMoveParts:tabMoveParts,computeSlideParts:computeSlideParts,isFixedPosition:isFixedPosition,
  reducedMotion:reducedMotion,cancelActiveTransition:cancelActive,
  navButton:navButton,isPanePair:isPanePair,paneState:paneState,applyPaneState:applyPaneState,paneEls:paneEls,
  get pager(){ return pager; },
  get pagerIncoming(){ return pager&&pager.incoming?{tab:pager.incoming.tab,side:pager.incoming.side,count:pager.incoming.items.length,kind:(pager.incoming.kind||'section'),curTab:(pager.incoming.curTab||null)}:null; },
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
      musicVis:vis(byId('music')), backupVis:vis(byId('backupTrash')), trashVis:vis(byId('trash')), exportVis:vis(byId('export')),
      body:[...document.body.classList].filter(function(c){ return /cs|studio|blog/.test(c); })
    };
  },
  get _start(){ return start?{tab:start.tab,locked:start.locked,tx:start.tx,side:start.side,dir:start.dir,mode:start.mode}:null; }
};
})();
