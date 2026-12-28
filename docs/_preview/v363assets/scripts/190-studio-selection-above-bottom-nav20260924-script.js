
(function(){
  function syncSelectionClearance(){
    const nav=document.getElementById('studioBottomNav');
    let clearance=88;
    if(nav){
      const cs=getComputedStyle(nav), r=nav.getBoundingClientRect();
      if(cs.display!=='none' && r.height>0) clearance=Math.ceil(r.height);
    }
    document.documentElement.style.setProperty('--studio-bottom-nav-clearance',clearance+'px');
  }
  window.addEventListener('resize',syncSelectionClearance,{passive:true});
  window.visualViewport?.addEventListener('resize',syncSelectionClearance,{passive:true});
  new MutationObserver(syncSelectionClearance).observe(document.body,{attributes:true,subtree:true,attributeFilter:['class','data-project-menu','data-project-context']});
  requestAnimationFrame(syncSelectionClearance);
})();


/* ===== v30: character direct portrait / image bundle 20 / PDF item pagination ===== */
(function(){
  const CHARACTER_PORTRAIT_PREFIX='charportrait_';
  let directPortraitData='';
  let directPortraitId='';

  const previousNewCharacter=window.newCharacter;
  window.newCharacter=async function(x){
    const obj=typeof x==='string'?decodeObj(x):(x||{});
    const r=await previousNewCharacter.apply(this,arguments);
    const select=document.getElementById('cportrait');
    if(!select||document.getElementById('cportraitDirectInput'))return r;
    directPortraitData='';directPortraitId='';window.__characterPortraitExplicitlyRemoved=false;
    const currentId=obj?.portraitId||select.value||'';
    // Directly stored portraits are not listed by imagePickerOne. Preserve the existing selection.
    if(currentId && ![...select.options].some(o=>o.value===currentId)){
      const opt=document.createElement('option');opt.value=currentId;opt.textContent='기기에서 직접 선택한 이미지';select.appendChild(opt);
    }
    if(currentId)select.value=currentId;
    let current='';
    try{if(currentId)current=await getFile(currentId)||''}catch(_){ }
    const box=document.createElement('div');
    box.className='linkedBox characterDirectPortraitBox';
    box.innerHTML=`<div><b>캐릭터 이미지</b><div class="meta">이미지 설정에 먼저 등록하지 않아도 바로 선택할 수 있습니다.</div></div><div id="cportraitDirectPreview" class="characterDirectPortraitPreview fix28MediaPreview">${current?`<img src="${current}"><button type="button" class="fix28MediaRemove" aria-label="캐릭터 이미지 제거" onclick="event.stopPropagation();clearCharacterDirectPortrait()">×</button>`:'<div class="meta">선택된 이미지가 없습니다.</div>'}</div><label class="btn" style="text-align:center">+ 기기에서 이미지 선택<input id="cportraitDirectInput" type="file" accept="image/*" hidden></label>`;
    const row=select.closest('.row3')||select.parentElement;
    row.insertAdjacentElement('afterend',box);
    document.getElementById('cportraitDirectInput').onchange=async e=>{
      const f=e.target.files?.[0];if(!f)return;
      directPortraitData=await fileToData(f);directPortraitId=CHARACTER_PORTRAIT_PREFIX+(obj?.id||uid());
      document.getElementById('cportraitDirectPreview').innerHTML=`<img src="${directPortraitData}"><button type="button" class="fix28MediaRemove" aria-label="캐릭터 이미지 제거" onclick="event.stopPropagation();clearCharacterDirectPortrait()">×</button>`;
    };
    window.clearCharacterDirectPortrait=function(){
      directPortraitData='';directPortraitId='';window.__characterPortraitExplicitlyRemoved=true;
      const sel=document.getElementById('cportrait');if(sel)sel.value='';
      const input=document.getElementById('cportraitDirectInput');if(input)input.value='';
      const preview=document.getElementById('cportraitDirectPreview');if(preview)preview.innerHTML='<div class="meta">선택된 이미지가 없습니다.</div>';
    };
    return r;
  };

  const previousSaveCharacter=window.saveCharacter;
  window.saveCharacter=async function(id){
    if(directPortraitData){
      const fid=directPortraitId||CHARACTER_PORTRAIT_PREFIX+id;
      await putFile(fid,directPortraitData);
      const sel=document.getElementById('cportrait');
      if(sel){
        let opt=[...sel.options].find(o=>o.value===fid);
        if(!opt){opt=document.createElement('option');opt.value=fid;opt.textContent='기기에서 직접 선택한 이미지';sel.appendChild(opt)}
        sel.value=fid;
      }
    }
    const selected=document.getElementById('cportrait');
    const oldPortrait=getDoc('characters',id)?.portraitId;
    if(selected && oldPortrait && !selected.value && !directPortraitData && !window.__characterPortraitExplicitlyRemoved){
      if(![...selected.options].some(o=>o.value===oldPortrait)){const opt=document.createElement('option');opt.value=oldPortrait;opt.textContent='기존 캐릭터 이미지';selected.appendChild(opt)}
      selected.value=oldPortrait;
    }
    const r=await previousSaveCharacter.apply(this,arguments);
    directPortraitData='';directPortraitId='';window.__characterPortraitExplicitlyRemoved=false;
    return r;
  };

  /* 프로젝트 내부 이미지 묶음: 기존 파일 구조는 유지하고 총 20장까지만 허용 */
  const IMAGE_BUNDLE_MAX=20;
  const previousNewImage=window.newImage;
  window.newImage=async function(i){
    const r=await previousNewImage.apply(this,arguments);
    const box=document.querySelector('#modalCard .linkedBox');
    if(box&&box.textContent.includes('이미지 묶음')){
      const note=box.querySelector('.meta');if(note)note.textContent=`여러 장을 한 번에 선택할 수 있습니다. 첫 번째 이미지가 대표 이미지이며 최대 ${IMAGE_BUNDLE_MAX}장까지 저장됩니다.`;
      const fi=document.getElementById('ifile');if(fi)fi.onchange=async e=>{
        const existing=imageFileIds(window.__multiImageEditingItem||{}).filter(fid=>!(window.__multiImageRemoved||[]).includes(fid)).length;
        const room=Math.max(0,IMAGE_BUNDLE_MAX-existing),files=[...(e.target.files||[])];
        if(!room){alert(`이미지는 최대 ${IMAGE_BUNDLE_MAX}장까지 등록할 수 있습니다.`);e.target.value='';return}
        if(files.length>room)alert(`이미지는 최대 ${IMAGE_BUNDLE_MAX}장까지 등록할 수 있습니다. ${room}장만 추가합니다.`);
        window.__multiImagePending=files.slice(0,room);await fix28RenderPendingImages();
      };
    }
    return r;
  };
  const previousSaveImage=window.saveImage;
  window.saveImage=async function(id){
    const old=getDoc('images',id),kept=imageFileIds(old).filter(fid=>!(window.__multiImageRemoved||[]).includes(fid)).length,pending=(window.__multiImagePending||[]).length;
    if(kept+pending>IMAGE_BUNDLE_MAX)return alert(`이미지는 최대 ${IMAGE_BUNDLE_MAX}장까지 등록할 수 있습니다.`);
    return await previousSaveImage.apply(this,arguments);
  };

  /* 직접 등록 캐릭터 이미지도 ZIP/JSON 백업 대상에 포함 */
  const previousCollectBackupFileIds=window.collectBackupFileIds;
  window.collectBackupFileIds=function(){
    const ids=new Set(previousCollectBackupFileIds.apply(this,arguments));
    for(const c of(db.characters||[]))if(c?.portraitId)ids.add(c.portraitId);
    return [...ids];
  };

  /* PDF: 첫 항목은 첫 장 상단, 다음 항목은 새 장에서 시작. 긴 항목만 자연스럽게 여러 장 사용 */
  const previousPdfPrintCss=window.pdfPrintCss;
  window.pdfPrintCss=function(){return previousPdfPrintCss.apply(this,arguments)+`
    .pdfDoc>.pdfHead{margin-top:0!important;padding-top:0!important}
    .projectSection{break-before:auto!important;page-break-before:auto!important}
    .projectSection>.projectEntry:first-of-type{break-before:auto!important;page-break-before:auto!important}
    .projectSection>.projectEntry~.projectEntry{break-before:page!important;page-break-before:always!important}
    .projectEntry{break-inside:avoid!important;page-break-inside:avoid!important}
    .projectEntry .entryBody,.projectEntry .bodyText{break-inside:auto!important;page-break-inside:auto!important}
    .projectEntry.storyEntry{break-inside:auto!important;page-break-inside:auto!important}
    .projectEntry.storyEntry~.projectEntry{break-before:page!important;page-break-before:always!important}
    .pdfDoc>.projectEntry:first-of-type{break-before:auto!important;page-break-before:auto!important}
    .pdfDoc>.projectEntry~.projectEntry{break-before:page!important;page-break-before:always!important}
  `};
})();
/* ===== /v30 ===== */
