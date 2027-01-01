/* ===== v4.5.1 (348 script): 블로그 글쓰기 — ① 오타·표기 점검 버튼 ② 비밀글(글 잠금 · 4자리 PIN) =====
   - ① [오타 점검]: 블로그 편집기(#blogEditorHost) 도구줄 아래에 [오타 점검] 버튼을 주입한다.
        누르면 340 오타·표기 점검 시트가 블로그 모드(openProof({mode:'blog'}))로 열린다.
        블로그는 프로젝트와 완전히 별도 범위(projectId='__blog__')를 쓴다:
          · 내 사전의 '이 블로그만' 규칙 = db.proofreaderRules 의 scope:'project', project:'__blog__'
          · 무시 목록 = db.proofreaderIgnore 의 project:'__blog__'
          · 내장 1,018쌍 · 전체 공통 규칙만 프로젝트와 공유한다(프로젝트 캐릭터·설정 이름은 블로그에서 쓰지 않음).
        [적용]·[모두 적용]·[일괄 적용]은 #blogBody 의 실제 텍스트 노드를 고치고 input·blogchange 이벤트를 보내
        블로그 편집기의 자동 저장(2분) 이 그대로 이어진다. [방금 적용 되돌리기]는 직전 #blogBody HTML 을 복원한다.
   - ② [잠금(비밀글)]: 글마다 선택적으로 4자리 PIN + 힌트를 붙인다(글 필드 lockEnabled·lockSalt·lockHash·lockHint).
        PIN 은 평문 저장하지 않는다: 무작위 16바이트 솔트(pinSalt) + SHA-256(salt + ':' + pin) = 64 hex.
        글 목록 카드: 잠긴 글은 제목·🔒 배지·'비밀글' 표시만, 본문 미리보기·썸네일은 넣지 않는다.
        읽기: 잠긴 글을 열면 PIN 잠금 해제 창(#csBlogPostPromptLayer, 힌트 보기 ↔ PIN으로 열기 대칭).
          맞는 PIN 이면 이번 세션에서만 열리고, 목록으로 나가거나 다른 화면으로 떠나면 자동으로 다시 잠긴다.
        쓰기/수정: [잠금(비밀글)] 버튼 → 설정 창(#csBlogLockLayer). 잠금 켜기·끄기·PIN 변경·힌트 수정.
          이미 잠긴 글은 현재 PIN 을 먼저 확인해야 바꾸거나 끌 수 있다.
        전체 백업(JSON/ZIP)·블로그 ZIP 백업/복원은 글 객체를 그대로/필드 복사로 보존한다(평문 PIN 없음).
   - 337 레이어 표에 #csBlogLockLayer(z-index 1250) · #csBlogPostPromptLayer(z-index 1300) 등록.
   - 아이콘은 모두 단색 외곽선 SVG. 100% 오프라인. */
