/* ===== v4.4.2 (346 script): 프로젝트 5탭 컨텍스트 유지 + Android 뒤로가기 순서 =====
   - 사용자 제보(실기기):
       "프로젝트에서 스와이프하면 메모까지는 프로젝트가 유지되는데 음악과 백업, 휴지통으로 넘어가면 프로젝트 이모티콘이
        홈으로 바뀌어. 그래서 휴지통에서 프로젝트로 넘어가면 프로젝트가 아니라 홈으로 이동됨..."
       "프로젝트에 들어가면 스와이프나 메뉴 이동시 프로젝트를 유지하게 해줘. 프로젝트 개요에서 뒤로가기하면 홈으로 나오게.
        (작업공간에서 뒤로가기 할 경우 1개요 2홈 순으로 나가게)"
   - 원인: 127 renderProjectNav() 가 첫 하단 탭을 메모에서만 '▱ 프로젝트'(data-studio-nav="projects") 로 바꾸고
     개요·음악·백업·휴지통에서는 '⌂ 홈'(data-studio-nav="home") 으로 되돌렸다 → 탭하면 core switchTo('home') 이
     프로젝트를 닫아 버렸고, 339 스와이프 복귀(navButton('home'))도 같은 버튼을 눌러 홈으로 떨어졌다.
     127 의 'projects' 클릭 처리도 항상 개요 탭을 눌러, 작업 공간/스크롤을 잃었다.
   - 이 파일은 127 이 만든 프로젝트 하단 메뉴·복귀 스냅샷(window.csV442ProjectNav) 위에서 뒤로가기 라우팅을 마무리한다.
     ① 하단 첫 탭은 프로젝트 안 5개 탭(프로젝트·메모·음악·백업·휴지통) 어디서나 '▱ 프로젝트' — 127 이 렌더링.
     ② 메모·음악·백업·휴지통에서 Android 뒤로가기 → 마지막 프로젝트 화면(개요/작업 공간 + 하위 메뉴 + 스크롤) 그대로 복귀.
        (184 의 restoreProject 는 openProject 로 다시 열어 작업 공간/스크롤을 잃었고, 백업은 항상 개요로 되돌렸다.)
     ③ 프로젝트 홈(개요/작업 공간) 뒤로가기는 기존 184 체인이 그대로 담당:
        작업 공간(최상위) → 1st 개요 → 2nd 홈(프로젝트 목록 · 프로젝트 컨텍스트 해제 · 홈 4탭 내비 복원)
        개요 → 1st 홈
        작업 공간 하위 메뉴(studioWorkspaceDetail) · 모달 · 떠 있는 팝업/시트(337) · 문서 스택(334) · 프로필 스택(329) 은
        항상 이 라우팅보다 먼저 처리되도록, 그런 레이어가 열려 있으면 이 파일은 손대지 않고 기존 체인에 넘긴다. */
(function(){
'use strict';
if(window.csV442ProjectNavBack) return;
window.csV442ProjectNavBack=true;

function byId(id){ return document.getElementById(id); }
function vis(el){ return !!el&&!el.classList.contains('hidden'); }
function inStage(el){ try{ return !!(el&&el.closest&&el.closest('#csProjNavStage')); }catch(_){ return false; } }
function projectOpen(){ try{ return typeof currentProjectId!=='undefined'&&!!currentProjectId; }catch(_){ return false; } }

/* 모달 · 떠 있는 팝업/드롭다운/시트(337) · 선택모드 — 하나라도 열려 있으면 기존 뒤로가기 체인이 먼저 닫는다. */
function blockingLayerOpen(){
  const m=byId('modal');
  if(m&&!m.classList.contains('hidden')) return true;
  try{ if(window.csOverlayDismiss&&typeof window.csOverlayDismiss.anyOpen==='function'&&window.csOverlayDismiss.anyOpen()) return true; }catch(_){ }
  try{ if(document.querySelector('.appSelectOverlay')) return true; }catch(_){ }
  try{ if(typeof bulkSelection!=='undefined'&&bulkSelection&&bulkSelection.active) return true; }catch(_){ }
  return false;
}

function nav(){
  try{
    const n=byId('studioBottomNav');
    return !!(n&&n.getAttribute('data-project-context')==='yes');
  }catch(_){ return false; }
}

const prevBack=window.handleNativeBack;
window.handleNativeBack=function(){
  try{
    if(!blockingLayerOpen()&&projectOpen()&&nav()){
      const music=byId('music'),backup=byId('backupTrash'),memo=byId('studioStandaloneMemo');
      const onMusic=vis(music)&&!inStage(music);
      const onBackup=vis(backup)&&!inStage(backup);
      const onMemo=vis(memo)&&!inStage(memo);
      if(onMemo&&typeof window.studioReturnFromMemo==='function'&&window.studioReturnFromMemo()) return 'handled';
      if(onMusic||onBackup||onMemo){
        const api=window.csV442ProjectNav;
        if(api&&typeof api.restoreHubState==='function'&&api.restoreHubState(api.hubReturn)) return 'handled';
      }
    }
  }catch(_){ }
  return typeof prevBack==='function'?prevBack.apply(this,arguments):'exit';
};

/* 진단용 (테스트 · 실기기 확인) */
window.csV442ProjectNavBackInfo=function(){
  const n=byId('studioBottomNav');
  const first=n&&n.firstElementChild;
  return {
    projectContext:n?n.getAttribute('data-project-context'):null,
    first:{ nav:first?first.dataset.studioNav:null, label:first?String(first.textContent||'').replace(/\s+/g,' ').trim():null },
    hubReturn:window.csV442ProjectNav?window.csV442ProjectNav.hubReturn:null
  };
};
})();
