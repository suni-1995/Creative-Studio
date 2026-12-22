
// ===== fix25 final stabilization: reader / bookmark removal / compact story image picker =====
(function(){
  // 북마크 기능은 이번 버전에서 사용하지 않는다. 기존 데이터는 손대지 않고 UI만 완전히 제거한다.
  function removeBookmarkUi(){
    document.querySelectorAll('.fix25BookmarkBtn,#fix25BookmarkPanel,#fix25BookmarkDialog,.fix25ReaderBookmarks,.fix25FinalReaderBookmarks').forEach(el=>el.remove());
    document.querySelectorAll('.longWritingHelperBar.fix25LongHelperFour').forEach(el=>el.classList.remove('fix25LongHelperFour'));
  }
  const _newStoryNoBookmark=newStory;
  newStory=async function(x){const r=await _newStoryNoBookmark(x);setTimeout(removeBookmarkUi,30);return r};
  const _newSerialNoBookmark=newSerial;
  newSerial=function(x){const r=_newSerialNoBookmark(x);setTimeout(removeBookmarkUi,30);return r};

  // 읽기 전용은 일반 상세보기와 분리된 단순 독서 레이아웃으로 확정한다.
  window.openLongReader=async function(kind,id){
    const x=getDoc(kind,id);if(!x)return alert('문서를 찾을 수 없습니다.');
    const isStory=kind==='stories',title=x.title||'제목 없음';let media='';
    if(isStory){for(const iid of(x.imageIds||[])){const d=await getFile(iid);if(d)media+=`<img class="longReaderImage" src="${d}" alt="">`}}
    const related=isStory&&Array.isArray(x.linkedIds)&&x.linkedIds.length?`<section class="fix25FinalReaderRelated"><div class="fix25FinalReaderSectionLabel">RELATED</div><div class="chips">${linkedChips(x.linkedIds)}</div></section>`:'';
    const text=String(x.body||''),chars=text.length.toLocaleString(),words=(text.trim()?text.trim().split(/\s+/).length:0).toLocaleString();
    const raw=kind==='serials'?(x.bodyHtml?sanitizeSerialHtml(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>')):(x.bodyHtml?sanitizeRich(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>'));
    const t=document.createElement('template');t.innerHTML=raw;
    for(const el of t.content.querySelectorAll('div,p')){
      if(['* * *','────────','---'].includes((el.textContent||'').trim())){el.classList.add('fix25FinalSceneDivider');el.textContent='✦  ✦  ✦'}
    }
    openModal(`<div class="fix25FinalReader fix25FinalReaderStable"><header class="fix25FinalReaderHero"><div class="fix25FinalReaderEyebrow">${isStory?'STORY / LONGFORM':'SERIAL'} · READING MODE</div><h1>${esc(title)}</h1>${!isStory&&x.episode?`<div class="fix25FinalReaderEpisode">${esc(x.episode)}</div>`:''}<div class="fix25FinalReaderMeta"><span>${chars}자</span><i></i><span>${words}단어</span></div></header>${media?`<div class="fix25FinalReaderMedia">${media}</div>`:''}<main class="fix25FinalReaderPaper"><article class="fix25FinalReaderArticle">${t.innerHTML}</article></main>${related}<footer class="fix25FinalReaderFooter"><button type="button" onclick="closeModal()">닫기</button><button type="button" class="primary" onclick="closeModal();setTimeout(()=>${isStory?`newStory(getDoc('stories','${id}'))`:`newSerial(getDoc('serials','${id}'))`},220)">편집</button></footer></div>`);
    const card=document.getElementById('modalCard');if(card){card.classList.add('fix25ReaderModalCard','fix25ReaderStableCard');card.scrollTop=0}
  };

  const style=document.createElement('style');style.textContent=`
    /* 북마크 제거 */
    .fix25BookmarkBtn,#fix25BookmarkPanel,#fix25BookmarkDialog,.fix25ReaderBookmarks,.fix25FinalReaderBookmarks{display:none!important}

    /* 전역 header의 sticky 규칙이 독서 화면에 적용되지 않도록 완전 분리 */
    #modalCard.fix25ReaderStableCard{overflow-y:auto!important;overflow-x:hidden!important;padding:20px!important;background:var(--card)!important}
    #modalCard .fix25FinalReaderStable{position:relative!important;overflow:visible!important;background:var(--card)!important}
    #modalCard .fix25FinalReaderStable .fix25FinalReaderHero{position:static!important;top:auto!important;z-index:auto!important;background:transparent!important;border:0!important;border-bottom:1px solid color-mix(in srgb,var(--theme) 28%,var(--line))!important;color:var(--ink)!important;box-shadow:none!important}
    #modalCard .fix25FinalReaderStable .fix25FinalReaderHero:before{display:none!important;content:none!important}
    #modalCard .fix25FinalReaderStable .fix25FinalReaderPaper{position:relative!important;z-index:1!important;background:var(--card)!important}
    #modalCard .fix25FinalReaderStable .fix25FinalReaderArticle{position:relative!important;z-index:1!important;background:var(--card)!important}
    #modalCard .fix25FinalReaderStable .fix25FinalReaderFooter{position:static!important;inset:auto!important;z-index:auto!important;background:transparent!important;margin-top:28px!important}

    /* 썰/장문 이미지 삽입 선택 영역을 작고 명확하게 */
    #modalCard .imagePick{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important;max-height:300px!important;padding:2px!important}
    #modalCard .imagePick label{display:grid!important;grid-template-rows:92px auto!important;gap:7px!important;padding:8px!important;min-width:0!important;border-radius:13px!important;overflow:hidden!important}
    #modalCard .imagePick label>img{width:100%!important;height:92px!important;min-height:0!important;object-fit:cover!important;border-radius:9px!important;margin:0!important}
    #modalCard .imagePick label>div{display:flex!important;align-items:center!important;gap:7px!important;min-width:0!important;min-height:28px!important;font-size:12px!important;line-height:1.35!important;overflow:hidden!important}
    #modalCard .imagePick input[type=checkbox]{appearance:auto!important;-webkit-appearance:checkbox!important;width:18px!important;height:18px!important;min-width:18px!important;max-width:18px!important;margin:0!important;padding:0!important;box-shadow:none!important;flex:0 0 18px!important}
    @media(max-width:420px){#modalCard .imagePick{grid-template-columns:repeat(2,minmax(0,1fr))!important}#modalCard .imagePick label{grid-template-rows:82px auto!important}#modalCard .imagePick label>img{height:82px!important}}
  `;document.head.appendChild(style);
  removeBookmarkUi();
})();
