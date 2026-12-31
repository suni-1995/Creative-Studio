/* ===== v4.4.0 (344 script): 소재 보관함 — 더보기 → 도구함 → 소재 보관함 =====
   - 사용자 요청: 떠오른 소재를 모아 두고(보관함) → 프로젝트로 바로 보내기 · 창작 룰렛 · 창작 미션 ·
     감정·행동 묘사 사전(14감정) + 내 대사/묘사 기록. 100% 오프라인.
   - 데이터: extras/idea-vault/idea-vault-data.js (window.StudioIdeaVaultData — 룰렛 6풀 × 50 = 285개 ·
     미션 4분류 × 16 = 64개 · 14감정 × 10항목(표정 3 · 행동/몸짓 3 · 말투 2 · 묘사 예문 2) = 140개).
   - 화면: 337 레이어 표에 등록된 고정 오버레이 #csIdeaVaultLayer(z-index 1200 · 뒤로가기 1회 = 닫기).
     하위 레이어 #csIdeaVaultFormLayer(소재 등록·수정) · #csIdeaVaultSendLayer(프로젝트로 보내기 바텀시트) ·
     #csIdeaVaultLineFormLayer(내 대사/묘사 기록) — 모두 z-index 1300 · 337 등록(뒤로가기 1회에 위 레이어 먼저 닫힘).
   - 4탭: 보관함 | 룰렛 | 미션 | 묘사 사전 (상단 알약 탭 · data-iv-tab).
   - 아이콘 규칙(중요): 이 화면과 도구함 카드의 모든 아이콘은 단색 외곽선 SVG(currentColor · stroke-width 1.65 ·
     24px · fill none)만 쓴다. 컬러 이모지 금지(잠금 · 별 · 복사 · 수정 · 삭제 · 보내기 · 추가 모두 SVG).
   - 저장(db · 전체 백업에 그대로 포함 · 프로젝트별 창작 데이터 ZIP(320)은 화이트리스트라 미포함):
       db.ideaVault[]        { id, category, title, content, tags[], status:'unused'|'used', source:'manual'|'roulette'|'mission', usedIn, createdAt, updatedAt }
       db.ideaMissions[]     { id, missionId, category, prompt, combo, draft, completed, completedAt, createdAt, updatedAt }
       db.emotionUserLines[] { id, text, memo, emotions[], createdAt, updatedAt }
       db.emotionFavorites[] [entryId 또는 내 기록 id]
     normalize/emptyDB/persist 래퍼로 구버전 백업도 [] 로 보정.
   - 공개 API: window.StudioIdeaVault / window.csIdeaVaultOpen / window.csIdeaVaultClose /
     window.csIdeaVaultFormClose / window.csIdeaVaultSendClose / window.csIdeaVaultLineFormClose. */
