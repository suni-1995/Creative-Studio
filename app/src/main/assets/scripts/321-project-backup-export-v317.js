/* 창작소 v3.1.7 — 프로젝트 내부 하단 '백업' 화면: 프로젝트 내보내기 + 백업 및 복원 함께 표시
 * - 프로젝트 안에서 하단 메뉴 '백업'을 누르면 #backupTrash 의 #export 안에
 *   [프로젝트 내보내기(창작 데이터 내보내기/가져오기 · TXT/PDF)] · [선택 항목 PDF] · [백업 및 복원] 카드를
 *   같은 화면에 위/아래로 함께 보여 준다.
 * - 프로젝트 밖(홈/더보기)에서는 기존처럼 '백업 및 복원'만 보인다(012 updateTopExportBackupMode 동작 유지).
 * - 타래 관리 · 휴지통 · 백업/복원(310/313/154/159) 동작은 건드리지 않는다.
 */
(function(){
  'use strict';
  if(window.csProjectBackupExportV317) return;
  const CREATIVE=['advanced','general','short','fanwork'];

  function projectOf(){ return currentProjectId ? ((db.projects||[]).find(p=>p&&p.id===currentProjectId)||null) : null; }
  function isCreativeProject(p){ return !!p && CREATIVE.includes(p.projectType||'general'); }
  function exportCard(){
    const sec=document.getElementById('export'); if(!sec) return null;
    return [...sec.children].find(el=>el&&el.classList&&el.classList.contains('card')&&el.querySelector('h2')&&el.querySelector('h2').textContent.trim()==='내보내기')||null;
  }
  function ensureCreativeRow(){
    const card=exportCard(); if(!card) return null;
    let row=document.getElementById('projectCreativeDataRow');
    if(!row){
      row=document.createElement('div');
      row.id='projectCreativeDataRow';
      row.className='projectCreativeDataRow';
      row.innerHTML='<button type="button" class="primary" onclick="window.studioCreativeExport()">창작 데이터 내보내기</button>'
        +'<button type="button" onclick="window.studioCreativeImport()">창작 데이터 가져오기</button>';
      const anchor=card.querySelector('.exportRow');
      if(anchor) anchor.insertAdjacentElement('beforebegin',row);
      else card.appendChild(row);
    }
    const p=projectOf();
    row.classList.toggle('hidden', !(!!p && isCreativeProject(p)));
    return row;
  }
  function applyLayout(){
    /* 프로젝트 내부에서는 내보내기 카드와 백업 및 복원 카드를 함께 보여 준다.
       012 updateTopExportBackupMode 가 프로젝트 안에서 backupCard를 none으로 두므로 그 부분만 되돌린다. */
    if(currentProjectId){
      const exportCardEl=exportCard();
      const selectedCard=document.getElementById('selectedExportCard');
      const backupCard=document.getElementById('studioBackupCard');
      if(exportCardEl) exportCardEl.style.display='';
      if(selectedCard) selectedCard.style.display='';
      if(backupCard) backupCard.style.display='';
    }
    ensureCreativeRow();
  }
  function injectStyle(){
    if(document.getElementById('projectBackupExportV317Styles')) return;
    const st=document.createElement('style');
    st.id='projectBackupExportV317Styles';
    st.textContent='#projectCreativeDataRow{display:grid;grid-template-columns:1fr 1fr;gap:8px;min-width:0}'
      +'#projectCreativeDataRow.hidden{display:none!important}'
      +'#projectCreativeDataRow button{min-width:0;padding:10px 6px;font-size:12.5px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      +'body.studioProjectBackupOnly #backupTrash #export > .card{margin-top:12px!important}'
      +'body.studioProjectBackupOnly #backupTrash #export > .card:first-child{margin-top:0!important}'
      +'body.studioProjectBackupOnly #backupTrash #export > .backupMainCard{display:grid!important}'
      /* v3.3.2: 프로젝트 내부 백업 화면 상단 [선택 항목 PDF] 목록이 끝없이 길어져 아래 [백업·복원]을 밀던 문제 —
         고정 최대 높이 + 안쪽 스크롤(012의 `.selectExportGroups{max-height:none!important}`를 이긴다) */
      +'body.studioProjectBackupOnly #backupTrash #export #selectedExportCard .selectExportGroups{grid-auto-rows:max-content!important;align-content:start!important;max-height:clamp(220px,38vh,360px)!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y}';
    (document.head||document.documentElement).appendChild(st);
  }
  const prevUpdate=window.updateTopExportBackupMode;
  if(typeof prevUpdate==='function'){
    window.updateTopExportBackupMode=function(){
      const r=prevUpdate.apply(this,arguments);
      try{ applyLayout(); }catch(_){ }
      return r;
    };
  }
  const prevOpen=window.openBackupTrashPane;
  if(typeof prevOpen==='function'){
    window.openBackupTrashPane=function(){
      const r=prevOpen.apply(this,arguments);
      try{ applyLayout(); }catch(_){ }
      return r;
    };
  }
  injectStyle();
  try{ applyLayout(); }catch(_){ }
  window.csProjectBackupExportV317={ ensureCreativeRow, applyLayout };
})();
