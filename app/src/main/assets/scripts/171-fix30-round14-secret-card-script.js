
(function(){
  function secretContentHtml(p){
    return `<div class="secretProjectInner"><div class="secretProjectMessage">시크릿 모드 중입니다</div><div class="projectActions secretProjectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button></div></div>`;
  }
  function secretLockHtml(p){
    return p.lockEnabled?'<span class="fix27ProjectLockBadge" aria-label="잠금 설정됨">🔒</span>':'';
  }
  function sanitizeSecretProjectCards(){
    const host=document.getElementById('projectList');
    if(!host)return;
    host.querySelectorAll(':scope > .projectCard[data-project-id]').forEach(card=>{
      const id=card.dataset.projectId;
      const p=(db.projects||[]).find(x=>x.id===id);
      if(!p||!p.secretMode){
        card.classList.remove('secretProjectCard');
        return;
      }
      card.className=`card projectCard secretProjectCard${p.favorite?' isProjectFavorite':''}${p.lockEnabled?' hasProjectLock':''}`;
      card.setAttribute('aria-label','시크릿 프로젝트 열기');
      card.setAttribute('onclick',`openProject('${p.id}')`);
      card.innerHTML=`${secretLockHtml(p)}${secretContentHtml(p)}`;
    });
  }
  window.fix30SanitizeSecretProjectCards=sanitizeSecretProjectCards;

  const renderBase=window.renderProjects;
  if(typeof renderBase==='function'){
    window.renderProjects=async function(){
      const r=await renderBase.apply(this,arguments);
      sanitizeSecretProjectCards();
      return r;
    };
  }

  const saveBase=window.saveProject;
  if(typeof saveBase==='function'){
    window.saveProject=async function(){
      const r=await saveBase.apply(this,arguments);
      sanitizeSecretProjectCards();
      return r;
    };
  }

  document.addEventListener('DOMContentLoaded',()=>sanitizeSecretProjectCards());
  setTimeout(sanitizeSecretProjectCards,0);
})();
