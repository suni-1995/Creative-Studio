/* ===== v3.6.9 (335 script): 그룹·파일 내부 스크롤 위치 복원 + 채팅소설 캡처 저장 버튼 분리 =====
  ① 그룹/파일 안쪽 스크롤 위치 복원 (앱 전체 전수)
     - 증상: 설정·캐릭터·장문·연재본 목록의 그룹/폴더 패널(`.groupPanelItemsScroll`) 안쪽을 맨 아래까지 내려
       항목을 열었다가 `닫기` / 헤더 `←` / 안드로이드 뒤로가기 / `Escape` 로 돌아오면, 그 그룹/폴더의 내부 스크롤이
       맨 위로 튀었다.
     - 원인: 설정 상세를 여는 312 `viewDoc` 이 `renderSettings()` 를 곧바로 호출하고(목록 DOM 전체 교체),
       수정 저장·즐겨찾기 토글·삭제 뒤의 `renderAll()` 도 그룹/폴더 목록을 통째로 다시 그려
       새 `.groupPanelItemsScroll` 의 `scrollTop` 이 0 이 된다. (캐릭터·장문·연재본은 단순 열기에는 유지되지만
       저장·재렌더 경로에서 같은 손실이 생긴다.)
     - 수정: 항목·패널을 누르는 순간과 상세 모달이 열리는 순간의 스크롤 상태(그룹/폴더 내부 `scrollTop` +
       창 스크롤 `scrollY`)를 스냅샷으로 잡아 두고, 모달이 열려 있는 동안의 모든 목록 렌더와 모달이 닫히는
       시점에 `requestAnimationFrame`/짧은 지연으로 같은 키의 새 스크롤러에 그대로 되돌린다.
       · 키: 058 `groupPanelHtml` 이 붙이는 `data-cs-scroll-key="section::key"` · 108 연재본 폴더 `serials::id`
         (키가 없는 옛 패널은 목록 id + 순서로 대신).
       · 새 항목 추가(`upsert` 새 id · 복제)는 "맨 위에 새 항목을 보여 주는" 기존 동작을 지키기 위해 복원하지 않는다.
       · 다른 탭·화면 이동(하단 내비 · 작업 공간 허브 · 하위 탭 · 설정 탭/분류 칩 · 검색/정렬/태그 변경)과
         그룹 접기/펼치기, 스케줄 알림 홈 진입(v3.6.1)은 스냅샷을 지워 방해하지 않는다.
       · v3.6.4(329) 캐릭터 A→B→C · v3.6.6(334) 전체 문서 뒤로가기 스택과 충돌하지 않는다
         (스택 복귀 중 `viewDoc`→`renderSettings` 재렌더도 같은 스냅샷으로 복원된다).
  ② `썰 → 채팅소설` 캡쳐 미리보기 저장 버튼 분리 (167 의 `showSnsChatCapturePreview` 대체)
     - 1장이면 기존 그대로: `이전` / `다음` · `취소` / `이미지 1장 저장`.
     - 2장 이상이면: `이전` / `다음` 아래 5:5 로 `해당 장면 저장`(현재 미리보기 장면 1장만) /
       `전체 N장 저장`(전체) 을 두고, 맨 아래 풀폭 `취소`.
     - 파일명 규칙은 기존과 동일(`채팅소설_<채팅방>_NN.png`) — 현재 장면은 그 장면의 번호(NN)를 쓴다.
     - 레이아웃 CSS: `styles/334-v369-chat-capture-buttons.css` */