(function(){
'use strict';
if(window.csBlogTools && window.csBlogTools.version) return;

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
const PIN_RE=/^[0-9]{4}$/;
const HINT_MAX=60;

/* ---------- 아이콘 (단색 외곽선 SVG) ---------- */
const ICON={
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h10M4 12h7M4 18h6"/><path d="m14 15 2.4 2.4L21 12.5"/></svg>',
  lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  unlock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/></svg>',
  x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};
function byId(id){ try{ return document.getElementById(id); }catch(_){ return null; } }
function escHtml(s){
  return String(s==null?'':s).replace(/[&<>"']/g,function(m){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];
  });
}
function cleanHint(h){ return String(h==null?'':h).replace(/\r?\n/g,' ').trim().slice(0,HINT_MAX); }
function hostEditing(){ try{ return window.csBlogHost&&typeof window.csBlogHost.editing==='function'?window.csBlogHost.editing():null; }catch(_){ return null; } }
function hostPersist(){ try{ return !!(window.csBlogHost&&typeof window.csBlogHost.persist==='function'&&window.csBlogHost.persist()); }catch(_){ return false; } }
function postTitle(x){ const t=String(x&&x.title||'').trim(); return t||'제목 없는 글'; }

/* ------------------------------------------------------------------ *
 *  ① 쓰기 화면 도구줄: [오타 점검] · [잠금(비밀글)]
 * ------------------------------------------------------------------ */
function syncLockButton(){
  const btn=byId('csBlogLockBtn'); if(!btn) return;
  const x=hostEditing();
  const on=!!(x&&x.lockEnabled);
  btn.classList.toggle('on',on);
  btn.setAttribute('aria-pressed',String(on));
  const label=btn.querySelector('#csBlogLockLabel');
  if(label) label.textContent=on?'비밀글 켜짐':'잠금(비밀글)';
  const ico=btn.querySelector('.csBlogToolIco');
  if(ico) ico.innerHTML=on?ICON.lock:ICON.unlock;
}
function injectBlogTools(){
  const host=byId('blogEditorHost'); if(!host) return false;
  if(!host.querySelector('#blogBody')) return false;
  if(host.querySelector('#csBlogToolsRow')){ syncLockButton(); return true; }
  const anchor=host.querySelector('#blogMediaCounts')||host.querySelector('#blogBody');
  if(!anchor||!anchor.parentNode) return false;
  const row=document.createElement('div');
  row.id='csBlogToolsRow'; row.className='csBlogToolsRow';
  row.innerHTML='<button type="button" id="csBlogProofBtn" class="csBlogToolBtn csBlogProofBtn" aria-haspopup="dialog"><span class="csBlogToolIco">'+ICON.check+'</span><span>오타 점검</span></button>'+
    '<button type="button" id="csBlogLockBtn" class="csBlogToolBtn csBlogLockBtn" aria-haspopup="dialog" aria-pressed="false"><span class="csBlogToolIco">'+ICON.unlock+'</span><span id="csBlogLockLabel">잠금(비밀글)</span></button>';
  anchor.parentNode.insertBefore(row,anchor);
  const proofBtn=row.querySelector('#csBlogProofBtn');
  proofBtn.addEventListener('click',function(ev){
    if(ev){ ev.preventDefault(); ev.stopPropagation(); }
    try{
      if(window.csSerialProofreader&&typeof window.csSerialProofreader.openBlog==='function'){ window.csSerialProofreader.openBlog(); }
      else alert('오타 점검을 열 수 없습니다.');
    }catch(e){ alert(e.message||'오타 점검을 열 수 없습니다.'); }
  });
  const lockBtn=row.querySelector('#csBlogLockBtn');
  lockBtn.addEventListener('click',function(ev){
    if(ev){ ev.preventDefault(); ev.stopPropagation(); }
    openLockDialog();
  });
  syncLockButton();
  return true;
}

/* ------------------------------------------------------------------ *
 *  ② 블로그 비밀글 — PIN 잠금 해제 창 (목록/읽기에서 호출)
 * ------------------------------------------------------------------ */
const promptState={ post:null, onOk:null, revealed:false, msg:'' };
let promptFocusTimer=0;
function promptHtml(){
  const x=promptState.post||{};
  const hint=x.lockHint?String(x.lockHint):'';
  const hintBtn=hint?'<button type="button" class="csBlogBtn csBlogHintBtn" id="csBlogHintBtn" aria-expanded="false">힌트 보기</button>':'<span></span>';
  return '<div class="csBlogPromptCard" role="dialog" aria-modal="true" aria-label="비밀글 잠금 해제">'+
    '<div class="csBlogPromptHead"><div><div class="csBlogEyebrow">블로그 비밀글</div><h3 class="csBlogPromptTitle">PIN 잠금 해제</h3></div>'+
    '<button type="button" class="csBlogIconBtn" id="csBlogPromptX" aria-label="닫기">'+ICON.x+'</button></div>'+
    '<div class="csBlogPromptDesc">4자리 PIN을 입력하면 이 글의 내용이 열려요.</div>'+
    '<div class="csBlogPromptPost"><span class="csBlogPromptLock">'+ICON.lock+'</span><span>'+escHtml(postTitle(x))+'</span></div>'+
    (hint?'<div class="csBlogPromptHintLine hidden" id="csBlogPromptHintLine">힌트: '+escHtml(hint)+'</div>':'')+
    '<input type="password" id="csBlogPromptPin" class="csBlogInput csBlogPinInput" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••" aria-label="PIN 4자리">'+
    '<div class="csBlogPromptMsg error" id="csBlogPromptMsg" role="alert"></div>'+
    '<div class="csBlogPromptBtns">'+hintBtn+
    '<button type="button" class="csBlogBtn primary" id="csBlogPromptOpen">PIN으로 열기</button></div>'+
  '</div>';
}
function focusPromptPin(){
  const tryIt=function(){
    const el=byId('csBlogPostPromptLayer'); if(!el) return;
    const input=el.querySelector('input.csBlogPinInput')||el.querySelector('input');
    if(!input) return;
    try{ input.focus({preventScroll:true}); }catch(_){ try{ input.focus(); }catch(__){ } }
  };
  tryIt();
  try{ if(typeof window.requestAnimationFrame==='function') window.requestAnimationFrame(tryIt); }catch(_){ }
  try{ setTimeout(tryIt,30); }catch(_){ }
}
function setPromptMsg(msg){
  promptState.msg=msg||'';
  const el=byId('csBlogPromptMsg'); if(el) el.textContent=promptState.msg;
}
function closePostPrompt(){
  const layer=byId('csBlogPostPromptLayer');
  if(promptFocusTimer){ clearTimeout(promptFocusTimer); promptFocusTimer=0; }
  if(layer){ try{ layer.remove(); }catch(_){ } }
  promptState.post=null; promptState.onOk=null; promptState.revealed=false; promptState.msg='';
  return true;
}
function submitPostPrompt(){
  const x=promptState.post; if(!x){ closePostPrompt(); return; }
  const input=byId('csBlogPromptPin');
  const pin=input?String(input.value||'').trim():'';
  if(!PIN_RE.test(pin)){ setPromptMsg('4자리 숫자 PIN을 입력해 주세요.'); return; }
  if(!x.lockSalt||hashPin(pin,x.lockSalt)!==String(x.lockHash||'').toLowerCase()){
    setPromptMsg('PIN이 일치하지 않습니다.'+(x.lockHint?' · 힌트: '+x.lockHint:''));
    return;
  }
  const cb=promptState.onOk;
  closePostPrompt();
  if(typeof cb==='function'){ try{ cb(); }catch(e){ alert(e.message||'글을 열지 못했습니다.'); } }
}
function openPostPrompt(post,onOk){
  closePostPrompt();
  if(!post) return null;
  promptState.post=post; promptState.onOk=typeof onOk==='function'?onOk:null; promptState.revealed=false; promptState.msg='';
  const layer=document.createElement('div');
  layer.id='csBlogPostPromptLayer'; layer.className='csBlogPromptLayer';
  layer.innerHTML=promptHtml();
  layer.addEventListener('click',function(ev){
    const t=ev.target;
    if(t===layer){ closePostPrompt(); return; }
    const btn=t&&t.closest?t.closest('button'):null; if(!btn) return;
    if(btn.id==='csBlogPromptX'){ closePostPrompt(); }
    else if(btn.id==='csBlogPromptOpen'){ submitPostPrompt(); }
    else if(btn.id==='csBlogHintBtn'){
      promptState.revealed=!promptState.revealed;
      const line=byId('csBlogPromptHintLine'); if(line) line.classList.toggle('hidden',!promptState.revealed);
      btn.textContent=promptState.revealed?'힌트 숨기기':'힌트 보기';
      btn.setAttribute('aria-expanded',String(promptState.revealed));
    }
  });
  layer.addEventListener('keydown',function(ev){
    if(!ev) return;
    if(ev.key==='Escape'&&!ev.defaultPrevented){ ev.preventDefault(); ev.stopPropagation(); closePostPrompt(); return; }
    if(ev.key==='Enter'&&ev.target&&ev.target.tagName==='INPUT'){ ev.preventDefault(); submitPostPrompt(); }
  },true);
  layer.addEventListener('input',function(){ if(promptState.msg) setPromptMsg(''); });
  document.body.appendChild(layer);
  focusPromptPin();
  return layer;
}

/* ------------------------------------------------------------------ *
 *  ② 블로그 글 잠금 설정 창 (쓰기/수정 화면 [잠금(비밀글)] 버튼)
 * ------------------------------------------------------------------ */
let lockFocusTimer=0;
function lockFieldsHtml(x,locked){
  const hint=locked?String(x.lockHint||''):'';
  let h='';
  if(locked){
    h+='<div class="csBlogLockNote">현재 비밀글로 잠겨 있어요. 잠금을 바꾸거나 끄려면 현재 PIN을 먼저 확인해요.</div>'+
      '<label class="csBlogFieldLabel" for="csBlogCurPin">현재 PIN 4자리</label>'+
      '<input type="password" id="csBlogCurPin" class="csBlogInput csBlogPinInput" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••">';
  }
  h+='<label class="csBlogCheckRow" for="csBlogLockOn"><input type="checkbox" id="csBlogLockOn"'+(locked?' checked':'')+'> <span>비밀글로 잠그기 <span class="csBlogOpt">(4자리 PIN)</span></span></label>'+
    '<div class="csBlogPinFields" id="csBlogPinFields">';
  if(locked){
    h+='<label class="csBlogFieldLabel" for="csBlogNewPin">새 PIN 4자리 <span class="csBlogOpt">(바꿀 때만 입력)</span></label>'+
      '<input type="password" id="csBlogNewPin" class="csBlogInput csBlogPinInput" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••">'+
      '<label class="csBlogFieldLabel" for="csBlogNewPin2">새 PIN 확인</label>'+
      '<input type="password" id="csBlogNewPin2" class="csBlogInput csBlogPinInput" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••">';
  }else{
    h+='<label class="csBlogFieldLabel" for="csBlogNewPin">PIN 4자리</label>'+
      '<input type="password" id="csBlogNewPin" class="csBlogInput csBlogPinInput" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••">'+
      '<label class="csBlogFieldLabel" for="csBlogNewPin2">PIN 확인</label>'+
      '<input type="password" id="csBlogNewPin2" class="csBlogInput csBlogPinInput" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••">';
  }
  h+='<label class="csBlogFieldLabel" for="csBlogLockHintInput">힌트 <span class="csBlogOpt">(선택 · PIN 입력 창에 보여요)</span></label>'+
    '<input type="text" id="csBlogLockHintInput" class="csBlogInput" maxlength="60" autocomplete="off" placeholder="기억하기 쉬운 짧은 힌트" value="'+escHtml(hint)+'">'+
    '</div>';
  return h;
}
function lockSheetHtml(x,locked){
  return '<div class="csBlogLockSheet" role="document">'+
    '<div class="csBlogLockHead"><div class="csBlogLockHeadText"><div class="csBlogEyebrow">블로그 비밀글</div><h2 class="csBlogLockTitle">글 잠금 설정</h2><div class="csBlogLockMeta" id="csBlogLockMeta"></div></div>'+
    '<button type="button" class="csBlogBtn csBlogLockCloseBtn" id="csBlogLockCloseBtn">닫기</button></div>'+
    '<div class="csBlogLockBody" id="csBlogLockBody">'+
      '<div class="csBlogLockPost"><span class="csBlogPromptLock">'+ICON.lock+'</span><span>'+escHtml(postTitle(x))+'</span></div>'+
      lockFieldsHtml(x,locked)+
      '<div class="csBlogFormMsg error" id="csBlogLockMsg" role="alert"></div>'+
    '</div>'+
    '<div class="csBlogLockFoot"><button type="button" class="csBlogBtn" id="csBlogLockCancel">취소</button><button type="button" class="csBlogBtn primary" id="csBlogLockSave">저장</button></div>'+
  '</div>';
}
function closeLockDialog(){
  const layer=byId('csBlogLockLayer');
  if(lockFocusTimer){ clearTimeout(lockFocusTimer); lockFocusTimer=0; }
  if(layer){ try{ layer.remove(); }catch(_){ } }
  return true;
}
function setLockMsg(msg){
  const el=byId('csBlogLockMsg'); if(el) el.textContent=msg||'';
}
function openLockDialog(){
  const x=hostEditing(); if(!x) return null;
  closeLockDialog();
  const locked=!!x.lockEnabled;
  const layer=document.createElement('div');
  layer.id='csBlogLockLayer'; layer.className='csBlogLockLayer';
  layer.setAttribute('role','dialog'); layer.setAttribute('aria-modal','true'); layer.setAttribute('aria-label','블로그 글 잠금 설정');
  layer.innerHTML=lockSheetHtml(x,locked);
  layer.addEventListener('click',function(ev){
    const t=ev.target;
    if(t===layer){ closeLockDialog(); return; }
    const btn=t&&t.closest?t.closest('button'):null; if(!btn) return;
    if(btn.id==='csBlogLockCloseBtn'||btn.id==='csBlogLockCancel'){ closeLockDialog(); }
    else if(btn.id==='csBlogLockSave'){ submitLockDialog(); }
  });
  layer.addEventListener('change',function(ev){
    const t=ev.target;
    if(t&&t.id==='csBlogLockOn'){
      const wrap=byId('csBlogPinFields'); if(wrap) wrap.classList.toggle('hidden',!t.checked);
    }
  });
  layer.addEventListener('keydown',function(ev){
    if(!ev) return;
    if(ev.key==='Escape'&&!ev.defaultPrevented){ ev.preventDefault(); ev.stopPropagation(); closeLockDialog(); }
  },true);
  document.body.appendChild(layer);
  const focus=function(){ const el=byId('csBlogLockLayer'); if(!el) return; const input=el.querySelector('input.csBlogPinInput')||el.querySelector('input'); if(input){ try{ input.focus({preventScroll:true}); }catch(_){ } } };
  focus();
  try{ if(typeof window.requestAnimationFrame==='function') window.requestAnimationFrame(focus); }catch(_){ }
  return layer;
}
function submitLockDialog(){
  const x=hostEditing(); if(!x){ setLockMsg('편집 중인 글이 없습니다.'); return; }
  const val=function(id){ const el=byId(id); return el?String(el.value==null?'':el.value).trim():''; };
  const onEl=byId('csBlogLockOn');
  const want=!!(onEl&&onEl.checked);
  const curPin=val('csBlogCurPin');
  const newPin=val('csBlogNewPin');
  const newPin2=val('csBlogNewPin2');
  const hint=cleanHint(val('csBlogLockHintInput'));
  const wasLocked=!!x.lockEnabled;
  if(wasLocked){
    if(!PIN_RE.test(curPin)) return setLockMsg('현재 PIN 4자리를 입력해 주세요.');
    if(!x.lockSalt||hashPin(curPin,x.lockSalt)!==String(x.lockHash||'').toLowerCase()){
      return setLockMsg('현재 PIN이 일치하지 않습니다.'+(x.lockHint?' · 힌트: '+x.lockHint:''));
    }
    if(!want){
      const prev={lockEnabled:x.lockEnabled,lockSalt:x.lockSalt,lockHash:x.lockHash,lockHint:x.lockHint};
      x.lockEnabled=false; x.lockSalt=''; x.lockHash=''; x.lockHint='';
      if(!hostPersist()){ Object.assign(x,prev); return setLockMsg('잠금 설정을 저장하지 못했습니다.'); }
      try{ window.csBlogHost.clearUnlocked&&window.csBlogHost.clearUnlocked(); }catch(_){ }
      closeLockDialog(); syncLockButton(); return;
    }
    if(newPin||newPin2){
      if(!PIN_RE.test(newPin)) return setLockMsg('새 PIN은 숫자 4자리로 입력해 주세요.');
      if(newPin!==newPin2) return setLockMsg('새 PIN 확인이 일치하지 않습니다.');
      const prev={lockSalt:x.lockSalt,lockHash:x.lockHash};
      const salt=makeSalt();
      x.lockSalt=salt; x.lockHash=hashPin(newPin,salt); x.lockHint=hint;
      if(!hostPersist()){ Object.assign(x,prev); return setLockMsg('잠금 설정을 저장하지 못했습니다.'); }
    }else{
      const prev=x.lockHint;
      x.lockHint=hint;
      if(!hostPersist()){ x.lockHint=prev; return setLockMsg('잠금 설정을 저장하지 못했습니다.'); }
    }
    try{ window.csBlogHost.markUnlocked&&window.csBlogHost.markUnlocked(x.id); }catch(_){ }
    closeLockDialog(); syncLockButton(); return;
  }
  /* 잠겨 있지 않은 글 */
  if(!want){
    const prev=x.lockHint||'';
    if(hint!==prev){ x.lockHint=''; if(!hostPersist()){ x.lockHint=prev; return setLockMsg('잠금 설정을 저장하지 못했습니다.'); } }
    closeLockDialog(); syncLockButton(); return;
  }
  if(!PIN_RE.test(newPin)) return setLockMsg('PIN은 숫자 4자리로 입력해 주세요.');
  if(newPin!==newPin2) return setLockMsg('PIN 확인이 일치하지 않습니다.');
  const prev={lockEnabled:x.lockEnabled,lockSalt:x.lockSalt,lockHash:x.lockHash,lockHint:x.lockHint};
  const salt=makeSalt();
  x.lockEnabled=true; x.lockSalt=salt; x.lockHash=hashPin(newPin,salt); x.lockHint=hint;
  if(!hostPersist()){ Object.assign(x,prev); return setLockMsg('잠금 설정을 저장하지 못했습니다.'); }
  try{ window.csBlogHost.markUnlocked&&window.csBlogHost.markUnlocked(x.id); }catch(_){ }
  closeLockDialog(); syncLockButton();
}

/* ------------------------------------------------------------------ *
 *  쓰기 화면 감시 → 도구줄 주입 · 편집 화면을 떠나면 열려 있던 창 정리
 * ------------------------------------------------------------------ */
function tick(){
  const inEditor=!!byId('blogEditorHost');
  if(inEditor){ injectBlogTools(); }
  else{
    if(byId('csBlogLockLayer')) closeLockDialog();
    if(byId('csBlogPostPromptLayer')) closePostPrompt();
  }
}
let scheduled=false;
function schedule(){
  if(scheduled) return; scheduled=true;
  const run=function(){ scheduled=false; try{ tick(); }catch(_){ } };
  try{ if(typeof window.requestAnimationFrame==='function') window.requestAnimationFrame(run); else setTimeout(run,0); }catch(_){ setTimeout(run,0); }
}
try{
  const root=byId('blogRoot');
  if(root){ new MutationObserver(schedule).observe(root,{childList:true,subtree:true}); }
  const host=byId('blogEditorHost');
  document.addEventListener('DOMContentLoaded',schedule,{once:true});
  /* 블로그를 열 때(첫 화면)도 곧바로 한 번 시도 */
  schedule();
}catch(_){ }
try{
  const prevNorm=window.normalize;
  if(typeof prevNorm==='function'&&!prevNorm.__csBlogLockPatched){
    const wrapped=function(d){
      const out=prevNorm.apply(this,arguments);
      try{
        if(out&&Array.isArray(out.standaloneBlogs))for(const p of out.standaloneBlogs)if(p&&p.blog&&Array.isArray(p.blog.posts))for(const x of p.blog.posts){
          const ok=!!x.lockEnabled&&typeof x.lockSalt==='string'&&x.lockSalt&&/^[0-9a-f]{64}$/i.test(String(x.lockHash||''));
          x.lockEnabled=ok;
          if(ok){ x.lockSalt=String(x.lockSalt); x.lockHash=String(x.lockHash).toLowerCase(); x.lockHint=cleanHint(x.lockHint); }
          else { x.lockSalt=''; x.lockHash=''; x.lockHint=''; }
        }
      }catch(_){ }
      return out;
    };
    wrapped.__csBlogLockPatched=true;
    window.normalize=wrapped;
  }
}catch(_){ }

window.csBlogLockClose=closeLockDialog;
window.csBlogPostPromptClose=closePostPrompt;
window.csBlogOpenLock=openLockDialog;
window.csBlogTools={
  version:'4.5.1',
  PIN_RE:PIN_RE,
  sha256Hex:sha256Hex,
  hashPin:hashPin,
  makeSalt:makeSalt,
  cleanHint:cleanHint,
  openPostPrompt:openPostPrompt,
  closePostPrompt:closePostPrompt,
  openLockDialog:openLockDialog,
  closeLockDialog:closeLockDialog,
  submitLockDialog:submitLockDialog,
  syncLockButton:syncLockButton,
  injectBlogTools:injectBlogTools,
  tick:tick,
  state:promptState,
  ICON:ICON
};
})();
