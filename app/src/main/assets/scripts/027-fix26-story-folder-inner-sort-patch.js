
// ===== FIX26: 썰/장문 폴더 내부 직접 정렬 안정화 =====
(function(){
  let activeFolderKey='';

  function storyFolderKeyFromPanel(panel){
    const named=panel?.querySelector('.storyFolderHead > span:last-child')?.textContent?.trim();
    if(named){
      const f=(db.storyFolders||[]).find(x=>x.project===currentProjectId&&x.name===named);
      if(f)return f.id;
    }
    const raw=(panel?.querySelector('.groupPanelTitle')?.childNodes?.[0]?.textContent||panel?.querySelector('.groupPanelTitle')?.textContent||'').trim();
    if(raw==='폴더 없음')return '__none';
    const f=(db.storyFolders||[]).find(x=>x.project===currentProjectId&&x.name===raw);
    return f?.id||'';
  }
  function itemsForFolder(key){
    const all=(db.stories||[]).filter(x=>x.project===currentProjectId&&((key==='__none'&&!x.folderId)||(key!=='__none'&&x.folderId===key)));
    let changed=false,max=-1;
    for(const x of(db.stories||[]).filter(x=>x.project===currentProjectId)){
      const n=Number(x.displayOrder);if(Number.isFinite(n))max=Math.max(max,n);
    }
    for(const x of all){if(!(x.displayOrder!==null&&x.displayOrder!==undefined&&x.displayOrder!==''&&Number.isFinite(Number(x.displayOrder)))){x.displayOrder=++max;changed=true}}
    if(changed)persist();
    return all.slice().sort((a,b)=>Number(a.displayOrder)-Number(b.displayOrder)||(a.created||0)-(b.created||0));
  }
  function titleOfStory(x){return String(x?.title||'제목 없음')}
  function sortRows(key){
    const arr=itemsForFolder(key);
    return `<div class="fix26StoryInnerSortList">${arr.length?arr.map((x,i)=>`<div class="fix26StoryInnerSortRow"><div class="fix26StoryInnerSortInfo"><b>${esc(titleOfStory(x))}</b><span class="meta">${i+1} / ${arr.length}</span></div><div class="fix26StoryInnerSortBtns"><button type="button" ${i===0?'disabled':''} onclick="fix26MoveStoryInFolder('${encodeURIComponent(key)}','${x.id}',-1)">↑</button><button type="button" ${i===arr.length-1?'disabled':''} onclick="fix26MoveStoryInFolder('${encodeURIComponent(key)}','${x.id}',1)">↓</button></div></div>`).join(''):'<div class="groupPanelEmpty">정렬할 글이 없습니다.</div>'}</div>`;
  }
  function renderActivePanel(panel,key){
    const scroll=panel?.querySelector('.groupPanelItemsScroll');if(!scroll)return;
    scroll.innerHTML=sortRows(key);
  }
  window.fix26ToggleStoryFolderInnerSort=function(keyEnc){
    const key=decodeURIComponent(keyEnc);
    activeFolderKey=activeFolderKey===key?'':key;
    if(!activeFolderKey){renderStories();return}
    const panel=[...(document.querySelectorAll('#storiesList > .groupPanel'))].find(p=>storyFolderKeyFromPanel(p)===key);
    if(panel){renderActivePanel(panel,key);enhanceStoryFolderSort();}
  };
  window.fix26MoveStoryInFolder=function(keyEnc,id,dir){
    const key=decodeURIComponent(keyEnc),arr=itemsForFolder(key),i=arr.findIndex(x=>x.id===id),j=i+Number(dir);
    if(i<0||j<0||j>=arr.length)return;
    [arr[i],arr[j]]=[arr[j],arr[i]];
    arr.forEach((x,n)=>{x.displayOrder=n});persist();
    const panel=[...(document.querySelectorAll('#storiesList > .groupPanel'))].find(p=>storyFolderKeyFromPanel(p)===key);
    const scroll=panel?.querySelector('.groupPanelItemsScroll');
    if(scroll){const top=scroll.scrollTop;scroll.innerHTML=sortRows(key);scroll.scrollTop=top;}
  };
  function enhanceStoryFolderSort(){
    const list=document.getElementById('storiesList');if(!list)return;
    for(const panel of list.querySelectorAll(':scope > .groupPanel')){
      if(!panel.classList.contains('open'))continue;
      const key=storyFolderKeyFromPanel(panel);if(!key)continue;
      const body=panel.querySelector('.groupPanelBody'),scroll=panel.querySelector('.groupPanelItemsScroll');if(!body||!scroll)continue;
      // 이전 패치가 만든 버튼이 있으면 중복되지 않도록 제거 후 fix26 버튼으로 통일합니다.
      body.querySelectorAll('.fix25InnerBar,.groupInnerSortBar,.fix26StoryInnerSortBar').forEach(x=>x.remove());
      const bar=document.createElement('div');bar.className='fix26StoryInnerSortBar';
      const active=activeFolderKey===key;
      bar.innerHTML=`<button type="button" class="${active?'primary':''}" onclick="fix26ToggleStoryFolderInnerSort('${encodeURIComponent(key)}')">${active?'정렬 완료':'직접 정렬'}</button>`;
      body.insertBefore(bar,scroll);
      if(active)renderActivePanel(panel,key);
    }
  }
  const prevRenderStories=renderStories;
  renderStories=async function(...args){
    const r=await prevRenderStories.apply(this,args);
    setTimeout(enhanceStoryFolderSort,0);return r;
  };
  const observer=new MutationObserver(()=>{clearTimeout(window.__fix26StorySortScan);window.__fix26StorySortScan=setTimeout(enhanceStoryFolderSort,40)});
  const list=document.getElementById('storiesList');if(list)observer.observe(list,{childList:true,subtree:true});
  setTimeout(enhanceStoryFolderSort,80);

  const style=document.createElement('style');style.textContent=`
    .fix26StoryInnerSortBar{display:flex;justify-content:flex-end;margin:0 0 10px}.fix26StoryInnerSortBar button{min-width:120px}
    .fix26StoryInnerSortList{display:grid;gap:9px}.fix26StoryInnerSortRow{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;padding:12px 13px;border:1px solid var(--line);border-radius:14px;background:var(--card)}
    .fix26StoryInnerSortInfo{min-width:0;display:grid;gap:2px}.fix26StoryInnerSortInfo b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fix26StoryInnerSortBtns{display:flex;gap:6px}.fix26StoryInnerSortBtns button{min-width:44px;padding:7px 11px}.fix26StoryInnerSortBtns button:disabled{opacity:.3}
    @media(max-width:560px){.fix26StoryInnerSortBar button{width:100%}}
  `;document.head.appendChild(style);
})();
