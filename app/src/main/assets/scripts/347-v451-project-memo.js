/* ===== v4.5.1 (347 script): 프로젝트 메모 — 작업 공간 허브 버튼 + 메뉴 화면 하단 한 줄 바 + 바텀시트 + 개별 4자리 PIN =====
   - 사용자 요청: 시크릿 메모(v4.1.0 · 341) 디자인을 프로젝트에도 적용.
       · 작업 공간 허브(작업 공간 탭) 맨 아래 [프로젝트 메모] 버튼.
       · 다른 작업 공간 메뉴/목록 화면(설정·장문·연재본·캐릭터·관계도·타임라인·이미지·동영상·소스파일 등)에는
         프로젝트 하단 내비 바로 위에 한 줄 [프로젝트 메모] 바(100% 불투명 배경 · 스크롤 내용 비침 없음).
       · 글 작성/편집창·모달·상세 편집창에서는 바를 숨긴다(메뉴/목록 화면에서만).
       · 썰 · 다른 프로젝트 인용(및 채팅소설)은 입력칸(.snsComposer) 바로 아래에 같은 한 줄 띠를 둔다.
   - 저장 위치: db.projectMemos = [{id, project, title, content, createdAt, updatedAt, pinEnabled, pinSalt, pinHash, pinHint}]
       · 프로젝트별로 완전 분리(project=프로젝트 id) · 일반/빠른/시크릿 메모와 섞이지 않는다.
       · PIN 은 평문 저장하지 않는다: 무작위 16바이트 솔트 + SHA-256(salt + ':' + pin) = 64 hex.
       · 잠긴 메모는 제목·잠김 배지·힌트 보기만, 본문은 DOM 에도 넣지 않는다. PIN 으로 열면 이번 시트 세션에서만 열리고
         시트를 닫으면 다시 잠긴다.
   - 백업: 전체 백업(JSON/ZIP)은 db 를 통째로 쓰므로 db.projectMemos 가 포함되고 normalize 래퍼가 복원 항목을 정리한다.
     프로젝트별 창작 데이터 ZIP(320) · PC 웹(docs/)에는 넣지 않는다(proofreader·secretMemo 와 같은 제외 규칙).
   - 337 레이어 표 등록: #csProjectMemoLayer(z-index 1200) · #csProjectMemoPromptLayer(z-index 1300).
   - 아이콘은 단색 외곽선 SVG · 100% 오프라인. */
