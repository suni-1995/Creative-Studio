(() => {
  const PREFIX = 'cs_item_';
  const KINDS = [
    { id: 'all', label: '전체' },
    { id: 'settings', label: '설정·세계관', settingTab: 'world' },
    { id: 'settingsBasic', label: '설정·기본', settingTab: 'basic' },
    { id: 'characters', label: '캐릭터' },
    { id: 'relations', label: '관계도' },
    { id: 'characterRelations', label: '캐릭터 간 관계' },
    { id: 'organization', label: '조직도' },
    { id: 'timeline', label: '타임라인' },
    { id: 'characterTimelines', label: '개별 타임라인' },
    { id: 'stories', label: '장문' },
    { id: 'serials', label: '연재본' },
    { id: 'foreshadows', label: '떡밥 노트' },
    { id: 'sentenceVault', label: '문장 보관함', inTabs: false },
    { id: 'sseol', label: '썰·썰타래' }
  ];

  const KIND_MAP = Object.fromEntries(KINDS.map(k => [k.id, k.label]));

  /* v3.2.0: 앱과 왕복하는 메타(영구 식별자·충돌 기준·앱 전용 보존 필드) — PC는 해석하지 않고 그대로 돌려준다 */
  const META_FIELD_NAMES = new Set(['appId', 'baseUpdatedAt', 'baseHash', '_appPreserve', 'presentFields']);
  const SOURCE_META_KEY = 'cs_pc_source_meta_v1';
  function readSourceMeta() { try { const o = JSON.parse(localStorage.getItem(SOURCE_META_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } }
  function writeSourceMeta(parsed) {
    if (!parsed || typeof parsed !== 'object') return;
    const pid = typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
    if (!pid) return;
    try {
      const next = { projectId: pid, projectName: typeof parsed.projectName === 'string' ? parsed.projectName.trim() : '' };
      if (parsed.exportedAt != null && Number.isFinite(Number(parsed.exportedAt))) next.exportedAt = Number(parsed.exportedAt);
      if (parsed.fieldPresence === true) next.fieldPresence = true;
      localStorage.setItem(SOURCE_META_KEY, JSON.stringify(next));
    } catch (_) {}
  }

  /* -------- v3.0.0: 설정 2탭([세계관 설정] | [기본 설정]) · 신규 4종(문화·법칙·직업·특수) -------- */
  const SETTING_TABS = [
    { key: 'world', label: '세계관 설정', types: ['세계관', '지역', '종족', '분류', '문화', '법칙', '계급'] },
    { key: 'basic', label: '기본 설정', types: ['조직', '아이템', '스킬', '직업', '특수', '기타'] }
  ];
  const SETTING_TYPES = SETTING_TABS.reduce((acc, t) => acc.concat(t.types), []);
  const settingTabOf = type => (SETTING_TABS[0].types.includes(String(type == null ? '' : type).trim()) ? 'world' : 'basic');
  const settingTabLabelOf = type => (settingTabOf(type) === 'world' ? '세계관 설정' : '기본 설정');
  const settingTypeList = type => (SETTING_TYPES.includes(String(type == null ? '' : type).trim()) ? String(type).trim() : '기타');
  // v3.2.1 (PC): 설정 항목의 표시 라벨 — 세계관 설정 6종은 '설정·세계관', 기본 설정 6종은 '설정·기본'
  const settingKindChipLabelOf = type => (settingTabOf(type) === 'basic' ? '설정·기본' : '설정·세계관');
  const settingDefaultTypeOf = tab => (tab === 'basic' ? SETTING_TABS[1].types[0] : SETTING_TABS[0].types[0]);

  /* -------- v4.0.0 (PC): 항목 종류 드롭다운 — 왼쪽의 4개 버튼(세계관 설정·기본 설정·장문 보관함·문장 보관함)을 여기로 통합 --------
     · 설정 · 세계관 / 설정 · 기본 → kind: 'settings' + type(세계관 설정 6종 / 기본 설정 6종)으로 그대로 저장
     · 장문 보관함 → kind: 'stories', 문장 보관함 → kind: 'sentenceVault' (기존 데이터 필드와 100% 동일) */
  const KIND_SELECT_OPTIONS = [
    { value: 'settings_world', label: '설정 · 세계관', kind: 'settings', settingTab: 'world' },
    { value: 'settings_basic', label: '설정 · 기본', kind: 'settings', settingTab: 'basic' },
    { value: 'characters', label: '캐릭터', kind: 'characters' },
    { value: 'relations', label: '관계도', kind: 'relations' },
    { value: 'characterRelations', label: '캐릭터 간 관계', kind: 'characterRelations' },
    { value: 'organization', label: '조직도', kind: 'organization' },
    { value: 'timeline', label: '타임라인', kind: 'timeline' },
    { value: 'characterTimelines', label: '개별 타임라인', kind: 'characterTimelines' },
    { value: 'stories', label: '장문 보관함', kind: 'stories' },
    { value: 'sentenceVault', label: '문장 보관함', kind: 'sentenceVault' },
    { value: 'serials', label: '연재본', kind: 'serials' },
    { value: 'foreshadows', label: '떡밥 노트', kind: 'foreshadows' },
    { value: 'sseol', label: '썰 · 썰타래', kind: 'sseol' }
  ];
  const kindSelectValueOf = d => (d.kind === 'settings'
    ? (settingTabOf(d.type) === 'basic' ? 'settings_basic' : 'settings_world')
    : d.kind);
  /* v3.2.1 (PC): 헤드 필터 칩에 '설정·세계관' | '설정·기본' 분리 — 칩 id 는 settings(세계관) / settingsBasic(기본),
     데이터 kind 는 기존처럼 'settings' + type(세계관 설정 6종 / 기본 설정 6종) 그대로다. */
  const settingChipIdOfTab = tab => (tab === 'basic' ? 'settingsBasic' : 'settings');
  const settingTabOfChip = chipId => (chipId === 'settingsBasic' ? 'basic' : 'world');
  // 항목 종류를 바꿨을 때 목록 탭도 그 항목이 보이는 탭으로 따라간다(전체 탭은 그대로).
  const tabForKind = (kind, settingTab) => (kind === 'sentenceVault' ? 'stories' : kind === 'settings' ? settingChipIdOfTab(settingTab) : kind);

  let items = [];
  let activeTab = 'all';
  let searchQuery = '';
  let editingUid = null;
  let rightMode = 'edit';
  let confirmDeleteUid = null;
  let pendingConfirm = null;
  let fsStatusFilter = 'all';
  let fsFolderFilter = 'all';
  let svCategoryFilter = 'all';
  let settingReturnContext = null; // v2.5.4: 설정 상세 [프로필]로 연 캐릭터 화면의 복귀 정보
  let exportIssuePanelOpen = true; // v4.1.0: 내보내기 바 아래 검증 필요 목록 접기/펼치기 상태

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
  const FORESHADOW_STATUSES = [{ value: 'open', label: '미회수' }, { value: 'progress', label: '진행중' }, { value: 'resolved', label: '회수완료' }, { value: 'dropped', label: '폐기' }];
  const FORESHADOW_IMPORTANCES = [{ value: 'high', label: '높음' }, { value: 'normal', label: '보통' }, { value: 'low', label: '낮음' }];
  const SENTENCE_CATEGORIES = [{ value: 'dialogue', label: '대사' }, { value: 'description', label: '묘사' }, { value: 'monologue', label: '독백' }, { value: 'deleted', label: '삭제 원고' }];
  const svCategoryLabel = value => (SENTENCE_CATEGORIES.find(o => o.value === value) || SENTENCE_CATEGORIES[1]).label;
  const fsStatusLabel = value => (FORESHADOW_STATUSES.find(o => o.value === value) || FORESHADOW_STATUSES[0]).label;
  const fsImportanceLabel = value => (FORESHADOW_IMPORTANCES.find(o => o.value === value) || FORESHADOW_IMPORTANCES[1]).label;
  const statusesFor = kind => ['settings','stories','timeline','characterTimelines'].includes(kind)?DRAFT_STATUSES:kind==='serials'?SERIAL_STATUSES:IDEA_STATUSES;
  const COMMON_STATUS_KINDS = new Set(['settings', 'characters', 'relations', 'organization', 'timeline', 'characterTimelines', 'stories']);
  const commonStatus = (kind,value) => {const a=statusesFor(kind);if(a.includes(value))return value;if(a===DRAFT_STATUSES&&['확정','완료'].includes(value))return '완성';if(a===IDEA_STATUSES&&value==='완성')return '확정';return a[0];};

  function defaultDataForKind(kind) {
    switch (kind) {
      case 'settings':
        return { kind, status: '초안', key: '', title: '', type: '세계관', group: '', body: '', tags: [], skillKind: '', skillKindCustom: '', skillLevel: '', skillGrade: '', skillAttr: '', era: '', lawArticles: [], baseStats: null, specialGrades: [], rankName: '', rankTiers: [], linkedRegionKeys: [], linkedCultureKeys: [], linkedLawKeys: [], linkedCharNotes: {}, linkedIds: [] };
      case 'characters':
        return { kind, status: '아이디어', key: '', name: '', group: '', alias: '', age: '', role: '', raceKey: '', regionKey: '', classificationKey: '', jobKeys: [], specialKeys: [], specialGradeMap: {}, linkedRanks: [], statGraph: null, body: '', tags: [], commonSkills: [], individualSkills: [], branchProfiles: [], linkedIds: [] };
      case 'relations':
        return { kind, status: '아이디어', key: '', title: '', relationKind: '', members: [], body: '', tags: [], linkedIds: [] };
      case 'characterRelations':
        return { kind, label: '', a: '', b: '', direction: '양방향', lineStyle: 'solid', body: '' };
      case 'organization':
        return { kind, status: '아이디어', key: '', title: '', ranks: [''], rankNotes: [''], rankCharacterKeys: [], relationCharts: [], body: '', tags: [], linkedIds: [] };
      case 'timeline':
        return { kind, status: '초안', key: '', title: '', category: '', dateLabel: '', order: 1, relatedCharacters: [], body: '', tags: [] };
      case 'characterTimelines':
        return { kind, status: '초안', characterKey: '', title: '', dateLabel: '', order: 1, relatedEventKey: '', body: '', tags: [], subEvents: [] };
      case 'stories':
        return { kind, key: '', status: '초안', title: '', folder: '', body: '', tags: [] };
      case 'serials':
        return { kind, key: '', title: '', folder: '', episode: '1화', status: '초안', body: '', tags: [] };
      case 'foreshadows':
        return { kind, key: '', title: '', folder: '', status: 'open', importance: 'normal', content: '', plantedSerialKeys: [], resolvedSerialKeys: [], relatedCharacterKeys: [], tags: [] };
      case 'sentenceVault':
        return { kind, category: 'dialogue', text: '', label: '', sourceStoryKey: '', sourceExcerpt: '', characterKeys: [], memo: '', tags: [] };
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
    if (d.kind === 'sentenceVault') {
      const t = String(d.text || '').replace(/\s+/g, ' ').trim();
      return t ? (t.length > 40 ? t.slice(0, 40) + '…' : t) : '(빈 문장)';
    }
    return d.title || d.name || d.label || '(제목 없음)';
  }

  function itemDisplaySub(item) {
    const d = item.data;
    if (d.kind === 'characterRelations') {
      const aName = findNameByKey(d.a) || d.a || '?';
      const bName = findNameByKey(d.b) || d.b || '?';
      return `${aName} ${d.direction ? `(${d.direction}) ` : '↔ '}${bName}${d.lineStyle === 'dashed' ? ' · 점선' : ''}${d.body ? ' · ' + d.body : ''}`;
    }
    if (d.kind === 'sseol') {
      return (d.posts || []).filter(Boolean).join(' / ') || '타래 없음';
    }
    if (d.kind === 'characterTimelines') {
      const charName = findNameByKey(d.characterKey) || '캐릭터 미지정';
      const evName = d.relatedEventKey ? findNameByKey(d.relatedEventKey) : '';
      const meta = [charName, d.dateLabel, evName ? '관련 사건 ' + evName : ''].filter(Boolean).join(' · ');
      return `${meta}${d.body ? ' — ' + d.body : ''}`;
    }
    if (d.kind === 'settings' && d.type === '스킬') {
      const m = pcSkillMeta(d);
      const meta = ['스킬', pcSkillKindLabel(d), m.skillAttr, m.skillLevel, m.skillGrade, d.group].filter(Boolean).join(' · ');
      return meta ? `${meta}${d.body ? ' — ' + d.body : ''}` : (d.body || '내용 없음');
    }
    if (d.kind === 'settings') {
      const extras = [d.group];
      if (d.type === '문화' && String(d.era || '').trim()) extras.push('시대 ' + String(d.era).trim());
      if (d.type === '법칙' && cleanLawArticles(d.lawArticles).length) extras.push('조항 ' + cleanLawArticles(d.lawArticles).length + '개');
      if (d.type === '특수' && cleanSpecialGrades(d.specialGrades).length) extras.push('등급 ' + cleanSpecialGrades(d.specialGrades).length + '개');
      if (d.type === '계급' && cleanRankTiers(d.rankTiers).length) extras.push('등급 ' + cleanRankTiers(d.rankTiers).length + '개');
      if (d.type === '직업' && cleanSettingBaseStats(d.baseStats)) {
        const items = cleanSettingBaseStats(d.baseStats).items;
        extras.push('기본 스탯 ' + statRankForTotal(statTotalOf(items)));
      }
      const meta = [d.type, ...extras].filter(Boolean).join(' · ');
      return meta ? `${meta}${d.body ? ' — ' + d.body : ''}` : (d.body || '내용 없음');
    }
    if (d.kind === 'characters' && ((d.commonSkills || []).length || (d.individualSkills || []).length)) {
      const cnt = (d.commonSkills || []).length + (d.individualSkills || []).length;
      const meta = [d.group, d.alias, d.role, d.age, `스킬 ${cnt}개`].filter(Boolean).join(' · ');
      return meta ? `${meta}${d.body ? ' — ' + d.body : ''}` : (d.body || '내용 없음');
    }
    if (d.kind === 'foreshadows') {
      const meta = [fsStatusLabel(d.status), '중요도 ' + fsImportanceLabel(d.importance), String(d.folder || '').trim() || '미분류', `뿌린 화 ${(d.plantedSerialKeys || []).length}`, `회수한 화 ${(d.resolvedSerialKeys || []).length}`, `관련 캐릭터 ${(d.relatedCharacterKeys || []).length}`].filter(Boolean).join(' · ');
      return `${meta}${d.content ? ' — ' + d.content : ''}`;
    }
    if (d.kind === 'sentenceVault') {
      const parts = [svCategoryLabel(d.category)];
      if (String(d.label || '').trim()) parts.push(String(d.label).trim());
      const story = d.sourceStoryKey ? items.find(it => it.data.kind === 'stories' && it.data.key === d.sourceStoryKey) : null;
      if (story) parts.push('원본 ' + (story.data.title || '(제목 없음)'));
      const charNames = (d.characterKeys || []).map(k => items.find(it => it.data.kind === 'characters' && it.data.key === k)).filter(Boolean).map(it => it.data.name || '(이름 없음)');
      if (charNames.length) parts.push(charNames.join(', '));
      return parts.join(' · ');
    }
    if (d.kind === 'organization') {
      const ranks = (d.ranks || []).map((rank, i) => {
        const keys = Array.isArray((d.rankCharacterKeys || [])[i]) ? d.rankCharacterKeys[i] : [];
        const names = keys.map(k => findNameByKey(k)).filter(Boolean);
        const label = String(rank || '').trim();
        if (!label) return '';
        return label + (names.length ? ' (' + names.join(', ') + ')' : '');
      }).filter(Boolean);
      const chartCount = (Array.isArray(d.relationCharts) ? d.relationCharts : []).length;
      const meta = ['조직', ranks.join(' › '), chartCount ? `내부 관계도 ${chartCount}개` : ''].filter(Boolean).join(' · ');
      return `${meta}${d.body ? ' — ' + d.body : ''}`;
    }
    const meta = [d.type, d.group, d.folder, d.category, d.alias, d.role, d.episode, d.dateLabel, d.relationKind].filter(Boolean).join(' · ');
    return meta ? `${meta}${d.body ? ' — ' + d.body : ''}` : (d.body || '내용 없음');
  }

  function findNameByKey(key) {
    if (!key) return '';
    const found = items.find(it => it.data.key === key);
    return found ? (found.data.name || found.data.title || key) : '';
  }

  /* -------- v2.5.4: 설정 ↔ 캐릭터 연동 (PC 웹) — 앱 303과 같은 매칭 규칙 -------- */
  function pcLinkTrim(v) { return String(v == null ? '' : v).trim(); }
  /* v3.0.2: 특수 ↔ 캐릭터 등급 선택 매핑 — character.specialGradeMap[특수 설정 key] = 등급 문자열
     v3.1.7: 등급명이 같은 항목(예: '진리안' 여러 개)도 고유 키로 구별 — 유일하면 기존 값 그대로, 겹치면 '등급명 · 요약' */
  function pcSpecialGradeList(doc) {
    if (!doc || !Array.isArray(doc.specialGrades)) return [];
    const base = [];
    for (const g of doc.specialGrades) {
      if (!g || typeof g !== 'object') continue;
      const grade = pcLinkTrim(g.grade), label = pcLinkTrim(g.label);
      if (!grade && !label) continue;
      base.push({ value: grade || label, grade, label });
    }
    const counts = {};
    base.forEach(e => { counts[e.value] = (counts[e.value] || 0) + 1; });
    const used = {};
    return base.map(e => {
      let key = e.value;
      if (counts[e.value] > 1) {
        key = e.label ? `${e.value} · ${e.label}` : e.value;
        used[key] = (used[key] || 0) + 1;
        if (used[key] > 1) key = `${key} #${used[key]}`;
      }
      return Object.assign({ key }, e);
    });
  }
  function pcResolveSpecialGradeKey(list, current) {
    const value = pcLinkTrim(current);
    if (!value || !Array.isArray(list)) return '';
    const byKey = list.find(e => e.key === value); if (byKey) return byKey.key;
    const byValue = list.find(e => e.value === value || e.grade === value); if (byValue) return byValue.key;
    const byLabel = list.find(e => e.label && e.label === value); if (byLabel) return byLabel.key;
    return '';
  }
  function pcSpecialGradeMapOf(c) {
    const raw = c && c.specialGradeMap;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    Object.keys(raw).forEach(k => { const kk = pcLinkTrim(k), vv = pcLinkTrim(raw[k]); if (kk && vv) out[kk] = vv; });
    return out;
  }
  function pcSpecialGradeOfChar(c, key) { return pcSpecialGradeMapOf(c)[pcLinkTrim(key)] || ''; }
  function pcSpecialGradeLabel(settingItem, charItem) {
    const s = settingItem && settingItem.data, c = charItem && charItem.data;
    if (!s || !c) return '';
    const key = pcLinkTrim(s.key); if (!key) return '';
    const grade = pcSpecialGradeOfChar(c, key);
    if (!grade) return '';
    const list = pcSpecialGradeList(s);
    const picked = pcResolveSpecialGradeKey(list, grade);
    const entry = picked ? list.find(g => g.key === picked) : null;
    return entry ? ([entry.grade, entry.label].filter(Boolean).join(' · ') || grade) : grade;
  }
  function pcSkillRefValue(sk) {
    if (typeof sk === 'string') return sk;
    if (sk && typeof sk === 'object') return sk.key || sk.id || sk.settingId || '';
    return '';
  }
  function settingLinkedContextsFor(settingItem, charItem) {
    const s = settingItem && settingItem.data;
    const c = charItem && charItem.data;
    const out = [];
    const add = (label) => { if (label && !out.includes(label)) out.push(label); };
    if (!s || !c) return out;
    const key = pcLinkTrim(s.key);
    const type = pcLinkTrim(s.type);
    if (key) {
      if (type === '종족' && pcLinkTrim(c.raceKey) === key) add('종족');
      if (type === '지역' && pcLinkTrim(c.regionKey) === key) add('지역');
      if (type === '분류' && (pcLinkTrim(c.classificationKey) === key || pcLinkTrim(c.classificationId) === key)) add('분류');
      if (type === '직업' && (Array.isArray(c.jobKeys) ? c.jobKeys : []).map(pcLinkTrim).includes(key)) add('직업');
      if (type === '특수' && (Array.isArray(c.specialKeys) ? c.specialKeys : []).map(pcLinkTrim).includes(key)) {
        const grade = pcSpecialGradeOfChar(c, key);
        add(grade ? `특수 · ${grade}` : '특수');
      }
      if (type === '스킬') {
        const commons = Array.isArray(c.commonSkills) ? c.commonSkills : [];
        if (commons.some(sk => pcLinkTrim(pcSkillRefValue(sk)) === key)) add('공통 스킬');
        const branches = Array.isArray(c.branchProfiles) ? c.branchProfiles : [];
        branches.forEach((bp, i) => {
          if (!bp || typeof bp !== 'object') return;
          const list = Array.isArray(bp.commonSkills) ? bp.commonSkills : [];
          if (list.some(sk => pcLinkTrim(pcSkillRefValue(sk)) === key)) {
            add('분기 · ' + (pcLinkTrim(bp.title) || ('분기 ' + (i + 1))));
          }
        });
      }
    }
    // 양방향 문서 링크(linkedIds)는 데이터에 있을 때만 해석한다. (앱: 'settings:<id>' / 'characters:<id>')
    const settingRefs = [key, pcLinkTrim(settingItem.uid)].filter(Boolean).map(v => 'settings:' + v);
    const charLinked = Array.isArray(c.linkedIds) ? c.linkedIds.map(pcLinkTrim) : [];
    if (charLinked.some(v => settingRefs.includes(v))) add('연결 문서');
    const charRefs = [pcLinkTrim(charItem.data.key), pcLinkTrim(charItem.uid)].filter(Boolean).map(v => 'characters:' + v);
    const settingLinked = Array.isArray(s.linkedIds) ? s.linkedIds.map(pcLinkTrim) : [];
    if (settingLinked.some(v => charRefs.includes(v))) add('연결 문서');
    return out;
  }
  function pcLinkedCharNote(settingItem, charItem) {
    const s = settingItem && settingItem.data;
    const c = charItem && charItem.data;
    const map = s && s.linkedCharNotes;
    if (!map || typeof map !== 'object' || Array.isArray(map)) return '';
    const uidKey = pcLinkTrim(charItem && charItem.uid);
    const ckey = pcLinkTrim(c && c.key);
    return (ckey ? pcLinkTrim(map[ckey]) : '') || (uidKey ? pcLinkTrim(map[uidKey]) : '');
  }
  function pcApplyLinkedCharNote(contexts, note) {
    const list = Array.isArray(contexts) ? contexts.slice() : [];
    const text = pcLinkTrim(note);
    if (!text) return list;
    let replaced = false;
    const out = list.map(ctx => {
      if (!replaced && pcLinkTrim(ctx) === '연결 문서') { replaced = true; return text; }
      return ctx;
    });
    if (!replaced) out.push(text);
    return out;
  }
  function linkedCharactersForSetting(settingItem) {
    if (!settingItem || !settingItem.data || settingItem.data.kind !== 'settings') return [];
    const out = [];
    items.forEach(it => {
      if (!it || !it.data || it.data.kind !== 'characters') return;
      const contexts = settingLinkedContextsFor(settingItem, it);
      if (contexts.length) {
        const note = pcLinkedCharNote(settingItem, it);
        out.push({ item: it, character: it.data, contexts, note, displayContexts: pcApplyLinkedCharNote(contexts, note) });
      }
    });
    return out;
  }
  function settingLinkedCharsHtml(settingItem, list) {
    if (!settingItem || !list || !list.length) return '';
    const rows = list.map(({ item: cItem, character: c, contexts, note, displayContexts }) => {
      const name = pcLinkTrim(c.name) || '이름 없음';
      const shown = displayContexts || pcApplyLinkedCharNote(contexts, note);
      return `<div class="settingLinkedCharRow" data-setting-linked-char="${escapeAttr(cItem.uid)}">
        <div class="settingLinkedCharMain">
          <span class="settingLinkedCharName">${escapeHtml(name)}</span>
          ${shown.length ? `<span class="settingLinkedCharMeta">${escapeHtml(shown.join(' · '))}</span>` : ''}
        </div>
        <button type="button" class="btn btn-sm settingLinkedCharProfileBtn" data-setting-profile-btn="${escapeAttr(cItem.uid)}" data-setting-id="${escapeAttr(settingItem.uid)}" aria-label="${escapeAttr(name)} 프로필 보기">프로필</button>
      </div>`;
    }).join('');
    return `<div class="field settingLinkedCharsField" data-setting-linked-field="${escapeAttr(settingItem.uid)}">
      <section class="settingLinkedCharsSection" data-setting-linked-chars="${escapeAttr(settingItem.uid)}">
        <div class="settingLinkedCharsHead">
          <span class="settingLinkedCharsTitleWrap"><span class="settingLinkedCharsTitle">연동 캐릭터</span><span class="field-desc">이 설정과 연결된 캐릭터 · 프로필로 바로 이동</span></span>
          <span class="settingLinkedCharsCount">${list.length}명</span>
        </div>
        <div class="settingLinkedCharsList">${rows}</div>
      </section>
    </div>`;
  }
  function openCharacterProfileFromSetting(charUid, settingUid) {
    const cItem = items.find(it => it.uid === charUid && it.data.kind === 'characters');
    if (!cItem) { showToast('연동된 캐릭터를 찾을 수 없어요'); return; }
    const sItem = items.find(it => it.uid === settingUid && it.data.kind === 'settings');
    if (!sItem) { showToast('설정 문서를 찾을 수 없어요'); return; }
    settingReturnContext = {
      charUid: charUid,
      settingUid: settingUid,
      prevTab: activeTab,
      scrollY: (typeof window.scrollY === 'number' ? window.scrollY : 0)
    };
    editingUid = cItem.uid;
    if (activeTab !== 'all') activeTab = 'characters';
    rightMode = 'edit';
    confirmDeleteUid = null;
    renderAll();
    if (settingReturnContext && settingReturnContext.scrollY > 0) { try { window.scrollTo(0, 0); } catch (_) {} }
  }
  function returnToSettingFromProfile() {
    const ctx = settingReturnContext;
    settingReturnContext = null;
    if (!ctx) return;
    const sItem = items.find(it => it.uid === ctx.settingUid && it.data.kind === 'settings');
    if (!sItem) { showToast('설정 문서를 찾을 수 없어요'); renderPane(); return; }
    editingUid = sItem.uid;
    activeTab = ctx.prevTab || 'settings';
    rightMode = 'edit';
    confirmDeleteUid = null;
    renderAll();
    if (ctx.scrollY > 0) {
      setTimeout(() => { try { window.scrollTo(0, ctx.scrollY); } catch (_) {} }, 0);
    }
  }

  /* -------- v2.5.5: 설정 편집창 '연동 캐릭터' 선택 · 양방향 저장 (앱 304와 같은 규칙) -------- */
  function pcSettingCharDirectLinked(settingItem, charItem, type) {
    const s = settingItem && settingItem.data;
    const c = charItem && charItem.data;
    if (!s || !c) return false;
    const key = pcLinkTrim(s.key);
    const kind = type || pcLinkTrim(s.type);
    if (!key) return false;
    if (kind === '종족') return pcLinkTrim(c.raceKey) === key;
    if (kind === '지역') return pcLinkTrim(c.regionKey) === key;
    if (kind === '분류') return pcLinkTrim(c.classificationKey) === key || pcLinkTrim(c.classificationId) === key;
    if (kind === '직업') return (Array.isArray(c.jobKeys) ? c.jobKeys : []).map(pcLinkTrim).includes(key);
    if (kind === '특수') return (Array.isArray(c.specialKeys) ? c.specialKeys : []).map(pcLinkTrim).includes(key);
    if (kind === '스킬') {
      const commons = Array.isArray(c.commonSkills) ? c.commonSkills : [];
      return commons.some(sk => pcLinkTrim(pcSkillRefValue(sk)) === key);
    }
    return false;
  }
  function pcSettingCharPairLinked(settingItem, charItem) {
    const s = settingItem && settingItem.data;
    const c = charItem && charItem.data;
    if (!s || !c) return false;
    const setRefs = [pcLinkTrim(s.key), pcLinkTrim(settingItem.uid)].filter(Boolean).map(v => 'settings:' + v);
    const charRefs = [pcLinkTrim(c.key), pcLinkTrim(charItem.uid)].filter(Boolean).map(v => 'characters:' + v);
    const cLinked = Array.isArray(c.linkedIds) ? c.linkedIds.map(pcLinkTrim) : [];
    const sLinked = Array.isArray(s.linkedIds) ? s.linkedIds.map(pcLinkTrim) : [];
    return cLinked.some(v => setRefs.includes(v)) || sLinked.some(v => charRefs.includes(v));
  }
  function pcSettingCharBranchLabels(settingItem, charItem) {
    const s = settingItem && settingItem.data;
    const c = charItem && charItem.data;
    if (!s || !c || pcLinkTrim(s.type) !== '스킬') return [];
    const key = pcLinkTrim(s.key);
    if (!key) return [];
    const out = [];
    const branches = Array.isArray(c.branchProfiles) ? c.branchProfiles : [];
    branches.forEach((bp, i) => {
      if (!bp || typeof bp !== 'object') return;
      const list = Array.isArray(bp.commonSkills) ? bp.commonSkills : [];
      if (list.some(sk => pcLinkTrim(pcSkillRefValue(sk)) === key)) {
        const title = pcLinkTrim(bp.title) || ('분기 ' + (i + 1));
        if (!out.includes(title)) out.push(title);
      }
    });
    return out;
  }
  function settingCharSyncChecked(settingItem, charItem, type) {
    return pcSettingCharDirectLinked(settingItem, charItem, type) || pcSettingCharPairLinked(settingItem, charItem);
  }
  function settingCharSyncNote(type) {
    if (type === '종족') return '체크한 캐릭터의 종족을 이 설정으로 지정하고, 체크를 풀면 이 설정을 가리키던 캐릭터만 비워요.';
    if (type === '지역') return '체크한 캐릭터의 지역을 이 설정으로 지정하고, 체크를 풀면 이 설정을 가리키던 캐릭터만 비워요.';
    if (type === '분류') return '체크한 캐릭터의 분류를 이 설정으로 지정하고, 체크를 풀면 이 설정을 가리키던 캐릭터만 비워요.';
    if (type === '스킬') return '체크하면 캐릭터의 공통 스킬에 추가돼요. 분기별 프로필의 스킬은 그대로 보존해요.';
    if (type === '직업') return '체크한 캐릭터의 직업(여러 개 가능)에 추가돼요. 체크를 풀면 이 설정을 가리키던 직업만 빠져요.';
    if (type === '특수') return '체크한 캐릭터의 특수(가호·패시브·버프)에 추가돼요. 스킬과 별도로 저장돼요.';
    return '체크하면 설정과 캐릭터가 서로 연결돼요.';
  }
  /* -------- v2.5.6: PC 편집 피커 접기·그룹 공통 도우미 / v2.5.7: 그룹 2차 접기·고정 박스 안쪽 스크롤 -------- */
  const pcSettingSyncUiState = new Map();
  const pcFsPickerUiState = new Map();
  function pcCharGroupName(cItem) { return pcLinkTrim(cItem && cItem.data && cItem.data.group); }
  function pcCharGroupsFor(charItems) {
    const map = new Map();
    charItems.forEach(cItem => {
      const name = pcCharGroupName(cItem);
      const key = name ? 'g:' + name : '__none__';
      if (!map.has(key)) map.set(key, { key, name, label: name || '그룹 없음', items: [] });
      map.get(key).items.push(cItem);
    });
    const groups = [...map.values()];
    return groups.filter(g => g.key !== '__none__').concat(groups.filter(g => g.key === '__none__'));
  }
  function pcSettingSyncState(uid) {
    return pcSettingSyncUiState.get(uid) || { open: false, query: '', openGroups: [] };
  }
  function pcFsUiKey(field) { return String(editingUid || 'new') + ':' + field; }
  function pcFsUiState(field) {
    return pcFsPickerUiState.get(pcFsUiKey(field)) || { open: false, query: '', openGroups: [] };
  }
  /* -------- v2.6.0: PC 문장 보관함 피커 상태 · 저장 -------- */
  const pcSvPickerUiState = new Map();
  function pcSvUiKey(field) { return 'sv:' + String(editingUid || 'new') + ':' + field; }
  function pcSvUiState(field) {
    return pcSvPickerUiState.get(pcSvUiKey(field)) || { open: false, query: '', openGroups: [] };
  }
  function pcGuessSvCategory(text) {
    const t = String(text || '').trim();
    if (/^[["'“”‘’「」『』]/.test(t) || /(^|\s)[「『“"][^」』”"]+[」』”"]/.test(t) || /[」』”"]$/.test(t)) return 'dialogue';
    return 'description';
  }

  function settingCharSyncEditorHtml(settingItem) {
    const d = settingItem.data;
    const type = pcLinkTrim(d.type) || '세계관';
    const chars = items.filter(it => it && it.data && it.data.kind === 'characters');
    const ui = pcSettingSyncState(settingItem.uid);
    const openGroups = Array.isArray(ui.openGroups) ? ui.openGroups : [];
    const filterQ = pcLinkTrim(ui.query).toLowerCase();
    const groups = pcCharGroupsFor(chars);
    const rowHtml = (cItem) => {
      const c = cItem.data;
      const checked = settingCharSyncChecked(settingItem, cItem, type);
      const badges = [];
      const addBadge = (cls, text) => { if (text && !badges.some(b => b.text === text)) badges.push({ cls, text }); };
      if (type === '스킬') {
        const branches = pcSettingCharBranchLabels(settingItem, cItem);
        if (branches.length) addBadge('is-branch', '(분기 스킬) ' + branches.join(' · '));
        if (pcSettingCharDirectLinked(settingItem, cItem, type)) addBadge('is-direct', '공통 스킬');
      } else if (pcSettingCharDirectLinked(settingItem, cItem, type)) {
        if (type === '종족') addBadge('is-direct', '종족 지정됨');
        else if (type === '지역') addBadge('is-direct', '지역 지정됨');
        else if (type === '분류') addBadge('is-direct', '분류 지정됨');
        else if (type === '직업') addBadge('is-direct', '직업 지정됨');
        else if (type === '특수') addBadge('is-direct', '특수 지정됨');
      }
      if (pcSettingCharPairLinked(settingItem, cItem)) addBadge('is-link', '문서 연결');
      const name = pcLinkTrim(c.name) || '이름 없음';
      const noteVal = pcLinkedCharNote(settingItem, cItem);
      const rowLabel = `<label class="settingCharSyncRow" data-setting-char-sync-row="${escapeAttr(cItem.uid)}" data-setting-char-sync-group-of="${escapeAttr(pcCharGroupName(cItem) || '__none__')}">
        <input type="checkbox" class="settingCharSyncCheck" data-setting-char-sync-check="${escapeAttr(cItem.uid)}" ${checked ? 'checked' : ''}>
        <span class="settingCharSyncMain">
          <span class="settingCharSyncName">${escapeHtml(name)}</span>
          ${badges.length ? `<span class="settingCharSyncMeta">${badges.map(b => `<span class="settingCharSyncBadge ${b.cls}">${escapeHtml(b.text)}</span>`).join('')}</span>` : ''}
        </span>
      </label>`;
      const noteBox = `<div class="settingCharSyncNoteWrap${checked ? '' : ' hidden'}" data-setting-char-note-wrap="${escapeAttr(cItem.uid)}"><textarea class="settingCharSyncNoteInput" data-setting-char-note="${escapeAttr(cItem.uid)}" rows="1" placeholder="연결 문서 자리에 표시할 짧은 설명" aria-label="${escapeAttr(name + ' 연동 설명')}">${escapeHtml(noteVal)}</textarea></div>`;
      if (type !== '특수') return `<div class="settingCharSyncRowWrap" data-setting-char-sync-wrap="${escapeAttr(cItem.uid)}">${rowLabel}${noteBox}</div>`;
      const gradeList = pcSpecialGradeList(d);
      if (!gradeList.length) return `<div class="settingCharSyncRowWrap" data-setting-char-sync-wrap="${escapeAttr(cItem.uid)}">${rowLabel}${noteBox}</div>`;
      const skey = pcLinkTrim(d.key);
      const curGrade = skey ? pcSpecialGradeOfChar(c, skey) : '';
      const curGradeKey = pcResolveSpecialGradeKey(gradeList, curGrade);
      let gradeOpts = gradeList.map(g => `<option value="${escapeAttr(g.key)}" ${(g.key === curGradeKey || g.key === curGrade) ? 'selected' : ''}>${escapeHtml(g.grade || g.label)}${g.label ? ' · ' + escapeHtml(g.label) : ''}</option>`).join('');
      if (curGrade && !curGradeKey) gradeOpts += `<option value="${escapeAttr(curGrade)}" selected>${escapeHtml(curGrade)}</option>`;
      return `<div class="settingCharSyncRowWrap" data-setting-char-sync-wrap="${escapeAttr(cItem.uid)}">${rowLabel}
        <div class="settingCharSyncGrade${checked ? '' : ' hidden'}" data-setting-char-grade-wrap="${escapeAttr(cItem.uid)}"><select class="settingCharSyncGradeSelect" data-setting-char-grade="${escapeAttr(cItem.uid)}" aria-label="${escapeAttr(name)} 특수 등급 선택"><option value="">등급 미지정</option>${gradeOpts}</select></div>${noteBox}
      </div>`;
    };
    const groupsHtml = groups.map(g => {
      const picked = g.items.filter(cItem => settingCharSyncChecked(settingItem, cItem, type)).length;
      const matches = !filterQ || g.items.some(cItem => (pcLinkTrim(cItem.data.name) || '이름 없음').toLowerCase().includes(filterQ));
      const isOpen = filterQ ? matches : openGroups.includes(g.key);
      return `<details class="settingCharSyncGroup" data-setting-char-sync-group="${escapeAttr(g.key)}" data-setting-char-group-name="${escapeAttr(g.name)}"${isOpen ? ' open' : ''}>
        <summary class="settingCharSyncGroupHead"><span class="settingCharSyncGroupName"><b>${escapeHtml(g.label)}</b></span><span class="settingCharSyncGroupMeta"><span class="settingCharSyncGroupPick${picked ? ' has-pick' : ''}" data-setting-char-group-pick>${picked ? `${picked}명 선택` : ''}</span><span class="settingCharSyncGroupCount">${g.items.length}명</span></span></summary>
        <div class="settingCharSyncGroupRows">${g.items.map(rowHtml).join('')}</div>
      </details>`;
    }).join('');
    const listHtml = chars.length
      ? `${groupsHtml}<div class="hint settingCharSyncEmpty${ui.query ? '' : ' hidden'}">검색 결과가 없습니다.</div>`
      : '<div class="hint">캐릭터 탭에서 캐릭터를 먼저 만들면 여기서 연결할 수 있어요.</div>';
    const selectedCount = chars.filter(cItem => settingCharSyncChecked(settingItem, cItem, type)).length;
    const search = chars.length > 4 ? `<input type="search" class="settingCharSyncSearch" placeholder="캐릭터 이름 검색" aria-label="연동 캐릭터 검색" value="${escapeAttr(ui.query || '')}">` : '';
    return `<details class="field settingCharSyncField settingCharSyncDetails" data-setting-char-sync-field="${escapeAttr(settingItem.uid)}"${ui.open ? ' open' : ''}>
      <summary class="settingCharSyncSummary"><span class="settingCharSyncSummaryText"><b>연동 캐릭터</b><span class="field-desc">이 설정을 쓰는 캐릭터를 체크해 연결</span><span class="settingCharSyncCount">${selectedCount}명 선택 · 전체 ${chars.length}명</span><span class="hint settingCharSyncHint">탭하여 열기</span></span></summary>
      <div class="settingCharSyncBody">
        <div class="settingCharSyncScroll" data-setting-char-sync-scroll>
          <div class="settingCharSyncSticky">
            <div class="hint">${escapeHtml(settingCharSyncNote(type))}</div>
            ${search}
          </div>
          <div class="settingCharSyncList">${listHtml}</div>
        </div>
      </div>
    </details>`;
  }
  function pcRemoveSettingCharPair(settingItem, charItem, key) {
    const s = settingItem.data, c = charItem.data;
    const setRefs = [key, pcLinkTrim(settingItem.uid)].filter(Boolean).map(v => 'settings:' + v);
    const charRefs = [pcLinkTrim(c.key), pcLinkTrim(charItem.uid)].filter(Boolean).map(v => 'characters:' + v);
    if (Array.isArray(c.linkedIds)) c.linkedIds = c.linkedIds.filter(v => !setRefs.includes(pcLinkTrim(v)));
    if (Array.isArray(s.linkedIds)) s.linkedIds = s.linkedIds.filter(v => !charRefs.includes(pcLinkTrim(v)));
  }
  function pcAddSettingCharPair(settingItem, charItem, key, ckey) {
    const s = settingItem.data, c = charItem.data;
    const setRefs = [key, pcLinkTrim(settingItem.uid)].filter(Boolean).map(v => 'settings:' + v);
    const charRefs = [ckey, pcLinkTrim(charItem.uid)].filter(Boolean).map(v => 'characters:' + v);
    if (!Array.isArray(c.linkedIds)) c.linkedIds = [];
    c.linkedIds = c.linkedIds.filter(v => !setRefs.includes(pcLinkTrim(v)));
    c.linkedIds.push('settings:' + key);
    if (!Array.isArray(s.linkedIds)) s.linkedIds = [];
    s.linkedIds = s.linkedIds.filter(v => !charRefs.includes(pcLinkTrim(v)));
    s.linkedIds.push('characters:' + ckey);
  }
  function pcSetSpecialGrade(charItem, settingItem, grade) {
    const c = charItem && charItem.data, s = settingItem && settingItem.data;
    if (!c || !s) return;
    const key = ensureKey(settingItem, 'set');
    const map = pcSpecialGradeMapOf(c);
    const val = pcLinkTrim(grade);
    if (val) map[key] = val; else delete map[key];
    if (Object.keys(map).length) c.specialGradeMap = map; else delete c.specialGradeMap;
  }
  function pcClearSpecialGrade(charItem, settingItem) {
    const c = charItem && charItem.data, s = settingItem && settingItem.data;
    if (!c || !s) return;
    const key = pcLinkTrim(s.key) || pcLinkTrim(settingItem.uid);
    if (!key) return;
    const map = pcSpecialGradeMapOf(c);
    if (Object.prototype.hasOwnProperty.call(map, key)) {
      delete map[key];
      if (Object.keys(map).length) c.specialGradeMap = map; else delete c.specialGradeMap;
    }
  }
  function applySettingCharSyncToggle(settingItem, charItem, checked) {
    const s = settingItem.data, c = charItem.data;
    const type = pcLinkTrim(s.type) || '세계관';
    const key = ensureKey(settingItem, 'set');
    const ckey = ensureKey(charItem, 'char');
    if (checked) {
      if (type === '종족') c.raceKey = key;
      else if (type === '지역') c.regionKey = key;
      else if (type === '분류') c.classificationKey = key;
      else if (type === '직업') {
        if (!Array.isArray(c.jobKeys)) c.jobKeys = [];
        if (!c.jobKeys.map(pcLinkTrim).includes(key)) c.jobKeys.push(key);
      } else if (type === '특수') {
        if (!Array.isArray(c.specialKeys)) c.specialKeys = [];
        if (!c.specialKeys.map(pcLinkTrim).includes(key)) c.specialKeys.push(key);
      } else if (type === '스킬') {
        if (!Array.isArray(c.commonSkills)) c.commonSkills = [];
        if (!c.commonSkills.some(sk => pcLinkTrim(pcSkillRefValue(sk)) === key)) c.commonSkills.push(key);
      } else {
        pcAddSettingCharPair(settingItem, charItem, key, ckey);
      }
    } else {
      if (type === '종족') { if (pcLinkTrim(c.raceKey) === key) c.raceKey = ''; }
      else if (type === '지역') { if (pcLinkTrim(c.regionKey) === key) c.regionKey = ''; }
      else if (type === '분류') {
        if (pcLinkTrim(c.classificationKey) === key) c.classificationKey = '';
        if (pcLinkTrim(c.classificationId) === key) c.classificationId = '';
      } else if (type === '직업') {
        if (Array.isArray(c.jobKeys)) c.jobKeys = c.jobKeys.filter(k => pcLinkTrim(k) !== key);
      } else if (type === '특수') {
        if (Array.isArray(c.specialKeys)) c.specialKeys = c.specialKeys.filter(k => pcLinkTrim(k) !== key);
        pcClearSpecialGrade(charItem, settingItem);
      } else if (type === '스킬') {
        if (Array.isArray(c.commonSkills)) c.commonSkills = c.commonSkills.filter(sk => pcLinkTrim(pcSkillRefValue(sk)) !== key);
      }
      pcRemoveSettingCharPair(settingItem, charItem, key);
    }
  }
  function bindSettingCharSync(settingItem) {
    const field = document.querySelector('[data-setting-char-sync-field]');
    if (!field) return;
    const uiKey = settingItem.uid;
    const saveUi = (patch) => {
      const cur = pcSettingSyncState(uiKey);
      pcSettingSyncUiState.set(uiKey, Object.assign({}, cur, patch));
    };
    const search = field.querySelector('.settingCharSyncSearch');
    const queryValue = () => pcLinkTrim(search ? search.value : '');
    const applyFilter = () => {
      const q = queryValue().toLowerCase();
      const openGroups = pcSettingSyncState(uiKey).openGroups || [];
      let visibleTotal = 0;
      field.querySelectorAll('[data-setting-char-sync-group]').forEach(group => {
        let any = false;
        group.querySelectorAll('[data-setting-char-sync-row]').forEach(row => {
          const name = (row.querySelector('.settingCharSyncName')?.textContent || '').toLowerCase();
          const show = !q || name.includes(q);
          row.style.display = show ? '' : 'none';
          if (show) any = true;
        });
        group.style.display = any ? '' : 'none';
        if (any) visibleTotal++;
        // 검색 중에는 일치하는 그룹을 자동으로 펼치고, 검색을 지우면 사용자가 열어 둔 그룹 상태로 돌아간다.
        if (q) group.open = any;
        else group.open = openGroups.includes(group.getAttribute('data-setting-char-sync-group') || '');
      });
      const empty = field.querySelector('.settingCharSyncEmpty');
      if (empty) empty.classList.toggle('hidden', !q || visibleTotal > 0);
    };
    field.addEventListener('toggle', () => { saveUi({ open: field.open }); });
    field.querySelectorAll('details.settingCharSyncGroup').forEach(group => {
      group.addEventListener('toggle', () => {
        if (queryValue()) return; // 검색 중 자동 펼침은 저장하지 않는다
        const cur = pcSettingSyncState(uiKey);
        const key = group.getAttribute('data-setting-char-sync-group') || '';
        const set = new Set(cur.openGroups || []);
        if (group.open) set.add(key); else set.delete(key);
        saveUi({ open: field.open, openGroups: [...set] });
      });
    });
    const collectNotes = () => {
      // v3.0.5: 연동 캐릭터 짧은 설명 — 체크된 캐릭터의 텍스트박스 값을 설정 linkedCharNotes에 보관
      const checkedSet = new Set();
      field.querySelectorAll('[data-setting-char-sync-check]').forEach(el => { if (el.checked) checkedSet.add(el.getAttribute('data-setting-char-sync-check')); });
      const next = {};
      field.querySelectorAll('[data-setting-char-note]').forEach(ta => {
        const charUid = ta.getAttribute('data-setting-char-note');
        if (!checkedSet.has(charUid)) return;
        const val = pcLinkTrim(ta.value);
        if (!val) return;
        const charItem = items.find(it => it.uid === charUid && it.data.kind === 'characters');
        const key = (charItem && pcLinkTrim(charItem.data.key)) || charUid;
        next[key] = val;
      });
      const s = settingItem.data;
      if (Object.keys(next).length) s.linkedCharNotes = next; else delete s.linkedCharNotes;
    };
    field.querySelectorAll('[data-setting-char-note]').forEach(ta => {
      ta.onchange = () => {
        saveUi({ open: field.open, query: search ? search.value : '' });
        collectNotes();
        saveItem(settingItem);
      };
    });
    field.querySelectorAll('[data-setting-char-sync-check]').forEach(cb => {
      cb.onchange = () => {
        saveUi({ open: field.open, query: search ? search.value : '' });
        const charUid = cb.getAttribute('data-setting-char-sync-check');
        const charItem = items.find(it => it.uid === charUid && it.data.kind === 'characters');
        if (!charItem) return;
        collectNotes();
        applySettingCharSyncToggle(settingItem, charItem, cb.checked);
        if (!cb.checked) pcClearSpecialGrade(charItem, settingItem);
        saveItem(settingItem);
        saveItem(charItem);
        renderAll();
      };
    });
    field.querySelectorAll('[data-setting-char-grade]').forEach(sel => {
      sel.onchange = () => {
        saveUi({ open: field.open, query: search ? search.value : '' });
        const charUid = sel.getAttribute('data-setting-char-grade');
        const charItem = items.find(it => it.uid === charUid && it.data.kind === 'characters');
        if (!charItem) return;
        pcSetSpecialGrade(charItem, settingItem, sel.value);
        saveItem(charItem);
        renderAll();
      };
    });
    if (search) {
      search.oninput = () => {
        saveUi({ open: field.open, query: search.value });
        applyFilter();
      };
      if (search.value) applyFilter();
    }
  }

  /* -------- v3.0.0: 문화·법칙 ↔ 지역 양방향 연동 (PC 웹) -------- */
  function pcSettingItemsOfType(type) {
    return items.filter(it => it && it.data && it.data.kind === 'settings' && it.data.type === type);
  }
  function pcSettingLinkedRegions(settingItem) {
    const s = settingItem && settingItem.data;
    if (!s || (s.type !== '문화' && s.type !== '법칙')) return [];
    const skey = pcLinkTrim(s.key);
    const own = (Array.isArray(s.linkedRegionKeys) ? s.linkedRegionKeys : []).map(pcLinkTrim);
    const revField = s.type === '문화' ? 'linkedCultureKeys' : 'linkedLawKeys';
    return pcSettingItemsOfType('지역').filter(r => {
      const rkey = pcLinkTrim(r.data.key);
      if (rkey && own.includes(rkey)) return true;
      return skey ? (Array.isArray(r.data[revField]) ? r.data[revField] : []).map(pcLinkTrim).includes(skey) : false;
    });
  }
  function pcSettingLinkedCultureOrLaw(regionItem, type) {
    const s = regionItem && regionItem.data;
    if (!s || s.type !== '지역') return [];
    const rkey = pcLinkTrim(s.key);
    const field = type === '문화' ? 'linkedCultureKeys' : 'linkedLawKeys';
    const own = (Array.isArray(s[field]) ? s[field] : []).map(pcLinkTrim);
    return pcSettingItemsOfType(type).filter(d => {
      const dkey = pcLinkTrim(d.data.key);
      if (dkey && own.includes(dkey)) return true;
      return rkey ? (Array.isArray(d.data.linkedRegionKeys) ? d.data.linkedRegionKeys : []).map(pcLinkTrim).includes(rkey) : false;
    });
  }
  function pcSettingRelPickerHtml(settingItem, field, type, label, note, desc) {
    const s = settingItem.data;
    const docs = pcSettingItemsOfType(type);
    const linked = field === 'linkedRegionKeys' ? pcSettingLinkedRegions(settingItem)
      : (field === 'linkedCultureKeys' ? pcSettingLinkedCultureOrLaw(settingItem, '문화') : pcSettingLinkedCultureOrLaw(settingItem, '법칙'));
    const linkedUids = new Set(linked.map(it => it.uid));
    const rows = docs.map(d => {
      const key = pcLinkTrim(d.data.key);
      const name = pcLinkTrim(d.data.title) || '(제목 없음)';
      return `<label class="settingRelRow" data-setting-rel-row="${escapeAttr(d.uid)}"><input type="checkbox" data-setting-rel-check="${field}" data-setting-rel-target="${escapeAttr(d.uid)}" ${linkedUids.has(d.uid) ? 'checked' : ''}><span>${escapeHtml(name)}</span></label>`;
    }).join('');
    return `<details class="field settingRelField" data-setting-rel-picker="${field}" data-setting-rel-type="${escapeAttr(type)}">
      <summary><span class="settingRelSummaryTitle"><b>${escapeHtml(label)}</b>${desc ? `<span class="field-desc">${escapeHtml(desc)}</span>` : ''}</span> <span class="hint" data-setting-rel-count>${linked.length}개 연결 · 전체 ${docs.length}개</span></summary>
      <div class="hint">${escapeHtml(note)}</div>
      <div class="settingRelRows">${rows || `<div class="hint">설정의 '${escapeHtml(type)}' 문서를 만들면 여기서 연결할 수 있어요.</div>`}</div>
    </details>`;
  }
  function settingRelationEditorHtml(settingItem) {
    const s = settingItem && settingItem.data;
    if (!s || s.kind !== 'settings') return '';
    const type = pcLinkTrim(s.type);
    let inner = '';
    if (type === '문화' || type === '법칙') {
      inner = pcSettingRelPickerHtml(settingItem, 'linkedRegionKeys', '지역', '연동 지역', `이 ${type}에 속한 지역을 체크하세요. 지역의 '연동 ${type}'에도 함께 반영돼요.`, type === '문화' ? '이 문화가 속한 지역 연결' : '이 법칙이 적용되는 지역 연결');
    } else if (type === '지역') {
      inner = pcSettingRelPickerHtml(settingItem, 'linkedCultureKeys', '문화', '연동 문화', '이 지역에 속한 문화를 체크하세요. 문화의 연동 지역에도 함께 반영돼요.', '이 지역에 속한 문화 연결')
        + pcSettingRelPickerHtml(settingItem, 'linkedLawKeys', '법칙', '연동 법칙', '이 지역에 적용되는 법칙을 체크하세요. 법칙의 연동 지역에도 함께 반영돼요.', '이 지역에 적용되는 법칙 연결');
    }
    return `<div data-setting-rel-host>${inner}</div>`;
  }
  function pcToggleSettingRelation(settingItem, targetItem, field, checked) {
    const s = settingItem.data, t = targetItem.data;
    const skey = ensureKey(settingItem, 'set');
    const tkey = ensureKey(targetItem, 'set');
    const toggle = (arr, key, on) => {
      const cur = Array.isArray(arr) ? arr.slice() : [];
      const idx = cur.findIndex(k => pcLinkTrim(k) === key);
      if (on) { if (idx < 0) cur.push(key); }
      else if (idx >= 0) cur.splice(idx, 1);
      return cur;
    };
    if (field === 'linkedRegionKeys') {
      s.linkedRegionKeys = toggle(s.linkedRegionKeys, tkey, checked);
      const rev = s.type === '문화' ? 'linkedCultureKeys' : 'linkedLawKeys';
      t[rev] = toggle(t[rev], skey, checked);
    } else {
      s[field] = toggle(s[field], tkey, checked);
      t.linkedRegionKeys = toggle(t.linkedRegionKeys, skey, checked);
    }
    saveItem(settingItem);
    saveItem(targetItem);
    renderAll();
  }
  function bindSettingRelPickers(settingItem) {
    document.querySelectorAll('[data-setting-rel-check]').forEach(cb => {
      cb.onchange = () => {
        const field = cb.getAttribute('data-setting-rel-check');
        const target = items.find(it => it.uid === cb.getAttribute('data-setting-rel-target') && it.data.kind === 'settings');
        if (!target) return;
        pcToggleSettingRelation(settingItem, target, field, cb.checked);
      };
    });
  }

  function directionCode(value) {
    switch (String(value || '').trim()) {
      case '': case '양방향': case 'both': return 'both';
      case 'A→B': case 'out': return 'out';
      case 'B→A': return 'reverse';
      default: return null;
    }
  }

  /* -------- 캐릭터 능력치 그래프 (statGraph) — 앱과 같은 6각 레이더/랭크 규칙 -------- */
  const STAT_COUNT = 6, STAT_BASE = 100, STAT_MAX = 99999;
  function statNumber(raw) {
    const txt = String(raw == null ? '' : raw).replace(/,/g, '').trim();
    let n = Number(txt);
    if (!txt || !Number.isFinite(n) || n < 0) n = 0;
    n = Math.round(n);
    return n > STAT_MAX ? STAT_MAX : n;
  }
  function statRankForTotal(total) {
    const t = Number(total) || 0;
    if (t >= 600) return 'S'; if (t >= 500) return 'A'; if (t >= 400) return 'B';
    if (t >= 300) return 'C'; if (t >= 200) return 'D'; if (t >= 100) return 'E';
    return 'F';
  }
  function cleanStatItems(raw) {
    const arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.items) ? raw.items : []);
    if (!arr.length) return [];
    return arr.slice(0, STAT_COUNT).map((it, i) => {
      const name = String(it && it.name != null ? it.name : '').trim().slice(0, 24) || ('능력치 ' + (i + 1));
      return { name, value: statNumber(it && it.value) };
    });
  }
  function statTotalOf(items) {
    return (items || []).reduce((sum, it) => sum + statNumber(it && it.value), 0);
  }
  /* v3.0.1: 신규 설정 4종 전용 필드 (문화.era · 법칙.lawArticles · 직업.baseStats · 특수.specialGrades) */
  function cleanLawArticles(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const a of raw) {
      if (!a || typeof a !== 'object') continue;
      const title = String(a.title == null ? '' : a.title).trim().slice(0, 120);
      const detail = String(a.detail == null ? '' : a.detail);
      if (!title && !detail.trim()) continue;
      out.push({ title, detail });
    }
    return out;
  }
  function cleanSpecialGrades(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const g of raw) {
      if (!g || typeof g !== 'object') continue;
      const grade = String(g.grade == null ? '' : g.grade).trim().slice(0, 60);
      const label = String(g.label == null ? '' : g.label).trim().slice(0, 120);
      const detail = String(g.detail == null ? '' : g.detail);
      if (!grade && !label && !detail.trim()) continue;
      out.push({ grade, label, detail });
    }
    return out;
  }
  function cleanSettingBaseStats(raw) {
    const items = cleanStatItems(raw);
    return items.length ? { items: items.map(it => ({ name: it.name, value: it.value })) } : null;
  }
  /* -------- v3.3.0: 설정 · 세계관 [계급] (rankName · rankTiers · linkedRanks) -------- */
  function pcRankNameOf(doc) { return pcLinkTrim(doc && doc.rankName).slice(0, 40); }
  function pcRankLabelOf(doc) { return pcRankNameOf(doc) || '계급'; }
  function cleanRankTiers(raw) {
    if (!Array.isArray(raw)) return [];
    const out = []; const seen = new Set();
    raw.forEach((t, i) => {
      if (!t || typeof t !== 'object') return;
      const name = pcLinkTrim(t.name).slice(0, 60);
      const desc = String(t.desc == null ? '' : t.desc).slice(0, 300);
      if (!name && !desc.trim()) return;
      let id = pcLinkTrim(t.id).slice(0, 80) || ('rt_' + (i + 1));
      while (seen.has(id)) id = id + '_' + (out.length + 1);
      seen.add(id);
      out.push({ id, name, desc });
    });
    return out;
  }
  /* 선택 시 캐릭터가 직접 적는 짧은 설명(note) — 같은 등급이라도 캐릭터마다 다르다. */
  function cleanLinkedRanks(raw) {
    if (!Array.isArray(raw)) return [];
    const out = []; const seen = new Set();
    for (const r of raw) {
      if (!r || typeof r !== 'object') continue;
      const rankKey = pcLinkTrim(r.rankKey), tierId = pcLinkTrim(r.tierId).slice(0, 80);
      if (!rankKey || !tierId) continue;
      const key = rankKey + '::' + tierId;
      if (seen.has(key)) continue;
      seen.add(key);
      const item = { rankKey, tierId };
      const tierName = pcLinkTrim(r.tierName).slice(0, 60); if (tierName) item.tierName = tierName;
      const note = pcLinkTrim(r.note).slice(0, 120); if (note) item.note = note;
      out.push(item);
    }
    return out;
  }
  function normalizeLinkedRanksImport(raw, label) {
    if (!Array.isArray(raw)) throw new Error((label || '계급 연결') + '은(는) 목록이어야 해요.');
    const out = []; const seen = new Set();
    raw.forEach((r, i) => {
      if (!r || typeof r !== 'object') throw new Error((label || '계급 연결') + ' ' + (i + 1) + ' 형식이 올바르지 않아요.');
      for (const f of ['rankKey', 'tierId', 'tierName', 'note']) if (r[f] != null && typeof r[f] !== 'string') throw new Error((label || '계급 연결') + ' ' + (i + 1) + ' ' + f + ' 형식이 올바르지 않아요.');
      const rankKey = pcLinkTrim(r.rankKey), tierId = pcLinkTrim(r.tierId).slice(0, 80);
      if (!rankKey) throw new Error((label || '계급 연결') + ' ' + (i + 1) + '의 계급(rankKey)이 비어 있어요.');
      if (!tierId) throw new Error((label || '계급 연결') + ' ' + (i + 1) + '의 등급(tierId)이 비어 있어요.');
      const key = rankKey + '::' + tierId;
      if (seen.has(key)) return;
      seen.add(key);
      const o = { rankKey, tierId };
      const tierName = pcLinkTrim(r.tierName).slice(0, 60); if (tierName) o.tierName = tierName;
      const note = pcLinkTrim(r.note).slice(0, 120); if (note) o.note = note;
      out.push(o);
    });
    return out;
  }
  function pcRankDocByKey(key) {
    return items.find(it => it.data.kind === 'settings' && it.data.type === '계급' && it.data.key === key) || null;
  }
  /* 계급 등급별 관련 캐릭터 — 현재 프로필 + 분기별 프로필(배지) + 선택 시 짧은 설명(note) */
  function pcRankRelatedFor(rankItem, tierId) {
    const out = [];
    if (!rankItem || !tierId) return out;
    const rankKey = pcLinkTrim(rankItem.data.key);
    if (!rankKey) return out;
    const charItems = items.filter(it => it.data.kind === 'characters');
    for (const ci of charItems) {
      const c = ci.data;
      const cur = cleanLinkedRanks(c.linkedRanks).find(r => r.rankKey === rankKey && r.tierId === tierId) || null;
      const branches = [];
      (Array.isArray(c.branchProfiles) ? c.branchProfiles : []).forEach((bp, bi) => {
        const ref = cleanLinkedRanks(bp && bp.linkedRanks).find(r => r.rankKey === rankKey && r.tierId === tierId);
        if (ref) branches.push({ title: pcLinkTrim(bp.title) || ('분기 ' + (bi + 1)), note: ref.note || '' });
      });
      if (cur || branches.length) {
        const note = (cur && cur.note) || ((branches.find(b => b.note) || {}).note) || '';
        out.push({ character: c, note, branches });
      }
    }
    return out;
  }
  function drawPcRankPicker(ownerItem, target, area) {
    if (!area || !target) return;
    target.linkedRanks = cleanLinkedRanks(target.linkedRanks);
    area.innerHTML = '';
    const docs = items.filter(it => it.data.kind === 'settings' && it.data.type === '계급');
    if (!docs.length) { area.innerHTML = '<div class="hint">설정 · 세계관에 유형이 \'계급\'인 항목을 만들면 여기서 선택할 수 있어요.</div>'; return; }
    const list = document.createElement('div');
    list.className = 'wrPcRankList';
    docs.forEach(s => {
      const rk = ensureKey(s, 'set');
      const tiers = cleanRankTiers(s.data.rankTiers);
      const group = document.createElement('details');
      group.className = 'wrPcRankGroup';
      group.dataset.pcRankGroup = rk;
      const pickedCount = () => tiers.filter(t => target.linkedRanks.some(r => r.rankKey === rk && r.tierId === t.id)).length;
      const head = document.createElement('summary');
      head.className = 'wrPcRankGroupHead';
      head.innerHTML = `<span class="wrPcRankGroupName"><b>${escapeHtml(s.data.title || '(제목 없음)')}</b>${pcRankNameOf(s.data) ? ` <span class="hint-inline">${escapeHtml(pcRankNameOf(s.data))}</span>` : ''}</span><span class="wrPcRankGroupCount" data-pc-rank-count>${pickedCount() ? pickedCount() + '개 선택' : tiers.length + '개 등급'}</span>`;
      group.appendChild(head);
      const rows = document.createElement('div');
      rows.className = 'wrPcRankGroupRows';
      if (!tiers.length) rows.innerHTML = '<div class="hint">이 계급에 등록된 등급이 없습니다. 먼저 계급 설정에서 등급을 추가해 주세요.</div>';
      tiers.forEach(t => {
        const cur = target.linkedRanks.find(r => r.rankKey === rk && r.tierId === t.id) || null;
        const item = document.createElement('div');
        item.className = 'wrPcRankItem';
        item.dataset.tierId = t.id;
        item.innerHTML = `<label class="wrPcRankPickRow"><input type="checkbox" class="wrPcRankCheck" ${cur ? 'checked' : ''}><span class="wrPcRankPickMain"><span class="wrPcRankTierName">${escapeHtml(t.name || '(등급 이름 없음)')}</span>${t.desc.trim() ? `<span class="wrPcRankTierDesc">${escapeHtml(t.desc)}</span>` : ''}</span></label><div class="wrPcRankNoteWrap"${cur ? '' : ' hidden'}><input type="text" class="wrPcRankNoteInput" maxlength="120" placeholder="짧은 설명 (예: 황태자의 조력자)" value="${escapeAttr((cur && cur.note) || '')}"></div>`;
        const cb = item.querySelector('.wrPcRankCheck');
        const noteWrap = item.querySelector('.wrPcRankNoteWrap');
        const noteInput = item.querySelector('.wrPcRankNoteInput');
        const refreshCount = () => {
          const badge = head.querySelector('[data-pc-rank-count]');
          if (badge) badge.textContent = pickedCount() ? pickedCount() + '개 선택' : tiers.length + '개 등급';
        };
        cb.onchange = () => {
          target.linkedRanks = cleanLinkedRanks(target.linkedRanks);
          if (cb.checked) {
            const note = pcLinkTrim(noteInput.value).slice(0, 120);
            if (!target.linkedRanks.some(r => r.rankKey === rk && r.tierId === t.id)) {
              target.linkedRanks.push(Object.assign({ rankKey: rk, tierId: t.id }, t.name ? { tierName: t.name } : {}, note ? { note } : {}));
            }
            noteWrap.hidden = false;
          } else {
            target.linkedRanks = target.linkedRanks.filter(r => !(r.rankKey === rk && r.tierId === t.id));
            noteWrap.hidden = true;
          }
          refreshCount();
          saveItem(ownerItem); renderList(); updateExportBar();
        };
        noteInput.oninput = () => {
          const ref = target.linkedRanks.find(r => r.rankKey === rk && r.tierId === t.id);
          if (ref) { const nv = pcLinkTrim(noteInput.value).slice(0, 120); if (nv) ref.note = nv; else delete ref.note; }
          saveItem(ownerItem); updateExportBar();
        };
        rows.appendChild(item);
      });
      group.appendChild(rows);
      list.appendChild(group);
    });
    area.appendChild(list);
  }
  function statShortName(name) {
    const chars = Array.from(String(name || ''));
    return chars.length > 5 ? chars.slice(0, 4).join('') + '…' : chars.join('');
  }
  function pcStatRadarSvg(items) {
    const list = cleanStatItems(items);
    while (list.length < STAT_COUNT) list.push({ name: '능력치 ' + (list.length + 1), value: 0 });
    const W = 300, H = 272, cx = 150, cy = 134, R = 82;
    const pt = (i, r) => { const a = (-90 + i * 60) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
    const polyAt = r => [0, 1, 2, 3, 4, 5].map(i => pt(i, r).map(n => n.toFixed(2)).join(',')).join(' ');
    const rings = [0.25, 0.5, 0.75].map(l => `<polygon class="statGraphGrid" points="${polyAt(R * l)}"/>`).join('')
      + `<polygon class="statGraphGrid outer" points="${polyAt(R)}"/>`;
    const axes = [0, 1, 2, 3, 4, 5].map(i => { const p = pt(i, R); return `<line class="statGraphAxis" x1="${cx}" y1="${cy}" x2="${p[0].toFixed(2)}" y2="${p[1].toFixed(2)}"/>`; }).join('');
    const clamped = list.map(it => Math.max(0, Math.min(STAT_BASE, it.value)));
    const verts = list.map((it, i) => pt(i, R * clamped[i] / STAT_BASE));
    const area = `<polygon class="statGraphArea" points="${verts.map(p => p.map(n => n.toFixed(2)).join(',')).join(' ')}"/>`;
    const dots = list.map((it, i) => `<circle class="statGraphDot${it.value > STAT_BASE ? ' max' : ''}" cx="${verts[i][0].toFixed(2)}" cy="${verts[i][1].toFixed(2)}" r="${it.value > STAT_BASE ? 4.2 : 3.4}"/>`).join('');
    const labels = list.map((it, i) => {
      const p = pt(i, R + 17);
      const anchor = Math.abs(p[0] - cx) < 6 ? 'middle' : (p[0] > cx ? 'start' : 'end');
      const ty = p[1] + (i === 0 ? -2 : (i === 3 ? 8 : 3));
      return `<text class="statGraphLabel${it.value > STAT_BASE ? ' max' : ''}" x="${p[0].toFixed(2)}" y="${ty.toFixed(2)}" text-anchor="${anchor}">${escapeHtml(statShortName(it.name))}</text>`;
    }).join('');
    return `<svg class="statGraphChart" viewBox="0 0 ${W} ${H}" role="img" aria-label="능력치 그래프"><title>능력치 그래프</title>${rings}${axes}${area}${dots}${labels}</svg>`;
  }
  function statGraphPreviewHtml(raw) {
    const items = cleanStatItems(raw);
    if (!items.length) return '';
    const total = statTotalOf(items), rank = statRankForTotal(total);
    const rows = items.map((it, i) => `<tr class="statGraphRow" data-stat-row-index="${i}"><th>${escapeHtml(it.name)}</th><td><span class="statGraphValue">${it.value}</span>${it.value > STAT_BASE ? '<span class="statMaxTag">MAX</span>' : ''}</td></tr>`).join('');
    return `<div class="statGraphSummary"><span>총합 <b data-stat-total>${total}</b></span><span>종합 랭크 <b class="statRankBadge" data-stat-rank>${rank}</b></span></div>
      <div class="statGraphLayout"><div class="statGraphChartWrap">${pcStatRadarSvg(items)}</div><table class="statGraphTable"><tbody>${rows}</tbody></table></div>`;
  }

  /* -------- 스킬 (설정 공통 스킬 · 캐릭터 공통/개별 스킬) -------- */
  const SKILL_KINDS = ['버프', '스킬', '기타'];
  /* v4.8.0 (PC): 스킬 속성 — 기본 카드 없음. 사용자가 저장한 속성만 cs_skill_attr_custom_v1 에 쌓여 칩이 된다.
     이미 저장된 스킬(설정·캐릭터 개별·분기별)의 skillAttr 도 처음 열 때 모아 칩으로 보여 준다. */
  const SKILL_ATTR_MAX = 30;
  const SKILL_ATTR_STORAGE_KEY = 'cs_skill_attr_custom_v1';
  function pcSkillTrim(v) { return String(v == null ? '' : v).trim(); }
  function pcSkillAttrValue(v) { return pcSkillTrim(v).slice(0, SKILL_ATTR_MAX); }
  function pcSkillAttrLower(v) { return pcSkillAttrValue(v).toLowerCase(); }
  function pcSkillAttrCustomList() {
    try {
      const raw = JSON.parse(localStorage.getItem(SKILL_ATTR_STORAGE_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      const out = [], seen = new Set();
      for (const it of raw) {
        const a = pcSkillAttrValue(it); if (!a) continue;
        const l = a.toLowerCase(); if (seen.has(l)) continue;
        seen.add(l); out.push(a);
      }
      return out;
    } catch (_) { return []; }
  }
  function pcSaveSkillAttrCustom(list) { try { localStorage.setItem(SKILL_ATTR_STORAGE_KEY, JSON.stringify(list)); } catch (_) { } }
  function pcRememberSkillAttrCustom(attr) {
    const a = pcSkillAttrValue(attr); if (!a) return false;
    const list = pcSkillAttrCustomList(); const l = a.toLowerCase();
    if (list.some(x => x.toLowerCase() === l)) return false;
    list.push(a); pcSaveSkillAttrCustom(list); return true;
  }
  function pcRemoveSkillAttrCustom(attr) {
    const l = pcSkillAttrLower(attr); if (!l) return false;
    const list = pcSkillAttrCustomList(); const next = list.filter(x => x.toLowerCase() !== l);
    if (next.length === list.length) return false;
    pcSaveSkillAttrCustom(next); return true;
  }
  function pcMergeSkillAttrCustom(values) {
    if (!Array.isArray(values)) return false;
    let changed = false;
    for (const v of values) { if (pcRememberSkillAttrCustom(v)) changed = true; }
    return changed;
  }
  function pcCollectExistingSkillAttrs() {
    const vals = [];
    try {
      for (const it of (items || [])) {
        const d = it && it.data; if (!d) continue;
        const kind = d.kind || it.kind;
        if (kind === 'settings' && d.type === '스킬') vals.push(d.skillAttr);
        else if (kind === 'characters') {
          (Array.isArray(d.individualSkills) ? d.individualSkills : []).forEach(sk => { if (sk && typeof sk === 'object') vals.push(sk.skillAttr); });
          (Array.isArray(d.branchProfiles) ? d.branchProfiles : []).forEach(bp => {
            if (bp && Array.isArray(bp.individualSkills)) bp.individualSkills.forEach(sk => { if (sk && typeof sk === 'object') vals.push(sk.skillAttr); });
          });
        }
      }
    } catch (_) { }
    return pcMergeSkillAttrCustom(vals);
  }
  function pcSkillAttrChipsHtml(current) {
    const cur = pcSkillAttrLower(current);
    return pcSkillAttrCustomList().map(a => {
      const active = cur === a.toLowerCase();
      return `<span class="skillAttrChipWrap"><button type="button" class="skillAttrChip${active ? ' active' : ''}" data-skill-attr-chip="${escapeAttr(a)}" data-skill-attr-custom="1" aria-pressed="${active ? 'true' : 'false'}">${escapeHtml(a)}</button><button type="button" class="skillAttrChipX" data-skill-attr-remove="${escapeAttr(a)}" aria-label="${escapeAttr(a)} 속성 칩 삭제">×</button></span>`;
    }).join('');
  }
  function pcSkillAttrFieldHtml(current, inputClass, extraAttrs) {
    try { pcCollectExistingSkillAttrs(); } catch (_) { }
    const val = pcSkillAttrValue(current);
    return `<div class="skillAttrField" data-skill-attr-field><span class="skillAttrLabel">속성</span><div class="skillAttrChips" data-skill-attr-chips role="group" aria-label="속성 빠른 선택">${pcSkillAttrChipsHtml(val)}</div><input type="text" class="${escapeAttr(inputClass || 'skillAttrInput')}" data-skill-attr-input maxlength="${SKILL_ATTR_MAX}" placeholder="속성 직접 입력" aria-label="속성" value="${escapeAttr(val)}" ${extraAttrs || ''}></div>`;
  }
  function bindSkillAttrField(field, onChange) {
    if (!field) return;
    const input = field.querySelector('[data-skill-attr-input]');
    const sync = () => {
      const cur = pcSkillAttrLower(input ? input.value : '');
      field.querySelectorAll('[data-skill-attr-chip]').forEach(btn => {
        const on = pcSkillAttrLower(btn.dataset.skillAttrChip) === cur;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    const refresh = () => {
      const chips = field.querySelector('[data-skill-attr-chips]');
      if (chips) chips.innerHTML = pcSkillAttrChipsHtml(input ? input.value : '');
      field.querySelectorAll('[data-skill-attr-chip]').forEach(btn => { btn.onclick = onChip; });
      field.querySelectorAll('[data-skill-attr-remove]').forEach(btn => { btn.onclick = onRemove; });
      sync();
    };
    const onChip = (e) => {
      const btn = e.currentTarget;
      if (!input) return;
      const val = pcSkillAttrValue(btn.dataset.skillAttrChip);
      const next = pcSkillAttrLower(input.value) === val.toLowerCase() ? '' : val;
      input.value = next;
      if (next) pcRememberSkillAttrCustom(next);
      if (onChange) onChange(next);
      refresh();
    };
    const onRemove = (e) => {
      const btn = e.currentTarget;
      pcRemoveSkillAttrCustom(btn.dataset.skillAttrRemove || '');
      refresh();
    };
    field.querySelectorAll('[data-skill-attr-chip]').forEach(btn => { btn.onclick = onChip; });
    field.querySelectorAll('[data-skill-attr-remove]').forEach(btn => { btn.onclick = onRemove; });
    if (input) {
      input.oninput = (e) => {
        const val = pcSkillAttrValue(e.target.value);
        if (onChange) onChange(val);
        sync();
      };
      input.onchange = (e) => {
        const val = pcSkillAttrValue(e.target.value);
        if (val) { pcRememberSkillAttrCustom(val); if (onChange) onChange(val); refresh(); }
      };
    }
    sync();
  }
  function pcSkillMeta(obj) {
    const rawKind = pcSkillTrim(obj && obj.skillKind);
    const kind = SKILL_KINDS.includes(rawKind) ? rawKind : (rawKind ? '기타' : '스킬');
    let custom = pcSkillTrim(obj && obj.skillKindCustom).slice(0, 40);
    if (rawKind && !SKILL_KINDS.includes(rawKind) && !custom) custom = rawKind.slice(0, 40);
    return { skillKind: kind, skillKindCustom: kind === '기타' ? custom : '', skillLevel: pcSkillTrim(obj && obj.skillLevel).slice(0, 40), skillGrade: pcSkillTrim(obj && obj.skillGrade).slice(0, 40), skillAttr: pcSkillAttrValue(obj && obj.skillAttr) };
  }
  function pcSkillKindLabel(obj) {
    const m = pcSkillMeta(obj);
    return m.skillKind === '기타' ? (m.skillKindCustom || '기타') : m.skillKind;
  }
  function cleanCommonSkills(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const r of raw) {
      let ref = '';
      if (typeof r === 'string') ref = r;
      else if (r && typeof r === 'object') ref = r.key || r.id || '';
      ref = pcSkillTrim(ref);
      if (ref && !out.includes(ref)) out.push(ref);
    }
    return out;
  }
  function cleanIndividualSkills(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const s of raw) {
      if (!s || typeof s !== 'object') continue;
      const name = pcSkillTrim(s.name).slice(0, 80);
      if (!name) continue;
      const m = pcSkillMeta(s);
      const descRaw = s.description != null ? s.description : (s.desc != null ? s.desc : (s.body != null ? s.body : ''));
      out.push({ name, skillKind: m.skillKind, skillKindCustom: m.skillKindCustom, skillLevel: m.skillLevel, skillGrade: m.skillGrade, skillAttr: m.skillAttr, description: String(descRaw == null ? '' : descRaw) });
    }
    return out;
  }

  function cleanBranchProfiles(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const b of raw) {
      if (!b || typeof b !== 'object') continue;
      const title = pcSkillTrim(b.title).slice(0, 80);
      const period = pcSkillTrim(b.period).slice(0, 80);
      const stat = cleanStatItems(b.statGraph);
      const commonSkills = cleanCommonSkills(b.commonSkills);
      const individualSkills = cleanIndividualSkills(b.individualSkills);
      const body = String(b.body == null ? '' : b.body);
      const id = pcSkillTrim(b.id);
      const branch = { title, period, statGraph: stat.length ? { items: stat.map(it => ({ name: it.name, value: it.value })) } : null, commonSkills, individualSkills, body };
      const linkedRanks = cleanLinkedRanks(b.linkedRanks);
      if (linkedRanks.length) branch.linkedRanks = linkedRanks;
      if (id) branch.id = id;
      /* v3.2.0: 분기별 프로필의 앱 전용 필드(HTML 본문 등)를 그대로 돌려준다 */
      if (b._extra && typeof b._extra === 'object' && !Array.isArray(b._extra)) branch._extra = b._extra;
      out.push(branch);
    }
    return out;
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
      if (d.type === '스킬') {
        const m = pcSkillMeta(d);
        out.skillKind = m.skillKind;
        if (m.skillKindCustom) out.skillKindCustom = m.skillKindCustom;
        if (m.skillLevel) out.skillLevel = m.skillLevel;
        if (m.skillGrade) out.skillGrade = m.skillGrade;
        if (m.skillAttr) out.skillAttr = m.skillAttr;
      }
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
      const settingLinkedIds = Array.isArray(d.linkedIds) ? d.linkedIds.map(v => String(v || '').trim()).filter(Boolean) : [];
      if (settingLinkedIds.length) out.linkedIds = settingLinkedIds;
      // v3.0.5: 연동 캐릭터 짧은 설명
      const charNotes = (d.linkedCharNotes && typeof d.linkedCharNotes === 'object' && !Array.isArray(d.linkedCharNotes)) ? d.linkedCharNotes : {};
      const cleanCharNotes = {};
      Object.keys(charNotes).forEach(k => { const kk = String(k).trim(), vv = String(charNotes[k] == null ? '' : charNotes[k]).trim(); if (kk && vv) cleanCharNotes[kk] = vv; });
      if (Object.keys(cleanCharNotes).length) out.linkedCharNotes = cleanCharNotes;
      const relKeyList = (field) => (Array.isArray(d[field]) ? d[field] : []).map(v => String(v || '').trim()).filter(Boolean);
      if (relKeyList('linkedRegionKeys').length) out.linkedRegionKeys = relKeyList('linkedRegionKeys');
      if (relKeyList('linkedCultureKeys').length) out.linkedCultureKeys = relKeyList('linkedCultureKeys');
      if (relKeyList('linkedLawKeys').length) out.linkedLawKeys = relKeyList('linkedLawKeys');
      // v3.0.1: 신규 4종 전용 필드
      const era = String(d.era == null ? '' : d.era).trim().slice(0, 80);
      if (era) out.era = era;
      const lawArticles = cleanLawArticles(d.lawArticles);
      if (lawArticles.length) out.lawArticles = lawArticles;
      const specialGrades = cleanSpecialGrades(d.specialGrades);
      if (specialGrades.length) out.specialGrades = specialGrades;
      const baseStats = cleanSettingBaseStats(d.baseStats);
      if (baseStats) out.baseStats = baseStats;
      const rankName = pcRankNameOf(d);
      if (rankName) out.rankName = rankName;
      const rankTiers = cleanRankTiers(d.rankTiers);
      if (rankTiers.length) out.rankTiers = rankTiers;
    } else if (d.kind === 'characters') {
      out.name = d.name || '';
      if (d.group && String(d.group).trim()) out.group = String(d.group).trim();
      if (d.alias) out.alias = d.alias;
      if (d.age) out.age = d.age;
      if (d.role) out.role = d.role;
      if (d.raceKey && String(d.raceKey).trim()) out.raceKey = String(d.raceKey).trim();
      if (d.regionKey && String(d.regionKey).trim()) out.regionKey = String(d.regionKey).trim();
      if (d.classificationKey && String(d.classificationKey).trim()) out.classificationKey = String(d.classificationKey).trim();
      const charLinkedIds = Array.isArray(d.linkedIds) ? d.linkedIds.map(v => String(v || '').trim()).filter(Boolean) : [];
      if (charLinkedIds.length) out.linkedIds = charLinkedIds;
      const jobKeys = (Array.isArray(d.jobKeys) ? d.jobKeys : []).map(v => String(v || '').trim()).filter(Boolean);
      if (jobKeys.length) out.jobKeys = jobKeys;
      const specialKeys = (Array.isArray(d.specialKeys) ? d.specialKeys : []).map(v => String(v || '').trim()).filter(Boolean);
      if (specialKeys.length) out.specialKeys = specialKeys;
      const gradeMap = pcSpecialGradeMapOf(d);
      if (Object.keys(gradeMap).length) out.specialGradeMap = gradeMap;
      const linkedRanks = cleanLinkedRanks(d.linkedRanks);
      if (linkedRanks.length) out.linkedRanks = linkedRanks;
      const stat = cleanStatItems(d.statGraph);
      if (stat.length) out.statGraph = { items: stat.map(it => ({ name: it.name, value: it.value })) };
      const commonSkills = cleanCommonSkills(d.commonSkills);
      if (commonSkills.length) out.commonSkills = commonSkills;
      const individualSkills = cleanIndividualSkills(d.individualSkills);
      if (individualSkills.length) out.individualSkills = individualSkills;
      const branchProfiles = cleanBranchProfiles(d.branchProfiles);
      if (branchProfiles.length) out.branchProfiles = branchProfiles;
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'relations') {
      out.title = d.title || '';
      if (d.relationKind) out.relationKind = d.relationKind;
      out.members = (d.members || []).map(k => String(k).trim()).filter(Boolean);
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
      /* v3.1.7: 관계도 연결 문서(linkedIds) 왕복 보존 */
      const relLinkedIds = Array.isArray(d.linkedIds) ? d.linkedIds.map(v => String(v || '').trim()).filter(Boolean) : [];
      if (relLinkedIds.length) out.linkedIds = relLinkedIds;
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
      out.lineStyle = d.lineStyle === 'dashed' ? 'dashed' : 'solid';
      out.body = d.body || '';
    } else if (d.kind === 'organization') {
      out.title = d.title || '';
      const rawRankChars = Array.isArray(d.rankCharacterKeys) ? d.rankCharacterKeys : [];
      const pairs = (d.ranks || []).map((rank, i) => [rank, (d.rankNotes || [])[i] || '', (Array.isArray(rawRankChars[i]) ? rawRankChars[i] : []).map(k => String(k || '').trim()).filter(Boolean)])
        .filter(([rank]) => String(rank || '').trim() !== '');
      out.ranks = pairs.map(([rank]) => rank);
      out.rankNotes = pairs.map(([, note]) => note);
      if (pairs.some(([, , keys]) => keys.length)) out.rankCharacterKeys = pairs.map(([, , keys]) => keys);
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
      const orgLinkedIds = Array.isArray(d.linkedIds) ? d.linkedIds.map(v => String(v || '').trim()).filter(Boolean) : [];
      if (orgLinkedIds.length) out.linkedIds = orgLinkedIds;
      /* v3.1.15: 조직도 내부 관계도(relationCharts) — PC 왕복 보존 (빈 배열도 실어 PC에서 모두 지운 경우를 전달) */
      out.relationCharts = (Array.isArray(d.relationCharts) ? d.relationCharts : []).map((rc, ci) => {
        const members = (Array.isArray(rc && rc.members) ? rc.members : []).slice(0, 14).map((m, mi) => {
          if (typeof m === 'string') return { id: 'rcm_' + ci + '_' + mi, name: m };
          const mm = m && typeof m === 'object' ? m : {};
          const outM = { id: String(mm.id || ('rcm_' + ci + '_' + mi)).trim() || ('rcm_' + ci + '_' + mi), name: String(mm.name || '').trim() };
          if (mm.charId && String(mm.charId).trim()) outM.charId = String(mm.charId).trim();
          if (mm.characterKey && String(mm.characterKey).trim()) outM.characterKey = String(mm.characterKey).trim();
          return outM;
        });
        const mids = new Set(members.map(m => m.id));
        const arrows = (Array.isArray(rc && rc.arrows) ? rc.arrows : []).map((a, ai) => {
          if (!a || typeof a !== 'object') return null;
          const from = String(a.from || '').trim(), to = String(a.to || '').trim();
          if (!mids.has(from) || !mids.has(to) || from === to) return null;
          return { id: String(a.id || ('rca_' + ci + '_' + ai)).trim() || ('rca_' + ci + '_' + ai), from, to, style: a.style === 'dashed' ? 'dashed' : 'solid', dir: a.dir === 'backward' || a.dir === 'both' ? a.dir : 'forward', color: ['red', 'blue', 'green'].includes(a.color) ? a.color : 'red', label: String(a.label || '').trim().slice(0, 60) };
        }).filter(Boolean);
        return { id: String((rc && rc.id) || ('rcc_' + ci)).trim() || ('rcc_' + ci), title: String((rc && rc.title) || '').trim() || ('관계도 ' + (ci + 1)), members, arrows };
      });
    } else if (d.kind === 'timeline') {
      out.title = d.title || '';
      if (d.category && String(d.category).trim()) out.category = String(d.category).trim();
      if (d.dateLabel) out.dateLabel = d.dateLabel;
      if (d.order !== '' && d.order !== undefined && d.order !== null) {
        const n = Number(d.order);
        out.order = Number.isNaN(n) ? d.order : n;
      }
      const related = (d.relatedCharacters || [])
        .map(r => ({ characterKey: String(r && r.characterKey != null ? r.characterKey : '').trim(), note: String(r && r.note != null ? r.note : '').trim() }))
        .filter(r => r.characterKey);
      if (related.length) out.relatedCharacters = related;
      out.body = d.body || '';
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'characterTimelines') {
      out.title = d.title || '';
      out.characterKey = String(d.characterKey || '').trim();
      if (d.dateLabel) out.dateLabel = d.dateLabel;
      if (d.order !== '' && d.order !== undefined && d.order !== null) {
        const n = Number(d.order);
        out.order = Number.isNaN(n) ? d.order : n;
      }
      if (d.relatedEventKey && String(d.relatedEventKey).trim()) out.relatedEventKey = String(d.relatedEventKey).trim();
      const subs = (d.subEvents || [])
        .map(s => ({ title: String(s && s.title != null ? s.title : '').trim(), body: String(s && s.body != null ? s.body : '') }))
        .filter(s => s.title !== '' || s.body !== '');
      if (subs.length) out.subEvents = subs;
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
    } else if (d.kind === 'foreshadows') {
      out.title = d.title || '';
      out.content = d.content || '';
      out.status = FORESHADOW_STATUSES.some(o => o.value === d.status) ? d.status : 'open';
      out.importance = FORESHADOW_IMPORTANCES.some(o => o.value === d.importance) ? d.importance : 'normal';
      if (d.folder && String(d.folder).trim()) out.folder = String(d.folder).trim();
      const planted = (d.plantedSerialKeys || []).map(k => String(k || '').trim()).filter(Boolean);
      if (planted.length) out.plantedSerialKeys = planted;
      const resolved = (d.resolvedSerialKeys || []).map(k => String(k || '').trim()).filter(Boolean);
      if (resolved.length) out.resolvedSerialKeys = resolved;
      const related = (d.relatedCharacterKeys || []).map(k => String(k || '').trim()).filter(Boolean);
      if (related.length) out.relatedCharacterKeys = related;
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'sentenceVault') {
      out.category = SENTENCE_CATEGORIES.some(o => o.value === d.category) ? d.category : 'description';
      out.text = d.text || '';
      if (d.label && String(d.label).trim()) out.label = String(d.label).trim();
      if (d.sourceStoryKey && String(d.sourceStoryKey).trim()) out.sourceStoryKey = String(d.sourceStoryKey).trim();
      if (d.sourceExcerpt && String(d.sourceExcerpt).trim()) out.sourceExcerpt = String(d.sourceExcerpt).trim();
      const svChars = (d.characterKeys || []).map(k => String(k || '').trim()).filter(Boolean);
      if (svChars.length) out.characterKeys = svChars;
      if (d.memo && String(d.memo).trim()) out.memo = String(d.memo);
      if (d.tags && d.tags.length) out.tags = d.tags;
    } else if (d.kind === 'sseol') {
      out.title = d.title || '';
      out.posts = (d.posts || []).filter(s => s !== '');
    }
    /* v3.2.0: 앱 왕복 메타 그대로 반환 — PC는 건드리지 않는다 */
    if (d.appId) out.appId = d.appId;
    if (d.baseUpdatedAt != null) out.baseUpdatedAt = d.baseUpdatedAt;
    if (d.baseHash) out.baseHash = d.baseHash;
    if (d._appPreserve && typeof d._appPreserve === 'object') out._appPreserve = d._appPreserve;
    return out;
  }

  function buildExportPayload() {
    const selected = items.filter(it => it.selected);
    const src = readSourceMeta();
    const payload = {
      format: 'creative-studio-import',
      version: 1,
      items: selected.map(cleanItemForExport)
    };
    /* v3.2.0: 앱에서 내보낸 프로젝트 식별 정보와 기준 시각을 그대로 돌려준다(다른 프로젝트에 잘못 덮어쓰기 방지·동시 수정 판단 기준) */
    if (src.projectId) payload.projectId = src.projectId;
    if (src.projectName) payload.projectName = src.projectName;
    if (src.exportedAt != null) payload.exportedAt = src.exportedAt;
    if (src.fieldPresence === true) payload.fieldPresence = true;
    const attrCustom = pcSkillAttrCustomList();
    if (attrCustom.length) payload.skillAttrCustom = attrCustom;
    return payload;
  }

  function validateExportPayload(payload) {
    const errors = [];
    const selectedItems = items.filter(it => it.selected);
    const issueMeta = new Map();
    const genericIssues = (errList) => errList.map(raw => ({ uid: '', kind: '', kindLabel: '공통', title: '내보내기', reason: raw }));
    let jsonText = '';
    let parsed = null;
    try {
      jsonText = JSON.stringify(payload, null, 2);
      parsed = JSON.parse(jsonText);
    } catch (err) {
      return { ok: false, errors: ['JSON 문법 오류가 발생했어요.'], issues: genericIssues(['JSON 문법 오류가 발생했어요.']), summaryText: '', jsonText: '' };
    }

    if (!parsed || parsed.format !== 'creative-studio-import' || parsed.version !== 1) {
      errors.push('창작소 규격(format/version)이 올바르지 않아요.');
    }
    if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
      errors.push('내보낼 항목이 0개예요. 최소 1개 이상 선택해 주세요.');
      return { ok: false, errors, issues: genericIssues(errors), summaryText: '선택된 항목 없음', jsonText };
    }

    const VALID_SETTING_TYPES = SETTING_TYPES;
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
      const errStartIdx = errors.length;
      const label = it.kind === 'sentenceVault' ? (String(it.text || '').trim().slice(0, 24) || '문장') : (it.title || it.name || it.label || `${idx + 1}번째 항목`);
      const kLabel = it.kind === 'settings' ? settingKindChipLabelOf(it.type) : (KIND_MAP[it.kind] || it.kind);
      kindCounts[kLabel] = (kindCounts[kLabel] || 0) + 1;
      if (!KINDS.some(k => k.id !== 'all' && k.id === it.kind)) errors.push(`[${label}] 지원하지 않는 항목 종류예요.`);

      if (it.kind === 'settings') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 설정 제목(title)이 비어 있어요.`);
        if (!String(it.body || '').trim()) errors.push(`[${label}] 설정 본문(body)이 비어 있어요.`);
        if (it.type && !VALID_SETTING_TYPES.includes(it.type)) {
          errors.push(`[${label}] 설정 유형(${it.type})은 세계관·지역·종족·분류·문화·법칙·계급·조직·아이템·스킬·직업·특수·기타 중 하나여야 해요.`);
        }
        if (it.linkedRegionKeys != null) {
          if (!Array.isArray(it.linkedRegionKeys)) errors.push(`[${label}] 연동 지역(linkedRegionKeys)은 목록이어야 해요.`);
          else it.linkedRegionKeys.forEach(k => { if (k) checkRef(String(k).trim(), 'settings', label, '지역'); });
        }
        if (it.linkedCultureKeys != null) {
          if (!Array.isArray(it.linkedCultureKeys)) errors.push(`[${label}] 연동 문화(linkedCultureKeys)은 목록이어야 해요.`);
          else it.linkedCultureKeys.forEach(k => { if (k) checkRef(String(k).trim(), 'settings', label, '문화'); });
        }
        if (it.linkedLawKeys != null) {
          if (!Array.isArray(it.linkedLawKeys)) errors.push(`[${label}] 연동 법칙(linkedLawKeys)은 목록이어야 해요.`);
          else it.linkedLawKeys.forEach(k => { if (k) checkRef(String(k).trim(), 'settings', label, '법칙'); });
        }
        if (it.rankName != null && typeof it.rankName !== 'string') errors.push(`[${label}] 계급 명칭(rankName)은 문자열이어야 해요.`);
        if (it.rankTiers != null) {
          if (!Array.isArray(it.rankTiers)) errors.push(`[${label}] 계급 등급(rankTiers)은 목록이어야 해요.`);
          else {
            const seenTierIds = new Set();
            it.rankTiers.forEach((t, ti) => {
              if (!t || typeof t !== 'object') { errors.push(`[${label}] 계급 등급 ${ti + 1} 형식이 올바르지 않아요.`); return; }
              for (const f of ['id', 'name', 'desc']) if (t[f] != null && typeof t[f] !== 'string') errors.push(`[${label}] 계급 등급 ${ti + 1} ${f} 형식이 올바르지 않아요.`);
              const tid = String(t.id == null ? '' : t.id).trim();
              if (!tid) errors.push(`[${label}] 계급 등급 ${ti + 1} id가 비어 있어요.`);
              else if (seenTierIds.has(tid)) errors.push(`[${label}] 계급 등급 id(${tid})가 중복돼 있어요.`);
              seenTierIds.add(tid);
              if (!String(t.name == null ? '' : t.name).trim() && !String(t.desc == null ? '' : t.desc).trim()) errors.push(`[${label}] 계급 등급 ${ti + 1} 이름이 비어 있어요.`);
            });
          }
        }
        if (it.type === '스킬' && it.skillKind != null && String(it.skillKind).trim() && !SKILL_KINDS.includes(String(it.skillKind).trim())) {
          errors.push(`[${label}] 스킬 세부 분류(skillKind)는 버프·스킬·기타 중 하나여야 해요.`);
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
        checkRef(it.classificationKey, 'settings', label, '분류');
        if (it.jobKeys != null) {
          if (!Array.isArray(it.jobKeys)) errors.push(`[${label}] 직업(jobKeys)은 목록이어야 해요.`);
          else it.jobKeys.forEach(k => { if (k) checkRef(String(k).trim(), 'settings', label, '직업'); });
        }
        if (it.specialKeys != null) {
          if (!Array.isArray(it.specialKeys)) errors.push(`[${label}] 특수(specialKeys)은 목록이어야 해요.`);
          else it.specialKeys.forEach(k => { if (k) checkRef(String(k).trim(), 'settings', label, '특수'); });
        }
        if (it.specialGradeMap != null) {
          if (typeof it.specialGradeMap !== 'object' || Array.isArray(it.specialGradeMap)) errors.push(`[${label}] 특수 등급 매핑(specialGradeMap)은 객체여야 해요.`);
          else Object.keys(it.specialGradeMap).forEach(k => { if (k) checkRef(String(k).trim(), 'settings', label, '특수'); });
        }
        if (it.linkedRanks != null) {
          if (!Array.isArray(it.linkedRanks)) errors.push(`[${label}] 계급 연결(linkedRanks)은 목록이어야 해요.`);
          else it.linkedRanks.forEach((r, ri) => {
            if (!r || typeof r !== 'object') { errors.push(`[${label}] 계급 연결 ${ri + 1} 형식이 올바르지 않아요.`); return; }
            const rk = String(r.rankKey == null ? '' : r.rankKey).trim();
            if (!rk) errors.push(`[${label}] 계급 연결 ${ri + 1}의 계급(rankKey)이 비어 있어요.`);
            else checkRef(rk, 'settings', label, '계급');
            if (!String(r.tierId == null ? '' : r.tierId).trim()) errors.push(`[${label}] 계급 연결 ${ri + 1}의 등급(tierId)이 비어 있어요.`);
            if (r.note != null && typeof r.note !== 'string') errors.push(`[${label}] 계급 연결 ${ri + 1} 짧은 설명(note)은 문자열이어야 해요.`);
          });
        }
        if (it.statGraph != null) {
          const statItems = it.statGraph && Array.isArray(it.statGraph.items) ? it.statGraph.items : null;
          if (!statItems || statItems.length < 1) errors.push(`[${label}] 능력치 그래프(statGraph)는 1개 이상의 항목이 필요해요.`);
          else if (statItems.length > 6) errors.push(`[${label}] 능력치 그래프 항목은 최대 6개까지예요.`);
          else statItems.forEach((st, si) => {
            if (!st || typeof st !== 'object') { errors.push(`[${label}] 능력치 ${si + 1} 형식이 올바르지 않아요.`); return; }
            if (!String(st.name || '').trim()) errors.push(`[${label}] 능력치 ${si + 1} 이름이 비어 있어요.`);
            const n = Number(st.value);
            if (!Number.isFinite(n) || n < 0 || n > 99999) errors.push(`[${label}] 능력치 ${si + 1} 수치는 0~99999 사이여야 해요.`);
          });
        }
        if (it.commonSkills != null) {
          if (!Array.isArray(it.commonSkills)) errors.push(`[${label}] 공통 스킬(commonSkills)은 목록이어야 해요.`);
          else {
            const seenSkills = new Set();
            it.commonSkills.forEach((sk, si) => {
              if (typeof sk !== 'string' || !sk.trim()) { errors.push(`[${label}] 공통 스킬 ${si + 1}의 참조 키가 비어 있어요.`); return; }
              const key = sk.trim();
              if (seenSkills.has(key)) errors.push(`[${label}] 공통 스킬에 같은 항목(${key})이 중복돼 있어요.`);
              seenSkills.add(key);
              checkRef(key, 'settings', label, '스킬');
            });
          }
        }
        if (it.individualSkills != null) {
          if (!Array.isArray(it.individualSkills)) errors.push(`[${label}] 개별 스킬(individualSkills)은 목록이어야 해요.`);
          else it.individualSkills.forEach((sk, si) => {
            if (!sk || typeof sk !== 'object') { errors.push(`[${label}] 개별 스킬 ${si + 1} 형식이 올바르지 않아요.`); return; }
            if (!String(sk.name || '').trim()) errors.push(`[${label}] 개별 스킬 ${si + 1} 이름이 비어 있어요.`);
            if (sk.skillKind != null && String(sk.skillKind).trim() && !SKILL_KINDS.includes(String(sk.skillKind).trim())) errors.push(`[${label}] 개별 스킬 ${si + 1} 세부 분류(skillKind)는 버프·스킬·기타 중 하나여야 해요.`);
            if (sk.description != null && typeof sk.description !== 'string') errors.push(`[${label}] 개별 스킬 ${si + 1} 설명 형식이 올바르지 않아요.`);
          });
        }
        if (it.branchProfiles != null) {
          if (!Array.isArray(it.branchProfiles)) errors.push(`[${label}] 분기별 프로필(branchProfiles)은 목록이어야 해요.`);
          else it.branchProfiles.forEach((bp, bi) => {
            const bl = `[${label} · 분기 ${bi + 1}${bp && String(bp.title || '').trim() ? ' ' + String(bp.title).trim() : ''}]`;
            if (!bp || typeof bp !== 'object') { errors.push(`${bl} 분기별 프로필 형식이 올바르지 않아요.`); return; }
            if (bp.title != null && typeof bp.title !== 'string') errors.push(`${bl} 분기 이름(title) 형식이 올바르지 않아요.`);
            if (bp.period != null && typeof bp.period !== 'string') errors.push(`${bl} 시기(period) 형식이 올바르지 않아요.`);
            if (bp.body != null && typeof bp.body !== 'string') errors.push(`${bl} 내용(body) 형식이 올바르지 않아요.`);
            if (bp.statGraph != null) {
              const statItems = bp.statGraph && Array.isArray(bp.statGraph.items) ? bp.statGraph.items : null;
              if (!statItems || statItems.length < 1) errors.push(`${bl} 능력치 그래프(statGraph)는 1개 이상의 항목이 필요해요.`);
              else if (statItems.length > 6) errors.push(`${bl} 능력치 그래프 항목은 최대 6개까지예요.`);
              else statItems.forEach((st, si) => {
                if (!st || typeof st !== 'object') { errors.push(`${bl} 능력치 ${si + 1} 형식이 올바르지 않아요.`); return; }
                if (!String(st.name || '').trim()) errors.push(`${bl} 능력치 ${si + 1} 이름이 비어 있어요.`);
                const n = Number(st.value);
                if (!Number.isFinite(n) || n < 0 || n > 99999) errors.push(`${bl} 능력치 ${si + 1} 수치는 0~99999 사이여야 해요.`);
              });
            }
            if (bp.commonSkills != null) {
              if (!Array.isArray(bp.commonSkills)) errors.push(`${bl} 공통 스킬(commonSkills)은 목록이어야 해요.`);
              else {
                const seenSkills = new Set();
                bp.commonSkills.forEach((sk, si) => {
                  if (typeof sk !== 'string' || !sk.trim()) { errors.push(`${bl} 공통 스킬 ${si + 1}의 참조 키가 비어 있어요.`); return; }
                  const key = sk.trim();
                  if (seenSkills.has(key)) errors.push(`${bl} 공통 스킬에 같은 항목(${key})이 중복돼 있어요.`);
                  seenSkills.add(key);
                  checkRef(key, 'settings', bl, '스킬');
                });
              }
            }
            if (bp.individualSkills != null) {
              if (!Array.isArray(bp.individualSkills)) errors.push(`${bl} 개별 스킬(individualSkills)은 목록이어야 해요.`);
              else bp.individualSkills.forEach((sk, si) => {
                if (!sk || typeof sk !== 'object') { errors.push(`${bl} 개별 스킬 ${si + 1} 형식이 올바르지 않아요.`); return; }
                if (!String(sk.name || '').trim()) errors.push(`${bl} 개별 스킬 ${si + 1} 이름이 비어 있어요.`);
                if (sk.skillKind != null && String(sk.skillKind).trim() && !SKILL_KINDS.includes(String(sk.skillKind).trim())) errors.push(`${bl} 개별 스킬 ${si + 1} 세부 분류(skillKind)는 버프·스킬·기타 중 하나여야 해요.`);
                if (sk.description != null && typeof sk.description !== 'string') errors.push(`${bl} 개별 스킬 ${si + 1} 설명 형식이 올바르지 않아요.`);
              });
            }
            if (bp.linkedRanks != null) {
              if (!Array.isArray(bp.linkedRanks)) errors.push(`${bl} 계급 연결(linkedRanks)은 목록이어야 해요.`);
              else bp.linkedRanks.forEach((r, ri) => {
                if (!r || typeof r !== 'object') { errors.push(`${bl} 계급 연결 ${ri + 1} 형식이 올바르지 않아요.`); return; }
                const rk = String(r.rankKey == null ? '' : r.rankKey).trim();
                if (!rk) errors.push(`${bl} 계급 연결 ${ri + 1}의 계급(rankKey)이 비어 있어요.`);
                else checkRef(rk, 'settings', bl, '계급');
                if (!String(r.tierId == null ? '' : r.tierId).trim()) errors.push(`${bl} 계급 연결 ${ri + 1}의 등급(tierId)이 비어 있어요.`);
                if (r.note != null && typeof r.note !== 'string') errors.push(`${bl} 계급 연결 ${ri + 1} 짧은 설명(note)은 문자열이어야 해요.`);
              });
            }
          });
        }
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
        if (it.lineStyle != null && !['solid', 'dashed'].includes(it.lineStyle)) errors.push(`[${label}] 선 스타일(lineStyle)이 올바르지 않아요.`);
      } else if (it.kind === 'organization') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 조직명(title)이 비어 있어요.`);
        if ((!it.ranks || !it.ranks.length) && !String(it.body || '').trim()) {
          errors.push(`[${label}] 직급이나 본문을 입력해 주세요.`);
        }
        if (it.rankCharacterKeys != null) {
          if (!Array.isArray(it.rankCharacterKeys)) errors.push(`[${label}] 계급별 캐릭터(rankCharacterKeys)는 목록이어야 해요.`);
          else it.rankCharacterKeys.forEach((list, ri) => {
            if (!Array.isArray(list)) { errors.push(`[${label}] 계급 ${ri + 1} 캐릭터 목록은 목록이어야 해요.`); return; }
            list.forEach(k => { if (k && typeof k === 'string') checkRef(k.trim(), 'characters', label); });
          });
        }
        if (it.relationCharts != null) {
          if (!Array.isArray(it.relationCharts)) errors.push(`[${label}] 내부 관계도(relationCharts)는 목록이어야 해요.`);
          else it.relationCharts.forEach((rc, ci) => {
            if (!rc || typeof rc !== 'object') { errors.push(`[${label}] 내부 관계도 ${ci + 1} 형식이 올바르지 않아요.`); return; }
            if (!String(rc.title || '').trim()) errors.push(`[${label}] 내부 관계도 ${ci + 1} 이름(title)이 비어 있어요.`);
            const members = Array.isArray(rc.members) ? rc.members : [];
            if (members.length > 14) errors.push(`[${label}] 내부 관계도 ${ci + 1} 인물은 최대 14명까지 배치할 수 있어요.`);
            const mids = new Set(members.map(m => m && m.id).filter(Boolean));
            (rc.arrows || []).forEach((a, ai) => {
              if (!a || !mids.has(a.from) || !mids.has(a.to) || a.from === a.to) errors.push(`[${label}] 내부 관계도 ${ci + 1} 화살표 ${ai + 1}의 두 인물이 올바르지 않아요.`);
              if (a && !['red', 'blue', 'green'].includes(a.color)) errors.push(`[${label}] 내부 관계도 ${ci + 1} 화살표 ${ai + 1} 색상이 올바르지 않아요.`);
              if (a && !['solid', 'dashed'].includes(a.style)) errors.push(`[${label}] 내부 관계도 ${ci + 1} 화살표 ${ai + 1} 선 스타일이 올바르지 않아요.`);
              if (a && !['forward', 'backward', 'both'].includes(a.dir)) errors.push(`[${label}] 내부 관계도 ${ci + 1} 화살표 ${ai + 1} 방향이 올바르지 않아요.`);
            });
          });
        }
      } else if (it.kind === 'timeline') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 사건 제목(title)이 비어 있어요.`);
        if (!String(it.body || '').trim()) errors.push(`[${label}] 사건 본문(body)이 비어 있어요.`);
        if (it.relatedCharacters != null) {
          if (!Array.isArray(it.relatedCharacters)) errors.push(`[${label}] 관련 인물(relatedCharacters)은 목록이어야 해요.`);
          else {
            const seenPeople = new Set();
            it.relatedCharacters.forEach((r, ri) => {
              if (!r || typeof r !== 'object' || !String(r.characterKey || '').trim()) {
                errors.push(`[${label}] 관련 인물 ${ri + 1}의 캐릭터(characterKey)가 비어 있어요.`);
                return;
              }
              if (seenPeople.has(r.characterKey)) errors.push(`[${label}] 관련 인물에 같은 캐릭터(${r.characterKey})가 중복돼 있어요.`);
              seenPeople.add(r.characterKey);
              checkRef(r.characterKey, 'characters', label);
              if (r.note != null && typeof r.note !== 'string') errors.push(`[${label}] 관련 인물 ${ri + 1} 설명 형식이 올바르지 않아요.`);
            });
          }
        }
      } else if (it.kind === 'characterTimelines') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 개별 타임라인 제목(title)이 비어 있어요.`);
        if (!String(it.characterKey || '').trim()) errors.push(`[${label}] 개별 타임라인의 캐릭터(characterKey)를 선택해 주세요.`);
        checkRef(it.characterKey, 'characters', label);
        if (it.relatedEventKey) checkRef(it.relatedEventKey, 'timeline', label);
        if (!String(it.body || '').trim()) errors.push(`[${label}] 개별 타임라인 본문(body)이 비어 있어요.`);
        if (it.subEvents != null) {
          if (!Array.isArray(it.subEvents)) errors.push(`[${label}] 세부 사건(subEvents)은 목록이어야 해요.`);
          else it.subEvents.forEach((s, si) => {
            if (!s || typeof s !== 'object' || !String(s.title || '').trim()) errors.push(`[${label}] 세부 사건 ${si + 1}의 제목이 비어 있어요.`);
            else if (s.body != null && typeof s.body !== 'string') errors.push(`[${label}] 세부 사건 ${si + 1} 본문 형식이 올바르지 않아요.`);
          });
        }
      } else if (it.kind === 'stories' || it.kind === 'serials') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 제목(title)이 비어 있어요.`);
        if (it.folder && /[\\/]/.test(it.folder)) errors.push(`[${label}] 폴더명(${it.folder})에는 중첩 폴더(/, \\)를 쓸 수 없어요.`);
        if (!String(it.body || '').trim()) errors.push(`[${label}] 본문(body)이 비어 있어요.`);
      } else if (it.kind === 'foreshadows') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 떡밥 제목(title)이 비어 있어요.`);
        if (!FORESHADOW_STATUSES.some(o => o.value === it.status)) errors.push(`[${label}] 떡밥 상태(status)는 open·progress·resolved·dropped 중 하나여야 해요.`);
        if (!FORESHADOW_IMPORTANCES.some(o => o.value === it.importance)) errors.push(`[${label}] 떡밥 중요도(importance)는 high·normal·low 중 하나여야 해요.`);
        if (it.folder && /[\\/]/.test(it.folder)) errors.push(`[${label}] 폴더명(${it.folder})에는 중첩 폴더(/, \\)를 쓸 수 없어요.`);
        for (const [field, kind, kindName] of [['plantedSerialKeys', 'serials', '뿌린 화'], ['resolvedSerialKeys', 'serials', '회수한 화']]) {
          if (it[field] == null) continue;
          if (!Array.isArray(it[field])) { errors.push(`[${label}] ${kindName}(${field})은 목록이어야 해요.`); continue; }
          const seen = new Set();
          it[field].forEach((k, ki) => {
            if (typeof k !== 'string' || !k.trim()) { errors.push(`[${label}] ${kindName} ${ki + 1}의 참조 키가 비어 있어요.`); return; }
            const key = k.trim();
            if (seen.has(key)) errors.push(`[${label}] ${kindName}에 같은 항목(${key})이 중복돼 있어요.`);
            seen.add(key);
            checkRef(key, kind, label);
          });
        }
        if (it.relatedCharacterKeys != null) {
          if (!Array.isArray(it.relatedCharacterKeys)) errors.push(`[${label}] 관련 캐릭터(relatedCharacterKeys)는 목록이어야 해요.`);
          else {
            const seen = new Set();
            it.relatedCharacterKeys.forEach((k, ki) => {
              if (typeof k !== 'string' || !k.trim()) { errors.push(`[${label}] 관련 캐릭터 ${ki + 1}의 참조 키가 비어 있어요.`); return; }
              const key = k.trim();
              if (seen.has(key)) errors.push(`[${label}] 관련 캐릭터에 같은 항목(${key})이 중복돼 있어요.`);
              seen.add(key);
              checkRef(key, 'characters', label);
            });
          }
        }
      } else if (it.kind === 'sentenceVault') {
        if (!String(it.text || '').trim()) errors.push(`[${label}] 문장(text)이 비어 있어요.`);
        if (!SENTENCE_CATEGORIES.some(o => o.value === it.category)) errors.push(`[${label}] 문장 분류(category)는 dialogue·description·monologue·deleted 중 하나여야 해요.`);
        if (it.sourceStoryKey) checkRef(it.sourceStoryKey, 'stories', label);
        if (it.characterKeys != null) {
          if (!Array.isArray(it.characterKeys)) errors.push(`[${label}] 관련 캐릭터(characterKeys)는 목록이어야 해요.`);
          else {
            const seen = new Set();
            it.characterKeys.forEach((k, ki) => {
              if (typeof k !== 'string' || !k.trim()) { errors.push(`[${label}] 관련 캐릭터 ${ki + 1}의 참조 키가 비어 있어요.`); return; }
              const key = k.trim();
              if (seen.has(key)) errors.push(`[${label}] 관련 캐릭터에 같은 항목(${key})이 중복돼 있어요.`);
              seen.add(key);
              checkRef(key, 'characters', label);
            });
          }
        }
      } else if (it.kind === 'sseol') {
        if (!String(it.title || '').trim()) errors.push(`[${label}] 썰 제목(title)이 비어 있어요.`);
        if (!it.posts || !it.posts.length) errors.push(`[${label}] 타래(posts)가 최소 1개 이상 필요해요.`);
      }
      // v4.1.0: 이 항목에서 새로 생긴 검증 오류를 "검증 필요 목록" 패널용 카드로도 기록한다.
      if (errors.length > errStartIdx) {
        const src = selectedItems[idx];
        for (let ei = errStartIdx; ei < errors.length; ei++) {
          const raw = errors[ei];
          const stripped = raw.replace(/^\[[^\]]*\]\s*/, '');
          // 목록 카드에는 필드 코드명(예: (body))을 뺀 짧은 한글 사유와, 제목이 비었을 때의 읽기 좋은 이름을 보여 준다.
          const cleanReason = stripped.replace(/\s*\([A-Za-z][A-Za-z0-9_\[\]\/ ·]*\)/g, '').trim() || stripped;
          const cleanTitle = it.kind === 'sentenceVault'
            ? (String(it.text || '').trim().slice(0, 24) || '문장')
            : (String(it.title || '').trim() || String(it.name || '').trim() || String(it.label || '').trim() || '(제목 없음)');
          issueMeta.set(ei, {
            uid: src ? src.uid : '',
            kind: it.kind || '',
            kindLabel: kLabel || '항목',
            title: cleanTitle,
            reason: cleanReason || raw
          });
        }
      }
    });

    const issues = errors.map((raw, ei) => issueMeta.get(ei) || { uid: '', kind: '', kindLabel: '공통', title: '내보내기', reason: raw });
    const summaryParts = Object.entries(kindCounts).map(([k, n]) => `${k} ${n}개`);
    const summaryText = `${summaryParts.join(', ')} (총 ${parsed.items.length}개)`;
    return { ok: errors.length === 0, errors, issues, summaryText, jsonText };
  }

  function findMissingDependencies() {
    const selected = items.filter(it => it.selected);
    const selectedKeys = new Set(selected.map(it => it.data.key).filter(Boolean));
    const neededKeys = new Set();

    selected.forEach(it => {
      const d = it.data;
      if (d.kind === 'settings') {
        (d.linkedRegionKeys || []).forEach(k => { if (k) neededKeys.add(k); });
        (d.linkedCultureKeys || []).forEach(k => { if (k) neededKeys.add(k); });
        (d.linkedLawKeys || []).forEach(k => { if (k) neededKeys.add(k); });
      } else if (d.kind === 'characters') {
        if (d.raceKey) neededKeys.add(d.raceKey);
        if (d.regionKey) neededKeys.add(d.regionKey);
        (d.jobKeys || []).forEach(k => { if (k) neededKeys.add(k); });
        (d.specialKeys || []).forEach(k => { if (k) neededKeys.add(k); });
        Object.keys(pcSpecialGradeMapOf(d)).forEach(k => { if (k) neededKeys.add(k); });
        cleanLinkedRanks(d.linkedRanks).forEach(r => { if (r.rankKey) neededKeys.add(r.rankKey); });
        (d.commonSkills || []).forEach(k => { if (k) neededKeys.add(k); });
        (d.branchProfiles || []).forEach(bp => { (bp && bp.commonSkills || []).forEach(k => { if (k) neededKeys.add(k); }); cleanLinkedRanks(bp && bp.linkedRanks).forEach(r => { if (r.rankKey) neededKeys.add(r.rankKey); }); });
      } else if (d.kind === 'relations') {
        (d.members || []).forEach(k => k && neededKeys.add(k));
      } else if (d.kind === 'organization') {
        (d.rankCharacterKeys || []).forEach(list => (Array.isArray(list) ? list : []).forEach(k => { if (k) neededKeys.add(k); }));
        (d.relationCharts || []).forEach(rc => (rc && Array.isArray(rc.members) ? rc.members : []).forEach(m => { if (m && m.characterKey) neededKeys.add(m.characterKey); }));
      } else if (d.kind === 'characterRelations') {
        if (d.a) neededKeys.add(d.a);
        if (d.b) neededKeys.add(d.b);
      } else if (d.kind === 'timeline') {
        (d.relatedCharacters || []).forEach(r => { if (r && r.characterKey) neededKeys.add(r.characterKey); });
      } else if (d.kind === 'characterTimelines') {
        if (d.characterKey) neededKeys.add(d.characterKey);
        if (d.relatedEventKey) neededKeys.add(d.relatedEventKey);
      } else if (d.kind === 'foreshadows') {
        (d.plantedSerialKeys || []).forEach(k => { if (k) neededKeys.add(k); });
        (d.resolvedSerialKeys || []).forEach(k => { if (k) neededKeys.add(k); });
        (d.relatedCharacterKeys || []).forEach(k => { if (k) neededKeys.add(k); });
      } else if (d.kind === 'sentenceVault') {
        if (d.sourceStoryKey) neededKeys.add(d.sourceStoryKey);
        (d.characterKeys || []).forEach(k => { if (k) neededKeys.add(k); });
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
      const kind = it.data.kind;
      // v4.0.0 (PC): 설정 탭은 세계관 설정 + 기본 설정을 모두, 장문 탭은 장문 보관함 + 문장 보관함을 모두 보여 준다.
      // v3.2.1 (PC): 설정 탭이 '설정·세계관'(settings) / '설정·기본'(settingsBasic) 두 칩으로 나뉘어 각 구분의 유형만 보여 준다.
      if (activeTab === 'settings' || activeTab === 'settingsBasic') {
        if (kind !== 'settings') return false;
        if (settingTabOf(it.data.type) !== settingTabOfChip(activeTab)) return false;
      } else if (activeTab === 'stories') {
        if (svCategoryFilter !== 'all') {
          // 문장 분류 필터를 고르면 문장 보관함의 해당 분류만 보여 준다.
          if (kind !== 'sentenceVault' || it.data.category !== svCategoryFilter) return false;
        } else if (kind !== 'stories' && kind !== 'sentenceVault') {
          return false;
        }
      } else if (activeTab !== 'all' && kind !== activeTab) {
        return false;
      }
      if (activeTab === 'foreshadows') {
        if (fsStatusFilter !== 'all' && it.data.status !== fsStatusFilter) return false;
        if (fsFolderFilter !== 'all') {
          const f = String(it.data.folder || '').trim();
          if ((f ? 'f:' + f : '__none__') !== fsFolderFilter) return false;
        }
      }
      if (!q) return true;
      const hay = JSON.stringify(it.data).toLowerCase();
      return hay.includes(q);
    });
  }

  function renderForeshadowFilters() {
    const bar = $('foreshadowFilters');
    if (!bar) return;
    bar.hidden = activeTab !== 'foreshadows';
    if (bar.hidden) return;
    const sel = $('fsFolderFilter');
    if (sel) {
      const fsItems = items.filter(it => it.data.kind === 'foreshadows');
      const names = [];
      fsItems.forEach(it => { const f = String(it.data.folder || '').trim(); if (f && !names.includes(f)) names.push(f); });
      names.sort((a, b) => a.localeCompare(b, 'ko'));
      const opts = ['<option value="all">모든 폴더</option>'].concat(names.map(n => `<option value="${escapeAttr('f:' + n)}">${escapeHtml(n)}</option>`));
      if (fsItems.some(it => !String(it.data.folder || '').trim())) opts.push('<option value="__none__">미분류</option>');
      sel.innerHTML = opts.join('');
      if (![...sel.options].some(o => o.value === fsFolderFilter)) fsFolderFilter = 'all';
      sel.value = fsFolderFilter;
    }
    const statusSel = $('fsStatusFilter');
    if (statusSel) statusSel.value = fsStatusFilter;
  }

  /* v4.0.0 (PC): 장문 탭 안 분류 필터만 남긴다. (장문 보관함 | 문장 보관함 전환은 항목 편집의 '항목 종류'가 대신한다) */
  function renderModeUi() {
    const isStories = activeTab === 'stories';
    const svItems = items.filter(it => it.data.kind === 'sentenceVault');
    const svBar = $('sentenceVaultBar');
    const showSvBar = isStories && svItems.length > 0;
    if (svBar) svBar.hidden = !showSvBar;
    if (showSvBar) {
      const pills = $('svCatFilters');
      if (pills) {
        const opts = [{ value: 'all', label: '전체' }, ...SENTENCE_CATEGORIES];
        if (!opts.some(o => o.value === svCategoryFilter)) svCategoryFilter = 'all';
        pills.innerHTML = opts.map(o => {
          const n = o.value === 'all' ? svItems.length : svItems.filter(it => it.data.category === o.value).length;
          return `<button type="button" class="tab-chip${svCategoryFilter === o.value ? ' active' : ''}" role="tab" aria-selected="${svCategoryFilter === o.value ? 'true' : 'false'}" data-sv-cat="${o.value}">${escapeHtml(o.label)} <span class="tab-count">${n}</span></button>`;
        }).join('');
      }
    } else if (svCategoryFilter !== 'all') {
      svCategoryFilter = 'all';
    }
  }

  function renderTabs() {
    const wrap = $('kindTabs');
    wrap.innerHTML = '';
    KINDS.forEach(k => {
      if (k.inTabs === false) return;
      const count = k.id === 'all' ? items.length
        : k.id === 'stories' ? items.filter(it => it.data.kind === 'stories' || it.data.kind === 'sentenceVault').length
        : (k.id === 'settings' || k.id === 'settingsBasic') ? items.filter(it => it.data.kind === 'settings' && settingTabOf(it.data.type) === settingTabOfChip(k.id)).length
        : items.filter(it => it.data.kind === k.id).length;
      const btn = document.createElement('button');
      btn.className = 'tab-chip' + (activeTab === k.id ? ' active' : '');
      btn.innerHTML = `${k.label} <span class="tab-count">${count}</span>`;
      btn.onclick = () => {
        if (k.id !== 'stories') svCategoryFilter = 'all';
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
          <span class="kind-badge">${d.kind === 'settings' ? settingKindChipLabelOf(d.type) : (KIND_MAP[d.kind] || d.kind)}</span>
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

  /* ===== v3.1.16: 조직도 '내부 관계도'(relationCharts) PC 미리보기 — 앱 322와 같은 배치·타이트한 바깥 우회 곡선 =====
     v3.6.5: 위·아래 행 자리 ↔ 좌우 열 곡선 규칙(가까운 쪽 바깥 괄호 곡선 · 먼 쪽 안쪽 직선)도 앱 322와 동일하게 반영 */
  function relChartF1(v) { return (Math.round(Number(v) * 10) / 10).toFixed(1); }
  function relChartPreviewHtml(chart, charItems, seq) {
    const members = (Array.isArray(chart.members) ? chart.members : []).slice(0, 14);
    if (!members.length) return '<div class="hint relChartPreviewEmpty">인물을 추가하면 관계도 미리보기가 표시돼요.</div>';
    const W = 360, PAD_X = 8, PAD_Y = 10, CAP_H = 27, CAP_PAD_X = 5, CAP_MIN_W = 46, CAP_RX = 8, NAME_FONT = 10, NAME_MIN = 8.5, EDGE_GAP = 2.5, MARKER = 6, BYPASS_CLEARANCE = 14, BYPASS_LANE_STEP = 10, BYPASS_MAX_OUT = 44, BYPASS_PAD = 4, BYPASS_PASSES = 6;
    const n = members.length;
    const textMax = n <= 6 ? 100 : n <= 8 ? 92 : n <= 10 ? 84 : n <= 12 ? 76 : 68;
    const capWMax = textMax + CAP_PAD_X * 2 + 2, halfW = capWMax / 2, cx = W / 2;
    const xL = PAD_X + halfW, xR = W - PAD_X - halfW, topDx = halfW + 6;
    const slots = [];
    let H = 0;
    if (n <= 2) {
      H = 140;
      if (n === 1) slots.push({ x: cx, y: H / 2 });
      else slots.push({ x: xL, y: H / 2 }, { x: xR, y: H / 2 });
    } else {
      const rows = Math.ceil(n / 2);
      const gap = ({ 2: 80, 3: 72, 4: 62, 5: 56, 6: 52 })[rows] || 48;
      H = PAD_Y * 2 + CAP_H + (rows - 1) * gap;
      const yOf = r => PAD_Y + CAP_H / 2 + r * gap;
      if (n % 2 === 0) {
        const m = (n - 4) / 2;
        slots.push({ x: cx - topDx, y: yOf(0) }, { x: cx + topDx, y: yOf(0) });
        for (let i = 1; i <= m; i++) slots.push({ x: xL, y: yOf(i) }, { x: xR, y: yOf(i) });
        slots.push({ x: cx - topDx, y: yOf(m + 1) }, { x: cx + topDx, y: yOf(m + 1) });
      } else {
        const k = (n - 1) / 2;
        slots.push({ x: cx, y: yOf(0) });
        for (let i = 1; i <= k - 1; i++) slots.push({ x: xL, y: yOf(i) }, { x: xR, y: yOf(i) });
        slots.push({ x: cx - topDx, y: yOf(k) }, { x: cx + topDx, y: yOf(k) });
      }
    }
    const measure = (text, font) => { let w = 0; for (const ch of Array.from(String(text))) { const code = ch.codePointAt(0); if (ch === ' ') w += font * 0.3; else if (code >= 0x2e80 || (code >= 0xac00 && code <= 0xd7a3) || (code >= 0x3130 && code <= 0x318f)) w += font; else w += font * 0.58; } return w; };
    const fitName = name => {
      let font = NAME_FONT, text = name;
      if (measure(text, font) > textMax) {
        font = NAME_MIN;
        if (measure(text, font) > textMax) {
          const chars = Array.from(text);
          while (chars.length > 1 && measure(chars.join('') + '…', font) > textMax) chars.pop();
          text = chars.join('') + '…';
        }
      }
      return { text, font };
    };
    const nodeById = new Map();
    const nodes = members.map((m, i) => {
      let name = String(m && m.name || '').trim();
      if (!name && m && m.characterKey) {
        const found = (charItems || []).find(c => c.data && c.data.kind === 'characters' && c.data.key === m.characterKey);
        if (found) name = String(found.data.name || '').trim();
      }
      name = name || '(이름 없음)';
      const fit = fitName(name);
      const w = Math.min(capWMax, Math.max(CAP_MIN_W, Math.ceil(measure(fit.text, fit.font) + CAP_PAD_X * 2 + 2)));
      const sl = slots[i] || { x: cx, y: H / 2 };
      const nd = { id: String(m.id), index: i, name, text: fit.text, font: fit.font, cx: sl.x, cy: sl.y, w, h: CAP_H };
      nodeById.set(nd.id, nd);
      return nd;
    });
    const arrows = (Array.isArray(chart.arrows) ? chart.arrows : []).filter(a => a && nodeById.has(String(a.from)) && nodeById.has(String(a.to)) && String(a.from) !== String(a.to));
    /* v3.6.5: 위·아래 행 자리(가장 위·아래 행)와 좌우 열 구분 */
    const minCy = Math.min(...nodes.map(nd => nd.cy)), maxCy = Math.max(...nodes.map(nd => nd.cy));
    const isRowNode = nd => nd.cy <= minCy + 0.5 || nd.cy >= maxCy - 0.5;
    const columnSideOf = nd => isRowNode(nd) ? '' : (nd.cx < W / 2 ? 'left' : 'right');
    const rowSideOf = nd => isRowNode(nd) ? (nd.cx < W / 2 - 0.5 ? 'left' : (nd.cx > W / 2 + 0.5 ? 'right' : '')) : '';
    const entries = arrows.map((a, order) => {
      const A = nodeById.get(String(a.from)), B = nodeById.get(String(a.to));
      const e = { a, A, B, order, bypass: false, side: '', skipped: [], span: 0, lane: -1, clearance: 0 };
      if (Math.abs(A.cx - B.cx) < 0.75 && Math.abs(A.cy - B.cy) > 0.5) {
        const lo = Math.min(A.cy, B.cy), hi = Math.max(A.cy, B.cy);
        e.skipped = nodes.filter(nd => nd !== A && nd !== B && Math.abs(nd.cx - A.cx) < 0.75 && nd.cy > lo + 0.5 && nd.cy < hi - 0.5);
        if (e.skipped.length) { e.bypass = true; e.span = e.skipped.length; e.side = A.cx <= W / 2 ? 'left' : 'right'; }
      } else if (isRowNode(A) !== isRowNode(B)) {
        /* v3.6.5: 위·아래 행 자리 ↔ 좌우 열 — 가까운 쪽(같은 side)은 바깥 괄호 곡선, 먼 쪽은 직선 */
        const R = isRowNode(A) ? A : B, C = isRowNode(A) ? B : A;
        const rs = rowSideOf(R), cs = columnSideOf(C);
        if (rs && cs && rs === cs) {
          const lo = Math.min(R.cy, C.cy), hi = Math.max(R.cy, C.cy);
          e.bypass = true; e.side = rs;
          e.skipped = nodes.filter(nd => nd !== R && nd !== C && !isRowNode(nd) && columnSideOf(nd) === rs && nd.cy > lo + 0.5 && nd.cy < hi - 0.5);
          e.span = e.skipped.length;
        }
      }
      return e;
    });
    ['left', 'right'].forEach(side => {
      const laneList = entries.filter(e => e.bypass && e.side === side)
        .sort((x, y) => (y.span - x.span) || (Math.min(x.A.index, x.B.index) - Math.min(y.A.index, y.B.index)) || (Math.max(x.A.index, x.B.index) - Math.max(y.A.index, y.B.index)) || (x.order - y.order));
      const laneStep = laneList.length > 1 ? Math.max(2, Math.min(BYPASS_LANE_STEP, (BYPASS_MAX_OUT - BYPASS_CLEARANCE) / (laneList.length - 1))) : BYPASS_LANE_STEP;
      laneList.forEach((e, i) => { e.lane = laneList.length - 1 - i; e.clearance = Math.min(BYPASS_MAX_OUT, BYPASS_CLEARANCE + e.lane * laneStep); });
    });
    const edgePoint = (nd, tx, ty) => { const dx = tx - nd.cx, dy = ty - nd.cy, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len; const hw = nd.w / 2 + EDGE_GAP, hh = nd.h / 2 + EDGE_GAP; const sx = Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity; const sy = Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity; const t = Math.min(sx, sy); return { x: nd.cx + ux * t, y: nd.cy + uy * t }; };
    const groups = new Map();
    entries.filter(e => !e.bypass).forEach(e => { const k = [String(e.a.from), String(e.a.to)].sort().join('|'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); });
    const segs = [];
    let minX = 0, maxX = W;
    for (const list of groups.values()) {
      const k = list.length;
      list.forEach((e, j) => {
        let curved = false, ctrlX = 0, ctrlY = 0, p1, p2;
        if (k > 1) {
          const off = (j - (k - 1) / 2) * 14;
          if (Math.abs(off) > 0.01) {
            curved = true;
            const C = e.A.index < e.B.index ? e.A : e.B, D = e.A.index < e.B.index ? e.B : e.A;
            const dx = D.cx - C.cx, dy = D.cy - C.cy, len = Math.hypot(dx, dy) || 1;
            ctrlX = (e.A.cx + e.B.cx) / 2 + (-dy / len) * off * 2;
            ctrlY = (e.A.cy + e.B.cy) / 2 + (dx / len) * off * 2;
          }
        }
        if (curved) { p1 = edgePoint(e.A, ctrlX, ctrlY); p2 = edgePoint(e.B, ctrlX, ctrlY); segs.push({ a: e.a, d: `M ${relChartF1(p1.x)} ${relChartF1(p1.y)} Q ${relChartF1(ctrlX)} ${relChartF1(ctrlY)} ${relChartF1(p2.x)} ${relChartF1(p2.y)}` }); }
        else { p1 = edgePoint(e.A, e.B.cx, e.B.cy); p2 = edgePoint(e.B, e.A.cx, e.A.cy); segs.push({ a: e.a, d: `M ${relChartF1(p1.x)} ${relChartF1(p1.y)} L ${relChartF1(p2.x)} ${relChartF1(p2.y)}` }); }
      });
    }
    for (const e of entries.filter(x => x.bypass)) {
      const dir = e.side === 'left' ? -1 : 1;
      const p1 = { x: e.A.cx + dir * (e.A.w / 2 + EDGE_GAP), y: e.A.cy };
      const p2 = { x: e.B.cx + dir * (e.B.w / 2 + EDGE_GAP), y: e.B.cy };
      const columnNodes = nodes.filter(nd => !isRowNode(nd) && columnSideOf(nd) === e.side);
      const baseX = e.side === 'left' ? Math.min(...columnNodes.map(nd => nd.cx - nd.w / 2)) : Math.max(...columnNodes.map(nd => nd.cx + nd.w / 2));
      const clearance = Math.min(BYPASS_MAX_OUT, e.clearance || BYPASS_CLEARANCE);
      const targetX = baseX + dir * clearance;
      let ctrlX = (targetX - (p1.x + p2.x) / 8) / 0.75;
      const at = (t, cx) => { const u = 1 - t; return { x: u * u * u * p1.x + 3 * u * u * t * cx + 3 * u * t * t * cx + t * t * t * p2.x, y: u * u * u * p1.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p2.y }; };
      const out = x => x * dir;
      const outMin = out(baseX) + clearance, outMax = out(baseX) + BYPASS_MAX_OUT;
      const targetOut = out(targetX);
      for (let pass = 0; pass < BYPASS_PASSES; pass++) {
        let outExt = -Infinity, tE = 0.5;
        for (let i = 0; i <= 32; i++) { const t = i / 32, o = out(at(t, ctrlX).x); if (o > outExt) { outExt = o; tE = t; } }
        const want = Math.max(outMin, Math.min(targetOut, outMax));
        const diff = want - outExt;
        if (Math.abs(diff) <= 0.1) break;
        /* v3.6.5: 극점 t에서 ∂x/∂ctrlX=3u·t — 비대칭 끝점(위·아래 행 ↔ 열)도 차선 clearance에 맞춘다 */
        const slope = dir * 3 * (1 - tE) * tE;
        if (Math.abs(slope) < 0.05) break;
        let step = diff / slope;
        if (step > 120) step = 120; else if (step < -120) step = -120;
        ctrlX += step;
      }
      for (let i = 0; i <= 32; i++) { const pt = at(i / 32, ctrlX); if (pt.x < minX) minX = pt.x; if (pt.x > maxX) maxX = pt.x; }
      segs.push({ a: e.a, d: `M ${relChartF1(p1.x)} ${relChartF1(p1.y)} C ${relChartF1(ctrlX)} ${relChartF1(p1.y)} ${relChartF1(ctrlX)} ${relChartF1(p2.y)} ${relChartF1(p2.x)} ${relChartF1(p2.y)}` });
    }
    const padLeft = minX < 0 ? Math.ceil(-minX + BYPASS_PAD) : 0;
    const padRight = maxX > W ? Math.ceil(maxX - W + BYPASS_PAD) : 0;
    const vbX = -padLeft, vbW = W + padLeft + padRight;
    const suf = 'p' + (seq || 0);
    const markers = ['red', 'blue', 'green'].map(c => {
      const cap = c.charAt(0).toUpperCase() + c.slice(1);
      return `<marker id="rcPv${suf}${cap}End" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="${MARKER}" markerHeight="${MARKER}" orient="auto"><path class="rcPvHead is-${c}" d="M0,1.2 L10,5 L0,8.8 Z"/></marker>`
        + `<marker id="rcPv${suf}${cap}Start" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="${MARKER}" markerHeight="${MARKER}" orient="auto-start-reverse"><path class="rcPvHead is-${c}" d="M0,1.2 L10,5 L0,8.8 Z"/></marker>`;
    }).join('');
    const edgeSvg = segs.map(sg => {
      const c = ['red', 'blue', 'green'].includes(sg.a.color) ? sg.a.color : 'red';
      const cap = c.charAt(0).toUpperCase() + c.slice(1);
      const dir = ['backward', 'both'].includes(sg.a.dir) ? sg.a.dir : 'forward';
      const startM = (dir === 'backward' || dir === 'both') ? ` marker-start="url(#rcPv${suf}${cap}Start)"` : '';
      const endM = (dir === 'forward' || dir === 'both') ? ` marker-end="url(#rcPv${suf}${cap}End)"` : '';
      return `<path class="rcPvLine is-${c}${sg.a.style === 'dashed' ? ' is-dashed' : ''}" data-rc-pv-from="${escapeAttr(sg.a.from)}" data-rc-pv-to="${escapeAttr(sg.a.to)}" d="${sg.d}"${startM}${endM}/>`;
    }).join('');
    const nodeSvg = nodes.map(nd => `<g class="rcPvNode" data-rc-pv-node="${escapeAttr(nd.id)}"><rect class="rcPvPill" x="${relChartF1(nd.cx - nd.w / 2)}" y="${relChartF1(nd.cy - nd.h / 2)}" width="${relChartF1(nd.w)}" height="${relChartF1(nd.h)}" rx="${CAP_RX}" ry="${CAP_RX}"/><text class="rcPvName" x="${relChartF1(nd.cx)}" y="${relChartF1(nd.cy)}" dy=".35em" text-anchor="middle" font-size="${nd.font.toFixed(1)}" font-weight="800">${escapeHtml(nd.text)}</text></g>`).join('');
    return `<svg class="rcPvSvg" viewBox="${vbX} 0 ${vbW} ${H}" role="img" aria-label="내부 관계도 미리보기 · 인물 ${n}명" preserveAspectRatio="xMidYMid meet"><defs>${markers}</defs>${edgeSvg}${nodeSvg}</svg>`;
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
        <p>아래 목록에서 항목을 고르거나 <strong>+ 새 항목</strong>을 눌러 작성해 주세요.</p>
      </div>`;
      return;
    }
    editingUid = item.uid;
    const d = item.data;
    if (settingReturnContext && editingUid !== settingReturnContext.charUid) settingReturnContext = null;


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

    const timelineItems = items.filter(it => it.data.kind === 'timeline');
    const buildEventOptions = (currentKey) => {
      let opts = `<option value="">연결 없음</option>`;
      timelineItems.forEach(t => {
        const label = `${t.data.title || '(제목 없음)'}${t.data.dateLabel ? ` (${t.data.dateLabel})` : ''}`;
        const selected = currentKey && t.data.key === currentKey ? 'selected' : '';
        opts += `<option value="${escapeAttr(t.uid)}" ${selected}>${escapeHtml(label)}</option>`;
      });
      return opts;
    };

    const kindOptions = KIND_SELECT_OPTIONS.map(k => {
      const selected = kindSelectValueOf(d) === k.value ? 'selected' : '';
      return `<option value="${k.value}" ${selected}>${escapeHtml(k.label)}</option>`;
    }).join('');

    let html = `
      <div class="field-row">
        <div class="field">
          <label>항목 종류 <span class="field-desc">이 항목이 들어갈 창작소 영역</span></label>
          <select id="f_kind">${kindOptions}</select>
        </div>
        ${['settings', 'characters', 'relations', 'organization', 'timeline'].includes(d.kind) ? `
        <div class="field">
          <label>연결 ID (자동 생성됨) <span class="field-desc">다른 항목과 이어질 때 쓰는 고유 주소 · 비우면 자동 생성</span></label>
          <input type="text" id="f_key" value="${escapeAttr(d.key || '')}" placeholder="비워 두면 연결 시 자동 생성">
        </div>` : '<div></div>'}
      </div>
    `;
    if (settingReturnContext && settingReturnContext.charUid === item.uid && d.kind === 'characters') {
      html = `<div class="settingProfileReturnBar">
        <button type="button" class="btn btn-sm settingProfileReturnBtn" id="settingProfileReturnBtn" data-setting-return="${escapeAttr(settingReturnContext.settingUid)}">← 설정으로 돌아가기</button>
      </div>` + html;
    }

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
      // v3.0.1: 분류 빠른 선택은 현재 항목의 설정 구분(세계관 설정/기본 설정) 6종만 표시한다.
      const settingTypeTab = settingTabOf(d.type);
      html += `
        <div class="field-row">
          <div class="field"><label>제목 <span class="field-desc">설정 목록과 상세 맨 위에 보이는 이름</span></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 아르테 제국 / 엘프 / 마나"></div>
          <div class="field">
            <label>설정 유형 <span class="field-desc">세계관·지역·종족 등 설정의 갈래</span></label>
            <input id="f_type" value="${escapeAttr(d.type || '')}" placeholder="세계관, 지역, 종족, 분류, 문화, 법칙, 계급 / 조직, 아이템, 스킬, 직업, 특수, 기타">
            ${SETTING_TABS.map(tab => `<div class="quick-chips settingTypeGroup" data-setting-type-tab="${tab.key}"${tab.key === settingTypeTab ? '' : ' hidden'}><span class="hint settingTypeGroupLabel">${tab.label}</span>${tab.types.map(t => `<button type="button" class="quick-chip${settingTypeList(d.type) === t ? ' active' : ''}" data-fill="f_type" data-val="${t}">${t}</button>`).join('')}</div>`).join('')}
          </div>
        </div>
        <div class="field">
          <label>그룹 <span class="field-desc">설정 목록에서 묶어 보여 줄 그룹 이름</span></label>
          <input id="f_group" value="${escapeAttr(d.group || '')}" placeholder="예: 국가 설정 (필요 없으면 비워 두세요)">
          ${renderExistingChips('f_group', existingGroups)}
          <div class="hint">같은 그룹명을 쓰면 같은 그룹에 들어가요. 다른 설정 유형에서는 같은 그룹명을 피해주세요.</div>
        </div>
        ${settingRelationEditorHtml(item)}
        <div class="field" id="settingEraField" style="${d.type === '문화' ? '' : 'display:none'}">
          <label>시대 <span class="field-desc">문화의 시대적 배경</span></label>
          <input id="f_era" value="${escapeAttr(d.era || '')}" placeholder="예: 중세, 제국력 300년">
          <div class="hint">문화 설정의 시대 배경을 적어 두면 목록·PDF에 함께 표시돼요.</div>
        </div>
        <div class="field" id="settingLawFields" style="${d.type === '법칙' ? '' : 'display:none'}">
          <label>법칙 조항 <span class="field-desc">법칙에 담긴 조항 목록</span></label>
          <div class="array-box" id="settingLawRows"></div>
          <button type="button" class="btn btn-sm" id="settingLawAddBtn">+ 조항 추가</button>
          <div class="hint">조항은 1., 2., … 번호가 자동으로 붙어 상세와 PDF에 표시돼요.</div>
        </div>
        <div class="field" id="settingSpecialFields" style="${d.type === '특수' ? '' : 'display:none'}">
          <label>특수 등급 <span class="field-desc">특수의 등급별 요약과 설명</span></label>
          <div class="array-box" id="settingSpecialRows"></div>
          <button type="button" class="btn btn-sm" id="settingSpecialAddBtn">+ 등급 추가</button>
          <div class="hint">등급·요약·세부 설명은 <code>설정명 등급 : 요약</code> / <code>: 세부 설명</code> 형식으로 표시돼요.</div>
        </div>
        <div class="field" id="settingRankFields" style="${d.type === '계급' ? '' : 'display:none'}">
          <label>계급 명칭 <span class="field-desc">작가가 정하는 계급 이름 (예: 아틀란티스 작위, 마법사 랭크)</span></label>
          <input id="f_rankName" maxlength="40" value="${escapeAttr(d.rankName || '')}" placeholder="예: 아틀란티스 작위, 마법사 랭크">
          <div class="hint">비워 두면 화면에 '계급'으로 표시돼요.</div>
          <label style="margin-top:8px">등급 목록 <span class="field-desc">등급(단계)별 이름과 설명 — 등급 이름이 캐릭터에 표시돼요</span></label>
          <div class="array-box" id="settingRankRows"></div>
          <button type="button" class="btn btn-sm" id="settingRankAddBtn">+ 등급 추가</button>
          <div class="hint">등급마다 그 등급에 속한 캐릭터가 미리보기와 상세의 '관련 캐릭터'에 표시돼요. 캐릭터가 적은 짧은 설명은 캐릭터 편집에서 적어요.</div>
          <div class="field" style="margin-top:8px">
            <label>미리보기 <span class="field-desc">등급별 관련 캐릭터</span></label>
            <div id="settingRankPreview" class="wrPcRankPreview"></div>
          </div>
        </div>
        <div class="field" id="settingBaseStatsFields" style="${d.type === '직업' ? '' : 'display:none'}">
          <label>기본 스탯 <span class="field-desc">직업이 가진 기본 능력치 6각 그래프</span></label>
          <div id="settingBaseStatsPreview"></div>
          <div class="array-box" id="settingBaseStatsRows"></div>
          <button type="button" class="btn btn-sm" id="settingBaseStatsClearBtn">기본 스탯 비우기</button>
          <div class="hint">캐릭터 능력치 그래프와 같은 6각 레이더 규칙(100 표준 · 총합 S~F 랭크)을 사용해요. 이름을 모두 비우면 그래프를 저장하지 않아요.</div>
        </div>
        <div class="field-row" id="skillEditorFields" style="${d.type === '스킬' ? '' : 'display:none'}">
          <div class="field">
            <label>스킬 세부 분류 <span class="field-desc">스킬의 갈래 (버프·스킬·기타)</span></label>
            <select id="f_skillKind">${SKILL_KINDS.map(k => `<option value="${k}" ${(d.skillKind || '스킬') === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
            <input id="f_skillKindCustom" value="${escapeAttr(d.skillKindCustom || '')}" placeholder="세부 분류 직접 입력 (기타)" style="${d.skillKind === '기타' ? '' : 'display:none'}">
            <div class="hint">설정 유형이 '스킬'일 때 캐릭터 공통 스킬로 연결할 수 있어요.</div>
          </div>
          <div class="field">
            <label>레벨 <span class="field-desc">스킬 레벨 표기</span></label>
            <input id="f_skillLevel" value="${escapeAttr(d.skillLevel || '')}" placeholder="예: Lv.3">
            <label style="margin-top:8px">등급 <span class="field-desc">스킬 등급 표기</span></label>
            <input id="f_skillGrade" value="${escapeAttr(d.skillGrade || '')}" placeholder="예: A급, 희귀">
          </div>
          <div class="field" id="skillAttrEditorField">
            <label>속성 <span class="field-desc">스킬에 붙는 속성 — 빠른 선택 칩 또는 직접 입력</span></label>
            ${pcSkillAttrFieldHtml(d.skillAttr || '', 'pcSkillAttrInput', 'id="f_skillAttr"')}
          </div>
        </div>
      `;
    } else if (d.kind === 'characters') {
      const existingCharGroups = existingValues(it => it.data.kind === 'characters', 'group');
      html += `
        <div class="field-row">
          <div class="field"><label>이름 <span class="field-desc">캐릭터 프로필과 목록에 보이는 이름</span></label><input id="f_name" value="${escapeAttr(d.name || '')}" placeholder="캐릭터 이름"></div>
          <div class="field">
            <label>그룹 <span class="field-desc">캐릭터 목록에서 묶어 보여 줄 그룹</span></label>
            <input id="f_group" value="${escapeAttr(d.group || '')}" placeholder="예: 주요 등장인물 (선택)">
            ${renderExistingChips('f_group', existingCharGroups)}
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>이명/별칭 <span class="field-desc">이름 옆에 함께 보이는 다른 이름</span></label><input id="f_alias" value="${escapeAttr(d.alias || '')}" placeholder="예: 붉은 여명"></div>
          <div class="field"><label>나이 <span class="field-desc">캐릭터의 나이 표기</span></label><input id="f_age" value="${escapeAttr(d.age || '')}" placeholder="예: 24세"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>역할 <span class="field-desc">주인공·조력자 같은 이야기 속 역할</span></label><input id="f_role" value="${escapeAttr(d.role || '')}" placeholder="예: 주인공, 조력자"></div>
          <div></div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>종족 선택 <span class="field-desc">설정의 '종족' 문서와 연결</span></label>
            <select id="f_raceSelect">${buildSettingOptions(raceSettings, d.raceKey)}</select>
            ${!settingItems.length ? '<div class="hint">설정·세계관에서 종족을 만들면 여기서 바로 고를 수 있어요.</div>' : ''}
          </div>
          <div class="field">
            <label>소속 지역 선택 <span class="field-desc">설정의 '지역' 문서와 연결</span></label>
            <select id="f_regionSelect">${buildSettingOptions(regionSettings, d.regionKey)}</select>
            ${!settingItems.length ? '<div class="hint">설정·세계관에서 지역을 만들면 여기서 바로 고를 수 있어요.</div>' : ''}
          </div>
        </div>
        <div class="field">
          <label>능력치 그래프 <span class="field-desc">캐릭터 상세에 그려지는 6각 레이더</span></label>
          <div id="statGraphArea"></div>
          <div class="hint">100이 표준(MAX)입니다. 1~6개 항목을 넣을 수 있고, 총합으로 S~F 랭크를 계산해요. 비워 두면 그래프를 내보내지 않아요.</div>
        </div>
        <div class="field">
          <label>공통 스킬 <span class="field-desc">설정의 '스킬' 문서 중 함께 쓰는 스킬</span></label>
          <div id="commonSkillsArea"></div>
          <div class="hint">설정·세계관에서 유형이 '스킬'인 문서를 연결하면 여러 캐릭터가 같은 스킬을 함께 써요.</div>
        </div>
        <div class="field">
          <label>개별 스킬 <span class="field-desc">이 캐릭터만 가진 스킬</span></label>
          <div class="array-box" id="individualSkillsArea"></div>
          <button type="button" class="btn btn-sm" id="addIndividualSkillBtn">+ 개별 스킬 추가</button>
        </div>
        <div class="field-row">
          <div class="field">
            <label>직업 (복수 선택) <span class="field-desc">설정의 '직업' 문서와 연결 · 여러 개 가능</span></label>
            <div id="jobKeysArea"></div>
            <div class="hint">설정의 '직업' 문서를 여러 개 연결할 수 있어요. 직업 설정의 '연동 캐릭터'에도 함께 반영됩니다.</div>
          </div>
          <div class="field">
            <label>특수 (가호·패시브·버프) <span class="field-desc">설정의 '특수' 문서와 연결 · 등급 선택</span></label>
            <div id="specialKeysArea"></div>
            <div class="hint">스킬과 별도로 저장되는 특수 능력입니다. 특수 설정의 '연동 캐릭터'에도 함께 반영됩니다.</div>
          </div>
        </div>
        <div class="field">
          <label>계급 (복수 선택) <span class="field-desc">설정의 '계급' 문서와 연결 · 등급 · 짧은 설명</span></label>
          <div id="rankKeysArea"></div>
          <div class="hint">등급을 체크하면 그 아래 칸에 이 캐릭터만의 짧은 설명(예: 황태자의 조력자)을 적을 수 있어요. 같은 등급이라도 캐릭터마다 다르게 적을 수 있어요.</div>
        </div>
        <div class="field">
          <label>분기별 프로필 <span class="field-desc">시기별로 달라지는 능력치·스킬·내용</span></label>
          <div class="array-box" id="branchProfilesArea"></div>
          <button type="button" class="btn btn-sm" id="addBranchProfileBtn">+ 분기 추가</button>
          <div class="hint">시기별로 바뀐 능력치 그래프·스킬·내용을 분기 세트로 기록해요. 분기 공통 스킬은 설정 ‘스킬’ 문서와 연결됩니다.</div>
        </div>
      `;
    } else if (d.kind === 'relations') {
      html += `
        <div class="field-row">
          <div class="field"><label>관계도 제목 <span class="field-desc">관계도 카드와 화면에 보이는 제목</span></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 왕립 아카데미 동기들"></div>
          <div class="field"><label>관계 유형 <span class="field-desc">동료·적대·가족 같은 관계 갈래</span></label><input id="f_relationKind" value="${escapeAttr(d.relationKind || '')}" placeholder="예: 동료, 적대, 가족"></div>
        </div>
        <div class="field">
          <label>참여 캐릭터 선택 <span class="field-desc">이 관계도에 넣을 캐릭터를 눌러 추가</span></label>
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
          <div class="field"><label>관계 라벨 <span class="field-desc">관계선 위에 표시되는 관계 이름</span></label><input id="f_label" value="${escapeAttr(d.label || '')}" placeholder="예: 소꿉친구, 라이벌"></div>
          <div class="field">
            <label>방향 <span class="field-desc">화살표 방향 (양방향 · A→B · B→A)</span></label>
            <input id="f_direction" value="${escapeAttr(d.direction || '')}" placeholder="예: 양방향, A→B">
            <div class="quick-chips">
              ${['양방향', 'A→B', 'B→A'].map(dir => `<button type="button" class="quick-chip" data-fill="f_direction" data-val="${dir}">${dir}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label>선 스타일 <span class="field-desc">관계도에 그린 선의 모양</span></label>
            <select id="f_lineStyle">
              <option value="solid" ${(d.lineStyle || 'solid') !== 'dashed' ? 'selected' : ''}>― 실선</option>
              <option value="dashed" ${d.lineStyle === 'dashed' ? 'selected' : ''}>┄ 점선</option>
            </select>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>캐릭터 A <span class="field-desc">관계의 시작 쪽 캐릭터</span></label>
            <select id="f_aSelect">${buildCharOptions(d.a)}</select>
          </div>
          <div class="field">
            <label>캐릭터 B <span class="field-desc">관계의 반대쪽 캐릭터</span></label>
            <select id="f_bSelect">${buildCharOptions(d.b)}</select>
          </div>
        </div>
      `;
    } else if (d.kind === 'organization') {
      html += `
        <div class="field"><label>조직명 <span class="field-desc">조직도 카드와 화면에 보이는 이름</span></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 백은 기사단"></div>
        <div class="field">
          <label>직급 및 비고 <span class="field-desc">조직 직급과 설명 · 계급별 캐릭터</span></label>
          <div class="array-box" id="ranksBox"></div>
          <button type="button" class="btn btn-sm" id="addRankBtn">+ 직급 추가</button>
        </div>
        <div class="field">
          <label>내부 관계도 <span class="field-desc">조직도 안의 인물 배치와 관계 화살표 · 앱 '내부 관계도'와 그대로 왕복</span></label>
          <div class="relChartsBox" id="relChartsBox"></div>
          <button type="button" class="btn btn-sm" id="addRelChartBtn">+ 관계도 추가</button>
          <div class="hint">관계도마다 인물(최대 14명)과 화살표(빨간색·파란색·초록색 / 직선·점선 / 방향 / 설명)를 편집하면 아래 미리보기와 함께 ZIP에 담겨요.</div>
        </div>
      `;
    } else if (d.kind === 'timeline') {
      const existingCats = existingValues(it => it.data.kind === 'timeline', 'category');
      html += `
        <div class="field-row">
          <div class="field"><label>사건 제목 <span class="field-desc">타임라인에 놓이는 사건 이름</span></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 제국 건국"></div>
          <div class="field">
            <label>사건 분류 <span class="field-desc">같은 분류끼리 묶어 보여 줄 이름</span></label>
            <input id="f_category" value="${escapeAttr(d.category || '')}" placeholder="예: 제국 역사 (선택)">
            ${renderExistingChips('f_category', existingCats)}
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>시점 표기 <span class="field-desc">사건이 일어난 시점 표기</span></label><input id="f_dateLabel" value="${escapeAttr(d.dateLabel || '')}" placeholder="예: 제국력 1년"></div>
          <div class="field"><label>정렬 순서 <span class="field-desc">타임라인에서 앞뒤 순서를 정하는 숫자</span></label><input type="number" id="f_order" value="${escapeAttr(d.order ?? 1)}"></div>
        </div>
        <div class="field">
          <label>관련 인물 <span class="field-desc">이 사건과 엮인 캐릭터와 한 줄 설명</span></label>
          <div class="array-box" id="relatedCharsBox"></div>
          <button type="button" class="btn btn-sm" id="addRelatedCharBtn">+ 관련 인물 추가</button>
          <div class="hint">캐릭터를 고르면 자동으로 연결되고, 이 사건에서의 한 줄 설명을 함께 적을 수 있어요.</div>
        </div>
      `;
    } else if (d.kind === 'characterTimelines') {
      html += `
        <div class="field-row">
          <div class="field"><label>캐릭터 <span class="field-desc">이 타임라인의 주인공 캐릭터</span></label><select id="f_characterSelect">${buildCharOptions(d.characterKey)}</select></div>
          <div class="field"><label>시기 표기 <span class="field-desc">캐릭터 시점의 시기 표기</span></label><input id="f_dateLabel" value="${escapeAttr(d.dateLabel || '')}" placeholder="예: 왕력 203년 봄"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>제목 <span class="field-desc">캐릭터 시점에서 본 사건 제목</span></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="이 캐릭터의 시점에서 본 사건 제목"></div>
          <div class="field"><label>정렬 순서 <span class="field-desc">개별 타임라인에서의 앞뒤 순서</span></label><input type="number" id="f_order" value="${escapeAttr(d.order ?? 1)}"></div>
        </div>
        <div class="field">
          <label>관련 사건 <span class="field-desc">전체 타임라인의 사건과 연결</span></label>
          <select id="f_relatedEventSelect">${buildEventOptions(d.relatedEventKey)}</select>
          <div class="hint">전체 타임라인의 사건과 연결해 두면 앱에서도 이어져요. (선택)</div>
        </div>
        <div class="field">
          <label>세부 사건 <span class="field-desc">이 사건 아래 이어지는 작은 사건들</span></label>
          <div class="array-box" id="subEventsBox"></div>
          <button type="button" class="btn btn-sm" id="addSubEventBtn">+ 세부 사건 추가</button>
        </div>
      `;
    } else if (d.kind === 'stories') {
      const existingFolders = existingValues(it => it.data.kind === 'stories', 'folder');
      html += `
        <div class="field-row">
          <div class="field"><label>제목 <span class="field-desc">장문의 제목</span></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="장문 제목"></div>
          <div class="field">
            <label>폴더·파일명 <span class="field-desc">장문 목록에서 묶어 보여 줄 폴더</span></label>
            <input id="f_folder" value="${escapeAttr(d.folder || '')}" placeholder="예: 본편 (중첩 폴더 불가)">
            ${renderExistingChips('f_folder', existingFolders)}
          </div>
        </div>
      `;
    } else if (d.kind === 'serials') {
      const existingSerialFolders = existingValues(it => it.data.kind === 'serials', 'folder');
      html += `
        <div class="field-row">
          <div class="field"><label>작품/회차 제목 <span class="field-desc">연재본 목록에 보이는 회차 제목</span></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 1화. 새로운 시작"></div>
          <div class="field">
            <label>폴더·파일명 <span class="field-desc">연재본 목록에서 묶어 보여 줄 폴더</span></label>
            <input id="f_folder" value="${escapeAttr(d.folder || '')}" placeholder="예: 시즌 1 (중첩 폴더 불가)">
            ${renderExistingChips('f_folder', existingSerialFolders)}
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>회차 <span class="field-desc">몇 화인지 보여 주는 회차 표기</span></label><input id="f_episode" value="${escapeAttr(d.episode || '')}" placeholder="예: 1화"></div>
          <div class="field"><label>상태 <span class="field-desc">초안·퇴고중·완성 같은 집필 상태</span></label><select id="f_status">${[...SERIAL_STATUSES,...(d.status&&!SERIAL_STATUSES.includes(d.status)?[d.status]:[])].map(value => `<option value="${escapeAttr(value)}" ${value===(d.status||"초안")?"selected":""}>${escapeHtml(value)}</option>`).join("")}</select></div>
        </div>
      `;
    } else if (d.kind === 'foreshadows') {
      const existingFsFolders = existingValues(it => it.data.kind === 'foreshadows' || it.data.kind === 'serials', 'folder');
      const serialPool = items.filter(it => it.data.kind === 'serials');
      const fsCharPool = items.filter(it => it.data.kind === 'characters');
      const serialLabelOf = (s) => { const ep = String(s.data.episode || '').trim(); const t = String(s.data.title || '').trim(); return ep && t && !t.includes(ep) ? `${ep} · ${t}` : (t || ep || '(제목 없음)'); };
      /* v2.5.7: 문서 링크처럼 접힌 details 피커 + 고정 박스 안쪽 스크롤 + 폴더/그룹별 2차 접기 · 검색 필터 */
      const fsPicker = (kind, field, pool, labelOf, titleHtml, emptyHint) => {
        if (!pool.length) return `<div class="field fsPickerField"><div class="hint">${emptyHint}</div></div>`;
        const ui = pcFsUiState(field);
        const openGroups = Array.isArray(ui.openGroups) ? ui.openGroups : [];
        const filterQ = pcLinkTrim(ui.query).toLowerCase();
        const unit = kind === 'serial' ? '화' : '명';
        const countUnit = kind === 'serial' ? '개' : '명';
        const pickUnit = kind === 'serial' ? '화' : '명';
        const selectedCount = pool.filter(it => it.data.key && Array.isArray(d[field]) && d[field].includes(it.data.key)).length;
        let groups;
        if (kind === 'serial') {
          const map = new Map();
          const firstSeen = [];
          pool.forEach(it => {
            const fname = pcLinkTrim(it.data.folder);
            if (fname && !firstSeen.includes(fname)) firstSeen.push(fname);
            const key = fname ? 'f:' + fname : '__none__';
            if (!map.has(key)) map.set(key, { key, name: fname, label: fname || '폴더 없음', items: [] });
            map.get(key).items.push(it);
          });
          groups = [...map.values()];
          const order = new Map(firstSeen.map((n, i) => [n, i]));
          groups.sort((a, b) => {
            if (a.key === '__none__' && b.key !== '__none__') return 1;
            if (b.key === '__none__' && a.key !== '__none__') return -1;
            if (a.key === '__none__') return 0;
            const ai = order.has(a.name) ? order.get(a.name) : 99999;
            const bi = order.has(b.name) ? order.get(b.name) : 99999;
            if (ai !== bi) return ai - bi;
            return a.name.localeCompare(b.name, 'ko');
          });
        } else {
          groups = pcCharGroupsFor(pool);
        }
        const groupHtml = groups.map(g => {
          const rows = g.items.map(it => {
            const active = !!it.data.key && Array.isArray(d[field]) && d[field].includes(it.data.key);
            const label = labelOf(it);
            return `<button type="button" class="tab-chip fsPickRow${active ? ' active' : ''}" role="checkbox" aria-checked="${active ? 'true' : 'false'}" data-toggle-fs="${kind}" data-fs-field="${field}" data-uid="${escapeAttr(it.uid)}" data-fs-rep="${escapeAttr(it.data.key || '')}" data-fs-row-text="${escapeAttr(label.toLowerCase())}">${active ? '✓ ' : '+ '}${escapeHtml(label)}</button>`;
          }).join('');
          const picked = g.items.filter(it => !!it.data.key && Array.isArray(d[field]) && d[field].includes(it.data.key)).length;
          const matches = !filterQ || g.items.some(it => String(labelOf(it)).toLowerCase().includes(filterQ));
          const isOpen = filterQ ? matches : openGroups.includes(g.key);
          return `<details class="fsPickGroup" data-fs-group="${escapeAttr(g.key)}"${isOpen ? ' open' : ''}>
            <summary class="fsPickGroupHead"><span class="fsPickGroupName"><b>${escapeHtml(g.label)}</b></span><span class="fsPickGroupMeta"><span class="fsPickGroupPick${picked ? ' has-pick' : ''}" data-fs-group-pick>${picked ? `${picked}${pickUnit} 선택` : ''}</span><span class="fsPickGroupCount">${g.items.length}${unit}</span></span></summary>
            <div class="fsPickGroupRows">${rows}</div>
          </details>`;
        }).join('');
        const searchLabel = kind === 'serial' ? '화 제목·회차 검색' : '캐릭터 이름 검색';
        return `<details class="field fsPickerField" data-fs-picker="${field}"${ui.open ? ' open' : ''}>
          <summary class="fsPickerSummary"><span class="fsPickerSummaryText"><b>${titleHtml}</b><span class="fsPickerCount">${selectedCount}${countUnit} 선택 · 전체 ${pool.length}${unit}</span><span class="hint fsPickerHint">탭하여 열기</span></span></summary>
          <div class="fsPickerBody">
            <div class="fsPickerScroll" data-fs-picker-scroll>
              <div class="fsPickerSticky">
                <input type="search" class="fsPickerSearch" placeholder="${searchLabel}" aria-label="${searchLabel}" value="${escapeAttr(ui.query || '')}">
              </div>
              <div class="fsPickerGroups">${groupHtml}<div class="hint fsPickNoResult hidden">검색 결과가 없습니다.</div></div>
            </div>
          </div>
        </details>`;
      };
      html += `
        <div class="field-row">
          <div class="field"><label>떡밥 제목 <span class="field-desc">떡밥 노트에 보이는 제목</span></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 검은 검의 정체"></div>
          <div class="field">
            <label>폴더 <span class="field-desc">떡밥 목록과 연재본을 묶는 폴더 이름</span></label>
            <input id="f_folder" value="${escapeAttr(d.folder || '')}" placeholder="예: 시즌 1 (연재본 폴더와 같은 이름)">
            ${renderExistingChips('f_folder', existingFsFolders)}
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>상태 <span class="field-desc">미회수·진행중·회수완료·폐기</span></label>
            <select id="f_status">${FORESHADOW_STATUSES.map(o => `<option value="${o.value}" ${(d.status || 'open') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}</select>
          </div>
          <div class="field">
            <label>중요도 <span class="field-desc">떡밥의 중요도</span></label>
            <select id="f_importance">${FORESHADOW_IMPORTANCES.map(o => `<option value="${o.value}" ${(d.importance || 'normal') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}</select>
          </div>
        </div>
        <div class="field">
          <label>뿌린 화 <span class="field-desc">복선을 심은 연재본 회차</span></label>
          ${fsPicker('serial', 'plantedSerialKeys', serialPool, serialLabelOf, '뿌린 화', '연재본 탭에서 화를 먼저 만들면 여기서 고를 수 있어요.')}
          <div class="hint">복선을 심은 회차를 연결해요. 앱에서도 그 회차와 이어집니다. (선택)</div>
        </div>
        <div class="field">
          <label>회수한 화 <span class="field-desc">복선을 회수한 연재본 회차</span></label>
          ${fsPicker('serial', 'resolvedSerialKeys', serialPool, serialLabelOf, '회수한 화', '연재본 탭에서 화를 먼저 만들면 여기서 고를 수 있어요.')}
        </div>
        <div class="field">
          <label>관련 캐릭터 <span class="field-desc">이 떡밥과 엮인 캐릭터</span></label>
          ${fsPicker('char', 'relatedCharacterKeys', fsCharPool, c => c.data.name || '(이름 없음)', '관련 캐릭터', '캐릭터 탭에서 캐릭터를 먼저 만들면 여기서 고를 수 있어요.')}
        </div>
        <div class="field">
          <label>내용 <span class="field-desc">떡밥 설명과 메모</span></label>
          <textarea id="f_content" placeholder="떡밥 설명 / 메모">${escapeHtml(d.content || '')}</textarea>
        </div>
      `;
    } else if (d.kind === 'sentenceVault') {
      const storyPool = items.filter(it => it.data.kind === 'stories');
      const svCharPool = items.filter(it => it.data.kind === 'characters');
      const storyLabelOf = (s) => { const t = String(s.data.title || '').trim(); const f = String(s.data.folder || '').trim(); return (f ? '[' + f + '] ' : '') + (t || '(제목 없음)'); };
      /* v2.6.0: 접힌 details 피커 · 고정 박스 안쪽 스크롤 · sticky 검색 · 그룹 2차 접기 (v2.5.7 패턴) */
      const svPicker = (kind, field, pool, labelOf, titleHtml, emptyHint) => {
        if (!pool.length) return `<div class="field svPickerField"><div class="hint">${emptyHint}</div></div>`;
        const ui = pcSvUiState(field);
        const openGroups = Array.isArray(ui.openGroups) ? ui.openGroups : [];
        const filterQ = pcLinkTrim(ui.query).toLowerCase();
        const isSingle = kind === 'story';
        const unit = isSingle ? '편' : '명';
        const selectedKeys = isSingle ? (d[field] ? [d[field]] : []) : (Array.isArray(d[field]) ? d[field] : []);
        const selectedCount = pool.filter(it => it.data.key && selectedKeys.includes(it.data.key)).length;
        let groups;
        if (isSingle) {
          const map = new Map();
          const firstSeen = [];
          pool.forEach(it => {
            const fname = pcLinkTrim(it.data.folder);
            if (fname && !firstSeen.includes(fname)) firstSeen.push(fname);
            const key = fname ? 'f:' + fname : '__none__';
            if (!map.has(key)) map.set(key, { key, name: fname, label: fname || '폴더 없음', items: [] });
            map.get(key).items.push(it);
          });
          groups = [...map.values()];
          const order = new Map(firstSeen.map((n, i) => [n, i]));
          groups.sort((a, b) => {
            if (a.key === '__none__' && b.key !== '__none__') return 1;
            if (b.key === '__none__' && a.key !== '__none__') return -1;
            if (a.key === '__none__') return 0;
            const ai = order.has(a.name) ? order.get(a.name) : 99999;
            const bi = order.has(b.name) ? order.get(b.name) : 99999;
            return ai - bi || a.name.localeCompare(b.name, 'ko');
          });
        } else {
          groups = pcCharGroupsFor(pool);
        }
        const groupHtml = groups.map(g => {
          const rows = g.items.map(it => {
            const active = !!it.data.key && selectedKeys.includes(it.data.key);
            const label = labelOf(it);
            return `<button type="button" class="tab-chip svPickRow${active ? ' active' : ''}" role="${isSingle ? 'radio' : 'checkbox'}" aria-checked="${active ? 'true' : 'false'}" data-toggle-sv="${kind}" data-sv-field="${field}" data-uid="${escapeAttr(it.uid)}" data-sv-rep="${escapeAttr(it.data.key || '')}" data-sv-row-text="${escapeAttr(label.toLowerCase())}">${active ? '✓ ' : '+ '}${escapeHtml(label)}</button>`;
          }).join('');
          const picked = g.items.filter(it => !!it.data.key && selectedKeys.includes(it.data.key)).length;
          const matches = !filterQ || g.items.some(it => String(labelOf(it)).toLowerCase().includes(filterQ));
          const isOpen = filterQ ? matches : openGroups.includes(g.key);
          return `<details class="svPickGroup" data-sv-group="${escapeAttr(g.key)}"${isOpen ? ' open' : ''}>
            <summary class="svPickGroupHead"><span class="svPickGroupName"><b>${escapeHtml(g.label)}</b></span><span class="svPickGroupMeta"><span class="svPickGroupPick${picked ? ' has-pick' : ''}" data-sv-group-pick>${picked ? `${picked}${unit} 선택` : ''}</span><span class="svPickGroupCount">${g.items.length}${unit}</span></span></summary>
            <div class="svPickGroupRows">${rows}</div>
          </details>`;
        }).join('');
        const searchLabel = isSingle ? '장문 제목·폴더 검색' : '캐릭터 이름 검색';
        const noneBtn = isSingle ? `<button type="button" class="btn btn-sm svPickClear" data-sv-clear-story="1">연결 없음</button>` : '';
        const summaryCount = isSingle ? `${selectedCount ? '1편 선택' : '연결 없음'} · 전체 ${pool.length}편` : `${selectedCount}명 선택 · 전체 ${pool.length}명`;
        return `<details class="field svPickerField" data-sv-picker="${field}"${ui.open ? ' open' : ''}>
          <summary class="svPickerSummary"><span class="svPickerSummaryText"><b>${titleHtml}</b><span class="svPickerCount">${summaryCount}</span><span class="hint svPickerHint">탭하여 열기</span></span></summary>
          <div class="svPickerBody">
            ${noneBtn ? `<div>${noneBtn}</div>` : ''}
            <div class="svPickerScroll" data-sv-picker-scroll>
              <div class="svPickerSticky">
                <input type="search" class="svPickerSearch" placeholder="${searchLabel}" aria-label="${searchLabel}" value="${escapeAttr(ui.query || '')}">
              </div>
              <div class="svPickerGroups">${groupHtml}<div class="hint svPickNoResult hidden">검색 결과가 없습니다.</div></div>
            </div>
          </div>
        </details>`;
      };
      html += `
        <div class="field-row">
          <div class="field"><label>분류 <span class="field-desc">대사·묘사·독백 같은 문장 종류</span></label>
            <select id="f_category">${SENTENCE_CATEGORIES.map(o => `<option value="${o.value}" ${(SENTENCE_CATEGORIES.some(x => x.value === d.category) ? d.category : 'dialogue') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}</select>
          </div>
          <div class="field"><label>보조 라벨 <span class="field-desc">문장 옆에 붙는 작은 꼬리표</span></label><input id="f_label" value="${escapeAttr(d.label || '')}" placeholder="예: 배경, 아카데미편, 캐릭터명"></div>
        </div>
        <div class="field sv-editor-text"><label>문장 <span class="field-desc">보관할 대사·묘사·독백 본문</span></label><textarea id="f_text" placeholder="보관할 대사 / 묘사 / 독백">${escapeHtml(d.text || '')}</textarea></div>
        <div class="field"><label>원본 장문 <span class="field-desc">이 문장이 나온 장문 연결</span></label>
          ${svPicker('story', 'sourceStoryKey', storyPool, storyLabelOf, '원본 장문', '장문 탭에서 글을 먼저 만들면 여기서 고를 수 있어요.')}
          <div class="hint">원본 장문을 연결해 두면 앱에서도 이어져요. (선택)</div>
        </div>
        <div class="field"><label>관련 캐릭터 <span class="field-desc">이 문장과 엮인 캐릭터</span></label>
          ${svPicker('char', 'characterKeys', svCharPool, c => c.data.name || '(이름 없음)', '관련 캐릭터', '캐릭터 탭에서 캐릭터를 먼저 만들면 여기서 고를 수 있어요.')}
        </div>
        <div class="field"><label>출처 맥락 <span class="field-desc">원본 장문 앞뒤 맥락</span></label><input id="f_sourceExcerpt" value="${escapeAttr(d.sourceExcerpt || '')}" placeholder="원본 장문 앞뒤 맥락 (선택)"></div>
        <div class="field"><label>작가 메모 <span class="field-desc">문장에 대한 작가의 메모</span></label><textarea id="f_memo" class="svMemoInput" placeholder="메모 (선택)">${escapeHtml(d.memo || '')}</textarea></div>
      `;
    } else if (d.kind === 'sseol') {
      html += `
        <div class="field"><label>썰 제목 <span class="field-desc">썰 카드에 보이는 제목</span></label><input id="f_title" value="${escapeAttr(d.title || '')}" placeholder="예: 둘이 카페에서 마주친다면"></div>
        <div class="field">
          <label>타래 목록 <span class="field-desc">이어지는 썰을 순서대로 적는 곳</span></label>
          <div class="array-box" id="postsBox"></div>
          <button type="button" class="btn btn-sm" id="addPostBtn">+ 타래 추가</button>
        </div>
      `;
    }

    if (COMMON_STATUS_KINDS.has(d.kind)) {
      html += `<div class="field"><label>상태 <span class="field-desc">항목의 진행 단계</span></label><select id="f_status">${statusesFor(d.kind).map(value => `<option value="${value}" ${commonStatus(d.kind,d.status) === value ? 'selected' : ''}>${value}</option>`).join('')}</select></div>`;
    }
    if (d.kind !== 'sseol' && d.kind !== 'foreshadows' && d.kind !== 'sentenceVault') {
      html += `
        <div class="field">
          <label>본문 <span class="field-desc">상세 화면에 보이는 본문</span></label>
          <textarea id="f_body" placeholder="원문의 줄바꿈과 문체를 그대로 유지해 입력해 주세요.">${escapeHtml(d.body || '')}</textarea>
        </div>
      `;
      if (d.kind === 'stories') {
        html += `
        <div class="field sv-story-pick-row">
          <button type="button" class="btn btn-sm" id="svPickFromStory">문장 보관함에 담기</button>
          <div class="hint">본문에서 문장(대사·묘사)을 선택한 뒤 누르면 문장 보관함 항목으로 담기고 이 장문이 원본으로 연결돼요.</div>
        </div>`;
      }
      if (d.kind === 'settings') {
        const linkedChars = linkedCharactersForSetting(item);
        if (linkedChars.length) html += settingLinkedCharsHtml(item, linkedChars);
        html += settingCharSyncEditorHtml(item);
      }
    }

    if (!['characterRelations', 'sseol'].includes(d.kind)) {
      html += `
        <div class="field">
          <label>태그 (쉼표로 구분) <span class="field-desc">목록 검색과 분류에 쓰는 꼬리표</span></label>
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
        const nextValue = e.target.value;
        const nextKind = (nextValue === 'settings_world' || nextValue === 'settings_basic') ? 'settings' : nextValue;

        // 같은 설정(kind=settings) 안에서 세계관 ↔ 기본 전환: 내용은 그대로 두고 설정 유형(type)만 새 구분의 첫 유형으로
        if (nextKind === 'settings' && d.kind === 'settings') {
          const wantTab = nextValue === 'settings_basic' ? 'basic' : 'world';
          if (settingTabOf(d.type) !== wantTab) d.type = settingDefaultTypeOf(wantTab);
          saveItem(item);
          if (activeTab === 'settings' || activeTab === 'settingsBasic') activeTab = settingChipIdOfTab(wantTab);
          else if (activeTab !== 'all') activeTab = 'settings';
          renderAll();
          return;
        }

        const fresh = defaultDataForKind(nextKind);
        const sourceTitle = d.title || d.name || d.label || '';
        if ('title' in fresh) fresh.title = sourceTitle;
        if (nextKind === 'characters') fresh.name = d.name || d.title || '';
        if (nextKind === 'characterRelations') fresh.label = d.label || d.title || '';
        if (nextKind === 'sentenceVault') {
          fresh.text = d.text || d.body || '';
          fresh.label = d.label || sourceTitle;
        }
        if (nextKind === 'settings') fresh.type = settingDefaultTypeOf(nextValue === 'settings_basic' ? 'basic' : 'world');
        if ('body' in fresh && d.body) fresh.body = d.body;
        if (nextKind === 'stories' && d.kind === 'sentenceVault' && d.text) fresh.body = d.text;
        if ('tags' in fresh && d.tags) fresh.tags = d.tags;
        if (COMMON_STATUS_KINDS.has(nextKind) && COMMON_STATUS_KINDS.has(d.kind)) fresh.status = commonStatus(nextKind,d.status);
        item.data = fresh;
        saveItem(item);
        // 바뀐 항목 종류가 현재 목록 탭에서도 보이도록 탭을 맞춰 준다. (전체 탭은 그대로)
        if (activeTab !== 'all') {
          activeTab = tabForKind(nextKind, nextValue === 'settings_basic' ? 'basic' : 'world');
          if (activeTab === 'stories') svCategoryFilter = 'all';
        }
        renderAll();
      };
    }

    ['key', 'title', 'type', 'group', 'folder', 'category', 'name', 'alias', 'age', 'role', 'relationKind', 'label', 'direction', 'dateLabel', 'order', 'episode', 'status', 'importance', 'body', 'content', 'text', 'memo', 'sourceExcerpt', 'skillKindCustom', 'skillLevel', 'skillGrade', 'era'].forEach(f => sync(f));

    if (d.kind === 'characterRelations') {
      const lineSel = $('f_lineStyle');
      if (lineSel) lineSel.onchange = () => {
        d.lineStyle = lineSel.value === 'dashed' ? 'dashed' : 'solid';
        saveItem(item);
        renderList();
        updateExportBar();
      };
    }

    if (d.kind === 'settings') {
      const kindSel = $('f_skillKind');
      const toggleSkillFields = () => {
        const box = $('skillEditorFields');
        if (box) box.style.display = pcSkillTrim(d.type) === '스킬' ? '' : 'none';
        const cu = $('f_skillKindCustom');
        if (cu) cu.style.display = pcSkillTrim(d.skillKind) === '기타' ? '' : 'none';
      };
      if (kindSel) {
        const onKind = () => {
          d.skillKind = kindSel.value;
          saveItem(item);
          toggleSkillFields();
          renderList();
          updateExportBar();
        };
        kindSel.onchange = onKind;
        kindSel.oninput = onKind;
      }
      if ($('f_type')) $('f_type').addEventListener('input', toggleSkillFields);
      toggleSkillFields();
      const skillAttrField = document.querySelector('#skillAttrEditorField [data-skill-attr-field]');
      if (skillAttrField) {
        bindSkillAttrField(skillAttrField, (val) => {
          if (!item.data.skillAttr && 'skillAttr' in item.data) { /* keep field present */ }
          item.data.skillAttr = val;
          saveItem(item);
          renderList();
          updateExportBar();
        });
      }
      bindSettingCharSync(item);
      bindSettingRelPickers(item);
      if ($('f_type')) $('f_type').addEventListener('input', () => {
        const old = document.querySelector('[data-setting-char-sync-field]');
        if (!old) return;
        const holder = document.createElement('div');
        holder.innerHTML = settingCharSyncEditorHtml(item).trim();
        const next = holder.firstElementChild;
        if (next) {
          old.replaceWith(next);
          bindSettingCharSync(item);
        }
      });
      if ($('f_type')) $('f_type').addEventListener('input', () => {
        const host = document.querySelector('[data-setting-rel-host]');
        if (!host) return;
        host.innerHTML = settingRelationEditorHtml(item).trim();
        bindSettingRelPickers(item);
        document.querySelectorAll('.quick-chip[data-fill="f_type"]').forEach(c => c.classList.toggle('active', c.dataset.val === settingTypeList(item.data.type)));
      });
      /* ----- v3.0.1: 신규 4종 전용 필드 (문화.era · 법칙.lawArticles · 직업.baseStats · 특수.specialGrades) ----- */
      const toggleSettingTypeFields = () => {
        const type = pcSkillTrim(d.type);
        const show = (id, on) => { const el = $(id); if (el) el.style.display = on ? '' : 'none'; };
        show('settingEraField', type === '문화');
        show('settingLawFields', type === '법칙');
        show('settingSpecialFields', type === '특수');
        show('settingBaseStatsFields', type === '직업');
        show('settingRankFields', type === '계급');
      };
      if ($('f_type')) $('f_type').addEventListener('input', toggleSettingTypeFields);
      toggleSettingTypeFields();
      if ($('f_type')) $('f_type').addEventListener('input', () => {
        const val = pcSkillTrim($('f_type').value);
        if (!SETTING_TYPES.includes(val)) return;
        const tab = settingTabOf(val);
        document.querySelectorAll('.settingTypeGroup').forEach(g => { g.hidden = g.dataset.settingTypeTab !== tab; });
      });
      const lawRows = $('settingLawRows');
      const renderLawRows = () => {
        if (!lawRows) return;
        if (!Array.isArray(d.lawArticles)) d.lawArticles = [];
        lawRows.innerHTML = d.lawArticles.map((a, i) => `<div class="array-row settingLawRow" data-law-row="${i}">
          <div class="settingLawHead"><b>${i + 1}.</b><button type="button" class="btn btn-sm settingLawDel" data-law-del="${i}">삭제</button></div>
          <input type="text" class="settingLawTitle" maxlength="120" placeholder="법 / 조항명" value="${escapeAttr(a.title || '')}">
          <textarea class="settingLawDetail" placeholder="세부 설명">${escapeHtml(a.detail || '')}</textarea>
        </div>`).join('');
        lawRows.querySelectorAll('.settingLawRow').forEach((row, i) => {
          row.querySelector('.settingLawTitle').oninput = e => { d.lawArticles[i].title = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.settingLawDetail').oninput = e => { d.lawArticles[i].detail = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.settingLawDel').onclick = () => { d.lawArticles.splice(i, 1); renderLawRows(); saveItem(item); renderList(); updateExportBar(); };
        });
      };
      renderLawRows();
      if ($('settingLawAddBtn')) $('settingLawAddBtn').onclick = () => { if (!Array.isArray(d.lawArticles)) d.lawArticles = []; d.lawArticles.push({ title: '', detail: '' }); renderLawRows(); saveItem(item); };
      const specialRows = $('settingSpecialRows');
      const renderSpecialRows = () => {
        if (!specialRows) return;
        if (!Array.isArray(d.specialGrades)) d.specialGrades = [];
        specialRows.innerHTML = d.specialGrades.map((g, i) => `<div class="array-row settingGradeRow" data-grade-row="${i}">
          <div class="settingLawHead"><b>${i + 1}.</b><button type="button" class="btn btn-sm settingGradeDel" data-grade-del="${i}">삭제</button></div>
          <input type="text" class="settingGradeInput" maxlength="60" placeholder="등급 (예: 특상, 상위)" value="${escapeAttr(g.grade || '')}">
          <input type="text" class="settingGradeLabel" maxlength="120" placeholder="요약 / 능력 (예: 능력)" value="${escapeAttr(g.label || '')}">
          <textarea class="settingGradeDetail" placeholder="세부 설명 (예: AI와 같이 정확하다)">${escapeHtml(g.detail || '')}</textarea>
        </div>`).join('');
        specialRows.querySelectorAll('.settingGradeRow').forEach((row, i) => {
          row.querySelector('.settingGradeInput').oninput = e => { d.specialGrades[i].grade = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.settingGradeLabel').oninput = e => { d.specialGrades[i].label = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.settingGradeDetail').oninput = e => { d.specialGrades[i].detail = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.settingGradeDel').onclick = () => { d.specialGrades.splice(i, 1); renderSpecialRows(); saveItem(item); renderList(); updateExportBar(); };
        });
      };
      renderSpecialRows();
      if ($('settingSpecialAddBtn')) $('settingSpecialAddBtn').onclick = () => { if (!Array.isArray(d.specialGrades)) d.specialGrades = []; d.specialGrades.push({ grade: '', label: '', detail: '' }); renderSpecialRows(); saveItem(item); };
      const baseRows = $('settingBaseStatsRows');
      const renderBaseStatsEditor = () => {
        if (!baseRows) return;
        let items = cleanStatItems(d.baseStats);
        if (!items.length) items = Array.from({ length: STAT_COUNT }, () => ({ name: '', value: 50 }));
        while (items.length < STAT_COUNT) items.push({ name: '', value: 0 });
        baseRows.innerHTML = items.map((it, i) => `<div class="array-row statGraphRow settingBaseStatRow" data-base-stat-row="${i}">
          <input type="text" class="settingBaseStatName" maxlength="24" placeholder="능력치 ${i + 1} 이름 (예: 힘, 마력)" value="${escapeAttr(it.name && /^능력치 \d+$/.test(it.name) ? '' : (it.name || ''))}">
          <input type="number" class="settingBaseStatValue" inputmode="numeric" min="0" max="${STAT_MAX}" step="1" value="${escapeAttr(String(it.value))}">
        </div>`).join('');
        const syncBaseStats = () => {
          const rows = [...baseRows.querySelectorAll('.settingBaseStatRow')];
          const list = rows.map((row, i) => ({ name: pcSkillTrim(row.querySelector('.settingBaseStatName').value).slice(0, 24) || ('능력치 ' + (i + 1)), value: statNumber(row.querySelector('.settingBaseStatValue').value) }));
          const anyNamed = rows.some(row => pcSkillTrim(row.querySelector('.settingBaseStatName').value));
          d.baseStats = anyNamed ? { items: list } : null;
          const pv = $('settingBaseStatsPreview');
          if (pv) pv.innerHTML = d.baseStats ? statGraphPreviewHtml(d.baseStats) : '<div class="hint">이름을 입력하면 미리보기와 그래프가 표시돼요.</div>';
          saveItem(item); updateExportBar();
        };
        baseRows.querySelectorAll('input').forEach(inp => { inp.oninput = syncBaseStats; });
        const pv = $('settingBaseStatsPreview');
        if (pv) pv.innerHTML = d.baseStats && cleanStatItems(d.baseStats).length ? statGraphPreviewHtml(d.baseStats) : '<div class="hint">이름을 입력하면 미리보기와 그래프가 표시돼요.</div>';
      };
      renderBaseStatsEditor();
      if ($('settingBaseStatsClearBtn')) $('settingBaseStatsClearBtn').onclick = () => { d.baseStats = null; renderBaseStatsEditor(); saveItem(item); renderList(); updateExportBar(); };
      /* ----- v3.3.0: 계급 설정 — 계급 명칭 · 등급 목록(추가/수정/삭제) · 등급별 관련 캐릭터 미리보기 ----- */
      const rankRowsEl = $('settingRankRows');
      const renderRankPreview = () => {
        const pv = $('settingRankPreview'); if (!pv) return;
        const tiers = cleanRankTiers(d.rankTiers);
        if (!tiers.length) { pv.innerHTML = '<div class="hint">등급을 추가하면 여기에 등급별 관련 캐릭터가 표시돼요.</div>'; return; }
        const rk = pcLinkTrim(d.key) || ensureKey(item, 'set');
        const cards = tiers.map((t, idx) => {
          const rel = pcRankRelatedFor(item, t.id);
          const rows = rel.length ? rel.map(({ character: c, note, branches }) => {
            const badges = branches.map(b => `<span class="wrPcRankBranchBadge">${escapeHtml(b.title)}</span>`).join(' ');
            return `<div class="wrPcRankPreviewChar" data-pc-rank-char="${escapeAttr(c.key || '')}"><span class="wrPcRankPreviewName">${escapeHtml(c.name || '이름 없음')}</span>${badges ? ' ' + badges : ''}${note ? ` <span class="wrPcRankPreviewNote">${escapeHtml(note)}</span>` : ''}</div>`;
          }).join('') : '<div class="wrPcRankPreviewNone">등록된 캐릭터 없음</div>';
          return `<div class="wrPcRankPreviewTier" data-pc-rank-tier="${escapeAttr(t.id)}"><div class="wrPcRankPreviewHead"><b>${escapeHtml(t.name || ('(등급 ' + (idx + 1) + ')'))}</b>${t.desc.trim() ? ' : ' + escapeHtml(t.desc) : ''}</div><div class="wrPcRankPreviewDivider"></div><div class="wrPcRankPreviewLabel">관련 캐릭터</div><div class="wrPcRankPreviewChars">${rows}</div></div>`;
        }).join('');
        pv.innerHTML = `<div class="wrPcRankPreviewList" data-pc-rank-preview-list>${cards}</div>`;
      };
      const renderRankRows = () => {
        if (!rankRowsEl) return;
        if (!Array.isArray(d.rankTiers)) d.rankTiers = [];
        rankRowsEl.innerHTML = d.rankTiers.map((t, i) => `<div class="array-row settingRankRow" data-rank-row="${i}">
          <div class="settingLawHead"><b>${i + 1}.</b><button type="button" class="btn btn-sm settingRankDel" data-rank-del="${i}">삭제</button></div>
          <input type="text" class="settingRankName" maxlength="60" placeholder="등급 이름 (예: 황가, 백작, S)" value="${escapeAttr(t.name || '')}">
          <textarea class="settingRankDesc" maxlength="300" placeholder="등급 설명 (예: 아틀라티스 고국의 황가)">${escapeHtml(t.desc || '')}</textarea>
        </div>`).join('');
        rankRowsEl.querySelectorAll('.settingRankRow').forEach((row, i) => {
          row.querySelector('.settingRankName').oninput = e => { d.rankTiers[i].name = e.target.value; saveItem(item); renderRankPreview(); updateExportBar(); };
          row.querySelector('.settingRankDesc').oninput = e => { d.rankTiers[i].desc = e.target.value; saveItem(item); renderRankPreview(); updateExportBar(); };
          row.querySelector('.settingRankDel').onclick = () => { d.rankTiers.splice(i, 1); renderRankRows(); renderRankPreview(); saveItem(item); renderList(); updateExportBar(); };
        });
      };
      renderRankRows();
      renderRankPreview();
      const rankNameInput = $('f_rankName');
      if (rankNameInput) rankNameInput.oninput = () => { d.rankName = rankNameInput.value; saveItem(item); renderList(); updateExportBar(); };
      if ($('settingRankAddBtn')) $('settingRankAddBtn').onclick = () => {
        if (!Array.isArray(d.rankTiers)) d.rankTiers = [];
        d.rankTiers.push({ id: 'rt_' + makeUid(), name: '', desc: '' });
        renderRankRows(); renderRankPreview(); saveItem(item); updateExportBar();
      };
    }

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
    bindCharSelect('f_characterSelect', 'characterKey');

    const bindTimelineSelect = (selectId, fieldName) => {
      const sel = $(selectId);
      if (!sel) return;
      sel.onchange = () => {
        if (!sel.value) {
          d[fieldName] = '';
        } else {
          const target = items.find(it => it.uid === sel.value);
          d[fieldName] = target ? ensureKey(target, 'timeline') : '';
        }
        saveItem(item);
        renderDepBanner();
        renderList();
        updateExportBar();
      };
    };
    bindTimelineSelect('f_relatedEventSelect', 'relatedEventKey');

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

    if (d.kind === 'foreshadows') {
      ['f_status', 'f_importance'].forEach(id => {
        const el = $(id);
        if (!el) return;
        el.onchange = () => {
          d[id === 'f_status' ? 'status' : 'importance'] = el.value;
          saveItem(item);
          renderList();
          updateExportBar();
        };
      });
      document.querySelectorAll('[data-toggle-fs]').forEach(btn => {
        btn.onclick = () => {
          const details = btn.closest('details[data-fs-picker]');
          if (details) {
            const f = btn.dataset.fsField;
            const cur = pcFsUiState(f);
            pcFsPickerUiState.set(pcFsUiKey(f), { open: details.open, query: details.querySelector('.fsPickerSearch')?.value || '', openGroups: cur.openGroups || [] });
          }
          const target = items.find(it => it.uid === btn.dataset.uid);
          if (!target) return;
          const field = btn.dataset.fsField;
          const kindKey = btn.dataset.toggleFs === 'serial' ? 'serial' : 'char';
          const k = ensureKey(target, kindKey);
          if (!k) return;
          d[field] = Array.isArray(d[field]) ? d[field] : [];
          if (d[field].includes(k)) d[field] = d[field].filter(x => x !== k);
          else d[field].push(k);
          saveItem(item);
          renderAll();
        };
      });
      document.querySelectorAll('details[data-fs-picker]').forEach(det => {
        const fieldName = det.getAttribute('data-fs-picker');
        det.addEventListener('toggle', () => {
          const cur = pcFsUiState(fieldName);
          pcFsPickerUiState.set(pcFsUiKey(fieldName), { open: det.open, query: cur.query || '', openGroups: cur.openGroups || [] });
        });
        const search = det.querySelector('.fsPickerSearch');
        const queryValue = () => pcLinkTrim(search ? search.value : '');
        const applyFilter = () => {
          const q = queryValue().toLowerCase();
          const openGroups = pcFsUiState(fieldName).openGroups || [];
          let visibleTotal = 0;
          det.querySelectorAll('.fsPickGroup').forEach(g => {
            let any = false;
            g.querySelectorAll('.fsPickRow').forEach(row => {
              const hay = String(row.getAttribute('data-fs-row-text') || '').toLowerCase();
              const show = !q || hay.includes(q);
              row.style.display = show ? '' : 'none';
              if (show) any = true;
            });
            g.style.display = any ? '' : 'none';
            if (any) visibleTotal++;
            // 검색 중에는 일치하는 그룹을 자동으로 펼치고, 검색을 지우면 사용자가 열어 둔 그룹 상태로 돌아간다.
            if (q) g.open = any;
            else g.open = openGroups.includes(g.getAttribute('data-fs-group') || '');
          });
          const empty = det.querySelector('.fsPickNoResult');
          if (empty) empty.classList.toggle('hidden', !q || visibleTotal > 0);
        };
        det.querySelectorAll('details.fsPickGroup').forEach(group => {
          group.addEventListener('toggle', () => {
            if (queryValue()) return; // 검색 중 자동 펼침은 저장하지 않는다
            const cur = pcFsUiState(fieldName);
            const key = group.getAttribute('data-fs-group') || '';
            const set = new Set(cur.openGroups || []);
            if (group.open) set.add(key); else set.delete(key);
            pcFsPickerUiState.set(pcFsUiKey(fieldName), { open: det.open, query: cur.query || '', openGroups: [...set] });
          });
        });
        if (search) {
          search.oninput = () => {
            const cur = pcFsUiState(fieldName);
            pcFsPickerUiState.set(pcFsUiKey(fieldName), { open: det.open, query: search.value, openGroups: cur.openGroups || [] });
            applyFilter();
          };
          if (search.value) applyFilter();
        }
      });
    }

    if (d.kind === 'sentenceVault') {
      const catEl = $('f_category');
      if (catEl) {
        const onCat = () => {
          d.category = SENTENCE_CATEGORIES.some(o => o.value === catEl.value) ? catEl.value : 'dialogue';
          saveItem(item);
          renderList();
          updateExportBar();
        };
        catEl.onchange = onCat;
      }
      document.querySelectorAll('[data-toggle-sv]').forEach(btn => {
        btn.onclick = () => {
          const details = btn.closest('details[data-sv-picker]');
          if (details) {
            const f = btn.dataset.svField;
            const cur = pcSvUiState(f);
            pcSvPickerUiState.set(pcSvUiKey(f), { open: details.open, query: details.querySelector('.svPickerSearch')?.value || '', openGroups: cur.openGroups || [] });
          }
          const target = items.find(it => it.uid === btn.dataset.uid);
          if (!target) return;
          const field = btn.dataset.svField;
          const isSingle = btn.dataset.toggleSv === 'story';
          const k = ensureKey(target, isSingle ? 'story' : 'char');
          if (!k) return;
          if (isSingle) {
            d[field] = d[field] === k ? '' : k;
          } else {
            d[field] = Array.isArray(d[field]) ? d[field] : [];
            if (d[field].includes(k)) d[field] = d[field].filter(x => x !== k);
            else d[field].push(k);
          }
          saveItem(item);
          renderAll();
        };
      });
      document.querySelectorAll('[data-sv-clear-story]').forEach(btn => {
        btn.onclick = () => {
          const details = btn.closest('details[data-sv-picker]');
          if (details) {
            const cur = pcSvUiState('sourceStoryKey');
            pcSvPickerUiState.set(pcSvUiKey('sourceStoryKey'), { open: details.open, query: details.querySelector('.svPickerSearch')?.value || '', openGroups: cur.openGroups || [] });
          }
          d.sourceStoryKey = '';
          saveItem(item);
          renderAll();
        };
      });
      document.querySelectorAll('details[data-sv-picker]').forEach(det => {
        const fieldName = det.getAttribute('data-sv-picker');
        det.addEventListener('toggle', () => {
          const cur = pcSvUiState(fieldName);
          pcSvPickerUiState.set(pcSvUiKey(fieldName), { open: det.open, query: cur.query || '', openGroups: cur.openGroups || [] });
        });
        const search = det.querySelector('.svPickerSearch');
        const queryValue = () => pcLinkTrim(search ? search.value : '');
        const applyFilter = () => {
          const q = queryValue().toLowerCase();
          const openGroups = pcSvUiState(fieldName).openGroups || [];
          let visibleTotal = 0;
          det.querySelectorAll('.svPickGroup').forEach(g => {
            let any = false;
            g.querySelectorAll('.svPickRow').forEach(row => {
              const hay = String(row.getAttribute('data-sv-row-text') || '').toLowerCase();
              const show = !q || hay.includes(q);
              row.style.display = show ? '' : 'none';
              if (show) any = true;
            });
            g.style.display = any ? '' : 'none';
            if (any) visibleTotal++;
            if (q) g.open = any;
            else g.open = openGroups.includes(g.getAttribute('data-sv-group') || '');
          });
          const empty = det.querySelector('.svPickNoResult');
          if (empty) empty.classList.toggle('hidden', !q || visibleTotal > 0);
        };
        det.querySelectorAll('details.svPickGroup').forEach(group => {
          group.addEventListener('toggle', () => {
            if (queryValue()) return;
            const cur = pcSvUiState(fieldName);
            const key = group.getAttribute('data-sv-group') || '';
            const set = new Set(cur.openGroups || []);
            if (group.open) set.add(key); else set.delete(key);
            pcSvPickerUiState.set(pcSvUiKey(fieldName), { open: det.open, query: cur.query || '', openGroups: [...set] });
          });
        });
        if (search) {
          search.oninput = () => {
            const cur = pcSvUiState(fieldName);
            pcSvPickerUiState.set(pcSvUiKey(fieldName), { open: det.open, query: search.value, openGroups: cur.openGroups || [] });
            applyFilter();
          };
          if (search.value) applyFilter();
        }
      });
    }

    if (d.kind === 'stories' && $('svPickFromStory')) {
      $('svPickFromStory').onclick = () => {
        const ta = $('f_body');
        const val = ta ? ta.value : String(d.body || '');
        const start = ta && typeof ta.selectionStart === 'number' ? ta.selectionStart : 0;
        const end = ta && typeof ta.selectionEnd === 'number' ? ta.selectionEnd : 0;
        const selected = start < end ? val.slice(start, end).replace(/\s+/g, ' ').trim() : '';
        if (!selected) { showToast('본문에서 문장을 먼저 선택해 주세요'); return; }
        if (String(d.body || '') !== val) { d.body = val; saveItem(item); }
        const storyKey = ensureKey(item, 'story');
        const excerptRaw = val.slice(Math.max(0, start - 40), Math.min(val.length, end + 40)).replace(/\s+/g, ' ').trim();
        const excerpt = (start > 40 ? '…' : '') + excerptRaw + (end + 40 < val.length ? '…' : '');
        const fresh = defaultDataForKind('sentenceVault');
        Object.assign(fresh, { category: pcGuessSvCategory(selected), text: selected, sourceStoryKey: storyKey, sourceExcerpt: excerpt });
        const newItem = { uid: makeUid(), selected: true, updatedAt: Date.now(), data: fresh };
        items.unshift(newItem);
        saveItem(newItem);
        editingUid = newItem.uid;
        rightMode = 'edit';
        confirmDeleteUid = null;
        showToast('문장 보관함에 담았어요');
        renderAll();
      };
    }

    if ($('f_tags')) {
      $('f_tags').oninput = (e) => {
        d.tags = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
        saveItem(item);
        renderList();
        updateExportBar();
      };
    }

    /* 캐릭터 능력치 그래프 편집: 항목명·수치 입력/추가/삭제 + 실시간 미리보기 */
    if (d.kind === 'characters' && $('statGraphArea')) {
      const area = $('statGraphArea');
      const drawStatGraph = () => {
        const g = d.statGraph && Array.isArray(d.statGraph.items) && d.statGraph.items.length ? d.statGraph : null;
        if (!g) {
          area.innerHTML = `<button type="button" class="btn btn-sm" id="addStatGraphBtn">+ 능력치 그래프 추가</button><div class="statGraphPreviewEmpty hint">능력치 그래프가 없습니다.</div>`;
          $('addStatGraphBtn').onclick = () => {
            d.statGraph = { items: Array.from({ length: STAT_COUNT }, () => ({ name: '', value: 50 })) };
            saveItem(item);
            drawStatGraph();
            updateExportBar();
          };
          return;
        }
        g.items = g.items.slice(0, STAT_COUNT);
        area.innerHTML = `
          <div class="statGraphPreview" id="statGraphPreview">${statGraphPreviewHtml(g.items)}</div>
          <div class="array-box" id="statGraphRows"></div>
          <div class="statGraphActions">
            <button type="button" class="btn btn-sm" id="addStatItemBtn" ${g.items.length >= STAT_COUNT ? 'disabled' : ''}>+ 능력치 항목</button>
            <button type="button" class="btn btn-sm btn-danger" id="removeStatGraphBtn">그래프 제거</button>
          </div>`;
        const rowsBox = $('statGraphRows');
        g.items.forEach((it, idx) => {
          const row = document.createElement('div');
          row.className = 'array-row statGraphRow';
          row.innerHTML = `<input type="text" class="statNameInput" maxlength="24" placeholder="능력치 ${idx + 1} 이름 (예: 힘)" value="${escapeAttr(it.name || '')}">
            <input type="number" class="statValueInput" min="0" max="99999" step="1" placeholder="100" value="${escapeAttr(it.value ?? '')}">
            <button type="button" class="btn btn-sm btn-danger" aria-label="능력치 삭제">×</button>`;
          const inputs = row.querySelectorAll('input');
          const refreshPreview = () => {
            const pv = $('statGraphPreview');
            if (pv) pv.innerHTML = statGraphPreviewHtml(g.items);
          };
          inputs[0].oninput = (e) => { it.name = e.target.value; saveItem(item); refreshPreview(); updateExportBar(); };
          inputs[1].oninput = (e) => { it.value = e.target.value; saveItem(item); refreshPreview(); updateExportBar(); };
          row.querySelector('button').onclick = () => {
            g.items.splice(idx, 1);
            if (!g.items.length) d.statGraph = null;
            saveItem(item);
            drawStatGraph();
            updateExportBar();
          };
          rowsBox.appendChild(row);
        });
        $('addStatItemBtn').onclick = () => {
          if (g.items.length >= STAT_COUNT) return;
          g.items.push({ name: '', value: 50 });
          saveItem(item);
          drawStatGraph();
          updateExportBar();
        };
        $('removeStatGraphBtn').onclick = () => {
          d.statGraph = null;
          saveItem(item);
          drawStatGraph();
          updateExportBar();
        };
      };
      drawStatGraph();
    }

    /* 캐릭터 공통 스킬: 설정 유형 '스킬' 문서 key 연결 */
    if (d.kind === 'characters' && $('commonSkillsArea')) {
      d.commonSkills = Array.isArray(d.commonSkills) ? d.commonSkills : [];
      const area = $('commonSkillsArea');
      const skillSettings = items.filter(it => it.data.kind === 'settings' && it.data.type === '스킬');
      const drawCommonSkills = () => {
        area.innerHTML = '';
        if (!skillSettings.length) {
          area.innerHTML = '<div class="hint">설정·세계관에 유형이 \'스킬\'인 항목을 만들면 여기서 연결할 수 있어요.</div>';
          return;
        }
        skillSettings.forEach(s => {
          const row = document.createElement('label');
          row.className = 'commonSkillPickRow';
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.className = 'commonSkillCheck';
          cb.checked = !!(s.data.key && d.commonSkills.includes(s.data.key));
          const m = pcSkillMeta(s.data);
          const label = document.createElement('span');
          label.className = 'commonSkillLabel';
          label.innerHTML = `<span class="skillKindBadge">${escapeHtml(pcSkillKindLabel(s.data))}</span>${m.skillAttr ? ` <span class="skillAttrBadge" data-skill-attr-badge>${escapeHtml(m.skillAttr)}</span>` : ''} <b>${escapeHtml(s.data.title || '(제목 없음)')}</b>${(m.skillAttr || m.skillLevel || m.skillGrade) ? ` <span class="hint-inline">${escapeHtml([m.skillAttr, m.skillLevel, m.skillGrade].filter(Boolean).join(' · '))}</span>` : ''}`;
          cb.onchange = () => {
            const k = ensureKey(s, 'skill');
            d.commonSkills = d.commonSkills || [];
            if (cb.checked) { if (!d.commonSkills.includes(k)) d.commonSkills.push(k); }
            else d.commonSkills = d.commonSkills.filter(x => x !== k);
            saveItem(item);
            renderDepBanner();
            renderList();
            updateExportBar();
          };
          row.append(cb, label);
          area.appendChild(row);
        });
      };
      drawCommonSkills();
    }

    /* v3.0.0: 캐릭터 직업(jobKeys · 복수) · 특수(specialKeys) — 스킬과 별도 */
    if (d.kind === 'characters' && ($('jobKeysArea') || $('specialKeysArea'))) {
      d.jobKeys = Array.isArray(d.jobKeys) ? d.jobKeys : [];
      d.specialKeys = Array.isArray(d.specialKeys) ? d.specialKeys : [];
      const drawSettingMultiPick = (areaId, type, fieldName) => {
        const area = $(areaId);
        if (!area) return;
        const docs = items.filter(it => it.data.kind === 'settings' && it.data.type === type);
        area.innerHTML = '';
        if (!docs.length) {
          area.innerHTML = `<div class="hint">설정의 '${escapeHtml(type)}' 문서를 만들면 여기서 연결할 수 있어요.</div>`;
          return;
        }
        docs.forEach(s => {
          const row = document.createElement('label');
          row.className = 'commonSkillPickRow settingMultiPickRow';
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.className = 'settingMultiCheck';
          cb.setAttribute('data-setting-multi-check', fieldName);
          cb.checked = !!(s.data.key && d[fieldName].map(pcLinkTrim).includes(pcLinkTrim(s.data.key)));
          const label = document.createElement('span');
          label.className = 'commonSkillLabel';
          label.innerHTML = `<b>${escapeHtml(s.data.title || '(제목 없음)')}</b>`;
          cb.onchange = () => {
            const k = ensureKey(s, 'set');
            d[fieldName] = Array.isArray(d[fieldName]) ? d[fieldName] : [];
            if (cb.checked) { if (!d[fieldName].map(pcLinkTrim).includes(k)) d[fieldName].push(k); }
            else d[fieldName] = d[fieldName].filter(x => pcLinkTrim(x) !== k);
            saveItem(item);
            renderDepBanner();
            renderList();
            updateExportBar();
          };
          row.append(cb, label);
          const itemWrap = document.createElement('div');
          itemWrap.className = 'settingMultiPickItem';
          itemWrap.appendChild(row);
          if (type === '특수') {
            // v3.0.2: 특수별 선택 등급(캐릭터.specialGradeMap[특수 key]) — 체크된 항목과 같은 행 오른쪽 드롭다운(좁으면 2줄째 전체 폭)
            if (!d.specialGradeMap || typeof d.specialGradeMap !== 'object' || Array.isArray(d.specialGradeMap)) d.specialGradeMap = {};
            const gradeList = pcSpecialGradeList(s.data);
            const skey = pcLinkTrim(s.data.key);
            if (gradeList.length && skey) {
              const cur = pcSpecialGradeOfChar(d, skey);
              const curKey = pcResolveSpecialGradeKey(gradeList, cur);
              const gradeWrap = document.createElement('div');
              gradeWrap.className = 'settingMultiGradeWrap';
              gradeWrap.hidden = !cb.checked;
              const sel = document.createElement('select');
              sel.className = 'settingMultiGradeSelect';
              sel.setAttribute('data-setting-multi-grade', skey);
              let opts = '<option value="">등급 미지정</option>' + gradeList.map(g => `<option value="${escapeAttr(g.key)}" ${(g.key === curKey || g.key === cur) ? 'selected' : ''}>${escapeHtml(g.grade || g.label)}${g.label ? ' · ' + escapeHtml(g.label) : ''}</option>`).join('');
              if (cur && !curKey) opts += `<option value="${escapeAttr(cur)}" selected>${escapeHtml(cur)}</option>`;
              sel.innerHTML = opts;
              sel.value = curKey || cur;
              sel.onchange = () => {
                const map = pcSpecialGradeMapOf(d);
                if (pcLinkTrim(sel.value)) map[skey] = pcLinkTrim(sel.value); else delete map[skey];
                if (Object.keys(map).length) d.specialGradeMap = map; else d.specialGradeMap = {};
                saveItem(item); renderList(); updateExportBar();
              };
              const prevOnChange = cb.onchange;
              cb.onchange = () => {
                if (prevOnChange) prevOnChange();
                gradeWrap.hidden = !cb.checked;
                if (!cb.checked) { const map = pcSpecialGradeMapOf(d); if (Object.prototype.hasOwnProperty.call(map, skey)) { delete map[skey]; d.specialGradeMap = map; saveItem(item); } }
              };
              gradeWrap.appendChild(sel);
              itemWrap.appendChild(gradeWrap);
            }
          }
          area.appendChild(itemWrap);
        });
      };
      drawSettingMultiPick('jobKeysArea', '직업', 'jobKeys');
      drawSettingMultiPick('specialKeysArea', '특수', 'specialKeys');
      if ($('rankKeysArea')) drawPcRankPicker(item, d, $('rankKeysArea'));
    }

    /* 캐릭터 개별 스킬: 이름·세부 분류·레벨·등급·설명 */
    if (d.kind === 'characters' && $('individualSkillsArea')) {
      d.individualSkills = Array.isArray(d.individualSkills) ? d.individualSkills : [];
      const box = $('individualSkillsArea');
      const drawIndividualSkills = () => {
        box.innerHTML = '';
        d.individualSkills.forEach((sk, idx) => {
          const row = document.createElement('div');
          row.className = 'array-row individualSkillRow';
          row.innerHTML = `<input type="text" class="indSkillName" maxlength="80" placeholder="스킬 이름 (예: 헌팅 스킬)" value="${escapeAttr(sk.name || '')}">
            <div class="indSkillFields">
              <select class="indSkillKind">${SKILL_KINDS.map(k => `<option value="${k}" ${(sk.skillKind || '스킬') === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
              <input type="text" class="indSkillKindCustom" maxlength="40" placeholder="세부 분류 직접 입력" value="${escapeAttr(sk.skillKindCustom || '')}" style="${sk.skillKind === '기타' ? '' : 'display:none'}">
              <input type="text" class="indSkillLevel" maxlength="40" placeholder="레벨 (예: Lv.3)" value="${escapeAttr(sk.skillLevel || '')}">
              <input type="text" class="indSkillGrade" maxlength="40" placeholder="등급 (예: A급)" value="${escapeAttr(sk.skillGrade || '')}">
            </div>
            ${pcSkillAttrFieldHtml(sk.skillAttr || '', 'indSkillAttr', '')}
            <textarea class="indSkillDesc" placeholder="스킬 설명">${escapeHtml(sk.description || '')}</textarea>
            <button type="button" class="btn btn-sm btn-danger indSkillDelete" aria-label="개별 스킬 삭제">×</button>`;
          const kindSel = row.querySelector('.indSkillKind');
          const customEl = row.querySelector('.indSkillKindCustom');
          kindSel.onchange = () => {
            sk.skillKind = kindSel.value;
            if (customEl) customEl.style.display = sk.skillKind === '기타' ? '' : 'none';
            saveItem(item);
            updateExportBar();
          };
          row.querySelector('.indSkillName').oninput = (e) => { sk.name = e.target.value; saveItem(item); renderList(); updateExportBar(); };
          customEl.oninput = (e) => { sk.skillKindCustom = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.indSkillLevel').oninput = (e) => { sk.skillLevel = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.indSkillGrade').oninput = (e) => { sk.skillGrade = e.target.value; saveItem(item); updateExportBar(); };
          bindSkillAttrField(row.querySelector('[data-skill-attr-field]'), (val) => { sk.skillAttr = val; saveItem(item); renderList(); updateExportBar(); });
          row.querySelector('.indSkillDesc').oninput = (e) => { sk.description = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.indSkillDelete').onclick = () => {
            d.individualSkills.splice(idx, 1);
            saveItem(item);
            drawIndividualSkills();
            renderList();
            updateExportBar();
          };
          box.appendChild(row);
        });
        if (!d.individualSkills.length) box.innerHTML = '<div class="hint">아직 개별 스킬이 없습니다.</div>';
      };
      drawIndividualSkills();
      $('addIndividualSkillBtn').onclick = () => {
        d.individualSkills.push({ name: '', skillKind: '스킬', skillKindCustom: '', skillLevel: '', skillGrade: '', skillAttr: '', description: '' });
        saveItem(item);
        drawIndividualSkills();
        renderList();
        updateExportBar();
      };
    }

    /* 캐릭터 분기별 프로필: 시기별 능력치 그래프 · 공통/개별 스킬 · 내용 */
    if (d.kind === 'characters' && $('branchProfilesArea')) {
      d.branchProfiles = Array.isArray(d.branchProfiles) ? d.branchProfiles : [];
      const box = $('branchProfilesArea');
      const skillSettings = items.filter(it => it.data.kind === 'settings' && it.data.type === '스킬');

      const drawBranchCommon = (bp, host) => {
        host.innerHTML = '';
        bp.commonSkills = Array.isArray(bp.commonSkills) ? bp.commonSkills : [];
        if (!skillSettings.length) {
          host.innerHTML = '<div class="hint">설정·세계관에 유형이 \'스킬\'인 항목을 만들면 여기서 연결할 수 있어요.</div>';
          return;
        }
        skillSettings.forEach(s => {
          const row = document.createElement('label');
          row.className = 'commonSkillPickRow';
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.className = 'commonSkillCheck';
          cb.checked = !!(s.data.key && bp.commonSkills.includes(s.data.key));
          const m = pcSkillMeta(s.data);
          const label = document.createElement('span');
          label.className = 'commonSkillLabel';
          label.innerHTML = `<span class="skillKindBadge">${escapeHtml(pcSkillKindLabel(s.data))}</span>${m.skillAttr ? ` <span class="skillAttrBadge" data-skill-attr-badge>${escapeHtml(m.skillAttr)}</span>` : ''} <b>${escapeHtml(s.data.title || '(제목 없음)')}</b>${(m.skillAttr || m.skillLevel || m.skillGrade) ? ` <span class="hint-inline">${escapeHtml([m.skillAttr, m.skillLevel, m.skillGrade].filter(Boolean).join(' · '))}</span>` : ''}`;
          cb.onchange = () => {
            const k = ensureKey(s, 'skill');
            bp.commonSkills = bp.commonSkills || [];
            if (cb.checked) { if (!bp.commonSkills.includes(k)) bp.commonSkills.push(k); }
            else bp.commonSkills = bp.commonSkills.filter(x => x !== k);
            saveItem(item);
            renderDepBanner();
            renderList();
            updateExportBar();
          };
          row.append(cb, label);
          host.appendChild(row);
        });
      };

      const drawBranchIndividual = (bp, host) => {
        bp.individualSkills = Array.isArray(bp.individualSkills) ? bp.individualSkills : [];
        host.innerHTML = '';
        if (!bp.individualSkills.length) {
          host.innerHTML = '<div class="hint">아직 개별 스킬이 없습니다.</div>';
          return;
        }
        bp.individualSkills.forEach((sk, idx) => {
          const row = document.createElement('div');
          row.className = 'array-row individualSkillRow';
          row.innerHTML = `<input type="text" class="indSkillName" maxlength="80" placeholder="스킬 이름 (예: 헌팅 스킬)" value="${escapeAttr(sk.name || '')}">
            <div class="indSkillFields">
              <select class="indSkillKind">${SKILL_KINDS.map(k => `<option value="${k}" ${(sk.skillKind || '스킬') === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
              <input type="text" class="indSkillKindCustom" maxlength="40" placeholder="세부 분류 직접 입력" value="${escapeAttr(sk.skillKindCustom || '')}" style="${sk.skillKind === '기타' ? '' : 'display:none'}">
              <input type="text" class="indSkillLevel" maxlength="40" placeholder="레벨 (예: Lv.3)" value="${escapeAttr(sk.skillLevel || '')}">
              <input type="text" class="indSkillGrade" maxlength="40" placeholder="등급 (예: A급)" value="${escapeAttr(sk.skillGrade || '')}">
            </div>
            ${pcSkillAttrFieldHtml(sk.skillAttr || '', 'indSkillAttr', '')}
            <textarea class="indSkillDesc" placeholder="스킬 설명">${escapeHtml(sk.description || '')}</textarea>
            <button type="button" class="btn btn-sm btn-danger indSkillDelete" aria-label="개별 스킬 삭제">×</button>`;
          const kindSel = row.querySelector('.indSkillKind');
          const customEl = row.querySelector('.indSkillKindCustom');
          kindSel.onchange = () => {
            sk.skillKind = kindSel.value;
            if (customEl) customEl.style.display = sk.skillKind === '기타' ? '' : 'none';
            saveItem(item);
            updateExportBar();
          };
          row.querySelector('.indSkillName').oninput = (e) => { sk.name = e.target.value; saveItem(item); renderList(); updateExportBar(); };
          customEl.oninput = (e) => { sk.skillKindCustom = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.indSkillLevel').oninput = (e) => { sk.skillLevel = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.indSkillGrade').oninput = (e) => { sk.skillGrade = e.target.value; saveItem(item); updateExportBar(); };
          bindSkillAttrField(row.querySelector('[data-skill-attr-field]'), (val) => { sk.skillAttr = val; saveItem(item); renderList(); updateExportBar(); });
          row.querySelector('.indSkillDesc').oninput = (e) => { sk.description = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('.indSkillDelete').onclick = () => {
            bp.individualSkills.splice(idx, 1);
            saveItem(item);
            drawBranchIndividual(bp, host);
            renderList();
            updateExportBar();
          };
          host.appendChild(row);
        });
      };

      const drawBranchStat = (bp, area) => {
        const g = bp.statGraph && Array.isArray(bp.statGraph.items) && bp.statGraph.items.length ? bp.statGraph : null;
        if (!g) {
          area.innerHTML = '<button type="button" class="btn btn-sm branchStatAddBtn">+ 능력치 그래프 추가</button><div class="statGraphPreviewEmpty hint">능력치 그래프가 없습니다.</div>';
          area.querySelector('.branchStatAddBtn').onclick = () => {
            bp.statGraph = { items: Array.from({ length: STAT_COUNT }, () => ({ name: '', value: 50 })) };
            saveItem(item);
            drawBranchStat(bp, area);
            updateExportBar();
          };
          return;
        }
        g.items = g.items.slice(0, STAT_COUNT);
        area.innerHTML = `<div class="statGraphPreview" data-branch-stat-preview>${statGraphPreviewHtml(g.items)}</div>
          <div class="array-box branchStatRows"></div>
          <div class="statGraphActions">
            <button type="button" class="btn btn-sm branchStatItemAdd" ${g.items.length >= STAT_COUNT ? 'disabled' : ''}>+ 능력치 항목</button>
            <button type="button" class="btn btn-sm btn-danger branchStatRemove">그래프 제거</button>
          </div>`;
        const rowsBox = area.querySelector('.branchStatRows');
        g.items.forEach((it, idx) => {
          const row = document.createElement('div');
          row.className = 'array-row statGraphRow';
          row.innerHTML = `<input type="text" class="statNameInput" maxlength="24" placeholder="능력치 ${idx + 1} 이름 (예: 힘)" value="${escapeAttr(it.name || '')}">
            <input type="number" class="statValueInput" min="0" max="99999" step="1" placeholder="100" value="${escapeAttr(it.value ?? '')}">
            <button type="button" class="btn btn-sm btn-danger" aria-label="능력치 삭제">×</button>`;
          const inputs = row.querySelectorAll('input');
          const refreshPreview = () => {
            const pv = area.querySelector('[data-branch-stat-preview]');
            if (pv) pv.innerHTML = statGraphPreviewHtml(g.items);
          };
          inputs[0].oninput = (e) => { it.name = e.target.value; saveItem(item); refreshPreview(); updateExportBar(); };
          inputs[1].oninput = (e) => { it.value = e.target.value; saveItem(item); refreshPreview(); updateExportBar(); };
          row.querySelector('button').onclick = () => {
            g.items.splice(idx, 1);
            if (!g.items.length) bp.statGraph = null;
            saveItem(item);
            drawBranchStat(bp, area);
            updateExportBar();
          };
          rowsBox.appendChild(row);
        });
        area.querySelector('.branchStatItemAdd').onclick = () => {
          if (g.items.length >= STAT_COUNT) return;
          g.items.push({ name: '', value: 50 });
          saveItem(item);
          drawBranchStat(bp, area);
          updateExportBar();
        };
        area.querySelector('.branchStatRemove').onclick = () => {
          bp.statGraph = null;
          saveItem(item);
          drawBranchStat(bp, area);
          updateExportBar();
        };
      };

      const drawBranchProfiles = () => {
        box.innerHTML = '';
        if (!d.branchProfiles.length) box.innerHTML = '<div class="hint">아직 분기별 프로필이 없습니다. [+ 분기 추가]로 시기별 변화를 기록하세요.</div>';
        d.branchProfiles.forEach((bp, bIdx) => {
          if (!bp.id) bp.id = makeUid();
          const card = document.createElement('div');
          card.className = 'branchProfileEditorCard';
          card.dataset.branchIndex = String(bIdx);
          const head = document.createElement('div');
          head.className = 'branchProfileEditorHead';
          head.innerHTML = `<input type="text" class="branchTitleInput" maxlength="80" placeholder="분기 이름 (예: 1부, 각성 후)" value="${escapeAttr(bp.title || '')}">
            <input type="text" class="branchPeriodInput" maxlength="80" placeholder="시기 (예: 3년 뒤)" value="${escapeAttr(bp.period || '')}">
            <button type="button" class="btn btn-sm btn-danger branchDeleteBtn" aria-label="분기 삭제">삭제</button>`;
          head.querySelector('.branchTitleInput').oninput = (e) => { bp.title = e.target.value; saveItem(item); renderList(); updateExportBar(); };
          head.querySelector('.branchPeriodInput').oninput = (e) => { bp.period = e.target.value; saveItem(item); renderList(); updateExportBar(); };
          head.querySelector('.branchDeleteBtn').onclick = () => {
            d.branchProfiles.splice(bIdx, 1);
            saveItem(item);
            drawBranchProfiles();
            renderList();
            updateExportBar();
          };
          card.appendChild(head);

          const statField = document.createElement('div');
          statField.className = 'field';
          statField.innerHTML = '<label>능력치 그래프 <span class="field-desc">이 분기의 능력치 그래프</span></label><div class="branchStatArea"></div>';
          card.appendChild(statField);
          drawBranchStat(bp, statField.querySelector('.branchStatArea'));

          const commonField = document.createElement('div');
          commonField.className = 'field';
          commonField.innerHTML = '<label>공통 스킬 <span class="field-desc">이 분기에 함께 쓰는 스킬</span></label><div class="branchCommonSkills"></div>';
          card.appendChild(commonField);
          drawBranchCommon(bp, commonField.querySelector('.branchCommonSkills'));

          const indField = document.createElement('div');
          indField.className = 'field';
          indField.innerHTML = '<label>개별 스킬 <span class="field-desc">이 분기의 개별 스킬</span></label><div class="array-box branchIndividualSkills"></div><button type="button" class="btn btn-sm branchAddIndBtn">+ 개별 스킬 추가</button>';
          card.appendChild(indField);
          const indHost = indField.querySelector('.branchIndividualSkills');
          drawBranchIndividual(bp, indHost);
          indField.querySelector('.branchAddIndBtn').onclick = () => {
            bp.individualSkills = Array.isArray(bp.individualSkills) ? bp.individualSkills : [];
            bp.individualSkills.push({ name: '', skillKind: '스킬', skillKindCustom: '', skillLevel: '', skillGrade: '', skillAttr: '', description: '' });
            saveItem(item);
            drawBranchIndividual(bp, indHost);
            renderList();
            updateExportBar();
          };

          const rankField = document.createElement('div');
          rankField.className = 'field';
          rankField.innerHTML = '<label>계급 (복수 선택) <span class="field-desc">이 분기에 해당하는 계급 · 등급 · 짧은 설명</span></label><div class="branchRankArea"></div>';
          card.appendChild(rankField);
          drawPcRankPicker(item, bp, rankField.querySelector('.branchRankArea'));

          const bodyField = document.createElement('div');
          bodyField.className = 'field';
          bodyField.innerHTML = `<label>내용 <span class="field-desc">이 분기의 내용</span></label><textarea class="branchBodyInput" placeholder="이 시기의 내용을 입력하세요.">${escapeHtml(bp.body || '')}</textarea>`;
          bodyField.querySelector('.branchBodyInput').oninput = (e) => { bp.body = e.target.value; saveItem(item); updateExportBar(); };
          card.appendChild(bodyField);
          box.appendChild(card);
        });
      };
      drawBranchProfiles();
      $('addBranchProfileBtn').onclick = () => {
        d.branchProfiles = Array.isArray(d.branchProfiles) ? d.branchProfiles : [];
        d.branchProfiles.push({ id: makeUid(), title: '', period: '', statGraph: null, commonSkills: [], individualSkills: [], linkedRanks: [], body: '' });
        saveItem(item);
        drawBranchProfiles();
        renderList();
        updateExportBar();
      };
    }

    /* 전체 타임라인 관련 인물: 캐릭터 key + 한 줄 설명 */
    if (d.kind === 'timeline' && $('relatedCharsBox')) {
      d.relatedCharacters = Array.isArray(d.relatedCharacters) ? d.relatedCharacters : [];
      const box = $('relatedCharsBox');
      const charPool = items.filter(it => it.data.kind === 'characters');
      const drawRelated = () => {
        box.innerHTML = '';
        d.relatedCharacters.forEach((r, idx) => {
          const row = document.createElement('div');
          row.className = 'array-row relatedCharRow';
          const sel = document.createElement('select');
          sel.className = 'relatedCharSelect';
          let opts = `<option value="">캐릭터 선택...</option>`;
          charPool.forEach(c => {
            const chosen = r.characterKey && c.data.key === r.characterKey ? 'selected' : '';
            opts += `<option value="${escapeAttr(c.uid)}" ${chosen}>${escapeHtml(c.data.name || '(이름 없음)')}</option>`;
          });
          sel.innerHTML = opts;
          sel.onchange = () => {
            if (!sel.value) r.characterKey = '';
            else {
              const target = items.find(it => it.uid === sel.value);
              r.characterKey = target ? ensureKey(target, 'char') : '';
            }
            saveItem(item);
            renderDepBanner();
            renderList();
            updateExportBar();
          };
          const note = document.createElement('input');
          note.type = 'text';
          note.className = 'relatedCharNote';
          note.placeholder = '이 사건에서의 한 줄 설명 (선택)';
          note.value = r.note || '';
          note.oninput = () => { r.note = note.value; saveItem(item); updateExportBar(); };
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'btn btn-sm btn-danger';
          del.textContent = '×';
          del.onclick = () => {
            d.relatedCharacters.splice(idx, 1);
            saveItem(item);
            drawRelated();
            renderDepBanner();
            updateExportBar();
          };
          row.append(sel, note, del);
          box.appendChild(row);
        });
        if (!d.relatedCharacters.length) box.innerHTML = '<div class="hint">등록된 관련 인물이 없습니다.</div>';
      };
      drawRelated();
      $('addRelatedCharBtn').onclick = () => {
        d.relatedCharacters.push({ characterKey: '', note: '' });
        saveItem(item);
        drawRelated();
        updateExportBar();
      };
    }

    /* 개별 타임라인 세부 사건 */
    if (d.kind === 'characterTimelines' && $('subEventsBox')) {
      d.subEvents = Array.isArray(d.subEvents) ? d.subEvents : [];
      const box = $('subEventsBox');
      const drawSubs = () => {
        box.innerHTML = '';
        d.subEvents.forEach((s, idx) => {
          const row = document.createElement('div');
          row.className = 'array-row subEventRow';
          row.innerHTML = `<div class="subEventFields"><input type="text" class="subEventTitle" placeholder="세부 사건 제목" value="${escapeAttr(s.title || '')}"><textarea class="post-text subEventBody" placeholder="세부 사건 내용">${escapeHtml(s.body || '')}</textarea></div>
            <button type="button" class="btn btn-sm btn-danger" aria-label="세부 사건 삭제">×</button>`;
          const titleEl = row.querySelector('.subEventTitle');
          const bodyEl = row.querySelector('.subEventBody');
          titleEl.oninput = (e) => { s.title = e.target.value; saveItem(item); updateExportBar(); };
          bodyEl.oninput = (e) => { s.body = e.target.value; saveItem(item); updateExportBar(); };
          row.querySelector('button').onclick = () => {
            d.subEvents.splice(idx, 1);
            saveItem(item);
            drawSubs();
            updateExportBar();
          };
          box.appendChild(row);
        });
        if (!d.subEvents.length) box.innerHTML = '<div class="hint">등록된 세부 사건이 없습니다.</div>';
      };
      drawSubs();
      $('addSubEventBtn').onclick = () => {
        d.subEvents.push({ title: '', body: '' });
        saveItem(item);
        drawSubs();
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
        const charItems = items.filter(it => it.data.kind === 'characters');
        (d.ranks || []).forEach((r, idx) => {
          const row = document.createElement('div');
          row.className = 'array-row orgRankRow';
          row.dataset.rankIndex = String(idx);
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
            if (Array.isArray(d.rankCharacterKeys)) d.rankCharacterKeys.splice(idx, 1);
            saveItem(item);
            updateExportBar();
            drawRanks();
          };
          // v2.7.0: 계급별 캐릭터 선택 (계급마다 캐릭터를 골라 저장 → ZIP/JSON의 rankCharacterKeys)
          const pick = document.createElement('div');
          pick.className = 'orgRankCharPick';
          pick.setAttribute('data-org-rank-char-pick', String(idx));
          const keys = Array.isArray((d.rankCharacterKeys || [])[idx]) ? d.rankCharacterKeys[idx] : [];
          const pickedNames = keys.map(k => (charItems.find(c => c.data.key === k)?.data.name || '')).filter(Boolean);
          pick.innerHTML = `<div class="orgRankCharPickHead">이 계급 캐릭터 <span class="orgRankCharPickCount" data-org-rank-char-count>${keys.length ? keys.length + '명 선택' : '선택 없음'}</span>${pickedNames.length ? `<span class="orgRankCharPickNames" data-org-rank-char-names>${escapeHtml(pickedNames.join(', '))}</span>` : ''}</div>`
            + (charItems.length ? `<div class="quick-chips orgRankCharChips">${charItems.map(c => {
                const active = !!c.data.key && keys.includes(c.data.key);
                return `<button type="button" class="tab-chip orgRankCharToggle ${active ? 'active' : ''}" data-org-rank-char="${escapeAttr(c.uid)}" data-rank-index="${idx}">${active ? '✓ ' : '+ '}${escapeHtml(c.data.name || '(이름 없음)')}</button>`;
              }).join('')}</div>` : '<div class="hint">캐릭터 탭에서 캐릭터를 먼저 만들면 여기서 계급별로 고를 수 있어요.</div>');
          pick.querySelectorAll('[data-org-rank-char]').forEach(btn => {
            btn.onclick = () => {
              const target = items.find(it => it.uid === btn.dataset.orgRankChar);
              if (!target) return;
              const k = ensureKey(target, 'char');
              d.rankCharacterKeys = Array.isArray(d.rankCharacterKeys) ? d.rankCharacterKeys : [];
              while (d.rankCharacterKeys.length <= idx) d.rankCharacterKeys.push([]);
              const list = Array.isArray(d.rankCharacterKeys[idx]) ? d.rankCharacterKeys[idx] : [];
              const next = list.includes(k) ? list.filter(x => x !== k) : [...list, k];
              d.rankCharacterKeys[idx] = [...new Set(next)];
              saveItem(item);
              renderAll();
            };
          });
          row.appendChild(pick);
          box.appendChild(row);
        });
      };
      drawRanks();
      $('addRankBtn').onclick = () => {
        d.ranks = d.ranks || [];
        d.rankNotes = d.rankNotes || [];
        d.rankCharacterKeys = Array.isArray(d.rankCharacterKeys) ? d.rankCharacterKeys : [];
        while (d.rankCharacterKeys.length < d.ranks.length) d.rankCharacterKeys.push([]);
        d.ranks.push('');
        d.rankNotes.push('');
        d.rankCharacterKeys.push([]);
        saveItem(item);
            updateExportBar();
        drawRanks();
      };

      /* v3.1.15: 조직도 내부 관계도 편집 — 관계도/인물/화살표 폼 + SVG 미리보기 */
      const rcBox = $('relChartsBox');
      if (rcBox) {
        const RC_COLORS = { red: '빨간색', blue: '파란색', green: '초록색' };
        const RC_DIRS = { forward: 'A → B (한쪽)', backward: 'A ← B (한쪽)', both: 'A ↔ B (양쪽)' };
        const RC_STYLES = { solid: '직선', dashed: '점선' };
        const rcCharts = () => { if (!Array.isArray(d.relationCharts)) d.relationCharts = []; return d.relationCharts; };
        const rcCharItems = () => items.filter(it => it.data.kind === 'characters');
        const rcName = m => String(m && m.name || '').trim() || '(이름 없음)';
        const rcSave = () => { saveItem(item); updateExportBar(); renderList(); };
        const rcPreview = (chart, ci) => {
          const host = rcBox.querySelector(`[data-rel-ci="${ci}"] [data-rel-chart-preview]`);
          if (host) host.innerHTML = relChartPreviewHtml(chart, rcCharItems(), ci);
        };
        const rcMeta = (chart, ci) => {
          const host = rcBox.querySelector(`[data-rel-ci="${ci}"] [data-rel-chart-meta]`);
          if (host) host.textContent = `관계도 ${ci + 1} · 인물 ${chart.members.length} / 14명 · 화살표 ${chart.arrows.length}개`;
        };
        const rcArrowRowHtml = (chart, ci, a, ai) => {
          const mOpts = sel => chart.members.map(m => `<option value="${escapeAttr(m.id)}" ${String(m.id) === String(sel) ? 'selected' : ''}>${escapeHtml(rcName(m))}</option>`).join('');
          return `<div class="relChartArrowRow" data-rel-arrow-row="${ai}" data-rel-arrow-id="${escapeAttr(a.id || '')}">
            <div class="relChartArrowTop">
              <label>인물 A<select data-rel-field="arrow-from" data-ci="${ci}" data-ai="${ai}">${mOpts(a.from)}</select></label>
              <label>인물 B<select data-rel-field="arrow-to" data-ci="${ci}" data-ai="${ai}">${mOpts(a.to)}</select></label>
            </div>
            <div class="relChartArrowMid">
              <label>선 종류<select data-rel-field="arrow-style" data-ci="${ci}" data-ai="${ai}">${Object.keys(RC_STYLES).map(v => `<option value="${v}" ${(a.style === 'dashed' ? 'dashed' : 'solid') === v ? 'selected' : ''}>${RC_STYLES[v]}</option>`).join('')}</select></label>
              <label>방향<select data-rel-field="arrow-dir" data-ci="${ci}" data-ai="${ai}">${Object.keys(RC_DIRS).map(v => `<option value="${v}" ${(['backward', 'both'].includes(a.dir) ? a.dir : 'forward') === v ? 'selected' : ''}>${RC_DIRS[v]}</option>`).join('')}</select></label>
              <label>색상<select data-rel-field="arrow-color" data-ci="${ci}" data-ai="${ai}">${Object.keys(RC_COLORS).map(v => `<option value="${v}" ${(['red', 'blue', 'green'].includes(a.color) ? a.color : 'red') === v ? 'selected' : ''}>${RC_COLORS[v]}</option>`).join('')}</select></label>
            </div>
            <div class="relChartArrowBottom">
              <label>관계 설명 (선택)<input type="text" data-rel-field="arrow-label" data-ci="${ci}" data-ai="${ai}" maxlength="60" value="${escapeAttr(a.label || '')}" placeholder="예: 라이벌"></label>
              <button type="button" class="btn btn-sm btn-danger" data-rel-act="arrow-delete" data-ci="${ci}" data-ai="${ai}">삭제</button>
            </div>
          </div>`;
        };
        const drawRelCharts = () => {
          const charts = rcCharts();
          rcBox.innerHTML = '';
          if (!charts.length) {
            rcBox.innerHTML = '<div class="hint relChartsEmpty">등록된 내부 관계도가 없습니다. [+ 관계도 추가]로 만들어 보세요.</div>';
            return;
          }
          charts.forEach((chart, ci) => {
            if (!Array.isArray(chart.members)) chart.members = [];
            if (!Array.isArray(chart.arrows)) chart.arrows = [];
            chart.members.forEach((m, mi) => { if (!m || typeof m !== 'object') chart.members[mi] = { id: 'rcm_' + ci + '_' + mi, name: String(m || '') }; if (!m.id) m.id = 'rcm_' + ci + '_' + mi; });
            chart.arrows.forEach((a, ai) => { if (!a || typeof a !== 'object') return; if (!a.id) a.id = 'rca_' + ci + '_' + ai; });
            chart.arrows = chart.arrows.filter(a => a && typeof a === 'object');
            const chars = rcCharItems();
            const usedKeys = new Set(chart.members.map(m => m && m.characterKey).filter(Boolean));
            const usedCharIds = new Set(chart.members.map(m => m && m.charId).filter(Boolean));
            const full = chart.members.length >= 14;
            const charOpts = chars.length
              ? chars.map(c => { const k = c.data.key || ''; const added = (k && usedKeys.has(k)) || usedCharIds.has(c.uid); return `<option value="${escapeAttr(c.uid)}" ${added ? 'disabled' : ''}>${escapeHtml(c.data.name || '(이름 없음)')}${added ? ' (추가됨)' : ''}</option>`; }).join('')
              : '<option value="">프로젝트에 캐릭터가 없습니다</option>';
            const memberChips = chart.members.map((m, mi) => `<span class="relChartMemberChip" data-rel-member-chip="${mi}"><span class="relChartMemberIdx">${mi + 1}</span><span class="relChartMemberName">${escapeHtml(rcName(m))}</span>${(m.characterKey || m.charId) ? '<span class="relChartMemberTag">캐릭터</span>' : ''}<button type="button" class="relChartMiniBtn" data-rel-act="member-remove" data-ci="${ci}" data-mi="${mi}" aria-label="인물 삭제">✕</button></span>`).join('');
            const card = document.createElement('div');
            card.className = 'relChartCard';
            card.setAttribute('data-rel-ci', String(ci));
            card.innerHTML = `<div class="relChartHead">
                <input type="text" class="relChartTitle" data-rel-field="chart-title" data-ci="${ci}" value="${escapeAttr(chart.title || '')}" maxlength="60" placeholder="관계도 이름 (예: 학생들)" aria-label="관계도 이름">
                <button type="button" class="btn btn-sm btn-danger" data-rel-act="delete-chart" data-ci="${ci}">관계도 삭제</button>
              </div>
              <div class="relChartMeta" data-rel-chart-meta>관계도 ${ci + 1} · 인물 ${chart.members.length} / 14명 · 화살표 ${chart.arrows.length}개</div>
              <div class="relChartMembers" data-rel-chart-members>${memberChips || '<span class="hint relChartsEmpty">아직 배치된 인물이 없습니다.</span>'}</div>
              <div class="relChartAddRow">
                <select data-rel-member-select aria-label="프로젝트 캐릭터 선택" ${full || !chars.length ? 'disabled' : ''}>${charOpts}</select>
                <button type="button" class="btn btn-sm" data-rel-act="member-add-char" data-ci="${ci}" ${full || !chars.length ? 'disabled' : ''}>+ 캐릭터</button>
              </div>
              <div class="relChartAddRow">
                <input type="text" data-rel-member-name data-ci="${ci}" maxlength="40" placeholder="이름 직접 입력 (예: 아이린)" aria-label="인물 이름 직접 입력" ${full ? 'disabled' : ''}>
                <button type="button" class="btn btn-sm" data-rel-act="member-add-name" data-ci="${ci}" ${full ? 'disabled' : ''}>+ 직접 추가</button>
              </div>
              <div class="relChartArrows" data-rel-chart-arrows>${chart.arrows.map((a, ai) => rcArrowRowHtml(chart, ci, a, ai)).join('') || '<div class="hint relChartsEmpty">아직 관계 화살표가 없습니다.</div>'}</div>
              <button type="button" class="btn btn-sm" data-rel-act="arrow-add" data-ci="${ci}" ${chart.members.length < 2 ? 'disabled' : ''}>+ 관계 화살표 추가</button>
              <div class="relChartPreview" data-rel-chart-preview>${relChartPreviewHtml(chart, chars, ci)}</div>`;
            rcBox.appendChild(card);
          });
        };
        const onRcField = (e) => {
          const el = e.target && e.target.closest ? e.target.closest('[data-rel-field]') : null;
          if (!el) return;
          const ci = Number(el.getAttribute('data-ci'));
          const chart = rcCharts()[ci];
          if (!chart) return;
          const field = el.getAttribute('data-rel-field');
          if (field === 'chart-title') {
            chart.title = String(el.value || '').slice(0, 60);
            rcSave();
            return;
          }
          const ai = Number(el.getAttribute('data-ai'));
          const a = chart.arrows && chart.arrows[ai];
          if (!a) return;
          const val = el.value;
          if (field === 'arrow-label') a.label = String(val || '').slice(0, 60);
          else if (field === 'arrow-from') a.from = val;
          else if (field === 'arrow-to') a.to = val;
          else if (field === 'arrow-style') a.style = val === 'dashed' ? 'dashed' : 'solid';
          else if (field === 'arrow-dir') a.dir = (val === 'backward' || val === 'both') ? val : 'forward';
          else if (field === 'arrow-color') a.color = ['red', 'blue', 'green'].includes(val) ? val : 'red';
          rcSave();
          rcPreview(chart, ci);
        };
        rcBox.addEventListener('input', onRcField);
        rcBox.addEventListener('change', onRcField);
        rcBox.addEventListener('click', (e) => {
          const btn = e.target && e.target.closest ? e.target.closest('[data-rel-act]') : null;
          if (!btn) return;
          const act = btn.getAttribute('data-rel-act');
          const ci = Number(btn.getAttribute('data-ci'));
          const charts = rcCharts();
          const chart = charts[ci];
          if (!chart) return;
          let structural = true;
          if (act === 'member-remove') {
            const mi = Number(btn.getAttribute('data-mi'));
            const mid = chart.members[mi] && chart.members[mi].id;
            chart.members.splice(mi, 1);
            chart.arrows = chart.arrows.filter(a => a.from !== mid && a.to !== mid);
          } else if (act === 'member-add-char') {
            if (chart.members.length >= 14) { showToast('인물은 최대 14명까지 배치할 수 있어요'); return; }
            const sel = rcBox.querySelector(`[data-rel-ci="${ci}"] [data-rel-member-select]`);
            const target = items.find(it => it.uid === (sel && sel.value));
            if (!target) { showToast('추가할 캐릭터를 선택해 주세요'); return; }
            const k = ensureKey(target, 'char');
            if (chart.members.some(m => m && (m.characterKey === k || m.charId === target.uid))) { showToast('이미 추가된 캐릭터예요'); return; }
            chart.members.push({ id: 'rcm_' + makeUid(), name: target.data.name || '(이름 없음)', characterKey: k });
          } else if (act === 'member-add-name') {
            if (chart.members.length >= 14) { showToast('인물은 최대 14명까지 배치할 수 있어요'); return; }
            const inp = rcBox.querySelector(`[data-rel-ci="${ci}"] [data-rel-member-name]`);
            const name = String(inp && inp.value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
            if (!name) { showToast('이름을 입력해 주세요'); return; }
            chart.members.push({ id: 'rcm_' + makeUid(), name });
          } else if (act === 'arrow-add') {
            if (chart.members.length < 2) { showToast('관계 화살표를 추가하려면 인물을 2명 이상 배치해 주세요'); return; }
            chart.arrows.push({ id: 'rca_' + makeUid(), from: chart.members[0].id, to: chart.members[1].id, style: 'solid', dir: 'forward', color: 'red', label: '' });
          } else if (act === 'arrow-delete') {
            chart.arrows.splice(Number(btn.getAttribute('data-ai')), 1);
          } else if (act === 'delete-chart') {
            charts.splice(ci, 1);
          } else structural = false;
          if (!structural) return;
          rcSave();
          drawRelCharts();
        });
        drawRelCharts();
        if ($('addRelChartBtn')) $('addRelChartBtn').onclick = () => {
          const charts = rcCharts();
          charts.push({ id: 'rcc_' + makeUid(), title: '관계도 ' + (charts.length + 1), members: [], arrows: [] });
          rcSave();
          drawRelCharts();
        };
      }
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

    /* v2.5.4: 설정 '연동 캐릭터' [프로필] 이동 · 캐릭터 화면의 '← 설정으로 돌아가기' */
    if (d.kind === 'settings') {
      document.querySelectorAll('.settingLinkedCharProfileBtn').forEach(btn => {
        btn.onclick = () => openCharacterProfileFromSetting(btn.dataset.settingProfileBtn, btn.dataset.settingId);
      });
    }
    if ($('settingProfileReturnBtn')) {
      $('settingProfileReturnBtn').onclick = returnToSettingFromProfile;
    }
  }

  let currentBlobUrl = null;

  /* v4.1.0: 검증 필요 목록 — 한 줄 카드를 누르면 바로 그 항목을 열어 고칠 수 있다. */
  function openIssueItem(uid) {
    const target = items.find(it => it.uid === uid);
    if (!target) { showToast('해당 항목을 찾을 수 없어요'); return; }
    editingUid = uid;
    rightMode = 'edit';
    confirmDeleteUid = null;
    renderAll();
    const pane = $('editorPane');
    if (pane && typeof pane.scrollIntoView === 'function') {
      try { pane.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) { pane.scrollIntoView(); }
    } else {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { window.scrollTo(0, 0); }
    }
  }

  function renderExportIssuePanel(check) {
    const panel = $('exportIssueList');
    if (!panel) return;
    const issues = Array.isArray(check.issues) ? check.issues : [];
    // 항목에 직접 연결된 검증 오류가 있을 때만 목록을 띄운다. (선택 0개 같은 전체 오류만 있으면 하단 바 표시만 유지)
    const hasItemIssue = issues.some(iss => iss.uid && items.some(it => it.uid === iss.uid));
    if (check.ok || !hasItemIssue) {
      panel.hidden = true;
      panel.innerHTML = '';
      return;
    }
    panel.hidden = false;
    panel.innerHTML = `<details class="export-issue-details"${exportIssuePanelOpen ? ' open' : ''}>
      <summary class="export-issue-summary">
        <span class="export-issue-heading"><b>검증이 필요한 항목</b><span class="field-desc">눌러서 바로 그 항목을 열어 고칠 수 있어요</span></span>
        <span class="export-issue-count">${issues.length}건</span>
      </summary>
      <div class="export-issue-scroll">
        ${issues.map(iss => {
          const clickable = !!iss.uid && items.some(it => it.uid === iss.uid);
          return `<button type="button" class="export-issue-row"${clickable ? ` data-issue-uid="${escapeAttr(iss.uid)}" title="눌러서 이 항목 편집하기"` : ' disabled'}>
            <span class="kind-badge">${escapeHtml(iss.kindLabel || '항목')}</span>
            <span class="export-issue-title">${escapeHtml(iss.title || '(제목 없음)')}</span>
            <span class="export-issue-reason">${escapeHtml(iss.reason || '확인이 필요해요')}</span>
          </button>`;
        }).join('')}
      </div>
    </details>`;
    panel.querySelectorAll('[data-issue-uid]').forEach(btn => {
      btn.onclick = () => openIssueItem(btn.getAttribute('data-issue-uid'));
    });
    const det = panel.querySelector('details.export-issue-details');
    if (det) det.addEventListener('toggle', () => { exportIssuePanelOpen = det.open; });
  }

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
      infoEl.innerHTML = `선택됨 <span id="selCount">${payload.items.length}</span>개 · <button type="button" class="export-error export-error-btn" id="exportIssueToggle" title="검증이 필요한 항목 보기">검증 필요 (${check.errors.length}건)</button>`;
      dl.href = '#';
      dl.classList.add('export-disabled');
    }
    const issueToggle = $('exportIssueToggle');
    if (issueToggle) issueToggle.onclick = () => {
      const panel = $('exportIssueList');
      if (!panel || panel.hidden) return;
      const det = panel.querySelector('details.export-issue-details');
      if (det) det.open = true;
      exportIssuePanelOpen = true;
      try { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
    };
    renderExportIssuePanel(check);
    updateSelectionButtons();
  }

  /* v2.6.0: PC 문장 보관함 PDF/TXT 내보내기 (현재 분류·검색 결과 기준) */
  function svPcListLabel() {
    const cat = svCategoryFilter === 'all' ? '전체' : svCategoryLabel(svCategoryFilter);
    const q = searchQuery.trim();
    return `${cat}${q ? ' · 검색: ' + q : ''}`;
  }
  function svPcEntryLines(d) {
    const lines = [`[${svCategoryLabel(d.category)}] ${d.text || ''}`];
    if (String(d.label || '').trim()) lines.push(`출처: ${String(d.label).trim()}`);
    if (d.sourceStoryKey) { const story = items.find(s => s.data.kind === 'stories' && s.data.key === d.sourceStoryKey); if (story) lines.push(`원본 장문: ${story.data.title || '(제목 없음)'}`); }
    const chars = (d.characterKeys || []).map(k => items.find(c => c.data.kind === 'characters' && c.data.key === k)).filter(Boolean).map(c => c.data.name || '(이름 없음)');
    if (chars.length) lines.push(`관련 캐릭터: ${chars.join(', ')}`);
    lines.push(`태그: ${(d.tags || []).join(', ') || '없음'}`);
    if (String(d.memo || '').trim()) lines.push(`메모: ${d.memo}`);
    if (String(d.sourceExcerpt || '').trim()) lines.push(`출처 맥락: ${d.sourceExcerpt}`);
    return lines;
  }
  function svPcPdfEntryHtml(it) {
    const d = it.data;
    const story = d.sourceStoryKey ? items.find(s => s.data.kind === 'stories' && s.data.key === d.sourceStoryKey) : null;
    const chars = (d.characterKeys || []).map(k => items.find(c => c.data.kind === 'characters' && c.data.key === k)).filter(Boolean).map(c => c.data.name || '(이름 없음)');
    return `<section class="svPdfEntry" data-pdf-sentence-id="${escapeAttr(it.uid)}"><div class="pdfEyebrow">문장 보관함 · ${escapeHtml(svCategoryLabel(d.category))}</div><h3>${escapeHtml(String(d.label || '').trim() || svCategoryLabel(d.category))}</h3><p class="svPdfText">${escapeHtml(d.text || '').replace(/\n/g, '<br>')}</p><table class="svPdfMeta"><tbody><tr><th>분류</th><td>${escapeHtml(svCategoryLabel(d.category))}</td></tr>${story ? `<tr><th>원본 장문</th><td>${escapeHtml(story.data.title || '(제목 없음)')}</td></tr>` : ''}${chars.length ? `<tr><th>관련 캐릭터</th><td>${escapeHtml(chars.join(', '))}</td></tr>` : ''}<tr><th>태그</th><td>${escapeHtml((d.tags || []).join(', ') || '없음')}</td></tr>${String(d.memo || '').trim() ? `<tr><th>메모</th><td>${escapeHtml(d.memo).replace(/\n/g, '<br>')}</td></tr>` : ''}</tbody></table>${String(d.sourceExcerpt || '').trim() ? `<div class="svPdfExcerpt">출처 맥락: ${escapeHtml(d.sourceExcerpt)}</div>` : ''}</section>`;
  }
  const svPcPrintCss = '@page{margin:14mm}body{font-family:system-ui,-apple-system,\'Segoe UI\',sans-serif;max-width:820px;margin:0 auto;color:#202027;font-size:10.8pt;line-height:1.62;background:#fff}.pdfEyebrow{font-size:8.6pt;font-weight:780;letter-spacing:.08em;color:#777582;margin-bottom:4px}.svPdfEntry{margin:0 0 16px;padding:14px;border:1px solid #e0dee4;border-radius:10px;break-inside:avoid}.svPdfEntry h3{font-size:13pt;margin:0 0 8px}.svPdfText{font-size:10.8pt;line-height:1.75;margin:0 0 10px}.svPdfMeta{width:100%;border-collapse:collapse;margin:0 0 8px;font-size:9.4pt}.svPdfMeta th,.svPdfMeta td{padding:6px 8px;border:1px solid #e2e0e6;text-align:left}.svPdfMeta th{width:22%;background:#f3f2f5}.svPdfExcerpt{font-size:8.8pt;color:#66636d}';
  function svPcExportTxt() {
    const list = filteredItems().filter(it => it.data.kind === 'sentenceVault');
    if (!list.length) { showToast('내보낼 문장이 없어요'); return; }
    let out = `문장 보관함 — ${svPcListLabel()} (${list.length}개)\n${'='.repeat(12)}\n\n`;
    list.forEach((it, i) => { out += `${i + 1}. ${svPcEntryLines(it.data).join('\n')}\n\n`; });
    const blob = new Blob(['\ufeff' + out], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = '문장보관함.txt'; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 700);
    showToast(`${list.length}개 문장을 TXT로 내보냈어요`);
  }
  function svPcExportPdf() {
    const list = filteredItems().filter(it => it.data.kind === 'sentenceVault');
    if (!list.length) { showToast('내보낼 문장이 없어요'); return; }
    const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>문장 보관함</title><style>${svPcPrintCss}</style></head><body><header><div class="pdfEyebrow">문장 보관함</div><h1>문장 보관함</h1><p>${escapeHtml(svPcListLabel())} · ${list.length}개</p></header>${list.map(svPcPdfEntryHtml).join('')}<script>setTimeout(()=>print(),400)<\/script></body></html>`;
    if (typeof window.open !== 'function') { showToast('PDF 창을 열 수 없어요'); return; }
    const w = window.open('', '_blank');
    if (!w) { showToast('팝업을 허용해 주세요'); return; }
    try { w.document.write(html); w.document.close(); } catch (_) { showToast('PDF 창을 열지 못했어요'); return; }
    showToast(`${list.length}개 문장을 PDF로 준비했어요`);
  }

  function createNewItem() {
    const kind = activeTab === 'all' ? 'characters' : (activeTab === 'settingsBasic' ? 'settings' : activeTab);
    const item = {
      uid: makeUid(),
      selected: true,
      updatedAt: Date.now(),
      data: defaultDataForKind(kind)
    };
    // v3.0.1: 새 설정 항목은 세계관 설정의 첫 유형으로 시작한다. (기본 설정·문장 보관함은 항목 편집의 '항목 종류'에서 고른다)
    // v3.2.1: '설정·기본' 칩에서 새 항목을 만들면 기본 설정의 첫 유형(조직)으로 시작한다.
    if (kind === 'settings') item.data.type = settingDefaultTypeOf(activeTab === 'settingsBasic' ? 'basic' : 'world');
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
    renderModeUi();
    renderForeshadowFilters();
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
  if ($('fsStatusFilter')) $('fsStatusFilter').onchange = (e) => {
    fsStatusFilter = e.target.value || 'all';
    renderList();
  };
  if ($('fsFolderFilter')) $('fsFolderFilter').onchange = (e) => {
    fsFolderFilter = e.target.value || 'all';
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
  if ($('svCatFilters')) $('svCatFilters').onclick = (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('[data-sv-cat]') : null;
    if (!btn) return;
    svCategoryFilter = btn.getAttribute('data-sv-cat') || 'all';
    renderAll();
  };
  if ($('svTxtBtn')) $('svTxtBtn').onclick = svPcExportTxt;
  if ($('svPdfBtn')) $('svPdfBtn').onclick = svPcExportPdf;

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
    const STRUCTURED = new Set(['statGraph', 'specialGradeMap', 'linkedCharNotes', 'relatedCharacters', 'subEvents', 'commonSkills', 'individualSkills', 'branchProfiles', 'rankCharacterKeys', 'relationCharts', 'lawArticles', 'baseStats', 'specialGrades', 'rankTiers', 'linkedRanks']);
    for (const field of Object.keys(data)) {
      if (field === 'kind' || raw[field] == null || STRUCTURED.has(field)) continue;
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
    /* v3.2.0: 앱 왕복 메타는 PC 편집 대상이 아니므로 값 그대로 보존한다 */
    if (raw.presentFields != null) {
      if (!Array.isArray(raw.presentFields) || raw.presentFields.some(v => typeof v !== 'string')) throw new Error('presentFields 형식이 올바르지 않아요.');
      data.presentFields = raw.presentFields.map(v => v.trim()).filter(Boolean);
    }
    /* v3.2.0: 개별 타임라인·문장 보관함·썰 등 기본 모델에 key 칸이 없는 종류의 영구 키도 그대로 보존 */
    if (typeof raw.key === 'string' && raw.key.trim()) data.key = raw.key.trim();
    if (typeof raw.appId === 'string' && raw.appId.trim()) data.appId = raw.appId.trim();
    if (raw.baseUpdatedAt != null && Number.isFinite(Number(raw.baseUpdatedAt))) data.baseUpdatedAt = Number(raw.baseUpdatedAt);
    if (typeof raw.baseHash === 'string' && raw.baseHash.trim()) data.baseHash = raw.baseHash.trim();
    if (raw._appPreserve != null) {
      if (typeof raw._appPreserve !== 'object' || Array.isArray(raw._appPreserve)) throw new Error('_appPreserve 형식이 올바르지 않아요.');
      data._appPreserve = JSON.parse(JSON.stringify(raw._appPreserve));
    }
    if ('statGraph' in data) {
      if (raw.statGraph == null) {
        data.statGraph = null;
      } else {
        const items = Array.isArray(raw.statGraph) ? raw.statGraph : (raw.statGraph && Array.isArray(raw.statGraph.items) ? raw.statGraph.items : null);
        if (!items || items.length < 1 || items.length > STAT_COUNT) throw new Error('능력치 그래프(statGraph)는 1~6개 항목이어야 해요.');
        data.statGraph = {
          items: items.map((st, i) => {
            if (!st || typeof st !== 'object') throw new Error('능력치 ' + (i + 1) + ' 항목 형식이 올바르지 않아요.');
            if (st.name != null && typeof st.name !== 'string') throw new Error('능력치 ' + (i + 1) + ' 이름 형식이 올바르지 않아요.');
            const name = String(st.name == null ? '' : st.name).trim().slice(0, 24) || ('능력치 ' + (i + 1));
            const rawVal = st.value;
            if (rawVal != null && typeof rawVal !== 'string' && typeof rawVal !== 'number') throw new Error('능력치 ' + (i + 1) + ' 수치 형식이 올바르지 않아요.');
            const txt = String(rawVal == null ? '' : rawVal).replace(/,/g, '').trim();
            const n = Number(txt);
            if (txt !== '' && !Number.isFinite(n)) throw new Error('능력치 ' + (i + 1) + ' 수치가 숫자가 아니에요.');
            if (!Number.isFinite(n) || n < 0 || n > STAT_MAX) throw new Error('능력치 ' + (i + 1) + ' 수치는 0~99999 사이여야 해요.');
            return { name, value: Math.round(n) };
          })
        };
      }
    }
    if ('specialGradeMap' in data) {
      if (raw.specialGradeMap == null) data.specialGradeMap = {};
      else {
        if (typeof raw.specialGradeMap !== 'object' || Array.isArray(raw.specialGradeMap)) throw new Error('특수 등급 매핑(specialGradeMap)은 객체여야 해요.');
        const out = {};
        Object.keys(raw.specialGradeMap).forEach(k => {
          const v = raw.specialGradeMap[k];
          if (v != null && typeof v !== 'string') throw new Error('특수 등급 매핑(specialGradeMap) 값은 문자열이어야 해요.');
          const kk = String(k).trim(), vv = String(v == null ? '' : v).trim();
          if (kk && vv) out[kk] = vv.slice(0, 200);
        });
        data.specialGradeMap = out;
      }
    }
    if ('linkedRanks' in data) {
      data.linkedRanks = raw.linkedRanks == null ? [] : normalizeLinkedRanksImport(raw.linkedRanks, '계급 연결(linkedRanks)');
    }
    if ('linkedCharNotes' in data) {
      // v3.0.5: 연동 캐릭터 짧은 설명(앱 linkedCharNotes와 같은 필드) — { 캐릭터 키: 설명 }
      if (raw.linkedCharNotes == null) data.linkedCharNotes = {};
      else {
        if (typeof raw.linkedCharNotes !== 'object' || Array.isArray(raw.linkedCharNotes)) throw new Error('연동 캐릭터 설명(linkedCharNotes)은 객체여야 해요.');
        const out = {};
        Object.keys(raw.linkedCharNotes).forEach(k => {
          const v = raw.linkedCharNotes[k];
          if (v != null && typeof v !== 'string') throw new Error('연동 캐릭터 설명(linkedCharNotes) 값은 문자열이어야 해요.');
          const kk = String(k).trim(), vv = String(v == null ? '' : v).trim();
          if (kk && vv) out[kk] = vv;
        });
        data.linkedCharNotes = out;
      }
    }
    if ('commonSkills' in data) {
      if (raw.commonSkills == null) {
        data.commonSkills = [];
      } else {
        if (!Array.isArray(raw.commonSkills)) throw new Error('공통 스킬(commonSkills)은 목록이어야 해요.');
        const seen = new Set();
        const list = [];
        raw.commonSkills.forEach((sk, i) => {
          let ref = '';
          if (typeof sk === 'string') ref = sk.trim();
          else if (sk && typeof sk === 'object') ref = String(sk.key || sk.id || '').trim();
          if (!ref) throw new Error('공통 스킬 ' + (i + 1) + '의 참조 키가 비어 있어요.');
          if (seen.has(ref)) throw new Error('공통 스킬에 같은 항목(' + ref + ')이 중복돼 있어요.');
          seen.add(ref);
          list.push(ref);
        });
        data.commonSkills = list;
      }
    }
    if ('individualSkills' in data) {
      if (raw.individualSkills == null) {
        data.individualSkills = [];
      } else {
        if (!Array.isArray(raw.individualSkills)) throw new Error('개별 스킬(individualSkills)은 목록이어야 해요.');
        data.individualSkills = raw.individualSkills.map((sk, i) => {
          if (!sk || typeof sk !== 'object') throw new Error('개별 스킬 ' + (i + 1) + ' 형식이 올바르지 않아요.');
          if (sk.name != null && typeof sk.name !== 'string') throw new Error('개별 스킬 ' + (i + 1) + ' 이름 형식이 올바르지 않아요.');
          const name = String(sk.name == null ? '' : sk.name).trim().slice(0, 80);
          if (!name) throw new Error('개별 스킬 ' + (i + 1) + ' 이름이 비어 있어요.');
          for (const f of ['skillKind', 'skillKindCustom', 'skillLevel', 'skillGrade', 'skillAttr', 'description']) {
            if (sk[f] != null && typeof sk[f] !== 'string') throw new Error('개별 스킬 ' + (i + 1) + ' ' + f + ' 형식이 올바르지 않아요.');
          }
          const kindRaw = String(sk.skillKind || '').trim();
          if (kindRaw && !SKILL_KINDS.includes(kindRaw)) throw new Error('개별 스킬 ' + (i + 1) + ' 세부 분류는 버프·스킬·기타 중 하나여야 해요.');
          const m = pcSkillMeta(sk);
          return { name, skillKind: m.skillKind, skillKindCustom: m.skillKindCustom, skillLevel: m.skillLevel, skillGrade: m.skillGrade, skillAttr: m.skillAttr, description: String(sk.description || '') };
        });
      }
    }
    if ('branchProfiles' in data) {
      if (raw.branchProfiles == null) {
        data.branchProfiles = [];
      } else {
        if (!Array.isArray(raw.branchProfiles)) throw new Error('분기별 프로필(branchProfiles)은 목록이어야 해요.');
        data.branchProfiles = raw.branchProfiles.map((bp, bi) => {
          if (!bp || typeof bp !== 'object') throw new Error('분기 ' + (bi + 1) + ' 형식이 올바르지 않아요.');
          for (const f of ['title', 'period', 'body', 'id']) {
            if (bp[f] != null && typeof bp[f] !== 'string') throw new Error('분기 ' + (bi + 1) + ' ' + f + ' 형식이 올바르지 않아요.');
          }
          const title = String(bp.title == null ? '' : bp.title).trim().slice(0, 80);
          const period = String(bp.period == null ? '' : bp.period).trim().slice(0, 80);
          const body = String(bp.body == null ? '' : bp.body);
          let statGraph = null;
          if (bp.statGraph != null) {
            const items = Array.isArray(bp.statGraph) ? bp.statGraph : (bp.statGraph && Array.isArray(bp.statGraph.items) ? bp.statGraph.items : null);
            if (!items || items.length < 1 || items.length > STAT_COUNT) throw new Error('분기 ' + (bi + 1) + ' 능력치 그래프(statGraph)는 1~6개 항목이어야 해요.');
            statGraph = {
              items: items.map((st, i) => {
                if (!st || typeof st !== 'object') throw new Error('분기 ' + (bi + 1) + ' 능력치 ' + (i + 1) + ' 항목 형식이 올바르지 않아요.');
                if (st.name != null && typeof st.name !== 'string') throw new Error('분기 ' + (bi + 1) + ' 능력치 ' + (i + 1) + ' 이름 형식이 올바르지 않아요.');
                const name = String(st.name == null ? '' : st.name).trim().slice(0, 24) || ('능력치 ' + (i + 1));
                const rawVal = st.value;
                if (rawVal != null && typeof rawVal !== 'string' && typeof rawVal !== 'number') throw new Error('분기 ' + (bi + 1) + ' 능력치 ' + (i + 1) + ' 수치 형식이 올바르지 않아요.');
                const txt = String(rawVal == null ? '' : rawVal).replace(/,/g, '').trim();
                const n = Number(txt);
                if (txt !== '' && !Number.isFinite(n)) throw new Error('분기 ' + (bi + 1) + ' 능력치 ' + (i + 1) + ' 수치가 숫자가 아니에요.');
                if (!Number.isFinite(n) || n < 0 || n > STAT_MAX) throw new Error('분기 ' + (bi + 1) + ' 능력치 ' + (i + 1) + ' 수치는 0~99999 사이여야 해요.');
                return { name, value: Math.round(n) };
              })
            };
          }
          let commonSkills = [];
          if (bp.commonSkills != null) {
            if (!Array.isArray(bp.commonSkills)) throw new Error('분기 ' + (bi + 1) + ' 공통 스킬(commonSkills)은 목록이어야 해요.');
            const seen = new Set();
            bp.commonSkills.forEach((sk, i) => {
              let ref = '';
              if (typeof sk === 'string') ref = sk.trim();
              else if (sk && typeof sk === 'object') ref = String(sk.key || sk.id || '').trim();
              if (!ref) throw new Error('분기 ' + (bi + 1) + ' 공통 스킬 ' + (i + 1) + '의 참조 키가 비어 있어요.');
              if (seen.has(ref)) throw new Error('분기 ' + (bi + 1) + ' 공통 스킬에 같은 항목(' + ref + ')이 중복돼 있어요.');
              seen.add(ref);
              commonSkills.push(ref);
            });
          }
          let individualSkills = [];
          if (bp.individualSkills != null) {
            if (!Array.isArray(bp.individualSkills)) throw new Error('분기 ' + (bi + 1) + ' 개별 스킬(individualSkills)은 목록이어야 해요.');
            individualSkills = bp.individualSkills.map((sk, i) => {
              if (!sk || typeof sk !== 'object') throw new Error('분기 ' + (bi + 1) + ' 개별 스킬 ' + (i + 1) + ' 형식이 올바르지 않아요.');
              if (sk.name != null && typeof sk.name !== 'string') throw new Error('분기 ' + (bi + 1) + ' 개별 스킬 ' + (i + 1) + ' 이름 형식이 올바르지 않아요.');
              const name = String(sk.name == null ? '' : sk.name).trim().slice(0, 80);
              if (!name) throw new Error('분기 ' + (bi + 1) + ' 개별 스킬 ' + (i + 1) + ' 이름이 비어 있어요.');
              for (const f of ['skillKind', 'skillKindCustom', 'skillLevel', 'skillGrade', 'skillAttr', 'description']) {
                if (sk[f] != null && typeof sk[f] !== 'string') throw new Error('분기 ' + (bi + 1) + ' 개별 스킬 ' + (i + 1) + ' ' + f + ' 형식이 올바르지 않아요.');
              }
              const kindRaw = String(sk.skillKind || '').trim();
              if (kindRaw && !SKILL_KINDS.includes(kindRaw)) throw new Error('분기 ' + (bi + 1) + ' 개별 스킬 ' + (i + 1) + ' 세부 분류는 버프·스킬·기타 중 하나여야 해요.');
              const m = pcSkillMeta(sk);
              return { name, skillKind: m.skillKind, skillKindCustom: m.skillKindCustom, skillLevel: m.skillLevel, skillGrade: m.skillGrade, skillAttr: m.skillAttr, description: String(sk.description || '') };
            });
          }
          let linkedRanks = [];
          if (bp.linkedRanks != null) linkedRanks = normalizeLinkedRanksImport(bp.linkedRanks, '분기 ' + (bi + 1) + ' 계급 연결(linkedRanks)');
          const id = String(bp.id == null ? '' : bp.id).trim() || makeUid();
          const branchOut = { id, title, period, statGraph, commonSkills, individualSkills, ...(linkedRanks.length ? { linkedRanks } : {}), body };
          /* v3.2.0: 분기별 프로필의 앱 전용 필드(_extra: HTML 본문 등)를 그대로 보존 */
          if (bp._extra != null && typeof bp._extra === 'object' && !Array.isArray(bp._extra)) branchOut._extra = JSON.parse(JSON.stringify(bp._extra));
          return branchOut;
        });
      }
    }
    if (data.kind === 'settings') {
      if (data.type === '스킬') Object.assign(data, pcSkillMeta(data));
      else { data.skillKind = ''; data.skillKindCustom = ''; data.skillLevel = ''; data.skillGrade = ''; data.skillAttr = ''; }
      data.era = String(data.era == null ? '' : data.era).trim().slice(0, 80);
      if (raw.lawArticles == null) data.lawArticles = [];
      else {
        if (!Array.isArray(raw.lawArticles)) throw new Error('법칙 조항(lawArticles)은 목록이어야 해요.');
        data.lawArticles = raw.lawArticles.map((a, i) => {
          if (!a || typeof a !== 'object') throw new Error('법칙 조항 ' + (i + 1) + ' 형식이 올바르지 않아요.');
          for (const f of ['title', 'detail']) if (a[f] != null && typeof a[f] !== 'string') throw new Error('법칙 조항 ' + (i + 1) + ' ' + f + ' 형식이 올바르지 않아요.');
          return { title: String(a.title == null ? '' : a.title).trim().slice(0, 120), detail: String(a.detail == null ? '' : a.detail) };
        }).filter(a => a.title || a.detail.trim());
      }
      if (raw.specialGrades == null) data.specialGrades = [];
      else {
        if (!Array.isArray(raw.specialGrades)) throw new Error('특수 등급(specialGrades)은 목록이어야 해요.');
        data.specialGrades = raw.specialGrades.map((g, i) => {
          if (!g || typeof g !== 'object') throw new Error('특수 등급 ' + (i + 1) + ' 형식이 올바르지 않아요.');
          for (const f of ['grade', 'label', 'detail']) if (g[f] != null && typeof g[f] !== 'string') throw new Error('특수 등급 ' + (i + 1) + ' ' + f + ' 형식이 올바르지 않아요.');
          return { grade: String(g.grade == null ? '' : g.grade).trim().slice(0, 60), label: String(g.label == null ? '' : g.label).trim().slice(0, 120), detail: String(g.detail == null ? '' : g.detail) };
        }).filter(g => g.grade || g.label || g.detail.trim());
      }
      if (raw.baseStats == null) data.baseStats = null;
      else {
        const items = Array.isArray(raw.baseStats) ? raw.baseStats : (raw.baseStats && Array.isArray(raw.baseStats.items) ? raw.baseStats.items : null);
        if (!items || items.length < 1 || items.length > STAT_COUNT) throw new Error('직업 기본 스탯(baseStats)은 1~6개 항목이어야 해요.');
        data.baseStats = { items: items.map((st, i) => {
          if (!st || typeof st !== 'object') throw new Error('기본 스탯 ' + (i + 1) + ' 항목 형식이 올바르지 않아요.');
          if (st.name != null && typeof st.name !== 'string') throw new Error('기본 스탯 ' + (i + 1) + ' 이름 형식이 올바르지 않아요.');
          const name = String(st.name == null ? '' : st.name).trim().slice(0, 24) || ('능력치 ' + (i + 1));
          const rawVal = st.value;
          if (rawVal != null && typeof rawVal !== 'string' && typeof rawVal !== 'number') throw new Error('기본 스탯 ' + (i + 1) + ' 수치 형식이 올바르지 않아요.');
          const txt = String(rawVal == null ? '' : rawVal).replace(/,/g, '').trim();
          const n = Number(txt);
          if (txt !== '' && !Number.isFinite(n)) throw new Error('기본 스탯 ' + (i + 1) + ' 수치가 숫자가 아니에요.');
          if (!Number.isFinite(n) || n < 0 || n > STAT_MAX) throw new Error('기본 스탯 ' + (i + 1) + ' 수치는 0~99999 사이여야 해요.');
          return { name, value: Math.round(n) };
        }) };
      }
      data.rankName = String(data.rankName == null ? '' : data.rankName).trim().slice(0, 40);
      if (raw.rankTiers == null) data.rankTiers = [];
      else {
        if (!Array.isArray(raw.rankTiers)) throw new Error('계급 등급(rankTiers)은 목록이어야 해요.');
        const seenTierIds = new Set();
        data.rankTiers = raw.rankTiers.map((t, i) => {
          if (!t || typeof t !== 'object') throw new Error('계급 등급 ' + (i + 1) + ' 형식이 올바르지 않아요.');
          for (const f of ['id', 'name', 'desc']) if (t[f] != null && typeof t[f] !== 'string') throw new Error('계급 등급 ' + (i + 1) + ' ' + f + ' 형식이 올바르지 않아요.');
          const name = String(t.name == null ? '' : t.name).trim().slice(0, 60);
          const desc = String(t.desc == null ? '' : t.desc).slice(0, 300);
          let id = String(t.id == null ? '' : t.id).trim().slice(0, 80) || ('rt_' + (i + 1));
          while (seenTierIds.has(id)) id = id + '_' + (data.rankTiers.length + 1);
          seenTierIds.add(id);
          return { id, name, desc };
        }).filter(t => t.name || t.desc.trim());
      }
    }
    if (data.kind === 'foreshadows') {
      if (!FORESHADOW_STATUSES.some(o => o.value === data.status)) data.status = 'open';
      if (!FORESHADOW_IMPORTANCES.some(o => o.value === data.importance)) data.importance = 'normal';
    }
    if (data.kind === 'sentenceVault') {
      if (!SENTENCE_CATEGORIES.some(o => o.value === data.category)) data.category = 'dialogue';
    }
    if ('relatedCharacters' in data) {
      if (raw.relatedCharacters == null) {
        data.relatedCharacters = [];
      } else {
        if (!Array.isArray(raw.relatedCharacters)) throw new Error('관련 인물(relatedCharacters)은 목록이어야 해요.');
        const seen = new Set();
        data.relatedCharacters = raw.relatedCharacters.map((r, i) => {
          if (!r || typeof r !== 'object') throw new Error('관련 인물 ' + (i + 1) + ' 형식이 올바르지 않아요.');
          if (r.note != null && typeof r.note !== 'string') throw new Error('관련 인물 ' + (i + 1) + ' 설명 형식이 올바르지 않아요.');
          const ck = String(r.characterKey || r.character || '').trim();
          if (!ck) throw new Error('관련 인물 ' + (i + 1) + '의 캐릭터(characterKey)가 비어 있어요.');
          if (seen.has(ck)) throw new Error('관련 인물에 같은 캐릭터(' + ck + ')가 중복돼 있어요.');
          seen.add(ck);
          return { characterKey: ck, note: String(r.note || '').trim() };
        });
      }
    }
    if ('subEvents' in data) {
      if (raw.subEvents == null) {
        data.subEvents = [];
      } else {
        if (!Array.isArray(raw.subEvents)) throw new Error('세부 사건(subEvents)은 목록이어야 해요.');
        data.subEvents = raw.subEvents.map((s, i) => {
          if (!s || typeof s !== 'object') throw new Error('세부 사건 ' + (i + 1) + ' 형식이 올바르지 않아요.');
          if (s.title != null && typeof s.title !== 'string') throw new Error('세부 사건 ' + (i + 1) + ' 제목 형식이 올바르지 않아요.');
          if (s.body != null && typeof s.body !== 'string') throw new Error('세부 사건 ' + (i + 1) + ' 본문 형식이 올바르지 않아요.');
          const title = String(s.title == null ? '' : s.title).trim();
          if (!title) throw new Error('세부 사건 ' + (i + 1) + ' 제목이 비어 있어요.');
          return { title, body: String(s.body == null ? '' : s.body) };
        });
      }
    }
    if ('rankCharacterKeys' in data) {
      if (raw.rankCharacterKeys == null) {
        data.rankCharacterKeys = [];
      } else {
        if (!Array.isArray(raw.rankCharacterKeys)) throw new Error('계급별 캐릭터(rankCharacterKeys)는 목록이어야 해요.');
        data.rankCharacterKeys = raw.rankCharacterKeys.map((list, i) => {
          if (list == null) return [];
          if (!Array.isArray(list) || list.some(k => typeof k !== 'string')) throw new Error('계급 ' + (i + 1) + ' 캐릭터 목록은 문자열 목록이어야 해요.');
          return list.map(k => k.trim()).filter(Boolean);
        });
      }
    }
    if ('relationCharts' in data) {
      /* v3.1.15: 조직도 내부 관계도 — 앱 322 relationCharts 규격 그대로 보존 */
      if (raw.relationCharts == null) data.relationCharts = [];
      else {
        if (!Array.isArray(raw.relationCharts)) throw new Error('내부 관계도(relationCharts)는 목록이어야 해요.');
        data.relationCharts = raw.relationCharts.map((rc, ci) => {
          if (!rc || typeof rc !== 'object') throw new Error('내부 관계도 ' + (ci + 1) + ' 형식이 올바르지 않아요.');
          const seen = new Set();
          const members = [];
          (Array.isArray(rc.members) ? rc.members : []).forEach((m, mi) => {
            let outM;
            if (typeof m === 'string') outM = { id: 'rcm_' + ci + '_' + mi, name: m.trim() };
            else if (m && typeof m === 'object') {
              outM = { id: String(m.id || ('rcm_' + ci + '_' + mi)).trim() || ('rcm_' + ci + '_' + mi), name: String(m.name == null ? '' : m.name).trim() };
              if (m.charId != null && String(m.charId).trim()) outM.charId = String(m.charId).trim();
              if (m.characterKey != null && String(m.characterKey).trim()) outM.characterKey = String(m.characterKey).trim();
            } else return;
            if (!outM.name && !outM.charId && !outM.characterKey) return;
            if (seen.has(outM.id)) outM.id = outM.id + '_' + members.length;
            seen.add(outM.id);
            if (members.length < 14) members.push(outM);
          });
          const mids = new Set(members.map(m => m.id));
          const seenA = new Set();
          const arrows = [];
          (Array.isArray(rc.arrows) ? rc.arrows : []).forEach((a, ai) => {
            if (!a || typeof a !== 'object') return;
            const from = String(a.from || '').trim(), to = String(a.to || '').trim();
            if (!mids.has(from) || !mids.has(to) || from === to) return;
            let id = String(a.id || ('rca_' + ci + '_' + ai)).trim() || ('rca_' + ci + '_' + ai);
            if (seenA.has(id)) id = id + '_' + arrows.length;
            seenA.add(id);
            arrows.push({ id, from, to, style: a.style === 'dashed' ? 'dashed' : 'solid', dir: (a.dir === 'backward' || a.dir === 'both') ? a.dir : 'forward', color: ['red', 'blue', 'green'].includes(a.color) ? a.color : 'red', label: String(a.label == null ? '' : a.label).trim().slice(0, 60) });
          });
          return { id: String(rc.id || ('rcc_' + ci)).trim() || ('rcc_' + ci), title: String(rc.title == null ? '' : rc.title).trim().slice(0, 80) || ('관계도 ' + (ci + 1)), members, arrows };
        });
      }
    }
    if (COMMON_STATUS_KINDS.has(data.kind)) data.status = commonStatus(data.kind,data.status);
    if ('key' in data) data.key = data.key.trim();
    /* v3.1.7: 캐릭터 관계 항목은 기본 필드에 key가 없으므로 연결 ID를 직접 보존한다 */
    if (data.kind === 'characterRelations' && raw.key != null) {
      if (typeof raw.key !== 'string') throw new Error('연결 ID(key) 형식이 올바르지 않아요.');
      const ck = raw.key.trim();
      if (ck) data.key = ck;
    }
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
    let ignoredPcOnly = 0;
    for (const raw of list) {
      /* v4.0.0 (Section 8): 오타 교정 사전(proofreader)은 Android 내부 데이터다. PC는 편집·보관하지 않으므로
         과거 ZIP에 이 항목이 들어 있어도 전체 가져오기를 실패시키지 않고 조용히 건너뛴다. */
      if (raw && typeof raw === 'object' && raw.kind === 'proofreader') {
        ignoredPcOnly++;
        continue;
      }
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
    return {staged, skipped, ignoredPcOnly};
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
      writeSourceMeta(parsed);
      const {staged, skipped, ignoredPcOnly} = planImport(parsed);
      /* v4.7.1: 직접 입력해 칩으로 저장해 둔 스킬 속성 목록을 가져온다 */
      try {
        const attrs = [];
        if (parsed && Array.isArray(parsed.skillAttrCustom)) attrs.push(...parsed.skillAttrCustom);
        for (const raw of (parsed && Array.isArray(parsed.items) ? parsed.items : [])) {
          if (!raw || typeof raw !== 'object') continue;
          if (raw.kind === 'settings' && raw.type === '스킬') attrs.push(raw.skillAttr);
          else if (raw.kind === 'characters') {
            const lists = [];
            if (Array.isArray(raw.individualSkills)) lists.push(...raw.individualSkills);
            if (Array.isArray(raw.branchProfiles)) raw.branchProfiles.forEach(bp => { if (bp && Array.isArray(bp.individualSkills)) lists.push(...bp.individualSkills); });
            lists.forEach(sk => { if (sk && typeof sk === 'object') attrs.push(sk.skillAttr); });
          }
        }
        pcMergeSkillAttrCustom(attrs);
        pcCollectExistingSkillAttrs();
      } catch (_) { }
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
      showToast(`${staged.length}개 추가 · 동일 항목 ${skipped}개 제외` + (ignoredPcOnly ? ` · PC 미지원 ${ignoredPcOnly}개 건너뜀` : ''));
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

  try { loadItems(); pcCollectExistingSkillAttrs(); } catch (err) {
    console.error('창작소 저장소 초기화 실패', err);
    showToast('브라우저 저장소에 접근할 수 없어요. 일반 창에서 다시 열어 주세요.');
  }
  if (items[0]) editingUid = items[0].uid;
  renderAll();
})();
