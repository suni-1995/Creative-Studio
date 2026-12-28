
(()=>{
  const PREFIX='storyhand_creativework_draft_v1:';
  const CW='creativeWorks';
  let timer=null;
  const find=id=>(db.creativeWorks||[]).find(x=>x.id===id);
  const token=(type,id)=>find(id)?id:`new-${type}`;
  const key=(type,id)=>`${PREFIX}${currentProjectId||'none'}:${type}:${token(type,id)}`;
  const read=(type,id)=>{try{const s=localStorage.getItem(key(type,id));return s?JSON.parse(s):null}catch(_){return null}};
  const links=()=>[...document.querySelectorAll('#creativeWorkLinkRows .creativeWorkLinkRow')].map(r=>({name:(r.querySelector('.cwLinkName')?.value||'').trim(),url:(r.querySelector('.cwLinkUrl')?.value||'').trim()})).filter(x=>x.name||x.url);
  function body(){const b=document.getElementById('cwBody');return b?.dataset?.text ?? b?.textContent ?? ''}
  function snap(type,id){
    if(type==='image')return {type,id,updated:Date.now(),title:v('cwImageTitle'),tags:v('cwImageTags'),note:v('cwImageNote'),externalLinks:links(),imageIds:[...(window.__cwImageEdit?.images||[])]};
    return {type,id,updated:Date.now(),title:v('cwTitle'),episode:v('cwEpisode'),status:v('cwStatus'),tags:v('cwTags'),body:body(),externalLinks:links()};
  }
  function status(txt,state='draft'){
    const card=document.getElementById('modalCard');if(!card)return;
    let s=card.querySelector('.fix26GlobalDraftStatus');
    if(!s){s=document.createElement('div');s.className='fix26GlobalDraftStatus';const f=[...card.querySelectorAll('.right')].pop();f?f.insertAdjacentElement('beforebegin',s):card.appendChild(s)}
    s.textContent=txt;s.dataset.state=state;
  }
  function write(type,id){
    if(!document.getElementById(type==='image'?'cwImageTitle':'cwTitle'))return;
    try{localStorage.setItem(key(type,id),JSON.stringify(snap(type,id)));status('임시 저장됨','draft')}catch(_){status('저장 실패','error')}
  }
  function schedule(type,id){clearTimeout(timer);status('입력 중','editing');timer=setTimeout(()=>write(type,id),1800)}
  async function apply(type,d){
    const set=(id,val)=>{const e=document.getElementById(id);if(e)e.value=val??''};
    if(type==='image'){
      set('cwImageTitle',d.title);set('cwImageTags',d.tags);set('cwImageNote',d.note);
      if(window.__cwImageEdit)window.__cwImageEdit.images=[...(d.imageIds||[])];
      const host=document.getElementById('cwImageGallery');if(host){const out=[];for(const fid of(d.imageIds||[])){try{const data=await getFile(fid);if(data)out.push(`<div class="creativeWorkGalleryItem" data-id="${fid}"><img src="${data}"><button type="button" onclick="removeCreativeWorkImage('${fid}')">×</button></div>`)}catch(_){}}host.innerHTML=out.join('')||'<div class="meta">등록된 이미지가 없습니다.</div>'}
      const c=document.getElementById('cwImageCounter');if(c)c.textContent=`${(d.imageIds||[]).length} / 30`;
    }else{
      set('cwTitle',d.title);set('cwEpisode',d.episode);set('cwStatus',d.status||'초안');set('cwTags',d.tags);
      const b=document.getElementById('cwBody');if(b){b.dataset.text=d.body||'';b.textContent=d.body||''}
      const c=document.getElementById('cwBodyCount');if(c)c.textContent=String(d.body||'').length.toLocaleString();
    }
    const host=document.getElementById('creativeWorkLinkRows');if(host){host.innerHTML='';const arr=(d.externalLinks||[]).length?d.externalLinks:[{}];for(const x of arr){try{addCreativeWorkLinkRow();const row=host.lastElementChild;if(row){const n=row.querySelector('.cwLinkName'),u=row.querySelector('.cwLinkUrl');if(n)n.value=x.name||'';if(u)u.value=x.url||''}}catch(_){}}}
    try{document.querySelectorAll('#modalCard select').forEach(s=>syncAppSelect(s))}catch(_){}
    status('임시 내용 복구됨','draft');
  }
  function recover(type,id){
    const d=read(type,id);if(!d||document.getElementById('fix27CwDraftRecovery'))return;
    const layer=document.createElement('div');layer.id='fix27CwDraftRecovery';layer.className='fix26GlobalDraftRecovery';
    layer.innerHTML=`<div class="fix26GlobalDraftRecoveryCard"><div class="fix26GlobalDraftRecoveryIcon">↺</div><h3>저장되지 않은 작성 내용이 있습니다.</h3><div class="fix26GlobalDraftRecoveryMeta">${new Date(Number(d.updated)||Date.now()).toLocaleString()}</div><p>창작물 편집 중 임시 저장된 내용을 복구할까요?</p><div class="fix26GlobalDraftRecoveryActions"><button type="button" data-keep>기존 저장본 유지</button><button type="button" class="primary" data-restore>임시 내용 복구</button></div></div>`;
    document.body.appendChild(layer);
    layer.querySelector('[data-keep]').onclick=()=>{try{localStorage.removeItem(key(type,id))}catch(_){}layer.remove();status('저장됨','saved')};
    layer.querySelector('[data-restore]').onclick=async()=>{await apply(type,d);layer.remove()};
  }
  function install(type,id){
    const card=document.getElementById('modalCard');if(!card)return;
    card.dataset.fix27FinalCwDraft=`${type}:${id}`;
    if(!card.dataset.fix27FinalDraftBound){
      const handler=e=>{const sig=card.dataset.fix27FinalCwDraft||'';const p=sig.indexOf(':');if(p<0)return;const t=sig.slice(0,p),i=sig.slice(p+1);if(e.target.matches?.('input,textarea,select')||e.target.closest?.('#creativeWorkLinkRows'))schedule(t,i)};
      card.addEventListener('input',handler,true);card.addEventListener('change',handler,true);card.dataset.fix27FinalDraftBound='1';
    }
    setTimeout(()=>recover(type,id),520);
  }
  const ot=window.openCreativeWorkText;
  window.openCreativeWorkText=function(id=''){const r=ot.apply(this,arguments);const actual=id||String(document.querySelector('#modalCard button[onclick*="saveCreativeWorkText("]')?.getAttribute('onclick')||'').match(/saveCreativeWorkText\('([^']+)'\)/)?.[1]||'';setTimeout(()=>install('text',actual),300);return r};
  const oi=window.openCreativeWorkImage;
  window.openCreativeWorkImage=async function(id=''){const r=await oi.apply(this,arguments);const actual=id||window.__cwImageEdit?.id||'';setTimeout(()=>install('image',actual),300);return r};
  const aw=window.applyCreativeWorkWriting;
  window.applyCreativeWorkWriting=function(){const r=aw.apply(this,arguments);const sig=document.getElementById('modalCard')?.dataset?.fix27FinalCwDraft||'';const p=sig.indexOf(':');if(p>=0)setTimeout(()=>write(sig.slice(0,p),sig.slice(p+1)),50);return r};
  const ai=window.addCreativeWorkImages;
  window.addCreativeWorkImages=async function(e){const r=await ai.apply(this,arguments);const sig=document.getElementById('modalCard')?.dataset?.fix27FinalCwDraft||'';const p=sig.indexOf(':');if(p>=0)write(sig.slice(0,p),sig.slice(p+1));return r};
  const ri=window.removeCreativeWorkImage;
  window.removeCreativeWorkImage=async function(fid){const r=await ri.apply(this,arguments);const sig=document.getElementById('modalCard')?.dataset?.fix27FinalCwDraft||'';const p=sig.indexOf(':');if(p>=0)write(sig.slice(0,p),sig.slice(p+1));return r};
  window.addEventListener('pagehide',()=>{const sig=document.getElementById('modalCard')?.dataset?.fix27FinalCwDraft||'';const p=sig.indexOf(':');if(p>=0)write(sig.slice(0,p),sig.slice(p+1))});
})();
