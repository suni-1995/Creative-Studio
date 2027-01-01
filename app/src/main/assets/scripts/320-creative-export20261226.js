/* 창작소 v3.1.5 — 프로젝트별 창작 데이터 ZIP 내보내기 (PC 웹 ↔ 앱 왕복 편집)
 * - 현재 열린 프로젝트(currentProjectId)의 지원 창작 데이터를 PC 웹(docs/app.js)과 같은
 *   `creative-studio-import` v1 ZIP(data.json) 규격으로 직렬화해 저장한다.
 * - 전체 백업(전체백업.zip) · 블로그 백업(블로그백업.zip) · SAF 백업 폴더 로직과는 완전히 분리되어 있다.
 * - 앱 내부 참조(id)를 ZIP 안의 참조 키(key)로 바꿔 내보내고, creative-import.js가 다시 읽을 때
 *   같은 키로 연결을 복원한다(linkedIds · linkedCharNotes · classificationKey 포함).
 */
(function(){
'use strict';
if(window.csCreativeExport) return;

const FORMAT='creative-studio-import';
const FORMAT_VERSION=1;
const CREATIVE_TYPES=['advanced','general','short','fanwork'];
const SETTING_TYPES=['세계관','지역','종족','분류','문화','법칙','계급','조직','아이템','스킬','직업','특수','기타'];
const SKILL_KINDS=['버프','스킬','기타'];
const SENTENCE_CATEGORIES=['dialogue','description','monologue','deleted'];
const FORESHADOW_STATUSES=['open','progress','resolved','dropped'];
const FORESHADOW_IMPORTANCES=['high','normal','low'];
const DRAFT_STATUSES=['초안','완성'];
const IDEA_STATUSES=['아이디어','검토중','확정','보류','폐기'];
const SERIAL_STATUSES=['초안','퇴고중','완성','보류'];
/* v4.0.0: 프로젝트 ZIP은 PC 왕복용이다. PC에서 지원하지 않는 오타 교정 사전(proofreader)은
   이 내보내기에 포함하지 않는다(Android 내부 데이터 — 전체 백업에는 db 전체로 그대로 포함). */
const KIND_ORDER=['settings','characters','relations','organization','characterRelations','timeline','characterTimelines','stories','serials','foreshadows','sentenceVault','sseol'];
/* v3.2.0: PC 왕복용 영구 식별자·충돌 감지·앱 전용 필드 보존 메타 */
const SYNC_META_KEYS=['appId','baseUpdatedAt','baseHash','_appPreserve','presentFields'];
/* 앱 항목에서 PC 항목 필드로 변환해 내보내는 필드(나머지는 _appPreserve 로 그대로 보존) */
const HANDLED_FIELDS={
  settings:['title','type','group','skillKind','skillKindCustom','skillLevel','skillGrade','skillAttr','body','tags','status','linkedIds','linkedCharNotes','linkedRegionIds','linkedCultureIds','linkedLawIds','era','lawArticles','specialGrades','baseStats','rankName','rankTiers'],
  characters:['name','group','alias','age','role','raceId','regionId','classificationId','linkedIds','jobIds','specialIds','specialGradeMap','linkedRanks','statGraph','commonSkills','individualSkills','branchProfiles','body','tags','status'],
  relations:['title','kind','status','members','people','body','tags','linkedIds'],
  organization:['title','kind','status','ranks','rankNotes','rankCharacterIds','relationCharts','body','tags','linkedIds'],
  characterRelations:['label','a','b','direction','lineStyle','note','body'],
  timeline:['title','status','categoryId','dateLabel','order','relatedCharacters','body','tags'],
  characterTimelines:['title','status','characterId','dateLabel','order','relatedEventId','subEvents','body','tags'],
  stories:['title','status','folderId','folder','body','tags'],
  serials:['title','status','folderId','folder','episode','body','tags'],
  foreshadows:['title','content','status','importance','folder','plantedSerialIds','resolvedSerialIds','relatedCharacterIds','tags'],
  sentenceVault:['category','text','label','sourceStoryId','sourceExcerpt','characterIds','memo','tags'],
  sseol:['name']
};
/* 키 순서와 무관한 결정적(content) 해시 — 키를 정렬한 정규 문자열을 배열에 모아 한 번에 해싱 */
function canonPush(v,d,out){
  if(d>24){ out.push('"~"'); return; }
  if(Array.isArray(v)){
    out.push('[');
    for(let i=0;i<v.length;i++){ if(i) out.push(','); canonPush(v[i]===undefined?null:v[i],d+1,out); }
    out.push(']'); return;
  }
  if(v&&typeof v==='object'){
    const keys=Object.keys(v).filter(k=>v[k]!==undefined).sort();
    out.push('{');
    for(let i=0;i<keys.length;i++){ const k=keys[i]; if(i) out.push(','); out.push(JSON.stringify(k)); out.push(':'); canonPush(v[k],d+1,out); }
    out.push('}'); return;
  }
  out.push(JSON.stringify(v===undefined?null:v));
}
function contentOf(out){
  const c={}; for(const k of Object.keys(out||{})) if(!SYNC_META_SET.has(k)) c[k]=out[k];
  return c;
}
function contentHash(item){
  try{
    const parts=[]; const c=contentOf(item);
    const keys=Object.keys(c).sort();
    parts.push('{');
    for(let i=0;i<keys.length;i++){ const k=keys[i]; if(i) parts.push(','); parts.push(JSON.stringify(k)); parts.push(':'); canonPush(c[k],1,parts); }
    parts.push('}');
    const s=parts.join('');
    const imul=Math.imul; const len=s.length;
    let h=2166136261>>>0, h2=5381>>>0;
    for(let i=0;i<len;i++){ const ch=s.charCodeAt(i); h=(h^ch); h=imul(h,16777619); h2=(imul(h2,33)^ch); }
    return ('00000000'+(h>>>0).toString(16)).slice(-8)+('0000000'+(h2>>>0).toString(16)).slice(-8)+':'+len;
  }catch(_){ return ''; }
}
const HANDLED_SKIP={}; for(const _k of Object.keys(HANDLED_FIELDS)) HANDLED_SKIP[_k]=new Set([...HANDLED_FIELDS[_k],'id','key','project','projectId']);
const SYNC_META_SET=new Set(SYNC_META_KEYS);
function preserveFieldsOf(kind, src, extra){
  const fields={};
  if(src&&typeof src==='object'){
    const skip=HANDLED_SKIP[kind]||SYNC_META_SET;
    for(const k of Object.keys(src)){
      if(skip.has(k)) continue;
      const v=src[k]; if(v===undefined) continue;
      fields[k]=v;
    }
  }
  if(extra) for(const k of Object.keys(extra)){ if(extra[k]!==undefined) fields[k]=extra[k]; }
  return fields;
}
function attachSyncMeta(out, kind, src, extra){
  if(!out) return out;
  const appId=trim(src&&src.id); if(appId) out.appId=appId;
  const updated=src?(src.updated!=null?src.updated:(src.updatedAt!=null?src.updatedAt:(src.created!=null?src.created:src.createdAt))):null;
  if(updated!=null&&Number.isFinite(Number(updated))&&Number(updated)!==0) out.baseUpdatedAt=Number(updated);
  const preserve=preserveFieldsOf(kind,src,extra);
  if(Object.keys(preserve).length) out._appPreserve={fields:preserve};
  out.baseHash=contentHash(out);
  return out;
}
const KIND_LABELS={settings:'설정',characters:'캐릭터',relations:'관계도',organization:'조직도',characterRelations:'캐릭터 관계',timeline:'타임라인',characterTimelines:'개별 타임라인',stories:'장문',serials:'연재본',foreshadows:'떡밥 노트',sentenceVault:'문장 보관함',sseol:'썰'};

/* ---------- 스타일: 프로젝트 개요 '최근 문서' 버튼 2줄 배치 (360px 폭에서도 한 줄 유지) ---------- */
(function injectStyles(){
  if(document.getElementById('creativeExportStyles20261226')) return;
  const style=document.createElement('style');
  style.id='creativeExportStyles20261226';
  style.textContent='#studioHub .studioHubRecentActions{display:flex;gap:8px;min-width:0}'
    +'#studioHub .studioHubRecentActions>button{flex:1 1 0;min-width:0;padding:9px 6px;font-size:12px;line-height:1.25;letter-spacing:-.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    +'#studioHub .studioHubWorkspaceBtn{display:block;width:100%;margin-top:8px}';
  (document.head||document.documentElement).appendChild(style);
})();

/* ---------- 기본 유틸 ---------- */
const str=v=>v==null?'':String(v);
const trim=v=>str(v).trim();
const arrOf=v=>Array.isArray(v)?v:[];
const listOf=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const pick=(obj,keys)=>{ if(!obj||typeof obj!=='object') return ''; for(const k of keys){ const v=trim(obj[k]); if(v) return v; } return ''; };

function tagList(raw){
  const src=Array.isArray(raw)?raw:str(raw).split(',');
  const out=[];
  for(const item of src){ const s=trim(item); if(s&&!out.includes(s)) out.push(s); }
  return out;
}
function numOr(raw){
  const txt=str(raw).replace(/,/g,'').trim();
  if(!txt) return null;
  const n=Number(txt);
  return Number.isFinite(n)?Math.round(n):null;
}
function statValue(raw){
  const txt=str(raw).replace(/,/g,'').trim();
  let n=Number(txt);
  if(!txt||!Number.isFinite(n)||n<0) n=0;
  n=Math.round(n);
  return Math.min(99999,n);
}
function normStatGraph(raw){
  if(!raw) return null;
  const list=Array.isArray(raw)?raw:(Array.isArray(raw.items)?raw.items:null);
  if(!list||!list.length) return null;
  const items=[];
  for(let i=0;i<6;i++){
    const it=list[i]&&typeof list[i]==='object'?list[i]:{};
    const name=trim(it.name).slice(0,24)||('능력치 '+(i+1));
    items.push({name, value:statValue(it.value)});
  }
  return {items};
}
function skillMeta(raw){
  const rawKind=trim(raw&&raw.skillKind);
  const kind=SKILL_KINDS.includes(rawKind)?rawKind:(rawKind?'기타':'스킬');
  let custom=trim(raw&&raw.skillKindCustom).slice(0,40);
  if(rawKind&&!SKILL_KINDS.includes(rawKind)&&!custom) custom=rawKind.slice(0,40);
  if(kind!=='기타') custom='';
  return {skillKind:kind, skillKindCustom:custom, skillLevel:trim(raw&&raw.skillLevel).slice(0,40), skillGrade:trim(raw&&raw.skillGrade).slice(0,40), skillAttr:trim(raw&&raw.skillAttr).slice(0,30)};
}
function normIndividualSkills(raw){
  if(!Array.isArray(raw)) return [];
  const out=[];
  for(const s of raw){
    if(!s||typeof s!=='object') continue;
    const name=trim(s.name).slice(0,80);
    if(!name) continue;
    const m=skillMeta(s);
    const desc=s.description!=null?s.description:(s.desc!=null?s.desc:(s.body!=null?s.body:''));
    out.push({name, skillKind:m.skillKind, skillKindCustom:m.skillKindCustom, skillLevel:m.skillLevel, skillGrade:m.skillGrade, skillAttr:m.skillAttr, description:str(desc)});
  }
  return out;
}
function normLawArticles(raw){
  if(!Array.isArray(raw)) return [];
  return raw.filter(a=>a&&typeof a==='object')
    .map(a=>({title:trim(a.title).slice(0,120), detail:str(a.detail)}))
    .filter(a=>a.title||a.detail.trim());
}
function normSpecialGrades(raw){
  if(!Array.isArray(raw)) return [];
  return raw.filter(g=>g&&typeof g==='object')
    .map(g=>({grade:trim(g.grade).slice(0,60), label:trim(g.label).slice(0,120), detail:str(g.detail)}))
    .filter(g=>g.grade||g.label||g.detail.trim());
}
/* v3.3.0: 계급 등급 목록 rankTiers[{id,name,desc}] */
function normRankTiers(raw){
  if(!Array.isArray(raw)) return [];
  const out=[]; const seen=new Set();
  raw.forEach((t,i)=>{
    if(!t||typeof t!=='object') return;
    const name=trim(t.name).slice(0,60), desc=str(t.desc).slice(0,300);
    if(!name&&!desc.trim()) return;
    let id=trim(t.id).slice(0,80)||('rt_'+(i+1));
    while(seen.has(id)) id=id+'_'+(out.length+1);
    seen.add(id);
    out.push({id,name,desc});
  });
  return out;
}
function statusOf(family, raw){
  const v=trim(raw);
  if(family==='draft'){ if(DRAFT_STATUSES.includes(v)) return v; if(v==='확정'||v==='완료') return '완성'; return '초안'; }
  if(family==='idea'){ if(IDEA_STATUSES.includes(v)) return v; if(v==='완성') return '확정'; return '아이디어'; }
  if(family==='serial') return SERIAL_STATUSES.includes(v)?v:'초안';
  return v;
}
function safeFolder(raw){
  let name=trim(raw);
  if(!name) return '';
  if(/[\\/]/.test(name)) name=name.replace(/[\\/]+/g,'_');
  return name;
}

/* ---------- 프로젝트별 내보내기 페이로드 만들기 ---------- */
function buildCreativeExportPayload(projectId){
  const pid=projectId!=null?projectId:(typeof currentProjectId!=='undefined'?currentProjectId:'');
  const project=(db.projects||[]).find(x=>x&&x.id===pid);
  if(!project) return {ok:false, reason:'no-project', items:[], counts:{}, summary:'', payload:null};
  const type=project.projectType||'general';
  if(!CREATIVE_TYPES.includes(type)) return {ok:false, reason:'not-creative', items:[], counts:{}, summary:'', payload:null};
  const allowed=k=>!(type==='short'&&['relations','organization','timeline','characterTimelines','characterRelations'].includes(k))&&!(type==='fanwork'&&k==='stories');
  const own=list=>listOf(list).filter(x=>x.project===pid);

  const settingList=own(db.settings);
  const charList=own(db.characters);
  const allRelations=own(db.relations);
  const relationList=allRelations.filter(r=>trim(r.kind)!=='소속');
  const orgList=allRelations.filter(r=>trim(r.kind)==='소속');
  const characterRelationList=own(db.characterRelations);
  const timelineList=own(db.timeline);
  const characterTimelineList=own(db.characterTimelines);
  const storyList=own(db.stories);
  const serialList=own(db.serials);
  const foreshadowList=own(db.foreshadows);
  const sentenceList=own(db.sentenceVault);
  const scopeOf=t=>typeof studioSocialScope==='function'?studioSocialScope(t):(t&&t.scope==='sns'?'sns':'sseol');
  const threadList=own(db.socialThreads).filter(t=>scopeOf(t)==='sseol');
  const postList=own(db.socialPosts);

  const settingById=new Map(settingList.map(s=>[s.id,s]));
  const charById=new Map(charList.map(c=>[c.id,c]));
  const catList=Array.isArray(project.timelineCategories)?project.timelineCategories:[];
  const timelineCategoryName=id=>{ if(!id) return ''; const c=catList.find(x=>x&&x.id===id); return c?trim(c.name):''; };
  const folderNameOf=(storeName,folderId,fallback)=>{
    const id=trim(folderId);
    let name='';
    if(id&&folderIndex[storeName]) name=folderIndex[storeName].get(id)||'';
    if(!name) name=trim(fallback);
    return safeFolder(name);
  };

  /* 내보낼 항목이 하나라도 있으면 종류별로 수집하고, 종류별 참조 키(key)를 겹치지 않게 배정한다. */
  const usedKeys=new Set();
  function takeKey(item, prefix, idKey){
    const ownKey=trim(item&&item.key);
    if(ownKey&&!usedKeys.has(ownKey)){ usedKeys.add(ownKey); return ownKey; }
    /* v3.2.0: 영구 식별자 — 기존 key 가 없으면 앱 id 기반의 결정적 키(prefix_<id>)를 쓴다.
       이름·제목·순서·그룹이 바뀌어도 같고, 반복 내보내기에서도 언제나 같은 키가 나온다. */
    if(idKey){ let key=idKey, n=2; while(usedKeys.has(key)) key=idKey+'_'+(n++); usedKeys.add(key); return key; }
    let n=1, key=prefix+'_'+n;
    while(usedKeys.has(key)){ n++; key=prefix+'_'+n; }
    usedKeys.add(key);
    return key;
  }
  const maps={settingKey:new Map(), charKey:new Map(), relationKey:new Map(), timelineKey:new Map(), characterTimelineKey:new Map(), storyKey:new Map(), serialKey:new Map(), foreshadowKey:new Map(), sentenceKey:new Map(), sseolKey:new Map()};
  if(allowed('settings')) for(const s of settingList) maps.settingKey.set(s.id, takeKey(s,'set','set_'+trim(s.id)));
  if(allowed('characters')) for(const c of charList) maps.charKey.set(c.id, takeKey(c,'char','char_'+trim(c.id)));
  if(allowed('relations')||allowed('organization')) for(const r of allRelations){ const pre=trim(r.kind)==='소속'?'org':'rel'; maps.relationKey.set(r.id, takeKey(r, pre, pre+'_'+trim(r.id))); }
  if(allowed('timeline')) for(const t of timelineList) maps.timelineKey.set(t.id, takeKey(t,'tl','tl_'+trim(t.id)));
  if(allowed('characterTimelines')) for(const t of characterTimelineList) maps.characterTimelineKey.set(t.id, takeKey(t,'ctl','ctl_'+trim(t.id)));
  if(allowed('stories')) for(const s of storyList) maps.storyKey.set(s.id, takeKey(s,'story','story_'+trim(s.id)));
  if(allowed('serials')) for(const s of serialList) maps.serialKey.set(s.id, takeKey(s,'serial','serial_'+trim(s.id)));
  for(const n of foreshadowList) maps.foreshadowKey.set(n.id, takeKey(n,'fs','fs_'+trim(n.id)));
  for(const v of sentenceList) maps.sentenceKey.set(v.id, takeKey(v,'sv','sv_'+trim(v.id)));
  for(const thread of threadList) maps.sseolKey.set(thread.id, takeKey(thread,'sseol','sseol_'+trim(thread.id)));
  /* 목록 조회를 한 번만 색인해 두고 참조한다(대용량 프로젝트에서 반복 find 제거) */
  const folderIndex={};
  for(const store of ['storyFolders','serialFolders']){ const m=new Map(); for(const f of listOf(db[store])){ if(f.id&&f.project===pid) m.set(f.id, trim(f.name)); } folderIndex[store]=m; }
  const charByName=new Map(), charByKey=new Map();
  for(const c of charList){ const nm=trim(c.name); if(nm&&!charByName.has(nm)) charByName.set(nm,c.id); const ky=trim(c.key); if(ky&&!charByKey.has(ky)) charByKey.set(ky,c.id); }

  function settingKeyOfType(id, wantType){
    const doc=settingById.get(trim(id));
    if(!doc) return '';
    if(wantType&&trim(doc.type)!==wantType) return '';
    return maps.settingKey.get(doc.id)||'';
  }
  /* v3.3.0: 캐릭터/분기별 계급 참조 → [{rankKey,tierId,tierName}] (같은 프로젝트의 '계급' 설정만) */
  function buildRankRefs(raw){
    const out=[]; const seen=new Set();
    for(const r of arrOf(raw)){
      if(!r||typeof r!=='object') continue;
      const rankKey=settingKeyOfType(r.rankId,'계급');
      const tierId=trim(r.tierId).slice(0,80);
      if(!rankKey||!tierId) continue;
      const key=rankKey+'::'+tierId;
      if(seen.has(key)) continue;
      seen.add(key);
      const item={rankKey,tierId};
      const tierName=trim(r.tierName).slice(0,60);
      if(tierName) item.tierName=tierName;
      const note=trim(r.note).slice(0,120);
      if(note) item.note=note;
      out.push(item);
    }
    return out;
  }
  function skillKeyOf(ref){
    const value=trim(typeof ref==='string'?ref:(ref&&(ref.id||ref.key||ref.settingId)||''));
    if(!value) return '';
    const direct=settingKeyOfType(value,'스킬');
    if(direct) return direct;
    const byKey=settingList.find(s=>trim(s.type)==='스킬'&&trim(s.key)===value);
    return byKey?(maps.settingKey.get(byKey.id)||''):'';
  }
  function buildLinkedIds(raw){
    const out=[];
    for(const entry of arrOf(raw)){
      const text=trim(entry);
      const sep=text.indexOf(':');
      if(sep<=0) continue;
      const kind=text.slice(0,sep), id=text.slice(sep+1);
      let key='';
      if(kind==='settings') key=maps.settingKey.get(id)||'';
      else if(kind==='characters') key=maps.charKey.get(id)||'';
      else if(kind==='relations') key=maps.relationKey.get(id)||'';
      else if(kind==='stories') key=maps.storyKey.get(id)||'';
      else if(kind==='timeline') key=maps.timelineKey.get(id)||'';
      if(!key) continue;
      const ref=kind+':'+key;
      if(!out.includes(ref)) out.push(ref);
    }
    return out;
  }

  /* PC 웹 검증: 같은 그룹명을 다른 설정 유형에서 쓰면 오류 → 앱 가져오기와 같은 방식으로 유형을 덧붙여 구분 */
  const groupTypes=new Map();
  function settingGroupName(raw, settingType){
    const g=trim(raw);
    if(!g) return '';
    const current=groupTypes.get(g);
    if(current===undefined){ groupTypes.set(g,settingType); return g; }
    if(current===settingType) return g;
    const base=g+' ('+settingType+')';
    let name=base, n=2;
    while(groupTypes.has(name)&&groupTypes.get(name)!==settingType){ name=base+' '+(n++); }
    if(!groupTypes.has(name)) groupTypes.set(name,settingType);
    return name;
  }

  /* ---------- 종류별 변환 ---------- */
  function buildSetting(s){
    const stype=SETTING_TYPES.includes(trim(s.type))?trim(s.type):'기타';
    const out={kind:'settings', key:maps.settingKey.get(s.id), status:statusOf('draft',s.status), title:str(s.title), type:stype};
    const group=settingGroupName(s.group, stype);
    if(group) out.group=group;
    if(stype==='스킬'){
      const m=skillMeta(s);
      out.skillKind=m.skillKind;
      if(m.skillKindCustom) out.skillKindCustom=m.skillKindCustom;
      if(m.skillLevel) out.skillLevel=m.skillLevel;
      if(m.skillGrade) out.skillGrade=m.skillGrade;
      if(m.skillAttr) out.skillAttr=m.skillAttr;
    }
    out.body=str(s.body);
    const tags=tagList(s.tags); if(tags.length) out.tags=tags;
    const linked=buildLinkedIds(s.linkedIds); if(linked.length) out.linkedIds=linked;
    // 연동 캐릭터 짧은 설명: 앱 { 캐릭터 id: 설명 } → ZIP { 캐릭터 key: 설명 }
    const notes={};
    if(s.linkedCharNotes&&typeof s.linkedCharNotes==='object'&&!Array.isArray(s.linkedCharNotes)){
      for(const cid of Object.keys(s.linkedCharNotes)){
        const ck=maps.charKey.get(cid);
        const note=trim(s.linkedCharNotes[cid]);
        if(ck&&note) notes[ck]=note;
      }
    }
    if(Object.keys(notes).length) out.linkedCharNotes=notes;
    // 문화↔지역 · 지역↔문화/법칙 양방향 참조 (같은 프로젝트의 해당 유형 설정만)
    for(const [field, wantType, outField] of [['linkedRegionIds','지역','linkedRegionKeys'],['linkedCultureIds','문화','linkedCultureKeys'],['linkedLawIds','법칙','linkedLawKeys']]){
      const keys=[...new Set(arrOf(s[field]).map(id=>settingKeyOfType(id,wantType)).filter(Boolean))];
      if(keys.length) out[outField]=keys;
    }
    if(stype==='문화'){ const era=trim(s.era).slice(0,80); if(era) out.era=era; }
    if(stype==='법칙'){ const articles=normLawArticles(s.lawArticles); if(articles.length) out.lawArticles=articles; }
    if(stype==='특수'){ const grades=normSpecialGrades(s.specialGrades); if(grades.length) out.specialGrades=grades; }
    if(stype==='직업'){ const stats=normStatGraph(s.baseStats); if(stats) out.baseStats=stats; }
    if(stype==='계급'){
      const rn=trim(s.rankName).slice(0,40); if(rn) out.rankName=rn;
      const tiers=normRankTiers(s.rankTiers); if(tiers.length) out.rankTiers=tiers;
    }
    return attachSyncMeta(out,'settings',s);
  }

  function buildBranchProfiles(c){
    if(!Array.isArray(c.branchProfiles)) return [];
    const out=[];
    for(const b of c.branchProfiles){
      if(!b||typeof b!=='object') continue;
      const bp={};
      const id=trim(b.id); if(id) bp.id=id;
      bp.title=trim(b.title).slice(0,80);
      bp.period=trim(b.period).slice(0,80);
      bp.statGraph=normStatGraph(b.statGraph);
      bp.commonSkills=[...new Set(arrOf(b.commonSkills).map(skillKeyOf).filter(Boolean))];
      bp.individualSkills=normIndividualSkills(b.individualSkills);
      const bpRanks=buildRankRefs(b.linkedRanks);
      if(bpRanks.length) bp.linkedRanks=bpRanks;
      bp.body=str(b.body);
      if(!bp.title&&!bp.period&&!bp.statGraph&&!bp.commonSkills.length&&!bp.individualSkills.length&&!bpRanks.length&&!bp.body.trim()) continue;
      /* v3.2.0: 분기별 프로필의 앱 전용 필드(HTML 본문 등)를 잃지 않게 _extra 로 함께 싣는다 */
      const handled=new Set(['id','title','period','statGraph','commonSkills','individualSkills','linkedRanks','body']);
      const extra={}; for(const k of Object.keys(b)){ if(!handled.has(k)&&b[k]!==undefined) extra[k]=b[k]; }
      if(Object.keys(extra).length) bp._extra=extra;
      out.push(bp);
    }
    return out;
  }

  function buildCharacter(c){
    const out={kind:'characters', key:maps.charKey.get(c.id), status:statusOf('idea',c.status), name:str(c.name)};
    const group=trim(c.group); if(group) out.group=group;
    if(trim(c.alias)) out.alias=str(c.alias);
    if(trim(c.age)) out.age=str(c.age);
    if(trim(c.role)) out.role=str(c.role);
    const race=settingKeyOfType(c.raceId,'종족'); if(race) out.raceKey=race;
    const region=settingKeyOfType(c.regionId,'지역'); if(region) out.regionKey=region;
    const cls=settingKeyOfType(c.classificationId,'분류'); if(cls) out.classificationKey=cls;
    const linked=buildLinkedIds(c.linkedIds); if(linked.length) out.linkedIds=linked;
    const jobs=[...new Set(arrOf(c.jobIds).map(id=>settingKeyOfType(id,'직업')).filter(Boolean))];
    if(jobs.length) out.jobKeys=jobs;
    const specials=[...new Set(arrOf(c.specialIds).map(id=>settingKeyOfType(id,'특수')).filter(Boolean))];
    if(specials.length) out.specialKeys=specials;
    const gradeMap={};
    if(c.specialGradeMap&&typeof c.specialGradeMap==='object'&&!Array.isArray(c.specialGradeMap)){
      for(const sid of Object.keys(c.specialGradeMap)){
        const grade=trim(c.specialGradeMap[sid]).slice(0,200);
        const sk=settingKeyOfType(sid,'특수');
        if(sk&&grade) gradeMap[sk]=grade;
      }
    }
    if(Object.keys(gradeMap).length) out.specialGradeMap=gradeMap;
    const linkedRanks=buildRankRefs(c.linkedRanks);
    if(linkedRanks.length) out.linkedRanks=linkedRanks;
    const stats=normStatGraph(c.statGraph); if(stats) out.statGraph=stats;
    const commonSkills=[...new Set(arrOf(c.commonSkills).map(skillKeyOf).filter(Boolean))];
    if(commonSkills.length) out.commonSkills=commonSkills;
    const individual=normIndividualSkills(c.individualSkills);
    if(individual.length) out.individualSkills=individual;
    const branches=buildBranchProfiles(c);
    if(branches.length) out.branchProfiles=branches;
    out.body=str(c.body);
    const tags=tagList(c.tags); if(tags.length) out.tags=tags;
    return attachSyncMeta(out,'characters',c);
  }

  function charKeyForToken(token){
    const t=trim(token);
    if(!t) return '';
    if(charByName.has(t)) return maps.charKey.get(charByName.get(t))||'';
    if(maps.charKey.has(t)) return maps.charKey.get(t);
    if(charByKey.has(t)) return maps.charKey.get(charByKey.get(t))||'';
    return '';
  }
  function buildRelation(r){
    const out={kind:'relations', key:maps.relationKey.get(r.id), status:statusOf('idea',r.status), title:str(r.title)};
    const rk=trim(r.kind); if(rk) out.relationKind=rk;
    const members=[];
    const addMember=key=>{ if(key&&!members.includes(key)) members.push(key); };
    for(const token of str(r.members!=null?r.members:(r.people||'')).split(/[,，、]/)){
      addMember(charKeyForToken(token));
    }
    /* v3.1.7: 연결 문서(linkedIds)로 연결된 캐릭터도 관계도 참여 캐릭터로 내보내 PC에서 내용이 비어 보이지 않게 한다 */
    for(const entry of arrOf(r.linkedIds)){
      const text=trim(entry);
      if(!text.startsWith('characters:')) continue;
      addMember(maps.charKey.get(text.slice('characters:'.length))||'');
    }
    out.members=members;
    out.body=str(r.body);
    const tags=tagList(r.tags); if(tags.length) out.tags=tags;
    const linked=buildLinkedIds(r.linkedIds); if(linked.length) out.linkedIds=linked;
    return attachSyncMeta(out,'relations',r);
  }
  /* v3.1.15: 조직도 '내부 관계도'(relationCharts)를 PC 웹 왕복용으로 직렬화 — 캐릭터 charId는 참조 키(characterKey)로 함께 내보낸다 */
  function buildRelationCharts(r){
    const charts=arrOf(r&&r.relationCharts);
    const out=[];
    for(const rc of charts){
      if(!rc||typeof rc!=='object') continue;
      const ci=out.length;
      const members=[];
      const seen=new Set();
      for(const m of arrOf(rc.members)){
        if(!m) continue;
        const o=typeof m==='string'?{name:m}:m;
        if(!o||typeof o!=='object') continue;
        const charId=trim(o.charId);
        const c=charId?charById.get(charId):null;
        const characterKey=charId?(maps.charKey.get(charId)||''):'';
        const name=str(o.name)||(c?str(c.name):'');
        if(!name&&!charId) continue;
        let id=trim(o.id);
        if(!id||seen.has(id)) id='rcm_'+ci+'_'+members.length;
        seen.add(id);
        const item={ id, name };
        if(charId) item.charId=charId;
        if(characterKey) item.characterKey=characterKey;
        members.push(item);
      }
      const mids=new Set(members.map(m=>m.id));
      const arrows=[];
      const seenA=new Set();
      for(const a of arrOf(rc.arrows)){
        if(!a||typeof a!=='object') continue;
        const from=trim(a.from), to=trim(a.to);
        if(!mids.has(from)||!mids.has(to)||from===to) continue;
        let id=trim(a.id);
        if(!id||seenA.has(id)) id='rca_'+ci+'_'+arrows.length;
        seenA.add(id);
        arrows.push({
          id, from, to,
          style:a.style==='dashed'?'dashed':'solid',
          dir:(a.dir==='backward'||a.dir==='both')?a.dir:'forward',
          color:['red','blue','green'].includes(a.color)?a.color:'red',
          label:str(a.label).slice(0,60)
        });
      }
      out.push({ id:trim(rc.id)||('rcc_'+ci), title:str(rc.title)||('관계도 '+(ci+1)), members, arrows });
    }
    return out;
  }
  function buildOrganization(r){
    const out={kind:'organization', key:maps.relationKey.get(r.id), status:statusOf('idea',r.status), title:str(r.title)};
    const ranks=arrOf(r.ranks), notes=arrOf(r.rankNotes);
    const rankChars=Array.isArray(r.rankCharacterIds)?r.rankCharacterIds:[];
    const pairs=[];
    for(let i=0;i<ranks.length;i++){
      if(!trim(ranks[i])) continue;
      const chars=[...new Set(arrOf(rankChars[i]).map(id=>maps.charKey.get(id)||'').filter(Boolean))];
      pairs.push([str(ranks[i]), str(notes[i]==null?'':notes[i]), chars]);
    }
    out.ranks=pairs.map(p=>p[0]);
    out.rankNotes=pairs.map(p=>p[1]);
    if(pairs.some(p=>p[2].length)) out.rankCharacterKeys=pairs.map(p=>p[2]);
    /* v3.1.15: 내부 관계도 — 항상 배열로 싣고(빈 배열 포함) PC에서 모두 지운 경우도 전달. 예전 ZIP처럼 필드가 없으면 가져오기 쪽에서 기존 값을 보존한다 */
    out.relationCharts=buildRelationCharts(r);
    out.body=str(r.body);
    const tags=tagList(r.tags); if(tags.length) out.tags=tags;
    const linked=buildLinkedIds(r.linkedIds); if(linked.length) out.linkedIds=linked;
    return attachSyncMeta(out,'organization',r);
  }
  function buildCharacterRelation(r){
    const a=maps.charKey.get(r.a)||'', b=maps.charKey.get(r.b)||'';
    if(!a||!b) return null;
    /* v3.1.7: 고유 key(기존 key 또는 'crel_' + 앱 id) — 라벨이 같거나 바뀌어도 덮어쓰기 대상이 정확히 매칭된다 */
    let key=trim(r.key)||('crel_'+trim(r.id));
    if(usedKeys.has(key)){ let n=2; while(usedKeys.has(key+'_'+n)) n++; key=key+'_'+n; }
    usedKeys.add(key);
    const out={kind:'characterRelations', key};
    out.label=trim(r.label)||'관계'; out.a=a; out.b=b;
    out.direction=r.direction==='out'?'out':'both'; out.lineStyle=r.lineStyle==='dashed'?'dashed':'solid';
    out.body=str(r.note!=null?r.note:(r.body||''));
    return attachSyncMeta(out,'characterRelations',r);
  }
  function buildTimeline(t){
    const out={kind:'timeline', key:maps.timelineKey.get(t.id), status:statusOf('draft',t.status), title:str(t.title)};
    const cat=timelineCategoryName(t.categoryId); if(cat) out.category=cat;
    if(trim(t.dateLabel)) out.dateLabel=str(t.dateLabel);
    const order=numOr(t.order); if(order!=null) out.order=order;
    const rel=[], seen=new Set();
    for(const item of arrOf(t.relatedCharacters)){
      if(!item||typeof item!=='object') continue;
      const ck=maps.charKey.get(trim(item.characterId||item.characterKey||''))||'';
      if(!ck||seen.has(ck)) continue;
      seen.add(ck);
      rel.push({characterKey:ck, note:trim(item.note)});
    }
    if(rel.length) out.relatedCharacters=rel;
    out.body=str(t.body);
    const tags=tagList(t.tags); if(tags.length) out.tags=tags;
    return attachSyncMeta(out,'timeline',t);
  }
  function buildCharacterTimeline(t){
    const ck=maps.charKey.get(t.characterId)||'';
    if(!ck) return null;
    const out={kind:'characterTimelines', key:maps.characterTimelineKey.get(t.id), status:statusOf('draft',t.status), title:str(t.title), characterKey:ck};
    if(trim(t.dateLabel)) out.dateLabel=str(t.dateLabel);
    const order=numOr(t.order); if(order!=null) out.order=order;
    const eventKey=maps.timelineKey.get(t.relatedEventId)||''; if(eventKey) out.relatedEventKey=eventKey;
    const subs=[];
    for(const s of arrOf(t.subEvents)){
      if(!s||typeof s!=='object') continue;
      const title=trim(s.title), body=str(s.body);
      if(!title&&!body.trim()) continue;
      subs.push({title:title||'세부 사건', body});
    }
    if(subs.length) out.subEvents=subs;
    out.body=str(t.body);
    const tags=tagList(t.tags); if(tags.length) out.tags=tags;
    /* 하위 세부 사건: 앱 id 기준 매칭·앱 전용 필드 복원용 메타 */
    const subMeta={}; const subOrder=[];
    for(const s of arrOf(t.subEvents)){
      if(!s||typeof s!=='object'||!trim(s.id)) continue;
      subOrder.push(trim(s.id));
      const hm=new Set(['id','title','body']); const ex={};
      for(const k of Object.keys(s)){ if(!hm.has(k)&&s[k]!==undefined) ex[k]=s[k]; }
      subMeta[trim(s.id)]=ex;
    }
    const extra={}; if(subOrder.length){ extra.subEventIds=subOrder; extra.subEventMeta=subMeta; }
    return attachSyncMeta(out,'characterTimelines',t,extra);
  }
  function buildStory(st){
    const out={kind:'stories', key:maps.storyKey.get(st.id), status:statusOf('draft',st.status), title:str(st.title)};
    const folder=folderNameOf('storyFolders', st.folderId, st.folder); if(folder) out.folder=folder;
    out.body=str(st.body);
    const tags=tagList(st.tags); if(tags.length) out.tags=tags;
    return attachSyncMeta(out,'stories',st);
  }
  function buildSerial(sr){
    const out={kind:'serials', key:maps.serialKey.get(sr.id), status:statusOf('serial',sr.status), title:str(sr.title)};
    const folder=folderNameOf('serialFolders', sr.folderId, sr.folder); if(folder) out.folder=folder;
    if(trim(sr.episode)) out.episode=str(sr.episode);
    out.body=str(sr.body);
    const tags=tagList(sr.tags); if(tags.length) out.tags=tags;
    return attachSyncMeta(out,'serials',sr);
  }
  function buildForeshadow(n){
    const status=FORESHADOW_STATUSES.includes(n.status)?n.status:'open';
    const importance=FORESHADOW_IMPORTANCES.includes(n.importance)?n.importance:'normal';
    const out={kind:'foreshadows', key:maps.foreshadowKey.get(n.id), title:str(n.title), content:str(n.content), status, importance};
    const folder=safeFolder(n.folder); if(folder) out.folder=folder;
    const planted=[...new Set(arrOf(n.plantedSerialIds).map(id=>maps.serialKey.get(id)||'').filter(Boolean))];
    if(planted.length) out.plantedSerialKeys=planted;
    const resolved=[...new Set(arrOf(n.resolvedSerialIds).map(id=>maps.serialKey.get(id)||'').filter(Boolean))];
    if(resolved.length) out.resolvedSerialKeys=resolved;
    const related=[...new Set(arrOf(n.relatedCharacterIds).map(id=>maps.charKey.get(id)||'').filter(Boolean))];
    if(related.length) out.relatedCharacterKeys=related;
    const tags=tagList(n.tags); if(tags.length) out.tags=tags;
    return attachSyncMeta(out,'foreshadows',n);
  }
  function buildSentenceVault(v){
    const out={kind:'sentenceVault', key:maps.sentenceKey.get(v.id), category:SENTENCE_CATEGORIES.includes(v.category)?v.category:'dialogue', text:str(v.text)};
    const label=trim(v.label); if(label) out.label=label;
    const storyKey=maps.storyKey.get(v.sourceStoryId)||''; if(storyKey) out.sourceStoryKey=storyKey;
    if(trim(v.sourceExcerpt)) out.sourceExcerpt=str(v.sourceExcerpt);
    const chars=[...new Set(arrOf(v.characterIds).map(id=>maps.charKey.get(id)||'').filter(Boolean))];
    if(chars.length) out.characterKeys=chars;
    if(trim(v.memo)) out.memo=str(v.memo);
    const tags=tagList(v.tags); if(tags.length) out.tags=tags;
    return attachSyncMeta(out,'sentenceVault',v);
  }
  /* 게시글을 타래별로 한 번에 묶어 둔다(O(타래×게시글) → O(게시글)) */
  const postsByThread=new Map();
  for(const p of postList){ if(!p) continue; let arr=postsByThread.get(p.threadId); if(!arr){ arr=[]; postsByThread.set(p.threadId,arr); } arr.push(p); }
  function buildSseol(thread){
    const list=(postsByThread.get(thread.id)||[]).slice().sort((a,b)=>(a.created||0)-(b.created||0))
      .filter(p=>str(p.text).trim()!=='');
    if(!list.length) return null;
    const posts=list.map(p=>str(p.text));
    /* v3.2.0: 게시글 고유 id·앱 전용 정보(좋아요·이미지·인용)를 보존 메타로 싣는다 */
    const postMetas=list.map(p=>{ const m={id:trim(p.id)}; if(p.liked) m.liked=true; if(Array.isArray(p.images)&&p.images.length) m.images=p.images; if(p.quote) m.quote=p.quote; if(trim(p.threadLinkId)) m.threadLinkId=trim(p.threadLinkId); if(p.created) m.created=p.created; if(p.updated&&p.updated!==p.created) m.updated=p.updated; return m; });
    return attachSyncMeta({kind:'sseol', key:maps.sseolKey.get(thread.id), title:trim(thread.name)||'기본 타래', posts},'sseol',thread,{postMetas});
  }

  /* ---------- 조립 ---------- */
  const items=[];
  if(allowed('settings')) for(const s of settingList) items.push(buildSetting(s));
  if(allowed('characters')) for(const c of charList) items.push(buildCharacter(c));
  if(allowed('relations')) for(const r of relationList) items.push(buildRelation(r));
  if(allowed('organization')) for(const r of orgList) items.push(buildOrganization(r));
  if(allowed('characterRelations')) for(const r of characterRelationList){ const item=buildCharacterRelation(r); if(item) items.push(item); }
  if(allowed('timeline')) for(const t of timelineList) items.push(buildTimeline(t));
  if(allowed('characterTimelines')) for(const t of characterTimelineList){ const item=buildCharacterTimeline(t); if(item) items.push(item); }
  if(allowed('stories')) for(const st of storyList) items.push(buildStory(st));
  if(allowed('serials')) for(const sr of serialList) items.push(buildSerial(sr));
  for(const n of foreshadowList) items.push(buildForeshadow(n));
  for(const v of sentenceList) items.push(buildSentenceVault(v));
  for(const thread of threadList){ const item=buildSseol(thread); if(item) items.push(item); }
  /* v4.0.0 (Section 8): 오타 교정 사전(db.proofreaderRules · db.proofreaderIgnore)은 Android 내부 데이터다.
     PC 왕복용 프로젝트 ZIP에는 proofreader 항목을 넣지 않는다 — PC에서 원고를 수정해 Android로 되가져와도
     기존 교정 사전·무시 목록은 그대로 유지된다(creative-import 는 이 항목을 건드리지 않는다).
     전체 백업(전체백업.zip · JSON)은 db 전체를 그대로 실어 교정 사전 포함 복원은 기존과 동일하다. */

  const counts={};
  for(const item of items) counts[item.kind]=(counts[item.kind]||0)+1;
  const summary=KIND_ORDER.filter(k=>counts[k]).map(k=>(KIND_LABELS[k]||k)+' '+counts[k]).join(' · ');
  /* v4.7.1: 직접 입력해 칩으로 저장해 둔 스킬 속성 목록(db.skillAttrCustom)도 PC 왕복에 함께 싣는다 */
  const attrCustom=(()=>{ const raw=Array.isArray(db.skillAttrCustom)?db.skillAttrCustom:[]; const out=[], seen=new Set(); for(const a of raw){ const v=trim(a).slice(0,30); if(!v) continue; const l=v.toLowerCase(); if(seen.has(l)) continue; seen.add(l); out.push(v); } return out; })();
  const payload={format:FORMAT, version:FORMAT_VERSION, projectId:pid, projectName:trim(project.name||project.title), exportedAt:Date.now(), fieldPresence:true, items};
  if(attrCustom.length) payload.skillAttrCustom=attrCustom;
  return {ok:items.length>0, reason:items.length?'':'empty', items, counts, summary:summary+(items.length?' (총 '+items.length+'개)':''), payload, project:project};
}

function exportStamp(date){
  const d=date instanceof Date?date:new Date();
  return ''+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
}
function exportFileName(project, date){
  const raw=trim(project&&(project.name||project.title))||'창작소';
  const safe=typeof safeFileName==='function'?safeFileName(raw):raw.replace(/[\\/:*?"<>|]/g,'_').trim()||'창작소';
  return safe+'_창작데이터_'+exportStamp(date)+'.zip';
}

/* ---------- 내보내기 실행 (버튼: 창작 데이터 내보내기) ---------- */
async function studioCreativeExport(){
  let built;
  try{ built=buildCreativeExportPayload(); }
  catch(err){ alert('내보내기 실패: '+(err&&err.message||err)); return {ok:false, reason:'error', error:String(err&&err.message||err)}; }
  if(!built.ok){
    if(built.reason==='empty') alert('내보낼 창작 데이터가 없습니다.');
    return built;
  }
  const CZ=window.CreativeZip;
  if(!CZ||typeof CZ.createZip!=='function'){ alert('ZIP 생성 기능을 불러오지 못했습니다.'); return {ok:false, reason:'no-zip'}; }
  const date=new Date();
  let bytes;
  try{
    const jsonText=JSON.stringify(built.payload,null,2);
    bytes=CZ.createZip([{name:'data.json', data:jsonText}], {date});
  }
  catch(err){ alert('내보내기 실패: '+(err&&err.message||err)); return {ok:false, reason:'error', error:String(err&&err.message||err)}; }
  const fileName=exportFileName(built.project, date);
  const blob=new Blob([bytes], {type:'application/zip'});
  if(typeof appSaveBlob==='function') await appSaveBlob(blob, fileName);
  else if(window.Android&&typeof Android.saveDataUrl==='function'){
    const reader=new FileReader();
    reader.onload=()=>Android.saveDataUrl(fileName, reader.result);
    reader.readAsDataURL(blob);
  } else {
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download=fileName;
    a.click();
    setTimeout(()=>{ try{URL.revokeObjectURL(a.href);}catch(_){} },700);
  }
  alert(built.summary+' 내보내기 완료');
  return {ok:true, fileName, payload:built.payload, counts:built.counts, summary:built.summary, bytes};
}

window.studioCreativeExport=studioCreativeExport;
window.csCreativeExport={buildCreativeExportPayload, exportFileName, studioCreativeExport};
})();
