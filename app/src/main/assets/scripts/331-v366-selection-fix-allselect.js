/* ===== v3.6.6 (331 script): ② 앱 전체 선택모드 =====
   A) 두 번 탭해야 선택되는 버그 수정
      원인: 길게 눌러 선택모드에 들어간 직후 core(012)의 터치 길게 누르기가 남긴
            `bulkLongTriggered=true` · `bulkSuppressClickUntil=+700ms` · `fix18TouchTriggered`(touchend preventDefault 220ms)
            때문에, 선택모드에서 다른 항목을 한 번 탭하면 그 click이 통째로 삼켜져 첫 탭이 무시됐다(두 번째 탭에야 선택).
      해결: 선택모드 진입(enterBulkSelection) 직후 잔여 억제 플래그를 내리고, 손을 뗀(touchend/pointerup) 바로 그 카드에서
            곧 따라오는 유령 click만 350ms 안에 한 번 무시한다. 다른 카드 첫 탭은 즉시 선택된다.
      덧붙여 설정·캐릭터·관계도 목록은 렌더 후 공용 선택 대상(data-bulk-kind) 등록이 빠지던 문제도 보강한다.
   B) 하단 선택 바 가운데 버튼 `[모두 선택하기]` (전체 선택된 상태면 `전체 해제`)
      - 현재 화면에 보이는 선택 가능 카드([data-bulk-kind][data-bulk-id]) 전체를 선택/해제한다.
      - 기존 가운데 `[PDF 내보내기]`는 2줄(상태 변경 옆 5:5)로 이동해 기능 보존. CSS 333이 배치를 맡는다.
      - bar의 .right 안에서 [취소][모두 선택하기][선택 삭제] / [PDF 내보내기][상태 변경] 순서로 정리한다.
   - 장문·문장 보관함 전용 모드(csStoryBulkBar·csSvBulkBar)나 메모 프로젝트의 PDF 숨김은 기존 그대로 존중한다. */
