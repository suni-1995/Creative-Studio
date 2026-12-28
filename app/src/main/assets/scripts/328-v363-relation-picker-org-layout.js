/* ===== v3.6.3 (328): 인물 관계 상대 캐릭터 선택 — 그룹형 아코디언 피커 =====
   - 기존 `personRelationEditRow()` 의 평면 <select class="prTarget"> 를
     프로젝트 캐릭터 그룹 아코디언 피커(322 rcCharPickerLayer 패턴 재사용)로 교체한다.
   - 데이터/저장 로직은 그대로: `.prTarget` 값(숨은 input)을 `saveCharacterRelations()` ·
     `collectInlinePersonRelations()` 가 읽고, 기존 관계 편집/저장/삭제 로직 100% 보존.
   - 트리거 버튼: 선택된 상대 캐릭터명 + 그룹명(없으면 '상대 캐릭터 선택').
   - 피커: 그룹별 섹션 + 인원 수(미분류 포함) · 기본 접힘(현재 선택 캐릭터의 그룹은 자동 펼침 + '✓ 선택 중' 배지)
           · 검색 입력(4명 이상 — 입력 시 일치 그룹 자동 펼침, 지우면 사용자 토글 상태 복원)
           · 현재 선택 항목 하이라이트(✓ 선택됨) · 탭 즉시 선택·닫힘.
   - 다크/라이트 모두 322 피커 토큰(--card/--soft/--line/--ink/--muted/--theme) 사용. */
