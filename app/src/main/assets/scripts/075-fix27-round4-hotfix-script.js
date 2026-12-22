
(()=>{
  const FAN='fanwork';

  function ensureCreativeWorksSection(){
    const view=document.getElementById('projectView');
    if(!view)return null;
    let sec=document.getElementById('projectCreativeWorks');
    if(!sec){
      sec=document.createElement('div');
      sec.id='projectCreativeWorks';
      sec.className='subsec hidden';
      view.appendChild(sec);
    }
    if(!sec.dataset.ready){
      sec.dataset.ready='1';
      sec.innerHTML=`<div class="toolbar"><div><h3 style="margin:0 0 4px">창작물</h3><div class="meta" id="creativeWorksCount">타 사이트 창작물 번역·링크·이미지 보관소</div></div><button class="primary" type="button" onclick="newCreativeWork()">+ 새 항목</button></div><div class="toolbar"><input id="creativeWorksSearch" class="search" placeholder="제목 / 태그 / 내용 검색..." oninput="renderCreativeWorks()"><div class="right"><select id="creativeWorksType" class="filterSel" onchange="renderCreativeWorks()"><option value="">전체 유형</option><option value="text">글</option><option value="image">이미지</option></select><select id="creativeWorksSort" class="sorter" onchange="renderCreativeWorks()"><option value="latest">최신순</option><option value="oldest">오래된 순</option><option value="name">이름순</option></select></div></div><div id="creativeWorksList" class="stack"></div>`;
      try{syncAppSelect(document.getElementById('creativeWorksType'));syncAppSelect(document.getElementById('creativeWorksSort'))}catch(_){ }
    }
    return sec;
  }

  function openCreativeWorksTab(){
    const sec=ensureCreativeWorksSection();
    const btn=document.getElementById('fix27CreativeWorksTab');
    if(!sec||!btn)return;
    document.querySelectorAll('#projectView .subtabs button').forEach(x=>x.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('#projectView .subsec').forEach(x=>x.classList.add('hidden'));
    sec.classList.remove('hidden');
    if(typeof window.renderCreativeWorks==='function')window.renderCreativeWorks();
  }

  function syncCreativeWorksTab(projectId){
    const p=(db.projects||[]).find(x=>x.id===projectId);
    const tabs=document.querySelector('#projectView .subtabs');
    if(!tabs||!p)return;

    let btn=document.getElementById('fix27CreativeWorksTab');
    if(p.projectType!==FAN){
      if(btn)btn.classList.add('hidden');
      document.getElementById('projectCreativeWorks')?.classList.add('hidden');
      return;
    }

    if(!btn){
      btn=document.createElement('button');
      btn.id='fix27CreativeWorksTab';
      btn.type='button';
      btn.dataset.subtab='creativeWorks';
      btn.textContent='창작물';
      btn.onclick=e=>{e.preventDefault();e.stopPropagation();openCreativeWorksTab()};
    }
    btn.classList.remove('hidden');
    const history=document.getElementById('fix26HistoryTab');
    // DOM 위치가 실제로 틀린 경우에만 이동한다. 반복 재삽입/MutationObserver는 사용하지 않는다.
    if(history){
      if(btn.parentElement!==tabs || btn.nextElementSibling!==history)tabs.insertBefore(btn,history);
    }else if(btn.parentElement!==tabs){
      tabs.appendChild(btn);
    }
    ensureCreativeWorksSection();
  }

  // 프로젝트 렌더 완료와 같은 턴에서 탭을 보강해, 화면이 뜬 뒤 다시 재배치되는 깜박임을 만들지 않는다.
  const baseOpenProject=openProject;
  openProject=function(id){
    const r=baseOpenProject(id);
    if(r&&typeof r.then==='function') return r.then(v=>{syncCreativeWorksTab(id);return v});
    syncCreativeWorksTab(id);
    return r;
  };

  // 현재 프로젝트가 열린 상태에서 APK가 재개되는 경우만 한 번 보강.
  if(currentProjectId){
    setTimeout(()=>syncCreativeWorksTab(currentProjectId),250);
  }
})();
