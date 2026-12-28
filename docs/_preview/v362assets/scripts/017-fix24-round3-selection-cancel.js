
(function(){
  function cancelBulkIfLeaving(){if(typeof bulkSelection!=='undefined'&&bulkSelection.active)cancelBulkSelection()}
  document.addEventListener('click',e=>{
    if(typeof bulkSelection==='undefined'||!bulkSelection.active)return;
    if(e.target.closest('.tabs button,.subtabs button,.crumb button'))cancelBulkSelection();
  },true);
  const __openProjectFix24Round3Sel=openProject;
  openProject=function(id){cancelBulkIfLeaving();return __openProjectFix24Round3Sel(id)};
  const __closeProjectFix24Round3Sel=closeProject;
  closeProject=function(){cancelBulkIfLeaving();return __closeProjectFix24Round3Sel()};
  const __openModalFix24Round3Sel=openModal;
  openModal=function(h){cancelBulkIfLeaving();return __openModalFix24Round3Sel(h)};

  const __updateBulkUIFix24Round3Sel=updateBulkUI;
  updateBulkUI=function(){
    const r=__updateBulkUIFix24Round3Sel();
    const bar=document.getElementById('bulkSelectBar');if(!bar)return r;
    const memoMode=currentProjectType()==='memo'&&bulkSelection.active;
    bar.classList.toggle('memoBulkMode',memoMode);
    const pdf=[...bar.querySelectorAll('button')].find(b=>(b.textContent||'').includes('PDF'));
    if(pdf)pdf.style.display=memoMode?'none':'';
    return r;
  };

  const __decorateBulkSelectableFix24Round3Sel=decorateBulkSelectable;
  decorateBulkSelectable=function(root=document){
    __decorateBulkSelectableFix24Round3Sel(root);
    root.querySelectorAll?.('button.bulkSelectable,input.bulkSelectable,textarea.bulkSelectable,select.bulkSelectable,a.bulkSelectable,label.bulkSelectable,.quickMemoActions button').forEach(el=>{
      el.classList.remove('bulkSelectable','bulkSelected');delete el.dataset.bulkKind;delete el.dataset.bulkId;
    });
  };
  const __renderQuickMemosFix24Round3Sel=renderQuickMemos;
  renderQuickMemos=function(){const r=__renderQuickMemosFix24Round3Sel();setTimeout(()=>decorateBulkSelectable(document.getElementById('projectQuickMemos')||document),0);return r};
  setTimeout(()=>decorateBulkSelectable(document),0);
})();
