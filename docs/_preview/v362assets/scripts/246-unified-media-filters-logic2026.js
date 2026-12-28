
(function(){
 const kinds=['timeline','images','videos','sources'];
 function arrange(){
  for(const kind of kinds){
   const host=document.getElementById('project'+kind.charAt(0).toUpperCase()+kind.slice(1));
   if(!host)return;
   const search=document.getElementById(kind+'Search'),tag=document.getElementById(kind+'Tag'),sort=document.getElementById(kind+'Sort');
   if(!search||!tag||!sort)continue;
   let row=host.querySelector('.unifiedFilterRow');
   if(!row){row=document.createElement('div');row.className='unifiedFilterRow';const toolbar=search.closest('.toolbar');if(toolbar)toolbar.replaceWith(row);else search.before(row)}
   for(const sel of [tag,sort]){
    const companion=sel.nextElementSibling?.classList.contains('appSelectButton')?sel.nextElementSibling:null;
    row.append(sel);
    if(companion)row.append(companion);
    else try{syncAppSelect(sel)}catch(_){}
   }
   row.append(search);
  }
 }
 const oldSetup=window.setupSections;
 window.setupSections=function(){const result=oldSetup.apply(this,arguments);queueMicrotask(arrange);return result};
 queueMicrotask(arrange);
})();
