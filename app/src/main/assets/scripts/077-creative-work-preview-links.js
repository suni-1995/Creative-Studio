
(()=>{
  function cwPreviewLinks(arr=[]){
    arr=Array.isArray(arr)?arr:[];
    if(!arr.length)return '';
    return `<div class="linkedBox"><b>외부 링크</b><div class="creativeWorkPreviewLinks">${arr.map(x=>`<button type="button" class="externalLinkChip" onclick="openExternalUrl('${encodeURIComponent(x.url||'')}')">${esc(x.name||x.url||'링크')}</button>`).join('')}</div></div>`;
  }
  async function cwPreviewImages(ids=[]){
    const out=[];
    for(const fid of ids){const d=await getFile(fid);if(d)out.push(`<img src="${d}">`)}
    return out.join('');
  }
  window.openCreativeWorkPreview=async function(id){
    const x=(db.creativeWorks||[]).find(z=>z.id===id);if(!x)return;
    if(x.type==='image'){
      const imgs=await cwPreviewImages(x.imageIds||[]);
      openModal(`<div class="creativeWorkPreviewShell"><div class="creativeWorkPreviewHero"><div class="creativeWorkPreviewMeta"><span class="creativeWorkTypeBadge">이미지</span><span>${fmt(x.updated)}</span><span>· ${(x.imageIds||[]).length}장</span></div><h2>${esc(x.title||'제목 없음')}</h2>${tags(x.tags||'')}</div>${x.note?`<div class="creativeWorkPreviewBody">${esc(x.note)}</div>`:''}<div class="creativeWorkPreviewGallery">${imgs||'<div class="empty">등록된 이미지가 없습니다.</div>'}</div>${cwPreviewLinks(x.externalLinks||[])}<div class="right"><button type="button" onclick="closeModal()">닫기</button><button type="button" onclick="openCreativeWorkReader('${id}')">읽기 모드</button><button type="button" class="primary" onclick="closeModal();setTimeout(()=>openCreativeWorkImage('${id}'),180)">편집</button></div></div>`);
      return;
    }
    const body=String(x.body||'');
    openModal(`<div class="creativeWorkPreviewShell"><div class="creativeWorkPreviewHero"><div class="creativeWorkPreviewMeta"><span class="creativeWorkTypeBadge">글</span>${x.status?`<span>${esc(x.status)}</span>`:''}<span>${fmt(x.updated)}</span></div><h2>${esc(x.title||'제목 없음')}</h2>${x.episode?`<div class="meta">${esc(x.episode)}</div>`:''}${tags(x.tags||'')}</div><div class="creativeWorkPreviewBody">${esc(body||'내용 없음')}</div>${cwPreviewLinks(x.externalLinks||[])}<div class="right"><button type="button" onclick="closeModal()">닫기</button><button type="button" onclick="openCreativeWorkReader('${id}')">읽기 모드</button><button type="button" class="primary" onclick="closeModal();setTimeout(()=>openCreativeWorkText('${id}'),180)">편집</button></div></div>`);
  };

  window.openCreativeWorkReader=async function(id){
    const x=(db.creativeWorks||[]).find(z=>z.id===id);if(!x)return;
    if(x.type==='image'){
      const imgs=await cwPreviewImages(x.imageIds||[]);
      openModal(`<div class="creativeWorkReaderShell"><header class="creativeWorkReaderHero"><div class="kicker">CREATIVE WORK · IMAGE READING</div><h1>${esc(x.title||'제목 없음')}</h1><div class="meta"><span>${(x.imageIds||[]).length}장</span>${x.note?'<span>· 메모 있음</span>':''}</div></header>${x.note?`<section class="creativeWorkReaderPaper"><div class="creativeWorkReaderText">${esc(x.note)}</div></section>`:''}<section class="creativeWorkReaderPaper"><div class="creativeWorkReaderImages">${imgs||'<div class="empty">등록된 이미지가 없습니다.</div>'}</div></section>${cwPreviewLinks(x.externalLinks||[])}<div class="right"><button type="button" onclick="closeModal()">닫기</button><button type="button" onclick="openCreativeWorkPreview('${id}')">미리보기</button><button type="button" class="primary" onclick="closeModal();setTimeout(()=>openCreativeWorkImage('${id}'),180)">편집</button></div></div>`);
      return;
    }
    const body=String(x.body||''),words=body.trim()?body.trim().split(/\s+/).length:0;
    openModal(`<div class="creativeWorkReaderShell"><header class="creativeWorkReaderHero"><div class="kicker">CREATIVE WORK · READING MODE</div><h1>${esc(x.title||'제목 없음')}</h1>${x.episode?`<div class="meta"><span>${esc(x.episode)}</span></div>`:''}<div class="meta"><span>${body.length.toLocaleString()}자</span><span>·</span><span>${words.toLocaleString()}단어</span></div></header><section class="creativeWorkReaderPaper"><article class="creativeWorkReaderText">${esc(body||'내용 없음')}</article></section>${cwPreviewLinks(x.externalLinks||[])}<div class="right"><button type="button" onclick="closeModal()">닫기</button><button type="button" onclick="openCreativeWorkPreview('${id}')">미리보기</button><button type="button" class="primary" onclick="closeModal();setTimeout(()=>openCreativeWorkText('${id}'),180)">편집</button></div></div>`);
  };

  // 목록 탭 시 바로 편집하지 않고 미리보기부터 연다.
  window.openCreativeWork=function(id){return openCreativeWorkPreview(id)};
})();
