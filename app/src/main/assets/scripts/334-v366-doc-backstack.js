/* ===== v3.6.6 (334 script): ⑤ 앱 전체 상세 문서 연결 뒤로가기 히스토리 스택 =====
   - v3.6.4(329)의 캐릭터 프로필 A→B→C 스택을 모든 상세 문서로 확장한다.
   - 상세 문서(viewDoc · viewSerial · svOpenDetail · sfOpenNoteDetail · ctViewEntry)가 열린 상태에서
     다른 상세 문서로 이동하면 이전 문서 {kind,id,scrollTop(·캐릭터 분기 탭)}를 window.__csDocNavStack 에 push.
   - Android 뒤로가기(window.handleNativeBack) / Escape / 헤더 ← 버튼(.csDocNavBack) → 한 단계씩 역순 복귀, 스택이 비면 모달 완전 종료.
   - 하위 레이어(피커 · 드롭다운 · 이미지 확대 · 편집/관리 등 openModal 하위 모달)는 먼저 닫는다.
     · 캐릭터 프로필 위 하위 모달/피커는 기존 329가 그대로 처리(100% 보존).
     · 다른 문서 위에 openModal 하위 모달이 열리면 뒤로가기는 그 문서로 복귀한다(스택 유지).
   - [닫기]·오버레이 탭·closeModal() → 스택 비우고 한 번에 완전 종료.
   - 캐릭터 A→B→C(329의 window.__csCharNavStack)는 329 단독 흐름을 유지하고,
     캐릭터→다른 종류로 넘어갈 때 329 스택을 이 통합 스택으로 옮겨 받아 A→B→C→T 도 역순 복귀한다. */
