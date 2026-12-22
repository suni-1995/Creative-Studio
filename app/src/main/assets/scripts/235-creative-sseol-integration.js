
(function(){
 const supported=new Set(['advanced','general','short','fanwork']);
 const baseVisible=projectTypeVisibleTabs;
 projectTypeVisibleTabs=function(type){const tabs=baseVisible(type);return supported.has(type)?[...new Set([...tabs,'sseol','sns'])]:tabs};
 for(const key of ['sseol','sns'])document.querySelector('#projectView .subtabs [data-subtab="'+key+'"]')?.addEventListener('click',()=>{if(supported.has(currentProjectType()))window.renderSnsProject?.()});
 const baseOpen=window.openProject;
 window.openProject=async function(...args){const result=await baseOpen.apply(this,args);if(currentProjectId===args[0]&&supported.has(currentProjectType())){
   for(const key of ['sseol','sns'])document.querySelector('#projectView .subtabs [data-subtab="'+key+'"]')?.classList.remove('hidden');
 }
 return result};
})();
