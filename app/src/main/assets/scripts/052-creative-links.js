
(function(){
  function creativeLinkProject(){return ['advanced','general','short','fanwork'].includes(currentProjectType())}
  function cleanExternalUrl(url){
    url=String(url||'').trim(); if(!url)return '';
    if(!/^https?:\/\//i.test(url))url='https://'+url;
    try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.href:''}catch(_){return ''}
  }
  function externalLinkName(link){
    const name=String(link?.name||'').trim(); if(name)return name;
    try{return new URL(link?.url||'').hostname||'링크'}catch(_){return '링크'}
  }
  function normalizedExternalLinks(arr){
    return (Array.isArray(arr)?arr:[]).map(x=>({name:String(x?.name||'').trim(),url:cleanExternalUrl(x?.url||'')})).filter(x=>x.url);
  }
  window.addExternalLinkRow=function(name='',url=''){
    const host=document.querySelector('#modalCard .externalLinkRows'); if(!host)return;
    host.insertAdjacentHTML('beforeend',externalLinkRowHtml({name,url}));
  };
  window.removeExternalLinkRow=function(btn){btn?.closest('.externalLinkRow')?.remove()};
  function externalLinkRowHtml(x={}){return `<div class="externalLinkRow"><input class="externalLinkName" placeholder="링크 이름 (선택)" value="${esc(x.name||'')}"><input class="externalLinkUrl" inputmode="url" placeholder="https://..." value="${esc(x.url||'')}"><button type="button" class="danger" onclick="removeExternalLinkRow(this)">삭제</button></div>`}
  function externalLinkEditorHtml(arr=[]){
    arr=normalizedExternalLinks(arr);
    return `<div class="linkedBox externalLinkBox"><div><b>외부 링크</b><div class="meta">사이트 주소를 필요할 때 바로 열 수 있습니다. 선택사항입니다.</div></div><div class="externalLinkRows">${arr.length?arr.map(externalLinkRowHtml).join(''):externalLinkRowHtml()}</div><button type="button" onclick="addExternalLinkRow()">+ 링크 추가</button></div>`;
  }
  function collectExternalLinks(){
    const out=[];
    document.querySelectorAll('#modalCard .externalLinkRow').forEach(row=>{
      const url=cleanExternalUrl(row.querySelector('.externalLinkUrl')?.value||'');
      const raw=String(row.querySelector('.externalLinkUrl')?.value||'').trim();
      if(raw&&!url)return;
      if(url)out.push({name:String(row.querySelector('.externalLinkName')?.value||'').trim(),url});
    });
    return out;
  }
  function injectExternalLinkEditor(obj){
    if(!creativeLinkProject())return;
    const card=document.getElementById('modalCard');if(!card||card.querySelector('.externalLinkBox'))return;
    const foot=card.querySelector('.stack>.right:last-child,.detailFooter');if(!foot)return;
    foot.insertAdjacentHTML('beforebegin',externalLinkEditorHtml(obj?.externalLinks||[]));
  }
  function externalLinksDisplayHtml(arr=[]){
    arr=normalizedExternalLinks(arr); if(!arr.length)return '';
    return `<div class="detailSection externalLinksDetail"><div class="detailLabel">외부 링크</div><div class="externalLinkChips">${arr.map(x=>`<button type="button" class="externalLinkChip" onclick="openExternalUrl('${encodeURIComponent(x.url)}')">${esc(externalLinkName(x))}</button>`).join('')}</div></div>`;
  }
  window.openExternalUrl=function(encoded){
    const url=cleanExternalUrl(decodeURIComponent(encoded||'')); if(!url)return alert('올바른 링크 주소가 아닙니다.');
    try{if(window.Android?.openExternal){Android.openExternal(url);return}}catch(_){}
    window.open(url,'_blank');
  };

  const editorKinds=[['newSetting','settings'],['newCharacter','characters'],['newRelation','relations'],['newSource','sources'],['newStory','stories'],['newTimeline','timeline']];
  for(const [fnName,kind] of editorKinds){
    const prev=window[fnName]; if(typeof prev!=='function')continue;
    window[fnName]=async function(arg){
      const obj=typeof arg==='string'?decodeObj(arg):(arg||{});
      const r=await prev.apply(this,arguments);
      if(creativeLinkProject())injectExternalLinkEditor(obj);
      return r;
    };
  }
  const saveKinds=[['saveSetting','settings'],['saveCharacter','characters'],['saveRelation','relations'],['saveSource','sources'],['saveStory','stories'],['saveTimeline','timeline']];
  for(const [fnName,kind] of saveKinds){
    const prev=window[fnName]; if(typeof prev!=='function')continue;
    window[fnName]=async function(id){
      const links=creativeLinkProject()?collectExternalLinks():null;
      const r=await prev.apply(this,arguments);
      if(links){const x=getDoc(kind,id);if(x){x.externalLinks=links;x.updated=Date.now();persist()}}
      return r;
    };
  }

  const __viewDocExternalFix24=viewDoc;
  viewDoc=async function(kind,id){
    await __viewDocExternalFix24(kind,id);
    if(!['settings','characters','relations','sources','stories','timeline'].includes(kind))return;
    const x=getDoc(kind,id),card=document.getElementById('modalCard');if(!x||!card||!normalizedExternalLinks(x.externalLinks).length)return;
    if(card.querySelector('.externalLinksDetail'))return;
    const foot=card.querySelector('.detailFooter');
    if(foot)foot.insertAdjacentHTML('beforebegin',externalLinksDisplayHtml(x.externalLinks));
  };

  const __itemTextExternalFix24=itemText;
  itemText=function(kind,x){
    let out=__itemTextExternalFix24(kind,x);
    if(['settings','characters','relations','sources','stories','timeline'].includes(kind)){
      const links=normalizedExternalLinks(x?.externalLinks);
      if(links.length)out+=`\n\n외부 링크\n`+links.map(l=>`- ${externalLinkName(l)}: ${l.url}`).join('\n');
    }
    return out;
  };
  function pdfExternalLinks(arr=[]){
    arr=normalizedExternalLinks(arr);if(!arr.length)return '';
    return `<section class="pdfSubsection pdfExternalLinks"><h2>외부 링크</h2>${arr.map(x=>`<div>${esc(externalLinkName(x))} · ${esc(x.url)}</div>`).join('')}</section>`;
  }
  const __pdfDocumentExternalFix24=pdfDocumentHtml;
  pdfDocumentHtml=async function(kind,x){let h=await __pdfDocumentExternalFix24(kind,x);const a=pdfExternalLinks(x?.externalLinks);if(a)h=h.replace('</article>',a+'</article>');return h};
  const __projectEntryExternalFix24=projectEntryHtml;
  projectEntryHtml=async function(kind,x){let h=await __projectEntryExternalFix24(kind,x);const a=pdfExternalLinks(x?.externalLinks);if(a){const i=h.lastIndexOf('</div>');if(i>=0)h=h.slice(0,i)+a+h.slice(i)}return h};

  /* 메모 프로젝트의 일반 '메모'에만 선택 링크 입력 추가 */
  const __renderMemoProjectLinksFix24=renderMemoProject;
  renderMemoProject=function(){
    const r=__renderMemoProjectLinksFix24();
    if(currentProjectType()!=='memo')return r;
    const tags=document.getElementById('memoTagsInput');
    if(tags&&!document.getElementById('memoExternalUrlInput'))tags.insertAdjacentHTML('afterend','<input id="memoExternalUrlInput" inputmode="url" placeholder="외부 링크 (선택) · https://...">');
    return r;
  };
  const __saveMemoProjectEntryLinksFix24=saveMemoProjectEntry;
  saveMemoProjectEntry=function(){
    const url=cleanExternalUrl(document.getElementById('memoExternalUrlInput')?.value||'');
    const raw=String(document.getElementById('memoExternalUrlInput')?.value||'').trim();
    if(raw&&!url)return alert('외부 링크 주소를 확인해 주세요.');
    const before=new Set((db.quickMemos||[]).map(x=>x.id));
    const r=__saveMemoProjectEntryLinksFix24();
    const made=(db.quickMemos||[]).find(x=>x.project===currentProjectId&&!before.has(x.id)&&x.memoType!=='quick');
    if(made&&url){made.externalLinks=[{name:'',url}];persist();renderMemoProjectList()}
    const inp=document.getElementById('memoExternalUrlInput');if(inp)inp.value='';
    return r;
  };
  const __editQuickMemoLinksFix24=editQuickMemo;
  editQuickMemo=function(id){
    const x=(db.quickMemos||[]).find(m=>m.id===id);const r=__editQuickMemoLinksFix24(id);
    if(!x||x.memoType==='quick'||currentProjectType()!=='memo')return r;
    const card=document.getElementById('modalCard'),foot=card?.querySelector('.stack>.right:last-child');
    if(card&&foot&&!card.querySelector('.externalLinkBox'))foot.insertAdjacentHTML('beforebegin',externalLinkEditorHtml(x.externalLinks||[]));
    return r;
  };
  const __saveQuickMemoEditLinksFix24=saveQuickMemoEdit;
  saveQuickMemoEdit=function(id){
    const x=(db.quickMemos||[]).find(m=>m.id===id);const links=(x&&x.memoType!=='quick'&&currentProjectType()==='memo')?collectExternalLinks():null;
    const r=__saveQuickMemoEditLinksFix24(id);
    if(links&&x){x.externalLinks=links;x.updated=Date.now();persist();renderMemoProjectList()}
    return r;
  };
  renderMemoProjectList=function(){
    const list=document.getElementById('memoProjectList');if(!list)return;
    const q=(document.getElementById('memoProjectSearch')?.value||'').trim().toLowerCase();
    const favOnly=!!document.getElementById('memoFavOnly')?.checked;
    let arr=memoProjectItems().filter(x=>x.memoType!=='quick').filter(x=>!q||`${x.title||''} ${x.text||''} ${x.tags||''}`.toLowerCase().includes(q));
    if(favOnly)arr=arr.filter(x=>x.favorite);
    arr.sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));
    const count=document.getElementById('memoProjectCount');if(count)count.textContent=`메모 ${arr.length}개`;
    list.innerHTML=arr.length?arr.map(x=>{const links=normalizedExternalLinks(x.externalLinks);return `<div class="memoCardCompact bulkSelectable ${x.favorite?'favorite':''}" data-memo-id="${x.id}" data-bulk-kind="quickMemos" data-bulk-id="${x.id}" onclick="viewMemoProjectEntry('${x.id}')"><button class="favBtn memoFavBtn" type="button" onclick="event.stopPropagation();toggleMemoFavorite('${x.id}')">${x.favorite?'★':'☆'}</button><h4>${esc(memoDisplayTitle(x))}</h4><div class="memoPreview">${esc((x.text||'').trim()||'내용 없음')}</div>${memoTagList(x).length?`<div class="memoTags">${memoTagList(x).map(t=>`<span class="tag">#${esc(t)}</span>`).join('')}</div>`:''}${links.length?`<div class="memoExternalLinkLine externalLinkChips">${links.slice(0,2).map(l=>`<button type="button" class="externalLinkChip" onclick="event.stopPropagation();openExternalUrl('${encodeURIComponent(l.url)}')">${esc(externalLinkName(l))}</button>`).join('')}</div>`:''}<div class="meta">${fmt(x.updated||x.created)}</div></div>`}).join(''):'<div class="empty">저장된 메모가 없습니다.</div>';
    setTimeout(()=>decorateBulkSelectable(list),0);
  };

  /* 이미지 항목 하나에 여러 파일 저장. 첫 파일은 기존 item id를 유지해 대표 이미지 호환성을 지킵니다. */
  window.imageFileIds=function(x){
    if(!x)return [];
    const a=Array.isArray(x.fileIds)?x.fileIds.filter(Boolean):[];
    if(!a.length&&x.id)a.push(x.id);
    if(x.id&&a.includes(x.id)){a.splice(a.indexOf(x.id),1);a.unshift(x.id)}
    return [...new Set(a)];
  };
  async function imageTilesHtml(x){
    const ids=imageFileIds(x),parts=[];
    for(let i=0;i<ids.length;i++){const d=await getFile(ids[i]);if(d)parts.push(`<div class="multiImageTile ${i===0?'primary':''}" data-file-id="${ids[i]}"><img src="${d}"><button type="button" class="fix28MediaRemove" aria-label="이미지 제거" onclick="fix28RemoveStoredImage('${ids[i]}')">×</button><div class="meta">${i===0?'대표 이미지':`이미지 ${i+1}`}</div></div>`)}
    return parts.join('');
  }
  window.fix28RemoveStoredImage=function(fid){
    window.__multiImageRemoved=Array.isArray(window.__multiImageRemoved)?window.__multiImageRemoved:[];
    if(!window.__multiImageRemoved.includes(fid))window.__multiImageRemoved.push(fid);
    document.querySelectorAll('#multiImageExisting .multiImageTile').forEach(el=>{if(el.dataset.fileId===fid)el.remove()});
    const left=document.querySelectorAll('#multiImageExisting .multiImageTile');
    if(!left.length){const host=document.getElementById('multiImageExisting');if(host)host.innerHTML='<div class="meta">저장 후 제거됩니다. 새 이미지를 선택할 수 있습니다.</div>'}
  };
  window.fix28RenderPendingImages=async function(){
    const host=document.getElementById('multiImageNewPreview');if(!host)return;host.innerHTML='';
    const files=[...(window.__multiImagePending||[])],hasExisting=[...imageFileIds(window.__multiImageEditingItem||{})].filter(id=>!(window.__multiImageRemoved||[]).includes(id)).length>0;
    for(let j=0;j<files.length;j++){const d=await fileToData(files[j]);host.insertAdjacentHTML('beforeend',`<div class="multiImageTile ${!hasExisting&&j===0?'primary':''}"><img src="${d}"><button type="button" class="fix28MediaRemove" aria-label="추가 이미지 제거" onclick="fix28RemovePendingImage(${j})">×</button><div class="meta">추가 ${j+1}</div></div>`)}
  };
  window.fix28RemovePendingImage=function(index){
    const a=window.__multiImagePending||[];if(index<0||index>=a.length)return;a.splice(index,1);window.__multiImagePending=a;fix28RenderPendingImages();
  };
  newImage=async function(i){
    if(typeof i==='string')i=decodeObj(i);i=i||{id:uid(),title:'',tags:'',note:'',favorite:false,project:currentProjectId,fileIds:[]};
    if(i.title)trackView('images',i.id);
    const existing=await imageTilesHtml(i);
    window.__multiImagePending=[];window.__multiImageRemoved=[];window.__multiImageEditingItem=i;
    openModal(`<div class="stack"><h2>이미지</h2><input id="ititle" placeholder="제목" value="${esc(i.title||'')}"><label class="checkRow"><input id="ifav" type="checkbox" ${i.favorite?'checked':''}> 즐겨찾기</label><input id="itags" placeholder="태그" value="${esc(i.tags||'')}"><textarea id="inote" style="min-height:120px" placeholder="메모">${esc(i.note||'')}</textarea><div class="linkedBox"><b>이미지 묶음</b><div class="meta">여러 장을 한 번에 선택할 수 있습니다. 첫 번째 이미지가 대표 이미지입니다.</div><div id="multiImageExisting" class="multiImageGrid">${existing||'<div class="meta">아직 저장된 이미지가 없습니다.</div>'}</div><label class="btn" style="text-align:center">+ 이미지 여러 장 선택<input id="ifile" type="file" accept="image/*" multiple hidden></label><div id="multiImageNewPreview" class="multiImageGrid"></div></div><div class="right">${i.title?`<button onclick="downloadStoredFile('${imageFileIds(i)[0]||i.id}','${esc(i.title||'이미지')}.png')">대표 이미지 저장</button><button class="danger" onclick="trashItem('images','${i.id}')">삭제</button>`:''}<button onclick="closeModal()">닫기</button><button class="primary" onclick="saveImage('${i.id}')">저장</button></div></div>`);
    const fi=document.getElementById('ifile');if(fi)fi.onchange=async e=>{window.__multiImagePending=[...(e.target.files||[])];await fix28RenderPendingImages()};
  };
  saveImage=async function(id){
    const title=v('ititle').trim();if(!title)return alert('제목을 입력해 주세요.');
    const old=getDoc('images',id),files=[...(window.__multiImagePending||[])],removed=[...(window.__multiImageRemoved||[])];let ids=imageFileIds(old).filter(fid=>!removed.includes(fid));
    if(!old&&!files.length)return alert('이미지를 한 장 이상 선택해 주세요.');
    if(old&&!ids.length&&!files.length)return alert('새 이미지를 한 장 이상 선택해 주세요.');
    for(const fid of removed){try{await delFile(fid)}catch(_){}}
    for(let n=0;n<files.length;n++){
      const f=files[n],data=await fileToData(f);let fid;
      if(!ids.length){fid=id}else fid='img_'+uid();
      await putFile(fid,data);ids.push(fid);
    }
    upsert('images',{...old,id,title,tags:v('itags'),note:v('inote'),favorite:!!document.getElementById('ifav')?.checked,fileIds:ids,project:currentProjectId,created:old?.created||Date.now(),updated:Date.now()});
    window.__multiImagePending=[];window.__multiImageRemoved=[];window.__multiImageEditingItem=null;closeModal();
  };
  renderImages=async function(){
    const a=listData('images',['title','tags','note']),blocks=[];
    for(const x of a){const ids=imageFileIds(x),d=ids[0]?await getFile(ids[0]):'';blocks.push(`<div class="item ${x.favorite?'favorite':''}" onclick="viewDoc('images','${x.id}')">${ids.length>1?`<span class="galleryCountBadge">${ids.length}장</span>`:''}${d?`<img class="galleryMain" src="${d}">`:''}${itemTop(x.title,'',`${fmt(x.updated)}`,'images',x)}<div class="itemBody">${tags(x.tags)}<div class="snippet">${esc(x.note||'메모 없음')}</div></div></div>`)}
    imagesList.className='gallery';imagesList.innerHTML=blocks.length?blocks.join(''):'<div class="empty">등록된 이미지가 없습니다.</div>';setTimeout(()=>decorateBulkSelectable(imagesList),0);
  };

  const __viewDocMultiImageFix24=viewDoc;
  viewDoc=async function(kind,id){
    await __viewDocMultiImageFix24(kind,id);
    if(kind!=='images')return;
    const x=getDoc('images',id),card=document.getElementById('modalCard');if(!x||!card)return;
    const ids=imageFileIds(x);if(ids.length<=1)return;
    const imgs=[];for(const fid of ids){const d=await getFile(fid);if(d)imgs.push(`<img src="${d}">`)}
    card.querySelector('.detailImages.singleImage')?.closest('.detailSection')?.remove();
    const body=[...card.querySelectorAll('.detailSection')].find(s=>s.querySelector('.detailLabel')?.textContent.trim()==='내용');
    body?.insertAdjacentHTML('afterend',`<div class="detailSection"><div class="detailLabel">이미지 · ${imgs.length}장</div><div class="multiDetailImages">${imgs.join('')}</div></div>`);
  };

  imagePickerOne=async function(selected=''){
    let out='<option value="">대표 이미지 없음</option>';
    for(const item of (db.images||[]).filter(x=>x.project===currentProjectId)){
      const ids=imageFileIds(item);
      for(let i=0;i<ids.length;i++)out+=`<option value="${ids[i]}" ${selected===ids[i]?'selected':''}>${esc(item.title||'이미지')}${ids.length>1?` · ${i+1}`:''}</option>`;
    }
    return out;
  };

  const __newStoryMultiImageFix24=newStory;
  newStory=async function(s){
    const obj=typeof s==='string'?decodeObj(s):(s||{});const r=await __newStoryMultiImageFix24(s);
    const pick=document.querySelector('#modalCard .imagePick');if(!pick)return r;
    const selected=new Set(obj.imageIds||[]),rows=[];
    for(const item of (db.images||[]).filter(x=>x.project===currentProjectId)){
      const ids=imageFileIds(item);
      for(let i=0;i<ids.length;i++){const d=await getFile(ids[i]);if(!d)continue;rows.push(`<label><img src="${d}"><div><input type="checkbox" name="storyImg" value="${ids[i]}" ${selected.has(ids[i])?'checked':''}> ${esc(item.title||'이미지')}${ids.length>1?` · ${i+1}`:''}</div></label>`)}
    }
    pick.innerHTML=rows.join('')||'<div class="meta">등록된 이미지가 없습니다.</div>';
    return r;
  };

  const __collectBackupFileIdsMultiFix24=collectBackupFileIds;
  function projectCoverFileIds(){
    const ids=[];
    for(const pr of[...(db.projects||[]),...(db.standaloneBlogs||[])]){if(pr?.coverImageId)ids.push(pr.coverImageId);if(pr?.projectType==='blog'&&pr.specialCoverImageId)ids.push(pr.specialCoverImageId);}
    for(const t of(db.trash||[])){const id=t?.kind==='project'?t.data?.project?.coverImageId:'';if(id)ids.push(id)}
    return ids;
  }
  collectBackupFileIds=function(){const s=new Set(__collectBackupFileIdsMultiFix24());for(const x of(db.images||[]))for(const id of imageFileIds(x))s.add(id);for(const id of projectCoverFileIds())s.add(id);return [...s]};

  exportData=async function(){
    const {meta:b,ids}=studioGeneralBackupSnapshot();b._fileData={};
    for(const id of ids){const d=await getFile(id);if(d)b._fileData[id]=d}
    appSaveBlob(new Blob([JSON.stringify(b)],{type:'application/json'}),'창작소_내손안에이야기_백업.json');localStorage.setItem(LAST_BACKUP_KEY,String(Date.now()));renderLastBackup();
  };

  const __purgeTrashMultiFix24=purgeTrash;
  purgeTrash=async function(id){
    const t=db.trash.find(x=>x.id===id),extra=[];
    if(t?.kind==='images')extra.push(...imageFileIds(t.data).filter(fid=>fid!==t.data.id));
    if(t?.kind==='project')for(const im of(t.data.items?.images||[]))extra.push(...imageFileIds(im).filter(fid=>fid!==im.id));
    await __purgeTrashMultiFix24(id);
    if(t&&!db.trash.some(x=>x.id===id))for(const fid of extra)await delFile(fid);
  };
  const __emptyTrashMultiFix24=emptyTrash;
  emptyTrash=async function(){
    const before=[...(db.trash||[])],extra=[];for(const t of before){if(t.kind==='images')extra.push(...imageFileIds(t.data).filter(fid=>fid!==t.data.id));if(t.kind==='project')for(const im of(t.data.items?.images||[]))extra.push(...imageFileIds(im).filter(fid=>fid!==im.id))}
    await __emptyTrashMultiFix24();if(!(db.trash||[]).length)for(const fid of extra)await delFile(fid);
  };
})();
