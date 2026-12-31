/* ===== v4.3.0 (342 script): 배경 명칭 사전 — 더보기 → 도구함 → 배경 명칭 사전 =====
   - 사용자 요청: 글 쓸 때 배경 소품·구조물의 정확한 한국어 명칭이 기억나지 않는다
     (예: 교탁/단상, 분필받이, 성배/향로/제단보). 100% 오프라인 사전.
   - 데이터: extras/bg-dict/bg-dict-packs.js (window.StudioBgDictPacks — 팩 객체 배열 · 45팩 1,620개).
     새 팩은 배열에 팩 객체 하나만 덧붙이면 자동으로 화면에 나타난다(모듈형 · 스크립트 수정 0).
     팩 스키마 { id, genre, label, summary, image?, entries[] } · 항목 스키마 { id, genre, pack, name, desc, synonyms[], tip }.
     image 는 팩별 대표 일러스트(images/<팩 id>.webp · 720×405 WebP) 상대 경로 — 선택 필드(없으면 배너·미리보기 생략).
   - 화면: 337 레이어 표에 등록된 고정 오버레이 #csBgDictLayer(뒤로가기 1회 = 닫기) ·
     입력 창 #csBgDictFormLayer(z-index 1300) · 대표 일러스트 미리보기 #csBgDictLightbox(z-index 1400) — 뒤로가기 1회에 라이트박스 먼저 닫힘.
   - 헤더(v4.3.0): 좌측 뒤로가기 + 2줄 스택(제목 / 부제 · N개 명칭) — 360px에서 잘림·밀집 없음.
   - v4.3.0 이미지 UI: 팩 선택 시 목록 맨 위 배너 카드(일러스트 + 팩 이름 + 장르 알약 + 개수) ·
     [전체]일 때 가로 스크롤 팩 도감(작은 WebP 썸네일 카드) · 배너 이미지 탭 = 전체 너비 미리보기 라이트박스 ·
     팩 도감 썸네일은 loading="lazy" decoding="async", 배너·라이트박스 대표 일러스트는 즉시 로드(decoding="async").
   - v4.3.1 이미지 경로 핫픽스: IMG_BASE 를 앞 슬래시 없는 문서 기준 상대 경로 'extras/bg-dict/' 로 바꿨다
     (v4.3.0의 '/extras/bg-dict/' 는 호스트 루트 기준이라 앱의 creative.local 가상 오리진에서는 MainActivity 가
     /extras/ 이미지를 서빙하지 않아 404 · file:///android_asset/·GitHub Pages 하위 경로에서도 깨졌다).
     이제 img.src 는 문서 위치 기준으로 풀린다 — creative.local/extras/bg-dict/images/<id>.webp ·
     file:///android_asset/extras/bg-dict/images/<id>.webp · suni-1995.github.io/Creative-Studio/extras/bg-dict/images/<id>.webp.
   - 기능: 장르 탭(전체/현대/판타지/동양·사극/내 명칭/즐겨찾기) · 팩 칩 · 명칭·설명·동의어·묘사 팁·팩 이름 검색 ·
     카드마다 한 번에 복사(토스트 피드백) · 즐겨찾기(db.bgDictFavorites) ·
     내 명칭 추가/수정/삭제(db.bgDictCustom · 기존 팩 선택 또는 새 팩 이름 직접 입력).
   - 저장: db.bgDictFavorites · db.bgDictCustom → 전체 백업(JSON/ZIP)은 db 전체 직렬화라 그대로 보존,
     normalize/emptyDB/persist 래퍼로 구버전 백업도 [] 로 보정. 프로젝트별 창작 데이터 ZIP(320)은 화이트리스트라 미포함.
   - 공개 API: window.StudioBgDict / window.csBgDictOpen / window.csBgDictClose / window.csBgDictFormClose / window.csBgDictLightboxClose. */
