
(function(){
  const TYPE_ORDER=['advanced','general','short','fanwork','sns','diary','ledger','memo'];
  const TYPE_NOTE={
    advanced:'세계관, 캐릭터, 설정, 이야기 등을 자유롭게 구성하는 창작 공간입니다.',
    general:'기본 창작용 프로젝트입니다. 음악·동영상을 제외한 주요 기능을 사용할 수 있습니다.',
    short:'단편 작업용 간소화 프로젝트입니다. 관계도와 타임라인을 숨기고 핵심 기능만 보여줍니다.',
    fanwork:'원작 정보를 함께 관리하는 2차 창작 전용 프로젝트입니다.',
    sns:'타래를 나눠 짧은 기록을 이어 쓰는 SNS형 프로젝트입니다.',
    diary:'날짜 중심으로 기록하는 일기장 프로젝트입니다.',
    ledger:'수입·지출과 메모를 함께 관리하는 가계부 프로젝트입니다.',
    memo:'빠르게 메모를 쌓아두는 간단 메모 전용 프로젝트입니다.',
  };

  function ensureTypeHelper(sel){
    if(!sel || !sel.parentNode) return null;
    let helper=document.getElementById('ptypeHelperNote');
    const appBtn=sel.parentNode.querySelector('.appSelectButton');
    const baseNote=sel.parentNode.querySelector('.note:not(#ptypeHelperNote)');
    if(!helper){
      helper=document.createElement('div');
      helper.id='ptypeHelperNote';
      helper.className='note snsTypeHelperNote';
    }
    const anchor=baseNote || appBtn || sel;
    if(anchor && helper.previousElementSibling!==anchor){
      anchor.insertAdjacentElement('afterend', helper);
    }
    return helper;
  }

  function syncProjectTypeUi(){
    const sel=document.getElementById('ptype');
    if(!sel) return;
    /* 프로젝트 유형용 커스텀 버튼만 정리한다. 같은 모달의 원작 종류/대표 이미지 버튼은 건드리지 않는다. */
    const typeButtons=[...sel.parentNode.children].filter(el=>el.classList?.contains('appSelectButton'));
    if(typeButtons.length>1){
      typeButtons.slice(1).forEach(btn=>btn.remove());
    }
    const current=sel.value||sel.dataset.selected||'';
    const options=[...sel.options];
    const map=new Map(options.map(o=>[o.value,o]));
    TYPE_ORDER.forEach(key=>{ const o=map.get(key); if(o) sel.appendChild(o); });
    if(current && map.has(current)) sel.value=current;
    const editing=sel.closest('#modalCard')?.querySelector('h2')?.textContent.trim()==='프로젝트 수정';
    if(editing)document.getElementById('ptypeHelperNote')?.remove();
    const helper=editing?null:ensureTypeHelper(sel);
    const prev=sel.onchange;
    sel.onchange=function(ev){
      if(typeof prev==='function') prev.call(this,ev);
      const val=sel.value||'general';
      if(helper) helper.textContent=TYPE_NOTE[val] || '프로젝트 유형 설명이 없습니다.';
      sel.dataset.selected=val;
      try{syncAppSelect(sel)}catch(_){ }
    };
    sel.onchange();
  }

  const _newProjectRound13=window.newProject;
  window.newProject=async function(){
    const r=await _newProjectRound13.apply(this,arguments);
    setTimeout(syncProjectTypeUi,0);
    setTimeout(syncProjectTypeUi,120);
    return r;
  };

  function typeLabel(value){
    return ({advanced:'작품',general:'작품',short:'작품',fanwork:'2차 창작',sns:'SNS 프로젝트',diary:'일기장',ledger:'가계부',memo:'메모장'})[value] || value;
  }

  window.openSnsQuotePicker=function(){
    const SNS='sns';
    const quoteKinds=['settings','characters','relations','stories','serials'];
    const quoteKindLabel=k=>({settings:'설정',characters:'캐릭터',relations:'관계도',stories:'썰 / 장문',serials:'연재본'}[k]||k);
    const quoteTitle=(k,x)=>k==='characters'?(x?.name||'이름 없음'):(x?.title||x?.episode||'제목 없음');
    const quoteSnippet=(k,x)=>{
      if(!x) return '';
      if(k==='characters') return x.summary||x.memo||x.desc||x.profile||'';
      if(k==='relations') return x.note||x.desc||x.memo||'';
      return x.body||x.note||x.desc||x.summary||'';
    };
    const internalQuote=!studioSnsTabActive()&&currentProjectType()!==SNS;
    const projects=(db.projects||[]).filter(p=>studioCreativeType(p.projectType)&&studioSnsSourceAllowed(p.id));
    const groups=projects.map(p=>{
      const cats=[];
      let total=0;
      for(const k of quoteKinds){
        const arr=(db[k]||[]).filter(x=>x.project===p.id);
        if(!arr.length) continue;
        total+=arr.length;
        cats.push(`<details class="selectExportSubgroup snsQuoteCategory"><summary><span>${esc(quoteKindLabel(k))}</span><span class="meta">${arr.length}개</span></summary><div class="snsQuoteCategoryBody"><div class="snsQuoteDocList">${arr.map(x=>`<button type="button" class="snsQuoteDoc" onclick="chooseSnsQuote('${p.id}','${k}','${x.id}')"><b>${esc(quoteTitle(k,x))}</b>${quoteSnippet(k,x)?`<div class="meta">${esc(String(quoteSnippet(k,x)).slice(0,100))}</div>`:''}</button>`).join('')}</div></div></details>`);
      }
      if(!cats.length) return '';
      return `<section class="snsQuoteProjectGroup"><div class="snsQuoteProjectHeader"><div class="snsQuoteProjectTitle">${esc(p.name)}</div><div class="snsQuoteProjectMeta">${esc(typeLabel(p.projectType))} · ${total}개 자료</div></div>${cats.join('')}</section>`;
    }).filter(Boolean).join('');
    openModal(`<div class="stack"><h2>자료 인용</h2><div class="note">${internalQuote?'현재 프로젝트의 설정 · 캐릭터 · 관계도 · 장문 · 연재본을 인용할 수 있습니다.':'현재 프로젝트와 연결된 프로젝트의 설정 · 캐릭터 · 관계도 · 장문 · 연재본을 인용할 수 있습니다.'}</div>${groups||'<div class="empty">인용할 수 있는 자료가 없습니다.</div>'}<div class="right"><button onclick="closeModal()">닫기</button></div></div>`);
  };

  function isSnsProjectOpen(){
    try{ return !!currentProjectId && currentProjectType && currentProjectType()==='sns'; }catch(_){ return false; }
  }
  function updateSnsTrashLabels(){
    const tab=document.getElementById('backupTrashTrashBtn');
    const sec=document.getElementById('trash');
    const h=sec?.querySelector('.toolbar h2');
    const action=sec?.querySelector('.toolbar button.danger');
    if(isSnsProjectOpen()){
      if(tab&&tab.textContent!=='타래 삭제') tab.textContent='타래 삭제';
      if(h&&h.textContent!=='SNS 타래 삭제') h.textContent='SNS 타래 삭제';
      if(action&&action.textContent!=='선택 삭제') action.textContent='선택 삭제';
    }else{
      if(tab&&tab.textContent!=='휴지통') tab.textContent='휴지통';
    }
  }
  let syncQueued=false;
  function queueSnsLabelSync(){
    if(syncQueued) return;
    syncQueued=true;
    requestAnimationFrame(()=>{ syncQueued=false; updateSnsTrashLabels(); });
  }

  const _openProjectRound13=window.openProject;
  window.openProject=async function(){ const r=await _openProjectRound13.apply(this,arguments); updateSnsTrashLabels(); return r; };
  const _closeProjectRound13=window.closeProject;
  window.closeProject=function(){ return _closeProjectRound13.apply(this,arguments); };
  const _renderTrashRound13=window.renderTrash;
  window.renderTrash=function(){ const r=_renderTrashRound13.apply(this,arguments); queueSnsLabelSync(); return r; };
  document.getElementById('backupTrashTrashBtn')?.addEventListener('click',updateSnsTrashLabels);
  document.addEventListener('DOMContentLoaded',queueSnsLabelSync);
  setTimeout(queueSnsLabelSync,0);
  /* 전역 MutationObserver는 화면 갱신마다 다시 라벨 동기화를 유발해 깜박임/재렌더 원인이 될 수 있어 제거.
     open/close/renderTrash/click 훅만으로 필요한 시점에 동기화한다. */
})();
