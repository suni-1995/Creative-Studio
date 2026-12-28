
// ===== FIX26 5차 피드백: 읽기 주석/내부링크 레이어/본문 펼치기/새 문서 복구 =====
(function(){
  // 내부 링크 선택창이 메타 편집창 뒤로 내려가던 문제: 앱 선택 레이어를 최상단으로 올립니다.
  const zstyle=document.createElement('style');zstyle.id='fix26Test5Styles';zstyle.textContent=`
    .appSelectOverlay{z-index:260!important}
    .fix26ReaderAnnotationFinal{border-bottom:2px dotted color-mix(in srgb,var(--theme) 65%,var(--line));background:color-mix(in srgb,var(--theme) 7%,transparent);cursor:pointer}
    .fix26ReaderInlineLinkFinal{color:var(--theme);font-weight:750;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;cursor:pointer}
    .fix26ExpandBodyBtn{width:100%;min-height:43px;margin-top:8px;border-style:dashed!important}
    .fix26WritingExpand{position:fixed;inset:0;z-index:250;display:grid;grid-template-rows:auto minmax(0,1fr) auto;background:var(--bg);color:var(--ink);padding:max(14px,env(safe-area-inset-top)) 14px max(14px,env(safe-area-inset-bottom));gap:10px}
    .fix26WritingExpandHead{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:2px 2px 7px}.fix26WritingExpandHead b{font-size:16px}.fix26WritingExpandHead span{font-size:10px;color:var(--muted)}
    .fix26WritingExpandEditor{min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:18px 16px;border:1px solid var(--line);border-radius:17px;background:var(--card);font-size:16px;line-height:1.9;outline:none;white-space:pre-wrap;overflow-wrap:anywhere}
    .fix26WritingExpandFoot{display:grid;grid-template-columns:1fr 1fr;gap:9px}.fix26WritingExpandFoot button{min-height:46px}
    @media(min-width:760px){.fix26WritingExpand{padding:24px max(24px,calc((100vw - 900px)/2))}.fix26WritingExpandEditor{padding:28px 30px;font-size:17px}}
  `;document.head.appendChild(zstyle);

  function textNodes(root){const a=[],w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())a.push(n);return a}
  function posAt(root,offset){let left=Math.max(0,Number(offset)||0),last=null;for(const n of textNodes(root)){last=n;const len=(n.nodeValue||'').length;if(left<=len)return {node:n,offset:left};left-=len}return last?{node:last,offset:(last.nodeValue||'').length}:null}
  function wrapRange(root,item,cls,data){
    const a=posAt(root,item.start),b=posAt(root,item.end);if(!a||!b)return;
    try{const r=document.createRange();r.setStart(a.node,a.offset);r.setEnd(b.node,b.offset);if(r.collapsed)return;const sp=document.createElement('span');sp.className=cls;Object.entries(data||{}).forEach(([k,v])=>sp.dataset[k]=v);const frag=r.extractContents();sp.appendChild(frag);r.insertNode(sp)}catch(_){ }
  }
  function showNote(a){
    document.getElementById('fix26ReaderNoteOverlay')?.remove();
    const ov=document.createElement('div');ov.id='fix26ReaderNoteOverlay';ov.className='fix26LongMetaOverlay';ov.innerHTML=`<div class="fix26LongMetaCard"><h3>본문 주석</h3><div class="fix26MetaSelected"><span>선택한 본문</span><b>${esc(a.text||'')}</b></div><div class="fix26AnnotationRead">${esc(a.note||'')}</div><div class="fix26MetaActions single"><button type="button" class="primary">확인</button></div></div>`;document.body.appendChild(ov);ov.querySelector('button').onclick=()=>ov.remove();
  }
  function openLinked(l,sourceKind,sourceId){
    const target=getDoc(l.targetKind,l.targetId);if(!target)return alert('연결된 문서를 찾을 수 없습니다.');
    const card=document.getElementById('modalCard'),scroll=card?.scrollTop||0;window.__fix26ReaderReturnFinal={kind:sourceKind,id:sourceId,scroll};
    if(l.targetKind==='stories')viewDoc('stories',l.targetId);else if(l.targetKind==='serials')viewSerial(l.targetId);else openDoc(l.targetKind,l.targetId);
    setTimeout(()=>{const c=document.getElementById('modalCard');if(!c||c.querySelector('.fix26ReturnReaderBtnFinal'))return;const b=document.createElement('button');b.type='button';b.className='fix26ReturnReaderBtn fix26ReturnReaderBtnFinal';b.textContent='← 읽던 글로 돌아가기';b.onclick=async()=>{const ctx=window.__fix26ReaderReturnFinal;if(!ctx)return;await openLongReader(ctx.kind,ctx.id);setTimeout(()=>{const cc=document.getElementById('modalCard');if(cc)cc.scrollTop=ctx.scroll||0},140)};c.prepend(b)},100);
  }
  function applyFinalReaderMeta(kind,id){
    const x=getDoc(kind,id),article=document.querySelector('.fix26P2Article,.fix25ReaderV3Article,.longReaderBody');if(!x||!article)return;
    // 이미 적용된 경우 중복 래핑 방지
    if(article.dataset.fix26MetaFinal==='1')return;article.dataset.fix26MetaFinal='1';
    const anns=[...(x.textAnnotations||[])].sort((a,b)=>(Number(b.start)||0)-(Number(a.start)||0));
    const links=[...(x.inlineDocLinks||[])].sort((a,b)=>(Number(b.start)||0)-(Number(a.start)||0));
    for(const a of anns)wrapRange(article,a,'fix26ReaderAnnotationFinal',{aid:a.id});
    for(const l of links)wrapRange(article,l,'fix26ReaderInlineLinkFinal',{lid:l.id});
    article.addEventListener('click',e=>{const an=e.target.closest('.fix26ReaderAnnotationFinal');if(an){const a=(x.textAnnotations||[]).find(v=>v.id===an.dataset.aid);if(a)showNote(a);return}const ln=e.target.closest('.fix26ReaderInlineLinkFinal');if(ln){const l=(x.inlineDocLinks||[]).find(v=>v.id===ln.dataset.lid);if(l)openLinked(l,kind,id)}});
  }
  const readerBase=window.openLongReader;
  window.openLongReader=async function(kind,id,...args){const r=await readerBase.call(this,kind,id,...args);setTimeout(()=>applyFinalReaderMeta(kind,id),100);return r};

  // GPT의 펼쳐쓰기와 비슷하게 본문만 화면 전체에서 작성하고 '저장' 시 원 편집기에 반영합니다.
  function openExpanded(editorId,kind){
    const src=document.getElementById(editorId);if(!src)return;
    document.getElementById('fix26WritingExpand')?.remove();
    const ov=document.createElement('div');ov.id='fix26WritingExpand';ov.className='fix26WritingExpand';
    ov.innerHTML=`<div class="fix26WritingExpandHead"><b>본문 펼쳐쓰기</b><span id="fix26WritingExpandCount"></span></div><div id="fix26WritingExpandEditor" class="fix26WritingExpandEditor" contenteditable="true"></div><div class="fix26WritingExpandFoot"><button type="button" data-cancel>취소</button><button type="button" class="primary" data-save>저장</button></div>`;
    document.body.appendChild(ov);const ed=ov.querySelector('#fix26WritingExpandEditor'),count=ov.querySelector('#fix26WritingExpandCount');ed.innerHTML=src.innerHTML;
    const upd=()=>count.textContent=`${(ed.innerText||'').replace(/\u00a0/g,' ').length.toLocaleString()}자`;upd();ed.addEventListener('input',upd);
    ov.querySelector('[data-cancel]').onclick=()=>ov.remove();
    ov.querySelector('[data-save]').onclick=()=>{src.innerHTML=ed.innerHTML;src.dispatchEvent(new Event('input',{bubbles:true}));if(kind==='serials'&&typeof updateSerialStats==='function')updateSerialStats();const cc=document.getElementById('charCount');if(kind==='stories'&&cc)cc.textContent=(src.innerText||'').length.toLocaleString();ov.remove();setTimeout(()=>src.scrollIntoView({block:'center'}),40)};
    setTimeout(()=>{ed.focus();const r=document.createRange();r.selectNodeContents(ed);r.collapse(false);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r)},60);
  }
  window.fix26OpenExpandedWriting=openExpanded;
  function installExpand(editorId,kind){
    const ed=document.getElementById(editorId);if(!ed)return;if(document.getElementById('fix26ExpandBtn_'+editorId))return;
    const btn=document.createElement('button');btn.type='button';btn.id='fix26ExpandBtn_'+editorId;btn.className='fix26ExpandBodyBtn';btn.textContent='↗ 본문 펼쳐쓰기';btn.onclick=()=>openExpanded(editorId,kind);
    const anchor=document.getElementById('fix26MetaTools_'+editorId)||document.getElementById('longHelper_'+editorId)||ed.closest('.serialEditorWrap,.richWrap')||ed;anchor.insertAdjacentElement('afterend',btn);
  }
  const storyBase=window.newStory;window.newStory=async function(...args){const r=await storyBase.apply(this,args);setTimeout(()=>installExpand('tbody','stories'),170);return r};
  const serialBase=window.newSerial;window.newSerial=async function(...args){const r=await serialBase.apply(this,args);setTimeout(()=>installExpand('serialBody','serials'),170);return r};
})();