(function(){
'use strict';
if(window.StudioBgDict) return;

const PACK_SRC = Array.isArray(window.StudioBgDictPacks) ? window.StudioBgDictPacks : [];
const GENRES = [
  { id:'modern', label:'현대' },
  { id:'fantasy', label:'판타지' },
  { id:'eastern', label:'동양·사극' }
];
const GENRE_IDS = GENRES.map(function(g){ return g.id; });
const CUSTOM_PREFIX = 'custom:';
const FAV_KEY = 'bgDictFavorites';
const CUSTOM_KEY = 'bgDictCustom';
const CUSTOM_ID_PREFIX = 'bgc_';
const NEW_PACK = '__new__';

/* ------------------------------------------------------------------ *
 *  팩 레지스트리 (데이터 파일 → 런타임 목록)
 * ------------------------------------------------------------------ */
const IMG_BASE = 'extras/bg-dict/';
const PACKS = [];            /* [{ id, genre, label, summary, image }] */
const PACK_BY_ID = new Map();
const BUILTIN = [];          /* [{ id, genre, pack, name, desc, synonyms[], tip }] */
const BUILTIN_IDS = new Set();

for(const raw of PACK_SRC){
  if(!raw || !raw.id || !Array.isArray(raw.entries)) continue;
  const pid = String(raw.id);
  if(PACK_BY_ID.has(pid)) continue;
  const genre = GENRE_IDS.indexOf(raw.genre) >= 0 ? raw.genre : 'modern';
  const pack = { id:pid, genre:genre, label:String(raw.label || pid), summary:String(raw.summary || ''), image:(typeof raw.image === 'string' && raw.image.trim()) ? raw.image.trim() : '' };
  PACKS.push(pack);
  PACK_BY_ID.set(pid, pack);
  for(const e of raw.entries){
    if(!e || !e.name) continue;
    const id = String(e.id || (pid + '-' + (BUILTIN.length + 1)));
    if(BUILTIN_IDS.has(id)) continue;
    BUILTIN_IDS.add(id);
    BUILTIN.push({
      id:id,
      genre:GENRE_IDS.indexOf(e.genre) >= 0 ? e.genre : genre,
      pack:(e.pack != null && e.pack !== '') ? String(e.pack) : pid,
      name:String(e.name),
      desc:String(e.desc == null ? '' : e.desc),
      synonyms:Array.isArray(e.synonyms) ? e.synonyms.map(function(s){ return String(s); }) : [],
      tip:String(e.tip == null ? '' : e.tip),
      custom:false
    });
  }
}
const BUILTIN_BY_ID = new Map(BUILTIN.map(function(e){ return [e.id, e]; }));

function escp(v){
  return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){
    return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
  });
}
function cleanStr(v, max){
  const s = String(v == null ? '' : v).replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
  return max && s.length > max ? s.slice(0, max).trim() : s;
}
function uidSafe(){
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function normalizeSyn(syn){
  let arr = [];
  if(Array.isArray(syn)) arr = syn;
  else if(typeof syn === 'string') arr = syn.split(/[,\n]/);
  const out = [];
  for(const x of arr){
    const s = cleanStr(x, 40);
    if(s && out.indexOf(s) < 0) out.push(s);
  }
  return out.slice(0, 8);
}
function firstPackOfGenre(genre){
  const p = PACKS.find(function(x){ return x.genre === genre; });
  return p ? p.id : (CUSTOM_PREFIX + '기타');
}
function packById(pack){ return PACK_BY_ID.get(String(pack == null ? '' : pack)) || null; }
function packImageUrl(pack){
  const p = (pack && typeof pack === 'object') ? pack : packById(pack);
  if(!p || !p.image) return '';
  const rel = String(p.image).replace(/^\/+/, '');
  return IMG_BASE + rel;
}
function genreLabelOf(genre){
  const g = GENRES.find(function(x){ return x.id === genre; });
  return g ? g.label : '';
}
function packMeta(pack){
  const id = String(pack == null ? '' : pack);
  const p = PACK_BY_ID.get(id);
  if(p) return { id:p.id, label:p.label, genre:p.genre, builtin:true };
  const label = id.indexOf(CUSTOM_PREFIX) === 0 ? id.slice(CUSTOM_PREFIX.length) : id;
  return { id:id, label:label || '기타', genre:'', builtin:false };
}
function findPackByLabel(label){
  const t = cleanStr(label, 40);
  if(!t) return null;
  const hit = PACKS.find(function(p){ return p.label === t; });
  if(hit) return hit.id;
  for(const c of customEntries()){
    const m = packMeta(c.pack);
    if(m.label === t) return c.pack;
  }
  return CUSTOM_PREFIX + t;
}

/* ------------------------------------------------------------------ *
 *  db 접근 · 정규화 (전체 백업/복원 보존 · 구버전 호환)
 * ------------------------------------------------------------------ */
function dbRef(){
  try{ if(typeof db !== 'undefined' && db && typeof db === 'object') return db; }catch(_){ }
  return null;
}
function ensureDbShape(d){
  const t = d || dbRef();
  if(!t) return null;
  if(!Array.isArray(t[FAV_KEY])) t[FAV_KEY] = [];
  if(!Array.isArray(t[CUSTOM_KEY])) t[CUSTOM_KEY] = [];
  return t;
}
function normalizeCustom(raw, seen){
  if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const name = cleanStr(raw.name, 60);
  if(!name) return null;
  let id = cleanStr(raw.id, 60);
  if(!id || seen.has(id) || BUILTIN_IDS.has(id)) id = CUSTOM_ID_PREFIX + uidSafe();
  while(seen.has(id) || BUILTIN_IDS.has(id)) id = CUSTOM_ID_PREFIX + uidSafe();
  seen.add(id);
  const packRaw = cleanStr(raw.pack, 60);
  const genre = GENRE_IDS.indexOf(raw.genre) >= 0 ? raw.genre
    : (PACK_BY_ID.get(packRaw) ? PACK_BY_ID.get(packRaw).genre : 'modern');
  const pack = packRaw || firstPackOfGenre(genre);
  const now = Date.now();
  const createdAt = Number(raw.createdAt) || now;
  const updatedAt = Number(raw.updatedAt) || createdAt;
  return {
    id:id, genre:genre, pack:pack, name:name,
    desc:cleanStr(raw.desc, 200),
    synonyms:normalizeSyn(raw.synonyms),
    tip:cleanStr(raw.tip, 240),
    createdAt:createdAt, updatedAt:updatedAt
  };
}
function normalizeBgDict(d){
  if(!d || typeof d !== 'object') return d;
  const seen = new Set();
  const out = [];
  const src = Array.isArray(d[CUSTOM_KEY]) ? d[CUSTOM_KEY] : [];
  for(const raw of src){
    const c = normalizeCustom(raw, seen);
    if(c) out.push(c);
  }
  d[CUSTOM_KEY] = out;
  const valid = new Set(BUILTIN_IDS);
  for(const c of out) valid.add(c.id);
  const favs = [];
  const favSeen = new Set();
  const fsrc = Array.isArray(d[FAV_KEY]) ? d[FAV_KEY] : [];
  for(const f of fsrc){
    const id = String(f == null ? '' : f);
    if(!id || favSeen.has(id) || !valid.has(id)) continue;
    favSeen.add(id);
    favs.push(id);
  }
  d[FAV_KEY] = favs;
  return d;
}

/* ------------------------------------------------------------------ *
 *  목록 읽기
 * ------------------------------------------------------------------ */
function customEntries(){
  const d = ensureDbShape();
  if(!d) return [];
  const out = [];
  for(const c of d[CUSTOM_KEY]){
    if(!c || !c.id) continue;
    out.push({
      id:c.id, genre:c.genre, pack:c.pack, name:c.name,
      desc:c.desc || '', synonyms:Array.isArray(c.synonyms) ? c.synonyms.slice() : [],
      tip:c.tip || '', custom:true, createdAt:c.createdAt, updatedAt:c.updatedAt
    });
  }
  return out;
}
function allEntries(){
  return BUILTIN.concat(customEntries());
}
function findEntry(id){
  const key = String(id == null ? '' : id);
  if(BUILTIN_BY_ID.has(key)) return BUILTIN_BY_ID.get(key);
  return customEntries().find(function(e){ return e.id === key; }) || null;
}
function favSet(){
  const d = ensureDbShape();
  return new Set(d ? d[FAV_KEY] : []);
}
function isFavorite(id){ return favSet().has(String(id == null ? '' : id)); }
function saveDb(){
  try{ if(typeof window.persist === 'function') window.persist(); }catch(_){ }
}

/* ------------------------------------------------------------------ *
 *  상태 · 검색/필터
 * ------------------------------------------------------------------ */
const state = { genre:'all', pack:'all', query:'', editingId:null, formOpen:false };
let layer = null;
let formLayer = null;
let toastTimer = 0;

function haystack(e){
  const p = packMeta(e.pack);
  return [e.name, e.desc, (e.synonyms || []).join(' '), e.tip, p.label].join(' ').toLowerCase();
}
function queryTokens(q){
  return String(q == null ? '' : q).trim().toLowerCase().split(/\s+/).filter(Boolean);
}
function matchesTab(e, tab){
  if(tab === 'all') return true;
  if(tab === '__custom__') return !!e.custom;
  if(tab === '__fav__') return favSet().has(e.id);
  return e.genre === tab;
}
function scopeEntries(){
  const all = allEntries();
  if(state.genre === 'all') return all;
  if(state.genre === '__custom__') return all.filter(function(e){ return e.custom; });
  if(state.genre === '__fav__'){ const favs = favSet(); return all.filter(function(e){ return favs.has(e.id); }); }
  return all.filter(function(e){ return e.genre === state.genre; });
}
function packChipsForScope(){
  const base = scopeEntries();
  const counts = new Map();
  for(const e of base) counts.set(e.pack, (counts.get(e.pack) || 0) + 1);
  const out = [];
  for(const p of PACKS){
    if(counts.has(p.id)) out.push({ id:p.id, label:p.label, count:counts.get(p.id) });
  }
  const extras = [];
  for(const k of counts.keys()) if(!PACK_BY_ID.has(k)) extras.push(k);
  extras.sort(function(a, b){ return packMeta(a).label.localeCompare(packMeta(b).label, 'ko'); });
  for(const k of extras) out.push({ id:k, label:packMeta(k).label, count:counts.get(k) });
  return { total:base.length, chips:out };
}
function filtered(){
  let list = scopeEntries();
  if(state.pack !== 'all') list = list.filter(function(e){ return e.pack === state.pack; });
  const tokens = queryTokens(state.query);
  if(tokens.length){
    list = list.filter(function(e){
      const hay = haystack(e);
      return tokens.every(function(t){ return hay.indexOf(t) >= 0; });
    });
  }
  return list;
}

/* ------------------------------------------------------------------ *
 *  DOM — 오버레이 레이어
 * ------------------------------------------------------------------ */
function buildLayer(){
  const el = document.createElement('div');
  el.id = 'csBgDictLayer';
  el.className = 'csBgDictLayer';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', '배경 명칭 사전');
  el.innerHTML =
    '<div class="csBgDictPanel">'
    + '<div class="csBgDictHead">'
    +   '<button type="button" class="csBgDictBack" id="csBgDictBack" aria-label="도구함으로 돌아가기">‹</button>'
    +   '<div class="csBgDictHeadText"><h2>배경 명칭 사전</h2><p class="csBgDictSub">장면·배경 소품의 정확한 이름 찾기 · <span class="csBgDictCount" id="csBgDictCount"></span></p></div>'
    + '</div>'
    + '<div class="csBgDictTools">'
    +   '<div class="csBgDictSearchRow">'
    +     '<input id="csBgDictSearch" type="search" placeholder="명칭·설명·동의어·묘사 팁 검색" aria-label="배경 명칭 검색" autocomplete="off" spellcheck="false">'
    +     '<button type="button" class="csBgDictAddBtn" id="csBgDictAddBtn">＋ 내 명칭</button>'
    +   '</div>'
    +   '<div class="csBgDictTabs" id="csBgDictTabs" role="tablist" aria-label="장르"></div>'
    +   '<div class="csBgDictPacks" id="csBgDictPacks" role="group" aria-label="배경 팩"></div>'
    + '</div>'
    + '<div id="csBgDictList" class="csBgDictList" aria-live="polite"></div>'
    + '<div id="csBgDictToast" class="csBgDictToast" role="status" aria-live="polite"></div>'
    + '</div>';
  layer = el;
  document.body.appendChild(el);

  el.querySelector('#csBgDictBack').addEventListener('click', function(ev){ ev.preventDefault(); close(); });
  el.querySelector('#csBgDictSearch').addEventListener('input', function(ev){
    state.query = String(ev.target.value || '');
    renderList();
  });
  el.querySelector('#csBgDictAddBtn').addEventListener('click', function(ev){ ev.preventDefault(); openForm(null); });
  el.querySelector('#csBgDictTabs').addEventListener('click', function(ev){
    const t = ev.target.closest('[data-bg-tab]');
    if(!t) return;
    setGenre(t.getAttribute('data-bg-tab'));
  });
  el.querySelector('#csBgDictPacks').addEventListener('click', function(ev){
    const c = ev.target.closest('[data-bg-pack]');
    if(!c) return;
    setPack(c.getAttribute('data-bg-pack'));
  });
  el.querySelector('#csBgDictList').addEventListener('click', function(ev){
    const go = ev.target.closest('[data-bg-gopack]');
    if(go){ ev.preventDefault(); setPack(go.getAttribute('data-bg-gopack')); return; }
    const lb = ev.target.closest('[data-bg-lightbox]');
    if(lb){ ev.preventDefault(); openLightbox(lb.getAttribute('data-bg-lightbox')); return; }
    const fav = ev.target.closest('[data-bg-fav]');
    if(fav){ ev.preventDefault(); toggleFavorite(fav.getAttribute('data-bg-fav')); return; }
    const copy = ev.target.closest('[data-bg-copy]');
    if(copy){ ev.preventDefault(); copyEntry(copy.getAttribute('data-bg-copy')); return; }
    const edit = ev.target.closest('[data-bg-edit]');
    if(edit){ ev.preventDefault(); openForm(edit.getAttribute('data-bg-edit')); return; }
    const del = ev.target.closest('[data-bg-del]');
    if(del){ ev.preventDefault(); removeCustom(del.getAttribute('data-bg-del')); return; }
  });
  renderAll();
  return el;
}

function renderTabs(){
  if(!layer) return;
  const host = layer.querySelector('#csBgDictTabs');
  if(!host) return;
  const all = allEntries();
  const favCount = favSet().size;
  const customCount = all.filter(function(e){ return e.custom; }).length;
  const defs = [
    ['all', '전체', all.length],
    ['modern', '현대', all.filter(function(e){ return e.genre === 'modern'; }).length],
    ['fantasy', '판타지', all.filter(function(e){ return e.genre === 'fantasy'; }).length],
    ['eastern', '동양·사극', all.filter(function(e){ return e.genre === 'eastern'; }).length],
    ['__custom__', '내 명칭', customCount],
    ['__fav__', '즐겨찾기', favCount]
  ];
  host.innerHTML = defs.map(function(d){
    const active = state.genre === d[0];
    return '<button type="button" class="csBgDictTab' + (active ? ' active' : '') + '" role="tab" aria-selected="' + (active ? 'true' : 'false') + '" data-bg-tab="' + escp(d[0]) + '">'
      + escp(d[1]) + ' <span class="csBgDictTabCount">' + d[2] + '</span></button>';
  }).join('');
}
function renderPacks(){
  if(!layer) return;
  const host = layer.querySelector('#csBgDictPacks');
  if(!host) return;
  const info = packChipsForScope();
  const ids = info.chips.map(function(c){ return c.id; });
  if(state.pack !== 'all' && ids.indexOf(state.pack) < 0) state.pack = 'all';
  let html = '<button type="button" class="csBgDictPack' + (state.pack === 'all' ? ' active' : '') + '" data-bg-pack="all" aria-pressed="' + (state.pack === 'all' ? 'true' : 'false') + '">전체 <span class="csBgDictPackCount">' + info.total + '</span></button>';
  html += info.chips.map(function(c){
    const active = state.pack === c.id;
    return '<button type="button" class="csBgDictPack' + (active ? ' active' : '') + '" data-bg-pack="' + escp(c.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">'
      + escp(c.label) + ' <span class="csBgDictPackCount">' + c.count + '</span></button>';
  }).join('');
  host.innerHTML = html;
}
function cardHtml(e){
  const fav = isFavorite(e.id);
  const meta = packMeta(e.pack);
  const genreLabel = (GENRES.find(function(g){ return g.id === e.genre; }) || {}).label || '';
  return '<article class="csBgDictCard' + (e.custom ? ' custom' : '') + '" data-bg-entry="' + escp(e.id) + '" data-bg-pack="' + escp(e.pack) + '">'
    + '<div class="csBgDictCardTop">'
    +   '<div class="csBgDictCardTitles">'
    +     '<div class="csBgDictBadges"><span class="csBgDictPackBadge">' + escp(meta.label) + '</span>'
    +       (e.custom ? '<span class="csBgDictCustomBadge">내 명칭</span>' : '<span class="csBgDictGenreBadge" data-genre="' + escp(e.genre) + '">' + escp(genreLabel) + '</span>')
    +     '</div>'
    +     '<h3 class="csBgDictName">' + escp(e.name) + '</h3>'
    +   '</div>'
    +   '<div class="csBgDictCardActions">'
    +     '<button type="button" class="csBgDictFav' + (fav ? ' active' : '') + '" data-bg-fav="' + escp(e.id) + '" aria-pressed="' + (fav ? 'true' : 'false') + '" aria-label="' + escp(e.name) + ' 즐겨찾기 ' + (fav ? '해제' : '추가') + '">' + (fav ? '★' : '☆') + '</button>'
    +     '<button type="button" class="csBgDictCopy" data-bg-copy="' + escp(e.id) + '" aria-label="' + escp(e.name) + ' 복사">복사</button>'
    +   '</div>'
    + '</div>'
    + (e.desc ? '<p class="csBgDictDesc">' + escp(e.desc) + '</p>' : '')
    + ((e.synonyms && e.synonyms.length)
        ? '<div class="csBgDictSynonyms"><span class="csBgDictLabel">동의어</span>' + e.synonyms.map(function(s){ return '<span class="csBgDictSyn">' + escp(s) + '</span>'; }).join('') + '</div>'
        : '')
    + (e.tip ? '<p class="csBgDictTip"><b>묘사 팁</b> ' + escp(e.tip) + '</p>' : '')
    + (e.custom
        ? '<div class="csBgDictCustomRow"><button type="button" class="csBgDictEditBtn" data-bg-edit="' + escp(e.id) + '">수정</button><button type="button" class="csBgDictDelBtn" data-bg-del="' + escp(e.id) + '">삭제</button></div>'
        : '')
    + '</article>';
}
/* ------------------------------------------------------------------ *
 *  v4.3.0 — 팩 대표 일러스트 배너 · 전체 팩 도감 · 미리보기 라이트박스
 * ------------------------------------------------------------------ */
let lightbox = null;
let lightboxPackId = null;
function packEntryCount(packId){
  let n = 0;
  for(const e of BUILTIN) if(e.pack === packId) n++;
  for(const c of customEntries()) if(c.pack === packId) n++;
  return n;
}
function bannerHtml(p, count){
  const url = packImageUrl(p);
  if(!url) return '';
  return '<div class="csBgDictBanner" data-bg-banner="' + escp(p.id) + '">'
    + '<button type="button" class="csBgDictBannerMedia" data-bg-lightbox="' + escp(p.id) + '" aria-label="' + escp(p.label) + ' 대표 일러스트 크게 보기">'
    +   '<img class="csBgDictBannerImg" src="' + escp(url) + '" alt="' + escp(p.label) + ' 대표 일러스트" loading="eager" decoding="async">'
    +   '<span class="csBgDictBannerShade" aria-hidden="true"></span>'
    +   '<span class="csBgDictBannerZoom" aria-hidden="true">⤢ 크게 보기</span>'
    +   '<span class="csBgDictBannerOverlay">'
    +     '<span class="csBgDictBannerPill" data-genre="' + escp(p.genre) + '">' + escp(genreLabelOf(p.genre)) + '</span>'
    +     '<span class="csBgDictBannerTitle">' + escp(p.label) + '</span>'
    +     '<span class="csBgDictBannerMeta">' + escp(p.summary) + ' · ' + count + '개 명칭</span>'
    +   '</span>'
    + '</button>'
    + '</div>';
}
function peekHtml(chips){
  const items = chips.filter(function(c){ return !!packImageUrl(c.id); });
  if(items.length < 2) return '';
  return '<div class="csBgDictPeekWrap" data-bg-peek>'
    + '<div class="csBgDictPeekHead"><span class="csBgDictPeekTitle">배경 팩 도감</span><span class="csBgDictPeekHint">팩을 고르면 대표 일러스트와 명칭이 열려요</span></div>'
    + '<div class="csBgDictPeek">'
    + items.map(function(c){
        const p = packById(c.id);
        return '<button type="button" class="csBgDictPeekCard" data-bg-gopack="' + escp(p.id) + '" aria-label="' + escp(p.label) + ' 팩 열기">'
          + '<img class="csBgDictPeekImg" src="' + escp(packImageUrl(p)) + '" alt="' + escp(p.label) + ' 대표 일러스트" loading="lazy" decoding="async">'
          + '<span class="csBgDictPeekLabel">' + escp(p.label) + '</span>'
          + '<span class="csBgDictPeekCount">' + c.count + '</span>'
          + '</button>';
      }).join('')
    + '</div></div>';
}
function openLightbox(packId){
  const p = packById(packId);
  const url = p ? packImageUrl(p) : '';
  if(!p || !url) return false;
  closeLightbox();
  const el = document.createElement('div');
  el.id = 'csBgDictLightbox';
  el.className = 'csBgDictLightbox';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', p.label + ' 대표 일러스트 미리보기');
  el.innerHTML =
    '<div class="csBgDictLightboxCard">'
    + '<button type="button" class="csBgDictLightboxClose" id="csBgDictLightboxClose" aria-label="미리보기 닫기">✕</button>'
    + '<img class="csBgDictLightboxImg" src="' + escp(url) + '" alt="' + escp(p.label) + ' 대표 일러스트" decoding="async">'
    + '<div class="csBgDictLightboxCap"><span class="csBgDictLightboxTitle">' + escp(p.label) + '</span><span class="csBgDictLightboxMeta">' + escp(genreLabelOf(p.genre)) + ' · ' + packEntryCount(p.id) + '개 명칭</span></div>'
    + '</div>';
  el.addEventListener('click', function(ev){
    if(ev.target === el){ ev.preventDefault(); closeLightbox(); return; }
    const c = ev.target.closest('#csBgDictLightboxClose');
    if(c){ ev.preventDefault(); closeLightbox(); }
  });
  document.body.appendChild(el);
  lightbox = el;
  lightboxPackId = p.id;
  return true;
}
function closeLightbox(){
  if(!lightbox){ lightboxPackId = null; return false; }
  try{ lightbox.remove(); }catch(_){ }
  lightbox = null;
  lightboxPackId = null;
  return true;
}
function isLightboxOpen(){ return !!lightbox; }

function renderList(){
  if(!layer) return;
  const listEl = layer.querySelector('#csBgDictList');
  const countEl = layer.querySelector('#csBgDictCount');
  if(!listEl) return;
  const rows = filtered();
  if(countEl) countEl.textContent = rows.length + '개 명칭';
  const q = String(state.query || '').trim();
  let head = '';
  if(state.pack !== 'all'){
    const sel = packById(state.pack);
    if(sel) head = bannerHtml(sel, rows.length);
  } else if(!q){
    head = peekHtml(packChipsForScope().chips);
  }
  listEl.innerHTML = head + (rows.length
    ? rows.map(cardHtml).join('')
    : '<div class="empty csBgDictEmpty">조건에 맞는 명칭이 없습니다.<br>검색어를 바꾸거나 다른 장르·팩을 골라 보세요.</div>');
}
function renderAll(){
  renderTabs();
  renderPacks();
  renderList();
}

/* ------------------------------------------------------------------ *
 *  필터 · 즐겨찾기 · 복사
 * ------------------------------------------------------------------ */
function scrollListTop(){
  if(!layer) return;
  try{ const list = layer.querySelector('#csBgDictList'); if(list) list.scrollTop = 0; }catch(_){ }
}
function setGenre(tab){
  state.genre = String(tab || 'all');
  if(['all', 'modern', 'fantasy', 'eastern', '__custom__', '__fav__'].indexOf(state.genre) < 0) state.genre = 'all';
  state.pack = 'all';
  renderAll();
  scrollListTop();
}
function setPack(pack){
  state.pack = String(pack || 'all');
  renderPacks();
  renderList();
  scrollListTop();
}
function setQuery(q){
  state.query = String(q == null ? '' : q);
  if(layer){ const s = layer.querySelector('#csBgDictSearch'); if(s) s.value = state.query; }
  renderList();
}
function showToast(msg){
  if(!layer) return;
  const t = layer.querySelector('#csBgDictToast');
  if(!t) return;
  t.textContent = String(msg || '');
  t.classList.add('show');
  if(toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){
    if(!t) return;
    t.classList.remove('show');
    toastTimer = 0;
  }, 1600);
}
function toggleFavorite(id){
  const e = findEntry(id);
  if(!e) return false;
  const d = ensureDbShape();
  if(!d) return false;
  const key = e.id;
  const idx = d[FAV_KEY].indexOf(key);
  if(idx >= 0) d[FAV_KEY].splice(idx, 1);
  else d[FAV_KEY].push(key);
  saveDb();
  renderTabs();
  renderList();
  return idx < 0;
}
function copyText(text){
  const t = String(text == null ? '' : text);
  try{
    if(window.navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function'){
      const p = navigator.clipboard.writeText(t);
      if(p && typeof p.catch === 'function') p.catch(function(){ });
      return true;
    }
  }catch(_){ }
  try{
    const ta = document.createElement('textarea');
    ta.value = t;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    document.body.appendChild(ta);
    let ok = false;
    try{ ta.select(); ok = !!(document.execCommand && document.execCommand('copy')); }catch(_){ }
    try{ document.body.removeChild(ta); }catch(_){ }
    return !!ok;
  }catch(_){ return false; }
}
function copyEntry(id){
  const e = findEntry(id);
  if(!e) return false;
  const text = e.name;
  copyText(text);
  showToast('‘' + text + '’ 복사했어요');
  return text;
}

/* ------------------------------------------------------------------ *
 *  내 명칭 추가 / 수정 / 삭제 (db.bgDictCustom)
 * ------------------------------------------------------------------ */
function packOptionsHtml(genre, selectedPack){
  let html = '';
  for(const p of PACKS){
    if(p.genre !== genre) continue;
    html += '<option value="' + escp(p.id) + '"' + (p.id === selectedPack ? ' selected' : '') + '>' + escp(p.label) + '</option>';
  }
  /* 이미 다른 사용자가 만든 같은 장르의 내 팩도 고를 수 있게 */
  const seen = new Set();
  for(const c of customEntries()){
    if(c.genre !== genre || PACK_BY_ID.has(c.pack) || seen.has(c.pack)) continue;
    seen.add(c.pack);
    html += '<option value="' + escp(c.pack) + '"' + (c.pack === selectedPack ? ' selected' : '') + '>' + escp(packMeta(c.pack).label) + '</option>';
  }
  html += '<option value="' + NEW_PACK + '"' + (selectedPack === NEW_PACK ? ' selected' : '') + '>＋ 새 팩 이름 직접 입력</option>';
  return html;
}
function openForm(id){
  const d = ensureDbShape();
  if(!d) return false;
  const editing = id ? findEntry(id) : null;
  const isEdit = !!(editing && editing.custom);
  state.editingId = isEdit ? editing.id : null;
  state.formOpen = true;
  if(formLayer){ try{ formLayer.remove(); }catch(_){ } formLayer = null; }

  let genre = GENRE_IDS.indexOf(state.genre) >= 0 ? state.genre : 'modern';
  let pack = 'all';
  if(isEdit){
    genre = editing.genre;
    pack = PACK_BY_ID.has(editing.pack) ? editing.pack : NEW_PACK;
  }else if(state.pack !== 'all'){
    const pm = packMeta(state.pack);
    if(PACK_BY_ID.has(state.pack)){ pack = state.pack; genre = pm.genre; }
    else { genre = (GENRE_IDS.indexOf(state.genre) >= 0) ? state.genre : 'modern'; pack = NEW_PACK; }
  }
  if(pack === 'all'){
    pack = PACK_BY_ID.has(state.pack) ? state.pack : firstPackOfGenre(genre);
  }
  const newPackName = (isEdit && !PACK_BY_ID.has(editing.pack)) ? packMeta(editing.pack).label : (state.pack !== 'all' && !PACK_BY_ID.has(state.pack) ? packMeta(state.pack).label : '');

  const fl = document.createElement('div');
  fl.id = 'csBgDictFormLayer';
  fl.className = 'csBgDictFormLayer';
  fl.setAttribute('role', 'dialog');
  fl.setAttribute('aria-modal', 'true');
  fl.setAttribute('aria-label', isEdit ? '내 명칭 수정' : '내 명칭 추가');
  fl.innerHTML =
    '<div class="csBgDictFormCard">'
    + '<h3 id="csBgDictFormTitle">' + (isEdit ? '내 명칭 수정' : '내 명칭 추가') + '</h3>'
    + '<label class="csBgDictField"><span>명칭 <b>*</b></span><input id="csBgDictFormName" type="text" maxlength="60" placeholder="예: 교탁" value="' + escp(isEdit ? editing.name : '') + '" autocomplete="off"></label>'
    + '<div class="csBgDictFormRow">'
    +   '<label class="csBgDictField"><span>장르</span><select id="csBgDictFormGenre">'
    +     GENRES.map(function(g){ return '<option value="' + g.id + '"' + (g.id === genre ? ' selected' : '') + '>' + escp(g.label) + '</option>'; }).join('')
    +   '</select></label>'
    +   '<label class="csBgDictField"><span>배경 팩</span><select id="csBgDictFormPack">' + packOptionsHtml(genre, pack) + '</select></label>'
    + '</div>'
    + '<label class="csBgDictField' + (pack === NEW_PACK ? '' : ' hidden') + '" id="csBgDictFormNewPackWrap"><span>새 팩 이름</span><input id="csBgDictFormNewPack" type="text" maxlength="40" placeholder="예: 방송국·스튜디오" value="' + escp(newPackName) + '" autocomplete="off"></label>'
    + '<label class="csBgDictField"><span>한 줄 설명</span><input id="csBgDictFormDesc" type="text" maxlength="200" placeholder="어떤 물건인지 짧게" value="' + escp(isEdit ? editing.desc : '') + '" autocomplete="off"></label>'
    + '<label class="csBgDictField"><span>동의어 · 비슷한 말</span><input id="csBgDictFormSynonyms" type="text" maxlength="200" placeholder="쉼표로 구분 (예: 교단, 선생님 책상)" value="' + escp(isEdit ? (editing.synonyms || []).join(', ') : '') + '" autocomplete="off"></label>'
    + '<label class="csBgDictField"><span>묘사 팁</span><input id="csBgDictFormTip" type="text" maxlength="240" placeholder="문장에 쓸 때의 짧은 예" value="' + escp(isEdit ? editing.tip : '') + '" autocomplete="off"></label>'
    + '<div id="csBgDictFormMsg" class="csBgDictFormMsg" role="alert"></div>'
    + '<div class="csBgDictFormActions"><button type="button" id="csBgDictFormCancel">취소</button><button type="button" class="primary" id="csBgDictFormSave">저장</button></div>'
    + '</div>';
  formLayer = fl;
  document.body.appendChild(fl);

  const genreSel = fl.querySelector('#csBgDictFormGenre');
  const packSel = fl.querySelector('#csBgDictFormPack');
  const newWrap = fl.querySelector('#csBgDictFormNewPackWrap');
  const newInput = fl.querySelector('#csBgDictFormNewPack');
  genreSel.addEventListener('change', function(){
    const g = genreSel.value;
    const current = packSel.value;
    let keep = PACK_BY_ID.has(current) && PACK_BY_ID.get(current).genre === g ? current : NEW_PACK;
    if(keep === NEW_PACK) keep = firstPackOfGenre(g);
    packSel.innerHTML = packOptionsHtml(g, keep);
    newWrap.classList.toggle('hidden', packSel.value !== NEW_PACK);
  });
  packSel.addEventListener('change', function(){
    newWrap.classList.toggle('hidden', packSel.value !== NEW_PACK);
    if(packSel.value === NEW_PACK) try{ newInput.focus(); }catch(_){ }
  });
  fl.querySelector('#csBgDictFormCancel').addEventListener('click', function(ev){ ev.preventDefault(); closeForm(true); });
  fl.querySelector('#csBgDictFormSave').addEventListener('click', function(ev){ ev.preventDefault(); submitForm(); });
  fl.addEventListener('keydown', function(ev){
    if(!ev || ev.key !== 'Escape' || ev.defaultPrevented) return;
    ev.preventDefault(); ev.stopPropagation(); closeForm(true);
  }, true);
  fl.addEventListener('click', function(ev){ if(ev.target === fl) closeForm(true); });
  try{ fl.querySelector('#csBgDictFormName').focus(); }catch(_){ }
  return true;
}
function closeForm(silent){
  if(!formLayer){ state.formOpen = false; return false; }
  try{ formLayer.remove(); }catch(_){ }
  formLayer = null;
  state.formOpen = false;
  state.editingId = null;
  if(!silent) renderAll();
  return true;
}
function setFormMsg(msg){
  if(!formLayer) return;
  const m = formLayer.querySelector('#csBgDictFormMsg');
  if(m) m.textContent = String(msg || '');
}
function submitForm(){
  if(!formLayer) return false;
  const name = cleanStr(formLayer.querySelector('#csBgDictFormName').value, 60);
  const genre = GENRE_IDS.indexOf(formLayer.querySelector('#csBgDictFormGenre').value) >= 0 ? formLayer.querySelector('#csBgDictFormGenre').value : 'modern';
  const packSel = formLayer.querySelector('#csBgDictFormPack').value;
  let pack = packSel;
  if(packSel === NEW_PACK){
    const newName = cleanStr(formLayer.querySelector('#csBgDictFormNewPack').value, 40);
    if(!newName){ setFormMsg('새 팩 이름을 입력해 주세요.'); return false; }
    pack = findPackByLabel(newName);
  }
  if(!name){ setFormMsg('명칭을 입력해 주세요.'); return false; }
  const payload = {
    name:name, genre:genre, pack:pack,
    desc:cleanStr(formLayer.querySelector('#csBgDictFormDesc').value, 200),
    synonyms:normalizeSyn(formLayer.querySelector('#csBgDictFormSynonyms').value),
    tip:cleanStr(formLayer.querySelector('#csBgDictFormTip').value, 240)
  };
  const wasEdit = !!state.editingId;
  const ok = wasEdit ? updateCustom(state.editingId, payload) : addCustom(payload);
  if(ok){
    closeForm(true);
    renderAll();
    showToast(wasEdit ? '내 명칭을 수정했어요' : '‘' + name + '’ 내 명칭을 추가했어요');
  }
  return !!ok;
}
function addCustom(data){
  const d = ensureDbShape();
  if(!d || !data) return null;
  const now = Date.now();
  const raw = {
    id:CUSTOM_ID_PREFIX + uidSafe(), genre:data.genre, pack:data.pack,
    name:data.name, desc:data.desc, synonyms:data.synonyms, tip:data.tip,
    createdAt:now, updatedAt:now
  };
  const seen = new Set(d[CUSTOM_KEY].map(function(c){ return c.id; }));
  const entry = normalizeCustom(raw, seen);
  if(!entry) return null;
  d[CUSTOM_KEY].unshift(entry);
  saveDb();
  if(layer) renderAll();
  return entry;
}
function updateCustom(id, data){
  const d = ensureDbShape();
  if(!d || !id || !data) return null;
  const key = String(id);
  const idx = d[CUSTOM_KEY].findIndex(function(c){ return c && c.id === key; });
  if(idx < 0) return null;
  const prev = d[CUSTOM_KEY][idx];
  const seen = new Set(d[CUSTOM_KEY].filter(function(c, i){ return i !== idx; }).map(function(c){ return c.id; }));
  const merged = {
    id:key, genre:data.genre, pack:data.pack, name:data.name, desc:data.desc,
    synonyms:data.synonyms, tip:data.tip,
    createdAt:prev.createdAt, updatedAt:Date.now()
  };
  const entry = normalizeCustom(merged, seen);
  if(!entry) return null;
  d[CUSTOM_KEY][idx] = entry;
  saveDb();
  if(layer) renderAll();
  return entry;
}
function removeCustom(id, skipConfirm){
  const d = ensureDbShape();
  if(!d || !id) return false;
  const key = String(id);
  const idx = d[CUSTOM_KEY].findIndex(function(c){ return c && c.id === key; });
  if(idx < 0) return false;
  const entry = d[CUSTOM_KEY][idx];
  if(!skipConfirm){
    const msg = '‘' + entry.name + '’ 내 명칭을 삭제할까요?';
    const yes = typeof window.confirm === 'function' ? window.confirm(msg) : true;
    if(!yes) return false;
  }
  d[CUSTOM_KEY].splice(idx, 1);
  const fi = d[FAV_KEY].indexOf(key);
  if(fi >= 0) d[FAV_KEY].splice(fi, 1);
  saveDb();
  if(layer){ renderAll(); showToast('내 명칭을 삭제했어요'); }
  return true;
}

/* ------------------------------------------------------------------ *
 *  열기 / 닫기
 * ------------------------------------------------------------------ */
function open(){
  normalizeBgDict(ensureDbShape());
  if(layer){ renderAll(); return true; }
  if(formLayer){ closeForm(true); }
  buildLayer();
  state.genre = 'all';
  state.pack = 'all';
  state.query = '';
  const s = layer.querySelector('#csBgDictSearch');
  if(s) s.value = '';
  document.body.classList.add('csBgDictActive');
  renderAll();
  scrollListTop();
  return true;
}
function close(){
  if(!layer && !lightbox) return false;
  closeLightbox();
  closeForm(true);
  if(layer){ try{ layer.remove(); }catch(_){ } }
  layer = null;
  document.body.classList.remove('csBgDictActive');
  if(toastTimer){ clearTimeout(toastTimer); toastTimer = 0; }
  return true;
}
function isOpen(){ return !!layer; }

/* ------------------------------------------------------------------ *
 *  전역 패치 — normalize · emptyDB · persist
 * ------------------------------------------------------------------ */
function patchGlobals(){
  try{
    const prevNorm = window.normalize;
    if(typeof prevNorm === 'function' && !prevNorm.__csBgDictPatched){
      const wrappedNorm = function(d){ return normalizeBgDict(prevNorm.apply(this, arguments)); };
      wrappedNorm.__csBgDictPatched = true;
      window.normalize = wrappedNorm;
    }
  }catch(_){ }
  try{
    const prevEmpty = window.emptyDB;
    if(typeof prevEmpty === 'function' && !prevEmpty.__csBgDictPatched){
      const wrappedEmpty = function(){
        const d = prevEmpty.apply(this, arguments);
        if(d && typeof d === 'object'){
          if(!Array.isArray(d[FAV_KEY])) d[FAV_KEY] = [];
          if(!Array.isArray(d[CUSTOM_KEY])) d[CUSTOM_KEY] = [];
        }
        return d;
      };
      wrappedEmpty.__csBgDictPatched = true;
      window.emptyDB = wrappedEmpty;
    }
  }catch(_){ }
  try{
    const prevPersist = window.persist;
    if(typeof prevPersist === 'function' && !prevPersist.__csBgDictPatched){
      const wrappedPersist = function(){
        try{ normalizeBgDict(dbRef() || {}); }catch(_){ }
        return prevPersist.apply(this, arguments);
      };
      wrappedPersist.__csBgDictPatched = true;
      window.persist = wrappedPersist;
    }
  }catch(_){ }
}
patchGlobals();
try{ ensureDbShape(); normalizeBgDict(dbRef() || {}); }catch(_){ }

/* 302 복귀 보호: 열려 있는데 목록이 비어 있으면 다시 그린다. */
function ensureRendered(){
  if(!layer) return false;
  const listEl = layer.querySelector('#csBgDictList');
  if(listEl && !listEl.children.length){ renderAll(); return true; }
  return false;
}
const prevRepair = window.studioResumeRepair;
window.studioResumeRepair = function(){
  let r = false;
  try{ r = typeof prevRepair === 'function' ? prevRepair.apply(this, arguments) : false; }catch(_){ }
  try{ ensureRendered(); }catch(_){ }
  return r;
};
document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'visible') try{ ensureRendered(); }catch(_){ } });
window.addEventListener('pageshow', function(){ try{ ensureRendered(); }catch(_){ } });

