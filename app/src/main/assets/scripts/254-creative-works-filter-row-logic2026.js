
(function(){
 const host=document.getElementById('projectCreativeWorks');
 if(!host)return;
 function arrange(){
  const search=document.getElementById('creativeWorksSearch'),tag=document.getElementById('creativeWorksType'),sort=document.getElementById('creativeWorksSort');
  if(!search||!tag||!sort)return;
  let row=host.querySelector('.creativeWorksFilterRow2026');
  if(!row){row=document.createElement('div');row.className='creativeWorksFilterRow2026';const toolbar=search.closest('.toolbar');if(toolbar)toolbar.replaceWith(row);else search.before(row)}
  for(const sel of [tag,sort]){const button=sel.nextElementSibling?.classList.contains('appSelectButton')?sel.nextElementSibling:null;row.append(sel);if(button)row.append(button);else try{syncAppSelect(sel)}catch(_){}}
  row.append(search);
 }
 let pending=false;
 const obs=new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;arrange()})});
 obs.observe(host,{childList:true,subtree:true});arrange();
})();
