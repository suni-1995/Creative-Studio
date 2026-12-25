// ===== v2.8.0: 프로젝트 내 전체 검색 (작업 공간 통합 검색) =====
// - 작업 공간 탭의 '빠른 메모' 카드 바로 아래 · '문서 작업' 카드 바로 위에 한 줄 검색란(.projSearchBar)을 배치한다.
// - 검색 범위: 지금 프로젝트(currentProjectId) 소속 항목만 검색(다른 프로젝트 항목 · db.trash 항목은 절대 제외)
//   설정 · 캐릭터 · 장문(stories) · 썰(socialPosts) · 문장 보관함(sentenceVault) · 연재본(serials) ·
//   떡밥 노트(foreshadows) · 관계/조직도(relations) · 타임라인(timeline) · 개별 타임라인(characterTimelines) ·
//   빠른 메모(quickMemos) · 이미지(images) · 동영상(videos) · 소스파일(sources)
// - 검색어는 대소문자 무시 · 앞뒤 공백 무시 · 공백으로 나눈 여러 단어는 모두 포함(AND)해야 매칭
// - 결과: '검색 결과 · N개' 요약 + 분류별 그룹(아이콘 · 분류명 · N개 · 대표 제목 + ›) → 탭해서 그 분류 전체 펼침
//   결과가 10건 이하면 처음부터 펼쳐 보여 준다. 항목은 제목 + 검색어 문맥 한 줄 스니펫(하이라이트) + ›
// - 항목 탭 → 기존 상세 함수(viewDoc / viewSerial / svOpenDetail / sfOpenNoteDetail / ctViewEntry /
//   editQuickMemo / viewVideo / editSnsPost …)로 열기. 상세 창을 닫아도 검색어·결과는 그대로 유지된다.
// - 프로젝트를 바꾸거나 프로젝트를 닫으면 검색어·결과·펼침 상태를 초기화한다.
(function(){
  'use strict';
  if (window.csProjectGlobalSearch) return;

  const ROOT_ID = 'projectGlobalSearch';
  const INPUT_ID = 'pgsInput';
  const CLEAR_ID = 'pgsClear';
  const RESULTS_ID = 'pgsResults';
  const AUTO_EXPAND_LIMIT = 10;
  const CREATIVE_TYPES = ['advanced', 'general', 'short', 'fanwork', 'long'];

  const state = {
    projectId: '',
    query: '',
    tokens: [],
    groups: [],
    total: 0,
    expanded: new Set()
  };

  /* ------------------------------------------------------------------ *
   *  공통 유틸
   * ------------------------------------------------------------------ */
  function str(v){ return v == null ? '' : String(v); }
  function escHtml(v){
    if (typeof window.esc === 'function') { try { return window.esc(v == null ? '' : v); } catch (_) { } }
    return str(v).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
  function dbArr(name){
    try { return Array.isArray(db[name]) ? db[name] : []; } catch (_) { return []; }
  }
  function pidOf(x){
    if (!x || typeof x !== 'object') return '';
    return str(x.project != null ? x.project : x.projectId);
  }
  function inProject(x, pid){ return !!x && !!pid && pidOf(x) === pid; }
  function tagText(v){
    if (Array.isArray(v)) return v.map(z => str(z).trim()).filter(Boolean).join(' ');
    return str(v);
  }
  function commentText(list){
    if (!Array.isArray(list)) return '';
    return list.map(c => c && c.text).filter(Boolean).join(' ');
  }
  function stripHtml(html){
    return str(html)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(p|div|li|h[1-6]|blockquote|tr|td|th)>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&amp;/gi, '&')
      .replace(/\s+/g, ' ').trim();
  }
  function collapse(v){ return str(v).replace(/\s+/g, ' ').trim(); }
  function clipChars(text, max){
    const chars = Array.from(str(text));
    if (chars.length <= max) return chars.join('');
    return chars.slice(0, max).join('') + '…';
  }
  function cleanTitle(v, fallback){ const t = collapse(v); return t || fallback || '제목 없음'; }
  function findBy(list, id){ return (list || []).find(x => x && x.id === id) || null; }
  function charName(id){ const c = findBy(dbArr('characters'), id); return c ? str(c.name) : ''; }
  function socialScope(post){
    try { if (typeof studioSocialScope === 'function') return studioSocialScope(post); } catch (_) { }
    return post && post.scope === 'sns' ? 'sns' : 'sseol';
  }

  /* ------------------------------------------------------------------ *
   *  분류별 검색 항목 만들기 (지금 프로젝트 소속만 · 휴지통 제외)
   * ------------------------------------------------------------------ */
  const CAT_LABEL = { dialogue: '대사', description: '묘사', monologue: '독백', deleted: '삭제 원고' };
  const FS_STATUS = { open: '미회수', progress: '진행중', resolved: '회수완료', dropped: '폐기' };
  const FS_IMPORTANCE = { high: '높음', normal: '보통', low: '낮음' };

  function settingExtraSearchText(x){
    // v3.0.1: 신규 4종 전용 필드 (시대 · 법칙 조항 · 특수 등급 · 직업 기본 스탯)
    const parts = [];
    if (!x || typeof x !== 'object') return '';
    if (x.era) parts.push(x.era);
    if (Array.isArray(x.lawArticles)) x.lawArticles.forEach(a => { if (a && typeof a === 'object') { parts.push(a.title, a.detail); } });
    if (Array.isArray(x.specialGrades)) x.specialGrades.forEach(g => { if (g && typeof g === 'object') { parts.push(g.grade, g.label, g.detail); } });
    if (x.baseStats) {
      const raw = Array.isArray(x.baseStats) ? x.baseStats : (Array.isArray(x.baseStats.items) ? x.baseStats.items : []);
      raw.forEach(it => { if (it && typeof it === 'object') parts.push(it.name); });
    }
    return parts.map(v => str(v)).filter(Boolean).join(' ');
  }
  function buildSettings(pid){
    return dbArr('settings').filter(x => inProject(x, pid)).map(x => ({
      kind: 'settings', id: x.id, title: cleanTitle(x.title, '제목 없는 설정'), updated: x.updated || x.created || 0,
      typeBadge: str(x.type) || '기타',
      fields: [x.type, x.group, x.status, tagText(x.tags), x.body, stripHtml(x.bodyHtml), commentText(x.comments), settingExtraSearchText(x)]
    }));
  }

  function buildCharacters(pid){
    const relations = dbArr('relations');
    const charRels = dbArr('characterRelations').filter(r => inProject(r, pid));
    const charById = new Map(dbArr('characters').map(c => [c.id, c]));
    const settingById = new Map(dbArr('settings').map(s => [s.id, s]));
    return dbArr('characters').filter(x => inProject(x, pid)).map(x => {
      const relTexts = [];
      for (const rid of (Array.isArray(x.relationIds) ? x.relationIds : [])) {
        const r = findBy(relations, rid);
        if (r) relTexts.push(r.title, x.relationRanks && x.relationRanks[rid], x.relationNotes && x.relationNotes[rid]);
      }
      for (const r of charRels) {
        if (!r || (r.a !== x.id && r.b !== x.id)) continue;
        const other = charById.get(r.a === x.id ? r.b : r.a);
        relTexts.push(other && other.name, r.label, r.note);
      }
      const skillTexts = [];
      for (const item of (Array.isArray(x.commonSkills) ? x.commonSkills : [])) {
        const ref = typeof item === 'string' ? item : (item && (item.id || item.settingId || item.key));
        const s = ref ? settingById.get(ref) : null;
        if (s) skillTexts.push(s.title, s.body);
      }
      for (const s of (Array.isArray(x.individualSkills) ? x.individualSkills : [])) {
        if (!s) continue;
        skillTexts.push(s.name, s.skillKind, s.skillKindCustom, s.skillLevel, s.skillGrade, s.description);
      }
      const statTexts = [];
      if (x.statGraph) for (const it of (Array.isArray(x.statGraph) ? x.statGraph : (x.statGraph.items || []))) if (it) statTexts.push(it.name);
      const branchTexts = [];
      for (const bp of (Array.isArray(x.branchProfiles) ? x.branchProfiles : [])) {
        if (!bp) continue;
        branchTexts.push(bp.title, bp.period, bp.body, stripHtml(bp.bodyHtml));
        for (const s of (Array.isArray(bp.individualSkills) ? bp.individualSkills : [])) if (s) branchTexts.push(s.name, s.skillLevel, s.skillGrade, s.description);
        if (bp.statGraph) for (const it of (Array.isArray(bp.statGraph) ? bp.statGraph : (bp.statGraph.items || []))) if (it) branchTexts.push(it.name);
      }
      const race = findBy(dbArr('settings'), x.raceId);
      const region = findBy(dbArr('settings'), x.regionId);
      const classDoc = findBy(dbArr('settings'), x.classificationId);
      const jobTexts = (Array.isArray(x.jobIds) ? x.jobIds : []).map(id => findBy(dbArr('settings'), id)).filter(Boolean).map(d => d.title);
      const specialTexts = (Array.isArray(x.specialIds) ? x.specialIds : []).map(id => findBy(dbArr('settings'), id)).filter(Boolean).map(d => d.title);
      return {
        kind: 'characters', id: x.id, title: cleanTitle(x.name, '이름 없음'), updated: x.updated || x.created || 0,
        fields: [x.alias, x.age, x.role, x.group, x.status, tagText(x.tags), x.body, stripHtml(x.bodyHtml),
          race && race.title, region && region.title, classDoc && classDoc.title,
          ...jobTexts, ...specialTexts,
          ...relTexts, ...skillTexts, ...statTexts, ...branchTexts, commentText(x.comments)]
      };
    });
  }

  function buildStories(pid){
    const folders = dbArr('storyFolders');
    return dbArr('stories').filter(x => inProject(x, pid)).map(x => {
      const folder = findBy(folders, x.folderId);
      return {
        kind: 'stories', id: x.id, title: cleanTitle(x.title, '제목 없는 장문'), updated: x.updated || x.created || 0,
        fields: [x.status, tagText(x.tags), folder && folder.name, x.body, stripHtml(x.bodyHtml), commentText(x.comments)]
      };
    });
  }

  function buildSseol(pid){
    const threads = dbArr('socialThreads');
    return dbArr('socialPosts').filter(p => inProject(p, pid) && socialScope(p) === 'sseol').map(p => {
      const thread = findBy(threads, p.threadId);
      const text = collapse(p.text);
      return {
        kind: 'socialPosts', id: p.id, title: clipChars(text, 44) || cleanTitle(thread && thread.name, '썰 기록'),
        updated: p.updated || p.created || 0,
        fields: [thread && thread.name, p.text]
      };
    });
  }

  function buildSentenceVault(pid){
    const stories = dbArr('stories');
    return dbArr('sentenceVault').filter(x => inProject(x, pid)).map(x => {
      const cat = CAT_LABEL[x.category] || '문장';
      const text = collapse(x.text);
      const story = findBy(stories, x.sourceStoryId);
      return {
        kind: 'sentenceVault', id: x.id,
        title: clipChars(text, 44) || cleanTitle(x.label, cat + ' 문장'),
        updated: x.updatedAt || x.updated || x.createdAt || x.created || 0,
        fields: [x.label, x.memo, tagText(x.tags), cat, story && story.title, x.sourceExcerpt,
          ...(Array.isArray(x.characterIds) ? x.characterIds.map(charName) : []), x.text]
      };
    });
  }

  function buildSerials(pid){
    const folders = dbArr('serialFolders');
    return dbArr('serials').filter(x => inProject(x, pid)).map(x => {
      const disp = [str(x.episode).trim(), str(x.title).trim()].filter(Boolean).join(' · ') || '제목 없는 화';
      const folder = findBy(folders, x.folderId);
      return {
        kind: 'serials', id: x.id, title: disp, updated: x.updated || x.created || 0,
        fields: [x.episode, x.status, tagText(x.tags), x.body, stripHtml(x.bodyHtml), commentText(x.comments), folder && folder.name]
      };
    });
  }

  function buildForeshadows(pid){
    const serials = dbArr('serials');
    const serialLabel = id => {
      const s = findBy(serials, id);
      return s ? [str(s.episode).trim(), str(s.title).trim()].filter(Boolean).join(' ') : '';
    };
    return dbArr('foreshadows').filter(x => inProject(x, pid)).map(x => ({
      kind: 'foreshadows', id: x.id, title: cleanTitle(x.title, '떡밥 노트'), updated: x.updated || x.created || 0,
      fields: [x.content, FS_STATUS[x.status], x.folder, x.importance, FS_IMPORTANCE[x.importance], tagText(x.tags), x.memo,
        ...(Array.isArray(x.plantedSerialIds) ? x.plantedSerialIds.map(serialLabel) : []),
        ...(Array.isArray(x.resolvedSerialIds) ? x.resolvedSerialIds.map(serialLabel) : []),
        ...(Array.isArray(x.relatedCharacterIds) ? x.relatedCharacterIds.map(charName) : [])]
    }));
  }

  function buildRelations(pid){
    const charById = new Map(dbArr('characters').map(c => [c.id, c]));
    return dbArr('relations').filter(x => inProject(x, pid)).map(x => {
      const linkedChars = [];
      for (const ids of (Array.isArray(x.rankCharacterIds) ? x.rankCharacterIds : [])) {
        for (const id of (Array.isArray(ids) ? ids : [])) { const c = charById.get(id); if (c) linkedChars.push(c.name); }
      }
      return {
        kind: 'relations', id: x.id, title: cleanTitle(x.title, '제목 없는 관계도'), updated: x.updated || x.created || 0,
        fields: [x.kind, x.members, x.people, ...(Array.isArray(x.ranks) ? x.ranks : []), ...(Array.isArray(x.rankNotes) ? x.rankNotes : []),
          x.body, stripHtml(x.bodyHtml), tagText(x.tags), commentText(x.comments), ...linkedChars]
      };
    });
  }

  function buildTimeline(pid){
    const project = (dbArr('projects')).find(p => p && p.id === pid) || {};
    const cats = Array.isArray(project.timelineCategories) ? project.timelineCategories : [];
    const catName = id => { const c = findBy(cats, id); return c ? c.name : ''; };
    const charById = new Map(dbArr('characters').map(c => [c.id, c]));
    return dbArr('timeline').filter(x => inProject(x, pid)).map(x => {
      const sub = [];
      for (const s of (Array.isArray(x.subEvents) ? x.subEvents : [])) if (s) sub.push(s.title, s.body, commentText(s.comments));
      const rel = [];
      for (const r of (Array.isArray(x.relatedCharacters) ? x.relatedCharacters : [])) {
        if (!r) continue;
        rel.push(r.note, charById.get(r.characterId) && charById.get(r.characterId).name);
      }
      return {
        kind: 'timeline', id: x.id, title: cleanTitle(x.title, '제목 없는 사건'), updated: x.updated || x.created || 0,
        fields: [x.dateLabel, x.status, tagText(x.tags), x.body, stripHtml(x.bodyHtml), commentText(x.comments), catName(x.categoryId), ...sub, ...rel]
      };
    });
  }

  function buildCharacterTimelines(pid){
    const charById = new Map(dbArr('characters').map(c => [c.id, c]));
    const events = dbArr('timeline');
    return dbArr('characterTimelines').filter(x => inProject(x, pid)).map(x => {
      const c = charById.get(x.characterId);
      const ev = x.relatedEventId ? findBy(events, x.relatedEventId) : null;
      const sub = [];
      for (const s of (Array.isArray(x.subEvents) ? x.subEvents : [])) if (s) sub.push(s.title, s.body, commentText(s.comments));
      return {
        kind: 'characterTimelines', id: x.id, title: cleanTitle(x.title, '제목 없음'), updated: x.updated || x.created || 0,
        fields: [x.dateLabel, x.status, tagText(x.tags), x.body, stripHtml(x.bodyHtml), c && c.name, ev && ev.title, ...sub]
      };
    });
  }

  function buildQuickMemos(pid){
    return dbArr('quickMemos').filter(x => inProject(x, pid)).map(x => ({
      kind: 'quickMemos', id: x.id, title: cleanTitle(x.title, clipChars(collapse(x.text), 44) || '빠른 메모'),
      updated: x.updated || x.created || 0,
      fields: [x.text, tagText(x.tags)]
    }));
  }

  function buildImages(pid){
    return dbArr('images').filter(x => inProject(x, pid)).map(x => ({
      kind: 'images', id: x.id, title: cleanTitle(x.title, '이미지'), updated: x.updated || x.created || 0,
      fields: [tagText(x.tags), x.note, x.fileName]
    }));
  }

  function buildVideos(pid){
    return dbArr('videos').filter(x => inProject(x, pid)).map(x => ({
      kind: 'videos', id: x.id, title: cleanTitle(x.title, '동영상'), updated: x.updated || x.created || 0,
      fields: [tagText(x.tags), x.note, x.fileName]
    }));
  }

  function buildSources(pid){
    return dbArr('sources').filter(x => inProject(x, pid)).map(x => ({
      kind: 'sources', id: x.id, title: cleanTitle(x.title, x.fileName || '소스파일'), updated: x.updated || x.created || 0,
      fields: [tagText(x.tags), x.note, x.fileName, x.fileType]
    }));
  }

  const CATEGORIES = [
    { key: 'settings', label: '설정', icon: 'settings', build: buildSettings },
    { key: 'characters', label: '캐릭터', icon: 'characters', build: buildCharacters },
    { key: 'stories', label: '장문', icon: 'stories', build: buildStories },
    { key: 'sseol', label: '썰', icon: 'sseol', build: buildSseol },
    { key: 'serials', label: '연재본', icon: 'serials', build: buildSerials },
    { key: 'sentenceVault', label: '문장 보관함', icon: 'sentenceVault', build: buildSentenceVault },
    { key: 'foreshadows', label: '떡밥 노트', icon: 'foreshadows', build: buildForeshadows },
    { key: 'relations', label: '관계도', icon: 'relations', build: buildRelations },
    { key: 'timeline', label: '타임라인', icon: 'timeline', build: buildTimeline },
    { key: 'characterTimelines', label: '개별 타임라인', icon: 'characterTimelines', build: buildCharacterTimelines },
    { key: 'quickMemos', label: '빠른 메모', icon: 'quickMemos', build: buildQuickMemos },
    { key: 'images', label: '이미지', icon: 'images', build: buildImages },
    { key: 'videos', label: '동영상', icon: 'videos', build: buildVideos },
    { key: 'sources', label: '소스파일', icon: 'sources', build: buildSources }
  ];

  /* ------------------------------------------------------------------ *
   *  아이콘 (외부 이미지 없이 인라인 SVG 선 아이콘 · currentColor)
   * ------------------------------------------------------------------ */
  const ICON_PATHS = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    settings: '<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 8.5h8M8 12.5h8M8 16.5h5"/>',
    characters: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3-6 7-6s7 2.4 7 6"/>',
    stories: '<path d="M4 20l4.2-1 10-10-3.2-3.2L5 15.8z"/><path d="M13.4 6.6l3.2 3.2"/>',
    sseol: '<path d="M5 19c2.2-6.4 6.4-10.4 14-12-1 8-5 12-11.4 13L5 20z"/><path d="M5 19l5.5-5.5"/>',
    sentenceVault: '<path d="M6.5 6.5h4.2v4.8c0 2.2-1.2 3.6-3.4 4.7"/><path d="M14 6.5h4.2v4.8c0 2.2-1.2 3.6-3.4 4.7"/>',
    serials: '<path d="M4 5.5c2.8-1 5.3-1 8 1 2.7-2 5.2-2 8-1v13c-2.8-1-5.3-1-8 1-2.7-2-5.2-2-8-1z"/><path d="M12 6.5v13"/>',
    foreshadows: '<path d="M6.5 4h11v16l-5.5-3.6L6.5 20z"/>',
    relations: '<circle cx="12" cy="5.2" r="2.2"/><circle cx="5.2" cy="18.8" r="2.2"/><circle cx="18.8" cy="18.8" r="2.2"/><path d="M12 7.4V12M12 12l-5.4 4.9M12 12l5.4 4.9"/>',
    timeline: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.6V12l3 1.9"/>',
    characterTimelines: '<circle cx="10.2" cy="10.2" r="6.2"/><path d="M10.2 7.2v3l2.2 1.4"/><path d="M15 15l4.5 4.5"/>',
    quickMemos: '<path d="M6 3.5h7.5L18 8v12.5H6z"/><path d="M13.5 3.5V8H18"/><path d="M9 12.5h6M9 16h4"/>',
    images: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="8.8" cy="9.8" r="1.5"/><path d="M4.5 17l5-4.4 3.4 2.9 2.4-2 4.2 3.5"/>',
    videos: '<rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path d="M10.2 9.4l4.8 2.6-4.8 2.6z"/>',
    sources: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/><path d="M10 13h5M10 16.5h5"/>'
  };
  function iconSvg(name){
    const body = ICON_PATHS[name] || ICON_PATHS.settings;
    return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  /* ------------------------------------------------------------------ *
   *  검색 · 하이라이트 · 스니펫
   * ------------------------------------------------------------------ */
  function tokenize(query){
    return str(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
  }

  function itemHaystack(item){
    const parts = [item.title].concat(Array.isArray(item.fields) ? item.fields : []);
    return parts.map(v => str(v)).join(' \n ').toLowerCase();
  }

  function itemMatches(item, tokens){
    if (!tokens.length) return false;
    const hay = itemHaystack(item);
    return tokens.every(t => hay.includes(t));
  }

  function highlight(text, tokens){
    const raw = str(text);
    if (!tokens || !tokens.length) return escHtml(raw);
    const low = raw.toLowerCase();
    const ranges = [];
    for (const t of tokens) {
      if (!t) continue;
      let from = 0, i = low.indexOf(t, from);
      while (i >= 0) { ranges.push([i, i + t.length]); from = i + t.length; i = low.indexOf(t, from); }
    }
    if (!ranges.length) return escHtml(raw);
    ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    const merged = [];
    for (const r of ranges) {
      const last = merged[merged.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
      else merged.push([r[0], r[1]]);
    }
    let out = '', pos = 0;
    for (const [s, e] of merged) {
      if (s > pos) out += escHtml(raw.slice(pos, s));
      out += '<mark class="pgsMark">' + escHtml(raw.slice(s, e)) + '</mark>';
      pos = e;
    }
    if (pos < raw.length) out += escHtml(raw.slice(pos));
    return out;
  }

  function cutSnippet(text, tokens, before, after){
    const raw = collapse(text);
    if (!raw) return '';
    const low = raw.toLowerCase();
    let idx = -1, len = 0;
    for (const t of tokens) {
      const i = low.indexOf(t);
      if (i >= 0 && (idx < 0 || i < idx)) { idx = i; len = t.length; }
    }
    if (idx < 0) return clipChars(raw, 76);
    const start = Math.max(0, idx - (before == null ? 22 : before));
    const end = Math.min(raw.length, idx + Math.max(len, 1) + (after == null ? 46 : after));
    return (start > 0 ? '…' : '') + raw.slice(start, end) + (end < raw.length ? '…' : '');
  }

  function buildSnippet(item, tokens){
    const candidates = (Array.isArray(item.fields) ? item.fields : []).map(collapse).filter(Boolean);
    let pick = '';
    for (const f of candidates) {
      const low = f.toLowerCase();
      if (tokens.some(t => low.includes(t))) { pick = f; break; }
    }
    if (!pick) pick = candidates[0] || '';
    if (!pick) return '';
    const cut = cutSnippet(pick, tokens);
    if (!cut) return '';
    return highlight(cut, tokens);
  }

  function searchAll(pid, query){
    const tokens = tokenize(query);
    if (!pid || !tokens.length) return { tokens: [], total: 0, groups: [] };
    const groups = [];
    for (const cat of CATEGORIES) {
      let items = [];
      try { items = cat.build(pid) || []; } catch (_) { items = []; }
      const matched = items.filter(it => it && it.id && itemMatches(it, tokens));
      if (!matched.length) continue;
      matched.sort((a, b) => (b.updated || 0) - (a.updated || 0));
      for (const it of matched) {
        it.titleHtml = highlight(it.title, tokens);
        it.snippetHtml = buildSnippet(it, tokens);
      }
      groups.push({ key: cat.key, label: cat.label, icon: cat.icon, count: matched.length, items: matched });
    }
    const total = groups.reduce((n, g) => n + g.count, 0);
    return { tokens, total, groups };
  }

  /* ------------------------------------------------------------------ *
   *  결과 렌더
   * ------------------------------------------------------------------ */
  function renderResults(){
    const host = document.getElementById(RESULTS_ID);
    if (!host) return;
    const q = str(state.query).trim();
    if (!q) {
      host.classList.add('hidden');
      host.innerHTML = '';
      return;
    }
    host.classList.remove('hidden');
    if (!state.total) {
      host.innerHTML = '<div class="pgsResultsCard"><div class="pgsSummary pgsSummaryEmpty">검색 결과가 없습니다.</div></div>';
      return;
    }
    const groupsHtml = state.groups.map(g => {
      const open = state.expanded.has(g.key);
      const first = g.items[0];
      const head = '<button type="button" class="pgsGroupHead" data-pgs-group-toggle="' + escHtml(g.key) + '" aria-expanded="' + (open ? 'true' : 'false') + '">'
        + '<span class="pgsGroupIcon" aria-hidden="true">' + iconSvg(g.icon) + '</span>'
        + '<span class="pgsGroupLabel"><span class="pgsGroupName">' + escHtml(g.label) + '</span> <span class="pgsGroupCount">· ' + g.count + '개</span></span>'
        + (open ? '' : '<span class="pgsGroupPreview">' + first.titleHtml + '</span>')
        + '<span class="pgsChevron" aria-hidden="true">›</span>'
        + '</button>';
      const itemsHtml = open
        ? '<div class="pgsGroupItems">' + g.items.map(it =>
            '<button type="button" class="pgsItem" data-pgs-kind="' + escHtml(it.kind) + '" data-pgs-id="' + escHtml(it.id) + '">'
            + '<span class="pgsItemMain">'
            + (it.typeBadge ? '<span class="pgsTypeBadge">' + escHtml(it.typeBadge) + '</span>' : '')
            + '<span class="pgsItemTitle">' + it.titleHtml + '</span>'
            + (it.snippetHtml ? '<span class="pgsItemSnippet">' + it.snippetHtml + '</span>' : '')
            + '</span>'
            + '<span class="pgsChevron" aria-hidden="true">›</span>'
            + '</button>').join('') + '</div>'
        : '';
      return '<section class="pgsGroup" data-pgs-group="' + escHtml(g.key) + '" data-pgs-count="' + g.count + '">' + head + itemsHtml + '</section>';
    }).join('');
    host.innerHTML = '<div class="pgsResultsCard">'
      + '<div class="pgsSummary">검색 결과 · ' + state.total + '개</div>'
      + '<div class="pgsGroups">' + groupsHtml + '</div>'
      + '</div>';
  }

  function syncClearButton(){
    const clearBtn = document.getElementById(CLEAR_ID);
    if (clearBtn) clearBtn.classList.toggle('hidden', !str(state.query));
    const input = document.getElementById(INPUT_ID);
    if (input && input.value !== state.query) input.value = state.query;
  }

  function applyQuery(nextQuery){
    state.query = str(nextQuery);
    const res = searchAll(state.projectId, state.query);
    state.tokens = res.tokens;
    state.groups = res.groups;
    state.total = res.total;
    state.expanded = new Set();
    if (res.total && res.total <= AUTO_EXPAND_LIMIT) res.groups.forEach(g => state.expanded.add(g.key));
    syncClearButton();
    renderResults();
  }

  function clearQuery(){
    state.query = '';
    state.tokens = [];
    state.groups = [];
    state.total = 0;
    state.expanded = new Set();
    const input = document.getElementById(INPUT_ID);
    if (input) input.value = '';
    syncClearButton();
    renderResults();
  }

  function toggleGroup(key){
    if (!key) return;
    let activeBefore = false;
    try { activeBefore = !!(document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-pgs-group-toggle') === key); } catch (_) { }
    if (state.expanded.has(key)) state.expanded.delete(key);
    else state.expanded.add(key);
    renderResults();
    // 결과를 다시 그리므로 키보드·토크백 초점이 그룹 헤더에 그대로 남도록 되돌린다.
    if (activeBefore) {
      try {
        const head = document.querySelector('#pgsResults [data-pgs-group-toggle="' + key + '"]');
        if (head && typeof head.focus === 'function') head.focus({ preventScroll: true });
      } catch (_) { }
    }
  }

  function resetState(){
    state.projectId = '';
    clearQuery();
  }

  /* ------------------------------------------------------------------ *
   *  항목 열기 — 기존 상세/모달 함수 사용
   * ------------------------------------------------------------------ */
  function openItem(kind, id){
    if (!kind || !id) return false;
    let doc = null;
    try { doc = typeof window.getDoc === 'function' ? window.getDoc(kind, id) : null; } catch (_) { doc = null; }
    if (!doc && kind === 'socialPosts') doc = findBy(dbArr('socialPosts'), id);
    if (!doc) return false;
    try {
      if (kind === 'serials') return typeof window.viewSerial === 'function' ? (window.viewSerial(id), true) : false;
      if (kind === 'videos') return typeof window.viewVideo === 'function' ? (window.viewVideo(id), true) : false;
      if (kind === 'sentenceVault') return typeof window.svOpenDetail === 'function' ? (window.svOpenDetail(id), true) : false;
      if (kind === 'foreshadows') return typeof window.sfOpenNoteDetail === 'function' ? (window.sfOpenNoteDetail(id), true) : false;
      if (kind === 'characterTimelines') return typeof window.ctViewEntry === 'function' ? (window.ctViewEntry(id), true) : false;
      if (kind === 'quickMemos') {
        if (doc.memoType && doc.memoType !== 'quick' && typeof window.viewMemoProjectEntry === 'function') { window.viewMemoProjectEntry(id); return true; }
        if (typeof window.editQuickMemo === 'function') { window.editQuickMemo(id); return true; }
        return false;
      }
      if (kind === 'socialPosts') {
        if (typeof window.editSnsPost === 'function') { window.editSnsPost(id); return true; }
        return false;
      }
      if (typeof window.viewDoc === 'function') { window.viewDoc(kind, id); return true; }
      return false;
    } catch (_) {
      return false;
    }
  }

  /* ------------------------------------------------------------------ *
   *  검색란 DOM · 작업 공간 마운트
   * ------------------------------------------------------------------ */
  function buildBar(){
    const root = document.createElement('div');
    root.id = ROOT_ID;
    root.className = 'pgsRoot';
    root.setAttribute('data-pgs-project', state.projectId || '');
    root.innerHTML = '<div class="projSearchBar pgsBar" role="search" aria-label="프로젝트 통합 검색">'
      + '<span class="pgsBarIcon" aria-hidden="true">' + iconSvg('search') + '</span>'
      + '<input id="' + INPUT_ID + '" class="pgsInput" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="프로젝트 내 전체 검색..." aria-label="프로젝트 내 전체 검색">'
      + '<button type="button" id="' + CLEAR_ID + '" class="pgsClear hidden" aria-label="검색어 지우기" title="검색어 지우기">×</button>'
      + '</div>'
      + '<div id="' + RESULTS_ID + '" class="pgsResults hidden" aria-live="polite"></div>';
    const input = root.querySelector('#' + INPUT_ID);
    if (input) {
      input.value = state.query;
      input.addEventListener('input', () => applyQuery(input.value));
      input.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); clearQuery(); } });
    }
    const clearBtn = root.querySelector('#' + CLEAR_ID);
    if (clearBtn) clearBtn.addEventListener('click', e => { e.preventDefault(); clearQuery(); try { input && input.focus(); } catch (_) { } });
    root.addEventListener('click', onRootClick);
    return root;
  }

  function onRootClick(e){
    const target = e.target;
    if (!target || !target.closest) return;
    const toggle = target.closest('[data-pgs-group-toggle]');
    if (toggle) { e.preventDefault(); toggleGroup(toggle.getAttribute('data-pgs-group-toggle')); return; }
    const item = target.closest('.pgsItem[data-pgs-kind]');
    if (item) { e.preventDefault(); openItem(item.getAttribute('data-pgs-kind'), item.getAttribute('data-pgs-id')); return; }
    if (target.closest('.pgsBar') && !target.closest('input') && !target.closest('button')) {
      // 검색란의 빈 부분·돋보기를 탭해도 바로 입력할 수 있게
      const input = document.getElementById(INPUT_ID);
      try { input && input.focus(); } catch (_) { }
      return;
    }
    if (target.closest('.pgsBarIcon')) { const input = document.getElementById(INPUT_ID); try { input && input.focus(); } catch (_) { }
    }
  }

  function currentProject(){
    try { return (dbArr('projects')).find(p => p && p.id === currentProjectId) || null; } catch (_) { return null; }
  }
  function projectIsCreative(){
    const p = currentProject();
    const t = (p && p.projectType) || 'general';
    return CREATIVE_TYPES.includes(t);
  }
  function hubChildren(hub){ return hub ? Array.from(hub.children || []) : []; }
  function isWorkspaceTabActive(hub){
    const tab = hub && hub.querySelector('#studioHubTabs [data-hub="workspace"]');
    return !!(tab && tab.classList.contains('active'));
  }
  function findDocsGroup(hub){
    for (const el of hubChildren(hub)) {
      if (!el.classList || !el.classList.contains('studioHubGroup') || el.classList.contains('studioHubDirect')) continue;
      const h = el.querySelector('h3');
      if (h && collapse(h.textContent) === '문서 작업') return el;
    }
    return null;
  }
  function removeRoot(root){ try { if (root && root.parentNode) root.parentNode.removeChild(root); } catch (_) { } }

  function mountIntoHub(){
    if (typeof currentProjectId === 'undefined' || !currentProjectId) return false;
    const pv = document.getElementById('projectView');
    const hub = document.getElementById('studioHub');
    if (!pv || !hub || pv.classList.contains('hidden')) return false;
    if (!projectIsCreative()) return false;
    if (!isWorkspaceTabActive(hub)) { const old = hub.querySelector('#' + ROOT_ID); if (old) removeRoot(old); return false; }
    const docsGroup = findDocsGroup(hub);
    if (!docsGroup) return false;
    if (state.projectId !== currentProjectId) {
      state.projectId = currentProjectId;
      clearQuery();
    }
    const existing = hub.querySelector('#' + ROOT_ID);
    if (existing && existing.parentNode === hub && existing.nextElementSibling === docsGroup) {
      existing.setAttribute('data-pgs-project', state.projectId);
      if (!existing.querySelector('#' + INPUT_ID)) removeRoot(existing);
      else { syncClearButton(); if (state.query.trim()) renderResults(); return true; }
    }
    if (existing) removeRoot(existing);
    const root = buildBar();
    docsGroup.parentNode.insertBefore(root, docsGroup);
    syncClearButton();
    if (state.query.trim()) renderResults();
    return true;
  }

  let mountScheduled = false;
  function scheduleMount(){
    if (mountScheduled) return;
    mountScheduled = true;
    setTimeout(() => {
      mountScheduled = false;
      try { mountIntoHub(); } catch (_) { }
    }, 0);
  }

  let observerStarted = false;
  function startObserver(){
    if (observerStarted) return;
    const host = document.getElementById('projectView');
    if (!host || typeof MutationObserver === 'undefined') return;
    observerStarted = true;
    const obs = new MutationObserver(muts => {
      const root = document.getElementById(ROOT_ID);
      if (root && muts.every(m => root.contains(m.target))) return;
      scheduleMount();
    });
    try { obs.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); } catch (_) { }
  }

  /* ------------------------------------------------------------------ *
   *  프로젝트 전환 시 초기화 · 초기화면 대비 자동 마운트
   * ------------------------------------------------------------------ */
  const prevOpenProject = window.openProject;
  if (typeof prevOpenProject === 'function' && !prevOpenProject.__pgsWrapped) {
    window.openProject = function(){
      try { resetState(); } catch (_) { }
      const r = prevOpenProject.apply(this, arguments);
      try { scheduleMount(); } catch (_) { }
      return r;
    };
    window.openProject.__pgsWrapped = true;
  }
  const prevCloseProject = window.closeProject;
  if (typeof prevCloseProject === 'function' && !prevCloseProject.__pgsWrapped) {
    window.closeProject = function(){
      try { resetState(); } catch (_) { }
      return prevCloseProject.apply(this, arguments);
    };
    window.closeProject.__pgsWrapped = true;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startObserver, { once: true });
  else startObserver();
  // 119-studio-main-redesign2026-script.js 이후에 로드되므로 바로 감시를 시작할 수 있다.
  startObserver();
  scheduleMount();

  window.csProjectGlobalSearch = {
    ROOT_ID, INPUT_ID, CLEAR_ID, RESULTS_ID, AUTO_EXPAND_LIMIT,
    state,
    categories: CATEGORIES.map(c => ({ key: c.key, label: c.label, icon: c.icon })),
    search: searchAll,
    tokenize, highlight, openItem, mountIntoHub, scheduleMount,
    setQuery(q){ applyQuery(q); },
    clear(){ clearQuery(); },
    toggleGroup,
    reset(){ resetState(); },
    isOpen: () => !!document.getElementById(ROOT_ID)
  };
})();
