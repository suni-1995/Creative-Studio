
(()=>{
  const CW='creativeWorks', PREFIX='storyhand_creativework_draft_v1:';
  const cwFind=id=>(db.creativeWorks||[]).find(x=>x.id===id);

  /* 목록 DOM 후처리: 제목과 유형 배지를 한 줄 컨테이너로 묶는다. */
  function normalizeCreativeWorkCards(){
    document.querySelectorAll('#creativeWorksList .item').forEach(card=>{
      if(card.querySelector(':scope > .fix27CwTitleLine'))return;
      const title=card.querySelector(':scope > b:first-of-type');
      const badge=card.querySelector(':scope > .creativeWorkTypeBadge');
      if(!title||!badge)return;
      const line=document.createElement('div');line.className='fix27CwTitleLine';
      card.insertBefore(line,title);line.appendChild(title);line.appendChild(badge);
    });
  }
  const oldRender=window.renderCreativeWorks;
  window.renderCreativeWorks=async function(){const r=await oldRender.apply(this,arguments);normalizeCreativeWorkCards();return r};
  setTimeout(normalizeCreativeWorkCards,0);

  /* 이미지 창작물은 이미지 선택 직후 즉시 초안 기록. 1.8초 타이머를 기다리지 않는다. */
  function imageDraftKey(){
    const ed=window.__cwImageEdit||{};const id=ed.id||'';
    const token=cwFind(id)?id:'new-image';
    return `${PREFIX}${currentProjectId||'none'}:image:${token}`;
  }
  function imageLinks(){return [...document.querySelectorAll('#creativeWorkLinkRows .creativeWorkLinkRow')].map(r=>({name:(r.querySelector('.cwLinkName')?.value||'').trim(),url:(r.querySelector('.cwLinkUrl')?.value||'').trim()})).filter(x=>x.name||x.url)}
  function writeImageDraftNow(){
    if(!document.getElementById('cwImageTitle')||!window.__cwImageEdit)return;
    try{
      const d={type:'image',id:window.__cwImageEdit.id||'',updated:Date.now(),title:v('cwImageTitle'),tags:v('cwImageTags'),note:v('cwImageNote'),externalLinks:imageLinks(),imageIds:[...(window.__cwImageEdit.images||[])]};
      localStorage.setItem(imageDraftKey(),JSON.stringify(d));
      const card=document.getElementById('modalCard');let s=card?.querySelector('.fix26GlobalDraftStatus');if(!s&&card){s=document.createElement('div');s.className='fix26GlobalDraftStatus';const f=[...card.querySelectorAll('.right')].pop();f?f.insertAdjacentElement('beforebegin',s):card.appendChild(s)}if(s){s.textContent='임시 저장됨';s.dataset.state='draft'}
    }catch(_){ }
  }
  const oldAdd=window.addCreativeWorkImages;
  window.addCreativeWorkImages=async function(e){const r=await oldAdd.apply(this,arguments);writeImageDraftNow();return r};
  const oldRemove=window.removeCreativeWorkImage;
  window.removeCreativeWorkImage=async function(fid){const r=await oldRemove.apply(this,arguments);writeImageDraftNow();return r};

  /* 인쇄용 이미지를 더 작게 변환해 Android PrintService의 메모리/HTML 크기 부담을 낮춘다. */
  function compactImage(data){
    return new Promise(resolve=>{
      if(!data||!String(data).startsWith('data:image/'))return resolve(data||'');
      const im=new Image();
      im.onload=()=>{try{
        const max=980,scale=Math.min(1,max/Math.max(im.naturalWidth||1,im.naturalHeight||1));
        const w=Math.max(1,Math.round((im.naturalWidth||1)*scale)),h=Math.max(1,Math.round((im.naturalHeight||1)*scale));
        const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(im,0,0,w,h);
        resolve(c.toDataURL('image/jpeg',.70));
      }catch(_){resolve(data)}};
      im.onerror=()=>resolve(data);im.src=data;
    });
  }
  async function imagePdfBody(x,outer='article'){
    let imgs='';let n=0;
    for(const fid of(x.imageIds||[])){
      try{const raw=await getFile(fid);if(!raw)continue;const src=await compactImage(raw);n++;imgs+=`<div class="fix27CwPdfImage"><div class="fix27CwPdfImageNo">${n} / ${(x.imageIds||[]).length}</div><img src="${src}" alt=""></div>`}catch(_){}
    }
    const links=(x.externalLinks||[]).filter(a=>a?.url).map(a=>`<div>• ${esc(a.name||a.url)} — ${esc(a.url)}</div>`).join('');
    const inner=`<header class="pdfHead"><div class="pdfEyebrow">창작물 · 이미지</div><h1>${esc(x.title||'제목 없음')}</h1></header><table class="metaTable"><tbody><tr><th>태그</th><td>${esc(x.tags||'없음')}</td></tr><tr><th>이미지</th><td>${(x.imageIds||[]).length}장</td></tr></tbody></table>${x.note?`<section class="pdfBody"><h2>메모</h2><div class="bodyText">${esc(x.note).replace(/\n/g,'<br>')}</div></section>`:''}${imgs||'<div class="emptyText">불러올 수 있는 이미지가 없습니다.</div>'}${links?`<section class="pdfSubsection"><h2>외부 링크</h2><div class="bodyText">${links}</div></section>`:''}`;
    return outer==='div'?`<div class="projectEntry">${inner}</div>`:`<article class="pdfDoc">${inner}</article>`;
  }
  function extraPrintCss(){return `<style>.fix27CwPdfImage{page-break-inside:avoid;break-inside:avoid;margin:18px 0 24px;text-align:center}.fix27CwPdfImage img{display:block;max-width:100%;max-height:235mm;width:auto;height:auto;margin:0 auto;border:1px solid #eceaf0;border-radius:8px}.fix27CwPdfImageNo{font-size:8.5pt;color:#777;margin:0 0 6px}</style>`}
  function txtFor(x){
    const links=(x.externalLinks||[]).filter(a=>a?.url);let s=`${x.title||'제목 없음'}\n유형: ${x.type==='image'?'이미지':'글'}\n`;
    if(x.type==='image')s+=`이미지: ${(x.imageIds||[]).length}장\n태그: ${x.tags||''}\n\n${x.note||''}\n`;else s+=`${x.episode?'회차 / 부제: '+x.episode+'\n':''}상태: ${x.status||'초안'}\n태그: ${x.tags||''}\n\n${x.body||''}\n`;
    if(links.length)s+=`\n외부 링크\n${links.map(a=>`- ${a.name||'링크'}: ${a.url}`).join('\n')}\n`;return s;
  }
  function editorObj(type,id){
    const old=cwFind(id)||{};
    if(type==='image'){const ed=window.__cwImageEdit||{};return {...old,id:id||ed.id||'',type:'image',title:v('cwImageTitle')||old.title||'제목 없음',tags:v('cwImageTags'),note:v('cwImageNote'),imageIds:[...(ed.images||old.imageIds||[])],externalLinks:imageLinks(),project:old.project||currentProjectId}}
    const b=document.getElementById('cwBody');return {...old,id:id||'',type:'text',title:v('cwTitle')||old.title||'제목 없음',episode:v('cwEpisode'),status:v('cwStatus')||'초안',tags:v('cwTags'),body:b?.dataset?.text||b?.textContent||old.body||'',externalLinks:imageLinks(),project:old.project||currentProjectId};
  }
  async function exportOne(x,format){
    if(!x)return alert('창작물을 찾을 수 없습니다.');const name=safeFileName(x.title||'창작물');
    if(format==='txt')return appSaveBlob(new Blob(['\ufeff'+txtFor(x)],{type:'text/plain;charset=utf-8'}),name+'.txt');
    if(x.type==='image'){const html=extraPrintCss()+await imagePdfBody(x,'article');return appPrint(name,html)}
    return appPrint(name,await pdfDocumentHtml(CW,x));
  }
  window.exportCreativeWork=(id,format)=>exportOne(cwFind(id),format);
  window.exportCreativeWorkEditor=(type,id,format)=>exportOne(editorObj(type,id),format);

  /* 선택 PDF의 이미지 항목도 동일한 경량화 경로 사용 */
  const oldSelected=selectedEntryHtml;
  selectedEntryHtml=async function(kind,x){if(kind===CW&&x?.type==='image')return imagePdfBody(x,'div');return oldSelected(kind,x)};
})();