(function(){
  'use strict';
  if(window.csV369ScrollRestore) return;
  window.csV369ScrollRestore = true;

  /* ================================================================== *
   *  ① 그룹·파일 내부 스크롤 위치 복원
   * ================================================================== */
  (function(){
    var LIST_IDS = ['settingsList','charactersList','storiesList','serialsList','relationsList','timelineList','imagesList','videosList','sourcesList'];
    var snapshot = null;          // { pid, winY, scrollers:[{key, top}], at }
    var restoreTimers = [];
    var clearTimer = null;
    var lastRestoreAt = 0;
    var IS_JSDOM = (typeof navigator !== 'undefined' && /jsdom/i.test(String(navigator.userAgent || '')));

    function $id(id){ return document.getElementById(id); }
    function modalShown(){
      var m = $id('modal');
      return !!m && !m.classList.contains('hidden');
    }
    function currentPid(){ try{ return typeof currentProjectId !== 'undefined' ? currentProjectId : ''; }catch(_){ return ''; } }
    function hasHiddenAncestor(el){
      for(var n = el; n && n.nodeType === 1; n = n.parentElement){
        if(n.classList && n.classList.contains('hidden')) return true;
      }
      return false;
    }
    function isVisible(el){
      if(hasHiddenAncestor(el)) return false;
      if(IS_JSDOM) return true; // jsdom 은 레이아웃이 없어 모든 rect 가 0 이므로 클래스 판정만 쓴다
      try{
        if(typeof el.getClientRects === 'function' && el.getClientRects().length === 0) return false;
      }catch(_){ }
      return true;
    }
    function scrollerKey(el, idx){
      try{
        var holder = el.closest ? el.closest('[data-cs-scroll-key]') : null;
        if(holder) return holder.getAttribute('data-cs-scroll-key') || '';
        var sf = el.closest ? el.closest('[data-serial-folder]') : null;
        if(sf) return 'serials::' + (sf.getAttribute('data-serial-folder') || '');
        for(var i = 0; i < LIST_IDS.length; i++){
          var list = el.closest ? el.closest('#' + LIST_IDS[i]) : null;
          if(!list) continue;
          var all = list.querySelectorAll('.groupPanelItemsScroll');
          var n = -1;
          for(var j = 0; j < all.length; j++) if(all[j] === el){ n = j; break; }
          return 'dom::' + list.id + '::' + (n >= 0 ? n : idx);
        }
      }catch(_){ }
      return '';
    }

    function captureSnapshot(){
      try{
        var pid = currentPid();
        if(!pid) return null;
        var scrollers = [], nodes = document.querySelectorAll('.groupPanelItemsScroll');
        for(var i = 0; i < nodes.length; i++){
          var el = nodes[i];
          if(!isVisible(el)) continue;
          var top = Number(el.scrollTop) || 0;
          if(top <= 0) continue;
          var key = scrollerKey(el, i);
          if(!key) continue;
          scrollers.push({ key: key, top: Math.round(top) });
        }
        var winY = Math.round(window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0);
        snapshot = { pid: pid, winY: winY, scrollers: scrollers, at: Date.now() };
        return snapshot;
      }catch(_){ return null; }
    }

    function clearState(){
      snapshot = null;
      for(var i = 0; i < restoreTimers.length; i++) clearTimeout(restoreTimers[i]);
      restoreTimers = [];
      if(clearTimer){ clearTimeout(clearTimer); clearTimer = null; }
    }

    function applyRestore(){
      if(!snapshot) return false;
      if(currentPid() !== snapshot.pid){ clearState(); return false; }
      var changed = false, seen = {};
      try{
        var nodes = document.querySelectorAll('.groupPanelItemsScroll');
        for(var i = 0; i < nodes.length; i++){
          var el = nodes[i];
          var key = scrollerKey(el, i);
          if(!key || seen[key]) continue;
          var want = null;
          for(var j = 0; j < snapshot.scrollers.length; j++) if(snapshot.scrollers[j].key === key){ want = snapshot.scrollers[j]; break; }
          seen[key] = true;
          if(!want || want.top <= 0) continue;
          if(!isVisible(el)) continue;
          if(Math.abs((Number(el.scrollTop) || 0) - want.top) > 1){
            try{ el.scrollTop = want.top; lastRestoreAt = Date.now(); changed = true; }catch(_){ }
          }
        }
        if(snapshot.winY > 0){
          var cy = Math.round(window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0);
          if(Math.abs(cy - snapshot.winY) > 1){
            try{ window.scrollTo(0, snapshot.winY); lastRestoreAt = Date.now(); changed = true; }
            catch(_){ try{ document.documentElement.scrollTop = snapshot.winY; }catch(__){ } }
          }
        }
      }catch(_){ }
      return changed;
    }

    function scheduleRestore(delays){
      if(!snapshot) return;
      try{ applyRestore(); }catch(_){ }
      (delays || [0, 40, 150]).forEach(function(ms){
        restoreTimers.push(setTimeout(function(){ try{ if(snapshot) applyRestore(); }catch(_){ } }, ms));
      });
      if(restoreTimers.length > 40) restoreTimers = restoreTimers.slice(-20);
    }

    function armClearAfter(ms){
      if(clearTimer) clearTimeout(clearTimer);
      clearTimer = setTimeout(function(){
        clearTimer = null;
        if(snapshot && !modalShown() && Date.now() - lastRestoreAt > 180) snapshot = null;
      }, ms);
    }

    /* ----- 목록 렌더 래핑: 모달이 열려 있는 동안의 모든 재렌더 뒤에 복원 ----- */
    function wrapRender(name){
      var fn = window[name];
      if(typeof fn !== 'function' || fn.__csV369RenderWrapped) return;
      var wrapped = function(){
        var r;
        try{ r = fn.apply(this, arguments); }
        catch(e){ throw e; }
        if(snapshot){
          if(r && typeof r.then === 'function'){
            try{ r.then(function(){ if(snapshot) scheduleRestore([0, 40, 150]); }, function(){ }); }catch(_){ }
          }else{
            scheduleRestore([0, 40, 150]);
          }
          if(!modalShown()) armClearAfter(430);
        }
        return r;
      };
      wrapped.__csV369RenderWrapped = true;
      try{ window[name] = wrapped; }catch(_){ }
    }
    try{
      Object.keys(window).filter(function(k){ return /^render[A-Z]/.test(k) && typeof window[k] === 'function'; }).forEach(wrapRender);
    }catch(_){ }
    ['svRender','sfRenderNotes','renderLedgerAll','renderDiaryTimeline','renderStandaloneMemos'].forEach(wrapRender);

    /* ----- 새 항목 추가(맨 위 표시 유지)는 복원하지 않는다 ----- */
    var prevUpsert = window.upsert;
    if(typeof prevUpsert === 'function'){
      window.upsert = function(kind, obj){
        try{
          if(snapshot && kind && obj && obj.id){
            var arr = (typeof db !== 'undefined' && db[kind]) ? db[kind] : null;
            if(arr){
              var existed = false;
              for(var i = 0; i < arr.length; i++) if(arr[i] && arr[i].id === obj.id){ existed = true; break; }
              if(!existed) clearState();
            }
          }
        }catch(_){ }
        return prevUpsert.apply(this, arguments);
      };
    }
    ['duplicateDocSafe','duplicateCharacter'].forEach(function(name){
      var fn = window[name];
      if(typeof fn !== 'function') return;
      window[name] = function(){ try{ clearState(); }catch(_){ } return fn.apply(this, arguments); };
    });

    /* ----- openModal: 목록에서 상세/편집 창이 열리는 순간 스냅샷 확보 ----- */
    var prevOpenModal = window.openModal;
    if(typeof prevOpenModal === 'function'){
      window.openModal = function(){
        try{
          if(!modalShown()){
            if(!snapshot || snapshot.pid !== currentPid() || (Date.now() - snapshot.at) > 1500) captureSnapshot();
          }
        }catch(_){ }
        var r = prevOpenModal.apply(this, arguments);
        if(snapshot) scheduleRestore([0, 30, 110]);
        return r;
      };
    }

    /* ----- closeModal: 닫기/뒤로가기 복귀 시점에도 한 번 더 복원 ----- */
    var prevCloseModal = window.closeModal;
    if(typeof prevCloseModal === 'function'){
      window.closeModal = function(){
        var r = prevCloseModal.apply(this, arguments);
        if(snapshot){
          scheduleRestore([0, 30, 90, 200, 300]);
          armClearAfter(480);
        }
        return r;
      };
    }

    /* ----- 화면 이동·필터 변경은 지금까지의 스냅샷을 버린다 ----- */
    var CLEAR_SELECTORS = [
      '[data-studio-nav]', '#studioHubTabs button', '#studioHub [data-hub]', '[data-hub-open]', '#studioWorkspaceBack',
      '#projectView .subtabs button', '#studioWorkspaceBack ~ * .subtabs button',
      '.settingsTabBar button', '.settingsCategoryBar button', '.groupPanelToggle', '.loadMore',
      '.fix19StoryReadButton', '.serialFolderReadButton', '.storyFolderReadButton', '#scrollTopBtn',
      '#serialsList .fix28SerialBar button', '#storiesList .fix26StorySortBar button'
    ].join(', ');

    document.addEventListener('click', function(e){
      var t = e.target;
      if(!t || !t.closest) return;
      try{
        if(modalShown()) return;
        if(t.closest(CLEAR_SELECTORS)){ clearState(); return; }
        if(t.closest('.groupPanel')) captureSnapshot();
      }catch(_){ }
    }, true);

    document.addEventListener('pointerdown', function(){
      try{ if(snapshot && !modalShown()) clearState(); }catch(_){ }
    }, true);

    document.addEventListener('input', function(e){
      try{ if(!modalShown() && e.target && !e.target.closest('#modalCard')) clearState(); }catch(_){ }
    }, true);
    document.addEventListener('change', function(e){
      try{ if(!modalShown() && e.target && !e.target.closest('#modalCard')) clearState(); }catch(_){ }
    }, true);

    document.addEventListener('scroll', function(e){
      var t = e.target;
      if(!t || !t.classList || !t.classList.contains('groupPanelItemsScroll')) return;
      try{
        if(!modalShown() && snapshot && Date.now() - lastRestoreAt > 160) clearState();
      }catch(_){ }
    }, true);

    /* v3.6.1 스케줄 알림 홈 진입 · 페이지 전환은 복원을 방해하지 않는다 */
    try{
      var prevAlarmHome = window.openStudioHomeFromNotification;
      if(typeof prevAlarmHome === 'function'){
        window.openStudioHomeFromNotification = function(){
          clearState();
          var r = prevAlarmHome.apply(this, arguments);
          clearState();
          return r;
        };
      }
      var prevSwitchPage = window.studioSwitchPage;
      if(typeof prevSwitchPage === 'function'){
        window.studioSwitchPage = function(){
          clearState();
          return prevSwitchPage.apply(this, arguments);
        };
      }
      ['openProject','closeProject'].forEach(function(name){
        var fn = window[name];
        if(typeof fn !== 'function') return;
        window[name] = function(){ clearState(); return fn.apply(this, arguments); };
      });
    }catch(_){ }

    window.csV369ScrollRestore = {
      capture: captureSnapshot,
      restore: applyRestore,
      clear: clearState,
      snapshot: function(){ return snapshot; }
    };
  })();

  /* ================================================================== *
   *  ② 채팅소설 캡쳐 미리보기 — 해당 장면 저장 / 전체 저장 분리
   * ================================================================== */
  function captureFileName(roomName, index){
    return '채팅소설_' + (roomName || '채팅방') + '_' + String(index + 1).padStart(2, '0') + '.png';
  }
  async function saveCaptureImageAt(images, index){
    var filename = captureFileName(window.snsChatCaptureRoomName, index);
    if(window.Android && typeof Android.saveChatCapturePng === 'function'){
      if(!Android.saveChatCapturePng(filename, images[index])) throw new Error((index + 1) + '번째 이미지 저장 실패');
    }else{
      appSaveDataUrl(images[index], filename);
    }
  }

  window.showSnsChatCapturePreview = function(){
    var images = window.snsChatCaptureImages || [];
    if(!images.length) return;
    var n = Math.max(0, Math.min(window.snsChatCapturePage || 0, images.length - 1));
    window.snsChatCapturePage = n;
    var multi = images.length > 1;
    var actions = multi
      ? '<div class="snsCaptureActions snsCaptureActionsMulti"><button type="button" class="primary" id="snsCaptureSaveOne">해당 장면 저장</button><button type="button" id="snsCaptureSave">전체 ' + images.length + '장 저장</button><button type="button" id="snsCaptureCancel">취소</button></div>'
      : '<div class="snsCaptureActions"><button type="button" id="snsCaptureCancel">취소</button><button type="button" class="primary" id="snsCaptureSave">이미지 ' + images.length + '장 저장</button></div>';
    openModal('<div class="stack snsChatCapturePreview"><div class="toolbar"><h2 style="margin:0">채팅소설 캡쳐 미리보기</h2><span class="pill">총 ' + images.length + '장</span></div><div class="meta">' + esc(window.snsChatCaptureRoomName || '채팅방') + ' · ' + (n + 1) + ' / ' + images.length + '</div><div class="snsCaptureImageViewport"><img alt="채팅소설 이미지 미리보기" src="' + images[n] + '"></div><div class="snsCapturePager"><button type="button" id="snsCapturePrev" ' + (n === 0 ? 'disabled' : '') + '>이전</button><button type="button" id="snsCaptureNext" ' + (n === images.length - 1 ? 'disabled' : '') + '>다음</button></div>' + actions + '</div>');

    document.getElementById('snsCapturePrev').onclick = function(){ window.snsChatCapturePage = n - 1; window.showSnsChatCapturePreview(); };
    document.getElementById('snsCaptureNext').onclick = function(){ window.snsChatCapturePage = n + 1; window.showSnsChatCapturePreview(); };
    document.getElementById('snsCaptureCancel').onclick = function(){ window.snsChatCaptureImages = null; closeModal(); };

    var saveOne = document.getElementById('snsCaptureSaveOne');
    if(saveOne){
      saveOne.onclick = async function(){
        var index = Math.max(0, Math.min(Number(window.snsChatCapturePage) || 0, images.length - 1));
        saveOne.disabled = true; saveOne.textContent = '저장 중...';
        try{
          await saveCaptureImageAt(images, index);
          await new Promise(function(resolve){ setTimeout(resolve, 250); });
          saveOne.disabled = false; saveOne.textContent = '해당 장면 저장';
          alert((index + 1) + '번 장면의 저장을 요청했습니다.');
        }catch(e){
          saveOne.disabled = false; saveOne.textContent = '해당 장면 저장';
          alert('저장 중 오류: ' + (e && e.message ? e.message : e));
        }
      };
    }

    document.getElementById('snsCaptureSave').onclick = async function(){
      var button = document.getElementById('snsCaptureSave');
      button.disabled = true; button.textContent = '저장 중...';
      try{
        for(var i = 0; i < images.length; i++){
          await saveCaptureImageAt(images, i);
          await new Promise(function(resolve){ setTimeout(resolve, 250); });
        }
        window.snsChatCaptureImages = null; closeModal(); alert('이미지 ' + images.length + '장의 저장을 요청했습니다.');
      }catch(e){
        button.disabled = false; button.textContent = '다시 저장';
        alert('저장 중 오류: ' + (e && e.message ? e.message : e));
      }
    };
  };
})();
