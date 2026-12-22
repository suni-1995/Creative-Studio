
(function(){
'use strict';
const nav=document.getElementById('studioBottomNav');
const projects=document.getElementById('projects');
const projectView=document.getElementById('projectView');
const projectHome=document.getElementById('projectHome');
const music=document.getElementById('music');
const backup=document.getElementById('backupTrash');
const home=document.getElementById('studioHome');
if(!nav||!projects||!projectView)return;

window.__studioReturnToProject=null;
function projectById(id){return (db.projects||[]).find(p=>p.id===id)||null}
function visible(el){return !!el&&!el.classList.contains('hidden')}
function projectStage(){
  const detail=projectView.classList.contains('studioWorkspaceDetail');
  const activeSub=document.querySelector('#projectView .subtabs button.active[data-subtab]')?.dataset.subtab||'';
  const workspace=!!document.querySelector('#studioHubTabs [data-hub="workspace"].active');
  return {workspace:detail||workspace,detail,subtab:detail?activeSub:''};
}
function rememberProject(){
  const p=projectById(currentProjectId);
  if(!p)return false;
  window.__studioReturnToProject={id:p.id,...projectStage()};
  return true;
}
function showSection(el){
  document.querySelectorAll('.tabsec').forEach(x=>x.classList.add('hidden'));
  el?.classList.remove('hidden');
}
function restoreProject(c){
  if(!c||!projectById(c.id)||typeof window.openProject!=='function')return false;
  window.__studioTrashReturned=!!c.fromTrash;
  window.openProject(c.id);
  showSection(projects);
  projectHome?.classList.add('hidden');
  projectView.classList.remove('hidden');
  document.body.classList.add('studioDetail');
  document.body.classList.remove('studioProjectMusicContext');
  setTimeout(()=>{
    const hubButton=document.querySelector('#studioHubTabs [data-hub="'+(c.workspace?'workspace':'overview')+'"]');
    hubButton?.click();
    if(c.detail&&c.subtab){
      setTimeout(()=>document.querySelector('#studioHub [data-hub-open="'+CSS.escape(c.subtab)+'"]')?.click(),0);
    }
    window.scrollTo(0,0);
  },0);
  return true;
}

/* Save the project BEFORE the redesign navigation changes the visible section. */
nav.addEventListener('click',function(e){
  const b=e.target.closest('[data-studio-nav]');
  if(!b)return;
  const a=b.dataset.studioNav;
  if((a==='music'||a==='backup')&&currentProjectId)rememberProject();
},true);

/* One final owner. Android MainActivity calls this exact function. */
let socialWorkspaceReturn=null;
function socialDetail(){return currentProjectId&&visible(projects)&&visible(projectView)&&projectView.classList.contains('studioWorkspaceDetail')&&!!projectView.querySelector('.studioWorkspaceActive:is(#projectSseol,#projectSns)');}
document.addEventListener('click',e=>{if(e.target.closest('#studioWorkspaceBack')&&socialDetail()){socialWorkspaceReturn=currentProjectId;window.__studioTrashReturned=false;window.__studioReturnToProject=null;}else if(e.target.closest('[data-hub-open],[data-hub="overview"],[data-studio-nav]'))socialWorkspaceReturn=null;},true);
window.handleNativeBack=function(){
  const modal=document.getElementById('modal');
  if(modal&&!modal.classList.contains('hidden')){closeModal();return 'handled'}
  if(typeof bulkSelection!=='undefined'&&bulkSelection.active){try{cancelBulkSelection()}catch(_){}return 'handled'}

  if(window.studioReturnFromMemo?.())return 'handled';

  // Social editors are project workspace children, even after a trash detour.
  if(socialDetail()){
    socialWorkspaceReturn=currentProjectId;window.__studioTrashReturned=false;window.__studioReturnToProject=null;
    document.getElementById('studioWorkspaceBack')?.click();return 'handled';
  }
  if(socialWorkspaceReturn&&socialWorkspaceReturn===currentProjectId&&visible(projects)&&visible(projectView)&&projectView.classList.contains('studioHubLanding')&&document.querySelector('#studioHubTabs [data-hub="workspace"].active')){
    socialWorkspaceReturn=null;window.__studioTrashReturned=false;window.__studioReturnToProject=null;
    if(typeof window.closeProject==='function')window.closeProject();
    nav.querySelector('[data-studio-nav="home"]')?.click();return 'handled';
  }

  /* Trash/thread-delete is a short detour: Trash -> project -> Home. */
  if(window.__studioTrashReturned&&currentProjectId&&projectById(currentProjectId)&&visible(projectView)){
    window.__studioTrashReturned=false;
    window.__studioReturnToProject=null;
    nav.querySelector('[data-studio-nav="home"]')?.click();
    return 'handled';
  }

  const saved=window.__studioReturnToProject;
  if(saved&&(visible(music)||visible(backup))){
    window.__studioReturnToProject=null;
    restoreProject(saved);
    return 'handled';
  }

  // Global backup/trash is a child page of More, not of Home.
  if(visible(backup)&&!currentProjectId){
    window.__studioReturnToProject=null;
    nav.querySelector('[data-studio-nav="more"]')?.click();
    return 'handled';
  }

  if(currentProjectId&&projectById(currentProjectId)&&visible(projectView)){
    if(projectView.classList.contains('studioWorkspaceDetail')){
      document.getElementById('studioWorkspaceBack')?.click();
      return 'handled';
    }
    const workspaceActive=!!document.querySelector('#studioHubTabs [data-hub="workspace"].active');
    if(workspaceActive){
      document.querySelector('#studioHubTabs [data-hub="overview"]')?.click();
      window.scrollTo(0,0);
      return 'handled';
    }
    window.__studioReturnToProject=null;
    if(typeof window.closeProject==='function')window.closeProject();
    nav.querySelector('[data-studio-nav="home"]')?.click();
    return 'handled';
  }

  if(home&&!visible(home)){
    nav.querySelector('[data-studio-nav="home"]')?.click();
    return 'handled';
  }
  return 'exit';
};
})();
