/* ===== v4.9.1 (351 script): 커스텀 계산기 — 더보기 → 도구함 → 커스텀 계산기 =====
   - v4.9.0(보드 카드 bb74c33954e1) + v4.9.1(#16966·#16977·#16992) 직관적 체인 입력 개편:
     '1 은화 = 12 동화', '1 금화 = 10 은화'처럼 이웃한 단위를 골라 차례대로 연결한다.
     각 단위는 refUnit(기준이 되는 단위 이름) · refFactor(1단위 = 숫자 × refUnit)를 저장하고
     ratio(기준 단위 대비 값)는 연결 사슬을 따라 자동 계산한다(순환 참조는 인라인 오류로 차단).
     v4.9.0 저장 데이터·옛 백업(refUnit/refFactor 없음)은 refUnit=baseUnit, refFactor=ratio로 자연스럽게 이어 받는다.
     만들기·수정 창: '1 [단위] = [숫자] [기준 단위 ▾]' 문장형 행 + 실시간 '→ 동화 120' 미리보기,
     [+ 단위 추가]는 바로 앞 단위를 자동 선택 · 계산 화면에는 공식 한 줄 요약(1 은화 = 12 동화 · 1 금화 = 10 은화 (= 동화 120)).
     100% 오프라인 · 다크/라이트 지원 · PC 웹(docs/) 미적용.
   - 화면: 도구함(#studioToolbox) 안에서 다른 도구들처럼 동작한다(하단 메뉴 유지 · 스크롤 여백은 기존 도구함 규칙).
       ① 목록: [+ 계산기 만들기] · 전체/즐겨찾기 필터 · 계산기 카드(색 띠/색 워시 · 단위 수 · 별 · 수정/복제/삭제)
       ② 계산: 헤더(뒤로 · 이름/설명 · 별 · 수정 · 복제) · 숫자 입력란(inputmode=decimal) + 단위 선택 버튼(인라인 피커)
               · 실시간 환산 결과(큰 단위 → 작은 단위) · 개별 복사(복사했어요 토스트) · 전체 복사 · 기록 저장
               · 나머지 단위 병기 카드(예: 334년 = 55주기 4년) · 최근 계산 기록(최대 15개 · 복원/삭제/전체 삭제)
   - 만들기·수정 창 #csCalcFormLayer(z 1300) · 삭제/기록 확인 창 #csCalcConfirmLayer(z 1320) — 337 레이어 표에 등록.
     → Android 뒤로가기: 확인 창 → 만들기·수정 창 → 계산 화면 → 계산기 목록 → 도구함 → 더보기.
   - 데이터(db · 전체 백업/복원 자동 포함 · 구버전 백업 호환):
       db.customCalculators[] { id, name, desc, color, baseUnit, units[{name,ratio,refUnit,refFactor}], suffix, decimals(0~6),
                                remainder, favorite, history[{id,input,unit,at}], createdAt, updatedAt }
       db.customCalcSeeded   기본 5종을 한 번이라도 채웠는지(사용자가 모두 지워도 다시 채우지 않음)
     normalize/emptyDB/persist 래퍼로 구버전 백업도 안전하게 보정 · 처음 열 때만 기본 5종 시드.
   - 아이콘은 전부 단색 외곽선 SVG(currentColor · stroke-width 1.65 · 24px). 컬러 이모지 없음.
   - 공개 API: window.StudioCustomCalc / window.csCalcFormClose / window.csCalcConfirmClose. */
