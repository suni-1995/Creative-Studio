
(function(){
'use strict';
const nav=document.getElementById('studioBottomNav');
const view=document.getElementById('projectView');
const music=document.getElementById('music');
const backup=document.getElementById('backupTrash');
const home=document.getElementById('studioHome');
if(!nav||!view)return;
let returnContext=null;
function projectExists(id){return !!id&&(db.projects||[]).some(p=>p.id===id)}
function hubStage(){
  if(view.classList.contains('studioWorkspaceDetail'))return 'workspace';
  return document.querySelector('#studioHubTabs [data-hub="workspace"].active')?'workspace':'overview';
}
function captureProjectReturn(){
  if(currentProjectId&&projectExists(currentProjectId))returnContext={id:currentProjectId,stage:hubStage()};
}
/* This runs before the original bottom-nav bubble listener changes the visible page. */
nav.addEventListener('click',function(e){
  const b=e.target.closest('[data-studio-nav]');
  if(!b||!currentProjectId)return;
  const a=b.dataset.studioNav;
  if(a==='music'||a==='backup')captureProjectReturn();
},true);
function externalProjectPageVisible(){
  return !!((music&&!music.classList.contains('hidden'))||(backup&&!backup.classList.contains('hidden')));
}
function restoreCapturedProject(){
  const c=returnContext;
  if(!c||!projectExists(c.id)||typeof window.openProject!=='function')return false;
  returnContext=null;
  window.openProject(c.id);
  setTimeout(()=>{
    document.querySelector('#studioHubTabs [data-hub="'+(c.stage==='workspace'?'workspace':'overview')+'"]')?.click();
    window.scrollTo(0,0);
  },0);
  return true;
}
const previousBack=window.handleNativeBack;
window.handleNativeBack=function(){
  const modal=document.getElementById('modal');
  if(modal&&!modal.classList.contains('hidden'))return previousBack?.()||'handled';
  if(typeof bulkSelection!=='undefined'&&bulkSelection.active)return previousBack?.()||'handled';

  /* Project -> Music/Backup -> Back: the exact project hub is always the first destination. */
  if(externalProjectPageVisible()&&returnContext&&restoreCapturedProject())return 'handled';

  if(currentProjectId&&projectExists(currentProjectId)&&!view.classList.contains('hidden')){
    if(view.classList.contains('studioWorkspaceDetail')){
      document.getElementById('studioWorkspaceBack')?.click();
      return 'handled';
    }
    const workspace=document.querySelector('#studioHubTabs [data-hub="workspace"].active');
    if(workspace){
      document.querySelector('#studioHubTabs [data-hub="overview"]')?.click();
      window.scrollTo(0,0);
      return 'handled';
    }
    /* Project overview -> project list. */
    returnContext=null;
    if(typeof window.closeProject==='function')window.closeProject();
    nav.querySelector('[data-studio-nav="home"]')?.click();
    return 'handled';
  }

  /* Every root page returns to Home; only Home may exit. */
  if(home&&home.classList.contains('hidden')){
    nav.querySelector('[data-studio-nav="home"]')?.click();
    return 'handled';
  }
  return 'exit';
};
})();
