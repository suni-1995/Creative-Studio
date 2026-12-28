/* ===== v3.6.6 (330 script): ① 앱 전체 6버튼 상세 푸터 배열 통일 =====
   - 목표 배열: 1줄 `PDF / 복제 / 수정(강조)` · 2줄 `TXT / 복사 / 닫기`
   - 대상: 상세 모달(#modalCard)의 .detailFooter 중 6버튼 형식(PDF·TXT·수정·닫기 포함, 버튼 6개 이상)
     · 설정 · 캐릭터(이미 325에서 새 배열) · 관계도(조직도) · 타임라인(사건 추가 자리는 2줄 가운데 유지, 기능 보존)
     · 뒤로가기 보조 버튼(← … 돌아가기)은 닫기 뒤에 그대로 보존
   - 4버튼 2×2 형식(장문·연재본 상세 — v2.4.6 설계)과 문장 보관함(복사/삭제/닫기/수정)은 건드리지 않는다.
   - 버튼 요소는 새로 만들지 않고 DOM 순서만 바꾼다(클릭 핸들러·권한·기능 100% 보존). */
(function(){
  'use strict';
  if(window.csV366DetailFooterOrder) return;
  window.csV366DetailFooterOrder = true;

  var RANK = { 'PDF':10, '복제':20, '수정':30, 'TXT':40, '복사':50, '사건 추가':60, '닫기':90 };
  var SIX_LABELS = ['PDF','복제','수정','TXT','복사','닫기'];

  function labelOf(btn){ return String(btn.textContent || '').replace(/\s+/g, ' ').trim(); }

  function rankOf(btn, idx){
    var label = labelOf(btn);
    if(Object.prototype.hasOwnProperty.call(RANK, label)) return RANK[label];
    if(btn.classList && (btn.classList.contains('csRelReturnBtn') || btn.classList.contains('orgProfileReturnBtn'))) return 1000 + idx;
    if(/돌아가기/.test(label) || /^←/.test(label)) return 1000 + idx;
    return 500 + idx;
  }

  function fixDetailFooter(foot){
    if(!foot || foot.nodeType !== 1 || !foot.classList || !foot.classList.contains('detailFooter')) return false;
    var btns = [];
    for(var i = 0; i < foot.children.length; i++){
      var c = foot.children[i];
      if(c.tagName === 'BUTTON') btns.push(c);
    }
    if(btns.length < 6) return false;
    var labels = btns.map(labelOf);
    var has = function(l){ return labels.indexOf(l) >= 0; };
    if(!(has('PDF') && has('TXT') && has('수정') && has('닫기'))) return false;
    if(!(has('복제') || has('복사'))) return false;

    var sorted = btns.map(function(b, idx){ return { b: b, idx: idx, rank: rankOf(b, idx) }; })
      .sort(function(a, b){ return (a.rank - b.rank) || (a.idx - b.idx); })
      .map(function(x){ return x.b; });

    var changed = false;
    for(var k = 0; k < btns.length; k++) if(btns[k] !== sorted[k]){ changed = true; break; }
    if(changed){
      // 버튼이 아닌 자식(빈 span 등)은 원래 자리를 지키고, 버튼 자리에만 새 순서를 채워 다시 붙인다.
      var desired = [];
      var bi = 0;
      for(var c2 = 0; c2 < foot.children.length; c2++){
        var child = foot.children[c2];
        if(child.tagName === 'BUTTON') desired.push(sorted[bi++]);
        else desired.push(child);
      }
      for(var n = 0; n < desired.length; n++) foot.appendChild(desired[n]);
    }
    // 6버튼 표준 구성이면 3열 그리드 클래스 보장(수정 강조 유지)
    var hasAll = SIX_LABELS.every(function(l){ return has(l); });
    if(hasAll && !foot.classList.contains('fix24SixActions')) foot.classList.add('fix24SixActions');
    var edit = btns.filter(function(b){ return labelOf(b) === '수정'; })[0];
    if(edit && hasAll && !edit.classList.contains('primary')) edit.classList.add('primary');
    return changed;
  }

  function fixAll(){
    try{
      var foots = document.querySelectorAll('#modalCard .detailFooter');
      for(var i = 0; i < foots.length; i++) fixDetailFooter(foots[i]);
    }catch(_){ }
  }
  window.csV366FixDetailFooter = fixDetailFooter;
  window.csV366FixAllDetailFooters = fixAll;

  var queued = false;
  function queue(){
    if(queued) return;
    queued = true;
    var run = function(){ queued = false; fixAll(); };
    if(typeof Promise === 'function') Promise.resolve().then(run);
    else setTimeout(run, 0);
  }

  // viewDoc/viewSerial 완료 직후에도 한 번 더 확인(지연 스크립트가 푸터를 다시 그리는 경우 대비)
  var prevViewDoc = window.viewDoc;
  if(typeof prevViewDoc === 'function'){
    window.viewDoc = async function(){
      var r = await prevViewDoc.apply(this, arguments);
      queue();
      [40, 120, 260].forEach(function(ms){ setTimeout(fixAll, ms); });
      return r;
    };
  }
  var prevViewSerial = window.viewSerial;
  if(typeof prevViewSerial === 'function'){
    window.viewSerial = function(){
      var r = prevViewSerial.apply(this, arguments);
      queue();
      [40, 120, 260].forEach(function(ms){ setTimeout(fixAll, ms); });
      return r;
    };
  }
  var prevOpenModal = window.openModal;
  if(typeof prevOpenModal === 'function'){
    window.openModal = function(){
      var r = prevOpenModal.apply(this, arguments);
      queue();
      return r;
    };
  }

  try{
    var card = document.getElementById('modalCard') || document.getElementById('modal');
    if(card && typeof MutationObserver !== 'undefined'){
      new MutationObserver(queue).observe(card, { childList: true, subtree: true });
    }
  }catch(_){ }
  queue();
})();
