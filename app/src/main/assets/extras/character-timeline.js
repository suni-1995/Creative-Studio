/* 창작소 — 캐릭터별 타임라인 (전체 타임라인 / 개별 타임라인)
 * 2026-12-21 v2.1.2
 * - 상단 레이아웃: 제목/직접정렬/새 항목 → 전체/개별 탭 → 분류 → 태그/정렬/검색
 * - 타임라인 분류·개별 캐릭터 그룹 첫 진입 시 접힘, 개별 항목 직접 정렬 모드 분리
 * - 개별 타임라인 뒤로가기 2단계(전체 타임라인 → 작업 공간)
 * - 전체 타임라인 사건에 [관련 인물] 연결 (characterId + 한 줄 설명)
 * - 캐릭터별 개별 타임라인(db.characterTimelines) — 전체 타임라인(db.timeline)과 완전히 분리
 * - 개별 항목에 [관련 사건](전체 타임라인 사건) 연결
 */
(function () {
  'use strict';

  if (window.csCharacterTimeline) return;

  const LABEL_KIND = 'characterTimelines';
  const CREATIVE_TYPES = ['advanced', 'general', 'fanwork', 'long'];

  const state = {
    mode: 'all',              // 'all' | 'individual'
    selectedCharId: null,
    highlightEventId: null,
    charQuery: '',
    pendingJump: null,
    lastProjectId: null,
    entrySortMode: false,     // 개별 타임라인 항목(캐릭터 연대기) 직접 정렬 모드
    groupSortMode: false,     // 개별 타임라인 캐릭터 그룹 배치 순서 직접 정렬 모드
    openCharGroups: new Set() // 사용자가 펼친 캐릭터 그룹(첫 진입은 모두 닫힘)
  };

  let editingPeople = [];     // 전체 사건 편집기의 [관련 인물] 임시 목록

  /* ------------------------------------------------------------------ *
   *  공통 유틸
   * ------------------------------------------------------------------ */
  function ctCanUse() {
    if (!currentProjectId) return false;
    try { if (window.studioCalendarActive?.() || window.studioLedgerActive?.()) return false; } catch (_) { }
    const p = (db.projects || []).find(x => x.id === currentProjectId);
    if (!p) return false;
    return CREATIVE_TYPES.includes(p.projectType || 'general');
  }

  function ctDefaultCharDesc(c) {
    const parts = [String(c && c.alias || '').trim(), String(c && c.role || '').trim()].filter(Boolean);
    return parts.length ? parts.join(' · ') : '별칭·역할 없음';
  }

  function ctCharName(id) {
    const c = getDoc('characters', id);
    return c ? (c.name || '이름 없음') : '삭제된 캐릭터';
  }

  function ctEventTitle(id) {
    const e = getDoc('timeline', id);
    return e ? (e.title || '제목 없는 사건') : '';
  }

  function ctNumberOrder(v) {
    if (v === '' || v == null) return 999999;
    const n = Number(v);
    return Number.isFinite(n) ? n : 999999;
  }

  function ctEventsSorted() {
    return (db.timeline || [])
      .filter(x => x.project === currentProjectId)
      .slice()
      .sort((a, b) => {
        const ad = Number.isFinite(Number(a.displayOrder)) ? Number(a.displayOrder) : 999999;
        const bd = Number.isFinite(Number(b.displayOrder)) ? Number(b.displayOrder) : 999999;
        if (ad !== bd) return ad - bd;
        const ao = ctNumberOrder(a.order), bo = ctNumberOrder(b.order);
        if (ao !== bo) return ao - bo;
        return (a.created || 0) - (b.created || 0);
      });
  }

  function ctEventOptionsHtml(selected) {
    const events = ctEventsSorted();
    return '<option value="">연결 없음</option>' + events.map(e => {
      const label = `${e.title || '제목 없는 사건'}${e.dateLabel ? ' (' + e.dateLabel + ')' : ''}`;
      return `<option value="${esc(e.id)}" ${e.id === selected ? 'selected' : ''}>${esc(label)}</option>`;
    }).join('');
  }

  function ctEntriesOf(charId) {
    return (db.characterTimelines || []).filter(x => x.project === currentProjectId && x.characterId === charId);
  }

  function ctSortedEntries(charId) {
    return ctEntriesOf(charId).slice().sort((a, b) => {
      const ao = ctNumberOrder(a.order), bo = ctNumberOrder(b.order);
      if (ao !== bo) return ao - bo;
      const ad = Number.isFinite(Number(a.displayOrder)) ? Number(a.displayOrder) : 999999;
      const bd = Number.isFinite(Number(b.displayOrder)) ? Number(b.displayOrder) : 999999;
      if (ad !== bd) return ad - bd;
      return (a.created || 0) - (b.created || 0);
    });
  }

  function ctSubsOf(entry) {
    if (!entry) return [];
    if (!Array.isArray(entry.subEvents)) entry.subEvents = [];
    entry.subEvents.forEach((s, i) => {
      if (!s.id) s.id = uid();
      if (!Array.isArray(s.linkedIds)) s.linkedIds = [];
      if (!Array.isArray(s.comments)) s.comments = [];
      if (!Number.isFinite(Number(s.displayOrder))) s.displayOrder = i;
      if (!s.created) s.created = Date.now() + i;
      if (!s.updated) s.updated = s.created;
    });
    entry.subEvents.sort((a, b) => Number(a.displayOrder) - Number(b.displayOrder) || (a.created || 0) - (b.created || 0));
    entry.subEvents.forEach((s, i) => { s.displayOrder = i; });
    return entry.subEvents;
  }

  /* ------------------------------------------------------------------ *
   *  데이터 초기화 / 호환 (emptyDB, normalize)
   * ------------------------------------------------------------------ */
  function ctEnsureDBShape(d) {
    if (!d || typeof d !== 'object') return d;
    if (!Array.isArray(d.characterTimelines)) d.characterTimelines = [];
    for (const e of d.characterTimelines) {
      if (!e || typeof e !== 'object') continue;
      if (!Array.isArray(e.linkedIds)) e.linkedIds = [];
      if (!Array.isArray(e.subEvents)) e.subEvents = [];
      if (!('relatedEventId' in e)) e.relatedEventId = '';
      if (!('timelineImageId' in e)) e.timelineImageId = '';
    }
    for (const t of (d.timeline || [])) {
      if (t && Array.isArray(t.relatedCharacters)) {
        t.relatedCharacters = t.relatedCharacters
          .filter(r => r && r.characterId)
          .map(r => ({ characterId: r.characterId, note: String(r.note || '') }));
      }
    }
    return d;
  }

  (function patchStorage() {
    const baseEmpty = window.emptyDB;
    if (typeof baseEmpty === 'function' && !baseEmpty.__ctPatched) {
      window.emptyDB = function () {
        const d = baseEmpty.apply(this, arguments);
        d.characterTimelines = [];
        return d;
      };
      window.emptyDB.__ctPatched = true;
    }
    const baseNormalize = window.normalize;
    if (typeof baseNormalize === 'function' && !baseNormalize.__ctPatched) {
      window.normalize = function (d) {
        const out = baseNormalize.apply(this, arguments);
        return ctEnsureDBShape(out);
      };
      window.normalize.__ctPatched = true;
    }
    ctEnsureDBShape(db);
  })();

  /* ------------------------------------------------------------------ *
   *  백업 / 휴지통 연동
   * ------------------------------------------------------------------ */
  (function patchBackupAndTrash() {
    const baseCollect = window.collectBackupFileIds;
    if (typeof baseCollect === 'function' && !baseCollect.__ctPatched) {
      window.collectBackupFileIds = function () {
        const ids = new Set(baseCollect.apply(this, arguments));
        for (const e of (db.characterTimelines || [])) {
          if (e && e.timelineImageId) ids.add(e.timelineImageId);
        }
        return [...ids];
      };
      window.collectBackupFileIds.__ctPatched = true;
    }

    const baseKindLabel = window.kindLabel;
    if (typeof baseKindLabel === 'function' && !baseKindLabel.__ctPatched) {
      window.kindLabel = function (k) {
        if (k === LABEL_KIND) return '캐릭터 타임라인';
        return baseKindLabel.apply(this, arguments);
      };
      window.kindLabel.__ctPatched = true;
    }

    const baseTrashProject = window.trashProject;
    if (typeof baseTrashProject === 'function' && !baseTrashProject.__ctPatched) {
      window.trashProject = function (pid) {
        const items = (db.characterTimelines || []).filter(x => x.project === pid);
        const result = baseTrashProject.apply(this, arguments);
        const trashed = (db.trash || []).find(x => x.kind === 'project' && x.data && x.data.project && x.data.project.id === pid);
        const stillProject = (db.projects || []).some(p => p.id === pid);
        if (trashed && !stillProject) {
          trashed.data.items = trashed.data.items || {};
          if (items.length) trashed.data.items[LABEL_KIND] = items;
          db.characterTimelines = (db.characterTimelines || []).filter(x => x.project !== pid);
          persist();
        }
        return result;
      };
      window.trashProject.__ctPatched = true;
    }

    function extraFileIdsFromTrash(t) {
      const ids = [];
      if (!t) return ids;
      if (t.kind === LABEL_KIND && t.data && t.data.timelineImageId) ids.push(t.data.timelineImageId);
      if (t.kind === 'project') {
        for (const e of ((t.data && t.data.items && t.data.items[LABEL_KIND]) || [])) {
          if (e && e.timelineImageId) ids.push(e.timelineImageId);
        }
      }
      return ids;
    }

    const basePurgeTrash = window.purgeTrash;
    if (typeof basePurgeTrash === 'function' && !basePurgeTrash.__ctPatched) {
      window.purgeTrash = async function (id) {
        const t = (db.trash || []).find(x => x.id === id);
        const extras = extraFileIdsFromTrash(t);
        const result = await basePurgeTrash.apply(this, arguments);
        if (t && !(db.trash || []).some(x => x.id === id)) {
          for (const fid of extras) { try { await delFile(fid); } catch (_) { } }
        }
        return result;
      };
      window.purgeTrash.__ctPatched = true;
    }

    const baseEmptyTrash = window.emptyTrash;
    if (typeof baseEmptyTrash === 'function' && !baseEmptyTrash.__ctPatched) {
      window.emptyTrash = async function () {
        const extras = [];
        for (const t of [...(db.trash || [])]) extras.push(...extraFileIdsFromTrash(t));
        const result = await baseEmptyTrash.apply(this, arguments);
        if (!(db.trash || []).length) {
          for (const fid of extras) { try { await delFile(fid); } catch (_) { } }
        }
        return result;
      };
      window.emptyTrash.__ctPatched = true;
    }
  })();

  /* ------------------------------------------------------------------ *
   *  타임라인 탭 UI (모드 전환 탭 + 패널)
   * ------------------------------------------------------------------ */
  let ctStyleInstalled = false;
  function ctInstallStyle() {
    if (ctStyleInstalled || document.getElementById('characterTimelineStyles20261221')) return;
    ctStyleInstalled = true;
    const st = document.createElement('style');
    st.id = 'characterTimelineStyles20261221';
    st.textContent = `
/* ===== 캐릭터별 타임라인 (2026-12-21) ===== */
#projectTimeline .ctModeTabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 12px;width:100%;min-width:0}
#projectTimeline .ctModeTabs .ctModeTab{min-height:44px;padding:10px 8px;border:1px solid var(--line);border-radius:12px;background:var(--soft);color:var(--muted);font-weight:800;font-size:13.5px;letter-spacing:-.01em;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#projectTimeline .ctModeTabs .ctModeTab.active{background:var(--theme);color:var(--themeInk);border-color:var(--theme);box-shadow:0 4px 14px color-mix(in srgb,var(--theme) 22%,transparent)}
#projectTimeline.ctIndividualMode > :not(.ctModeTabs):not(.ctTitleToolbar):not(#characterTimelinePanel){display:none!important}
/* 상단 제목 행: 제목과 직접 정렬/새 항목 버튼 사이에 여유를 둔다 */
#projectTimeline > .toolbar.ctTitleToolbar{gap:18px}
#projectTimeline > .toolbar.ctTitleToolbar>div:first-child{min-width:0}
#projectTimeline > .toolbar.ctTitleToolbar .timelineToolbarActions{gap:12px;padding-left:6px}
#characterTimelinePanel{display:grid;gap:12px;min-width:0;max-width:100%}
#characterTimelinePanel.hidden{display:none!important}
/* 개별 타임라인 선택 화면: [직접 정렬] 버튼은 상단 제목 행 오른쪽에 함께 두고, 아래에 별도 줄을 만들지 않는다 */
.ctGroupSortNotice{margin:0}
.ctFolder.ctGroupSortRow{background:var(--card)}
.ctGroupSortRow .ctFolderHead{display:flex;align-items:center;gap:8px;width:100%;min-width:0;min-height:44px;padding:10px 12px;border-radius:14px;cursor:default}
.ctGroupSortRow .ctFolderName{flex:1 1 auto}
.ctGroupSortRow .ctGroupOrderNum{flex:0 0 auto;font-size:11.5px;color:var(--muted);white-space:nowrap}
.ctGroupSortBtns{flex:0 0 auto;display:flex;gap:6px;align-items:center}
.ctGroupSortBtns button{min-width:42px;min-height:38px;padding:6px 10px;font-size:13px}
.ctGroupSortBtns button:disabled{opacity:.32;cursor:default;transform:none}
.ctCharSearch{width:100%}
.ctFolderList{display:grid;gap:8px;min-width:0}
.ctFolder{min-width:0;border:1px solid var(--line);border-radius:14px;background:var(--card);overflow:hidden}
.ctFolderHead{display:flex;align-items:center;gap:6px;width:100%;min-width:0;min-height:44px;padding:10px 12px;border:0;border-radius:0;background:var(--soft);color:var(--ink);text-align:left;font-size:13.5px;font-weight:800;letter-spacing:-.01em;box-shadow:none;list-style:none;cursor:pointer}
.ctFolderHead::-webkit-details-marker{display:none}
.ctFolderHead:hover{background:color-mix(in srgb,var(--theme) 8%,var(--soft));border-color:transparent}
.ctFolderHead:active{transform:none}
.ctFolder[open]>.ctFolderHead{background:color-mix(in srgb,var(--theme) 9%,var(--soft))}
.ctChevron{flex:0 0 auto;display:inline-block;width:14px;text-align:center;font-size:11px;line-height:1;color:var(--muted);transition:transform .16s ease}
.ctFolder:not([open]) .ctChevron{transform:rotate(-90deg)}
.ctFolderName{flex:0 1 auto;min-width:0;overflow-wrap:anywhere;line-height:1.35}
.ctFolderCount{flex:0 0 auto;font-size:11.5px;font-weight:750;color:var(--muted);white-space:nowrap}
.ctFolderBody{display:flex;flex-direction:column;align-items:stretch;gap:6px;padding:8px 9px 10px;min-width:0;max-height:320px;overflow-y:auto;overflow-x:hidden;border-top:1px solid var(--line)}
.ctCharPick{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:0 0 auto;width:100%;max-width:100%;min-height:44px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-size:13px;font-weight:750;line-height:1.35;text-align:left}
.ctCharPick:hover{border-color:color-mix(in srgb,var(--theme) 55%,var(--line))}
.ctCharPickMain{min-width:0;display:grid;gap:2px;overflow-wrap:anywhere}
.ctCharPickMeta{font-size:11.5px;font-weight:600;color:var(--muted);overflow-wrap:anywhere}
.ctCharCount{flex:0 0 auto;padding:3px 8px;border-radius:999px;background:var(--soft);color:var(--muted);font-size:11px;font-weight:750;white-space:nowrap}
.ctCharHeader{display:grid;gap:10px;padding:12px;border:1px solid var(--line);border-radius:16px;background:color-mix(in srgb,var(--card) 90%,var(--soft));min-width:0}
.ctCharHero{display:flex;align-items:center;gap:12px;min-width:0}
.ctCharPortrait{width:64px;height:64px;flex:0 0 auto;border-radius:16px;object-fit:cover;border:1px solid var(--line);background:var(--soft)}
.ctCharInfo{min-width:0}
.ctCharName{margin:0 0 3px;font-size:19px;font-weight:850;letter-spacing:-.03em;line-height:1.3;overflow-wrap:anywhere}
.ctCharHeaderActions{display:flex;flex-wrap:wrap;gap:8px}
.ctCharHeaderActions button{flex:1 1 auto}
.ctBackBtn{justify-self:start;min-height:38px;padding:7px 11px;font-size:12.5px}
.ctHighlightBanner{padding:10px 12px;border:1px solid color-mix(in srgb,var(--theme) 45%,var(--line));border-radius:12px;background:color-mix(in srgb,var(--theme) 12%,var(--card));color:var(--ink);font-size:13px;line-height:1.55;overflow-wrap:anywhere}
.ctHighlightBanner .ctBannerActions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.ctEntryList{display:grid;gap:12px;min-width:0}
.ctEntryItem{position:relative;min-width:0}
.ctEntryItem .timelineThumb{margin-top:9px}
.ctEntryItem.ctHighlight{border-color:var(--theme);background:color-mix(in srgb,var(--theme) 7%,var(--card));box-shadow:0 0 0 2px color-mix(in srgb,var(--theme) 35%,transparent),0 8px 22px color-mix(in srgb,var(--theme) 16%,transparent)}
.ctHighlightBadge{display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;background:var(--theme);color:var(--themeInk);font-size:11px;font-weight:800;vertical-align:middle}
.ctEntryItem.timelineItem{width:100%;min-width:0}
#ctEntryList.timelineSortMode .ctEntryItem>.right,#ctEntryList.timelineSortMode .favBtn{display:none!important}
#ctEntryList.timelineSortMode .ctEntryItem{cursor:default}
#ctEntryList .ctEntrySortControls{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;padding:7px 8px;border-radius:11px;background:color-mix(in srgb,var(--theme) 7%,var(--soft));border:1px solid color-mix(in srgb,var(--theme) 14%,var(--line))}
#ctEntryList .ctEntrySortControls .orderButtons{display:flex;gap:6px;align-items:center}
#ctEntryList .ctEntrySortControls button{min-width:42px;padding:6px 10px;font-size:13px}
#ctEntryList .ctEntrySortControls button:disabled{opacity:.32;cursor:default;transform:none}
.ctSubBox{display:grid;gap:8px;margin-top:10px;padding:10px;border:1px solid var(--line);border-radius:12px;background:var(--soft)}
.ctSubBoxTitle{font-size:12px;font-weight:800;color:var(--muted)}
.ctSubList{display:grid;gap:8px}
.ctSubItem{padding:10px;border:1px solid var(--line);border-radius:11px;background:var(--card)}
.ctSubHead{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap}
.ctSubActions{display:flex;gap:5px;flex-wrap:wrap}
.ctSubActions button{min-height:32px;padding:5px 8px;font-size:11.5px}
.ctSubBody{margin-top:5px;font-size:12.5px;line-height:1.55;color:var(--muted);overflow-wrap:anywhere}
.ctEmptyActions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:8px}
.ctEventPeopleBox .ctPeopleRows{display:grid;gap:8px}
.ctPersonRow{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;align-items:start;padding:10px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
.ctPersonMain{min-width:0}
.ctPersonMain b{display:block;overflow-wrap:anywhere}
.ctPersonNote{width:100%;margin-top:6px}
/* [이동]/[삭제]는 해당 칸 너비를 5:5로 나눠 채우고 가운데만 살짝 띄운다. */
.ctPersonActions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;width:100%;min-width:0}
.ctPersonActions button{width:100%;min-width:0;min-height:36px;padding:6px 10px;font-size:12px}
.ctPersonSearchWrap{margin-top:8px}
.ctPersonSearch{width:100%}
.ctPersonResults{display:grid;gap:6px;max-height:190px;overflow-y:auto;margin-top:6px}
.ctPersonCandidate{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:44px;text-align:left;padding:11px 13px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-size:13px;font-weight:750}
.ctPersonCandidate b{min-width:0;overflow-wrap:anywhere}
.ctPersonAdd{flex:0 0 auto;font-size:16px;line-height:1;color:var(--muted);font-weight:600}
.ctPersonRowDetail{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 11px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
.ctPersonRowDetail .ctPersonMain .meta{margin-top:3px;overflow-wrap:anywhere}
.ctPersonRowDetail button{min-height:36px;padding:6px 11px;font-size:12px;white-space:nowrap}
.ctLinkedRow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 11px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
.ctLinkedRow .meta{overflow-wrap:anywhere}
.ctLinkedRow button{min-height:36px;padding:6px 11px;font-size:12px;white-space:nowrap;justify-self:end}
.ctEventFocus{outline:2px solid color-mix(in srgb,var(--theme) 70%,transparent);outline-offset:2px}
.ctSubModalNote{font-size:12px;color:var(--muted)}
@media(max-width:420px){
  #projectTimeline .ctModeTabs .ctModeTab{font-size:13px;padding:10px 6px}
  .ctPersonRow{grid-template-columns:minmax(0,1fr)}
  .ctPersonActions{width:100%}
  /* 상세의 [이동]·[보기] 버튼은 좁은 화면에서도 오른쪽에 둔다 */
  .ctPersonRowDetail,.ctLinkedRow{grid-template-columns:minmax(0,1fr) auto}
  .ctPersonRowDetail button,.ctLinkedRow button{justify-self:end}
}
/* ===== 개별 타임라인 선택모드 (전체 타임라인과 같은 표시, v2.4.1 선택 시 내용 고정 + 작은 체크) ===== */
body.bulkSelecting #ctEntryList .ctEntryItem.bulkSelectable{cursor:pointer;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none;touch-action:manipulation}
body.bulkSelecting #ctEntryList .ctEntryItem.bulkSelected{outline:2px solid var(--theme)!important;outline-offset:-2px!important;border-color:var(--theme)!important;background-color:color-mix(in srgb,var(--theme) 7%,var(--card))!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--theme) 24%,transparent)!important}
/* 선택해도 카드 내용(제목·시기·본문)의 여백과 정렬은 조금도 바꾸지 않는다. */
body.bulkSelecting #ctEntryList .ctEntryItem.bulkSelected > .timelineTitleLine,
body.bulkSelecting #ctEntryList .ctEntryItem.bulkSelected > b:first-of-type,
body.bulkSelecting #ctEntryList .ctEntryItem.bulkSelected > .itemTop .itemTitleLine,
body.bulkSelecting #ctEntryList .ctEntryItem.bulkSelected > .itemTop .itemMeta,
body.bulkSelecting #ctEntryList .ctEntryItem.bulkSelected > .meta:first-of-type,
body.bulkSelecting #ctEntryList .ctEntryItem.bulkSelected > .chips,
body.bulkSelecting #ctEntryList .ctEntryItem.bulkSelected > .snippet{margin-left:0!important;padding-left:0!important}
/* v2.6.4: 공용 선택모드와 통일 — ✓ 배지 없이 테마 테두리·옅은 배경만. */
body.bulkSelecting #ctEntryList .ctEntryItem.bulkSelected:after{content:none!important;display:none!important;visibility:hidden!important;opacity:0!important;position:absolute!important;left:auto!important;top:auto!important;width:0!important;height:0!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important;color:transparent!important;font-size:0!important;line-height:0!important;box-shadow:none!important;z-index:auto!important;pointer-events:none!important}
#ctEntryList .ctEntryItem.ctHighlight.bulkSelected{box-shadow:none!important}
    `;
    (document.body || document.head).appendChild(st);
  }

  /* 화면 순서: 제목/직접정렬/새 항목 → 전체/개별 탭 → 분류 → 태그/정렬/검색 */
  function ctArrangeTimelineLayout(host, tabs) {
    if (!host || !tabs) return;
    const titleBar = host.querySelector(':scope > .toolbar');
    if (titleBar) {
      titleBar.classList.add('ctTitleToolbar');
      if (titleBar.nextElementSibling !== tabs) titleBar.insertAdjacentElement('afterend', tabs);
    } else if (tabs.parentElement !== host) {
      host.insertBefore(tabs, host.firstChild);
    }
    const catBar = document.getElementById('timelineCategoryBar');
    if (catBar && catBar.parentElement === host && tabs.nextElementSibling !== catBar) {
      tabs.insertAdjacentElement('afterend', catBar);
    }
    const filterRow = host.querySelector(':scope > .unifiedFilterRow');
    const anchor = (catBar && catBar.parentElement === host) ? catBar : tabs;
    if (filterRow && anchor.nextElementSibling !== filterRow) {
      anchor.insertAdjacentElement('afterend', filterRow);
    }
  }

  function ctEnsureChrome() {
    const host = document.getElementById('projectTimeline');
    if (!host) return null;
    ctInstallStyle();
    let tabs = host.querySelector(':scope > .ctModeTabs');
    if (!tabs) {
      tabs = document.createElement('div');
      tabs.className = 'ctModeTabs';
      tabs.setAttribute('role', 'tablist');
      tabs.setAttribute('aria-label', '타임라인 화면 전환');
      tabs.innerHTML = `<button type="button" class="ctModeTab" role="tab" data-ct-mode="all" onclick="ctSetTimelineMode('all')">전체 타임라인</button><button type="button" class="ctModeTab" role="tab" data-ct-mode="individual" onclick="ctSetTimelineMode('individual')">개별 타임라인</button>`;
      const titleBar = host.querySelector(':scope > .toolbar');
      if (titleBar) { titleBar.classList.add('ctTitleToolbar'); titleBar.insertAdjacentElement('afterend', tabs); }
      else host.insertBefore(tabs, host.firstChild);
    }
    let panel = host.querySelector(':scope > #characterTimelinePanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'characterTimelinePanel';
      panel.className = 'ctPanel';
      host.appendChild(panel);
    }
    ctArrangeTimelineLayout(host, tabs);
    return { host, tabs, panel };
  }

  /* 제목 행의 제목·설명과 [직접 정렬]·[+ 새 항목] 버튼을 모드에 맞게 연결한다. */
  function ctApplyTitleActions() {
    const host = document.getElementById('projectTimeline');
    const view = document.getElementById('projectView');
    if (!host) return;
    const bar = host.querySelector(':scope > .ctTitleToolbar') || host.querySelector(':scope > .toolbar');
    const sortBtn = document.getElementById('timelineManualSortBtn');
    const addBtn = bar ? [...bar.querySelectorAll('button')].find(b => /^\+\s*새 항목$/.test(String(b.textContent || '').trim())) : null;
    const usable = ctCanUse();
    const individual = usable && state.mode === 'individual';
    // 상단 헤더: 개별 타임라인에서는 제목과 개수 자리를 설명 문구로 바꾸고, 전체 타임라인으로 돌아오면 원래대로 복원한다.
    const titleEl = bar ? bar.querySelector('h3') : null;
    if (titleEl) {
      const wantedTitle = individual ? '개별 타임라인' : '타임라인';
      if (titleEl.textContent !== wantedTitle) titleEl.textContent = wantedTitle;
    }
    const countEl = document.getElementById('timelineCount');
    if (countEl) {
      if (individual) {
        const desc = '캐릭터를 선택하면 그 캐릭터의 시각만 모아 보여 줍니다.';
        if (countEl.textContent !== desc) countEl.textContent = desc;
      } else {
        const all = (db.timeline || []).filter(x => x.project === currentProjectId).length;
        const wantedCount = `이 프로젝트에 ${all}개`;
        if (countEl.textContent !== wantedCount) countEl.textContent = wantedCount;
      }
    }
    const char = individual && state.selectedCharId ? getDoc('characters', state.selectedCharId) : null;
    const charSelected = !!(char && char.project === currentProjectId);
    if (sortBtn) {
      if (individual) {
        // 캐릭터 선택 전에는 캐릭터 그룹 배치 순서 정렬 버튼으로 상단 제목 옆에 표시하고,
        // 캐릭터를 선택한 뒤에는 그 캐릭터의 개별 타임라인 항목 정렬 버튼으로 바뀐다.
        sortBtn.style.display = '';
        if (charSelected) {
          sortBtn.textContent = state.entrySortMode ? '정렬 완료' : '직접 정렬';
          sortBtn.classList.toggle('primary', !!state.entrySortMode);
          sortBtn.setAttribute('aria-pressed', state.entrySortMode ? 'true' : 'false');
          sortBtn.onclick = function (ev) {
            if (ev) { ev.preventDefault(); ev.stopPropagation(); }
            window.ctToggleEntrySort();
          };
        } else {
          sortBtn.textContent = state.groupSortMode ? '정렬 완료' : '직접 정렬';
          sortBtn.classList.toggle('primary', !!state.groupSortMode);
          sortBtn.setAttribute('aria-pressed', state.groupSortMode ? 'true' : 'false');
          sortBtn.onclick = function (ev) {
            if (ev) { ev.preventDefault(); ev.stopPropagation(); }
            window.ctToggleGroupSort();
          };
        }
      } else {
        sortBtn.style.display = '';
        const manual = !!window.timelineManualSortMode;
        sortBtn.textContent = manual ? '정렬 완료' : '직접 정렬';
        sortBtn.classList.toggle('primary', manual);
        if (typeof window.toggleTimelineManualSort === 'function') sortBtn.onclick = window.toggleTimelineManualSort;
      }
    }
    if (addBtn) {
      if (!addBtn.__ctOrigOnclick) addBtn.__ctOrigOnclick = addBtn.onclick;
      if (individual) {
        addBtn.style.display = charSelected ? '' : 'none';
        if (charSelected) {
          addBtn.onclick = function (ev) {
            if (ev) { ev.preventDefault(); ev.stopPropagation(); }
            window.ctNewEntry('');
          };
        }
      } else {
        addBtn.style.display = '';
        addBtn.onclick = addBtn.__ctOrigOnclick || function () { window.newTimeline(); };
      }
    }
    const backBtn = document.getElementById('studioWorkspaceBack');
    if (backBtn && view && view.classList.contains('studioWorkspaceDetail') && host.classList.contains('studioWorkspaceActive')) {
      const wanted = individual ? '← 전체 타임라인' : '← 작업 공간　/　타임라인';
      if (backBtn.textContent !== wanted) backBtn.textContent = wanted;
    }
  }

  function ctApplyModeUi() {
    const els = ctEnsureChrome();
    if (!els) return;
    const { host, tabs, panel } = els;
    const usable = ctCanUse();
    tabs.style.display = usable ? '' : 'none';
    if (!usable) {
      host.classList.remove('ctIndividualMode');
      panel.style.display = 'none';
      panel.classList.add('hidden');
      ctApplyTitleActions();
      return;
    }
    tabs.querySelectorAll('.ctModeTab').forEach(btn => {
      const on = btn.getAttribute('data-ct-mode') === state.mode;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const individual = state.mode === 'individual';
    host.classList.toggle('ctIndividualMode', individual);
    panel.classList.toggle('hidden', !individual);
    panel.style.display = individual ? '' : 'none';
    ctArrangeTimelineLayout(host, tabs);
    ctApplyTitleActions();
  }

  /* ------------------------------------------------------------------ *
   *  개별 타임라인 패널 — 캐릭터 선택 / 캐릭터 타임라인
   * ------------------------------------------------------------------ */
  function ctGroupNameOf(c) {
    return String(c && c.group || '').trim() || '미분류';
  }

  function ctAllGroupNames() {
    const names = [];
    const seen = new Set();
    for (const c of (db.characters || [])) {
      if (!c || c.project !== currentProjectId) continue;
      const g = ctGroupNameOf(c);
      if (!seen.has(g)) { seen.add(g); names.push(g); }
    }
    return names;
  }

  function ctGroupRecordByName(name) {
    return (db.characterGroups || [])
      .filter(g => g && g.project === currentProjectId && String(g.name || '').trim() === name)
      .slice()
      .sort((a, b) => (a.created || 0) - (b.created || 0))[0] || null;
  }

  function ctGroupKeyForName(name) {
    if (name === '미분류') return '__none';
    const rec = ctGroupRecordByName(name);
    return rec ? 'g:' + rec.id : 'name:' + name;
  }

  function ctGroupNameFromKey(key) {
    const raw = String(key == null ? '' : key);
    if (!raw || raw === '__none') return '미분류';
    if (raw.indexOf('g:') === 0) {
      const id = raw.slice(2);
      const rec = (db.characterGroups || []).find(g => g && g.project === currentProjectId && g.id === id);
      return rec ? (String(rec.name || '').trim() || null) : null;
    }
    if (raw.indexOf('name:') === 0) return raw.slice(5);
    return raw;
  }

  function ctProjectForGroupOrder() {
    return (db.projects || []).find(p => p && p.id === currentProjectId) || null;
  }

  /* 현재 프로젝트에 저장된 개별 타임라인 캐릭터 그룹 순서.
   * 저장된 적이 없으면 기존처럼 그룹명 가나다순(미분류는 항상 맨 아래)을 돌려준다. */
  function ctCurrentCharGroupOrder() {
    const defs = ctAllGroupNames();
    if (!defs.length) return [];
    const has = new Set(defs);
    const p = ctProjectForGroupOrder();
    const saved = (p && p.categoryGroupOrder && Array.isArray(p.categoryGroupOrder.characterTimelines))
      ? p.categoryGroupOrder.characterTimelines
      : (p && Array.isArray(p.characterTimelineGroupOrder) ? p.characterTimelineGroupOrder : []);
    const out = [];
    const used = new Set();
    for (const raw of saved) {
      const name = ctGroupNameFromKey(raw);
      if (name && name !== '미분류' && has.has(name) && !used.has(name)) { out.push(name); used.add(name); }
    }
    const rest = defs.filter(n => n !== '미분류' && !used.has(n)).sort((a, b) => a.localeCompare(b, 'ko'));
    out.push(...rest);
    if (has.has('미분류')) out.push('미분류');
    return out;
  }

  function ctSaveCharGroupOrder(names) {
    const p = ctProjectForGroupOrder();
    if (!p) return [];
    const keys = (Array.isArray(names) ? names : [])
      .filter(n => n && n !== '미분류')
      .map(ctGroupKeyForName);
    p.categoryGroupOrder = (p.categoryGroupOrder && typeof p.categoryGroupOrder === 'object' && !Array.isArray(p.categoryGroupOrder))
      ? p.categoryGroupOrder : {};
    p.categoryGroupOrder.characterTimelines = keys.slice();
    // 같은 순서를 읽기 쉬운 이름으로도 함께 보관한다. (프로젝트 객체 전체가 백업/복원에 포함)
    p.characterTimelineGroupOrder = keys.slice();
    p.updated = Date.now();
    try { persist(); } catch (_) { }
    return keys;
  }

  function ctEncGroupName(name) {
    return encodeURIComponent(String(name == null ? '' : name)).replace(/'/g, '%27');
  }

  function ctCharGroupSortHtml(names, groups) {
    const movable = names.filter(g => g !== '미분류');
    return names.map(g => {
      const items = groups.get(g) || [];
      const idx = movable.indexOf(g);
      const pinned = g === '미분류';
      const controls = pinned ? '' : `<span class="ctGroupOrderNum meta">${idx + 1} / ${movable.length}</span>
        <span class="ctGroupSortBtns"><button type="button" class="ctGroupUp" aria-label="${esc(g)} 위로" ${idx <= 0 ? 'disabled' : ''} onclick="event.stopPropagation();ctMoveCharGroup('${ctEncGroupName(g)}',-1)">↑</button><button type="button" class="ctGroupDown" aria-label="${esc(g)} 아래로" ${idx >= movable.length - 1 ? 'disabled' : ''} onclick="event.stopPropagation();ctMoveCharGroup('${ctEncGroupName(g)}',1)">↓</button></span>`;
      return `<div class="ctFolder ctGroupSortRow" data-group="${esc(g)}">
        <div class="ctFolderHead ctGroupSortHead">
          <span class="ctFolderName">${esc(g)}</span><span class="ctFolderCount">· ${items.length}명</span>
          ${controls}
        </div>
      </div>`;
    }).join('');
  }

  function ctCharFolderHtml() {
    const q = state.groupSortMode ? '' : String(state.charQuery || '').trim().toLowerCase();
    const chars = (db.characters || []).filter(c => c.project === currentProjectId);
    if (!chars.length) return '<div class="empty">이 프로젝트에 등록된 캐릭터가 없습니다.</div>';
    const groups = new Map();
    for (const c of chars) {
      if (q) {
        const hay = `${c.name || ''} ${c.alias || ''} ${c.role || ''} ${c.group || ''} ${c.tags || ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      const g = ctGroupNameOf(c);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(c);
    }
    if (!groups.size) return '<div class="empty">검색 결과가 없습니다.</div>';
    const names = ctCurrentCharGroupOrder().filter(g => groups.has(g));
    if (state.groupSortMode) return ctCharGroupSortHtml(names, groups);
    return names.map(g => {
      const items = groups.get(g);
      const open = state.openCharGroups.has(g);
      return `<details class="ctFolder" data-group="${esc(g)}"${open ? ' open' : ''} ontoggle="ctCharFolderToggle(this)">
        <summary class="ctFolderHead"><span class="ctChevron" aria-hidden="true">▾</span><span class="ctFolderName">${esc(g)}</span><span class="ctFolderCount">· ${items.length}명</span></summary>
        <div class="ctFolderBody">
          ${items.map(c => {
            const count = ctEntriesOf(c.id).length;
            const meta = [c.alias ? c.alias : '', c.role || ''].filter(Boolean).join(' · ') || '별칭·역할 없음';
            return `<button type="button" class="ctCharPick" data-char-id="${esc(c.id)}" onclick="ctSelectCharacter('${c.id}')">
              <span class="ctCharPickMain"><b>${esc(c.name || '이름 없음')}</b><span class="ctCharPickMeta">${esc(meta)}</span></span>
              <span class="ctCharCount">${count}개</span>
            </button>`;
          }).join('')}
        </div>
      </details>`;
    }).join('');
  }

  function ctRenderChooser(panel) {
    const sortOn = !!state.groupSortMode;
    // [직접 정렬] 버튼은 상단 제목 행(timelineManualSortBtn)으로 옮겨 렌더링한다. 전환 버튼 아래에는 빈 줄을 두지 않는다.
    panel.innerHTML = `${sortOn ? '<div class="timelineSortNotice ctGroupSortNotice">↑ ↓ 버튼으로 캐릭터 그룹 배치 순서를 바꿉니다. 그룹 안 캐릭터 순서는 캐릭터를 선택한 뒤 [직접 정렬]에서 바꿉니다.</div>' : ''}
      <input id="ctCharSearch" class="search ctCharSearch" type="search" placeholder="캐릭터 이름/별칭/그룹 검색..." value="${esc(state.charQuery || '')}" oninput="ctCharSearchInput(this.value)" autocomplete="off">
      <div id="ctCharFolderList" class="ctFolderList${sortOn ? ' ctGroupSorting' : ''}">${ctCharFolderHtml()}</div>`;
    ctApplyTitleActions();
  }

  function ctEntryCardHtml(e, charId, img, index = 0, total = 1) {
    const sortMode = !!state.entrySortMode;
    const highlight = !!(state.highlightEventId && e.relatedEventId === state.highlightEventId);
    const ev = e.relatedEventId ? getDoc('timeline', e.relatedEventId) : null;
    const subs = ctSubsOf(e);
    const relatedChip = ev
      ? `<div class="chips"><button type="button" class="linkChip ctRelatedChip" onclick="event.stopPropagation();ctGoToEvent('${e.relatedEventId}')">관련 사건 · ${esc(ev.title || '제목 없는 사건')}</button></div>`
      : '';
    const orderMeta = (e.order !== '' && e.order != null) ? ` · 순서 ${esc(e.order)}` : '';
    const linkedChipRow = (e.linkedIds || []).length ? `<div class="chips">${linkedChips(e.linkedIds || [])}</div>` : '';
    const subPreview = subs.length
      ? `<div class="ctSubBox"><div class="ctSubBoxTitle">세부 사건 ${subs.length}개</div><div class="chips">${subs.slice(0, 4).map(s => `<span class="pill">${esc(s.title || '세부 사건')}</span>`).join('')}${subs.length > 4 ? `<span class="pill">+${subs.length - 4}</span>` : ''}</div></div>`
      : '';
    const orderControls = sortMode
      ? `<div class="timelineOrderControls ctEntrySortControls"><span class="meta">개별 타임라인 ${index + 1} / ${total}</span><div class="orderButtons"><button type="button" ${index <= 0 ? 'disabled' : ''} onclick="event.stopPropagation();ctMoveEntry('${e.id}',-1)">↑</button><button type="button" ${index >= total - 1 ? 'disabled' : ''} onclick="event.stopPropagation();ctMoveEntry('${e.id}',1)">↓</button></div></div>`
      : '';
    const clickAttr = sortMode ? '' : ` onclick="ctViewEntry('${e.id}')"`;
    return `<div class="item timelineItem ctEntryItem ${e.favorite ? 'favorite ' : ''}${highlight ? 'ctHighlight' : ''}" data-entry-id="${esc(e.id)}"${clickAttr}>
      <div class="right"><button type="button" class="favBtn" onclick="event.stopPropagation();ctToggleFav('${e.id}')" aria-label="즐겨찾기">${e.favorite ? '★' : '☆'}</button></div>
      ${orderControls}
      <div class="timelineTitleLine"><b>${esc(e.title || '제목 없음')}</b><span class="status">${esc(e.status || '초안')}</span>${highlight ? '<span class="ctHighlightBadge">🔗 관련 사건</span>' : ''}</div>
      <div class="meta">${esc(e.dateLabel || '시기 미정')}${orderMeta}</div>
      ${tags(e.tags || '')}
      ${relatedChip}
      ${linkedChipRow}
      <div class="snippet">${esc(e.body || '내용 없음')}</div>
      ${img ? `<img class="timelineThumb" src="${img}" alt="">` : ''}
      ${subPreview}
    </div>`;
  }

  function ctCancelBulkIfActive(){
    try{
      if(typeof bulkSelection!=='undefined'&&bulkSelection&&bulkSelection.active&&typeof cancelBulkSelection==='function')cancelBulkSelection();
    }catch(_){ }
  }

  function ctDecorateBulkEntries(){
    const list=document.getElementById('ctEntryList');
    if(!list)return;
    try{
      const fn=window.decorateBulkSelectable;
      if(typeof fn==='function')fn(list);
    }catch(_){ }
  }

  async function ctRenderCharacterTimeline(panel, charId) {
    const c = getDoc('characters', charId);
    if (!c || c.project !== currentProjectId) {
      state.selectedCharId = null;
      ctRenderChooser(panel);
      return;
    }
    const entries = ctSortedEntries(charId);
    const portrait = c.portraitId ? await getFile(c.portraitId) : '';
    const imgs = new Map();
    for (const e of entries) {
      if (e.timelineImageId) {
        try { imgs.set(e.id, await getFile(e.timelineImageId)); } catch (_) { imgs.set(e.id, ''); }
      }
    }
    const highlightEvent = state.highlightEventId ? getDoc('timeline', state.highlightEventId) : null;
    const relatedCount = state.highlightEventId ? entries.filter(e => e.relatedEventId === state.highlightEventId).length : 0;
    let banner = '';
    if (state.highlightEventId) {
      banner = `<div class="ctHighlightBanner" role="status">
        🔗 <b>관련 사건</b> · 「${esc(highlightEvent ? (highlightEvent.title || '제목 없는 사건') : '전체 타임라인 사건')}」
        ${relatedCount ? `과 연결된 이 캐릭터의 항목 <b>${relatedCount}개</b>를 강조 표시했습니다.` : '과 연결된 항목이 아직 없습니다.'}
        ${relatedCount ? '' : `<div class="ctBannerActions"><button type="button" class="primary" onclick="ctNewEntry('', '${esc(state.highlightEventId)}')">이 사건에 연결된 항목 만들기</button></div>`}
      </div>`;
    }
    const emptyHtml = `<div class="empty">아직 '${esc(c.name || '캐릭터')}'의 개별 타임라인이 없습니다.<div class="ctEmptyActions"><button type="button" class="primary" onclick="ctNewEntry('')">+ 첫 타임라인 만들기</button></div></div>`;
    const sortMode = !!state.entrySortMode;
    const sortNotice = sortMode && entries.length ? `<div class="timelineSortNotice ctEntrySortNotice">↑ ↓ 버튼으로 표시 순서만 바꿉니다. 날짜와 내용은 변경되지 않습니다.</div>` : '';
    const entryListClass = `ctEntryList${entries.length ? ' timelineLine' : ''}${sortMode ? ' timelineSortMode' : ''}`;
    panel.innerHTML = `<div class="ctCharHeader">
        <button type="button" class="ctBackBtn" onclick="ctBackToCharList()">← 캐릭터 목록</button>
        <div class="ctCharHero">
          ${portrait ? `<img class="ctCharPortrait" src="${portrait}" alt="">` : ''}
          <div class="ctCharInfo">
            <h3 class="ctCharName">${esc(c.name || '이름 없음')}</h3>
            <div class="meta">${esc([c.alias ? '별칭 ' + c.alias : '', c.role || '', '그룹 ' + (String(c.group || '').trim() || '미분류')].filter(Boolean).join(' · '))}</div>
            <div class="meta">개별 타임라인 ${entries.length}개</div>
          </div>
        </div>
        <div class="ctCharHeaderActions">
          <button type="button" class="primary" onclick="ctNewEntry('')">+ 새 타임라인</button>
          <button type="button" onclick="viewDoc('characters','${charId}')">캐릭터 정보</button>
        </div>
      </div>
      ${banner}
      ${sortNotice}
      <div id="ctEntryList" class="${entryListClass}">${entries.length ? entries.map((e, i) => ctEntryCardHtml(e, charId, imgs.get(e.id) || '', i, entries.length)).join('') : emptyHtml}</div>`;
    setTimeout(() => {
      ctDecorateBulkEntries();
      const first = panel.querySelector('.ctEntryItem.ctHighlight');
      if (first && typeof first.scrollIntoView === 'function') {
        try { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) { try { first.scrollIntoView(); } catch (__) { } }
      }
    }, 30);
  }

  async function ctRenderPanel() {
    const els = ctEnsureChrome();
    if (!els) return;
    ctApplyModeUi();
    if (state.mode !== 'individual' || !ctCanUse()) return;
    const { panel } = els;
    const char = state.selectedCharId ? getDoc('characters', state.selectedCharId) : null;
    if (!state.selectedCharId || !char || char.project !== currentProjectId) {
      state.selectedCharId = null;
      state.highlightEventId = null;
      ctRenderChooser(panel);
      return;
    }
    await ctRenderCharacterTimeline(panel, state.selectedCharId);
    ctApplyModeUi();
  }

  /* ------------------------------------------------------------------ *
   *  모드 전환 / 이동
   * ------------------------------------------------------------------ */
  function ctActivateTimelineTab() {
    const sec = document.getElementById('projectTimeline');
    const view = document.getElementById('projectView');
    if (view && view.classList.contains('studioHubLanding')) view.classList.remove('studioHubLanding');
    const btn = document.querySelector('#projectView .subtabs button[data-subtab="timeline"]');
    if (btn) {
      if (!btn.classList.contains('active')) btn.click();
      else if (sec) sec.classList.remove('hidden');
    } else if (sec) {
      sec.classList.remove('hidden');
    }
  }

  window.ctCharSearchInput = function (value) {
    state.charQuery = String(value || '');
    const host = document.getElementById('ctCharFolderList');
    if (host) host.innerHTML = ctCharFolderHtml();
  };

  window.ctCharFolderToggle = function (details) {
    if (!details) return;
    const name = details.getAttribute('data-group') || '';
    if (!name) return;
    if (details.open) state.openCharGroups.add(name); else state.openCharGroups.delete(name);
  };

  window.ctToggleEntrySort = async function () {
    if (state.mode !== 'individual' || !state.selectedCharId) return;
    ctCancelBulkIfActive();
    state.entrySortMode = !state.entrySortMode;
    await ctRenderPanel();
  };

  /* 개별 타임라인 캐릭터 그룹 폴더 배치 순서 직접 정렬(캐릭터 선택 화면 전용). */
  window.ctToggleGroupSort = async function () {
    if (state.mode !== 'individual' || state.selectedCharId) return;
    state.groupSortMode = !state.groupSortMode;
    if (state.groupSortMode) ctSaveCharGroupOrder(ctCurrentCharGroupOrder());
    await ctRenderPanel();
  };

  window.ctMoveCharGroup = async function (nameEnc, dir) {
    if (state.mode !== 'individual' || state.selectedCharId) return;
    let name = '';
    try { name = decodeURIComponent(String(nameEnc == null ? '' : nameEnc)); } catch (_) { name = String(nameEnc == null ? '' : nameEnc); }
    if (!name || name === '미분류') return;
    const order = ctCurrentCharGroupOrder().filter(n => n !== '미분류');
    const i = order.indexOf(name), j = i + Number(dir);
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    ctSaveCharGroupOrder(order);
    await ctRenderPanel();
  };

  window.ctSetTimelineMode = async function (mode) {
    ctCancelBulkIfActive();
    const next = mode === 'individual' ? 'individual' : 'all';
    state.mode = next;
    state.entrySortMode = false;
    state.groupSortMode = false;
    if (next === 'individual') {
      state.selectedCharId = null;
      state.highlightEventId = null;
      state.pendingJump = null;
    } else {
      state.selectedCharId = null;
      state.highlightEventId = null;
    }
    ctEnsureChrome();
    ctApplyModeUi();
    if (next === 'all') {
      try { await window.renderTimeline(); } catch (_) { }
      const focusId = state.lastFocusEventId;
      state.lastFocusEventId = null;
      if (focusId) ctScrollEvent(focusId);
    } else {
      await ctRenderPanel();
      // 탭 전환 시 자동 스크롤하지 않는다. 누르고 있던 위치와 상단 뒤로가기 줄을 그대로 유지한다.
    }
  };

  window.ctBackToCharList = async function () {
    ctCancelBulkIfActive();
    state.selectedCharId = null;
    state.highlightEventId = null;
    state.entrySortMode = false;
    state.groupSortMode = false;
    await ctRenderPanel();
  };

  window.ctSelectCharacter = async function (charId) {
    ctCancelBulkIfActive();
    state.selectedCharId = charId || null;
    state.highlightEventId = null;
    state.entrySortMode = false;
    state.groupSortMode = false;
    await ctRenderPanel();
    // 캐릭터 타임라인을 새로 열 때는 페이지 맨 위(상단 뒤로가기 줄 + 제목)부터 보여 준다.
    try { window.scrollTo?.(0, 0); } catch (_) { }
  };

  function ctScrollEvent(eventId) {
    if (!eventId) return;
    const list = document.getElementById('timelineList');
    if (!list) return;
    list.querySelectorAll('.timelineItem.ctEventFocus').forEach(el => el.classList.remove('ctEventFocus'));
    const cards = [...list.querySelectorAll('.timelineItem')];
    const target = cards.find(el => String(el.getAttribute('onclick') || '').includes(`viewDoc('timeline','${eventId}')`));
    if (!target) return;
    target.classList.add('ctEventFocus');
    if (typeof target.scrollIntoView === 'function') {
      try { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) { try { target.scrollIntoView(); } catch (__) { } }
    }
  }

  window.ctJumpFromEvent = async function (charId, eventId) {
    ctCancelBulkIfActive();
    const c = getDoc('characters', charId);
    if (!c || c.project !== currentProjectId) {
      alert('캐릭터를 찾을 수 없습니다.');
      return;
    }
    closeModal();
    ctActivateTimelineTab();
    state.mode = 'individual';
    state.selectedCharId = charId;
    state.highlightEventId = eventId || '';
    state.charQuery = '';
    state.entrySortMode = false;
    state.groupSortMode = false;
    await ctRenderPanel();
    // 관련 사건에서 이동할 때도 상단 뒤로가기 줄이 보이도록 페이지 맨 위로 맞추고, 강조 항목 중앙 스크롤은 그대로 이어진다.
    try { window.scrollTo?.(0, 0); } catch (_) { }
  };

  window.ctGoToEvent = async function (eventId) {
    if (!eventId) return;
    ctCancelBulkIfActive();
    const ev = getDoc('timeline', eventId);
    closeModal();
    ctActivateTimelineTab();
    state.mode = 'all';
    state.selectedCharId = null;
    state.highlightEventId = null;
    state.entrySortMode = false;
    state.groupSortMode = false;
    state.lastFocusEventId = eventId;
    ctEnsureChrome();
    ctApplyModeUi();
    try { await window.renderTimeline(); } catch (_) { }
    const focusId = state.lastFocusEventId;
    state.lastFocusEventId = null;
    if (focusId) ctScrollEvent(focusId);
    if (ev) {
      try { await window.viewDoc('timeline', eventId); } catch (_) { }
    } else {
      alert('연결된 전체 타임라인 사건을 찾을 수 없습니다.');
    }
    if (focusId) setTimeout(() => ctScrollEvent(focusId), 40);
  };

  /* ------------------------------------------------------------------ *
   *  개별 타임라인 항목 — 상세 / 편집 / 삭제 / 순서
   * ------------------------------------------------------------------ */
  function ctSubItemHtml(entryId, s, index, len) {
    return `<div class="ctSubItem" data-sub-id="${esc(s.id)}">
      <div class="ctSubHead">
        <b>${esc(s.title || '세부 사건')}</b>
        <div class="ctSubActions">
          <button type="button" onclick="ctMoveSub('${entryId}','${s.id}',-1)" ${index <= 0 ? 'disabled' : ''}>↑</button>
          <button type="button" onclick="ctMoveSub('${entryId}','${s.id}',1)" ${index >= len - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" onclick="ctOpenSubEditor('${entryId}','${s.id}')">수정</button>
          <button type="button" class="danger" onclick="ctDeleteSub('${entryId}','${s.id}')">삭제</button>
        </div>
      </div>
      <div class="ctSubBody">${esc(s.body || '내용 없음').replace(/\n/g, '<br>')}</div>
      ${(s.linkedIds || []).length ? `<div class="chips">${linkedChips(s.linkedIds)}</div>` : ''}
    </div>`;
  }

  window.ctViewEntry = async function (id) {
    const e = getDoc(LABEL_KIND, id);
    if (!e) return alert('타임라인 항목을 찾을 수 없습니다.');
    const c = getDoc('characters', e.characterId);
    const img = e.timelineImageId ? await getFile(e.timelineImageId) : '';
    const ev = e.relatedEventId ? getDoc('timeline', e.relatedEventId) : null;
    const body = e.bodyHtml ? sanitizeRich(e.bodyHtml) : esc(e.body || '').replace(/\n/g, '<br>');
    const subs = ctSubsOf(e);
    const relatedBox = ev
      ? `<div class="linkedBox ctEntryRelatedBox"><b>관련 사건</b><div class="meta">전체 타임라인의 이 사건과 이어져 있습니다.</div><div class="chips"><button type="button" class="linkChip ctRelatedChip" onclick="ctGoToEvent('${ev.id}')">전체 타임라인 · ${esc(ev.title || '제목 없는 사건')}</button></div></div>`
      : `<div class="linkedBox ctEntryRelatedBox"><b>관련 사건</b><div class="meta">연결된 전체 타임라인 사건이 없습니다. 수정에서 선택할 수 있습니다.</div></div>`;
    const subHtml = `<div class="detailSection ctEntrySubSection">
      <div class="ctSubHead"><div class="detailLabel" style="margin-bottom:0">세부 사건</div><button type="button" onclick="ctOpenSubEditor('${e.id}')">+ 세부 사건 추가</button></div>
      ${subs.length ? `<div class="ctSubList">${subs.map((s, i) => ctSubItemHtml(e.id, s, i, subs.length)).join('')}</div>` : '<div class="meta">등록된 세부 사건이 없습니다.</div>'}
    </div>`;
    openModal(`<div class="stack">
      <div class="detailHead"><div style="min-width:0"><div class="detailTitle">${esc(e.title || '제목 없음')}</div><div class="detailMeta">${esc(e.dateLabel || '시기 미정')}${(e.order !== '' && e.order != null) ? ' · 순서 ' + esc(e.order) : ''} · ${esc(e.status || '초안')}</div></div></div>
      <div class="chips">${c ? `<span class="pill">캐릭터 · ${esc(c.name || '이름 없음')}</span>` : '<span class="pill">삭제된 캐릭터</span>'}<span class="pill">개별 타임라인</span></div>
      ${e.tags ? `<div class="chips">${tags(e.tags)}</div>` : ''}
      ${img ? `<div class="detailSection"><div class="timelineImagePreview"><img src="${img}" alt=""></div></div>` : ''}
      <div class="detailSection"><div class="detailLabel">내용</div><div class="detailBody">${body}</div></div>
      ${relatedBox}
      ${subHtml}
      ${detailLinks(e.linkedIds || [])}
      <div class="detailFooter">
        <button type="button" class="danger" onclick="trashItem('${LABEL_KIND}','${e.id}')">삭제</button>
        <span></span>
        <button type="button" onclick="closeModal()">닫기</button>
        <button type="button" class="primary" onclick="ctNewEntry('${e.id}')">수정</button>
      </div>
    </div>`);
    window.scrollTo?.(0, 0);
  };

  window.ctNewEntry = async function (entryId, presetRelatedEventId) {
    let id = '';
    if (typeof entryId === 'string') id = entryId;
    else if (entryId && typeof entryId === 'object') id = entryId.id || '';
    const old = id ? getDoc(LABEL_KIND, id) : null;
    if (id && !old) return alert('타임라인 항목을 찾을 수 없습니다.');
    const charId = (old && old.characterId) || state.selectedCharId;
    const c = getDoc('characters', charId);
    if (!c || c.project !== currentProjectId) return alert('캐릭터를 먼저 선택해 주세요.');
    let related = (old && old.relatedEventId) || '';
    if (!old && typeof presetRelatedEventId === 'string' && presetRelatedEventId) related = presetRelatedEventId;
    if (!old && !related && state.highlightEventId) related = state.highlightEventId;
    if (related && !getDoc('timeline', related)) related = '';
    const e = old || {
      id: uid(), characterId: charId, project: currentProjectId,
      title: '', dateLabel: '', order: '', tags: '', body: '', bodyHtml: '',
      status: '초안', favorite: false, linkedIds: [], timelineImageId: '',
      relatedEventId: related, subEvents: [], created: Date.now(), updated: Date.now()
    };
    const existingImg = e.timelineImageId ? await getFile(e.timelineImageId) : '';
    const isEdit = !!old;
    openModal(`<div class="stack">
      <h2>${isEdit ? '개별 타임라인 수정' : '새 개별 타임라인'}</h2>
      <div class="note">캐릭터 · <b>${esc(c.name || '이름 없음')}</b> — 전체 타임라인과 별도로 저장되는 이 캐릭터만의 시각입니다.</div>
      <input id="ctTitle" placeholder="제목" value="${esc(e.title || '')}">
      <div class="row"><select id="ctStatus"><option value="초안" ${creativeStatusValue(e.status || '초안') === '초안' ? 'selected' : ''}>초안</option><option value="완성" ${creativeStatusValue(e.status || '초안') === '완성' ? 'selected' : ''}>완성</option></select><label class="checkRow"><input id="ctFav" type="checkbox" ${e.favorite ? 'checked' : ''}> 즐겨찾기</label></div>
      <div class="row"><input id="ctDate" placeholder="시기 (예: 왕력 203년 봄)" value="${esc(e.dateLabel || '')}"><input id="ctOrder" type="number" placeholder="정렬 순서" value="${esc(e.order ?? '')}"></div>
      <label class="ctEventSelectLabel"><span class="meta">관련 사건</span><select id="ctRelatedEvent">${ctEventOptionsHtml(related || (e.relatedEventId || ''))}</select></label>
      <input id="ctTags" placeholder="태그" value="${esc(e.tags || '')}">
      ${richEditor('ctBody', e)}
      <div class="linkedBox timelineImageEditor"><b>타임라인 이미지</b>
        <div id="ctEntryImagePreview" class="timelineImagePreview">${existingImg ? `<img src="${existingImg}">` : '<span class="meta">첨부 이미지 없음</span>'}</div>
        <div class="timelineImageActions">
          <label class="btn">이미지 선택<input id="ctEntryImageFile" type="file" accept="image/*" hidden></label>
          ${e.timelineImageId ? '<label class="checkRow"><input id="ctEntryImageRemove" type="checkbox"> 기존 이미지 제거</label>' : ''}
        </div>
      </div>
      ${linkedPicker(e.linkedIds || [], LABEL_KIND, e.id)}
      <div class="right">
        ${isEdit ? `<button type="button" class="danger" onclick="trashItem('${LABEL_KIND}','${e.id}')">삭제</button>` : ''}
        <button type="button" onclick="closeModal()">닫기</button>
        <button type="button" class="primary" onclick="ctSaveEntry('${e.id}')">저장</button>
      </div>
    </div>`);
    const card = document.getElementById('modalCard');
    if (card) card.scrollTop = 0;
    try { enhanceAllSelects(card); } catch (_) { }
    const fi = document.getElementById('ctEntryImageFile');
    if (fi) fi.onchange = async ev => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      try {
        const data = await fileToData(f);
        const prev = document.getElementById('ctEntryImagePreview');
        if (prev) prev.innerHTML = `<img src="${data}">`;
      } catch (_) { }
    };
  };

  window.ctSaveEntry = async function (id) {
    const title = v('ctTitle').trim();
    if (!title) return alert('제목을 입력해 주세요.');
    const old = getDoc(LABEL_KIND, id) || {};
    const charId = old.characterId || state.selectedCharId;
    const c = getDoc('characters', charId);
    if (!c) return alert('캐릭터를 먼저 선택해 주세요.');
    let imageId = old.timelineImageId || '';
    if (document.getElementById('ctEntryImageRemove') && document.getElementById('ctEntryImageRemove').checked) imageId = '';
    const fi = document.getElementById('ctEntryImageFile');
    if (fi && fi.files && fi.files[0]) {
      const data = await fileToData(fi.files[0]);
      imageId = 'ctimg_' + uid();
      await putFile(imageId, data);
    }
    let relatedEventId = v('ctRelatedEvent') || '';
    if (relatedEventId && !getDoc('timeline', relatedEventId)) relatedEventId = '';
    const status = creativeStatusValue(v('ctStatus') || old.status || '초안');
    const favorite = !!(document.getElementById('ctFav') && document.getElementById('ctFav').checked);
    const entry = {
      ...old,
      id: id || uid(),
      characterId: charId,
      project: currentProjectId,
      title,
      dateLabel: v('ctDate'),
      order: v('ctOrder'),
      tags: v('ctTags'),
      body: richText('ctBody'),
      bodyHtml: richHtml('ctBody'),
      status,
      favorite,
      linkedIds: linkedValues(),
      timelineImageId: imageId,
      relatedEventId,
      subEvents: Array.isArray(old.subEvents) ? old.subEvents : [],
      created: old.created || Date.now(),
      updated: Date.now()
    };
    upsert(LABEL_KIND, entry, false);
    closeModal();
    if (state.mode === 'individual') await ctRenderPanel();
    return entry;
  };

  window.ctToggleFav = function (id) {
    const x = getDoc(LABEL_KIND, id);
    if (!x) return;
    x.favorite = !x.favorite;
    x.updated = Date.now();
    persist();
    if (state.mode === 'individual') ctRenderPanel();
  };

  window.ctMoveEntry = async function (id, dir) {
    const e = getDoc(LABEL_KIND, id);
    if (!e) return;
    const arr = ctSortedEntries(e.characterId);
    const idx = arr.findIndex(x => x.id === id);
    const j = idx + Number(dir);
    if (idx < 0 || j < 0 || j >= arr.length) return;
    [arr[idx], arr[j]] = [arr[j], arr[idx]];
    arr.forEach((x, i) => { x.order = i + 1; x.displayOrder = i; x.updated = Date.now(); });
    persist();
    if (state.mode === 'individual') await ctRenderPanel();
  };

  /* ------------------------------------------------------------------ *
   *  세부 사건 subEvents (개별 타임라인 항목용)
   * ------------------------------------------------------------------ */
  window.ctOpenSubEditor = function (entryId, subId) {
    const entry = getDoc(LABEL_KIND, entryId);
    if (!entry) return alert('타임라인 항목을 찾을 수 없습니다.');
    const subs = ctSubsOf(entry);
    const existing = subs.find(s => s.id === subId) || { id: uid(), title: '', body: '', linkedIds: [], comments: [] };
    openModal(`<div class="stack">
      <h2>${subId ? '세부 사건 수정' : '세부 사건 추가'}</h2>
      <div class="ctSubModalNote">세부 사건은 이 개별 타임라인 항목 안에서만 관리됩니다.</div>
      <input id="ctSubTitle" placeholder="세부 사건 제목" value="${esc(existing.title || '')}">
      <textarea id="ctSubBody" placeholder="세부 사건 내용을 입력해 주세요." style="min-height:150px">${esc(existing.body || '')}</textarea>
      ${linkedPicker(existing.linkedIds || [], LABEL_KIND, entryId)}
      <div class="right">
        ${subId ? `<button type="button" class="danger" onclick="ctDeleteSub('${entryId}','${subId}')">삭제</button>` : ''}
        <button type="button" onclick="ctViewEntry('${entryId}')">취소</button>
        <button type="button" class="primary" onclick="ctSaveSub('${entryId}','${existing.id}')">저장</button>
      </div>
    </div>`);
    const card = document.getElementById('modalCard');
    if (card) card.scrollTop = 0;
  };

  window.ctSaveSub = async function (entryId, subId) {
    const entry = getDoc(LABEL_KIND, entryId);
    if (!entry) return alert('타임라인 항목을 찾을 수 없습니다.');
    const title = (document.getElementById('ctSubTitle')?.value || '').trim();
    if (!title) return alert('세부 사건 제목을 입력해 주세요.');
    const body = (document.getElementById('ctSubBody')?.value || '');
    const linked = linkedValues();
    const subs = ctSubsOf(entry);
    const old = subs.find(s => s.id === subId);
    if (old) {
      old.title = title;
      old.body = body;
      old.linkedIds = linked;
      old.updated = Date.now();
    } else {
      const maxOrder = subs.reduce((m, s) => Math.max(m, Number(s.displayOrder) || 0), -1);
      subs.push({ id: subId || uid(), title, body, linkedIds: linked, comments: [], displayOrder: maxOrder + 1, created: Date.now(), updated: Date.now() });
    }
    entry.subEvents = subs;
    entry.updated = Date.now();
    persist();
    try { await window.renderTimeline(); } catch (_) { }
    await window.ctViewEntry(entryId);
  };

  window.ctDeleteSub = async function (entryId, subId) {
    const entry = getDoc(LABEL_KIND, entryId);
    if (!entry) return;
    const subs = ctSubsOf(entry);
    const target = subs.find(s => s.id === subId);
    if (!target) return;
    if (!confirm(`'${target.title || '세부 사건'}'을 삭제할까요?`)) return;
    entry.subEvents = subs.filter(s => s.id !== subId).map((s, i) => ({ ...s, displayOrder: i }));
    entry.updated = Date.now();
    persist();
    try { await window.renderTimeline(); } catch (_) { }
    await window.ctViewEntry(entryId);
  };

  window.ctMoveSub = async function (entryId, subId, dir) {
    const entry = getDoc(LABEL_KIND, entryId);
    if (!entry) return;
    const subs = ctSubsOf(entry);
    const i = subs.findIndex(s => s.id === subId);
    const j = i + Number(dir);
    if (i < 0 || j < 0 || j >= subs.length) return;
    [subs[i], subs[j]] = [subs[j], subs[i]];
    subs.forEach((s, n) => { s.displayOrder = n; });
    entry.subEvents = subs;
    entry.updated = Date.now();
    persist();
    try { await window.renderTimeline(); } catch (_) { }
    await window.ctViewEntry(entryId);
  };

  /* ------------------------------------------------------------------ *
   *  전체 타임라인 사건 편집기 — [관련 인물]
   * ------------------------------------------------------------------ */
  function ctCurrentEventIdFromModal() {
    const box = document.getElementById('ctEventPeopleBox');
    if (box && box.dataset.eventId) return box.dataset.eventId;
    const btn = document.querySelector('#modalCard .primary[onclick^="saveTimeline"]');
    const raw = btn ? btn.getAttribute('onclick') || '' : '';
    const m = raw.match(/saveTimeline\('([^']+)'\)/);
    return m ? m[1] : '';
  }

  function ctRenderPeopleRows() {
    const host = document.getElementById('ctPeopleRows');
    if (!host) return;
    host.innerHTML = editingPeople.length ? editingPeople.map(p => {
      const c = getDoc('characters', p.characterId);
      if (!c) return '';
      const def = ctDefaultCharDesc(c);
      const note = p.note || '';
      const id = esc(p.characterId);
      return `<div class="ctPersonRow" data-char-id="${id}">
        <div class="ctPersonMain">
          <b>${esc(c.name || '이름 없음')}</b>
          <div class="meta">기본 표시 · ${esc(def)}</div>
          <input class="ctPersonNote" data-char-id="${id}" placeholder="이 사건에서의 한 줄 설명 (비우면 ${esc(def)})" value="${esc(note)}" oninput="ctUpdatePersonNote('${id}', this.value)">
        </div>
        <div class="ctPersonActions">
          <button type="button" class="ctMoveBtn" onclick="ctJumpFromEventEditor('${id}')">이동</button>
          <button type="button" class="danger" onclick="ctRemovePerson('${id}')">삭제</button>
        </div>
      </div>`;
    }).join('') : '<div class="meta ctPeopleEmpty">등록된 관련 인물이 없습니다. 아래에서 캐릭터를 검색해 추가하세요.</div>';
  }

  window.ctFilterPersonCandidates = function (q) {
    const results = document.getElementById('ctPersonResults');
    if (!results) return;
    const query = String(q || '').trim().toLowerCase();
    const added = new Set(editingPeople.map(p => p.characterId));
    const pool = (db.characters || []).filter(c => c.project === currentProjectId);
    const list = pool.filter(c => {
      if (added.has(c.id)) return false;
      if (!query) return true;
      const hay = `${c.name || ''} ${c.alias || ''} ${c.role || ''} ${c.group || ''} ${c.tags || ''}`.toLowerCase();
      return hay.includes(query);
    });
    if (!pool.length) {
      results.innerHTML = '<div class="meta">이 프로젝트에 등록된 캐릭터가 없습니다.</div>';
      return;
    }
    if (!list.length) {
      results.innerHTML = `<div class="meta">${query ? '검색 결과가 없습니다.' : '추가할 수 있는 캐릭터가 없습니다.'}</div>`;
      return;
    }
    // 문서 링크 선택 목록처럼 캐릭터 이름만 왼쪽에, 추가 표시(+)는 오른쪽에 정돈한다.
    results.innerHTML = list.slice(0, 60).map(c => `<button type="button" class="ctPersonCandidate" data-char-id="${esc(c.id)}" onclick="ctAddPerson('${c.id}')">
      <b>${esc(c.name || '이름 없음')}</b>
      <span class="ctPersonAdd" aria-hidden="true">+</span>
    </button>`).join('');
  };

  window.ctAddPerson = function (charId) {
    if (!charId || !getDoc('characters', charId)) return;
    if (!editingPeople.some(p => p.characterId === charId)) editingPeople.push({ characterId: charId, note: '' });
    const search = document.getElementById('ctPersonSearch');
    if (search) search.value = '';
    ctRenderPeopleRows();
    window.ctFilterPersonCandidates('');
  };

  window.ctRemovePerson = function (charId) {
    editingPeople = editingPeople.filter(p => p.characterId !== charId);
    ctRenderPeopleRows();
    window.ctFilterPersonCandidates(document.getElementById('ctPersonSearch')?.value || '');
  };

  window.ctUpdatePersonNote = function (charId, value) {
    const p = editingPeople.find(x => x.characterId === charId);
    if (p) p.note = String(value || '');
  };

  function ctCollectPeopleFromEditor() {
    const box = document.getElementById('ctEventPeopleBox');
    if (!box) return null;
    const rows = [...box.querySelectorAll('.ctPersonRow')];
    return rows.map(row => ({
      characterId: row.getAttribute('data-char-id') || '',
      note: (row.querySelector('.ctPersonNote')?.value || '').trim()
    })).filter(r => r.characterId && getDoc('characters', r.characterId));
  }

  window.ctJumpFromEventEditor = async function (charId) {
    const box = document.getElementById('ctEventPeopleBox');
    if (!box) return;
    const title = v('lttitle').trim();
    if (!title) { alert('사건 제목을 먼저 입력해 주세요.'); return; }
    const eventId = ctCurrentEventIdFromModal();
    if (!eventId) { alert('사건을 먼저 저장해 주세요.'); return; }
    state.pendingJump = { charId, eventId };
    await window.saveTimeline(eventId);
  };

  function ctInjectEventEditor(obj) {
    const card = document.getElementById('modalCard');
    if (!card || !document.getElementById('lttitle')) return;
    if (card.querySelector('#ctEventPeopleBox')) return;
    ctInstallStyle();
    const eventId = ctCurrentEventIdFromModal();
    editingPeople = ((obj && obj.relatedCharacters) || [])
      .filter(r => r && r.characterId && getDoc('characters', r.characterId))
      .map(r => ({ characterId: r.characterId, note: String(r.note || '') }));
    const box = document.createElement('div');
    box.className = 'linkedBox ctEventPeopleBox';
    box.id = 'ctEventPeopleBox';
    box.dataset.eventId = eventId || '';
    box.innerHTML = `<b>관련 인물</b>
      <div class="meta">이 사건에 등장하거나 연관된 캐릭터를 추가하세요. 한 줄 설명을 비워 두면 그 캐릭터의 별칭·역할이 기본으로 표시됩니다. <b>[이동]</b>을 누르면 그 캐릭터의 개별 타임라인으로 넘어갑니다.</div>
      <div id="ctPeopleRows" class="ctPeopleRows stack"></div>
      <div class="ctPersonSearchWrap">
        <input id="ctPersonSearch" class="ctPersonSearch" type="search" placeholder="캐릭터 검색해서 추가..." oninput="ctFilterPersonCandidates(this.value)" autocomplete="off">
        <div id="ctPersonResults" class="ctPersonResults"></div>
      </div>`;
    const foot = card.querySelector('.stack > .right:last-child');
    if (foot) foot.before(box); else card.appendChild(box);
    ctRenderPeopleRows();
    window.ctFilterPersonCandidates('');
    try { enhanceAllSelects(card); } catch (_) { }
  }

  /* ------------------------------------------------------------------ *
   *  전체 타임라인 사건 상세 — 관련 인물 + 연동된 개별 항목
   * ------------------------------------------------------------------ */
  function ctEventDetailExtras(x) {
    const card = document.getElementById('modalCard');
    if (!card) return;
    card.querySelectorAll('.ctEventDetailSection').forEach(el => el.remove());
    const foot = card.querySelector('.detailFooter');
    const people = ((x.relatedCharacters || []).filter(r => r && r.characterId && getDoc('characters', r.characterId)));
    const sec = document.createElement('div');
    sec.className = 'detailSection ctEventDetailSection';
    const rowsHtml = people.map(r => {
      const c = getDoc('characters', r.characterId);
      const note = String(r.note || '').trim();
      const desc = note || ctDefaultCharDesc(c);
      const linkedCount = (db.characterTimelines || []).filter(e => e.project === currentProjectId && e.characterId === c.id && e.relatedEventId === x.id).length;
      return `<div class="ctPersonRowDetail" data-char-id="${esc(c.id)}">
        <div class="ctPersonMain"><b>${esc(c.name || '이름 없음')}</b><div class="meta">${esc(desc)}${linkedCount ? ` · 개별 항목 ${linkedCount}개` : ''}</div></div>
        <button type="button" class="ctMoveBtn" onclick="ctJumpFromEvent('${c.id}','${x.id}')">이동</button>
      </div>`;
    }).join('');
    sec.innerHTML = `<div class="detailLabel">관련 인물</div>${people.length ? `<div class="stack">${rowsHtml}</div>` : '<div class="meta">등록된 관련 인물이 없습니다. 수정에서 캐릭터를 추가할 수 있습니다.</div>'}`;
    if (foot) foot.before(sec); else card.appendChild(sec);

    const relatedEntries = (db.characterTimelines || []).filter(e => e.project === currentProjectId && e.relatedEventId === x.id && getDoc('characters', e.characterId));
    if (relatedEntries.length) {
      const byChar = new Map();
      for (const e of relatedEntries) {
        if (!byChar.has(e.characterId)) byChar.set(e.characterId, []);
        byChar.get(e.characterId).push(e);
      }
      const sec2 = document.createElement('div');
      sec2.className = 'detailSection ctEventDetailSection';
      sec2.innerHTML = `<div class="detailLabel">개별 타임라인 연동</div>
        <div class="meta" style="margin-bottom:8px">이 사건을 '관련 사건'으로 기록한 캐릭터별 시각입니다.</div>
        <div class="stack">${[...byChar.entries()].map(([cid, arr]) => {
          const c = getDoc('characters', cid);
          return `<div class="ctLinkedRow" data-char-id="${esc(cid)}">
            <div class="ctPersonMain"><b>${esc(c ? (c.name || '이름 없음') : '삭제된 캐릭터')}</b><div class="meta">${esc(arr.map(e => e.title || '제목 없음').join(', '))}</div></div>
            <button type="button" class="ctMoveBtn" onclick="ctJumpFromEvent('${cid}','${x.id}')">보기</button>
          </div>`;
        }).join('')}</div>`;
      if (foot) foot.before(sec2); else card.appendChild(sec2);
    }
  }

  function ctTimelineVisible() {
    const view = document.getElementById('projectView');
    const pm = document.getElementById('projectTimeline');
    if (!view || !pm || view.classList.contains('hidden')) return false;
    if (view.classList.contains('studioHubLanding')) return false;
    if (view.classList.contains('studioWorkspaceDetail')) return pm.classList.contains('studioWorkspaceActive');
    return !pm.classList.contains('hidden');
  }

  /* ------------------------------------------------------------------ *
   *  기존 함수 래핑
   * ------------------------------------------------------------------ */
  (function wrapFunctions() {
    const baseNewTimeline = window.newTimeline;
    if (typeof baseNewTimeline === 'function') {
      window.newTimeline = async function (t) {
        const result = await baseNewTimeline.apply(this, arguments);
        if (!ctCanUse()) return result;
        let obj = t;
        if (typeof obj === 'string') { try { obj = decodeObj(obj); } catch (_) { obj = null; } }
        ctInjectEventEditor(obj || {});
        return result;
      };
    }

    const baseSaveTimeline = window.saveTimeline;
    if (typeof baseSaveTimeline === 'function') {
      window.saveTimeline = async function (id) {
        const related = ctCollectPeopleFromEditor();
        const before = getDoc('timeline', id);
        const beforeUpdated = before ? before.updated : undefined;
        const result = await baseSaveTimeline.apply(this, arguments);
        const savedItem = getDoc('timeline', id);
        const saved = !!savedItem && (savedItem !== before || savedItem.updated !== beforeUpdated);
        if (related !== null && ctCanUse() && saved) {
          savedItem.relatedCharacters = related;
          persist();
        }
        const pending = state.pendingJump;
        state.pendingJump = null;
        if (pending && pending.eventId === id && saved) {
          await window.ctJumpFromEvent(pending.charId, id);
        }
        return result;
      };
    }

    const baseViewDoc = window.viewDoc;
    if (typeof baseViewDoc === 'function') {
      window.viewDoc = async function (kind, id) {
        const result = await baseViewDoc.apply(this, arguments);
        if (kind !== 'timeline' || !ctCanUse()) return result;
        const x = getDoc('timeline', id);
        if (!x) return result;
        ctEventDetailExtras(x);
        return result;
      };
    }

    const baseRenderTimeline = window.renderTimeline;
    if (typeof baseRenderTimeline === 'function') {
      window.renderTimeline = async function () {
        const result = await baseRenderTimeline.apply(this, arguments);
        try {
          ctEnsureChrome();
          ctApplyModeUi();
          if (state.mode === 'individual' && ctCanUse()) await ctRenderPanel();
        } catch (_) { }
        return result;
      };
    }

    const baseSetupSections = window.setupSections;
    if (typeof baseSetupSections === 'function') {
      window.setupSections = function () {
        const result = baseSetupSections.apply(this, arguments);
        try {
          ctEnsureChrome();
          ctApplyModeUi();
          if (state.mode === 'individual') ctRenderPanel();
        } catch (_) { }
        return result;
      };
    }

    const baseOpenProject = window.openProject;
    if (typeof baseOpenProject === 'function') {
      window.openProject = function (id) {
        ctCancelBulkIfActive();
        state.mode = 'all';
        state.selectedCharId = null;
        state.highlightEventId = null;
        state.charQuery = '';
        state.pendingJump = null;
        state.lastFocusEventId = null;
        state.entrySortMode = false;
        state.groupSortMode = false;
        state.openCharGroups = new Set();
        state.lastProjectId = id;
        const result = baseOpenProject.apply(this, arguments);
        try { ctEnsureChrome(); ctApplyModeUi(); } catch (_) { }
        if (result && typeof result.then === 'function') {
          return result.then(r => { try { ctEnsureChrome(); ctApplyModeUi(); } catch (_) { } return r; });
        }
        return result;
      };
    }

    const baseCloseProject = window.closeProject;
    if (typeof baseCloseProject === 'function') {
      window.closeProject = function () {
        state.mode = 'all';
        state.selectedCharId = null;
        state.highlightEventId = null;
        state.charQuery = '';
        state.pendingJump = null;
        state.entrySortMode = false;
        state.groupSortMode = false;
        state.openCharGroups = new Set();
        state.lastProjectId = null;
        const result = baseCloseProject.apply(this, arguments);
        try { ctApplyModeUi(); } catch (_) { }
        return result;
      };
    }

    document.addEventListener('click', function (e) {
      const btn = e.target && e.target.closest ? e.target.closest('.subtabs button[data-subtab="timeline"]') : null;
      if (!btn) return;
      setTimeout(() => {
        try {
          ctEnsureChrome();
          ctApplyModeUi();
          if (state.mode === 'individual' && ctCanUse()) ctRenderPanel();
        } catch (_) { }
      }, 0);
    }, true);

    // 개별 타임라인 뒤로가기: 첫 번째는 전체 타임라인, 두 번째는 작업 공간(기존 체인).
    const prevNativeBack = window.handleNativeBack;
    window.handleNativeBack = function () {
      const modal = document.getElementById('modal');
      if (modal && !modal.classList.contains('hidden')) {
        return typeof prevNativeBack === 'function' ? prevNativeBack.apply(this, arguments) : 'handled';
      }
      const breakroom = document.getElementById('studioBreakroom');
      if (breakroom && !breakroom.classList.contains('hidden')) {
        return typeof prevNativeBack === 'function' ? prevNativeBack.apply(this, arguments) : 'handled';
      }
      if (state.mode === 'individual' && ctCanUse() && ctTimelineVisible()) {
        window.ctSetTimelineMode('all');
        return 'handled';
      }
      return typeof prevNativeBack === 'function' ? prevNativeBack.apply(this, arguments) : 'exit';
    };

    // 상단 [← 작업 공간 / 타임라인] 버튼도 개별 타임라인에서는 먼저 전체 타임라인으로 돌아간다.
    window.addEventListener('click', function (e) {
      const target = e.target;
      const backBtn = target && target.closest ? target.closest('#studioWorkspaceBack') : null;
      if (!backBtn) return;
      if (state.mode === 'individual' && ctCanUse() && ctTimelineVisible()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.ctSetTimelineMode('all');
      }
    }, true);
  })();

  /* ------------------------------------------------------------------ *
   *  초기화
   * ------------------------------------------------------------------ */
  ctEnsureChrome();
  ctApplyModeUi();

  window.csCharacterTimeline = {
    state,
    LABEL_KIND,
    ctCanUse,
    ctEnsureChrome,
    ctApplyModeUi,
    ctApplyTitleActions,
    ctArrangeTimelineLayout,
    ctTimelineVisible,
    ctRenderPanel,
    ctEventsSorted,
    ctSortedEntries,
    ctEntriesOf,
    ctDefaultCharDesc,
    ctEnsureDBShape,
    ctScrollEvent,
    ctCurrentCharGroupOrder,
    ctSaveCharGroupOrder,
    ctDecorateBulkEntries,
    getEditingPeople: () => editingPeople
  };
})();
