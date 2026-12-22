
(function(){
  /* 1) 창작물 자동저장 완전 제외
     - 글/이미지 창작물은 정상 저장 버튼으로만 저장
     - 과거 테스트 중 남은 창작물 전용 초안도 정리 */
  const LS_PREFIXES=['storyhand_creativework_draft_v1:'];
  function isCreativeWorkEditor(){
    const card=document.getElementById('modalCard');
    return !!(card&&(card.querySelector('#cwTitle')||card.querySelector('#cwImageTitle')));
  }
  function clearCreativeWorkDrafts(){
    try{
      for(let i=localStorage.length-1;i>=0;i--){
        const k=localStorage.key(i)||'';
        if(LS_PREFIXES.some(p=>k.startsWith(p)))localStorage.removeItem(k);
      }
    }catch(_){ }
    try{
      if(db&&Object.prototype.hasOwnProperty.call(db,'creativeWorkDrafts')){
        db.creativeWorkDrafts={};
        if(typeof persist==='function')persist();
      }
    }catch(_){ }
    document.querySelectorAll('#fix27CwDraftRecovery,#fix27Cw9DraftRecovery').forEach(x=>x.remove());
    const card=document.getElementById('modalCard');
    if(card&&(card.querySelector('#cwTitle')||card.querySelector('#cwImageTitle'))){
      card.querySelectorAll('.fix26GlobalDraftStatus,.fix26DraftStatus').forEach(x=>x.remove());
      delete card.dataset.fix27PersistentDraftType;
      delete card.dataset.fix27PersistentDraftId;
    }
  }
  window.fix27ClearCreativeWorkDrafts=clearCreativeWorkDrafts;

  /* 이전 래퍼가 편집창을 연 뒤 초안 설치를 시도하므로 마지막 래퍼에서 정리 */
  for(const name of ['openCreativeWorkText','openCreativeWorkImage']){
    const old=window[name];
    if(typeof old!=='function')continue;
    window[name]=function(){
      clearCreativeWorkDrafts();
      const out=old.apply(this,arguments);
      Promise.resolve(out).finally(()=>{
        setTimeout(clearCreativeWorkDrafts,0);
        setTimeout(clearCreativeWorkDrafts,250);
        setTimeout(clearCreativeWorkDrafts,800);
      });
      return out;
    };
  }

  /* 기존에 설치된 input/change/pagehide 자동저장 리스너가 실행된 뒤 곧바로 제거.
     다른 카테고리 자동저장에는 손대지 않습니다. */
  const cleanupAfterCreativeEdit=()=>{
    if(!isCreativeWorkEditor())return;
    setTimeout(clearCreativeWorkDrafts,0);
    setTimeout(clearCreativeWorkDrafts,60);
  };
  document.addEventListener('input',cleanupAfterCreativeEdit,false);
  document.addEventListener('change',cleanupAfterCreativeEdit,false);
  document.addEventListener('click',e=>{
    if(!isCreativeWorkEditor())return;
    if(e.target.closest('#modalCard'))cleanupAfterCreativeEdit();
  },false);
  document.addEventListener('visibilitychange',()=>{if(isCreativeWorkEditor())clearCreativeWorkDrafts()});
  window.addEventListener('pagehide',()=>{if(isCreativeWorkEditor())clearCreativeWorkDrafts()});

  /* 혹시 이전 복구 레이어가 늦게 생성돼도 창작물용만 제거 */
  new MutationObserver(()=>{
    if(!isCreativeWorkEditor())return;
    document.querySelectorAll('#fix27CwDraftRecovery,#fix27Cw9DraftRecovery').forEach(x=>x.remove());
    document.querySelectorAll('#modalCard .fix26GlobalDraftStatus,#modalCard .fix26DraftStatus').forEach(x=>x.remove());
  }).observe(document.body,{childList:true,subtree:true});

  clearCreativeWorkDrafts();
})();
