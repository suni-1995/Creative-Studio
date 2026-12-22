
(function(){
  function clearTouchTabGhost(){
    try{document.activeElement?.blur?.()}catch(_){}
    document.querySelectorAll('.tabs button,.subtabs button').forEach(b=>{
      b.style.removeProperty('background');
      b.style.removeProperty('border-color');
      b.style.removeProperty('box-shadow');
    });
  }

  function forceTopProjects(){
    document.querySelectorAll('.tabs button').forEach(b=>b.classList.remove('active'));
    const top=document.querySelector('.tabs button[data-tab="projects"]');
    top?.classList.add('active');

    document.querySelectorAll('.tabsec').forEach(s=>s.classList.add('hidden'));
    document.getElementById('projects')?.classList.remove('hidden');

    clearTouchTabGhost();
  }

  function projectFirstSubtabKey(){
    try{
      if(typeof defaultSubtabForProjectType==='function')return defaultSubtabForProjectType(currentProjectType());
    }catch(_){}
    const t=currentProjectType();
    if(t==='diary')return 'diaries';
    if(t==='memo')return 'quickMemos';
    return 'recent';
  }

  function forceProjectFirstScreen(){
    if(!currentProjectId)return;
    const key=projectFirstSubtabKey();
    const buttons=[...document.querySelectorAll('.subtabs button[data-subtab]')];
    let btn=buttons.find(b=>b.dataset.subtab===key&&!b.classList.contains('hidden'));
    if(!btn)btn=buttons.find(b=>!b.classList.contains('hidden'));
    if(!btn)return;

    buttons.forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.subsec').forEach(s=>s.classList.add('hidden'));
    const target=document.getElementById('project'+cap(btn.dataset.subtab));
    target?.classList.remove('hidden');

    if(btn.dataset.subtab==='recent')renderRecent();
    if(currentProjectType()==='ledger'&&typeof renderLedgerAll==='function')renderLedgerAll();
    if(currentProjectType()==='diary'&&typeof renderDiaryCalendar==='function')renderDiaryCalendar();

    try{window.scrollTo(0,0)}catch(_){}
    clearTouchTabGhost();
  }

  function activeProjectSubtab(){
    return document.querySelector('.subtabs button.active')?.dataset?.subtab||'';
  }
  function activeTopTab(){
    return document.querySelector('.tabs button.active')?.dataset?.tab||'projects';
  }

  handleNativeBack=function(){
    const modal=document.getElementById('modal');
    if(modal&&!modal.classList.contains('hidden')){
      closeModal();
      clearTouchTabGhost();
      return 'handled';
    }

    /* 선택모드에서 뒤로가면 프로젝트 밖으로 빠지지 않고,
       선택모드를 끈 뒤 해당 프로젝트의 첫 화면으로 돌아갑니다. */
    if(typeof bulkSelection!=='undefined'&&bulkSelection.active){
      try{cancelBulkSelection()}catch(_){}
      if(currentProjectId){
        forceTopProjects();
        forceProjectFirstScreen();
      }else{
        forceTopProjects();
      }
      return 'handled';
    }

    const top=activeTopTab();
    if(top!=='projects'){
      forceTopProjects();
      if(currentProjectId)forceProjectFirstScreen();
      return 'handled';
    }

    const pv=document.getElementById('projectView');
    if(currentProjectId&&pv&&!pv.classList.contains('hidden')){
      const first=projectFirstSubtabKey();
      if(activeProjectSubtab()!==first){
        forceProjectFirstScreen();
        return 'handled';
      }
      closeProject();
      setTimeout(()=>{forceTopProjects();clearTouchTabGhost()},180);
      return 'handled';
    }

    clearTouchTabGhost();
    return 'exit';
  };
  window.handleNativeBack=handleNativeBack;

  /* 일반 탭 이동 뒤에도 Android WebView의 눌림 잔상을 바로 정리 */
  document.addEventListener('click',e=>{
    if(e.target.closest('.tabs button,.subtabs button')){
      setTimeout(clearTouchTabGhost,0);
      setTimeout(clearTouchTabGhost,120);
    }
  },true);

  const __decorateBulkSelectableFix24Round5=decorateBulkSelectable;
  decorateBulkSelectable=function(root=document){
    const r=__decorateBulkSelectableFix24Round5(root);
    /* 이미지 자료는 이미지 존재 여부 검사에 기대지 않고 확실히 별도 처리 */
    root.querySelectorAll?.('#imagesList .bulkSelectable').forEach(el=>el.classList.add('bulkHasMedia'));
    return r;
  };
  setTimeout(()=>document.querySelectorAll('#imagesList .bulkSelectable').forEach(el=>el.classList.add('bulkHasMedia')),0);
})();
