
(function(){
  let snapshot=null,hidden=false,restoring=false;
  const section=()=>[...document.querySelectorAll('.wrap > .tabsec')].find(el=>!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none');
  const view=()=>document.getElementById('projectView');
  function capture(){
    const root=section();if(!root)return;
    const pv=view(),detail=root.id==='projects'&&currentProjectId&&pv&&!pv.classList.contains('hidden');
    snapshot={root:root.id,pid:currentProjectId,detail:!!detail,workspace:!!detail&&pv.classList.contains('studioWorkspaceDetail'),sub:detail?pv.querySelector('.studioWorkspaceActive')?.id||'':'',scroll:window.scrollY};
    hidden=true;
  }
  function recover(){
    if(document.visibilityState==='hidden'||restoring)return false;
    window.syncVisualViewport?.();
    if(!hidden||!snapshot)return false;
    hidden=false;
    const state=snapshot;snapshot=null;
    // Never re-open a project or bypass its lock after a process restart.
    if(state.pid!==currentProjectId)return false;
    const root=document.getElementById(state.root),pv=view();
    if(!root)return false;
    const active=section();
    if(active&&active!==root)return false;
    restoring=true;
    try{
      let repaired=false;
      if(!active&&root.classList.contains('hidden')){root.classList.remove('hidden');repaired=true;}
      if(state.detail&&pv&&state.pid&&root.id==='projects'){
        if(pv.classList.contains('hidden')){pv.classList.remove('hidden');document.getElementById('projectHome')?.classList.add('hidden');document.body.classList.add('studioDetail');repaired=true;}
        if(state.workspace&&state.sub){
          const sub=document.getElementById(state.sub);
          if(sub&&pv.contains(sub)&&(!pv.classList.contains('studioWorkspaceDetail')||!pv.querySelector('.studioWorkspaceActive'))){
            pv.classList.remove('studioHubLanding');pv.classList.add('studioWorkspaceDetail');
            pv.querySelectorAll('.subsec').forEach(el=>el.classList.toggle('studioWorkspaceActive',el===sub));
            sub.classList.remove('hidden');repaired=true;
          }
        }
      }
      if(repaired)requestAnimationFrame(()=>window.scrollTo(0,state.scroll));
      return repaired;
    }finally{restoring=false;}
  }
  window.studioRecoverVisibleScreen=recover;
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')capture();else recover();});
  window.addEventListener('pageshow',recover);
  const previousBack=window.handleNativeBack;
  window.handleNativeBack=function(){if(recover())return 'handled';return previousBack.apply(this,arguments);};
})();
