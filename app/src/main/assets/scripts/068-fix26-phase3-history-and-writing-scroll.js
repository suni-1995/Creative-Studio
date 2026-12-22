
(function(){
  // ===== 7차: 내용 입력하기 Enter 시 Android WebView 스크롤 점프 보정 =====
  function caretTopIn(el){
    try{
      const sel=window.getSelection();if(!sel||!sel.rangeCount)return null;
      const r=sel.getRangeAt(0).cloneRange();if(!el.contains(r.startContainer))return null;
      r.collapse(true);let rect=r.getBoundingClientRect();
      if(!rect||(!rect.height&&!rect.top)){
        const marker=document.createElement('span');marker.textContent='\u200b';r.insertNode(marker);rect=marker.getBoundingClientRect();marker.remove();sel.removeAllRanges();sel.addRange(r);
      }
      return rect?.top??null;
    }catch(_){return null}
  }
  function installExpandedScrollGuard(){
    const ed=document.getElementById('fix26WritingExpandEditor');
    if(!ed||ed.dataset.fix26EnterGuard==='1')return;
    ed.dataset.fix26EnterGuard='1';
    // Android WebView는 contenteditable에서 Enter 후 자체적으로 스크롤을 위쪽으로
    // 재보정하는 경우가 있습니다. 커서 좌표를 억지로 맞추면 오히려 점프가 커질 수
    // 있으므로, Enter 직전보다 스크롤이 위로 내려간 경우에만 원래 위치를 복원합니다.
    let enterScroll=null;
    ed.addEventListener('keydown',e=>{
      if(e.key==='Enter')enterScroll=ed.scrollTop;
    },true);
    ed.addEventListener('input',e=>{
      if(enterScroll==null)return;
      if(e.inputType!=='insertParagraph'&&e.inputType!=='insertLineBreak')return;
      const keep=enterScroll;enterScroll=null;
      const stabilize=()=>{
        if(!ed.isConnected)return;
        if(ed.scrollTop < keep-2)ed.scrollTop=keep;
      };
      requestAnimationFrame(()=>{stabilize();requestAnimationFrame(stabilize);setTimeout(stabilize,45)});
    },true);
  }
  const observer=new MutationObserver(()=>installExpandedScrollGuard());
  observer.observe(document.documentElement,{subtree:true,childList:true});
  setTimeout(installExpandedScrollGuard,0);

  // ===== 저장 안정화 3차: 최근 수정 이력 =====
  const MAX_HISTORY_PER_DOC=10;
  if(!Array.isArray(db.editHistory))db.editHistory=[];

  const KIND_LABELS={
    settings:'설정',characters:'캐릭터',relations:'관계도',images:'이미지 자료',videos:'동영상',sources:'소스파일',stories:'썰 / 장문',serials:'연재본',timeline:'타임라인',quickMemos:'메모',diaries:'일기',pictureDiaries:'그림일기',ledgerEntries:'가계부 내역',ledgerMemos:'가계부 메모',creativeWorks:'창작물'
  };
  const TITLE_KEYS={settings:'title',characters:'name',relations:'title',images:'title',videos:'title',sources:'title',stories:'title',serials:'title',timeline:'title',quickMemos:'title',diaries:'title',pictureDiaries:'title',ledgerEntries:'note',ledgerMemos:'title',creativeWorks:'title'};
  const HEAVY_KEYS=new Set(['data','dataUrl','base64','blob','bytes','fileData','imageData','previewData','thumbnailData']);

  function historyTitle(kind,x){
    if(!x)return '문서';
    const k=TITLE_KEYS[kind];let t=(k&&x[k])||x.title||x.name||'';
    if(!t&&kind==='quickMemos')t=String(x.text||'').slice(0,28);
    if(!t&&kind==='ledgerEntries')t=`${x.category||'가계부'} ${x.amount||''}`.trim();
    return String(t||'제목 없음');
  }
  function compactClone(value,key=''){
    if(HEAVY_KEYS.has(key))return undefined;
    if(value==null||typeof value==='number'||typeof value==='boolean')return value;
    if(typeof value==='string'){
      if(value.startsWith('data:')&&value.length>256)return undefined;
      return value;
    }
    if(Array.isArray(value))return value.map(v=>compactClone(v,'')).filter(v=>v!==undefined);
    if(typeof value==='object'){
      const out={};for(const [k,v] of Object.entries(value)){const cv=compactClone(v,k);if(cv!==undefined)out[k]=cv}return out;
    }
    return undefined;
  }
  function docFrom(kind,id){return (db[kind]||[]).find(x=>x.id===id)}
  function comparable(x){const c=compactClone(x)||{};delete c.updated;return JSON.stringify(c)}
  function addHistory(kind,doc,reason='저장 전'){
    if(!doc?.id)return;
    db.editHistory=db.editHistory||[];
    const snap=compactClone(doc);
    const latest=db.editHistory.find(h=>h.project===doc.project&&h.kind===kind&&h.docId===doc.id);
    if(latest&&comparable(latest.snapshot)===comparable(snap))return;
    db.editHistory.unshift({id:'hist_'+uid(),project:doc.project,kind,docId:doc.id,title:historyTitle(kind,doc),savedAt:Date.now(),reason,snapshot:snap});
    // 3차 정책은 프로젝트 안에서 보이는 최근 수정 이력 자체를 10개로 제한합니다.
    // 한 문서를 반복 저장해도 프로젝트 이력 화면이 10개를 넘지 않도록 정리합니다.
    const sameProject=db.editHistory.filter(h=>h.project===doc.project).sort((a,b)=>b.savedAt-a.savedAt);
    const drop=new Set(sameProject.slice(MAX_HISTORY_PER_DOC).map(h=>h.id));
    if(drop.size)db.editHistory=db.editHistory.filter(h=>!drop.has(h.id));
  }
  window.addEditHistory=addHistory;

  function wrapHistorySave(fnName,kind){
    const base=window[fnName];if(typeof base!=='function'||base.__fix26HistoryWrapped)return;
    const wrapped=function(...args){
      const id=args[0];const old=id?docFrom(kind,id):null;const before=old?compactClone(old):null;const beforeCmp=old?comparable(old):'';
      const finish=result=>{
        const now=id?docFrom(kind,id):null;
        if(before&&now&&comparable(now)!==beforeCmp){addHistory(kind,before,'저장 전');persist();}
        return result;
      };
      try{const r=base.apply(this,args);return r&&typeof r.then==='function'?r.then(finish):finish(r)}catch(e){throw e}
    };
    wrapped.__fix26HistoryWrapped=true;wrapped.__fix26HistoryBase=base;window[fnName]=wrapped;
  }
  [
    ['saveSetting','settings'],['saveCharacter','characters'],['saveRelation','relations'],['saveImage','images'],['saveVideo','videos'],['saveSource','sources'],['saveStory','stories'],['saveSerial','serials'],['saveTimeline','timeline'],['saveQuickMemoEdit','quickMemos'],['saveDiary','diaries'],['savePictureDiary','pictureDiaries'],['saveLedgerEdit','ledgerEntries']
  ].forEach(x=>wrapHistorySave(...x));

  function ensureHistoryTab(){
    const tabs=document.querySelector('#projectView .subtabs');if(!tabs)return;
    let btn=document.getElementById('fix26HistoryTab');
    if(!btn){
      btn=document.createElement('button');btn.id='fix26HistoryTab';btn.type='button';btn.textContent='수정 이력';tabs.appendChild(btn);
      btn.onclick=()=>{
        document.querySelectorAll('#projectView .subtabs button').forEach(x=>x.classList.remove('active'));btn.classList.add('active');
        document.querySelectorAll('#projectView .subsec').forEach(x=>x.classList.add('hidden'));
        let sec=document.getElementById('projectHistory');if(!sec){sec=document.createElement('div');sec.id='projectHistory';sec.className='subsec';tabs.insertAdjacentElement('afterend',sec)}
        sec.classList.remove('hidden');renderEditHistory();
      };
    }
    if(!document.getElementById('projectHistory')){const sec=document.createElement('div');sec.id='projectHistory';sec.className='subsec hidden';tabs.insertAdjacentElement('afterend',sec)}
  }

  function historyRows(){return (db.editHistory||[]).filter(h=>h.project===currentProjectId).sort((a,b)=>b.savedAt-a.savedAt)}
  window.renderEditHistory=function(){
    ensureHistoryTab();const host=document.getElementById('projectHistory');if(!host)return;
    const rows=historyRows();
    host.innerHTML=`<div class="toolbar"><div><h3 style="margin:0 0 4px">수정 이력</h3><div class="meta">프로젝트별 최근 ${MAX_HISTORY_PER_DOC}개 수정 이력을 보관합니다. 첨부 파일 자체는 복제하지 않습니다.</div></div></div><div class="stack fix26HistoryList">${rows.length?rows.map(h=>`<div class="item fix26HistoryRow"><div><b>${esc(h.title||'제목 없음')}</b><div class="meta">${esc(KIND_LABELS[h.kind]||h.kind)} · ${fmt(h.savedAt)}${h.reason?` · ${esc(h.reason)}`:''}</div></div><button type="button" onclick="previewEditHistory('${h.id}')">미리보기</button></div>`).join(''):'<div class="empty">아직 저장된 수정 이력이 없습니다.</div>'}</div>`;
  };

  function textFromHtml(html=''){const d=document.createElement('div');d.innerHTML=html;return d.innerText||''}
  function previewFields(kind,s){
    const omit=new Set(['id','project','created','updated','favorite','displayOrder','linkedIds','imageIds','portraitId','musicTracks','fileName','fileType','size','imageId','coverImageId']);
    const labels={title:'제목',name:'이름',alias:'별칭',type:'종류',status:'상태',tags:'태그',body:'본문',bodyHtml:'본문',text:'내용',note:'메모',date:'날짜',dateLabel:'시기',episode:'회차',role:'역할/직업',age:'나이',category:'분류',amount:'금액'};
    const seen=new Set(),parts=[];
    for(const [k,v] of Object.entries(s||{})){
      if(omit.has(k)||v==null||v===''||seen.has(k))continue;
      if(k==='bodyHtml'&&s.body)continue;
      if(typeof v==='object')continue;
      let val=String(v);if(k==='bodyHtml')val=textFromHtml(val);
      if(!labels[k]&&val.length<1)continue;
      seen.add(k);parts.push(`<div class="fix26HistoryField"><div class="meta">${esc(labels[k]||k)}</div><div>${esc(val).replace(/\n/g,'<br>')}</div></div>`);
    }
    return parts.join('')||'<div class="empty">미리보기 가능한 텍스트 내용이 없습니다.</div>';
  }
  window.previewEditHistory=function(historyId){
    const h=(db.editHistory||[]).find(x=>x.id===historyId);if(!h)return;
    openModal(`<div class="stack fix26HistoryPreview"><div><h2 style="margin-bottom:5px">이전 버전 미리보기</h2><div class="meta">${esc(KIND_LABELS[h.kind]||h.kind)} · ${fmt(h.savedAt)}</div></div><div class="fix26HistoryPaper">${previewFields(h.kind,h.snapshot)}</div><div class="right"><button type="button" onclick="closeModal()">닫기</button><button type="button" class="primary" onclick="restoreEditHistory('${h.id}')">이 버전으로 복원</button></div></div>`);
  };
  window.restoreEditHistory=function(historyId){
    const h=(db.editHistory||[]).find(x=>x.id===historyId);if(!h)return;
    const arr=db[h.kind];if(!Array.isArray(arr))return alert('복원할 문서 종류를 찾을 수 없습니다.');
    const i=arr.findIndex(x=>x.id===h.docId);if(i<0)return alert('현재 문서를 찾을 수 없어 복원할 수 없습니다.');
    if(!confirm(`「${h.title||'이 문서'}」을 선택한 이전 버전으로 복원할까요?\n\n현재 버전도 수정 이력에 먼저 보관합니다.`))return;
    const current=compactClone(arr[i]);addHistory(h.kind,current,'복원 전 현재 버전');
    const restored=compactClone(h.snapshot)||{};
    restored.id=arr[i].id;restored.project=arr[i].project;restored.created=arr[i].created||restored.created||Date.now();restored.updated=Date.now();
    arr[i]=restored;persist();closeModal();renderProjectAll();renderRecent();
    setTimeout(()=>{document.getElementById('fix26HistoryTab')?.click()},40);
    alert('선택한 버전으로 복원했습니다. 복원 직전 상태도 수정 이력에 남겨두었습니다.');
  };

  const oldOpenProject=window.openProject;
  if(typeof oldOpenProject==='function')window.openProject=function(...a){
    const r=oldOpenProject.apply(this,a);
    if(r&&typeof r.then==='function') return r.then(v=>{ensureHistoryTab();return v});
    ensureHistoryTab();
    return r;
  };
  ensureHistoryTab();

  const css=document.createElement('style');css.id='fix26Phase3HistoryStyles';css.textContent=`
    .fix26HistoryList{gap:8px}.fix26HistoryRow{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;align-items:center!important;gap:10px!important}.fix26HistoryRow button{white-space:nowrap}
    .fix26HistoryPaper{display:grid;gap:12px;padding:14px;border:1px solid var(--line);border-radius:15px;background:var(--soft);max-height:min(58vh,620px);overflow:auto}.fix26HistoryField{display:grid;gap:4px;padding-bottom:11px;border-bottom:1px dashed var(--line);line-height:1.65;word-break:break-word}.fix26HistoryField:last-child{border-bottom:0;padding-bottom:0}
  `;document.head.appendChild(css);

  // ===== 복원 3차: 복원 전에 전체 안전 ZIP 생성 =====
  let preRestorePending=false;
  async function createPreRestoreBackup(){
    if(!window.Android?.beginZipBackup||!window.Android?.addZipDataUrl||!window.Android?.finishZipBackup)return false;
    const {ids,meta}=studioGeneralBackupSnapshot();meta._backupFormat='storyhand-zip-v1';meta._backupCreated=Date.now();meta._backupPurpose='pre-restore';
    zipStatus(`복원 전 안전 백업 준비 중… 첨부 파일 ${ids.length}개`,0);
    if(!Android.beginZipBackup(JSON.stringify(meta)))throw new Error('안전 백업을 시작하지 못했습니다.');
    let done=0;
    for(const id of ids){const data=await getFile(id);if(data&&!Android.addZipDataUrl(id,data))throw new Error('안전 백업 첨부 파일 저장 실패');done++;zipStatus(`복원 전 안전 백업 생성 중… ${done}/${ids.length}`,ids.length?Math.round(done/ids.length*90):90);await new Promise(r=>setTimeout(r,0));}
    if(!Android.finishZipBackup('PreRestore_Backup.zip'))throw new Error('안전 백업 파일을 마무리하지 못했습니다.');
    return true;
  }
  window.zipBackupFileSaved=function(fileName){
    if(fileName==='PreRestore_Backup.zip'&&preRestorePending){preRestorePending=false;zipStatus('안전 백업 완료 · 복원 파일을 선택해 주세요.',100,'done');setTimeout(()=>Android.chooseZipBackup(),120);return}
    if(fileName==='Suni_Backup.zip'&&typeof window.zipBackupSaved==='function')window.zipBackupSaved();
  };
  const previousZipNativeFail=window.zipBackupNativeFail;
  window.zipBackupNativeFail=function(message){
    preRestorePending=false;
    if(typeof previousZipNativeFail==='function')previousZipNativeFail(message);
  };

  // 실제 적용 단계에서도 기존 첨부 파일을 잠시 보관해 두었다가 실패 시 되돌립니다.
  window.zipRestoreFinish=async function(){
    if(!__zipRestore)return;
    const state=__zipRestore;state.rollbackMedia=[];
    try{
      zipStatus('복원 데이터를 적용하는 중…',60);
      for(let i=0;i<state.items.length;i++){
        const it=state.items[i],data=await getFile(it.tempId);if(!data)throw new Error('임시 파일 누락');
        const oldData=await getFile(it.id);
        if(oldData){const oldTemp=`__ziprestore_old__${state.session}__${it.id}`;await putFile(oldTemp,oldData);state.rollbackMedia.push({id:it.id,tempId:oldTemp,hadOld:true});}
        else state.rollbackMedia.push({id:it.id,tempId:'',hadOld:false});
        await putFile(it.id,data);
        zipStatus(`복원 데이터를 적용하는 중… ${i+1}/${state.items.length}`,state.items.length?60+Math.round((i+1)/state.items.length*40):100);
      }
      if(Android.commitRestoredInternalMusic?.()===false)throw Error('음악 보관본 복원 실패');
      const previousDb=db;db=state.nextDb;try{persist()}catch(e){db=previousDb;throw e}currentProjectId=null;
      for(const it of state.items)await delFile(it.tempId);
      for(const rb of state.rollbackMedia)if(rb.tempId)await delFile(rb.tempId);
      applyTheme();renderAll();
      document.getElementById('projectView')?.classList.add('hidden');document.getElementById('projectHome')?.classList.remove('hidden');
      __zipRestore=null;zipStatus('ZIP 백업 복원이 완료되었습니다.',100,'done');alert('전체 ZIP 백업 복원이 완료되었습니다.');
    }catch(e){
      try{
        for(const rb of (state.rollbackMedia||[])){
          if(rb.hadOld&&rb.tempId){const old=await getFile(rb.tempId);if(old)await putFile(rb.id,old);await delFile(rb.tempId)}
          else if(!rb.hadOld){await delFile(rb.id)}
        }
      }catch(_){ }
      for(const it of (state.items||[])){try{await delFile(it.tempId)}catch(_){}}
      __zipRestore=null;zipStatus('ZIP 백업 복원 실패',0,'error');alert('복원 데이터를 적용하지 못했습니다. 기존 데이터와 첨부 파일을 가능한 범위에서 원상 복구했습니다.');
    }
  };

  // 기존 테스트 중 이미 10개를 넘긴 이력도 앱을 여는 즉시 프로젝트별 10개로 정리합니다.
  (function pruneExistingHistory(){
    const byProject=new Map();
    for(const h of (db.editHistory||[])){
      const key=h.project||'__none__';
      if(!byProject.has(key))byProject.set(key,[]);
      byProject.get(key).push(h);
    }
    const keep=new Set();
    for(const rows of byProject.values())rows.sort((a,b)=>b.savedAt-a.savedAt).slice(0,MAX_HISTORY_PER_DOC).forEach(h=>keep.add(h.id));
    if((db.editHistory||[]).some(h=>!keep.has(h.id))){db.editHistory=(db.editHistory||[]).filter(h=>keep.has(h.id));persist();}
  })();

  // 캐릭터 편집의 5개 하단 버튼은 3 + 2 비율로 고정합니다.
  function fixCharacterFooterLayout(){
    const card=document.getElementById('modalCard');if(!card)return;
    for(const foot of card.querySelectorAll('.fix26StickyEditFooter,.stack>.right:last-child')){
      const buttons=[...foot.querySelectorAll(':scope > button')];
      const byText=t=>buttons.find(b=>b.textContent.trim()===t);
      const txt=byText('TXT'),pdf=byText('PDF'),del=byText('삭제'),close=byText('닫기'),save=byText('저장');
      if(!(txt&&pdf&&del&&close&&save))continue;
      foot.classList.add('fix26CharacterFiveFooter');
      txt.dataset.fix26Area='txt';pdf.dataset.fix26Area='pdf';close.dataset.fix26Area='close';del.dataset.fix26Area='delete';save.dataset.fix26Area='save';
    }
  }
  const footerObs=new MutationObserver(()=>fixCharacterFooterLayout());
  footerObs.observe(document.documentElement,{subtree:true,childList:true});
  setTimeout(fixCharacterFooterLayout,0);
  const footerCss=document.createElement('style');footerCss.id='fix26CharacterFiveFooterStyles';footerCss.textContent=`
    #modalCard .fix26CharacterFiveFooter{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr))!important;grid-template-areas:"txt txt pdf pdf close close" "delete delete delete save save save"!important;gap:8px!important}
    #modalCard .fix26CharacterFiveFooter>button[data-fix26-area="txt"]{grid-area:txt!important}
    #modalCard .fix26CharacterFiveFooter>button[data-fix26-area="pdf"]{grid-area:pdf!important}
    #modalCard .fix26CharacterFiveFooter>button[data-fix26-area="close"]{grid-area:close!important}
    #modalCard .fix26CharacterFiveFooter>button[data-fix26-area="delete"]{grid-area:delete!important}
    #modalCard .fix26CharacterFiveFooter>button[data-fix26-area="save"]{grid-area:save!important}
  `;document.head.appendChild(footerCss);

  const oldImport=window.importZipBackup;
  window.importZipBackup=async function(){
    if(!window.Android?.chooseZipBackup){alert('ZIP 백업 복원은 Android 앱에서 사용할 수 있습니다.');return}
    if(!confirm('ZIP 백업을 복원하시겠습니까?\n\n복원 전에 현재 앱 상태(블로그 전체 제외)를 PreRestore_Backup.zip으로 안전 백업합니다. 기존 블로그는 변경하지 않으며 이전 백업 속 블로그 프로젝트는 복원하지 않습니다.'))return;
    try{
      preRestorePending=true;
      const ok=await createPreRestoreBackup();
      if(!ok){preRestorePending=false;if(confirm('자동 안전 백업을 만들 수 없습니다. 그래도 복원을 계속할까요?'))Android.chooseZipBackup();}
    }catch(e){preRestorePending=false;zipStatus('복원 전 안전 백업 실패',0,'error');if(confirm((e?.message||'안전 백업 생성에 실패했습니다.')+'\n\n그래도 복원을 계속할까요?'))Android.chooseZipBackup();}
  };
})();
