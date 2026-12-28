
// ===== fix25 ABSOLUTE FINAL: reader v3 + bookmark UI off =====
(function(){
  function removeAllBookmarkUi(){
    document.querySelectorAll('.fix25BookmarkBtn,#fix25BookmarkPanel,#fix25BookmarkDialog,.fix25ReaderBookmarks,.fix25FinalReaderBookmarks').forEach(el=>el.remove());
    document.querySelectorAll('.longWritingHelperBar.fix25LongHelperFour').forEach(el=>el.classList.remove('fix25LongHelperFour'));
  }

  // 모든 모달을 열 때 이전 독서화면 전용 클래스를 정리해 다른 편집창에 남지 않게 한다.
  const __fix25ReaderV3OpenModal=openModal;
  openModal=function(h){
    const card=document.getElementById('modalCard');
    if(card)card.classList.remove('fix25ReaderModalCard','fix25ReaderStableCard','fix25ReaderV3Card');
    const r=__fix25ReaderV3OpenModal(h);
    setTimeout(removeAllBookmarkUi,0);
    return r;
  };

  // 편집창에서도 북마크 UI는 최종 비활성화.
  const __fix25ReaderV3Story=newStory;
  newStory=async function(x){const r=await __fix25ReaderV3Story(x);setTimeout(removeAllBookmarkUi,20);return r};
  const __fix25ReaderV3Serial=newSerial;
  newSerial=function(x){const r=__fix25ReaderV3Serial(x);setTimeout(removeAllBookmarkUi,20);return r};

  function buildReaderBody(kind,x){
    const raw=kind==='serials'
      ?(x.bodyHtml?sanitizeSerialHtml(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>'))
      :(x.bodyHtml?sanitizeRich(x.bodyHtml):esc(x.body||'').replace(/\n/g,'<br>'));
    const t=document.createElement('template');t.innerHTML=raw;
    for(const el of t.content.querySelectorAll('div,p')){
      if(['* * *','────────','---'].includes((el.textContent||'').trim())){
        el.classList.add('fix25ReaderV3Divider');
        el.textContent='✦  ✦  ✦';
      }
    }
    return t.innerHTML;
  }

  window.openLongReader=async function(kind,id){
    const x=getDoc(kind,id);if(!x)return alert('문서를 찾을 수 없습니다.');
    const isStory=kind==='stories';
    const title=x.title||'제목 없음';
    let media='';
    if(isStory){
      for(const iid of(x.imageIds||[])){
        const d=await getFile(iid);
        if(d)media+=`<img src="${d}" alt="">`;
      }
    }
    const related=isStory&&Array.isArray(x.linkedIds)&&x.linkedIds.length
      ?`<section class="fix25ReaderV3Related"><div class="fix25ReaderV3Label">관련 문서</div><div class="chips">${linkedChips(x.linkedIds)}</div></section>`:'';
    const text=String(x.body||'');
    const chars=text.length.toLocaleString();
    const words=(text.trim()?text.trim().split(/\s+/).length:0).toLocaleString();
    const episode=!isStory&&x.episode?`<div class="fix25ReaderV3Episode">${esc(x.episode)}</div>`:'';

    openModal(`<div class="fix25ReaderV3Shell">
      <div class="fix25ReaderV3Hero">
        <div class="fix25ReaderV3Kicker">${isStory?'STORY · LONGFORM':'SERIAL · READING'}</div>
        <h1>${esc(title)}</h1>
        ${episode}
        <div class="fix25ReaderV3Stats"><span>${chars}자</span><b>·</b><span>${words}단어</span></div>
      </div>
      ${media?`<div class="fix25ReaderV3Media">${media}</div>`:''}
      <div class="fix25ReaderV3Paper"><article class="fix25ReaderV3Article">${buildReaderBody(kind,x)}</article></div>
      ${related}
      <div class="fix25ReaderV3EndMark">◆</div>
      <div class="fix25ReaderV3Footer">
        <button type="button" onclick="closeModal()">닫기</button>
        <button type="button" class="primary" onclick="closeModal();setTimeout(()=>${isStory?`newStory(getDoc('stories','${id}'))`:`newSerial(getDoc('serials','${id}'))`},220)">편집</button>
      </div>
    </div>`);

    const card=document.getElementById('modalCard');
    if(card){
      card.classList.add('fix25ReaderV3Card');
      card.scrollTop=0;
    }
    removeAllBookmarkUi();
  };

  const style=document.createElement('style');
  style.id='fix25ReaderV3Styles';
  style.textContent=`
    /* 북마크는 최종적으로 사용하지 않는다. */
    .fix25BookmarkBtn,#fix25BookmarkPanel,#fix25BookmarkDialog,.fix25ReaderBookmarks,.fix25FinalReaderBookmarks{display:none!important}

    /* 독서 화면은 앱 전역 header 규칙과 무관한 div 구조만 사용한다. */
    #modalCard.fix25ReaderV3Card{padding:0!important;background:var(--bg)!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important}
    #modalCard.fix25ReaderV3Card>.modalTopButton{display:none!important}
    .fix25ReaderV3Shell{width:100%;max-width:820px;margin:0 auto;padding:0 18px 28px;position:relative;background:var(--bg);color:var(--ink)}
    .fix25ReaderV3Hero{position:relative!important;display:block!important;text-align:center!important;margin:0!important;padding:52px 18px 44px!important;background:transparent!important;border:0!important;border-bottom:1px solid color-mix(in srgb,var(--theme) 32%,var(--line))!important;box-shadow:none!important;color:var(--ink)!important;z-index:1!important}
    .fix25ReaderV3Hero:before,.fix25ReaderV3Hero:after{display:none!important;content:none!important}
    .fix25ReaderV3Kicker{font-size:10px;letter-spacing:.26em;font-weight:850;color:var(--theme);text-transform:uppercase;margin-bottom:24px}
    .fix25ReaderV3Hero h1{margin:0 auto!important;padding:0!important;max-width:95%;font-size:clamp(34px,7vw,50px)!important;line-height:1.22!important;letter-spacing:-.05em!important;font-weight:850!important;word-break:keep-all!important;color:var(--ink)!important}
    .fix25ReaderV3Episode{margin-top:28px;font-size:17px;line-height:1.6;color:var(--muted);font-weight:680;letter-spacing:.015em}
    .fix25ReaderV3Stats{display:flex;justify-content:center;align-items:center;gap:12px;margin-top:28px;font-size:11px;color:var(--muted)}
    .fix25ReaderV3Stats b{font-weight:400;opacity:.55}
    .fix25ReaderV3Media{display:grid;gap:14px;margin:28px auto 0;max-width:720px}
    .fix25ReaderV3Media img{display:block;width:100%;max-height:72vh;object-fit:contain;border:1px solid var(--line);border-radius:18px;background:var(--card);box-shadow:0 10px 34px rgba(0,0,0,.08)}
    .fix25ReaderV3Paper{position:relative!important;z-index:1!important;max-width:720px;margin:30px auto 0;background:var(--card)!important;border:1px solid var(--line);border-radius:22px;overflow:hidden;box-shadow:0 16px 46px rgba(0,0,0,.065)}
    .fix25ReaderV3Article{position:relative!important;z-index:1!important;padding:48px clamp(24px,6vw,58px) 54px!important;background:var(--card)!important;color:var(--ink)!important;font-size:16.8px!important;line-height:2.12!important;letter-spacing:-.005em!important;word-break:break-word!important;overflow-wrap:anywhere!important}
    .fix25ReaderV3Article p,.fix25ReaderV3Article div{margin:0 0 1.65em!important;padding:0!important;position:static!important;background:transparent!important}
    .fix25ReaderV3Article p:last-child,.fix25ReaderV3Article div:last-child{margin-bottom:0!important}
    .fix25ReaderV3Divider{text-align:center!important;color:var(--theme)!important;letter-spacing:.5em!important;font-size:11px!important;font-weight:850!important;margin:42px 0!important}
    .fix25ReaderV3Related{max-width:720px;margin:24px auto 0;padding:16px 18px;border:1px solid var(--line);border-radius:16px;background:var(--card)}
    .fix25ReaderV3Label{font-size:11px;font-weight:800;color:var(--muted);margin-bottom:8px}
    .fix25ReaderV3EndMark{text-align:center;color:var(--theme);opacity:.55;font-size:10px;margin:34px auto 22px}
    .fix25ReaderV3Footer{position:static!important;inset:auto!important;z-index:1!important;max-width:720px;margin:0 auto!important;padding:22px 0 6px!important;display:grid!important;grid-template-columns:1fr 1fr!important;gap:10px!important;background:transparent!important;border-top:1px solid var(--line)!important;box-shadow:none!important}
    .fix25ReaderV3Footer button{width:100%!important;min-height:50px!important;margin:0!important}
    @media(max-width:680px){
      .fix25ReaderV3Shell{padding:0 12px 22px}
      .fix25ReaderV3Hero{padding:42px 12px 36px!important}
      .fix25ReaderV3Kicker{margin-bottom:20px}
      .fix25ReaderV3Hero h1{font-size:34px!important;line-height:1.25!important;max-width:100%}
      .fix25ReaderV3Episode{margin-top:24px;font-size:16px}
      .fix25ReaderV3Stats{margin-top:24px}
      .fix25ReaderV3Paper{margin-top:24px;border-radius:18px}
      .fix25ReaderV3Article{padding:36px 22px 42px!important;font-size:16px!important;line-height:2.08!important}
      .fix25ReaderV3Footer{padding-top:18px!important}
    }
  `;
  document.head.appendChild(style);
  removeAllBookmarkUi();
})();
