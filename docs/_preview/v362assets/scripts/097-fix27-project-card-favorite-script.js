
(function(){
  const VIEW_KEY='storyhand_project_view_mode_v1';
  const getMode=()=>{try{return localStorage.getItem(VIEW_KEY)==='cards'?'cards':'list'}catch(_){return 'list'}};

  function orderedProjects(){
    const q=String(v('projectSearch')||'').toLowerCase();
    const sortMode=v('projectSort')||'latest';
    let arr=sortArr((db.projects||[]).filter(p=>{
      if(p.secretMode)return !q;
      return `${p.name||''} ${p.desc||''}`.toLowerCase().includes(q);
    }),sortMode);
    const fav=arr.filter(p=>!!p.favorite),normal=arr.filter(p=>!p.favorite);
    return {all:arr,ordered:fav.concat(normal),favCount:fav.length,normalCount:normal.length};
  }

  window.toggleProjectFavorite=function(id){
    const p=(db.projects||[]).find(x=>x.id===id);if(!p)return;
    p.favorite=!p.favorite;
    if(typeof persist==='function')persist();
    renderProjects();
  };

  function favButtonHtml(p){
    return `<button type="button" class="fix27ProjectFavoriteBtn ${p.favorite?'isFavorite':''}" aria-label="${p.favorite?'프로젝트 즐겨찾기 해제':'프로젝트 즐겨찾기'}" title="${p.favorite?'즐겨찾기 해제':'즐겨찾기'}" onclick="event.stopPropagation();toggleProjectFavorite('${p.id}')">${p.favorite?'★':'☆'}</button>`;
  }
  function lockHtml(p){return p.lockEnabled?'<span class="fix27ProjectLockBadge" aria-label="잠금 설정됨">🔒</span>':''}
  function coverHtml(src){return `<div class="fix27ProjectGridCover">${src?`<img src="${src}" alt="">`:''}</div>`}
  function actionHtml(p,three){
    if(p.secretMode)return `<div class="projectActions secretProjectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button></div>`;
    const base=`<button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button><button class="danger" onclick="event.stopPropagation();trashProject('${p.id}')">삭제</button>`;
    if(three)return `<div class="projectActions"><span class="memoCountInline" data-memo-count>메모 ${(db.quickMemos||[]).filter(x=>x.project===p.id).length}</span>${base}<button class="primary" type="button" onpointerdown="event.preventDefault()" onclick="event.stopPropagation();saveProjectCardMemo('${p.id}')">저장</button></div>`;
    return `<div class="projectActions">${base}</div>`;
  }

  window.renderProjects=async function(){
    const {all,ordered,favCount,normalCount}=orderedProjects();
    const shown=ordered.slice(0,limits.projects),blocks=[];
    let dividerInserted=false;
    for(let idx=0;idx<shown.length;idx++){
      const p=shown[idx];
      if(!dividerInserted&&favCount>0&&normalCount>0&&idx===favCount){
        blocks.push('<div class="fix27ProjectFavoriteDivider" aria-hidden="true"></div>');dividerInserted=true;
      }
      const stateCls=`${p.favorite?' isProjectFavorite':''}${p.lockEnabled?' hasProjectLock':''}`;
      if(p.secretMode){
        blocks.push(`<div class="card projectCard secretProjectCard${stateCls}" data-project-id="${p.id}" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')" aria-label="시크릿 프로젝트 열기">${coverHtml('')}${favButtonHtml(p)}${lockHtml(p)}${actionHtml(p,false)}</div>`);
        continue;
      }
      let cover='';if(p.coverImageId){try{cover=await getFile(p.coverImageId)||''}catch(_){cover=''}}
      if(p.projectType==='memo'){
        blocks.push(`<div class="card projectCard memoProjectCard${stateCls}" data-project-id="${p.id}" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')">${coverHtml(cover)}${favButtonHtml(p)}${lockHtml(p)}<div class="projectHead ${cover?'hasCover':''}">${cover?`<img class="projectCover" src="${cover}" alt="">`:''}<div class="projectTitleWrap"><h3>${esc(p.name)}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span></div><div class="projectMemoQuick" data-project-id="${p.id}" onclick="event.stopPropagation()"><textarea rows="1" placeholder="바로 메모..." onclick="event.stopPropagation()"></textarea></div>${actionHtml(p,true)}</div>`);
        continue;
      }
      if(p.projectType==='ledger'){
        blocks.push(`<div class="card projectCard ledgerProjectCard${stateCls}" data-project-id="${p.id}" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')">${coverHtml(cover)}${favButtonHtml(p)}${lockHtml(p)}<div class="ledgerProjectMain"><div class="projectTitleWrap"><h3>${esc(p.name)}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span><div class="projectDesc">${esc(p.desc||'설명 없음')}</div>${actionHtml(p,false)}</div></div>`);
        continue;
      }
      blocks.push(`<div class="card projectCard${stateCls}" data-project-id="${p.id}" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')">${coverHtml(cover)}${favButtonHtml(p)}${lockHtml(p)}<div class="projectHead ${cover?'hasCover':''}">${cover?`<img class="projectCover" src="${cover}" alt="">`:''}<div class="projectTitleWrap"><h3>${esc(p.name)}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span></div><div class="projectDesc">${esc(p.desc||'설명 없음')}</div>${expandedProjectStatsHtml(p)}${actionHtml(p,false)}</div>`);
    }
    const host=document.getElementById('projectList');
    if(host){
      host.innerHTML=blocks.length?blocks.join(''):'<div class="empty">새 프로젝트를 만들어 보세요.</div>';
      host.classList.toggle('fix27ProjectViewCards',getMode()==='cards');
      host.classList.toggle('fix27ProjectViewList',getMode()!=='cards');
    }
    toggleMore('projectMore',all.length,limits.projects);
    setTimeout(()=>{try{animateStagger(host)}catch(_){ }},20);
  };

  /* 기존 보기 전환 함수가 오래된 카드 순서를 기준으로 다시 꾸미지 않도록 마지막에서 교체 */
  window.fix27DecorateProjects=function(){
    const host=document.getElementById('projectList');if(!host)return;
    host.classList.toggle('fix27ProjectViewCards',getMode()==='cards');
    host.classList.toggle('fix27ProjectViewList',getMode()!=='cards');
  };
  window.setProjectViewMode=function(next){
    const mode=next==='cards'?'cards':'list';
    try{localStorage.setItem(VIEW_KEY,mode)}catch(_){ }
    document.querySelectorAll('.fix27ProjectViewToggle button[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===mode));
    fix27DecorateProjects();
  };

  /* 이미 그려진 목록이 있으면 새 규칙으로 즉시 한 번 갱신 */
  setTimeout(()=>{try{renderProjects()}catch(_){ }},0);
})();
