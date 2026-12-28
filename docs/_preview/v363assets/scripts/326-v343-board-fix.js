/* ===== v3.4.3 (326 script): 실기기 피드백 보강 =====
   ① 프로젝트 잠금 설정 PIN 4+4 — 325가 만든 4칸 박스(.csPinWrap) 두 개에
      소라벨 `잠금 번호` / `번호 확인` 을 붙여 8자리 한 줄이 아니라 두 그룹임을 한눈에 구분한다.
      (실제 input·4칸 동기화·검증·저장 흐름은 325/058/019/093 그대로 — 라벨 요소만 추가)
   나머지(잠금 해제 창 정돈 · 그룹/파일 카드 1줄화)는 327 CSS 가 맡는다. */
(function(){
  'use strict';
  const PIN_LABELS = { pLockPin: '잠금 번호', pLockPinConfirm: '번호 확인' };
  let labelQueued = false;

  function ensurePinLabels(){
    labelQueued = false;
    try{
      const modal = document.getElementById('modal');
      if(!modal || modal.classList.contains('hidden')) return;
      modal.querySelectorAll('.csPinWrap').forEach(wrap => {
        const input = wrap.querySelector('input');
        const id = wrap.dataset.csPinFor || (input && input.id) || '';
        const text = PIN_LABELS[id];
        if(!text) return;
        let label = wrap.querySelector(':scope > .csPinLabel');
        if(!label){
          label = document.createElement('span');
          label.className = 'csPinLabel';
          label.dataset.csPinLabel = id;
          label.setAttribute('aria-hidden', 'true');
          label.textContent = text;
          const boxes = wrap.querySelector(':scope > .csPinBoxes');
          if(boxes) wrap.insertBefore(label, boxes);
          else wrap.appendChild(label);
        }else if(label.textContent !== text){
          label.textContent = text;
        }
      });
    }catch(_){ }
  }
  function queuePinLabels(delay){
    if(labelQueued) return;
    labelQueued = true;
    setTimeout(ensurePinLabels, delay == null ? 30 : delay);
  }

  try{
    const modal = document.getElementById('modal');
    if(modal && typeof MutationObserver !== 'undefined'){
      // 325의 PIN 박스 내부 변경(칸 문자/클래스)은 무시한다.
      new MutationObserver(muts => {
        if(muts && muts.every(m => m.target && m.target.closest && m.target.closest('.csPinWrap'))) return;
        queuePinLabels(30);
      }).observe(modal, { childList: true, subtree: true });
    }
    const baseOpenModal = window.openModal;
    if(typeof baseOpenModal === 'function'){
      window.openModal = function(){
        const r = baseOpenModal.apply(this, arguments);
        queuePinLabels(30);
        setTimeout(ensurePinLabels, 140);
        return r;
      };
    }
    setInterval(() => { try{ ensurePinLabels(); }catch(_){ } }, 240);
    setTimeout(ensurePinLabels, 120);
  }catch(_){ }

  window.cs343EnsurePinLabels = ensurePinLabels;
})();
