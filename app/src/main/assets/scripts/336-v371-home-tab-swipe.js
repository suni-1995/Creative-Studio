// ===== v3.7.1 (336 script): 홈 하단 4탭(홈 ↔ 메모 ↔ 음악 ↔ 더보기) 좌우 스와이프 전환 =====
// ===== v3.7.2 (336 script 확장): 드래그 중 실시간 저항 피드백 + 방향별 슬라이드 전환 =====
// - 사용자 요청: "처음 화면에서 아래 메뉴가 4개 잖아. 홈, 메모, 음악, 더보기 이렇게. 4개.
//   혹시 이동할때 옆으로 슬라이드 해도 넘어갈 수 있게 할 수 있어??"
// - v3.7.2 중간 타협점(사용자 합의): 손가락을 따라 현재 탭 화면만 살짝 밀리다가(중간 탭 감쇠 저항·양 끝 고무줄 저항),
//   손을 떼면 ① 임계치 미달/양 끝 → 부드러운 탄성 복귀 ② 임계치 통과 → 기존 탭 버튼 .click()으로 전환하고
//   새 탭 컨테이너가 반대쪽에서 슬라이드 입장. 하단 탭 버튼을 직접 눌러 이동할 때도 방향별로 가볍게 슬라이드 입장.
// - 홈 메인 4탭 화면(프로젝트 미열림 · 서브뷰/상세/휴지통/휴게실/설정/모달 아님)에서만 동작한다.
// - 왼쪽으로 스와이프(dx<0) → 다음 탭(홈→메모→음악→더보기), 오른쪽(dx>0) → 이전 탭. 양 끝에서는 고무줄 저항 후 복귀.
// - 전환은 하단 탭 버튼의 .click() 으로 기존 switchTo(119) 경로를 그대로 탄다
//   → 활성 표시·스크롤·프로젝트 라우팅·뒤로가기 기록이 100% 일치한다.
// - 안전장치(336 그대로 유지): 모달/선택 오버레이 · 입력칸/슬라이더(input[type=range] 포함) · 가로 스크롤 영역 ·
//   드래그 정렬 · 멀티터치 · 가장자리(Android 뒤로가기 제스처) · 세로 스크롤/짧은/느린 터치는 무시.
// - 인라인 transform/opacity/transition/will-change 는 애니메이션 종료(transitionend + setTimeout 안전 폴백) 후
//   100% 원래 값대로 되돌린다(position:fixed 자식·스크롤 영구 손상 방지). 연속 스와이프/연타 땐 이전 타이머를 취소한다.
// ===== v3.7.3 (336 script 확장): 슬라이드 시 메모 작성 바 · 음악 미니 플레이어 위아래 들썩임/깜박임 수정 =====
// - 증상(사용자 제보): 홈 4탭을 슬라이드(드래그·입장)로 옮기면 메모 하단 입력창과 음악 하단 미니 플레이어가
//   위아래로 한두 번 들썩이거나 깜박였다.
// - 원인: transform · will-change 가 걸린 조상은 position:fixed 자손의 containing block 이 된다(CSS 규격).
//   v3.7.2 는 탭 컨테이너(#studioStandaloneMemo · #music …) 자체에 translateX/will-change 를 걸었는데,
//   그 안의 position:fixed 하단 바(.standaloneMemoComposer · #musicPlayerCard · .musicSelectionDock)가
//   뷰포트가 아닌 컨테이너 기준으로 옮겨졌다가, 인라인 스타일을 지우는 순간 뷰포트 기준으로 스냅되며 들썩였다.
// - 수정: 슬라이드 대상(tabContainers)은 "고정 자손이 없는 최대 블록 레이어"(slideLayers)만 고른다.
//   고정 자손을 품은 컨테이너(메모·음악)는 고정 요소만 빼고 나머지 흐름 블록(메모: 헤더+목록,
//   음악: 헤더·목록 도구·목록)을 같은 값으로 함께 움직이고, 고정 하단 바는 transform 이 닿지 않는
//   제자리(뷰포트 고정)에 그대로 둔다. 고정 자손이 없는 탭(홈 #studioHome+#projects · 더보기 #studioMore)은
//   이전과 100% 같게 컨테이너 자체를 움직인다. 저항·입장 애니메이션 수치와 안전장치는 모두 그대로다.
// ===== v3.8.0 (336 script 확장): 홈 4탭 실시간 2D 뷰페이저(옆 탭이 손가락을 따라 진짜로 들어온다) =====
// - 사용자 요청: "손가락으로 홈에서 스와이프하면, 그 지점에 따라 다음 메모장 내용이 보여서 자연스럽게 넘어가는"
//   카톡/인스타 탭 전환 스타일.
// - 드래그 중(touchmove): 현재 탭 본문은 손가락 이동량 dx 와 정확히 1:1(translate3d(dx,0,0))로 움직이고,
//   동시에 이동 방향의 인접 탭(홈→메모→음악→더보기 / 역방향)의 실제 DOM 내용이 화면 오른쪽(100%+dx) 또는
//   왼쪽(-100%+dx)에서 함께 들어온다. 복제(cloneNode)하지 않고 실제 섹션을 임시 고정 스테이지
//   (#csTabPagerStage > #csTabPagerSheet > #csTabPagerInner)로 옮겨 보여 주고, 드래그가 끝나면 원래 자리로
//   100% 되돌린다. 드래그 중인 인접 탭은 pointer-events:none · inert 로 클릭/포커스/입력 불가.
//   양 끝(홈에서 오른쪽 · 더보기에서 왼쪽)은 v3.7.2 와 같은 고무줄 저항(dx*0.16, 최대 ±28px).
// - 손을 뗐을 때(touchend): 거리 >= 화면폭 23% 또는 플릭(>=60px && 속도 >= 0.35px/ms) 이면 확정 전환 —
//   현재 탭은 ±100%로 마저 나가고 인접 탭은 0px로 안착(240ms cubic-bezier(.22,.61,.36,1)).
//   못 넘으면 둘 다 원점으로 200ms 탄성 복귀. 애니메이션이 끝나면(transitionend + 타이머 폴백) 인접 탭을
//   원래 숨김 상태·원래 위치로 되돌리고 현재 탭 인라인을 지운 뒤, 기존 하단 탭 버튼 .click()(switchTo 119)으로
//   실제 탭 전환을 실행 → 활성 표시·스크롤·라우팅·뒤로가기 기록이 100% 기존과 같다.
// - v3.7.3 고정 바 원칙(세로 들썩임 0px) 유지: 현재 탭의 고정 하단 바(.standaloneMemoComposer ·
//   #musicPlayerCard)는 조상이 아니라 "자기 자신에만" translate3d(dx,0,0)을 걸어 본문과 같은 가로 속도로
//   나란히 미끄러진다(containing block 은 뷰포트 그대로 → Y좌표 변화 0px). 인접 탭은 고정 스테이지
//   시트(뷰포트 전체 크기 · transform) 안에서 자기 고정 바가 시트 기준으로 같은 자리에 표시된다.
//   하단 내비게이션(#studioBottomNav)은 body.csTabPagerActive 에서 z-index 400 으로 항상 위에 고정된다.
// - 하단 탭 버튼 직접 클릭은 v3.7.2 의 방향별 입장 애니메이션(28px/0.4/200ms · enterTab) 그대로 유지.
// - prefers-reduced-motion:reduce → 드래그 피드백·뷰페이저 애니메이션 없이 즉시 전환(기존과 동일).
// ===== v4.4.1 (336 script 확장): 스와이프 먹통 복구 — 앱 전환/화면 꺼짐으로 touchend 가 누락돼도 즉시 회복 =====
// - 사용자 제보: "하나는 사전 오래보고 나오니 스와이프 자체가 안먹었고, 하나는 다른앱 보다가 넘어가니 안됬어"
// - 원인: Android WebView 는 다른 앱으로 전환·화면 꺼짐·시스템 제스처 중 touchend/touchcancel 이 오지 않으면
//   start(locked)·activeFinish·pager 스테이지·csTabDragging/csTabPagerActive·인라인 transform 이 그대로 남는다.
//   특히 오버레이(사전 등)를 닫은 직후 남은 body 클래스가 currentTab() 을 null 로 만들어 스와이프를 통째로 막을 수 있었다.
// - 수정: ① resetSwipeState() — 드래그·애니메이션·스테이지·인라인 스타일·body 클래스를 한 번에 원상복구하고 고아 스테이지도 회수
//   ② window blur/focus/pageshow · document visibilitychange · touchcancel(capture) 에서 resetSwipeState()
//   ③ touchstart 스테일 가드 — 1200ms 넘게 남은 제스처/애니메이션 플래그는 강제 초기화하고 새 터치를 정상 수용
//   ④ 오버레이 가드 보강 — csOverlayDismiss.anyOpen() 포함, 닫힌 사전/보관함의 잔여 body 클래스 자동 정리(sanitizeOpenGuards)
//   ⑤ 확정 전환 마무리(btn.click)에서 예외가 나도 인라인 스타일·스테이지는 반드시 정리(try/catch)
(function(){
'use strict';
if(window.csHomeTabSwipe) return;

const ORDER=['home','memo','music','more'];
const EDGE=18, MIN_DX=60, RATIO=1.4, MAX_MS=800;
/* v3.7.2 드래그 저항·슬라이드 상수 (SLIDE.swipe 는 v3.7.2 기록용 · v3.8.0 스와이프는 실시간 뷰페이저가 담당) */
const DRAG_START=10, DRAG_RATIO=1.3;
const FOLLOW=0.45, FOLLOW_MAX=90, EDGE_RESIST=0.16, EDGE_MAX=28;
const BACK_MS=200;
const EASE='cubic-bezier(.22,.61,.36,1)';
const SLIDE={
  swipe:{dist:38, opacity:0.25, ms:230},
  button:{dist:28, opacity:0.4, ms:200}
};
/* v3.8.0 실시간 2D 뷰페이저 상수 */
const VP={FLIP_RATIO:0.23, FLICK_V:0.35, FLICK_DX:60, DURATION:240, EASE:EASE, MIN_DX:MIN_DX, RATIO:RATIO};
const INLINE_KEYS=['transform','opacity','transition','willChange','zIndex','pointerEvents'];
const STALE_MS=1200; // v4.4.1: 이보다 오래 남은 제스처/애니메이션 플래그는 강제 초기화

let start=null;
let activeAt=0;      // v4.4.1: 진행 중 전환/정착 애니메이션 시작 시각
let liveRecs=null;   // v4.4.1: 화면에 인라인 스타일이 걸려 있는 마지막 기록(강제 복구용)
let lastReset=null;  // v4.4.1 진단용: 마지막 resetSwipeState 정보
let suppressClickAnim=false;
let suppressUntil=0; // 서브뷰/프로젝트에서 나오며 앱이 곧바로 다시 누르는 nav 클릭까지 애니메이션 생략
let activeFinish=null;
let lastEnter=null; // 진단용: 마지막 슬라이드 입장 정보(탭·방향·종류·수치)
let lastEnd=null;   // 진단용: 마지막 터치 종료 판정 정보
let pager=null;     // v3.8.0 드래그 중 임시 스테이지 {stage,sheet,inner,incoming}

function visible(el){return !!el&&!el.classList.contains('hidden');}
/* v3.8.0: 드래그 중 인접 탭은 임시 스테이지 안에서 hidden 이 풀려 있으므로 '현재 탭' 판정에서 뺀다 */
function inPagerStage(el){return !!(pager&&pager.stage&&pager.stage.contains(el));}
function visibleTab(el){return visible(el)&&!inPagerStage(el);}

function modalOrOverlayOpen(){
  const m=document.getElementById('modal');
  if(m&&!m.classList.contains('hidden')) return true;
  try{ if(window.csOverlayDismiss&&typeof window.csOverlayDismiss.anyOpen==='function'&&window.csOverlayDismiss.anyOpen()) return true; }catch(_){}
  try{ if(document.querySelector('.appSelectOverlay')) return true; }catch(_){}
  return false;
}

function blockedBody(){
  const cl=document.body.classList;
  return ['bulkSelecting','studioBreakroomActive','studioToolboxActive','studioFantasyActive',
    'studioNameGenActive','csViewerOpen','snsKeyboardActive','studioProjectTrashOpen',
    'studioProjectMusicContext','studioProjectBackupOnly','csBgDictActive','csIdeaVaultActive'].some(function(c){return cl.contains(c)});
}

/* v4.4.1: 사전·도구함·보관함 오버레이를 닫았는데 body 클래스만 남아 스와이프를 막는 경우를 자동 정리한다.
   (클래스가 있고 그 레이어가 DOM 에 없거나 hidden 이면 = 이미 닫힌 잔여 클래스) */
function sanitizeOpenGuards(){
  try{
    const cl=document.body.classList;
    const guards=[['studioToolboxActive','studioToolbox'],['studioFantasyActive','studioFantasyDict'],
      ['studioNameGenActive','studioNameGen'],['studioBreakroomActive','studioBreakroom'],
      ['csBgDictActive','csBgDictLayer'],['csIdeaVaultActive','csIdeaVaultLayer']];
    for(let i=0;i<guards.length;i++){
      if(!cl.contains(guards[i][0])) continue;
      const el=document.getElementById(guards[i][1]);
      if(!el||el.classList.contains('hidden')) cl.remove(guards[i][0]);
    }
  }catch(_){}
}

function currentTab(){
  sanitizeOpenGuards();
  if(modalOrOverlayOpen()||blockedBody()) return null;
  if(typeof currentProjectId!=='undefined'&&currentProjectId) return null;
  const pv=document.getElementById('projectView');
  if(pv&&!pv.classList.contains('hidden')&&!inPagerStage(pv)) return null;
  if(visibleTab(document.getElementById('backupTrash'))) return null; // 백업·휴지통 서브뷰
  if(visibleTab(document.getElementById('studioHome'))) return 'home';
  const memo=document.getElementById('studioStandaloneMemo');
  if(visibleTab(memo)){
    if(memo.classList.contains('studioCalendarActive')) return null; // 일기 캘린더·가계부 서브뷰
    return 'memo';
  }
  const music=document.getElementById('music');
  if(visibleTab(music)){
    try{ if(music.querySelector('.musicPage.musicSelectionOpen')) return null; }catch(_){}
    return 'music';
  }
  if(visibleTab(document.getElementById('studioMore'))) return 'more';
  return null;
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

function viewportWidth(){
  return window.innerWidth||document.documentElement.clientWidth||360;
}
function round2(n){ return Math.round(n*100)/100; }

/* v3.7.3: transform/will-change 가 걸린 조상은 position:fixed 자손의 containing block 이 된다.
   그래서 "고정 하단 바를 품지 않은" 블록만 움직이도록 슬라이드 레이어를 고른다. */
function isFixedPosition(el){
  if(!el||el.nodeType!==1) return false;
  try{ const cs=window.getComputedStyle(el); return !!cs&&cs.position==='fixed'; }catch(_){ return false; }
}
/* v3.8.0: 슬라이드 레이어와 고정 하단 바를 한 번의 순회로 함께 구한다.
   - layers: 고정 자손이 없는 최대 블록들(움직여도 안전한 흐름 레이어)
   - fixed : 그 과정에서 제외된 position:fixed 하단 바들(자기 자신에만 translate3d(dx,0,0)을 건다) */
function computeSlideParts(root){
  const fixed=[];
  if(isFixedPosition(root)){ fixed.push(root); return {layers:[], fixed:fixed}; }
  function analyze(el){
    let hasFixed=false; const layers=[];
    const kids=el.children||[];
    for(let i=0;i<kids.length;i++){
      const c=kids[i];
      if(c.nodeType!==1) continue;
      if(c.classList&&c.classList.contains('hidden')) continue; // 숨긴 하위 뷰(예: 메모 달력)는 건드리지 않는다
      if(isFixedPosition(c)){ fixed.push(c); hasFixed=true; continue; } // 고정 하단 바: 레이어에서 빼고 따로 모은다
      const r=analyze(c);
      if(r.hasFixed){ hasFixed=true; for(let j=0;j<r.layers.length;j++) layers.push(r.layers[j]); }
      else layers.push(c); // 이 서브트리에는 고정 자손이 없다 → 통째로 한 레이어
    }
    return {hasFixed:hasFixed, layers:layers};
  }
  const res=analyze(root);
  return {layers:res.hasFixed?res.layers:[root], fixed:fixed};
}
function computeSlideLayers(root){
  return computeSlideParts(root).layers;
}
const layersCache=(typeof WeakMap==='function')?new WeakMap():null;
const partsCache=(typeof WeakMap==='function')?new WeakMap():null;
function layersSignature(root){
  let sig=String(root.getElementsByTagName?root.getElementsByTagName('*').length:root.children.length);
  const kids=root.children||[];
  for(let i=0;i<kids.length;i++) sig+='|'+(kids[i].classList&&kids[i].classList.contains('hidden')?'h':'v');
  return sig;
}
function slideParts(root){
  if(!root||root.nodeType!==1) return {layers:[], fixed:[]};
  const sig=layersSignature(root);
  try{ const hit=partsCache&&partsCache.get(root); if(hit&&hit.sig===sig) return {layers:hit.layers.slice(), fixed:hit.fixed.slice()}; }catch(_){}
  const parts=computeSlideParts(root);
  try{ if(partsCache) partsCache.set(root,{sig:sig,layers:parts.layers.slice(),fixed:parts.fixed.slice()}); }catch(_){}
  return parts;
}
function slideLayers(root){
  if(!root||root.nodeType!==1) return [];
  const sig=layersSignature(root);
  try{ const hit=layersCache&&layersCache.get(root); if(hit&&hit.sig===sig) return hit.layers.slice(); }catch(_){}
  const layers=computeSlideLayers(root);
  try{ if(layersCache) layersCache.set(root,{sig:sig,layers:layers.slice()}); }catch(_){}
  return layers;
}

/* v3.8.0: 탭을 구성하는 실제 섹션 목록(홈은 #studioHome + #projects 두 섹션) */
function tabSections(tab){
  const out=[];
  const add=function(id){ const el=document.getElementById(id); if(el) out.push(el); };
  if(tab==='home'){ add('studioHome'); add('projects'); }
  else if(tab==='memo') add('studioStandaloneMemo');
  else if(tab==='music') add('music');
  else if(tab==='more') add('studioMore');
  return out;
}

/* v3.7.3: 홈 4탭 중 현재/대상 탭에서 움직일 슬라이드 레이어만 골라 돌려준다.
   (하단 고정 내비 #studioBottomNav · 플로팅 + 버튼 · 상단 헤더는 body 직계라 절대 움직이지 않는다)
   홈 탭은 #studioHome + #projects(프로젝트 목록 홈) 두 섹션이 함께 보이므로 둘 다 같은 값으로 움직인다.
   메모 탭은 고정 작성 바(.standaloneMemoComposer)를 빼고 헤더+목록만, 음악 탭은 고정 미니 플레이어
   (#musicPlayerCard · .musicSelectionDock)를 빼고 헤더·목록만 움직인다(고정 바 Y좌표 흔들림 0). */
function tabContainers(tab){
  const list=[];
  const add=function(id){
    const el=document.getElementById(id);
    if(!el||el.classList.contains('hidden')) return;
    const layers=slideLayers(el);
    for(let i=0;i<layers.length;i++) list.push(layers[i]);
  };
  if(tab==='home'){ add('studioHome'); add('projects'); }
  else if(tab==='memo') add('studioStandaloneMemo');
  else if(tab==='music') add('music');
  else if(tab==='more') add('studioMore');
  return list;
}

/* v3.8.0: 현재 탭에서 함께 움직일 요소 = 흐름 레이어(layers) + 고정 하단 바(fixed) */
function tabMoveParts(tab){
  const parts={layers:[], fixed:[]};
  const secs=tabSections(tab);
  for(let i=0;i<secs.length;i++){
    const sec=secs[i];
    if(sec.classList.contains('hidden')) continue;
    const p=slideParts(sec);
    for(let j=0;j<p.layers.length;j++) parts.layers.push(p.layers[j]);
    for(let j=0;j<p.fixed.length;j++) parts.fixed.push(p.fixed[j]);
  }
  return parts;
}

function reducedMotion(){
  try{ return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(_){ return false; }
}

/* ---------- 인라인 스타일 기록/복원(important 우선순위까지 그대로) ---------- */
function cssProp(k){ return k==='willChange'?'will-change':(k==='zIndex'?'z-index':(k==='pointerEvents'?'pointer-events':k)); }
function recordInline(containers){
  return containers.map(function(el){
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

/* ---------- 진행 중 전환 추적(연속 스와이프/연타 시 이전 타이머·리스너·클래스 정리) ---------- */
function cancelActiveTransition(){
  if(activeFinish){ const f=activeFinish; activeFinish=null; try{ f(); }catch(_){ } }
}
function beginTransition(recs, primary, ms){
  let done=false, timer=null;
  liveRecs=recs;
  activeAt=Date.now();
  function finish(){
    if(done) return; done=true;
    if(timer){ clearTimeout(timer); timer=null; }
    if(primary) primary.removeEventListener('transitionend', onTE);
    restoreInline(recs);
    if(liveRecs===recs) liveRecs=null;
    document.body.classList.remove('csTabSliding');
    activeAt=0;
    if(activeFinish===finish) activeFinish=null;
  }
  function onTE(e){
    if(!e||e.target!==primary) return;
    if(e.propertyName&&e.propertyName!=='transform') return;
    finish();
  }
  if(primary) primary.addEventListener('transitionend', onTE);
  timer=setTimeout(finish, ms+60);
  document.body.classList.add('csTabSliding');
  activeFinish=finish;
}

/* ---------- 방향별 슬라이드 입장 (하단 탭 버튼 직접 클릭: 28px/0.4/200ms · v3.7.2 그대로) ---------- */
function enterTab(tab, dir, kind){
  cancelActiveTransition();
  document.body.classList.remove('csTabDragging');
  if(reducedMotion()) return; // 모션 최소화: 애니메이션 없이 즉시 전환
  const containers=tabContainers(tab);
  if(!containers.length) return;
  const cfg=SLIDE[kind]||SLIDE.button;
  const sign=(dir>0?1:-1);
  const dx=sign*cfg.dist;
  lastEnter={tab:tab,dir:sign,kind:kind,dist:cfg.dist,opacity:cfg.opacity,ms:cfg.ms,at:Date.now()};
  const recs=recordInline(containers);
  for(let i=0;i<containers.length;i++){
    const el=containers[i];
    el.style.transition='none';
    el.style.willChange='transform, opacity';
    el.style.transform='translateX('+dx+'px)';
    el.style.opacity=String(cfg.opacity);
  }
  // 강제 리플로우: 시작 위치를 먼저 반영한 뒤 전환을 건다
  try{ void containers[0].offsetWidth; }catch(_){}
  for(let i=0;i<containers.length;i++){
    const el=containers[i];
    el.style.transition='transform '+cfg.ms+'ms '+EASE+', opacity '+cfg.ms+'ms ease';
    el.style.transform='translateX(0px)';
    el.style.opacity='1';
  }
  beginTransition(recs, containers[0], cfg.ms);
}

/* ===================================================================== *
 *  v3.8.0 실시간 2D 뷰페이저
 * ===================================================================== */

/* 드래그 중 인접 탭의 실제 DOM 섹션을 담아 두는 임시 고정 스테이지.
   시트(#csTabPagerSheet)가 뷰포트 전체 크기여서 그 안의 고정 하단 바도 시트 기준 = 뷰포트와 같은 자리다. */
function openStage(){
  if(pager&&pager.stage&&pager.stage.parentNode) return pager;
  const stage=document.createElement('div');
  stage.id='csTabPagerStage'; stage.className='csTabPagerStage'; stage.setAttribute('aria-hidden','true');
  try{ stage.setAttribute('inert',''); }catch(_){}
  stage.style.cssText='position:fixed;left:0;top:0;right:0;bottom:0;z-index:250;overflow:hidden;pointer-events:none;';
  const sheet=document.createElement('div');
  sheet.id='csTabPagerSheet'; sheet.className='csTabPagerSheet';
  sheet.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;pointer-events:none;will-change:transform;';
  try{
    const bcs=window.getComputedStyle(document.body);
    if(bcs){
      if(bcs.backgroundColor) sheet.style.backgroundColor=bcs.backgroundColor;
      if(bcs.backgroundImage&&bcs.backgroundImage!=='none') sheet.style.backgroundImage=bcs.backgroundImage;
    }
  }catch(_){}
  const inner=document.createElement('div');
  inner.id='csTabPagerInner'; inner.className='csTabPagerInner';
  inner.style.cssText='width:100%;max-width:1100px;margin:0 auto;box-sizing:border-box;';
  sheet.appendChild(inner); stage.appendChild(sheet); document.body.appendChild(stage);
  pager={stage:stage, sheet:sheet, inner:inner, incoming:null};
  return pager;
}

/* 인접 탭을 스테이지로 옮겨 실제 내용을 보여 준다(복제 없음 · 원래 부모/다음 형제/숨김 여부 기록). */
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
    }catch(_){}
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
  /* v4.2.0: 음악 미리보기는 저장된 #musicList 스크롤 위치에서 시작한다(착지 화면과 픽셀 일치 · 들썩임 0px).
     #music 을 스테이지로 옮기는 순간 scrollTop 이 0 이 되므로 옮긴 직후 곧바로 저장 위치로 되돌린다. */
  if(tab==='music'){
    try{
      const api=window.csMusicScrollRestore;
      const y=api&&typeof api.applyPreview==='function'?api.applyPreview():0;
      if(y>0){ inc.musicScrollTop=y; inc.offsetY=y; }
    }catch(_){}
  }
  P2.incoming=inc;
  return inc;
}

/* 스테이지의 인접 탭을 원래 자리·원래 숨김 상태로 100% 되돌리고 스테이지를 치운다. */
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
  try{ if(pager.stage&&pager.stage.parentNode) pager.stage.parentNode.removeChild(pager.stage); }catch(_){}
  pager=null;
}

function setSheetX(px, transition){
  if(!pager||!pager.sheet) return;
  const st=pager.sheet.style;
  if(transition){ st.transition=transition; st.transform='translate3d('+round2(px)+'px,0,0)'; }
  else { st.transition='none'; st.willChange='transform'; st.transform='translate3d('+round2(px)+'px,0,0)'; }
}

/* 현재 탭의 레이어 + 고정 하단 바 전부를 같은 tx 로 가로 이동(자기 자신에만 transform) */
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
  document.body.classList.remove('csTabDragging');
  closeIncoming();
  document.body.classList.remove('csTabPagerActive');
  if(s&&s.orig){ restoreInline(s.orig); if(liveRecs===s.orig) liveRecs=null; }
}

/* v4.4.1: 잃어버린 터치·백그라운드 전환·오버레이 잔여 상태에서 스와이프를 100% 초기 상태로 되돌린다. */
function rescueOrphanStage(){
  let stage=null;
  try{ stage=document.getElementById('csTabPagerStage'); }catch(_){ }
  if(!stage) return false;
  try{
    const inner=stage.querySelector('#csTabPagerInner');
    const wrap=document.querySelector('.wrap');
    const ids=['studioHome','projects','studioStandaloneMemo','music','studioMore'];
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
  try{ if(activeFinish){ cancelActiveTransition(); changed=true; } }catch(_){ }
  try{
    if(pager){
      if(pager.incoming) closeIncoming();
      else if(pager.stage&&pager.stage.parentNode) pager.stage.parentNode.removeChild(pager.stage);
      pager=null; changed=true;
    }
  }catch(_){ }
  try{ if(liveRecs){ restoreInline(liveRecs); liveRecs=null; changed=true; } }catch(_){ }
  try{ if(rescueOrphanStage()) changed=true; }catch(_){ }
  try{
    const cl=document.body.classList;
    ['csTabDragging','csTabSliding','csTabPagerActive'].forEach(function(c){ if(cl.contains(c)){ cl.remove(c); changed=true; } });
  }catch(_){ }
  suppressClickAnim=false;
  activeAt=0;
  sanitizeOpenGuards();
  if(reason) lastReset={reason:reason,at:Date.now(),changed:changed};
  return changed;
}

/* 스와이프 확정: 현재 탭 → ±100%, 인접 탭 → 0 (240ms). 끝나면 원래 상태로 되돌리고 btn.click()(switchTo). */
function completeViewpager(s, nextTab, side, dx, W){
  document.body.classList.remove('csTabDragging');
  document.body.classList.add('csTabSliding');
  const dur=VP.DURATION;
  const transition='transform '+dur+'ms '+VP.EASE;
  const curEnd=(side>0?-W:W);
  applyCurrentX(s, curEnd, 'anim', transition);
  if(pager&&pager.sheet){
    pager.sheet.style.willChange='transform';
    pager.sheet.style.transition=transition;
    pager.sheet.style.transform='translate3d(0px,0,0)';
  }
  lastEnter={tab:nextTab,dir:side,kind:'swipe',mode:'viewpager',dist:W,opacity:1,ms:dur,from:s.tab,at:Date.now()};
  let done=false, timer=null;
  activeAt=Date.now();
  const primary=(s.moveEls&&s.moveEls.length)?s.moveEls[0].el:null;
  function finish(){
    if(done) return; done=true;
    if(timer){ clearTimeout(timer); timer=null; }
    if(primary) primary.removeEventListener('transitionend', onTE);
    if(activeFinish===finish) activeFinish=null;
    // 1) 인접 탭을 원래 자리로(hadHidden 이면 hidden 유지) + 스테이지 제거
    try{ closeIncoming(); }catch(_){ }
    // 2) 기존 하단 탭 버튼 .click() → 119 switchTo 경로로 실제 전환 (실패해도 정리는 반드시)
    try{
      const btn=document.querySelector('#studioBottomNav [data-studio-nav="'+nextTab+'"]');
      if(btn){
        suppressClickAnim=true;
        try{ btn.click(); } finally{ suppressClickAnim=false; }
      }
    }catch(_){ suppressClickAnim=false; }
    // 3) 이제 화면에서 숨겨진 이전 탭의 인라인 스타일을 원래대로
    try{ restoreInline(s.orig); }catch(_){ }
    if(liveRecs===s.orig) liveRecs=null;
    activeAt=0;
    document.body.classList.remove('csTabSliding');
    document.body.classList.remove('csTabPagerActive');
    document.body.classList.remove('csTabDragging');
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

/* 임계치 미달 · 양 끝 · 취소 → 현재 탭과 인접 탭 모두 원점으로 200ms 탄성 복귀 후 100% 정리 */
function springBack(s){
  if(!s||!s.orig) return;
  document.body.classList.remove('csTabDragging');
  if(reducedMotion()){ releaseDrag(s); return; }
  cancelActiveTransition();
  document.body.classList.add('csTabSliding');
  activeAt=Date.now();
  const transition='transform '+BACK_MS+'ms '+EASE;
  applyCurrentX(s, 0, 'anim', transition);
  const side=s.side||0, W=viewportWidth();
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
    try{ closeIncoming(); }catch(_){ }
    try{ restoreInline(s.orig); }catch(_){ }
    if(liveRecs===s.orig) liveRecs=null;
    activeAt=0;
    document.body.classList.remove('csTabSliding');
    document.body.classList.remove('csTabPagerActive');
  }
  function onTE(e){
    if(!e||e.target!==primary) return;
    if(e.propertyName&&e.propertyName!=='transform') return;
    finish();
  }
  if(primary) primary.addEventListener('transitionend', onTE);
  timer=setTimeout(finish, BACK_MS+60);
  activeFinish=finish;
}

function switchImmediately(nextTab){
  const btn=document.querySelector('#studioBottomNav [data-studio-nav="'+nextTab+'"]');
  if(!btn) return false;
  suppressClickAnim=true;
  try{ btn.click(); } catch(_){ } finally{ suppressClickAnim=false; }
  return true;
}

/* ---------- 터치 제스처 ---------- */
function onStart(e){
  /* v4.4.1 스테일 가드: 1200ms 넘게 남은 제스처·애니메이션·스테이지는 강제 초기화하고 새 터치를 정상 수용 */
  const now0=Date.now();
  if(start){
    if(start.locked&&(now0-(start.t||0)>STALE_MS)) resetSwipeState('stale-gesture');
    else if(start.locked) releaseDrag(start); // touchend 없이 새 터치가 시작된 경우 인라인 정리
    start=null;
  }
  if(activeFinish){
    if(activeAt&&now0-activeAt>STALE_MS) resetSwipeState('stale-animation');
    else cancelActiveTransition(); // 진행 중이던 정착/입장 애니메이션은 즉시 마무리하고 새 제스처를 받는다
  }
  if(pager) resetSwipeState('stale-pager');
  if(!e||!e.touches||e.touches.length!==1) return;
  const p=point(e.touches[0]); if(!p) return;
  const tab=currentTab(); if(!tab) return;
  const w=viewportWidth();
  if(p.x<=EDGE||(w>0&&p.x>=w-EDGE)) return; // Android 시스템 뒤로가기(가장자리) 제스처와 분리
  const target=(e.target&&e.target.nodeType===1)?e.target:(e.target&&e.target.parentElement)||null;
  if(!target) return;
  if(isEditableTarget(target)) return;
  if(target.closest&&target.closest('#studioRecentProjects,.studioRecentStrip')) return; // v4.8.4: 홈 최근 프로젝트 3열 가로 스트립 — 가로 스와이프는 스트립이 먼저 받는다
  if(hasHorizontalScroller(target)) return;
  if(draggingOrSorting()) return;
  start={x:p.x,y:p.y,t:Date.now(),tab:tab,locked:false,points:[{x:p.x,t:Date.now()}]};
}

function onMove(e){
  if(!start) return;
  if(e&&e.touches&&e.touches.length>1){ // 드래그 중 두 번째 손가락 → 취소하고 복귀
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
    if(reducedMotion()) return; // 모션 최소화: 드래그 피드백 없음
    if(Math.abs(dx)>DRAG_START && Math.abs(dx)>Math.abs(dy)*DRAG_RATIO){
      const tab=currentTab();
      if(!tab||tab!==start.tab){ start=null; return; } // 스와이프 도중 화면이 바뀌면 취소
      cancelActiveTransition();
      start.locked=true;
      start.i=ORDER.indexOf(tab);
      const parts=tabMoveParts(tab);
      start.moveEls=[];
      for(let i=0;i<parts.layers.length;i++) start.moveEls.push({el:parts.layers[i], fixed:false});
      for(let i=0;i<parts.fixed.length;i++) start.moveEls.push({el:parts.fixed[i], fixed:true});
      if(!start.moveEls.length){ start=null; return; }
      start.orig=recordInline(start.moveEls.map(function(m){return m.el;}));
      liveRecs=start.orig;
      for(let i=0;i<start.moveEls.length;i++){
        const m=start.moveEls[i];
        setImportant(m.el,'willChange','transform');
        setImportant(m.el,'transition','none');
        // 고정 하단 바는 스테이지(z 250) 아래로, 인접 탭은 그 위에 그려지도록 z-index 만 잠시 낮춘다
        if(m.fixed) setImportant(m.el,'zIndex','180');
      }
      document.body.classList.add('csTabDragging');
      document.body.classList.add('csTabPagerActive');
    } else {
      return; // 가로 드래그 의도가 확정되기 전(세로 스크롤 포함)에는 아무것도 건드리지 않는다
    }
  }
  if(!start.moveEls||!start.moveEls.length) return;
  const W=viewportWidth();
  const i=start.i;
  const side=dx<0?1:-1;           // +1: 왼쪽으로 끌면 다음 탭이 오른쪽에서, -1: 오른쪽으로 끌면 이전 탭이 왼쪽에서
  const ti=i+side;
  const boundary=ti<0||ti>=ORDER.length;
  let tx;
  if(boundary){ // 양 끝: v3.7.2 그대로 고무줄 저항(인접 탭 없음)
    if(pager&&pager.incoming) closeIncoming();
    start.side=0;
    tx=Math.max(-EDGE_MAX,Math.min(EDGE_MAX,dx*EDGE_RESIST));
  } else {
    tx=Math.max(-W,Math.min(W,dx)); // 1:1 실시간 추적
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
  const dx=p.x-s.x, dy=p.y-s.y, dt=now-s.t;
  const W=viewportWidth();
  const tab=currentTab();
  const i=ORDER.indexOf(s.tab);
  const same=!!tab&&tab===s.tab;
  const absDx=Math.abs(dx), absDy=Math.abs(dy);
  const vel=round2(flickVelocity(s, p.x, now));
  const dirOk=absDx>absDy*RATIO && absDx>=MIN_DX;
  const distPass=absDx>=W*VP.FLIP_RATIO;
  const flickPass=absDx>=VP.FLICK_DX && vel>=VP.FLICK_V;
  const passed=same&&dirOk&&(distPass||flickPass);
  const side=dx<0?1:-1;
  const next=passed?ORDER[i+side]:null;
  const hasNext=!!next&&ORDER.indexOf(next)>=0&&next!==tab;
  lastEnd={dx:dx,dy:dy,dt:dt,tab:tab,from:s.tab,same:same,passed:passed,next:next,locked:!!s.locked,
    vel:vel,absDx:absDx,distPass:distPass,flickPass:flickPass,threshold:round2(W*VP.FLIP_RATIO)};
  if(hasNext){
    if(s.locked&&pager&&pager.incoming&&pager.incoming.tab===next){
      completeViewpager(s,next,side,dx,W); // 실시간 2D 뷰페이저 정착 → 완료 후 btn.click()
    } else if(s.locked){
      springBack(s); // 인접 탭이 준비되지 않은 예외 → 안전 복귀
    } else {
      switchImmediately(next); // prefers-reduced-motion: 피드백 없이 즉시 전환
    }
  } else if(s.locked){
    springBack(s); // 임계치 미달 · 양 끝 경계 · 화면 변경 → 탄성 복귀
  }
}

function onCancel(){
  const s=start; start=null;
  if(s&&s.locked) springBack(s);
}

/* ---------- 하단 탭 버튼 직접 클릭: 같은 방향 슬라이드 입장 ---------- */
function onDocClickCapture(e){
  if(suppressClickAnim) return;
  const t=e&&e.target;
  if(!t||typeof t.closest!=='function') return;
  const b=t.closest('#studioBottomNav [data-studio-nav]');
  if(!b) return;
  const target=b.dataset.studioNav;
  const ti=ORDER.indexOf(target);
  if(ti<0) return; // create(+) 등 4탭 외 버튼
  const now=Date.now();
  if(now<suppressUntil) return; // 서브뷰 종료 직후 연속 nav 클릭 → 생략
  const fromTab=currentTab();
  const fi=ORDER.indexOf(fromTab);
  if(fi<0){ suppressUntil=now+300; return; } // 첫 로드·프로젝트/서브뷰에서 온 경우 → 이후 재클릭까지 생략
  if(fi===ti) return; // 같은 탭 재탭 → 생략
  const dir=ti>fi?1:-1;
  setTimeout(function(){
    if(currentTab()!==target) return; // 실제로 전환되지 않았으면 생략
    enterTab(target, dir, 'button');
  },0);
}

document.addEventListener('touchstart',onStart,{passive:true});
document.addEventListener('touchmove',onMove,{passive:true});
document.addEventListener('touchend',onEnd,{passive:true});
document.addEventListener('touchcancel',onCancel,{passive:true});
/* v4.4.1: touchend/touchcancel 누락(앱 전환·화면 꺼짐·시스템 제스처) 대비 — capture 단계에서 즉시 초기화 */
document.addEventListener('touchcancel',function(){ resetSwipeState('touchcancel'); },{capture:true,passive:true});
function onWindowLifecycle(){ resetSwipeState('lifecycle'); }
window.addEventListener('blur',onWindowLifecycle);
window.addEventListener('focus',onWindowLifecycle);
window.addEventListener('pageshow',onWindowLifecycle);
document.addEventListener('visibilitychange',onWindowLifecycle,true);
// window capture 로 먼저 본다: extras/standalone-memos.js 처럼 document capture 에서 서브뷰를 먼저 닫는
// 앱 리스너보다 앞서 "서브뷰에서 nav 를 눌렀다"는 사실을 알아채기 위해서다(서브뷰 전환은 슬라이드 생략).
window.addEventListener('click',onDocClickCapture,true);

window.csHomeTabSwipe={ORDER:ORDER.slice(),currentTab:currentTab,onStart:onStart,onMove:onMove,onEnd:onEnd,onCancel:onCancel,
  tabContainers:tabContainers,tabSections:tabSections,tabMoveParts:tabMoveParts,slideLayers:slideLayers,slideParts:slideParts,
  computeSlideLayers:computeSlideLayers,computeSlideParts:computeSlideParts,isFixedPosition:isFixedPosition,
  enterTab:enterTab,cancelActiveTransition:cancelActiveTransition,reducedMotion:reducedMotion,
  resetSwipeState:resetSwipeState,sanitizeOpenGuards:sanitizeOpenGuards,
  isOverlayOpen:function(){ sanitizeOpenGuards(); return modalOrOverlayOpen()||blockedBody(); },
  get lastReset(){return lastReset;},
  get lastEnter(){return lastEnter;}, get lastEnd(){return lastEnd;},
  get pager(){return pager;}, get pagerIncoming(){return pager&&pager.incoming?{tab:pager.incoming.tab,side:pager.incoming.side,count:pager.incoming.items.length}:null;},
  _clearLastEnter:function(){lastEnter=null;}, _isActive:function(){return !!activeFinish;},
  _staleMs:STALE_MS, _hasLiveRecs:function(){return !!liveRecs;},
  _limits:{EDGE:EDGE,MIN_DX:MIN_DX,RATIO:RATIO,MAX_MS:MAX_MS,DRAG_START:DRAG_START,DRAG_RATIO:DRAG_RATIO,
    FOLLOW:FOLLOW,FOLLOW_MAX:FOLLOW_MAX,EDGE_RESIST:EDGE_RESIST,EDGE_MAX:EDGE_MAX,SLIDE:SLIDE,BACK_MS:BACK_MS,EASE:EASE,VP:VP}};
})();
