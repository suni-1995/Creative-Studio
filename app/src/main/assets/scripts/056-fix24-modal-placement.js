
(function(){
  function fix24AdjustModalPlacement(){
    const m=document.getElementById('modal');
    const c=document.getElementById('modalCard');
    if(!m||!c||m.classList.contains('hidden'))return;

    const vv=window.visualViewport;
    const vh=Math.max(240,Math.round(vv?.height||window.innerHeight||document.documentElement.clientHeight||0));
    const cs=getComputedStyle(m);
    const pt=parseFloat(cs.paddingTop)||0;
    const pb=parseFloat(cs.paddingBottom)||0;
    const available=Math.max(220,vh-pt-pb-8);

    /* 내용 전체가 현재 화면 안에 실제로 들어오면 중앙, 조금이라도 넘치면 상단 배치. */
    const fullHeight=Math.ceil(c.scrollHeight);
    const shouldCenter=fullHeight<=available;
    m.classList.toggle('centerShort',shouldCenter);
  }

  /* 기존 이름을 그대로 교체해서 모든 새/수정/상세 창에 같은 규칙을 적용합니다. */
  window.adjustModalPlacement=fix24AdjustModalPlacement;
  try{adjustModalPlacement=fix24AdjustModalPlacement}catch(_){ }

  const card=document.getElementById('modalCard');
  if(card&&window.ResizeObserver){
    const ro=new ResizeObserver(()=>fix24AdjustModalPlacement());
    ro.observe(card);
  }
  window.visualViewport?.addEventListener('resize',()=>setTimeout(fix24AdjustModalPlacement,0));
  window.addEventListener('resize',()=>setTimeout(fix24AdjustModalPlacement,0));
})();
