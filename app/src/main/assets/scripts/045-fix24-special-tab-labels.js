
(function(){
  function enforceSpecialTabLabels(){
    const view=document.getElementById('projectView');
    const tabs=view?.querySelector('.subtabs');
    const recent=tabs?.querySelector('[data-subtab="recent"]');
    const memo=tabs?.querySelector('[data-subtab="quickMemos"]');
    if(!view||!tabs||!recent||!memo)return;
    const type=currentProjectType();
    view.classList.toggle('memoTabOrder',type==='memo');
    recent.style.order='';memo.style.order='';
    const setText=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value};
    if(type==='memo'){
      setText(memo,'메모');
      setText(recent,'빠른 메모');
      memo.style.order='1';recent.style.order='2';
    }else if(type==='ledger'){
      setText(recent,'하루내역');
      setText(memo,'간편 메모');
    }
  }

  const __openProjectFix24Round2=openProject;
  openProject=function(id){
    const r=__openProjectFix24Round2(id);
    requestAnimationFrame(enforceSpecialTabLabels);
    setTimeout(enforceSpecialTabLabels,40);
    setTimeout(enforceSpecialTabLabels,180);
    return r;
  };

  // 다른 렌더가 탭 글자를 다시 바꾸더라도 전용 프로젝트 표기를 유지
  const tabsNode=document.querySelector('#projectView .subtabs');
  if(tabsNode){
    const mo=new MutationObserver(()=>{
      if(['memo','ledger'].includes(currentProjectType()))requestAnimationFrame(enforceSpecialTabLabels);
    });
    mo.observe(tabsNode,{childList:true,subtree:true,characterData:true});
  }

  // 메모 프로젝트 선택모드에서는 PDF 버튼을 노출하지 않음
  const __updateBulkUIFix24Round2=updateBulkUI;
  updateBulkUI=function(){
    const r=__updateBulkUIFix24Round2();
    const bar=document.getElementById('bulkSelectBar');
    if(bar){
      const pdf=[...bar.querySelectorAll('button')].find(b=>(b.textContent||'').includes('PDF'));
      if(pdf)pdf.style.display=currentProjectType()==='memo'?'none':'';
    }
    return r;
  };

  // 일기/그림일기 읽기 화면으로 바뀐 뒤에도 길게 누르기 선택이 되도록 ID 직접 부여
  function decorateDiaryReadCards(){
    document.querySelectorAll('#projectDiaries .diaryCard').forEach(el=>{
      const raw=String(el.getAttribute('onclick')||'');
      const id=raw.match(/viewDiaryEntry\('([^']+)'\)/)?.[1];
      if(id){el.dataset.bulkKind='diaries';el.dataset.bulkId=id;el.classList.add('bulkSelectable')}
    });
    document.querySelectorAll('#projectPictureDiaries .pictureDiaryCard').forEach(el=>{
      const raw=String(el.getAttribute('onclick')||'');
      const id=raw.match(/viewPictureDiaryEntry\('([^']+)'\)/)?.[1];
      if(id){el.dataset.bulkKind='pictureDiaries';el.dataset.bulkId=id;el.classList.add('bulkSelectable')}
    });
  }
  const __renderDiariesFix24Round2=renderDiaries;
  renderDiaries=function(){const r=__renderDiariesFix24Round2();setTimeout(decorateDiaryReadCards,0);return r};
  const __renderDiarySearchResultsFix24Round2=renderDiarySearchResults;
  renderDiarySearchResults=function(){const r=__renderDiarySearchResultsFix24Round2();setTimeout(decorateDiaryReadCards,0);return r};
  const __renderPictureDiariesFix24Round2=renderPictureDiaries;
  renderPictureDiaries=async function(){const r=await __renderPictureDiariesFix24Round2();setTimeout(decorateDiaryReadCards,0);return r};
  const __renderPictureDiarySearchResultsFix24Round2=renderPictureDiarySearchResults;
  renderPictureDiarySearchResults=async function(){const r=await __renderPictureDiarySearchResultsFix24Round2();setTimeout(decorateDiaryReadCards,0);return r};

  function diaryTimelineCardId(el){
    if(el?.dataset?.bulkId)return el.dataset.bulkId;
    const raw=String(el?.getAttribute('onclick')||'');
    let m=raw.match(/viewDiaryTimelineEntry\('([^']+)'\)/);if(m)return m[1]||'';
    m=raw.match(/newTimeline\('([^']+)'\)/);if(!m)return '';
    try{return decodeObj(m[1])?.id||''}catch(_){return ''}
  }
  function syncDiaryOrderFromCurrentCards(){
    const cards=[...document.querySelectorAll('#timelineList .diaryTimelineItem')];
    cards.forEach((el,i)=>{const id=diaryTimelineCardId(el),x=getDoc('timeline',id);if(x)x.displayOrder=i});
    if(cards.length)persist();
  }
  function decorateDiaryTimelineSort(){
    if(currentProjectType()!=='diary')return;
    const list=document.getElementById('timelineList');if(!list)return;
    const cards=[...list.querySelectorAll('.diaryTimelineItem')];
    cards.forEach(el=>{
      const id=diaryTimelineCardId(el);if(id&&!el.dataset.bulkId){el.dataset.bulkKind='timeline';el.dataset.bulkId=id;el.classList.add('bulkSelectable')}
    });
    const docs=cards.map(el=>({el,id:diaryTimelineCardId(el)})).filter(o=>o.id);
    docs.sort((a,b)=>{
      const ax=getDoc('timeline',a.id),bx=getDoc('timeline',b.id);
      const ao=Number(ax?.displayOrder),bo=Number(bx?.displayOrder);
      return (Number.isFinite(ao)?ao:999999)-(Number.isFinite(bo)?bo:999999);
    }).forEach(o=>list.appendChild(o.el));
    cards.forEach(el=>el.querySelector('.timelineOrderControls')?.remove());
    if(!timelineManualSortMode)return;
    const ordered=[...list.querySelectorAll('.diaryTimelineItem')];
    ordered.forEach((el,i)=>{
      const id=diaryTimelineCardId(el);if(!id)return;
      el.removeAttribute('onclick');
      const c=document.createElement('div');c.className='timelineOrderControls';
      c.innerHTML=`<span class="meta">타임라인 ${i+1} / ${ordered.length}</span><div class="orderButtons"><button type="button" ${i===0?'disabled':''} onclick="event.stopPropagation();moveTimelineManual('${id}',-1)">↑</button><button type="button" ${i===ordered.length-1?'disabled':''} onclick="event.stopPropagation();moveTimelineManual('${id}',1)">↓</button></div>`;
      el.prepend(c);
    });
  }

  const __toggleTimelineManualSortFix24Round2=toggleTimelineManualSort;
  toggleTimelineManualSort=function(){
    if(currentProjectType()!=='diary')return __toggleTimelineManualSortFix24Round2();
    if(!timelineManualSortMode)syncDiaryOrderFromCurrentCards();
    timelineManualSortMode=!timelineManualSortMode;
    renderTimeline();
  };

  const __renderTimelineFix24Round2=renderTimeline;
  renderTimeline=async function(){
    const r=await __renderTimelineFix24Round2();
    if(currentProjectType()==='diary'){
      decorateDiaryTimelineSort();
      const btn=document.getElementById('timelineManualSortBtn');
      if(btn){btn.textContent=timelineManualSortMode?'정렬 완료':'직접 정렬';btn.classList.toggle('primary',timelineManualSortMode)}
    }
    return r;
  };

  // 백업 진행바 완료 문구를 간단하게 통일
  const __zipBackupSavedFix24Round2=zipBackupSaved;
  zipBackupSaved=function(){
    __zipBackupSavedFix24Round2();
    zipStatus('백업 파일이 저장되었습니다.',100,'done');
    alert('백업 파일이 저장되었습니다.');
  };
  window.zipBackupSaved=zipBackupSaved;

  // 복원 완료 시 원하는 문구로 표시
  zipRestoreFinish=async function(){
    if(!__zipRestore)return;
    const state=__zipRestore;
    try{
      zipStatus('복원 데이터를 적용하는 중…',60);
      for(let i=0;i<state.items.length;i++){
        const it=state.items[i],data=await getFile(it.tempId);if(!data)throw new Error('임시 파일 누락');
        await putFile(it.id,data);
        zipStatus(`복원 데이터를 적용하는 중… ${i+1}/${state.items.length}`,state.items.length?60+Math.round((i+1)/state.items.length*40):100);
      }
      for(const it of state.items)await delFile(it.tempId);
      db=state.nextDb;currentProjectId=null;persist();applyTheme();renderAll();
      document.getElementById('projectView')?.classList.add('hidden');document.getElementById('projectHome')?.classList.remove('hidden');
      __zipRestore=null;
      zipStatus('백업이 완료되었습니다.',100,'done');
      alert('백업이 완료되었습니다.');
    }catch(e){zipRestoreFail('복원 데이터를 적용하지 못했습니다. 기존 데이터는 유지됩니다.')}
  };
  window.zipRestoreFinish=zipRestoreFinish;

  setTimeout(()=>{enforceSpecialTabLabels();decorateDiaryReadCards();decorateDiaryTimelineSort()},0);
})();
