
(function(){
  const KEY='storyhand_project_view_mode_v1';
  let mode='list';
  try{mode=localStorage.getItem(KEY)==='cards'?'cards':'list'}catch(_){ }

  function ensureControls(){
    const home=document.getElementById('projectHome');
    if(!home)return;
    const search=document.getElementById('projectSearch'),sort=document.getElementById('projectSort');
    if(!search||!sort)return;
    let row=search.closest('.toolbar');
    if(!row)return;
    row.classList.add('fix27ProjectControls');
    let box=row.querySelector('.fix27ProjectViewToggle');
    if(!box){
      box=document.createElement('div');box.className='fix27ProjectViewToggle';
      box.innerHTML='<button type="button" data-view="list" aria-label="목록형 보기" title="목록형 보기">☷</button><button type="button" data-view="cards" aria-label="카드형 보기" title="카드형 보기">▦</button>';
      row.appendChild(box);
      box.addEventListener('click',e=>{const b=e.target.closest('button[data-view]');if(!b)return;setProjectViewMode(b.dataset.view)});
    }
    updateControls();
  }
  function updateControls(){
    document.querySelectorAll('.fix27ProjectViewToggle button[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===mode));
    const list=document.getElementById('projectList');
    if(list){list.classList.toggle('fix27ProjectViewCards',mode==='list');list.classList.toggle('fix27ProjectViewList',mode==='cards')}
  }
  window.setProjectViewMode=function(next){
    mode=next==='cards'?'cards':'list';
    try{localStorage.setItem(KEY,mode)}catch(_){ }
    updateControls();decorateProjects();
  };

  async function decorateProjects(){
    ensureControls();updateControls();
    const host=document.getElementById('projectList');if(!host)return;
    const q=(document.getElementById('projectSearch')?.value||'').toLowerCase(),sortMode=document.getElementById('projectSort')?.value||'latest';
    let arr=(db?.projects||[]).filter(p=>p.secretMode?!q:`${p.name||''} ${p.desc||''}`.toLowerCase().includes(q));
    if(typeof sortArr==='function')arr=sortArr(arr,sortMode);
    arr=arr.slice(0,limits?.projects||arr.length);
    const cards=[...host.querySelectorAll(':scope > .projectCard')];
    for(let i=0;i<cards.length;i++){
      const card=cards[i],p=arr[i];if(!p)continue;
      card.dataset.projectId=p.id;
      card.classList.toggle('secretProjectCard',!!p.secretMode);
      if(p.secretMode)card.setAttribute('aria-label','시크릿 프로젝트 열기');
      else card.removeAttribute('aria-label');
      card.querySelector('.fix27ProjectLockBadge')?.remove();
      if(p.lockEnabled){const lock=document.createElement('span');lock.className='fix27ProjectLockBadge';lock.textContent='🔒';lock.setAttribute('aria-label','잠금 설정됨');card.appendChild(lock)}
      let cover=card.querySelector('.fix27ProjectGridCover');
      if(!cover){cover=document.createElement('div');cover.className='fix27ProjectGridCover';card.insertBefore(cover,card.firstChild)}
      cover.innerHTML='';
      if(p.secretMode){
        /* 시크릿 모드는 후처리 단계에서도 프로젝트 기본 내용을 절대 다시 노출하지 않습니다. */
        card.querySelectorAll('.projectHead,.projectTitleWrap,.typeBadge,.projectDesc,.projectStats,.projectMemoQuick,.ledgerProjectMain,.projectCover').forEach(el=>el.remove());
      }else if(p.coverImageId){
        try{const src=await getFile(p.coverImageId);if(src){const img=document.createElement('img');img.src=src;img.alt='';cover.appendChild(img)}}catch(_){ }
      }
    }
  }
  window.fix27DecorateProjects=decorateProjects;
  const old=window.renderProjects;
  if(typeof old==='function'){
    window.renderProjects=async function(){const r=await old.apply(this,arguments);await decorateProjects();return r};
  }
  document.addEventListener('DOMContentLoaded',()=>setTimeout(decorateProjects,0));
  setTimeout(decorateProjects,0);
})();
