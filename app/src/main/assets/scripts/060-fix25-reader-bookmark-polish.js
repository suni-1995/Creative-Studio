
// ===== fix25 reader/bookmark final polish =====
(function(){
  function bookmarkDoc(kind,id){
    const x=getDoc(kind,id);if(!x)return null;
    if(!Array.isArray(x.longBookmarks))x.longBookmarks=[];
    return x;
  }
  function bookmarkCaretOffset(editorId){
    const ed=document.getElementById(editorId),sel=window.getSelection();
    if(!ed)return 0;
    if(!sel||!sel.rangeCount)return (ed.innerText||'').length;
    const r=sel.getRangeAt(0);if(!ed.contains(r.startContainer))return (ed.innerText||'').length;
    try{const pre=document.createRange();pre.selectNodeContents(ed);pre.setEnd(r.startContainer,r.startOffset);return pre.toString().length}catch(_){return (ed.innerText||'').length}
  }
  function closeBookmarkDialog(){document.getElementById('fix25BookmarkDialog')?.remove()}
  function openBookmarkDialog({title,value='',confirmText='저장',danger=false,onConfirm}){
    closeBookmarkDialog();
    const layer=document.createElement('div');layer.id='fix25BookmarkDialog';layer.className='fix25BookmarkDialogLayer';
    layer.innerHTML=`<div class="fix25BookmarkDialogCard"><h3>${esc(title)}</h3><input id="fix25BookmarkDialogInput" value="${esc(value)}" maxlength="80" placeholder="북마크 이름"><div class="fix25BookmarkDialogActions"><button type="button" onclick="document.getElementById('fix25BookmarkDialog')?.remove()">취소</button><button id="fix25BookmarkDialogConfirm" type="button" class="${danger?'danger':'primary'}">${esc(confirmText)}</button></div></div>`;
    document.body.appendChild(layer);
    const input=layer.querySelector('#fix25BookmarkDialogInput'),ok=layer.querySelector('#fix25BookmarkDialogConfirm');
    ok.onclick=()=>{const val=String(input.value||'').trim();onConfirm(val);closeBookmarkDialog()};
    input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();ok.click()}else if(e.key==='Escape'){e.preventDefault();closeBookmarkDialog()}});
    setTimeout(()=>{input.focus();input.select()},30);
  }
  function openBookmarkConfirm(message,onConfirm){
    closeBookmarkDialog();
    const layer=document.createElement('div');layer.id='fix25BookmarkDialog';layer.className='fix25BookmarkDialogLayer';
    layer.innerHTML=`<div class="fix25BookmarkDialogCard"><h3>북마크 삭제</h3><div class="fix25BookmarkDialogMessage">${esc(message)}</div><div class="fix25BookmarkDialogActions"><button type="button" onclick="document.getElementById('fix25BookmarkDialog')?.remove()">취소</button><button id="fix25BookmarkDialogConfirm" type="button" class="danger">삭제</button></div></div>`;
    document.body.appendChild(layer);layer.querySelector('#fix25BookmarkDialogConfirm').onclick=()=>{onConfirm();closeBookmarkDialog()};
  }

  window.fix25AddLongBookmark=function(kind,id,editorId){
    const x=bookmarkDoc(kind,id);if(!x)return alert('문서를 먼저 저장해 주세요.');
    const offset=bookmarkCaretOffset(editorId);
    openBookmarkDialog({title:'현재 위치 북마크',value:'새 북마크',onConfirm:name=>{
      x.longBookmarks.push({id:uid(),name:name||'북마크',offset,created:Date.now()});x.updated=Date.now();persist();fix25OpenLongBookmarks(kind,id,editorId);
    }});
  };
  window.fix25RenameLongBookmark=function(kind,id,bid,editorId){
    const x=bookmarkDoc(kind,id),b=x?.longBookmarks.find(z=>z.id===bid);if(!b)return;
    openBookmarkDialog({title:'북마크 이름 수정',value:b.name||'',onConfirm:name=>{b.name=name||'북마크';persist();fix25OpenLongBookmarks(kind,id,editorId)}});
  };
  window.fix25DeleteLongBookmark=function(kind,id,bid,editorId){
    const x=bookmarkDoc(kind,id),b=x?.longBookmarks.find(z=>z.id===bid);if(!x||!b)return;
    openBookmarkConfirm(`'${b.name||'북마크'}' 북마크를 삭제할까요?`,()=>{x.longBookmarks=x.longBookmarks.filter(z=>z.id!==bid);persist();fix25OpenLongBookmarks(kind,id,editorId)});
  };

  function readerBodyHtml(kind,x){
    const raw=kind==='serials'?(x.bodyHtml?sanitizeSerialHtml(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>')):(x.bodyHtml?sanitizeRich(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>'));
    const t=document.createElement('template');t.innerHTML=raw;
    for(const el of t.content.querySelectorAll('div,p')){
      if(['* * *','────────','---'].includes((el.textContent||'').trim())){el.classList.add('fix25FinalSceneDivider');el.textContent='✦  ✦  ✦'}
    }
    return t.innerHTML;
  }
  function readerTextNodes(root){
    const out=[];if(!root)return out;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())out.push(n);return out;
  }
  function readerJumpOffset(offset){
    const article=document.querySelector('#modalCard .fix25FinalReaderArticle');if(!article)return;
    let left=Math.max(0,Number(offset)||0),target=null;
    for(const n of readerTextNodes(article)){const len=(n.nodeValue||'').length;if(left<=len){target=n;break}left-=len}
    if(!target){const nodes=readerTextNodes(article);target=nodes[nodes.length-1]}
    if(target){const el=target.parentElement||article;el.scrollIntoView({block:'center',behavior:'smooth'});setTimeout(()=>{el.classList?.add('fix25BookmarkFlash');setTimeout(()=>el.classList?.remove('fix25BookmarkFlash'),900)},320)}
  }
  window.fix25ReaderJumpBookmark=readerJumpOffset;

  function readerBookmarksHtml(x){
    const arr=[...(x.longBookmarks||[])].sort((a,b)=>(a.offset||0)-(b.offset||0));
    if(!arr.length)return'';
    return `<section class="fix25FinalReaderBookmarks"><div class="fix25FinalReaderSectionLabel">BOOKMARKS · ${arr.length}</div><div class="fix25FinalReaderBookmarkChips">${arr.map(b=>`<button type="button" onclick="fix25ReaderJumpBookmark(${Number(b.offset)||0})">🔖 ${esc(b.name||'북마크')}</button>`).join('')}</div></section>`;
  }

  window.openLongReader=async function(kind,id){
    const x=getDoc(kind,id);if(!x)return alert('문서를 찾을 수 없습니다.');
    const isStory=kind==='stories',title=x.title||'제목 없음';let media='';
    if(isStory){for(const iid of(x.imageIds||[])){const d=await getFile(iid);if(d)media+=`<img class="longReaderImage" src="${d}" alt="">`}}
    const related=isStory&&Array.isArray(x.linkedIds)&&x.linkedIds.length?`<section class="fix25FinalReaderRelated"><div class="fix25FinalReaderSectionLabel">RELATED</div><div class="chips">${linkedChips(x.linkedIds)}</div></section>`:'';
    const text=String(x.body||''),chars=text.length.toLocaleString(),words=(text.trim()?text.trim().split(/\s+/).length:0).toLocaleString();
    openModal(`<div class="fix25FinalReader"><header class="fix25FinalReaderHero"><div class="fix25FinalReaderEyebrow">${isStory?'STORY / LONGFORM':'SERIAL'} · READING MODE</div><h1>${esc(title)}</h1>${!isStory&&x.episode?`<div class="fix25FinalReaderEpisode">${esc(x.episode)}</div>`:''}<div class="fix25FinalReaderMeta"><span>${chars}자</span><i></i><span>${words}단어</span></div></header>${readerBookmarksHtml(x)}${media?`<div class="fix25FinalReaderMedia">${media}</div>`:''}<main class="fix25FinalReaderPaper"><article class="fix25FinalReaderArticle">${readerBodyHtml(kind,x)}</article></main>${related}<footer class="fix25FinalReaderFooter"><button type="button" onclick="closeModal()">닫기</button><button type="button" class="primary" onclick="closeModal();setTimeout(()=>${isStory?`newStory(getDoc('stories','${id}'))`:`newSerial(getDoc('serials','${id}'))`},220)">편집</button></footer></div>`);
    const card=document.getElementById('modalCard');if(card){card.classList.add('fix25ReaderModalCard');card.scrollTop=0}
  };

  const style=document.createElement('style');style.textContent=`
    .fix25BookmarkDialogLayer{position:fixed;inset:0;z-index:120;background:rgba(18,16,22,.54);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:18px}
    .fix25BookmarkDialogCard{width:min(420px,100%);display:grid;gap:14px;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.28)}
    .fix25BookmarkDialogCard h3{margin:0;font-size:18px}.fix25BookmarkDialogActions{display:grid;grid-template-columns:1fr 1fr;gap:8px}.fix25BookmarkDialogMessage{color:var(--muted);line-height:1.7}
    .fix25BookmarkRow{grid-template-columns:minmax(0,1fr) auto auto!important;align-items:center!important}.fix25BookmarkRow>button:not(.fix25BookmarkJump){min-width:58px;align-self:stretch}.fix25BookmarkJump{min-height:48px}
    .fix25ReaderModalCard{padding-bottom:18px!important}
    .fix25FinalReader{max-width:820px;margin:0 auto;padding:2px 0 4px}
    .fix25FinalReaderHero{text-align:center;padding:34px 20px 38px;margin:0 0 22px;border-bottom:1px solid color-mix(in srgb,var(--theme) 28%,var(--line))}
    .fix25FinalReaderEyebrow{font-size:10px;font-weight:850;letter-spacing:.22em;color:var(--theme);opacity:.9}
    .fix25FinalReaderHero h1{margin:18px auto 0;max-width:92%;font-size:clamp(32px,6.5vw,46px);line-height:1.2;letter-spacing:-.045em;font-weight:850;word-break:keep-all}
    .fix25FinalReaderEpisode{margin-top:22px;font-size:16px;letter-spacing:.02em;color:var(--muted);font-weight:680}
    .fix25FinalReaderMeta{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:24px;font-size:11px;color:var(--muted)}.fix25FinalReaderMeta i{width:3px;height:3px;border-radius:50%;background:var(--muted);opacity:.6}
    .fix25FinalReaderBookmarks,.fix25FinalReaderRelated{margin:0 auto 20px;max-width:720px;padding:14px 16px;border:1px solid var(--line);border-radius:16px;background:color-mix(in srgb,var(--card) 97%,var(--soft))}
    .fix25FinalReaderSectionLabel{font-size:10px;letter-spacing:.14em;font-weight:850;color:var(--muted);margin-bottom:9px}
    .fix25FinalReaderBookmarkChips{display:flex;gap:8px;flex-wrap:wrap}.fix25FinalReaderBookmarkChips button{font-size:12px;padding:7px 10px;border-radius:999px}
    .fix25FinalReaderMedia{display:grid;gap:12px;max-width:720px;margin:0 auto 24px}.fix25FinalReaderMedia img{width:100%;max-height:72vh;object-fit:contain;border-radius:18px;border:1px solid var(--line);background:var(--soft);box-shadow:0 12px 34px rgba(0,0,0,.08)}
    .fix25FinalReaderPaper{max-width:720px;margin:0 auto;background:color-mix(in srgb,var(--card) 99%,var(--soft));border:1px solid var(--line);border-radius:22px;box-shadow:0 14px 42px rgba(0,0,0,.06);overflow:hidden}
    .fix25FinalReaderArticle{padding:38px clamp(22px,6vw,54px) 44px;font-size:16.5px;line-height:2.08;letter-spacing:-.005em;word-break:break-word;overflow-wrap:anywhere}
    .fix25FinalReaderArticle p,.fix25FinalReaderArticle div{margin:0 0 1.45em}.fix25FinalReaderArticle p:last-child,.fix25FinalReaderArticle div:last-child{margin-bottom:0}
    .fix25FinalSceneDivider{text-align:center!important;color:var(--theme);letter-spacing:.42em;margin:38px 0!important;font-size:12px;font-weight:800}
    .fix25BookmarkFlash{animation:fix25BookmarkFlash .9s ease}@keyframes fix25BookmarkFlash{0%,100%{background:transparent}35%{background:color-mix(in srgb,var(--theme) 16%,transparent)}}
    .fix25FinalReaderRelated{margin-top:22px}
    .fix25FinalReaderFooter{max-width:720px;margin:28px auto 0;display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:18px 0 2px;border-top:1px solid var(--line);position:relative!important;bottom:auto!important;background:none!important}
    .fix25FinalReaderFooter button{min-height:48px}
    @media(max-width:680px){
      .fix25BookmarkRow{grid-template-columns:minmax(0,1fr) auto auto!important}.fix25BookmarkRow .danger{grid-column:auto!important}
      .fix25FinalReaderHero{padding:28px 12px 32px}.fix25FinalReaderHero h1{font-size:32px;max-width:100%;margin-top:16px}.fix25FinalReaderEpisode{margin-top:20px;font-size:15px}.fix25FinalReaderMeta{margin-top:20px}
      .fix25FinalReaderPaper{border-radius:18px}.fix25FinalReaderArticle{padding:30px 18px 36px;font-size:15.7px;line-height:2.05}.fix25FinalReaderBookmarks,.fix25FinalReaderRelated{padding:13px 14px}.fix25FinalReaderFooter{margin-top:24px}
    }
  `;document.head.appendChild(style);
})();
