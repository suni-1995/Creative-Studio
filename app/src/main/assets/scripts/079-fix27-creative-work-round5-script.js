
(()=>{
  const CW_KIND='creativeWorks';
  const CW_DRAFT_PREFIX='storyhand_creativework_draft_v1:';
  let cwDraftTimer=null;

  const cwFind=id=>(db.creativeWorks||[]).find(x=>x.id===id);
  const cwIsExisting=id=>!!cwFind(id);
  const cwDraftToken=(type,id)=>cwIsExisting(id)?id:`new-${type}`;
  const cwDraftKey=(type,id)=>`${CW_DRAFT_PREFIX}${currentProjectId||'none'}:${type}:${cwDraftToken(type,id)}`;
  function cwReadDraft(type,id){try{const raw=localStorage.getItem(cwDraftKey(type,id));return raw?JSON.parse(raw):null}catch(_){return null}}
  function cwRemoveDraft(type,id){try{localStorage.removeItem(cwDraftKey(type,id))}catch(_){}}
  function cwLinksSnapshot(){
    return [...document.querySelectorAll('#creativeWorkLinkRows .creativeWorkLinkRow')].map(r=>({
      name:(r.querySelector('.cwLinkName')?.value||'').trim(),
      url:(r.querySelector('.cwLinkUrl')?.value||'').trim()
    })).filter(x=>x.name||x.url);
  }
  function cwBodyValue(){const b=document.getElementById('cwBody');return b?.dataset?.text ?? b?.textContent ?? ''}
  function cwSnapshot(type,id){
    if(type==='image')return {type,id,updated:Date.now(),title:v('cwImageTitle'),tags:v('cwImageTags'),note:v('cwImageNote'),externalLinks:cwLinksSnapshot(),imageIds:[...(window.__cwImageEdit?.images||[])]};
    return {type,id,updated:Date.now(),title:v('cwTitle'),episode:v('cwEpisode'),status:v('cwStatus'),tags:v('cwTags'),body:cwBodyValue(),externalLinks:cwLinksSnapshot()};
  }
  function cwStatus(text,state='draft'){
    const card=document.getElementById('modalCard');if(!card)return;
    let el=card.querySelector('.fix26GlobalDraftStatus');
    if(!el){el=document.createElement('div');el.className='fix26GlobalDraftStatus';const foot=[...card.querySelectorAll('.right')].pop();if(foot)foot.insertAdjacentElement('beforebegin',el);else card.appendChild(el)}
    el.textContent=text;el.dataset.state=state;
  }
  function cwWriteDraft(type,id){
    try{localStorage.setItem(cwDraftKey(type,id),JSON.stringify(cwSnapshot(type,id)));cwStatus('임시 저장됨','draft')}
    catch(_){cwStatus('저장 실패','error')}
  }
  function cwScheduleDraft(type,id){clearTimeout(cwDraftTimer);cwStatus('입력 중','editing');cwDraftTimer=setTimeout(()=>cwWriteDraft(type,id),1800)}
  function cwSetLinks(arr){
    const host=document.getElementById('creativeWorkLinkRows');if(!host)return;host.innerHTML='';
    const list=Array.isArray(arr)&&arr.length?arr:[{}];
    for(const x of list){
      try{addCreativeWorkLinkRow()}catch(_){continue}
      const row=host.lastElementChild;if(!row)continue;
      const n=row.querySelector('.cwLinkName'),u=row.querySelector('.cwLinkUrl');if(n)n.value=x.name||'';if(u)u.value=x.url||'';
    }
  }
  async function cwRenderRestoredImages(){
    const host=document.getElementById('cwImageGallery');if(!host)return;const ids=[...(window.__cwImageEdit?.images||[])],out=[];
    for(const fid of ids){try{const d=await getFile(fid);if(d)out.push(`<div class="creativeWorkGalleryItem" data-id="${fid}"><img src="${d}"><button type="button" onclick="removeCreativeWorkImage('${fid}')">×</button></div>`)}catch(_){}}
    host.innerHTML=out.join('')||'<div class="meta">등록된 이미지가 없습니다.</div>';const c=document.getElementById('cwImageCounter');if(c)c.textContent=`${ids.length} / 30`;
  }
  async function cwApplyDraft(type,draft){
    if(type==='image'){
      const set=(id,val)=>{const e=document.getElementById(id);if(e)e.value=val??''};set('cwImageTitle',draft.title);set('cwImageTags',draft.tags);set('cwImageNote',draft.note);cwSetLinks(draft.externalLinks);if(window.__cwImageEdit)window.__cwImageEdit.images=[...(draft.imageIds||[])];await cwRenderRestoredImages();
    }else{
      const set=(id,val)=>{const e=document.getElementById(id);if(e)e.value=val??''};set('cwTitle',draft.title);set('cwEpisode',draft.episode);set('cwStatus',draft.status||'초안');set('cwTags',draft.tags);const b=document.getElementById('cwBody');if(b){b.dataset.text=draft.body||'';b.textContent=draft.body||''}const c=document.getElementById('cwBodyCount');if(c)c.textContent=String(draft.body||'').length.toLocaleString();cwSetLinks(draft.externalLinks);
    }
    try{document.querySelectorAll('#modalCard select').forEach(s=>syncAppSelect(s))}catch(_){}cwStatus('임시 내용 복구됨','draft');
  }
  function cwRecovery(type,id,draft){
    if(!draft||document.getElementById('fix27CwDraftRecovery'))return;
    const layer=document.createElement('div');layer.id='fix27CwDraftRecovery';layer.className='fix26GlobalDraftRecovery';
    layer.innerHTML=`<div class="fix26GlobalDraftRecoveryCard"><div class="fix26GlobalDraftRecoveryIcon">↺</div><h3>저장되지 않은 작성 내용이 있습니다.</h3><div class="fix26GlobalDraftRecoveryMeta">${new Date(Number(draft.updated)||Date.now()).toLocaleString()}</div><p>창작물 편집 중 임시 저장된 내용을 복구할까요?</p><div class="fix26GlobalDraftRecoveryActions"><button type="button" data-keep>기존 저장본 유지</button><button type="button" class="primary" data-restore>임시 내용 복구</button></div></div>`;
    document.body.appendChild(layer);layer.querySelector('[data-keep]').onclick=()=>{cwRemoveDraft(type,id);layer.remove();cwStatus('저장됨','saved')};layer.querySelector('[data-restore]').onclick=async()=>{await cwApplyDraft(type,draft);layer.remove()};
  }
  function cwInstallDraft(type,id){
    const card=document.getElementById('modalCard');if(!card)return;card.dataset.fix27CwDraft=`${type}:${id}`;
    const listener=e=>{if(!card.isConnected||e.target.closest?.('.fix26GlobalDraftRecovery'))return;if(e.target.matches?.('input,textarea,select')||e.target.closest?.('#creativeWorkLinkRows'))cwScheduleDraft(type,id)};
    card.addEventListener('input',listener,true);card.addEventListener('change',listener,true);card.__fix27CwDraftListener=listener;
    const draft=cwReadDraft(type,id);if(draft)setTimeout(()=>cwRecovery(type,id,draft),120);
  }

  /* 편집창이 열린 뒤 창작물 전용 임시 저장을 붙입니다. */
  const baseOpenText=window.openCreativeWorkText;
  window.openCreativeWorkText=function(id=''){
    const r=baseOpenText.apply(this,arguments);const actualId=id||String(document.querySelector('#modalCard button[onclick*="saveCreativeWorkText("]')?.getAttribute('onclick')||'').match(/saveCreativeWorkText\('([^']+)'\)/)?.[1]||'';
    setTimeout(()=>cwInstallDraft('text',actualId),260);return r;
  };
  const baseOpenImage=window.openCreativeWorkImage;
  window.openCreativeWorkImage=async function(id=''){
    const r=await baseOpenImage.apply(this,arguments);const actualId=id||window.__cwImageEdit?.id||'';setTimeout(()=>cwInstallDraft('image',actualId),260);return r;
  };

  /* 전체화면 내용 입력기의 본문도 실제 임시 저장 데이터에 포함시킵니다. */
  const baseApplyWriting=window.applyCreativeWorkWriting;
  window.applyCreativeWorkWriting=function(){const r=baseApplyWriting.apply(this,arguments);const sig=document.getElementById('modalCard')?.dataset.fix27CwDraft;if(sig){const [type,...rest]=sig.split(':');cwScheduleDraft(type,rest.join(':'))}return r};

  /* 정상 저장 성공 시 창작물 전용 임시본 삭제. */
  const baseSaveText=window.saveCreativeWorkText;
  window.saveCreativeWorkText=function(id){const before=Number(cwFind(id)?.updated||0);const r=baseSaveText.apply(this,arguments);setTimeout(()=>{const after=Number(cwFind(id)?.updated||0),closed=document.getElementById('modal')?.classList.contains('hidden');if(closed&&after>before)cwRemoveDraft('text',id)},350);return r};
  const baseSaveImage=window.saveCreativeWorkImage;
  window.saveCreativeWorkImage=async function(id){const before=Number(cwFind(id)?.updated||0);const r=await baseSaveImage.apply(this,arguments);setTimeout(()=>{const after=Number(cwFind(id)?.updated||0),closed=document.getElementById('modal')?.classList.contains('hidden');if(closed&&after>before)cwRemoveDraft('image',id)},350);return r};

  const baseAddCwImages=window.addCreativeWorkImages;
  window.addCreativeWorkImages=async function(e){const r=await baseAddCwImages.apply(this,arguments);const sig=document.getElementById('modalCard')?.dataset.fix27CwDraft;if(sig){const [type,...rest]=sig.split(':');cwScheduleDraft(type,rest.join(':'))}return r};
  const baseRemoveCwImage=window.removeCreativeWorkImage;
  window.removeCreativeWorkImage=async function(fid){const r=await baseRemoveCwImage.apply(this,arguments);const sig=document.getElementById('modalCard')?.dataset.fix27CwDraft;if(sig){const [type,...rest]=sig.split(':');cwScheduleDraft(type,rest.join(':'))}return r};

  /* 창작물도 기존 길게 누르기 선택모드의 공통 경로에 편입합니다. */
  const baseParseBulkTarget=window.parseBulkTarget||parseBulkTarget;
  parseBulkTarget=function(el){
    if(el?.dataset?.bulkKind&&el?.dataset?.bulkId)return {kind:el.dataset.bulkKind,id:el.dataset.bulkId};
    const code=el?.getAttribute?.('onclick')||'';const m=code.match(/openCreativeWork\('([^']+)'\)/);if(m)return {kind:CW_KIND,id:m[1]};
    return baseParseBulkTarget(el);
  };
  const baseRenderCreativeWorks=window.renderCreativeWorks;
  window.renderCreativeWorks=async function(){const r=await baseRenderCreativeWorks.apply(this,arguments);document.querySelectorAll('#creativeWorksList .item').forEach(el=>{const m=String(el.getAttribute('onclick')||'').match(/openCreativeWork\('([^']+)'\)/);if(!m)return;el.dataset.bulkKind=CW_KIND;el.dataset.bulkId=m[1];el.classList.add('bulkSelectable')});return r};

  /* 읽기 모드는 fix26 썰/장문·연재본과 동일한 헤더/본문 테마를 사용합니다. */
  function cwReaderLinks(arr=[]){arr=(arr||[]).filter(x=>x?.url);if(!arr.length)return'';return `<section class="fix27CwReaderLinks"><div class="fix26P2SectionTitle">외부 링크</div><div class="creativeWorkPreviewLinks">${arr.map(x=>`<button type="button" class="externalLinkChip" onclick="openExternalUrl('${encodeURIComponent(x.url||'')}')">${esc(x.name||x.url||'링크')}</button>`).join('')}</div></section>`}
  window.openCreativeWorkReader=async function(id){
    const x=cwFind(id);if(!x)return;let media='';
    if(x.type==='image')for(const fid of(x.imageIds||[])){try{const d=await getFile(fid);if(d)media+=`<img src="${d}" alt="">`}catch(_){}}
    if(x.type==='image'){
      openModal(`<div class="fix26P2Reader"><div class="fix26P2Hero"><div class="fix26P2Kicker">CREATIVE WORK · IMAGE</div><h1>${esc(x.title||'제목 없음')}</h1><div class="fix26P2Stats"><span>${(x.imageIds||[]).length}장</span>${x.note?'<i></i><span>메모 있음</span>':''}</div></div>${x.note?`<main class="fix26P2Paper"><article class="fix26P2Article fix27CwReaderNote">${esc(x.note)}</article></main>`:''}${media?`<div class="fix26P2Media fix27CwReaderImageStack">${media}</div>`:'<div class="empty">등록된 이미지가 없습니다.</div>'}${cwReaderLinks(x.externalLinks)}<div class="fix26P2End">◆</div><footer class="fix26P2Footer fix27CwReaderFooter"><button type="button" onclick="closeModal()">닫기</button><button type="button" onclick="openCreativeWorkPreview('${id}')">미리보기</button><button type="button" class="primary" onclick="closeModal();setTimeout(()=>openCreativeWorkImage('${id}'),220)">편집</button></footer></div>`);
    }else{
      const body=String(x.body||''),words=body.trim()?body.trim().split(/\s+/).length:0;
      openModal(`<div class="fix26P2Reader"><div class="fix26P2Hero"><div class="fix26P2Kicker">CREATIVE WORK · READING</div><h1>${esc(x.title||'제목 없음')}</h1>${x.episode?`<div class="fix26P2Episode">${esc(x.episode)}</div>`:''}<div class="fix26P2Stats"><span>${body.length.toLocaleString()}자</span><i></i><span>${words.toLocaleString()}단어</span></div></div><main class="fix26P2Paper"><article class="fix26P2Article">${esc(body||'내용 없음').replace(/\n/g,'<br>')}</article></main>${cwReaderLinks(x.externalLinks)}<div class="fix26P2End">◆</div><footer class="fix26P2Footer fix27CwReaderFooter"><button type="button" onclick="closeModal()">닫기</button><button type="button" onclick="openCreativeWorkPreview('${id}')">미리보기</button><button type="button" class="primary" onclick="closeModal();setTimeout(()=>openCreativeWorkText('${id}'),220)">편집</button></footer></div>`);
    }
    const card=document.getElementById('modalCard');if(card){card.classList.remove('fix25ReaderV3Card','fix26ReaderCard');card.classList.add('fix26P2ReaderCard');card.scrollTop=0}
  };
})();
