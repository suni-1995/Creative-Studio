
// ===== FIX26 phase 2b: folder-level writing type / modal padding restore / unified sticky edit footer =====
(function(){
  const TYPES=['본편','외전','IF','잡썰','기타'];
  const wt=x=>{const t=String(x?.writingType||'').trim();return TYPES.includes(t)?t:'본편'};
  const opts=selected=>TYPES.map(t=>`<option value="${t}" ${t===selected?'selected':''}>${t}</option>`).join('');

  // ------------------------------------------------------------
  // 1) 독서 화면 전용 class가 일반 미리보기/편집창에 남지 않도록 정리
  // ------------------------------------------------------------
  function clearReaderCardClasses(){
    const c=document.getElementById('modalCard');if(!c)return;
    c.classList.remove('fix26P2ReaderCard','fix26ReaderCard','fix25ReaderModalCard','fix25ReaderStableCard','fix25ReaderV3Card');
  }
  const baseOpenModal26b=openModal;
  openModal=function(h,...args){
    clearReaderCardClasses();
    const r=baseOpenModal26b(h,...args);
    requestAnimationFrame(()=>{clearReaderCardClasses();fix26NormalizeStickyFooter()});
    setTimeout(()=>{clearReaderCardClasses();fix26NormalizeStickyFooter()},30);
    return r;
  };
  const baseCloseModal26b=closeModal;
  closeModal=function(...args){const r=baseCloseModal26b(...args);setTimeout(clearReaderCardClasses,220);return r};

  // openLongReader는 openModal 뒤에 reader class를 다시 붙이므로 정상 유지됩니다.
  const reader26b=openLongReader;
  openLongReader=async function(kind,id){
    const r=await reader26b(kind,id);
    const c=document.getElementById('modalCard');if(c)c.classList.add('fix26P2ReaderCard');
    return r;
  };

  // ------------------------------------------------------------
  // 2) 편집 하단 액션은 저장만이 아니라 삭제/닫기/저장 묶음 전체를 같이 고정
  // ------------------------------------------------------------
  window.fix26NormalizeStickyFooter=function(){
    const card=document.getElementById('modalCard');if(!card||card.classList.contains('fix26P2ReaderCard'))return;
    card.querySelectorAll('.fix26StickyEditFooter').forEach(x=>x.classList.remove('fix26StickyEditFooter'));
    for(const stack of card.querySelectorAll('.stack')){
      const rows=[...stack.children].filter(el=>el.classList?.contains('right'));
      const foot=[...rows].reverse().find(row=>row.querySelector('button.primary'));
      if(foot)foot.classList.add('fix26StickyEditFooter');
    }
  };

  // ------------------------------------------------------------
  // 3) 썰/장문 글 유형은 개별 글이 아니라 폴더(파일 묶음) 자체에 저장
  // ------------------------------------------------------------
  if(!Array.isArray(db.storyFolders))db.storyFolders=[];
  let changed=false;
  for(const f of db.storyFolders){if(!TYPES.includes(f.writingType)){f.writingType='본편';changed=true}}
  if(changed)persist();

  // 개별 썰 편집창의 글 유형 UI는 제거합니다. 폴더 관리에서 지정합니다.
  const baseNewStory26b=newStory;
  newStory=async function(x){
    const r=await baseNewStory26b(x);
    setTimeout(()=>{
      const sel=document.getElementById('storyWritingType');
      sel?.closest('.writingTypeEditor')?.remove();
      fix26NormalizeStickyFooter();
    },0);
    return r;
  };

  // 폴더 생성/수정 창에 글 유형 선택 추가
  const baseOpenGroupLinks26b=window.openGroupLinksModal;
  window.openGroupLinksModal=function(kind,id){
    const r=baseOpenGroupLinks26b(kind,id);
    if(kind==='stories')setTimeout(()=>{
      const card=document.getElementById('modalCard');if(!card||document.getElementById('folderWritingType'))return;
      const folder=(db.storyFolders||[]).find(f=>f.id===id&&f.project===currentProjectId);
      const name=document.getElementById('groupEditorName');if(!name)return;
      const box=document.createElement('div');box.className='writingTypeEditor fix26FolderTypeEditor';
      box.innerHTML=`<div class="meta">글 유형</div><select id="folderWritingType">${opts(wt(folder))}</select>`;
      const row=name.closest('.row');(row||name).insertAdjacentElement('afterend',box);
      syncAppSelect(document.getElementById('folderWritingType'));
      fix26NormalizeStickyFooter();
    },0);
    return r;
  };
  const baseSaveGroupLinks26b=window.saveGroupLinksModal;
  window.saveGroupLinksModal=function(kind,id){
    if(kind!=='stories')return baseSaveGroupLinks26b(kind,id);
    const name=String(v('groupEditorName')||'').trim();
    const type=document.getElementById('folderWritingType')?.value||'본편';
    const result=baseSaveGroupLinks26b(kind,id);
    const folder=id?(db.storyFolders||[]).find(f=>f.id===id&&f.project===currentProjectId):(db.storyFolders||[]).find(f=>f.project===currentProjectId&&f.name===name);
    if(folder){
      folder.writingType=TYPES.includes(type)?type:'본편';
      // 내보내기/구형 코드 호환을 위해 폴더 안 문서에도 같은 값을 미러링합니다.
      for(const s of(db.stories||[]))if(s.project===currentProjectId&&s.folderId===folder.id)s.writingType=folder.writingType;
      persist();
      setTimeout(()=>{try{renderStories()}catch(_){ }},0);
    }
    return result;
  };

  // 폴더 관리 목록에 유형 배지 표시
  const baseOpenStoryFolderManager26b=openStoryFolderManager;
  openStoryFolderManager=function(){
    const r=baseOpenStoryFolderManager26b();
    setTimeout(()=>{
      const card=document.getElementById('modalCard');if(!card)return;
      for(const row of card.querySelectorAll('.groupManagerRow')){
        const name=(row.querySelector('.groupManagerName')?.textContent||'').trim();
        const folder=(db.storyFolders||[]).find(f=>f.project===currentProjectId&&f.name===name);if(!folder)continue;
        const info=row.querySelector('.groupManagerInfo');if(!info||info.querySelector('.fix26FolderTypeBadge'))continue;
        const b=document.createElement('span');b.className='writingTypeBadge fix26FolderTypeBadge';b.textContent=wt(folder);info.appendChild(b);
      }
      fix26NormalizeStickyFooter();
    },0);
    return r;
  };

  // 새/수정 썰 저장 시 소속 폴더 유형을 문서에 미러링
  const baseSaveStory26b=saveStory;
  saveStory=async function(id,...args){
    const r=await baseSaveStory26b(id,...args);
    const d=getDoc('stories',id);if(d){
      const f=(db.storyFolders||[]).find(z=>z.id===d.folderId&&z.project===currentProjectId);
      d.writingType=f?wt(f):'본편';persist();
    }
    return r;
  };

  // 썰 목록: 유형 선택 시 개별 글을 평평하게 펼치지 않고 해당 유형 폴더만 남깁니다.
  const baseRenderStories26b=renderStories;
  renderStories=async function(){
    const sel=document.getElementById('storiesWritingTypeFilter');
    const filter=sel?.value||'';
    if(filter&&sel)sel.value='';
    const r=await baseRenderStories26b();
    if(filter&&sel)sel.value=filter;
    const list=document.getElementById('storiesList');if(!list)return r;

    // 개별 글 유형 배지는 숨기고 폴더 헤더에만 유형 표시
    list.querySelectorAll('.item .writingTypeBadge').forEach(x=>x.remove());
    let visible=0;
    for(const panel of list.querySelectorAll('.groupPanel')){
      const title=(panel.querySelector('.groupPanelTitle')?.textContent||'').trim();
      let folder=(db.storyFolders||[]).find(f=>f.project===currentProjectId&&f.name===title);
      const type=folder?wt(folder):'본편';
      const titleEl=panel.querySelector('.groupPanelTitle');
      if(titleEl&&!titleEl.querySelector('.fix26FolderPanelType')){
        const b=document.createElement('span');b.className='writingTypeBadge fix26FolderPanelType';b.textContent=type;titleEl.appendChild(b);
      }
      const show=!filter||type===filter;panel.style.display=show?'':'none';if(show)visible++;
    }
    // 기존 flat-filter 결과/empty가 남아 있으면 정리
    list.querySelectorAll(':scope > .fix26TypeEmpty').forEach(x=>x.remove());
    if(filter&&visible===0){const e=document.createElement('div');e.className='empty fix26TypeEmpty';e.textContent='해당 글 유형의 폴더가 없습니다.';list.appendChild(e)}
    const count=document.getElementById('storiesCount');if(count&&filter)count.textContent=`${filter} 폴더 ${visible}개`;
    return r;
  };

  // 기존 폴더의 문서 타입도 한 번 맞춰 둡니다.
  for(const f of(db.storyFolders||[]))for(const s of(db.stories||[]))if(s.project===f.project&&s.folderId===f.id)s.writingType=wt(f);
  persist();

  const style=document.createElement('style');style.id='fix26Phase2bStyles';style.textContent=`
    /* 일반 모달은 reader padding을 물려받지 않습니다. */
    #modalCard:not(.fix26P2ReaderCard){padding:20px!important;background:var(--card)!important}
    @media(max-width:680px){#modalCard:not(.fix26P2ReaderCard){padding:14px 13px!important}}

    /* 삭제/닫기/저장을 한 묶음으로 하단 고정 */
    #modalCard .fix26StickyEditFooter{position:sticky!important;bottom:-1px!important;z-index:12!important;display:grid!important;grid-template-columns:repeat(auto-fit,minmax(82px,1fr))!important;gap:8px!important;width:100%!important;margin:8px 0 0!important;padding:14px 0 3px!important;background:linear-gradient(180deg,transparent 0,var(--card) 20%,var(--card) 100%)!important}
    #modalCard .fix26StickyEditFooter button{width:100%!important;min-width:0!important;min-height:44px!important;margin:0!important}
    @media(max-width:680px){#modalCard .fix26StickyEditFooter{bottom:-13px!important;padding:15px 0 4px!important}}

    /* 폴더 타입 */
    .fix26FolderTypeEditor{grid-template-columns:72px minmax(0,1fr)!important;align-items:center!important;gap:10px!important}.fix26FolderTypeEditor>.meta{display:flex!important;align-items:center!important;justify-content:center!important;margin:0!important}.fix26FolderPanelType{margin:0 0 0 8px!important;vertical-align:middle}.groupPanelTitle{display:flex!important;align-items:center!important;gap:6px!important;flex-wrap:wrap}.fix26FolderTypeBadge{margin-top:3px!important}
    @media(max-width:680px){.fix26FolderTypeEditor{grid-template-columns:56px minmax(0,1fr)!important}}
  `;document.head.appendChild(style);
})();
