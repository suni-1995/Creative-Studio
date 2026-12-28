
// ===== v2.4.6: 장문·연재본 상세 창 하단 버튼 정리 =====
// 읽기모드는 폴더/파일 카드의 [읽기모드]에서 열므로 상세 창에서는 [읽기]를 빼고,
// [복사]·[복제]도 빼고 정확히 4개(PDF / 수정 · TXT / 닫기)만 2행 2열로 둔다. [수정]은 강조색 유지.
(function(){
  function makeCloseButton(){
    const b=document.createElement('button');
    b.type='button';b.textContent='닫기';
    b.onclick=function(){try{window.closeModal()}catch(_){}};
    return b;
  }
  function applyQuadFooter(kind,id){
    if(kind!=='stories'&&kind!=='serials')return;
    const card=document.getElementById('modalCard');
    if(!card||card.classList.contains('hidden')||card.classList.contains('fix26P2ReaderCard'))return;
    const foot=card.querySelector('.detailFooter');
    if(!foot)return;
    const alreadyQuad=foot.classList.contains('longDetailQuadActions')&&foot.querySelectorAll(':scope>button').length===4;
    // v2.4.7: 2×2 버튼은 이미 되어 있어도 #modalCard 직속 자식(.stack 밖)이 아니라면
    // 아래 승격(card.appendChild(foot))을 반드시 실행해야 sticky CSS가 매칭된다.
    if(alreadyQuad&&foot.parentElement===card)return;
    if(!alreadyQuad){
      const btns=[...foot.querySelectorAll(':scope>button')];
      const pick=label=>btns.find(b=>String(b.textContent||'').trim()===label);
      const pdf=pick('PDF'),txt=pick('TXT'),edit=pick('수정');
      if(!pdf||!txt||!edit)return; // 예상 밖 구조면 기존 버튼을 그대로 둔다.
      const close=pick('닫기')||makeCloseButton();
      for(const b of new Set([pdf,edit,txt,close])){
        b.removeAttribute('style');
        b.setAttribute('type','button');
      }
      edit.classList.add('primary');
      foot.className='detailFooter longDetailQuadActions';
      foot.removeAttribute('style');
      foot.replaceChildren(pdf,edit,txt,close);
    }
    // 스크롤 컨테이너 #modalCard 직속 자식으로 승격해야 #modalCard>.detailFooter.longDetailQuadActions{position:sticky;bottom:0}가 적용된다.
    if(foot.parentElement!==card)card.appendChild(foot);
    const top=card.querySelector('.modalBottomScrollTop');
    if(top)card.appendChild(top);
  }
  function schedule(kind,id){
    if(kind!=='stories'&&kind!=='serials')return;
    const run=()=>{try{applyQuadFooter(kind,id)}catch(_){}};
    // 156 미리보기 스티키 푸터 스크립트(setTimeout 90ms)가 다시 구성한 뒤에도 최종 모양을 유지한다.
    [0,60,140,240].forEach(ms=>setTimeout(run,ms));
  }
  const prevViewDoc=window.viewDoc;
  window.viewDoc=async function(kind,id){
    const result=await prevViewDoc.apply(this,arguments);
    if(kind==='stories')schedule(kind,id);
    return result;
  };
  const prevViewSerial=window.viewSerial;
  window.viewSerial=function(id){
    const result=prevViewSerial.apply(this,arguments);
    schedule('serials',id);
    return result;
  };
})();
