/* ===== v4.4.1 (345 script): 스와이프 먹통 복구 조율 + 새 프로젝트 모달 최상단/탭 유지 =====
   - 336(홈 4탭) · 339(프로젝트 하단 메뉴) 각각에 resetSwipeState() 가 들어 있다. 이 파일은 두 스와이프의
     복구를 한 곳에서 부르는 창구(window.csSwipeRecovery)와, 앱 전환 시 확실한 초기화를 한 번 더 보장한다.
   - 새 프로젝트(+) 모달:
       ① 양식(#pname)이 열려 있는 동안 body.csProjectFormModalOpen 을 붙여 342 CSS 가 #musicPlayerCard ·
          #musicSelectionDock 을 숨긴다 → 플레이어가 폼(잠금 설정 · 저장)을 절대 덮지 않는다.
       ② 열기 직전에 보던 홈 4탭(홈 · 메모 · 음악 · 더보기)을 기억해 두고, 취소 · 배경 탭 · Android 뒤로가기 ·
          저장(새 프로젝트)으로 닫히면 그 탭을 그대로 유지/복원한다. (프로젝트를 여는 저장은 건드리지 않는다.)
       ③ 닫히면 body 클래스를 지워 미니 플레이어를 원래 자리·모양 그대로 되돌린다. */
