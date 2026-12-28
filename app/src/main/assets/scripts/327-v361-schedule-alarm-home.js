// ===== v3.6.1 (327 script): 스케줄 알림 탭 → 앱 첫 화면(홈)으로 진입 =====
// - Android: ProjectAlarm.fire()가 스케줄(diary-schedule:…) 알림의 PendingIntent에 open_studio_home=true만 담고
//   일정 id·수정 트리거는 담지 않는다. MainActivity가 onCreate(종료 후 새 실행)·onNewIntent(실행 중)·onPageFinished·onResume
//   모두에서 window.openStudioHomeFromNotification({source:'notification'})을 호출한다.
// - 예전에 예약된 스케줄 알림(PendingIntent에 alarm_project_id=diary-schedule:…가 남아 있는 경우)도
//   319·diary-integration 핸들러가 이 함수로 보내 일정 미리보기·수정 창을 열지 않고 홈으로 진입한다.
// - 앱이 일정 미리보기·편집 모달, 메모 탭 달력(스케줄 화면), 프로젝트 작업 공간, 음악/백업/더보기 화면 어디에 떠 있어도
//   열린 모달과 달력 오버레이를 닫고 첫 시작 화면(하단 홈 탭)으로 전환한다.
// - 프로젝트 잠금(PIN)·앱 데이터·알림 표시(제목·내용·소리·진동·중복 방지) 로직은 건드리지 않는다.
(function(){
'use strict';
if(window.csScheduleAlarmHome) return;

const state={last:null,calls:0};

function homeVisible(){
  try{
    const home=document.getElementById('studioHome');
    const view=document.getElementById('projectView');
    return !!home&&!home.classList.contains('hidden')&&(!view||view.classList.contains('hidden'));
  }catch(_){ return false; }
}
function modalOpen(){
  try{ const m=document.getElementById('modal'); return !!m&&!m.classList.contains('hidden')&&!m.classList.contains('closing'); }catch(_){ return false; }
}
function calendarOpen(){
  try{ const memo=document.getElementById('studioStandaloneMemo'); return !!memo&&!memo.classList.contains('hidden')&&memo.classList.contains('studioCalendarActive'); }catch(_){ return false; }
}
function closeAnyModal(){
  try{
    if(modalOpen()&&typeof closeModal==='function'){ closeModal(); return true; }
  }catch(_){}
  return false;
}
function goHome(options){
  const opts=options||{};
  const record={source:opts.source||'notification',status:'home',home:false,modalClosed:false,calendarClosed:false,switched:false};
  state.last=record; state.calls++;
  const wasHome=homeVisible();
  // 1) 일정 미리보기·편집 등 열려 있는 모달(또는 닫히는 중이 아닌 모달)을 닫는다.
  record.modalClosed=closeAnyModal();
  // 2) 메모 탭 달력(스케줄 화면)이 떠 있으면 내린다 — 선택모드·달력 정리는 기존 leave()가 그대로 처리한다.
  if(calendarOpen()){
    try{ if(typeof window.studioCloseCalendar==='function'){ window.studioCloseCalendar(); record.calendarClosed=true; } }catch(_){}
  }
  // 3) 이미 깔끔한 홈이면 다시 그리지 않고, 아니면 프로젝트 작업 공간을 닫고 첫 시작 화면으로 전환한다.
  if(!wasHome||record.modalClosed||record.calendarClosed){
    try{ if(typeof window.studioSwitchPage==='function'){ window.studioSwitchPage('home'); record.switched=true; } }catch(_){}
  }
  // 4) 다른 경로로 홈이 아직 보이지 않으면 하단 홈 버튼 폴백(프로젝트가 열려 있으면 먼저 닫는다).
  if(!homeVisible()){
    try{ if(typeof window.closeProject==='function'&&typeof currentProjectId!=='undefined'&&currentProjectId) window.closeProject(); }catch(_){}
    try{ document.querySelector('#studioBottomNav [data-studio-nav="home"]')?.click(); }catch(_){}
  }
  if(!homeVisible()){
    try{ if(typeof window.studioSwitchPage==='function') window.studioSwitchPage('home'); }catch(_){}
  }
  try{ window.scrollTo(0,0); }catch(_){}
  // 5) 바로 직전에 openModal이 프레임 대기 중이어서(잠깐 hidden) 뒤늦게 뜨는 모달까지 한 번 더 닫는다.
  setTimeout(function(){
    try{
      if(homeVisible()&&typeof closeModal==='function'){
        const m=document.getElementById('modal');
        if(m&&!m.classList.contains('hidden')&&!m.classList.contains('closing')) closeModal();
      }
    }catch(_){}
  },40);
  record.home=homeVisible();
  return record;
}

window.openStudioHomeFromNotification=function(options){ return goHome(options); };
window.csScheduleAlarmHome={goHome,state,homeVisible,modalOpen,calendarOpen,_last:()=>state.last};
})();