(function(){
'use strict';
if(window.StudioCustomCalc) return;

/* ------------------------------------------------------------------ *
 *  상수 · 아이콘
 * ------------------------------------------------------------------ */
const KEY_CALCS='customCalculators', KEY_SEEDED='customCalcSeeded';
const MAX_HISTORY=15, MAX_UNITS=24, MAX_NAME=30, MAX_DESC=80, MAX_UNIT_NAME=16, MAX_SUFFIX=8;
const DEFAULT_DECIMALS=4, DEFAULT_COLOR='#7b61a8';
const COLOR_PRESETS=['#c8922c','#6f5bd2','#2f8fb8','#2f9a7a','#b85a7a','#7b61a8','#c0563f','#5b6b7f'];

function svg(p){
  return '<svg class="ccIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+p+'</svg>';
}
const IC={
  calc: svg('<rect x="4.5" y="3.5" width="15" height="17" rx="2.6"/><path d="M8 7.4h8"/><path d="M8.2 11.3h.6M11.7 11.3h.6M15.2 11.3h.6M8.2 14.4h.6M11.7 14.4h.6M15.2 14.4h.6M8.2 17.5h2.7M15.2 17.5h.6"/>'),
  chevron: svg('<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>'),
  chevronDown: svg('<path d="m6 9.5 6 6 6-6"/>'),
  chevronUp: svg('<path d="m6 14.5 6-6 6 6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  star: svg('<path d="m12 3.8 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 17.1l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>'),
  copy: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>'),
  edit: svg('<path d="M4.5 19.5h4l10.2-10.2a1.6 1.6 0 0 0 0-2.3l-1.7-1.7a1.6 1.6 0 0 0-2.3 0L4.5 15.5z"/><path d="m13.2 6.8 4 4"/>'),
  trash: svg('<path d="M4.5 7.5h15M9.5 7.5V5.4a1.4 1.4 0 0 1 1.4-1.4h2.2a1.4 1.4 0 0 1 1.4 1.4v2.1M6.7 7.5l.9 11.1a1.6 1.6 0 0 0 1.6 1.5h5.6a1.6 1.6 0 0 0 1.6-1.5l.9-11.1M10.2 11v5.4M13.8 11v5.4"/>'),
  duplicate: svg('<rect x="4.5" y="4.5" width="11" height="11" rx="2"/><path d="M9 19.5h8.5a2 2 0 0 0 2-2V9"/>'),
  close: svg('<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>'),
  save: svg('<path d="M5 4.5h11.2L19.5 7.8V19.5H5z"/><path d="M8.5 4.5V9h7V4.5M8.5 19.5v-5.2h7v5.2"/>')
};

/* ------------------------------------------------------------------ *
 *  유틸
 * ------------------------------------------------------------------ */
function escp(v){
  return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function uidSafe(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function clampInt(v,min,max,def){
  const n=parseInt(v,10);
  if(!isFinite(n)) return def;
  return Math.max(min,Math.min(max,n));
}
function isHexColor(s){ return /^#[0-9a-fA-F]{6}$/.test(String(s||'')); }
function unitKey(s){ return String(s==null?'':s).replace(/\s+/g,' ').trim().toLowerCase(); }
function cleanRatio(n){
  if(typeof n!=='number' || !isFinite(n) || n<=0) return NaN;
  const r=Number(n.toPrecision(12));
  return isFinite(r) && r>0 ? r : NaN;
}
function normalizeHex(raw){
  let s=String(raw==null?'':raw).trim();
  if(!s) return null;
  if(s[0]!=='#') s='#'+s;
  if(/^#[0-9a-fA-F]{3}$/.test(s)) s='#'+s[1]+s[1]+s[2]+s[2]+s[3]+s[3];
  if(!isHexColor(s)) return null;
  return s.toLowerCase();
}
function contrastInk(hex){
  const h=String(hex||'').replace('#','');
  if(!/^[0-9a-fA-F]{6}$/.test(h)) return '#ffffff';
  const r=parseInt(h.slice(0,2),16), g=parseInt(h.slice(2,4),16), b=parseInt(h.slice(4,6),16);
  return (r*299+g*587+b*114)/1000>168?'#201d2b':'#ffffff';
}
function copyText(text){
  const t=String(text==null?'':text);
  try{
    if(navigator.clipboard && typeof navigator.clipboard.writeText==='function'){
      const p=navigator.clipboard.writeText(t);
      if(p && typeof p.catch==='function') p.catch(()=>{});
      return true;
    }
  }catch(_){ }
  try{
    const ta=document.createElement('textarea');
    ta.value=t; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.left='-9999px'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    const ok=document.execCommand && document.execCommand('copy');
    ta.remove();
    return ok!==false;
  }catch(_){ return false; }
}

/* ------------------------------------------------------------------ *
 *  숫자 · 환산 계산
 * ------------------------------------------------------------------ */
function parseAmount(raw){
  let s=String(raw==null?'':raw).trim().replace(/[,\s]/g,'');
  if(!s) return {ok:false, empty:true};
  if(!/^\d+(\.\d*)?$|^\.\d+$/.test(s)) return {ok:false, invalid:true};
  let v=Number(s);
  if(!isFinite(v)) return {ok:false, invalid:true};
  if(/^\./.test(s)) s='0'+s;
  if(/^0+(?=\d)/.test(s)) s=s.replace(/^0+(?=\d)/,'');
  if(/\.$/.test(s)) s=s.slice(0,-1);
  return {ok:true, value:v, clean:s};
}
function roundTo(n,d){
  const f=Math.pow(10,d);
  if(n>=1e15) return n;
  return Math.round(n*f + 1e-9)/f;
}
function formatNumber(n,decimals){
  if(n==null || !isFinite(n)) return '—';
  const d=clampInt(decimals,0,6,DEFAULT_DECIMALS);
  const neg=n<0;
  let s=roundTo(Math.abs(n),d).toFixed(d);
  if(s.indexOf('.')>=0) s=s.replace(/0+$/,'').replace(/\.$/,'');
  if(s==='') s='0';
  const parts=s.split('.');
  parts[0]=parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,',');
  s=parts.join('.');
  return (neg && s!=='0' ? '-' : '')+s;
}
function allUnits(calc){
  const list=[{name:calc.baseUnit, ratio:1, base:true}];
  for(const u of (calc.units||[])) list.push({name:u.name, ratio:u.ratio, base:false});
  return list.sort((a,b)=>b.ratio-a.ratio);
}
/* 단위 연결(refUnit/refFactor)을 기준 단위까지 따라가 ratio 를 구한다.
   defs: [{name, refUnit, refFactor}] · 반환: [{ok:true, ratio} | {ok:false, code:'cycle'|'missing'|'factor', path?}] */
function resolveUnitGraph(baseName, defs){
  const baseKey=unitKey(baseName);
  const byKey=new Map();
  defs.forEach((d,i)=>{ const k=unitKey(d.name); if(k && !byKey.has(k)) byKey.set(k,i); });
  const out=new Array(defs.length), state=new Array(defs.length).fill(0), stack=[];
  function visit(i){
    if(state[i]===2) return out[i];
    if(state[i]===1){
      const at=stack.indexOf(i);
      const cyc=stack.slice(at>=0?at:0).concat(i).map(idx=>defs[idx].name);
      return {ok:false, code:'cycle', path:cyc};
    }
    state[i]=1; stack.push(i);
    const d=defs[i];
    const f=Number(d.refFactor);
    let res;
    if(!isFinite(f) || f<=0){
      res={ok:false, code:'factor'};
    }else{
      let refKey=unitKey(d.refUnit)||baseKey;
      if(refKey===baseKey){
        const ratio=cleanRatio(f);
        res=isFinite(ratio)?{ok:true, ratio:ratio}:{ok:false, code:'factor'};
      }else if(!byKey.has(refKey)){
        res={ok:false, code:'missing', refUnit:d.refUnit};
      }else{
        const j=byKey.get(refKey);
        const dep=visit(j);
        if(!dep.ok) res={ok:false, code:dep.code, path:dep.path, refUnit:d.refUnit, refIndex:j};
        else{
          const ratio=cleanRatio(f*dep.ratio);
          res=isFinite(ratio)?{ok:true, ratio:ratio}:{ok:false, code:'factor'};
        }
      }
    }
    stack.pop(); state[i]=2; out[i]=res;
    return res;
  }
  for(let i=0;i<defs.length;i++) visit(i);
  return out;
}
function canonicalRefName(baseName, defs, refUnit){
  const rk=unitKey(refUnit);
  if(!rk || rk===unitKey(baseName)) return baseName;
  const hit=defs.find(d=>unitKey(d.name)===rk);
  return hit?hit.name:String(refUnit||baseName);
}
function unitRelationText(baseName, u){
  if(!u) return '';
  const base=String(baseName||'').trim();
  const ref=String(u.refUnit==null?'':u.refUnit).trim()||base;
  const f=Number(u.refFactor!=null?u.refFactor:u.ratio);
  let s='1 '+u.name+' = '+formatNumber(f,6)+' '+ref;
  const ratio=Number(u.ratio);
  if(unitKey(ref)!==unitKey(base) && isFinite(ratio)) s+=' (= '+base+' '+formatNumber(ratio,6)+')';
  return s;
}
function formulaSummary(calc){
  if(!calc) return '';
  const base=String(calc.baseUnit||'').trim();
  const list=Array.isArray(calc.units)?calc.units:[];
  return list.map(u=>unitRelationText(base,u)).join(' · ');
}
function breakdownUnits(base, units, decimals){
  let rem=Math.abs(Number(base)||0);
  const neg=Number(base)<0;
  const EPS=1e-9;
  const parts=[];
  const arr=units||[];
  for(let i=0;i<arr.length;i++){
    const u=arr[i];
    if(!(u.ratio>0)) continue;
    if(i===arr.length-1){
      const txt=formatNumber(rem/u.ratio, decimals);
      if(!(parts.length && txt==='0')) parts.push(txt+u.name);
      break;
    }
    let count=Math.floor(rem/u.ratio + EPS);
    if(count>0){
      parts.push(String(count).replace(/\B(?=(\d{3})+(?!\d))/g,',')+u.name);
      rem-=count*u.ratio;
      if(rem<0) rem=0;
    }
  }
  if(!parts.length) parts.push(formatNumber(0,decimals)+(arr.length?arr[arr.length-1].name:''));
  return (neg?'-':'')+parts.join(' ');
}
function computeResults(calc, rawInput, unitName){
  const units=allUnits(calc||{baseUnit:'',units:[]});
  const cur=units.find(u=>u.name===unitName)||units.find(u=>u.base)||units[0]||{name:'',ratio:1};
  const amount=parseAmount(rawInput);
  const suffix=calc && calc.suffix ? calc.suffix : '';
  const decimals=calc ? calc.decimals : DEFAULT_DECIMALS;
  if(!amount.ok || !(cur.ratio>0)){
    return {
      ok:false, units:units, cur:cur, amount:amount,
      rows:units.map(u=>({name:u.name, ratio:u.ratio, base:!!u.base, active:u.name===cur.name, text:''})),
      breakdown:''
    };
  }
  const baseValue=amount.value*cur.ratio;
  const rows=units.map(u=>({
    name:u.name, ratio:u.ratio, base:!!u.base, active:u.name===cur.name,
    text:formatNumber(baseValue/u.ratio, decimals)+suffix
  }));
  const out={ok:true, units:units, cur:cur, amount:amount, baseValue:baseValue, rows:rows, breakdown:''};
  if(calc && calc.remainder) out.breakdown=breakdownUnits(baseValue, units, decimals);
  return out;
}

/* ------------------------------------------------------------------ *
 *  db 접근 · 정규화 (전체 백업/복원 자동 포함 · 구버전 호환)
 * ------------------------------------------------------------------ */
function dbRef(){
  try{ if(typeof db!=='undefined' && db && typeof db==='object') return db; }catch(_){ }
  return null;
}
function ensureDbShape(d){
  const t=d||dbRef();
  if(!t) return null;
  if(!Array.isArray(t[KEY_CALCS])) t[KEY_CALCS]=[];
  if(typeof t[KEY_SEEDED]!=='boolean') t[KEY_SEEDED]=false;
  return t;
}
function saveDb(){
  try{ if(typeof window.persist==='function') window.persist(); }catch(_){ }
}
function normalizeUnitList(rawUnits, baseName){
  const out=[];
  const seen=new Set();
  const bkey=unitKey(baseName);
  if(bkey) seen.add(bkey);
  const arr=Array.isArray(rawUnits)?rawUnits:[];
  const defs=[];
  for(const u of arr){
    if(!u || typeof u!=='object') continue;
    const name=String(u.name==null?'':u.name).replace(/\s+/g,' ').trim().slice(0,MAX_UNIT_NAME);
    if(!name) continue;
    const key=unitKey(name);
    if(seen.has(key)) continue;
    seen.add(key);
    const rawRatio=cleanRatio(Number(u.ratio));
    const hasRef=(u.refFactor!==undefined && u.refFactor!==null && String(u.refFactor).trim()!=='');
    let refFactor=hasRef?Number(u.refFactor):rawRatio;
    let refUnit=hasRef?String(u.refUnit==null?'':u.refUnit).replace(/\s+/g,' ').trim().slice(0,MAX_UNIT_NAME):String(baseName);
    if(!isFinite(refFactor) || refFactor<=0) refFactor=rawRatio;
    defs.push({name:name, refUnit:refUnit||String(baseName), refFactor:refFactor, legacyRatio:rawRatio});
    if(defs.length>=MAX_UNITS-1) break;
  }
  let res=resolveUnitGraph(baseName, defs);
  let changed=false;
  defs.forEach((d,i)=>{
    if(!res[i].ok && isFinite(d.legacyRatio)){
      d.refUnit=String(baseName); d.refFactor=d.legacyRatio; changed=true;
    }
  });
  if(changed) res=resolveUnitGraph(baseName, defs);
  defs.forEach((d,i)=>{
    const r=res[i];
    if(r && r.ok){
      out.push({name:d.name, ratio:r.ratio, refUnit:canonicalRefName(baseName,defs,d.refUnit), refFactor:d.refFactor});
    }else if(isFinite(d.legacyRatio)){
      out.push({name:d.name, ratio:d.legacyRatio, refUnit:String(baseName), refFactor:d.legacyRatio});
    }
  });
  return out;
}
function normalizeHistory(raw){
  if(!Array.isArray(raw)) return [];
  const out=[];
  const seen=new Set();
  for(const h of raw){
    if(!h || typeof h!=='object') continue;
    let input=String(h.input==null?'':h.input).replace(/[,\s]/g,'').slice(0,40);
    if(!input || !/^\d+(\.\d*)?$|^\.\d+$/.test(input)) continue;
    const unit=String(h.unit==null?'':h.unit).replace(/\s+/g,' ').trim().slice(0,MAX_UNIT_NAME);
    if(!unit) continue;
    let id=String(h.id==null?'':h.id).trim().slice(0,60);
    if(!id || seen.has(id)) id='ch_'+uidSafe();
    while(seen.has(id)) id='ch_'+uidSafe();
    seen.add(id);
    const at=Number(h.at)||Date.now();
    out.push({id:id, input:input, unit:unit, at:at});
    if(out.length>=MAX_HISTORY) break;
  }
  return out;
}
function normalizeCalc(raw, seen, idx){
  if(!raw || typeof raw!=='object' || Array.isArray(raw)) return null;
  const name=String(raw.name==null?'':raw.name).replace(/\s+/g,' ').trim().slice(0,MAX_NAME);
  if(!name) return null;
  let id=String(raw.id==null?'':raw.id).trim().slice(0,60);
  if(!id || seen.has(id)) id='cc_'+uidSafe();
  while(seen.has(id)) id='cc_'+uidSafe();
  seen.add(id);
  const baseUnit=String(raw.baseUnit==null?'':raw.baseUnit).replace(/\s+/g,' ').trim().slice(0,MAX_UNIT_NAME)||'기준';
  const color=normalizeHex(raw.color)||DEFAULT_COLOR;
  const decimals=clampInt(raw.decimals,0,6,DEFAULT_DECIMALS);
  const suffix=String(raw.suffix==null?'':raw.suffix).trim().slice(0,MAX_SUFFIX);
  const now=Date.now();
  const createdAt=Number(raw.createdAt)||now;
  const updatedAt=Number(raw.updatedAt)||createdAt;
  const calc={
    id:id, name:name,
    desc:String(raw.desc==null?'':raw.desc).replace(/\s+/g,' ').trim().slice(0,MAX_DESC),
    color:color, baseUnit:baseUnit,
    units:normalizeUnitList(raw.units, baseUnit),
    suffix:suffix, decimals:decimals,
    remainder:!!raw.remainder, favorite:!!raw.favorite,
    history:normalizeHistory(raw.history),
    createdAt:createdAt, updatedAt:updatedAt
  };
  if(raw.seedKey) calc.seedKey=String(raw.seedKey).slice(0,40);
  return calc;
}
function normalizeCustomCalc(d){
  if(!d || typeof d!=='object') return d;
  const seen=new Set();
  const arr=Array.isArray(d[KEY_CALCS])?d[KEY_CALCS]:[];
  d[KEY_CALCS]=arr.map((x,i)=>normalizeCalc(x,seen,i)).filter(Boolean);
  d[KEY_SEEDED]=!!d[KEY_SEEDED];
  return d;
}

/* 기본 제공 계산기 5종 — 자유롭게 수정·복제·삭제 가능한 예시 값 */
function seedDefs(){
  return [
    { id:'cc_seed_fantasy_currency', name:'판타지 화폐', desc:'동화·은화·금화·백금화 환산', color:'#c8922c', baseUnit:'동화',
      units:[{name:'은화',ratio:100,refUnit:'동화',refFactor:100},{name:'금화',ratio:10000,refUnit:'은화',refFactor:100},{name:'백금화',ratio:1000000,refUnit:'금화',refFactor:100}],
      suffix:'개', decimals:4, remainder:false, favorite:false, seedKey:'fantasy_currency' },
    { id:'cc_seed_era', name:'세계관 연대', desc:'년·주기(6년)로 긴 시간 세기', color:'#6f5bd2', baseUnit:'년',
      units:[{name:'주기',ratio:6,refUnit:'년',refFactor:6}],
      suffix:'', decimals:4, remainder:true, favorite:false, seedKey:'era' },
    { id:'cc_seed_mana', name:'마력 환산', desc:'MP와 마석 등급 환산', color:'#2f8fb8', baseUnit:'MP',
      units:[{name:'하급 마석',ratio:100,refUnit:'MP',refFactor:100},{name:'중급 마석',ratio:500,refUnit:'하급 마석',refFactor:5},{name:'상급 마석',ratio:2500,refUnit:'중급 마석',refFactor:5},{name:'최상급 마석',ratio:10000,refUnit:'상급 마석',refFactor:4}],
      suffix:'', decimals:4, remainder:false, favorite:false, seedKey:'mana' },
    { id:'cc_seed_length', name:'거리 및 길이', desc:'mm·cm·m·km 단위 환산', color:'#2f9a7a', baseUnit:'mm',
      units:[{name:'cm',ratio:10,refUnit:'mm',refFactor:10},{name:'m',ratio:1000,refUnit:'cm',refFactor:100},{name:'km',ratio:1000000,refUnit:'m',refFactor:1000}],
      suffix:'', decimals:4, remainder:false, favorite:false, seedKey:'length' },
    { id:'cc_seed_weight', name:'무게', desc:'mg·g·kg·t 단위 환산', color:'#b85a7a', baseUnit:'mg',
      units:[{name:'g',ratio:1000,refUnit:'mg',refFactor:1000},{name:'kg',ratio:1000000,refUnit:'g',refFactor:1000},{name:'t',ratio:1000000000,refUnit:'kg',refFactor:1000}],
      suffix:'', decimals:4, remainder:false, favorite:false, seedKey:'weight' }
  ];
}
function ensureSeeded(){
  const d=ensureDbShape();
  if(!d) return false;
  if(d[KEY_SEEDED]) return false;
  if(!d[KEY_CALCS].length){
    const now=Date.now();
    const seen=new Set();
    d[KEY_CALCS]=seedDefs().map((c,i)=>normalizeCalc(Object.assign({},c,{createdAt:now+i,updatedAt:now+i,history:[]}),seen,i)).filter(Boolean);
  }
  d[KEY_SEEDED]=true;
  saveDb();
  return true;
}
function calcs(){
  const d=ensureDbShape();
  return d?d[KEY_CALCS]:[];
}
function findCalc(id){
  if(!id) return null;
  return calcs().find(c=>c.id===id)||null;
}
function uniqueName(base){
  const names=new Set(calcs().map(c=>c.name.toLowerCase()));
  let n=String(base||'').slice(0,MAX_NAME), i=2;
  while(names.has(n.toLowerCase())){
    const suffix=' '+i;
    n=String(base||'').slice(0,Math.max(1,MAX_NAME-suffix.length))+suffix;
    i++;
  }
  return n;
}

/* ------------------------------------------------------------------ *
 *  상태 · 토스트
 * ------------------------------------------------------------------ */
const state={ view:'list', filter:'all', calcId:null, input:'', unit:'', pickerOpen:false };
let hostEl=null, formLayer=null, confirmLayer=null, formState=null, confirmCfg=null;
let toastEl=null, toastTimer=0;

function toast(msg){
  const text=String(msg==null?'':msg);
  if(!toastEl){
    toastEl=document.createElement('div');
    toastEl.id='ccToast';
    toastEl.setAttribute('role','status');
    toastEl.setAttribute('aria-live','polite');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent=text;
  toastEl.classList.add('show');
  if(toastTimer){ clearTimeout(toastTimer); toastTimer=0; }
  toastTimer=setTimeout(()=>{ if(toastEl) toastEl.classList.remove('show'); toastTimer=0; }, 1800);
}
function hideToast(){
  if(toastTimer){ clearTimeout(toastTimer); toastTimer=0; }
  if(toastEl) toastEl.classList.remove('show');
}

/* ------------------------------------------------------------------ *
 *  목록 화면
 * ------------------------------------------------------------------ */
function listHeadHtml(){
  return '<div class="stxHead"><button type="button" data-stx-back aria-label="뒤로"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m14.5 5.5-6.5 6.5 6.5 6.5"/></svg></button><div class="stxHeadText"><h2>커스텀 계산기</h2><p>나만의 단위와 환산 기준을 설정해 계산하기</p></div></div>';
}
function sortedCalcs(){
  return calcs().map((c,i)=>({c:c,i:i})).sort((a,b)=>{
    const fa=a.c.favorite?1:0, fb=b.c.favorite?1:0;
    if(fa!==fb) return fb-fa;
    return a.i-b.i;
  }).map(x=>x.c);
}
function cardHtml(c){
  const color=isHexColor(c.color)?c.color:DEFAULT_COLOR;
  const style='--cc-color:'+color+';--cc-ink:'+contrastInk(color);
  const n=allUnits(c).length;
  return '<div class="ccCard" data-cc-act="open" data-id="'+escp(c.id)+'" style="'+style+'" role="button" tabindex="0" aria-label="'+escp(c.name)+' 열기">'
    + '<div class="ccCardTop">'
    +   '<div class="ccCardIcon">'+IC.calc+'</div>'
    +   '<div class="ccCardText"><b>'+escp(c.name)+'</b>'+(c.desc?'<small>'+escp(c.desc)+'</small>':'')+'</div>'
    +   '<button type="button" class="ccIconBtn ccStarBtn'+(c.favorite?' active':'')+'" data-cc-act="fav" data-id="'+escp(c.id)+'" aria-label="'+(c.favorite?'즐겨찾기 해제':'즐겨찾기')+'" aria-pressed="'+(c.favorite?'true':'false')+'" title="즐겨찾기">'+IC.star+'</button>'
    + '</div>'
    + '<div class="ccCardMeta">'
    +   '<div class="ccPills"><span class="ccPill">단위 '+n+'개</span>'+(c.remainder?'<span class="ccPill">나머지 병기</span>':'')+'</div>'
    +   '<div class="ccCardActions">'
    +     '<button type="button" class="ccIconBtn" data-cc-act="edit" data-id="'+escp(c.id)+'" aria-label="수정" title="수정">'+IC.edit+'</button>'
    +     '<button type="button" class="ccIconBtn" data-cc-act="dup" data-id="'+escp(c.id)+'" aria-label="복제" title="복제">'+IC.duplicate+'</button>'
    +     '<button type="button" class="ccIconBtn ccDangerBtnIcon" data-cc-act="del" data-id="'+escp(c.id)+'" aria-label="삭제" title="삭제">'+IC.trash+'</button>'
    +   '</div>'
    + '</div>'
    + '</div>';
}
function renderList(rootEl){
  const host=rootEl||hostEl;
  if(!host) return;
  const all=sortedCalcs();
  const favCount=all.filter(c=>c.favorite).length;
  const shown=state.filter==='fav'?all.filter(c=>c.favorite):all;
  let body='';
  if(shown.length) body='<div class="ccCards">'+shown.map(cardHtml).join('')+'</div>';
  else if(state.filter==='fav') body='<div class="ccEmpty">즐겨찾기한 계산기가 없어요.<br>카드의 별을 누르면 여기에 먼저 모여요.</div>';
  else body='<div class="ccEmpty">아직 만든 계산기가 없어요.<br>[계산기 만들기]로 첫 계산기를 만들어 보세요.</div>';
  host.innerHTML=listHeadHtml()
    + '<div class="ccPage">'
    +   '<button type="button" class="ccPrimary ccCreateBtn" data-cc-act="create">'+IC.plus+'<span>계산기 만들기</span></button>'
    +   '<div class="ccFilterRow" role="tablist" aria-label="계산기 필터">'
    +     '<button type="button" class="ccChip'+(state.filter!=='fav'?' active':'')+'" data-cc-act="filter" data-filter="all" role="tab" aria-selected="'+(state.filter!=='fav')+'">전체 <span class="ccChipCount">'+all.length+'</span></button>'
    +     '<button type="button" class="ccChip'+(state.filter==='fav'?' active':'')+'" data-cc-act="filter" data-filter="fav" role="tab" aria-selected="'+(state.filter==='fav')+'">'+IC.star.replace('class="ccIcon"','class="ccIcon ccChipStar"')+'<span>즐겨찾기</span> <span class="ccChipCount">'+favCount+'</span></button>'
    +   '</div>'
    +   body
    + '</div>';
}

/* ------------------------------------------------------------------ *
 *  계산 화면
 * ------------------------------------------------------------------ */
function fmtHistTime(at){
  const d=new Date(Number(at)||Date.now());
  if(isNaN(d.getTime())) return '';
  const now=new Date();
  const pad=n=>String(n).padStart(2,'0');
  const hm=pad(d.getHours())+':'+pad(d.getMinutes());
  if(d.getFullYear()===now.getFullYear() && d.getMonth()===now.getMonth() && d.getDate()===now.getDate()) return hm;
  return (d.getMonth()+1)+'/'+d.getDate()+' '+hm;
}
function historyCardHtml(c){
  const hist=Array.isArray(c.history)?c.history:[];
  let head='<div class="ccSectionHead"><span class="ccSectionTitle">최근 계산 기록 <span class="ccHistCount">'+hist.length+'/'+MAX_HISTORY+'</span></span>'
    + (hist.length?'<button type="button" class="ccMiniDanger" data-cc-act="clear-history">전체 삭제</button>':'')
    + '</div>';
  if(!hist.length) return head+'<div class="ccHistEmpty">아직 저장된 기록이 없어요. 값을 입력하고 [기록 저장]을 누르면 여기에 남아요.</div>';
  return head+'<div class="ccHistList">'+hist.map(h=>
    '<div class="ccHistRow">'
    + '<button type="button" class="ccHistMain" data-cc-act="hist-restore" data-hid="'+escp(h.id)+'"><span class="ccHistVal">'+escp(h.input)+' '+escp(h.unit)+'</span><small class="ccHistTime">'+escp(fmtHistTime(h.at))+'</small></button>'
    + '<button type="button" class="ccHistDel" data-cc-act="hist-del" data-hid="'+escp(h.id)+'" aria-label="기록 삭제" title="기록 삭제">'+IC.close+'</button>'
    + '</div>').join('')+'</div>';
}
function renderDetail(rootEl){
  const host=rootEl||hostEl;
  const c=findCalc(state.calcId);
  if(!host) return;
  if(!c){ state.view='list'; state.calcId=null; renderList(host); return; }
  state.pickerOpen=false;
  const color=isHexColor(c.color)?c.color:DEFAULT_COLOR;
  const style='--cc-color:'+color+';--cc-ink:'+contrastInk(color);
  const units=allUnits(c);
  if(!units.some(u=>u.name===state.unit)) state.unit=(units.find(u=>u.base)||units[0]).name;
  host.innerHTML='<div class="stxHead ccDetailHead">'
    + '<button type="button" data-cc-act="back-list" aria-label="계산기 목록으로"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m14.5 5.5-6.5 6.5 6.5 6.5"/></svg></button>'
    + '<div class="stxHeadText ccHeadText"><h2>'+escp(c.name)+'</h2>'+(c.desc?'<p>'+escp(c.desc)+'</p>':'')+'</div>'
    + '<div class="ccHeadActions">'
    +   '<button type="button" class="ccStarBtn'+(c.favorite?' active':'')+'" data-cc-act="fav" data-id="'+escp(c.id)+'" aria-label="'+(c.favorite?'즐겨찾기 해제':'즐겨찾기')+'" aria-pressed="'+(c.favorite?'true':'false')+'" title="즐겨찾기">'+IC.star+'</button>'
    +   '<button type="button" data-cc-act="edit" data-id="'+escp(c.id)+'" aria-label="수정" title="수정">'+IC.edit+'</button>'
    +   '<button type="button" data-cc-act="dup" data-id="'+escp(c.id)+'" aria-label="복제" title="복제">'+IC.duplicate+'</button>'
    + '</div>'
    + '</div>'
    + '<div class="ccPage" style="'+style+'">'
    +   '<div class="ccInputCard">'
    +     '<div class="ccInputRow">'
    +       '<input id="ccInput" class="ccInput" type="text" inputmode="decimal" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="값 입력" aria-label="계산할 값" value="'+escp(state.input)+'" data-cc-input="value">'
    +       '<button type="button" class="ccUnitBtn" id="ccUnitBtn" data-cc-act="toggle-picker" aria-expanded="false" aria-label="단위 선택"><span class="ccUnitLabel">'+escp(state.unit)+'</span><span class="ccChev">'+IC.chevronDown+'</span></button>'
    +     '</div>'
    +     '<div class="ccInputActions">'
    +       '<button type="button" class="ccBtnNeutral" data-cc-act="save-history">'+IC.save+'<span>기록 저장</span></button>'
    +       '<button type="button" class="ccPrimary" id="ccCopyAll" data-cc-act="copy-all">'+IC.copy+'<span>전체 복사</span></button>'
    +     '</div>'
    +     formulaHtml(c)
    +     '<div class="ccPicker" id="ccPicker">'
    +       '<div class="ccPickerGrid" role="listbox" aria-label="단위 선택">'
    +         units.map(u=>'<button type="button" class="ccPickerOpt'+(u.name===state.unit?' active':'')+'" data-cc-act="pick-unit" data-unit="'+escp(u.name)+'" role="option" aria-selected="'+(u.name===state.unit)+'"><span>'+escp(u.name)+'</span><small>'+(u.base?'기준 1':'× '+formatNumber(u.ratio,6))+'</small></button>').join('')
    +       '</div>'
    +     '</div>'
    +   '</div>'
    +   '<div class="ccCardBox ccResultsCard">'
    +     '<div class="ccSectionHead"><span class="ccSectionTitle">환산 결과</span></div>'
    +     '<div id="ccResults"></div>'
    +   '</div>'
    +   (c.remainder?'<div class="ccCardBox ccRemainderCard"><div class="ccSectionHead"><span class="ccSectionTitle">나머지 단위 병기</span></div><div class="ccRemainderLine" id="ccRemainder"></div></div>':'')
    +   '<div class="ccCardBox ccHistoryCard" id="ccHistoryCard">'+historyCardHtml(c)+'</div>'
    + '</div>';
  updateResults();
}
function formulaHtml(c){
  const items=(c && Array.isArray(c.units)?c.units:[]).map(u=>unitRelationText(c.baseUnit,u)).filter(Boolean);
  if(!items.length) return '';
  return '<div class="ccFormula" id="ccFormula" aria-label="단위 환산 공식">'
    + items.map(s=>'<span class="ccFormulaItem">'+escp(s)+'</span>').join('<span class="ccFormulaSep"> · </span>')
    + '</div>';
}
function updateResults(){
  if(!hostEl || state.view!=='detail') return;
  const c=findCalc(state.calcId);
  if(!c) return;
  const res=computeResults(c, state.input, state.unit);
  const box=hostEl.querySelector('#ccResults');
  if(box){
    box.innerHTML=res.rows.map(r=>'<div class="ccResultRow'+(r.active?' active':'')+'" data-unit="'+escp(r.name)+'">'
      + '<span class="ccResultName">'+escp(r.name)+'</span>'
      + '<span class="ccResultValue">'+(res.ok?escp(r.text):'—')+'</span>'
      + '<button type="button" class="ccCopyBtn" data-cc-act="copy-row" data-unit="'+escp(r.name)+'" aria-label="'+escp(r.name)+' 값 복사" title="복사"'+(res.ok?'':' disabled')+'>'+IC.copy+'</button>'
      + '</div>').join('');
  }
  const rem=hostEl.querySelector('#ccRemainder');
  if(rem){
    if(!res.ok) rem.innerHTML='<span class="ccRemPlaceholder">값을 입력하면 나머지 단위로 나눠 보여 드려요.</span>';
    else rem.innerHTML='<b>'+escp(res.amount.clean)+escp(res.cur.name)+'</b> = <span class="ccRemOwn">'+escp(res.breakdown)+'</span>';
  }
  const allBtn=hostEl.querySelector('#ccCopyAll');
  if(allBtn) allBtn.disabled=!res.ok;
}
function syncPicker(){
  if(!hostEl) return;
  const picker=hostEl.querySelector('#ccPicker');
  const btn=hostEl.querySelector('#ccUnitBtn');
  if(picker) picker.classList.toggle('open', !!state.pickerOpen);
  if(btn){
    btn.setAttribute('aria-expanded', state.pickerOpen?'true':'false');
    const ch=btn.querySelector('.ccChev');
    if(ch) ch.innerHTML=state.pickerOpen?IC.chevronUp:IC.chevronDown;
  }
}
function syncUnit(){
  if(!hostEl) return;
  const btn=hostEl.querySelector('#ccUnitBtn');
  if(btn){
    const lab=btn.querySelector('.ccUnitLabel');
    if(lab) lab.textContent=state.unit;
  }
  hostEl.querySelectorAll('.ccPickerOpt').forEach(o=>{
    const on=o.getAttribute('data-unit')===state.unit;
    o.classList.toggle('active',on);
    o.setAttribute('aria-selected', on?'true':'false');
  });
  syncPicker();
}
function summaryText(c, res){
  if(!res||!res.ok) return '';
  const lines=[res.amount.clean+' '+res.cur.name];
  for(const r of res.rows) lines.push(r.name+': '+r.text);
  if(c && c.remainder && res.breakdown) lines.push(res.amount.clean+res.cur.name+' = '+res.breakdown);
  return lines.join('\n');
}

/* ------------------------------------------------------------------ *
 *  화면 이동 · 기록 · 복사
 * ------------------------------------------------------------------ */
function openDetail(id){
  const c=findCalc(id);
  if(!c) return;
  state.view='detail';
  state.calcId=id;
  state.input='';
  state.pickerOpen=false;
  const units=allUnits(c);
  state.unit=(units.find(u=>u.base)||units[0]).name;
  if(hostEl){
    renderDetail(hostEl);
    try{ window.scrollTo(0,0); }catch(_){ }
  }
}
function showList(){
  state.view='list';
  state.calcId=null;
  state.input='';
  state.unit='';
  state.pickerOpen=false;
  if(hostEl){
    renderList(hostEl);
    try{ window.scrollTo(0,0); }catch(_){ }
  }
}
function refreshHistory(c){
  if(!hostEl) return;
  const card=hostEl.querySelector('#ccHistoryCard');
  if(card) card.innerHTML=historyCardHtml(c);
}
function copyRow(unitName){
  const c=findCalc(state.calcId);
  if(!c) return;
  const res=computeResults(c, state.input, state.unit);
  if(!res.ok){ toast('숫자를 입력해 주세요'); return; }
  const row=res.rows.find(r=>r.name===unitName);
  if(!row) return;
  if(copyText(row.text)) toast('복사했어요'); else toast('복사할 수 없어요');
}
function copyAll(){
  const c=findCalc(state.calcId);
  if(!c) return;
  const res=computeResults(c, state.input, state.unit);
  if(!res.ok){ toast('숫자를 입력해 주세요'); return; }
  const text=summaryText(c,res);
  if(copyText(text)) toast('전체 복사했어요'); else toast('복사할 수 없어요');
}
function saveHistory(notify){
  const c=findCalc(state.calcId);
  if(!c) return false;
  const res=computeResults(c, state.input, state.unit);
  if(!res.ok){
    if(notify) toast('먼저 숫자를 입력해 주세요');
    return false;
  }
  const clean=res.amount.clean, unit=res.cur.name;
  if(!Array.isArray(c.history)) c.history=[];
  const idx=c.history.findIndex(h=>h.input===clean && h.unit===unit);
  if(idx>=0) c.history.splice(idx,1);
  c.history.unshift({id:'ch_'+uidSafe(), input:clean, unit:unit, at:Date.now()});
  if(c.history.length>MAX_HISTORY) c.history=c.history.slice(0,MAX_HISTORY);
  saveDb();
  const fresh=findCalc(state.calcId);
  if(fresh) refreshHistory(fresh);
  if(notify) toast('기록에 저장했어요');
  return true;
}
function restoreHistory(hid){
  const c=findCalc(state.calcId);
  if(!c || !hid) return;
  const h=(c.history||[]).find(x=>x.id===hid);
  if(!h) return;
  const units=allUnits(c);
  state.input=h.input;
  state.unit=units.some(u=>u.name===h.unit)?h.unit:(units.find(u=>u.base)||units[0]).name;
  state.pickerOpen=false;
  if(hostEl){ renderDetail(hostEl); toast('기록을 불러왔어요'); }
}
function deleteHistory(hid){
  const c=findCalc(state.calcId);
  if(!c || !hid) return;
  const before=(c.history||[]).length;
  c.history=(c.history||[]).filter(h=>h.id!==hid);
  if(c.history.length===before) return;
  saveDb();
  const fresh=findCalc(state.calcId);
  if(fresh) refreshHistory(fresh);
  toast('기록을 지웠어요');
}
function toggleFavorite(id){
  const c=findCalc(id);
  if(!c) return;
  c.favorite=!c.favorite;
  saveDb();
  const fresh=findCalc(id);
  const fav=!!(fresh&&fresh.favorite);
  if(state.view==='detail' && state.calcId===id && hostEl) renderDetail(hostEl);
  else if(hostEl) renderList(hostEl);
  toast(fav?'즐겨찾기에 고정했어요':'즐겨찾기를 풀었어요');
}
function duplicateCalc(id){
  const src=findCalc(id);
  if(!src) return;
  const now=Date.now();
  const clone=normalizeCalc(Object.assign({},src,{
    id:'cc_'+uidSafe(),
    name:uniqueName(src.name+' 복사본'),
    units:(src.units||[]).map(u=>({name:u.name, ratio:u.ratio, refUnit:u.refUnit, refFactor:u.refFactor})),
    history:[], favorite:false, createdAt:now, updatedAt:now
  }),new Set(),0);
  if(!clone) return;
  delete clone.seedKey;
  ensureDbShape()[KEY_CALCS].unshift(clone);
  saveDb();
  if(hostEl) renderList(hostEl);
  toast('계산기를 복제했어요');
}

/* ------------------------------------------------------------------ *
 *  확인 창 (삭제 · 기록 전체 삭제) — z-index 1320 · 337 등록
 * ------------------------------------------------------------------ */
function openConfirm(cfg){
  closeConfirm();
  confirmCfg=cfg||{};
  const el=document.createElement('div');
  el.id='csCalcConfirmLayer';
  el.className='ccModalLayer ccConfirmLayer';
  el.setAttribute('role','dialog');
  el.setAttribute('aria-modal','true');
  el.setAttribute('aria-label', cfg.title||'확인');
  el.innerHTML='<div class="ccConfirmCard">'
    + '<h3>'+escp(cfg.title||'확인')+'</h3>'
    + '<p>'+escp(cfg.message||'')+'</p>'
    + '<div class="ccFormActions"><button type="button" data-cc-confirm="cancel">'+escp(cfg.cancelLabel||'취소')+'</button><button type="button" class="'+(cfg.danger?'ccDangerBtn':'ccPrimary')+'" data-cc-confirm="ok">'+escp(cfg.okLabel||'확인')+'</button></div>'
    + '</div>';
  el.addEventListener('click', function(ev){
    const b=ev.target && ev.target.closest ? ev.target.closest('[data-cc-confirm]') : null;
    if(b){
      const v=b.getAttribute('data-cc-confirm');
      if(v==='ok'){
        const fn=confirmCfg && confirmCfg.onOk;
        closeConfirm();
        if(typeof fn==='function'){ try{ fn(); }catch(_){ } }
      } else closeConfirm();
      return;
    }
    if(ev.target===el) closeConfirm();
  });
  document.body.appendChild(el);
  confirmLayer=el;
  return el;
}
function closeConfirm(){
  const had=!!confirmLayer;
  if(confirmLayer){ try{ confirmLayer.remove(); }catch(_){ } }
  confirmLayer=null; confirmCfg=null;
  return had;
}
function askDelete(id){
  const c=findCalc(id);
  if(!c) return;
  openConfirm({
    title:'계산기를 삭제할까요?',
    message:"'"+c.name+"'와 저장된 계산 기록이 모두 삭제돼요.",
    okLabel:'삭제', danger:true,
    onOk:function(){
      const d=ensureDbShape();
      if(!d) return;
      d[KEY_CALCS]=d[KEY_CALCS].filter(x=>x.id!==id);
      saveDb();
      if(state.view==='detail' && state.calcId===id) { state.view='list'; state.calcId=null; }
      if(hostEl) renderList(hostEl);
      toast('삭제했어요');
    }
  });
}
function askClearHistory(){
  const c=findCalc(state.calcId);
  if(!c) return;
  const n=(c.history||[]).length;
  if(!n) return;
  openConfirm({
    title:'기록을 모두 지울까요?',
    message:"'"+c.name+"'의 최근 계산 기록 "+n+"개가 지워져요.",
    okLabel:'지우기', danger:true,
    onOk:function(){
      const cc=findCalc(state.calcId);
      if(!cc) return;
      cc.history=[];
      saveDb();
      const fresh=findCalc(state.calcId);
      if(fresh) refreshHistory(fresh);
      toast('기록을 비웠어요');
    }
  });
}

/* ------------------------------------------------------------------ *
 *  만들기 · 수정 창 — z-index 1300 · 337 등록
 * ------------------------------------------------------------------ */
function openForm(id){
  const editing=id?findCalc(id):null;
  const editBase=editing?String(editing.baseUnit||''):'';
  formState={
    mode: editing?'edit':'create',
    id: editing?editing.id:null,
    name: editing?editing.name:'',
    desc: editing?editing.desc:'',
    baseUnit: editBase,
    suffix: editing?editing.suffix:'',
    color: editing&&isHexColor(editing.color)?editing.color:DEFAULT_COLOR,
    decimals: editing?clampInt(editing.decimals,0,6,DEFAULT_DECIMALS):DEFAULT_DECIMALS,
    remainder: editing?!!editing.remainder:false,
    units: editing
      ? (editing.units||[]).map(u=>{
          const f=(u.refFactor!=null && isFinite(Number(u.refFactor)) && Number(u.refFactor)>0) ? Number(u.refFactor) : u.ratio;
          return {name:u.name, factor:String(f), refUnit:String(u.refUnit||editBase)};
        })
      : [{name:'', factor:'', refUnit:''}]
  };
  buildFormLayer();
}
function closeForm(){
  const had=!!formLayer;
  if(formLayer){ try{ formLayer.remove(); }catch(_){ } }
  formLayer=null; formState=null;
  return had;
}
function buildFormLayer(){
  if(formLayer){ try{ formLayer.remove(); }catch(_){ } formLayer=null; }
  const fs=formState;
  const el=document.createElement('div');
  el.id='csCalcFormLayer';
  el.className='ccModalLayer';
  el.setAttribute('role','dialog');
  el.setAttribute('aria-modal','true');
  el.setAttribute('aria-label', fs.mode==='edit'?'계산기 수정':'계산기 만들기');
  el.innerHTML='<div class="ccFormCard" id="ccFormCard" style="--cc-color:'+fs.color+';--cc-ink:'+contrastInk(fs.color)+'">'
    + '<h3>'+(fs.mode==='edit'?'계산기 수정':'계산기 만들기')+'</h3>'
    + '<label class="ccField"><span>계산기 이름 <b>*</b></span><input id="ccfName" type="text" maxlength="'+MAX_NAME+'" value="'+escp(fs.name)+'" placeholder="예: 판타지 화폐" autocomplete="off"></label>'
    + '<label class="ccField"><span>설명 <small>(선택)</small></span><input id="ccfDesc" type="text" maxlength="'+MAX_DESC+'" value="'+escp(fs.desc)+'" placeholder="어떤 계산에 쓰는지 짧게" autocomplete="off"></label>'
    + '<label class="ccField"><span>가장 작은 단위 (기준) <b>*</b></span><input id="ccfBase" type="text" maxlength="'+MAX_UNIT_NAME+'" value="'+escp(fs.baseUnit)+'" placeholder="예: 동화" autocomplete="off"><small class="ccFieldNote">제일 작은 단위 하나만 적어 주세요. (예: 동화, 년, mm)</small></label>'
    + '<div class="ccUnitEditor">'
    +   '<div class="ccUnitEditorHead"><span>단위와 환산</span><small>1 [단위] = [숫자] [기준 단위]</small></div>'
    +   '<div id="ccfUnits" class="ccUnitRows"></div>'
    +   '<button type="button" class="ccAddUnitBtn" id="ccfAddUnit" data-ccf-act="add-unit">'+IC.plus+'<span>단위 추가</span></button>'
    + '</div>'
    + '<div class="ccField"><span>대표 색상</span>'
    +   '<div class="ccSwatches" id="ccfSwatches">'+COLOR_PRESETS.map(c=>'<button type="button" class="ccSwatch'+(c===fs.color?' active':'')+'" style="--sw:'+c+'" data-ccf-act="swatch" data-color="'+c+'" aria-label="색상 '+c+'" title="'+c+'"></button>').join('')+'</div>'
    +   '<div class="ccColorHexRow"><span class="ccColorPreview" id="ccfColorPreview" style="background:'+fs.color+'"></span><input id="ccfColorHex" type="text" class="ccHexInput" value="'+escp(fs.color)+'" maxlength="7" spellcheck="false" autocomplete="off" aria-label="대표 색상 16진수 코드"><small>#RRGGBB</small></div>'
    + '</div>'
    + '<div class="ccField"><span>소수점 표시 자릿수</span>'
    +   '<div class="ccChipRow" id="ccfDecimals" role="group" aria-label="소수점 표시 자릿수">'+[0,1,2,3,4,5,6].map(n=>'<button type="button" class="ccChoiceChip'+(n===fs.decimals?' active':'')+'" data-ccf-act="decimals" data-value="'+n+'" aria-pressed="'+(n===fs.decimals)+'">'+n+'</button>').join('')+'</div>'
    + '</div>'
    + '<button type="button" class="ccToggleRow'+(fs.remainder?' on':'')+'" id="ccfRemainder" data-ccf-act="toggle-remainder" role="switch" aria-checked="'+(fs.remainder?'true':'false')+'"><span class="ccToggleText"><b>나머지 단위 병기</b><small>예: 334년 = 55주기 4년</small></span><span class="ccSwitch"><i></i></span></button>'
    + '<label class="ccField"><span>값 뒤 표기 <small>(선택)</small></span><input id="ccfSuffix" type="text" maxlength="'+MAX_SUFFIX+'" value="'+escp(fs.suffix)+'" placeholder="예: 개 (비워 두면 숫자만)" autocomplete="off"></label>'
    + '<div class="ccFormMsg" id="ccfError" role="alert" aria-live="polite"></div>'
    + '<div class="ccFormActions"><button type="button" data-ccf-act="cancel">취소</button><button type="button" class="ccPrimary" data-ccf-act="save">저장</button></div>'
    + '</div>';
  el.addEventListener('click', onFormClick);
  el.addEventListener('input', onFormInput);
  el.addEventListener('change', onFormInput);
  document.body.appendChild(el);
  formLayer=el;
  renderFormUnits();
}
function formUnitDefs(){
  if(!formState) return [];
  const base=String(formState.baseUnit==null?'':formState.baseUnit).replace(/\s+/g,' ').trim();
  return formState.units.map(u=>({
    name:String(u.name==null?'':u.name).replace(/\s+/g,' ').trim(),
    refUnit:String(u.refUnit==null?'':u.refUnit).replace(/\s+/g,' ').trim()||base,
    refFactor:Number(String(u.factor==null?'':u.factor).trim().replace(/[,\s]/g,''))
  }));
}
function formUnitHints(){
  if(!formState) return [];
  const base=String(formState.baseUnit==null?'':formState.baseUnit).replace(/\s+/g,' ').trim();
  const defs=formUnitDefs();
  const res=resolveUnitGraph(base, defs);
  return res.map((r,i)=>{
    if(!defs[i].name) return {ok:false, text:'→ 단위 이름을 적어 주세요'};
    if(r && r.ok) return {ok:true, text:'→ '+(base||'기준')+' '+formatNumber(r.ratio,6)};
    if(r && r.code==='cycle') return {ok:false, text:'→ 잘못된 연결(순환 참조)'};
    if(r && r.code==='missing') return {ok:false, text:'→ 연결한 단위를 찾을 수 없어요'};
    return {ok:false, text:'→ 숫자를 확인해 주세요'};
  });
}
function refreshUnitSelects(){
  if(!formLayer || !formState) return;
  const base=String(formState.baseUnit==null?'':formState.baseUnit).replace(/\s+/g,' ').trim();
  const baseKey=unitKey(base);
  const names=formState.units.map((u,i)=>({i:i, name:String(u.name==null?'':u.name).replace(/\s+/g,' ').trim()}));
  formState.units.forEach((u,i)=>{
    const sel=formLayer.querySelector('#ccfUnitRef_'+i);
    if(!sel) return;
    const cur=String(u.refUnit==null?'':u.refUnit).trim()||base;
    const curKey=unitKey(cur);
    const opts=['<option value="'+escp(base)+'">'+escp(base||'가장 작은 단위')+' (기준)</option>'];
    let found=(curKey===baseKey);
    names.forEach(n=>{
      if(n.i===i || !n.name) return;
      const k=unitKey(n.name);
      if(k===baseKey) return;
      if(k===curKey) found=true;
      opts.push('<option value="'+escp(n.name)+'">'+escp(n.name)+'</option>');
    });
    if(!found && cur) opts.push('<option value="'+escp(cur)+'">'+escp(cur)+'</option>');
    sel.innerHTML=opts.join('');
    sel.value=cur;
  });
}
function updateUnitHints(){
  if(!formLayer || !formState) return;
  const hints=formUnitHints();
  formLayer.querySelectorAll('[data-ccf-hint]').forEach(el=>{
    const i=parseInt(el.getAttribute('data-ccf-hint'),10);
    const h=hints[i];
    if(!h) return;
    el.textContent=h.text;
    el.classList.toggle('bad', !h.ok);
  });
}
function renderFormUnits(){
  if(!formLayer || !formState) return;
  const host=formLayer.querySelector('#ccfUnits');
  if(!host) return;
  host.innerHTML=formState.units.map((u,i)=>'<div class="ccUnitRow" data-ccf-row="'+i+'">'
    + '<div class="ccUnitEq">'
    +   '<span class="ccEqOne" aria-hidden="true">1</span>'
    +   '<input class="ccEqName" id="ccfUnitName_'+i+'" data-ccf="uname" data-ccf-i="'+i+'" type="text" maxlength="'+MAX_UNIT_NAME+'" value="'+escp(u.name)+'" placeholder="단위 이름 (예: 은화)" autocomplete="off" aria-label="환산 단위 '+(i+1)+' 이름">'
    +   '<span class="ccEqSign" aria-hidden="true">=</span>'
    +   '<input class="ccEqFactor" id="ccfUnitRatio_'+i+'" data-ccf="ufactor" data-ccf-i="'+i+'" type="text" inputmode="decimal" value="'+escp(u.factor)+'" placeholder="숫자" autocomplete="off" aria-label="환산 단위 '+(i+1)+' 숫자">'
    +   '<select class="ccEqRef" id="ccfUnitRef_'+i+'" data-ccf="uref" data-ccf-i="'+i+'" aria-label="환산 단위 '+(i+1)+' 기준 단위"></select>'
    +   '<button type="button" class="ccIconBtn ccDangerBtnIcon" data-ccf-act="del-unit" data-ccf-i="'+i+'" aria-label="환산 단위 '+(i+1)+' 삭제" title="단위 삭제">'+IC.trash+'</button>'
    + '</div>'
    + '<div class="ccUnitHint" data-ccf-hint="'+i+'" aria-live="polite"></div>'
    + '</div>').join('');
  refreshUnitSelects();
  updateUnitHints();
  const add=formLayer.querySelector('#ccfAddUnit');
  if(add) add.disabled=formState.units.length>=MAX_UNITS-1;
}
function setFormError(msg, focusSel){
  if(!formLayer) return false;
  formLayer.querySelectorAll('.ccInputError').forEach(x=>x.classList.remove('ccInputError'));
  const box=formLayer.querySelector('#ccfError');
  if(box) box.textContent=msg||'';
  if(focusSel){
    const el=formLayer.querySelector(focusSel);
    if(el){
      el.classList.add('ccInputError');
      try{ el.focus(); }catch(_){ }
    }
  }
  return false;
}
function clearFormError(){
  if(!formLayer) return;
  const box=formLayer.querySelector('#ccfError');
  if(box && box.textContent) box.textContent='';
  formLayer.querySelectorAll('.ccInputError').forEach(x=>x.classList.remove('ccInputError'));
}
function applyFormColor(color){
  if(!formLayer) return;
  const card=formLayer.querySelector('#ccFormCard');
  if(card){
    card.style.setProperty('--cc-color',color);
    card.style.setProperty('--cc-ink',contrastInk(color));
  }
  formLayer.querySelectorAll('.ccSwatch').forEach(s=>s.classList.toggle('active', s.getAttribute('data-color')===color));
}
function syncFormDecimals(){
  if(!formLayer || !formState) return;
  const host=formLayer.querySelector('#ccfDecimals');
  if(!host) return;
  host.querySelectorAll('.ccChoiceChip').forEach(ch=>{
    const on=Number(ch.getAttribute('data-value'))===formState.decimals;
    ch.classList.toggle('active',on);
    ch.setAttribute('aria-pressed',on?'true':'false');
  });
}
function syncFormRemainder(){
  if(!formLayer || !formState) return;
  const btn=formLayer.querySelector('#ccfRemainder');
  if(!btn) return;
  btn.classList.toggle('on', !!formState.remainder);
  btn.setAttribute('aria-checked', formState.remainder?'true':'false');
}
function validateForm(){
  const q=sel=>formLayer.querySelector(sel);
  const name=(q('#ccfName')?.value||'').replace(/\s+/g,' ').trim();
  const desc=(q('#ccfDesc')?.value||'').replace(/\s+/g,' ').trim();
  const baseUnit=(q('#ccfBase')?.value||'').replace(/\s+/g,' ').trim();
  const suffix=(q('#ccfSuffix')?.value||'').trim();
  const color=normalizeHex(q('#ccfColorHex')?.value||'');
  if(!name) return setFormError('계산기 이름을 입력해 주세요.','#ccfName');
  if(name.length>MAX_NAME) return setFormError('계산기 이름은 '+MAX_NAME+'자까지 입력할 수 있어요.','#ccfName');
  if(desc.length>MAX_DESC) return setFormError('설명은 '+MAX_DESC+'자까지 입력할 수 있어요.','#ccfDesc');
  if(!color) return setFormError('대표 색상은 #RRGGBB 형식으로 입력해 주세요.','#ccfColorHex');
  if(!baseUnit) return setFormError('가장 작은 단위를 적어 주세요.','#ccfBase');
  if(suffix.length>MAX_SUFFIX) return setFormError('값 뒤 표기는 '+MAX_SUFFIX+'자까지 입력할 수 있어요.','#ccfSuffix');
  if(!formState.units.length) return setFormError('단위를 하나 이상 추가해 주세요.','#ccfAddUnit');
  if(formState.units.length>MAX_UNITS-1) return setFormError('단위는 최대 '+(MAX_UNITS-1)+'개까지 추가할 수 있어요.', null);
  const seen=new Set([unitKey(baseUnit)]);
  const defs=[];
  for(let i=0;i<formState.units.length;i++){
    const uname=String(formState.units[i].name==null?'':formState.units[i].name).replace(/\s+/g,' ').trim();
    const rawFactor=String(formState.units[i].factor==null?'':formState.units[i].factor).trim().replace(/[,\s]/g,'');
    const nameSel='#ccfUnitName_'+i, factorSel='#ccfUnitRatio_'+i, refSel='#ccfUnitRef_'+i;
    if(!uname) return setFormError('환산 단위 '+(i+1)+'번째 이름을 입력해 주세요.', nameSel);
    if(uname.length>MAX_UNIT_NAME) return setFormError('단위 이름은 '+MAX_UNIT_NAME+'자까지 입력할 수 있어요.', nameSel);
    const key=unitKey(uname);
    if(seen.has(key)) return setFormError('같은 이름의 단위가 두 번 들어 있어요: '+uname, nameSel);
    if(!rawFactor) return setFormError("'"+uname+"'에 곱할 숫자를 입력해 주세요.", factorSel);
    const factor=Number(rawFactor);
    if(!isFinite(factor)) return setFormError("'"+uname+"'의 숫자는 숫자로만 입력해 주세요.", factorSel);
    if(factor<=0) return setFormError("'"+uname+"'의 숫자는 0보다 큰 값이어야 해요.", factorSel);
    seen.add(key);
    defs.push({name:uname, refUnit:String(formState.units[i].refUnit||'').trim()||baseUnit, refFactor:factor});
  }
  const res=resolveUnitGraph(baseUnit, defs);
  for(let i=0;i<defs.length;i++){
    const r=res[i];
    if(r && r.ok) continue;
    if(r && r.code==='cycle') return setFormError('단위 연결이 동그랗게 이어져 계산할 수 없어요(순환 참조): '+(r.path||[defs[i].name]).join(' → '), '#ccfUnitRef_'+i);
    if(r && r.code==='missing') return setFormError("'"+defs[i].name+"'가 가리키는 단위를 찾을 수 없어요. 기준 단위를 다시 골라 주세요.", '#ccfUnitRef_'+i);
    return setFormError("'"+defs[i].name+"'의 숫자를 다시 확인해 주세요.", '#ccfUnitRatio_'+i);
  }
  const units=defs.map((d,i)=>({
    name:d.name, ratio:res[i].ratio,
    refUnit:canonicalRefName(baseUnit, defs, d.refUnit), refFactor:d.refFactor
  }));
  return {ok:true, data:{name:name, desc:desc, baseUnit:baseUnit, suffix:suffix, color:color, decimals:formState.decimals, remainder:formState.remainder, units:units}};
}
function submitForm(){
  if(!formState || !formLayer) return false;
  const v=validateForm();
  if(!v || !v.ok) return false;
  const d=ensureDbShape();
  if(!d) return false;
  const now=Date.now();
  const mode=formState.mode, editId=formState.id;
  if(mode==='edit'){
    const cur=findCalc(editId);
    if(!cur){ closeForm(); return false; }
    const updated=normalizeCalc(Object.assign({},cur,v.data,{updatedAt:now}),new Set(),0);
    if(!updated) return setFormError('계산기를 저장하지 못했어요. 다시 확인해 주세요.');
    const idx=d[KEY_CALCS].findIndex(x=>x.id===editId);
    if(idx>=0) d[KEY_CALCS][idx]=updated; else d[KEY_CALCS].unshift(updated);
    saveDb();
    closeForm();
    if(state.view==='detail' && state.calcId===updated.id && hostEl) renderDetail(hostEl);
    else if(hostEl) renderList(hostEl);
    toast('수정했어요');
    return true;
  }
  const created=normalizeCalc(Object.assign({id:'cc_'+uidSafe(), favorite:false, history:[], createdAt:now, updatedAt:now}, v.data),new Set(),0);
  if(!created) return setFormError('계산기를 저장하지 못했어요. 다시 확인해 주세요.');
  d[KEY_CALCS].unshift(created);
  saveDb();
  closeForm();
  if(hostEl) renderList(hostEl);
  toast("'"+created.name+"' 계산기를 만들었어요");
  return true;
}
function onFormClick(ev){
  if(!formLayer) return;
  const t=ev.target && ev.target.closest ? ev.target.closest('[data-ccf-act]') : null;
  if(t && formLayer.contains(t)){
    const act=t.getAttribute('data-ccf-act');
    if(act==='cancel'){ closeForm(); return; }
    if(act==='save'){ submitForm(); return; }
    if(act==='swatch'){ const c=normalizeHex(t.getAttribute('data-color')||''); if(c){ formState.color=c; applyFormColor(c); const inp=formLayer.querySelector('#ccfColorHex'); if(inp) inp.value=c; clearFormError(); } return; }
    if(act==='decimals'){ formState.decimals=clampInt(t.getAttribute('data-value'),0,6,DEFAULT_DECIMALS); syncFormDecimals(); return; }
    if(act==='toggle-remainder'){ formState.remainder=!formState.remainder; syncFormRemainder(); return; }
    if(act==='add-unit'){
      if(formState.units.length>=MAX_UNITS-1){ setFormError('단위는 최대 '+(MAX_UNITS-1)+'개까지 추가할 수 있어요.', null); return; }
      const base=String(formState.baseUnit||'').trim();
      const prev=formState.units.length?String(formState.units[formState.units.length-1].name||'').replace(/\s+/g,' ').trim():'';
      formState.units.push({name:'', factor:'', refUnit:prev||base});
      renderFormUnits();
      const inp=formLayer.querySelector('#ccfUnitName_'+(formState.units.length-1));
      if(inp){ try{ inp.focus(); }catch(_){ } }
      return;
    }
    if(act==='del-unit'){
      const i=parseInt(t.getAttribute('data-ccf-i'),10);
      if(isFinite(i) && i>=0 && i<formState.units.length){ formState.units.splice(i,1); renderFormUnits(); clearFormError(); }
      return;
    }
    return;
  }
  if(ev.target===formLayer) closeForm();
}
function onFormInput(ev){
  const t=ev.target;
  if(!t || !t.getAttribute || !formState) return;
  const f=t.getAttribute('data-ccf');
  if(f==='uname'){
    const i=parseInt(t.getAttribute('data-ccf-i'),10);
    const u=formState.units[i];
    if(u){
      const oldKey=unitKey(u.name);
      const newTrim=String(t.value==null?'':t.value).replace(/\s+/g,' ').trim();
      u.name=t.value;
      if(oldKey && newTrim){
        formState.units.forEach((x,j)=>{ if(j!==i && unitKey(x.refUnit)===oldKey) x.refUnit=newTrim; });
      }
      clearFormError();
      refreshUnitSelects();
      updateUnitHints();
    }
    return;
  }
  if(f==='ufactor'){
    const i=parseInt(t.getAttribute('data-ccf-i'),10);
    if(formState.units[i]){ formState.units[i].factor=t.value; clearFormError(); updateUnitHints(); }
    return;
  }
  if(f==='uref'){
    const i=parseInt(t.getAttribute('data-ccf-i'),10);
    if(formState.units[i]){ formState.units[i].refUnit=t.value; clearFormError(); updateUnitHints(); }
    return;
  }
  if(t.id==='ccfBase'){
    const oldKey=unitKey(formState.baseUnit);
    const newTrim=String(t.value==null?'':t.value).replace(/\s+/g,' ').trim();
    formState.baseUnit=t.value;
    if(newTrim){
      formState.units.forEach(u=>{ if(!u.refUnit || unitKey(u.refUnit)===oldKey) u.refUnit=newTrim; });
    }
    clearFormError();
    refreshUnitSelects();
    updateUnitHints();
    return;
  }
  if(t.id==='ccfColorHex'){
    const v=normalizeHex(t.value);
    if(v){ formState.color=v; applyFormColor(v); clearFormError(); }
    return;
  }
  if(t.id==='ccfName' || t.id==='ccfSuffix' || t.id==='ccfDesc') clearFormError();
}

/* ------------------------------------------------------------------ *
 *  도구함 위임 이벤트
 * ------------------------------------------------------------------ */
function onRootClick(ev){
  if(!hostEl) return;
  const t=ev.target && ev.target.closest ? ev.target.closest('[data-cc-act]') : null;
  if(!t || !hostEl.contains(t)) return;
  const act=t.getAttribute('data-cc-act');
  const id=t.getAttribute('data-id');
  if(act==='create'){ ev.preventDefault(); openForm(null); return; }
  if(act==='filter'){ state.filter=t.getAttribute('data-filter')==='fav'?'fav':'all'; renderList(hostEl); return; }
  if(act==='open'){ openDetail(id); return; }
  if(act==='fav'){ toggleFavorite(id); return; }
  if(act==='edit'){ openForm(id); return; }
  if(act==='dup'){ duplicateCalc(id); return; }
  if(act==='del'){ askDelete(id); return; }
  if(act==='back-list'){ ev.preventDefault(); showList(); return; }
  if(act==='toggle-picker'){ state.pickerOpen=!state.pickerOpen; syncPicker(); return; }
  if(act==='pick-unit'){
    const u=t.getAttribute('data-unit')||'';
    if(u){ state.unit=u; state.pickerOpen=false; syncUnit(); updateResults(); }
    return;
  }
  if(act==='copy-row'){ copyRow(t.getAttribute('data-unit')||''); return; }
  if(act==='copy-all'){ copyAll(); return; }
  if(act==='save-history'){ saveHistory(true); return; }
  if(act==='hist-restore'){ restoreHistory(t.getAttribute('data-hid')||''); return; }
  if(act==='hist-del'){ deleteHistory(t.getAttribute('data-hid')||''); return; }
  if(act==='clear-history'){ askClearHistory(); return; }
}
function onRootInput(ev){
  const t=ev.target;
  if(!t || !t.getAttribute) return;
  if(t.getAttribute('data-cc-input')==='value'){ state.input=t.value; updateResults(); }
}
function onRootKey(ev){
  const t=ev.target;
  if(!t || !t.getAttribute) return;
  if(ev.key==='Enter' && t.getAttribute('data-cc-input')==='value'){ ev.preventDefault(); saveHistory(true); return; }
  if((ev.key==='Enter' || ev.key===' ') && t.classList && t.classList.contains('ccCard')){ ev.preventDefault(); openDetail(t.getAttribute('data-id')); }
}

/* ------------------------------------------------------------------ *
 *  열기 · 정리 · 전역 패치 · 뒤로가기
 * ------------------------------------------------------------------ */
function cleanup(){
  closeForm();
  closeConfirm();
  state.view='list'; state.calcId=null; state.input=''; state.unit=''; state.pickerOpen=false; state.filter='all';
  hideToast();
}
function open(rootEl){
  if(!rootEl) return function(){};
  hostEl=rootEl;
  if(!hostEl.__ccBound){
    hostEl.addEventListener('click', onRootClick);
    hostEl.addEventListener('input', onRootInput);
    hostEl.addEventListener('keydown', onRootKey);
    hostEl.__ccBound=true;
  }
  ensureSeeded();
  state.view='list'; state.calcId=null; state.input=''; state.unit=''; state.pickerOpen=false; state.filter='all';
  renderList(hostEl);
  try{ window.scrollTo(0,0); }catch(_){ }
  return cleanup;
}
function isOpen(){
  try{ return !!(hostEl && !hostEl.classList.contains('hidden') && hostEl.querySelector('.ccPage')); }catch(_){ return false; }
}

function patchGlobals(){
  try{
    const prevNorm=window.normalize;
    if(typeof prevNorm==='function' && !prevNorm.__csCustomCalcPatched){
      const wrapped=function(d){ return normalizeCustomCalc(prevNorm.apply(this,arguments)); };
      wrapped.__csCustomCalcPatched=true;
      window.normalize=wrapped;
    }
  }catch(_){ }
  try{
    const prevEmpty=window.emptyDB;
    if(typeof prevEmpty==='function' && !prevEmpty.__csCustomCalcPatched){
      const wrapped=function(){
        const d=prevEmpty.apply(this,arguments);
        if(d && typeof d==='object'){
          if(!Array.isArray(d[KEY_CALCS])) d[KEY_CALCS]=[];
          if(typeof d[KEY_SEEDED]!=='boolean') d[KEY_SEEDED]=false;
        }
        return d;
      };
      wrapped.__csCustomCalcPatched=true;
      window.emptyDB=wrapped;
    }
  }catch(_){ }
  try{
    const prevPersist=window.persist;
    if(typeof prevPersist==='function' && !prevPersist.__csCustomCalcPatched){
      const wrapped=function(){
        try{ normalizeCustomCalc(dbRef()||{}); }catch(_){ }
        return prevPersist.apply(this,arguments);
      };
      wrapped.__csCustomCalcPatched=true;
      window.persist=wrapped;
    }
  }catch(_){ }
}
patchGlobals();
try{ ensureDbShape(); normalizeCustomCalc(dbRef()||{}); ensureSeeded(); }catch(_){ }

window.csCalcFormClose=function(){ return closeForm(); };
window.csCalcConfirmClose=function(){ return closeConfirm(); };

const prevBack=window.handleNativeBack;
window.handleNativeBack=function(){
  try{
    if(formLayer){ closeForm(); return 'handled'; }
    if(confirmLayer){ closeConfirm(); return 'handled'; }
    if(hostEl && !hostEl.classList.contains('hidden') && state.view==='detail'){ showList(); return 'handled'; }
  }catch(_){ }
  return typeof prevBack==='function' ? prevBack.apply(this,arguments) : 'exit';
};

window.StudioCustomCalc={
  version:'4.9.1',
  open:open,
  isOpen:isOpen,
  state:state,
  normalize:normalizeCustomCalc,
  normalizeCalc:normalizeCalc,
  computeResults:computeResults,
  breakdownUnits:breakdownUnits,
  formatNumber:formatNumber,
  parseAmount:parseAmount,
  normalizeHex:normalizeHex,
  allUnits:allUnits,
  resolveUnitGraph:resolveUnitGraph,
  formulaSummary:formulaSummary,
  unitRelationText:unitRelationText,
  seedDefs:seedDefs,
  ensureSeeded:ensureSeeded,
  calcs:calcs,
  findCalc:findCalc,
  summaryText:summaryText,
  openForm:openForm,
  closeForm:closeForm,
  openConfirm:openConfirm,
  closeConfirm:closeConfirm,
  toggleFavorite:toggleFavorite,
  duplicateCalc:duplicateCalc,
  saveHistory:saveHistory
};
})();