(function(){
'use strict';
if(window.csProjectMemos && window.csProjectMemos.version) return;

const KEY='projectMemos';
const PIN_RE=/^[0-9]{4}$/;
const HINT_MAX=60;
const TITLE_MAX=80;

/* ---------- 순수 JS SHA-256 (341 과 같은 규격) ---------- */
const K256=[
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
];
function rotr(x,n){ return ((x>>>n)|(x<<(32-n)))>>>0; }
function utf8Bytes(str){
  const out=[];
  for(let i=0;i<str.length;i++){
    let cp=str.codePointAt(i);
    if(cp>0xffff) i++;
    if(cp<0x80) out.push(cp);
    else if(cp<0x800) out.push(0xc0|(cp>>6),0x80|(cp&63));
    else if(cp<0x10000) out.push(0xe0|(cp>>12),0x80|((cp>>6)&63),0x80|(cp&63));
    else out.push(0xf0|(cp>>18),0x80|((cp>>12)&63),0x80|((cp>>6)&63),0x80|(cp&63));
  }
  return out;
}
function sha256Hex(input){
  const data=utf8Bytes(String(input==null?'':input));
  const bitLen=data.length*8;
  data.push(0x80);
  while(data.length%64!==56) data.push(0);
  const hi=Math.floor(bitLen/0x100000000)>>>0, lo=bitLen>>>0;
  data.push((hi>>>24)&255,(hi>>>16)&255,(hi>>>8)&255,hi&255,(lo>>>24)&255,(lo>>>16)&255,(lo>>>8)&255,lo&255);
  let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
  const w=new Array(64);
  for(let off=0;off<data.length;off+=64){
    for(let i=0;i<16;i++) w[i]=(((data[off+i*4]<<24)|(data[off+i*4+1]<<16)|(data[off+i*4+2]<<8)|data[off+i*4+3])>>>0);
    for(let i=16;i<64;i++){
      const s0=(rotr(w[i-15],7)^rotr(w[i-15],18)^(w[i-15]>>>3))>>>0;
      const s1=(rotr(w[i-2],17)^rotr(w[i-2],19)^(w[i-2]>>>10))>>>0;
      w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;
    }
    let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
    for(let i=0;i<64;i++){
      const S1=(rotr(e,6)^rotr(e,11)^rotr(e,25))>>>0;
      const ch=((e&f)^((~e)&g))>>>0;
      const t1=(h+S1+ch+K256[i]+w[i])>>>0;
      const S0=(rotr(a,2)^rotr(a,13)^rotr(a,22))>>>0;
      const maj=((a&b)^(a&c)^(b&c))>>>0;
      const t2=(S0+maj)>>>0;
      h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;
    }
    h0=(h0+a)>>>0;h1=(h1+b)>>>0;h2=(h2+c)>>>0;h3=(h3+d)>>>0;h4=(h4+e)>>>0;h5=(h5+f)>>>0;h6=(h6+g)>>>0;h7=(h7+h)>>>0;
  }
  return [h0,h1,h2,h3,h4,h5,h6,h7].map(x=>x.toString(16).padStart(8,'0')).join('');
}
function makeSalt(){
  try{
    if(window.crypto&&typeof window.crypto.getRandomValues==='function'){
      const a=new Uint8Array(16); window.crypto.getRandomValues(a);
      return Array.prototype.map.call(a,b=>b.toString(16).padStart(2,'0')).join('');
    }
  }catch(_){ }
  let s='';
  for(let i=0;i<32;i++) s+='0123456789abcdef'[Math.floor(Math.random()*16)];
  return s;
}
function hashPin(pin,salt){ return sha256Hex(String(salt==null?'':salt)+':'+String(pin==null?'':pin)); }

/* ---------- 단색 외곽선 SVG 아이콘 ---------- */
const ICON={
  note:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  unlock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
  key:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l3 3M14 9l3 3"/></svg>',
  chevron:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>'
};

/* ---------- 도우미 ---------- */
function byId(id){ try{ return document.getElementById(id); }catch(_){ return null; } }
function escHtml(s){
  return String(s==null?'':s).replace(/[&<>"']/g,function(m){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];
  });
}
function uidSafe(){
  try{ if(typeof uid==='function') return uid(); }catch(_){ }
  return Date.now().toString(36)+Math.random().toString(36).slice(2,8);
}
function fmtTs(ts){
  try{ if(typeof fmt==='function') return fmt(ts); }catch(_){ }
  try{ return new Date(ts||Date.now()).toLocaleString('ko-KR'); }catch(_){ return String(ts||''); }
}
function defaultTitle(content){
  const line=String(content==null?'':content).split(/\r?\n/).map(function(x){ return x.trim(); }).filter(Boolean)[0]||'';
  const t=line.replace(/\s+/g,' ').slice(0,30).trim();
  return t||'제목 없는 프로젝트 메모';
}
function cleanTitle(title,content){
  const t=String(title==null?'':title).replace(/\r?\n/g,' ').trim().slice(0,TITLE_MAX).trim();
  return t||defaultTitle(content);
}
function cleanHint(hint){ return String(hint==null?'':hint).replace(/\r?\n/g,' ').trim().slice(0,HINT_MAX); }
function projectName(pid){
  try{
    const p=(db.projects||[]).find(x=>x&&x.id===pid);
    return p&&p.name?String(p.name):'프로젝트';
  }catch(_){ return '프로젝트'; }
}
function currentPid(){ try{ return typeof currentProjectId!=='undefined'&&currentProjectId?String(currentProjectId):''; }catch(_){ return ''; } }

/* ---------- db.projectMemos 정규화 (전체 백업/복원 보존) ---------- */
function normalizeProjectMemos(d){
  if(!d||typeof d!=='object') return d;
  const src=Array.isArray(d[KEY])?d[KEY]:[];
  const seen=new Set(), out=[];
  for(let i=0;i<src.length;i++){
    const raw=src[i];
    if(!raw||typeof raw!=='object'||Array.isArray(raw)) continue;
    const project=String(raw.project==null?'':raw.project).trim();
    if(!project) continue;
    let id=String(raw.id==null?'':raw.id).trim();
    if(!id||seen.has(id)) id='pm_'+uidSafe();
    while(seen.has(id)) id='pm_'+uidSafe();
    seen.add(id);
    const content=String(raw.content==null?'':raw.content);
    const title=cleanTitle(raw.title,content);
    const createdAt=Number(raw.createdAt)||Date.now();
    const updatedAt=Number(raw.updatedAt)||createdAt;
    const pinSalt=String(raw.pinSalt==null?'':raw.pinSalt);
    const pinHash=String(raw.pinHash==null?'':raw.pinHash).toLowerCase();
    const pinEnabled=!!raw.pinEnabled&&!!pinSalt&&!!pinHash;
    const pinHint=pinEnabled?cleanHint(raw.pinHint):'';
    out.push({
      id:id, project:project, title:title, content:content, createdAt:createdAt, updatedAt:updatedAt,
      pinEnabled:pinEnabled, pinSalt:pinEnabled?pinSalt:'', pinHash:pinEnabled?pinHash:'', pinHint:pinHint
    });
  }
  d[KEY]=out;
  return d;
}
function rawList(){
  try{
    if(!db||typeof db!=='object') return [];
    if(!Array.isArray(db[KEY])) db[KEY]=[];
    return db[KEY];
  }catch(_){ return []; }
}
function listFor(pid){ return rawList().filter(m=>m&&m.project===pid).slice().sort(function(a,b){ return ((b.updatedAt||0)-(a.updatedAt||0))||((b.createdAt||0)-(a.createdAt||0)); }); }
function findMemo(id){ return rawList().find(function(m){ return m&&m.id===id; })||null; }

/* ---------- 빠른 메모(작업 공간 상단 #projectQuickMemos 와 같은 db.quickMemos 원본을 그대로 읽고 쓴다) ---------- */
function quickRaw(){ try{ if(!Array.isArray(db.quickMemos)) db.quickMemos=[]; return db.quickMemos; }catch(_){ return []; } }
function quickListFor(pid){ return quickRaw().filter(function(x){ return x&&x.project===pid; }).slice().sort(function(a,b){ return ((b.updated||b.created||0)-(a.updated||a.created||0)); }); }
function quickAdd(pid,text){
  const t=String(text==null?'':text).trim();
  if(!pid) return {ok:false,error:'프로젝트를 찾을 수 없습니다.'};
  if(!t) return {ok:false,error:'빠른 메모 내용을 입력해 주세요.'};
  const list=quickRaw(), before=list.slice();
  const item={id:uidSafe(),text:t,project:pid,created:Date.now(),updated:Date.now()};
  list.unshift(item);
  try{ persist(); }catch(e){ db.quickMemos=before; return {ok:false,error:'빠른 메모를 저장하지 못했습니다.'}; }
  return {ok:true,id:item.id,item:item};
}
function quickDelete(id){
  const list=quickRaw(); const idx=list.findIndex(function(x){ return x&&x.id===id; });
  if(idx<0) return {ok:false,error:'빠른 메모를 찾을 수 없습니다.'};
  const before=list.slice(); list.splice(idx,1);
  try{ persist(); }catch(e){ db.quickMemos=before; return {ok:false,error:'빠른 메모를 삭제하지 못했습니다.'}; }
  return {ok:true};
}
/* 작업 공간 상단 빠른 메모 상자·하단 바를 즉시 함께 갱신 */
function syncQuickMemosUi(){
  try{ if(typeof window.renderQuickMemos==='function') window.renderQuickMemos(); }catch(_){ }
  try{ scheduleBar(); }catch(_){ }
}
function verifyPin(m,pin){
  if(!m||!m.pinEnabled||!m.pinSalt||!m.pinHash) return false;
  return hashPin(pin,m.pinSalt)===String(m.pinHash).toLowerCase();
}

/* ---------- 상태 ---------- */
const state={
  open:false, closing:false, pid:'', tab:'list', view:'list', editId:null,
  unlocked:new Set(), revealed:new Set(),
  prompt:null, formMsg:'', formMsgType:''
};
let closeTimer=null;
function memoLocked(m){ return !!(m&&m.pinEnabled)&&!state.unlocked.has(m.id); }

/* ---------- 데이터 변경 (persist + 실패 롤백) ---------- */
function unlockMemo(id,pin){
  const m=findMemo(id); if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  if(!m.pinEnabled){ state.unlocked.add(id); return {ok:true}; }
  const p=String(pin==null?'':pin).trim();
  if(!PIN_RE.test(p)) return {ok:false,error:'4자리 숫자 PIN을 입력해 주세요.'};
  if(!verifyPin(m,p)) return {ok:false,error:m.pinHint?('PIN이 일치하지 않습니다. · 힌트: '+m.pinHint):'PIN이 일치하지 않습니다.'};
  state.unlocked.add(id);
  return {ok:true};
}
function createMemo(pid,data){
  data=data||{};
  if(!pid) return {ok:false,error:'프로젝트를 찾을 수 없습니다.'};
  const content=String(data.content==null?'':data.content).trim();
  const titleRaw=String(data.title==null?'':data.title).trim().slice(0,TITLE_MAX);
  if(!content&&!titleRaw) return {ok:false,error:'내용을 입력해 주세요.'};
  const wantPin=!!data.pinEnabled; let pin='';
  if(wantPin){
    pin=String(data.pin==null?'':data.pin).trim();
    if(!PIN_RE.test(pin)) return {ok:false,error:'PIN은 숫자 4자리로 입력해 주세요.'};
    if(data.pinConfirm!=null && String(data.pinConfirm).trim()!==pin) return {ok:false,error:'PIN 확인이 일치하지 않습니다.'};
  }
  const now=Date.now(); const salt=wantPin?makeSalt():'';
  const item={id:'pm_'+uidSafe(), project:pid, title:cleanTitle(titleRaw,content), content:content, createdAt:now, updatedAt:now,
    pinEnabled:wantPin, pinSalt:salt, pinHash:wantPin?hashPin(pin,salt):'', pinHint:wantPin?cleanHint(data.pinHint):''};
  const list=rawList(), before=list.slice();
  list.push(item);
  try{ persist(); }catch(e){ db[KEY]=before; return {ok:false,error:'프로젝트 메모를 저장하지 못했습니다.'}; }
  if(!wantPin) state.unlocked.add(item.id);
  return {ok:true,id:item.id,item:item};
}
function updateMemo(id,data){
  const m=findMemo(id); if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  data=data||{};
  const content=data.content==null?m.content:String(data.content).trim();
  const titleRaw=data.title==null?m.title:String(data.title).trim().slice(0,TITLE_MAX);
  if(!content&&!titleRaw) return {ok:false,error:'내용을 입력해 주세요.'};
  const prev={title:m.title,content:m.content,updatedAt:m.updatedAt};
  m.title=cleanTitle(titleRaw,content); m.content=content; m.updatedAt=Date.now();
  try{ persist(); }catch(e){ Object.assign(m,prev); return {ok:false,error:'프로젝트 메모를 저장하지 못했습니다.'}; }
  return {ok:true,item:m};
}
function deleteMemo(id){
  const list=rawList(); const idx=list.findIndex(function(m){ return m&&m.id===id; });
  if(idx<0) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  const before=list.slice(); list.splice(idx,1);
  try{ persist(); }catch(e){ db[KEY]=before; return {ok:false,error:'프로젝트 메모를 삭제하지 못했습니다.'}; }
  state.unlocked.delete(id); state.revealed.delete(id);
  if(state.editId===id){ state.editId=null; state.view='list'; }
  return {ok:true};
}
function setPin(id,pin,confirm,hint){
  const m=findMemo(id); if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  if(m.pinEnabled) return {ok:false,error:'이미 PIN이 설정되어 있습니다.'};
  const p=String(pin==null?'':pin).trim();
  if(!PIN_RE.test(p)) return {ok:false,error:'PIN은 숫자 4자리로 입력해 주세요.'};
  if(confirm!=null && String(confirm).trim()!==p) return {ok:false,error:'PIN 확인이 일치하지 않습니다.'};
  const prev={pinEnabled:m.pinEnabled,pinSalt:m.pinSalt,pinHash:m.pinHash,pinHint:m.pinHint};
  const salt=makeSalt(); m.pinEnabled=true; m.pinSalt=salt; m.pinHash=hashPin(p,salt); m.pinHint=cleanHint(hint);
  try{ persist(); }catch(e){ Object.assign(m,prev); return {ok:false,error:'PIN을 저장하지 못했습니다.'}; }
  state.unlocked.delete(id);
  return {ok:true};
}
function changePin(id,currentPin,newPin,newConfirm){
  const m=findMemo(id); if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  if(!m.pinEnabled) return {ok:false,error:'PIN이 설정되어 있지 않습니다.'};
  const cur=String(currentPin==null?'':currentPin).trim();
  if(!PIN_RE.test(cur)) return {ok:false,error:'현재 PIN 4자리를 입력해 주세요.'};
  if(!verifyPin(m,cur)) return {ok:false,error:m.pinHint?('현재 PIN이 일치하지 않습니다. · 힌트: '+m.pinHint):'현재 PIN이 일치하지 않습니다.'};
  const np=String(newPin==null?'':newPin).trim();
  if(!PIN_RE.test(np)) return {ok:false,error:'새 PIN은 숫자 4자리로 입력해 주세요.'};
  if(newConfirm!=null && String(newConfirm).trim()!==np) return {ok:false,error:'새 PIN 확인이 일치하지 않습니다.'};
  const prev={pinSalt:m.pinSalt,pinHash:m.pinHash}; const salt=makeSalt();
  m.pinSalt=salt; m.pinHash=hashPin(np,salt);
  try{ persist(); }catch(e){ Object.assign(m,prev); return {ok:false,error:'PIN을 저장하지 못했습니다.'}; }
  state.unlocked.delete(id);
  return {ok:true};
}
function removePin(id,currentPin){
  const m=findMemo(id); if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  if(!m.pinEnabled) return {ok:false,error:'PIN이 설정되어 있지 않습니다.'};
  const cur=String(currentPin==null?'':currentPin).trim();
  if(!PIN_RE.test(cur)) return {ok:false,error:'현재 PIN 4자리를 입력해 주세요.'};
  if(!verifyPin(m,cur)) return {ok:false,error:m.pinHint?('현재 PIN이 일치하지 않습니다. · 힌트: '+m.pinHint):'현재 PIN이 일치하지 않습니다.'};
  const prev={pinEnabled:m.pinEnabled,pinSalt:m.pinSalt,pinHash:m.pinHash,pinHint:m.pinHint};
  m.pinEnabled=false; m.pinSalt=''; m.pinHash=''; m.pinHint='';
  try{ persist(); }catch(e){ Object.assign(m,prev); return {ok:false,error:'PIN을 제거하지 못했습니다.'}; }
  state.unlocked.delete(id);
  return {ok:true};
}
function setHint(id,hint){
  const m=findMemo(id); if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  if(!m.pinEnabled) return {ok:false,error:'PIN을 먼저 설정해 주세요.'};
  const prev=m.pinHint; m.pinHint=cleanHint(hint);
  try{ persist(); }catch(e){ m.pinHint=prev; return {ok:false,error:'힌트를 저장하지 못했습니다.'}; }
  return {ok:true};
}

/* ---------- 시트 HTML ---------- */
function sheetShellHtml(){
  const list=listFor(state.pid),quick=quickListFor(state.pid);
  return '<div class="csPMemoSheet" id="csPMemoSheet" role="document">'+
    '<div class="csPMemoHead">'+
      '<div class="csPMemoHeadText">'+
        '<div class="csPMemoEyebrow">프로젝트 전용 메모</div>'+
        '<h2 class="csPMemoTitle">프로젝트 메모</h2>'+
        '<div class="csPMemoMeta" id="csPMemoMeta"></div>'+
      '</div>'+
      '<button type="button" class="csPMemoBtn csPMemoClose" id="csPMemoCloseBtn">닫기</button>'+
    '</div>'+
    '<div class="csPMemoTabs" role="tablist" aria-label="프로젝트 메모 탭">'+
      '<button type="button" role="tab" class="csPMemoTab" data-pmemo-tab="list" aria-selected="false">프로젝트 메모<span class="csPMemoTabCount" data-pmemo-count="list">'+list.length+'</span></button>'+
      '<button type="button" role="tab" class="csPMemoTab" data-pmemo-tab="quick" aria-selected="false">빠른 메모<span class="csPMemoTabCount" data-pmemo-count="quick">'+quick.length+'</span></button>'+
      '<button type="button" role="tab" class="csPMemoTab" data-pmemo-tab="manage" aria-selected="false">메모 관리<span class="csPMemoTabCount" data-pmemo-count="manage">'+list.length+'</span></button>'+
    '</div>'+
    '<div class="csPMemoBody" id="csPMemoBody"></div>'+
  '</div>';
}
function listCardHtml(m){
  const idAttr=escHtml(m.id);
  if(memoLocked(m)){
    const shown=state.revealed.has(m.id);
    const hintBtn=m.pinHint
      ? '<button type="button" class="csPMemoBtn csPMemoHintBtn" data-pmemo-action="hint" data-id="'+idAttr+'" aria-expanded="'+(shown?'true':'false')+'">힌트 '+(shown?'숨기기':'보기')+'</button>'
      : '';
    const hintText=(m.pinHint&&shown)?'<div class="csPMemoHintText" id="csPMemoHintText_'+idAttr+'">'+escHtml(m.pinHint)+'</div>':'';
    return '<article class="csPMemoCard locked" data-pmemo-id="'+idAttr+'">'+
      '<div class="csPMemoCardTop"><div class="csPMemoCardTitle">'+escHtml(m.title)+'</div><span class="csPMemoBadge locked">'+ICON.lock+'잠김</span></div>'+
      '<div class="csPMemoCardMeta">'+escHtml(fmtTs(m.updatedAt||m.createdAt))+'</div>'+
      '<div class="csPMemoCardActions csPMemoLockedRow">'+hintBtn+
        '<button type="button" class="csPMemoBtn primary csPMemoUnlockBtn" data-pmemo-action="unlock" data-id="'+idAttr+'">PIN으로 열기</button></div>'+
      hintText+
    '</article>';
  }
  const badge=m.pinEnabled?'<span class="csPMemoBadge unlocked">'+ICON.unlock+'열림</span>':'';
  const lockBtn=m.pinEnabled?'<button type="button" class="csPMemoBtn xs" data-pmemo-action="relock" data-id="'+idAttr+'">다시 잠그기</button>':'';
  return '<article class="csPMemoCard" data-pmemo-id="'+idAttr+'">'+
    '<div class="csPMemoCardTop"><div class="csPMemoCardTitle">'+escHtml(m.title)+'</div>'+badge+'</div>'+
    '<div class="csPMemoCardMeta">'+escHtml(fmtTs(m.updatedAt||m.createdAt))+'</div>'+
    '<div class="csPMemoContent">'+escHtml(m.content)+'</div>'+
    '<div class="csPMemoCardActions"><button type="button" class="csPMemoBtn xs csPMemoEditBtn" data-pmemo-action="edit" data-id="'+idAttr+'">'+ICON.edit+'수정</button>'+lockBtn+'</div>'+
  '</article>';
}
function listHtml(list){
  const head='<div class="csPMemoTopRow"><div class="csPMemoSummary">'+
    (list.length?'총 <b>'+list.length+'</b>개의 프로젝트 메모':'이 프로젝트에서만 쓰는 짧은 메모를 남겨 보세요')+
    '</div><button type="button" class="csPMemoBtn primary csPMemoNewBtn" id="csPMemoNewBtn">'+ICON.plus+'새 메모</button></div>';
  const msg=state.formMsg?'<div class="csPMemoFormMsg '+(state.formMsgType||'')+'">'+escHtml(state.formMsg)+'</div>':'';
  if(!list.length){
    return head+msg+'<div class="csPMemoEmpty"><div class="csPMemoEmptyIcon">'+ICON.note+'</div>'+
      '<div class="csPMemoEmptyTitle">아직 프로젝트 메모가 없어요</div>'+
      '<div class="csPMemoEmptySub">작성하다가 이곳저곳 옮겨 다니지 말고, 바로바로 짧게 적어 두세요. 메모마다 4자리 PIN으로 잠글 수 있어요.</div></div>';
  }
  return head+msg+'<div class="csPMemoList">'+list.map(listCardHtml).join('')+'</div>';
}
function manageCardHtml(m){
  const idAttr=escHtml(m.id); const pin=m.pinEnabled;
  const status=pin?'<span class="csPMemoBadge locked">'+ICON.lock+'PIN 설정됨</span>':'<span class="csPMemoBadge plain">PIN 없음</span>';
  const hintLine=pin?'<div class="csPMemoManageHint"><b>힌트</b> : '+(m.pinHint?escHtml(m.pinHint):'없음')+'</div>':'';
  const btns=[];
  if(pin){
    btns.push('<button type="button" class="csPMemoBtn xs" data-pmemo-action="changePin" data-id="'+idAttr+'">PIN 변경</button>');
    btns.push('<button type="button" class="csPMemoBtn xs" data-pmemo-action="removePin" data-id="'+idAttr+'">PIN 제거</button>');
    btns.push('<button type="button" class="csPMemoBtn xs" data-pmemo-action="editHint" data-id="'+idAttr+'">힌트 수정</button>');
  }else{
    btns.push('<button type="button" class="csPMemoBtn xs primary" data-pmemo-action="setPin" data-id="'+idAttr+'">'+ICON.key+'PIN 설정</button>');
  }
  btns.push('<button type="button" class="csPMemoBtn xs danger csPMemoDeleteBtn" data-pmemo-action="delete" data-id="'+idAttr+'">'+ICON.trash+'삭제</button>');
  return '<article class="csPMemoManageCard" data-pmemo-id="'+idAttr+'">'+
    '<div class="csPMemoCardTop"><div class="csPMemoCardTitle">'+escHtml(m.title)+'</div>'+status+'</div>'+
    '<div class="csPMemoCardMeta">'+escHtml(fmtTs(m.updatedAt||m.createdAt))+'</div>'+hintLine+
    '<div class="csPMemoCardActions">'+btns.join('')+'</div>'+
  '</article>';
}
function quickCardHtml(x){
  const idAttr=escHtml(x.id);
  return '<article class="csPMemoQuickCard" data-pmemo-quick-id="'+idAttr+'">'+
    '<div class="csPMemoQuickText">'+escHtml(x.text||'')+'</div>'+
    '<div class="csPMemoQuickFoot"><span class="csPMemoCardMeta">'+escHtml(fmtTs(x.updated||x.created))+'</span>'+
      '<button type="button" class="csPMemoBtn xs danger csPMemoQuickDeleteBtn" data-pmemo-quick="delete" data-id="'+idAttr+'">'+ICON.trash+'삭제</button></div>'+
  '</article>';
}
function quickTabHtml(list){
  const msg='<div class="csPMemoFormMsg '+(state.formMsgType||'')+'" id="csPMemoQuickMsg" role="alert">'+escHtml(state.formMsg||'')+'</div>';
  const note='<div class="csPMemoQuickNote">작업 공간의 [빠른 메모]와 같은 내용이에요. 어느 쪽에서 저장하거나 삭제해도 바로 함께 바뀌어요.</div>';
  const composer='<div class="csPMemoQuickComposer">'+
    '<textarea id="csPMemoQuickInput" class="csPMemoInput csPMemoQuickTextarea" rows="2" maxlength="2000" placeholder="떠오른 내용을 짧게 적어두세요..."></textarea>'+
    '<button type="button" class="csPMemoBtn primary csPMemoQuickSaveBtn" id="csPMemoQuickSaveBtn">'+ICON.plus+'저장</button></div>';
  const body=list.length
    ? '<div class="csPMemoQuickList">'+list.map(quickCardHtml).join('')+'</div>'
    : '<div class="csPMemoQuickEmpty">아직 빠른 메모가 없어요. 위에 적고 저장하면 작업 공간에도 바로 보여요.</div>';
  return note+composer+msg+body;
}
function submitQuickMemo(){
  const input=byId('csPMemoQuickInput');
  const res=quickAdd(state.pid,input?input.value:'');
  if(!res||!res.ok){
    state.formMsg=(res&&res.error)||'빠른 메모를 저장하지 못했습니다.'; state.formMsgType='error';
    const m=byId('csPMemoQuickMsg');
    if(m){ m.textContent=state.formMsg; m.className='csPMemoFormMsg error'; }
    return;
  }
  state.formMsg=''; state.formMsgType='';
  renderSheet(true);
  syncQuickMemosUi();
  const ni=byId('csPMemoQuickInput'); if(ni){ try{ ni.focus({preventScroll:true}); }catch(_){ } }
}
function requestQuickDelete(id){
  const q=quickListFor(state.pid).find(function(x){ return x&&x.id===id; });
  if(!q) return;
  const first=(String(q.text||'').split(/\r?\n/).map(function(s){ return s.trim(); }).filter(Boolean)[0]||'빠른 메모');
  const label=first.length>20?first.slice(0,20)+'…':first;
  const ok=typeof window.confirm==='function'?window.confirm('빠른 메모「'+label+'」를 삭제할까요?\n작업 공간의 빠른 메모에서도 함께 삭제됩니다.'):true;
  if(!ok) return;
  const res=quickDelete(id);
  if(!res.ok){ state.formMsg=res.error||'빠른 메모를 삭제하지 못했습니다.'; state.formMsgType='error'; }
  else { state.formMsg=''; state.formMsgType=''; }
  renderSheet();
  syncQuickMemosUi();
}
function manageHtml(list){
  const intro='<div class="csPMemoManageNote">PIN 설정·변경·제거, 힌트 수정, 삭제는 여기서만 할 수 있어요. PIN을 바꾸거나 없앨 때는 현재 PIN을 먼저 확인해요.</div>';
  const msg=state.formMsg?'<div class="csPMemoFormMsg '+(state.formMsgType||'')+'" id="csPMemoManageMsg">'+escHtml(state.formMsg)+'</div>':'';
  if(!list.length) return intro+msg+'<div class="csPMemoEmpty small"><div class="csPMemoEmptyIcon">'+ICON.note+'</div><div class="csPMemoEmptyTitle">관리할 프로젝트 메모가 없어요</div></div>';
  return intro+msg+'<div class="csPMemoList">'+list.map(manageCardHtml).join('')+'</div>';
}
function createFormHtml(){
  return '<div class="csPMemoForm" id="csPMemoForm">'+
    '<div class="csPMemoFormTitle">새 프로젝트 메모</div>'+
    '<label class="csPMemoFieldLabel" for="csPMemoTitleInput">제목 <span class="csPMemoOpt">(선택)</span></label>'+
    '<input type="text" id="csPMemoTitleInput" class="csPMemoInput" maxlength="80" placeholder="비워 두면 내용 첫 줄로 정해져요" autocomplete="off">'+
    '<label class="csPMemoFieldLabel" for="csPMemoContentInput">내용</label>'+
    '<textarea id="csPMemoContentInput" class="csPMemoInput csPMemoTextarea" rows="5" maxlength="20000" placeholder="프로젝트 메모 내용을 입력하세요"></textarea>'+
    '<label class="csPMemoCheckRow" for="csPMemoPinToggle"><input type="checkbox" id="csPMemoPinToggle"> <span>4자리 PIN으로 잠그기 <span class="csPMemoOpt">(선택)</span></span></label>'+
    '<div class="csPMemoPinFields hidden" id="csPMemoPinWrap">'+
      '<div class="csPMemoPinGrid">'+
        '<div><label class="csPMemoFieldLabel" for="csPMemoPinInput">PIN 4자리</label><input type="password" id="csPMemoPinInput" class="csPMemoInput csPMemoPinInput" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••"></div>'+
        '<div><label class="csPMemoFieldLabel" for="csPMemoPinConfirmInput">PIN 확인</label><input type="password" id="csPMemoPinConfirmInput" class="csPMemoInput csPMemoPinInput" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••"></div>'+
      '</div>'+
      '<label class="csPMemoFieldLabel" for="csPMemoHintInput">힌트 <span class="csPMemoOpt">(선택 · PIN 입력 창에 보여요)</span></label>'+
      '<input type="text" id="csPMemoHintInput" class="csPMemoInput" maxlength="60" autocomplete="off" placeholder="기억하기 쉬운 짧은 힌트">'+
    '</div>'+
    '<div class="csPMemoFormMsg '+(state.formMsgType||'')+'" id="csPMemoFormMsg" role="alert">'+escHtml(state.formMsg||'')+'</div>'+
    '<div class="csPMemoFormBtns"><button type="button" class="csPMemoBtn" id="csPMemoFormCancel">취소</button><button type="button" class="csPMemoBtn primary" id="csPMemoFormSave">저장</button></div>'+
  '</div>';
}
function editFormHtml(){
  const m=findMemo(state.editId);
  if(!m||memoLocked(m)) return '<div class="csPMemoEmpty small"><div class="csPMemoEmptyTitle">메모를 불러올 수 없어요</div><div class="csPMemoEmptySub">잠긴 메모는 먼저 PIN으로 열어 주세요.</div></div>';
  return '<div class="csPMemoForm" id="csPMemoForm">'+
    '<div class="csPMemoFormTitle">프로젝트 메모 수정</div>'+
    '<label class="csPMemoFieldLabel" for="csPMemoTitleInput">제목</label>'+
    '<input type="text" id="csPMemoTitleInput" class="csPMemoInput" maxlength="80" autocomplete="off" value="'+escHtml(m.title)+'">'+
    '<label class="csPMemoFieldLabel" for="csPMemoContentInput">내용</label>'+
    '<textarea id="csPMemoContentInput" class="csPMemoInput csPMemoTextarea" rows="5" maxlength="20000">'+escHtml(m.content)+'</textarea>'+
    '<div class="csPMemoFormNote">'+(m.pinEnabled?'PIN·힌트는 [메모 관리] 탭에서 바꿀 수 있어요.':'PIN·힌트는 [메모 관리] 탭에서 설정할 수 있어요.')+'</div>'+
    '<div class="csPMemoFormMsg '+(state.formMsgType||'')+'" id="csPMemoFormMsg" role="alert">'+escHtml(state.formMsg||'')+'</div>'+
    '<div class="csPMemoFormBtns"><button type="button" class="csPMemoBtn" id="csPMemoFormCancel">취소</button><button type="button" class="csPMemoBtn primary" id="csPMemoFormSave">저장</button></div>'+
  '</div>';
}
function renderSheet(resetScroll){
  const layer=byId('csProjectMemoLayer'); if(!layer) return;
  const list=listFor(state.pid);
  const quick=quickListFor(state.pid);
  const lockedCount=list.filter(memoLocked).length;
  const meta=byId('csPMemoMeta');
  if(meta) meta.textContent=projectName(state.pid)+' · 전체 '+list.length+' · 잠김 '+lockedCount;
  const tabs=layer.querySelectorAll('.csPMemoTab');
  for(let i=0;i<tabs.length;i++){
    const btn=tabs[i];
    const active=btn.getAttribute('data-pmemo-tab')===state.tab;
    btn.classList.toggle('active',active);
    btn.setAttribute('aria-selected',String(active));
    const c=btn.querySelector('.csPMemoTabCount');
    if(c) c.textContent=String(c.getAttribute('data-pmemo-count')==='quick'?quick.length:list.length);
  }
  const body=byId('csPMemoBody'); if(!body) return;
  const scroll=resetScroll?0:(body.scrollTop||0);
  if(state.tab==='manage') body.innerHTML=manageHtml(list);
  else if(state.tab==='quick') body.innerHTML=quickTabHtml(quick);
  else if(state.view==='create') body.innerHTML=createFormHtml();
  else if(state.view==='edit') body.innerHTML=editFormHtml();
  else body.innerHTML=listHtml(list);
  try{ body.scrollTop=scroll; }catch(_){ }
  layer.setAttribute('data-tab',state.tab);
}

/* ---------- PIN·관리 입력 창 ---------- */
function promptFieldHtml(id,label,extra){
  return '<div><label class="csPMemoFieldLabel" for="'+id+'">'+escHtml(label)+'</label>'+
    '<input type="'+(extra&&extra.type?extra.type:'password')+'" id="'+id+'" class="csPMemoInput'+(extra&&extra.pin?' csPMemoPinInput':'')+'"'+
    (extra&&extra.pin?' inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••"':' autocomplete="off"'+(extra&&extra.maxlength?' maxlength="'+extra.maxlength+'"':''))+
    (extra&&extra.value!=null?' value="'+escHtml(extra.value)+'"':'')+
    (extra&&extra.placeholder?' placeholder="'+escHtml(extra.placeholder)+'"':'')+'></div>';
}
function focusFirstPromptInput(layerEl){
  const tryFocus=function(){
    try{
      const el=layerEl||byId('csProjectMemoPromptLayer'); if(!el) return false;
      const input=el.querySelector('input.csPMemoPinInput')||el.querySelector('input'); if(!input) return false;
      try{ input.focus({preventScroll:true}); }catch(_){ try{ input.focus(); }catch(__){ } }
      try{ if(typeof input.setSelectionRange==='function'){ const len=String(input.value==null?'':input.value).length; input.setSelectionRange(len,len); } }catch(_){ }
      return true;
    }catch(_){ return false; }
  };
  tryFocus();
  try{ if(typeof window.requestAnimationFrame==='function') window.requestAnimationFrame(function(){ tryFocus(); }); }catch(_){ }
  try{ setTimeout(tryFocus,30); }catch(_){ }
  return true;
}
function promptHtml(){
  const p=state.prompt; if(!p) return '';
  const m=findMemo(p.memoId); if(!m) return '';
  let title='', desc='', fields='', saveLabel='확인', showMemo=true;
  if(p.type==='unlock'){
    title='PIN 잠금 해제'; desc='4자리 PIN을 입력하면 메모 내용이 열려요.'; saveLabel='열기';
    fields=promptFieldHtml('csPMemoPromptPin','PIN 4자리',{pin:true});
  }else if(p.type==='setPin'){
    title='PIN 설정'; desc='이 메모를 열 때 필요한 4자리 PIN을 정해요.'; saveLabel='설정';
    fields=promptFieldHtml('csPMemoPromptPin','새 PIN 4자리',{pin:true})+
      promptFieldHtml('csPMemoPromptPin2','PIN 확인',{pin:true})+
      '<div><label class="csPMemoFieldLabel" for="csPMemoPromptHint">힌트 <span class="csPMemoOpt">(선택)</span></label>'+
      '<input type="text" id="csPMemoPromptHint" class="csPMemoInput" maxlength="60" autocomplete="off" placeholder="PIN 입력 창에 보여 줄 힌트" value="'+escHtml(m.pinHint||'')+'"></div>';
  }else if(p.type==='changePin'){
    title='PIN 변경'; desc='현재 PIN을 확인한 뒤 새 PIN을 정해요.'; saveLabel='변경';
    fields=promptFieldHtml('csPMemoPromptPin','현재 PIN',{pin:true})+
      promptFieldHtml('csPMemoPromptPin2','새 PIN 4자리',{pin:true})+
      promptFieldHtml('csPMemoPromptPin3','새 PIN 확인',{pin:true});
  }else if(p.type==='removePin'){
    title='PIN 제거'; desc='현재 PIN을 입력하면 잠금이 풀리고 PIN·힌트가 지워져요.'; saveLabel='PIN 제거';
    fields=promptFieldHtml('csPMemoPromptPin','현재 PIN',{pin:true});
  }else if(p.type==='editHint'){
    title='힌트 수정'; desc='PIN 입력 창에 보여 줄 힌트예요. 비워 두면 힌트가 지워져요.'; saveLabel='저장'; showMemo=false;
    fields='<div><label class="csPMemoFieldLabel" for="csPMemoPromptHint">힌트</label>'+
      '<input type="text" id="csPMemoPromptHint" class="csPMemoInput" maxlength="60" autocomplete="off" placeholder="비워 두면 힌트 삭제" value="'+escHtml(m.pinHint||'')+'"></div>';
  }else return '';
  const memoLine=showMemo?'<div class="csPMemoPromptMemo"><span class="csPMemoPromptLock">'+ICON.lock+'</span><span>'+escHtml(m.title)+'</span></div>':'';
  const hintLine=(p.type==='unlock'||p.type==='changePin'||p.type==='removePin')&&m.pinHint
    ?'<div class="csPMemoPromptHintLine" id="csPMemoPromptHintLine">힌트: '+escHtml(m.pinHint)+'</div>':'';
  return '<div class="csPMemoPromptCard" id="csPMemoPromptCard" role="dialog" aria-modal="true" aria-label="'+escHtml(title)+'">'+
    '<div class="csPMemoPromptHead"><div class="csPMemoEyebrow">프로젝트 메모</div><h3 class="csPMemoPromptTitle" id="csPMemoPromptTitle">'+escHtml(title)+'</h3></div>'+
    '<div class="csPMemoPromptDesc" id="csPMemoPromptDesc">'+escHtml(desc)+'</div>'+
    memoLine+fields+hintLine+
    '<div class="csPMemoPromptMsg '+(p.msgType||'')+'" id="csPMemoPromptMsg" role="alert">'+escHtml(p.msg||'')+'</div>'+
    '<div class="csPMemoPromptBtns"><button type="button" class="csPMemoBtn" id="csPMemoPromptCancel">취소</button><button type="button" class="csPMemoBtn primary" id="csPMemoPromptSave">'+escHtml(saveLabel)+'</button></div>'+
  '</div>';
}
function setPromptMsg(msg,type){
  if(state.prompt){ state.prompt.msg=msg||''; state.prompt.msgType=type||''; }
  const el=byId('csPMemoPromptMsg');
  if(el){ el.textContent=msg||''; el.className='csPMemoPromptMsg '+(type||''); }
}
function closePrompt(){
  const layer=byId('csProjectMemoPromptLayer');
  if(layer){ try{ layer.remove(); }catch(_){ } }
  state.prompt=null;
  return true;
}
function openPrompt(type,memoId){
  const m=findMemo(memoId); if(!m) return null;
  const old=byId('csProjectMemoPromptLayer'); if(old){ try{ old.remove(); }catch(_){ } }
  state.prompt={type:type,memoId:memoId,msg:'',msgType:''};
  const layer=document.createElement('div');
  layer.id='csProjectMemoPromptLayer'; layer.className='csPMemoPromptLayer';
  layer.innerHTML=promptHtml();
  layer.addEventListener('click',function(ev){
    const t=ev.target;
    if(t===layer){ closePrompt(); return; }
    const btn=t&&t.closest?t.closest('button'):null; if(!btn) return;
    if(btn.id==='csPMemoPromptCancel'){ closePrompt(); }
    else if(btn.id==='csPMemoPromptSave'){ submitPrompt(); }
  });
  layer.addEventListener('keydown',function(ev){
    if(!ev) return;
    if(ev.key==='Escape'&&!ev.defaultPrevented){ ev.preventDefault(); ev.stopPropagation(); closePrompt(); return; }
    if(ev.key==='Enter'&&ev.target&&ev.target.tagName==='INPUT'&&ev.target.type!=='checkbox'){ ev.preventDefault(); submitPrompt(); }
  },true);
  layer.addEventListener('input',function(){ if(state.prompt&&state.prompt.msg) setPromptMsg('',''); });
  document.body.appendChild(layer);
  focusFirstPromptInput(layer);
  return layer;
}
function submitPrompt(){
  const p=state.prompt; if(!p) return;
  const m=findMemo(p.memoId); if(!m){ closePrompt(); renderSheet(); return; }
  const val=function(id){ const el=byId(id); return el?String(el.value==null?'':el.value).trim():''; };
  let res={ok:false,error:''};
  if(p.type==='unlock') res=unlockMemo(m.id,val('csPMemoPromptPin'));
  else if(p.type==='setPin') res=setPin(m.id,val('csPMemoPromptPin'),val('csPMemoPromptPin2'),val('csPMemoPromptHint'));
  else if(p.type==='changePin') res=changePin(m.id,val('csPMemoPromptPin'),val('csPMemoPromptPin2'),val('csPMemoPromptPin3'));
  else if(p.type==='removePin') res=removePin(m.id,val('csPMemoPromptPin'));
  else if(p.type==='editHint') res=setHint(m.id,val('csPMemoPromptHint'));
  if(!res||!res.ok){ setPromptMsg((res&&res.error)||'다시 시도해 주세요.','error'); return; }
  closePrompt(); renderSheet();
}

/* ---------- 시트 열기/닫기 · 동작 ---------- */
function setTab(tab){
  state.tab=tab==='manage'?'manage':(tab==='quick'?'quick':'list');
  state.view='list'; state.editId=null; state.formMsg=''; state.formMsgType='';
  renderSheet(true);
}
function openCreate(){
  state.tab='list'; state.view='create'; state.editId=null; state.formMsg=''; state.formMsgType='';
  renderSheet(true);
}
function openEdit(id){
  const m=findMemo(id); if(!m) return;
  if(memoLocked(m)){ openPrompt('unlock',id); return; }
  state.tab='list'; state.view='edit'; state.editId=id; state.formMsg=''; state.formMsgType='';
  renderSheet(true);
}
function updateFormMsg(){
  const el=byId('csPMemoFormMsg');
  if(el){ el.textContent=state.formMsg||''; el.className='csPMemoFormMsg '+(state.formMsgType||''); }
}
function submitForm(){
  const titleEl=byId('csPMemoTitleInput'), contentEl=byId('csPMemoContentInput');
  const data={title:titleEl?titleEl.value:'',content:contentEl?contentEl.value:''};
  let res;
  if(state.view==='edit'){ res=updateMemo(state.editId,data); }
  else{
    const toggle=byId('csPMemoPinToggle'); const wantPin=!!(toggle&&toggle.checked);
    data.pinEnabled=wantPin;
    if(wantPin){
      const pinEl=byId('csPMemoPinInput'), pin2El=byId('csPMemoPinConfirmInput'), hintEl=byId('csPMemoHintInput');
      data.pin=pinEl?pinEl.value:''; data.pinConfirm=pin2El?pin2El.value:''; data.pinHint=hintEl?hintEl.value:'';
    }
    res=createMemo(state.pid,data);
  }
  if(!res||!res.ok){ state.formMsg=(res&&res.error)||'저장하지 못했습니다.'; state.formMsgType='error'; updateFormMsg(); return; }
  state.view='list'; state.tab='list'; state.editId=null; state.formMsg=''; state.formMsgType='';
  renderSheet(true);
  scheduleBar();
}
function requestDelete(id){
  const m=findMemo(id); if(!m) return;
  const msg='프로젝트 메모「'+m.title+'」를 삭제하시겠습니까?\n삭제한 프로젝트 메모는 되돌릴 수 없습니다.';
  const ok=typeof window.confirm==='function'?window.confirm(msg):true;
  if(!ok) return;
  const res=deleteMemo(id);
  if(!res.ok){ state.formMsg=res.error||'삭제하지 못했습니다.'; state.formMsgType='error'; }
  else { state.formMsg=''; state.formMsgType=''; }
  renderSheet(); scheduleBar();
}
function onSheetClick(ev){
  const layer=ev.currentTarget;
  if(ev.target===layer){ closeSheet(); return; }
  const btn=ev.target&&ev.target.closest?ev.target.closest('button'):null;
  if(btn){
    if(btn.id==='csPMemoCloseBtn'){ closeSheet(); return; }
    if(btn.classList.contains('csPMemoTab')){ setTab(btn.getAttribute('data-pmemo-tab')); return; }
    if(btn.id==='csPMemoNewBtn'){ openCreate(); return; }
    if(btn.id==='csPMemoFormCancel'){ state.view='list'; state.editId=null; state.formMsg=''; state.formMsgType=''; renderSheet(true); return; }
    if(btn.id==='csPMemoFormSave'){ submitForm(); return; }
    if(btn.id==='csPMemoQuickSaveBtn'){ submitQuickMemo(); return; }
    const qact=btn.getAttribute('data-pmemo-quick'), qid=btn.getAttribute('data-id');
    if(qact==='delete'&&qid){ requestQuickDelete(qid); return; }
    const act=btn.getAttribute('data-pmemo-action'), id=btn.getAttribute('data-id');
    if(act&&id){
      if(act==='unlock'){ openPrompt('unlock',id); return; }
      if(act==='edit'){ openEdit(id); return; }
      if(act==='relock'){ state.unlocked.delete(id); renderSheet(); scheduleBar(); return; }
      if(act==='hint'){ if(state.revealed.has(id)) state.revealed.delete(id); else state.revealed.add(id); renderSheet(); return; }
      if(act==='setPin'){ openPrompt('setPin',id); return; }
      if(act==='changePin'){ openPrompt('changePin',id); return; }
      if(act==='removePin'){ openPrompt('removePin',id); return; }
      if(act==='editHint'){ openPrompt('editHint',id); return; }
      if(act==='delete'){ requestDelete(id); return; }
    }
  }
  const card=ev.target&&ev.target.closest?ev.target.closest('.csPMemoCard.locked'):null;
  if(card&&card.getAttribute('data-pmemo-id')){ openPrompt('unlock',card.getAttribute('data-pmemo-id')); return; }
}
function onSheetChange(ev){
  const t=ev.target;
  if(t&&t.id==='csPMemoPinToggle'){
    const wrap=byId('csPMemoPinWrap');
    if(wrap) wrap.classList.toggle('hidden',!t.checked);
  }
}
function openSheet(pid){
  const target=String(pid==null?'':pid).trim()||currentPid();
  if(!target) return null;
  try{ normalizeProjectMemos(db); }catch(_){ }
  const old=byId('csProjectMemoLayer'); if(old){ try{ old.remove(); }catch(_){ } }
  if(closeTimer){ clearTimeout(closeTimer); closeTimer=null; }
  const oldPrompt=byId('csProjectMemoPromptLayer'); if(oldPrompt){ try{ oldPrompt.remove(); }catch(_){ } }
  state.open=true; state.closing=false; state.pid=target;
  state.tab='list'; state.view='list'; state.editId=null; state.formMsg=''; state.formMsgType='';
  state.unlocked=new Set(); state.revealed=new Set(); state.prompt=null;
  const layer=document.createElement('div');
  layer.id='csProjectMemoLayer'; layer.className='csPMemoLayer';
  layer.setAttribute('role','dialog'); layer.setAttribute('aria-modal','true'); layer.setAttribute('aria-label','프로젝트 메모');
  layer.innerHTML=sheetShellHtml();
  layer.addEventListener('click',onSheetClick);
  layer.addEventListener('change',onSheetChange);
  layer.addEventListener('keydown',function(ev){
    if(!ev||ev.key!=='Escape'||ev.defaultPrevented) return;
    if(byId('csProjectMemoPromptLayer')) return;
    ev.preventDefault(); ev.stopPropagation(); closeSheet();
  },true);
  document.body.appendChild(layer);
  renderSheet(true);
  return layer;
}
function closeSheet(){
  const layer=byId('csProjectMemoLayer');
  if(!layer){ state.open=false; return true; }
  state.unlocked.clear(); state.revealed.clear();
  state.view='list'; state.editId=null; state.formMsg=''; state.formMsgType='';
  const prompt=byId('csProjectMemoPromptLayer'); if(prompt){ try{ prompt.remove(); }catch(_){ } }
  state.prompt=null;
  if(state.closing) return true;
  state.closing=true; state.open=false;
  layer.classList.add('csPMemoClosing');
  let finished=false;
  const finish=function(){
    if(finished) return; finished=true;
    if(closeTimer){ clearTimeout(closeTimer); closeTimer=null; }
    try{ if(layer.parentNode) layer.parentNode.removeChild(layer); }catch(_){ }
    state.closing=false;
  };
  try{ layer.addEventListener('animationend',finish,{once:true}); }catch(_){ }
  closeTimer=setTimeout(finish,230);
  scheduleBar();
  return true;
}

/* ------------------------------------------------------------------ *
 *  하단 한 줄 바 (100% 불투명) · 썰/다른 프로젝트 인용 인라인 띠 · 하단 내비 위 고정
 * ------------------------------------------------------------------ */
function previewText(pid){
  const list=listFor(pid);
  if(!list.length) return '아직 메모가 없어요';
  const latest=list[0];
  if(latest.pinEnabled) return (latest.pinHint?'잠긴 메모':'잠긴 메모')+' · '+latest.title;
  const line=String(latest.content||latest.title||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)[0]||latest.title||'';
  return line.length>30?line.slice(0,30)+'…':line;
}
function paintBar(el,pid){
  if(!el) return;
  const n=listFor(pid).length;
  const html='<span class="csPMemoBarIcon">'+ICON.note+'</span>'+
    '<span class="csPMemoBarTitle">프로젝트 메모</span>'+
    '<span class="csPMemoBarPreview">'+escHtml(previewText(pid))+'</span>'+
    (n?'<span class="csPMemoBarCount">'+n+'</span>':'');
  const sig=pid+'|'+n+'|'+html;
  if(el.__csPMemoSig===sig) return;
  el.__csPMemoSig=sig;
  el.innerHTML=html;
}
function ensureBar(){
  let bar=byId('csProjectMemoBar');
  if(!bar){
    bar=document.createElement('button');
    bar.type='button'; bar.id='csProjectMemoBar'; bar.className='csPMemoBar';
    bar.setAttribute('data-project-memo-open','1'); bar.setAttribute('aria-haspopup','dialog');
    bar.setAttribute('aria-label','프로젝트 메모 열기');
    document.body.appendChild(bar);
  }
  return bar;
}
function isEditingOverlayOpen(){
  const sels=['#creativeWorkFullscreen','#fix26WritingExpand','#cwUnifiedWritingOverlay','#fix26LongMetaOverlay','#cwUnifiedRecovery','#fix26DraftRecovery','#fix27CwDraftRecovery','#fix27Cw9DraftRecovery','#fix26GlobalDraftRecovery'];
  for(const sel of sels){
    const el=document.querySelector(sel);
    if(el&&!el.classList.contains('hidden')&&el.style.display!=='none'&&el.style.visibility!=='hidden') return true;
  }
  return false;
}
function clearInlineStrips(keep){
  try{
    document.querySelectorAll('.csPMemoInline').forEach(el=>{ if(el!==keep) el.remove(); });
  }catch(_){ }
}
function updateProjectMemoBar(){
  const bar=ensureBar();
  const projectsEl=byId('projects'), view=byId('projectView'), modal=byId('modal');
  const pid=currentPid();
  const projectsVisible=!!(projectsEl&&!projectsEl.classList.contains('hidden'));
  const viewVisible=!!(view&&!view.classList.contains('hidden'));
  const modalOpen=!!(modal&&!modal.classList.contains('hidden'));
  const detail=!!(view&&view.classList.contains('studioWorkspaceDetail'));
  let activeSub=view?view.querySelector('.subsec.studioWorkspaceActive'):null;
  if(activeSub&&activeSub.classList.contains('hidden')) activeSub=null;
  let inlineMode=false, composer=null, inlineStrip=null;
  if(pid&&projectsVisible&&viewVisible&&detail&&activeSub&&!modalOpen&&!isEditingOverlayOpen()){
    composer=activeSub.querySelector('.snsComposer');
    const isSnsView=activeSub.id==='projectSseol'||activeSub.id==='projectSns'||activeSub.id==='projectRecent';
    if((isSnsView&&composer)||composer){
      inlineMode=true;
      inlineStrip=activeSub.querySelector('.csPMemoInline');
      if(!inlineStrip||inlineStrip.previousElementSibling!==composer){
        if(inlineStrip){ try{ inlineStrip.remove(); }catch(_){ } }
        inlineStrip=document.createElement('button');
        inlineStrip.type='button'; inlineStrip.className='csPMemoInline';
        inlineStrip.setAttribute('data-project-memo-open','1'); inlineStrip.setAttribute('aria-haspopup','dialog');
        inlineStrip.setAttribute('aria-label','프로젝트 메모 열기');
        composer.insertAdjacentElement('afterend',inlineStrip);
      }
      paintBar(inlineStrip,pid);
    }
  }
  clearInlineStrips(inlineStrip);
  const showFixed=!!(pid&&projectsVisible&&viewVisible&&detail&&activeSub&&!inlineMode&&!modalOpen&&!isEditingOverlayOpen());
  if(inlineMode){
    if(bar.classList.contains('on')) bar.classList.remove('on');
    if(bar.getAttribute('aria-hidden')!=='true') bar.setAttribute('aria-hidden','true');
    if(bar.style.display!=='none') bar.style.display='none';
    if(document.body.classList.contains('csProjectMemoBarOn')) document.body.classList.remove('csProjectMemoBarOn');
    return;
  }
  if(showFixed){
    if(bar.style.display==='none') bar.style.display='';
    if(bar.hasAttribute('aria-hidden')) bar.removeAttribute('aria-hidden');
    if(!bar.classList.contains('on')) bar.classList.add('on');
    paintBar(bar,pid);
    const nav=byId('studioBottomNav');
    let h=0; try{ h=Math.round(nav?nav.getBoundingClientRect().height:0); }catch(_){ h=0; }
    if(!h||h<30) h=68;
    if(bar.style.getPropertyValue('--csMemoNavH')!==h+'px') bar.style.setProperty('--csMemoNavH',h+'px');
    if(!document.body.classList.contains('csProjectMemoBarOn')) document.body.classList.add('csProjectMemoBarOn');
    /* v4.9.3: 선택모드 바(#bulkSelectBar)가 메모 바 위로 올라갈 수 있게 내비·메모 바 실측 높이를 body 사용자 변수로 반영 */
    let bh=0; try{ bh=Math.round(bar.getBoundingClientRect().height); }catch(_){ bh=0; }
    if(!bh||bh<24) bh=46;
    if(document.body.style.getPropertyValue('--csMemoNavH')!==h+'px') document.body.style.setProperty('--csMemoNavH',h+'px');
    if(document.body.style.getPropertyValue('--csProjectMemoH')!==bh+'px') document.body.style.setProperty('--csProjectMemoH',bh+'px');
  }else{
    if(bar.classList.contains('on')) bar.classList.remove('on');
    if(bar.getAttribute('aria-hidden')!=='true') bar.setAttribute('aria-hidden','true');
    if(bar.style.display!=='none') bar.style.display='none';
    if(document.body.classList.contains('csProjectMemoBarOn')) document.body.classList.remove('csProjectMemoBarOn');
  }
}
let barRaf=0;
function scheduleBar(){
  if(barRaf) return;
  barRaf=setTimeout(function(){ barRaf=0; try{ updateProjectMemoBar(); }catch(_){ } },20);
}

/* ---------- 클릭: 허브 버튼·하단 바·인라인 띠 ---------- */
document.addEventListener('click',function(e){
  const t=e.target&&e.target.closest?e.target.closest('[data-project-memo-open]'):null;
  if(!t) return;
  e.preventDefault(); e.stopPropagation();
  const pid=currentPid();
  if(pid) openSheet(pid);
},true);

/* ---------- 화면 변화 감시 ---------- */
function observe(target,opts){
  try{ if(target) new MutationObserver(scheduleBar).observe(target,opts||{attributes:true}); }catch(_){ }
}
observe(byId('projectView'),{attributes:true,attributeFilter:['class'],childList:true,subtree:true});
observe(byId('projects'),{attributes:true,attributeFilter:['class']});
observe(byId('modal'),{attributes:true,attributeFilter:['class']});
observe(byId('studioBottomNav'),{attributes:true,attributeFilter:['class','style','data-project-context'],childList:true});
observe(document.body,{attributes:true,attributeFilter:['class']});
document.addEventListener('click',function(e){
  const t=e.target&&e.target.closest?e.target.closest('#projectView .subtabs [data-subtab],#studioHub [data-hub],#studioHub [data-hub-open],#studioWorkspaceBack,#studioBottomNav [data-studio-nav]'):null;
  if(!t) return;
  setTimeout(scheduleBar,0); setTimeout(scheduleBar,70); setTimeout(scheduleBar,220);
},true);
try{
  ['openProject','closeProject','studioOpenWorkspaceSub','switchTo','renderSnsProject'].forEach(function(name){
    const orig=window[name];
    if(typeof orig!=='function'||orig.__csPMemoWrapped) return;
    const wrapped=function(){ const r=orig.apply(this,arguments); scheduleBar(); setTimeout(scheduleBar,60); return r; };
    wrapped.__csPMemoWrapped=true; window[name]=wrapped;
  });
}catch(_){ }

/* ---------- 작업 공간 상단 빠른 메모가 바뀌면(삭제·수정·저장) 열려 있는 [빠른 메모] 탭도 즉시 다시 그린다 ---------- */
function wrapQuickRenderer(){
  try{
    const orig=window.renderQuickMemos;
    if(typeof orig!=='function'||orig.__csPMemoWrapped) return;
    const wrapped=function(){
      const r=orig.apply(this,arguments);
      try{ if(state.open&&state.tab==='quick'&&byId('csProjectMemoLayer')&&!state.closing) renderSheet(); }catch(_){ }
      return r;
    };
    wrapped.__csPMemoWrapped=true;
    window.renderQuickMemos=wrapped;
  }catch(_){ }
}

/* ---------- 전역 패치 — normalize · emptyDB · persist ---------- */
function patchGlobals(){
  try{
    const prevNorm=window.normalize;
    if(typeof prevNorm==='function' && !prevNorm.__csPMemoPatched){
      const wrappedNorm=function(d){ return normalizeProjectMemos(prevNorm.apply(this,arguments)); };
      wrappedNorm.__csPMemoPatched=true; window.normalize=wrappedNorm;
    }
  }catch(_){ }
  try{
    const prevEmpty=window.emptyDB;
    if(typeof prevEmpty==='function' && !prevEmpty.__csPMemoPatched){
      const wrappedEmpty=function(){ const d=prevEmpty.apply(this,arguments); if(d&&typeof d==='object'&&!Array.isArray(d[KEY])) d[KEY]=[]; return d; };
      wrappedEmpty.__csPMemoPatched=true; window.emptyDB=wrappedEmpty;
    }
  }catch(_){ }
  try{
    const prevPersist=window.persist;
    if(typeof prevPersist==='function' && !prevPersist.__csPMemoPatched){
      const wrappedPersist=function(){ try{ normalizeProjectMemos(db); }catch(_){ } return prevPersist.apply(this,arguments); };
      wrappedPersist.__csPMemoPatched=true; window.persist=wrappedPersist;
    }
  }catch(_){ }
}
patchGlobals();
wrapQuickRenderer();
try{ normalizeProjectMemos(db); }catch(_){ }
try{ if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',scheduleBar,{once:true}); else scheduleBar(); }catch(_){ }

window.csProjectMemoOpen=openSheet;
window.csProjectMemoClose=closeSheet;
window.csProjectMemoPromptClose=closePrompt;
window.csProjectMemos={
  version:'4.6.1',
  KEY:KEY,
  PIN_RE:PIN_RE,
  sha256Hex:sha256Hex,
  hashPin:hashPin,
  makeSalt:makeSalt,
  defaultTitle:defaultTitle,
  normalize:normalizeProjectMemos,
  list:function(pid){ return listFor(pid==null?state.pid:pid); },
  get:findMemo,
  isLocked:function(id){ const m=findMemo(id); return m?memoLocked(m):false; },
  isUnlocked:function(id){ return state.unlocked.has(id); },
  verifyPin:verifyPin,
  unlock:unlockMemo,
  create:function(pid,data){ return createMemo(pid==null?state.pid:pid,data); },
  update:updateMemo,
  remove:deleteMemo,
  setPin:setPin,
  changePin:changePin,
  removePin:removePin,
  setHint:setHint,
  open:openSheet,
  close:closeSheet,
  openPrompt:openPrompt,
  closePrompt:closePrompt,
  setTab:setTab,
  updateBar:updateProjectMemoBar,
  previewText:previewText,
  quickList:quickListFor,
  quickAdd:quickAdd,
  quickDelete:quickDelete,
  state:state
};
})();
