
(()=>{
  const CW='creativeWorks';
  const DRAFTS='creativeWorkDrafts';
  let cw9Timer=null;
  const cw9Find=id=>(db.creativeWorks||[]).find(x=>x.id===id);
  const cw9Safe=s=>String(s||'창작물').replace(/[\\/:*?"<>|]+/g,'_').trim()||'창작물';
  const cw9EnsureDrafts=()=>{if(!db[DRAFTS]||typeof db[DRAFTS]!=='object'||Array.isArray(db[DRAFTS]))db[DRAFTS]={};return db[DRAFTS]};
  const cw9Token=(type,id)=>cw9Find(id)?id:`new-${type}`;
  const cw9DraftKey=(type,id)=>`${currentProjectId||'none'}:${type}:${cw9Token(type,id)}`;
  function cw9Links(){return [...document.querySelectorAll('#creativeWorkLinkRows .creativeWorkLinkRow')].map(r=>({name:(r.querySelector('.cwLinkName')?.value||'').trim(),url:(r.querySelector('.cwLinkUrl')?.value||'').trim()})).filter(x=>x.name||x.url)}
  function cw9Body(){const b=document.getElementById('cwBody');return b?.dataset?.text ?? b?.textContent ?? ''}
  function cw9Snapshot(type,id){
    if(type==='image')return {type,id,updated:Date.now(),title:v('cwImageTitle'),tags:v('cwImageTags'),note:v('cwImageNote'),imageIds:[...(window.__cwImageEdit?.images||[])],externalLinks:cw9Links()};
    return {type,id,updated:Date.now(),title:v('cwTitle'),episode:v('cwEpisode'),status:v('cwStatus')||'초안',tags:v('cwTags'),body:cw9Body(),externalLinks:cw9Links()};
  }
  function cw9Status(text,state='draft'){
    const card=document.getElementById('modalCard');if(!card)return;
    let el=card.querySelector('.fix26GlobalDraftStatus');
    if(!el){el=document.createElement('div');el.className='fix26GlobalDraftStatus';const f=[...card.querySelectorAll('.right')].pop();f?f.insertAdjacentElement('beforebegin',el):card.appendChild(el)}
    el.textContent=text;el.dataset.state=state;
  }
  function cw9Write(type,id){
    if(!document.getElementById(type==='image'?'cwImageTitle':'cwTitle'))return;
    try{const store=cw9EnsureDrafts();store[cw9DraftKey(type,id)]=cw9Snapshot(type,id);persist();cw9Status('임시 저장됨','draft')}catch(e){cw9Status('저장 실패','error')}
  }
  function cw9Schedule(type,id){clearTimeout(cw9Timer);cw9Status('입력 중','editing');cw9Timer=setTimeout(()=>cw9Write(type,id),1800)}
  function cw9Read(type,id){try{return cw9EnsureDrafts()[cw9DraftKey(type,id)]||null}catch(_){return null}}
  function cw9Clear(type,id){
    try{
      const store=cw9EnsureDrafts(),pid=currentProjectId||'none';
      delete store[`${pid}:${type}:${id}`];
      delete store[`${pid}:${type}:new-${type}`];
      persist();
    }catch(_){}
  }
  function cw9SetLinks(arr){
    const host=document.getElementById('creativeWorkLinkRows');if(!host)return;
    host.innerHTML='';const rows=(arr||[]).length?arr:[{}];
    rows.forEach(x=>{try{addCreativeWorkLinkRow();const row=host.lastElementChild;if(row){const n=row.querySelector('.cwLinkName'),u=row.querySelector('.cwLinkUrl');if(n)n.value=x.name||'';if(u)u.value=x.url||''}}catch(_){}});
  }
  async function cw9Apply(type,d){
    const set=(id,val)=>{const el=document.getElementById(id);if(el)el.value=val??''};
    if(type==='image'){
      set('cwImageTitle',d.title);set('cwImageTags',d.tags);set('cwImageNote',d.note);
      if(window.__cwImageEdit)window.__cwImageEdit.images=[...(d.imageIds||[])];
      const host=document.getElementById('cwImageGallery');if(host){const html=[];for(const fid of(d.imageIds||[])){try{const data=await getFile(fid);if(data)html.push(`<div class="creativeWorkGalleryItem" data-id="${fid}"><img src="${data}"><button type="button" onclick="removeCreativeWorkImage('${fid}')">×</button></div>`)}catch(_){}}host.innerHTML=html.join('')||'<div class="meta">등록된 이미지가 없습니다.</div>'}
      const c=document.getElementById('cwImageCounter');if(c)c.textContent=`${(d.imageIds||[]).length} / 30`;
    }else{
      set('cwTitle',d.title);set('cwEpisode',d.episode);set('cwStatus',d.status||'초안');set('cwTags',d.tags);
      const b=document.getElementById('cwBody');if(b){b.dataset.text=d.body||'';b.textContent=d.body||''}
      const c=document.getElementById('cwBodyCount');if(c)c.textContent=String(d.body||'').length.toLocaleString();
    }
    cw9SetLinks(d.externalLinks||[]);
    try{document.querySelectorAll('#modalCard select').forEach(s=>syncAppSelect(s))}catch(_){}
    cw9Status('임시 내용 복구됨','draft');
  }
  function cw9Recover(type,id){
    const d=cw9Read(type,id);if(!d||document.getElementById('fix27CwDraftRecovery')||document.getElementById('fix27Cw9DraftRecovery'))return;
    const layer=document.createElement('div');layer.id='fix27Cw9DraftRecovery';layer.className='fix26GlobalDraftRecovery';
    layer.innerHTML=`<div class="fix26GlobalDraftRecoveryCard"><div class="fix26GlobalDraftRecoveryIcon">↺</div><h3>저장되지 않은 작성 내용이 있습니다.</h3><div class="fix26GlobalDraftRecoveryMeta">${new Date(Number(d.updated)||Date.now()).toLocaleString()}</div><p>앱이 비정상적으로 종료되기 전에 임시 저장된 창작물 내용을 복구할까요?</p><div class="fix26GlobalDraftRecoveryActions"><button type="button" data-keep>기존 저장본 유지</button><button type="button" class="primary" data-restore>임시 내용 복구</button></div></div>`;
    document.body.appendChild(layer);
    layer.querySelector('[data-keep]').onclick=()=>{cw9Clear(type,id);layer.remove();cw9Status('저장됨','saved')};
    layer.querySelector('[data-restore]').onclick=async()=>{await cw9Apply(type,d);layer.remove()};
  }
  function cw9Install(type,id){
    const card=document.getElementById('modalCard');if(!card)return;
    card.dataset.fix27PersistentDraftType=type;card.dataset.fix27PersistentDraftId=id;
    if(!card.dataset.fix27PersistentDraftBound){
      const h=e=>{const c=document.getElementById('modalCard');if(!c)return;const t=c.dataset.fix27PersistentDraftType,i=c.dataset.fix27PersistentDraftId;if(!t)return;if(e.target.matches?.('input,textarea,select')||e.target.closest?.('#creativeWorkLinkRows'))cw9Schedule(t,i)};
      card.addEventListener('input',h,true);card.addEventListener('change',h,true);card.dataset.fix27PersistentDraftBound='1';
    }
    setTimeout(()=>cw9Recover(type,id),650);
  }

  /* 가장 마지막 래퍼에서 실제 편집창 ID를 다시 잡아 영속 초안 설치 */
  const cw9OpenText=window.openCreativeWorkText;
  window.openCreativeWorkText=function(id=''){
    const r=cw9OpenText.apply(this,arguments);
    const raw=id||String(document.querySelector('#modalCard button[onclick*="saveCreativeWorkText("]')?.getAttribute('onclick')||'').match(/saveCreativeWorkText\('([^']+)'\)/)?.[1]||'';
    setTimeout(()=>cw9Install('text',raw),360);return r;
  };
  const cw9OpenImage=window.openCreativeWorkImage;
  window.openCreativeWorkImage=async function(id=''){
    const r=await cw9OpenImage.apply(this,arguments);const raw=id||window.__cwImageEdit?.id||'';
    setTimeout(()=>cw9Install('image',raw),360);return r;
  };
  const cw9ApplyWriting=window.applyCreativeWorkWriting;
  window.applyCreativeWorkWriting=function(){const r=cw9ApplyWriting.apply(this,arguments);const c=document.getElementById('modalCard');const t=c?.dataset?.fix27PersistentDraftType,i=c?.dataset?.fix27PersistentDraftId;if(t)setTimeout(()=>cw9Write(t,i),40);return r};
  const cw9AddImages=window.addCreativeWorkImages;
  window.addCreativeWorkImages=async function(e){const r=await cw9AddImages.apply(this,arguments);const c=document.getElementById('modalCard');const t=c?.dataset?.fix27PersistentDraftType,i=c?.dataset?.fix27PersistentDraftId;if(t)cw9Write(t,i);return r};
  const cw9RemoveImage=window.removeCreativeWorkImage;
  window.removeCreativeWorkImage=async function(fid){const r=await cw9RemoveImage.apply(this,arguments);const c=document.getElementById('modalCard');const t=c?.dataset?.fix27PersistentDraftType,i=c?.dataset?.fix27PersistentDraftId;if(t)cw9Write(t,i);return r};

  /* 정상 닫기/정상 저장 때만 영속 초안을 폐기. 강제 종료에서는 이 경로가 실행되지 않는다. */
  const cw9Close=window.closeModal||closeModal;
  window.closeModal=closeModal=function(){const c=document.getElementById('modalCard');const t=c?.dataset?.fix27PersistentDraftType,i=c?.dataset?.fix27PersistentDraftId;if(t)cw9Clear(t,i);return cw9Close.apply(this,arguments)};
  const cw9SaveText=window.saveCreativeWorkText;
  window.saveCreativeWorkText=function(id){const r=cw9SaveText.apply(this,arguments);setTimeout(()=>cw9Clear('text',id),120);return r};
  const cw9SaveImage=window.saveCreativeWorkImage;
  window.saveCreativeWorkImage=async function(id){const r=await cw9SaveImage.apply(this,arguments);setTimeout(()=>cw9Clear('image',id),120);return r};

  /* 백그라운드 전환 시 한 번 더 기록해 강제 종료 직전의 손실 가능성을 낮춤 */
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='hidden')return;const c=document.getElementById('modalCard');const t=c?.dataset?.fix27PersistentDraftType,i=c?.dataset?.fix27PersistentDraftId;if(t)cw9Write(t,i)});
  window.addEventListener('pagehide',()=>{const c=document.getElementById('modalCard');const t=c?.dataset?.fix27PersistentDraftType,i=c?.dataset?.fix27PersistentDraftId;if(t)cw9Write(t,i)});

  async function cw9Resize(data){
    return new Promise(resolve=>{if(!data||!String(data).startsWith('data:image/'))return resolve(data||'');const img=new Image();img.onload=()=>{try{const max=1800,scale=Math.min(1,max/Math.max(img.naturalWidth||1,img.naturalHeight||1)),w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);resolve(cv.toDataURL('image/jpeg',.86))}catch(_){resolve(data)}};img.onerror=()=>resolve(data);img.src=data});
  }
  async function cw9ImagePdf(x){
    const ids=x.imageIds||[],imgs=[];
    for(const fid of ids){try{const raw=await getFile(fid);if(raw){const d=await cw9Resize(raw);if(d)imgs.push(d)}}catch(_){}}
    const first=imgs[0]?`<div class="fix27Cw9PdfFirst"><img src="${imgs[0]}" alt=""></div>`:'<div class="emptyText">불러올 수 있는 이미지가 없습니다.</div>';
    const rest=imgs.slice(1).map((d,i)=>`<div class="fix27Cw9PdfImage"><img src="${d}" alt=""><div style="margin-top:5mm;color:#777;font-size:8.5pt">${i+2} / ${imgs.length}</div></div>`).join('');
    const links=(x.externalLinks||[]).filter(a=>a?.url).map(a=>`<div>• ${esc(a.name||a.url)} — ${esc(a.url)}</div>`).join('');
    const info=`<section class="fix27Cw9PdfInfo"><header class="pdfHead"><div class="pdfEyebrow">창작물 · 이미지</div><h1>${esc(x.title||'제목 없음')}</h1></header><table class="metaTable"><tbody><tr><th>태그</th><td>${esc(x.tags||'없음')}</td></tr><tr><th>이미지</th><td>${ids.length}장</td></tr></tbody></table>${x.note?`<section class="pdfBody"><h2>메모</h2><div class="bodyText">${esc(x.note).replace(/\n/g,'<br>')}</div></section>`:''}${links?`<section class="pdfSubsection"><h2>외부 링크</h2><div class="bodyText">${links}</div></section>`:''}</section>`;
    return `<style>@page{margin:10mm}.fix27Cw9PdfFirst,.fix27Cw9PdfImage{width:100%}.fix27Cw9PdfFirst img,.fix27Cw9PdfImage img{max-width:100%!important;max-height:260mm!important;width:auto!important;height:auto!important;margin:0 auto!important;border:0!important;border-radius:0!important}.fix27Cw9PdfImage{page-break-before:always!important;break-before:page!important}.fix27Cw9PdfInfo{page-break-before:always!important;break-before:page!important}</style><article class="pdfDoc">${first}${rest}${info}</article>`;
  }
  function cw9EditorObj(type,id){
    const old=cw9Find(id)||{};
    if(type==='image'){const ed=window.__cwImageEdit||{};return {...old,id:id||ed.id||old.id||'',type:'image',title:v('cwImageTitle')||old.title||'제목 없음',tags:v('cwImageTags'),note:v('cwImageNote'),imageIds:[...(ed.images||old.imageIds||[])],externalLinks:cw9Links(),project:old.project||currentProjectId}}
    return {...old,id:id||old.id||'',type:'text',title:v('cwTitle')||old.title||'제목 없음',episode:v('cwEpisode'),status:v('cwStatus')||'초안',tags:v('cwTags'),body:cw9Body(),externalLinks:cw9Links(),project:old.project||currentProjectId};
  }
  function cw9Txt(x){const links=(x.externalLinks||[]).filter(a=>a?.url);let out=`${x.title||'제목 없음'}\n유형: ${x.type==='image'?'이미지':'글'}\n`;if(x.type==='image')out+=`이미지: ${(x.imageIds||[]).length}장\n태그: ${x.tags||''}\n\n${x.note||''}\n`;else out+=`${x.episode?'회차 / 부제: '+x.episode+'\n':''}상태: ${x.status||'초안'}\n태그: ${x.tags||''}\n\n${x.body||''}\n`;if(links.length)out+=`\n외부 링크\n${links.map(a=>`- ${a.name||'링크'}: ${a.url}`).join('\n')}\n`;return out}
  async function cw9Export(x,format){if(!x)return alert('창작물을 찾을 수 없습니다.');const name=cw9Safe(x.title||'창작물');if(format==='txt')return appSaveBlob(new Blob(['\ufeff'+cw9Txt(x)],{type:'text/plain;charset=utf-8'}),name+'.txt');if(x.type==='image')return appPrint(name,await cw9ImagePdf(x));return appPrint(name,await pdfDocumentHtml(CW,x))}
  window.exportCreativeWork=function(id,format){return cw9Export(cw9Find(id),format)};
  window.exportCreativeWorkEditor=function(type,id,format){return cw9Export(cw9EditorObj(type,id),format)};

  /* 선택 PDF에서도 이미지 항목은 실제 이미지를 먼저 배치 */
  const cw9Selected=selectedEntryHtml;
  selectedEntryHtml=async function(kind,x){
    if(kind!==CW||x.type!=='image')return cw9Selected(kind,x);
    const imgs=[];for(const fid of(x.imageIds||[])){try{const raw=await getFile(fid);if(raw){const d=await cw9Resize(raw);if(d)imgs.push(d)}}catch(_){}}
    const media=imgs.map((d,i)=>`<div class="pdfImage" style="break-inside:avoid;page-break-inside:avoid"><img src="${d}" style="max-height:235mm!important"><div class="meta">${i+1} / ${imgs.length}</div></div>`).join('');
    return `<div class="projectEntry storyEntry"><div class="entryEyebrow">창작물 · 이미지</div><h3>${esc(x.title||'제목 없음')}</h3>${media}<table class="metaTable"><tbody><tr><th>태그</th><td>${esc(x.tags||'없음')}</td></tr><tr><th>이미지</th><td>${(x.imageIds||[]).length}장</td></tr></tbody></table>${x.note?`<section class="entryBody"><h4>메모</h4><div class="bodyText">${esc(x.note).replace(/\n/g,'<br>')}</div></section>`:''}</div>`;
  };
})();
