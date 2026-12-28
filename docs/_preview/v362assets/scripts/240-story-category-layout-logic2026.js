
(function(){
 const types=['All','본편','외전','IF','잡썰','기타'];
 let selected='All';
 const originalSetup=setupSections,originalRender=renderStories,originalManager=openStoryFolderManager;
 function creative(){return !!currentProjectId&&['advanced','general','short','fanwork'].includes(currentProjectType())}
 function decorate(){
  if(!creative())return;
  const host=document.getElementById('projectStories');if(!host)return;
  const head=[...host.querySelectorAll('.toolbar')].find(x=>x.querySelector('h3'));
  if(!head)return;
  head.classList.add('storyHeadingRow');
  const heading=head.querySelector('h3');if(heading)heading.textContent='장문';
  const add=[...host.querySelectorAll('button')].find(b=>(b.textContent||'').trim()==='+ 새 항목');
  if(add){
   let actions=head.querySelector('.storyHeadingActions');
   if(!actions){actions=document.createElement('div');actions.className='storyHeadingActions';head.append(actions)}
   let manage=document.getElementById('storyTopFolderManage');
   if(!manage){manage=document.createElement('button');manage.type='button';manage.id='storyTopFolderManage';manage.textContent='폴더 관리';manage.onclick=()=>openStoryFolderManager()}
   if(manage.parentElement!==actions)actions.append(manage);
   const direct=document.getElementById('fix25Sort_stories');
   if(direct&&direct.parentElement!==actions)actions.append(direct);
   if(add.parentElement!==actions)actions.append(add);
  }
  const tag=document.getElementById('storiesTag'),sort=document.getElementById('storiesSort'),search=document.getElementById('storiesSearch');
  if(tag&&sort&&search){
   let row=host.querySelector('.storyFilterRow');
   if(!row){row=document.createElement('div');row.className='storyFilterRow';head.after(row)}
   for(const sel of [tag,sort]){
    const button=sel.nextElementSibling?.classList.contains('appSelectButton')?sel.nextElementSibling:null;
    if(sel.parentElement!==row)row.append(sel);
    if(button&&button.parentElement!==row)row.append(button);
    if(!button)try{syncAppSelect(sel)}catch(_){}
   }
   if(search.parentElement!==row)row.append(search);
  }
  let strip=host.querySelector('.storyCategoryStrip');
  if(!strip){strip=document.createElement('div');strip.className='storyCategoryStrip';(host.querySelector('.storyFilterRow')||head).after(strip)}
  for(const type of types){
   let b=[...strip.children].find(x=>x.dataset.storyCategory===type);
   if(!b){b=document.createElement('button');b.type='button';b.dataset.storyCategory=type;b.textContent=type;strip.append(b)}
   b.classList.toggle('active',selected===type);
   b.onclick=()=>{selected=type;const old=document.getElementById('storiesWritingTypeFilter');if(old){old.value=type==='All'?'':type;try{syncAppSelect(old)}catch(_){}}renderStories()};
  }
  // Retain the existing folder filter's "all folders" value without removing its data.
  const folder=document.getElementById('storiesFolderFilter');if(folder&&folder.value!=='')folder.value='';
 }
 setupSections=function(){const result=originalSetup();selected='All';queueMicrotask(decorate);return result};
 renderStories=async function(){
  if(creative()){
   decorate();
   const sel=document.getElementById('storiesWritingTypeFilter');
   if(sel){const value=selected==='All'?'':selected;if(sel.value!==value)sel.value=value}
  }
  return await originalRender.apply(this,arguments);
 };
 openStoryFolderManager=function(){
  const result=originalManager.apply(this,arguments);
  const title=document.querySelector('#modalCard h2');if(title&&title.textContent.includes('썰 / 장문'))title.textContent=title.textContent.replace('썰 / 장문','장문');
  return result;
 };
 // The existing folder/type model and stored folder IDs are intentionally unchanged.
})();
