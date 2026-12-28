// ===== v3.1.0: 프로젝트 알림 탭 → 해당 프로젝트 개요(overview)로 바로 이동 (319) =====
// - Android: ProjectAlarm.fire()가 상단 알림의 PendingIntent extra에 projectId·알림 유형(project)·open_project_tab=overview를 담고,
//   MainActivity가 onCreate(종료 후 새 실행)·onNewIntent(실행 중) 모두에서 window.openAlarmProjectFromNotification(id, {tab})을 호출한다.
// - 앱이 이미 같은 프로젝트를 작업 공간에 열어 두었어도 개요 탭으로 돌아오게 한다.
// - 프로젝트에 잠금 번호가 걸려 있으면 기존 openProject의 번호 확인 창(잠금 해제)을 기다린 뒤 개요로 이동하고, 취소하면 아무것도 바꾸지 않는다.
// - 삭제된 프로젝트면 열려 있던 모달·프로젝트를 닫고 홈으로 안전하게 돌아간다.
// - 캘린더 스케줄(diary-schedule:…)·예전 메모/캘린더 소유 알림 등 일반(비프로젝트) 알림은 기존 처리 경로를 그대로 둔다.
(function(){
'use strict';
if(window.csProjectNotificationOpen) return;

const previous=window.openAlarmProjectFromNotification;
const delay=ms=>new Promise(r=>setTimeout(r,Math.max(0,Number(ms)||0)));
const state={last:null,calls:0};

function findProject(id){
  try{ return (db.projects||[]).find(p=>p&&p.id===id)||null; }catch(_){ return null; }
}
function legacyOwner(id){
  // 예전 메모/캘린더 프로젝트가 아카이브로 옮겨간 뒤에도 그 id의 알림은 캘린더 화면이 처리한다.
  try{ if((db.memoLegacyProjects||[]).some(p=>p&&p.id===id)) return true; }catch(_){}
  try{ if((db.calendarLegacyProjects||[]).some(p=>p&&p.id===id)) return true; }catch(_){}
  return false;
}
function hubOverviewActive(){
  try{ return !!document.querySelector('#studioHubTabs [data-hub="overview"].active'); }catch(_){ return false; }
}
function goOverview(){
  try{
    const view=document.getElementById('projectView');
    if(!view||view.classList.contains('hidden')||!currentProjectId) return false;
    if(view.classList.contains('studioWorkspaceDetail')){
      const back=document.getElementById('studioWorkspaceBack');
      if(back&&typeof back.click==='function') back.click();
    }
    const overview=document.querySelector('#studioHubTabs [data-hub="overview"]');
    if(overview){ if(!overview.classList.contains('active')) overview.click(); return true; }
    return false;
  }catch(_){ return false; }
}
function goHomeFallback(){
  // 삭제된 프로젝트: 모달·열린 프로젝트를 닫고 홈(안전한 첫 화면)으로 폴백한다.
  try{ if(typeof closeModal==='function') closeModal(); }catch(_){}
  try{ if(typeof closeProject==='function'&&currentProjectId) closeProject(); }catch(_){}
  try{ if(typeof window.studioSwitchPage==='function') window.studioSwitchPage('home'); }catch(_){}
}
async function waitFor(check, timeout){
  const started=Date.now(), limit=Number(timeout)||800;
  while(Date.now()-started<limit){
    try{ if(check()) return true; }catch(_){}
    await delay(25);
  }
  try{ return !!check(); }catch(_){ return false; }
}
async function handle(id, options){
  const key=String(id==null?'':id);
  const opts=options||{};
  const record={id:key,tab:opts.tab||'overview',source:opts.source||'notification',status:'ignored'};
  state.last=record; state.calls++;
  if(!key){ record.status='empty'; return record; }

  // v3.6.1: 캘린더 스케줄 알림은 일정 미리보기·수정 창이 아니라 앱 첫 화면(홈)으로 연다.
  if(key.indexOf('diary-schedule:')===0){
    record.status='home';
    try{
      if(typeof window.openStudioHomeFromNotification==='function'){
        const result=window.openStudioHomeFromNotification({source:opts.source||'notification',id:key});
        record.home=!!(result&&result.home);
      }else{
        if(typeof closeModal==='function') closeModal();
        if(typeof window.studioSwitchPage==='function') window.studioSwitchPage('home');
        record.home=true;
      }
    }catch(_){}
    return record;
  }
  // 일반(비프로젝트) 알림은 기존 처리 그대로.
  if(legacyOwner(key)){
    record.status='delegated';
    try{ if(typeof previous==='function') previous.call(window, key, opts); }catch(_){}
    return record;
  }

  const project=findProject(key);
  if(!project){
    record.status='missing';
    goHomeFallback();
    record.home=true;
    return record;
  }

  try{
    try{ if(typeof closeModal==='function') closeModal(); }catch(_){}
    const alreadyOpen=typeof currentProjectId==='string'&&currentProjectId===key;
    if(!alreadyOpen){
      // 잠금 프로젝트는 기존 openProject의 번호 확인 창에서 잠금 해제 후 열린다.
      // 번호 확인을 취소하면 이전 화면(열려 있던 프로젝트)을 그대로 둔다 — 그래서 미리 닫지 않는다.
      if(typeof window.openProject!=='function'){ record.status='no-opener'; goHomeFallback(); record.home=true; return record; }
      const opened=window.openProject(key);
      if(opened&&typeof opened.then==='function') await opened;
      await delay(30);
    }
    if(currentProjectId!==key){ record.status='cancelled'; return record; } // 잠금 번호 확인 취소 등: 화면을 바꾸지 않는다
    const over=goOverview();           // 작업 공간에 열려 있으면 개요 탭으로, 새로 열었으면 개요 탭 유지
    if(over) await waitFor(hubOverviewActive, 900);
    record.overview=hubOverviewActive();
    record.status='opened';
    return record;
  }catch(_){
    record.status='error';
    return record;
  }
}

window.openAlarmProjectFromNotification=function(id, options){ return handle(id, options); };
window.csProjectNotificationOpen={
  handle, state, findProject, goOverview, goHomeFallback,
  _last: ()=>state.last
};
})();
