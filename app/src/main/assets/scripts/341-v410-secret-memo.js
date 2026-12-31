/* ===== v4.1.0 (341 script): 시크릿 메모 — 메모 탭 작성 바 [시크릿 메모] 버튼 · 바텀시트 · 메모별 4자리 PIN · 힌트 · 전체 백업 정규화 =====
   - 저장 위치: db.secretMemos (일반 메모 db.standaloneMemos · 프로젝트 빠른 메모 db.quickMemos · 캘린더와 완전 분리).
     일반 메모 목록·검색·캘린더 메모·프로젝트 빠른 메모 어디에도 나타나지 않는다.
   - 항목 규격: { id, title, content, createdAt, updatedAt, pinEnabled, pinSalt, pinHash, pinHint }
     PIN 은 절대 평문 저장하지 않는다: 핀마다 무작위 솔트(pinSalt) + SHA-256(pinSalt + ':' + pin) = pinHash(64 hex).
     순수 JS SHA-256 이라 jsdom 과 Android WebView 모두에서 동기·오프라인으로 동작한다.
   - UI: 메모 탭 작성 바의 색상 팔레트(무지개 버튼) 바로 위에 작은 [시크릿 메모] 버튼을 주입한다.
     버튼 → #csSecretLayer 바텀시트(338 오타·표기 점검 시트와 같은 디자인 언어, 아래→위 슬라이드 업 / 닫을 때 슬라이드 다운).
     탭 1 [시크릿 메모]: 보기·새로 만들기·수정. 잠긴 메모는 제목+🔒 배지+수정 시각(+힌트 보기 버튼)만 보이고 내용은 DOM 에도 넣지 않는다.
       PIN 입력 창(#csSecretPromptLayer)에서 맞는 PIN 이면 이번 시트 세션에서만 열리고, 시트를 닫으면 다시 잠긴다.
     탭 2 [메모 관리]: PIN 설정·변경·제거(현재 PIN 확인 필수) · 힌트 수정/지우기 · 삭제(확인 후, 여기서만).
   - 337 레이어 표에 #csSecretPromptLayer(z-index 1300) · #csSecretLayer(z-index 1200) 등록:
     뒤로가기/Escape 1회 = PIN·관리 입력 창 먼저 닫기, 다음 1회 = 시트 닫기(메모 탭 유지).
   - 전체 백업(JSON/ZIP)은 db 전체를 직렬화하므로 db.secretMemos 가 그대로 포함되고, normalize 래퍼가
     구버전 백업(필드 없음)을 [] 로, 복원 항목을 정규화한다. 프로젝트별 창작 데이터 ZIP(320)은 화이트리스트라 포함되지 않는다. */
