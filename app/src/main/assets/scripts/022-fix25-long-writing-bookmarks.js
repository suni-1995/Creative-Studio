
// ===== fix25 long writing polish + bookmarks =====
(function(){
  function fix25LongFooter(kind){
    const foot=document.getElementById('modalCard')?.querySelector('.detailFooter');
    if(!foot)return;
    const read=foot.querySelector('.longReadBtn');
    if(!read)return;
    foot.classList.add('fix25LongReadLayout');
    if(kind==='serials')foot.classList.add('fix25SerialReadLayout');
    read.textContent='읽기';
  }

  const _viewDocFix25Long=viewDoc;
  viewDoc=async function(kind,id){
    const r=await _viewDocFix25Long(kind,id);
    if(kind==='stories')setTimeout(()=>fix25LongFooter('stories'),20);
    return r;
  };
  const _viewSerialFix25Long=viewSerial;
  viewSerial=function(id){
    const r=_viewSerialFix25Long(id);
    setTimeout(()=>fix25LongFooter('serials'),20);
    return r;
  };

  function fix25BookmarkStore(kind,id){
    const x=getDoc(kind,id);if(!x)return null;
    if(!Array.isArray(x.longBookmarks))x.longBookmarks=[];
    return x;
  }
  function fix25CaretOffset(editorId){
    const ed=document.getElementById(editorId),sel=window.getSelection();
    if(!ed||!sel||!sel.rangeCount)return (ed?.innerText||'').length;
    const r=sel.getRangeAt(0);
    if(!ed.contains(r.startContainer))return (ed.innerText||'').length;
    try{
      const pre=document.createRange();pre.selectNodeContents(ed);pre.setEnd(r.startContainer,r.startOffset);
      return pre.toString().length;
    }catch(_){return (ed.innerText||'').length}
  }
  function fix25ScrollTextOffset(root,offset,select=false){
    if(!root)return;
    const map=longTextMap(root);offset=Math.max(0,Math.min(Number(offset)||0,map.text.length));
    const r=longRangeAt(root,offset,Math.min(offset+1,map.text.length));
    if(!r)return;
    const node=r.startContainer?.parentElement||r.startContainer?.parentNode;
    node?.scrollIntoView?.({block:'center',behavior:'smooth'});
    if(select){const sel=window.getSelection();try{sel.removeAllRanges();sel.addRange(r)}catch(_){}}
  }
  window.fix25AddLongBookmark=function(kind,id,editorId){
    const x=fix25BookmarkStore(kind,id);if(!x)return alert('문서를 먼저 저장해 주세요.');
    const name=prompt('북마크 이름을 입력해 주세요.','새 북마크');if(name===null)return;
    const label=String(name||'').trim()||'북마크';
    x.longBookmarks.push({id:uid(),name:label,offset:fix25CaretOffset(editorId),created:Date.now()});
    x.updated=Date.now();persist();fix25OpenLongBookmarks(kind,id,editorId);
  };
  window.fix25DeleteLongBookmark=function(kind,id,bid,editorId){
    const x=fix25BookmarkStore(kind,id);if(!x)return;
    if(!confirm('이 북마크를 삭제할까요?'))return;
    x.longBookmarks=x.longBookmarks.filter(b=>b.id!==bid);persist();fix25OpenLongBookmarks(kind,id,editorId);
  };
  window.fix25RenameLongBookmark=function(kind,id,bid,editorId){
    const x=fix25BookmarkStore(kind,id),b=x?.longBookmarks.find(z=>z.id===bid);if(!b)return;
    const name=prompt('북마크 이름을 수정해 주세요.',b.name||'');if(name===null)return;
    b.name=String(name||'').trim()||'북마크';persist();fix25OpenLongBookmarks(kind,id,editorId);
  };
  window.fix25JumpLongBookmark=function(kind,id,bid,editorId){
    const x=fix25BookmarkStore(kind,id),b=x?.longBookmarks.find(z=>z.id===bid);if(!b)return;
    document.getElementById('fix25BookmarkPanel')?.remove();
    const ed=document.getElementById(editorId);if(ed){ed.focus({preventScroll:true});fix25ScrollTextOffset(ed,b.offset,true)}
  };
  window.fix25OpenLongBookmarks=function(kind,id,editorId){
    const x=fix25BookmarkStore(kind,id);if(!x)return alert('문서를 먼저 저장해 주세요.');
    document.getElementById('fix25BookmarkPanel')?.remove();
    const helper=document.getElementById('longHelper_'+editorId);if(!helper)return;
    const arr=[...(x.longBookmarks||[])].sort((a,b)=>(a.offset||0)-(b.offset||0));
    const box=document.createElement('div');box.id='fix25BookmarkPanel';box.className='fix25BookmarkPanel';
    const rows=arr.length?arr.map(b=>'<div class="fix25BookmarkRow"><button class="fix25BookmarkJump" type="button" onclick="fix25JumpLongBookmark(\''+kind+'\',\''+id+'\',\''+b.id+'\',\''+editorId+'\')"><b>'+esc(b.name||'북마크')+'</b><span class="meta">본문 '+(Number(b.offset)||0).toLocaleString()+'자 위치</span></button><button type="button" onclick="fix25RenameLongBookmark(\''+kind+'\',\''+id+'\',\''+b.id+'\',\''+editorId+'\')">수정</button><button class="danger" type="button" onclick="fix25DeleteLongBookmark(\''+kind+'\',\''+id+'\',\''+b.id+'\',\''+editorId+'\')">삭제</button></div>').join(''):'<div class="empty fix25BookmarkEmpty">저장된 북마크가 없습니다.</div>';
    box.innerHTML='<div class="fix25BookmarkHead"><div><b>문단 / 장면 북마크</b><div class="meta">현재 커서 위치를 저장하고 나중에 바로 이동할 수 있습니다.</div></div><button type="button" onclick="document.getElementById(\'fix25BookmarkPanel\')?.remove()">닫기</button></div><button class="primary" type="button" onclick="fix25AddLongBookmark(\''+kind+'\',\''+id+'\',\''+editorId+'\')">+ 현재 위치 북마크</button><div class="fix25BookmarkList">'+rows+'</div>';
    helper.insertAdjacentElement('afterend',box);
  };
  function fix25InstallBookmarkButton(editorId,kind,id){
    const helper=document.getElementById('longHelper_'+editorId);if(!helper||helper.querySelector('.fix25BookmarkBtn'))return;
    const btn=document.createElement('button');btn.type='button';btn.className='fix25BookmarkBtn';btn.textContent='북마크';
    if(id)btn.onclick=()=>fix25OpenLongBookmarks(kind,id,editorId);else{btn.disabled=true;btn.title='문서를 한 번 저장한 뒤 사용할 수 있습니다.'}
    helper.appendChild(btn);helper.classList.add('fix25LongHelperFour');
  }
  const _newStoryFix25Bookmark=newStory;
  newStory=async function(x){
    const obj=typeof x==='string'?decodeObj(x):(x||{}),r=await _newStoryFix25Bookmark(x);
    setTimeout(()=>fix25InstallBookmarkButton('tbody','stories',obj.id||''),20);return r;
  };
  const _newSerialFix25Bookmark=newSerial;
  newSerial=function(x){
    const obj=typeof x==='string'?decodeObj(x):(x||{}),r=_newSerialFix25Bookmark(x);
    setTimeout(()=>fix25InstallBookmarkButton('serialBody','serials',obj.id||''),20);return r;
  };
  window.fix25ReaderJumpBookmark=function(offset){
    const body=document.querySelector('#modalCard .fix25ReaderArticle');fix25ScrollTextOffset(body,offset,false);
  };

  function fix25ReaderBookmarkHtml(x){
    const arr=[...(x.longBookmarks||[])].sort((a,b)=>(a.offset||0)-(b.offset||0));
    if(!arr.length)return'';
    const rows=arr.map(b=>'<button type="button" onclick="fix25ReaderJumpBookmark('+(Number(b.offset)||0)+')">'+esc(b.name||'북마크')+'</button>').join('');
    return '<details class="fix25ReaderBookmarks"><summary>북마크 <span>'+arr.length+'</span></summary><div class="fix25ReaderBookmarkList">'+rows+'</div></details>';
  }
  openLongReader=async function(kind,id){
    const x=getDoc(kind,id);if(!x)return alert('문서를 찾을 수 없습니다.');
    const isStory=kind==='stories',title=x.title||'제목 없음';let media='';
    if(isStory){for(const iid of(x.imageIds||[])){const d=await getFile(iid);if(d)media+=`<img class="longReaderImage" src="${d}" alt="">`}}
    const links=isStory&&Array.isArray(x.linkedIds)&&x.linkedIds.length?`<section class="fix25ReaderRelated"><div class="fix25ReaderSectionTitle">관련 문서</div><div class="chips">${linkedChips(x.linkedIds)}</div></section>`:'';
    const text=String(x.body||'');const chars=text.length.toLocaleString();const words=(text.trim()?text.trim().split(/\s+/).length:0).toLocaleString();
    openModal(`<div class="longReader fix25Reader"><header class="fix25ReaderHero"><div class="fix25ReaderEyebrow">${isStory?'썰 / 장문':'연재분'} · READING</div><h1>${esc(title)}</h1>${!isStory&&x.episode?`<div class="fix25ReaderEpisode">${esc(x.episode)}</div>`:''}<div class="fix25ReaderStats"><span>${chars}자</span><span>${words}단어</span></div></header>${fix25ReaderBookmarkHtml(x)}${media?`<div class="longReaderMedia fix25ReaderMedia">${media}</div>`:''}<main class="fix25ReaderPaper"><article class="longReaderBody fix25ReaderArticle">${longReaderBody(kind,x)}</article></main>${links}<div class="longReaderFooter fix25ReaderFooter"><button onclick="closeModal()">닫기</button><button class="primary" onclick="closeModal();setTimeout(()=>${isStory?`newStory(getDoc('stories','${id}'))`:`newSerial(getDoc('serials','${id}'))`},220)">편집</button></div></div>`);
  };

  const style=document.createElement('style');style.textContent=`
    /* 상세 화면: 읽기를 한 줄 전체 폭으로, 나머지는 3열 */
    #modalCard .detailFooter.fix25LongReadLayout{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:8px!important}
    #modalCard .detailFooter.fix25LongReadLayout .longReadBtn{grid-column:1/-1!important;width:100%!important;min-height:48px!important;font-size:14px!important;background:color-mix(in srgb,var(--theme) 16%,var(--card))!important;border-color:color-mix(in srgb,var(--theme) 28%,var(--line))!important;color:var(--ink)!important}
    #modalCard .detailFooter.fix25LongReadLayout>button{width:100%;min-width:0}
    #modalCard .detailFooter.fix25SerialReadLayout .primary:last-child{grid-column:1/-1!important}

    /* 장문 편집기는 내용이 늘어나도 화면 전체를 밀어내지 않고 내부 스크롤 */
    #modalCard #tbody.storyLongEditor,#modalCard .richWrap #tbody.storyLongEditor{height:min(40vh,420px)!important;min-height:280px!important;max-height:420px!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important;touch-action:pan-y!important;-webkit-overflow-scrolling:touch!important}
    #modalCard #serialBody.serialEditor{height:min(40vh,420px)!important;min-height:280px!important;max-height:420px!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important;-webkit-overflow-scrolling:touch!important}

    /* 북마크 */
    .longWritingHelperBar.fix25LongHelperFour{grid-template-columns:repeat(4,minmax(0,1fr))}
    .fix25BookmarkPanel{display:grid;gap:10px;border:1px solid var(--line);border-radius:15px;padding:12px;background:color-mix(in srgb,var(--card) 96%,var(--soft));margin-top:10px}
    .fix25BookmarkHead{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.fix25BookmarkHead>div{min-width:0}.fix25BookmarkList{display:grid;gap:8px;max-height:260px;overflow:auto}.fix25BookmarkRow{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:6px;align-items:stretch}.fix25BookmarkJump{text-align:left;display:grid;gap:2px;min-width:0}.fix25BookmarkJump b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fix25BookmarkEmpty{padding:22px 12px}

    /* 읽기 전용: 편집 미리보기와 다른 독서용 레이아웃 */
    .fix25Reader{max-width:800px;padding:0 2px 12px}.fix25ReaderHero{text-align:center;padding:28px 18px 25px;border:1px solid color-mix(in srgb,var(--theme) 18%,var(--line));border-radius:20px;background:linear-gradient(160deg,color-mix(in srgb,var(--theme) 10%,var(--card)),var(--card) 62%);box-shadow:0 12px 35px rgba(0,0,0,.08)}
    .fix25ReaderEyebrow{font-size:11px;letter-spacing:.16em;font-weight:800;color:var(--theme);text-transform:uppercase}.fix25ReaderHero h1{font-size:clamp(24px,5vw,34px);line-height:1.28;margin:12px auto 8px;max-width:90%;letter-spacing:-.035em}.fix25ReaderEpisode{color:var(--muted);font-size:14px;margin-top:4px}.fix25ReaderStats{display:flex;justify-content:center;gap:8px;margin-top:14px}.fix25ReaderStats span{font-size:11px;color:var(--muted);padding:5px 9px;border:1px solid var(--line);border-radius:999px;background:color-mix(in srgb,var(--card) 88%,transparent)}
    .fix25ReaderPaper{margin-top:16px;border:1px solid var(--line);border-radius:20px;background:color-mix(in srgb,var(--card) 98%,var(--soft));box-shadow:0 10px 28px rgba(0,0,0,.055);overflow:hidden}.fix25ReaderArticle{font-size:16px!important;line-height:2.05!important;padding:30px clamp(18px,5vw,42px)!important;margin:0!important;letter-spacing:-.006em}.fix25ReaderArticle p,.fix25ReaderArticle div{margin:0 0 1.25em}.fix25ReaderArticle p:last-child,.fix25ReaderArticle div:last-child{margin-bottom:0}
    .fix25ReaderBookmarks{margin-top:14px;border:1px solid var(--line);border-radius:14px;background:var(--card);overflow:hidden}.fix25ReaderBookmarks summary{padding:12px 14px;cursor:pointer;font-weight:800;display:flex;justify-content:space-between}.fix25ReaderBookmarkList{display:flex;gap:7px;flex-wrap:wrap;padding:0 12px 12px}.fix25ReaderBookmarkList button{font-size:12px}.fix25ReaderMedia{margin:16px 0 0}.fix25ReaderMedia img{box-shadow:0 8px 25px rgba(0,0,0,.08)}.fix25ReaderRelated{margin-top:16px;border:1px solid var(--line);border-radius:16px;padding:14px;background:var(--card)}.fix25ReaderSectionTitle{font-size:12px;font-weight:800;color:var(--muted);margin-bottom:6px}.fix25ReaderFooter{margin-top:16px}
    @media(max-width:680px){
      #modalCard #tbody.storyLongEditor,#modalCard .richWrap #tbody.storyLongEditor,#modalCard #serialBody.serialEditor{height:36vh!important;min-height:250px!important;max-height:360px!important}
      .longWritingHelperBar.fix25LongHelperFour{grid-template-columns:repeat(2,minmax(0,1fr))!important}
      .fix25BookmarkRow{grid-template-columns:minmax(0,1fr) auto}.fix25BookmarkRow .danger{grid-column:2}.fix25ReaderHero{padding:23px 14px 21px}.fix25ReaderArticle{font-size:15.5px!important;line-height:2!important;padding:24px 17px!important}
    }
  `;document.head.appendChild(style);
})();
