
// ===== FIX26 phase 1: longform bookmarks rebuilt from scratch =====
(function(){
  const FIX26_BM_MAX=60;
  window._fix26BookmarkCaret=window._fix26BookmarkCaret||{};

  function bmDoc(kind,id){
    const x=getDoc(kind,id); if(!x)return null;
    if(!Array.isArray(x.longBookmarks))x.longBookmarks=[];
    return x;
  }
  function bmEditor(editorId){return document.getElementById(editorId)}
  function textOffsetFromSelection(editorId){
    const ed=bmEditor(editorId),sel=window.getSelection();
    if(!ed)return 0;
    if(!sel||!sel.rangeCount)return (ed.innerText||'').length;
    const r=sel.getRangeAt(0);
    if(!ed.contains(r.startContainer))return Number(window._fix26BookmarkCaret[editorId]??(ed.innerText||'').length);
    try{
      const pre=document.createRange();pre.selectNodeContents(ed);pre.setEnd(r.startContainer,r.startOffset);
      return pre.toString().length;
    }catch(_){return (ed.innerText||'').length}
  }
  window.fix26CaptureBookmarkCaret=function(editorId){
    window._fix26BookmarkCaret[editorId]=textOffsetFromSelection(editorId);
  };

  function closeBmDialog(){document.getElementById('fix26BookmarkDialog')?.remove()}
  function openBmDialog({title,help='',value='',confirmText='저장',danger=false,onConfirm}){
    closeBmDialog();
    const layer=document.createElement('div');layer.id='fix26BookmarkDialog';layer.className='fix26BookmarkDialog';
    layer.innerHTML=`<div class="fix26BookmarkDialogCard"><div class="fix26BookmarkDialogIcon">🔖</div><h3>${esc(title)}</h3>${help?`<div class="fix26BookmarkDialogHelp">${esc(help)}</div>`:''}<input id="fix26BookmarkDialogInput" maxlength="${FIX26_BM_MAX}" value="${esc(value)}" placeholder="북마크 이름"><div class="fix26BookmarkDialogActions"><button type="button" data-cancel>취소</button><button type="button" data-ok class="${danger?'danger':'primary'}">${esc(confirmText)}</button></div></div>`;
    document.body.appendChild(layer);
    const input=layer.querySelector('input'),ok=layer.querySelector('[data-ok]');
    layer.querySelector('[data-cancel]').onclick=closeBmDialog;
    layer.addEventListener('pointerdown',e=>{if(e.target===layer)closeBmDialog()});
    ok.onclick=()=>{const val=String(input.value||'').trim();if(!val){input.focus();return}onConfirm(val);closeBmDialog()};
    input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();ok.click()}else if(e.key==='Escape'){closeBmDialog()}});
    setTimeout(()=>{input.focus();input.select()},30);
  }
  function openBmConfirm(name,onConfirm){
    closeBmDialog();
    const layer=document.createElement('div');layer.id='fix26BookmarkDialog';layer.className='fix26BookmarkDialog';
    layer.innerHTML=`<div class="fix26BookmarkDialogCard"><div class="fix26BookmarkDialogIcon">🔖</div><h3>북마크 삭제</h3><div class="fix26BookmarkDialogHelp">‘${esc(name||'북마크')}’ 북마크를 삭제할까요?</div><div class="fix26BookmarkDialogActions"><button type="button" data-cancel>취소</button><button type="button" class="danger" data-ok>삭제</button></div></div>`;
    document.body.appendChild(layer);layer.querySelector('[data-cancel]').onclick=closeBmDialog;layer.querySelector('[data-ok]').onclick=()=>{onConfirm();closeBmDialog()};
  }

  function clampBookmarksToText(x){
    const len=String(x?.body||'').length;
    for(const b of(x?.longBookmarks||[]))b.offset=Math.max(0,Math.min(Number(b.offset)||0,len));
  }
  function bmSort(arr){return [...(arr||[])].sort((a,b)=>(Number(a.offset)||0)-(Number(b.offset)||0)||(a.created||0)-(b.created||0))}

  window.fix26AddBookmark=function(kind,id,editorId){
    const x=bmDoc(kind,id);if(!x)return alert('문서를 먼저 저장한 뒤 북마크를 추가해 주세요.');
    const ed=bmEditor(editorId);if(!ed)return;
    const offset=Number(window._fix26BookmarkCaret[editorId]??textOffsetFromSelection(editorId));
    openBmDialog({title:'현재 위치에 북마크',help:`본문 ${offset.toLocaleString()}자 위치를 저장합니다.`,value:'',onConfirm:name=>{
      x.longBookmarks.push({id:uid(),name,offset,created:Date.now(),updated:Date.now()});clampBookmarksToText(x);persist();renderFix26BookmarkPanel(kind,id,editorId);
    }});
  };
  window.fix26RenameBookmark=function(kind,id,bid,editorId){
    const x=bmDoc(kind,id),b=x?.longBookmarks.find(v=>v.id===bid);if(!b)return;
    openBmDialog({title:'북마크 이름 수정',value:b.name||'',onConfirm:name=>{b.name=name;b.updated=Date.now();persist();renderFix26BookmarkPanel(kind,id,editorId)}});
  };
  window.fix26DeleteBookmark=function(kind,id,bid,editorId){
    const x=bmDoc(kind,id),b=x?.longBookmarks.find(v=>v.id===bid);if(!x||!b)return;
    openBmConfirm(b.name,()=>{x.longBookmarks=x.longBookmarks.filter(v=>v.id!==bid);persist();renderFix26BookmarkPanel(kind,id,editorId)});
  };

  function locateTextPosition(root,offset){
    offset=Math.max(0,Number(offset)||0);
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n,left=offset,last=null;
    while(n=w.nextNode()){
      last=n;const len=(n.nodeValue||'').length;
      if(left<=len)return {node:n,offset:left};
      left-=len;
    }
    return last?{node:last,offset:(last.nodeValue||'').length}:null;
  }
  window.fix26JumpEditorBookmark=function(kind,id,bid,editorId){
    const x=bmDoc(kind,id),b=x?.longBookmarks.find(v=>v.id===bid),ed=bmEditor(editorId);if(!b||!ed)return;
    const pos=locateTextPosition(ed,b.offset);if(!pos)return;
    try{const r=document.createRange();r.setStart(pos.node,pos.offset);r.collapse(true);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);ed.focus({preventScroll:true});window._fix26BookmarkCaret[editorId]=b.offset;const target=pos.node.parentElement||ed;target.scrollIntoView({block:'center',behavior:'smooth'});target.classList.add('fix26BookmarkFlash');setTimeout(()=>target.classList.remove('fix26BookmarkFlash'),900)}catch(_){ }
  };

  window.renderFix26BookmarkPanel=function(kind,id,editorId){
    const host=document.getElementById('fix26BookmarkPanel_'+editorId);if(!host)return;
    const x=bmDoc(kind,id),arr=bmSort(x?.longBookmarks||[]);
    const canUse=!!x;
    host.innerHTML=`<div class="fix26BookmarkPanelHead"><div><div class="fix26BookmarkPanelTitle">🔖 문단 / 장면 북마크</div><div class="meta">본문은 바꾸지 않고 위치만 따로 저장합니다.</div></div><span class="fix26BookmarkCount">${arr.length}</span></div><button type="button" class="fix26BookmarkAdd ${canUse?'primary':''}" ${canUse?'':'disabled'} onpointerdown="fix26CaptureBookmarkCaret('${editorId}')" onclick="fix26AddBookmark('${kind}','${id}','${editorId}')">${canUse?'+ 현재 커서 위치 저장':'문서를 저장하면 북마크를 사용할 수 있습니다'}</button><div class="fix26BookmarkRows">${arr.length?arr.map((b,i)=>`<div class="fix26BookmarkRow"><button type="button" class="fix26BookmarkMain" onclick="fix26JumpEditorBookmark('${kind}','${id}','${b.id}','${editorId}')"><span class="fix26BookmarkIndex">${String(i+1).padStart(2,'0')}</span><span class="fix26BookmarkName">${esc(b.name||'북마크')}</span><span class="fix26BookmarkPos">${(Number(b.offset)||0).toLocaleString()}자</span></button><div class="fix26BookmarkRowActions"><button type="button" onclick="fix26RenameBookmark('${kind}','${id}','${b.id}','${editorId}')">수정</button><button type="button" class="danger" onclick="fix26DeleteBookmark('${kind}','${id}','${b.id}','${editorId}')">삭제</button></div></div>`).join(''):'<div class="fix26BookmarkEmpty">아직 저장한 북마크가 없습니다.</div>'}</div>`;
  };

  function installBookmarkPanel(editorId,kind,id){
    const ed=bmEditor(editorId);if(!ed||document.getElementById('fix26BookmarkPanel_'+editorId))return;
    ['keyup','mouseup','touchend','focus','input'].forEach(ev=>ed.addEventListener(ev,()=>{window._fix26BookmarkCaret[editorId]=textOffsetFromSelection(editorId)}));
    const helper=document.getElementById('longHelper_'+editorId);
    const anchor=helper||ed.closest('.serialEditorWrap,.richWrap')||ed;
    const panel=document.createElement('section');panel.id='fix26BookmarkPanel_'+editorId;panel.className='fix26BookmarkPanel';
    anchor.insertAdjacentElement('afterend',panel);renderFix26BookmarkPanel(kind,id,editorId);
  }

  // 기존 FIX25 래퍼가 모두 실행된 다음, FIX26 패널만 추가한다.
  const baseStory=newStory;
  newStory=async function(x){const obj=typeof x==='string'?decodeObj(x):(x||{});const r=await baseStory(x);setTimeout(()=>installBookmarkPanel('tbody','stories',getDoc('stories',obj.id)?.id||''),90);return r};
  const baseSerial=newSerial;
  newSerial=function(x){const obj=typeof x==='string'?decodeObj(x):(x||{});const r=baseSerial(x);setTimeout(()=>installBookmarkPanel('serialBody','serials',getDoc('serials',obj.id)?.id||''),90);return r};

  function readerBodyWithMarkers(kind,x){
    const raw=kind==='serials'?(x.bodyHtml?sanitizeSerialHtml(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>')):(x.bodyHtml?sanitizeRich(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>'));
    const wrap=document.createElement('div');wrap.innerHTML=raw;
    for(const el of wrap.querySelectorAll('div,p'))if(['* * *','────────','---'].includes((el.textContent||'').trim())){el.classList.add('fix26ReaderDivider');el.textContent='✦  ✦  ✦'}
    const arr=bmSort(x.longBookmarks||[]);
    // 빈 marker는 원문 텍스트 길이를 바꾸지 않으므로 앞에서부터 넣어도 offset 유지.
    for(const b of arr){
      const pos=locateTextPosition(wrap,b.offset);if(!pos)continue;
      try{const r=document.createRange();r.setStart(pos.node,pos.offset);r.collapse(true);const mark=document.createElement('span');mark.className='fix26ReaderBookmarkMarker';mark.dataset.bookmarkId=b.id;mark.setAttribute('aria-hidden','true');r.insertNode(mark)}catch(_){ }
    }
    return wrap.innerHTML;
  }
  window.fix26ReaderJumpBookmark=function(id){
    const mark=document.querySelector(`.fix26ReaderBookmarkMarker[data-bookmark-id="${CSS.escape(id)}"]`);if(!mark)return;
    mark.scrollIntoView({block:'center',behavior:'smooth'});const parent=mark.parentElement||mark;parent.classList.add('fix26BookmarkFlash');setTimeout(()=>parent.classList.remove('fix26BookmarkFlash'),950);
  };
  function readerBookmarkShelf(x){
    const arr=bmSort(x.longBookmarks||[]);if(!arr.length)return '';
    return `<section class="fix26ReaderBookmarks"><div class="fix26ReaderBookmarksHead"><div><b>🔖 북마크</b><div class="meta">저장해 둔 장면으로 바로 이동합니다.</div></div><span>${arr.length}</span></div><div class="fix26ReaderBookmarkChips">${arr.map((b,i)=>`<button type="button" onclick="fix26ReaderJumpBookmark('${b.id}')"><small>${String(i+1).padStart(2,'0')}</small><span>${esc(b.name||'북마크')}</span></button>`).join('')}</div></section>`;
  }

  // FIX26에서 읽기 화면도 북마크와 함께 최종 확정한다.
  window.openLongReader=async function(kind,id){
    const x=getDoc(kind,id);if(!x)return alert('문서를 찾을 수 없습니다.');
    if(!Array.isArray(x.longBookmarks))x.longBookmarks=[];clampBookmarksToText(x);
    const isStory=kind==='stories',title=x.title||'제목 없음',text=String(x.body||'');let media='';
    if(isStory)for(const iid of(x.imageIds||[])){const d=await getFile(iid);if(d)media+=`<img src="${d}" alt="">`}
    const related=isStory&&Array.isArray(x.linkedIds)&&x.linkedIds.length?`<section class="fix26ReaderRelated"><div class="fix26ReaderLabel">관련 문서</div><div class="chips">${linkedChips(x.linkedIds)}</div></section>`:'';
    openModal(`<div class="fix26ReaderShell"><div class="fix26ReaderHero"><div class="fix26ReaderKicker">${isStory?'STORY · LONGFORM':'SERIAL · READING'}</div><h1>${esc(title)}</h1>${!isStory&&x.episode?`<div class="fix26ReaderEpisode">${esc(x.episode)}</div>`:''}<div class="fix26ReaderStats"><span>${text.length.toLocaleString()}자</span><b>·</b><span>${(text.trim()?text.trim().split(/\s+/).length:0).toLocaleString()}단어</span></div></div>${readerBookmarkShelf(x)}${media?`<div class="fix26ReaderMedia">${media}</div>`:''}<div class="fix26ReaderPaper"><article class="fix26ReaderArticle">${readerBodyWithMarkers(kind,x)}</article></div>${related}<div class="fix26ReaderEndMark">◆</div><div class="fix26ReaderFooter"><button type="button" onclick="closeModal()">닫기</button><button type="button" class="primary" onclick="closeModal();setTimeout(()=>${isStory?`newStory(getDoc('stories','${id}'))`:`newSerial(getDoc('serials','${id}'))`},220)">편집</button></div></div>`);
    const card=document.getElementById('modalCard');if(card){card.classList.remove('fix25ReaderV3Card');card.classList.add('fix26ReaderCard');card.scrollTop=0}
  };

  const css=document.createElement('style');css.id='fix26BookmarkStyles';css.textContent=`
    .fix26BookmarkPanel{display:grid;gap:10px;margin-top:12px;padding:14px;border:1px solid color-mix(in srgb,var(--theme) 24%,var(--line));border-radius:16px;background:color-mix(in srgb,var(--theme) 4%,var(--card))}
    .fix26BookmarkPanelHead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.fix26BookmarkPanelTitle{font-weight:850;font-size:14px}.fix26BookmarkCount{min-width:28px;height:28px;padding:0 8px;border-radius:999px;display:grid;place-items:center;background:color-mix(in srgb,var(--theme) 12%,var(--soft));color:var(--theme);font-size:11px;font-weight:850}
    .fix26BookmarkAdd{width:100%;min-height:42px}.fix26BookmarkRows{display:grid;gap:8px}.fix26BookmarkEmpty{text-align:center;color:var(--muted);padding:15px 10px;border:1px dashed var(--line);border-radius:12px;background:var(--card);font-size:12px}
    .fix26BookmarkRow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px;border:1px solid var(--line);border-radius:13px;background:var(--card)}.fix26BookmarkMain{min-width:0;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:9px;align-items:center;text-align:left;background:transparent;border-color:transparent;box-shadow:none;padding:7px}.fix26BookmarkIndex{font-size:10px;font-weight:900;color:var(--theme);letter-spacing:.08em}.fix26BookmarkName{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:780}.fix26BookmarkPos{font-size:10px;color:var(--muted);white-space:nowrap}.fix26BookmarkRowActions{display:flex;gap:6px}.fix26BookmarkRowActions button{padding:7px 9px;font-size:11px}
    .fix26BookmarkDialog{position:fixed;inset:0;z-index:90;background:rgba(20,18,24,.58);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:18px}.fix26BookmarkDialogCard{width:min(430px,100%);padding:20px;border:1px solid var(--line);border-radius:20px;background:var(--card);box-shadow:0 22px 70px rgba(0,0,0,.25);display:grid;gap:12px}.fix26BookmarkDialogIcon{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:color-mix(in srgb,var(--theme) 12%,var(--soft));font-size:19px}.fix26BookmarkDialogCard h3{margin:0;font-size:19px}.fix26BookmarkDialogHelp{color:var(--muted);font-size:12px;line-height:1.6}.fix26BookmarkDialogActions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .fix26BookmarkFlash{animation:fix26BookmarkFlash .95s ease}@keyframes fix26BookmarkFlash{0%,100%{background-color:transparent}35%{background-color:color-mix(in srgb,var(--theme) 18%,transparent)}}
    #modalCard.fix26ReaderCard{padding:0!important;background:var(--bg)!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important}.fix26ReaderShell{width:100%;max-width:820px;margin:0 auto;padding:0 18px 28px;color:var(--ink)}.fix26ReaderHero{text-align:center;padding:50px 18px 42px;border-bottom:1px solid color-mix(in srgb,var(--theme) 28%,var(--line))}.fix26ReaderKicker{font-size:10px;letter-spacing:.25em;font-weight:900;color:var(--theme);margin-bottom:22px}.fix26ReaderHero h1{margin:0 auto;font-size:clamp(34px,7vw,50px);line-height:1.22;letter-spacing:-.05em;max-width:94%;word-break:keep-all}.fix26ReaderEpisode{margin-top:26px;font-size:17px;color:var(--muted);font-weight:700}.fix26ReaderStats{display:flex;justify-content:center;gap:11px;margin-top:26px;font-size:11px;color:var(--muted)}
    .fix26ReaderBookmarks{max-width:720px;margin:22px auto 0;padding:14px 15px;border:1px solid color-mix(in srgb,var(--theme) 24%,var(--line));border-radius:16px;background:color-mix(in srgb,var(--theme) 5%,var(--card))}.fix26ReaderBookmarksHead{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.fix26ReaderBookmarksHead>span{font-size:11px;color:var(--theme);font-weight:850}.fix26ReaderBookmarkChips{display:flex;gap:8px;overflow-x:auto;padding-top:11px;padding-bottom:2px;scrollbar-width:thin}.fix26ReaderBookmarkChips button{flex:0 0 auto;display:flex;gap:7px;align-items:center;max-width:240px}.fix26ReaderBookmarkChips small{color:var(--theme);font-weight:900}.fix26ReaderBookmarkChips span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fix26ReaderMedia{display:grid;gap:14px;margin:26px auto 0;max-width:720px}.fix26ReaderMedia img{width:100%;max-height:72vh;object-fit:contain;border-radius:18px;border:1px solid var(--line);background:var(--card)}.fix26ReaderPaper{max-width:720px;margin:28px auto 0;border:1px solid var(--line);border-radius:22px;background:var(--card);overflow:hidden;box-shadow:0 16px 46px rgba(0,0,0,.06)}.fix26ReaderArticle{padding:46px clamp(24px,6vw,56px) 52px;font-size:16.6px;line-height:2.08;word-break:break-word;overflow-wrap:anywhere}.fix26ReaderArticle p,.fix26ReaderArticle div{margin:0 0 1.6em}.fix26ReaderDivider{text-align:center!important;color:var(--theme);letter-spacing:.48em;font-size:11px;font-weight:900;margin:40px 0!important}.fix26ReaderBookmarkMarker{display:inline-block;width:0;height:0;overflow:visible;vertical-align:baseline}.fix26ReaderBookmarkMarker:before{content:'🔖';position:absolute;transform:translate(-19px,-2px);font-size:11px;opacity:.72}
    .fix26ReaderRelated{max-width:720px;margin:24px auto 0;padding:16px 18px;border:1px solid var(--line);border-radius:16px;background:var(--card)}.fix26ReaderLabel{font-size:11px;font-weight:850;color:var(--muted);margin-bottom:8px}.fix26ReaderEndMark{text-align:center;color:var(--theme);opacity:.55;font-size:10px;margin:32px auto 20px}.fix26ReaderFooter{max-width:720px;margin:0 auto;padding:21px 0 6px;border-top:1px solid var(--line);display:grid;grid-template-columns:1fr 1fr;gap:10px}.fix26ReaderFooter button{min-height:50px}
    @media(max-width:680px){.fix26BookmarkRow{grid-template-columns:1fr}.fix26BookmarkRowActions{display:grid;grid-template-columns:1fr 1fr}.fix26BookmarkRowActions button{width:100%}.fix26ReaderShell{padding:0 12px 22px}.fix26ReaderHero{padding:40px 12px 34px}.fix26ReaderHero h1{font-size:34px;max-width:100%}.fix26ReaderArticle{padding:34px 21px 40px;font-size:15.8px;line-height:2.05}.fix26ReaderPaper{border-radius:18px}.fix26ReaderBookmarks{margin-top:18px}}
  `;document.head.appendChild(css);
})();
