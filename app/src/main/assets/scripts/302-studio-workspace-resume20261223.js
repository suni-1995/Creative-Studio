// ===== v2.5.2: 작업공간 상세 화면 앱 복귀 보호 (개별 타임라인 · 인물관계 · 떡밥 노트 등) =====
// Android WebView에서 다른 앱에 갔다 돌아오면 최근 추가한 작업공간 상세 화면이 비어 보이는 문제를 막는다.
//  1) 복귀 직후(visibilitychange/pageshow/focus · MainActivity의 studioRecoverVisibleScreen) 활성 작업공간 화면의
//     내용이 비어 있으면(부분 재마운트·재렌더) 지금 모드(개별 타임라인/인물관계/떡밥 노트 등) 그대로 다시 그린다.
//  2) 활성 화면을 잠깐 레이어 승격(translateZ)해 WebView 페인트를 강제한다(블로그 복귀 처리와 같은 방식).
//  3) WebView 프로세스가 재생성되어 페이지가 새로 로드되면, 마지막으로 보던 작업공간 화면과 모드·스크롤을
//     localStorage 스냅샷에서 복원한다(최근 60분 이내 · 잠금/시크릿 프로젝트는 열지 않음).
(function(){
  'use strict';
  if(window.csWorkspaceResume) return;

  const SNAP_KEY='creativeStudioResumeScreen_v1';
  const FRESH_MS=60*60*1000;
  const PAINT_CLASS='studioResumePaint';
  const PAINT_EL_CLASS='studioResumePaintEl';
  const REPAINT_COOLDOWN_MS=1000;
  let lastPaintAt=new WeakMap();
  const tick=(ms)=>new Promise(r=>setTimeout(r,Math.max(0,Number(ms)||0)));

  /* v3.0.6: transform/will-change가 걸린 조상은 position:fixed 자손의 containing block이 된다.
     (예: 메모 탭 .standaloneMemoComposer, 음악 탭 #musicPlayerCard·.musicSelectionDock)
     그래서 페인트 클래스를 고정 자손을 품은 요소에 직접 걸면 안 되고,
     고정 자손이 없는 가장 큰 하위 컨테이너에만 걸거나(없으면 생략) 한다.
     같은 대상을 1초 안에 다시 칠하지 않아 Android의 0/120/350/800ms redraw 버스트가
     한 번의 페인트 토글로 합쳐지게 한다. */
  function isFixedPosition(n){
    try{ return window.getComputedStyle(n).position==='fixed'; }catch(_){ return false; }
  }
  function safePaintTarget(el){
    if(!el) return null;
    let nodes=[];
    try{ nodes=[...el.querySelectorAll('*')]; }catch(_){ nodes=[]; }
    if(!nodes.length) return el;
    const fixedFlags=new Array(nodes.length);
    let anyFixed=false;
    for(let i=0;i<nodes.length;i++){
      const f=isFixedPosition(nodes[i]);
      fixedFlags[i]=f;
      if(f) anyFixed=true;
    }
    if(!anyFixed) return el;
    // 고정 자손을 포함하는지 여부를 자식→부모 순서(역순)로 계산한다.
    const hasFixedMap=new Map();
    for(let i=nodes.length-1;i>=0;i--){
      const n=nodes[i];
      let fixed=fixedFlags[i];
      if(!fixed){
        for(const c of (n.children||[])){ if(hasFixedMap.get(c)===true){ fixed=true; break; } }
      }
      hasFixedMap.set(n,fixed);
    }
    let best=null,bestH=-1,bestW=-1;
    const consider=function(n,requireChildren){
      if(hasFixedMap.get(n)) return;
      if(requireChildren&&(!n.children||!n.children.length)) return;
      const h=Number(n.scrollHeight)||0,w=Number(n.scrollWidth)||0;
      if(h>bestH||(h===bestH&&w>bestW)){ best=n; bestH=h; bestW=w; }
    };
    for(const n of nodes) consider(n,true);
    if(!best) for(const n of nodes) consider(n,false);
    return best;
  }
  function inPaintCooldown(key){
    if(!key) return false;
    try{ return (Date.now()-(lastPaintAt.get(key)||0))<REPAINT_COOLDOWN_MS; }catch(_){ return false; }
  }
  function paintOnce(key,hostEl,cls,root){
    if(!key||!hostEl) return false;
    try{
      const now=Date.now();
      if(now-(lastPaintAt.get(key)||0)<REPAINT_COOLDOWN_MS) return false;
      lastPaintAt.set(key,now);
      if(root&&root!==key) lastPaintAt.set(root,now);
      hostEl.classList.remove(cls);
      void hostEl.offsetWidth;
      hostEl.classList.add(cls);
      const off=function(){ try{ hostEl.classList.remove(cls); }catch(_){ } };
      if(typeof requestAnimationFrame==='function') requestAnimationFrame(function(){ requestAnimationFrame(off); });
      else setTimeout(off,60);
      return true;
    }catch(_){ return false; }
  }

  function capFirst(s){s=String(s||'');return s?s[0].toUpperCase()+s.slice(1):'';}
  function lowFirst(s){s=String(s||'');return s?s[0].toLowerCase()+s.slice(1):'';}
  function cssAttr(s){return String(s==null?'':s).replace(/\\/g,'\\\\').replace(/"/g,'\\"');}
  function hasItems(kind){
    try{ return (db[kind]||[]).some(x=>x&&x.project===currentProjectId); }catch(_){ return false; }
  }
  function isBlankList(el){
    if(!el) return false;
    return !el.children||el.children.length===0||!String(el.innerHTML||'').trim();
  }

  /* ------------------------------------------------------------------ *
   *  1) 현재 작업공간 화면/모드 읽기 · 스냅샷 저장
   * ------------------------------------------------------------------ */
  function activeScreenInfo(){
    const pv=document.getElementById('projectView');
    if(!pv||pv.classList.contains('hidden')) return null;
    const tab=document.getElementById('projects');
    if(!tab||tab.classList.contains('hidden')) return null;
    if(pv.classList.contains('studioWorkspaceDetail')){
      const sub=pv.querySelector('.subsec.studioWorkspaceActive');
      if(sub&&sub.id) return {detail:true,subId:sub.id,key:lowFirst(sub.id.replace(/^project/,''))};
    }
    if(pv.classList.contains('studioHubLanding')) return null;
    const btn=pv.querySelector('.subtabs button.active[data-subtab]');
    if(btn){
      const key=btn.dataset.subtab||'';
      const sub=key?document.getElementById('project'+capFirst(key)):null;
      if(sub&&!sub.classList.contains('hidden')&&!sub.classList.contains('studioWorkspaceActive')){
        return {detail:false,subId:sub.id,key};
      }
    }
    return null;
  }

  function readUiState(){
    const pid=typeof currentProjectId==='string'?currentProjectId:'';
    if(!pid) return null;
    const info=activeScreenInfo();
    if(!info) return null;
    const ct=window.csCharacterTimeline&&window.csCharacterTimeline.state;
    const pr=window.csPersonRelationViz;
    const sf=window.csSerialForeshadows&&window.csSerialForeshadows.state;
    const sv=window.csSentenceVault&&window.csSentenceVault.state;
    let scroll=0;
    try{ scroll=Math.max(0,Math.round(window.scrollY||window.pageYOffset||0)); }catch(_){ scroll=0; }
    return {
      v:1, t:Date.now(), pid,
      detail:!!info.detail, sub:info.key,
      tlMode: (ct&&ct.mode==='individual')?'individual':'all',
      tlChar: (ct&&ct.mode==='individual'&&ct.selectedCharId)?String(ct.selectedCharId):'',
      prMode: (pr&&typeof pr.getMode==='function'&&pr.getMode()==='person')?'person':'docs',
      prCenter: (pr&&typeof pr.getSelectedCenter==='function'&&pr.getSelectedCenter())?String(pr.getSelectedCenter()):'',
      sfMode: (sf&&sf.mode==='notes')?'notes':'list',
      svMode: (sv&&sv.mode==='vault')?'vault':'list',
      scroll
    };
  }

  function saveSnapshot(){
    try{
      const s=readUiState();
      if(!s){ localStorage.removeItem(SNAP_KEY); return null; }
      if(s.detail&&s.sub) lastDetailSubId='project'+capFirst(s.sub);
      localStorage.setItem(SNAP_KEY, JSON.stringify(s));
      return s;
    }catch(_){ return null; }
  }
  function clearSnapshot(){ try{ localStorage.removeItem(SNAP_KEY); }catch(_){ } }
  function readSnapshot(){
    try{
      const raw=localStorage.getItem(SNAP_KEY);
      if(!raw) return null;
      const s=JSON.parse(raw);
      return (s&&s.v===1)?s:null;
    }catch(_){ return null; }
  }

  let saveTimer=0;
  let lastDetailSubId='';
  function scheduleSave(){
    clearTimeout(saveTimer);
    saveTimer=setTimeout(function(){ saveSnapshot(); },60);
  }
  function scheduleSaveLater(){
    setTimeout(function(){ try{ scheduleSave(); }catch(_){ } },140);
  }

  /* 모드 전환·이동 함수가 끝난 뒤 스냅샷을 갱신한다. */
  function wrapFn(name){
    const prev=window[name];
    if(typeof prev!=='function'||prev.__wsResumeWrapped) return;
    const wrapped=function(){
      const r=prev.apply(this,arguments);
      const after=function(){
        try{
          if(name==='openProject'||name==='closeProject'){ clearSnapshot(); lastDetailSubId=''; }
        }catch(_){ }
        try{ scheduleSaveLater(); }catch(_){ }
      };
      try{
        if(r&&typeof r.then==='function') r.then(after,after);
        else after();
      }catch(_){ }
      return r;
    };
    wrapped.__wsResumeWrapped=true;
    window[name]=wrapped;
  }

  /* ------------------------------------------------------------------ *
   *  2) 복귀 시 빈 화면 복구 — 지금 모드 그대로 다시 그린다
   * ------------------------------------------------------------------ */
  function repairTimeline(host){
    const ct=window.csCharacterTimeline;
    if(!ct) return false;
    let repaired=false;
    try{ ct.ctEnsureChrome(); ct.ctApplyModeUi(); }catch(_){ }
    const mode=(ct.state&&ct.state.mode)==='individual'?'individual':'all';
    if(mode==='individual'){
      const panel=host.querySelector('#characterTimelinePanel');
      const selected=ct.state&&ct.state.selectedCharId;
      const blank=!panel||isBlankList(panel);
      // 선택한 캐릭터 화면이어야 하는데 내용이 비었거나 다른 화면(캐릭터 선택 목록)으로 바뀐 경우
      const wrong=(selected&&panel&&!panel.querySelector('.ctCharHeader')&&!panel.querySelector('#ctCharFolderList'));
      if(blank||wrong){
        repaired=true;
        try{ const p=ct.ctRenderPanel(); if(p&&typeof p.catch==='function') p.catch(function(){}); }catch(_){ }
      }
    }else{
      const list=host.querySelector('#timelineList');
      if(isBlankList(list)&&hasItems('timeline')&&typeof window.renderTimeline==='function'){
        repaired=true;
        try{ const p=window.renderTimeline(); if(p&&typeof p.catch==='function') p.catch(function(){}); }catch(_){ }
      }
    }
    return repaired;
  }

  function repairRelations(host){
    const pr=window.csPersonRelationViz;
    const person=!!(pr&&typeof pr.getMode==='function'&&pr.getMode()==='person');
    let repaired=false;
    if(person){
      const tabs=host.querySelector(':scope > .prModeTabs');
      const panel=host.querySelector('#personRelationVizPanel');
      const blank=!panel||isBlankList(panel);
      if(!tabs||blank){
        repaired=true;
        try{ if(typeof pr.syncChrome==='function') pr.syncChrome(); }catch(_){ }
        try{
          const tabs2=host.querySelector(':scope > .prModeTabs');
          const panel2=host.querySelector('#personRelationVizPanel');
          if((!tabs2||!panel2||isBlankList(panel2))&&typeof window.renderRelations==='function') window.renderRelations();
        }catch(_){ }
      }
    }else{
      const list=host.querySelector('#relationsList');
      if(isBlankList(list)&&hasItems('relations')&&typeof window.renderRelations==='function'){
        repaired=true;
        try{ const p=window.renderRelations(); if(p&&typeof p.catch==='function') p.catch(function(){}); }catch(_){ }
      }
    }
    return repaired;
  }

  function repairSerials(host){
    const sf=window.csSerialForeshadows;
    if(!sf) return false;
    let repaired=false;
    try{ sf.sfEnsureChrome(); sf.sfApplyModeUi(); }catch(_){ }
    const mode=(sf.state&&sf.state.mode)==='notes'?'notes':'list';
    if(mode==='notes'||host.classList.contains('sfNotesMode')){
      const panel=host.querySelector('#sfNotesPanel');
      const list=host.querySelector('#sfNotesList');
      if(!panel||(isBlankList(list)&&hasItems('foreshadows'))){
        repaired=true;
        try{ sf.sfRenderNotes(); }catch(_){ }
      }
    }else{
      const list=host.querySelector('#serialsList');
      if(isBlankList(list)&&hasItems('serials')&&typeof window.renderSerials==='function'){
        repaired=true;
        try{ const p=window.renderSerials(); if(p&&typeof p.catch==='function') p.catch(function(){}); }catch(_){ }
      }
    }
    return repaired;
  }

  function repairStories(host){
    const sv=window.csSentenceVault;
    if(!sv) return false;
    let repaired=false;
    try{ sv.svEnsureChrome(); sv.svApplyModeUi(); }catch(_){ }
    const mode=(sv.state&&sv.state.mode)==='vault'?'vault':'list';
    if(mode==='vault'||host.classList.contains('svVaultMode')){
      const panel=host.querySelector('#svPanel');
      const list=host.querySelector('#svList');
      const hasVault=(db.sentenceVault||[]).some(x=>x&&x.project===currentProjectId);
      if(!panel||(isBlankList(list)&&hasVault)){
        repaired=true;
        try{ sv.svRender(); }catch(_){ }
      }
    }
    return repaired;
  }

  function repairGenericLists(host){
    let repaired=false;
    try{
      const map=[
        ['#charactersList','characters','renderCharacters'],
        ['#settingsList','settings','renderSettings'],
        ['#storiesList','stories','renderStories'],
        ['#imagesList','images','renderImages'],
        ['#sourcesList','sources','renderSources']
      ];
      for(const [sel,kind,fn] of map){
        const list=host.querySelector(sel);
        if(!list||!isBlankList(list)||!hasItems(kind)) continue;
        const f=window[fn];
        if(typeof f!=='function') continue;
        repaired=true;
        try{ const r=f(); if(r&&typeof r.catch==='function') r.catch(function(){}); }catch(_){ }
      }
    }catch(_){ }
    return repaired;
  }

  function repairCurrentWorkspaceScreen(){
    if(typeof currentProjectId==='undefined'||!currentProjectId) return false;
    const pv=document.getElementById('projectView');
    if(!pv||pv.classList.contains('hidden')) return false;
    const tab=document.getElementById('projects');
    if(!tab||tab.classList.contains('hidden')) return false;
    if(!pv.classList.contains('studioWorkspaceDetail')) return false;
    let sub=pv.querySelector('.subsec.studioWorkspaceActive');
    let fixed=false;
    if((!sub||!sub.id)&&lastDetailSubId){
      // 작업공간 상세 화면인데 활성 서브탭 클래스가 사라진 경우 마지막으로 보던 서브탭을 되살린다.
      const fallback=document.getElementById(lastDetailSubId);
      if(fallback&&pv.contains(fallback)&&fallback.classList.contains('subsec')){
        pv.classList.remove('studioHubLanding');
        pv.querySelectorAll('.subsec').forEach(function(el){ el.classList.toggle('studioWorkspaceActive',el===fallback); });
        fallback.classList.remove('hidden');
        sub=fallback;
        fixed=true;
      }
    }
    if(!sub||!sub.id) return fixed;
    let repaired=fixed;
    try{
      if(sub.id==='projectTimeline') repaired=repairTimeline(sub)||repaired;
      else if(sub.id==='projectRelations') repaired=repairRelations(sub)||repaired;
      else if(sub.id==='projectSerials') repaired=repairSerials(sub)||repaired;
      else if(sub.id==='projectStories') repaired=repairStories(sub)||repaired;
      repaired=repairGenericLists(sub)||repaired;
    }catch(_){ }
    return repaired;
  }

  /* 활성 화면을 잠깐 레이어 승격해 WebView 페인트를 강제한다.
     활성 화면에 position:fixed 자손이 있으면 그 화면 대신 고정 자손 없는 내부 컨테이너에만 건다. */
  function repaintActiveScreen(){
    const pv=document.getElementById('projectView');
    if(!pv||pv.classList.contains('hidden')) return false;
    const tab=document.getElementById('projects');
    if(!tab||tab.classList.contains('hidden')) return false;
    const sub=pv.querySelector('.subsec.studioWorkspaceActive');
    if(!sub) return false;
    try{
      if(inPaintCooldown(sub)) return false;
      const target=safePaintTarget(sub);
      pv.classList.remove(PAINT_CLASS);
      if(!target) return false;
      if(target===sub) return paintOnce(sub,pv,PAINT_CLASS,sub);
      return paintOnce(target,target,PAINT_EL_CLASS,sub);
    }catch(_){ return false; }
  }

  /* ------------------------------------------------------------------ *
   *  v3.0.1: 모든 화면·모달 복귀 보호
   *  - 기존 페인트 강제는 작업공간 상세(.subsec.studioWorkspaceActive)에만 적용되어,
   *    새로 만든 전역 화면(더보기/백업·복원/권한 설정)과 모달(블로그 백업·편집 창)이
   *    백그라운드 복귀 시 WebView 페인트를 못 받아 검은 화면이 되던 문제를 막는다.
   * ------------------------------------------------------------------ */
  function visibleTabSection(){
    try{
      const list=[...document.querySelectorAll('.wrap > .tabsec')].filter(el=>!el.classList.contains('hidden'));
      if(!list.length) return null;
      const shown=list.find(el=>el.getClientRects&&el.getClientRects().length);
      return shown||list[0];
    }catch(_){ return null; }
  }
  function repaintTopSurface(){
    let el=null;
    try{
      const modal=document.getElementById('modal');
      if(modal&&!modal.classList.contains('hidden')) el=modal;
      if(!el){ const onboard=document.getElementById('permissionOnboarding'); if(onboard) el=onboard; }
      if(!el){ const selOv=document.querySelector('.appSelectOverlay'); if(selOv) el=selOv; }
      if(!el){
        const pv=document.getElementById('projectView');
        const projects=document.getElementById('projects');
        const pvVisible=pv&&!pv.classList.contains('hidden')&&projects&&!projects.classList.contains('hidden');
        if(pvVisible){
          if(!pv.classList.contains('studioWorkspaceDetail')) el=pv; // 허브(개요) 화면
        }else{
          el=visibleTabSection();
        }
      }
    }catch(_){ el=null; }
    if(!el) return false;
    try{
      if(inPaintCooldown(el)) return false;
      const target=safePaintTarget(el);
      if(!target) return false;
      return paintOnce(target,target,PAINT_EL_CLASS,el);
    }catch(_){ return false; }
  }
  function repairTopSurface(){
    let repaired=false;
    try{
      // 첫 실행 권한 설정 오버레이가 빈 껍데기면 현재 권한 상태로 다시 그린다.
      const onboard=document.getElementById('permissionOnboarding');
      if(onboard&&!onboard.querySelector('.poSheet')&&typeof window.openPermissionSetup==='function'){ window.openPermissionSetup(); repaired=true; }
    }catch(_){ }
    try{
      // 백업 및 복원 화면(더보기 › 백업)이 보이면 저장 폴더·목록 표시를 최신 상태로 다시 그린다.
      const bt=document.getElementById('backupTrash');
      if(bt&&!bt.classList.contains('hidden')&&typeof window.studioBackupRender==='function'){ window.studioBackupRender(); repaired=true; }
    }catch(_){ }
    try{
      // 더보기 화면이 통째로 비어 버린 경우 현재 페이지 그대로 다시 그린다.
      const more=document.getElementById('studioMore');
      if(more&&!more.classList.contains('hidden')&&!more.children.length&&typeof window.studioSwitchPage==='function'){ window.studioSwitchPage('more'); repaired=true; }
    }catch(_){ }
    try{
      // 설정 2탭 목록(#settingsList)이 보이는데 비어 있으면 현재 탭 그대로 다시 그린다.
      const settingsList=document.getElementById('settingsList');
      const settingsPane=document.getElementById('projectSettings');
      if(settingsList&&settingsPane&&!settingsPane.classList.contains('hidden')&&!settingsList.children.length&&typeof window.renderSettings==='function'){ window.renderSettings(); repaired=true; }
    }catch(_){ }
    return repaired;
  }

  let resumeTimer=0,resumeRunning=false;
  function runResumeRepair(){
    resumeRunning=true;
    try{ repairCurrentWorkspaceScreen(); }catch(_){ }
    try{ repairTopSurface(); }catch(_){ }
    try{ repaintActiveScreen(); }catch(_){ }
    try{ repaintTopSurface(); }catch(_){ }
    resumeRunning=false;
    return true;
  }
  function resumeCheck(immediate,force){
    if(!force&&document.visibilityState==='hidden') return false;
    clearTimeout(resumeTimer);
    if(immediate){ runResumeRepair(); return true; }
    resumeTimer=setTimeout(function(){
      if(!force&&document.visibilityState==='hidden') return;
      runResumeRepair();
    },70);
    return true;
  }

  /* ------------------------------------------------------------------ *
   *  3) 페이지가 새로 로드됐을 때(WebView 프로세스 재생성) 마지막 화면 복원
   * ------------------------------------------------------------------ */
  async function applySavedModes(snap,subEl){
    try{
      if(!subEl) return;
      if(subEl.id==='projectTimeline'){
        if(snap.tlMode==='individual'){
          if(typeof window.ctSetTimelineMode==='function'){ await window.ctSetTimelineMode('individual'); await tick(110); }
          if(snap.tlChar&&typeof window.ctSelectCharacter==='function'){ await window.ctSelectCharacter(snap.tlChar); await tick(110); }
        }
      }else if(subEl.id==='projectRelations'){
        if(snap.prMode==='person'){
          if(typeof window.prSetRelationMode==='function'){ window.prSetRelationMode('person'); await tick(100); }
          if(snap.prCenter&&typeof window.prSelectCenter==='function'){ window.prSelectCenter(snap.prCenter,0); await tick(100); }
        }
      }else if(subEl.id==='projectSerials'){
        if(snap.sfMode==='notes'&&typeof window.sfSetSerialMode==='function'){ window.sfSetSerialMode('notes'); await tick(80); }
      }else if(subEl.id==='projectStories'){
        if(snap.svMode==='vault'&&typeof window.svSetMode==='function'){ window.svSetMode('vault'); await tick(80); }
      }
    }catch(_){ }
  }

  let restoreTried=false;
  async function restoreLastScreen(){
    if(restoreTried) return false;
    restoreTried=true;
    try{
      if(typeof currentProjectId!=='undefined'&&currentProjectId) return false;
      if(typeof document==='undefined'||!document.getElementById('projectView')) return false;
      const snap=readSnapshot();
      if(!snap) return false;
      clearSnapshot();
      if(!snap.t||(Date.now()-Number(snap.t))>FRESH_MS) return false;
      if(!snap.pid||!snap.sub) return false;
      const p=(db.projects||[]).find(x=>x&&x.id===snap.pid);
      // 잠금·시크릿 프로젝트는 저절로 다시 열지 않는다(잠금 우회 방지).
      if(!p||p.lockEnabled||p.secretMode) return false;
      if(typeof window.openProject!=='function') return false;
      if(currentProjectId) return false;

      await window.openProject(snap.pid);
      await tick(200);
      if(currentProjectId!==snap.pid) return false;
      const pv=document.getElementById('projectView');
      if(!pv||pv.classList.contains('hidden')) return false;

      const subKey=String(snap.sub);
      const subId='project'+capFirst(subKey);
      let subEl=null;
      if(snap.detail){
        const hubBtn=pv.querySelector('#studioHubTabs [data-hub="workspace"]');
        if(hubBtn&&!hubBtn.classList.contains('active')){ hubBtn.click(); await tick(120); }
        const openBtn=pv.querySelector('#studioHub [data-hub-open="'+cssAttr(subKey)+'"]');
        if(openBtn){
          openBtn.click();
        }else{
          const tabBtn=pv.querySelector('.subtabs button[data-subtab="'+cssAttr(subKey)+'"]');
          if(!tabBtn) return false;
          tabBtn.click();
          pv.classList.remove('studioHubLanding');
          pv.classList.add('studioWorkspaceDetail');
          pv.querySelectorAll('.subsec').forEach(function(el){ el.classList.toggle('studioWorkspaceActive',el.id===subId); });
          const el=document.getElementById(subId); if(el) el.classList.remove('hidden');
        }
        await tick(200);
        subEl=pv.querySelector('.subsec.studioWorkspaceActive');
        if(!subEl||subEl.id!==subId) return false;
      }else{
        const tabBtn=pv.querySelector('.subtabs button[data-subtab="'+cssAttr(subKey)+'"]');
        if(!tabBtn) return false;
        tabBtn.click();
        await tick(160);
        subEl=document.getElementById(subId);
        if(!subEl||subEl.classList.contains('hidden')) return false;
      }

      await applySavedModes(snap,subEl);
      await tick(120);
      try{ repairCurrentWorkspaceScreen(); repaintActiveScreen(); }catch(_){ }
      const scroll=Math.max(0,Number(snap.scroll)||0);
      try{ requestAnimationFrame(function(){ try{ window.scrollTo(0,scroll); }catch(_){ } }); }catch(_){ }
      return true;
    }catch(_){ return false; }
  }

  function bootRestore(){
    setTimeout(function(){ try{ restoreLastScreen(); }catch(_){ } },420);
  }

  /* ------------------------------------------------------------------ *
   *  4) 연결
   * ------------------------------------------------------------------ */
  try{ wrapFn('ctSetTimelineMode'); }catch(_){ }
  try{ wrapFn('ctSelectCharacter'); }catch(_){ }
  try{ wrapFn('ctBackToCharList'); }catch(_){ }
  try{ wrapFn('ctJumpFromEvent'); }catch(_){ }
  try{ wrapFn('ctGoToEvent'); }catch(_){ }
  try{ wrapFn('prSetRelationMode'); }catch(_){ }
  try{ wrapFn('prSelectCenter'); }catch(_){ }
  try{ wrapFn('sfSetSerialMode'); }catch(_){ }
  try{ wrapFn('svSetMode'); }catch(_){ }
  try{ wrapFn('openProject'); }catch(_){ }
  try{ wrapFn('closeProject'); }catch(_){ }

  try{
    document.addEventListener('click',function(e){
      const t=e.target;
      if(!t||!t.closest||!t.closest('#projectView')) return;
      scheduleSave();
      scheduleSaveLater();
    },true);
  }catch(_){ }

  try{
    const prevRecover=window.studioRecoverVisibleScreen;
    window.studioRecoverVisibleScreen=function(){
      let r=false;
      try{ r=typeof prevRecover==='function'?prevRecover.apply(this,arguments):false; }catch(_){ }
      try{ resumeCheck(true); }catch(_){ }
      return r;
    };
  }catch(_){ }
  window.studioResumeRepair=function(){ return resumeCheck(true,true); };

  try{
    document.addEventListener('visibilitychange',function(){
      if(document.visibilityState==='hidden'){ try{ saveSnapshot(); }catch(_){ } }
      else resumeCheck(false);
    });
  }catch(_){ }
  try{ window.addEventListener('pageshow',function(){ resumeCheck(false); }); }catch(_){ }
  try{ window.addEventListener('focus',function(){ resumeCheck(false); }); }catch(_){ }
  try{ window.addEventListener('pagehide',function(){ try{ saveSnapshot(); }catch(_){ } }); }catch(_){ }

  if(document.readyState==='complete') bootRestore();
  else {
    try{ window.addEventListener('load',bootRestore,{once:true}); }catch(_){ window.addEventListener('load',bootRestore); }
  }

  window.csWorkspaceResume={
    SNAP_KEY,FRESH_MS,PAINT_CLASS,PAINT_EL_CLASS,REPAINT_COOLDOWN_MS,
    readUiState,saveSnapshot,clearSnapshot,readSnapshot,
    repairCurrentWorkspaceScreen,repaintActiveScreen,repaintTopSurface,repairTopSurface,resumeCheck,safePaintTarget,
    restoreLastScreen,
    _resetRestoreFlag:function(){ restoreTried=false; },
    _resetPaintCooldown:function(){ lastPaintAt=new WeakMap(); }
  };
})();
