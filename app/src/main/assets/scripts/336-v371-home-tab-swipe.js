// ===== v3.7.1 (336 script): 홈 하단 4탭(홈 ↔ 메모 ↔ 음악 ↔ 더보기) 좌우 스와이프 전환 =====
// - 사용자 요청: "처음 화면에서 아래 메뉴가 4개 잖아. 홈, 메모, 음악, 더보기 이렇게. 4개.
//   혹시 이동할때 옆으로 슬라이드 해도 넘어갈 수 있게 할 수 있어??"
// - 홈 메인 4탭 화면(프로젝트 미열림 · 서브뷰/상세/휴지통/휴게실/설정/모달 아님)에서만 동작한다.
// - 왼쪽으로 스와이프(dx<0) → 다음 탭(홈→메모→음악→더보기), 오른쪽(dx>0) → 이전 탭. 양 끝에서는 멈춘다.
// - 전환은 하단 탭 버튼의 .click() 으로 기존 switchTo(119) 경로를 그대로 탄다
//   → 활성 표시·스크롤·프로젝트 라우팅·뒤로가기 기록이 100% 일치한다.
// - 안전장치: 모달/선택 오버레이 · 입력칸/슬라이더(input[type=range] 포함) · 가로 스크롤 영역 ·
//   드래그 정렬 · 멀티터치 · 가장자리(Android 뒤로가기 제스처) · 세로 스크롤/짧은/느린 터치는 무시.
(function(){
'use strict';
if(window.csHomeTabSwipe) return;

const ORDER=['home','memo','music','more'];
const EDGE=18, MIN_DX=60, RATIO=1.4, MAX_MS=800;
let start=null;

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

function onStart(e){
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
  start={x:p.x,y:p.y,t:Date.now(),tab:tab};
}

function clearStart(){start=null;}

function onMove(e){
  if(!start) return;
  if(e&&e.touches&&e.touches.length>1) start=null; // 멀티터치가 되면 취소
}

function onEnd(e){
  const s=start; start=null;
  if(!s) return;
  const ct=e&&e.changedTouches&&e.changedTouches[0];
  const p=point(ct); if(!p) return;
  const dx=p.x-s.x, dy=p.y-s.y, dt=Date.now()-s.t;
  if(dt>MAX_MS) return;
  if(Math.abs(dx)<MIN_DX) return;
  if(Math.abs(dx)<=Math.abs(dy)*RATIO) return;
  const tab=currentTab();
  if(!tab||tab!==s.tab) return; // 스와이프 도중 화면이 바뀌었으면 무시
  const i=ORDER.indexOf(tab);
  if(i<0) return;
  const next=ORDER[i+(dx<0?1:-1)];
  if(!next||next===tab) return; // 양 끝 경계 정지
  const btn=document.querySelector('#studioBottomNav [data-studio-nav="'+next+'"]');
  if(btn) btn.click();
}

document.addEventListener('touchstart',onStart,{passive:true});
document.addEventListener('touchmove',onMove,{passive:true});
document.addEventListener('touchend',onEnd,{passive:true});
document.addEventListener('touchcancel',clearStart,{passive:true});

window.csHomeTabSwipe={ORDER:ORDER.slice(),currentTab:currentTab,onStart:onStart,onEnd:onEnd,
  _limits:{EDGE:EDGE,MIN_DX:MIN_DX,RATIO:RATIO,MAX_MS:MAX_MS}};
})();
