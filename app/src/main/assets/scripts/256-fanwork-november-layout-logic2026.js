
(function(){
 function fan(){return typeof currentProjectType==='function'&&currentProjectType()==='fanwork'}
 function adjustTimeline(){
  const host=document.getElementById('projectTimeline');if(!host)return;
  host.classList.toggle('fanworkTimelineNoSource2026',fan());
  if(!fan())return;
  const source=host.querySelector('.fanworkSourceFilter');
  if(source){source.value='';source.remove()}
  // The source selector is a project-type filter, not a timeline category.
  const bar=host.querySelector(':scope > .toolbar');
  if(bar){const title=bar.querySelector('h3');if(title)title.style.marginLeft='0'}
 }
 function adjustPreview(){
  if(!fan())return;
  const card=document.getElementById('modalCard');if(!card||card.classList.contains('hidden'))return;
  const shell=card.querySelector('.creativeWorkPreviewShell');if(!shell)return;
  const footer=shell.querySelector(':scope > .right');if(!footer)return;
  let grid=footer.querySelector('.fix27CwActionGrid')||footer;
  const buttons=[...grid.querySelectorAll('button')];
  if(!buttons.length)return;
  const byLabel=label=>buttons.find(b=>b.textContent.trim()===label);
  const txt=byLabel('TXT'),pdf=byLabel('PDF'),edit=byLabel('편집'),close=byLabel('닫기');
  if(!txt||!pdf||!edit||!close)return;
  buttons.forEach(b=>{if(![txt,pdf,edit,close].includes(b))b.remove()});
  grid.append(txt,pdf,edit,close);
  grid.classList.remove('cwCount2','cwCount3','cwCount4','cwCount5','cwCount6');
  grid.classList.add('fanworkPreviewActions2026');
  // Sticky positioning must be relative to the scrolling modalCard, not the short preview shell.
  // Move only the four-button grid to a direct child; keep scroll-to-top in normal document flow.
  // Place actions after ALL preview content, never midway through the document.
  // The scroll-top control stays immediately after the actions at the true end.
  if(grid.parentElement!==card)card.appendChild(grid);
  const top=card.querySelector(':scope > .modalBottomScrollTop');
  if(top)card.appendChild(top);
  else card.appendChild(grid);
  if(card._fanworkScrollSync)card.removeEventListener('scroll',card._fanworkScrollSync);
  const sync=()=>grid.classList.toggle('fanworkActionsAtEnd2026',card.scrollTop+card.clientHeight>=card.scrollHeight-6);
  card._fanworkScrollSync=sync;
  card.addEventListener('scroll',sync,{passive:true});
  requestAnimationFrame(sync);
 }
 const preview=window.openCreativeWorkPreview;
 if(typeof preview==='function')window.openCreativeWorkPreview=async function(){
  const result=await preview.apply(this,arguments);
  setTimeout(adjustPreview,260);
  return result;
 };
 const render=window.renderTimeline;
 if(typeof render==='function')window.renderTimeline=function(){const result=render.apply(this,arguments);Promise.resolve(result).then(adjustTimeline);return result};
 const open=window.openProject;
 if(typeof open==='function')window.openProject=function(){const result=open.apply(this,arguments);Promise.resolve(result).then(()=>setTimeout(adjustTimeline,0));return result};
 queueMicrotask(adjustTimeline);
})();
