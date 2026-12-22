
(function(){
  // 정렬 셀렉트(#settingsSort, #charactersSort 등)의 선택값을 프로젝트(db의 project.sortPrefs)에 저장해
  // 앱을 다시 시작하거나 백업·복원해도 고른 정렬 모드(특히 '직접 정렬순')와 순서가 유지되게 합니다.
  const SORT_KINDS=['settings','characters','relations','stories','timeline','images','sources'];
  const MANUAL_KINDS=new Set(['settings','characters','relations','stories','timeline']);
  const BASE_SORTS=['latest','oldest','name'];
  function validSort(kind,mode){return BASE_SORTS.includes(mode)||(mode==='manual'&&MANUAL_KINDS.has(kind))}
  function projectById(id){return (db&&Array.isArray(db.projects)?db.projects:[]).find(p=>p&&p.id===id)}
  function currentProject(){return projectById(currentProjectId)}
  function prefsOf(project){
    if(!project)return null;
    const raw=project.sortPrefs;
    if(!raw||typeof raw!=='object'||Array.isArray(raw))project.sortPrefs={};
    return project.sortPrefs;
  }
  function readPref(project,kind){
    const raw=project&&project.sortPrefs;
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return '';
    const mode=raw[kind];
    return validSort(kind,mode)?mode:'';
  }
  function savePref(kind,mode){
    if(!SORT_KINDS.includes(kind)||!validSort(kind,mode))return false;
    const p=currentProject();if(!p)return false;
    const prefs=prefsOf(p);
    if(prefs[kind]===mode)return false;
    prefs[kind]=mode;
    try{persist()}catch(_){ }
    return true;
  }
  function ensureManualOption(sel,kind){
    if(sel.querySelector('option[value="manual"]'))return;
    if(kind==='timeline')sel.insertAdjacentHTML('beforeend','<option value="manual">직접 정렬순</option>');
    else sel.insertAdjacentHTML('afterbegin','<option value="manual">직접 정렬순</option>');
  }
  function applyPrefs(project){
    if(!project)return;
    for(const kind of SORT_KINDS){
      const sel=document.getElementById(kind+'Sort');
      if(!sel)continue;
      const stored=readPref(project,kind);
      const mode=stored||'latest';
      if(mode==='manual')ensureManualOption(sel,kind);
      const has=[...sel.options].some(o=>o.value===mode);
      sel.value=has?mode:'latest';
      try{if(typeof syncAppSelect==='function')syncAppSelect(sel)}catch(_){ }
    }
  }
  function syncFromSelect(kind){
    if(!SORT_KINDS.includes(kind))return;
    const sel=document.getElementById(kind+'Sort');if(!sel)return;
    const p=currentProject();if(!p)return;
    const stored=readPref(p,kind)||'latest';
    const cur=sel.value||'latest';
    if(cur===stored)return;
    if(!validSort(kind,cur))return;
    // 저장값이 셀렉트에 아직 없는 상태(복원 전)라면 저장값을 덮어쓰지 않습니다.
    if(stored!=='latest'&&![...sel.options].some(o=>o.value===stored))return;
    savePref(kind,cur);
  }
  window.csSortPrefSave=savePref;

  // 사용자가 정렬 셀렉트를 바꾸면 즉시 저장합니다. (커스텀 셀렉트 클릭도 change 이벤트를 보냅니다.)
  document.addEventListener('change',function(e){
    const el=e.target;
    if(!el||el.tagName!=='SELECT'||typeof el.id!=='string')return;
    if(!el.id.endsWith('Sort'))return;
    const kind=el.id.slice(0,-4);
    if(!SORT_KINDS.includes(kind))return;
    savePref(kind,el.value);
    try{if(typeof syncAppSelect==='function')syncAppSelect(el)}catch(_){ }
  },true);

  // 코드에서 change 이벤트 없이 셀렉트 값을 바꾼 경우(예: 직접 정렬 버튼)도 렌더 시점에 감지해 저장합니다.
  if(typeof window.listData==='function'){
    const baseListData=window.listData;
    window.listData=function(kind){
      try{syncFromSelect(kind)}catch(_){ }
      return baseListData.apply(this,arguments);
    };
  }
  // 프로젝트를 열 때 저장된 정렬값을 먼저 셀렉트에 복원합니다. (원래 렌더가 v(kind+'Sort')를 읽기 전)
  if(typeof window.openProject==='function'){
    const baseOpenProject=window.openProject;
    window.openProject=function(id){
      try{applyPrefs(projectById(id))}catch(_){ }
      return baseOpenProject.apply(this,arguments);
    };
  }
  // 섹션이 다시 만들어지면(셀렉트 재생성) 현재 프로젝트의 저장값을 다시 적용합니다.
  if(typeof window.setupSections==='function'){
    const baseSetupSections=window.setupSections;
    window.setupSections=function(){
      const r=baseSetupSections.apply(this,arguments);
      try{if(currentProjectId)applyPrefs(projectById(currentProjectId))}catch(_){ }
      return r;
    };
  }
  // 백업 복원 등으로 db가 바뀐 뒤 renderAll()이 불릴 때도 복원된 프로젝트의 정렬값을 적용합니다.
  if(typeof window.renderAll==='function'){
    const baseRenderAll=window.renderAll;
    window.renderAll=function(){
      try{if(currentProjectId)applyPrefs(projectById(currentProjectId))}catch(_){ }
      return baseRenderAll.apply(this,arguments);
    };
  }

  window.csSortPrefs={SORT_KINDS,validSort,readPref,savePref,applyPrefs,syncFromSelect};
})();