(function(){
'use strict';
if(window.StudioIdeaVault) return;

const DATA = window.StudioIdeaVaultData || {};

/* ------------------------------------------------------------------ *
 *  단색 외곽선 SVG 아이콘 (currentColor · stroke-width 1.65)
 * ------------------------------------------------------------------ */
function svg(paths){
  return '<svg class="csIvIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + paths + '</svg>';
}
const IC = {
  chevron: svg('<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>'),
  close: svg('<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  search: svg('<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.6 15.6 4.4 4.4"/>'),
  vault: svg('<path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>'),
  character: svg('<circle cx="12" cy="8" r="3.4"/><path d="M5.2 20c.6-3.5 3.2-5.6 6.8-5.6s6.2 2.1 6.8 5.6"/>'),
  world: svg('<circle cx="12" cy="12" r="8.2"/><path d="M3.8 12h16.4M12 3.8c2.6 2.4 3.9 5.2 3.9 8.2s-1.3 5.8-3.9 8.2c-2.6-2.4-3.9-5.2-3.9-8.2S9.4 6.2 12 3.8Z"/>'),
  skill: svg('<path d="M13.2 3.4 5.6 13.5h5.4L10.8 20.6 18.4 10.5h-5.4z"/>'),
  item: svg('<path d="M6.2 9.5h11.6l1.2 10a1.4 1.4 0 0 1-1.4 1.6H6.4A1.4 1.4 0 0 1 5 19.5l1.2-10Z"/><path d="M8.6 9.5V8a3.4 3.4 0 0 1 6.8 0v1.5"/>'),
  story: svg('<path d="M12 6.6C10.4 5.3 8.3 4.7 5.6 4.8A1.5 1.5 0 0 0 4.1 6.3v10.9a1.2 1.2 0 0 0 1.3 1.2c2.4-.1 4.4.5 6.6 1.7 2.2-1.2 4.2-1.8 6.6-1.7a1.2 1.2 0 0 0 1.3-1.2V6.3a1.5 1.5 0 0 0-1.5-1.5c-2.7-.1-4.8.5-6.4 1.8Z"/><path d="M12 6.6v13.5"/>'),
  etc: svg('<path d="M4.5 12.2 11.8 4.9a1.5 1.5 0 0 1 1.1-.5h5.2a1.5 1.5 0 0 1 1.5 1.5v5.2a1.5 1.5 0 0 1-.5 1.1l-7.3 7.3a1.5 1.5 0 0 1-2.1 0l-5.2-5.2a1.5 1.5 0 0 1 0-2.1Z"/><circle cx="16.2" cy="7.8" r="1"/>'),
  lock: svg('<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'),
  unlock: svg('<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.7-1.4"/>'),
  star: svg('<path d="m12 3.8 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 17.1l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>'),
  copy: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>'),
  edit: svg('<path d="M4.5 19.5h4l10.2-10.2a1.6 1.6 0 0 0 0-2.3l-1.7-1.7a1.6 1.6 0 0 0-2.3 0L4.5 15.5z"/><path d="m13.2 6.8 4 4"/>'),
  trash: svg('<path d="M4.5 7.5h15M9.5 7.5V5.4a1.4 1.4 0 0 1 1.4-1.4h2.2a1.4 1.4 0 0 1 1.4 1.4v2.1M6.7 7.5l.9 11.1a1.6 1.6 0 0 0 1.6 1.5h5.6a1.6 1.6 0 0 0 1.6-1.5l.9-11.1M10.2 11v5.4M13.8 11v5.4"/>'),
  send: svg('<path d="M20.2 4.2 3.8 10.6l6.4 2.4 2.4 6.4z"/><path d="m10.2 13 4.8-4.8"/>'),
  dice: svg('<rect x="4" y="4" width="16" height="16" rx="3.2"/><path d="M8.6 8.6h.01M15.4 8.6h.01M12 12h.01M8.6 15.4h.01M15.4 15.4h.01"/>'),
  shuffle: svg('<path d="M4.5 7.5h3.2c4.2 0 4.6 9 8.8 9h3M16.5 13.5l3 3-3 3M4.5 16.5h3.2c1.4 0 2.4-1 3.2-2.2M14.5 8.2c.3-.4.7-.7 1.2-.7h3M16.5 4.5l3 3-3 3"/>'),
  check: svg('<path d="m5 12.5 4.4 4.4L19 7.2"/>'),
  mission: svg('<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="1"/>'),
  book: svg('<path d="M12 6.6C10.4 5.3 8.3 4.7 5.6 4.8A1.5 1.5 0 0 0 4.1 6.3v10.9a1.2 1.2 0 0 0 1.3 1.2c2.4-.1 4.4.5 6.6 1.7 2.2-1.2 4.2-1.8 6.6-1.7a1.2 1.2 0 0 0 1.3-1.2V6.3a1.5 1.5 0 0 0-1.5-1.5c-2.7-.1-4.8.5-6.4 1.8Z"/><path d="M12 6.6v13.5M7.2 8.8h2.2M7.2 11.6h2.2M14.6 8.8h2.2M14.6 11.6h2.2"/>'),
  chevronDown: svg('<path d="m6 9.5 6 6 6-6"/>'),
  chevronUp: svg('<path d="m6 14.5 6-6 6 6"/>')
};

/* ------------------------------------------------------------------ *
 *  분류 · 상수
 * ------------------------------------------------------------------ */
const CATEGORIES = [
  { id:'character', label:'캐릭터' },
  { id:'world', label:'세계관' },
  { id:'skill', label:'스킬' },
  { id:'item', label:'아이템' },
  { id:'story', label:'이야기' },
  { id:'etc', label:'기타' }
];
const CAT_BY_ID = new Map(CATEGORIES.map(function(c){ return [c.id, c]; }));
const SOURCE_LABEL = { manual:'직접 등록', roulette:'룰렛', mission:'미션' };
const STATUS_LABEL = { unused:'미사용', used:'사용함' };

const VAULT_KEY = 'ideaVault';
const MISSIONS_KEY = 'ideaMissions';
const LINES_KEY = 'emotionUserLines';
const FAV_KEY = 'emotionFavorites';

const POOLS = (Array.isArray(DATA.roulette) ? DATA.roulette : [])
  .filter(function(p){ return p && p.id && Array.isArray(p.items) && p.items.length; })
  .map(function(p){ return { id:String(p.id), label:String(p.label || p.id), items:p.items.map(String).filter(Boolean) }; });
const POOL_BY_ID = new Map(POOLS.map(function(p){ return [p.id, p]; }));

const MISSION_BANK = (Array.isArray(DATA.missions) ? DATA.missions : [])
  .filter(function(m){ return m && m.id && Array.isArray(m.items) && m.items.length; })
  .map(function(m){
    return {
      id:String(m.id), label:String(m.label || m.id),
      items:m.items.filter(function(x){ return x && x.text; }).map(function(x, i){ return { id:String(x.id || (m.id + '_' + (i + 1))), text:String(x.text) }; })
    };
  });
const MISSION_BY_ID = new Map(MISSION_BANK.map(function(m){ return [m.id, m]; }));
const MISSION_CATEGORY_IDS = MISSION_BANK.map(function(m){ return m.id; });

const EMOTIONS = (Array.isArray(DATA.emotions) ? DATA.emotions : [])
  .filter(function(e){ return e && e.id && Array.isArray(e.entries) && e.entries.length; })
  .map(function(e){
    return {
      id:String(e.id), label:String(e.label || e.id),
      entries:e.entries.filter(function(x){ return x && x.text; }).map(function(x, i){ return { id:String(x.id || (e.id + '_' + (i + 1))), kind:String(x.kind || '묘사 예문'), text:String(x.text) }; })
    };
  });
const EMOTION_BY_ID = new Map(EMOTIONS.map(function(e){ return [e.id, e]; }));
const EMOTION_LABEL = function(id){ const e = EMOTION_BY_ID.get(String(id)); return e ? e.label : ''; };
const KIND_ORDER = ['표정', '행동/몸짓', '말투', '묘사 예문'];

const BUILTIN_ENTRIES = [];
const BUILTIN_BY_ID = new Map();
for(const em of EMOTIONS){
  for(const en of em.entries){
    if(BUILTIN_BY_ID.has(en.id)) continue;
    const entry = { key:en.id, id:en.id, emotionId:em.id, emotionLabel:em.label, kind:en.kind, text:en.text, mine:false };
    BUILTIN_ENTRIES.push(entry);
    BUILTIN_BY_ID.set(en.id, entry);
  }
}

/* ------------------------------------------------------------------ *
 *  유틸
 * ------------------------------------------------------------------ */
function escp(v){
  return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){
    return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
  });
}
function cleanStr(v, max){
  const s = String(v == null ? '' : v).replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  return max && s.length > max ? s.slice(0, max).trim() : s;
}
function cleanLine(v, max){
  const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  return max && s.length > max ? s.slice(0, max).trim() : s;
}
function uidSafe(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function normalizeTags(raw){
  let arr = [];
  if(Array.isArray(raw)) arr = raw;
  else if(typeof raw === 'string') arr = raw.split(/[,\n]/);
  const out = [];
  for(const x of arr){
    const s = cleanLine(x, 30);
    if(s && out.indexOf(s) < 0) out.push(s);
  }
  return out.slice(0, 12);
}
function bodyHtmlOf(text){
  return escp(text || '').replace(/\n/g, '<br>');
}
function copyText(text){
  const t = String(text == null ? '' : text);
  try{
    if(navigator.clipboard && typeof navigator.clipboard.writeText === 'function'){
      const p = navigator.clipboard.writeText(t);
      if(p && typeof p.catch === 'function') p.catch(function(){ });
      return true;
    }
  }catch(_){ }
  try{
    const ta = document.createElement('textarea');
    ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand && document.execCommand('copy');
    ta.remove();
    return ok !== false;
  }catch(_){ return false; }
}
function prefersReduced(){
  try{ return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(_){ return false; }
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
  if(!Array.isArray(t[VAULT_KEY])) t[VAULT_KEY] = [];
  if(!Array.isArray(t[MISSIONS_KEY])) t[MISSIONS_KEY] = [];
  if(!Array.isArray(t[LINES_KEY])) t[LINES_KEY] = [];
  if(!Array.isArray(t[FAV_KEY])) t[FAV_KEY] = [];
  return t;
}
function saveDb(){
  try{ if(typeof window.persist === 'function') window.persist(); }catch(_){ }
}

function normalizeItem(raw, seen){
  if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const title = cleanLine(raw.title, 120);
  if(!title) return null;
  let id = cleanStr(raw.id, 60);
  if(!id || seen.has(id)) id = 'iv_' + uidSafe();
  while(seen.has(id)) id = 'iv_' + uidSafe();
  seen.add(id);
  const category = CAT_BY_ID.has(raw.category) ? raw.category : 'etc';
  const status = raw.status === 'used' ? 'used' : 'unused';
  const source = (raw.source === 'roulette' || raw.source === 'mission') ? raw.source : 'manual';
  const now = Date.now();
  const createdAt = Number(raw.createdAt) || now;
  const updatedAt = Number(raw.updatedAt) || createdAt;
  return {
    id:id, category:category, title:title,
    content:String(raw.content == null ? '' : raw.content).trim(),
    tags:normalizeTags(raw.tags),
    status:status, source:source,
    usedIn:cleanLine(raw.usedIn, 120),
    createdAt:createdAt, updatedAt:updatedAt
  };
}
function normalizeMissionRecord(raw, seen){
  if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const prompt = cleanStr(raw.prompt, 600);
  if(!prompt) return null;
  let id = cleanStr(raw.id, 60);
  if(!id || seen.has(id)) id = 'im_' + uidSafe();
  while(seen.has(id)) id = 'im_' + uidSafe();
  seen.add(id);
  const category = MISSION_CATEGORY_IDS.indexOf(raw.category) >= 0 ? raw.category : (MISSION_CATEGORY_IDS[0] || 'dialogue');
  const now = Date.now();
  const createdAt = Number(raw.createdAt) || now;
  const updatedAt = Number(raw.updatedAt) || createdAt;
  const completed = !!raw.completed;
  return {
    id:id, missionId:cleanStr(raw.missionId, 60), category:category, prompt:prompt,
    combo:cleanLine(raw.combo, 300), draft:String(raw.draft == null ? '' : raw.draft),
    completed:completed, completedAt:completed ? (Number(raw.completedAt) || createdAt) : 0,
    createdAt:createdAt, updatedAt:updatedAt
  };
}
function normalizeLine(raw, seen){
  if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const text = cleanStr(raw.text, 600);
  if(!text) return null;
  let id = cleanStr(raw.id, 60);
  if(!id || id.indexOf('ul_') !== 0 || seen.has(id)) id = 'ul_' + uidSafe();
  while(seen.has(id)) id = 'ul_' + uidSafe();
  seen.add(id);
  let emoRaw = [];
  if(Array.isArray(raw.emotions)) emoRaw = raw.emotions;
  else if(typeof raw.emotions === 'string' && raw.emotions.trim()) emoRaw = raw.emotions.split(/[,\s]+/).filter(Boolean);
  else if(raw.emotion) emoRaw = [raw.emotion];
  const emotions = [];
  for(const e of emoRaw){
    const k = String(e == null ? '' : e);
    if(EMOTION_BY_ID.has(k) && emotions.indexOf(k) < 0) emotions.push(k);
  }
  const now = Date.now();
  const createdAt = Number(raw.createdAt) || now;
  const updatedAt = Number(raw.updatedAt) || createdAt;
  return { id:id, text:text, memo:cleanLine(raw.memo, 200), emotions:emotions, createdAt:createdAt, updatedAt:updatedAt };
}
function normalizeIdeaVault(d){
  if(!d || typeof d !== 'object') return d;
  const seenI = new Set();
  d[VAULT_KEY] = (Array.isArray(d[VAULT_KEY]) ? d[VAULT_KEY] : []).map(function(x){ return normalizeItem(x, seenI); }).filter(Boolean);
  const seenM = new Set();
  d[MISSIONS_KEY] = (Array.isArray(d[MISSIONS_KEY]) ? d[MISSIONS_KEY] : []).map(function(x){ return normalizeMissionRecord(x, seenM); }).filter(Boolean);
  const seenL = new Set();
  d[LINES_KEY] = (Array.isArray(d[LINES_KEY]) ? d[LINES_KEY] : []).map(function(x){ return normalizeLine(x, seenL); }).filter(Boolean);
  const valid = new Set(BUILTIN_BY_ID.keys());
  for(const l of d[LINES_KEY]) valid.add(l.id);
  const favs = [];
  const seenF = new Set();
  for(const f of (Array.isArray(d[FAV_KEY]) ? d[FAV_KEY] : [])){
    const id = String(f == null ? '' : f);
    if(!id || seenF.has(id) || !valid.has(id)) continue;
    seenF.add(id); favs.push(id);
  }
  d[FAV_KEY] = favs;
  return d;
}

/* ------------------------------------------------------------------ *
 *  상태
 * ------------------------------------------------------------------ */
const state = {
  tab:'vault',
  vaultCategory:'all',
  vaultStatus:'all',
  vaultQuery:'',
  editingItemId:null,
  send:{ itemId:null, projectId:'', location:'', mode:'copy', characterId:'' },
  roulette:{ results:{}, locked:{} },
  rolling:false,
  missionCategory:'all',
  missionId:null,
  missionShowDone:false,
  dictEmotion:'all',
  dictOnlyMine:false,
  dictFavOnly:false,
  dictQuery:'',
  lineFormEmotions:[]
};
let layer = null;
let formLayer = null;
let sendLayer = null;
let lineFormLayer = null;
let toastTimer = 0;
let rollTimer = 0;

/* ------------------------------------------------------------------ *
 *  목록 읽기
 * ------------------------------------------------------------------ */
function items(){
  const d = ensureDbShape();
  return d ? d[VAULT_KEY].slice() : [];
}
function missionRecords(){
  const d = ensureDbShape();
  return d ? d[MISSIONS_KEY].slice() : [];
}
function userLines(){
  const d = ensureDbShape();
  return d ? d[LINES_KEY].slice() : [];
}
function favSet(){
  const d = ensureDbShape();
  return new Set(d ? d[FAV_KEY] : []);
}
function currentMission(){
  const recs = missionRecords();
  if(!state.missionId) return null;
  return recs.find(function(r){ return r.id === state.missionId; }) || null;
}
function completedMissions(){
  return missionRecords().filter(function(r){ return r.completed; }).sort(function(a, b){ return (b.completedAt || 0) - (a.completedAt || 0); });
}
function categoryCounts(){
  const counts = {};
  for(const c of CATEGORIES) counts[c.id] = 0;
  for(const it of items()) if(counts[it.category] != null) counts[it.category]++;
  return counts;
}
function filteredItems(){
  let list = items();
  if(state.vaultCategory !== 'all') list = list.filter(function(x){ return x.category === state.vaultCategory; });
  if(state.vaultStatus !== 'all') list = list.filter(function(x){ return x.status === state.vaultStatus; });
  const tokens = String(state.vaultQuery || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(tokens.length){
    list = list.filter(function(x){
      const hay = [x.title, x.content, (x.tags || []).join(' '), x.usedIn, (CAT_BY_ID.get(x.category) || {}).label || '', SOURCE_LABEL[x.source] || ''].join(' ').toLowerCase();
      return tokens.every(function(t){ return hay.indexOf(t) >= 0; });
    });
  }
  return list;
}

/* ------------------------------------------------------------------ *
 *  소재 CRUD
 * ------------------------------------------------------------------ */
function addItem(data){
  const d = ensureDbShape();
  if(!d || !data) return null;
  const now = Date.now();
  const seen = new Set(d[VAULT_KEY].map(function(x){ return x.id; }));
  const item = normalizeItem({
    id:'iv_' + uidSafe(), category:data.category, title:data.title, content:data.content || '',
    tags:data.tags || [], status:data.status || 'unused', source:data.source || 'manual',
    usedIn:data.usedIn || '', createdAt:now, updatedAt:now
  }, seen);
  if(!item) return null;
  d[VAULT_KEY].unshift(item);
  saveDb();
  return item;
}
function updateItem(id, data){
  const d = ensureDbShape();
  if(!d) return null;
  const idx = d[VAULT_KEY].findIndex(function(x){ return x.id === id; });
  if(idx < 0) return null;
  const prev = d[VAULT_KEY][idx];
  const seen = new Set(d[VAULT_KEY].filter(function(_, i){ return i !== idx; }).map(function(x){ return x.id; }));
  const merged = {
    id:prev.id, category:(data && data.category != null) ? data.category : prev.category,
    title:(data && data.title != null) ? data.title : prev.title,
    content:(data && data.content != null) ? data.content : prev.content,
    tags:(data && data.tags != null) ? data.tags : prev.tags,
    status:(data && data.status != null) ? data.status : prev.status,
    source:prev.source, usedIn:prev.usedIn, createdAt:prev.createdAt, updatedAt:Date.now()
  };
  const item = normalizeItem(merged, seen);
  if(!item) return null;
  d[VAULT_KEY][idx] = item;
  saveDb();
  return item;
}
function removeItem(id, skipConfirm){
  const d = ensureDbShape();
  if(!d) return false;
  const idx = d[VAULT_KEY].findIndex(function(x){ return x.id === id; });
  if(idx < 0) return false;
  if(!skipConfirm){
    const msg = '‘' + d[VAULT_KEY][idx].title + '’ 소재를 삭제할까요?';
    const yes = typeof window.confirm === 'function' ? window.confirm(msg) : true;
    if(!yes) return false;
  }
  d[VAULT_KEY].splice(idx, 1);
  saveDb();
  if(layer){ renderBody(); showToast('소재를 삭제했어요'); }
  return true;
}

/* ------------------------------------------------------------------ *
 *  프로젝트로 보내기
 * ------------------------------------------------------------------ */
function nonBlogProjects(){
  const list = (dbRef() && Array.isArray(dbRef().projects)) ? dbRef().projects : [];
  return list.filter(function(p){ return p && p.id && p.projectType !== 'blog'; });
}
function locationOptions(category){
  switch(category){
    case 'character': return [{ id:'characters', label:'캐릭터' }];
    case 'world': return [{ id:'settings:세계관', label:'설정 · 세계관' }];
    case 'skill': return [{ id:'settings:스킬', label:'설정 · 스킬' }, { id:'commonSkills', label:'캐릭터 공용 스킬' }];
    case 'item': return [{ id:'settings:아이템', label:'설정 · 아이템' }];
    case 'story': return [{ id:'memo', label:'메모' }, { id:'story', label:'썰' }, { id:'foreshadow', label:'떡밥' }];
    default: return [{ id:'memo', label:'메모' }, { id:'settings:기타', label:'설정 · 기타' }, { id:'foreshadow', label:'떡밥' }];
  }
}
function projectCharacters(pid){
  const list = (dbRef() && Array.isArray(dbRef().characters)) ? dbRef().characters : [];
  return list.filter(function(c){ return c && c.project === pid; });
}
function sendItem(itemId, opts){
  const d = ensureDbShape();
  if(!d) return { ok:false, error:'저장소를 찾을 수 없어요.' };
  const item = d[VAULT_KEY].find(function(x){ return x.id === itemId; });
  if(!item) return { ok:false, error:'소재를 찾을 수 없어요.' };
  const o = opts || {};
  const root = dbRef();
  const project = (root && Array.isArray(root.projects)) ? root.projects.find(function(p){ return p.id === o.projectId; }) : null;
  if(!project) return { ok:false, error:'대상 프로젝트를 골라 주세요.' };
  const locs = locationOptions(item.category);
  const loc = String(o.location || (locs[0] ? locs[0].id : ''));
  if(!locs.some(function(l){ return l.id === loc; })) return { ok:false, error:'넣을 위치를 골라 주세요.' };
  const now = Date.now();
  const tagsStr = (item.tags || []).join(', ');
  const body = item.content || '';
  let targetKind = '', targetId = '';

  if(loc === 'characters'){
    if(!Array.isArray(root.characters)) root.characters = [];
    targetId = uidSafe(); targetKind = 'characters';
    root.characters.unshift({
      id:targetId, project:project.id, name:item.title, alias:'', age:'', role:'', tags:tagsStr,
      body:body, bodyHtml:bodyHtmlOf(body), relationIds:[], relationNotes:{}, relationRanks:{},
      raceId:'', regionId:'', portraitId:'', musicTracks:[], status:'아이디어', favorite:false,
      linkedIds:[], commonSkills:[], individualSkills:[], created:now, updated:now
    });
  } else if(loc.indexOf('settings:') === 0){
    const type = loc.slice('settings:'.length);
    if(!Array.isArray(root.settings)) root.settings = [];
    targetId = uidSafe(); targetKind = 'settings';
    root.settings.unshift({
      id:targetId, project:project.id, title:item.title, type:type, tags:tagsStr,
      body:body, bodyHtml:bodyHtmlOf(body), status:'아이디어', favorite:false,
      linkedIds:[], musicTracks:[], created:now, updated:now
    });
  } else if(loc === 'commonSkills'){
    const ch = projectCharacters(project.id).find(function(c){ return c.id === o.characterId; });
    if(!ch) return { ok:false, error:'스킬을 연결할 캐릭터를 골라 주세요.' };
    if(!Array.isArray(root.settings)) root.settings = [];
    targetId = uidSafe(); targetKind = 'commonSkills';
    root.settings.unshift({
      id:targetId, project:project.id, title:item.title, type:'스킬', key:'skill_' + uidSafe(), tags:tagsStr,
      body:body, bodyHtml:bodyHtmlOf(body), status:'아이디어', favorite:false,
      linkedIds:[], musicTracks:[], created:now, updated:now
    });
    if(!Array.isArray(ch.commonSkills)) ch.commonSkills = [];
    if(ch.commonSkills.indexOf(targetId) < 0) ch.commonSkills.push(targetId);
    ch.updated = now;
  } else if(loc === 'memo'){
    if(!Array.isArray(root.quickMemos)) root.quickMemos = [];
    targetId = uidSafe(); targetKind = 'quickMemos';
    root.quickMemos.unshift({ id:targetId, project:project.id, text:item.title + (body ? '\n' + body : ''), created:now, updated:now });
  } else if(loc === 'story'){
    if(!Array.isArray(root.stories)) root.stories = [];
    targetId = uidSafe(); targetKind = 'stories';
    root.stories.unshift({
      id:targetId, project:project.id, title:item.title, tags:tagsStr, body:body, bodyHtml:bodyHtmlOf(body),
      imageIds:[], status:'아이디어', favorite:false, linkedIds:[], created:now, updated:now
    });
  } else if(loc === 'foreshadow'){
    if(!Array.isArray(root.foreshadows)) root.foreshadows = [];
    targetId = uidSafe(); targetKind = 'foreshadows';
    const sibs = root.foreshadows.filter(function(x){ return x && x.project === project.id && String(x.folder || '').trim() === ''; });
    const mo = sibs.length ? Math.max.apply(null, sibs.map(function(x){ return Number(x.manualOrder) || 0; })) + 1 : 0;
    root.foreshadows.push({
      id:targetId, project:project.id, title:item.title, content:body, status:'open', importance:'normal', folder:'',
      plantedSerialIds:[], resolvedSerialIds:[], relatedCharacterIds:[], tags:tagsStr, manualOrder:mo, created:now, updated:now
    });
  } else {
    return { ok:false, error:'넣을 위치를 골라 주세요.' };
  }

  const mode = (o.mode === 'mark' || o.mode === 'move') ? o.mode : 'copy';
  if(mode === 'mark'){ item.status = 'used'; item.usedIn = project.name; item.updatedAt = now; }
  else if(mode === 'move'){ d[VAULT_KEY] = d[VAULT_KEY].filter(function(x){ return x.id !== item.id; }); }

  saveDb();
  refreshAfterSend(project.id, targetKind);
  return { ok:true, targetKind:targetKind, targetId:targetId, projectId:project.id, projectName:project.name, mode:mode, location:loc };
}
/* 보낸 항목이 열려 있는 프로젝트의 실제 목록에 바로 보이도록 해당 목록만 다시 그린다.
   (전체 renderAll 은 화면 밖 목록까지 건드려 무겁고, 비동기 목록 실패가 다른 화면을 막을 수 있어 필요한 것만 부른다.) */
function safeRender(name){
  try{
    const fn = window[name];
    if(typeof fn !== 'function') return;
    const r = fn();
    if(r && typeof r.then === 'function') r.catch(function(){ });
  }catch(_){ }
}
function refreshAfterSend(projectId, targetKind){
  let cur = '';
  try{ cur = (typeof currentProjectId !== 'undefined' && currentProjectId) ? currentProjectId : ''; }catch(_){ cur = ''; }
  if(!cur || cur !== projectId) return;
  if(targetKind === 'characters' || targetKind === 'commonSkills') safeRender('renderCharacters');
  if(targetKind === 'settings' || targetKind === 'commonSkills') safeRender('renderSettings');
  if(targetKind === 'stories') safeRender('renderStories');
  if(targetKind === 'quickMemos') safeRender('renderQuickMemos');
  if(targetKind === 'foreshadows'){
    safeRender('renderSerials');
    try{ const api = window.csSerialForeshadows; if(api && typeof api.sfRenderNotes === 'function') api.sfRenderNotes(); }catch(_){ }
  }
  safeRender('renderRecent');
}

/* ------------------------------------------------------------------ *
 *  토스트
 * ------------------------------------------------------------------ */
function showToast(msg){
  const el = layer ? layer.querySelector('#csIdeaVaultToast') : null;
  if(!el) return;
  el.textContent = String(msg || '');
  el.classList.add('show');
  if(toastTimer){ clearTimeout(toastTimer); toastTimer = 0; }
  toastTimer = setTimeout(function(){ el.classList.remove('show'); toastTimer = 0; }, 1900);
}

/* ------------------------------------------------------------------ *
 *  레이어 만들기 · 열기 · 닫기
 * ------------------------------------------------------------------ */
function buildLayer(){
  const el = document.createElement('div');
  el.id = 'csIdeaVaultLayer';
  el.className = 'csIdeaVaultLayer';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', '소재 보관함');
  el.innerHTML =
    '<div class="csIvPanel">'
    + '<div class="csIvHead">'
    +   '<button type="button" class="csIvBack" id="csIvBack" aria-label="도구함으로 돌아가기">' + IC.chevron + '</button>'
    +   '<div class="csIvHeadText"><h2>소재 보관함</h2><p class="csIvSub">떠오른 소재를 모아 두고 프로젝트로 보내기 · <span class="csIvCount" id="csIvCount"></span></p></div>'
    + '</div>'
    + '<div class="csIvTabs" id="csIvTabs" role="tablist" aria-label="소재 보관함 탭"></div>'
    + '<div class="csIvBody" id="csIvBody"></div>'
    + '<div class="csIvToast" id="csIdeaVaultToast" role="status" aria-live="polite"></div>'
    + '</div>';
  layer = el;
  document.body.appendChild(el);

  el.querySelector('#csIvBack').addEventListener('click', function(ev){ ev.preventDefault(); close(); });
  el.querySelector('#csIvTabs').addEventListener('click', function(ev){
    const t = ev.target.closest('[data-iv-tab]');
    if(!t) return;
    setTab(t.getAttribute('data-iv-tab'));
  });
  const body = el.querySelector('#csIvBody');
  body.addEventListener('click', onBodyClick);
  body.addEventListener('input', onBodyInput);
  body.addEventListener('change', onBodyChange);
  return el;
}
function panel(){ return layer ? layer.querySelector('.csIvPanel') : null; }
function bodyEl(){ return layer ? layer.querySelector('#csIvBody') : null; }

function resetRouletteIfNeeded(){
  for(const p of POOLS){
    if(!Object.prototype.hasOwnProperty.call(state.roulette.results, p.id)) state.roulette.results[p.id] = pickFrom(p.id);
  }
}
function pickFrom(poolId){
  const p = POOL_BY_ID.get(poolId);
  if(!p || !p.items.length) return '';
  return p.items[Math.floor(Math.random() * p.items.length)];
}
function initRoulette(){
  for(const p of POOLS){
    state.roulette.results[p.id] = pickFrom(p.id);
    if(!Object.prototype.hasOwnProperty.call(state.roulette.locked, p.id)) state.roulette.locked[p.id] = false;
  }
}

function open(){
  normalizeIdeaVault(ensureDbShape());
  if(layer){ renderAll(); return true; }
  if(formLayer) closeForm(true);
  if(sendLayer) closeSend(true);
  if(lineFormLayer) closeLineForm(true);
  buildLayer();
  state.tab = 'vault';
  initRoulette();
  if(!state.missionId){
    const recs = missionRecords();
    if(recs.length){ state.missionId = recs[0].id; state.missionCombo = recs[0].combo || state.missionCombo || null; }
  }
  document.body.classList.add('csIdeaVaultActive');
  renderAll();
  return true;
}
function close(){
  if(!layer && !formLayer && !sendLayer && !lineFormLayer) return false;
  if(formLayer) closeForm(true);
  if(sendLayer) closeSend(true);
  if(lineFormLayer) closeLineForm(true);
  if(layer){ try{ layer.remove(); }catch(_){ } }
  layer = null;
  document.body.classList.remove('csIdeaVaultActive');
  if(toastTimer){ clearTimeout(toastTimer); toastTimer = 0; }
  if(rollTimer){ clearTimeout(rollTimer); rollTimer = 0; }
  state.rolling = false;
  return true;
}
function isOpen(){ return !!layer; }

function setTab(tab){
  if(['vault', 'roulette', 'missions', 'dictionary'].indexOf(tab) < 0) tab = 'vault';
  state.tab = tab;
  renderAll();
  const b = bodyEl();
  if(b) b.scrollTop = 0;
  return tab;
}

/* ------------------------------------------------------------------ *
 *  머리 · 탭
 * ------------------------------------------------------------------ */
function renderTabs(){
  if(!layer) return;
  const host = layer.querySelector('#csIvTabs');
  if(!host) return;
  const defs = [['vault', '보관함'], ['roulette', '룰렛'], ['missions', '미션'], ['dictionary', '묘사 사전']];
  host.innerHTML = defs.map(function(d){
    const active = state.tab === d[0];
    return '<button type="button" class="csIvTab' + (active ? ' active' : '') + '" role="tab" aria-selected="' + (active ? 'true' : 'false') + '" data-iv-tab="' + d[0] + '">' + d[1] + '</button>';
  }).join('');
}
function renderSubtitle(){
  if(!layer) return;
  const el = layer.querySelector('#csIvCount');
  if(el) el.textContent = '소재 ' + items().length + '개 · 내 기록 ' + userLines().length + '개';
}

function renderAll(){
  if(!layer) return;
  renderTabs();
  renderSubtitle();
  renderBody();
}

function renderBody(){
  const body = bodyEl();
  if(!body) return;
  if(state.tab === 'roulette') renderRoulette();
  else if(state.tab === 'missions') renderMissions();
  else if(state.tab === 'dictionary') renderDictionary();
  else renderVault();
}

/* ------------------------------------------------------------------ *
 *  탭 1 — 보관함
 * ------------------------------------------------------------------ */
function renderVault(){
  const body = bodyEl();
  if(!body) return;
  const counts = categoryCounts();
  body.innerHTML =
    '<div class="csIvVaultTools">'
    + '<div class="csIvSearchRow">'
    +   '<span class="csIvSearchIcon">' + IC.search + '</span>'
    +   '<input id="csIvVaultSearch" type="search" placeholder="소재 검색" aria-label="소재 검색" autocomplete="off" spellcheck="false" value="' + escp(state.vaultQuery) + '">'
    +   '<button type="button" class="csIvAddBtn" data-iv-add aria-label="새 소재 등록">' + IC.plus + '<span>등록</span></button>'
    + '</div>'
    + '</div>'
    + '<div class="csIvCatGrid" id="csIvCatGrid" role="group" aria-label="소재 분류">'
    + CATEGORIES.map(function(c){
        const active = state.vaultCategory === c.id;
        return '<button type="button" class="csIvCatCard' + (active ? ' active' : '') + '" data-iv-cat="' + c.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">'
          + '<span class="csIvCatIcon">' + IC[c.id] + '</span>'
          + '<span class="csIvCatLabel">' + escp(c.label) + '</span>'
          + '<span class="csIvCatCount" data-iv-cat-count="' + c.id + '">' + counts[c.id] + '</span>'
          + '</button>';
      }).join('')
    + '</div>'
    + '<div class="csIvFilterRow">'
    +   '<button type="button" class="csIvResetBtn' + (state.vaultCategory === 'all' ? ' active' : '') + '" data-iv-cat-reset>전체 보기</button>'
    +   '<div class="csIvStatusSeg" role="group" aria-label="사용 상태">'
    +     [['all', '전체'], ['unused', '미사용'], ['used', '사용함']].map(function(s){
            const active = state.vaultStatus === s[0];
            return '<button type="button" class="csIvStatusChip' + (active ? ' active' : '') + '" data-iv-status="' + s[0] + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + s[1] + '</button>';
          }).join('')
    +   '</div>'
    + '</div>'
    + '<div id="csIvVaultList" class="csIvList" aria-live="polite"></div>';
  renderVaultList();
}
function renderVaultList(){
  if(!layer) return;
  const host = layer.querySelector('#csIvVaultList');
  if(!host) return;
  const list = filteredItems();
  if(!list.length){
    const total = items().length;
    host.innerHTML = '<div class="csIvEmpty">' + (total ? '조건에 맞는 소재가 없어요.<br>다른 분류나 검색어로 찾아보세요.' : '아직 보관한 소재가 없어요.<br>‘등록’으로 첫 소재를 담거나 룰렛·미션에서 저장해 보세요.') + '</div>';
  } else {
    host.innerHTML = list.map(itemCardHtml).join('');
  }
  const counts = categoryCounts();
  CATEGORIES.forEach(function(c){
    const el = layer.querySelector('[data-iv-cat-count="' + c.id + '"]');
    if(el) el.textContent = String(counts[c.id]);
  });
  const addBtn = layer.querySelector('[data-iv-add]');
  if(addBtn) addBtn.setAttribute('aria-label', '새 소재 등록');
  renderSubtitle();
}
function itemCardHtml(it){
  const cat = CAT_BY_ID.get(it.category) || { label:'기타' };
  const used = it.status === 'used';
  return '<article class="csIvItem' + (used ? ' used' : '') + '" data-iv-item="' + escp(it.id) + '">'
    + '<div class="csIvItemTop">'
    +   '<div class="csIvItemTitles">'
    +     '<div class="csIvBadges">'
    +       '<span class="csIvCatBadge">' + escp(cat.label) + '</span>'
    +       '<span class="csIvSourceBadge" data-source="' + escp(it.source) + '">' + escp(SOURCE_LABEL[it.source] || '직접 등록') + '</span>'
    +       '<span class="csIvStatusBadge" data-status="' + (used ? 'used' : 'unused') + '">' + STATUS_LABEL[used ? 'used' : 'unused'] + '</span>'
    +     '</div>'
    +     '<h3 class="csIvItemTitle">' + escp(it.title) + '</h3>'
    +   '</div>'
    + '</div>'
    + (it.content ? '<p class="csIvItemContent">' + escp(it.content) + '</p>' : '')
    + ((it.tags && it.tags.length) ? '<div class="csIvTags">' + it.tags.map(function(t){ return '<span class="csIvTag">#' + escp(t) + '</span>'; }).join('') + '</div>' : '')
    + (it.usedIn ? '<p class="csIvUsedIn">‘' + escp(it.usedIn) + '’에 사용</p>' : '')
    + '<div class="csIvItemActions">'
    +   '<button type="button" class="csIvSendBtn" data-iv-send="' + escp(it.id) + '">' + IC.send + '<span>프로젝트로 보내기</span></button>'
    +   '<button type="button" class="csIvIconBtn" data-iv-edit="' + escp(it.id) + '" aria-label="' + escp(it.title) + ' 수정">' + IC.edit + '</button>'
    +   '<button type="button" class="csIvIconBtn danger" data-iv-del="' + escp(it.id) + '" aria-label="' + escp(it.title) + ' 삭제">' + IC.trash + '</button>'
    + '</div>'
    + '</article>';
}

/* ------------------------------------------------------------------ *
 *  소재 등록·수정 폼 (z-index 1300)
 * ------------------------------------------------------------------ */
function openForm(id){
  const item = id ? items().find(function(x){ return x.id === id; }) : null;
  if(formLayer) closeForm(true);
  const el = document.createElement('div');
  el.id = 'csIdeaVaultFormLayer';
  el.className = 'csIvFormLayer';
  el.innerHTML =
    '<div class="csIvFormCard" role="dialog" aria-modal="true" aria-label="' + (item ? '소재 수정' : '소재 등록') + '">'
    + '<h3 id="csIvFormTitle">' + (item ? '소재 수정' : '새 소재 등록') + '</h3>'
    + '<label class="csIvField"><span>분류</span><select id="csIvFormCategory">'
    +   CATEGORIES.map(function(c){ return '<option value="' + c.id + '"' + (item && item.category === c.id ? ' selected' : '') + '>' + c.label + '</option>'; }).join('')
    + '</select></label>'
    + '<label class="csIvField"><span>제목 <b>*</b></span><input id="csIvFormTitleInput" type="text" maxlength="120" placeholder="예: 안개 항구의 등대지기" value="' + escp(item ? item.title : '') + '"></label>'
    + '<label class="csIvField"><span>내용</span><textarea id="csIvFormContent" rows="5" placeholder="소재에 대한 설명이나 메모">' + escp(item ? item.content : '') + '</textarea></label>'
    + '<label class="csIvField"><span>태그 (쉼표로 구분)</span><input id="csIvFormTags" type="text" placeholder="예: 항구, 등대, 미스터리" value="' + escp(item ? (item.tags || []).join(', ') : '') + '"></label>'
    + '<label class="csIvField"><span>사용 상태</span><select id="csIvFormStatus">'
    +   '<option value="unused"' + (!item || item.status !== 'used' ? ' selected' : '') + '>미사용</option>'
    +   '<option value="used"' + (item && item.status === 'used' ? ' selected' : '') + '>사용함</option>'
    + '</select></label>'
    + '<div class="csIvFormMsg" id="csIvFormMsg" role="alert"></div>'
    + '<div class="csIvFormActions"><button type="button" id="csIvFormCancel">취소</button><button type="button" id="csIvFormSave">저장</button></div>'
    + '</div>';
  document.body.appendChild(el);
  formLayer = el;
  el.querySelector('#csIvFormCancel').addEventListener('click', function(){ closeForm(false); });
  el.querySelector('#csIvFormSave').addEventListener('click', function(){ saveForm(id); });
  el.addEventListener('click', function(ev){ if(ev.target === el) closeForm(false); });
  el.addEventListener('keydown', function(ev){ if(ev.key === 'Escape'){ ev.preventDefault(); ev.stopPropagation(); closeForm(false); } });
  const input = el.querySelector('#csIvFormTitleInput');
  if(input){ try{ input.focus(); }catch(_){ } }
  return el;
}
function saveForm(id){
  if(!formLayer) return null;
  const title = String((formLayer.querySelector('#csIvFormTitleInput') || {}).value || '').trim();
  const msg = formLayer.querySelector('#csIvFormMsg');
  if(!title){ if(msg) msg.textContent = '제목을 입력해 주세요.'; return null; }
  const data = {
    category:(formLayer.querySelector('#csIvFormCategory') || {}).value || 'etc',
    title:title,
    content:String((formLayer.querySelector('#csIvFormContent') || {}).value || ''),
    tags:normalizeTags((formLayer.querySelector('#csIvFormTags') || {}).value || ''),
    status:(formLayer.querySelector('#csIvFormStatus') || {}).value === 'used' ? 'used' : 'unused'
  };
  let saved;
  if(id){
    saved = updateItem(id, data);
    if(!saved){ if(msg) msg.textContent = '소재를 찾을 수 없어요.'; return null; }
  } else {
    saved = addItem({ category:data.category, title:data.title, content:data.content, tags:data.tags, status:data.status, source:'manual' });
    if(!saved){ if(msg) msg.textContent = '저장하지 못했어요.'; return null; }
  }
  closeForm(true);
  renderBody();
  showToast(id ? '소재를 수정했어요' : '소재를 보관함에 담았어요');
  return saved;
}
function closeForm(skip){
  if(!formLayer) return false;
  if(!skip && !formLayer) return false;
  try{ formLayer.remove(); }catch(_){ }
  formLayer = null;
  state.editingItemId = null;
  return true;
}

/* ------------------------------------------------------------------ *
 *  프로젝트로 보내기 바텀시트 (z-index 1300)
 * ------------------------------------------------------------------ */
function openSend(itemId){
  const item = items().find(function(x){ return x.id === itemId; });
  if(!item) return false;
  if(sendLayer) closeSend(true);
  const projects = nonBlogProjects();
  const locs = locationOptions(item.category);
  state.send = {
    itemId:item.id,
    projectId:projects[0] ? projects[0].id : '',
    location:locs[0] ? locs[0].id : 'memo',
    mode:'copy',
    characterId:''
  };
  const el = document.createElement('div');
  el.id = 'csIdeaVaultSendLayer';
  el.className = 'csIvSheetLayer';
  el.innerHTML =
    '<div class="csIvSheet" role="dialog" aria-modal="true" aria-label="프로젝트로 보내기">'
    + '<div class="csIvSheetGrip" aria-hidden="true"></div>'
    + '<div class="csIvSheetHead">'
    +   '<div class="csIvSheetHeadText"><h3>프로젝트로 보내기</h3><p class="csIvSheetItem">‘' + escp(item.title) + '’</p></div>'
    +   '<button type="button" class="csIvSheetClose" id="csIvSendClose" aria-label="닫기">' + IC.close + '</button>'
    + '</div>'
    + '<div class="csIvSheetBody" id="csIvSheetBody"></div>'
    + '<div class="csIvSheetActions"><button type="button" id="csIvSendCancel">취소</button><button type="button" id="csIvSendConfirm">보내기</button></div>'
    + '</div>';
  document.body.appendChild(el);
  sendLayer = el;
  el.querySelector('#csIvSendClose').addEventListener('click', function(){ closeSend(false); });
  el.querySelector('#csIvSendCancel').addEventListener('click', function(){ closeSend(false); });
  el.querySelector('#csIvSendConfirm').addEventListener('click', function(){ confirmSend(); });
  el.addEventListener('click', function(ev){ if(ev.target === el) closeSend(false); });
  el.addEventListener('keydown', function(ev){ if(ev.key === 'Escape'){ ev.preventDefault(); ev.stopPropagation(); closeSend(false); } });
  el.querySelector('#csIvSheetBody').addEventListener('click', onSendBodyClick);
  el.querySelector('#csIvSheetBody').addEventListener('change', onSendBodyChange);
  renderSendBody();
  return el;
}
function renderSendBody(){
  if(!sendLayer) return;
  const host = sendLayer.querySelector('#csIvSheetBody');
  if(!host) return;
  const item = items().find(function(x){ return x.id === state.send.itemId; });
  if(!item){ host.innerHTML = '<div class="csIvEmpty">소재를 찾을 수 없어요.</div>'; return; }
  const projects = nonBlogProjects();
  const locs = locationOptions(item.category);
  if(!locs.some(function(l){ return l.id === state.send.location; })) state.send.location = locs[0] ? locs[0].id : 'memo';
  if(!projects.some(function(p){ return p.id === state.send.projectId; })) state.send.projectId = projects[0] ? projects[0].id : '';
  const chars = projectCharacters(state.send.projectId);
  if(!chars.some(function(c){ return c.id === state.send.characterId; })) state.send.characterId = chars[0] ? chars[0].id : '';

  let html = '';
  /* 1. 대상 프로젝트 */
  html += '<div class="csIvSheetSection"><div class="csIvSheetLabel">1. 대상 프로젝트</div>';
  if(!projects.length){
    html += '<div class="csIvSheetNote">보낼 프로젝트가 없어요. 먼저 프로젝트를 하나 만들어 주세요.</div>';
  } else {
    html += '<select id="csIvSendProject" class="csIvSheetSelect" aria-label="대상 프로젝트">'
      + projects.map(function(p){ return '<option value="' + escp(p.id) + '"' + (p.id === state.send.projectId ? ' selected' : '') + '>' + escp(p.name || '이름 없는 프로젝트') + '</option>'; }).join('')
      + '</select>';
  }
  html += '</div>';

  /* 2. 넣을 위치 */
  html += '<div class="csIvSheetSection"><div class="csIvSheetLabel">2. 넣을 위치</div>';
  html += '<div class="csIvChoiceRow">'
    + locs.map(function(l){
        const active = state.send.location === l.id;
        return '<button type="button" class="csIvChoiceChip' + (active ? ' active' : '') + '" data-iv-send-loc="' + escp(l.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + escp(l.label) + '</button>';
      }).join('')
    + '</div>';
  if(state.send.location === 'commonSkills'){
    if(!chars.length){
      html += '<div class="csIvSheetNote">이 프로젝트에는 캐릭터가 없어요. 캐릭터를 먼저 만들거나 ‘설정 · 스킬’로 보내 주세요.</div>';
    } else {
      html += '<select id="csIvSendCharacter" class="csIvSheetSelect" aria-label="공용 스킬을 연결할 캐릭터">'
        + chars.map(function(c){ return '<option value="' + escp(c.id) + '"' + (c.id === state.send.characterId ? ' selected' : '') + '>' + escp(c.name || '이름 없는 캐릭터') + '</option>'; }).join('')
        + '</select>';
    }
  }
  html += '</div>';

  /* 3. 보관함 처리 방식 */
  html += '<div class="csIvSheetSection"><div class="csIvSheetLabel">3. 보관함 처리 방식</div>'
    + '<div class="csIvModeList">'
    + [['copy', '복사 (보관함에 그대로 유지)', '보낸 뒤에도 보관함에 남아요'],
       ['mark', '보내고 ‘사용함’으로 표시', '어느 프로젝트에 썼는지 기록해요'],
       ['move', '이동 (보내고 보관함에서 삭제)', '보관함에서는 지우고 프로젝트에만 남겨요']].map(function(m){
        const active = state.send.mode === m[0];
        return '<button type="button" class="csIvModeOpt' + (active ? ' active' : '') + '" data-iv-send-mode="' + m[0] + '" aria-pressed="' + (active ? 'true' : 'false') + '">'
          + '<span class="csIvModeDot" aria-hidden="true"></span>'
          + '<span class="csIvModeText"><b>' + m[1] + '</b><small>' + m[2] + '</small></span>'
          + '</button>';
      }).join('')
    + '</div></div>'
    + '<div class="csIvFormMsg" id="csIvSendMsg" role="alert"></div>';
  host.innerHTML = html;
}
function confirmSend(){
  if(!sendLayer) return null;
  const msg = sendLayer.querySelector('#csIvSendMsg');
  const res = sendItem(state.send.itemId, {
    projectId:state.send.projectId, location:state.send.location, mode:state.send.mode, characterId:state.send.characterId
  });
  if(!res || !res.ok){ if(msg) msg.textContent = (res && res.error) || '보내지 못했어요.'; return res || null; }
  closeSend(true);
  if(layer) renderBody();
  showToast('‘' + res.projectName + '’에 보냈어요');
  return res;
}
function closeSend(skip){
  if(!sendLayer) return false;
  try{ sendLayer.remove(); }catch(_){ }
  sendLayer = null;
  state.send.itemId = null;
  return true;
}

/* ------------------------------------------------------------------ *
 *  탭 2 — 창작 룰렛
 * ------------------------------------------------------------------ */
function lockedCount(){
  return POOLS.filter(function(p){ return !!state.roulette.locked[p.id]; }).length;
}
function rollRoulette(){
  if(!POOLS.length) return {};
  for(const p of POOLS){
    if(!state.roulette.locked[p.id]) state.roulette.results[p.id] = pickFrom(p.id);
  }
  state.rolling = !prefersReduced();
  if(rollTimer){ clearTimeout(rollTimer); rollTimer = 0; }
  if(state.tab === 'roulette') renderRoulette();
  if(state.rolling){
    rollTimer = setTimeout(function(){
      rollTimer = 0; state.rolling = false;
      if(layer && state.tab === 'roulette'){
        const body = bodyEl();
        if(body) body.querySelectorAll('.csIvSlotValue.rolling').forEach(function(el){ el.classList.remove('rolling'); });
      }
    }, 480);
  }
  return Object.assign({}, state.roulette.results);
}
function toggleLock(poolId){
  if(!POOL_BY_ID.has(poolId)) return false;
  state.roulette.locked[poolId] = !state.roulette.locked[poolId];
  if(state.tab === 'roulette') renderRoulette();
  return !!state.roulette.locked[poolId];
}
function rouletteComboText(){
  return POOLS.map(function(p){ return p.label + ': ' + (state.roulette.results[p.id] || ''); }).join('\n');
}
function rouletteComboInline(){
  return POOLS.map(function(p){ return p.label + ' ' + (state.roulette.results[p.id] || ''); }).join(' · ');
}
function saveRouletteToVault(){
  if(!POOLS.length) return null;
  const person = state.roulette.results[POOLS[0].id] || '';
  const saved = addItem({
    category:'story',
    title:('룰렛 조합 · ' + person).slice(0, 80),
    content:rouletteComboText(),
    tags:['룰렛'],
    status:'unused',
    source:'roulette'
  });
  if(saved){
    renderSubtitle();
    showToast('룰렛 조합을 보관함에 저장했어요');
  }
  return saved;
}
function missionFromRoulette(){
  if(!POOLS.length) return null;
  state.missionCombo = rouletteComboInline();
  state.tab = 'missions';
  const rec = drawMission(state.missionCombo);
  renderAll();
  showToast('이 조합으로 미션을 뽑았어요');
  return rec;
}
function renderRoulette(){
  const body = bodyEl();
  if(!body) return;
  if(!POOLS.length){
    body.innerHTML = '<div class="csIvEmpty">룰렛 데이터를 불러오지 못했어요.</div>';
    return;
  }
  resetRouletteIfNeeded();
  const locked = lockedCount();
  const rolling = state.rolling && !prefersReduced();
  body.innerHTML =
    '<div class="csIvRoulette">'
    + '<div class="csIvRouletteGrid">'
    + POOLS.map(function(p){
        const isLocked = !!state.roulette.locked[p.id];
        return '<div class="csIvSlot' + (isLocked ? ' locked' : '') + '" data-iv-slot="' + escp(p.id) + '">'
          + '<div class="csIvSlotTop">'
          +   '<span class="csIvSlotLabel">' + escp(p.label) + '</span>'
          +   '<button type="button" class="csIvLockBtn' + (isLocked ? ' locked' : '') + '" data-iv-lock="' + escp(p.id) + '" aria-pressed="' + (isLocked ? 'true' : 'false') + '" aria-label="' + escp(p.label) + ' 슬롯 ' + (isLocked ? '잠금 해제' : '잠금') + '" title="' + (isLocked ? '잠금 해제' : '잠금') + '">' + (isLocked ? IC.lock : IC.unlock) + '</button>'
          + '</div>'
          + '<div class="csIvSlotValue' + (rolling ? ' rolling' : '') + '">' + escp(state.roulette.results[p.id] || '') + '</div>'
          + '</div>';
      }).join('')
    + '</div>'
    + '<div class="csIvRouletteActions">'
    +   '<button type="button" class="csIvPrimary csIvRollBtn" data-iv-roll>' + IC.dice + '<span>' + (locked ? '미잠금 돌리기' : '전체 돌리기') + '</span></button>'
    +   '<div class="csIvSubActions">'
    +     '<button type="button" class="csIvSubBtn" data-iv-roulette-save>' + IC.vault + '<span>보관함에 저장</span></button>'
    +     '<button type="button" class="csIvSubBtn" data-iv-roulette-mission>' + IC.mission + '<span>이 조합으로 미션 뽑기</span></button>'
    +   '</div>'
    + '</div>'
    + '<p class="csIvHint">' + (locked ? '잠근 ' + locked + '개 슬롯은 그대로 두고 나머지만 다시 뽑아요.' : '마음에 드는 슬롯은 잠가 두고 나머지만 다시 뽑을 수 있어요.') + '</p>'
    + '</div>';
}

/* ------------------------------------------------------------------ *
 *  탭 3 — 창작 미션
 * ------------------------------------------------------------------ */
function drawMission(comboText){
  if(!MISSION_BANK.length) return null;
  const d = ensureDbShape();
  if(!d) return null;
  const catId = MISSION_BY_ID.has(state.missionCategory) ? state.missionCategory : MISSION_CATEGORY_IDS[Math.floor(Math.random() * MISSION_CATEGORY_IDS.length)];
  const cat = MISSION_BY_ID.get(catId);
  const prev = currentMission();
  let pool = cat.items;
  if(pool.length > 1 && prev && prev.category === catId){
    const rest = pool.filter(function(x){ return x.id !== prev.missionId; });
    if(rest.length) pool = rest;
  }
  const item = pool[Math.floor(Math.random() * pool.length)];
  const now = Date.now();
  const seen = new Set(d[MISSIONS_KEY].map(function(x){ return x.id; }));
  let id = 'im_' + uidSafe();
  while(seen.has(id)) id = 'im_' + uidSafe();
  const combo = (comboText != null ? String(comboText) : (state.missionCombo || '')).trim();
  const rec = normalizeMissionRecord({
    id:id, missionId:item.id, category:cat.id, prompt:item.text, combo:combo, draft:'',
    completed:false, completedAt:0, createdAt:now, updatedAt:now
  }, seen);
  if(!rec) return null;
  d[MISSIONS_KEY].unshift(rec);
  state.missionId = rec.id;
  state.missionCombo = combo || null;
  saveDb();
  return rec;
}
function setMissionCategory(catId){
  if(catId !== 'all' && !MISSION_BY_ID.has(catId)) catId = 'all';
  state.missionCategory = catId;
  drawMission(state.missionCombo || '');
  if(state.tab === 'missions') renderMissions();
  return state.missionCategory;
}
function toggleMissionComplete(){
  const rec = currentMission();
  if(!rec) return null;
  rec.completed = !rec.completed;
  rec.completedAt = rec.completed ? Date.now() : 0;
  rec.updatedAt = Date.now();
  saveDb();
  if(state.tab === 'missions') renderMissions();
  showToast(rec.completed ? '미션을 완료로 표시했어요' : '완료를 해제했어요');
  return rec;
}
function saveMissionDraft(text){
  const rec = currentMission();
  if(!rec) return null;
  rec.draft = String(text == null ? '' : text);
  rec.updatedAt = Date.now();
  saveDb();
  return rec;
}
function saveMissionToVault(){
  const rec = currentMission();
  if(!rec) return null;
  const cat = MISSION_BY_ID.get(rec.category) || { label:'미션' };
  const title = ('미션 · ' + rec.prompt).slice(0, 60);
  const content = (rec.combo ? '[조합] ' + rec.combo + '\n\n' : '') + rec.prompt + (rec.draft.trim() ? '\n\n[연습]\n' + rec.draft.trim() : '');
  const saved = addItem({ category:'story', title:title, content:content, tags:[cat.label], status:'unused', source:'mission' });
  if(saved){
    renderSubtitle();
    showToast('미션을 보관함에 저장했어요');
  }
  return saved;
}
function renderMissions(){
  const body = bodyEl();
  if(!body) return;
  if(!MISSION_BANK.length){
    body.innerHTML = '<div class="csIvEmpty">미션 데이터를 불러오지 못했어요.</div>';
    return;
  }
  const rec = currentMission();
  if(rec && state.missionId !== rec.id) state.missionId = rec.id;
  const done = completedMissions();
  const filteredDone = done.filter(function(r){ return state.missionCategory === 'all' || r.category === state.missionCategory; });

  let html = '<div class="csIvMissionTools">'
    + '<div class="csIvMissionFilters" role="group" aria-label="미션 분류">'
    +   '<button type="button" class="csIvFilterChip' + (state.missionCategory === 'all' ? ' active' : '') + '" data-iv-mcat="all" aria-pressed="' + (state.missionCategory === 'all' ? 'true' : 'false') + '">전체</button>'
    +   MISSION_BANK.map(function(m){
          const active = state.missionCategory === m.id;
          return '<button type="button" class="csIvFilterChip' + (active ? ' active' : '') + '" data-iv-mcat="' + escp(m.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + escp(m.label) + '</button>';
        }).join('')
    + '</div>'
    + '<button type="button" class="csIvPrimary csIvDrawBtn" data-iv-mdraw>' + IC.shuffle + '<span>새 미션 뽑기</span></button>'
    + '</div>';

  if(!rec){
    html += '<div class="csIvEmpty">아직 뽑은 미션이 없어요.<br>‘새 미션 뽑기’로 오늘의 창작 미션을 받아 보세요.</div>';
  } else {
    const cat = MISSION_BY_ID.get(rec.category) || { label:'미션' };
    const recDone = done.some(function(r){ return r.id === rec.id; });
    html += '<article class="csIvMissionCard" data-iv-mission="' + escp(rec.id) + '">'
      + '<div class="csIvMissionBadges">'
      +   '<span class="csIvKindBadge" data-mcat="' + escp(rec.category) + '">' + escp(cat.label) + '</span>'
      +   (recDone ? '<span class="csIvStatusBadge" data-status="used">완료</span>' : '')
      + '</div>'
      + (rec.combo ? '<div class="csIvComboBadge">' + IC.dice + '<span>' + escp(rec.combo) + '</span></div>' : '')
      + '<p class="csIvMissionPrompt">' + escp(rec.prompt) + '</p>'
      + '<label class="csIvField"><span>연습 삼아 짧게 써 보기 <small>(자동 저장)</small></span>'
      +   '<textarea id="csIvMissionDraft" rows="4" placeholder="여기에 자유롭게 연습해 보세요">' + escp(rec.draft || '') + '</textarea></label>'
      + '<div class="csIvMissionActions">'
      +   '<button type="button" class="csIvCheckBtn' + (recDone ? ' active' : '') + '" data-iv-mcomplete aria-pressed="' + (recDone ? 'true' : 'false') + '">' + IC.check + '<span>' + (recDone ? '완료됨' : '완료 체크') + '</span></button>'
      +   '<button type="button" class="csIvSubBtn" data-iv-msave>' + IC.vault + '<span>보관함에 저장</span></button>'
      + '</div>'
      + '</article>';
  }

  html += '<div class="csIvDoneWrap">'
    + '<button type="button" class="csIvDoneToggle" data-iv-mdone-toggle aria-expanded="' + (state.missionShowDone ? 'true' : 'false') + '">'
    +   '<span>완료한 미션 ' + done.length + '개</span>' + (state.missionShowDone ? IC.chevronUp : IC.chevronDown)
    + '</button>';
  if(state.missionShowDone){
    html += '<div class="csIvDoneList">';
    if(!done.length) html += '<div class="csIvEmpty small">완료한 미션이 아직 없어요.</div>';
    else if(!filteredDone.length) html += '<div class="csIvEmpty small">이 분류에서 완료한 미션이 없어요.</div>';
    else html += filteredDone.map(function(r){
      const c = MISSION_BY_ID.get(r.category) || { label:'미션' };
      return '<article class="csIvDoneCard" data-iv-done="' + escp(r.id) + '">'
        + '<div class="csIvMissionBadges"><span class="csIvKindBadge" data-mcat="' + escp(r.category) + '">' + escp(c.label) + '</span><span class="csIvDoneDate">' + (r.completedAt ? new Date(r.completedAt).toLocaleDateString('ko-KR') : '') + '</span></div>'
        + (r.combo ? '<div class="csIvComboBadge small">' + escp(r.combo) + '</div>' : '')
        + '<p class="csIvDonePrompt">' + escp(r.prompt) + '</p>'
        + (r.draft && r.draft.trim() ? '<p class="csIvDoneDraft">' + escp(r.draft.trim()) + '</p>' : '')
        + '</article>';
    }).join('');
    html += '</div>';
  }
  html += '</div>';
  body.innerHTML = html;
}

/* ------------------------------------------------------------------ *
 *  탭 4 — 묘사 사전 (+ 내 대사/묘사 기록)
 * ------------------------------------------------------------------ */
function userLineEntry(line){
  return {
    key:line.id, id:line.id, mine:true, text:line.text, memo:line.memo || '',
    emotions:(line.emotions || []).slice(), emotionLabels:(line.emotions || []).map(EMOTION_LABEL).filter(Boolean),
    kind:'내 기록', createdAt:line.createdAt, updatedAt:line.updatedAt
  };
}
function allDictEntries(){
  const out = [];
  for(const l of userLines()) out.push(userLineEntry(l));
  for(const e of BUILTIN_ENTRIES) out.push(e);
  return out;
}
function findDictEntry(key){
  const k = String(key == null ? '' : key);
  if(BUILTIN_BY_ID.has(k)) return BUILTIN_BY_ID.get(k);
  const line = userLines().find(function(l){ return l.id === k; });
  return line ? userLineEntry(line) : null;
}
function dictMatches(entry){
  if(state.dictOnlyMine && !entry.mine) return false;
  if(state.dictFavOnly && !favSet().has(entry.key)) return false;
  if(state.dictEmotion !== 'all'){
    if(entry.mine){ if((entry.emotions || []).indexOf(state.dictEmotion) < 0) return false; }
    else if(entry.emotionId !== state.dictEmotion) return false;
  }
  const tokens = String(state.dictQuery || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(tokens.length){
    const hay = entry.mine
      ? [entry.text, entry.memo, (entry.emotionLabels || []).join(' '), '내 기록'].join(' ').toLowerCase()
      : [entry.text, entry.emotionLabel, entry.kind].join(' ').toLowerCase();
    if(!tokens.every(function(t){ return hay.indexOf(t) >= 0; })) return false;
  }
  return true;
}
function filteredDictEntries(){
  return allDictEntries().filter(dictMatches);
}
function emotionCounts(){
  const counts = {};
  for(const e of EMOTIONS) counts[e.id] = 0;
  for(const en of BUILTIN_ENTRIES) if(counts[en.emotionId] != null) counts[en.emotionId]++;
  for(const l of userLines()) for(const id of (l.emotions || [])) if(counts[id] != null) counts[id]++;
  return counts;
}
function toggleEmotionFavorite(key){
  const d = ensureDbShape();
  const k = String(key == null ? '' : key);
  if(!d || !k || !findDictEntry(k)) return false;
  const i = d[FAV_KEY].indexOf(k);
  if(i >= 0) d[FAV_KEY].splice(i, 1); else d[FAV_KEY].push(k);
  saveDb();
  if(layer && state.tab === 'dictionary') renderDictList();
  return i < 0;
}
function copyEntry(key){
  const entry = findDictEntry(key);
  if(!entry) return '';
  const text = entry.text;
  copyText(text);
  showToast('복사했어요');
  return text;
}
function addUserLine(data){
  const d = ensureDbShape();
  if(!d) return null;
  const now = Date.now();
  const seen = new Set(d[LINES_KEY].map(function(x){ return x.id; }));
  const line = normalizeLine({
    id:'ul_' + uidSafe(), text:data.text, memo:data.memo || '', emotions:data.emotions || [],
    createdAt:now, updatedAt:now
  }, seen);
  if(!line) return null;
  d[LINES_KEY].unshift(line);
  saveDb();
  return line;
}
function updateUserLine(id, data){
  const d = ensureDbShape();
  if(!d) return null;
  const idx = d[LINES_KEY].findIndex(function(x){ return x.id === id; });
  if(idx < 0) return null;
  const prev = d[LINES_KEY][idx];
  const seen = new Set(d[LINES_KEY].filter(function(_, i){ return i !== idx; }).map(function(x){ return x.id; }));
  const line = normalizeLine({
    id:prev.id, text:(data && data.text != null) ? data.text : prev.text,
    memo:(data && data.memo != null) ? data.memo : prev.memo,
    emotions:(data && data.emotions != null) ? data.emotions : prev.emotions,
    createdAt:prev.createdAt, updatedAt:Date.now()
  }, seen);
  if(!line) return null;
  d[LINES_KEY][idx] = line;
  saveDb();
  return line;
}
function removeUserLine(id, skipConfirm){
  const d = ensureDbShape();
  if(!d) return false;
  const idx = d[LINES_KEY].findIndex(function(x){ return x.id === id; });
  if(idx < 0) return false;
  if(!skipConfirm){
    const msg = '이 내 기록을 삭제할까요?';
    const yes = typeof window.confirm === 'function' ? window.confirm(msg) : true;
    if(!yes) return false;
  }
  d[LINES_KEY].splice(idx, 1);
  const fi = d[FAV_KEY].indexOf(id);
  if(fi >= 0) d[FAV_KEY].splice(fi, 1);
  saveDb();
  if(layer){ renderBody(); showToast('내 기록을 삭제했어요'); }
  return true;
}

function renderDictionary(){
  const body = bodyEl();
  if(!body) return;
  if(!EMOTIONS.length){
    body.innerHTML = '<div class="csIvEmpty">묘사 사전 데이터를 불러오지 못했어요.</div>';
    return;
  }
  body.innerHTML =
    '<div class="csIvDictTools">'
    + '<div class="csIvSearchRow">'
    +   '<span class="csIvSearchIcon">' + IC.search + '</span>'
    +   '<input id="csIvDictSearch" type="search" placeholder="묘사·대사 검색" aria-label="묘사·대사 검색" autocomplete="off" spellcheck="false" value="' + escp(state.dictQuery) + '">'
    +   '<button type="button" class="csIvAddBtn wide" data-iv-line-add aria-label="내 대사/묘사 기록 추가">' + IC.plus + '<span>내 대사/묘사 기록</span></button>'
    + '</div>'
    + '<div class="csIvEmotionChips" id="csIvEmotionChips" role="tablist" aria-label="감정"></div>'
    + '<div class="csIvDictFilters">'
    +   '<button type="button" class="csIvToggleChip' + (state.dictOnlyMine ? ' active' : '') + '" data-iv-onlymine aria-pressed="' + (state.dictOnlyMine ? 'true' : 'false') + '">내 기록만 보기</button>'
    +   '<button type="button" class="csIvToggleChip' + (state.dictFavOnly ? ' active' : '') + '" data-iv-favonly aria-pressed="' + (state.dictFavOnly ? 'true' : 'false') + '">' + IC.star + '<span>즐겨찾기</span></button>'
    + '</div>'
    + '</div>'
    + '<div id="csIvDictList" class="csIvDictList" aria-live="polite"></div>';
  renderEmotionChips();
  renderDictList();
}
function renderEmotionChips(){
  if(!layer) return;
  const host = layer.querySelector('#csIvEmotionChips');
  if(!host) return;
  const counts = emotionCounts();
  const mineCount = userLines().length;
  let html = '<button type="button" class="csIvEmotionChip' + (state.dictEmotion === 'all' ? ' active' : '') + '" role="tab" aria-selected="' + (state.dictEmotion === 'all' ? 'true' : 'false') + '" data-iv-emotion="all">전체 <span class="csIvChipCount">' + (counts ? Object.keys(counts).reduce(function(n, k){ return n + counts[k]; }, 0) : 0) + '</span></button>';
  html += EMOTIONS.map(function(e){
    const active = state.dictEmotion === e.id;
    return '<button type="button" class="csIvEmotionChip' + (active ? ' active' : '') + '" role="tab" aria-selected="' + (active ? 'true' : 'false') + '" data-iv-emotion="' + escp(e.id) + '">' + escp(e.label) + ' <span class="csIvChipCount">' + (counts[e.id] || 0) + '</span></button>';
  }).join('');
  html += '<span class="csIvMineHint" aria-hidden="true"></span>';
  host.innerHTML = html;
  const hint = host.querySelector('.csIvMineHint');
  if(hint) hint.textContent = '내 기록 ' + mineCount + '개';
}
function dictCardHtml(entry){
  const fav = favSet().has(entry.key);
  if(entry.mine){
    return '<article class="csIvDictCard mine" data-iv-entry="' + escp(entry.key) + '">'
      + '<div class="csIvDictCardTop">'
      +   '<div class="csIvBadges">'
      +     '<span class="csIvMineBadge">내 기록</span>'
      +     (entry.emotionLabels || []).map(function(l){ return '<span class="csIvEmoTag">#' + escp(l) + '</span>'; }).join('')
      +   '</div>'
      +   '<div class="csIvDictActions">'
      +     '<button type="button" class="csIvFavBtn' + (fav ? ' active' : '') + '" data-iv-fav="' + escp(entry.key) + '" aria-pressed="' + (fav ? 'true' : 'false') + '" aria-label="즐겨찾기 ' + (fav ? '해제' : '추가') + '">' + IC.star + '</button>'
      +     '<button type="button" class="csIvIconBtn" data-iv-copy="' + escp(entry.key) + '" aria-label="복사">' + IC.copy + '</button>'
      +   '</div>'
      + '</div>'
      + '<p class="csIvDictText">' + escp(entry.text) + '</p>'
      + (entry.memo ? '<p class="csIvDictMemo"><b>메모</b> ' + escp(entry.memo) + '</p>' : '')
      + '<div class="csIvLineRow">'
      +   '<button type="button" class="csIvMiniBtn" data-iv-line-edit="' + escp(entry.key) + '">' + IC.edit + '<span>수정</span></button>'
      +   '<button type="button" class="csIvMiniBtn danger" data-iv-line-del="' + escp(entry.key) + '">' + IC.trash + '<span>삭제</span></button>'
      + '</div>'
      + '</article>';
  }
  return '<article class="csIvDictCard" data-iv-entry="' + escp(entry.key) + '" data-iv-kind="' + escp(entry.kind) + '">'
    + '<div class="csIvDictCardTop">'
    +   '<div class="csIvBadges">'
    +     '<span class="csIvKindBadge" data-kind="' + escp(entry.kind) + '">' + escp(entry.kind) + '</span>'
    +     '<span class="csIvEmoTag">#' + escp(entry.emotionLabel) + '</span>'
    +   '</div>'
    +   '<div class="csIvDictActions">'
    +     '<button type="button" class="csIvFavBtn' + (fav ? ' active' : '') + '" data-iv-fav="' + escp(entry.key) + '" aria-pressed="' + (fav ? 'true' : 'false') + '" aria-label="즐겨찾기 ' + (fav ? '해제' : '추가') + '">' + IC.star + '</button>'
    +     '<button type="button" class="csIvIconBtn" data-iv-copy="' + escp(entry.key) + '" aria-label="복사">' + IC.copy + '</button>'
    +   '</div>'
    + '</div>'
    + '<p class="csIvDictText">' + escp(entry.text) + '</p>'
    + '</article>';
}
function renderDictList(){
  if(!layer) return;
  const host = layer.querySelector('#csIvDictList');
  if(!host) return;
  const list = filteredDictEntries();
  const mineList = list.filter(function(e){ return e.mine; });
  const builtin = list.filter(function(e){ return !e.mine; });
  let html = '';
  if(!list.length){
    html = '<div class="csIvEmpty">' + ((state.dictOnlyMine && !userLines().length) ? '아직 기록한 내 대사/묘사가 없어요.<br>‘＋ 내 대사/묘사 기록’으로 첫 문장을 남겨 보세요.' : '조건에 맞는 묘사가 없어요.<br>다른 감정이나 검색어로 찾아보세요.') + '</div>';
  } else {
    if(mineList.length){
      html += '<div class="csIvGroupTitle"><span>내 기록</span><small>' + mineList.length + '개</small></div>' + mineList.map(dictCardHtml).join('');
    }
    for(const kind of KIND_ORDER){
      const rows = builtin.filter(function(e){ return e.kind === kind; });
      if(!rows.length) continue;
      html += '<div class="csIvGroupTitle" data-kind-head="' + escp(kind) + '"><span>' + escp(kind) + '</span><small>' + rows.length + '개</small></div>' + rows.map(dictCardHtml).join('');
    }
  }
  host.innerHTML = html;
  renderSubtitle();
}

/* ------------------------------------------------------------------ *
 *  내 대사/묘사 기록 폼 (z-index 1300)
 * ------------------------------------------------------------------ */
function openLineForm(id){
  const prev = id ? userLines().find(function(x){ return x.id === id; }) : null;
  if(lineFormLayer) closeLineForm(true);
  state.lineFormEmotions = prev ? (prev.emotions || []).slice() : [];
  const el = document.createElement('div');
  el.id = 'csIdeaVaultLineFormLayer';
  el.className = 'csIvFormLayer';
  el.innerHTML =
    '<div class="csIvFormCard" role="dialog" aria-modal="true" aria-label="' + (prev ? '내 기록 수정' : '내 대사/묘사 기록') + '">'
    + '<h3 id="csIvLineFormTitle">' + (prev ? '내 기록 수정' : '내 대사/묘사 기록') + '</h3>'
    + '<label class="csIvField"><span>대사 / 묘사 문장 <b>*</b></span><textarea id="csIvLineText" rows="4" maxlength="600" placeholder="기억해 두고 싶은 대사나 묘사 문장을 적어 주세요">' + escp(prev ? prev.text : '') + '</textarea></label>'
    + '<label class="csIvField"><span>메모 (상황·말투 등, 선택)</span><input id="csIvLineMemo" type="text" maxlength="200" placeholder="예: 차가운 말투로, 배신을 알게 된 순간" value="' + escp(prev ? (prev.memo || '') : '') + '"></label>'
    + '<div class="csIvField"><span>감정 태그 <b>*</b> <small>(하나 이상 선택)</small></span>'
    +   '<div class="csIvEmoPick" id="csIvLineEmoPick" role="group" aria-label="감정 태그">'
    +     EMOTIONS.map(function(e){
            const on = state.lineFormEmotions.indexOf(e.id) >= 0;
            return '<button type="button" class="csIvEmoPickChip' + (on ? ' active' : '') + '" data-iv-line-emo="' + escp(e.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">#' + escp(e.label) + '</button>';
          }).join('')
    +   '</div>'
    + '</div>'
    + '<div class="csIvFormMsg" id="csIvLineFormMsg" role="alert"></div>'
    + '<div class="csIvFormActions"><button type="button" id="csIvLineFormCancel">취소</button><button type="button" id="csIvLineFormSave">저장</button></div>'
    + '</div>';
  document.body.appendChild(el);
  lineFormLayer = el;
  el.querySelector('#csIvLineFormCancel').addEventListener('click', function(){ closeLineForm(false); });
  el.querySelector('#csIvLineFormSave').addEventListener('click', function(){ saveLineForm(id); });
  el.querySelector('#csIvLineEmoPick').addEventListener('click', function(ev){
    const b = ev.target.closest('[data-iv-line-emo]');
    if(!b) return;
    const eid = b.getAttribute('data-iv-line-emo');
    const i = state.lineFormEmotions.indexOf(eid);
    if(i >= 0) state.lineFormEmotions.splice(i, 1); else state.lineFormEmotions.push(eid);
    const on = state.lineFormEmotions.indexOf(eid) >= 0;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  el.addEventListener('click', function(ev){ if(ev.target === el) closeLineForm(false); });
  el.addEventListener('keydown', function(ev){ if(ev.key === 'Escape'){ ev.preventDefault(); ev.stopPropagation(); closeLineForm(false); } });
  const ta = el.querySelector('#csIvLineText');
  if(ta){ try{ ta.focus(); }catch(_){ } }
  return el;
}
function saveLineForm(id){
  if(!lineFormLayer) return null;
  const text = String((lineFormLayer.querySelector('#csIvLineText') || {}).value || '').trim();
  const memo = String((lineFormLayer.querySelector('#csIvLineMemo') || {}).value || '').trim();
  const msg = lineFormLayer.querySelector('#csIvLineFormMsg');
  if(!text){ if(msg) msg.textContent = '대사나 묘사 문장을 입력해 주세요.'; return null; }
  if(!state.lineFormEmotions.length){ if(msg) msg.textContent = '감정 태그를 하나 이상 골라 주세요.'; return null; }
  const data = { text:text, memo:memo, emotions:state.lineFormEmotions.slice() };
  let saved;
  if(id){
    saved = updateUserLine(id, data);
    if(!saved){ if(msg) msg.textContent = '내 기록을 찾을 수 없어요.'; return null; }
  } else {
    saved = addUserLine(data);
    if(!saved){ if(msg) msg.textContent = '저장하지 못했어요.'; return null; }
  }
  closeLineForm(true);
  if(layer) renderBody();
  showToast(id ? '내 기록을 수정했어요' : '내 기록을 남겼어요');
  return saved;
}
function closeLineForm(skip){
  if(!lineFormLayer) return false;
  try{ lineFormLayer.remove(); }catch(_){ }
  lineFormLayer = null;
  state.lineFormEmotions = [];
  return true;
}

/* ------------------------------------------------------------------ *
 *  위임 이벤트 — 본문(탭 콘텐츠)
 * ------------------------------------------------------------------ */
function onBodyClick(ev){
  const t = ev.target && ev.target.nodeType === 1 ? ev.target : (ev.target && ev.target.parentElement);
  if(!t || typeof t.closest !== 'function') return;
  const hit = function(sel){ return t.closest(sel); };
  let b;
  if((b = hit('[data-iv-cat]'))){ ev.preventDefault(); state.vaultCategory = b.getAttribute('data-iv-cat'); renderVault(); return; }
  if((b = hit('[data-iv-cat-reset]'))){ ev.preventDefault(); state.vaultCategory = 'all'; renderVault(); return; }
  if((b = hit('[data-iv-status]'))){ ev.preventDefault(); state.vaultStatus = b.getAttribute('data-iv-status'); renderVault(); return; }
  if((b = hit('[data-iv-add]'))){ ev.preventDefault(); openForm(null); return; }
  if((b = hit('[data-iv-edit]'))){ ev.preventDefault(); openForm(b.getAttribute('data-iv-edit')); return; }
  if((b = hit('[data-iv-del]'))){ ev.preventDefault(); removeItem(b.getAttribute('data-iv-del')); return; }
  if((b = hit('[data-iv-send]'))){ ev.preventDefault(); openSend(b.getAttribute('data-iv-send')); return; }
  if((b = hit('[data-iv-lock]'))){ ev.preventDefault(); toggleLock(b.getAttribute('data-iv-lock')); return; }
  if((b = hit('[data-iv-roll]'))){ ev.preventDefault(); rollRoulette(); return; }
  if((b = hit('[data-iv-roulette-save]'))){ ev.preventDefault(); saveRouletteToVault(); return; }
  if((b = hit('[data-iv-roulette-mission]'))){ ev.preventDefault(); missionFromRoulette(); return; }
  if((b = hit('[data-iv-mcat]'))){ ev.preventDefault(); setMissionCategory(b.getAttribute('data-iv-mcat')); return; }
  if((b = hit('[data-iv-mdraw]'))){ ev.preventDefault(); drawMission(state.missionCombo || ''); renderMissions(); return; }
  if((b = hit('[data-iv-mcomplete]'))){ ev.preventDefault(); toggleMissionComplete(); return; }
  if((b = hit('[data-iv-msave]'))){ ev.preventDefault(); saveMissionToVault(); return; }
  if((b = hit('[data-iv-mdone-toggle]'))){ ev.preventDefault(); state.missionShowDone = !state.missionShowDone; renderMissions(); return; }
  if((b = hit('[data-iv-emotion]'))){ ev.preventDefault(); state.dictEmotion = b.getAttribute('data-iv-emotion'); renderEmotionChips(); renderDictList(); return; }
  if((b = hit('[data-iv-onlymine]'))){ ev.preventDefault(); state.dictOnlyMine = !state.dictOnlyMine; renderDictionary(); return; }
  if((b = hit('[data-iv-favonly]'))){ ev.preventDefault(); state.dictFavOnly = !state.dictFavOnly; renderDictionary(); return; }
  if((b = hit('[data-iv-fav]'))){ ev.preventDefault(); toggleEmotionFavorite(b.getAttribute('data-iv-fav')); return; }
  if((b = hit('[data-iv-copy]'))){ ev.preventDefault(); copyEntry(b.getAttribute('data-iv-copy')); return; }
  if((b = hit('[data-iv-line-add]'))){ ev.preventDefault(); openLineForm(null); return; }
  if((b = hit('[data-iv-line-edit]'))){ ev.preventDefault(); openLineForm(b.getAttribute('data-iv-line-edit')); return; }
  if((b = hit('[data-iv-line-del]'))){ ev.preventDefault(); removeUserLine(b.getAttribute('data-iv-line-del')); return; }
}
function onBodyInput(ev){
  const t = ev.target;
  if(!t || !t.id) return;
  if(t.id === 'csIvVaultSearch'){ state.vaultQuery = String(t.value || ''); renderVaultList(); return; }
  if(t.id === 'csIvDictSearch'){ state.dictQuery = String(t.value || ''); renderDictList(); return; }
  if(t.id === 'csIvMissionDraft'){ saveMissionDraft(t.value); return; }
}
function onBodyChange(ev){
  const t = ev.target;
  if(!t || !t.id) return;
  if(t.id === 'csIvMissionDraft'){ saveMissionDraft(t.value); }
}

/* 위임 이벤트 — 보내기 바텀시트 본문 */
function onSendBodyClick(ev){
  const t = ev.target && ev.target.nodeType === 1 ? ev.target : (ev.target && ev.target.parentElement);
  if(!t || typeof t.closest !== 'function') return;
  let b;
  if((b = t.closest('[data-iv-send-loc]'))){
    ev.preventDefault();
    state.send.location = b.getAttribute('data-iv-send-loc');
    renderSendBody();
    return;
  }
  if((b = t.closest('[data-iv-send-mode]'))){
    ev.preventDefault();
    state.send.mode = b.getAttribute('data-iv-send-mode');
    renderSendBody();
    return;
  }
}
function onSendBodyChange(ev){
  const t = ev.target;
  if(!t || !t.id) return;
  if(t.id === 'csIvSendProject'){ state.send.projectId = t.value; state.send.characterId = ''; renderSendBody(); return; }
  if(t.id === 'csIvSendCharacter'){ state.send.characterId = t.value; return; }
}

/* ------------------------------------------------------------------ *
 *  전역 패치 — normalize · emptyDB · persist
 * ------------------------------------------------------------------ */
function patchGlobals(){
  try{
    const prevNorm = window.normalize;
    if(typeof prevNorm === 'function' && !prevNorm.__csIdeaVaultPatched){
      const wrappedNorm = function(d){ return normalizeIdeaVault(prevNorm.apply(this, arguments)); };
      wrappedNorm.__csIdeaVaultPatched = true;
      window.normalize = wrappedNorm;
    }
  }catch(_){ }
  try{
    const prevEmpty = window.emptyDB;
    if(typeof prevEmpty === 'function' && !prevEmpty.__csIdeaVaultPatched){
      const wrappedEmpty = function(){
        const d = prevEmpty.apply(this, arguments);
        if(d && typeof d === 'object'){
          if(!Array.isArray(d[VAULT_KEY])) d[VAULT_KEY] = [];
          if(!Array.isArray(d[MISSIONS_KEY])) d[MISSIONS_KEY] = [];
          if(!Array.isArray(d[LINES_KEY])) d[LINES_KEY] = [];
          if(!Array.isArray(d[FAV_KEY])) d[FAV_KEY] = [];
        }
        return d;
      };
      wrappedEmpty.__csIdeaVaultPatched = true;
      window.emptyDB = wrappedEmpty;
    }
  }catch(_){ }
  try{
    const prevPersist = window.persist;
    if(typeof prevPersist === 'function' && !prevPersist.__csIdeaVaultPatched){
      const wrappedPersist = function(){
        try{ normalizeIdeaVault(dbRef() || {}); }catch(_){ }
        return prevPersist.apply(this, arguments);
      };
      wrappedPersist.__csIdeaVaultPatched = true;
      window.persist = wrappedPersist;
    }
  }catch(_){ }
}
patchGlobals();
try{ ensureDbShape(); normalizeIdeaVault(dbRef() || {}); }catch(_){ }

/* 302 복귀 보호: 열려 있는데 본문이 비어 있으면 다시 그린다. */
function ensureRendered(){
  if(!layer) return false;
  const body = bodyEl();
  if(body && !body.children.length){ renderAll(); return true; }
  return false;
}
const prevRepair = window.studioResumeRepair;
window.studioResumeRepair = function(){
  let r = false;
  try{ r = typeof prevRepair === 'function' ? prevRepair.apply(this, arguments) : false; }catch(_){ }
  try{ ensureRendered(); }catch(_){ }
  return r;
};
document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'visible'){ try{ ensureRendered(); }catch(_){ } } });
window.addEventListener('pageshow', function(){ try{ ensureRendered(); }catch(_){ } });

/* ------------------------------------------------------------------ *
 *  공개 API
 * ------------------------------------------------------------------ */
window.csIdeaVaultOpen = open;
window.csIdeaVaultClose = close;
window.csIdeaVaultFormClose = function(){ return closeForm(false); };
window.csIdeaVaultSendClose = function(){ return closeSend(false); };
window.csIdeaVaultLineFormClose = function(){ return closeLineForm(false); };
window.StudioIdeaVault = {
  version:'4.4.0',
  CATEGORIES:CATEGORIES.slice(),
  SOURCE_LABEL:SOURCE_LABEL,
  pools:function(){ return POOLS.map(function(p){ return { id:p.id, label:p.label, items:p.items.slice() }; }); },
  missionBank:function(){ return MISSION_BANK.map(function(m){ return { id:m.id, label:m.label, items:m.items.map(function(x){ return { id:x.id, text:x.text }; }) }; }); },
  emotions:function(){ return EMOTIONS.map(function(e){ return { id:e.id, label:e.label, entries:e.entries.map(function(x){ return { id:x.id, kind:x.kind, text:x.text }; }) }; }); },
  builtinEntries:function(){ return BUILTIN_ENTRIES.map(function(e){ return Object.assign({}, e); }); },
  normalize:normalizeIdeaVault,
  open:open, close:close, isOpen:isOpen,
  setTab:setTab,
  items:items, filteredItems:filteredItems, addItem:addItem, updateItem:updateItem, removeItem:removeItem,
  openForm:openForm, closeForm:closeForm, saveForm:saveForm,
  locationOptions:locationOptions, openSend:openSend, closeSend:closeSend, sendItem:sendItem,
  rollRoulette:rollRoulette, toggleLock:toggleLock, rouletteState:function(){ return { results:Object.assign({}, state.roulette.results), locked:Object.assign({}, state.roulette.locked) }; },
  saveRouletteToVault:saveRouletteToVault, missionFromRoulette:missionFromRoulette,
  drawMission:drawMission, setMissionCategory:setMissionCategory, toggleMissionComplete:toggleMissionComplete,
  saveMissionDraft:saveMissionDraft, saveMissionToVault:saveMissionToVault,
  currentMission:currentMission, missionRecords:missionRecords, completedMissions:completedMissions,
  userLines:userLines, addUserLine:addUserLine, updateUserLine:updateUserLine, removeUserLine:removeUserLine,
  openLineForm:openLineForm, closeLineForm:closeLineForm, saveLineForm:saveLineForm,
  allDictEntries:allDictEntries, filteredDictEntries:filteredDictEntries,
  toggleEmotionFavorite:toggleEmotionFavorite, copyEntry:copyEntry, favorites:function(){ return Array.from(favSet()); },
  state:state
};
})();
