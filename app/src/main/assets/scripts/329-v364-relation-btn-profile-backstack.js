/* ===== v3.6.4 (329): ① 인물 관계 상대 캐릭터 버튼 이름/그룹/화살표 분리 구조(스타일 331)
   ② 캐릭터 프로필 이동 히스토리 스택 — A → B → C 뒤로가기 복귀 · [닫기]는 한 번에 완전 종료 =====
   - 328 의 `.prTargetPickBtn` 내부를 `.prTargetPickLeft`(이름+그룹) + `.prTargetPickCaret`(▾) 로 분리한다.
     (저장·수집 로직은 328 그대로 — 숨은 `.prTarget` input 값만 사용)
   - 프로필 스택:
     · 캐릭터 상세(viewDoc('characters', id))가 열린 상태에서 다른 캐릭터 상세로 이동하면
       이전 캐릭터의 { charId, tab('current'|'branch'), scrollTop } 를 `window.__csCharNavStack` 에 push.
     · Android 뒤로가기(window.handleNativeBack) / Escape / 헤더 ← 버튼: 스택이 있으면 한 단계 pop 복귀.
       스택이 비어 있으면 기존처럼 모달 완전 종료(닫기와 동일).
     · 하위 레이어(그룹형 피커 #prTargetPickerLayer · #rcCharPickerLayer · 드롭다운 · 이미지 확대 · 하위 모달)는
       먼저 닫는다. 프로필 위에 열린 하위 모달(관계 편집·수정 등)은 뒤로가기 시 그 프로필로 복귀하고 스택은 유지.
     · `[닫기]` / 오버레이 탭 / closeModal() 은 스택을 비우고 한 번에 완전 종료.
     · 목록 등에서 직접 캐릭터를 열면(프로필 간 이동이 아닌 경우) 스택 초기화.
     · 순환(A→B→A) 허용 · 최대 20개. */
