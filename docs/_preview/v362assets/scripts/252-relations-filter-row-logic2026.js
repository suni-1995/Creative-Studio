
(function(){
 function arrange(){
  const host=document.getElementById('projectRelations');
  const search=document.getElementById('relationsSearch'),tag=document.getElementById('relationsTag'),sort=document.getElementById('relationsSort');
  if(!host||!search||!tag||!sort)return;
  let row=host.querySelector('.relationsFilterRow2026');
  if(!row){
   row=document.createElement('div');row.className='relationsFilterRow2026';
   const toolbar=search.closest('.toolbar');
   if(toolbar)toolbar.replaceWith(row);else search.before(row);
  }
  for(const sel of [tag,sort]){
   const button=sel.nextElementSibling?.classList.contains('appSelectButton')?sel.nextElementSibling:null;
   row.append(sel);if(button)row.append(button);
   else try{syncAppSelect(sel)}catch(_){}
  }
  row.append(search);
 }
 const old=window.setupSections;
 window.setupSections=function(){const result=old.apply(this,arguments);queueMicrotask(arrange);return result};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',arrange);else arrange();
})();
