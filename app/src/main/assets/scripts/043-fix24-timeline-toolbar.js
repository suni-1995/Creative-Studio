
(function(){
  function arrangeTimelineToolbar(){
    const host=document.getElementById('projectTimeline'); if(!host)return;
    const toolbar=host.querySelector(':scope > .toolbar'); if(!toolbar)return;
    const add=[...toolbar.querySelectorAll('button')].find(b=>/^\+\s*새 항목$/.test((b.textContent||'').trim()));
    const sort=document.getElementById('timelineManualSortBtn');
    if(!add||!sort)return;
    let box=toolbar.querySelector('.timelineToolbarActions');
    if(!box){box=document.createElement('div');box.className='timelineToolbarActions';toolbar.appendChild(box)}
    if(sort.parentElement!==box)box.appendChild(sort);
    if(add.parentElement!==box)box.appendChild(add);
    // 정렬 버튼 왼쪽, 새 항목 오른쪽 고정
    box.appendChild(sort);box.appendChild(add);
  }

  const __renderTimelineFix24Round1=renderTimeline;
  renderTimeline=async function(){
    const r=await __renderTimelineFix24Round1();
    arrangeTimelineToolbar();
    return r;
  };

  function restoreMemoTabOrder(){
    const tabs=document.querySelector('#projectView .subtabs');
    const recent=tabs?.querySelector('[data-subtab="recent"]');
    const memo=tabs?.querySelector('[data-subtab="quickMemos"]');
    if(!tabs||!recent||!memo)return;
    const type=currentProjectType();
    if(type==='memo'){
      memo.textContent='메모'; recent.textContent='빠른 메모';
      // 메모가 왼쪽, 빠른 메모가 오른쪽
      tabs.insertBefore(memo,recent);
    }else{
      // 다른 프로젝트는 원래 순서로 복구
      tabs.insertBefore(recent,memo);
      if(type==='ledger')memo.textContent='간편 메모';
    }
  }

  const __openProjectFix24Round1=openProject;
  openProject=function(id){
    const r=__openProjectFix24Round1(id);
    restoreMemoTabOrder();
    setTimeout(()=>{restoreMemoTabOrder();arrangeTimelineToolbar()},0);
    return r;
  };

  window.fix24CopyDetail=async function(kind,id){
    const x=getDoc(kind,id);if(!x)return;
    const text=String(x.body||x.text||x.note||'').trim() || itemText(kind,x);
    try{
      await navigator.clipboard.writeText(text);
      alert('내용을 복사했습니다.');
    }catch(_){
      const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();
      try{document.execCommand('copy');alert('내용을 복사했습니다.')}catch(e){alert('복사하지 못했습니다.')}
      ta.remove();
    }
  };

  window.fix24DuplicateDetail=function(kind,id){
    if(kind==='characters'&&typeof duplicateCharacter==='function')return duplicateCharacter(id);
    if(['settings','stories','timeline'].includes(kind)&&typeof duplicateDocSafe==='function')return duplicateDocSafe(kind,id);
    if(kind==='relations'){
      const src=getDoc('relations',id);if(!src)return;
      const copy=JSON.parse(JSON.stringify(src));copy.id=uid();copy.title=(src.title||'관계도')+' 복사본';copy.favorite=false;copy.created=Date.now();copy.updated=Date.now();
      db.relations.unshift(copy);persist();closeModal();renderRelations();renderRecent();return;
    }
  };

  function applySixActionFooter(kind,id){
    if(!['settings','characters','relations','stories','timeline'].includes(kind))return;
    const card=document.getElementById('modalCard'),foot=card?.querySelector('.detailFooter');if(!card||!foot)return;
    foot.classList.add('fix24SixActions');
    if(kind==='timeline'){
      foot.innerHTML=`<button onclick="exportItem('timeline','${id}','pdf')">PDF</button><button onclick="exportItem('timeline','${id}','txt')">TXT</button><button onclick="fix24DuplicateDetail('timeline','${id}')">복제</button><button onclick="openTimelineSubeventEditor('${id}')">사건 추가</button><button class="primary" onclick="editDoc('timeline','${id}')">수정</button><button onclick="closeModal()">닫기</button>`;
      const topAdd=card.querySelector('.timelineSubDetailSection > .timelineSubHead button');if(topAdd)topAdd.remove();
    }else if(kind==='settings'){
      // 설정 상세: 1행 PDF / 복제 / 수정(강조), 2행 TXT / 복사 / 닫기
      foot.innerHTML=`<button onclick="exportItem('settings','${id}','pdf')">PDF</button><button onclick="fix24DuplicateDetail('settings','${id}')">복제</button><button class="primary" onclick="editDoc('settings','${id}')">수정</button><button onclick="exportItem('settings','${id}','txt')">TXT</button><button onclick="fix24CopyDetail('settings','${id}')">복사</button><button onclick="closeModal()">닫기</button>`;
    }else{
      foot.innerHTML=`<button onclick="exportItem('${kind}','${id}','pdf')">PDF</button><button onclick="exportItem('${kind}','${id}','txt')">TXT</button><button onclick="fix24CopyDetail('${kind}','${id}')">복사</button><button onclick="fix24DuplicateDetail('${kind}','${id}')">복제</button><button class="primary" onclick="editDoc('${kind}','${id}')">수정</button><button onclick="closeModal()">닫기</button>`;
    }
  }

  const __viewDocFix24Round1=viewDoc;
  viewDoc=async function(kind,id){
    const r=await __viewDocFix24Round1(kind,id);
    applySixActionFooter(kind,id);
    return r;
  };

  // 백업 진행 상태가 갱신될 때 진행바를 항상 눈에 띄게 유지
  const __zipStatusFix24Round1=zipStatus;
  zipStatus=function(msg='',percent=null,state='active'){
    __zipStatusFix24Round1(msg,percent,state);
    const bar=document.getElementById('zipBackupProgress');
    if(bar&&msg){bar.classList.remove('hidden');bar.setAttribute('aria-hidden','false')}
    if(bar&&!msg)bar.setAttribute('aria-hidden','true');
  };

  // 이미 열린 프로젝트에서도 즉시 반영
  setTimeout(()=>{restoreMemoTabOrder();arrangeTimelineToolbar()},0);
})();
