
(function(){
  function markBulkMediaCards(root=document){
    root.querySelectorAll?.('.bulkSelectable').forEach(el=>{
      const hasMedia=!!el.querySelector('img,video,.portrait,.storyThumb,.timelineThumb,.pictureDiaryImage,.diaryImage,.projectCover');
      el.classList.toggle('bulkHasMedia',hasMedia);
    });
  }

  const __decorateBulkSelectableFix24Round4=decorateBulkSelectable;
  decorateBulkSelectable=function(root=document){
    const r=__decorateBulkSelectableFix24Round4(root);
    markBulkMediaCards(root);
    return r;
  };
  setTimeout(()=>markBulkMediaCards(document),0);

  function activateTopProjects(){
    const top=document.querySelector('.tabs button[data-tab="projects"]');
    if(top&&!top.classList.contains('active')) top.click();
  }
  function activateProjectFirstScreen(){
    if(!currentProjectId)return;
    const recent=document.querySelector('.subtabs button[data-subtab="recent"]');
    if(recent&&!recent.classList.contains('hidden')) recent.click();
  }
  function activeTopTab(){return document.querySelector('.tabs button.active')?.dataset?.tab||'projects'}

  handleNativeBack=function(){
    const modal=document.getElementById('modal');
    if(modal&&!modal.classList.contains('hidden')){closeModal();return 'handled'}

    if(typeof bulkSelection!=='undefined'&&bulkSelection.active){
      try{cancelBulkSelection()}catch(_){ }
    }

    const top=activeTopTab();
    if(top!=='projects'){
      activateTopProjects();
      if(currentProjectId)activateProjectFirstScreen();
      return 'handled';
    }

    const pv=document.getElementById('projectView');
    if(currentProjectId&&pv&&!pv.classList.contains('hidden')){
      closeProject();
      activateTopProjects();
      return 'handled';
    }
    return 'exit';
  };
  window.handleNativeBack=handleNativeBack;
})();
