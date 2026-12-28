
(function(){
  const VIEW_KEY='storyhand_project_view_mode_v1';
  const getMode=()=>{try{return localStorage.getItem(VIEW_KEY)==='cards'?'cards':'list'}catch(_){return 'list'}};

  /* 생성/수정 모달에 즐겨찾기 설정 추가 */
  function installFavoriteField(obj){
    const card=document.getElementById('modalCard');
    if(!card||document.getElementById('pProjectFavorite'))return;
    const footer=[...card.querySelectorAll('.right')].pop();
    if(!footer)return;
    const p=(obj?.id?(db.projects||[]).find(x=>x.id===obj.id):null)||obj||{};
    const box=document.createElement('label');
    box.className='fix27ProjectFavoriteEditBox';
    box.innerHTML=`<input id="pProjectFavorite" type="checkbox" ${p.favorite?'checked':''}><span class="fix27ProjectFavoriteEditText"><b>즐겨찾기</b><span>설정하면 프로젝트 목록의 즐겨찾기 영역에 우선 표시됩니다.</span></span>`;
    /* 잠금/시크릿 박스가 있다면 그 위, 없으면 버튼 위에 배치 */
    const privacy=card.querySelector('.projectPrivacyBox');
    (privacy||footer).before(box);
    try{adjustModalPlacement()}catch(_){ }
  }

  const prevNewProject=window.newProject;
  if(typeof prevNewProject==='function'){
    window.newProject=async function(p){
      let obj=p;
      if(typeof obj==='string'){try{obj=decodeObj(obj)}catch(_){ }}
      const r=await prevNewProject.apply(this,arguments);
      setTimeout(()=>installFavoriteField(obj||{}),0);
      return r;
    };
  }

  const prevSaveProject=window.saveProject;
  if(typeof prevSaveProject==='function'){
    window.saveProject=async function(id){
      const fav=!!document.getElementById('pProjectFavorite')?.checked;
      const r=await prevSaveProject.apply(this,arguments);
      const saved=(db.projects||[]).find(x=>x.id===id);
      if(saved){
        saved.favorite=fav;
        try{persist()}catch(_){ }
        try{renderProjects()}catch(_){ }
      }
      return r;
    };
  }

  function orderedProjects(){
    const q=String(v('projectSearch')||'').toLowerCase();
    const sortMode=v('projectSort')||'latest';
    let arr=sortArr((db.projects||[]).filter(p=>{
      if(p.secretMode)return !q;
      return `${p.name||''} ${p.desc||''}`.toLowerCase().includes(q);
    }),sortMode);
    const fav=arr.filter(p=>!!p.favorite), normal=arr.filter(p=>!p.favorite);
    return {all:arr,ordered:fav.concat(normal),favCount:fav.length,normalCount:normal.length};
  }
  function lockHtml(p){return p.lockEnabled?'<span class="fix27ProjectLockBadge" aria-label="잠금 설정됨">🔒</span>':''}
  function coverHtml(src){return `<div class="fix27ProjectGridCover">${src?`<img src="${src}" alt="">`:''}</div>`}
  function actionHtml(p,three){
    if(p.secretMode)return `<div class="projectActions secretProjectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button></div>`;
    const base=`<button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button><button class="danger" onclick="event.stopPropagation();trashProject('${p.id}')">삭제</button>`;
    if(three)return `<div class="projectActions"><span class="memoCountInline" data-memo-count>메모 ${(db.quickMemos||[]).filter(x=>x.project===p.id).length}</span>${base}<button class="primary" type="button" onpointerdown="event.preventDefault()" onclick="event.stopPropagation();saveProjectCardMemo('${p.id}')">저장</button></div>`;
    return `<div class="projectActions">${base}</div>`;
  }

  /* 카드의 별 버튼을 완전히 없앤 최종 프로젝트 렌더러 */
  let projectListRenderVersion=0;
  window.renderProjects=async function(){
    const version=++projectListRenderVersion;
    const {all,ordered,favCount,normalCount}=orderedProjects();
    const shown=ordered.slice(0,limits.projects),blocks=[];
    let dividerInserted=false;
    for(let idx=0;idx<shown.length;idx++){
      const p=shown[idx];
      if(!dividerInserted&&favCount>0&&normalCount>0&&idx===favCount){
        blocks.push('<div class="fix27ProjectFavoriteDivider" aria-hidden="true"></div>');
        dividerInserted=true;
      }
      const stateCls=`${p.favorite?' isProjectFavorite':''}${p.lockEnabled?' hasProjectLock':''}`;
      if(p.secretMode){
        blocks.push(`<div class="card projectCard secretProjectCard${stateCls}" data-project-id="${p.id}" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')" aria-label="시크릿 프로젝트 열기">${coverHtml('')}${lockHtml(p)}${actionHtml(p,false)}</div>`);
        continue;
      }
      let cover='';
      if(p.coverImageId){try{cover=await getFile(p.coverImageId)||''}catch(_){cover=''}}
      if(p.projectType==='memo'){
        blocks.push(`<div class="card projectCard memoProjectCard${stateCls}" data-project-id="${p.id}" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')">${coverHtml(cover)}${lockHtml(p)}<div class="projectHead ${cover?'hasCover':''}">${cover?`<img class="projectCover" src="${cover}" alt="">`:''}<div class="projectTitleWrap"><h3>${esc(p.name)}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span></div><div class="projectMemoQuick" data-project-id="${p.id}" onclick="event.stopPropagation()"><textarea rows="1" placeholder="바로 메모..." onclick="event.stopPropagation()"></textarea></div>${actionHtml(p,true)}</div>`);
        continue;
      }
      blocks.push(`<div class="card projectCard${stateCls}" data-project-id="${p.id}" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')">${coverHtml(cover)}${lockHtml(p)}<div class="projectHead ${cover?'hasCover':''}">${cover?`<img class="projectCover" src="${cover}" alt="">`:''}<div class="projectTitleWrap"><h3>${esc(p.name)}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span></div><div class="projectDesc">${esc(p.desc||'설명 없음')}</div>${expandedProjectStatsHtml(p)}${actionHtml(p,false)}</div>`);
    }
    // A slower cover lookup must not overwrite a more recent list render.
    if(version!==projectListRenderVersion)return;
    const host=document.getElementById('projectList');
    if(host){
      host.innerHTML=blocks.length?blocks.join(''):'<div class="empty">새 프로젝트를 만들어 보세요.</div>';
      host.classList.toggle('fix27ProjectViewCards',getMode()==='cards');
      host.classList.toggle('fix27ProjectViewList',getMode()!=='cards');
    }
    toggleMore('projectMore',all.length,limits.projects);
    // 프로젝트 화면에서 목록으로 돌아올 때 카드 등장 애니메이션을 다시 걸지 않습니다.
    // 목록 내부의 버튼/탭/모달 등 기존 모션은 그대로 유지합니다.
  };

  setTimeout(()=>{try{renderProjects()}catch(_){ }},0);
})();
