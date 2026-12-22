
(function(){
  const __viewDocSourceDownloadFix23=viewDoc;
  viewDoc=async function(kind,id){
    await __viewDocSourceDownloadFix23(kind,id);
    if(kind!=='sources')return;
    const x=getDoc('sources',id), card=document.getElementById('modalCard');
    if(!x||!card)return;
    const foot=card.querySelector('.detailFooter');
    if(!foot||foot.querySelector('.sourceDownloadBtn'))return;
    const b=document.createElement('button');
    b.type='button';
    b.className='sourceDownloadBtn';
    b.textContent='원본 파일 저장';
    b.onclick=()=>downloadStoredFile(x.id,x.fileName||x.title||'source-file');
    const edit=[...foot.querySelectorAll('button')].find(q=>q.textContent.trim()==='수정');
    if(edit)foot.insertBefore(b,edit);else foot.appendChild(b);
  };

  pdfCharacterHero=async function(x,entryMode=false){
    const portrait=x.portraitId?await getFile(x.portraitId):'';
    const titleTag=entryMode?'h3':'h1';
    const eyebrowCls=entryMode?'entryEyebrow':'pdfEyebrow';
    return `<section class="pdfCharacterResumeHead ${entryMode?'pdfCharacterResumeEntry':''}">
      <div class="pdfCharacterTitleBlock">
        <div class="${eyebrowCls}">캐릭터</div>
        <${titleTag}>${esc(x.name||'이름 없음')}</${titleTag}>
        ${x.alias?`<div class="heroAlias">${esc(x.alias)}</div>`:''}
      </div>
      <div class="pdfCharacterPortrait">${portrait?`<img src="${portrait}" alt="${esc(x.name||'캐릭터')} 초상">`:'<div class="portraitPlaceholder">이미지 없음</div>'}</div>
    </section>
    <section class="pdfCharacterMeta">${pdfMetaTableHtml('characters',x)}</section>`;
  };

  const __pdfPrintCssResumeFix23=pdfPrintCss;
  pdfPrintCss=function(){return __pdfPrintCssResumeFix23()+`
    .pdfCharacterResumeHead{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;border-bottom:2px solid #282735;padding:0 0 14px;margin:0 0 12px;break-inside:avoid;page-break-inside:avoid}
    .pdfCharacterTitleBlock{min-width:0;flex:1;padding-top:4px}
    .pdfCharacterTitleBlock h1{font-size:23pt;line-height:1.18;margin:0;font-weight:850;letter-spacing:-.03em}
    .pdfCharacterTitleBlock h3{font-size:17pt;line-height:1.22;margin:0;font-weight:850;letter-spacing:-.02em}
    .pdfCharacterPortrait{width:92px;height:112px;flex:0 0 92px;border:1px solid #d7d5dd;border-radius:4px;overflow:hidden;background:#f7f6f8;display:flex;align-items:center;justify-content:center}
    .pdfCharacterPortrait img{width:100%;height:100%;object-fit:cover;display:block}
    .pdfCharacterPortrait .portraitPlaceholder{font-size:8.5pt;padding:8px}
    .pdfCharacterMeta{margin:0 0 14px;break-inside:avoid;page-break-inside:avoid}
    .pdfCharacterMeta .characterMetaTable,.pdfCharacterMeta .metaTable{width:100%;margin:0}
    .projectEntry.isCharacter{break-before:page;page-break-before:always;border-top:0!important;padding-top:0!important;margin-top:0!important}
    .projectEntry.isCharacter .entryBody{break-inside:auto!important;page-break-inside:auto!important}
    .projectEntry.isCharacter .pdfCharacterResumeHead{margin-top:0}
  `};
})();