(function(){
'use strict';
if(window.csSwipeRecovery&&window.csSwipeRecovery.__v441) return;

function byId(id){ return document.getElementById(id); }
function isProjectContext(){
  try{ return typeof currentProjectId!=='undefined'&&!!currentProjectId; }catch(_){ return false; }
}
function visibleGlobalTab(){
  const ids=[['studioHome','home'],['studioStandaloneMemo','memo'],['music','music'],['studioMore','more']];
  for(let i=0;i<ids.length;i++){
    const el=byId(ids[i][0]);
    if(el&&!el.classList.contains('hidden')) return ids[i][1];
  }
  return null;
}
function navBtn(tab){
  try{ return document.querySelector('#studioBottomNav [data-studio-nav="'+tab+'"]'); }catch(_){ return null; }
}

/* ---------- 1. 스와이프 복구 조율 ---------- */
function resetAllSwipe(reason){
  let n=0;
  try{ if(window.csHomeTabSwipe&&typeof window.csHomeTabSwipe.resetSwipeState==='function'){ window.csHomeTabSwipe.resetSwipeState(reason||'global'); n++; } }catch(_){ }
  try{ if(window.csProjectNavSwipe&&typeof window.csProjectNavSwipe.resetSwipeState==='function'){ window.csProjectNavSwipe.resetSwipeState(reason||'global'); n++; } }catch(_){ }
  /* 스크립트 쪽에서 못 지운 고아 스테이지가 남아 있으면 마지막으로 회수한다. */
  try{
    ['csTabPagerStage','csProjNavStage'].forEach(function(id){
      const st=byId(id);
      if(!st) return;
      try{
        const wrap=document.querySelector('.wrap');
        const inner=st.querySelector('.csTabPagerInner');
        const ids=['studioHome','projects','studioStandaloneMemo','music','studioMore','backupTrash'];
        if(wrap&&inner){
          const kids=[...inner.children];
          for(let i=0;i<kids.length;i++){ if(ids.indexOf(kids[i].id)>=0) wrap.appendChild(kids[i]); }
        }
      }catch(_){ }
      try{ if(st.parentNode) st.parentNode.removeChild(st); }catch(_){ }
    });
  }catch(_){ }
  return n;
}
function onLifecycle(reason){ resetAllSwipe(reason||'lifecycle'); }
window.addEventListener('blur',function(){ onLifecycle('blur'); });
window.addEventListener('focus',function(){ onLifecycle('focus'); });
window.addEventListener('pageshow',function(){ onLifecycle('pageshow'); });
document.addEventListener('visibilitychange',function(){ onLifecycle('lifecycle'); },true);
/* 336/339 이 없는 환경(구 스크립트)을 위한 touchcancel capture 안전망 — 중복 호출은 무해(이미 초기 상태면 no-op). */
document.addEventListener('touchcancel',function(){ onLifecycle('touchcancel'); },{capture:true,passive:true});

/* ---------- 2. 새 프로젝트 모달: 최상단 + 탭 유지 ---------- */
let pendingReturnTab=null;
let restoreTimer=0;

function isProjectFormContent(card){
  try{ return !!(card&&card.querySelector&&card.querySelector('#pname')); }catch(_){ return false; }
}
function onModalContentOpened(){
  const card=byId('modalCard');
  if(!card) return;
  if(isProjectFormContent(card)){
    if(!document.body.classList.contains('csProjectFormModalOpen')){
      const tab=visibleGlobalTab();
      pendingReturnTab=(tab&&!isProjectContext())?tab:null;
    }
    document.body.classList.add('csProjectFormModalOpen');
  } else if(document.body.classList.contains('csProjectFormModalOpen')){
    /* 다른 모달 내용으로 바뀐 경우 */
    document.body.classList.remove('csProjectFormModalOpen');
    pendingReturnTab=null;
  }
}
function finishProjectFormClosed(targetTab){
  const modal=byId('modal');
  const card=byId('modalCard');
  if(modal&&!modal.classList.contains('hidden')&&isProjectFormContent(card)){
    /* 아직 열려 있다(닫기가 취소·재오픈됨) → 다음에 다시 확인 */
    return;
  }
  const had=document.body.classList.contains('csProjectFormModalOpen');
  document.body.classList.remove('csProjectFormModalOpen');
  pendingReturnTab=null;
  if(!targetTab) return;
  if(isProjectContext()) return; /* 프로젝트로 들어간 경우는 라우터가 담당 */
  const cur=visibleGlobalTab();
  if(cur&&cur!==targetTab){
    const b=navBtn(targetTab);
    if(b){ try{ b.click(); }catch(_){ } }
  }
  return had;
}

/* openModal 래퍼 — 창이 열리자마자(내용이 이미 들어간 직후) body 클래스·복귀 탭을 잡는다. */
function wrapOpenModal(){
  const prev=window.openModal;
  if(typeof prev!=='function'||prev.__csV441Wrapped) return;
  const wrapped=function(){
    const r=prev.apply(this,arguments);
    try{ onModalContentOpened(); }catch(_){ }
    return r;
  };
  wrapped.__csV441Wrapped=true;
  window.openModal=wrapped;
}
/* closeModal 래퍼 — 닫힘 애니메이션(190ms) 뒤 실제 hidden 이 되면 정리·탭 복원. */
function wrapCloseModal(){
  const prev=window.closeModal;
  if(typeof prev!=='function'||prev.__csV441Wrapped) return;
  const wrapped=function(){
    const had=document.body.classList.contains('csProjectFormModalOpen');
    const target=pendingReturnTab;
    const r=prev.apply(this,arguments);
    if(had){
      try{ clearTimeout(restoreTimer); }catch(_){ }
      restoreTimer=setTimeout(function(){ try{ finishProjectFormClosed(target); }catch(_){ } },260);
    }
    return r;
  };
  wrapped.__csV441Wrapped=true;
  window.closeModal=wrapped;
}
/* closeModal 을 거치지 않고 #modal 이 hidden 으로 바뀌는 경로까지 안전하게 정리 */
function watchModalClass(){
  const modal=byId('modal');
  if(!modal||typeof MutationObserver!=='function') return;
  let t=0;
  try{
    new MutationObserver(function(){
      try{ clearTimeout(t); }catch(_){ }
      t=setTimeout(function(){
        const m=byId('modal');
        if(m&&m.classList.contains('hidden')&&document.body.classList.contains('csProjectFormModalOpen')){
          try{ finishProjectFormClosed(pendingReturnTab); }catch(_){ }
        }
      },320);
    }).observe(modal,{attributes:true,attributeFilter:['class']});
  }catch(_){ }
}

function init(){
  wrapOpenModal();
  wrapCloseModal();
  watchModalClass();
  /* 혹시 이전에 남아 있던 프로젝트 양식 모달 상태가 있으면 정리 */
  const modal=byId('modal');
  if((!modal||modal.classList.contains('hidden'))&&document.body.classList.contains('csProjectFormModalOpen')){
    document.body.classList.remove('csProjectFormModalOpen');
  }
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
else init();
/* 늦게 정의되는 래퍼(다른 스크립트의 closeModal 등)까지 확실히 감싸기 위해 마이크로태스크에서 한 번 더 */
try{ setTimeout(init,0); setTimeout(init,120); }catch(_){ }

function isOverlayOpen(){
  try{
    if(window.csHomeTabSwipe&&typeof window.csHomeTabSwipe.isOverlayOpen==='function') return window.csHomeTabSwipe.isOverlayOpen();
    if(window.csProjectNavSwipe&&typeof window.csProjectNavSwipe.isOverlayOpen==='function') return window.csProjectNavSwipe.isOverlayOpen();
  }catch(_){ }
  return false;
}

window.csSwipeRecovery={
  __v441:true,
  reset:resetAllSwipe,
  isOverlayOpen:isOverlayOpen,
  get pendingReturnTab(){ return pendingReturnTab; },
  _finishProjectFormClosed:finishProjectFormClosed,
  _onModalContentOpened:onModalContentOpened
};
})();
