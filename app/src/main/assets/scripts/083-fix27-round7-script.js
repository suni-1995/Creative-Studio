
(()=>{
  const CW='creativeWorks';
  const cwFind=id=>(db.creativeWorks||[]).find(x=>x.id===id);
  const cleanFile=s=>String(s||'창작물').replace(/[\\/:*?"<>|]+/g,'_').trim()||'창작물';

  function collectEditorLinks(){
    const out=[];
    document.querySelectorAll('#creativeWorkLinkRows .creativeWorkLinkRow').forEach(r=>{
      let url=(r.querySelector('.cwLinkUrl')?.value||'').trim();
      if(!url)return;
      if(!/^https?:\/\//i.test(url))url='https://'+url;
      out.push({name:(r.querySelector('.cwLinkName')?.value||'').trim(),url});
    });
    return out;
  }
  function editorObject(type,id){
    const old=cwFind(id)||{};
    if(type==='image'){
      const ed=window.__cwImageEdit||{};
      return {...old,id:id||ed.id||old.id||'',type:'image',title:v('cwImageTitle')||old.title||'제목 없음',tags:v('cwImageTags'),note:v('cwImageNote'),imageIds:[...(ed.images||old.imageIds||[])],externalLinks:collectEditorLinks(),project:old.project||currentProjectId};
    }
    const body=document.getElementById('cwBody');
    return {...old,id:id||old.id||'',type:'text',title:v('cwTitle')||old.title||'제목 없음',episode:v('cwEpisode'),status:v('cwStatus')||'초안',tags:v('cwTags'),body:body?.dataset?.text||body?.textContent||old.body||'',externalLinks:collectEditorLinks(),project:old.project||currentProjectId};
  }
  function cwTxt(x){
    const links=(x.externalLinks||[]).filter(a=>a?.url);
    let out=`${x.title||'제목 없음'}\n유형: ${x.type==='image'?'이미지':'글'}\n`;
    if(x.type==='image') out+=`이미지: ${(x.imageIds||[]).length}장\n태그: ${x.tags||''}\n\n${x.note||''}\n`;
    else out+=`${x.episode?'회차 / 부제: '+x.episode+'\n':''}상태: ${x.status||'초안'}\n태그: ${x.tags||''}\n\n${x.body||''}\n`;
    if(links.length)out+=`\n외부 링크\n${links.map(a=>`- ${a.name||'링크'}: ${a.url}`).join('\n')}\n`;
    return out;
  }
  function resizeForPrint(data){
    return new Promise(resolve=>{
      if(!data||!String(data).startsWith('data:image/'))return resolve(data||'');
      const img=new Image();
      img.onload=()=>{
        try{
          const max=1500, scale=Math.min(1,max/Math.max(img.naturalWidth||1,img.naturalHeight||1));
          /* 작은 이미지는 원본 유지 */
          if(scale>=.999 && data.length<650000)return resolve(data);
          const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
          const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
          ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);
          resolve(c.toDataURL('image/jpeg',.84));
        }catch(_){resolve(data)}
      };
      img.onerror=()=>resolve(data);img.src=data;
    });
  }
  async function cwPdfHtml(x){
    const links=(x.externalLinks||[]).filter(a=>a?.url).map(a=>`<div>• ${esc(a.name||a.url)} — ${esc(a.url)}</div>`).join('');
    if(x.type==='image'){
      let imgs='';
      for(const fid of(x.imageIds||[])){
        try{const raw=await getFile(fid);if(raw){const d=await resizeForPrint(raw);if(d)imgs+=`<div class="pdfImage"><img src="${d}" alt=""></div>`}}catch(_){}
      }
      return `<article class="pdfDoc"><header class="pdfHead"><div class="pdfEyebrow">창작물 · 이미지</div><h1>${esc(x.title||'제목 없음')}</h1></header><table class="metaTable"><tbody><tr><th>태그</th><td>${esc(x.tags||'없음')}</td></tr><tr><th>이미지</th><td>${(x.imageIds||[]).length}장</td></tr></tbody></table>${x.note?`<section class="pdfBody"><h2>메모</h2><div class="bodyText">${esc(x.note).replace(/\n/g,'<br>')}</div></section>`:''}${imgs?`<section class="pdfSubsection"><h2>이미지</h2>${imgs}</section>`:'<div class="emptyText">불러올 수 있는 이미지가 없습니다.</div>'}${links?`<section class="pdfSubsection"><h2>외부 링크</h2><div class="bodyText">${links}</div></section>`:''}</article>`;
    }
    return `<article class="pdfDoc"><header class="pdfHead"><div class="pdfEyebrow">창작물 · 글</div><h1>${esc(x.title||'제목 없음')}</h1></header><table class="metaTable"><tbody>${x.episode?`<tr><th>회차 / 부제</th><td>${esc(x.episode)}</td></tr>`:''}<tr><th>상태</th><td>${esc(x.status||'초안')}</td></tr><tr><th>태그</th><td>${esc(x.tags||'없음')}</td></tr></tbody></table><section class="pdfBody"><h2>내용</h2><div class="bodyText">${esc(x.body||'').replace(/\n/g,'<br>')}</div></section>${links?`<section class="pdfSubsection"><h2>외부 링크</h2><div class="bodyText">${links}</div></section>`:''}</article>`;
  }
  async function exportObj(x,format){
    if(!x)return alert('창작물을 찾을 수 없습니다.');
    const title=cleanFile(x.title||'창작물');
    if(format==='txt')return appSaveBlob(new Blob(['\ufeff'+cwTxt(x)],{type:'text/plain;charset=utf-8'}),title+'.txt');
    const h=await cwPdfHtml(x);appPrint(title,h);
  }
  window.exportCreativeWork=function(id,format){return exportObj(cwFind(id),format)};
  window.exportCreativeWorkEditor=function(type,id,format){return exportObj(editorObject(type,id),format)};

  /* 선택 PDF에서도 같은 이미지 축소 경로를 써서 Android 인쇄 전달량을 줄임 */
  const prevSelectedEntry=selectedEntryHtml;
  selectedEntryHtml=async function(kind,x){
    if(kind!==CW)return prevSelectedEntry(kind,x);
    if(x.type==='image'){
      const full=await cwPdfHtml(x);
      const m=full.match(/<article class="pdfDoc">([\s\S]*)<\/article>/);return `<div class="projectEntry">${m?m[1]:full}</div>`;
    }
    const links=(x.externalLinks||[]).filter(a=>a?.url).map(a=>`<div>• ${esc(a.name||a.url)} — ${esc(a.url)}</div>`).join('');
    return `<div class="projectEntry storyEntry"><div class="entryEyebrow">창작물 · 글</div><h3>${esc(x.title||'제목 없음')}</h3><table class="metaTable"><tbody>${x.episode?`<tr><th>회차 / 부제</th><td>${esc(x.episode)}</td></tr>`:''}<tr><th>상태</th><td>${esc(x.status||'초안')}</td></tr><tr><th>태그</th><td>${esc(x.tags||'없음')}</td></tr></tbody></table><section class="entryBody"><h4>내용</h4><div class="bodyText">${esc(x.body||'').replace(/\n/g,'<br>')}</div></section>${links?`<section class="entryBody"><h4>외부 링크</h4><div class="bodyText">${links}</div></section>`:''}</div>`;
  };

  function addEditButtons(type,id){
    const card=document.getElementById('modalCard');if(!card||card.querySelector('.fix27CwExportBar'))return;
    const foot=[...card.querySelectorAll('.right')].pop();if(!foot)return;
    const bar=document.createElement('div');bar.className='fix27CwExportBar';bar.innerHTML=`<button type="button" onclick="exportCreativeWorkEditor('${type}','${id}','txt')">TXT</button><button type="button" onclick="exportCreativeWorkEditor('${type}','${id}','pdf')">PDF</button>`;
    foot.parentNode.insertBefore(bar,foot);
  }
  function addStoredButtons(id, reader=false){
    const card=document.getElementById('modalCard');if(!card||card.querySelector('.fix27CwExportBar'))return;
    const foot=reader?card.querySelector('.fix27CwReaderFooter'):[...card.querySelectorAll('.right')].pop();if(!foot)return;
    const bar=document.createElement('div');bar.className='fix27CwExportBar';bar.innerHTML=`<button type="button" onclick="exportCreativeWork('${id}','txt')">TXT</button><button type="button" onclick="exportCreativeWork('${id}','pdf')">PDF</button>`;
    if(reader)foot.insertBefore(bar,foot.firstChild);else foot.parentNode.insertBefore(bar,foot);
  }

  const openText=window.openCreativeWorkText;
  window.openCreativeWorkText=function(id=''){const r=openText.apply(this,arguments);const actual=id||String(document.querySelector('#modalCard button[onclick*="saveCreativeWorkText("]')?.getAttribute('onclick')||'').match(/saveCreativeWorkText\('([^']+)'\)/)?.[1]||'';setTimeout(()=>addEditButtons('text',actual),60);return r};
  const openImage=window.openCreativeWorkImage;
  window.openCreativeWorkImage=async function(id=''){const r=await openImage.apply(this,arguments);const actual=id||window.__cwImageEdit?.id||'';setTimeout(()=>addEditButtons('image',actual),60);return r};
  const openPreview=window.openCreativeWorkPreview;
  window.openCreativeWorkPreview=async function(id){const r=await openPreview.apply(this,arguments);setTimeout(()=>addStoredButtons(id,false),60);return r};
  const openReader=window.openCreativeWorkReader;
  window.openCreativeWorkReader=async function(id){const r=await openReader.apply(this,arguments);setTimeout(()=>addStoredButtons(id,true),60);return r};
})();
