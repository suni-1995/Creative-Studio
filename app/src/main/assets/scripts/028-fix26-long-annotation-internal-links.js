
// ===== FIX26: 장문 본문 주석 + 내부 문서 링크 =====
(function(){
  const pending=window.__fix26LongMetaPending||(window.__fix26LongMetaPending={});
  const savedSel=window.__fix26LongMetaSelection||(window.__fix26LongMetaSelection={});
  const validKinds=['stories','serials'];

  function docOf(kind,id){return validKinds.includes(kind)?getDoc(kind,id):null}
  function metaKey(kind,id){return `${kind}:${id}`}
  function normalizeDoc(x){
    if(!x)return null;
    if(!Array.isArray(x.textAnnotations))x.textAnnotations=[];
    if(!Array.isArray(x.inlineDocLinks))x.inlineDocLinks=[];
    return x;
  }
  function metaState(kind,id){
    const d=normalizeDoc(docOf(kind,id));if(d)return d;
    const k=metaKey(kind,id);if(!pending[k])pending[k]={textAnnotations:[],inlineDocLinks:[]};return pending[k];
  }
  function editorFor(id){return document.getElementById(id)}
  function selectedOffsets(editorId){
    const ed=editorFor(editorId),sel=window.getSelection();if(!ed||!sel||!sel.rangeCount)return null;
    const r=sel.getRangeAt(0);if(r.collapsed||!ed.contains(r.commonAncestorContainer))return null;
    try{
      const pre=document.createRange();pre.selectNodeContents(ed);pre.setEnd(r.startContainer,r.startOffset);
      const upto=document.createRange();upto.selectNodeContents(ed);upto.setEnd(r.endContainer,r.endOffset);
      const start=pre.toString().length,end=upto.toString().length,text=r.toString();
      if(!text.trim()||end<=start)return null;
      return {start,end,text};
    }catch(_){return null}
  }
  window.fix26RememberMetaSelection=function(editorId){
    const q=selectedOffsets(editorId);if(q)savedSel[editorId]=q;
  };
  function takeSelection(editorId){return savedSel[editorId]||selectedOffsets(editorId)}

  function overlay(html){
    document.getElementById('fix26LongMetaOverlay')?.remove();
    const layer=document.createElement('div');layer.id='fix26LongMetaOverlay';layer.className='fix26LongMetaOverlay';layer.innerHTML=`<div class="fix26LongMetaCard">${html}</div>`;document.body.appendChild(layer);return layer;
  }
  function closeOverlay(){document.getElementById('fix26LongMetaOverlay')?.remove()}
  window.fix26CloseLongMetaOverlay=closeOverlay;

  function selectedPreview(q){return `<div class="fix26MetaSelected"><span>선택한 본문</span><b>${esc((q?.text||'').trim())}</b></div>`}

  window.fix26AddAnnotation=function(editorId,kind,id){
    const q=takeSelection(editorId);if(!q)return alert('주석을 연결할 단어나 문장을 먼저 선택해 주세요.');
    const layer=overlay(`<h3>본문 주석 추가</h3>${selectedPreview(q)}<textarea id="fix26AnnotationNote" placeholder="이 단어 / 문장에 대한 설명을 입력해 주세요." style="min-height:130px"></textarea><div class="fix26MetaHint">주석 내용은 본문에 삽입되지 않고 별도로 저장됩니다.</div><div class="fix26MetaActions"><button type="button" onclick="fix26CloseLongMetaOverlay()">취소</button><button type="button" class="primary" id="fix26SaveAnnotation">추가</button></div>`);
    layer.querySelector('#fix26SaveAnnotation').onclick=()=>{
      const note=(layer.querySelector('#fix26AnnotationNote')?.value||'').trim();if(!note)return alert('주석 내용을 입력해 주세요.');
      const st=metaState(kind,id);st.textAnnotations.push({id:uid(),start:q.start,end:q.end,text:q.text,note,created:Date.now(),updated:Date.now()});
      if(docOf(kind,id))persist();closeOverlay();renderMetaPanel(editorId,kind,id);
    };
    setTimeout(()=>layer.querySelector('#fix26AnnotationNote')?.focus(),20);
  };

  window.fix26EditAnnotation=function(editorId,kind,id,aid){
    const st=metaState(kind,id),a=(st.textAnnotations||[]).find(x=>x.id===aid);if(!a)return;
    const layer=overlay(`<h3>본문 주석 수정</h3>${selectedPreview({text:a.text})}<textarea id="fix26AnnotationNote" style="min-height:130px">${esc(a.note||'')}</textarea><div class="fix26MetaActions"><button type="button" onclick="fix26CloseLongMetaOverlay()">취소</button><button type="button" class="primary" id="fix26SaveAnnotation">저장</button></div>`);
    layer.querySelector('#fix26SaveAnnotation').onclick=()=>{const note=(layer.querySelector('#fix26AnnotationNote')?.value||'').trim();if(!note)return alert('주석 내용을 입력해 주세요.');a.note=note;a.updated=Date.now();if(docOf(kind,id))persist();closeOverlay();renderMetaPanel(editorId,kind,id)};
  };
  window.fix26DeleteAnnotation=function(editorId,kind,id,aid){
    const st=metaState(kind,id),a=(st.textAnnotations||[]).find(x=>x.id===aid);if(!a)return;
    const layer=overlay(`<h3>주석 삭제</h3><p class="fix26MetaDialogText">‘${esc(a.text||'선택 문장')}’에 연결된 주석을 삭제할까요?</p><div class="fix26MetaActions"><button type="button" onclick="fix26CloseLongMetaOverlay()">취소</button><button type="button" class="danger" id="fix26ConfirmDelete">삭제</button></div>`);
    layer.querySelector('#fix26ConfirmDelete').onclick=()=>{st.textAnnotations=(st.textAnnotations||[]).filter(x=>x.id!==aid);if(docOf(kind,id))persist();closeOverlay();renderMetaPanel(editorId,kind,id)};
  };

  function linkTargets(selfKind,selfId){
    const defs=[['characters','캐릭터'],['settings','설정'],['timeline','타임라인'],['relations','관계도'],['stories','썰 / 장문']];
    let html='<option value="">연결할 문서를 선택하세요</option>';
    for(const [k,label] of defs){
      const arr=(db[k]||[]).filter(x=>x.project===currentProjectId&&!(k===selfKind&&x.id===selfId));if(!arr.length)continue;
      html+=`<optgroup label="${esc(label)}">${arr.map(x=>`<option value="${k}:${x.id}">${esc(titleOf(k,x))}</option>`).join('')}</optgroup>`;
    }
    return html;
  }
  window.fix26AddInlineLink=function(editorId,kind,id){
    const q=takeSelection(editorId);if(!q)return alert('내부 문서와 연결할 단어나 문장을 먼저 선택해 주세요.');
    const layer=overlay(`<h3>본문 내부 링크</h3>${selectedPreview(q)}<select id="fix26InlineTarget">${linkTargets(kind,id)}</select><div class="fix26MetaHint">선택한 본문은 그대로 유지되고 링크 정보만 별도로 저장됩니다.</div><div class="fix26MetaActions"><button type="button" onclick="fix26CloseLongMetaOverlay()">취소</button><button type="button" class="primary" id="fix26SaveInlineLink">연결</button></div>`);
    try{syncAppSelect(layer.querySelector('#fix26InlineTarget'))}catch(_){ }
    layer.querySelector('#fix26SaveInlineLink').onclick=()=>{
      const val=layer.querySelector('#fix26InlineTarget')?.value||'';if(!val)return alert('연결할 문서를 선택해 주세요.');
      const [targetKind,targetId]=val.split(':');const st=metaState(kind,id);
      st.inlineDocLinks.push({id:uid(),start:q.start,end:q.end,text:q.text,targetKind,targetId,created:Date.now(),updated:Date.now()});
      if(docOf(kind,id))persist();closeOverlay();renderMetaPanel(editorId,kind,id);
    };
  };
  window.fix26DeleteInlineLink=function(editorId,kind,id,lid){
    const st=metaState(kind,id),l=(st.inlineDocLinks||[]).find(x=>x.id===lid);if(!l)return;
    const layer=overlay(`<h3>내부 링크 삭제</h3><p class="fix26MetaDialogText">‘${esc(l.text||'선택 문장')}’의 내부 문서 연결을 삭제할까요?</p><div class="fix26MetaActions"><button type="button" onclick="fix26CloseLongMetaOverlay()">취소</button><button type="button" class="danger" id="fix26ConfirmDelete">삭제</button></div>`);
    layer.querySelector('#fix26ConfirmDelete').onclick=()=>{st.inlineDocLinks=(st.inlineDocLinks||[]).filter(x=>x.id!==lid);if(docOf(kind,id))persist();closeOverlay();renderMetaPanel(editorId,kind,id)};
  };

  function jumpEditorRange(editorId,start,end){
    const ed=editorFor(editorId);if(!ed)return;
    const w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);let n,total=0,a=null,b=null,ao=0,bo=0;
    while(n=w.nextNode()){
      const len=(n.nodeValue||'').length;
      if(!a&&start<=total+len){a=n;ao=Math.max(0,start-total)}
      if(end<=total+len){b=n;bo=Math.max(0,end-total);break}
      total+=len;
    }
    if(!a)return;if(!b){b=a;bo=Math.min((a.nodeValue||'').length,ao+1)}
    try{const r=document.createRange();r.setStart(a,Math.min(ao,(a.nodeValue||'').length));r.setEnd(b,Math.min(bo,(b.nodeValue||'').length));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);ed.focus({preventScroll:true});(a.parentElement||ed).scrollIntoView({block:'center',behavior:'smooth'})}catch(_){ }
  }
  window.fix26JumpMetaRange=jumpEditorRange;

  function renderMetaPanel(editorId,kind,id){
    const host=document.getElementById('fix26LongMetaPanel_'+editorId);if(!host)return;
    const st=metaState(kind,id),anns=st.textAnnotations||[],links=st.inlineDocLinks||[];
    const annRows=anns.length?anns.map(a=>`<div class="fix26MetaRow"><div class="fix26MetaRowText"><b>${esc(a.text||'선택 문장')}</b><span>${esc(a.note||'')}</span></div><div class="fix26MetaRowActions"><button type="button" onclick="fix26JumpMetaRange('${editorId}',${Number(a.start)||0},${Number(a.end)||0})">이동</button><button type="button" onclick="fix26EditAnnotation('${editorId}','${kind}','${id}','${a.id}')">수정</button><button type="button" class="danger" onclick="fix26DeleteAnnotation('${editorId}','${kind}','${id}','${a.id}')">삭제</button></div></div>`).join(''):'<div class="meta fix26MetaEmpty">등록된 주석이 없습니다.</div>';
    const linkRows=links.length?links.map(l=>{const t=getDoc(l.targetKind,l.targetId);return `<div class="fix26MetaRow"><div class="fix26MetaRowText"><b>${esc(l.text||'선택 문장')}</b><span>${esc(kindLabel(l.targetKind))} · ${esc(t?titleOf(l.targetKind,t):'삭제된 문서')}</span></div><div class="fix26MetaRowActions"><button type="button" onclick="fix26JumpMetaRange('${editorId}',${Number(l.start)||0},${Number(l.end)||0})">이동</button><button type="button" class="danger" onclick="fix26DeleteInlineLink('${editorId}','${kind}','${id}','${l.id}')">삭제</button></div></div>`}).join(''):'<div class="meta fix26MetaEmpty">등록된 내부 링크가 없습니다.</div>';
    host.innerHTML=`<details class="fix26MetaSection"><summary><span>본문 주석</span><em>${anns.length}</em></summary><div class="fix26MetaList">${annRows}</div></details><details class="fix26MetaSection"><summary><span>본문 내부 링크</span><em>${links.length}</em></summary><div class="fix26MetaList">${linkRows}</div></details>`;
  }

  function installMetaTools(editorId,kind,id){
    const ed=editorFor(editorId);if(!ed||document.getElementById('fix26MetaTools_'+editorId))return;
    ['mouseup','keyup','touchend'].forEach(ev=>ed.addEventListener(ev,()=>setTimeout(()=>fix26RememberMetaSelection(editorId),0)));
    const helper=document.getElementById('longHelper_'+editorId),host=helper||ed.closest('.serialEditorWrap,.richWrap')||ed;
    const tools=document.createElement('div');tools.id='fix26MetaTools_'+editorId;tools.className='fix26MetaTools';
    tools.innerHTML=`<button type="button" onpointerdown="fix26RememberMetaSelection('${editorId}')" onclick="fix26AddAnnotation('${editorId}','${kind}','${id}')">주석 추가</button><button type="button" onpointerdown="fix26RememberMetaSelection('${editorId}')" onclick="fix26AddInlineLink('${editorId}','${kind}','${id}')">내부 링크</button>`;
    host.insertAdjacentElement('afterend',tools);
    const panel=document.createElement('div');panel.id='fix26LongMetaPanel_'+editorId;panel.className='fix26LongMetaPanel';tools.insertAdjacentElement('afterend',panel);renderMetaPanel(editorId,kind,id);
  }

  function mergePending(kind,id){
    const k=metaKey(kind,id),p=pending[k],d=normalizeDoc(docOf(kind,id));if(!p||!d)return;
    if((p.textAnnotations||[]).length)d.textAnnotations=[...(d.textAnnotations||[]),...p.textAnnotations];
    if((p.inlineDocLinks||[]).length)d.inlineDocLinks=[...(d.inlineDocLinks||[]),...p.inlineDocLinks];
    delete pending[k];persist();
  }

  const baseStory=newStory;
  newStory=async function(x){const obj=typeof x==='string'?decodeObj(x):(x||{}),r=await baseStory(x);setTimeout(()=>installMetaTools('tbody','stories',obj.id||''),110);return r};
  const baseSerial=newSerial;
  newSerial=function(x){const obj=typeof x==='string'?decodeObj(x):(x||{}),r=baseSerial(x);setTimeout(()=>installMetaTools('serialBody','serials',obj.id||''),110);return r};

  const baseSaveStory=saveStory;
  saveStory=async function(id,...args){const r=await baseSaveStory(id,...args);mergePending('stories',id);return r};
  const baseSaveSerial=saveSerial;
  saveSerial=async function(id,...args){const r=await baseSaveSerial(id,...args);mergePending('serials',id);return r};

  function textNodes(root){const out=[];const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())out.push(n);return out}
  function posAt(root,offset){let left=Math.max(0,Number(offset)||0),last=null;for(const n of textNodes(root)){last=n;const len=(n.nodeValue||'').length;if(left<=len)return {node:n,offset:left};left-=len}return last?{node:last,offset:(last.nodeValue||'').length}:null}
  function decorateRange(root,item,cls,attrs={}){
    const a=posAt(root,item.start),b=posAt(root,item.end);if(!a||!b)return;
    try{
      const r=document.createRange();r.setStart(a.node,a.offset);r.setEnd(b.node,b.offset);
      if(r.collapsed)return;
      const mark=document.createElement('span');mark.className=cls;for(const [k,v] of Object.entries(attrs))mark.dataset[k]=v;
      const frag=r.extractContents();mark.appendChild(frag);r.insertNode(mark);
    }catch(_){
      try{const r=document.createRange();r.setStart(a.node,a.offset);r.collapse(true);const mark=document.createElement('span');mark.className=cls+' fix26MetaPoint';for(const [k,v] of Object.entries(attrs))mark.dataset[k]=v;r.insertNode(mark)}catch(__){}
    }
  }
  function applyReaderMeta(kind,id){
    const x=normalizeDoc(docOf(kind,id)),article=document.querySelector('.fix26P2Article,.fix25ReaderV3Article,.longReaderBody');if(!x||!article)return;
    const anns=[...(x.textAnnotations||[])].sort((a,b)=>(b.start||0)-(a.start||0));
    const links=[...(x.inlineDocLinks||[])].sort((a,b)=>(b.start||0)-(a.start||0));
    for(const a of anns)decorateRange(article,a,'fix26ReaderAnnotation',{annotationId:a.id,kind,id});
    for(const l of links)decorateRange(article,l,'fix26ReaderInlineLink',{linkId:l.id,kind,id});
    article.addEventListener('click',e=>{
      const ann=e.target.closest('.fix26ReaderAnnotation');if(ann){const a=(x.textAnnotations||[]).find(z=>z.id===ann.dataset.annotationId);if(a)showReaderAnnotation(a);return}
      const ln=e.target.closest('.fix26ReaderInlineLink');if(ln){const l=(x.inlineDocLinks||[]).find(z=>z.id===ln.dataset.linkId);if(l)openReaderInternalLink(l,kind,id);}
    });
  }
  function showReaderAnnotation(a){
    overlay(`<h3>본문 주석</h3>${selectedPreview({text:a.text})}<div class="fix26AnnotationRead">${esc(a.note||'')}</div><div class="fix26MetaActions single"><button type="button" class="primary" onclick="fix26CloseLongMetaOverlay()">확인</button></div>`);
  }
  function openReaderInternalLink(l,sourceKind,sourceId){
    const target=getDoc(l.targetKind,l.targetId);if(!target)return alert('연결된 문서를 찾을 수 없습니다.');
    const card=document.getElementById('modalCard'),scroll=card?.scrollTop||0;
    window.__fix26ReaderReturn={kind:sourceKind,id:sourceId,scroll};
    if(l.targetKind==='stories')viewDoc('stories',l.targetId);else openDoc(l.targetKind,l.targetId);
    setTimeout(()=>{
      const c=document.getElementById('modalCard');if(!c||c.querySelector('.fix26ReturnReaderBtn'))return;
      const btn=document.createElement('button');btn.type='button';btn.className='fix26ReturnReaderBtn';btn.textContent='← 읽던 글로 돌아가기';btn.onclick=()=>fix26ReturnToReader();c.prepend(btn);
    },80);
  }
  window.fix26ReturnToReader=async function(){
    const ctx=window.__fix26ReaderReturn;if(!ctx)return;await openLongReader(ctx.kind,ctx.id);setTimeout(()=>{const c=document.getElementById('modalCard');if(c)c.scrollTop=ctx.scroll||0},120);
  };

  const baseReader=openLongReader;
  openLongReader=async function(kind,id){const r=await baseReader(kind,id);setTimeout(()=>applyReaderMeta(kind,id),70);return r};

  const style=document.createElement('style');style.id='fix26LongMetaStyles';style.textContent=`
    .fix26MetaTools{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.fix26MetaTools button{min-height:42px}
    .fix26LongMetaPanel{display:grid;gap:8px;margin-top:9px}.fix26MetaSection{border:1px solid var(--line);border-radius:14px;background:color-mix(in srgb,var(--theme) 2%,var(--card));overflow:hidden}.fix26MetaSection>summary{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 13px;cursor:pointer;font-weight:800;list-style:none}.fix26MetaSection>summary::-webkit-details-marker{display:none}.fix26MetaSection>summary em{font-style:normal;font-size:10px;color:var(--muted);padding:3px 7px;border-radius:999px;background:var(--soft)}.fix26MetaList{display:grid;gap:7px;padding:0 9px 9px;max-height:250px;overflow:auto}.fix26MetaRow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:9px 10px;border:1px solid var(--line);border-radius:11px;background:var(--card)}.fix26MetaRowText{min-width:0;display:grid;gap:2px}.fix26MetaRowText b{font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fix26MetaRowText span{font-size:10px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fix26MetaRowActions{display:flex;gap:5px}.fix26MetaRowActions button{padding:6px 8px;font-size:10px}.fix26MetaEmpty{padding:13px;text-align:center}
    .fix26LongMetaOverlay{position:fixed;inset:0;z-index:180;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(20,18,24,.62);backdrop-filter:blur(5px)}.fix26LongMetaCard{width:min(500px,100%);max-height:85vh;overflow:auto;display:grid;gap:12px;padding:20px;border:1px solid var(--line);border-radius:20px;background:var(--card);box-shadow:0 26px 80px rgba(0,0,0,.3)}.fix26LongMetaCard h3{margin:0;font-size:18px}.fix26MetaSelected{display:grid;gap:5px;padding:11px 12px;border-radius:12px;background:var(--soft);border:1px solid var(--line)}.fix26MetaSelected span{font-size:10px;color:var(--muted);font-weight:800}.fix26MetaSelected b{font-size:12px;line-height:1.55}.fix26MetaHint,.fix26MetaDialogText{font-size:11px;color:var(--muted);line-height:1.65;margin:0}.fix26MetaActions{display:grid;grid-template-columns:1fr 1fr;gap:8px}.fix26MetaActions.single{grid-template-columns:1fr}.fix26AnnotationRead{padding:14px;border:1px solid var(--line);border-radius:13px;background:color-mix(in srgb,var(--theme) 4%,var(--card));font-size:13px;line-height:1.75;white-space:pre-wrap}
    .fix26ReaderAnnotation{border-bottom:2px dotted color-mix(in srgb,var(--theme) 62%,var(--line));cursor:pointer;background:color-mix(in srgb,var(--theme) 5%,transparent)}.fix26ReaderInlineLink{color:var(--theme);font-weight:720;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;cursor:pointer}.fix26MetaPoint:before{content:'•';color:var(--theme);font-weight:900}.fix26ReturnReaderBtn{width:100%;margin:0 0 12px;padding:11px 13px;border-color:color-mix(in srgb,var(--theme) 25%,var(--line));background:color-mix(in srgb,var(--theme) 7%,var(--card));color:var(--theme)}
    @media(max-width:680px){.fix26MetaRow{grid-template-columns:1fr}.fix26MetaRowActions{display:grid;grid-template-columns:repeat(3,1fr)}.fix26MetaRowActions button{width:100%}.fix26LongMetaCard{padding:17px}.fix26MetaActions{grid-template-columns:1fr 1fr}}
  `;document.head.appendChild(style);
})();
