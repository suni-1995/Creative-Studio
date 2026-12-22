
(function(){
 // Install after all historical project-type wrappers, which previously replaced the stats renderer.
 function counts(p){
  const t=p.projectType||'general';
  if(t==='sns'||t==='memo'||t==='diary'||t==='ledger')return null;
  const items=[['설정',cnt('settings',p.id)],['캐릭터',cnt('characters',p.id)]];
  if(t!=='fanwork')items.push(['장문',cnt('stories',p.id)]);
  items.push(['썰',(db.socialPosts||[]).filter(x=>x.project===p.id).length]);
  items.push(['연재본',cnt('serials',p.id)]);
  if(t!=='short')items.push(['관계도',cnt('relations',p.id)],['타임라인',cnt('timeline',p.id)]);
  return '<div class="projectStats">'+items.map(([k,v])=>'<span class="statPill">'+k+' '+v+'</span>').join('')+'</div>';
 }
 const prior=window.projectStatsHtml;
 window.projectStatsHtml=function(p){return counts(p)??prior(p)};
 window.expandedProjectStatsHtml=window.projectStatsHtml;
})();
