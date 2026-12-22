
// ===== FIX26 phase 2 final: bookmark reader / writing type flat filter / save-preview / text draft autosave =====
(function(){
  const WRITING_TYPES=['본편','외전','IF','잡썰','기타'];
  const DRAFT_PREFIX='storyhand_autodraft_v1:';
  const draftTimers={};

  function writingTypeOf(x){
    const t=String(x?.writingType||'').trim();
    return WRITING_TYPES.includes(t)?t:'본편';
  }

  // ------------------------------------------------------------
  // 1) 글 유형 필터: 선택 시 폴더 카드가 아니라 개별 글 파일만 표시
  // ------------------------------------------------------------
  async function renderStoryWritingTypeFlat(type){
    const list=document.getElementById('storiesList');
    if(!list)return;
    let arr=listData('stories',['title','tags','body','status']);
    arr=arr.filter(x=>writingTypeOf(x)===type);
    const folder=document.getElementById('storiesFolderFilter')?.value||'';
    if(folder==='__none')arr=arr.filter(x=>!x.folderId);
    else if(folder)arr=arr.filter(x=>x.folderId===folder);
    const rows=[];
    for(const x of arr){
      let thumbs=[];
      for(const iid of(x.imageIds||[]).slice(0,4)){
        const d=await getFile(iid);if(d)thumbs.push(`<img class="storyThumb" src="${d}">`);
      }
      const folderName=storyFolderName(x.folderId);
      rows.push(`<div class="item ${x.favorite?'favorite':''}" onclick="viewDoc('stories','${x.id}')">${itemTop(x.title,creativeStatusValue(x.status),`${folderName?esc(folderName)+' · ':''}${fmt(x.updated)} · ${(x.body||'').length.toLocaleString()}자`,'stories',x)}<div class="itemBody"><div class="chips"><span class="writingTypeBadge">${esc(writingTypeOf(x))}</span>${folderName?`<span class="pill storyFolderPill">${folderColorIcon(x.folderId)}${esc(folderName)}</span>`:''}</div>${tags(x.tags)}<div class="chips">${linkedChips(x.linkedIds)}</div><div class="snippet">${esc(x.body||'내용 없음')}</div>${thumbs.length?`<div class="thumbRow">${thumbs.join('')}</div>`:''}</div></div>`);
    }
    list.innerHTML=rows.length?rows.join(''):'<div class="empty">해당 글 유형의 파일이 없습니다.</div>';
    const count=document.getElementById('storiesCount');if(count)count.textContent=`${type} ${arr.length}개`;
    setTimeout(()=>animateStagger(list),20);
  }

  const baseRenderStoriesFinal=renderStories;
  renderStories=async function(){
    const filter=document.getElementById('storiesWritingTypeFilter')?.value||'';
    if(filter)return renderStoryWritingTypeFlat(filter);
    return await baseRenderStoriesFinal();
  };

  // ------------------------------------------------------------
  // 2) 읽기 화면 최종 확정 + 북마크 표시/이동
  // ------------------------------------------------------------
  function sortedBookmarks(x){
    if(!Array.isArray(x.longBookmarks))x.longBookmarks=[];
    const len=String(x.body||'').length;
    for(const b of x.longBookmarks)b.offset=Math.max(0,Math.min(Number(b.offset)||0,len));
    return [...x.longBookmarks].sort((a,b)=>(Number(a.offset)||0)-(Number(b.offset)||0)||(a.created||0)-(b.created||0));
  }
  function locateTextPosition(root,offset){
    offset=Math.max(0,Number(offset)||0);
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n,left=offset,last=null;
    while(n=w.nextNode()){
      last=n;const len=(n.nodeValue||'').length;
      if(left<=len)return {node:n,offset:left};
      left-=len;
    }
    return last?{node:last,offset:(last.nodeValue||'').length}:null;
  }
  function buildReaderBodyWithBookmarks(kind,x){
    const raw=kind==='serials'
      ?(x.bodyHtml?sanitizeSerialHtml(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>'))
      :(x.bodyHtml?sanitizeRich(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>'));
    const wrap=document.createElement('div');wrap.innerHTML=raw;
    for(const el of wrap.querySelectorAll('div,p')){
      if(['* * *','────────','---'].includes((el.textContent||'').trim())){
        el.classList.add('fix26P2Divider');el.textContent='✦  ✦  ✦';
      }
    }
    for(const b of sortedBookmarks(x)){
      const pos=locateTextPosition(wrap,b.offset);if(!pos)continue;
      try{
        const r=document.createRange();r.setStart(pos.node,pos.offset);r.collapse(true);
        const mark=document.createElement('span');mark.className='fix26P2BookmarkMarker';mark.dataset.bookmarkId=b.id;mark.setAttribute('aria-hidden','true');r.insertNode(mark);
      }catch(_){ }
    }
    return wrap.innerHTML;
  }
  window.fix26P2JumpReaderBookmark=function(id){
    const mark=document.querySelector(`.fix26P2BookmarkMarker[data-bookmark-id="${CSS.escape(id)}"]`);if(!mark)return;
    mark.scrollIntoView({block:'center',behavior:'smooth'});
    const p=mark.parentElement||mark;p.classList.add('fix26P2BookmarkFlash');setTimeout(()=>p.classList.remove('fix26P2BookmarkFlash'),900);
  };
  function readerBookmarkShelf(x){
    const arr=sortedBookmarks(x);if(!arr.length)return '';
    return `<section class="fix26P2Bookmarks"><div class="fix26P2BookmarksTitle"><div><b>북마크</b><span>저장한 장면으로 바로 이동</span></div><em>${arr.length}</em></div><div class="fix26P2BookmarkList">${arr.map((b,i)=>`<button type="button" onclick="fix26P2JumpReaderBookmark('${b.id}')"><small>${String(i+1).padStart(2,'0')}</small><span>${esc(b.name||'북마크')}</span></button>`).join('')}</div></section>`;
  }

  window.openLongReader=async function(kind,id){
    const x=getDoc(kind,id);if(!x)return alert('문서를 찾을 수 없습니다.');
    const isStory=kind==='stories',text=String(x.body||''),title=x.title||'제목 없음';
    let media='';
    if(isStory){
      for(const iid of(x.imageIds||[])){
        const d=await getFile(iid);if(d)media+=`<img src="${d}" alt="">`;
      }
    }
    const related=isStory&&Array.isArray(x.linkedIds)&&x.linkedIds.length
      ?`<section class="fix26P2Related"><div class="fix26P2SectionTitle">관련 문서</div><div class="chips">${linkedChips(x.linkedIds)}</div></section>`:'';
    const episode=!isStory&&x.episode?`<div class="fix26P2Episode">${esc(x.episode)}</div>`:'';
    openModal(`<div class="fix26P2Reader"><div class="fix26P2Hero"><div class="fix26P2Kicker">${isStory?'STORY · LONGFORM':'SERIAL · READING'}</div><h1>${esc(title)}</h1>${episode}<div class="fix26P2Stats"><span>${text.length.toLocaleString()}자</span><i></i><span>${(text.trim()?text.trim().split(/\s+/).length:0).toLocaleString()}단어</span></div></div>${readerBookmarkShelf(x)}${media?`<div class="fix26P2Media">${media}</div>`:''}<main class="fix26P2Paper"><article class="fix26P2Article">${buildReaderBodyWithBookmarks(kind,x)}</article></main>${related}<div class="fix26P2End">◆</div><footer class="fix26P2Footer"><button type="button" onclick="closeModal()">닫기</button><button type="button" class="primary" onclick="closeModal();setTimeout(()=>${isStory?`newStory(getDoc('stories','${id}'))`:`newSerial(getDoc('serials','${id}'))`},220)">편집</button></footer></div>`);
    const card=document.getElementById('modalCard');if(card){card.classList.remove('fix25ReaderV3Card','fix26ReaderCard');card.classList.add('fix26P2ReaderCard');card.scrollTop=0}
  };

  // ------------------------------------------------------------
  // 3) 저장 후 상세 미리보기로 복귀
  // ------------------------------------------------------------
  function reopenPreview(kind,id){
    setTimeout(()=>{
      if(kind==='serials')viewSerial(id);else viewDoc(kind,id);
    },230);
  }
  function wrapSavePreview(name,kind){
    const base=window[name];if(typeof base!=='function')return;
    window[name]=async function(id,...args){
      const existed=!!getDoc(kind,id);
      const result=await base.call(this,id,...args);
      if(existed&&getDoc(kind,id))reopenPreview(kind,id);
      return result;
    };
  }
  // 장문 저장은 아래 자동저장 래퍼에서 별도 처리하므로 제외
  [['saveSetting','settings'],['saveCharacter','characters'],['saveRelation','relations'],['saveImage','images'],['saveSource','sources'],['saveTimeline','timeline'],['saveVideo','videos']].forEach(([n,k])=>wrapSavePreview(n,k));

  // ------------------------------------------------------------
  // 4) 썰/장문 · 연재본 텍스트 임시 자동저장 + 복구
  // ------------------------------------------------------------
  function draftKey(kind,id){return `${DRAFT_PREFIX}${currentProjectId||'none'}:${kind}:${id||'new'}`}
  function readDraft(kind,id){
    try{const raw=localStorage.getItem(draftKey(kind,id));return raw?JSON.parse(raw):null}catch(_){return null}
  }
  function removeDraft(kind,id){
    try{localStorage.removeItem(draftKey(kind,id));if(id)localStorage.removeItem(draftKey(kind,'new'))}catch(_){ }
  }
  function setDraftStatus(kind,text,state=''){
    const el=document.getElementById(`fix26DraftStatus_${kind}`);if(!el)return;el.textContent=text;el.dataset.state=state;
  }
  function storyDraftSnapshot(id){
    const ed=document.getElementById('tbody');if(!ed)return null;
    return {kind:'stories',id:id||'new',project:currentProjectId,title:v('ttitle'),tags:v('ttags'),writingType:document.getElementById('storyWritingType')?.value||'본편',body:(ed.innerText||'').replace(/\u00a0/g,' '),bodyHtml:ed.innerHTML,updated:Date.now()};
  }
  function serialDraftSnapshot(id){
    const ed=document.getElementById('serialBody');if(!ed)return null;
    return {kind:'serials',id:id||'new',project:currentProjectId,title:v('serialTitle'),episode:v('serialEpisode'),tags:v('serialTags'),status:v('serialStatus')||'초안',writingType:document.getElementById('serialWritingType')?.value||'본편',body:(ed.innerText||'').replace(/\u00a0/g,' '),bodyHtml:ed.innerHTML,updated:Date.now()};
  }
  function saveDraft(kind,id){
    const snap=kind==='stories'?storyDraftSnapshot(id):serialDraftSnapshot(id);if(!snap)return;
    setDraftStatus(kind,'저장 중','saving');
    try{localStorage.setItem(draftKey(kind,id),JSON.stringify(snap));setDraftStatus(kind,'임시 저장됨','draft')}
    catch(_){setDraftStatus(kind,'저장 실패','error')}
  }
  function scheduleDraft(kind,id){
    const k=`${kind}:${id||'new'}`;clearTimeout(draftTimers[k]);setDraftStatus(kind,'입력 중','editing');draftTimers[k]=setTimeout(()=>saveDraft(kind,id),1800);
  }
  function openDraftRecovery(kind,id,draft){
    document.getElementById('fix26DraftRecovery')?.remove();
    const layer=document.createElement('div');layer.id='fix26DraftRecovery';layer.className='fix26DraftRecovery';
    layer.innerHTML=`<div class="fix26DraftRecoveryCard"><div class="fix26DraftRecoveryIcon">↺</div><h3>저장되지 않은 작성 내용이 있습니다.</h3><div class="fix26DraftRecoveryMeta">${new Date(Number(draft.updated)||Date.now()).toLocaleString()}</div><p>마지막 임시 저장 내용을 복구할지 선택해 주세요.</p><div class="fix26DraftRecoveryActions"><button type="button" data-keep>기존 저장본 유지</button><button type="button" class="primary" data-restore>임시 내용 복구</button></div></div>`;
    document.body.appendChild(layer);
    const close=()=>layer.remove();
    layer.querySelector('[data-keep]').onclick=()=>{removeDraft(kind,id);close();setDraftStatus(kind,'저장됨','saved')};
    layer.querySelector('[data-restore]').onclick=()=>{
      if(kind==='stories'){
        const ed=document.getElementById('tbody');if(draft.title!=null)document.getElementById('ttitle').value=draft.title;if(draft.tags!=null)document.getElementById('ttags').value=draft.tags;if(ed)ed.innerHTML=draft.bodyHtml||esc(draft.body||'').replace(/\n/g,'<br>');const t=document.getElementById('storyWritingType');if(t&&WRITING_TYPES.includes(draft.writingType))t.value=draft.writingType;const cc=document.getElementById('charCount');if(cc)cc.textContent=(ed?.innerText||'').length.toLocaleString();
      }else{
        const ed=document.getElementById('serialBody');if(draft.title!=null)document.getElementById('serialTitle').value=draft.title;if(draft.episode!=null)document.getElementById('serialEpisode').value=draft.episode;if(draft.tags!=null)document.getElementById('serialTags').value=draft.tags;if(ed)ed.innerHTML=draft.bodyHtml||esc(draft.body||'').replace(/\n/g,'<br>');const st=document.getElementById('serialStatus');if(st&&draft.status)st.value=draft.status;const t=document.getElementById('serialWritingType');if(t&&WRITING_TYPES.includes(draft.writingType))t.value=draft.writingType;try{updateSerialStats()}catch(_){ }
      }
      close();setDraftStatus(kind,'임시 내용 복구됨','draft');
    };
  }
  function installDraftSupport(kind,id){
    const editor=document.getElementById(kind==='stories'?'tbody':'serialBody');if(!editor)return;
    const statusId=`fix26DraftStatus_${kind}`;if(!document.getElementById(statusId)){
      const status=document.createElement('div');status.id=statusId;status.className='fix26DraftStatus';status.textContent='저장됨';status.dataset.state='saved';
      const anchor=kind==='stories'?(document.getElementById('charCount')?.parentElement||editor):(document.querySelector('.serialStats')||editor);
      anchor.insertAdjacentElement('afterend',status);
    }
    const ids=kind==='stories'?['ttitle','ttags','storyWritingType']:['serialTitle','serialEpisode','serialTags','serialStatus','serialWritingType'];
    const trigger=()=>scheduleDraft(kind,id||'new');
    editor.addEventListener('input',trigger);
    for(const qid of ids){const el=document.getElementById(qid);if(el){el.addEventListener('input',trigger);el.addEventListener('change',trigger)}}
    const draft=readDraft(kind,id||'new');
    const saved=id?getDoc(kind,id):null;
    if(draft&&(!saved||Number(draft.updated||0)>Number(saved.updated||0)+500))setTimeout(()=>openDraftRecovery(kind,id||'new',draft),100);
  }

  // 편집창이 완전히 만들어진 뒤 자동저장 연결
  const baseNewStoryP2=newStory;
  newStory=async function(x){
    const obj=typeof x==='string'?decodeObj(x):(x||{}),id=obj.id||'';
    const r=await baseNewStoryP2(x);setTimeout(()=>installDraftSupport('stories',id||'new'),140);return r;
  };
  const baseNewSerialP2=newSerial;
  newSerial=function(x){
    const obj=typeof x==='string'?decodeObj(x):(x||{}),id=obj.id||'';
    const r=baseNewSerialP2(x);setTimeout(()=>installDraftSupport('serials',id||'new'),140);return r;
  };

  // 정식 저장은 실제 저장 확인 전까지 편집창을 닫지 않고, 성공하면 임시본 정리 후 기존 문서 미리보기로 복귀
  const baseSaveStoryP2=saveStory;
  saveStory=async function(id){
    if(!v('ttitle').trim())return alert('제목을 입력해 주세요.');
    const existed=!!getDoc('stories',id),expectedTitle=v('ttitle').trim(),realClose=window.closeModal;
    setDraftStatus('stories','저장 중','saving');window.closeModal=function(){};
    try{
      await baseSaveStoryP2(id);
      const d=getDoc('stories',id);if(!d||String(d.title||'').trim()!==expectedTitle)throw new Error('저장 결과를 확인하지 못했습니다.');
      removeDraft('stories',id);setDraftStatus('stories','저장됨','saved');
      window.closeModal=realClose;realClose();if(existed)reopenPreview('stories',id);
    }catch(e){window.closeModal=realClose;setDraftStatus('stories','저장 실패','error');alert(e?.message||'저장에 실패했습니다.');return false}
    return true;
  };
  const baseSaveSerialP2=saveSerial;
  saveSerial=async function(id){
    if(!v('serialTitle').trim())return alert('제목을 입력해 주세요.');
    const existed=!!getDoc('serials',id),expectedTitle=v('serialTitle').trim(),realClose=window.closeModal;
    setDraftStatus('serials','저장 중','saving');window.closeModal=function(){};
    try{
      await Promise.resolve(baseSaveSerialP2(id));
      const d=getDoc('serials',id);if(!d||String(d.title||'').trim()!==expectedTitle)throw new Error('저장 결과를 확인하지 못했습니다.');
      removeDraft('serials',id);setDraftStatus('serials','저장됨','saved');
      window.closeModal=realClose;realClose();if(existed)reopenPreview('serials',id);
    }catch(e){window.closeModal=realClose;setDraftStatus('serials','저장 실패','error');alert(e?.message||'저장에 실패했습니다.');return false}
    return true;
  };

  // ------------------------------------------------------------
  // 최종 스타일
  // ------------------------------------------------------------
  const style=document.createElement('style');style.id='fix26Phase2FinalStyles';style.textContent=`
    /* 글 유형 필터 라벨을 선택박스 옆 중앙에 정렬 */
    .writingTypeFilterBar{display:grid!important;grid-template-columns:72px minmax(0,1fr)!important;align-items:center!important;gap:10px!important;margin:4px 0 14px!important}
    .writingTypeFilterBar .writingTypeFilterLabel{display:flex!important;align-items:center!important;justify-content:center!important;height:100%!important;text-align:center!important;font-size:12px!important;color:var(--muted)!important}
    .writingTypeFilterBar select{width:100%!important;min-width:0!important;max-width:none!important}
    .writingTypeEditor{grid-template-columns:72px minmax(0,1fr)!important;align-items:center!important;gap:10px!important}.writingTypeEditor>.meta{display:flex!important;align-items:center!important;justify-content:center!important;margin:0!important;text-align:center!important}.writingTypeEditor select{width:100%!important}

    /* 읽기 모드 */
    #modalCard.fix26P2ReaderCard{padding:0!important;background:var(--bg)!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important}
    #modalCard.fix26P2ReaderCard>.modalTopButton{display:none!important}
    .fix26P2Reader{width:100%;max-width:820px;margin:0 auto;padding:0 18px 30px;color:var(--ink)}
    .fix26P2Hero{text-align:center;padding:46px 18px 38px;border-bottom:1px solid color-mix(in srgb,var(--theme) 28%,var(--line))}
    .fix26P2Kicker{font-size:10px;letter-spacing:.24em;font-weight:850;color:var(--theme);margin-bottom:20px}
    .fix26P2Hero h1{margin:0 auto!important;max-width:92%;font-size:clamp(30px,5.8vw,40px)!important;line-height:1.38!important;letter-spacing:-.018em!important;font-weight:780!important;word-break:keep-all!important}
    .fix26P2Episode{margin-top:20px;font-size:16px;line-height:1.65;color:var(--muted);font-weight:650;letter-spacing:0}
    .fix26P2Stats{display:flex;justify-content:center;align-items:center;gap:12px;margin-top:22px;font-size:11px;color:var(--muted)}.fix26P2Stats i{width:3px;height:3px;border-radius:50%;background:currentColor;opacity:.5}
    .fix26P2Bookmarks{max-width:720px;margin:22px auto 0;padding:15px 16px;border:1px solid color-mix(in srgb,var(--theme) 22%,var(--line));border-radius:16px;background:color-mix(in srgb,var(--theme) 4%,var(--card))}
    .fix26P2BookmarksTitle{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.fix26P2BookmarksTitle>div{display:grid;gap:3px}.fix26P2BookmarksTitle b{font-size:13px}.fix26P2BookmarksTitle span{font-size:11px;color:var(--muted)}.fix26P2BookmarksTitle em{font-style:normal;font-size:11px;font-weight:850;color:var(--theme)}
    .fix26P2BookmarkList{display:flex;gap:8px;overflow-x:auto;padding-top:11px}.fix26P2BookmarkList button{flex:0 0 auto;display:flex;align-items:center;gap:7px;max-width:230px}.fix26P2BookmarkList small{font-size:9px;font-weight:900;color:var(--theme)}.fix26P2BookmarkList span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .fix26P2Media{display:grid;gap:14px;max-width:720px;margin:26px auto 0}.fix26P2Media img{width:100%;max-height:72vh;object-fit:contain;border:1px solid var(--line);border-radius:18px;background:var(--card)}
    .fix26P2Paper{max-width:720px;margin:28px auto 0;border:1px solid var(--line);border-radius:20px;background:var(--card);overflow:hidden;box-shadow:0 14px 42px rgba(0,0,0,.055)}
    .fix26P2Article{padding:42px clamp(24px,6vw,54px) 48px;font-size:16.2px;line-height:2.05;letter-spacing:0;word-break:break-word;overflow-wrap:anywhere}.fix26P2Article p,.fix26P2Article div{margin:0 0 1.55em}.fix26P2Article p:last-child,.fix26P2Article div:last-child{margin-bottom:0}
    .fix26P2Divider{text-align:center!important;color:var(--theme)!important;letter-spacing:.45em!important;font-size:11px!important;font-weight:850!important;margin:38px 0!important}
    .fix26P2BookmarkMarker{display:inline-block;width:0;height:0;overflow:visible;vertical-align:baseline}.fix26P2BookmarkMarker:before{content:'🔖';position:absolute;transform:translate(-18px,-1px);font-size:10px;opacity:.72}.fix26P2BookmarkFlash{animation:fix26P2Flash .9s ease}@keyframes fix26P2Flash{0%,100%{background:transparent}35%{background:color-mix(in srgb,var(--theme) 16%,transparent)}}
    .fix26P2Related{max-width:720px;margin:24px auto 0;padding:16px 18px;border:1px solid var(--line);border-radius:16px;background:var(--card)}.fix26P2SectionTitle{font-size:11px;font-weight:850;color:var(--muted);margin-bottom:8px}.fix26P2End{text-align:center;color:var(--theme);opacity:.5;font-size:9px;margin:32px auto 20px}.fix26P2Footer{max-width:720px;margin:0 auto;padding:20px 0 4px;border-top:1px solid var(--line);display:grid;grid-template-columns:1fr 1fr;gap:10px}.fix26P2Footer button{min-height:48px}

    /* 임시 자동저장 상태 */
    .fix26DraftStatus{justify-self:end;width:max-content;margin:4px 0 2px auto;padding:5px 9px;border-radius:999px;font-size:10px;font-weight:800;color:var(--muted);background:var(--soft);border:1px solid var(--line)}
    .fix26DraftStatus[data-state="draft"]{color:var(--theme);background:color-mix(in srgb,var(--theme) 8%,var(--soft))}.fix26DraftStatus[data-state="saving"]{opacity:.75}.fix26DraftStatus[data-state="error"]{color:#b64e58;background:#fff3f3;border-color:#f0d7da}
    .fix26DraftRecovery{position:fixed;inset:0;z-index:120;background:rgba(20,18,24,.6);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:18px}.fix26DraftRecoveryCard{width:min(450px,100%);display:grid;gap:12px;padding:21px;border:1px solid var(--line);border-radius:20px;background:var(--card);box-shadow:0 24px 70px rgba(0,0,0,.28)}.fix26DraftRecoveryIcon{width:44px;height:44px;display:grid;place-items:center;border-radius:14px;background:color-mix(in srgb,var(--theme) 12%,var(--soft));color:var(--theme);font-size:22px;font-weight:900}.fix26DraftRecoveryCard h3{margin:0;font-size:18px}.fix26DraftRecoveryCard p{margin:0;color:var(--muted);font-size:12px;line-height:1.65}.fix26DraftRecoveryMeta{font-size:11px;color:var(--muted)}.fix26DraftRecoveryActions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    @media(max-width:680px){.writingTypeFilterBar{grid-template-columns:56px minmax(0,1fr)!important}.writingTypeEditor{grid-template-columns:56px minmax(0,1fr)!important}.fix26P2Reader{padding:0 12px 24px}.fix26P2Hero{padding:38px 12px 32px}.fix26P2Hero h1{font-size:30px!important;line-height:1.4!important;letter-spacing:-.012em!important;max-width:96%}.fix26P2Episode{margin-top:17px;font-size:15px}.fix26P2Paper{border-radius:18px}.fix26P2Article{padding:32px 20px 38px;font-size:15.7px;line-height:2.02}.fix26DraftRecoveryActions{grid-template-columns:1fr}}
  `;document.head.appendChild(style);
})();
