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
(function(){
'use strict';
if(window.csHomeTabSwipe) return;

const ORDER=['home','memo','music','more'];
const EDGE=18, MIN_DX=60, RATIO=1.4, MAX_MS=800;
/* v3.7.2 드래그 저항·슬라이드 상수 */
const DRAG_START=10, DRAG_RATIO=1.3;
const FOLLOW=0.45, FOLLOW_MAX=90, EDGE_RESIST=0.16, EDGE_MAX=28;
const BACK_MS=200;
const EASE='cubic-bezier(.22,.61,.36,1)';
const SLIDE={
  swipe:{dist:38, opacity:0.25, ms:230},
  button:{dist:28, opacity:0.4, ms:200}
};
const INLINE_KEYS=['transform','opacity','transition','willChange'];

let start=null;
let suppressClickAnim=false;
let suppressUntil=0; // 서브뷰/프로젝트에서 나오며 앱이 곧바로 다시 누르는 nav 클릭까지 애니메이션 생략
let activeFinish=null;
let lastEnter=null; // 진단용: 마지막 슬라이드 입장 정보(탭·방향·종류·수치)
let lastEnd=null;   // 진단용: 마지막 터치 종료 판정 정보

function visible(el){return !!el&&!el.classList.contains('hidden');}

function modalOrOverlayOpen(){
  const m=document.getElementById('modal');
  if(m&&!m.classList.contains('hidden')) return true;
  try{ if(document.querySelector('.appSelectOverlay')) return true; }catch(_){}
  return false;
}

function blockedBody(){
  const cl=document.body.classList;
  return ['bulkSelecting','studioBreakroomActive','studioToolboxActive','studioFantasyActive',
    'studioNameGenActive','csViewerOpen','snsKeyboardActive','studioProjectTrashOpen',
    'studioProjectMusicContext','studioProjectBackupOnly'].some(function(c){return cl.contains(c)});
}

function currentTab(){
  if(modalOrOverlayOpen()||blockedBody()) return null;
  if(typeof currentProjectId!=='undefined'&&currentProjectId) return null;
  const pv=document.getElementById('projectView');
  if(pv&&!pv.classList.contains('hidden')) return null;
  if(visible(document.getElementById('backupTrash'))) return null; // 백업·휴지통 서브뷰
  if(visible(document.getElementById('studioHome'))) return 'home';
  const memo=document.getElementById('studioStandaloneMemo');
  if(visible(memo)){
    if(memo.classList.contains('studioCalendarActive')) return null; // 일기 캘린더·가계부 서브뷰
    return 'memo';
  }
  const music=document.getElementById('music');
  if(visible(music)){
    try{ if(music.querySelector('.musicPage.musicSelectionOpen')) return null; }catch(_){}
    return 'music';
  }
  if(visible(document.getElementById('studioMore'))) return 'more';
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

/* v3.7.3: transform/will-change 가 걸린 조상은 position:fixed 자손의 containing block 이 된다.
   그래서 "고정 하단 바를 품지 않은" 블록만 움직이도록 슬라이드 레이어를 고른다. */
function isFixedPosition(el){
  if(!el||el.nodeType!==1) return false;
  try{ const cs=window.getComputedStyle(el); return !!cs&&cs.position==='fixed'; }catch(_){ return false; }
}
/* 고정 자손이 없으면 그 요소 자체(기존과 동일)를, 있으면 고정 요소만 빼고
   고정 자손이 없는 최대 하위 블록들을 모아 돌려준다. 고정 요소 자체는 절대 포함하지 않는다.
   한 번의 순회로 고정 여부를 함께 계산하고, 결과는 구조 시그니처(자손 수 + 직계 자식 hidden 표시)가
   그대로일 때만 재사용한다(getComputedStyle 비용 절감 · DOM 이 바뀌면 즉시 재계산). */
function computeSlideLayers(root){
  if(isFixedPosition(root)) return [];
  function analyze(el){
    let fixed=false; const layers=[];
    const kids=el.children||[];
    for(let i=0;i<kids.length;i++){
      const c=kids[i];
      if(c.nodeType!==1) continue;
      if(c.classList&&c.classList.contains('hidden')) continue; // 숨긴 하위 뷰(예: 메모 달력)는 건드리지 않는다
      if(isFixedPosition(c)){ fixed=true; continue; } // 고정 하단 바: 제자리(뷰포트 고정) 그대로 둔다
      const r=analyze(c);
      if(r.fixed){ fixed=true; for(let j=0;j<r.layers.length;j++) layers.push(r.layers[j]); }
      else layers.push(c); // 이 서브트리에는 고정 자손이 없다 → 통째로 한 레이어
    }
    return {fixed:fixed,layers:layers};
  }
  const res=analyze(root);
  return res.fixed?res.layers:[root];
}
const layersCache=(typeof WeakMap==='function')?new WeakMap():null;
function layersSignature(root){
  let sig=String(root.getElementsByTagName?root.getElementsByTagName('*').length:root.children.length);
  const kids=root.children||[];
  for(let i=0;i<kids.length;i++) sig+='|'+(kids[i].classList&&kids[i].classList.contains('hidden')?'h':'v');
  return sig;
}
function slideLayers(root){
  if(!root||root.nodeType!==1) return [];
  const sig=layersSignature(root);
  try{ const hit=layersCache&&layersCache.get(root); if(hit&&hit.sig===sig) return hit.layers.slice(); }catch(_){}
  const layers=computeSlideLayers(root);
  try{ if(layersCache) layersCache.set(root,{sig:sig,layers:layers.slice()}); }catch(_){}
  return layers;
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

function reducedMotion(){
  try{ return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(_){ return false; }
}

/* ---------- 인라인 스타일 기록/복원 ---------- */
function recordInline(containers){
  return containers.map(function(el){
    const st=el.style, prev={};
    for(let i=0;i<INLINE_KEYS.length;i++){ const k=INLINE_KEYS[i]; prev[k]=st[k]||''; }
    return {el:el, prev:prev};
  });
}
function restoreInline(recs){
  if(!recs) return;
  for(let i=0;i<recs.length;i++){
    const r=recs[i], st=r.el.style;
    for(let j=0;j<INLINE_KEYS.length;j++){
      const k=INLINE_KEYS[j];
      if(r.prev[k]) st[k]=r.prev[k];
      else st.removeProperty(k==='willChange'?'will-change':k);
    }
  }
}

/* ---------- 진행 중 전환 추적(연속 스와이프/연타 시 이전 타이머·리스너·클래스 정리) ---------- */
function cancelActiveTransition(){
  if(activeFinish){ const f=activeFinish; activeFinish=null; f(); }
}
function beginTransition(recs, primary, ms){
  let done=false, timer=null;
  function finish(){
    if(done) return; done=true;
    if(timer){ clearTimeout(timer); timer=null; }
    if(primary) primary.removeEventListener('transitionend', onTE);
    restoreInline(recs);
    document.body.classList.remove('csTabSliding');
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

/* ---------- 방향별 슬라이드 입장 (스와이프 38px/0.25/230ms · 버튼 28px/0.4/200ms) ---------- */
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

/* ---------- 드래그 실시간 피드백 ---------- */
function applyDragStyles(containers, tx, op){
  const round=Math.round(tx*100)/100;
  const o=Math.round(op*1000)/1000;
  for(let i=0;i<containers.length;i++){
    const st=containers[i].style;
    st.transition='none';
    st.willChange='transform, opacity';
    st.transform='translateX('+round+'px)';
    st.opacity=String(o);
  }
}

function springBack(s){
  if(!s||!s.orig) return;
  document.body.classList.remove('csTabDragging');
  if(reducedMotion()){ restoreInline(s.orig); return; }
  cancelActiveTransition();
  const containers=s.containers||[];
  for(let i=0;i<containers.length;i++){
    const st=containers[i].style;
    st.transition='transform '+BACK_MS+'ms '+EASE+', opacity '+BACK_MS+'ms ease';
    st.transform='translateX(0px)';
    st.opacity='1';
  }
  beginTransition(s.orig, containers[0], BACK_MS);
}

function releaseDrag(s){
  document.body.classList.remove('csTabDragging');
  if(s&&s.orig) restoreInline(s.orig);
}

/* ---------- 터치 제스처 ---------- */
function onStart(e){
  if(start&&start.locked) releaseDrag(start); // touchend 없이 새 터치가 시작된 경우 인라인 정리
  start=null;
  if(!e||!e.touches||e.touches.length!==1) return;
  const p=point(e.touches[0]); if(!p) return;
  const tab=currentTab(); if(!tab) return;
  const w=window.innerWidth||document.documentElement.clientWidth||0;
  if(p.x<=EDGE||(w>0&&p.x>=w-EDGE)) return; // Android 시스템 뒤로가기(가장자리) 제스처와 분리
  const target=(e.target&&e.target.nodeType===1)?e.target:(e.target&&e.target.parentElement)||null;
  if(!target) return;
  if(isEditableTarget(target)) return;
  if(hasHorizontalScroller(target)) return;
  if(draggingOrSorting()) return;
  start={x:p.x,y:p.y,t:Date.now(),tab:tab,locked:false};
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
  const dx=p.x-start.x, dy=p.y-start.y;
  if(!start.locked){
    if(reducedMotion()) return; // 모션 최소화: 드래그 피드백 없음
    if(Math.abs(dx)>DRAG_START && Math.abs(dx)>Math.abs(dy)*DRAG_RATIO){
      const tab=currentTab();
      if(!tab||tab!==start.tab){ start=null; return; } // 스와이프 도중 화면이 바뀌면 취소
      cancelActiveTransition();
      start.locked=true;
      start.i=ORDER.indexOf(tab);
      start.containers=tabContainers(tab);
      if(!start.containers.length){ start=null; return; }
      start.orig=recordInline(start.containers);
      document.body.classList.add('csTabDragging');
      applyDragStyles(start.containers,0,1);
    } else {
      return; // 가로 드래그 의도가 확정되기 전(세로 스크롤 포함)에는 아무것도 건드리지 않는다
    }
  }
  if(!start.containers||!start.containers.length) return;
  const i=start.i;
  const movingNext=dx<0; // 왼쪽으로 끌면 다음 탭
  const boundary=(movingNext&&i>=ORDER.length-1)||(!movingNext&&i<=0);
  let tx, op;
  if(boundary){ // 양 끝: 더 강한 고무줄 저항
    tx=Math.max(-EDGE_MAX,Math.min(EDGE_MAX,dx*EDGE_RESIST));
    op=1-Math.min(Math.abs(tx)/EDGE_MAX,1)*0.06;
  } else { // 이동 가능한 방향: 감쇠 저항 + 살짝 투명
    tx=Math.max(-FOLLOW_MAX,Math.min(FOLLOW_MAX,dx*FOLLOW));
    op=1-Math.min(Math.abs(tx)/FOLLOW_MAX,1)*0.15;
  }
  start.last={dx:dx,dy:dy,tx:tx,op:op,boundary:boundary};
  applyDragStyles(start.containers,tx,op);
}

function onEnd(e){
  const s=start; start=null;
  if(!s) return;
  const ct=e&&e.changedTouches&&e.changedTouches[0];
  const p=point(ct);
  if(!p){ if(s.locked) springBack(s); return; }
  const dx=p.x-s.x, dy=p.y-s.y, dt=Date.now()-s.t;
  const tab=currentTab();
  const i=ORDER.indexOf(s.tab);
  const same=!!tab&&tab===s.tab;
  const passed=same && dt<=MAX_MS && Math.abs(dx)>=MIN_DX && Math.abs(dx)>Math.abs(dy)*RATIO;
  const next=passed?ORDER[i+(dx<0?1:-1)]:null;
  lastEnd={dx:dx,dy:dy,dt:dt,tab:tab,from:s.tab,same:same,passed:passed,next:next,locked:!!s.locked};
  if(next&&next!==tab&&ORDER.indexOf(next)>=0){
    const dir=dx<0?1:-1; // 왼쪽 스와이프(다음 탭) → 새 탭이 오른쪽(+38px)에서 입장
    releaseDrag(s);
    const btn=document.querySelector('#studioBottomNav [data-studio-nav="'+next+'"]');
    if(btn){
      suppressClickAnim=true;
      try{ btn.click(); } finally{ suppressClickAnim=false; }
      enterTab(next, dir, 'swipe');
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
// window capture 로 먼저 본다: extras/standalone-memos.js 처럼 document capture 에서 서브뷰를 먼저 닫는
// 앱 리스너보다 앞서 "서브뷰에서 nav 를 눌렀다"는 사실을 알아채기 위해서다(서브뷰 전환은 슬라이드 생략).
window.addEventListener('click',onDocClickCapture,true);

window.csHomeTabSwipe={ORDER:ORDER.slice(),currentTab:currentTab,onStart:onStart,onMove:onMove,onEnd:onEnd,onCancel:onCancel,
  tabContainers:tabContainers,slideLayers:slideLayers,computeSlideLayers:computeSlideLayers,isFixedPosition:isFixedPosition,enterTab:enterTab,cancelActiveTransition:cancelActiveTransition,reducedMotion:reducedMotion,
  get lastEnter(){return lastEnter;}, get lastEnd(){return lastEnd;}, _clearLastEnter:function(){lastEnter=null;}, _isActive:function(){return !!activeFinish;},
  _limits:{EDGE:EDGE,MIN_DX:MIN_DX,RATIO:RATIO,MAX_MS:MAX_MS,DRAG_START:DRAG_START,DRAG_RATIO:DRAG_RATIO,
    FOLLOW:FOLLOW,FOLLOW_MAX:FOLLOW_MAX,EDGE_RESIST:EDGE_RESIST,EDGE_MAX:EDGE_MAX,SLIDE:SLIDE,BACK_MS:BACK_MS,EASE:EASE}};
})();
