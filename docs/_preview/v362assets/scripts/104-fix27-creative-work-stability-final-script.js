
(function(){
  const LS_PREFIX='storyhand_creativework_draft_v1:';
  const PREVIEW_LIMIT=4000;
  window.__fix27CwTextBuffer='';

  function creativeWorkHistoryShape(x){
    if(!x)return null;
    if(x.type==='image')return {type:'image',title:x.title||'',tags:x.tags||'',note:x.note||'',imageIds:[...(x.imageIds||[])],externalLinks:(x.externalLinks||[]).map(a=>({name:a?.name||'',url:a?.url||''}))};
    return {type:'text',title:x.title||'',episode:x.episode||'',status:x.status||'',tags:x.tags||'',body:String(x.body||''),externalLinks:(x.externalLinks||[]).map(a=>({name:a?.name||'',url:a?.url||''}))};
  }
  function creativeWorkChanged(a,b){
    try{return JSON.stringify(creativeWorkHistoryShape(a))!==JSON.stringify(creativeWorkHistoryShape(b))}catch(_){return true}
  }

  function clearLegacyCreativeDrafts(){
    try{
      for(let i=localStorage.length-1;i>=0;i--){
        const k=localStorage.key(i)||'';
        if(k.startsWith(LS_PREFIX))localStorage.removeItem(k);
      }
    }catch(_){ }
    try{
      if(db && Object.prototype.hasOwnProperty.call(db,'creativeWorkDrafts')) db.creativeWorkDrafts={};
    }catch(_){ }
    document.querySelectorAll('#fix27CwDraftRecovery,#fix27Cw9DraftRecovery').forEach(x=>x.remove());
    if(document.getElementById('modalCard')?.querySelector('#cwTitle,#cwImageTitle')){
      document.querySelectorAll('#fix26GlobalDraftRecovery').forEach(x=>x.remove());
    }
  }

  function detachGlobalDraft(card){
    if(!card)return;
    try{
      if(card.__fix26GlobalDraftTrigger){
        card.removeEventListener('input',card.__fix26GlobalDraftTrigger,true);
        card.removeEventListener('change',card.__fix26GlobalDraftTrigger,true);
        card.__fix26GlobalDraftTrigger=null;
      }
      if(card.__fix27CwDraftListener){
        card.removeEventListener('input',card.__fix27CwDraftListener,true);
        card.removeEventListener('change',card.__fix27CwDraftListener,true);
        card.__fix27CwDraftListener=null;
      }
    }catch(_){ }
    delete card.dataset.fix26GlobalDraftInstalled;
    delete card.dataset.fix26GlobalDraftSig;
    delete card.dataset.fix27CwDraft;
    delete card.dataset.fix27FinalCwDraft;
    delete card.dataset.fix27PersistentDraftType;
    delete card.dataset.fix27PersistentDraftId;
    delete card.dataset.fix27PersistentDraftBound;
    card.querySelectorAll('.fix26GlobalDraftStatus,.fix26DraftStatus').forEach(x=>x.remove());
  }

  function linksHtml(arr=[]){
    const list=Array.isArray(arr)&&arr.length?arr:[{}];
    return `<div class="linkedBox"><b>외부 링크</b><div class="meta">Pixiv, 포스타입, 원문 페이지 등 필요한 링크를 함께 보관할 수 있습니다.</div><div id="creativeWorkLinkRows" class="creativeWorkLinkRows">${list.map(x=>`<div class="creativeWorkLinkRow"><input class="cwLinkName" placeholder="링크 이름 (선택)" value="${esc(x?.name||'')}"><input class="cwLinkUrl" inputmode="url" placeholder="https://..." value="${esc(x?.url||'')}"><button type="button" class="danger" onclick="this.closest('.creativeWorkLinkRow').remove()">삭제</button></div>`).join('')}</div><button type="button" onclick="addCreativeWorkLinkRow()">+ 링크 추가</button></div>`;
  }
  function collectLinks(){
    const out=[];
    document.querySelectorAll('#creativeWorkLinkRows .creativeWorkLinkRow').forEach(r=>{
      const name=(r.querySelector('.cwLinkName')?.value||'').trim();
      let url=(r.querySelector('.cwLinkUrl')?.value||'').trim();
      if(!url)return;
      if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(url))url='https://'+url;
      try{new URL(url)}catch(_){throw new Error('외부 링크 주소를 확인해 주세요.');}
      out.push({name,url});
    });
    return out;
  }
  function setBodyPreview(text){
    const body=document.getElementById('cwBody');if(!body)return;
    const s=String(text||'');
    body.classList.add('fix27LargeBodyPreview');
    body.textContent=s.length>PREVIEW_LIMIT?s.slice(0,PREVIEW_LIMIT)+`\n\n… 본문 ${s.length.toLocaleString()}자 · 전체 내용은 ‘내용 입력하기’에서 확인`:s;
    const c=document.getElementById('cwBodyCount');if(c)c.textContent=s.length.toLocaleString();
    const n=document.getElementById('cwLargeNotice');if(n)n.textContent=s.length>PREVIEW_LIMIT?'대용량 본문은 편집창에서 일부만 미리 표시합니다. 저장되는 내용은 전체 본문입니다.':'';
  }
  function currentTextObject(id){
    const old=(db.creativeWorks||[]).find(x=>x.id===id)||{};
    return {...old,id:id||old.id||'',type:'text',title:v('cwTitle')||old.title||'제목 없음',episode:v('cwEpisode'),status:v('cwStatus')||'초안',tags:v('cwTags'),body:String(window.__fix27CwTextBuffer||''),externalLinks:collectLinks(),project:old.project||currentProjectId};
  }

  window.openCreativeWorkText=function(id=''){
    clearLegacyCreativeDrafts();
    if(!Array.isArray(db.creativeWorks))db.creativeWorks=[];
    const x=(db.creativeWorks||[]).find(z=>z.id===id)||{id:uid(),type:'text',title:'',episode:'',status:'초안',tags:'',body:'',externalLinks:[],project:currentProjectId};
    window.__fix27CwTextBuffer=String(x.body||'');
    openModal(`<div class="stack"><h2>창작물 · 글</h2><div class="row"><input id="cwTitle" placeholder="제목" value="${esc(x.title||'')}"><input id="cwEpisode" placeholder="회차 / 부제" value="${esc(x.episode||'')}"></div><div class="row"><select id="cwStatus"><option ${x.status==='초안'?'selected':''}>초안</option><option ${x.status==='번역중'?'selected':''}>번역중</option><option ${x.status==='완성'?'selected':''}>완성</option><option ${x.status==='보류'?'selected':''}>보류</option></select><input id="cwTags" placeholder="태그" value="${esc(x.tags||'')}"></div><button class="creativeWorkContentButton" type="button" onclick="openCreativeWorkWriting()">✍ 내용 입력하기</button><div id="cwBody" class="creativeWorkBodyBox fix27LargeBodyPreview"></div><div class="meta"><span id="cwBodyCount">0</span>자</div><div id="cwLargeNotice" class="fix27CwLargeNotice"></div>${linksHtml(x.externalLinks||[])}<div class="fix27CwStableActions">${id?`<button class="danger" type="button" onclick="trashCreativeWork('${id}')">삭제</button>`:''}<button type="button" onclick="exportCreativeWorkEditor('text','${x.id}','txt')">TXT</button><button type="button" onclick="exportCreativeWorkEditor('text','${x.id}','pdf')">PDF</button><button type="button" onclick="closeModal()">닫기</button><button class="fix27CwCommitBtn" type="button" onclick="commitCreativeWorkText('${x.id}')">저장</button></div></div>`);
    setBodyPreview(window.__fix27CwTextBuffer);
    try{syncAppSelect(document.getElementById('cwStatus'))}catch(_){ }
    const card=document.getElementById('modalCard');detachGlobalDraft(card);clearLegacyCreativeDrafts();
    setTimeout(()=>{detachGlobalDraft(document.getElementById('modalCard'));clearLegacyCreativeDrafts()},120);
  };

  window.openCreativeWorkWriting=function(){
    document.getElementById('creativeWorkFullscreen')?.remove();
    const layer=document.createElement('div');layer.className='creativeWorkFullscreen';layer.id='creativeWorkFullscreen';
    layer.innerHTML=`<div class="toolbar"><b>내용 입력하기</b><span class="meta">긴 글 입력용 · 자동저장 없음</span></div><textarea id="cwWritingArea" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea><div class="right"><button type="button" onclick="document.getElementById('creativeWorkFullscreen')?.remove()">취소</button><button class="primary" type="button" onclick="applyCreativeWorkWriting()">적용</button></div>`;
    document.body.appendChild(layer);
    const ta=document.getElementById('cwWritingArea');
    ta.value=String(window.__fix27CwTextBuffer||'');
    requestAnimationFrame(()=>{try{ta.focus({preventScroll:true});if(ta.value.length<20000)ta.setSelectionRange(ta.value.length,ta.value.length)}catch(_){}});
  };
  window.applyCreativeWorkWriting=function(){
    const ta=document.getElementById('cwWritingArea');if(!ta)return;
    window.__fix27CwTextBuffer=String(ta.value||'');
    setBodyPreview(window.__fix27CwTextBuffer);
    document.getElementById('creativeWorkFullscreen')?.remove();
    clearLegacyCreativeDrafts();
  };

  window.commitCreativeWorkText=function(id){
    const title=v('cwTitle').trim();if(!title)return alert('제목을 입력해 주세요.');
    let links;try{links=collectLinks()}catch(e){return alert(e.message)}
    if(!Array.isArray(db.creativeWorks))db.creativeWorks=[];
    const old=(db.creativeWorks||[]).find(x=>x.id===id)||{};
    const obj={...old,id,title,type:'text',episode:v('cwEpisode'),status:v('cwStatus')||'초안',tags:v('cwTags'),body:String(window.__fix27CwTextBuffer||''),externalLinks:links,project:currentProjectId,created:old.created||Date.now(),updated:Date.now()};
    const i=db.creativeWorks.findIndex(x=>x.id===id);
    if(i>=0&&old?.id&&creativeWorkChanged(old,obj)&&typeof window.addEditHistory==='function')window.addEditHistory('creativeWorks',old,'저장 전');
    if(i>=0)db.creativeWorks[i]=obj;else db.creativeWorks.unshift(obj);
    try{persist()}catch(e){console.error(e);return alert('저장 중 오류가 발생했습니다. 본문이 너무 크거나 저장 공간이 부족한지 확인해 주세요.')}
    clearLegacyCreativeDrafts();closeModal();renderCreativeWorks();
  };

  window.openCreativeWorkImage=async function(id=''){
    clearLegacyCreativeDrafts();
    if(!Array.isArray(db.creativeWorks))db.creativeWorks=[];
    const x=(db.creativeWorks||[]).find(z=>z.id===id)||{id:uid(),type:'image',title:'',tags:'',note:'',imageIds:[],externalLinks:[],project:currentProjectId};
    window.__cwImageEdit={id:x.id,images:[...(x.imageIds||[])],originalImages:[...(x.imageIds||[])],removed:[]};
    openModal(`<div class="stack"><h2>창작물 · 이미지</h2><input id="cwImageTitle" placeholder="제목" value="${esc(x.title||'')}"><input id="cwImageTags" placeholder="태그" value="${esc(x.tags||'')}"><textarea id="cwImageNote" style="min-height:100px" placeholder="메모 / 번역 설명">${esc(x.note||'')}</textarea><div class="linkedBox"><div><b>이미지</b><div class="meta">최대 30장까지 등록할 수 있습니다.</div></div><label class="btn" style="text-align:center">+ 이미지 추가<input id="cwImageFiles" type="file" accept="image/*" multiple hidden onchange="addCreativeWorkImages(event)"></label><div id="cwImageGallery" class="creativeWorkGallery"></div><div class="meta" id="cwImageCounter">0 / 30</div></div>${linksHtml(x.externalLinks||[])}<div class="fix27CwStableActions">${id?`<button class="danger" type="button" onclick="trashCreativeWork('${id}')">삭제</button>`:''}<button type="button" onclick="exportCreativeWorkEditor('image','${x.id}','txt')">TXT</button><button type="button" onclick="exportCreativeWorkEditor('image','${x.id}','pdf')">PDF</button><button type="button" onclick="closeModal()">닫기</button><button class="fix27CwCommitBtn" type="button" onclick="commitCreativeWorkImage('${x.id}')">저장</button></div></div>`);
    if(typeof renderCreativeWorkImageEditor==='function')await renderCreativeWorkImageEditor();
    const card=document.getElementById('modalCard');detachGlobalDraft(card);clearLegacyCreativeDrafts();
    setTimeout(()=>{detachGlobalDraft(document.getElementById('modalCard'));clearLegacyCreativeDrafts()},120);
  };
  window.commitCreativeWorkImage=async function(id){
    const title=v('cwImageTitle').trim();if(!title)return alert('제목을 입력해 주세요.');
    const ed=window.__cwImageEdit||{},ids=[...(ed.images||[])];if(!ids.length)return alert('이미지를 한 장 이상 등록해 주세요.');
    let links;try{links=collectLinks()}catch(e){return alert(e.message)}
    if(!Array.isArray(db.creativeWorks))db.creativeWorks=[];
    const old=(db.creativeWorks||[]).find(x=>x.id===id)||{};
    const obj={...old,id,title,type:'image',tags:v('cwImageTags'),note:v('cwImageNote'),imageIds:ids,externalLinks:links,project:currentProjectId,created:old.created||Date.now(),updated:Date.now()};
    const i=db.creativeWorks.findIndex(x=>x.id===id);
    if(i>=0&&old?.id&&creativeWorkChanged(old,obj)&&typeof window.addEditHistory==='function')window.addEditHistory('creativeWorks',old,'저장 전');
    if(i>=0)db.creativeWorks[i]=obj;else db.creativeWorks.unshift(obj);
    /* 수정 이력 복원을 위해 편집에서 제거한 이미지 파일은 즉시 삭제하지 않고 참조만 제거한다. */
    try{persist()}catch(e){console.error(e);return alert('저장 중 오류가 발생했습니다.')}
    clearLegacyCreativeDrafts();closeModal();renderCreativeWorks();
  };

  /* 편집 중에는 공통 자동저장 복구 레이어도 즉시 제거. 창작물만 대상. */
  new MutationObserver(()=>{
    const card=document.getElementById('modalCard');
    if(!card?.querySelector('#cwTitle,#cwImageTitle'))return;
    detachGlobalDraft(card);
    document.querySelectorAll('#fix26GlobalDraftRecovery,#fix27CwDraftRecovery,#fix27Cw9DraftRecovery').forEach(x=>x.remove());
  }).observe(document.body,{childList:true,subtree:true});

  /* 편집 화면에서 TXT/PDF는 대용량 본문 버퍼를 그대로 사용 */
  const prevExportEditor=window.exportCreativeWorkEditor;
  window.exportCreativeWorkEditor=function(type,id,format){
    if(type!=='text')return prevExportEditor.apply(this,arguments);
    let obj;try{obj=currentTextObject(id)}catch(e){return alert(e.message)}
    const old=(db.creativeWorks||[]).find(x=>x.id===id);
    if(!old){
      // 저장 전 새 항목도 기존 내보내기 함수가 받을 수 있도록 임시 객체를 전달하는 경로
      if(format==='txt'){
        const links=(obj.externalLinks||[]).filter(a=>a?.url);
        let out=`${obj.title||'제목 없음'}\n유형: 글\n${obj.episode?'회차 / 부제: '+obj.episode+'\n':''}상태: ${obj.status||'초안'}\n태그: ${obj.tags||''}\n\n${obj.body||''}\n`;
        if(links.length)out+=`\n외부 링크\n${links.map(a=>`- ${a.name||'링크'}: ${a.url}`).join('\n')}\n`;
        return appSaveBlob(new Blob(['\ufeff'+out],{type:'text/plain;charset=utf-8'}),(obj.title||'창작물').replace(/[\\/:*?"<>|]+/g,'_')+'.txt');
      }
    }
    // 기존 exporter가 db 객체를 읽는 경우를 피하기 위해 잠깐 버퍼 기반 객체를 전달 가능한 함수가 없으면 저장된 id 경로 사용
    if(typeof prevExportEditor==='function')return prevExportEditor.call(this,type,id,format);
  };

  clearLegacyCreativeDrafts();
})();