(function(){
'use strict';
if(window.csSecretMemos && window.csSecretMemos.version) return;

const KEY='secretMemos';
const PIN_RE=/^[0-9]{4}$/;
const HINT_MAX=60;
const TITLE_MAX=80;

/* ------------------------------------------------------------------ *
 *  순수 JS SHA-256 (UTF-8) — Web Crypto 비동기 없이 어디서나 동일 결과
 * ------------------------------------------------------------------ */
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

/* ------------------------------------------------------------------ *
 *  공통 도우미
 * ------------------------------------------------------------------ */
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
  return t||'제목 없는 시크릿 메모';
}
function cleanTitle(title,content){
  const t=String(title==null?'':title).replace(/\r?\n/g,' ').trim().slice(0,TITLE_MAX).trim();
  return t||defaultTitle(content);
}
function cleanHint(hint){ return String(hint==null?'':hint).replace(/\r?\n/g,' ').trim().slice(0,HINT_MAX); }

/* ------------------------------------------------------------------ *
 *  db.secretMemos 정규화 (구버전 백업 호환 · 전체 백업/복원 보존)
 * ------------------------------------------------------------------ */
function normalizeSecretMemos(d){
  if(!d||typeof d!=='object') return d;
  const src=Array.isArray(d[KEY])?d[KEY]:[];
  const seen=new Set();
  const out=[];
  for(let i=0;i<src.length;i++){
    const raw=src[i];
    if(!raw||typeof raw!=='object'||Array.isArray(raw)) continue;
    const now=Date.now();
    let id=String(raw.id==null?'':raw.id).trim();
    if(!id||seen.has(id)) id='sm_'+uidSafe();
    while(seen.has(id)) id='sm_'+uidSafe();
    seen.add(id);
    const content=String(raw.content==null?'':raw.content);
    const title=cleanTitle(raw.title,content);
    const createdAt=Number(raw.createdAt)||now;
    const updatedAt=Number(raw.updatedAt)||createdAt;
    const pinSalt=String(raw.pinSalt==null?'':raw.pinSalt);
    const pinHash=String(raw.pinHash==null?'':raw.pinHash).toLowerCase();
    const pinEnabled=!!raw.pinEnabled&&!!pinSalt&&!!pinHash;
    const pinHint=pinEnabled?cleanHint(raw.pinHint):'';
    out.push({
      id:id, title:title, content:content, createdAt:createdAt, updatedAt:updatedAt,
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
function findMemo(id){ return rawList().find(function(m){ return m&&m.id===id; })||null; }
function verifyPin(m,pin){
  if(!m||!m.pinEnabled||!m.pinSalt||!m.pinHash) return false;
  return hashPin(pin,m.pinSalt)===String(m.pinHash).toLowerCase();
}

/* ------------------------------------------------------------------ *
 *  상태
 * ------------------------------------------------------------------ */
const state={
  open:false, closing:false, tab:'list', view:'list', editId:null,
  unlocked:new Set(), revealed:new Set(),
  prompt:null, formMsg:'', formMsgType:''
};
let closeTimer=null;

function memoLocked(m){ return !!(m&&m.pinEnabled)&&!state.unlocked.has(m.id); }

/* ------------------------------------------------------------------ *
 *  데이터 변경 (모두 persist + 실패 롤백)
 * ------------------------------------------------------------------ */
function unlockMemo(id,pin){
  const m=findMemo(id);
  if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  if(!m.pinEnabled){ state.unlocked.add(id); return {ok:true}; }
  const p=String(pin==null?'':pin).trim();
  if(!PIN_RE.test(p)) return {ok:false,error:'4자리 숫자 PIN을 입력해 주세요.'};
  if(!verifyPin(m,p)) return {ok:false,error:m.pinHint?('PIN이 일치하지 않습니다. · 힌트: '+m.pinHint):'PIN이 일치하지 않습니다.'};
  state.unlocked.add(id);
  return {ok:true};
}
function createMemo(data){
  data=data||{};
  const content=String(data.content==null?'':data.content).trim();
  const titleRaw=String(data.title==null?'':data.title).trim().slice(0,TITLE_MAX);
  if(!content&&!titleRaw) return {ok:false,error:'내용을 입력해 주세요.'};
  const wantPin=!!data.pinEnabled;
  let pin='';
  if(wantPin){
    pin=String(data.pin==null?'':data.pin).trim();
    if(!PIN_RE.test(pin)) return {ok:false,error:'PIN은 숫자 4자리로 입력해 주세요.'};
    if(data.pinConfirm!=null && String(data.pinConfirm).trim()!==pin) return {ok:false,error:'PIN 확인이 일치하지 않습니다.'};
  }
  const now=Date.now();
  const salt=wantPin?makeSalt():'';
  const item={
    id:'sm_'+uidSafe(), title:cleanTitle(titleRaw,content), content:content,
    createdAt:now, updatedAt:now,
    pinEnabled:wantPin, pinSalt:salt, pinHash:wantPin?hashPin(pin,salt):'',
    pinHint:wantPin?cleanHint(data.pinHint):''
  };
  const list=rawList(), before=list.slice();
  list.push(item);
  try{ persist(); }
  catch(e){ db[KEY]=before; return {ok:false,error:'시크릿 메모를 저장하지 못했습니다.'}; }
  if(!wantPin) state.unlocked.add(item.id);
  return {ok:true,id:item.id,item:item};
}
function updateMemo(id,data){
  const m=findMemo(id);
  if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  data=data||{};
  const content=data.content==null?m.content:String(data.content).trim();
  const titleRaw=data.title==null?m.title:String(data.title).trim().slice(0,TITLE_MAX);
  if(!content&&!titleRaw) return {ok:false,error:'내용을 입력해 주세요.'};
  const prev={title:m.title,content:m.content,updatedAt:m.updatedAt};
  m.title=cleanTitle(titleRaw,content); m.content=content; m.updatedAt=Date.now();
  try{ persist(); }
  catch(e){ Object.assign(m,prev); return {ok:false,error:'시크릿 메모를 저장하지 못했습니다.'}; }
  return {ok:true,item:m};
}
function deleteMemo(id){
  const list=rawList();
  const idx=list.findIndex(function(m){ return m&&m.id===id; });
  if(idx<0) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  const before=list.slice();
  list.splice(idx,1);
  try{ persist(); }
  catch(e){ db[KEY]=before; return {ok:false,error:'시크릿 메모를 삭제하지 못했습니다.'}; }
  state.unlocked.delete(id); state.revealed.delete(id);
  if(state.editId===id){ state.editId=null; state.view='list'; }
  return {ok:true};
}
function setPin(id,pin,confirm,hint){
  const m=findMemo(id);
  if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  if(m.pinEnabled) return {ok:false,error:'이미 PIN이 설정되어 있습니다.'};
  const p=String(pin==null?'':pin).trim();
  if(!PIN_RE.test(p)) return {ok:false,error:'PIN은 숫자 4자리로 입력해 주세요.'};
  if(confirm!=null && String(confirm).trim()!==p) return {ok:false,error:'PIN 확인이 일치하지 않습니다.'};
  const prev={pinEnabled:m.pinEnabled,pinSalt:m.pinSalt,pinHash:m.pinHash,pinHint:m.pinHint};
  const salt=makeSalt();
  m.pinEnabled=true; m.pinSalt=salt; m.pinHash=hashPin(p,salt); m.pinHint=cleanHint(hint);
  try{ persist(); }
  catch(e){ Object.assign(m,prev); return {ok:false,error:'PIN을 저장하지 못했습니다.'}; }
  state.unlocked.delete(id);
  return {ok:true};
}
function changePin(id,currentPin,newPin,newConfirm){
  const m=findMemo(id);
  if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  if(!m.pinEnabled) return {ok:false,error:'PIN이 설정되어 있지 않습니다.'};
  const cur=String(currentPin==null?'':currentPin).trim();
  if(!PIN_RE.test(cur)) return {ok:false,error:'현재 PIN 4자리를 입력해 주세요.'};
  if(!verifyPin(m,cur)) return {ok:false,error:m.pinHint?('현재 PIN이 일치하지 않습니다. · 힌트: '+m.pinHint):'현재 PIN이 일치하지 않습니다.'};
  const np=String(newPin==null?'':newPin).trim();
  if(!PIN_RE.test(np)) return {ok:false,error:'새 PIN은 숫자 4자리로 입력해 주세요.'};
  if(newConfirm!=null && String(newConfirm).trim()!==np) return {ok:false,error:'새 PIN 확인이 일치하지 않습니다.'};
  const prev={pinSalt:m.pinSalt,pinHash:m.pinHash};
  const salt=makeSalt();
  m.pinSalt=salt; m.pinHash=hashPin(np,salt);
  try{ persist(); }
  catch(e){ Object.assign(m,prev); return {ok:false,error:'PIN을 저장하지 못했습니다.'}; }
  state.unlocked.delete(id);
  return {ok:true};
}
function removePin(id,currentPin){
  const m=findMemo(id);
  if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  if(!m.pinEnabled) return {ok:false,error:'PIN이 설정되어 있지 않습니다.'};
  const cur=String(currentPin==null?'':currentPin).trim();
  if(!PIN_RE.test(cur)) return {ok:false,error:'현재 PIN 4자리를 입력해 주세요.'};
  if(!verifyPin(m,cur)) return {ok:false,error:m.pinHint?('현재 PIN이 일치하지 않습니다. · 힌트: '+m.pinHint):'현재 PIN이 일치하지 않습니다.'};
  const prev={pinEnabled:m.pinEnabled,pinSalt:m.pinSalt,pinHash:m.pinHash,pinHint:m.pinHint};
  m.pinEnabled=false; m.pinSalt=''; m.pinHash=''; m.pinHint='';
  try{ persist(); }
  catch(e){ Object.assign(m,prev); return {ok:false,error:'PIN을 제거하지 못했습니다.'}; }
  state.unlocked.delete(id);
  return {ok:true};
}
function setHint(id,hint){
  const m=findMemo(id);
  if(!m) return {ok:false,error:'메모를 찾을 수 없습니다.'};
  if(!m.pinEnabled) return {ok:false,error:'PIN을 먼저 설정해 주세요.'};
  const prev=m.pinHint;
  m.pinHint=cleanHint(hint);
  try{ persist(); }
  catch(e){ m.pinHint=prev; return {ok:false,error:'힌트를 저장하지 못했습니다.'}; }
  return {ok:true};
}

/* ------------------------------------------------------------------ *
 *  시트 HTML
 * ------------------------------------------------------------------ */
function sheetShellHtml(){
  const list=rawList();
  return '<div class="csSecretSheet" id="csSecretSheet" role="document">'+
    '<div class="csSecretHead">'+
      '<div class="csSecretHeadText">'+
        '<div class="csSecretEyebrow">나만 보는 메모</div>'+
        '<h2 class="csSecretTitle">시크릿 메모</h2>'+
        '<div class="csSecretMeta" id="csSecretMeta"></div>'+
      '</div>'+
      '<button type="button" class="csSecretBtn csSecretClose" id="csSecretCloseBtn">닫기</button>'+
    '</div>'+
    '<div class="csSecretTabs" role="tablist" aria-label="시크릿 메모 탭">'+
      '<button type="button" role="tab" class="csSecretTab" data-secret-tab="list" aria-selected="false">시크릿 메모<span class="csSecretTabCount" data-secret-count="list">'+list.length+'</span></button>'+
      '<button type="button" role="tab" class="csSecretTab" data-secret-tab="manage" aria-selected="false">메모 관리<span class="csSecretTabCount" data-secret-count="manage">'+list.length+'</span></button>'+
    '</div>'+
    '<div class="csSecretBody" id="csSecretBody"></div>'+
  '</div>';
}
function listCardHtml(m){
  const idAttr=escHtml(m.id);
  if(memoLocked(m)){
    const shown=state.revealed.has(m.id);
    /* v4.2.0: 잠긴 카드 동작 줄 — 왼쪽 [힌트 보기] ↔ 오른쪽 [PIN으로 열기] 한 줄 대칭(힌트 없으면 PIN 버튼만 오른쪽 정렬) */
    const hintBtn=m.pinHint
      ? '<button type="button" class="csSecretBtn csSecretHintBtn" data-secret-action="hint" data-id="'+idAttr+'" aria-expanded="'+(shown?'true':'false')+'">힌트 '+(shown?'숨기기':'보기')+'</button>'
      : '';
    const hintText=(m.pinHint&&shown)?'<div class="csSecretHintText" id="csSecretHintText_'+idAttr+'">'+escHtml(m.pinHint)+'</div>':'';
    return '<article class="csSecretCard locked" data-secret-id="'+idAttr+'">'+
      '<div class="csSecretCardTop"><div class="csSecretCardTitle">'+escHtml(m.title)+'</div><span class="csSecretBadge locked">🔒 잠김</span></div>'+
      '<div class="csSecretCardMeta">'+escHtml(fmtTs(m.updatedAt||m.createdAt))+'</div>'+
      '<div class="csSecretCardActions csSecretLockedRow">'+hintBtn+
        '<button type="button" class="csSecretBtn primary csSecretUnlockBtn" data-secret-action="unlock" data-id="'+idAttr+'">PIN으로 열기</button></div>'+
      hintText+
    '</article>';
  }
  const badge=m.pinEnabled?'<span class="csSecretBadge unlocked">🔓 열림</span>':'';
  const lockBtn=m.pinEnabled?'<button type="button" class="csSecretBtn xs" data-secret-action="relock" data-id="'+idAttr+'">다시 잠그기</button>':'';
  return '<article class="csSecretCard" data-secret-id="'+idAttr+'">'+
    '<div class="csSecretCardTop"><div class="csSecretCardTitle">'+escHtml(m.title)+'</div>'+badge+'</div>'+
    '<div class="csSecretCardMeta">'+escHtml(fmtTs(m.updatedAt||m.createdAt))+'</div>'+
    '<div class="csSecretContent">'+escHtml(m.content)+'</div>'+
    '<div class="csSecretCardActions"><button type="button" class="csSecretBtn xs csSecretEditBtn" data-secret-action="edit" data-id="'+idAttr+'">수정</button>'+lockBtn+'</div>'+
  '</article>';
}
function listHtml(list){
  let head='<div class="csSecretTopRow"><div class="csSecretSummary">'+
    (list.length?'총 <b>'+list.length+'</b>개의 시크릿 메모':'나만의 메모를 안전하게 보관하세요')+
    '</div><button type="button" class="csSecretBtn primary csSecretNewBtn" id="csSecretNewBtn">＋ 새 시크릿 메모</button></div>';
  let msg=state.formMsg?'<div class="csSecretFormMsg '+(state.formMsgType||'')+'">'+escHtml(state.formMsg)+'</div>':'';
  if(!list.length){
    return head+msg+'<div class="csSecretEmpty"><div class="csSecretEmptyIcon">🔒</div>'+
      '<div class="csSecretEmptyTitle">아직 시크릿 메모가 없어요</div>'+
      '<div class="csSecretEmptySub">일반 메모 탭과 완전히 분리되어 저장되고, 메모마다 4자리 PIN으로 잠글 수 있어요.</div></div>';
  }
  return head+msg+'<div class="csSecretList">'+list.map(listCardHtml).join('')+'</div>';
}
function manageCardHtml(m){
  const idAttr=escHtml(m.id);
  const pin=m.pinEnabled;
  const status=pin?'<span class="csSecretBadge locked">🔒 PIN 설정됨</span>':'<span class="csSecretBadge plain">PIN 없음</span>';
  const hintLine=pin?'<div class="csSecretManageHint"><b>힌트</b> : '+(m.pinHint?escHtml(m.pinHint):'없음')+'</div>':'';
  const btns=[];
  if(pin){
    btns.push('<button type="button" class="csSecretBtn xs" data-secret-action="changePin" data-id="'+idAttr+'">PIN 변경</button>');
    btns.push('<button type="button" class="csSecretBtn xs" data-secret-action="removePin" data-id="'+idAttr+'">PIN 제거</button>');
    btns.push('<button type="button" class="csSecretBtn xs" data-secret-action="editHint" data-id="'+idAttr+'">힌트 수정</button>');
  }else{
    btns.push('<button type="button" class="csSecretBtn xs primary" data-secret-action="setPin" data-id="'+idAttr+'">PIN 설정</button>');
  }
  btns.push('<button type="button" class="csSecretBtn xs danger csSecretDeleteBtn" data-secret-action="delete" data-id="'+idAttr+'">삭제</button>');
  return '<article class="csSecretManageCard" data-secret-id="'+idAttr+'">'+
    '<div class="csSecretCardTop"><div class="csSecretCardTitle">'+escHtml(m.title)+'</div>'+status+'</div>'+
    '<div class="csSecretCardMeta">'+escHtml(fmtTs(m.updatedAt||m.createdAt))+'</div>'+
    hintLine+
    '<div class="csSecretCardActions">'+btns.join('')+'</div>'+
  '</article>';
}
function manageHtml(list){
  const intro='<div class="csSecretManageNote">PIN 설정·변경·제거, 힌트 수정, 삭제는 여기서만 할 수 있어요. PIN을 바꾸거나 없앨 때는 현재 PIN을 먼저 확인해요.</div>';
  const msg=state.formMsg?'<div class="csSecretFormMsg '+(state.formMsgType||'')+'" id="csSecretManageMsg">'+escHtml(state.formMsg)+'</div>':'';
  if(!list.length) return intro+msg+'<div class="csSecretEmpty small"><div class="csSecretEmptyIcon">🛠</div><div class="csSecretEmptyTitle">관리할 시크릿 메모가 없어요</div></div>';
  return intro+msg+'<div class="csSecretList">'+list.map(manageCardHtml).join('')+'</div>';
}
function createFormHtml(){
  return '<div class="csSecretForm" id="csSecretForm">'+
    '<div class="csSecretFormTitle">새 시크릿 메모</div>'+
    '<label class="csSecretFieldLabel" for="csSecretTitleInput">제목 <span class="csSecretOpt">(선택)</span></label>'+
    '<input type="text" id="csSecretTitleInput" class="csSecretInput" maxlength="80" placeholder="비워 두면 내용 첫 줄로 정해져요" autocomplete="off">'+
    '<label class="csSecretFieldLabel" for="csSecretContentInput">내용</label>'+
    '<textarea id="csSecretContentInput" class="csSecretInput csSecretTextarea" rows="6" maxlength="20000" placeholder="시크릿 메모 내용을 입력하세요"></textarea>'+
    '<label class="csSecretCheckRow" for="csSecretPinToggle"><input type="checkbox" id="csSecretPinToggle"> <span>4자리 PIN으로 잠그기 <span class="csSecretOpt">(선택)</span></span></label>'+
    '<div class="csSecretPinFields hidden" id="csSecretPinWrap">'+
      '<div class="csSecretPinGrid">'+
        '<div><label class="csSecretFieldLabel" for="csSecretPinInput">PIN 4자리</label><input type="password" id="csSecretPinInput" class="csSecretInput csSecretPinInput" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••"></div>'+
        '<div><label class="csSecretFieldLabel" for="csSecretPinConfirmInput">PIN 확인</label><input type="password" id="csSecretPinConfirmInput" class="csSecretInput csSecretPinInput" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••"></div>'+
      '</div>'+
      '<label class="csSecretFieldLabel" for="csSecretHintInput">힌트 <span class="csSecretOpt">(선택 · PIN 입력 창에 보여요)</span></label>'+
      '<input type="text" id="csSecretHintInput" class="csSecretInput" maxlength="60" autocomplete="off" placeholder="기억하기 쉬운 짧은 힌트">'+
    '</div>'+
    '<div class="csSecretFormMsg '+(state.formMsgType||'')+'" id="csSecretFormMsg" role="alert">'+escHtml(state.formMsg||'')+'</div>'+
    '<div class="csSecretFormBtns"><button type="button" class="csSecretBtn" id="csSecretFormCancel">취소</button><button type="button" class="csSecretBtn primary" id="csSecretFormSave">저장</button></div>'+
  '</div>';
}
function editFormHtml(){
  const m=findMemo(state.editId);
  if(!m||memoLocked(m)) return '<div class="csSecretEmpty small"><div class="csSecretEmptyTitle">메모를 불러올 수 없어요</div><div class="csSecretEmptySub">잠긴 메모는 먼저 PIN으로 열어 주세요.</div></div>';
  return '<div class="csSecretForm" id="csSecretForm">'+
    '<div class="csSecretFormTitle">시크릿 메모 수정</div>'+
    '<label class="csSecretFieldLabel" for="csSecretTitleInput">제목</label>'+
    '<input type="text" id="csSecretTitleInput" class="csSecretInput" maxlength="80" autocomplete="off" value="'+escHtml(m.title)+'">'+
    '<label class="csSecretFieldLabel" for="csSecretContentInput">내용</label>'+
    '<textarea id="csSecretContentInput" class="csSecretInput csSecretTextarea" rows="6" maxlength="20000">'+escHtml(m.content)+'</textarea>'+
    '<div class="csSecretFormNote">'+(m.pinEnabled?'PIN·힌트는 [메모 관리] 탭에서 바꿀 수 있어요.':'PIN·힌트는 [메모 관리] 탭에서 설정할 수 있어요.')+'</div>'+
    '<div class="csSecretFormMsg '+(state.formMsgType||'')+'" id="csSecretFormMsg" role="alert">'+escHtml(state.formMsg||'')+'</div>'+
    '<div class="csSecretFormBtns"><button type="button" class="csSecretBtn" id="csSecretFormCancel">취소</button><button type="button" class="csSecretBtn primary" id="csSecretFormSave">저장</button></div>'+
  '</div>';
}

function renderSheet(resetScroll){
  const layer=byId('csSecretLayer'); if(!layer) return;
  const list=rawList().slice().sort(function(a,b){
    return ((b.updatedAt||0)-(a.updatedAt||0))||((b.createdAt||0)-(a.createdAt||0));
  });
  const lockedCount=list.filter(memoLocked).length;
  const meta=byId('csSecretMeta');
  if(meta) meta.textContent='전체 '+list.length+' · 잠김 '+lockedCount;
  const tabs=layer.querySelectorAll('.csSecretTab');
  for(let i=0;i<tabs.length;i++){
    const btn=tabs[i];
    const active=btn.getAttribute('data-secret-tab')===state.tab;
    btn.classList.toggle('active',active);
    btn.setAttribute('aria-selected',String(active));
    const c=btn.querySelector('.csSecretTabCount');
    if(c) c.textContent=String(list.length);
  }
  const body=byId('csSecretBody'); if(!body) return;
  const scroll=resetScroll?0:(body.scrollTop||0);
  if(state.tab==='manage') body.innerHTML=manageHtml(list);
  else if(state.view==='create') body.innerHTML=createFormHtml();
  else if(state.view==='edit') body.innerHTML=editFormHtml();
  else body.innerHTML=listHtml(list);
  try{ body.scrollTop=scroll; }catch(_){ }
  layer.setAttribute('data-tab',state.tab);
}

/* ------------------------------------------------------------------ *
 *  PIN·관리 입력 창 (sub-modal)
 * ------------------------------------------------------------------ */
function promptFieldHtml(id,label,extra){
  return '<div><label class="csSecretFieldLabel" for="'+id+'">'+escHtml(label)+'</label>'+
    '<input type="'+(extra&&extra.type?extra.type:'password')+'" id="'+id+'" class="csSecretInput'+(extra&&extra.pin?' csSecretPinInput':'')+'"'+
    (extra&&extra.pin?' inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••"':' autocomplete="off"'+(extra&&extra.maxlength?' maxlength="'+extra.maxlength+'"':''))+
    (extra&&extra.value!=null?' value="'+escHtml(extra.value)+'"':'')+
    (extra&&extra.placeholder?' placeholder="'+escHtml(extra.placeholder)+'"':'')+'></div>';
}
/* v4.2.0: PIN 입력 창이 열리면 4자리 입력칸에 즉시 포커스 — 클릭 이벤트 핸들러 안에서 동기 호출(Android WebView 숫자 키패드),
   혹시 첫 시도가 무시되면 requestAnimationFrame · 30ms 타이머로 한 번 더 시도한다. */
function focusFirstPromptInput(layerEl){
  const tryFocus=function(){
    try{
      const el=layerEl||byId('csSecretPromptLayer');
      if(!el) return false;
      const input=el.querySelector('input.csSecretPinInput')||el.querySelector('input');
      if(!input) return false;
      try{ input.focus({preventScroll:true}); }catch(_){ try{ input.focus(); }catch(__){ } }
      try{
        if(typeof input.setSelectionRange==='function'){
          const len=String(input.value==null?'':input.value).length;
          input.setSelectionRange(len,len);
        }
      }catch(_){ }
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
    fields=promptFieldHtml('csSecretPromptPin','PIN 4자리',{pin:true});
  }else if(p.type==='setPin'){
    title='PIN 설정'; desc='이 메모를 열 때 필요한 4자리 PIN을 정해요.'; saveLabel='설정';
    fields=promptFieldHtml('csSecretPromptPin','새 PIN 4자리',{pin:true})+
      promptFieldHtml('csSecretPromptPin2','PIN 확인',{pin:true})+
      '<div><label class="csSecretFieldLabel" for="csSecretPromptHint">힌트 <span class="csSecretOpt">(선택)</span></label>'+
      '<input type="text" id="csSecretPromptHint" class="csSecretInput" maxlength="60" autocomplete="off" placeholder="PIN 입력 창에 보여 줄 힌트" value="'+escHtml(m.pinHint||'')+'"></div>';
  }else if(p.type==='changePin'){
    title='PIN 변경'; desc='현재 PIN을 확인한 뒤 새 PIN을 정해요.'; saveLabel='변경';
    fields=promptFieldHtml('csSecretPromptPin','현재 PIN',{pin:true})+
      promptFieldHtml('csSecretPromptPin2','새 PIN 4자리',{pin:true})+
      promptFieldHtml('csSecretPromptPin3','새 PIN 확인',{pin:true});
  }else if(p.type==='removePin'){
    title='PIN 제거'; desc='현재 PIN을 입력하면 잠금이 풀리고 PIN·힌트가 지워져요.'; saveLabel='PIN 제거';
    fields=promptFieldHtml('csSecretPromptPin','현재 PIN',{pin:true});
  }else if(p.type==='editHint'){
    title='힌트 수정'; desc='PIN 입력 창에 보여 줄 힌트예요. 비워 두면 힌트가 지워져요.'; saveLabel='저장'; showMemo=false;
    fields='<div><label class="csSecretFieldLabel" for="csSecretPromptHint">힌트</label>'+
      '<input type="text" id="csSecretPromptHint" class="csSecretInput" maxlength="60" autocomplete="off" placeholder="비워 두면 힌트 삭제" value="'+escHtml(m.pinHint||'')+'"></div>';
  }else{
    return '';
  }
  const memoLine=showMemo?'<div class="csSecretPromptMemo"><span class="csSecretPromptLock">🔒</span><span>'+escHtml(m.title)+'</span></div>':'';
  const hintLine=(p.type==='unlock'||p.type==='changePin'||p.type==='removePin')&&m.pinHint
    ?'<div class="csSecretPromptHintLine" id="csSecretPromptHintLine">힌트: '+escHtml(m.pinHint)+'</div>':'';
  return '<div class="csSecretPromptCard" id="csSecretPromptCard" role="dialog" aria-modal="true" aria-label="'+escHtml(title)+'">'+
    '<div class="csSecretPromptHead"><div class="csSecretEyebrow">시크릿 메모</div><h3 class="csSecretPromptTitle" id="csSecretPromptTitle">'+escHtml(title)+'</h3></div>'+
    '<div class="csSecretPromptDesc" id="csSecretPromptDesc">'+escHtml(desc)+'</div>'+
    memoLine+fields+hintLine+
    '<div class="csSecretPromptMsg '+(p.msgType||'')+'" id="csSecretPromptMsg" role="alert">'+escHtml(p.msg||'')+'</div>'+
    '<div class="csSecretPromptBtns"><button type="button" class="csSecretBtn" id="csSecretPromptCancel">취소</button><button type="button" class="csSecretBtn primary" id="csSecretPromptSave">'+escHtml(saveLabel)+'</button></div>'+
  '</div>';
}
function setPromptMsg(msg,type){
  if(state.prompt){ state.prompt.msg=msg||''; state.prompt.msgType=type||''; }
  const el=byId('csSecretPromptMsg');
  if(el){ el.textContent=msg||''; el.className='csSecretPromptMsg '+(type||''); }
}
function closePrompt(){
  const layer=byId('csSecretPromptLayer');
  if(layer){ try{ layer.remove(); }catch(_){ } }
  state.prompt=null;
  return true;
}
function openPrompt(type,memoId){
  const m=findMemo(memoId); if(!m) return null;
  const old=byId('csSecretPromptLayer'); if(old){ try{ old.remove(); }catch(_){ } }
  state.prompt={type:type,memoId:memoId,msg:'',msgType:''};
  const layer=document.createElement('div');
  layer.id='csSecretPromptLayer'; layer.className='csSecretPromptLayer';
  layer.innerHTML=promptHtml();
  layer.addEventListener('click',function(ev){
    const t=ev.target;
    if(t===layer){ closePrompt(); return; }
    const btn=t&&t.closest?t.closest('button'):null; if(!btn) return;
    if(btn.id==='csSecretPromptCancel'){ closePrompt(); }
    else if(btn.id==='csSecretPromptSave'){ submitPrompt(); }
  });
  layer.addEventListener('keydown',function(ev){
    if(!ev) return;
    if(ev.key==='Escape'&&!ev.defaultPrevented){ ev.preventDefault(); ev.stopPropagation(); closePrompt(); return; }
    if(ev.key==='Enter'&&ev.target&&ev.target.tagName==='INPUT'&&ev.target.type!=='checkbox'){ ev.preventDefault(); submitPrompt(); }
  },true);
  layer.addEventListener('input',function(){ if(state.prompt&&state.prompt.msg) setPromptMsg('',''); });
  document.body.appendChild(layer);
  /* v4.2.0: 클릭 핸들러 안에서 동기 포커스 → Android WebView 숫자 키패드 */
  focusFirstPromptInput(layer);
  return layer;
}
function submitPrompt(){
  const p=state.prompt; if(!p) return;
  const m=findMemo(p.memoId); if(!m){ closePrompt(); renderSheet(); return; }
  const val=function(id){ const el=byId(id); return el?String(el.value==null?'':el.value).trim():''; };
  let res={ok:false,error:''};
  if(p.type==='unlock') res=unlockMemo(m.id,val('csSecretPromptPin'));
  else if(p.type==='setPin') res=setPin(m.id,val('csSecretPromptPin'),val('csSecretPromptPin2'),val('csSecretPromptHint'));
  else if(p.type==='changePin') res=changePin(m.id,val('csSecretPromptPin'),val('csSecretPromptPin2'),val('csSecretPromptPin3'));
  else if(p.type==='removePin') res=removePin(m.id,val('csSecretPromptPin'));
  else if(p.type==='editHint') res=setHint(m.id,val('csSecretPromptHint'));
  if(!res||!res.ok){ setPromptMsg((res&&res.error)||'다시 시도해 주세요.','error'); return; }
  closePrompt();
  renderSheet();
}

/* ------------------------------------------------------------------ *
 *  시트 열기 / 닫기 · 동작
 * ------------------------------------------------------------------ */
function setTab(tab){
  state.tab=tab==='manage'?'manage':'list';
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
  const el=byId('csSecretFormMsg');
  if(el){ el.textContent=state.formMsg||''; el.className='csSecretFormMsg '+(state.formMsgType||''); }
}
function submitForm(){
  const titleEl=byId('csSecretTitleInput'), contentEl=byId('csSecretContentInput');
  const data={title:titleEl?titleEl.value:'',content:contentEl?contentEl.value:''};
  let res;
  if(state.view==='edit'){
    res=updateMemo(state.editId,data);
  }else{
    const toggle=byId('csSecretPinToggle');
    const wantPin=!!(toggle&&toggle.checked);
    data.pinEnabled=wantPin;
    if(wantPin){
      const pinEl=byId('csSecretPinInput'), pin2El=byId('csSecretPinConfirmInput'), hintEl=byId('csSecretHintInput');
      data.pin=pinEl?pinEl.value:'';
      data.pinConfirm=pin2El?pin2El.value:'';
      data.pinHint=hintEl?hintEl.value:'';
    }
    res=createMemo(data);
  }
  if(!res||!res.ok){
    state.formMsg=(res&&res.error)||'저장하지 못했습니다.'; state.formMsgType='error';
    updateFormMsg(); return;
  }
  state.view='list'; state.tab='list'; state.editId=null; state.formMsg=''; state.formMsgType='';
  renderSheet(true);
}
function requestDelete(id){
  const m=findMemo(id); if(!m) return;
  const msg='시크릿 메모「'+m.title+'」를 삭제하시겠습니까?\n삭제한 시크릿 메모는 되돌릴 수 없습니다.';
  const ok=typeof window.confirm==='function'?window.confirm(msg):true;
  if(!ok) return;
  const res=deleteMemo(id);
  if(!res.ok){ state.formMsg=res.error||'삭제하지 못했습니다.'; state.formMsgType='error'; }
  else { state.formMsg=''; state.formMsgType=''; }
  renderSheet();
}
function onSheetClick(ev){
  const layer=ev.currentTarget;
  if(ev.target===layer){ closeSheet(); return; }
  const btn=ev.target&&ev.target.closest?ev.target.closest('button'):null;
  if(btn){
    if(btn.id==='csSecretCloseBtn'){ closeSheet(); return; }
    if(btn.classList.contains('csSecretTab')){ setTab(btn.getAttribute('data-secret-tab')); return; }
    if(btn.id==='csSecretNewBtn'){ openCreate(); return; }
    if(btn.id==='csSecretFormCancel'){ state.view='list'; state.editId=null; state.formMsg=''; state.formMsgType=''; renderSheet(true); return; }
    if(btn.id==='csSecretFormSave'){ submitForm(); return; }
    const act=btn.getAttribute('data-secret-action'), id=btn.getAttribute('data-id');
    if(act&&id){
      if(act==='unlock'){ openPrompt('unlock',id); return; }
      if(act==='edit'){ openEdit(id); return; }
      if(act==='relock'){ state.unlocked.delete(id); renderSheet(); return; }
      if(act==='hint'){ if(state.revealed.has(id)) state.revealed.delete(id); else state.revealed.add(id); renderSheet(); return; }
      if(act==='setPin'){ openPrompt('setPin',id); return; }
      if(act==='changePin'){ openPrompt('changePin',id); return; }
      if(act==='removePin'){ openPrompt('removePin',id); return; }
      if(act==='editHint'){ openPrompt('editHint',id); return; }
      if(act==='delete'){ requestDelete(id); return; }
    }
  }
  const card=ev.target&&ev.target.closest?ev.target.closest('.csSecretCard.locked'):null;
  if(card&&card.getAttribute('data-secret-id')){ openPrompt('unlock',card.getAttribute('data-secret-id')); return; }
}
function onSheetChange(ev){
  const t=ev.target;
  if(t&&t.id==='csSecretPinToggle'){
    const wrap=byId('csSecretPinWrap');
    if(wrap) wrap.classList.toggle('hidden',!t.checked);
  }
}
function openSheet(tab){
  try{ normalizeSecretMemos(db); }catch(_){ }
  const old=byId('csSecretLayer');
  if(old){ try{ old.remove(); }catch(_){ } }
  if(closeTimer){ clearTimeout(closeTimer); closeTimer=null; }
  const oldPrompt=byId('csSecretPromptLayer'); if(oldPrompt){ try{ oldPrompt.remove(); }catch(_){ } }
  state.open=true; state.closing=false;
  state.tab=tab==='manage'?'manage':'list';
  state.view='list'; state.editId=null; state.formMsg=''; state.formMsgType='';
  state.unlocked=new Set(); state.revealed=new Set(); state.prompt=null;
  const layer=document.createElement('div');
  layer.id='csSecretLayer'; layer.className='csSecretLayer';
  layer.setAttribute('role','dialog'); layer.setAttribute('aria-modal','true'); layer.setAttribute('aria-label','시크릿 메모');
  layer.innerHTML=sheetShellHtml();
  layer.addEventListener('click',onSheetClick);
  layer.addEventListener('change',onSheetChange);
  layer.addEventListener('keydown',function(ev){
    if(!ev||ev.key!=='Escape'||ev.defaultPrevented) return;
    if(byId('csSecretPromptLayer')) return; /* 입력 창이 먼저 닫힌다 */
    ev.preventDefault(); ev.stopPropagation(); closeSheet();
  },true);
  document.body.appendChild(layer);
  renderSheet(true);
  return layer;
}
function closeSheet(){
  const layer=byId('csSecretLayer');
  if(!layer){ state.open=false; return true; }
  /* 닫으면 열려 있던 메모는 즉시 다시 잠근다 */
  state.unlocked.clear(); state.revealed.clear();
  state.view='list'; state.editId=null; state.formMsg=''; state.formMsgType='';
  const prompt=byId('csSecretPromptLayer'); if(prompt){ try{ prompt.remove(); }catch(_){ } }
  state.prompt=null;
  if(state.closing) return true;
  state.closing=true; state.open=false;
  layer.classList.add('csSecretClosing');
  let finished=false;
  const finish=function(){
    if(finished) return; finished=true;
    if(closeTimer){ clearTimeout(closeTimer); closeTimer=null; }
    try{ if(layer.parentNode) layer.parentNode.removeChild(layer); }catch(_){ }
    state.closing=false;
  };
  try{ layer.addEventListener('animationend',finish,{once:true}); }catch(_){ }
  closeTimer=setTimeout(finish,230);
  return true;
}

/* ------------------------------------------------------------------ *
 *  메모 탭 작성 바 [시크릿 메모] 버튼 (색상 팔레트 바로 위)
 * ------------------------------------------------------------------ */
function installEntryButton(){
  const host=byId('studioStandaloneMemo'); if(!host) return false;
  const composer=host.querySelector('.standaloneMemoComposer'); if(!composer) return false;
  if(composer.querySelector('#csSecretOpenBtn')) return true;
  const row=document.createElement('div');
  row.className='csSecretEntryRow';
  row.innerHTML='<button type="button" id="csSecretOpenBtn" class="csSecretOpenBtn" aria-haspopup="dialog" aria-label="시크릿 메모 열기">시크릿 메모</button>';
  const palette=composer.querySelector('#standaloneMemoPalette');
  if(palette&&palette.parentNode===composer) composer.insertBefore(row,palette);
  else composer.insertBefore(row,composer.firstChild);
  const btn=row.querySelector('#csSecretOpenBtn');
  btn.addEventListener('click',function(ev){
    ev.preventDefault(); ev.stopPropagation();
    openSheet('list');
  });
  return true;
}

/* ------------------------------------------------------------------ *
 *  전역 패치 — normalize · emptyDB · persist
 * ------------------------------------------------------------------ */
function patchGlobals(){
  try{
    const prevNorm=window.normalize;
    if(typeof prevNorm==='function' && !prevNorm.__csSecretPatched){
      const wrappedNorm=function(d){ return normalizeSecretMemos(prevNorm.apply(this,arguments)); };
      wrappedNorm.__csSecretPatched=true;
      window.normalize=wrappedNorm;
    }
  }catch(_){ }
  try{
    const prevEmpty=window.emptyDB;
    if(typeof prevEmpty==='function' && !prevEmpty.__csSecretPatched){
      const wrappedEmpty=function(){
        const d=prevEmpty.apply(this,arguments);
        if(d&&typeof d==='object'&&!Array.isArray(d[KEY])) d[KEY]=[];
        return d;
      };
      wrappedEmpty.__csSecretPatched=true;
      window.emptyDB=wrappedEmpty;
    }
  }catch(_){ }
  try{
    const prevPersist=window.persist;
    if(typeof prevPersist==='function' && !prevPersist.__csSecretPatched){
      const wrappedPersist=function(){
        try{ normalizeSecretMemos(db); }catch(_){ }
        return prevPersist.apply(this,arguments);
      };
      wrappedPersist.__csSecretPatched=true;
      window.persist=wrappedPersist;
    }
  }catch(_){ }
}

patchGlobals();
try{ normalizeSecretMemos(db); }catch(_){ }
if(!installEntryButton()){
  try{ document.addEventListener('DOMContentLoaded',installEntryButton,{once:true}); }catch(_){ }
}

window.csSecretOpen=openSheet;
window.csSecretClose=closeSheet;
window.csSecretPromptClose=closePrompt;
window.csSecretMemos={
  version:'4.1.0',
  KEY:KEY,
  PIN_RE:PIN_RE,
  sha256Hex:sha256Hex,
  hashPin:hashPin,
  makeSalt:makeSalt,
  defaultTitle:defaultTitle,
  normalize:normalizeSecretMemos,
  list:function(){ return rawList().slice(); },
  get:findMemo,
  isLocked:function(id){ const m=findMemo(id); return m?memoLocked(m):false; },
  isUnlocked:function(id){ return state.unlocked.has(id); },
  verifyPin:verifyPin,
  unlock:unlockMemo,
  create:createMemo,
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
  state:state
};
})();
