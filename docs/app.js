(() => {
  const PREFIX = 'cs_item_';
  const KINDS = [
    { id: 'all', label: '전체' },
    { id: 'settings', label: '설정·세계관' },
    { id: 'characters', label: '캐릭터' },
    { id: 'relations', label: '관계도' },
    { id: 'characterRelations', label: '캐릭터 간 관계' },
    { id: 'organization', label: '조직도' },
    { id: 'timeline', label: '타임라인' },
    { id: 'stories', label: '장문' },
    { id: 'serials', label: '연재본' },
    { id: 'sseol', label: '썰·썰타래' }
  ];

  const KIND_MAP = Object.fromEntries(KINDS.map(k => [k.id, k.label]));

  let items = [];
  let activeTab = 'all';
  let searchQuery = '';
  let editingUid = null;
  let rightMode = 'edit';
  let confirmDeleteUid = null;
  let pendingConfirm = null;

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function makeUid() {
    return Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  const IDEA_STATUSES = ['아이디어', '검토중', '확정', '보류', '폐기'];
  const DRAFT_STATUSES = ['초안','완성'];
  const SERIAL_STATUSES = ['초안','퇴고중','완성','보류'];
  const statusesFor = kind => ['settings','stories','timeline'].includes(kind)?DRAFT_STATUSES:kind==='serials'?SERIAL_STATUSES:IDEA_STATUSES;
  const COMMON_STATUS_KINDS = new Set(['settings', 'characters', 'relations', 'organization', 'timeline', 'stories']);
  const commonStatus = (kind,value) => {const a=statusesFor(kind);if(a.includes(value))return value;if(a===DRAFT_STATUSES&&['확정','완료'].includes(value))return '완성';if(a===IDEA_STATUSES&&value==='완성')return '확정';return a[0];};

  function defaultDataForKind(kind) {
    switch (kind) {
      case 'settings':
        return { kind, status: '초안', key: '', title: '', type: '세계관', group: '', body: '', tags: [] };
      case 'characters':
        return { kind, status: '아이디어', key: '', name: '', group: '', alias: '', age: '', role: '', raceKey: '', regionKey: '', body: '', tags: [] };
      case 'relations':
        return { kind, status: '아이디어', key: '', title: '', relationKind: '', members: [], body: '', tags: [] };
      case 'characterRelations':
        return { kind, label: '', a: '', b: '', direction: '양방향', body: '' };
      case 'organization':
        return { kind, status: '아이디어', key: '', title: '', ranks: [''], rankNotes: [''], body: '', tags: [] };
      case 'timeline':
        return { kind, status: '초안', title: '', category: '', dateLabel: '', order: 1, body: '', tags: [] };
      case 'stories':
        return { kind, status: '초안', title: '', folder: '', body: '', tags: [] };
      case 'serials':
        return { kind, title: '', folder: '', episode: '1화', status: '초안', body: '', tags: [] };
      case 'sseol':
        return { kind, title: '', posts: [''] };
      default:
        return { kind: 'stories', title: '', folder: '', body: '', tags: [] };
    }
  }

  function loadItems() {
    const loaded = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(PREFIX)) continue;
      try {
        const parsed = JSON.parse(localStorage.getItem(k));
        if (parsed && parsed.uid && parsed.data) loaded.push(parsed);
      } catch (_) {}
    }
    loaded.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    items = loaded;
  }

  function saveItem(item) {
    item.updatedAt = Date.now();
    localStorage.setItem(PREFIX + item.uid, JSON.stringify(item));
  }

  function deleteItemStorage(uid) {
    localStorage.removeItem(PREFIX + uid);
  }

  function itemDisplayTitle(item) {
    const d = item.data;
    return d.title || d.name || d.label || '(제목 없음)';
  }

  function itemDisplaySub(item) {
    const d = item.data;
    if (d.kind === 'characterRelations') {
      const aName = findNameByKey(d.a) || d.a || '?';
      const bName = findNameByKey(d.b) || d.b || '?';
      return `${aName} ${d.direction ? `(${d.direction}) ` : '↔ '}${bName}${d.body ? ' · ' + d.body : ''}`;
    }
    if (d.kind === 'sseol') {
      return (d.posts || []).filter(Boolean).join(' / ') || '타래 없음';
    }
    const meta = [d.type, d.group, d.folder, d.category, d.alias, d.role, d.episode, d.dateLabel, d.relationKind].filter(Boolean).join(' · ');
    return meta ? `${meta}${d.body ? ' — ' + d.body : ''}` : (d.body || '내용 없음');
  }

  function findNameByKey(key) {
    if (!key) return '';
    const found = items.find(it => it.data.key === key);
    return found ? (found.data.name || found.data.title || key) : '';
  }

  function directionCode(value) {
    switch (String(value || '').trim()) {
      case '': case '양방향': case 'both': return 'both';
      case 'A→B': case 'out': return 'out';
      case 'B→A': return 'reverse';
      default: return null;
    }
  }

  function cleanItemForExport(item) {
    const d = item.data;
    const out = { kind: d.kind };
    if (COMMON_STATUS_KINDS.has(d.kind)) out.status = commonStatus(d.kind,d.status);
    if (d.key && String(d.key).trim()) out.key = String(d.key).trim();

    if (d.kind === 'settings') {
      out.title = d.title || '';
      if (d.type) out.type = d.type;
      if (d.group && String(d.group).trim()) out.group = String(d.group).trim();
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'characters') {
      out.name = d.name || '';
      if (d.group && String(d.group).trim()) out.group = String(d.group).trim();
      if (d.alias) out.alias = d.alias;
      if (d.age) out.age = d.age;
      if (d.role) out.role = d.role;
      if (d.raceKey && String(d.raceKey).trim()) out.raceKey = String(d.raceKey).trim();
      if (d.regionKey && String(d.regionKey).trim()) out.regionKey = String(d.regionKey).trim();
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'relations') {
      out.title = d.title || '';
      if (d.relationKind) out.relationKind = d.relationKind;
      out.members = (d.members || []).map(k => String(k).trim()).filter(Boolean);
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'characterRelations') {
      out.label = d.label || '';
      out.a = String(d.a || '').trim();
      out.b = String(d.b || '').trim();
      const direction = directionCode(d.direction);
      if (direction === 'reverse') {
        [out.a, out.b] = [out.b, out.a];
        out.direction = 'out';
      } else {
        out.direction = direction || d.direction;
      }
      out.body = d.body || '';
    } else if (d.kind === 'organization') {
      out.title = d.title || '';
      const pairs = (d.ranks || []).map((rank, i) => [rank, (d.rankNotes || [])[i] || ''])
        .filter(([rank]) => rank.trim() !== '');
      out.ranks = pairs.map(([rank]) => rank);
      out.rankNotes = pairs.map(([, note]) => note);
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'timeline') {
      out.title = d.title || '';
      if (d.category && String(d.category).trim()) out.category = String(d.category).trim();
      if (d.dateLabel) out.dateLabel = d.dateLabel;
      if (d.order !== '' && d.order !== undefined && d.order !== null) {
        const n = Number(d.order);
        out.order = Number.isNaN(n) ? d.order : n;
      }
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'stories') {
      out.title = d.title || '';
      if (d.folder && String(d.folder).trim()) out.folder = String(d.folder).trim();
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'serials') {
      out.title = d.title || '';
      if (d.folder && String(d.folder).trim()) out.folder = String(d.folder).trim();
      if (d.episode) out.episode = d.episode;
      if (d.status) out.status = d.status;
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'sseol') {
      out.title = d.title || '';
      out.posts = (d.posts || []).filter(s => s !== '');
    }
    return out;
  }

  function buildExportPayload() {
    const selected = items.filter(it => it.selected);
    return {
      format: 'creative-studio-import',
      version: 1,
      items: selected.map(cleanItemForExport)
    };
  }

  function validateExportPayload(payload) {
    const errors = [];
    let jsonText = '';
    let parsed = null;
    try {
      jsonText = JSON.stringify(payload, null, 2);
      parsed = JSON.parse(jsonText);
    } catch (err) {
      return { ok: false, errors: ['JSON 문법 오류가 발생했어요.'], summaryText: '', jsonText: '' };
    }

    if (!parsed || parsed.format !== 'creative-studio-import' || parsed.version !== 1) {
      errors.push('창작소 규격(format/version)이 올바르지 않아요.');
    }
    if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
      errors.push('내보낼 항목이 0개예요. 최소 1개 이상 선택해 주세요.');
      return { ok: false, errors, summaryText: '선택된 항목 없음', jsonText };
    }

    const SETTING_TYPES = ['세계관', '지역', '조직', '종족', '아이템', '분류', '기타'];
    const keysInExport = new Map();
    const duplicateKeys = new Set();
    parsed.items.forEach(it => {
      if (!it.key) return;
      if (keysInExport.has(it.key)) duplicateKeys.add(it.key);
      keysInExport.set(it.key, it);
    });
    duplicateKeys.forEach(k => errors.push(`중복된 참조 키(key)가 있어요: ${k}`));

    function checkRef(key, kind, label, settingType) {
      if (!key) return;
      const target = keysInExport.get(key);
      if (!target) errors.push(`[${label}] 연결 항목(${key})이 선택 목록에 없어요.`);
      else if (target.kind !== kind || (settingType && target.type !== settingType)) {
        errors.push(`[${label}] 연결 항목(${key})의 종류가 올바르지 않아요.`);
      }
    }

    const settingGroupTypes = new Map();
    const kindCounts = {};

    parsed.items.forEach((it, idx) => {
      const label = it.title || it.name || it.label || `${idx + 1}번째 항목`;
      const kLabel = KIND_MAP[it.kind] || it.kind;
      kindCounts[kLabel] = (kindCounts[kLabel] || 0) + 1;
      if (!KINDS.some(k => k.id !== 'all' && k.id === it.kind)) errors.push(`[${label}] 지원하지 않는 항목 종류예요.`);

      if (it.kind === 'settings') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 설정 제목(title)이 비어 있어요.`);
        if (!String(it.body || '').trim()) errors.push(`[${label}] 설정 본문(body)이 비어 있어요.`);
        if (it.type && !SETTING_TYPES.includes(it.type)) {
          errors.push(`[${label}] 설정 유형(${it.type})은 세계관·지역·조직·종족·아이템·분류·기타 중 하나여야 해요.`);
        }
        if (it.group && String(it.group).trim()) {
          const g = String(it.group).trim();
          const t = it.type || '기타';
          if (settingGroupTypes.has(g) && settingGroupTypes.get(g) !== t) {
            errors.push(`[${label}] 다른 설정 유형(${settingGroupTypes.get(g)} / ${t})에서 같은 그룹명("${g}")을 쓰면 안 돼요.`);
          } else {
            settingGroupTypes.set(g, t);
          }
        }
      } else if (it.kind === 'characters') {
        if (!String(it.name || '').trim()) errors.push(`[${label}] 캐릭터 이름(name)이 비어 있어요.`);
        if (!String(it.body || '').trim()) errors.push(`[${label}] 캐릭터 본문(body)이 비어 있어요.`);
        checkRef(it.raceKey, 'settings', label, '종족');
        checkRef(it.regionKey, 'settings', label, '지역');
      } else if (it.kind === 'relations') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 관계도 제목(title)이 비어 있어요.`);
        if ((!it.members || !it.members.length) && !String(it.body || '').trim()) {
          errors.push(`[${label}] 참여 캐릭터나 본문을 입력해 주세요.`);
        }
        (it.members || []).forEach(m => {
          checkRef(m, 'characters', label);
        });
      } else if (it.kind === 'characterRelations') {
        if (!String(it.label || '').trim()) errors.push(`[${label}] 관계 라벨(label)이 비어 있어요.`);
        if (!it.a || !it.b) errors.push(`[${label}] 캐릭터 A와 B를 모두 선택해 주세요.`);
        checkRef(it.a, 'characters', label);
        checkRef(it.b, 'characters', label);
        if (!['out', 'both'].includes(it.direction)) errors.push(`[${label}] 관계 방향을 확인해 주세요.`);
        if (!String(it.body || '').trim()) errors.push(`[${label}] 관계 설명(body)이 비어 있어요.`);
      } else if (it.kind === 'organization') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 조직명(title)이 비어 있어요.`);
        if ((!it.ranks || !it.ranks.length) && !String(it.body || '').trim()) {
          errors.push(`[${label}] 직급이나 본문을 입력해 주세요.`);
        }
      } else if (it.kind === 'timeline') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 사건 제목(title)이 비어 있어요.`);
        if (!String(it.body || '').trim()) errors.push(`[${label}] 사건 본문(body)이 비어 있어요.`);
      } else if (it.kind === 'stories' || it.kind === 'serials') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 제목(title)이 비어 있어요.`);
        if (it.folder && /[\\/]/.test(it.folder)) errors.push(`[${label}] 폴더명(${it.folder})에는 중첩 폴더(/, \\)를 쓸 수 없어요.`);
        if (!String(it.body || '').trim()) errors.push(`[${label}] 본문(body)이 비어 있어요.`);
      } else if (it.kind === 'sseol') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 썰 제목(title)이 비어 있어요.`);
        if (!it.posts || !it.posts.length) errors.push(`[${label}] 타래(posts)가 최소 1개 이상 필요해요.`);
      }
    });

    const summaryParts = Object.entries(kindCounts).map(([k, n]) => `${k} ${n}개`);
    const summaryText = `${summaryParts.join(', ')} (총 ${parsed.items.length}개)`;
    return { ok: errors.length === 0, errors, summaryText, jsonText };
  }

  function findMissingDependencies() {
    const selected = items.filter(it => it.selected);
    const selectedKeys = new Set(selected.map(it => it.data.key).filter(Boolean));
    const neededKeys = new Set();

    selected.forEach(it => {
      const d = it.data;
      if (d.kind === 'characters') {
        if (d.raceKey) neededKeys.add(d.raceKey);
        if (d.regionKey) neededKeys.add(d.regionKey);
      } else if (d.kind === 'relations') {
        (d.members || []).forEach(k => k && neededKeys.add(k));
      } else if (d.kind === 'characterRelations') {
        if (d.a) neededKeys.add(d.a);
        if (d.b) neededKeys.add(d.b);
      }
    });

    const unselectedMatches = [];
    const unresolvedKeys = [];
    neededKeys.forEach(k => {
      if (selectedKeys.has(k)) return;
      const match = items.find(it => it.data.key === k);
      if (match) unselectedMatches.push(match);
      else unresolvedKeys.push(k);
    });
    return { unselectedMatches, unresolvedKeys };
  }

  function filteredItems() {
    const q = searchQuery.trim().toLowerCase();
    return items.filter(it => {
      if (activeTab !== 'all' && it.data.kind !== activeTab) return false;
      if (!q) return true;
      const hay = JSON.stringify(it.data).toLowerCase();
      return hay.includes(q);
    });
  }

  function renderTabs() {
    const wrap = $('kindTabs');
    wrap.innerHTML = '';
    KINDS.forEach(k => {
      const count = k.id === 'all' ? items.length : items.filter(it => it.data.kind === k.id).length;
      const btn = document.createElement('button');
      btn.className = 'tab-chip' + (activeTab === k.id ? ' active' : '');
      btn.innerHTML = `${k.label} <span class="tab-count">${count}</span>`;
      btn.onclick = () => {
        activeTab = k.id;
        renderAll();
      };
      wrap.appendChild(btn);
    });
  }

  function renderDepBanner() {
    const banner = $('depBanner');
    const { unselectedMatches, unresolvedKeys } = findMissingDependencies();
    let html = '';
    if (unselectedMatches.length) {
      html += `<div class="notice notice-ok">
        <span>연결된 참조 항목 ${unselectedMatches.length}개가 아직 선택되지 않았어요.</span>
        <button class="btn btn-sm" id="includeDepsBtn">같이 포함하기</button>
      </div>`;
    }
    if (unresolvedKeys.length) {
      html += `<div class="notice notice-warn">
        <span>존재하지 않는 참조 키: <code>${escapeHtml(unresolvedKeys.join(', '))}</code></span>
      </div>`;
    }
    banner.innerHTML = html;
    const btn = $('includeDepsBtn');
    if (btn) {
      btn.onclick = () => {
        unselectedMatches.forEach(it => {
          it.selected = true;
          saveItem(it);
        });
        showToast(`연결 항목 ${unselectedMatches.length}개를 포함했어요`);
        renderAll();
      };
    }
  }

  function updateSelectionButtons() {
    const selectedCount = items.filter(it => it.selected).length;
    const delSel = $('deleteSelectedBtn');
    if (delSel) {
      delSel.textContent = selectedCount ? `선택 삭제 (${selectedCount})` : '선택 삭제';
      delSel.disabled = selectedCount === 0;
    }
    const delAll = $('deleteAllBtn');
    if (delAll) delAll.disabled = items.length === 0;
  }

  function renderList() {
    const list = $('itemList');
    const visible = filteredItems();
    $('listCount').textContent = `${visible.length} / ${items.length}`;
    $('selCount').textContent = items.filter(it => it.selected).length;
    updateSelectionButtons();

    if (!visible.length) {
      list.innerHTML = `<div class="empty-box">
        <p>${items.length ? '조건에 맞는 항목이 없어요.' : '아직 등록된 창작 데이터가 없어요.<br>새 항목을 만들거나 기존 .zip · .json 파일을 가져와 보세요!'}</p>
        <div class="empty-actions">
          <button class="btn btn-primary btn-sm" id="emptyNewBtn">+ 새 항목 만들기</button>
          ${items.length ? '' : '<button class="btn btn-sm" id="sampleBtn">예시 2개 넣어보기</button>'}
        </div>
      </div>`;
      if ($('emptyNewBtn')) $('emptyNewBtn').onclick = createNewItem;
      if ($('sampleBtn')) $('sampleBtn').onclick = loadSampleItems;
      return;
    }

    list.innerHTML = '';
    visible.forEach(item => {
      const d = item.data;
      const card = document.createElement('div');
      card.className = 'item-card' + (editingUid === item.uid ? ' editing' : '');

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'item-check';
      cb.checked = !!item.selected;
      cb.onclick = (e) => {
        e.stopPropagation();
        item.selected = cb.checked;
        saveItem(item);
        renderDepBanner();
        updateExportBar();
        if (rightMode === 'json') renderPane();
      };

      const main = document.createElement('div');
      main.className = 'item-main';
      const tagsHtml = (d.tags || []).slice(0, 4).map(t => `<span class="tag-pill">#${escapeHtml(t)}</span>`).join('');
      const keyHtml = d.key ? `<span class="key-badge">${escapeHtml(d.key)}</span>` : '';
      main.innerHTML = `
        <div class="item-top">
          <span class="kind-badge">${KIND_MAP[d.kind] || d.kind}</span>
          ${keyHtml}
          <span class="item-title">${escapeHtml(itemDisplayTitle(item))}</span>
        </div>
        <div class="item-sub">${escapeHtml(itemDisplaySub(item))}</div>
        ${tagsHtml ? `<div class="item-tags">${tagsHtml}</div>` : ''}
      `;

      card.onclick = () => {
        editingUid = item.uid;
        rightMode = 'edit';
        confirmDeleteUid = null;
        renderAll();
      };

      card.appendChild(cb);
      card.appendChild(main);
      list.appendChild(card);
    });
  }

  function ensureKey(targetItem, prefix) {
    if (!targetItem) return '';
    if (targetItem.data.key && String(targetItem.data.key).trim()) {
      return String(targetItem.data.key).trim();
    }
    const existing = new Set(items.map(it => String(it.data.key || '').trim()).filter(Boolean));
    let idx = 1;
    let candidate = `${prefix}_${idx}`;
    while (existing.has(candidate)) {
      idx++;
      candidate = `${prefix}_${idx}`;
    }
    targetItem.data.key = candidate;
    saveItem(targetItem);
    return candidate;
  }

  function renderPane() {
    $('modeEditBtn').classList.toggle('active', rightMode === 'edit');
    $('modeJsonBtn').classList.toggle('active', rightMode === 'json');
    const body = $('paneBody');

    if (rightMode === 'json') {
      $('paneTitle').textContent = 'ZIP에 담길 JSON 미리보기 · 검증';
      const payload = buildExportPayload();
      const check = validateExportPayload(payload);
      const statusHtml = check.ok
        ? `<div class="notice notice-ok"><span>✓ 검증 통과: ${escapeHtml(check.summaryText)}</span></div>`
        : `<div class="notice notice-warn validation-notice">
            <strong>내보내기 전 확인이 필요해요</strong>
            <ul class="validation-errors">${check.errors.map(e => `<li>${escapeHtml(e)}</li>`).join('')}</ul>
          </div>`;
      body.innerHTML = `
        ${statusHtml}
        <div class="hint">내보내면 이 JSON이 data.json으로 들어간 .zip 파일이 만들어져요.</div>
        <pre class="json-pre">${escapeHtml(check.jsonText || JSON.stringify(payload, null, 2))}</pre>
      `;
      return;
    }

    $('paneTitle').textContent = '항목 편집';
    const item = items.find(it => it.uid === editingUid) || items[0];
    if (!item) {
      body.innerHTML = `<div class="empty-box editor-empty">
        <p>왼쪽에서 항목을 고르거나 <strong>+ 새 항목</strong>을 눌러 작성해 주세요.</p>
      </div>`;
      return;
    }
    editingUid = item.uid;
    const d = item.data;


    const charItems = items.filter(it => it.data.kind === 'characters');
    const settingItems = items.filter(it => it.data.kind === 'settings');
    const raceSettings = settingItems.filter(it => it.data.type === '종족');
    const regionSettings = settingItems.filter(it => it.data.type === '지역');
    

    const buildSettingOptions = (preferred, currentKey) => {
      let opts = `<option value="">선택 안 함</option>`;
      const ordered = preferred;
      ordered.forEach(s => {
        const label = `${s.data.title || '(제목 없음)'}${s.data.type ? ` [${s.data.type}]` : ''}`;
        const val = s.uid;
        const selected = currentKey && s.data.key === currentKey ? 'selected' : '';
        opts += `<option value="${escapeAttr(val)}" ${selected}>${escapeHtml(label)}</option>`;
      });
      return opts;
    };

    const buildCharOptions = (currentKey) => {
      let opts = `<option value="">캐릭터 선택...</option>`;
      charItems.forEach(c => {
        const label = c.data.name || '(이름 없음)';
        const selected = currentKey && c.data.key === currentKey ? 'selected' : '';
        opts += `<option value="${escapeAttr(c.uid)}" ${selected}>${escapeHtml(label)}</option>`;
      });
      return opts;
    };

    const kindOptions = KINDS.filter(k => k.id !== 'all').map(k =>
      `<option value="${k.id}" ${d.kind === k.id ? 'selected' : ''}>${k.label} (${k.id})</option>`
    ).join('');

    let html = `
      <div class="field-row">
        <div class="field">
          <label>항목 종류 <code>kind</code></label>
          <select id="f_kind">${kindOptions}</select>
        </div>
        ${['settings', 'characters', 'relations', 'organization'].includes(d.kind) ? `
        <div class="field">
          <label>연결 ID (자동 생성됨) <code>key</code></label>
          <input type="text" id="f_key" value="${escapeAttr(d.key || '')}" placeholder="비워 두면 연결 시 자동 생성">
        </div>` : '<div></div>'}
      </div>
    `;

    const existingValues = (filterFn, field) => {
      const set = new Set();
      items.forEach(it => {
        if (!filterFn(it)) return;
        const v = String(it.data[field] || '').trim();
        if (v) set.add(v);
      });
      return [...set];
    };

    const renderExistingChips = (targetId, values) => {
      if (!values.length) return '';
      return `<div class="quick-chips">${values.map(v => `<button type="button" class="quick-chip" data-fill="${targetId}" data-val="${escapeAttr(v)}">${escapeHtml(v)}</button>`).join('')}</div>`;
    };

    if (d.kind === 'settings') {
      const existingGroups = existingValues(it => it.data.kind === 'settings' && (!d.type || it.data.type === d.type), 'group');
      html += `
        <div class="field-row">
          <div class="field"><label>제목 <code>title</code></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 아르테 제국 / 엘프 / 마나"></div>
          <div class="field">
            <label>설정 유형 <code>type</code></label>
            <input id="f_type" value="${escapeAttr(d.type || '')}" placeholder="세계관, 지역, 조직, 종족, 아이템, 분류, 기타">
            <div class="quick-chips">
              ${['세계관', '지역', '조직', '종족', '아이템', '분류', '기타'].map(t => `<button type="button" class="quick-chip" data-fill="f_type" data-val="${t}">${t}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="field">
          <label>그룹 <code>group</code></label>
          <input id="f_group" value="${escapeAttr(d.group || '')}" placeholder="예: 국가 설정 (필요 없으면 비워 두세요)">
          ${renderExistingChips('f_group', existingGroups)}
          <div class="hint">같은 그룹명을 쓰면 같은 그룹에 들어가요. 다른 설정 유형에서는 같은 그룹명을 피해주세요.</div>
        </div>
      `;
    } else if (d.kind === 'characters') {
      const existingCharGroups = existingValues(it => it.data.kind === 'characters', 'group');
      html += `
        <div class="field-row">
          <div class="field"><label>이름 <code>name</code></label><input id="f_name" value="${escapeAttr(d.name || '')}" placeholder="캐릭터 이름"></div>
          <div class="field">
            <label>그룹 <code>group</code></label>
            <input id="f_group" value="${escapeAttr(d.group || '')}" placeholder="예: 주요 등장인물 (선택)">
            ${renderExistingChips('f_group', existingCharGroups)}
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>이명/별칭 <code>alias</code></label><input id="f_alias" value="${escapeAttr(d.alias || '')}" placeholder="예: 붉은 여명"></div>
          <div class="field"><label>나이 <code>age</code></label><input id="f_age" value="${escapeAttr(d.age || '')}" placeholder="예: 24세"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>역할 <code>role</code></label><input id="f_role" value="${escapeAttr(d.role || '')}" placeholder="예: 주인공, 조력자"></div>
          <div></div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>종족 선택 <code>raceKey</code></label>
            <select id="f_raceSelect">${buildSettingOptions(raceSettings, d.raceKey)}</select>
            ${!settingItems.length ? '<div class="hint">설정·세계관에서 종족을 만들면 여기서 바로 고를 수 있어요.</div>' : ''}
          </div>
          <div class="field">
            <label>소속 지역 선택 <code>regionKey</code></label>
            <select id="f_regionSelect">${buildSettingOptions(regionSettings, d.regionKey)}</select>
            ${!settingItems.length ? '<div class="hint">설정·세계관에서 지역을 만들면 여기서 바로 고를 수 있어요.</div>' : ''}
          </div>
        </div>
      `;
    } else if (d.kind === 'relations') {
      html += `
        <div class="field-row">
          <div class="field"><label>관계도 제목 <code>title</code></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 왕립 아카데미 동기들"></div>
          <div class="field"><label>관계 유형 <code>relationKind</code></label><input id="f_relationKind" value="${escapeAttr(d.relationKind || '')}" placeholder="예: 동료, 적대, 가족"></div>
        </div>
        <div class="field">
          <label>참여 캐릭터 선택 <code>members[]</code></label>
          ${charItems.length ? `<div class="quick-chips member-chips">
            ${charItems.map(c => {
              const active = c.data.key && (d.members || []).includes(c.data.key);
              return `<button type="button" class="tab-chip ${active ? 'active' : ''}" data-toggle-char="${escapeAttr(c.uid)}">${active ? '✓ ' : '+ '}${escapeHtml(c.data.name || '(이름 없음)')}</button>`;
            }).join('')}
          </div>` : '<div class="hint">캐릭터 탭에서 캐릭터를 먼저 만들면 여기서 눌러서 추가할 수 있어요.</div>'}
        </div>
      `;
    } else if (d.kind === 'characterRelations') {
      html += `
        <div class="field-row">
          <div class="field"><label>관계 라벨 <code>label</code></label><input id="f_label" value="${escapeAttr(d.label || '')}" placeholder="예: 소꿉친구, 라이벌"></div>
          <div class="field">
            <label>방향 <code>direction</code></label>
            <input id="f_direction" value="${escapeAttr(d.direction || '')}" placeholder="예: 양방향, A→B">
            <div class="quick-chips">
              ${['양방향', 'A→B', 'B→A'].map(dir => `<button type="button" class="quick-chip" data-fill="f_direction" data-val="${dir}">${dir}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>캐릭터 A <code>a</code></label>
            <select id="f_aSelect">${buildCharOptions(d.a)}</select>
          </div>
          <div class="field">
            <label>캐릭터 B <code>b</code></label>
            <select id="f_bSelect">${buildCharOptions(d.b)}</select>
          </div>
        </div>
      `;
    } else if (d.kind === 'organization') {
      html += `
        <div class="field"><label>조직명 <code>title</code></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 백은 기사단"></div>
        <div class="field">
          <label>직급 및 비고 <code>ranks[] / rankNotes[]</code></label>
          <div class="array-box" id="ranksBox"></div>
          <button type="button" class="btn btn-sm" id="addRankBtn">+ 직급 추가</button>
        </div>
      `;
    } else if (d.kind === 'timeline') {
      const existingCats = existingValues(it => it.data.kind === 'timeline', 'category');
      html += `
        <div class="field-row">
          <div class="field"><label>사건 제목 <code>title</code></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 제국 건국"></div>
          <div class="field">
            <label>사건 분류 <code>category</code></label>
            <input id="f_category" value="${escapeAttr(d.category || '')}" placeholder="예: 제국 역사 (선택)">
            ${renderExistingChips('f_category', existingCats)}
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>시점 표기 <code>dateLabel</code></label><input id="f_dateLabel" value="${escapeAttr(d.dateLabel || '')}" placeholder="예: 제국력 1년"></div>
          <div class="field"><label>정렬 순서 <code>order</code></label><input type="number" id="f_order" value="${escapeAttr(d.order ?? 1)}"></div>
        </div>
      `;
    } else if (d.kind === 'stories') {
      const existingFolders = existingValues(it => it.data.kind === 'stories', 'folder');
      html += `
        <div class="field-row">
          <div class="field"><label>제목 <code>title</code></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="장문 제목"></div>
          <div class="field">
            <label>폴더·파일명 <code>folder</code></label>
            <input id="f_folder" value="${escapeAttr(d.folder || '')}" placeholder="예: 본편 (중첩 폴더 불가)">
            ${renderExistingChips('f_folder', existingFolders)}
          </div>
        </div>
      `;
    } else if (d.kind === 'serials') {
      const existingSerialFolders = existingValues(it => it.data.kind === 'serials', 'folder');
      html += `
        <div class="field-row">
          <div class="field"><label>작품/회차 제목 <code>title</code></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 1화. 새로운 시작"></div>
          <div class="field">
            <label>폴더·파일명 <code>folder</code></label>
            <input id="f_folder" value="${escapeAttr(d.folder || '')}" placeholder="예: 시즌 1 (중첩 폴더 불가)">
            ${renderExistingChips('f_folder', existingSerialFolders)}
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>회차 <code>episode</code></label><input id="f_episode" value="${escapeAttr(d.episode || '')}" placeholder="예: 1화"></div>
          <div class="field"><label>상태 <code>status</code></label><select id="f_status">${[...SERIAL_STATUSES,...(d.status&&!SERIAL_STATUSES.includes(d.status)?[d.status]:[])].map(value => `<option value="${escapeAttr(value)}" ${value===(d.status||"초안")?"selected":""}>${escapeHtml(value)}</option>`).join("")}</select></div>
        </div>
      `;
    } else if (d.kind === 'sseol') {
      html += `
        <div class="field"><label>썰 제목 <code>title</code></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 둘이 카페에서 마주친다면"></div>
        <div class="field">
          <label>타래 목록 <code>posts[]</code></label>
          <div class="array-box" id="postsBox"></div>
          <button type="button" class="btn btn-sm" id="addPostBtn">+ 타래 추가</button>
        </div>
      `;
    }

    if (COMMON_STATUS_KINDS.has(d.kind)) {
      html += `<div class="field"><label>상태 <code>status</code></label><select id="f_status">${statusesFor(d.kind).map(value => `<option value="${value}" ${commonStatus(d.kind,d.status) === value ? 'selected' : ''}>${value}</option>`).join('')}</select></div>`;
    }
    if (d.kind !== 'sseol') {
      html += `
        <div class="field">
          <label>본문 <code>body</code></label>
          <textarea id="f_body" placeholder="원문의 줄바꿈과 문체를 그대로 유지해 입력해 주세요.">${escapeHtml(d.body || '')}</textarea>
        </div>
      `;
    }

    if (!['characterRelations', 'sseol'].includes(d.kind)) {
      html += `
        <div class="field">
          <label>태그 (쉼표로 구분) <code>tags</code></label>
          <input id="f_tags" value="${escapeAttr((d.tags || []).join(', '))}" placeholder="예: 판타지, 주연, 1부">
        </div>
      `;
    }

    html += `
      <div class="editor-actions">
        ${confirmDeleteUid === item.uid ? `
          <div class="confirm-inline">
            <span>정말 삭제할까?</span>
            <button type="button" class="btn btn-coral btn-sm" id="confirmDelBtn">삭제</button>
            <button type="button" class="btn btn-sm" id="cancelDelBtn">취소</button>
          </div>
        ` : `<button type="button" class="btn btn-danger btn-sm" id="delBtn">삭제</button>`}
        <button type="button" class="btn btn-sm" id="dupBtn">복제</button>
      </div>
    `;

    body.innerHTML = html;
    bindEditorEvents(item);
  }

  function bindEditorEvents(item) {
    const d = item.data;
    const sync = (field, transform) => {
      const el = $('f_' + field);
      if (!el) return;
      el.oninput = () => {
        d[field] = transform ? transform(el.value) : el.value;
        saveItem(item);
        renderList();
        renderDepBanner();
        updateExportBar();
      };
    };

    if ($('f_kind')) {
      $('f_kind').onchange = (e) => {
        const nextKind = e.target.value;
        const fresh = defaultDataForKind(nextKind);
        fresh.title = d.title || d.name || d.label || '';
        if (nextKind === 'characters') fresh.name = d.name || d.title || '';
        if (nextKind === 'characterRelations') fresh.label = d.label || d.title || '';
        if ('body' in fresh && d.body) fresh.body = d.body;
        if ('tags' in fresh && d.tags) fresh.tags = d.tags;
        if (COMMON_STATUS_KINDS.has(nextKind) && COMMON_STATUS_KINDS.has(d.kind)) fresh.status = commonStatus(nextKind,d.status);
        item.data = fresh;
        saveItem(item);
        renderAll();
      };
    }

    ['key', 'title', 'type', 'group', 'folder', 'category', 'name', 'alias', 'age', 'role', 'relationKind', 'label', 'direction', 'dateLabel', 'order', 'episode', 'status', 'body'].forEach(f => sync(f));

    const bindSettingSelect = (selectId, fieldName) => {
      const sel = $(selectId);
      if (!sel) return;
      sel.onchange = () => {
        if (!sel.value) {
          d[fieldName] = '';
        } else {
          const target = items.find(it => it.uid === sel.value);
          d[fieldName] = target ? ensureKey(target, 'set') : '';
        }
        saveItem(item);
        renderDepBanner();
        renderList();
        updateExportBar();
      };
    };
    bindSettingSelect('f_raceSelect', 'raceKey');
    bindSettingSelect('f_regionSelect', 'regionKey');

    const bindCharSelect = (selectId, fieldName) => {
      const sel = $(selectId);
      if (!sel) return;
      sel.onchange = () => {
        if (!sel.value) {
          d[fieldName] = '';
        } else {
          const target = items.find(it => it.uid === sel.value);
          d[fieldName] = target ? ensureKey(target, 'char') : '';
        }
        saveItem(item);
        renderDepBanner();
        renderList();
        updateExportBar();
      };
    };
    bindCharSelect('f_aSelect', 'a');
    bindCharSelect('f_bSelect', 'b');

    if (d.kind === 'relations') {
      document.querySelectorAll('[data-toggle-char]').forEach(btn => {
        btn.onclick = () => {
          const target = items.find(it => it.uid === btn.dataset.toggleChar);
          if (!target) return;
          const k = ensureKey(target, 'char');
          d.members = d.members || [];
          if (d.members.includes(k)) {
            d.members = d.members.filter(x => x !== k);
          } else {
            d.members.push(k);
          }
          saveItem(item);
          renderAll();
        };
      });
    }

    if ($('f_tags')) {
      $('f_tags').oninput = (e) => {
        d.tags = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
        saveItem(item);
        renderList();
        updateExportBar();
      };
    }

    document.querySelectorAll('[data-fill]').forEach(btn => {
      btn.onclick = () => {
        const target = $(btn.dataset.fill);
        if (!target) return;
        target.value = btn.dataset.val;
        target.dispatchEvent(new Event('input'));
      };
    });

    if (d.kind === 'organization') {
      const box = $('ranksBox');
      const drawRanks = () => {
        box.innerHTML = '';
        (d.ranks || []).forEach((r, idx) => {
          const row = document.createElement('div');
          row.className = 'array-row';
          row.innerHTML = `<input type="text" value="${escapeAttr(r)}" placeholder="직급명">
            <input type="text" value="${escapeAttr((d.rankNotes || [])[idx] || '')}" placeholder="직급 설명">
            <button type="button" class="btn btn-sm btn-danger">×</button>`;
          const inputs = row.querySelectorAll('input');
          inputs[0].oninput = (e) => { d.ranks[idx] = e.target.value; saveItem(item); updateExportBar(); };
          inputs[1].oninput = (e) => {
            d.rankNotes = d.rankNotes || [];
            d.rankNotes[idx] = e.target.value;
            saveItem(item);
            updateExportBar();
          };
          row.querySelector('button').onclick = () => {
            d.ranks.splice(idx, 1);
            if (d.rankNotes) d.rankNotes.splice(idx, 1);
            saveItem(item);
            updateExportBar();
            drawRanks();
          };
          box.appendChild(row);
        });
      };
      drawRanks();
      $('addRankBtn').onclick = () => {
        d.ranks = d.ranks || [];
        d.rankNotes = d.rankNotes || [];
        d.ranks.push('');
        d.rankNotes.push('');
        saveItem(item);
            updateExportBar();
        drawRanks();
      };
    }

    if (d.kind === 'sseol') {
      const box = $('postsBox');
      const drawPosts = () => {
        box.innerHTML = '';
        (d.posts || []).forEach((p, idx) => {
          const row = document.createElement('div');
          row.className = 'array-row';
          row.innerHTML = `<textarea rows="2" placeholder="타래 ${idx + 1}" class="post-text">${escapeHtml(p)}</textarea>
            <button type="button" class="btn btn-sm btn-danger">×</button>`;
          row.querySelector('textarea').oninput = (e) => {
            d.posts[idx] = e.target.value;
            saveItem(item);
            renderList();
            updateExportBar();
          };
          row.querySelector('button').onclick = () => {
            d.posts.splice(idx, 1);
            saveItem(item);
            drawPosts();
            renderList();
            updateExportBar();
          };
          box.appendChild(row);
        });
      };
      drawPosts();
      $('addPostBtn').onclick = () => {
        d.posts = d.posts || [];
        d.posts.push('');
        saveItem(item);
        drawPosts();
      };
    }

    if ($('delBtn')) {
      $('delBtn').onclick = () => {
        confirmDeleteUid = item.uid;
        renderPane();
      };
    }
    if ($('cancelDelBtn')) {
      $('cancelDelBtn').onclick = () => {
        confirmDeleteUid = null;
        renderPane();
      };
    }
    if ($('confirmDelBtn')) {
      $('confirmDelBtn').onclick = () => {
        deleteItemStorage(item.uid);
        items = items.filter(it => it.uid !== item.uid);
        editingUid = items[0] ? items[0].uid : null;
        confirmDeleteUid = null;
        showToast('항목을 삭제했어요');
        renderAll();
      };
    }
    if ($('dupBtn')) {
      $('dupBtn').onclick = () => {
        const copy = {
          uid: makeUid(),
          selected: item.selected,
          updatedAt: Date.now(),
          data: JSON.parse(JSON.stringify(item.data))
        };
        if (copy.data.key) {
          const base = String(copy.data.key).trim() + '_copy';
          const used = new Set(items.map(it => String(it.data.key || '').trim()));
          let candidate = base, i = 2;
          while (used.has(candidate)) candidate = base + '_' + i++;
          copy.data.key = candidate;
        }
        items.unshift(copy);
        saveItem(copy);
        editingUid = copy.uid;
        showToast('항목을 복제했어요');
        renderAll();
      };
    }
  }

  let currentBlobUrl = null;
  function updateExportBar() {
    const payload = buildExportPayload();
    const check = validateExportPayload(payload);
    const dl = $('downloadBtn');
    const infoEl = document.querySelector('.export-info');
    if (currentBlobUrl) {
      URL.revokeObjectURL(currentBlobUrl);
      currentBlobUrl = null;
    }
    if (check.ok) {
      infoEl.innerHTML = `선택됨 <span id="selCount">${payload.items.length}</span>개 · <span class="export-ok">✓ ${escapeHtml(check.summaryText)}</span>`;
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}-${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}`;
      try {
        const zipBytes = CreativeZip.createZip([{ name: 'data.json', data: check.jsonText }], { date: now });
        const blob = new Blob([zipBytes], { type: 'application/zip' });
        currentBlobUrl = URL.createObjectURL(blob);
        dl.href = currentBlobUrl;
        dl.download = `creative-studio-pc-${stamp}.zip`;
        dl.classList.remove('export-disabled');
      } catch (err) {
        dl.href = '#';
        dl.download = `creative-studio-pc-${stamp}.zip`;
        dl.classList.add('export-disabled');
        console.error('ZIP 생성 실패', err);
      }
    } else {
      infoEl.innerHTML = `선택됨 <span id="selCount">${payload.items.length}</span>개 · <span class="export-error">검증 필요 (${check.errors.length}건)</span>`;
      dl.href = '#';
      dl.classList.add('export-disabled');
    }
    updateSelectionButtons();
  }

  function createNewItem() {
    const kind = activeTab === 'all' ? 'characters' : activeTab;
    const item = {
      uid: makeUid(),
      selected: true,
      updatedAt: Date.now(),
      data: defaultDataForKind(kind)
    };
    items.unshift(item);
    saveItem(item);
    editingUid = item.uid;
    rightMode = 'edit';
    renderAll();
  }

  function loadSampleItems() {
    const s1 = {
      uid: makeUid(),
      selected: true,
      updatedAt: Date.now(),
      data: {
        kind: 'settings',
        key: 'region_01',
        title: '아르테 제국',
        type: '지역',
        group: '국가 설정',
        body: '북부 대륙에 자리한 오랜 제국. 겨울마다 마력등이 성벽을 밝힌다.',
        tags: ['배경', '제국']
      }
    };
    const s2 = {
      uid: makeUid(),
      selected: true,
      updatedAt: Date.now() - 1,
      data: {
        kind: 'characters',
        key: 'character_01',
        name: '하린',
        group: '주요 등장인물',
        alias: '기록관',
        age: '23세',
        role: '주인공',
        raceKey: '',
        regionKey: 'region_01',
        body: '아르테 제국 시립 기록관의 수습 사서. 잃어버린 기록을 찾고 있다.',
        tags: ['주연', '사서']
      }
    };
    items.unshift(s1, s2);
    saveItem(s1);
    saveItem(s2);
    editingUid = s2.uid;
    showToast('예시 2개를 추가했어요');
    renderAll();
  }

  function renderAll() {
    renderTabs();
    renderDepBanner();
    renderList();
    renderPane();
    updateExportBar();
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }
  function escapeAttr(s) {
    return escapeHtml(s);
  }

  $('newBtn').onclick = createNewItem;
  $('searchInput').oninput = (e) => {
    searchQuery = e.target.value;
    renderList();
  };
  $('selectTabBtn').onclick = () => {
    const visible = filteredItems();
    visible.forEach(it => { it.selected = true; saveItem(it); });
    showToast(`${visible.length}개 선택했어요`);
    renderAll();
  };
  $('selectAllBtn').onclick = () => {
    if (!items.length) {
      showToast('선택할 항목이 없어요');
      return;
    }
    items.forEach(it => { it.selected = true; saveItem(it); });
    showToast(`전체 ${items.length}개를 선택했어요`);
    renderAll();
  };
  $('clearSelBtn').onclick = () => {
    items.forEach(it => { it.selected = false; saveItem(it); });
    renderAll();
  };
  $('deleteSelectedBtn').onclick = () => {
    const targets = items.filter(it => it.selected);
    if (!targets.length) {
      showToast('삭제할 항목을 먼저 선택해 주세요');
      return;
    }
    openConfirm({
      title: '선택한 항목을 삭제할까요?',
      message: `선택한 ${targets.length}개 항목을 이 브라우저 저장소에서 삭제합니다. 삭제한 항목은 되돌릴 수 없어요.`,
      okLabel: `선택 ${targets.length}개 삭제`,
      onConfirm: () => removeItems(targets)
    });
  };
  $('deleteAllBtn').onclick = () => {
    if (!items.length) {
      showToast('삭제할 항목이 없어요');
      return;
    }
    const total = items.length;
    openConfirm({
      title: '작업실의 모든 항목을 삭제할까요?',
      message: `전체 ${total}개 항목을 이 브라우저 저장소에서 모두 삭제합니다. 삭제한 항목은 되돌릴 수 없어요.`,
      okLabel: `전체 ${total}개 삭제`,
      onConfirm: () => removeItems(items.slice())
    });
  };
  $('modeEditBtn').onclick = () => { rightMode = 'edit'; renderPane(); };
  $('modeJsonBtn').onclick = () => { rightMode = 'json'; renderPane(); };

  $('previewJsonBtn').onclick = () => {
    const payload = buildExportPayload();
    if (!payload.items.length) {
      showToast('내보낼 항목을 먼저 선택해 주세요');
      return;
    }
    rightMode = 'json';
    renderPane();
    $('paneBody').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  $('downloadBtn').onclick = (e) => {
    const payload = buildExportPayload();
    const check = validateExportPayload(payload);
    if (!check.ok) {
      e.preventDefault();
      showToast(check.errors[0] || '검증을 통과한 항목만 내보낼 수 있어요');
      rightMode = 'json';
      renderPane();
      return;
    }
    updateExportBar();
    showToast(`${check.summaryText} 검증 통과! 내보냅니다`);
  };

  // Normalize supported fields only, and stage imports before touching saved data.
  function normalizeImportedData(raw) {
    if (!raw || typeof raw !== 'object' || !KINDS.some(k => k.id !== 'all' && k.id === raw.kind)) {
      throw new Error('지원하지 않는 항목 종류가 있어요.');
    }
    const data = defaultDataForKind(raw.kind);
    for (const field of Object.keys(data)) {
      if (field === 'kind' || raw[field] == null) continue;
      if (Array.isArray(data[field])) {
        const value = field === 'tags' && typeof raw[field] === 'string'
          ? raw[field].split(',').map(s => s.trim()).filter(Boolean) : raw[field];
        if (!Array.isArray(value) || value.some(v => typeof v !== 'string')) {
          throw new Error(field + ' 항목은 문자열 목록이어야 해요.');
        }
        data[field] = value.slice();
      } else if (field === 'order') {
        const n = Number(raw[field]);
        if (!Number.isFinite(n)) throw new Error('정렬 순서가 올바르지 않아요.');
        data[field] = n;
      } else {
        if (typeof raw[field] !== 'string' && !(field === 'age' && typeof raw[field] === 'number')) {
          throw new Error(field + ' 항목 형식이 올바르지 않아요.');
        }
        data[field] = String(raw[field]);
      }
    }
    if (COMMON_STATUS_KINDS.has(data.kind)) data.status = commonStatus(data.kind,data.status);
    if ('key' in data) data.key = data.key.trim();
    if ('direction' in data) {
      const code = directionCode(data.direction);
      if (!code) throw new Error('관계 방향이 올바르지 않아요.');
      data.direction = code === 'both' ? '양방향' : code === 'out' ? 'A→B' : 'B→A';
    }
    return data;
  }

  function planImport(parsed) {
    const list = Array.isArray(parsed) ? parsed : parsed &&
      parsed.format === 'creative-studio-import' && parsed.version === 1 ? parsed.items : null;
    if (!Array.isArray(list) || !list.length) throw new Error('창작소 JSON 또는 ZIP 안의 데이터 형식이 올바르지 않아요.');
    const staged = [];
    const known = items.map(it => cleanItemForExport(it));
    let skipped = 0;
    for (const raw of list) {
      const data = normalizeImportedData(raw);
      const exported = cleanItemForExport({data});
      const signature = JSON.stringify(exported);
      if (known.some(it => JSON.stringify(it) === signature)) {
        skipped++;
        continue;
      }
      if (exported.key && known.some(it => it.key === exported.key)) {
        throw new Error('참조 키가 겹쳐요: ' + exported.key + ' (기존 항목은 변경하지 않았어요)');
      }
      known.push(exported);
      staged.push({uid: makeUid(), selected: true, updatedAt: Date.now() + staged.length, data});
    }
    return {staged, skipped};
  }

  function readFileBytes(file) {
    if (file && typeof file.arrayBuffer === 'function') return file.arrayBuffer();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('파일을 읽을 수 없어요.'));
      reader.readAsArrayBuffer(file);
    });
  }

  $('importInput').onchange = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const bytes = await readFileBytes(file);
      const parsed = await CreativeZip.parseCreativeFile(bytes);
      const {staged, skipped} = planImport(parsed);
      const saved = [];
      try {
        for (const it of staged) {
          saveItem(it);
          saved.push(it.uid);
        }
      } catch (err) {
        saved.forEach(deleteItemStorage);
        throw err;
      }
      items.unshift(...staged);
      if (staged.length) editingUid = staged[0].uid;
      showToast(`${staged.length}개 추가 · 동일 항목 ${skipped}개 제외`);
      renderAll();
    } catch (err) {
      showToast(err.message || '창작소 ZIP·JSON 파일을 읽을 수 없어요');
    }
    e.target.value = '';
  };

  function openConfirm({ title, message, okLabel = '삭제', onConfirm }) {
    $('confirmTitle').textContent = title;
    $('confirmMessage').textContent = message;
    $('confirmOkBtn').textContent = okLabel;
    pendingConfirm = onConfirm;
    $('confirmModal').hidden = false;
    $('confirmCancelBtn').focus();
  }

  function closeConfirm() {
    $('confirmModal').hidden = true;
    pendingConfirm = null;
  }

  function removeItems(targets) {
    const uidSet = new Set(targets.map(it => it.uid));
    if (!uidSet.size) return;
    uidSet.forEach(deleteItemStorage);
    items = items.filter(it => !uidSet.has(it.uid));
    confirmDeleteUid = null;
    if (editingUid && uidSet.has(editingUid)) {
      editingUid = items[0] ? items[0].uid : null;
    }
    if (!items.length && rightMode === 'json') rightMode = 'edit';
    renderAll();
    showToast(`${uidSet.size}개 항목을 삭제했어요`);
  }

  $('confirmCancelBtn').onclick = closeConfirm;
  $('confirmOkBtn').onclick = () => {
    const fn = pendingConfirm;
    closeConfirm();
    if (fn) fn();
  };
  $('confirmModal').addEventListener('click', (e) => {
    if (e.target === $('confirmModal')) closeConfirm();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('confirmModal').hidden) closeConfirm();
  });

  try { loadItems(); } catch (err) {
    console.error('창작소 저장소 초기화 실패', err);
    showToast('브라우저 저장소에 접근할 수 없어요. 일반 창에서 다시 열어 주세요.');
  }
  if (items[0]) editingUid = items[0].uid;
  renderAll();
})();
