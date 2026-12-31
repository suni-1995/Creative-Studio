
(function(){
  const __openProjectFix24MemoPolish=openProject;
  openProject=function(id){
    const r=__openProjectFix24MemoPolish(id);
    const p=projectById(id);
    const q=document.querySelector('[data-subtab="quickMemos"]');
    const recent=document.querySelector('[data-subtab="recent"]');
    if(p?.projectType==='ledger' && q) q.textContent='간편 메모';
    if(p?.projectType==='memo'){
      if(q) q.textContent='메모';
      if(recent) recent.textContent='빠른 메모';
    }
    return r;
  };

  const __projectTypeVisibleTabsFix24MemoPolish=projectTypeVisibleTabs;
  projectTypeVisibleTabs=function(type){
    const arr=__projectTypeVisibleTabsFix24MemoPolish(type);
    if(type==='memo') return ['quickMemos','recent'];
    return arr;
  };

  memoProjectItems=function(){
    return (db.quickMemos||[]).filter(x=>x.project===currentProjectId && x.memoType!=='quick');
  };

  function memoScratchItems(){
    return (db.quickMemos||[]).filter(x=>x.project===currentProjectId && x.memoType==='quick').sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));
  }
  window.renderMemoQuickScratch=function(){
    const host=document.getElementById('projectRecent'); if(!host||currentProjectType()!=='memo')return;
    const arr=memoScratchItems();
    let rows='';
    for(const x of arr){
      rows+=`<div class="memoQuickScratchItem bulkSelectable" data-bulk-kind="quickMemos" data-bulk-id="${x.id}" onclick="editMemoQuickScratch('${x.id}')"><div class="memoQuickScratchText">${esc(x.text||'')}</div><div class="memoQuickScratchFoot"><span class="meta">${fmt(x.updated||x.created)}</span><button class="danger" type="button" onclick="event.stopPropagation();deleteMemoQuickScratch('${x.id}')">삭제</button></div></div>`;
    }
    host.innerHTML=`<div class="memoQuickScratchWrap"><div class="toolbar"><div><h3 style="margin:0 0 4px">빠른 메모</h3><div class="meta">한두 줄로 빠르게 적어두는 공간입니다.</div></div></div><div class="memoQuickScratchComposer"><textarea id="memoQuickScratchInput" placeholder="짧게 메모해 주세요..."></textarea><button class="primary" type="button" onclick="saveMemoQuickScratch()">저장</button></div><div class="memoQuickScratchList">${rows||'<div class="empty">아직 빠른 메모가 없습니다.</div>'}</div></div>`;
    setTimeout(()=>decorateBulkSelectable(host),0);
  };
  window.saveMemoQuickScratch=function(){
    const input=document.getElementById('memoQuickScratchInput'),text=String(input?.value||'').trim();
    if(!text)return alert('메모 내용을 입력해 주세요.');
    if(!Array.isArray(db.quickMemos))db.quickMemos=[];
    const now=Date.now();
    db.quickMemos.unshift({id:uid(),title:'',text,tags:'',favorite:false,memoType:'quick',project:currentProjectId,created:now,updated:now});
    persist();renderMemoQuickScratch();
  };
  window.editMemoQuickScratch=function(id){
    const x=(db.quickMemos||[]).find(m=>m.id===id&&m.memoType==='quick');if(!x)return;
    openModal(`<div class="stack"><h2>빠른 메모</h2><textarea id="memoQuickScratchEdit" style="min-height:160px">${esc(x.text||'')}</textarea><div class="right"><button class="danger" onclick="deleteMemoQuickScratch('${id}')">삭제</button><button onclick="closeModal()">닫기</button><button class="primary" onclick="saveMemoQuickScratchEdit('${id}')">저장</button></div></div>`);
  };
  window.saveMemoQuickScratchEdit=function(id){
    const x=(db.quickMemos||[]).find(m=>m.id===id&&m.memoType==='quick');if(!x)return;
    const text=String(document.getElementById('memoQuickScratchEdit')?.value||'').trim();if(!text)return alert('메모 내용을 입력해 주세요.');
    x.text=text;x.updated=Date.now();persist();closeModal();renderMemoQuickScratch();
  };
  window.deleteMemoQuickScratch=function(id){
    const x=(db.quickMemos||[]).find(m=>m.id===id&&m.memoType==='quick');if(!x)return;
    if(!confirm('이 빠른 메모를 삭제하시겠습니까?'))return;
    db.quickMemos=(db.quickMemos||[]).filter(m=>m.id!==id);persist();closeModal();renderMemoQuickScratch();
  };

  const __renderRecentFix24MemoPolish=renderRecent;
  renderRecent=function(){
    if(currentProjectType()==='memo')return renderMemoQuickScratch();
    return __renderRecentFix24MemoPolish();
  };

  const __renderTimelineFix24DiaryLine=renderTimeline;
  renderTimeline=async function(){
    const r=await __renderTimelineFix24DiaryLine();
    const host=document.getElementById('timelineList');
    if(host)host.classList.toggle('diaryTimelineSimpleLine',currentProjectType()==='diary');
    return r;
  };

  window.getDiaryById=function(id){return (db.diaries||[]).find(d=>d.id===id)||null};
  window.viewDiaryEntry=function(id){
    const x=getDiaryById(id);if(!x)return;
    openModal(`<div class="stack"><div class="detailHead"><div><div class="detailTitle">${esc(x.title||'일기')}</div><div class="detailMeta">${esc(x.date||'날짜 없음')}</div></div></div><div class="detailSection"><div class="detailLabel">내용</div><div class="diaryDetailBody">${esc(x.body||'내용 없음')}</div></div><div class="detailFooter"><span></span><span></span><button onclick="closeModal()">닫기</button><button class="primary" onclick="closeModal();setTimeout(()=>newDiary(getDiaryById('${id}')),160)">편집</button></div></div>`);
  };
  window.getPictureDiaryById=function(id){return (db.pictureDiaries||[]).find(d=>d.id===id)||null};
  window.viewPictureDiaryEntry=async function(id){
    const x=getPictureDiaryById(id);if(!x)return;
    const img=x.imageId?await getFile(x.imageId):'';
    openModal(`<div class="stack"><div class="detailHead"><div><div class="detailTitle">${esc(x.title||'그림일기')}</div><div class="detailMeta">${esc(x.date||'날짜 없음')}</div></div></div>${img?`<div class="detailSection"><div class="diaryDetailImage"><img src="${img}" alt=""></div></div>`:''}<div class="detailSection"><div class="detailLabel">내용</div><div class="diaryDetailBody">${esc(x.body||'내용 없음')}</div></div><div class="detailFooter"><span></span><span></span><button onclick="closeModal()">닫기</button><button class="primary" onclick="closeModal();setTimeout(()=>newPictureDiary(getPictureDiaryById('${id}')),160)">편집</button></div></div>`);
  };

  const __renderDiariesFix24ReadFirst=renderDiaries;
  renderDiaries=function(){
    __renderDiariesFix24ReadFirst();
    document.querySelectorAll('#projectDiaries .diaryCard').forEach(el=>{
      const raw=el.getAttribute('onclick')||'';
      const m=raw.match(/newDiary\((.*)\)/); if(!m)return;
      try{const enc=m[1].trim().replace(/^['\"]|['\"]$/g,'');const x=decodeObj(enc);if(x?.id)el.setAttribute('onclick',`viewDiaryEntry('${x.id}')`)}catch(_){ }
    });
    setTimeout(()=>decorateBulkSelectable(document.getElementById('projectDiaries')),0);
  };

  const __renderPictureDiariesFix24ReadFirst=renderPictureDiaries;
  renderPictureDiaries=async function(){
    await __renderPictureDiariesFix24ReadFirst();
    document.querySelectorAll('#projectPictureDiaries .pictureDiaryCard').forEach(el=>{
      const raw=el.getAttribute('onclick')||'';
      const m=raw.match(/newPictureDiary\((.*)\)/); if(!m)return;
      try{const enc=m[1].trim().replace(/^['\"]|['\"]$/g,'');const x=decodeObj(enc);if(x?.id)el.setAttribute('onclick',`viewPictureDiaryEntry('${x.id}')`)}catch(_){ }
    });
    setTimeout(()=>decorateBulkSelectable(document.getElementById('projectPictureDiaries')),0);
  };
})();


// ===== fix24: 위로가기 버튼 위치/형태 분리 =====
(function(){
  const style=document.createElement('style');
  style.id='fix24ScrollTopLayout';
  style.textContent=`
/* 기본 프로젝트/카테고리: 왼쪽 아래 작은 플로팅 버튼 */
#scrollTopBtn{left:18px!important;right:auto!important;bottom:22px!important;top:auto!important}
@media(max-width:640px){#scrollTopBtn{left:14px!important;right:auto!important;bottom:16px!important;top:auto!important}}
/* 모달/편집창에서는 기존 플로팅 버튼을 사용하지 않음 */
#scrollTopBtn.modalMode{display:none!important}
/* 창 내용 맨 아래에 실제로 놓이는 전체폭 버튼 */
.modalBottomScrollTop{width:100%;display:block;margin:8px 0 0;padding:13px 16px;border-radius:12px;background:var(--theme);color:var(--themeInk);border:1px solid var(--theme);font-weight:760;font-size:13px;box-shadow:none}
.modalBottomScrollTop:hover{background:var(--theme);color:var(--themeInk);border-color:var(--theme)}
.modalBottomScrollTop:active{transform:translateY(1px)}
`;
  document.head.appendChild(style);

  let modalTopButtonObserver=null;
  let modalTopButtonResizeObserver=null;
  let modalTopButtonRefreshTimer=0;
  /* v4.4.1: '↑ 위로 올라가기' 는 컨테이너가 실제로 세로 스크롤될 때만 보여 준다.
     내용이 다 들어오는 짧은 모달(예: 글꼴 설정)에서는 절대 만들지 않고, 열림·리사이즈·내용 변화마다 다시 판단한다.
     버튼을 지우고 다시 만들지 않고 display 만 잠시 꺼서 높이를 재므로 관찰자 재진입 루프도 없다.
     v4.4.2: 실기기에서 한 화면에 거의 다 들어오는 모달(일기·타임라인·스케줄, 30~120px 정도만 넘침)에도
     버튼이 떠서 기준을 '의미 있는 스크롤'로 올렸다 — 최소 220px 이면서 보이는 카드 높이의 35% 이상 넘칠 때만 표시. */
  const MODAL_TOP_MIN_OVERFLOW=220;
  const MODAL_TOP_MIN_OVERFLOW_RATIO=0.35;
  function modalTopMinOverflow(card){
    const ch=Math.max(0,Number(card&&card.clientHeight)||0);
    return Math.max(MODAL_TOP_MIN_OVERFLOW,Math.round(ch*MODAL_TOP_MIN_OVERFLOW_RATIO));
  }
  function refreshModalBottomTopButton(){
    const card=document.getElementById('modalCard');
    const modal=document.getElementById('modal');
    if(!card||!modal||modal.classList.contains('hidden')||modal.classList.contains('closing'))return;
    let btn=card.querySelector(':scope > .modalBottomScrollTop');
    try{ card.querySelectorAll('.modalBottomScrollTop').forEach(b=>{ if(b!==btn) b.remove(); }); }catch(_){ }
    if(btn) btn.style.display='none';
    // 버튼을 뺀 실제 내용 높이가 'max(220px, 카드 높이의 35%)' 를 넘게 길 때만 의미 있는 스크롤이 있다고 본다.
    const needsScroll=(card.scrollHeight-card.clientHeight)>modalTopMinOverflow(card);
    if(!needsScroll){ if(btn) btn.remove(); return; }
    if(!btn){
      btn=document.createElement('button');
      btn.type='button';
      btn.className='modalBottomScrollTop';
      btn.textContent='↑ 위로 올라가기';
      btn.setAttribute('aria-label','창 맨 위로 올라가기');
      btn.onclick=()=>{try{card.scrollTo({top:0,behavior:'smooth'})}catch(_){card.scrollTop=0}};
      card.appendChild(btn);
    }
    btn.style.display='';
  }
  function scheduleModalBottomTopButton(){
    clearTimeout(modalTopButtonRefreshTimer);
    modalTopButtonRefreshTimer=setTimeout(refreshModalBottomTopButton,40);
  }
  function watchModalBottomTopButton(){
    const card=document.getElementById('modalCard');
    if(!card)return;
    try{modalTopButtonObserver?.disconnect()}catch(_){ }
    try{modalTopButtonResizeObserver?.disconnect()}catch(_){ }
    modalTopButtonObserver=new MutationObserver(()=>scheduleModalBottomTopButton());
    modalTopButtonObserver.observe(card,{childList:true,subtree:true,characterData:true});
    if(window.ResizeObserver){
      modalTopButtonResizeObserver=new ResizeObserver(()=>scheduleModalBottomTopButton());
      modalTopButtonResizeObserver.observe(card);
    }
    scheduleModalBottomTopButton();
  }

  const __openModalFix24ScrollTop=openModal;
  openModal=function(h){
    const r=__openModalFix24ScrollTop(h);
    requestAnimationFrame(()=>{
      document.getElementById('scrollTopBtn')?.classList.add('modalMode');
      watchModalBottomTopButton();
    });
    return r;
  };

  const __closeModalFix24ScrollTop=closeModal;
  closeModal=function(){
    document.getElementById('scrollTopBtn')?.classList.remove('modalMode');
    try{modalTopButtonObserver?.disconnect()}catch(_){ }
    try{modalTopButtonResizeObserver?.disconnect()}catch(_){ }
    modalTopButtonObserver=null;modalTopButtonResizeObserver=null;
    return __closeModalFix24ScrollTop();
  };
  window.addEventListener('resize',scheduleModalBottomTopButton,{passive:true});
  if(window.visualViewport)visualViewport.addEventListener('resize',scheduleModalBottomTopButton,{passive:true});
})();

