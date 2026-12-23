// ===== v2.5.1: 연재본 떡밥 노트 선택모드 =====
// - 떡밥 카드를 길게 탭하면 공용 bulkSelection 선택모드로 들어간다(개별 타임라인 선택모드 v2.4.1과 같은 표시·동작).
// - 선택모드에서는 짧은 탭으로 선택 토글, 하단 액션 바 4버튼: 취소 / PDF 내보내기 / 선택 삭제 / 상태 변경.
// - 상태 변경은 떡밥 전용 상태(미회수/진행중/회수완료/폐기)로 일괄 변경한다.
// - 떡밥 노트를 벗어나거나(회차 목록 전환·탭 전환·뒤로가기) 직접 정렬로 바꾸면 선택모드를 해제한다.
(function(){
  'use strict';
  const KIND='foreshadows';

  function sfModule(){ return window.csSerialForeshadows||null; }
  function sfState(){ const m=sfModule(); return m&&m.state?m.state:null; }
  function sfRerenderNotes(){ try{ sfModule()?.sfRenderNotes?.(); }catch(_){ } }
  function bulkApiActive(){ return typeof bulkSelection!=='undefined'&&bulkSelection&&bulkSelection.active; }
  function hasForeshadowSelection(){
    if(!bulkApiActive()) return false;
    for(const t of bulkSelection.items.values()) if(t&&t.kind===KIND) return true;
    return false;
  }
  function selectedForeshadowIds(){
    const out=[];
    if(typeof bulkSelection==='undefined'||!bulkSelection) return out;
    for(const t of bulkSelection.items.values()) if(t&&t.kind===KIND&&t.id) out.push(t.id);
    return out;
  }
  function cancelForeshadowSelection(){
    if(!hasForeshadowSelection()) return false;
    try{ cancelBulkSelection(); }catch(_){ }
    return true;
  }
  window.sfHasNoteSelection=hasForeshadowSelection;
  window.sfCancelNoteSelection=cancelForeshadowSelection;

  /* ------------------------------------------------------------------ *
   *  1) 카드를 공용 bulkSelection의 선택 대상으로 등록
   * ------------------------------------------------------------------ */
  const prevParseBulkTarget=window.parseBulkTarget;
  window.parseBulkTarget=function(el){
    if(el&&typeof el.getAttribute==='function'&&el.getAttribute('data-bulk-kind')===KIND){
      const id=el.getAttribute('data-bulk-id')||'';
      if(id) return {kind:KIND,id};
    }
    return typeof prevParseBulkTarget==='function'?prevParseBulkTarget.apply(this,arguments):null;
  };

  function decorateNoteCards(root){
    const scope=root&&typeof root.querySelectorAll==='function'?root:document;
    const cards=[];
    if(scope!==document&&typeof scope.matches==='function'&&scope.matches('.sfCard[data-sf-id]')) cards.push(scope);
    scope.querySelectorAll?.('.sfCard[data-sf-id]').forEach(c=>cards.push(c));
    if(!cards.length) return;
    const st=sfState();
    const manual=!!(st&&st.sort==='manual');
    const active=bulkApiActive();
    for(const card of cards){
      const id=card.getAttribute('data-sf-id');
      if(!id) continue;
      if(manual){
        // 직접 정렬 중에는 선택모드를 쓰지 않는다.
        card.classList.remove('bulkSelectable','bulkSelected');
        card.removeAttribute('data-bulk-kind'); card.removeAttribute('data-bulk-id');
        continue;
      }
      card.setAttribute('data-bulk-kind',KIND);
      card.setAttribute('data-bulk-id',id);
      card.classList.add('bulkSelectable');
      const on=!!(active&&bulkSelection.items.has(bulkKey(KIND,id)));
      card.classList.toggle('bulkSelected',on);
    }
  }
  const prevDecorateBulkSelectable=window.decorateBulkSelectable;
  window.decorateBulkSelectable=function(root){
    const r=typeof prevDecorateBulkSelectable==='function'?prevDecorateBulkSelectable.apply(this,arguments):undefined;
    try{ decorateNoteCards(root); }catch(_){ }
    return r;
  };

  /* ------------------------------------------------------------------ *
   *  2) 하단 액션 바 — 상태 변경 버튼을 떡밥 전용으로 전환
   * ------------------------------------------------------------------ */
  let origStatusBtnOnclick=null, origStatusBtnText=null, statusBtnBound=false;
  function ensureStatusBtn(bar){
    let btn=bar.querySelector('#studioBulkStatusBtn');
    if(!btn){
      btn=document.createElement('button');
      btn.type='button'; btn.id='studioBulkStatusBtn'; btn.textContent='상태 변경';
      btn.style.gridColumn='1 / -1';
      bar.querySelector('.right')?.appendChild(btn);
      statusBtnBound=false;
    }
    if(!statusBtnBound){ origStatusBtnOnclick=btn.onclick; origStatusBtnText=btn.textContent; statusBtnBound=true; }
    return btn;
  }
  function openNoteBulkStatus(){
    const pid=typeof currentProjectId==='string'?currentProjectId:'';
    const mod=sfModule();
    if(!mod||!pid) return;
    const STATUS=mod.STATUS||{open:'미회수',progress:'진행중',resolved:'회수완료',dropped:'폐기'};
    const keys=mod.STATUS_KEYS||['open','progress','resolved','dropped'];
    const targets=selectedForeshadowIds().map(id=>getDoc(KIND,id)).filter(x=>x&&x.project===pid);
    if(!targets.length) return;
    const cur=targets.every(x=>x.status===targets[0].status)?targets[0].status:'';
    // openModal은 다른 선택모드를 해제하므로 대상은 미리 붙잡아 둔다.
    openModal(`<div class="stack sfBulkStatusModal">
      <h2>상태 일괄 변경</h2>
      <div class="meta">${targets.length}개 떡밥 · 내용과 분류는 유지됩니다.</div>
      <div class="stack"><div class="meta">떡밥 노트 · ${targets.length}개</div>
        <select id="sfBulkStatusSelect" aria-label="변경할 떡밥 상태">${keys.map(k=>`<option value="${esc(k)}" ${cur===k?'selected':''}>${esc(STATUS[k]||k)}</option>`).join('')}</select>
      </div>
      <div class="right"><button type="button" onclick="closeModal()">취소</button><button type="button" class="primary" id="sfBulkStatusSave">변경</button></div>
    </div>`);
    const save=document.getElementById('sfBulkStatusSave');
    if(save) save.onclick=function(){
      if(currentProjectId!==pid) return alert('프로젝트가 변경되었습니다.');
      const val=document.getElementById('sfBulkStatusSelect')?.value;
      if(!keys.includes(val)) return;
      let changed=0;
      for(const t of targets){
        const live=getDoc(KIND,t.id);
        if(!live||live.project!==pid) continue;
        if(live.status!==val){ live.status=val; changed++; }
      }
      if(!changed){ closeModal(); return; }
      persist();
      closeModal();
      try{ cancelBulkSelection(); }catch(_){ }
      sfRerenderNotes();
      alert(`${changed}개 떡밥의 상태를 변경했습니다.`);
    };
  }
  window.sfOpenNoteBulkStatus=openNoteBulkStatus;

  const prevUpdateBulkUI=window.updateBulkUI;
  window.updateBulkUI=function(){
    const r=typeof prevUpdateBulkUI==='function'?prevUpdateBulkUI.apply(this,arguments):undefined;
    try{
      const bar=document.getElementById('bulkSelectBar');
      if(!bar) return r;
      const btn=ensureStatusBtn(bar);
      if(bulkApiActive()&&hasForeshadowSelection()){
        btn.hidden=false;
        btn.style.setProperty('display','','important');
        btn.textContent='상태 변경';
        btn.onclick=openNoteBulkStatus;
      }else{
        // 다른 항목(개별 타임라인 등)의 선택모드에서는 원래 상태 변경 버튼으로 되돌린다.
        if(btn.onclick===openNoteBulkStatus){
          btn.onclick=origStatusBtnOnclick;
          if(origStatusBtnText!=null) btn.textContent=origStatusBtnText;
        }
      }
    }catch(_){ }
    return r;
  };

  /* ------------------------------------------------------------------ *
   *  3) 선택 삭제 — v2.5.3: 단일 삭제(sfDeleteNote)와 같이 휴지통으로 이동(소프트 삭제)
   *     다른 항목들의 선택 삭제와 같은 안내 문구('휴지통으로 이동')를 쓰고,
   *     db.trash에 원래 프로젝트·화/캐릭터 연결을 그대로 보관해 휴지통에서 복구/영구삭제한다.
   * ------------------------------------------------------------------ */
  const prevDeleteBulkSelection=window.deleteBulkSelection;
  window.deleteBulkSelection=function(){
    if(!hasForeshadowSelection()){
      return typeof prevDeleteBulkSelection==='function'?prevDeleteBulkSelection.apply(this,arguments):undefined;
    }
    const ids=new Set(selectedForeshadowIds());
    const arr=[...ids].map(id=>getDoc(KIND,id)).filter(Boolean);
    if(!arr.length){ try{ cancelBulkSelection(); }catch(_){ } return; }
    if(!confirm(`${arr.length}개 항목을 휴지통으로 이동하시겠습니까?`)) return;
    if(!Array.isArray(db.trash)) db.trash=[];
    for(const note of arr){
      db.trash.unshift({id:uid(),kind:KIND,data:note,deletedAt:Date.now()});
    }
    db.foreshadows=(db.foreshadows||[]).filter(x=>!ids.has(x.id));
    persist();
    try{ cancelBulkSelection(); }catch(_){ }
    try{ if(typeof renderTrash==='function') renderTrash(); }catch(_){ }
    sfRerenderNotes();
  };

  /* ------------------------------------------------------------------ *
   *  4) 필터·정렬·모드 전환 시 선택모드 해제
   * ------------------------------------------------------------------ */
  for(const name of ['sfSetNoteStatus','sfSetNoteFolder','sfSetNoteQuery']){
    const prev=window[name];
    if(typeof prev==='function'){
      window[name]=function(){
        cancelForeshadowSelection();
        return prev.apply(this,arguments);
      };
    }
  }
  const prevNoteSort=window.sfSetNoteSort;
  if(typeof prevNoteSort==='function'){
    window.sfSetNoteSort=function(s){
      cancelForeshadowSelection();
      const r=prevNoteSort.apply(this,arguments);
      try{ decorateNoteCards(document.getElementById('sfNotesList')||document); }catch(_){ }
      return r;
    };
  }
  const prevSetSerialMode=window.sfSetSerialMode;
  if(typeof prevSetSerialMode==='function'){
    window.sfSetSerialMode=function(mode){
      const next=mode==='notes'?'notes':'list';
      if(next!=='notes') cancelForeshadowSelection();
      return prevSetSerialMode.apply(this,arguments);
    };
  }
  // 내부 sfSetSerialMode 호출까지 포함해 떡밥 노트(.sfNotesMode)를 벗어나면 선택모드를 해제한다.
  (function watchNotesMode(){
    const host=document.getElementById('projectSerials');
    if(!host||typeof MutationObserver==='undefined') return;
    let wasNotes=host.classList.contains('sfNotesMode');
    try{
      const mo=new MutationObserver(()=>{
        const notes=host.classList.contains('sfNotesMode');
        if(notes===wasNotes) return;
        wasNotes=notes;
        if(!notes) cancelForeshadowSelection();
        else try{ decorateNoteCards(host); }catch(_){ }
      });
      mo.observe(host,{attributes:true,attributeFilter:['class','style']});
    }catch(_){ }
  })();

  /* ------------------------------------------------------------------ *
   *  5) 뒤로가기 — 선택모드 중에는 선택모드를 먼저 해제
   * ------------------------------------------------------------------ */
  const prevHandleNativeBack=window.handleNativeBack;
  window.handleNativeBack=function(){
    const modal=document.getElementById('modal');
    if(modal&&!modal.classList.contains('hidden')) return typeof prevHandleNativeBack==='function'?prevHandleNativeBack.apply(this,arguments):'handled';
    const breakroom=document.getElementById('studioBreakroom');
    if(breakroom&&!breakroom.classList.contains('hidden')) return typeof prevHandleNativeBack==='function'?prevHandleNativeBack.apply(this,arguments):'handled';
    if(cancelForeshadowSelection()) return 'handled';
    return typeof prevHandleNativeBack==='function'?prevHandleNativeBack.apply(this,arguments):'exit';
  };

  /* 초기 카드(이미 그려져 있으면) 등록 */
  try{ decorateNoteCards(document); }catch(_){ }

  window.csSerialForeshadowSelection={
    KIND,
    hasSelection:hasForeshadowSelection,
    cancelSelection:cancelForeshadowSelection,
    decorate:decorateNoteCards,
    openStatus:openNoteBulkStatus
  };
})();
