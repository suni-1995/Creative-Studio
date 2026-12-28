/* v3.6.0: 휴게실 모든 게임 자동 저장·이어하기 공통 헬퍼
   - 저장소: localStorage `cs_lounge_save_<gameId>`
   - 저장 형식: { v:1, game, savedAt, summary, state }
   - 손상/버전 불일치 JSON은 조용히 삭제하고 null을 돌려준다(앱 먹통 0). */
(()=>{'use strict';
const PREFIX='cs_lounge_save_',VERSION=1;
const getStore=()=>{try{return window.localStorage}catch(_){return null}};
const key=id=>PREFIX+id;
function clear(id){
 try{const s=getStore();if(s&&id)s.removeItem(key(id))}catch(_){}
}
function save(id,state,summary){
 try{
  const s=getStore();if(!s||!id||state===undefined||state===null)return false;
  s.setItem(key(id),JSON.stringify({v:VERSION,game:id,savedAt:Date.now(),summary:summary||'',state}));
  return true;
 }catch(_){return false}
}
function load(id){
 try{
  const s=getStore();if(!s||!id)return null;
  const raw=s.getItem(key(id));if(raw===null||raw===undefined)return null;
  let d=null;
  try{d=JSON.parse(raw)}catch(_){clear(id);return null}
  if(!d||typeof d!=='object'||Array.isArray(d)||d.v!==VERSION||!d.state||typeof d.state!=='object'||Array.isArray(d.state)){clear(id);return null}
  return d;
 }catch(_){return null}
}
function has(id){return !!load(id)}
/* 게임 화면에 붙는 수명주기 리스너:
   - visibilitychange(hidden) / pagehide / beforeunload → onHide(일시정지) 후 snapshot 저장
   - visibilitychange(visible) → onShow
   반환값은 해제 함수. */
function attach(id,handlers){
 const h=handlers||{};
 const runSuspend=()=>{
  let can=true;try{can=typeof h.canSave==='function'?!!h.canSave():h.canSave!==false}catch(_){can=false}
  try{if(typeof h.onHide==='function')h.onHide()}catch(_){}
  if(!can)return;
  try{
   if(typeof h.snapshot==='function'){
    const r=h.snapshot();
    if(r&&r.state!==undefined&&r.state!==null)save(id,r.state,r.summary);
   }
  }catch(_){}
 };
 const onVis=()=>{
  if(document.hidden){runSuspend();return}
  try{if(typeof h.onShow==='function')h.onShow()}catch(_){}
 };
 const onPage=()=>{runSuspend()};
 document.addEventListener('visibilitychange',onVis);
 window.addEventListener('pagehide',onPage);
 window.addEventListener('beforeunload',onPage);
 return()=>{
  document.removeEventListener('visibilitychange',onVis);
  window.removeEventListener('pagehide',onPage);
  window.removeEventListener('beforeunload',onPage);
 };
}
/* 진행 중인 게임이 있을 때 보여 주는 이어하기 모달.
   문구: "진행 중인 게임이 있어요.\n계속하시겠습니까?" · 버튼: 새 게임 / 계속하기 */
function prompt(root,opts){
 const o=opts||{};
 const el=document.createElement('div');
 el.className='gr-overlay';el.id='grResumeOverlay';
 el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','이어하기');
 const summary=o.summary?'<p class="gr-summary">'+String(o.summary)+'</p>':'';
 el.innerHTML='<div class="gr-card"><div class="gr-icon" aria-hidden="true">'+(o.icon||'▸')+'</div>'+
  '<p class="gr-msg">진행 중인 게임이 있어요.\n계속하시겠습니까?</p>'+summary+
  '<div class="gr-actions"><button type="button" class="gr-btn" data-gr-new>새 게임</button><button type="button" class="gr-btn primary" data-gr-continue>계속하기</button></div></div>';
 const close=()=>{try{el.remove()}catch(_){}};
 const cont=el.querySelector('[data-gr-continue]'),fresh=el.querySelector('[data-gr-new]');
 if(cont)cont.addEventListener('click',()=>{close();if(typeof o.onContinue==='function')o.onContinue()});
 if(fresh)fresh.addEventListener('click',()=>{close();if(typeof o.onNew==='function')o.onNew()});
 root.appendChild(el);
 return {el,close};
}
window.StudioGameResume={VERSION,PREFIX,key,save,load,clear,has,attach,prompt};
})();