(function(){
  'use strict';

  const LAYER_ID = 'prTargetPickerLayer';
  let prPickState = null; /* { rowEl, charId, currentId, query, openGroups } */

  function trim(v){ return String(v == null ? '' : v).trim(); }
  function attr(v){ return esc(String(v == null ? '' : v)); }

  /* ---------- 그룹 묶음 (322 조직도 캐릭터 피커와 같은 규칙) ---------- */
  function groupNameOf(c){ return trim(c && c.group) || '미분류'; }
  function managedGroupNames(pid){
    return (Array.isArray(db && db.characterGroups) ? db.characterGroups : [])
      .filter(g => g && g.project === pid && trim(g.name))
      .slice()
      .sort((a, b) => (Number(a.created) || 0) - (Number(b.created) || 0) || trim(a.name).localeCompare(trim(b.name), 'ko'))
      .map(g => trim(g.name));
  }
  function groupsFor(chars, pid){
    const map = new Map();
    for (const c of (chars || [])){
      const name = groupNameOf(c);
      const key = 'g:' + name;
      if (!map.has(key)) map.set(key, { key, name, label: name, items: [] });
      map.get(key).items.push(c);
    }
    const order = new Map(managedGroupNames(pid).map((n, i) => [n, i]));
    const groups = [...map.values()];
    groups.sort((a, b) => {
      if (a.name === '미분류' && b.name !== '미분류') return 1;
      if (b.name === '미분류' && a.name !== '미분류') return -1;
      if (a.name === '미분류') return 0;
      const ai = order.has(a.name) ? order.get(a.name) : 99999;
      const bi = order.has(b.name) ? order.get(b.name) : 99999;
      if (ai !== bi) return ai - bi;
      return a.name.localeCompare(b.name, 'ko');
    });
    return groups;
  }
  function othersFor(cid){
    return (db && Array.isArray(db.characters) ? db.characters : [])
      .filter(x => x && x.project === currentProjectId && String(x.id) !== String(cid || ''));
  }

  /* ---------- 트리거 버튼 ---------- */
  function targetButtonInner(targetId){
    /* v3.6.4: 이름+그룹(왼쪽) / ▾ 화살표(오른쪽 끝) 분리 구조 — 스타일 331 */
    const c = targetId ? getDoc('characters', targetId) : null;
    if (c){
      return `<span class="prTargetPickLeft"><span class="prTargetPickName">${esc(trim(c.name) || '이름 없음')}</span><span class="prTargetPickGroup">${esc(groupNameOf(c))}</span></span><span class="prTargetPickCaret" aria-hidden="true">▾</span>`;
    }
    return `<span class="prTargetPickLeft"><span class="prTargetPickName is-empty">상대 캐릭터 선택</span></span><span class="prTargetPickCaret" aria-hidden="true">▾</span>`;
  }
  function refreshTargetButton(row){
    if (!row) return;
    const input = row.querySelector('.prTarget');
    const btn = row.querySelector('.prTargetPickBtn');
    if (!input || !btn) return;
    const val = String(input.value || '');
    btn.innerHTML = targetButtonInner(val);
    btn.classList.toggle('has-target', !!val);
  }

  /* ---------- 피커 DOM ---------- */
  function pickRowHtml(c, g, currentId){
    const id = String(c.id);
    const current = id === String(currentId || '');
    const name = trim(c.name) || '이름 없음';
    const role = trim(c.role);
    const search = (name + ' ' + (role || '') + ' ' + g.label).toLowerCase();
    return `<button type="button" class="rcPickRow prPickRow${current ? ' is-current' : ''}" data-pr-pick-char-row="${attr(id)}" data-pr-pick-char-id="${attr(id)}" data-pr-pick-search="${attr(search)}" aria-pressed="${current ? 'true' : 'false'}" onclick="prSelectRelationTarget('${attr(id)}')">`
      + `<span class="rcPickRowMain"><span class="rcPickRowName">${esc(name)}</span>${role ? `<span class="rcPickRowRole">${esc(role)}</span>` : ''}</span>`
      + (current ? '<span class="rcPickRowState is-current" data-pr-pick-current>✓ 선택됨</span>' : '<span class="rcPickRowState" data-pr-pick-choose>선택</span>')
      + '</button>';
  }
  function pickGroupHtml(g, currentId, openGroups){
    const hasCurrent = g.items.some(c => String(c.id) === String(currentId || ''));
    const open = hasCurrent || !!(openGroups && openGroups[g.key]);
    const rows = g.items.map(c => pickRowHtml(c, g, currentId)).join('');
    return `<details class="rcPickGroup" data-pr-pick-group="${attr(g.key)}" data-pr-pick-group-name="${attr(g.name)}"${open ? ' open' : ''}>`
      + `<summary class="rcPickGroupHead" onclick="prToggleTargetPickerGroup(event,this)"><span class="rcPickGroupName"><b>${esc(g.label)}</b>${hasCurrent ? '<span class="prPickCurrentBadge" data-pr-pick-current-badge>✓ 선택 중</span>' : ''}</span>`
      + `<span class="rcPickGroupMeta"><span class="rcPickGroupCount" data-pr-pick-group-count>${g.items.length}명</span></span></summary>`
      + `<div class="rcPickGroupRows">${rows}</div></details>`;
  }
  function pickDialogHtml(state){
    const others = othersFor(state.charId);
    const groups = groupsFor(others, currentProjectId);
    const showSearch = others.length >= 4;
    const listHtml = others.length
      ? groups.map(g => pickGroupHtml(g, state.currentId, state.openGroups)).join('')
        + '<div class="rcPickEmpty meta hidden" data-pr-pick-empty>검색 결과가 없습니다.</div>'
      : '<div class="rcPickEmpty meta">이 프로젝트에 선택할 수 있는 다른 캐릭터가 없습니다. 캐릭터를 먼저 만들어 주세요.</div>';
    const search = showSearch
      ? `<input class="search rcPickSearch" type="text" data-pr-pick-search-input placeholder="캐릭터 이름 검색" aria-label="캐릭터 검색" value="${attr(state.query || '')}" oninput="prFilterTargetPicker(this.value)">`
      : '';
    const sub = `${groups.length}개 그룹 · 전체 ${others.length}명`;
    const note = others.length ? '그룹을 열고 캐릭터를 누르면 상대가 바로 선택돼요.' : '캐릭터를 먼저 만들어 주세요.';
    return `<div class="rcPickDialog prPickDialog${showSearch ? '' : ' prPickDialogNoSearch'}" data-pr-target-picker-dialog role="dialog" aria-modal="true" aria-label="상대 캐릭터 선택">`
      + `<div class="rcPickHead"><div class="rcPickTitleWrap"><b>상대 캐릭터 선택</b><span class="rcPickSub" data-pr-pick-count>${esc(sub)}</span></div>`
      + `<button type="button" class="rcPickClose" data-pr-target-picker-close aria-label="닫기" onclick="prCloseTargetPicker()">✕</button></div>`
      + `<div class="rcPickNote meta">${esc(note)}</div>`
      + search
      + `<div class="rcPickScroll" data-pr-pick-scroll><div class="rcPickList" data-pr-pick-list>${listHtml}</div></div>`
      + '</div>';
  }

  function filterPicker(){
    const layer = document.getElementById(LAYER_ID);
    if (!layer || !prPickState) return;
    const q = trim(prPickState.query).toLowerCase();
    let visibleTotal = 0;
    layer.querySelectorAll('[data-pr-pick-group]').forEach(group => {
      const key = group.getAttribute('data-pr-pick-group') || '';
      let visible = 0;
      group.querySelectorAll('[data-pr-pick-char-row]').forEach(row => {
        const show = !q || String(row.getAttribute('data-pr-pick-search') || '').includes(q);
        row.classList.toggle('hidden', !show);
        if (show) visible++;
      });
      group.classList.toggle('hidden', visible === 0);
      if (q) group.toggleAttribute('open', visible > 0);
      else group.toggleAttribute('open', !!(prPickState.openGroups && prPickState.openGroups[key]));
      visibleTotal += visible;
    });
    const empty = layer.querySelector('[data-pr-pick-empty]');
    if (empty) empty.classList.toggle('hidden', !q || visibleTotal > 0);
  }

  /* ---------- 열기 / 닫기 / 필터 / 그룹 토글 / 선택 ---------- */
  window.prOpenRelationTargetPicker = function(btn){
    const row = btn && btn.closest ? btn.closest('.personRelationEdit') : null;
    if (!row) return false;
    const cid = row.getAttribute('data-cid') || '';
    const input = row.querySelector('.prTarget');
    const currentId = input ? String(input.value || '') : '';
    const curChar = currentId ? othersFor(cid).find(c => String(c.id) === currentId) : null;
    const openGroups = {};
    if (curChar) openGroups['g:' + groupNameOf(curChar)] = true;
    prPickState = { rowEl: row, charId: cid, currentId: curChar ? currentId : '', query: '', openGroups };
    let layer = document.getElementById(LAYER_ID);
    if (!layer){
      layer = document.createElement('div');
      layer.id = LAYER_ID;
      layer.className = 'rcPickLayer prPickLayer';
      document.body.appendChild(layer);
    }
    layer.innerHTML = pickDialogHtml(prPickState);
    layer.onclick = function(ev){ if (ev && ev.target === layer) window.prCloseTargetPicker(); };
    try {
      const inputEl = layer.querySelector('[data-pr-pick-search-input]');
      if (inputEl && typeof inputEl.focus === 'function') {
        const cur = layer.querySelector('.prPickRow.is-current');
        if (cur && typeof cur.scrollIntoView === 'function') { try { cur.scrollIntoView({ block: 'nearest' }); } catch (_) { } }
      }
    } catch (_) { }
    return true;
  };

  window.prCloseTargetPicker = function(){
    const layer = document.getElementById(LAYER_ID);
    if (layer) layer.remove();
    prPickState = null;
  };

  window.prFilterTargetPicker = function(value){
    if (!prPickState) return;
    prPickState.query = String(value == null ? '' : value);
    filterPicker();
  };

  window.prToggleTargetPickerGroup = function(ev, summary){
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    const group = summary && summary.parentElement;
    if (!group || !prPickState) return;
    const key = group.getAttribute('data-pr-pick-group') || '';
    const next = !group.hasAttribute('open');
    group.toggleAttribute('open', next);
    if (!prPickState.openGroups) prPickState.openGroups = {};
    prPickState.openGroups[key] = next;
  };

  window.prSelectRelationTarget = function(charId){
    if (!prPickState) return;
    const row = prPickState.rowEl;
    const input = row && row.querySelector ? row.querySelector('.prTarget') : null;
    if (!input){ window.prCloseTargetPicker(); return; }
    const id = String(charId || '');
    const c = id ? getDoc('characters', id) : null;
    if (id && !c) return;
    input.value = id;
    try { input.dispatchEvent(new Event('change', { bubbles: true })); } catch (_) { }
    refreshTargetButton(row);
    window.prCloseTargetPicker();
    try {
      const btn = row.querySelector('.prTargetPickBtn');
      if (btn && typeof btn.focus === 'function') { try { btn.focus({ preventScroll: true }); } catch (_) { } }
    } catch (_) { }
  };

  /* Esc 로 피커 닫기 */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', function(ev){
      if (ev && ev.key === 'Escape' && document.getElementById(LAYER_ID)) {
        try { window.prCloseTargetPicker(); } catch (_) { }
      }
    });
  }

  /* ---------- 기존 편집 줄(personRelationEditRow) 오버라이드 ----------
     `.prTarget` 은 숨은 input 으로 유지되어 기존 저장/수집 로직이 그대로 동작한다. */
  window.personRelationEditRow = function(cid, r, others){
    const obj = r || {};
    const isA = obj.a === cid;
    const targetId = isA ? (obj.b || '') : (obj.a || '');
    const dir = obj.direction === 'both' ? 'both' : (isA ? 'out' : 'in');
    const lineStyle = obj.lineStyle === 'dashed' ? 'dashed' : 'solid';
    const cidAttr = attr(cid || '');
    return `<div class="personRelationEdit" data-rel-id="${attr(obj.id || '')}" data-cid="${cidAttr}">`
      + `<input type="hidden" class="prTarget" value="${attr(targetId)}">`
      + `<button type="button" class="prTargetPickBtn${targetId ? ' has-target' : ''}" data-pr-target-btn aria-haspopup="dialog" onclick="prOpenRelationTargetPicker(this)">${targetButtonInner(targetId)}</button>`
      + `<select class="prDir"><option value="both" ${dir === 'both' ? 'selected' : ''}>↔ 양방향</option><option value="out" ${dir === 'out' ? 'selected' : ''}>→ 내가 상대에게</option><option value="in" ${dir === 'in' ? 'selected' : ''}>← 상대가 나에게</option></select>`
      + `<select class="prLineStyle" aria-label="선 스타일"><option value="solid" ${lineStyle === 'solid' ? 'selected' : ''}>— 실선</option><option value="dashed" ${lineStyle === 'dashed' ? 'selected' : ''}>┄ 점선</option></select>`
      + `<input class="prLabel" placeholder="관계명 (예: 소꿉친구)" value="${attr(obj.label || '')}">`
      + `<input class="prNote" placeholder="관계 설명" value="${attr(obj.note || '')}">`
      + '<button class="danger full" onclick="this.parentElement.remove()">이 관계 삭제</button>'
      + '</div>';
  };

  /* addPersonRelationRow / addInlinePersonRelationRow 는 새 줄에 enhanceAllSelects 를 호출한다.
     (숨은 .prTarget 은 select 가 아니므로 영향 없음 · .prDir/.prLineStyle 만 기존 방식대로 강화) */
})();
