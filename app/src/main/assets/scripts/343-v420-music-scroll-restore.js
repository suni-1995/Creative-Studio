/* ===== v4.2.0 (343 script): 음악 탭 스크롤 위치 복원 =====
   - 사용자 제보: "음악, 내가 듣던 음악으로 이동한 뒤 스와이프 후 돌아오면 다시 맨위로 올라가 있어."
   - 원인(코드 확인):
       ① 119 switchTo() 는 화면을 바꿀 때마다 끝에서 window.scrollTo(0,0) 을 실행한다.
       ② 113 renderMusicList() 는 #musicList.innerHTML 를 다시 그려 내부 스크롤 컨테이너(#musicList.scrollTop)를 0 으로 되돌린다
          (switchTo('music') → refreshMusicLibrary(false) → renderMusicList).
       ③ 336/339 스와이프 미리보기는 실제 #music DOM 을 임시 스테이지로 옮겼다가 되돌리는데, DOM 이동 자체도 scrollTop 을 0 으로 만든다.
       ④ v3.8.2 5분 쿨타임(286) 안에 다시 들어오면 '현재 곡으로 자동 이동'이 실행되지 않으므로, 그대로 맨 위가 된다.
   - 수정(이 파일 + 336/339 미리보기 훅 + 336 스와이프 가드 1곳):
       · 음악 탭이 보이는 동안 #musicList.scrollTop(내부 스크롤)과 window.scrollY 를 계속 기억한다
         (스테이지 안 미리보기로 옮겨진 동안에는 '보임'으로 치지 않아 0 이 덮어쓰지 않는다).
       · 음악에서 다른 화면으로 떠나기 직전(switchTo 래퍼) 현재 위치를 확정 저장한다.
       · 음악 탭으로 돌아올 때(119/286 래퍼가 끝난 뒤, 또는 119 내부 switchTo 를 #music class 관찰자로 잡아서):
           - 286 자동 이동이 실행될 차례(세션 최초 또는 마지막 음악 진입 후 5분 경과)면 그대로 두고 복원하지 않는다(5분 쿨타임 유지).
           - 5분 안에 돌아온 경우(자동 이동이 건너뛰어지는 경우) 저장한 #musicList.scrollTop(과 window.scrollY)으로 정확히 복원한다.
           - switchTo 안에서 refreshMusicLibrary/renderMusicList 가 이미 다시 그린 뒤이므로 동기 복원 → 같은 태스크라 깜빡임 0.
       · 336/339 스와이프 미리보기: 인접 탭 'music' 을 스테이지로 옮긴 직후 미리보기 #musicList.scrollTop 도 저장 위치로 맞춰
         드래그 중 미리보기와 착지 화면이 픽셀까지 같다(세로 들썩임 0px · 339 의 홈 미리보기 offsetY 방식과 같은 목적).
       · 알림 탭(openMusicPlayerFromNotification)은 즉시 현재 곡으로 이동하는 기존 동작을 그대로 둔다(복원 1회 건너뜀).
   - 286 쿨타임 상수 · lastMusicVisitAt · 알림 진입 로직은 손대지 않는다. */
