/* v4.8.5 (versionCode 143) — 홈 [프로젝트] 툴바 한 줄 압축
   034 스크립트가 만든 '목록형/카드형' 두 버튼을 하나의 보기 전환 버튼(40×40px)으로 합친다.
   - 저장 키·모드 값(storyhand_project_view_mode_v1: 'list' | 'cards')과 setProjectViewMode 동작은 그대로 쓴다.
   - 버튼 아이콘은 '현재' 모드(목록형 = 목록 아이콘 · 카드형 = 2×2 격자 아이콘), aria-label/title 도 현재 모드를 알린다.
   - 클릭하면 반대 모드로 전환하고, 097 스크립트가 나중에 덮어쓴 setProjectViewMode 도 감싸서 아이콘·라벨을 항상 맞춘다. */
(function(){
  'use strict';
  var KEY='storyhand_project_view_mode_v1';
  var BTN_SEL='.fix27ProjectViewToggle [data-project-view-toggle]';
  var ICON_LIST='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.2 6h.01M4.2 12h.01M4.2 18h.01" stroke-width="2.6"/></svg>';
  var ICON_GRID='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="4" width="6.6" height="6.6" rx="1.5"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="1.5"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="1.5"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="1.5"/></svg>';

  function getMode(){
    try{ return localStorage.getItem(KEY)==='cards'?'cards':'list'; }
    catch(_){ return 'list'; }
  }
  function modeLabel(m){ return m==='cards'?'카드형':'목록형'; }

  function syncToggle(){
    var btn=document.querySelector(BTN_SEL);
    if(!btn) return false;
    var m=getMode();
    var label='보기 전환 (현재: '+modeLabel(m)+')';
    var html=m==='cards'?ICON_GRID:ICON_LIST;
    if(btn.getAttribute('data-mode')!==m){ btn.setAttribute('data-mode',m); btn.innerHTML=html; }
    if(btn.getAttribute('aria-label')!==label) btn.setAttribute('aria-label',label);
    if(btn.getAttribute('title')!==label) btn.setAttribute('title',label);
    return true;
  }

  function onToggleClick(){
    var next=getMode()==='cards'?'list':'cards';
    if(typeof window.setProjectViewMode==='function') window.setProjectViewMode(next);
    else { try{ localStorage.setItem(KEY,next); }catch(_){ } }
    syncToggle();
  }

  function ensureToggle(){
    var home=document.getElementById('projectHome');
    if(!home) return false;
    var row=home.querySelector('.fix27ProjectControls');
    if(!row) return false;
    var box=row.querySelector('.fix27ProjectViewToggle');
    if(!box){
      box=document.createElement('div');
      box.className='fix27ProjectViewToggle';
      row.appendChild(box);
    }
    var btn=box.querySelector('[data-project-view-toggle]');
    if(!btn){
      /* 034 의 카드형·목록형 두 버튼을 하나로 교체 */
      box.innerHTML='';
      btn=document.createElement('button');
      btn.type='button';
      btn.className='projectViewToggleBtn';
      btn.setAttribute('data-project-view-toggle','');
      btn.addEventListener('click',function(e){ e.preventDefault(); onToggleClick(); });
      box.appendChild(btn);
    }
    var old=box.querySelectorAll('button[data-view]');
    for(var i=0;i<old.length;i++) old[i].remove();
    syncToggle();
    return true;
  }

  function wrapSetter(){
    var prev=window.setProjectViewMode;
    if(typeof prev!=='function' || prev.__v485Wrapped) return;
    var wrapped=function(){
      var r=prev.apply(this,arguments);
      try{ syncToggle(); }catch(_){ }
      return r;
    };
    wrapped.__v485Wrapped=true;
    window.setProjectViewMode=wrapped;
  }

  function boot(){
    try{ ensureToggle(); }catch(_){ }
    try{ wrapSetter(); }catch(_){ }
  }

  window.fix27SyncProjectViewToggle=syncToggle;
  window.fix27EnsureProjectViewToggle=ensureToggle;

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot);
  else boot();
  setTimeout(boot,0); setTimeout(boot,120); setTimeout(boot,400);

  try{
    var scheduled=false;
    var schedule=function(){
      if(scheduled) return; scheduled=true;
      setTimeout(function(){ scheduled=false; try{ ensureToggle(); }catch(_){ } },0);
    };
    var home=document.getElementById('projectHome');
    if(home && window.MutationObserver){
      var mo=new MutationObserver(schedule);
      mo.observe(home,{childList:true,subtree:true});
    }
  }catch(_){ }
})();
