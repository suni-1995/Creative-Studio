/* ===== v3.4.2 (325 script): 보드 4건 UI·동작 보강 =====
   ① 캐릭터 프로필 탭 활성 표시(CSS 326)
   ② 체크박스 넘침(CSS 326 — 전역 checkbox/radio 규격)
   ③ 설정 항목 작성·수정 창에서 연 [그룹 관리] — 작성창을 떼어 보관했다가 돌려주어 입력값 유지
   ④ 연재본 편집 툴바 2줄(CSS 326)
   ⑤ 연재본 편집 하단 버튼 — 수정 시 PDF/복제/수정 · TXT/복사/닫기(2줄×3), 처음 작성은 저장만
   ⑥ 캐릭터 상세 하단 버튼 순서 — PDF/복제/수정 · TXT/복사/닫기
   ⑦ 남아 있는 네이티브 select → 창작소 커스텀 셀렉트 · 붙여넣기 prompt → 창작소 스타일 입력 창 · 앱 글꼴 네이티브 동기화
   ⑧ 블로그 별 중앙(CSS 326)
   ⑨ 4자리 PIN 4칸 박스(실제 input 은 그대로 두고 시각만 4칸 박스로) */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- ⑦-1) 앱 글꼴을 네이티브 다이얼로그(알림·확인·종료·폴더 생성)에도 동기화 ---------- */
  try{
    const baseApply = window.applyAppFont;
    if(typeof baseApply === 'function' && !window.__cs342FontSync){
      window.__cs342FontSync = true;
      window.applyAppFont = function(key){
        const r = baseApply.apply(this, arguments);
        try{
          const k = localStorage.getItem('creativeStudioStoryHandFont') || key || 'system';
          if(window.Android && typeof window.Android.setViewerFont === 'function') window.Android.setViewerFont(k);
        }catch(_){ }
        return r;
      };
      try{
        const k = localStorage.getItem('creativeStudioStoryHandFont') || 'system';
        if(window.Android && typeof window.Android.setViewerFont === 'function') window.Android.setViewerFont(k);
      }catch(_){ }
    }
  }catch(_){ }

  /* ---------- ⑦-2) 창작소 스타일 입력 창 (네이티브 prompt 대체) ---------- */
  function cs342Ask(opts){
    opts = opts || {};
    return new Promise(resolve => {
      const prev = $('cs342AskLayer'); if(prev) prev.remove();
      const layer = document.createElement('div');
      layer.id = 'cs342AskLayer';
      layer.className = 'cs342AskLayer';
      const multiline = !!opts.multiline;
      const val = opts.defaultValue == null ? '' : String(opts.defaultValue);
      layer.innerHTML = '<div class="cs342AskCard" role="dialog" aria-modal="true" aria-label="' + esc(opts.title || '입력') + '">'
        + '<h2>' + esc(opts.title || '입력') + '</h2>'
        + (opts.message ? '<p class="cs342AskMessage">' + esc(opts.message) + '</p>' : '')
        + (multiline
            ? '<textarea class="cs342AskInput" id="cs342AskInput" placeholder="' + esc(opts.placeholder || '') + '"></textarea>'
            : '<input type="text" class="cs342AskInput" id="cs342AskInput" placeholder="' + esc(opts.placeholder || '') + '" value="' + esc(val) + '">')
        + '<div class="cs342AskActions"><button type="button" data-cs342-ask="cancel">' + esc(opts.cancelText || '취소') + '</button>'
        + '<button type="button" class="primary" data-cs342-ask="ok">' + esc(opts.confirmText || '확인') + '</button></div></div>';
      document.body.appendChild(layer);
      const input = layer.querySelector('#cs342AskInput');
      let done = false;
      const finish = value => { if(done) return; done = true; layer.remove(); resolve(value); };
      layer.querySelector('[data-cs342-ask="cancel"]').onclick = () => finish(null);
      layer.querySelector('[data-cs342-ask="ok"]').onclick = () => finish(input.value);
      layer.addEventListener('click', e => { if(e.target === layer) finish(null); });
      input.addEventListener('keydown', e => {
        if(e.key === 'Escape'){ e.preventDefault(); finish(null); }
        else if(e.key === 'Enter' && !multiline && !e.isComposing){ e.preventDefault(); finish(input.value); }
      });
      setTimeout(() => { try{ input.focus(); if(input.select) input.select(); }catch(_){ } }, 40);
    });
  }
  window.cs342Ask = cs342Ask;

  /* 붙여넣기 fallback: prompt() 대신 창작소 스타일 입력 창 사용 */
  window.pasteSerialText = async function(){
    const e = $('serialBody'); if(!e) return;
    e.focus();
    try{
      const text = await navigator.clipboard.readText();
      document.execCommand('insertText', false, text);
      try{ updateSerialStats(); }catch(_){ }
      return;
    }catch(_){ }
    const text = await cs342Ask({ title:'붙여넣기', message:'붙여넣을 내용을 입력해 주세요.', multiline:true, placeholder:'붙여넣을 내용', confirmText:'붙여넣기' });
    if(text !== null && text !== undefined){
      e.focus();
      document.execCommand('insertText', false, text);
      try{ updateSerialStats(); }catch(_){ }
    }
  };

  /* ---------- ⑦-3) 남아 있는 네이티브 <select> → 창작소 커스텀 셀렉트 ---------- */
  function upgradeNativeSelects(root){
    const scope = root || document;
    let list;
    if(scope.querySelectorAll) list = scope.querySelectorAll('#modalCard select:not(.appSelectHidden):not([multiple])');
    else return;
    list.forEach(sel => {
      try{
        if(sel.closest('.appSelectPanel')) return;
        const keepDown = sel.getAttribute('onpointerdown');
        syncAppSelect(sel);
        const btn = sel.nextElementSibling;
        if(btn && btn.classList && btn.classList.contains('appSelectButton') && keepDown && !btn.getAttribute('onpointerdown')){
          btn.setAttribute('onpointerdown', keepDown);
        }
      }catch(_){ }
    });
  }

  /* ---------- ⑤ 연재본 편집 하단 버튼 ---------- */
  window.cs342DuplicateSerial = function(id){
    const src = (typeof getDoc === 'function') ? getDoc('serials', id) : null;
    if(!src) return null;
    const now = Date.now();
    let copy;
    try{ copy = JSON.parse(JSON.stringify(src)); }catch(_){ copy = Object.assign({}, src); }
    const titleEl = $('serialTitle'), epEl = $('serialEpisode'), stEl = $('serialStatus'), tagEl = $('serialTags'), bodyEl = $('serialBody');
    copy.id = uid();
    copy.title = (String((titleEl && titleEl.value) || src.title || '연재본').trim() || '연재본') + ' 복사본';
    copy.episode = epEl ? epEl.value : (src.episode || '');
    copy.status = stEl ? stEl.value : (src.status || '초안');
    copy.tags = tagEl ? tagEl.value : (src.tags || '');
    if(bodyEl){
      copy.body = String(bodyEl.innerText || '').replace(/\u00a0/g, ' ');
      try{ copy.bodyHtml = sanitizeSerialHtml(bodyEl.innerHTML || ''); }catch(_){ }
    }
    copy.favorite = false; copy.created = now; copy.updated = now;
    copy.project = src.project || (typeof currentProjectId !== 'undefined' ? currentProjectId : '');
    db.serials.unshift(copy);
    persist();
    try{ renderSerials(); }catch(_){ }
    try{ alert('연재본을 복제했습니다.'); }catch(_){ }
    return copy;
  };

  function enhanceSerialEditor(){
    const card = $('modalCard'); if(!card) return;
    const body = card.querySelector('#serialBody'); if(!body) return;
    const stack = body.closest('.stack'); if(!stack) return;
    const foot = stack.querySelector(':scope>.right') || card.querySelector('.right'); if(!foot) return;
    if(foot.dataset.cs342SerialFooter === '1') return;
    const saveBtn = [...foot.querySelectorAll(':scope>button')].find(b => (b.textContent || '').trim() === '저장');
    if(!saveBtn) return;
    const m = (saveBtn.getAttribute('onclick') || '').match(/saveSerial\('([^']+)'\)/);
    const id = m ? m[1] : '';
    const existing = !!(id && typeof getDoc === 'function' && getDoc('serials', id));
    foot.dataset.cs342SerialFooter = '1';

    // 제목 행: 삭제 버튼(기존 항목)을 제목 오른쪽에 보존
    const h2 = stack.querySelector(':scope>h2');
    let head = stack.querySelector(':scope>.csSerialHead');
    if(h2 && !head){
      head = document.createElement('div'); head.className = 'csSerialHead';
      h2.parentNode.insertBefore(head, h2); head.appendChild(h2);
    }
    const actions = stack.querySelector(':scope>.serialActions');
    if(actions) actions.remove();

    if(!existing){
      // 처음 작성: 저장 버튼만
      foot.classList.remove('csSerialSixFooter');
      foot.classList.add('csSerialSaveOnly');
      saveBtn.textContent = '저장';
      foot.replaceChildren(saveBtn);
      return;
    }
    const delBtn = [...foot.querySelectorAll(':scope>button')].find(b => (b.textContent || '').trim() === '삭제');
    if(delBtn && head && !head.querySelector('.csSerialDelete')){
      delBtn.className = 'csSerialDelete'; delBtn.type = 'button'; delBtn.textContent = '삭제';
      head.appendChild(delBtn);
    }
    const mk = (label, cls, onclick) => {
      const b = document.createElement('button'); b.type = 'button';
      if(cls) b.className = cls; b.textContent = label; b.setAttribute('onclick', onclick); return b;
    };
    const pdf = mk('PDF', '', "exportSerialFromEditor('" + id + "','pdf')");
    const dup = mk('복제', '', "cs342DuplicateSerial('" + id + "')");
    const edit = mk('수정', 'primary', "saveSerial('" + id + "')");
    const txt = mk('TXT', '', "exportSerialFromEditor('" + id + "','txt')");
    const copy = mk('복사', '', 'copySerialText()');
    const close = mk('닫기', '', 'closeModal()');
    foot.replaceChildren(pdf, dup, edit, txt, copy, close);
    foot.classList.remove('csSerialSaveOnly');
    foot.classList.add('csSerialSixFooter', 'fix26StickyEditFooter');
  }
  const baseNewSerial342 = window.newSerial;
  if(typeof baseNewSerial342 === 'function'){
    window.newSerial = function(){
      const r = baseNewSerial342.apply(this, arguments);
      const run = () => { try{ enhanceSerialEditor(); }catch(_){ } };
      run(); setTimeout(run, 30); setTimeout(run, 140);
      return r;
    };
  }

  /* ---------- ⑥ 캐릭터 상세 하단 버튼 순서 ---------- */
  function reorderCharacterFooter(){
    const card = $('modalCard'); if(!card) return;
    const foot = card.querySelector('.detailFooter'); if(!foot) return;
    if(foot.dataset.cs342CharOrder === '1') return;
    const btns = [...foot.querySelectorAll(':scope>button')];
    const pick = t => btns.find(b => (b.textContent || '').trim() === t);
    const pdf = pick('PDF'), dup = pick('복제'), edit = pick('수정'), txt = pick('TXT'), copy = pick('복사'), close = pick('닫기');
    if(!(pdf && dup && edit && txt && copy && close)) return;
    edit.classList.add('primary');
    foot.replaceChildren(pdf, dup, edit, txt, copy, close);
    foot.dataset.cs342CharOrder = '1';
  }
  const baseViewDoc342 = window.viewDoc;
  if(typeof baseViewDoc342 === 'function'){
    window.viewDoc = async function(kind, id){
      const r = await baseViewDoc342.apply(this, arguments);
      if(kind === 'characters'){
        reorderCharacterFooter(); setTimeout(reorderCharacterFooter, 80);
      }
      return r;
    };
  }

  /* ---------- ③ 설정 작성창에서 연 그룹 관리 — 작성창 보관 후 복귀 ---------- */
  (function(){
    let stash = null, restoreTimer = null;
    function editorPark(){
      let park = $('cs342EditorPark');
      if(!park){ park = document.createElement('div'); park.id = 'cs342EditorPark'; park.style.display = 'none'; document.body.appendChild(park); }
      return park;
    }
    function settingsEditorCard(){
      const card = $('modalCard'), modal = $('modal');
      if(!card || !modal || modal.classList.contains('hidden')) return null;
      if(!card.querySelector('#stitle') || !card.querySelector('#sgroup')) return null;
      return card;
    }
    function modalLooksLikeGroupManager(card){
      if(!card) return false;
      if(card.querySelector('#settingGroupCategory,#settingsGroupRows,#groupEditorName')) return true;
      return [...card.querySelectorAll('h2')].some(h => /그룹/.test(h.textContent || ''));
    }
    function refreshEditorGroupSelect(root){
      const sel = root && root.querySelector('#sgroup'); if(!sel) return;
      const prev = sel.value || '';
      let html = '';
      try{ html = typeof managedGroupOptions === 'function' ? managedGroupOptions('settings', prev) : ''; }catch(_){ html = ''; }
      if(!html) return;
      sel.innerHTML = html;
      if([...sel.options].some(o => o.value === prev)) sel.value = prev;
      else if(prev){
        sel.insertAdjacentHTML('beforeend', '<option value="' + esc(prev) + '">' + esc(prev) + ' (기존 소속 · 변경 필요)</option>');
        sel.value = prev;
      }
      try{ syncAppSelect(sel); }catch(_){ }
    }
    function restoreEditor(){
      clearTimeout(restoreTimer); restoreTimer = null;
      if(!stash) return;
      const card = $('modalCard'); const st = stash;
      if(!card){ stash = null; return; }
      if(!modalLooksLikeGroupManager(card)){ stash = null; return; } // 사이에 다른 창이 열렸으면 되돌리지 않음
      stash = null;
      card.replaceChildren(st.node);
      const park = $('cs342EditorPark'); if(park && !park.children.length) park.remove();
      try{ refreshEditorGroupSelect(st.node); }catch(_){ }
      card.scrollTop = st.scrollTop || 0;
      setTimeout(() => { try{ if(card.firstElementChild === st.node) card.scrollTop = st.scrollTop || 0; }catch(_){ } }, 40);
    }
    const baseOpen = window.openManagedGroupManager;
    if(typeof baseOpen === 'function'){
      window.openManagedGroupManager = function(kind){
        if(stash){
          clearTimeout(restoreTimer); restoreTimer = null;
          if(kind === 'settings'){
            const card = $('modalCard');
            if(card && card.querySelector('#settingGroupCategory')){
              return baseOpen.apply(this, arguments); // 그룹 관리 화면 유지(수정 저장 후 재진입)
            }
          }
        }
        if(kind === 'settings'){
          const ed = settingsEditorCard();
          if(ed && !stash){
            const node = ed.firstElementChild;
            if(node){
              stash = { node: node, scrollTop: Number(ed.scrollTop) || 0 };
              try{ editorPark().appendChild(node); }catch(_){ }
              try{ ed.scrollTop = 0; }catch(_){ }
              return baseOpen.apply(this, arguments);
            }
          }
        }
        return baseOpen.apply(this, arguments);
      };
    }
    const baseClose = window.closeModal;
    window.closeModal = function(){
      if(stash){
        const card = $('modalCard');
        if(modalLooksLikeGroupManager(card)){
          clearTimeout(restoreTimer);
          restoreTimer = setTimeout(restoreEditor, 70);
          return;
        }
        stash = null;
      }
      return baseClose.apply(this, arguments);
    };
  })();

  /* ---------- ⑨ 4자리 PIN 4칸 박스 ---------- */
  let pinPatchQueued = false, selectUpgradeQueued = false;
  function queuePinPatch(){
    if(pinPatchQueued) return; pinPatchQueued = true;
    setTimeout(() => { pinPatchQueued = false; try{ patchPins(); }catch(_){ } }, 0);
  }
  function queueSelectUpgrade(){
    if(selectUpgradeQueued) return; selectUpgradeQueued = true;
    setTimeout(() => { selectUpgradeQueued = false; try{ upgradeNativeSelects(document); }catch(_){ } }, 0);
  }
  const PIN_IDS = ['pLockPin', 'pLockPinConfirm', 'projectPinGateInput'];
  function pinDigits(v){ return String(v == null ? '' : v).replace(/\D/g, '').slice(0, 4); }
  function syncPin(input){
    if(!input) return;
    const wrap = input.closest ? input.closest('.csPinWrap') : null; if(!wrap) return;
    const val = pinDigits(input.value);
    const mask = String(input.type || '').toLowerCase() === 'password';
    const focused = document.activeElement === input;
    wrap.classList.toggle('is-focused', focused);
    const cells = wrap.querySelectorAll('.csPinBox');
    cells.forEach((cell, i) => {
      const has = i < val.length;
      const want = has ? (mask ? '●' : val[i]) : '';
      if(cell.textContent !== want) cell.textContent = want;
      const cls = cell.classList;
      if(cls.contains('is-filled') !== has) cls.toggle('is-filled', has);
      if(cls.contains('is-masked') !== mask) cls.toggle('is-masked', mask);
      const cur = focused && i === val.length && val.length < 4;
      if(cls.contains('is-current') !== cur) cls.toggle('is-current', cur);
    });
    const err = document.getElementById('projectPinGateError');
    const isErr = !!(wrap.dataset.csPinFor === 'projectPinGateInput' && err && String(err.textContent || '').trim());
    if(wrap.classList.contains('is-error') !== isErr) wrap.classList.toggle('is-error', isErr);
  }
  function syncAllPins(){
    const modal = $('modal'); if(!modal) return;
    modal.querySelectorAll('.csPinWrap').forEach(w => syncPin(w.querySelector('input.csPinNative')));
  }
  function ensurePinBoxes(input){
    if(!input || input.dataset.csPinBoxes === '1') return;
    const parent = input.parentNode; if(!parent) return;
    input.dataset.csPinBoxes = '1';
    const wrap = document.createElement('div');
    wrap.className = 'csPinWrap';
    wrap.dataset.csPinFor = input.id || '';
    parent.insertBefore(wrap, input);
    wrap.appendChild(input);
    input.classList.add('csPinNative');
    const boxes = document.createElement('div');
    boxes.className = 'csPinBoxes';
    boxes.setAttribute('aria-hidden', 'true');
    for(let i = 0; i < 4; i++){
      const cell = document.createElement('span');
      cell.className = 'csPinBox';
      cell.dataset.csPinIndex = String(i);
      boxes.appendChild(cell);
    }
    wrap.appendChild(boxes);
    ['input', 'focus', 'click', 'keyup', 'change', 'paste'].forEach(ev => {
      input.addEventListener(ev, () => { syncPin(input); setTimeout(() => syncPin(input), 0); });
    });
    input.addEventListener('blur', () => setTimeout(() => syncPin(input), 0));
    syncPin(input);
  }
  function patchPins(){
    const modal = $('modal'); if(!modal) return;
    PIN_IDS.forEach(id => { const el = modal.querySelector('input#' + id); if(el) ensurePinBoxes(el); });
    syncAllPins();
  }
  try{
    const modal = $('modal');
    if(modal && typeof MutationObserver !== 'undefined'){
      const pinObs = new MutationObserver(muts => {
        // 우리가 그린 PIN 박스 내부의 텍스트 변경은 무시해 무한 순환을 막는다.
        if(muts && muts.every(m => m.target && m.target.closest && m.target.closest('.csPinWrap'))) return;
        queuePinPatch();
      });
      pinObs.observe(modal, { childList: true, subtree: true });
    }
    const baseSubmitPin = window.submitProjectPin;
    if(typeof baseSubmitPin === 'function'){
      window.submitProjectPin = async function(){
        try{ return await baseSubmitPin.apply(this, arguments); }
        finally{ setTimeout(syncAllPins, 0); setTimeout(syncAllPins, 60); }
      };
    }
    setInterval(() => {
      const modal = $('modal');
      if(modal && !modal.classList.contains('hidden') && modal.querySelector('.csPinWrap')) syncAllPins();
    }, 220);
    patchPins();
  }catch(_){ }

  /* ---------- 모달이 열릴 때마다: 남은 네이티브 select 승격 · PIN 박스 · 연재본 ---------- */
  try{
    const modal = $('modal');
    if(modal && typeof MutationObserver !== 'undefined'){
      const modalObs = new MutationObserver(() => { queueSelectUpgrade(); });
      modalObs.observe(modal, { childList: true, subtree: true });
    }
    const baseOpenModal342 = window.openModal;
    if(typeof baseOpenModal342 === 'function'){
      window.openModal = function(){
        const r = baseOpenModal342.apply(this, arguments);
        setTimeout(() => { queueSelectUpgrade(); queuePinPatch(); }, 0);
        return r;
      };
    }
    setTimeout(() => { queueSelectUpgrade(); queuePinPatch(); }, 0);
  }catch(_){ }
})();