(function(){
'use strict';
if(window.csMusicScrollRestore) return;

const saved = { has:false, listTop:0, winY:0 };
let deferredTimer = 0;
let skipRestoreOnce = false;
let manualScrollSeq = 0;

function musicEl(){ return document.getElementById('music'); }
function listEl(){
  const m = musicEl();
  if(m){ const l = m.querySelector('#musicList'); if(l) return l; }
  return document.getElementById('musicList');
}
function inPagerStage(el){
  try{ return !!(el && el.closest && el.closest('.csTabPagerStage')); }catch(_){ return false; }
}
function musicVisible(){
  const m = musicEl();
  if(!m || m.classList.contains('hidden')) return false;
  if(inPagerStage(m)) return false;
  return true;
}
function readWinY(){
  try{
    const y = Number(window.scrollY);
    if(isFinite(y) && y > 0) return Math.round(y);
    const d = Number(document.documentElement && document.documentElement.scrollTop);
    return isFinite(d) && d > 0 ? Math.round(d) : 0;
  }catch(_){ return 0; }
}
function readListTop(){
  const l = listEl();
  if(!l) return 0;
  const v = Number(l.scrollTop);
  return isFinite(v) && v > 0 ? Math.round(v) : 0;
}
function maxListTop(l){
  if(!l) return 0;
  const sh = Number(l.scrollHeight) || 0;
  const ch = Number(l.clientHeight) || 0;
  if(sh <= 0) return Infinity; /* 레이아웃을 알 수 없으면(테스트 등) 값을 그대로 쓴다 */
  return Math.max(0, sh - ch);
}
function applyList(top){
  const l = listEl();
  if(!l) return 0;
  let t = Math.max(0, Math.round(Number(top) || 0));
  const max = maxListTop(l);
  if(isFinite(max) && t > max) t = max;
  try{ l.scrollTop = t; }catch(_){ }
  return t;
}
function applyWindow(y){
  const v = Math.max(0, Math.round(Number(y) || 0));
  if(v <= 0) return 0;
  try{ window.scrollTo(0, v); }catch(_){ }
  return v;
}

/* 음악 탭이 실제로 보일 때만 현재 위치를 기억한다. */
function capture(){
  if(!musicVisible()) return false;
  saved.listTop = readListTop();
  saved.winY = readWinY();
  saved.has = true;
  return true;
}
function restore(){
  if(!saved.has) return { listTop:0, winY:0 };
  const listTop = applyList(saved.listTop);
  const winY = saved.winY ? applyWindow(saved.winY) : 0;
  return { listTop:listTop, winY:winY };
}
/* 336/339 스와이프 스테이지 안으로 #music 이 옮겨진 직후 미리보기 스크롤을 저장 위치로 맞춘다. */
function applyPreview(){
  if(!saved.has) return 0;
  return applyList(saved.listTop);
}

/* ---------- 계속 기억: 스크롤 이벤트(음악 탭이 보일 때만) ---------- */
function onScroll(){
  if(musicVisible()) capture();
}
try{ window.addEventListener('scroll', onScroll, { passive:true }); }catch(_){ try{ window.addEventListener('scroll', onScroll); }catch(__){ } }
(function bindList(){
  const l = listEl();
  if(!l) return;
  try{ l.addEventListener('scroll', onScroll, { passive:true }); }catch(_){ try{ l.addEventListener('scroll', onScroll); }catch(__){ } }
})();

/* ---------- 286 자동 이동이 이번 진입에 실행될지 (원본 상수·상태 그대로 읽기만 한다) ---------- */
function autoScrollWillRun(){
  try{
    const a = window.csMusicAutoScroll;
    if(!a) return false;
    const last = Number(a.lastMusicVisitAt) || 0;
    if(!last) return true;
    const cd = Number(a.COOLDOWN_MS) || 300000;
    return (Date.now() - last) >= cd;
  }catch(_){ return false; }
}

/* ---------- 119 내부 switchTo(하단 메뉴 클릭·스와이프 착지 btn.click)도 잡는다 ----------
   119 는 IIFE 안의 지역 switchTo 를 하단 메뉴 클릭에서 직접 부른다(window.studioSwitchPage 래퍼를 타지 않음).
   그래서 #music 의 hidden 클래스 변화를 본다:
     · 286 의 관찰자가 먼저 등록되어 있어 먼저 실행된다 — 자동 이동 차례면 그 안에서 window.csMusicScrollToCurrent 가 불린다
       (우리 래퍼가 manualScrollSeq·lastScrollRequestAt 을 갱신) → 이번 진입은 286 에 맡기고 복원하지 않는다.
     · 자동 이동 차례가 아니면(5분 쿨타임 안) 저장한 #musicList.scrollTop 으로 복원한다.
   · 스테이지 안 미리보기로 빼둔 동안은 musicVisible() 이 false 라 여기서 아무것도 하지 않는다. */
let lastScrollRequestAt = 0;
try{
  const prevToCurrent0 = window.csMusicScrollToCurrent;
  if(typeof prevToCurrent0 === 'function'){
    window.csMusicScrollToCurrent = function(){
      manualScrollSeq++;
      lastScrollRequestAt = Date.now();
      return prevToCurrent0.apply(this, arguments);
    };
    window.csMusicScrollToCurrent.__csMusicScrollPatched = true;
  }
}catch(_){ }

function onMusicShownByClass(){
  if(!musicVisible() || !saved.has) return false;
  /* 방금 286 자동 이동(또는 알림·수동 이동)이 예약됐으면 그쪽을 우선한다. */
  if(lastScrollRequestAt && (Date.now() - lastScrollRequestAt) < 60) return false;
  if(readListTop() === 0 && saved.listTop > 0) applyList(saved.listTop);
  if(saved.winY > 0 && readWinY() === 0) applyWindow(saved.winY);
  return true;
}
try{
  const m = musicEl();
  if(m && typeof MutationObserver === 'function'){
    let wasVisible = musicVisible();
    new MutationObserver(function(){
      const nowVisible = musicVisible();
      if(nowVisible && !wasVisible) onMusicShownByClass();
      wasVisible = nowVisible;
    }).observe(m, { attributes:true, attributeFilter:['class'] });
  }
}catch(_){ }

/* 알림 탭 진입은 항상 현재 곡으로 즉시 이동하므로 이번 음악 진입의 '복원'만 건너뛴다. */
try{
  const prevNotif = window.openMusicPlayerFromNotification;
  if(typeof prevNotif === 'function' && !prevNotif.__csMusicScrollPatched){
    window.openMusicPlayerFromNotification = function(){
      skipRestoreOnce = true;
      lastScrollRequestAt = Date.now();
      setTimeout(function(){ skipRestoreOnce = false; }, 600);
      return prevNotif.apply(this, arguments);
    };
    window.openMusicPlayerFromNotification.__csMusicScrollPatched = true;
  }
}catch(_){ }

function wrapSwitchTo(name){
  const base = window[name];
  if(typeof base !== 'function' || base.__csMusicScrollPatched) return;
  const wrapped = function(page){
    const target = String(page == null ? '' : page);
    /* ① 떠나기 직전(또는 같은 탭 재탭 직전) 현재 위치 확정 저장 */
    if(musicVisible()) capture();
    const autoWillRun = (target === 'music') && autoScrollWillRun();
    const skip = (target === 'music') && skipRestoreOnce;
    if(target === 'music') skipRestoreOnce = false;
    const result = base.apply(this, arguments);
    /* ② 돌아왔을 때: 286 자동 이동 차례가 아니면 저장 위치로 복원 */
    if(target === 'music' && !autoWillRun && !skip){
      restore();
      if(deferredTimer) clearTimeout(deferredTimer);
      const seqAtEntry = manualScrollSeq;
      deferredTimer = setTimeout(function(){
        deferredTimer = 0;
        if(seqAtEntry !== manualScrollSeq) return; /* 그 사이 명시적 스크롤이 불렸다 */
        if(!musicVisible() || !saved.has) return;
        if(readListTop() === 0 && saved.listTop > 0) applyList(saved.listTop);
      }, 0);
    }
    /* ③ 떠났는데도 아직 보이면(같은 화면 유지) 다시 저장 */
    if(target !== 'music' && musicVisible()) capture();
    return result;
  };
  wrapped.__csMusicScrollPatched = true;
  try{ window[name] = wrapped; }catch(_){ }
}
wrapSwitchTo('switchTo');
wrapSwitchTo('studioSwitchPage');

/* ---------- 119 switchTo 안의 refreshMusicLibrary(false) 직후에도 한 번 더 보정 ----------
   · 같은 음악 탭을 다시 누르면 hidden 클래스 변화가 없어 관찰자가 불리지 않는다. 그때도 renderMusicList 가
     innerHTML 을 다시 그려 scrollTop 이 0 이 되므로, 렌더 바로 뒤에 저장 위치로 되돌린다.
   · 이 시점(switchTo 안)에는 286 이 lastMusicVisitAt 을 갱신하기 전이라 autoScrollWillRun() 이 정확하다.
   · force=true(새로고침 버튼·자동 이동 재시도)는 건너뛴다. */
try{
  const prevRefresh = window.refreshMusicLibrary;
  if(typeof prevRefresh === 'function' && !prevRefresh.__csMusicScrollPatched){
    const wrappedRefresh = function(force){
      const autoWillRun = autoScrollWillRun();
      const skip = skipRestoreOnce;
      const result = prevRefresh.apply(this, arguments);
      try{
        if(!force && !autoWillRun && !skip && musicVisible() && saved.has && readListTop() === 0 && saved.listTop > 0) applyList(saved.listTop);
      }catch(_){ }
      return result;
    };
    wrappedRefresh.__csMusicScrollPatched = true;
    window.refreshMusicLibrary = wrappedRefresh;
  }
}catch(_){ }

window.csMusicScrollRestore = {
  version:'4.2.0',
  saved:function(){ return { has:saved.has, listTop:saved.listTop, winY:saved.winY }; },
  capture:capture,
  restore:restore,
  applyPreview:applyPreview,
  onMusicShownByClass:onMusicShownByClass,
  musicVisible:musicVisible,
  _reset:function(){ saved.has = false; saved.listTop = 0; saved.winY = 0; skipRestoreOnce = false; }
};
})();