window.csBgDictOpen = open;
window.csBgDictClose = close;
window.csBgDictFormClose = function(){ return closeForm(false); };
window.csBgDictLightboxClose = closeLightbox;
window.StudioBgDict = {
  version:'4.3.1',
  GENRES:GENRES,
  packs:function(){ return PACKS.map(function(p){ return { id:p.id, genre:p.genre, label:p.label, summary:p.summary, image:p.image }; }); },
  entries:function(){ return allEntries(); },
  builtin:function(){ return BUILTIN.slice(); },
  builtinCount:BUILTIN.length,
  custom:function(){ return customEntries(); },
  favorites:function(){ return (ensureDbShape() ? ensureDbShape()[FAV_KEY] : []).slice(); },
  isFavorite:isFavorite,
  find:findEntry,
  packMeta:packMeta,
  packImage:packImageUrl,
  normalize:normalizeBgDict,
  open:open, close:close, isOpen:isOpen,
  openLightbox:openLightbox, closeLightbox:closeLightbox, isLightboxOpen:isLightboxOpen, lightboxPack:function(){ return lightboxPackId; },
  setGenre:setGenre, setPack:setPack, setQuery:setQuery,
  filtered:filtered,
  toggleFavorite:toggleFavorite,
  copyEntry:copyEntry,
  addCustom:addCustom, updateCustom:updateCustom, removeCustom:removeCustom,
  openForm:openForm, closeForm:closeForm,
  state:state
};
})();
