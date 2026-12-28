/* ===== v3.6.6 (333 script): ④ 프로젝트 휴지통 뒤로가기 경로 =====
   - 증상: 프로젝트 개요(허브)에서 휴지통 → 뒤로가기 → 개요(유지). 작업 공간(상세/허브)에서 휴지통 → 뒤로가기 →
           작업 공간 허브(상세는 잃음) → 그다음 뒤로가기는 개요를 건너뛰고 홈으로 튐.
   - 원인: 127의 휴지통 이동 컨텍스트(__studioReturnToProject.fromTrash)를 184가 restoreProject로 열어
           '상세(subtab)'를 버리고(workspace 불리언만 저장) __studioTrashReturned=true를 남겨 다음 뒤로가기를 홈으로 보냄.
   - 해결: 휴지통으로 들어가기 직전의 프로젝트 화면(개요 · 작업 공간 허브 · 작업 공간 상세(관계도 등) · 하위 탭)을
           스냅샷으로 잡아 두고, 휴지통 화면에서 뒤로가기 → 그 화면 그대로 복원 + 184의 휴지통 단축 플래그 정리.
           그 뒤 뒤로가기는 기존 정상 체인(상세 → 작업 공간 → 개요 → 홈)을 그대로 탄다.
   - 같은 화면에서 휴지통을 다시 열면 스냅샷을 갱신, 다른 화면(홈·백업·음악 등)으로 나가면 정리. */
