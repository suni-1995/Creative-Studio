
// ===== fix25 hotfix: 3차 테스트 프로젝트 목록 복구 =====
(function(){
  // 프로젝트 목록은 프로젝트 내부 직접정렬과 완전히 분리해서 렌더링합니다.
  renderProjects=async function(){
    const host=document.getElementById('projectList');
    if(!host)return;
    const q=String(v('projectSearch')||'').toLowerCase();
    const mode=v('projectSort')||'latest';
    let arr=[];
    try{
      arr=sortArr((db.projects||[]).filter(p=>{
        if(p.secretMode)return !q;
        return `${p.name||''} ${p.desc||''}`.toLowerCase().includes(q);
      }),mode);
    }catch(err){
      console.error('renderProjects sort fallback',err);
      arr=(db.projects||[]).slice().sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));
    }
    const shown=arr.slice(0,limits.projects),blocks=[];
    for(const p of shown){
      try{
        if(p.secretMode){
          blocks.push(`<div class="card projectCard secretProjectCard" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')" aria-label="시크릿 프로젝트 열기"><div class="projectActions secretProjectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button></div></div>`);
          continue;
        }
        let cover='';
        if(p.coverImageId){try{cover=await getFile(p.coverImageId)||''}catch(_){cover=''}}
        if(p.projectType==='memo'){
          const count=(db.quickMemos||[]).filter(x=>x.project===p.id).length;
          blocks.push(`<div class="card projectCard memoProjectCard" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')"><div class="projectHead"><div class="projectTitleWrap"><h3>${esc(p.name||'제목 없음')}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span></div><div class="projectMemoQuick" data-project-id="${p.id}" onclick="event.stopPropagation()"><textarea rows="1" placeholder="여기에 바로 메모를 작성해 주세요." onclick="event.stopPropagation()"></textarea></div><div class="projectActions"><span class="memoCountInline" data-memo-count>메모 ${count}</span><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button><button class="danger" onclick="event.stopPropagation();trashProject('${p.id}')">삭제</button><button class="primary" type="button" onpointerdown="event.preventDefault()" onclick="event.stopPropagation();saveProjectCardMemo('${p.id}')">저장</button></div></div>`);
          continue;
        }
        if(p.projectType==='ledger'){
          blocks.push(`<div class="card projectCard ledgerProjectCard" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')"><div class="ledgerProjectMain"><div class="projectTitleWrap"><h3>${esc(p.name||'제목 없음')}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span><div class="projectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button><button class="danger" onclick="event.stopPropagation();trashProject('${p.id}')">삭제</button></div></div></div>`);
          continue;
        }
        blocks.push(`<div class="card projectCard" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')"><div class="projectHead ${cover?'hasCover':''}">${cover?`<img class="projectCover" src="${cover}" alt="">`:''}<div class="projectTitleWrap"><h3>${esc(p.name||'제목 없음')}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span></div><div class="projectDesc">${esc(p.desc||'설명 없음')}</div>${expandedProjectStatsHtml(p)}<div class="projectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button><button class="danger" onclick="event.stopPropagation();trashProject('${p.id}')">삭제</button></div></div>`);
      }catch(err){
        console.error('project card fallback',p?.id,err);
        // 특정 카드의 부가 정보에 문제가 있어도 프로젝트 자체는 열 수 있게 남깁니다.
        if(p?.id)blocks.push(`<div class="card projectCard" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')"><div class="projectHead"><div class="projectTitleWrap"><h3>${esc(p.name||'프로젝트')}</h3></div><span class="typeBadge">${esc(projectTypeLabel(p.projectType)||'프로젝트')}</span></div><div class="projectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button>${p.secretMode?'':`<button class="danger" onclick="event.stopPropagation();trashProject('${p.id}')">삭제</button>`}</div></div>`);
      }
    }
    host.innerHTML=blocks.length?blocks.join(''):'<div class="empty">새 프로젝트를 만들어 보세요.</div>';
    try{toggleMore('projectMore',arr.length,limits.projects)}catch(_){ }
    try{setTimeout(()=>animateStagger(host),20)}catch(_){ }
  };

  // 프로젝트가 열리지 않은 상태에서는 계층형 정렬 초기화를 수행하지 않습니다.
  if(!currentProjectId){
    if(window.fix25HierSortState){
      window.fix25HierSortState.top={settings:false,characters:false,stories:false};
      window.fix25HierSortState.inner={kind:'',key:''};
    }
  }
  setTimeout(()=>{try{window.renderProjects?.()}catch(_){ }},0);
})();
