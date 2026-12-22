
(()=>{
  let resumeTimer=0;
  function refreshProjectList(){
    clearTimeout(resumeTimer);
    if(currentProjectId)return;
    resumeTimer=setTimeout(()=>{if(currentProjectId||document.visibilityState==='hidden')return;Promise.resolve().then(()=>window.renderProjects?.()).catch(e=>console.error('project list resume render failed',e))},80);
  }
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshProjectList()});
  window.addEventListener('pageshow',refreshProjectList);
})();
