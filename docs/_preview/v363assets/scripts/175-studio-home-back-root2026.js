
/* The home dashboard is the only root at which Android may request exit. */
(function(){
  const previousBack=window.handleNativeBack;
  const nav=document.getElementById('studioBottomNav');
  const projectView=document.getElementById('projectView');
  const home=document.getElementById('studioHome');
  function showHome(){
    const button=nav?.querySelector('[data-studio-nav="home"]');
    if(button){button.click();return true}
    return false;
  }
  window.handleNativeBack=function(){
    const modal=document.getElementById('modal');
    if(modal&&!modal.classList.contains('hidden'))return previousBack?.()||'handled';
    // Retain the existing selection and workspace-detail back behavior.
    if(document.body.classList.contains('bulkSelecting')||
       projectView?.classList.contains('studioWorkspaceDetail')){
      const result=previousBack?.();
      if(result!=='exit')return 'handled';
    }
    // Project subpages first return to their project hub; the hub returns to the list.
    if(currentProjectId&&projectView&&!projectView.classList.contains('hidden')){
      if(!projectView.classList.contains('studioHubLanding')){
        const result=previousBack?.();
        if(result!=='exit')return 'handled';
      }
      if(typeof closeProject==='function')closeProject();
      nav?.querySelector('[data-studio-nav="home"]')?.click();
      return 'handled';
    }
    // Projects, music, more and backup all lead to Home, never directly to exit.
    if(home?.classList.contains('hidden')){
      return showHome()?'handled':'exit';
    }
    return 'exit';
  };
})();