(function(){
  'use strict';

  const PROFILE_ATTR = 'data-cs-char-profile';
  const MAX_STACK = 20;
  const stack = [];
  window.__csCharNavStack = stack;
  let subContext = null; /* 프로필 위에 열린 하위 모달/다른 문서의 복귀 문맥 { charId, tab, scrollTop } */
  window.__csCharNavSub = null;

  function byId(id){ return document.getElementById(id); }
  function modalEl(){ return byId('modal'); }
  function cardEl(){ return byId('modalCard'); }
  function modalVisible(){
    const m = modalEl();
    return !!(m && !m.classList.contains('hidden') && !m.classList.contains('closing'));
  }
  function profileIdOnCard(){
    const c = cardEl();
    return c ? String(c.getAttribute(PROFILE_ATTR) || '') : '';
  }
  function clearProfileTag(){
    const c = cardEl();
    if(c) c.removeAttribute(PROFILE_ATTR);
  }
  function setProfileTag(id){
    const c = cardEl();
    if(c) c.setAttribute(PROFILE_ATTR, String(id));
  }
  function hasEl(sel){ try{ return !!document.querySelector(sel); }catch(_){ return false; } }

  /* ---------- 현재 캐릭터 상세의 복원 상태 캡처 (293 탭/스크롤 복원과 호환) ---------- */
  function captureProfileState(charId){
    const c = cardEl();
    let tab = 'current', scrollTop = 0;
    if(c){
      scrollTop = Number(c.scrollTop) || 0;
      const tabs = c.querySelector('[data-character-profile-tabs]');
      const active = tabs && tabs.querySelector('.charProfileTab.active');
      if(active && active.dataset && active.dataset.profileTab){
        tab = active.dataset.profileTab === 'branch' ? 'branch' : 'current';
      }
    }
    try{
      if(window.csCharacterBranchProfiles && typeof window.csCharacterBranchProfiles.captureContext === 'function'){
        window.csCharacterBranchProfiles.captureContext(String(charId));
      }
    }catch(_){ }
    return { charId: String(charId), tab: tab, scrollTop: scrollTop, at: Date.now() };
  }

  function applyRestoredState(entry){
    if(!entry || !entry.charId) return;
    setProfileTag(entry.charId);
    try{
      const c = cardEl();
      if(c){
        const tabs = c.querySelector('[data-character-profile-tabs]');
        if(tabs && String(tabs.dataset.characterId) === String(entry.charId)){
          const which = entry.tab === 'branch' ? 'branch' : 'current';
          if(typeof window.csSetCharacterProfileTab === 'function') window.csSetCharacterProfileTab(entry.charId, which);
          const y = Number(entry.scrollTop) || 0;
          const setScroll = function(){
            const c2 = cardEl();
            if(!c2) return;
            const t2 = c2.querySelector('[data-character-profile-tabs]');
            if(!t2 || String(t2.dataset.characterId) !== String(entry.charId)) return;
            try{ c2.scrollTop = y; }catch(_){ }
          };
          setScroll();
          setTimeout(setScroll, 60);
          setTimeout(setScroll, 200);
        }
      }
    }catch(_){ }
    refreshBackButton();
  }

  function pushProfileState(state){
    if(!state || !state.charId) return;
    stack.push(state);
    while(stack.length > MAX_STACK) stack.shift();
    subContext = null;
    window.__csCharNavSub = null;
  }

  /* ---------- 헤더 ← 뒤로 버튼 (스택이 비어 있지 않을 때만) ---------- */
  function refreshBackButton(){
    const c = cardEl();
    if(!c) return;
    const tag = profileIdOnCard();
    const existing = c.querySelector('.csCharNavBack');
    if(!tag || !stack.length){
      if(existing) existing.remove();
      return;
    }
    if(existing) return;
    const head = c.querySelector('.detailHead');
    if(!head) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'csCharNavBack';
    btn.setAttribute('data-cs-char-back', '1');
    btn.setAttribute('aria-label', '이전 캐릭터로 돌아가기');
    btn.setAttribute('title', '이전 캐릭터로 돌아가기');
    btn.textContent = '←';
    btn.addEventListener('click', function(ev){
      if(ev){ try{ ev.preventDefault(); ev.stopPropagation(); }catch(_){ } }
      try{ window.csCharacterProfileBack(); }catch(_){ }
    });
    head.insertBefore(btn, head.firstChild);
  }

  /* ---------- viewDoc 래핑: 프로필 간 이동이면 이전 상태 push ---------- */
  const navPrevViewDoc = window.viewDoc;
  if(typeof navPrevViewDoc === 'function'){
    window.viewDoc = async function(kind, id){
      try{
        if(kind === 'characters'){
          const target = (typeof getDoc === 'function') ? getDoc('characters', id) : null;
          if(target){
            const cur = (modalVisible() || cardEl()) ? profileIdOnCard() : '';
            if(cur && String(cur) !== String(id)){
              /* A → B: A 를 스택에 쌓고 B 를 연다 */
              pushProfileState(captureProfileState(cur));
              clearProfileTag();
            }else if(cur){
              /* 같은 캐릭터 새로 고침 — 스택 유지 */
              clearProfileTag();
              subContext = null; window.__csCharNavSub = null;
            }else if(subContext){
              if(String(subContext.charId) === String(id)){
                /* 하위 모달/다른 문서에서 원래 프로필로 복귀 — 스택 유지 */
                subContext = null; window.__csCharNavSub = null;
                clearProfileTag();
              }else{
                /* 다른 캐릭터를 새로 열기 — 스택 초기화 */
                stack.length = 0; subContext = null; window.__csCharNavSub = null;
                clearProfileTag();
              }
            }else{
              /* 목록 등에서 직접 열기 — 스택 초기화 */
              stack.length = 0;
              clearProfileTag();
            }
          }
        }else{
          /* 캐릭터 프로필 위에 다른 종류 문서를 열면 복귀 문맥만 저장(스택 유지) */
          const curProfile = modalVisible() ? profileIdOnCard() : '';
          if(curProfile){
            subContext = captureProfileState(curProfile);
            window.__csCharNavSub = subContext;
            clearProfileTag();
          }else if(!modalVisible()){
            stack.length = 0; subContext = null; window.__csCharNavSub = null;
            clearProfileTag();
          }
        }
      }catch(_){ }
      const result = await navPrevViewDoc.apply(this, arguments);
      try{
        if(kind === 'characters'){
          const target = (typeof getDoc === 'function') ? getDoc('characters', id) : null;
          if(target){
            setProfileTag(id);
            refreshBackButton();
          }
        }
      }catch(_){ }
      return result;
    };
  }

  /* ---------- openModal 래핑: 프로필 위에 하위 모달이 열리면 복귀 문맥 저장 ---------- */
  const navPrevOpenModal = window.openModal;
  if(typeof navPrevOpenModal === 'function'){
    window.openModal = function(){
      try{
        const cur = modalVisible() ? profileIdOnCard() : '';
        if(cur){
          subContext = captureProfileState(cur);
          window.__csCharNavSub = subContext;
          clearProfileTag();
        }else if(!modalVisible()){
          /* 목록에서 새 모달을 열 때 — 프로필 스택 문맥 정리 */
          stack.length = 0; subContext = null; window.__csCharNavSub = null;
          clearProfileTag();
        }
      }catch(_){ }
      return navPrevOpenModal.apply(this, arguments);
    };
  }

  /* ---------- closeModal 래핑: 완전 종료 시 스택 초기화 ---------- */
  const navPrevCloseModal = window.closeModal;
  if(typeof navPrevCloseModal === 'function'){
    window.closeModal = function(){
      try{
        stack.length = 0;
        subContext = null; window.__csCharNavSub = null;
        clearProfileTag();
        const c = cardEl();
        const old = c && c.querySelector('.csCharNavBack');
        if(old) old.remove();
      }catch(_){ }
      return navPrevCloseModal.apply(this, arguments);
    };
  }

  /* ---------- 뒤로가기 한 단계 ---------- */
  function popCharProfile(){
    if(!stack.length) return false;
    const entry = stack.pop();
    subContext = null; window.__csCharNavSub = null;
    clearProfileTag();
    refreshBackButton();
    const restore = function(){ try{ applyRestoredState(entry); }catch(_){ } };
    try{
      const p = navPrevViewDoc.call(window, 'characters', entry.charId);
      if(p && typeof p.then === 'function') p.then(restore, restore);
      else restore();
    }catch(_){ restore(); }
    return true;
  }

  function returnFromSub(){
    if(!subContext) return false;
    const ctx = subContext;
    subContext = null; window.__csCharNavSub = null;
    clearProfileTag();
    const restore = function(){ try{ applyRestoredState(ctx); }catch(_){ } };
    try{
      const p = navPrevViewDoc.call(window, 'characters', ctx.charId);
      if(p && typeof p.then === 'function') p.then(restore, restore);
      else restore();
    }catch(_){ restore(); }
    return true;
  }

  /* 헤더 ← 버튼용 공개 함수 (스택이 있을 때만 한 단계 복귀) */
  window.csCharacterProfileBack = function(){
    try{
      if(!modalVisible() || !profileIdOnCard()) return false;
      if(!stack.length) return false;
      return popCharProfile();
    }catch(_){ return false; }
  };

  /* ---------- Android 뒤로가기 체인 래핑 (가장 마지막 로드) ---------- */
  const navPrevBack = window.handleNativeBack;
  window.handleNativeBack = function(){
    try{
      /* 1) 그룹형 캐릭터 피커류 — 먼저 닫는다 (프로필/스택 유지) */
      const prLayer = byId('prTargetPickerLayer');
      if(prLayer){
        if(typeof window.prCloseTargetPicker === 'function') window.prCloseTargetPicker();
        else prLayer.remove();
        return 'handled';
      }
      const rcLayer = byId('rcCharPickerLayer');
      if(rcLayer){
        if(typeof window.rcCloseCharPicker === 'function') window.rcCloseCharPicker();
        else rcLayer.remove();
        return 'handled';
      }
      /* 2) 기존 체인이 먼저 닫는 오버레이(드롭다운·이미지 확대 뷰어)는 기존 체인에 맡긴다 */
      if(hasEl('.appSelectOverlay') || byId('csImageViewer')){
        return typeof navPrevBack === 'function' ? navPrevBack.apply(this, arguments) : 'handled';
      }
      /* 3) 캐릭터 프로필이 열려 있을 때 */
      if(modalVisible()){
        if(profileIdOnCard()){
          if(stack.length){ popCharProfile(); return 'handled'; }
          return typeof navPrevBack === 'function' ? navPrevBack.apply(this, arguments) : 'handled';
        }
        /* 프로필 위에 열린 하위 모달 — 먼저 닫고 프로필로 복귀 (스택 유지) */
        if(subContext){ returnFromSub(); return 'handled'; }
      }
      return typeof navPrevBack === 'function' ? navPrevBack.apply(this, arguments) : 'exit';
    }catch(_){
      return typeof navPrevBack === 'function' ? navPrevBack.apply(this, arguments) : 'exit';
    }
  };

  /* ---------- Escape: 뒤로가기와 동일 (하위 레이어 → 스택 pop → 종료) ---------- */
  document.addEventListener('keydown', function(ev){
    if(!ev || ev.key !== 'Escape' || ev.defaultPrevented) return;
    try{
      const prLayer = byId('prTargetPickerLayer');
      const rcLayer = byId('rcCharPickerLayer');
      if(prLayer || rcLayer){
        if(prLayer){
          if(typeof window.prCloseTargetPicker === 'function') window.prCloseTargetPicker();
          else prLayer.remove();
        }
        if(rcLayer){
          if(typeof window.rcCloseCharPicker === 'function') window.rcCloseCharPicker();
          else rcLayer.remove();
        }
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if(!modalVisible()) return;
      if(hasEl('.appSelectOverlay') || byId('csImageViewer')) return;
      if(profileIdOnCard()){
        ev.preventDefault();
        if(stack.length) popCharProfile();
        else if(typeof window.closeModal === 'function') window.closeModal();
        return;
      }
      if(subContext){
        ev.preventDefault();
        returnFromSub();
      }
    }catch(_){ }
  }, true);
})();
