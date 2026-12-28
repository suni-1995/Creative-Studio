
(()=>{
  const FAN='fanwork';
  const currentProject=()=> (db.projects||[]).find(p=>p.id===currentProjectId);

  function normalizeMemoCountPills(){
    document.querySelectorAll('.memoProjectCard .memoCountInline').forEach(el=>{
      const m=(el.textContent||'').match(/메모\s*(\d+)\s*개?/);
      if(m)el.textContent=`메모 ${m[1]}`;
    });
  }

  const __fix27FeedbackRenderProjects=window.renderProjects;
  window.renderProjects=async function(...args){
    const r=await __fix27FeedbackRenderProjects.apply(this,args);
    normalizeMemoCountPills();
    return r;
  };
  if(typeof window.saveProjectCardMemo==='function'){
    const __fix27FeedbackSaveCardMemo=window.saveProjectCardMemo;
    window.saveProjectCardMemo=async function(...args){
      const r=await __fix27FeedbackSaveCardMemo.apply(this,args);
      normalizeMemoCountPills();
      return r;
    };
  }

  function ensureCreativeWorksSection(){
    let sec=document.getElementById('projectCreativeWorks');
    if(!sec){
      sec=document.createElement('div');sec.id='projectCreativeWorks';sec.className='subsec hidden';
      document.getElementById('projectView')?.appendChild(sec);
    }
    if(!sec.querySelector('#creativeWorksList')){
      sec.innerHTML=`<div class="toolbar"><div><h3 style="margin:0 0 4px">창작물</h3><div class="meta" id="creativeWorksCount">타 사이트 창작물 번역·링크·이미지 보관소</div></div><button class="primary" type="button" onclick="newCreativeWork()">+ 새 항목</button></div><div class="toolbar"><input id="creativeWorksSearch" class="search" placeholder="제목 / 태그 / 내용 검색..." oninput="renderCreativeWorks()"><div class="right"><select id="creativeWorksType" class="filterSel" onchange="renderCreativeWorks()"><option value="">전체 유형</option><option value="text">글</option><option value="image">이미지</option></select><select id="creativeWorksSort" class="sorter" onchange="renderCreativeWorks()"><option value="latest">최신순</option><option value="oldest">오래된 순</option><option value="name">이름순</option></select></div></div><div id="creativeWorksList" class="stack"></div>`;
      try{syncAppSelect(document.getElementById('creativeWorksType'));syncAppSelect(document.getElementById('creativeWorksSort'))}catch(_){ }
    }
    return sec;
  }

  function ensureCreativeWorksTab(){
    const tabs=document.querySelector('#projectView .subtabs');if(!tabs)return null;
    let btn=document.getElementById('fix27CreativeWorksTab');
    if(!btn){btn=document.createElement('button');btn.id='fix27CreativeWorksTab';btn.type='button';btn.dataset.subtab='creativeWorks';btn.textContent='창작물'}
    btn.onclick=()=>{
      document.querySelectorAll('#projectView .subtabs button').forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('#projectView .subsec').forEach(x=>x.classList.add('hidden'));
      ensureCreativeWorksSection().classList.remove('hidden');
      if(typeof window.renderCreativeWorks==='function')window.renderCreativeWorks();
      window.scrollTo(0,0);
    };
    const history=document.getElementById('fix26HistoryTab');
    if(history)tabs.insertBefore(btn,history);else tabs.appendChild(btn);
    return btn;
  }

  function renderFanworkOriginHome(){
    const p=currentProject();
    const hero=document.querySelector('#projectView .hero');
    if(!hero)return;
    hero.querySelector('.fanworkOriginHomeBox')?.remove();
    if(p?.projectType!==FAN)return;
    const title=(p.originalTitle||'').trim()||'미기재';
    const kind=(p.originalKind||'').trim()||'미기재';
    const note=(p.originalNote||'').trim()||'미기재';
    const box=document.createElement('div');box.className='fanworkOriginHomeBox';
    box.innerHTML=`<div class="fanworkOriginHomeTitle"><span>원작 정보</span><span class="meta">2차 창작 기준</span></div><div class="fanworkOriginHomeGrid"><div class="fanworkOriginHomeCell"><span>원작명</span><b>${esc(title)}</b></div><div class="fanworkOriginHomeCell"><span>원작 종류</span><b>${esc(kind)}</b></div><div class="fanworkOriginHomeCell noteCell"><span>간단 메모</span><b>${esc(note)}</b></div></div>`;
    hero.appendChild(box);
  }

  function syncFanworkHomeUi(){
    const p=currentProject(), fan=p?.projectType===FAN;
    const btn=ensureCreativeWorksTab();ensureCreativeWorksSection();
    if(btn)btn.classList.toggle('hidden',!fan);
    if(fan){
      const history=document.getElementById('fix26HistoryTab');
      if(history&&btn?.parentElement===history.parentElement)history.parentElement.insertBefore(btn,history);
    }
    renderFanworkOriginHome();
    normalizeMemoCountPills();
  }

  const __fix27FeedbackVisible=window.projectTypeVisibleTabs;
  if(typeof __fix27FeedbackVisible==='function')window.projectTypeVisibleTabs=function(type){
    const a=__fix27FeedbackVisible(type)||[];
    if(type===FAN&&!a.includes('creativeWorks'))a.push('creativeWorks');
    return a;
  };

  const __fix27FeedbackOpenProject=window.openProject;
  window.openProject=async function(...args){
    const r=await __fix27FeedbackOpenProject.apply(this,args);
    // 프로젝트 화면이 표시된 뒤 다시 레이아웃을 건드리지 않도록 한 번만 즉시 동기화합니다.
    syncFanworkHomeUi();
    return r;
  };

  // 프로젝트 수정/저장 뒤에도 원작 필드 값을 보존하고 첫 화면 표시를 갱신합니다.
  const __fix27FeedbackSaveProject=window.saveProject;
  window.saveProject=async function(id){
    const title=document.getElementById('pOriginalTitle')?.value;
    const kind=document.getElementById('pOriginalKind')?.value;
    const note=document.getElementById('pOriginalNote')?.value;
    const selected=document.getElementById('ptype')?.value;
    const before=(db.projects||[]).find(p=>p.id===id);
    const r=await __fix27FeedbackSaveProject(id);
    const p=(db.projects||[]).find(x=>x.id===id);
    if(p&&(before?.projectType===FAN||selected===FAN||p.projectType===FAN)){
      p.projectType=FAN;
      if(title!==undefined)p.originalTitle=title;
      if(kind!==undefined)p.originalKind=kind;
      if(note!==undefined)p.originalNote=note;
      persist();
      if(currentProjectId===id)syncFanworkHomeUi();
    }
    return r;
  };

  normalizeMemoCountPills();
  ensureCreativeWorksTab();ensureCreativeWorksSection();syncFanworkHomeUi();
})();