(function(){
  'use strict';
  if(window.csV366ProjectNavHistory) return;
  window.csV366ProjectNavHistory = true;

  var snapshot = null; // { pid, kind:'hub'|'detail'|'subtab', tab?, sub?, scrollY }

  function byId(id){ return document.getElementById(id); }
  function capFirst(s){ s = String(s || ''); return s ? s[0].toUpperCase() + s.slice(1) : ''; }

  function projectVisible(){
    var projects = byId('projects'), view = byId('projectView');
    var backup = byId('backupTrash');
    return !!(projects && !projects.classList.contains('hidden') && view && !view.classList.contains('hidden') && (!backup || backup.classList.contains('hidden')));
  }

  function captureState(){
    try{
      if(typeof currentProjectId === 'undefined' || !currentProjectId) return null;
      var view = byId('projectView');
      if(!view || view.classList.contains('hidden')) return null;
      if(!projectVisible()) return null;
      var y = Math.max(0, Math.round(window.scrollY || 0));
      if(view.classList.contains('studioWorkspaceDetail')){
        var sub = view.querySelector('.subsec.studioWorkspaceActive');
        var key = sub && sub.id ? sub.id.replace(/^project/, '') : '';
        if(key) key = key.charAt(0).toLowerCase() + key.slice(1);
        if(key) return { pid: currentProjectId, kind: 'detail', sub: key, scrollY: y };
        var act = view.querySelector('.subtabs button.active[data-subtab]');
        return { pid: currentProjectId, kind: 'hub', tab: 'workspace', scrollY: y, sub: act ? act.dataset.subtab : '' };
      }
      if(view.classList.contains('studioHubLanding')){
        var tab = view.querySelector('#studioHubTabs [data-hub].active');
        return { pid: currentProjectId, kind: 'hub', tab: (tab && tab.dataset.hub === 'workspace') ? 'workspace' : 'overview', scrollY: y };
      }
      var subBtn = view.querySelector('.subtabs button.active[data-subtab]');
      if(subBtn) return { pid: currentProjectId, kind: 'subtab', sub: subBtn.dataset.subtab, scrollY: y };
      return { pid: currentProjectId, kind: 'hub', tab: 'overview', scrollY: y };
    }catch(_){ return null; }
  }
  window.csV366CaptureProjectNav = captureState;

  function clearTrashFlags(){
    try{ window.__studioTrashReturned = false; }catch(_){ }
    try{ window.__studioReturnToProject = null; }catch(_){ }
    try{ document.body.classList.remove('studioProjectTrashOpen', 'studioProjectBackupOnly'); }catch(_){ }
  }

  // 휴지통 화면(앱 전역 휴지통이 아니라 currentProjectId가 있는 프로젝트 휴지통)인가
  function inProjectTrash(){
    try{
      if(typeof currentProjectId === 'undefined' || !currentProjectId) return false;
      var backup = byId('backupTrash'), trash = byId('trash');
      var modal = byId('modal');
      if(modal && !modal.classList.contains('hidden')) return false;
      return !!(backup && !backup.classList.contains('hidden') && trash && !trash.classList.contains('hidden'));
    }catch(_){ return false; }
  }

  function reopenProjectThen(pid, cb){
    var done = false;
    var finish = function(){ if(done) return; done = true; try{ cb(); }catch(_){ } };
    try{
      var p = window.openProject(pid);
      if(p && typeof p.then === 'function') p.then(function(){ setTimeout(finish, 20); }, function(){ setTimeout(finish, 20); });
      else setTimeout(finish, 30);
    }catch(_){ setTimeout(finish, 30); }
    setTimeout(finish, 600);
  }

  function applyHubState(s){
    var view = byId('projectView'); if(!view) return;
    view.classList.remove('studioWorkspaceDetail');
    view.querySelectorAll('.subsec').forEach(function(el){ el.classList.remove('studioWorkspaceActive'); });
    view.classList.add('studioHubLanding');
    document.body.classList.add('studioDetail');
    if(typeof window.studioSyncProjectNav === 'function'){ try{ window.studioSyncProjectNav(); }catch(_){ } }
    var want = s.tab === 'workspace' ? 'workspace' : 'overview';
    var act = view.querySelector('#studioHubTabs [data-hub].active');
    if(!act || act.dataset.hub !== want){
      var tabBtn = view.querySelector('#studioHubTabs [data-hub="' + want + '"]');
      if(tabBtn) tabBtn.click();
    }
    var y = Number(s.scrollY) || 0;
    setTimeout(function(){ try{ window.scrollTo(0, y); }catch(_){ } }, 0);
  }

  function applyDetailState(s){
    var view = byId('projectView'); if(!view) return;
    var subId = 'project' + capFirst(s.sub);
    var subEl = byId(subId);
    var tabBtn = view.querySelector('.subtabs button[data-subtab="' + s.sub + '"]');
    if(!subEl || !tabBtn) { applyHubState({ tab: 'workspace', scrollY: s.scrollY }); return; }
    var ok = false;
    try{ if(typeof window.studioOpenWorkspaceSub === 'function') ok = !!window.studioOpenWorkspaceSub(s.sub); }catch(_){ ok = false; }
    if(!ok){
      view.classList.remove('studioHubLanding');
      view.classList.add('studioWorkspaceDetail');
      view.querySelectorAll('.subsec').forEach(function(el){ el.classList.toggle('studioWorkspaceActive', el.id === subId); });
    }
    try{ tabBtn.click(); }catch(_){ }
    document.body.classList.add('studioDetail');
    if(typeof window.studioSyncProjectNav === 'function'){ try{ window.studioSyncProjectNav(); }catch(_){ } }
    var y = Number(s.scrollY) || 0;
    setTimeout(function(){ try{ window.scrollTo(0, y); }catch(_){ } }, 0);
    setTimeout(function(){ try{ window.scrollTo(0, y); }catch(_){ } }, 80);
  }

  function applySubtabState(s){
    var view = byId('projectView'); if(!view) return;
    view.classList.remove('studioHubLanding', 'studioWorkspaceDetail');
    view.querySelectorAll('.subsec').forEach(function(el){ el.classList.remove('studioWorkspaceActive'); });
    var tabBtn = view.querySelector('.subtabs button[data-subtab="' + s.sub + '"]');
    if(tabBtn) tabBtn.click();
    document.body.classList.add('studioDetail');
    var y = Number(s.scrollY) || 0;
    setTimeout(function(){ try{ window.scrollTo(0, y); }catch(_){ } }, 0);
  }

  var restoring = false;
  // 휴지통은 프로젝트 화면을 없애지 않고 잠시 가릴 뿐이라, 숨김만 되돌리면 재렌더 없이 즉시 원래 화면으로 돌아간다.
  function reenterProjectView(){
    document.querySelectorAll('.tabsec').forEach(function(x){ x.classList.add('hidden'); });
    var projects = byId('projects'), ph = byId('projectHome'), view = byId('projectView');
    if(projects) projects.classList.remove('hidden');
    if(ph) ph.classList.add('hidden');
    if(view) view.classList.remove('hidden');
    document.body.classList.add('studioDetail');
    document.body.classList.remove('studioProjectMusicContext', 'studioProjectBackupOnly', 'studioProjectTrashOpen');
    if(typeof window.studioSyncProjectNav === 'function'){ try{ window.studioSyncProjectNav(); }catch(_){ } }
  }

  function restoreSnapshot(s){
    if(!s || !s.pid) return false;
    restoring = true;
    clearTrashFlags();
    var afterOpen = function(){
      try{
        if(typeof currentProjectId === 'undefined' || currentProjectId !== s.pid) return;
        if(s.kind === 'detail') applyDetailState(s);
        else if(s.kind === 'subtab') applySubtabState(s);
        else applyHubState(s);
      }finally{
        setTimeout(function(){ restoring = false; }, 0);
      }
    };
    if(typeof currentProjectId !== 'undefined' && currentProjectId === s.pid && byId('projectView') && byId('projects')){
      reenterProjectView();
      afterOpen();
    }else{
      reopenProjectThen(s.pid, afterOpen);
    }
    return true;
  }
  window.csV366RestoreProjectNav = restoreSnapshot;

  /* ---------- 휴지통으로 들어가기 직전 화면 기억 ---------- */
  document.addEventListener('click', function(e){
    if(restoring) return;
    try{
      var t = e.target && e.target.closest ? e.target : null;
      if(!t) return;
      var nav = t.closest('#studioBottomNav [data-studio-nav]');
      if(nav){
        var action = nav.getAttribute('data-studio-nav');
        if(action === 'trash'){
          if(!inProjectTrash()){ var s = captureState(); if(s) snapshot = s; }
        }else{
          snapshot = null; // 다른 전역 화면으로 나가면 정리
        }
        return;
      }
      if(t.closest('#studioHub .studioWorkspaceTrash')){
        var s2 = captureState();
        if(s2) snapshot = s2;
        return;
      }
      // 휴지통 안의 항목 조작(복원/영구삭제)은 스냅샷 유지. 휴지통 화면의 다른 링크 클릭으로 빠지면 정리하지 않음(뒤로가기 우선).
    }catch(_){ }
  }, true);

  /* ---------- 뒤로가기: 휴지통이면 들어오기 전 화면으로 ---------- */
  var prevBack = window.handleNativeBack;
  window.handleNativeBack = function(){
    try{
      if(restoring) return typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'exit';
      var modal = byId('modal');
      if(modal && !modal.classList.contains('hidden')) return typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'handled';
      if(typeof bulkSelection !== 'undefined' && bulkSelection && bulkSelection.active) return typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'handled';
      if(inProjectTrash() && snapshot && snapshot.pid === currentProjectId){
        var s = snapshot; snapshot = null;
        restoreSnapshot(s);
        return 'handled';
      }
    }catch(_){ }
    return typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'exit';
  };

  /* ---------- 휴지통 화면의 [← 작업 공간] 버튼도 같은 경로로 ---------- */
  document.addEventListener('click', function(e){
    try{
      var t = e.target && e.target.closest ? e.target : null;
      if(!t || restoring) return;
      if(t.closest('#studioProjectTrashBack') && inProjectTrash() && snapshot && snapshot.pid === currentProjectId){
        e.preventDefault(); e.stopImmediatePropagation();
        var s = snapshot; snapshot = null;
        restoreSnapshot(s);
      }
    }catch(_){ }
  }, true);

  try{
    var prevOpen = window.openProject;
    if(typeof prevOpen === 'function'){
      window.openProject = function(id){
        try{ if(!restoring && id && typeof currentProjectId !== 'undefined' && id !== currentProjectId) snapshot = null; }catch(_){ }
        return prevOpen.apply(this, arguments);
      };
    }
    var prevClose = window.closeProject;
    if(typeof prevClose === 'function'){
      window.closeProject = function(){
        var r = prevClose.apply(this, arguments);
        try{ if(!currentProjectId) snapshot = null; }catch(_){ }
        return r;
      };
    }
  }catch(_){ }
})();