(function(){
  'use strict';
  if(window.csV366SelectionFix) return;
  window.csV366SelectionFix = true;

  /* ------------------------------------------------------------------ *
   *  A) 길게 누르기 직후 첫 탭이 무시되는 문제
   * ------------------------------------------------------------------ */
  var ghostEl = null, ghostUntil = 0, pointerPressedEl = null;
  var ourTouchEl = null; // 터치 길게 누르기 대상 카드(touchend에서 유령 click 가드를 켜기 위해)

  var prevEnter = window.enterBulkSelection;
  if(typeof prevEnter === 'function'){
    window.enterBulkSelection = function(el){
      // 마우스·스타일러스 길게 누르기 타이머 경로만 여기서 가드를 켠다(터치는 touchend에서 켬).
      // contextmenu·프로그램 호출(테스트 등)은 가드를 켜지 않는다.
      var fromPointer = false;
      try{ fromPointer = (typeof bulkLongTriggered !== 'undefined') && !!bulkLongTriggered && !(typeof fix18TouchTriggered !== 'undefined' && fix18TouchTriggered); }catch(_){ }
      if(fromPointer){
        pointerPressedEl = el || null;
        ghostEl = el || null;
        ghostUntil = Date.now() + 3000; // pointerup에서 350ms로 줄인다
      }
      var r = prevEnter.apply(this, arguments);
      try{ if(typeof bulkLongTriggered !== 'undefined') bulkLongTriggered = false; }catch(_){ }
      try{ if(typeof bulkSuppressClickUntil !== 'undefined') bulkSuppressClickUntil = 0; }catch(_){ }
      // 선택모드에 들어온 순간 현재 목록 카드 전체가 선택 대상으로 등록돼 있는지 확인(한 번만 훑는다)
      try{ redecorate(); if(typeof window.updateBulkUI === 'function') window.updateBulkUI(); }catch(_){ }
      return r;
    };
  }

  var prevToggle = window.toggleBulkSelection;
  if(typeof prevToggle === 'function'){
    window.toggleBulkSelection = function(el){
      // 길게 누른 카드에서 바로 따라오는 유령 click 한 번만 무시(같은 카드 · 해제 직후 350ms 이내)
      if(el && el === ghostEl && Date.now() < ghostUntil){
        ghostEl = null; ghostUntil = 0;
        return;
      }
      return prevToggle.apply(this, arguments);
    };
  }

  // 터치 길게 누르기 대상 추적: core touchstart 리스너 다음(같은 document 캡처)에 실행된다.
  document.addEventListener('touchstart', function(e){
    try{
      if(e.touches && e.touches.length === 1 && !(e.target.closest && e.target.closest('button,input,textarea,select,a,label'))){
        ourTouchEl = (typeof fix18TouchEl !== 'undefined' && fix18TouchEl) ? fix18TouchEl : null;
      }else{ ourTouchEl = null; }
    }catch(_){ ourTouchEl = null; }
  }, true);
  document.addEventListener('touchmove', function(e){
    try{
      if(!ourTouchEl || !e.touches || !e.touches[0]) return;
      if(!(typeof fix18TouchTimer !== 'undefined' && fix18TouchTimer)) return;
      var t = e.touches[0];
      if(Math.abs(t.clientX - fix18TouchX) > 14 || Math.abs(t.clientY - fix18TouchY) > 14) ourTouchEl = null;
    }catch(_){ }
  }, true);

  // 길게 누르기 해제(touchend)에서 core가 다음 탭의 touchend·click까지 막지 않도록,
  // 해제 직후 잔여 플래그를 바로 내리고, 떨어진 바로 그 카드에서 곧 따라오는 유령 click만 350ms 동안 한 번 무시한다.
  ['touchend', 'touchcancel'].forEach(function(ev){
    document.addEventListener(ev, function(){
      var wasLong = false;
      try{ wasLong = typeof fix18TouchTriggered !== 'undefined' && !!fix18TouchTriggered; }catch(_){ }
      if(wasLong && ourTouchEl){
        ghostEl = ourTouchEl; ghostUntil = Date.now() + 350;
      }
      ourTouchEl = null;
      try{ if(typeof fix18TouchTriggered !== 'undefined' && fix18TouchTriggered) fix18TouchTriggered = false; }catch(_){ }
      try{ if(typeof bulkSuppressClickUntil !== 'undefined') bulkSuppressClickUntil = 0; }catch(_){ }
      try{ if(typeof bulkLongTriggered !== 'undefined') bulkLongTriggered = false; }catch(_){ }
    }, true);
  });
  ['pointerup', 'pointercancel'].forEach(function(ev){
    document.addEventListener(ev, function(e){
      if(e && e.pointerType === 'touch') return;
      if(pointerPressedEl){ ghostEl = pointerPressedEl; ghostUntil = Math.min(ghostUntil, Date.now() + 350); }
      pointerPressedEl = null;
    }, true);
  });

  // 설정·캐릭터·관계도 목록은 렌더 후 공용 선택 대상(data-bulk-kind) 등록이 빠져 있어
  // 선택모드에서 다른 카드를 처음 탭했을 때 선택 대신 상세가 열리곤 했다 → 렌더·선택 진입 때마다 확실히 등록한다.
  function redecorate(){
    try{ if(typeof window.decorateBulkSelectable === 'function') window.decorateBulkSelectable(document); }catch(_){ }
  }
  [['renderSettings', 'settingsList'], ['renderCharacters', 'charactersList'], ['renderRelations', 'relationsList']].forEach(function(pair){
    var name = pair[0], hostId = pair[1];
    var prev = window[name];
    if(typeof prev !== 'function') return;
    window[name] = function(){
      var r = prev.apply(this, arguments);
      setTimeout(function(){
        try{
          var host = document.getElementById(hostId);
          if(host && typeof window.decorateBulkSelectable === 'function') window.decorateBulkSelectable(host);
        }catch(_){ }
      }, 0);
      return r;
    };
  });

  window.csV366GhostState = function(){ return { hasEl: !!ghostEl, until: ghostUntil, now: Date.now(), remaining: Math.max(0, ghostUntil - Date.now()) }; };

  /* ------------------------------------------------------------------ *
   *  B) [모두 선택하기] / [전체 해제]
   * ------------------------------------------------------------------ */
  function elVisible(el){
    var n = el;
    while(n && n.nodeType === 1){
      if(n.hidden) return false;
      if(n.classList && n.classList.contains('hidden')) return false;
      if(n.id === 'modal') return false;
      var st = n.style;
      if(st && (st.display === 'none' || st.visibility === 'hidden')) return false;
      n = n.parentElement;
    }
    return true;
  }

  function docExists(kind, id){
    try{
      var arr = (typeof db !== 'undefined' && db) ? db[kind] : null;
      return !!(arr && arr.some(function(x){ return x && x.id === id; }));
    }catch(_){ return false; }
  }

  function visibleCandidates(){
    var map = new Map();
    var nodes = document.querySelectorAll('[data-bulk-kind][data-bulk-id]');
    for(var i = 0; i < nodes.length; i++){
      var el = nodes[i];
      if(!elVisible(el)) continue;
      var kind = el.getAttribute('data-bulk-kind') || '';
      var id = el.getAttribute('data-bulk-id') || '';
      if(!kind || !id) continue;
      if(!docExists(kind, id)) continue;
      var key = kind + '::' + id;
      if(!map.has(key)) map.set(key, { kind: kind, id: id, el: el });
    }
    return Array.from(map.values());
  }

  function clearTouchGuards(){
    ghostEl = null; ghostUntil = 0; pointerPressedEl = null; ourTouchEl = null;
    try{ if(typeof bulkLongTriggered !== 'undefined') bulkLongTriggered = false; }catch(_){ }
    try{ if(typeof bulkSuppressClickUntil !== 'undefined') bulkSuppressClickUntil = 0; }catch(_){ }
    try{ if(typeof fix18TouchTriggered !== 'undefined') fix18TouchTriggered = false; }catch(_){ }
  }

  function toggleSelectAll(){
    if(typeof bulkSelection === 'undefined' || !bulkSelection || !bulkSelection.items) return false;
    var cands = visibleCandidates();
    if(!cands.length) return false;
    var items = bulkSelection.items;
    var keys = cands.map(function(c){ return c.kind + '::' + c.id; });
    var allOn = keys.every(function(k){ return items.has(k); });
    if(allOn){
      // 전체 해제 — 선택모드는 유지하고 보이는 카드만 선택 해제
      keys.forEach(function(k){ items.delete(k); });
    }else{
      cands.forEach(function(c){ items.set(c.kind + '::' + c.id, { kind: c.kind, id: c.id }); });
      bulkSelection.active = true;
    }
    clearTouchGuards();
    if(typeof updateBulkUI === 'function') updateBulkUI();
    return true;
  }
  window.csV366BulkSelectAll = toggleSelectAll;
  window.csV366BulkCandidates = visibleCandidates;

  function syncBulkBar(){
    var bar = document.getElementById('bulkSelectBar');
    if(!bar) return;
    var right = bar.querySelector('.right');
    if(!right) return;
    var buttons = Array.prototype.slice.call(right.querySelectorAll(':scope > button'));
    if(!buttons.length) return;
    var byText = function(txt){ return buttons.filter(function(b){ return String(b.textContent || '').trim() === txt; })[0]; };
    var cancel = byText('취소') || buttons.filter(function(b){ return /취소/.test(b.textContent || ''); })[0] || null;
    var del = byText('선택 삭제') || buttons.filter(function(b){ return /선택 삭제/.test(b.textContent || ''); })[0] || null;
    var pdf = byText('PDF 내보내기') || buttons.filter(function(b){ return /PDF/.test(b.textContent || ''); })[0] || null;
    var statusBtn = right.querySelector('#studioBulkStatusBtn');

    if(cancel) cancel.classList.add('csBulkCancelBtn');
    if(del) del.classList.add('csBulkDeleteBtn');
    if(pdf) pdf.classList.add('csBulkPdfBtn');

    var allBtn = right.querySelector('#bulkSelectAllBtn');
    if(!allBtn){
      allBtn = document.createElement('button');
      allBtn.type = 'button';
      allBtn.id = 'bulkSelectAllBtn';
      allBtn.className = 'csBulkAllBtn';
      allBtn.addEventListener('click', function(ev){
        if(ev){ try{ ev.preventDefault(); }catch(_){ } }
        toggleSelectAll();
      });
    }
    // 가운데 자리: 취소 바로 다음(선택 삭제 앞)
    var ordered = [cancel, allBtn, del, pdf, statusBtn].concat(buttons.filter(function(b){
      return b !== cancel && b !== del && b !== pdf && b !== statusBtn && b !== allBtn;
    })).filter(Boolean);
    var sameOrder = ordered.length === right.children.length && ordered.every(function(b, i){ return right.children[i] === b; });
    if(!sameOrder){
      // appendChild 순서대로 옮기면 최종 순서가 ordered 가 된다
      ordered.forEach(function(b){ right.appendChild(b); });
    }

    var cands = visibleCandidates();
    var items = (typeof bulkSelection !== 'undefined' && bulkSelection && bulkSelection.items) ? bulkSelection.items : null;
    var allOn = cands.length > 0 && !!items && cands.every(function(c){ return items.has(c.kind + '::' + c.id); });
    var label = allOn ? '전체 해제' : '모두 선택하기';
    if(allBtn.textContent !== label) allBtn.textContent = label;
    allBtn.disabled = cands.length === 0;
    allBtn.dataset.csAllOn = allOn ? '1' : '0';
    allBtn.setAttribute('aria-pressed', allOn ? 'true' : 'false');
    if(cancel) cancel.disabled = false;
    if(del) del.disabled = false;
  }

  var prevUpdateBulkUI = window.updateBulkUI;
  if(typeof prevUpdateBulkUI === 'function'){
    window.updateBulkUI = function(){
      var r = prevUpdateBulkUI.apply(this, arguments);
      try{ syncBulkBar(); }catch(_){ }
      return r;
    };
  }
  window.csV366SyncBulkBar = syncBulkBar;
  setTimeout(function(){ try{ syncBulkBar(); }catch(_){ } }, 0);
})();