(function(){
  'use strict';
  if(window.csV366DocBackStack) return;
  window.csV366DocBackStack = true;

  var MAX_STACK = 30;
  var docStack = [];
  window.__csDocNavStack = docStack;

  var openingCount = 0;
  var subLayerOpen = false;
  var underDoc = null; // 다른 문서 위에 openModal 하위 모달이 열렸을 때 복귀할 문서
  var restoringFromStack = false;
  var restoringUnderDoc = false;

  function byId(id){ return document.getElementById(id); }
  function cardEl(){ return byId('modalCard'); }
  function modalVisible(){
    var m = byId('modal');
    if(!m || m.classList.contains('closing')) return false;
    if(!m.classList.contains('hidden')) return true;
    // openModal 직후 한 프레임(rAF로 hidden을 떼기 전)에도 문서/하위 모달 흔적이 있으면 열린 것으로 본다.
    var c = cardEl();
    return !!(subLayerOpen || underDoc || (c && (c.getAttribute('data-cs-doc-kind') || c.getAttribute('data-cs-char-profile'))));
  }
  function hasEl(sel){ try{ return !!document.querySelector(sel); }catch(_){ return false; } }
  function leafOverlayOpen(){
    return hasEl('.appSelectOverlay') || !!byId('csImageViewer') || !!byId('prTargetPickerLayer') || !!byId('rcCharPickerLayer')
      || !!byId('timelineQuickCategoryOverlay') || hasEl('#projectMusicPickerOverlay:not(.hidden)')
      || !!byId('fix26LongMetaOverlay') || !!byId('cwUnifiedWritingOverlay') || !!byId('fix26ReaderNoteOverlay');
  }
  function docExists(kind, id){
    try{ return !!(typeof getDoc === 'function' && getDoc(kind, id)); }catch(_){ return false; }
  }
  function hasCharStack(){
    return Array.isArray(window.__csCharNavStack) && window.__csCharNavStack.length > 0;
  }
  function clearCharStack(){
    try{ if(Array.isArray(window.__csCharNavStack)) window.__csCharNavStack.length = 0; }catch(_){ }
  }

  // 카드에 기록된 현재 문서(모달이 여닫히는 한 프레임 중에도 카드 속성은 유지되므로 표시 여부와 분리해 읽는다)
  function cardDoc(){
    var c = cardEl(); if(!c) return null;
    var k = c.getAttribute('data-cs-doc-kind') || '';
    var id = c.getAttribute('data-cs-doc-id') || '';
    if(k && id) return { kind: k, id: String(id) };
    var prof = c.getAttribute('data-cs-char-profile') || '';
    if(prof) return { kind: 'characters', id: String(prof) };
    return null;
  }
  function currentDoc(){ return modalVisible() ? cardDoc() : null; }
  window.csV366CurrentDoc = currentDoc;

  function clearCardDocAttrs(){
    var c = cardEl(); if(!c) return;
    c.removeAttribute('data-cs-doc-kind');
    c.removeAttribute('data-cs-doc-id');
  }

  function captureCharState(id){
    var c = cardEl();
    var tab = 'current', scrollTop = 0;
    if(c){
      scrollTop = Number(c.scrollTop) || 0;
      var tabs = c.querySelector('[data-character-profile-tabs]');
      var active = tabs && tabs.querySelector('.charProfileTab.active');
      if(active && active.dataset && active.dataset.profileTab){
        tab = active.dataset.profileTab === 'branch' ? 'branch' : 'current';
      }
    }
    try{
      if(window.csCharacterBranchProfiles && typeof window.csCharacterBranchProfiles.captureContext === 'function'){
        window.csCharacterBranchProfiles.captureContext(String(id));
      }
    }catch(_){ }
    return { kind: 'characters', id: String(id), tab: tab, scrollTop: scrollTop };
  }

  function takeCharStackEntries(){
    var out = [];
    var arr = window.__csCharNavStack;
    if(Array.isArray(arr)){
      for(var i = 0; i < arr.length; i++){
        var e = arr[i];
        if(e && e.charId){
          out.push({ kind: 'characters', id: String(e.charId), tab: e.tab === 'branch' ? 'branch' : 'current', scrollTop: Number(e.scrollTop) || 0 });
        }
      }
      arr.length = 0;
    }
    return out;
  }

  function pushEntry(entry){
    if(!entry || !entry.kind || !entry.id) return;
    var last = docStack[docStack.length - 1];
    if(last && last.kind === entry.kind && String(last.id) === String(entry.id)) return; // 연속 중복 방지
    docStack.push(entry);
    while(docStack.length > MAX_STACK) docStack.shift();
  }

  /* ---------- 문서 열기 공통 처리 ---------- */
  function runDocOpen(kind, id, invoke){
    kind = String(kind || '');
    id = String(id == null ? '' : id);
    var restoring = restoringFromStack || restoringUnderDoc;
    if(kind && id && !restoring){
      try{
        if(modalVisible() && !subLayerOpen){
          var prev = cardDoc();
          if(prev){
            var same = (prev.kind === kind && prev.id === id);
            if(!same){
              if(prev.kind === 'characters' && kind === 'characters'){
                /* 캐릭터 A→B→C: 329 단독 스택 유지 */
              }else if(prev.kind === 'characters'){
                // 329 스택을 시간순으로 옮겨 담고 현재 캐릭터를 push
                var chars = takeCharStackEntries();
                for(var i = 0; i < chars.length; i++) pushEntry(chars[i]);
                pushEntry(captureCharState(prev.id));
                var c = cardEl(); if(c) c.removeAttribute('data-cs-char-profile'); // 329가 subContext를 새로 잡지 않게
              }else{
                var c2 = cardEl();
                pushEntry({ kind: prev.kind, id: prev.id, scrollTop: c2 ? (Number(c2.scrollTop) || 0) : 0 });
              }
            }
          }else{
            // 하위 모달 위에서 새 문서 열기 → 새 루트
            docStack.length = 0; underDoc = null; subLayerOpen = false;
          }
        }else if(!modalVisible()){
          // 목록에서 새로 열기 → 스택 초기화
          docStack.length = 0; underDoc = null; subLayerOpen = false;
        }
      }catch(_){ }
    }
    openingCount++;
    var res;
    try{
      res = invoke();
    }catch(e){
      openingCount--;
      throw e;
    }
    var finish = function(){
      openingCount--;
      try{ afterDocOpen(kind, id); }catch(_){ }
    };
    if(res && typeof res.then === 'function'){
      return res.then(function(v){ finish(); return v; }, function(e){ finish(); throw e; });
    }
    finish();
    return res;
  }

  function afterDocOpen(kind, id){
    if(!kind || !id) return;
    if(!docExists(kind, id)) return;
    var c = cardEl(); if(!c) return;
    var m = byId('modal');
    if(m && m.classList.contains('closing')) return;
    c.setAttribute('data-cs-doc-kind', kind);
    c.setAttribute('data-cs-doc-id', String(id));
    subLayerOpen = false;
    underDoc = null;
    refreshBackButton();
    setTimeout(refreshBackButton, 60);
  }

  function openDocByKind(entry){
    if(!entry) return;
    if(entry.kind === 'serials' && typeof window.viewSerial === 'function') return window.viewSerial(entry.id);
    if(entry.kind === 'sentenceVault' && typeof window.svOpenDetail === 'function') return window.svOpenDetail(entry.id);
    if(entry.kind === 'foreshadows' && typeof window.sfOpenNoteDetail === 'function') return window.sfOpenNoteDetail(entry.id);
    if(entry.kind === 'characterTimelines' && typeof window.ctViewEntry === 'function') return window.ctViewEntry(entry.id);
    if(typeof window.viewDoc === 'function') return window.viewDoc(entry.kind, entry.id);
  }

  function applyEntryState(entry){
    var c = cardEl(); if(!c) return;
    var cur = cardDoc();
    if(!cur || cur.kind !== entry.kind || cur.id !== String(entry.id)) return;
    if(entry.kind === 'characters'){
      if(entry.tab && typeof window.csSetCharacterProfileTab === 'function'){
        try{ window.csSetCharacterProfileTab(entry.id, entry.tab === 'branch' ? 'branch' : 'current'); }catch(_){ }
      }
      var y = Number(entry.scrollTop) || 0;
      var setCharY = function(){
        var c2 = cardEl(); if(!c2) return;
        var d = cardDoc();
        if(d && d.kind === 'characters' && d.id === String(entry.id)){ try{ c2.scrollTop = y; }catch(_){ } }
      };
      setCharY(); setTimeout(setCharY, 60); setTimeout(setCharY, 200);
    }else{
      var ys = Number(entry.scrollTop) || 0;
      if(ys > 0){
        var setY = function(){ var c2 = cardEl(); if(c2){ try{ c2.scrollTop = ys; }catch(_){ } } };
        setY(); setTimeout(setY, 80); setTimeout(setY, 220);
      }
    }
    refreshBackButton();
  }

  function popDoc(){
    if(!docStack.length) return false;
    var entry = docStack.pop();
    var c = cardEl();
    if(c) c.removeAttribute('data-cs-char-profile'); // 현재 캐릭터에서 329 subContext 안 잡히게
    clearCharStack();
    var prevFlag = restoringFromStack;
    restoringFromStack = true;
    var res;
    try{ res = openDocByKind(entry); }
    finally{ restoringFromStack = prevFlag; }
    var apply = function(){ try{ applyEntryState(entry); }catch(_){ } };
    if(res && typeof res.then === 'function') res.then(apply, apply);
    else apply();
    return true;
  }
  window.csV366DocBack = popDoc;

  function reopenUnderDoc(){
    if(!underDoc) return false;
    var entry = underDoc;
    underDoc = null; subLayerOpen = false;
    var c = cardEl();
    if(c) c.removeAttribute('data-cs-char-profile');
    var prevFlag = restoringUnderDoc;
    restoringUnderDoc = true;
    var res;
    try{ res = openDocByKind(entry); }
    finally{ restoringUnderDoc = prevFlag; }
    var apply = function(){ try{ applyEntryState(entry); }catch(_){ } };
    if(res && typeof res.then === 'function') res.then(apply, apply);
    else apply();
    return true;
  }

  /* ---------- 헤더 ← 뒤로 버튼 (스택이 있을 때만) ---------- */
  function removeOurBackBtn(){
    var c = cardEl(); if(!c) return;
    c.querySelectorAll('.csDocNavBack').forEach(function(b){ b.remove(); });
  }
  function docBackStep(){
    var cur = currentDoc();
    if(cur && cur.kind === 'characters' && hasCharStack() && typeof window.csCharacterProfileBack === 'function'){
      if(window.csCharacterProfileBack()) return true;
    }
    if(docStack.length) return popDoc();
    return false;
  }
  window.csV366DocBackStep = docBackStep;

  function refreshBackButton(){
    var c = cardEl(); if(!c) return;
    var cur = cardDoc();
    var show = !!cur && (docStack.length > 0 || (cur.kind === 'characters' && hasCharStack()));
    var btn = c.querySelector('.csDocNavBack');
    var existing329 = c.querySelector('.csCharNavBack:not(.csDocNavBack)');
    if(show){
      if(existing329){ if(btn) btn.remove(); return; } // 329가 그린 버튼 사용
      if(!btn){
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'csCharNavBack csDocNavBack';
        btn.setAttribute('data-cs-doc-back', '1');
        btn.setAttribute('aria-label', '이전 문서로 돌아가기');
        btn.setAttribute('title', '이전 문서로 돌아가기');
        btn.textContent = '←';
        btn.addEventListener('click', function(ev){
          if(ev){ try{ ev.preventDefault(); ev.stopPropagation(); }catch(_){ } }
          try{ docBackStep(); }catch(_){ }
        });
      }
      var head = c.querySelector('.detailHead');
      if(head){ if(head.firstChild !== btn) head.insertBefore(btn, head.firstChild); }
      else if(btn.parentElement !== c){ c.insertBefore(btn, c.firstChild); }
    }else if(btn){
      btn.remove();
    }
  }
  window.csV366RefreshDocBackBtn = refreshBackButton;

  /* ---------- openModal 래핑: 문서 위 하위 레이어 추적 ---------- */
  var prevOpenModal = window.openModal;
  if(typeof prevOpenModal === 'function'){
    window.openModal = function(){
      if(openingCount <= 0){
        try{
          var m = byId('modal');
          var vis = m && !m.classList.contains('hidden') && !m.classList.contains('closing');
          if(vis){
            var cur = currentDoc();
            if(cur){
              subLayerOpen = true;
              if(cur.kind === 'characters'){
                underDoc = null; // 329 subContext가 복귀 담당
              }else{
                var c = cardEl();
                underDoc = { kind: cur.kind, id: cur.id, scrollTop: c ? (Number(c.scrollTop) || 0) : 0 };
              }
              clearCardDocAttrs();
              removeOurBackBtn();
            }
          }else{
            docStack.length = 0; underDoc = null; subLayerOpen = false;
            clearCardDocAttrs();
          }
        }catch(_){ }
      }
      return prevOpenModal.apply(this, arguments);
    };
  }

  /* ---------- closeModal 래핑: 완전 종료 시 스택 비움 ---------- */
  var prevCloseModal = window.closeModal;
  if(typeof prevCloseModal === 'function'){
    window.closeModal = function(){
      try{
        docStack.length = 0;
        underDoc = null; subLayerOpen = false;
        clearCardDocAttrs();
        removeOurBackBtn();
      }catch(_){ }
      return prevCloseModal.apply(this, arguments);
    };
  }

  /* ---------- 상세 문서 열기 래퍼들 ---------- */
  var prevViewDoc = window.viewDoc;
  if(typeof prevViewDoc === 'function'){
    window.viewDoc = function(kind, id){
      var args = arguments;
      return runDocOpen(kind, id, function(){ return prevViewDoc.apply(window, args); });
    };
  }
  var prevViewSerial = window.viewSerial;
  if(typeof prevViewSerial === 'function'){
    window.viewSerial = function(id){
      var args = arguments;
      return runDocOpen('serials', id, function(){ return prevViewSerial.apply(window, args); });
    };
  }
  if(typeof window.svOpenDetail === 'function'){
    var prevSvOpenDetail = window.svOpenDetail;
    window.svOpenDetail = function(id){
      var args = arguments;
      return runDocOpen('sentenceVault', id, function(){ return prevSvOpenDetail.apply(window, args); });
    };
  }
  if(typeof window.sfOpenNoteDetail === 'function'){
    var prevSfOpenNoteDetail = window.sfOpenNoteDetail;
    window.sfOpenNoteDetail = function(id){
      var args = arguments;
      return runDocOpen('foreshadows', id, function(){ return prevSfOpenNoteDetail.apply(window, args); });
    };
  }
  if(typeof window.ctViewEntry === 'function'){
    var prevCtViewEntry = window.ctViewEntry;
    window.ctViewEntry = function(id){
      var args = arguments;
      return runDocOpen('characterTimelines', id, function(){ return prevCtViewEntry.apply(window, args); });
    };
  }

  /* ---------- 뒤로가기 ---------- */
  function afterPrevBack(){
    var run = function(){
      try{
        var m = byId('modal');
        if(!m || m.classList.contains('hidden') || m.classList.contains('closing')){ return; }
        var c = cardEl(); if(!c) return;
        var prof = c.getAttribute('data-cs-char-profile') || '';
        var dk = c.getAttribute('data-cs-doc-kind') || '';
        var di = c.getAttribute('data-cs-doc-id') || '';
        if(prof && (!dk || dk === 'characters') && di !== prof){
          c.setAttribute('data-cs-doc-kind', 'characters');
          c.setAttribute('data-cs-doc-id', prof);
          subLayerOpen = false; underDoc = null;
        }
        refreshBackButton();
      }catch(_){ }
    };
    run(); setTimeout(run, 60); setTimeout(run, 200);
  }

  var prevBack = window.handleNativeBack;
  window.handleNativeBack = function(){
    try{
      if(leafOverlayOpen()){
        var ro = typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'handled';
        afterPrevBack();
        return ro;
      }
      var m = byId('modal');
      var vis = modalVisible();
      if(vis){
        // 캐릭터 프로필 위 하위 모달: 329의 subContext 복귀가 최우선
        if(window.__csCharNavSub){
          var rs = typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'handled';
          afterPrevBack();
          return rs;
        }
        var cur = currentDoc();
        if(!cur){
          if(underDoc){ reopenUnderDoc(); return 'handled'; }
          var rc = typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'handled';
          afterPrevBack();
          return rc;
        }
        // 캐릭터 A→B→C: 329 스택 우선
        if(cur.kind === 'characters' && hasCharStack()){
          var rch = typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'handled';
          afterPrevBack();
          return rch;
        }
        if(docStack.length){ popDoc(); return 'handled'; }
        var rlast = typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'handled';
        afterPrevBack();
        return rlast;
      }
      return typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'exit';
    }catch(_){
      return typeof prevBack === 'function' ? prevBack.apply(this, arguments) : 'exit';
    }
  };

  /* ---------- Escape: 뒤로가기와 동일 ---------- */
  document.addEventListener('keydown', function(ev){
    if(!ev || ev.key !== 'Escape' || ev.defaultPrevented) return;
    try{
      if(leafOverlayOpen()) return;
      if(!modalVisible()) return;
      if(window.__csCharNavSub) return; // 329가 처리
      var cur = currentDoc();
      if(!cur){
        if(underDoc){ ev.preventDefault(); reopenUnderDoc(); }
        return;
      }
      if(cur.kind === 'characters' && hasCharStack()) return; // 329가 처리
      ev.preventDefault();
      if(docStack.length) popDoc();
      else if(typeof window.closeModal === 'function') window.closeModal();
    }catch(_){ }
  }, true);
})();
