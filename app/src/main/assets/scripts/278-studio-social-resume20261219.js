
(function(){
  let timer=0;
  function recover(){
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(document.visibilityState==='hidden'||!currentProjectId)return;
      const view=document.getElementById('projectView');
      const projects=document.getElementById('projects');
      if(!view||!projects||view.classList.contains('hidden')||projects.classList.contains('hidden')||!view.classList.contains('studioWorkspaceDetail'))return;
      const host=view.querySelector('.studioWorkspaceActive:is(#projectSseol,#projectSns)');
      if(!host||!host.getClientRects().length)return;
      const key=host.id==='projectSns'?'sns':'sseol';
      const tab=view.querySelector('.subtabs [data-subtab="'+key+'"]');
      if(!tab)return;
      if(!tab.classList.contains('active')){
        view.querySelectorAll('.subtabs [data-subtab].active').forEach(el=>el.classList.remove('active'));
        tab.classList.add('active');
      }
      if(!host.querySelector('.snsProjectShell,.chatNovelShell'))window.renderSnsProject?.();
      if(!['snsComposerText','chatNovelText'].includes(document.activeElement?.id)){
        document.body.classList.remove('snsKeyboardActive');
        host.querySelectorAll('.snsKeyboardOpen').forEach(el=>el.classList.remove('snsKeyboardOpen'));
      }
    },80);
  }
  const back=window.studioReturnFromMemo;
  if(typeof back==='function')window.studioReturnFromMemo=function(){const result=back.apply(this,arguments);if(result)recover();return result};
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')recover()});
  window.addEventListener('pageshow',recover);
  window.addEventListener('focus',recover);
  document.addEventListener('click',e=>{if(e.target.closest('#studioBottomNav [data-studio-nav],#studioHub [data-hub-open]'))recover()},true);
})();
