
(function(){
  const CW='creativeWorks';
  const PREFIX='storyhand_creativework_unified_draft_v1:';
  const MAX_IMAGES=30;
  let draftTimer=null;
  let bodyBuffer='';
  let editState=null;

  const ensureStore=()=>{if(!Array.isArray(db.creativeWorks))db.creativeWorks=[]};
  const find=id=>(db.creativeWorks||[]).find(x=>x.id===id);
  const token=id=>id&&find(id)?id:'new';
  const key=id=>PREFIX+(currentProjectId||'none')+':'+token(id);
  const normalizeType=t=>t==='image'?'image':'text';

  function clearLegacyState(){
    const c=document.getElementById('modalCard');
    if(c){
      delete c.dataset.fix27CwDraft;delete c.dataset.fix27FinalCwDraft;delete c.dataset.fix27PersistentDraftType;delete c.dataset.fix27PersistentDraftId;
      c.querySelectorAll('.fix26GlobalDraftStatus,.fix26DraftStatus').forEach(x=>x.remove());
    }
    document.querySelectorAll('#fix27CwDraftRecovery,#fix27Cw9DraftRecovery').forEach(x=>x.remove());
  }
  function cleanUrl(raw){let s=String(raw||'').trim();if(!s)return '';if(!/^https?:\/\//i.test(s))s='https://'+s;try{const u=new URL(s);return /^https?:$/.test(u.protocol)?u.href:''}catch(_){return ''}}
  function rowHtml(x={}){return `<div class="creativeWorkLinkRow"><input class="cwUnifiedLinkName" placeholder="링크 이름 (선택)" value="${esc(x.name||'')}"><input class="cwUnifiedLinkUrl" inputmode="url" placeholder="https://..." value="${esc(x.url||'')}"><button type="button" class="danger" onclick="this.closest('.creativeWorkLinkRow').remove();scheduleCreativeWorkUnifiedDraft()">삭제</button></div>`}
  function linksHtml(arr=[]){const list=Array.isArray(arr)&&arr.length?arr:[{}];return `<div class="linkedBox"><b>외부 링크</b><div class="meta">Pixiv, 포스타입, 원문 페이지 등 필요한 링크를 함께 보관할 수 있습니다.</div><div id="cwUnifiedLinkRows" class="creativeWorkLinkRows">${list.map(rowHtml).join('')}</div><button type="button" onclick="addCreativeWorkUnifiedLinkRow()">+ 링크 추가</button></div>`}
  function collectLinks(strict=false){const out=[];document.querySelectorAll('#cwUnifiedLinkRows .creativeWorkLinkRow').forEach(r=>{const raw=r.querySelector('.cwUnifiedLinkUrl')?.value||'',url=cleanUrl(raw);if(strict&&raw.trim()&&!url)throw new Error('외부 링크 주소를 확인해 주세요.');if(url)out.push({name:(r.querySelector('.cwUnifiedLinkName')?.value||'').trim(),url})});return out}

  function status(text,state=''){
    const el=document.getElementById('cwUnifiedDraftStatus');if(!el)return;el.textContent=text;el.dataset.state=state;
  }
  function readDraft(id){try{const raw=localStorage.getItem(key(id));return raw?JSON.parse(raw):null}catch(_){return null}}
  function removeDraft(id){try{localStorage.removeItem(key(id))}catch(_){}clearTimeout(draftTimer)}
  function snapshot(){
    if(!editState)return null;
    return {version:1,updated:Date.now(),project:currentProjectId||null,id:editState.id||'',type:normalizeType(document.getElementById('cwUnifiedType')?.value||editState.type),title:document.getElementById('cwUnifiedTitle')?.value||'',episode:document.getElementById('cwUnifiedEpisode')?.value||'',status:document.getElementById('cwUnifiedStatus')?.value||'초안',tags:document.getElementById('cwUnifiedTags')?.value||'',body:bodyBuffer||'',note:document.getElementById('cwUnifiedNote')?.value||'',imageIds:[...(editState.images||[])],externalLinks:collectLinks(false)};
  }
  function writeDraft(){
    const d=snapshot();if(!d)return;status('저장 중','saving');
    try{localStorage.setItem(key(editState.sourceId||''),JSON.stringify(d));status('임시 저장됨','draft')}catch(e){status('저장 실패','error')}
  }
  window.scheduleCreativeWorkUnifiedDraft=function(immediate=false){clearTimeout(draftTimer);status('입력 중','editing');if(immediate)writeDraft();else draftTimer=setTimeout(writeDraft,1800)};

  function applyDraft(d){
    if(!d)return;
    const set=(id,val)=>{const e=document.getElementById(id);if(e)e.value=String(val??'')};
    set('cwUnifiedType',normalizeType(d.type));set('cwUnifiedTitle',d.title);set('cwUnifiedEpisode',d.episode);set('cwUnifiedStatus',d.status||'초안');set('cwUnifiedTags',d.tags);set('cwUnifiedNote',d.note);
    bodyBuffer=String(d.body||'');editState.images=[...(d.imageIds||[])].slice(0,MAX_IMAGES);
    const host=document.getElementById('cwUnifiedLinkRows');if(host){host.innerHTML=(d.externalLinks?.length?d.externalLinks:[{}]).map(rowHtml).join('')}
    try{syncAppSelect(document.getElementById('cwUnifiedType'));syncAppSelect(document.getElementById('cwUnifiedStatus'))}catch(_){ }
    refreshMode();refreshBodyPreview();renderImages();status('임시 내용 복구됨','draft');
  }
  function recovery(id,d){
    if(!d||document.getElementById('cwUnifiedRecovery'))return;
    const saved=id?find(id):null;if(saved&&Number(d.updated||0)<=Number(saved.updated||0)+500)return;
    const layer=document.createElement('div');layer.id='cwUnifiedRecovery';layer.className='fix26GlobalDraftRecovery';
    layer.innerHTML=`<div class="fix26GlobalDraftRecoveryCard"><div class="fix26GlobalDraftRecoveryIcon">↺</div><h3>저장되지 않은 작성 내용이 있습니다.</h3><div class="fix26GlobalDraftRecoveryMeta">${new Date(Number(d.updated)||Date.now()).toLocaleString()}</div><p>창작물 편집 중 임시 저장된 내용을 복구할까요?</p><div class="fix26GlobalDraftRecoveryActions"><button type="button" data-keep>기존 저장본 유지</button><button type="button" class="primary" data-restore>임시 내용 복구</button></div></div>`;
    document.body.appendChild(layer);layer.querySelector('[data-keep]').onclick=()=>{removeDraft(id);layer.remove();status('저장됨','saved')};layer.querySelector('[data-restore]').onclick=()=>{applyDraft(d);layer.remove()};
  }

  function refreshMode(){
    const type=normalizeType(document.getElementById('cwUnifiedType')?.value||editState?.type);
    document.getElementById('cwUnifiedTextSection')?.classList.toggle('cwUnifiedHidden',type!=='text');
    document.getElementById('cwUnifiedImageSection')?.classList.toggle('cwUnifiedHidden',type!=='image');
    const ep=document.getElementById('cwUnifiedEpisode');if(ep)ep.closest('.cwUnifiedTextMeta')?.classList.toggle('cwUnifiedHidden',type!=='text');
  }
  function refreshBodyPreview(){
    const box=document.getElementById('cwUnifiedBodyPreview'),cnt=document.getElementById('cwUnifiedBodyCount');if(!box)return;const s=String(bodyBuffer||'');box.textContent=s; if(cnt)cnt.textContent=s.length.toLocaleString();
  }
  async function renderImages(){
    const host=document.getElementById('cwUnifiedImageGallery');if(!host||!editState)return;const html=[];
    for(const fid of(editState.images||[])){try{const data=await getFile(fid);if(data)html.push(`<div class="creativeWorkGalleryItem" data-id="${fid}"><img src="${data}"><button type="button" onclick="removeCreativeWorkUnifiedImage('${fid}')">×</button></div>`)}catch(_){}}
    host.innerHTML=html.join('')||'<div class="meta">등록된 이미지가 없습니다.</div>';const c=document.getElementById('cwUnifiedImageCounter');if(c)c.textContent=`${(editState.images||[]).length} / ${MAX_IMAGES}`;
  }

  window.addCreativeWorkUnifiedLinkRow=function(){document.getElementById('cwUnifiedLinkRows')?.insertAdjacentHTML('beforeend',rowHtml());scheduleCreativeWorkUnifiedDraft()};
  window.changeCreativeWorkUnifiedType=function(){refreshMode();scheduleCreativeWorkUnifiedDraft()};
  window.openCreativeWorkUnifiedWriting=function(){
    document.getElementById('cwUnifiedWritingOverlay')?.remove();
    const ov=document.createElement('div');ov.id='cwUnifiedWritingOverlay';ov.className='cwUnifiedWritingOverlay';
    ov.innerHTML=`<div class="fix26WritingExpandHead"><b>내용 입력하기</b><span id="cwUnifiedWritingCount"></span></div><textarea id="cwUnifiedWritingTextarea" class="fix26WritingExpandTextarea" autocomplete="off" autocapitalize="sentences" spellcheck="false"></textarea><div class="fix26WritingExpandFoot"><button type="button" data-cancel>취소</button><button type="button" class="primary" data-apply>적용</button></div>`;
    document.body.appendChild(ov);const ta=ov.querySelector('#cwUnifiedWritingTextarea'),count=ov.querySelector('#cwUnifiedWritingCount');ta.value=String(bodyBuffer||'');const upd=()=>{bodyBuffer=ta.value;count.textContent=`${ta.value.length.toLocaleString()}자`;scheduleCreativeWorkUnifiedDraft()};count.textContent=`${ta.value.length.toLocaleString()}자`;
    // 창작물 구형 리스너들이 대용량 input/paste를 다시 처리하지 못하도록 오버레이 안에서 이벤트를 격리합니다.
    ta.addEventListener('input',e=>{e.stopPropagation();upd()});ta.addEventListener('change',e=>e.stopPropagation());ta.addEventListener('paste',e=>e.stopPropagation());
    ov.querySelector('[data-cancel]').onclick=()=>ov.remove();ov.querySelector('[data-apply]').onclick=()=>{bodyBuffer=ta.value;refreshBodyPreview();scheduleCreativeWorkUnifiedDraft(true);ov.remove()};
    setTimeout(()=>{try{ta.focus({preventScroll:true});const end=ta.value.length;ta.setSelectionRange(end,end);ta.scrollTop=ta.scrollHeight}catch(_){}},60);
  };

  window.addCreativeWorkUnifiedImages=async function(e){
    if(!editState)return;let files=[...(e.target.files||[])],left=MAX_IMAGES-(editState.images||[]).length;if(files.length>left){alert(`이미지는 최대 ${MAX_IMAGES}장까지 등록할 수 있습니다. 이번에는 ${left}장만 추가합니다.`);files=files.slice(0,left)}
    for(const f of files){const fid='cwimg_'+uid(),data=await fileToData(f);await putFile(fid,data);editState.images.push(fid)}e.target.value='';await renderImages();scheduleCreativeWorkUnifiedDraft(true);
  };
  window.removeCreativeWorkUnifiedImage=async function(fid){if(!editState)return;editState.images=(editState.images||[]).filter(x=>x!==fid);if(!(editState.originalImages||[]).includes(fid)){try{await delFile(fid)}catch(_){}}await renderImages();scheduleCreativeWorkUnifiedDraft(true)};

  window.openCreativeWorkUnified=async function(id='',forcedType=''){
    ensureStore();clearLegacyState();const old=id?find(id):null;const type=normalizeType(forcedType||old?.type||'text');
    const x=old||{id:uid(),type,title:'',episode:'',status:'초안',tags:'',body:'',note:'',imageIds:[],externalLinks:[],project:currentProjectId};
    editState={id:x.id,sourceId:id||'',type,images:[...(x.imageIds||[])],originalImages:[...(x.imageIds||[])]};bodyBuffer=String(x.body||'');
    openModal(`<div class="stack" id="cwUnifiedEditor"><h2>창작물 편집</h2><label class="cwUnifiedTypeRow"><span>분류</span><select id="cwUnifiedType" onchange="changeCreativeWorkUnifiedType()"><option value="text" ${type==='text'?'selected':''}>글</option><option value="image" ${type==='image'?'selected':''}>이미지</option></select></label><input id="cwUnifiedTitle" placeholder="제목" value="${esc(x.title||'')}"><div class="row cwUnifiedTextMeta"><input id="cwUnifiedEpisode" placeholder="회차 / 부제" value="${esc(x.episode||'')}"><select id="cwUnifiedStatus"><option ${x.status==='초안'?'selected':''}>초안</option><option ${x.status==='번역중'?'selected':''}>번역중</option><option ${x.status==='완성'?'selected':''}>완성</option><option ${x.status==='보류'?'selected':''}>보류</option></select></div><input id="cwUnifiedTags" placeholder="태그" value="${esc(x.tags||'')}"><section id="cwUnifiedTextSection" class="cwUnifiedSection"><button class="fix26ExpandBodyBtn fix26ContentInputBtn" type="button" onclick="openCreativeWorkUnifiedWriting()">✍ 내용 입력하기</button><div id="cwUnifiedBodyPreview" class="cwUnifiedBodyPreview"></div><div class="meta"><span id="cwUnifiedBodyCount">0</span>자</div></section><section id="cwUnifiedImageSection" class="cwUnifiedSection"><textarea id="cwUnifiedNote" style="min-height:100px" placeholder="메모 / 번역 설명">${esc(x.note||'')}</textarea><div class="linkedBox"><div><b>이미지</b><div class="meta">최대 ${MAX_IMAGES}장까지 등록할 수 있습니다.</div></div><label class="btn" style="text-align:center">+ 이미지 추가<input id="cwUnifiedImageFiles" type="file" accept="image/*" multiple hidden onchange="addCreativeWorkUnifiedImages(event)"></label><div id="cwUnifiedImageGallery" class="creativeWorkGallery"></div><div class="meta" id="cwUnifiedImageCounter">0 / ${MAX_IMAGES}</div></div></section>${linksHtml(x.externalLinks||[])}<div id="cwUnifiedDraftStatus" class="cwUnifiedDraftStatus" data-state="saved">저장됨</div>${id?`<div class="cwUnifiedActions cwEditActions"><div class="cwUnifiedActionRow cwThree"><button type="button" onclick="exportCreativeWorkUnified('pdf')">PDF</button><button type="button" onclick="exportCreativeWorkUnified('txt')">TXT</button><button type="button" onclick="closeModal()">닫기</button></div><div class="cwUnifiedActionRow cwThree"><button type="button" onclick="copyCreativeWorkUnified()">복사</button><button class="danger" type="button" onclick="trashCreativeWork('${id}')">삭제</button><button class="primary cwUnifiedSaveButton" type="button" aria-label="저장" onclick="commitCreativeWorkUnified('${x.id}')"></button></div></div>`:`<div class="cwUnifiedActions cwNewActions"><div class="cwUnifiedActionRow cwFour"><button type="button" onclick="exportCreativeWorkUnified('pdf')">PDF</button><button type="button" onclick="exportCreativeWorkUnified('txt')">TXT</button><button type="button" onclick="closeModal()">닫기</button><button class="primary cwUnifiedSaveButton" type="button" aria-label="저장" onclick="commitCreativeWorkUnified('${x.id}')"></button></div></div>`}</div>`);
    clearLegacyState();try{enhanceAllSelects(document.getElementById('modalCard'))}catch(_){ }
    const card=document.getElementById('modalCard');if(card&&!card.dataset.cwUnifiedBound){const handler=e=>{if(!e.target.closest?.('#cwUnifiedEditor'))return;if(e.target.matches('input,textarea,select')||e.target.closest('#cwUnifiedLinkRows'))scheduleCreativeWorkUnifiedDraft()};card.addEventListener('input',handler,true);card.addEventListener('change',handler,true);card.dataset.cwUnifiedBound='1'}
    refreshMode();refreshBodyPreview();await renderImages();const d=readDraft(id||'');if(d)setTimeout(()=>recovery(id||'',d),100);
  };

  window.commitCreativeWorkUnified=async function(id){
    const title=(document.getElementById('cwUnifiedTitle')?.value||'').trim();if(!title)return alert('제목을 입력해 주세요.');let links;try{links=collectLinks(true)}catch(e){return alert(e.message)}
    const type=normalizeType(document.getElementById('cwUnifiedType')?.value);if(type==='image'&&!(editState?.images||[]).length)return alert('이미지를 한 장 이상 등록해 주세요.');
    ensureStore();const old=find(id)||{};const obj={...old,id,title,type,episode:document.getElementById('cwUnifiedEpisode')?.value||'',status:document.getElementById('cwUnifiedStatus')?.value||'초안',tags:document.getElementById('cwUnifiedTags')?.value||'',body:bodyBuffer||'',note:document.getElementById('cwUnifiedNote')?.value||'',imageIds:[...(editState?.images||[])],externalLinks:links,project:currentProjectId,created:old.created||Date.now(),updated:Date.now()};
    const changed=()=>{try{const a={...old};delete a.updated;const b={...obj};delete b.updated;return JSON.stringify(a)!==JSON.stringify(b)}catch(_){return true}};
    const i=db.creativeWorks.findIndex(x=>x.id===id);if(i>=0&&old?.id&&changed()&&typeof window.addEditHistory==='function')window.addEditHistory(CW,old,'저장 전');if(i>=0)db.creativeWorks[i]=obj;else db.creativeWorks.unshift(obj);
    removeDraft(editState?.sourceId||'');persist();editState=null;bodyBuffer='';closeModal();renderCreativeWorks();
  };

  window.copyCreativeWorkUnified=async function(){
    if(!editState)return;
    const type=normalizeType(document.getElementById('cwUnifiedType')?.value);
    let text='';
    if(type==='image'){
      const note=document.getElementById('cwUnifiedNote')?.value||'';
      let links=[];try{links=collectLinks(false)}catch(_){ }
      text=[note,links.map(x=>`${x.name||'링크'}: ${x.url}`).join('\n')].filter(Boolean).join('\n\n');
    }else{
      text=String(bodyBuffer||'');
    }
    if(!text)return alert('복사할 내용이 없습니다.');
    try{
      if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(text);alert('복사했습니다.');return;}
    }catch(_){ }
    const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.left='-9999px';ta.style.top='0';document.body.appendChild(ta);ta.focus();ta.select();
    let ok=false;try{ok=document.execCommand('copy')}catch(_){ }ta.remove();alert(ok?'복사했습니다.':'복사하지 못했습니다.');
  };

  window.exportCreativeWorkUnified=async function(format){
    if(!editState)return;let links=[];try{links=collectLinks(false)}catch(_){ }const obj={...(find(editState.sourceId)||{}),id:editState.id,title:document.getElementById('cwUnifiedTitle')?.value||'창작물',type:normalizeType(document.getElementById('cwUnifiedType')?.value),episode:document.getElementById('cwUnifiedEpisode')?.value||'',status:document.getElementById('cwUnifiedStatus')?.value||'초안',tags:document.getElementById('cwUnifiedTags')?.value||'',body:bodyBuffer||'',note:document.getElementById('cwUnifiedNote')?.value||'',imageIds:[...(editState.images||[])],externalLinks:links,project:currentProjectId};
    if(typeof window.exportCreativeWork==='function'){const existing=find(editState.sourceId);if(existing&&JSON.stringify(existing)===JSON.stringify(obj))return exportCreativeWork(existing.id,format)}
    const name=String(obj.title||'창작물').replace(/[\\/:*?"<>|]+/g,'_').trim()||'창작물';if(format==='txt'){const text=obj.type==='image'?`[창작물 · 이미지]\n제목: ${obj.title}\n태그: ${obj.tags||''}\n이미지: ${(obj.imageIds||[]).length}장\n\n${obj.note||''}\n\n${links.map(x=>`${x.name||'링크'}: ${x.url}`).join('\n')}`:`[창작물 · 글]\n제목: ${obj.title}\n회차 / 부제: ${obj.episode||''}\n상태: ${obj.status||''}\n태그: ${obj.tags||''}\n\n${obj.body||''}\n\n${links.map(x=>`${x.name||'링크'}: ${x.url}`).join('\n')}`;return appSaveBlob(new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}),name+'.txt')}
    if(typeof window.pdfDocumentHtml==='function')return appPrint(name,await pdfDocumentHtml(CW,obj));alert('PDF 내보내기를 사용할 수 없습니다.');
  };

  // 최종 진입 규칙: 목록 탭은 미리보기, 새 항목/편집 버튼만 통합 편집기로 진입.
  window.newCreativeWork=function(){return window.openCreativeWorkUnified('','text')};
  window.openCreativeWorkText=function(id=''){return window.openCreativeWorkUnified(id,'text')};
  window.openCreativeWorkImage=function(id=''){return window.openCreativeWorkUnified(id,'image')};
  window.saveCreativeWorkText=function(id){return window.commitCreativeWorkUnified(id)};
  window.saveCreativeWorkImage=function(id){return window.commitCreativeWorkUnified(id)};
  window.openCreativeWork=function(id){
    const item=(db.creativeWorks||[]).find(x=>x.id===id);
    if(!item)return;
    if(typeof window.openCreativeWorkPreview==='function')return window.openCreativeWorkPreview(id);
    return window.openCreativeWorkUnified(id,item.type||'text');
  };

  // 앱이 백그라운드로 내려갈 때 현재 통합 편집 초안을 한 번 더 저장합니다.
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&editState)writeDraft()});
  window.addEventListener('pagehide',()=>{if(editState)writeDraft()});
})();
