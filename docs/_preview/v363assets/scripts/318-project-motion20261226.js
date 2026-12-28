// ===== v3.1.0: 창작 프로젝트 전용 모션 (318) =====
// - Android 앱의 창작 프로젝트(작품·2차 창작·기존 호환 유형 advanced/general/short/fanwork) 내부 화면에만 적용한다.
// v3.1.4 핫픽스: 작업공간 메뉴 진입 '진짜' 깜박임 원인 제거 —
//   · 원인 1(1프레임 허브 깜박임): 121-studio-main-followup-script.js의 [data-hub-open] 클릭 처리가
//     studioWorkspaceDetail·studioWorkspaceActive를 setTimeout(...,0)으로 다음 태스크에 붙였고, 같은 클릭에서 119가
//     studioHubLanding을 먼저 떼어냈다. 그 결과 '허브도 상세도 아닌' 상태(히어로·개요·하위 패널이 함께 보이는)가
//     한 프레임 그려진 뒤 상세 화면으로 바뀌었고, scrollTo(0,0)도 그 다음 태스크에야 실행돼 화면이 번쩍였다.
//     → 121이 같은 클릭 안에서 동기로 전환(window.studioOpenWorkspaceSub)하고, 119도 그 함수를 먼저 부른 뒤 tab.click()을 실행한다.
//   · 원인 2(WebView 합성 레이어 번쩍임): 318이 진입 대상 패널(#project….subsec)에 pm-enter-fwd/back·pm-tab-in
//     (translateX/Y)을 걸었다. display:none → block으로 새로 보이는 큰 컨테이너에 transform 애니메이션을 걸면
//     Android WebView가 합성 레이어를 만들고(애니메이션 끝에 해제) 그 순간 한 프레임 비거나 번쩍일 수 있다.
//     → 작업공간 메뉴 진입·복귀·허브 탭·내부 탭 전환에는 컨테이너 모션을 아예 붙이지 않는다(같은 프레임에 즉시 전환).
//       프로젝트 첫 진입 개요의 pm-enter-up(translateY 4px, opacity 1)은 그대로 유지한다.
//   · 원인 3(구형 opacity:0 탭 모션 잔여): 012의 restartMotion()/animateStagger()는 318 CSS의 animation:none!important로
//     페이드는 막혀 있었지만, 클래스를 붙이고 void el.offsetWidth로 강제 리플로우까지 일으켜 스타일·레이어를 다시 만들었다.
//     → #projectView 안에서는 두 함수를 아예 호출하지 않도록 감싼다(클래스도 붙이지 않음).
//   · 유지: 항목 클릭(pm-pop/pm-saved-pulse)·모달(pm-modal/pmModalIn/Out)·그래프(pm-graph-in)·새 글(pm-msg-in)·
//     details/폴더 펼침(pmRevealIn)·prefers-reduced-motion·safeTarget·302 복귀 보호.
// v3.1.3 핫픽스: 작업공간 하위 화면(설정·캐릭터·관계도 등) 진입 깜박임 제거 —
//   · 원인: (1) 012-core-app.js의 하위 탭 클릭 onclick이 restartMotion()/animateStagger()로 붙이는 구형 클래스
//     (.motion-section-enter = motionSectionIn opacity:0, .motion-stagger = motionFadeUp opacity:0)가 화면을 비웠다가 페이드 인했고,
//     (2) 이 파일의 클릭 처리도 runWhen 45ms 폴링으로 화면이 보인 뒤에야 pm-enter-*/pm-stagger를 붙였으며,
//     (3) 한 번의 탭에 pm-enter-fwd → pm-enter-up → pm-tab-in이 연달아 덮어써 모션이 처음부터 여러 번 다시 튀었다.
//   · 수정: 진입 계열 클래스를 클릭 캡처 단계(패널이 보이기 전, 첫 페인트 전)에 한 번만 붙이고, 컨테이너 진입과 자식 stagger를 겹치지 않는다.
//     패널 표시 감지(flushShown)도 45ms 지연 없이 MutationObserver 마이크로태스크에서 바로 적용하며, 이미 진입 모션이 붙은 패널은 덮어쓰지 않는다.
//     구형 opacity:0 탭 모션은 CSS(318)에서 창작 프로젝트 안에서만 animation:none으로 무력화한다.
//     항목 클릭·모달(pm-modal/pm-pop/pm-graph-in/pm-msg-in) 모션은 그대로 유지한다.
// v3.1.2 핫픽스: 첫 진입 흔들림/번쩍임(스파크) 제거 —
//   · 진입 모션은 openProject를 부르는 바로 그 시점(armEntryMotion)부터 #studioHub의 innerHTML 교체를 감시해,
//     innerHTML이 들어오는 같은 마이크로태스크(첫 페인트 전)에 body.pm-scope와 pm-enter-up을 붙인다.
//     (v3.1.1은 openProject 프라미스가 다 풀린 뒤에 감시를 시작해, 이미 그려진 개요 위에 늦게 클래스가 붙었다.)
//   · 진입 시 #studioHub(pm-enter-up)와 내부 카드(pm-stagger)를 동시에 움직이지 않는다 — 한 번에 한 곳(컨테이너)만
//     translateY 4px 이동하고, pm-enter-up에는 opacity 변화를 넣지 않아(1 고정) 번쩍임이 없다.
// v3.1.1 핫픽스: 프로젝트 진입 깜박임 제거 —
//   · applyClass/stagger의 강제 리플로우(void el.offsetWidth)를 제거해 같은 클래스 재적용 시 애니메이션이 다시 튀지 않는다.
//   · 진입 모션은 openProject 뒤 45ms 폴링이 아니라 whenHubRendered(MutationObserver 마이크로태스크)로
//     개요(#studioHub)가 실제로 그려지는 바로 그 프레임에 붙인다(표지 이미지 비동기 로드로 innerHTML이 늦어져도 이미 그려진 화면 위에 뒤늦게 붙지 않음).
//   · CSS 318의 pmEnterUp/Fwd/Back/TabIn/pmStagger 시작 opacity를 .94~.95로 올려 설령 늦게 붙어도 어두워졌다 밝아지는 깜박임이 없다.
// - 실제 표시 중인 화면과 프로젝트 유형을 함께 확인해 body.pm-scope / #modal.pm-modal 스코프를 붙이고, 범위를 벗어나면
//   즉시 모든 전용 클래스와 타이머를 정리한다(다른 화면으로 이동해도 모션이 남지 않음).
// - CSS(styles/318-project-motion20261226.css)의 pm- 클래스만 사용하며, transform은 position:fixed 자손이 없는
//   안전한 대상(safeTarget)에만 붙인다(302 복귀 보호·safePaintTarget과 충돌 금지).
// - 304·310·119·127·012 등 기존 동작을 바꾸지 않고 이벤트/관찰만 덧붙인다. 타이머가 실패해도 화면은 그대로 표시된다.
(function(){
'use strict';
if(window.csProjectMotion) return;

const PREFIX='pm-';
const PM_CLASSES=['pm-enter-up','pm-enter-fwd','pm-enter-back','pm-tab-in','pm-stagger','pm-graph-in','pm-msg-in','pm-pop','pm-saved-pulse'];
const STAGGER_SELECTOR='.item,.projectCard,.card,.characterCard,.storyCard,.serialCard,.foreshadowCard,.studioHubGroup,.studioHubGrid button';
const ANIMATION_MS={ 'pm-enter-up':260,'pm-stagger':380,'pm-graph-in':500,'pm-msg-in':300,'pm-pop':220,'pm-saved-pulse':240 };
const CREATIVE_TYPES=['advanced','general','short','fanwork'];

let scopeActive=false;
let lastProjectId='';
let suppressUntil=0;
let paused=false;
let lastActionAt=0;
let lastGraphAt=0;
const graphSigAt=new Map();
const timers=new Map();      // element -> timeout id
const staggerSeen=new Set(); // panel key already staggered (창작 프로젝트 세션 안에서 한 번만)
let modalEl=null;
let viewEl=null;
let modalMotionPending=true; // v3.3.1: 모달이 막 열린 첫 sync에서만 pm-modal 허용(이미 열린 모달에 뒤늦게 붙여 pmModalIn 재생 금지)
let pendingShown=[];
let pendingTabs=[];
let flushTimer=0;
const dbg={notes:0,charts:0,flashes:0,tabs:0,shown:0,enters:0,lastEnter:'',errors:[]};

function now(){ return Date.now(); }
function reducedMotion(){
  try{ return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(_){ return false; }
}
function docHidden(){
  try{ return document.hidden===true || document.visibilityState==='hidden'; }catch(_){ return false; }
}
function suppressed(){ return paused || now()<suppressUntil || reducedMotion(); }
function motionAllowed(){ return scopeActive && !suppressed() && !docHidden(); }
function hasClass(el,c){ try{ return !!(el&&el.classList&&el.classList.contains(c)); }catch(_){ return false; } }
function cap(s){ s=String(s||''); return s?s[0].toUpperCase()+s.slice(1):''; }

/* 프로젝트 유형 + 현재 화면(창작 프로젝트 내부) 확인 */
function currentProject(){
  try{
    const pid=typeof currentProjectId==='string'?currentProjectId:'';
    if(!pid) return null;
    return (db.projects||[]).find(p=>p&&p.id===pid)||null;
  }catch(_){ return null; }
}
function isCreativeType(type){
  try{ if(typeof studioCreativeType==='function') return !!studioCreativeType(type); }catch(_){}
  return CREATIVE_TYPES.indexOf(type)>=0;
}
function inCreativeProject(){
  try{
    const p=currentProject();
    if(!p||!isCreativeType(p.projectType)) return false;
    const view=document.getElementById('projectView');
    const tab=document.getElementById('projects');
    if(!view||!tab) return false;
    if(view.classList.contains('hidden')||tab.classList.contains('hidden')) return false;
    // 하단 메뉴/모달 등 다른 화면 위에 떠 있는 상태(홈에서 projectView가 숨겨진 경우)는 제외한다.
    return true;
  }catch(_){ return false; }
}

const fixedCache=new WeakMap();
function isFixedElement(el){
  try{
    const inline=el.style&&el.style.position;
    if(inline==='fixed') return true;
    if(inline&&inline!=='static') return false;
    const nowMs=now(), cached=fixedCache.get(el);
    if(cached&&nowMs-cached.t<80) return cached.v;
    const v=window.getComputedStyle(el).position==='fixed';
    fixedCache.set(el,{t:nowMs,v});
    return v;
  }catch(_){ return false; }
}
function hasFixedDescendant(el){
  if(!el||!el.querySelectorAll) return false;
  try{
    const nodes=el.querySelectorAll('*');
    for(let i=0;i<nodes.length;i++) if(isFixedElement(nodes[i])) return true;
  }catch(_){}
  return false;
}
/* transform을 걸어도 되는 대상: 고정 자손이 없으면 자기 자신, 있으면 고정 자손을 품지 않은 가장 큰 하위 컨테이너(없으면 null). */
function safeTarget(el){
  if(!el||!el.querySelectorAll) return null;
  let nodes;
  try{ nodes=el.querySelectorAll('*'); }catch(_){ return el; }
  if(!nodes.length) return el;
  const bad=new Set();
  let anyFixed=false;
  for(let i=0;i<nodes.length;i++){
    if(isFixedElement(nodes[i])){
      anyFixed=true; bad.add(nodes[i]);
      let p=nodes[i].parentElement;
      while(p&&p!==el.parentElement){ bad.add(p); p=p.parentElement; }
    }
  }
  if(!anyFixed) return el;
  let best=null,bestSize=-1;
  const consider=n=>{
    if(!n||bad.has(n)) return;
    let size=0;
    try{ size=n.getElementsByTagName('*').length; }catch(_){}
    if(size>bestSize){ best=n; bestSize=size; }
  };
  for(const b of bad){
    for(const c of (b.children||[])) consider(c);
  }
  return best;
}
function isVisible(el){
  if(!el||!el.isConnected) return false;
  try{
    for(let n=el;n&&n!==document.body;n=n.parentElement){
      if(n.classList&&n.classList.contains('hidden')) return false;
      if(n.style&&n.style.display==='none') return false;
      if(n.style&&n.style.visibility==='hidden') return false;
      if(n.hasAttribute&&n.hasAttribute('hidden')) return false;
    }
  }catch(_){}
  return true;
}
/* v3.1.3: 이번 탭 전환으로 진입 모션(pm-enter-*)이 이미 예약/적용된 패널인지 확인한다.
   허브 타일 클릭([data-hub-open])이 내부적으로 subtabs 버튼의 click()을 다시 발생시켜 같은 패널에
   진입 모션이 두 번 붙거나, 패널 표시 감지(flushShown)가 pm-enter-*를 pm-tab-in으로 덮어쓰며 모션이 재시작되는 것을 막는다. */
function entryArmed(el){
  if(!el) return false;
  try{
    if(el.dataset&&el.dataset.pmMotion&&el.dataset.pmMotion.indexOf('pm-enter-')===0) return true;
    const t=safeTarget(el);
    if(t&&t.dataset&&t.dataset.pmMotion&&t.dataset.pmMotion.indexOf('pm-enter-')===0) return true;
  }catch(_){}
  return false;
}

/* ---------- 모션 클래스 적용/정리 ---------- */
function clearTimer(el){
  const id=timers.get(el);
  if(id){ try{ clearTimeout(id); }catch(_){} timers.delete(el); }
}
function clearMotionClass(el){
  if(!el||!el.classList) return;
  clearTimer(el);
  for(const c of PM_CLASSES) if(el.classList.contains(c)) el.classList.remove(c);
  try{ if(el.style&&el.style.getPropertyValue('--pm-d')) el.style.removeProperty('--pm-d'); }catch(_){}
  if(el.dataset&&('pmMotion' in el.dataset)){ try{ delete el.dataset.pmMotion; }catch(_){} }
}
function applyClass(el, cls, ms){
  if(!el||!el.classList) return false;
  clearMotionClass(el);
  // v3.1.1: void el.offsetWidth 강제 리플로우 제거 — 이미 보이는 화면에서 다시 붙어도 깜박이지 않게 한다.
  el.classList.add(cls);
  el.dataset.pmMotion=cls;
  const life=Math.max(40,Number(ms)||ANIMATION_MS[cls]||240);
  const id=setTimeout(()=>{
    try{ el.classList.remove(cls); }catch(_){}
    try{ if(el.dataset&&el.dataset.pmMotion===cls) delete el.dataset.pmMotion; }catch(_){}
    if(timers.get(el)===id) timers.delete(el);
  }, life);
  timers.set(el,id);
  return true;
}
function clearMotionClasses(){
  for(const [el,id] of [...timers]){ try{ clearTimeout(id); }catch(_){} }
  timers.clear();
  try{
    document.querySelectorAll('[data-pm-motion]').forEach(el=>clearMotionClass(el));
    document.querySelectorAll('[class*="pm-"]').forEach(el=>{
      for(const c of PM_CLASSES) if(el.classList.contains(c)) el.classList.remove(c);
      try{ if(el.style&&el.style.getPropertyValue('--pm-d')) el.style.removeProperty('--pm-d'); }catch(_){}
    });
  }catch(_){}
  pendingShown=[]; pendingTabs=[];
  if(flushTimer){ try{ clearTimeout(flushTimer); }catch(_){} flushTimer=0; }
}

/* ---------- 화면별 모션 ---------- */
function enter(el, dir){
  if(!motionAllowed()) return false;
  // v3.1.4: 작업공간 메뉴 진입/복귀에는 컨테이너 transform 모션을 쓰지 않는다(WebView 합성 레이어 번쩍임 제거).
  //   프로젝트 첫 진입(개요 #studioHub의 pm-enter-up, translateY 4px·opacity 1)만 유지한다.
  if(dir!=='up') return false;
  const target=safeTarget(el);
  if(!target) return false;
  const cls='pm-enter-up';
  const applied=applyClass(target, cls, ANIMATION_MS[cls]);
  if(applied){ dbg.enters++; dbg.lastEnter=cls; }
  return applied;
}
function stagger(panel, key){
  if(!motionAllowed()) return 0;
  if(!panel||!panel.querySelectorAll) return 0;
  const k=String(key||panel.id||panel.className||'panel')+'|'+(typeof currentProjectId==='string'?currentProjectId:'');
  if(staggerSeen.has(k)) return 0;
  staggerSeen.add(k);
  let items=[];
  try{
    items=[...panel.querySelectorAll(STAGGER_SELECTOR)]
      .filter(el=>!el.closest('#modal')&&!hasClass(el,'bulkSelected')&&isVisible(el)&&!hasFixedDescendant(el))
      .slice(0,8);
  }catch(_){ items=[]; }
  items.forEach((el,i)=>{
    const delay=Math.min(i*20,120);
    clearMotionClass(el);
    try{ el.style.setProperty('--pm-d', delay+'ms'); }catch(_){}
    el.classList.add('pm-stagger');
    el.dataset.pmMotion='pm-stagger';
    const id=setTimeout(()=>{
      try{ el.classList.remove('pm-stagger'); el.style.removeProperty('--pm-d'); }catch(_){}
      try{ if(el.dataset.pmMotion==='pm-stagger') delete el.dataset.pmMotion; }catch(_){}
      if(timers.get(el)===id) timers.delete(el);
    }, 280+delay);
    timers.set(el,id);
  });
  return items.length;
}
function enterOverview(dir){
  if(!motionAllowed()) return false;
  const hub=document.getElementById('studioHub');
  if(!hub) return false;
  // v3.1.2: 컨테이너(pm-enter-up)와 내부 카드(pm-stagger)를 겹쳐 움직이면 translateY가 두 번 더해져 첫 진입이 흔들린다.
  // 진입은 컨테이너 한 곳만 4px 차분하게 이동한다.
  // v3.1.4: 작업공간에서 돌아올 때(back)는 모션을 붙이지 않는다(허브가 같은 프레임에 즉시 표시된다).
  if(dir==='back') return false;
  return enter(hub,'up');
}
function runWhen(check, fn, timeout){
  const started=now();
  const limit=Number(timeout)||520;
  (function attempt(){
    let ok=false;
    try{ ok=!!check(); }catch(_){ ok=false; }
    if(ok){ try{ fn(); }catch(_){} return; }
    if(now()-started<limit) setTimeout(attempt, 45);
  })();
}
/* v3.1.1: 개요 콘텐츠(#studioHub)가 그려지면 fn을 바로 실행한다(이미 그려져 있으면 즉시).
   MutationObserver 콜백은 innerHTML 변경과 같은 태스크의 마이크로태스크에서 실행되어 첫 페인트 전에 클래스가 붙는다.
   시간 초과(기본 900ms) 안에 그려지지 않으면 관찰만 정리하고 모션은 생략한다(이미 그려진 화면 위에 뒤늦게 붙여 깜박이지 않는다). */
function whenHubRendered(fn, timeout){
  const hub=document.getElementById('studioHub');
  if(!hub||typeof fn!=='function') return false;
  const ready=function(){ try{ return !!(hub.children&&hub.children.length>0&&document.getElementById('studioHubTabs')); }catch(_){ return false; } };
  if(ready()){ try{ fn(); }catch(_){} return true; }
  let done=false, obs=null, timer=0;
  const stop=function(){ if(obs){ try{ obs.disconnect(); }catch(_){} obs=null; } if(timer){ try{ clearTimeout(timer); }catch(_){} timer=0; } };
  const finish=function(){ if(done) return; done=true; stop(); try{ fn(); }catch(_){} };
  try{
    if(window.MutationObserver){
      obs=new MutationObserver(function(){ if(ready()) finish(); });
      obs.observe(hub,{childList:true,subtree:true});
    }
  }catch(_){ obs=null; }
  if(obs) timer=setTimeout(function(){ timer=0; if(!done){ done=true; stop(); } }, Math.max(120,Number(timeout)||900));
  return false;
}
/* v3.1.2: 프로젝트 진입 모션을 openProject 호출 시점부터 준비한다.
   openProject 안에서 119의 renderHub()가 #studioHub의 innerHTML을 교체하는 순간이 이번 진입의 '첫 렌더'다.
   이 MutationObserver는 그 교체와 같은 태스크의 마이크로태스크(첫 페인트 전)에서 body.pm-scope를 켜고 pm-enter-up을 붙인다.
   (개요가 이미 이전 내용으로 차 있어도 교체되는 innerHTML을 기준으로 잡으므로 첫 진입·재진입 모두 같은 타이밍·같은 모션.) */
let entryWatch=null;
function stopEntryWatch(){
  if(!entryWatch) return;
  try{ entryWatch.obs.disconnect(); }catch(_){}
  if(entryWatch.timer){ try{ clearTimeout(entryWatch.timer); }catch(_){} }
  entryWatch=null;
}
function armEntryMotion(timeout){
  stopEntryWatch();
  const view=document.getElementById('projectView');
  if(!view||!window.MutationObserver) return false;
  const hubReady=function(){
    try{ const h=document.getElementById('studioHub'); return !!(h&&h.children&&h.children.length>0&&document.getElementById('studioHubTabs')); }catch(_){ return false; }
  };
  const finish=function(){
    if(!entryWatch) return;
    stopEntryWatch();
    try{ syncScope(); }catch(_){}
    if(inCreativeProject()) enterOverview('up');
  };
  let obs=null;
  try{
    obs=new MutationObserver(function(muts){
      if(!entryWatch) return;
      for(const m of muts){
        if(m.type!=='childList') continue;
        if(m.target&&m.target.id==='studioHub'&&hubReady()){ finish(); return; }
      }
    });
    obs.observe(view,{childList:true,subtree:true});
  }catch(_){ return false; }
  const timer=setTimeout(function(){ if(entryWatch&&entryWatch.obs===obs) stopEntryWatch(); }, Math.max(120,Number(timeout)||900));
  entryWatch={obs,timer};
  return true;
}

/* ---------- 스코프(창작 프로젝트 내부) 동기화 ---------- */
function setScopeClasses(active){
  const body=document.body;
  if(!body) return;
  if(active){
    if(!body.classList.contains('pm-scope')) body.classList.add('pm-scope');
    if(viewEl&&!viewEl.classList.contains('pm-host')) viewEl.classList.add('pm-host');
  }else{
    body.classList.remove('pm-scope','pm-host');
    if(viewEl) viewEl.classList.remove('pm-host');
  }
}
function syncScope(){
  try{
    viewEl=viewEl||document.getElementById('projectView');
    modalEl=modalEl||document.getElementById('modal');
    const active=inCreativeProject();
    const was=scopeActive;
    const pid=active&&typeof currentProjectId==='string'?currentProjectId:'';
    if(pid&&pid!==lastProjectId){ lastProjectId=pid; staggerSeen.clear(); }
    if(active!==was){
      scopeActive=active;
      setScopeClasses(active);
      if(!active){
        // 다른 화면으로 이동: 창작 프로젝트 전용 모션 상태(모달 표시 포함)를 반드시 해제한다.
        clearMotionClasses();
        if(modalEl) modalEl.classList.remove('pm-modal');
        lastProjectId=''; staggerSeen.clear();
      }
    }else{
      scopeActive=active;
      if(active) setScopeClasses(true);
    }
    syncModal();
    return active;
  }catch(_){ return false; }
}

/* ---------- 공용 모달: 창작 프로젝트에서 연 모달만 #modal.pm-modal ----------
   v3.3.1: 파일 선택기 등에서 돌아와 복귀 억제(suppressUntil 1.5초)가 풀린 뒤, 이미 열려 있던 모달에
   pm-modal이 뒤늦게 붙으면서 pmModalIn/pmBackdropIn 애니메이션이 한 번 더 재생돼 창이 깜박이던 문제 수정.
   → 모달이 hidden에서 보이는 그 첫 순간에만(억제 중이 아니면) pm-modal을 붙이고,
     억제 중 열린 모달은 억제가 풀려도 나중에 붙이지 않는다. */
function syncModal(){
  if(!modalEl) modalEl=document.getElementById('modal');
  if(!modalEl) return;
  const visible=!modalEl.classList.contains('hidden');
  if(!visible){
    if(modalEl.classList.contains('pm-modal')) modalEl.classList.remove('pm-modal');
    modalMotionPending=true;
    return;
  }
  if(!scopeActive){
    if(modalEl.classList.contains('pm-modal')) modalEl.classList.remove('pm-modal');
    modalMotionPending=false;
    return;
  }
  if(!modalMotionPending) return;
  modalMotionPending=false;
  if(suppressed()) return;
  if(!modalEl.classList.contains('pm-modal')) modalEl.classList.add('pm-modal');
}

/* ---------- 내부 탭/패널 표시 감지 ---------- */
function isPanelLike(el){
  if(!el||el.nodeType!==1) return false;
  if(hasClass(el,'subsec')) return true;
  if(el.id&&/^project[A-Z]/.test(el.id)) return true;
  if(el.id==='studioHub'||hasClass(el,'prPanel')) return true;
  if(el.id==='svPanel'||el.id==='sfNotesPanel'||el.id==='personRelationVizPanel') return true;
  return false;
}
function isTabLike(el){
  if(!el||el.nodeType!==1) return false;
  if(el.getAttribute&&el.getAttribute('role')==='tab') return true;
  const cls=String(el.className||'');
  return /(^|\s)(prModeTab|svModeTab|sfModeTab|settingsTab|settingsTabBar|settingsCategoryBar|subtabs|tabBtn|Tab)(\s|$)/.test(cls)||/Tab$/.test(cls);
}
function queueShown(el){ if(pendingShown.indexOf(el)<0) pendingShown.push(el); }
function queueActiveTab(el){ if(pendingTabs.indexOf(el)<0) pendingTabs.push(el); }
function flushShown(){
  flushTimer=0;
  pendingShown=[]; pendingTabs=[];
  // v3.1.4: 패널이 hidden에서 보이거나 탭이 활성될 때도 컨테이너 모션(pm-tab-in 등)을 붙이지 않는다.
  //   작업공간 메뉴 진입·탭 전환은 같은 프레임에서 표시만 바꾸고, transform/opacity 애니메이션으로 합성 레이어를 새로 만들지 않는다.
}
/* v3.1.3: 45ms setTimeout 지연 제거 — MutationObserver 콜백(마이크로태스크) 안에서 다른 변경을 모두 처리한 뒤
   바로 호출해, 패널이 표시되는 첫 프레임 전에 모션 클래스가 이미 붙어 있게 한다. */
function scheduleFlush(){
  if(flushTimer) return;
  flushTimer=1;
  try{ flushShown(); }catch(_){ flushTimer=0; }
}
function noteMutation(m){
  if(!m||m.type!=='attributes') return;
  const el=m.target;
  if(!el||el.nodeType!==1) return;
  if(m.attributeName==='class'){
    const oldVal=' '+(m.oldValue||'')+' ';
    const hadHidden=oldVal.indexOf(' hidden ')>=0;
    const hasHidden=hasClass(el,'hidden');
    if(hadHidden&&!hasHidden&&isPanelLike(el)){ queueShown(el); return; }
    if(!hadHidden&&hasHidden&&isPanelLike(el)){
      // 숨겨진 패널에 남은 모션 클래스 정리(숨김 화면에서 모션 실행 금지)
      clearMotionClass(el);
      return;
    }
    const hadActive=/(^|\s)active(\s|$)/.test(String(m.oldValue||''));
    const hasActive=hasClass(el,'active');
    if(!hadActive&&hasActive&&isTabLike(el)&&el.closest&&el.closest('#projectView')){ queueActiveTab(el); }
    return;
  }
  if(m.attributeName==='style'&&el.style&&el.style.display!=='none'){
    const oldStyle=String(m.oldValue||'');
    if(/display\s*:\s*none/i.test(oldStyle)&&isPanelLike(el)){ queueShown(el); }
  }
}

/* ---------- 새로 그려진 그래프 · 새 글 감지 ---------- */
function flashGraph(nodes){
  if(!motionAllowed()) return 0;
  let count=0;
  for(const node of nodes){
    if(!node||!node.closest) continue;
    if(node.closest('.characterStatEditor')) continue; // 수치 편집 미리보기에서는 재생하지 않는다
    let host=node.closest('.characterStatCard,.prGraphCard,.prPanel')||node.parentElement;
    if(!host) continue;
    if(host.closest&&host.closest('.characterStatEditor')) continue;
    // 같은 모양의 그래프를 짧은 시간에 다시 그릴 때는 재생하지 않는다(반복 렌더링 금지). 분기/인물이 바뀌면 모양이 달라져 한 번 재생된다.
    let sig='';
    try{
      const area=node.querySelector?node.querySelector('.characterStatArea'):null;
      const center=node.getAttribute&&node.getAttribute('data-pr-graph-center');
      sig=(center?'pr:'+center+'|':'stat:')+(area?String(area.getAttribute('points')||''):String(node.querySelectorAll?node.querySelectorAll('*').length:'')+'|'+(node.getAttribute?node.getAttribute('aria-label')||'':''));
    }catch(_){ sig=''; }
    if(sig&&now()-(graphSigAt.get(sig)||0)<300) continue;
    const target=hasFixedDescendant(host)?node:host;
    if(applyClass(target,'pm-graph-in',ANIMATION_MS['pm-graph-in'])){ count++; dbg.flashes++; if(sig) graphSigAt.set(sig,now()); }
  }
  if(count) lastGraphAt=now();
  return count;
}
function noteAddedNode(node, hadPrevSibling){
  if(!node||node.nodeType!==1) return;
  dbg.notes++;
  // 빠른 거르기: 관심 있는 노드가 하나도 없으면 바로 끝낸다(큰 목록 렌더링 때 비용 최소화).
  try{
    if(node.matches&&!node.matches('.characterStatChart,.prGraphSvg,.chatMessage,.snsPost')&&!(node.querySelector&&node.querySelector('.characterStatChart,.prGraphSvg,.chatMessage,.snsPost'))) return;
  }catch(_){ return; }
  let charts=[];
  try{
    if(node.matches&&node.matches('.characterStatChart')) charts.push(node);
    if(node.querySelectorAll) charts=charts.concat([...node.querySelectorAll('.characterStatChart')]);
  }catch(err){ dbg.errors.push(String(err&&err.message||err)); }
  if(charts.length){ dbg.charts+=charts.length; flashGraph(charts); }
  let graphs=[];
  try{
    if(node.matches&&node.matches('.prGraphSvg')) graphs.push(node);
    if(node.querySelectorAll) graphs=graphs.concat([...node.querySelectorAll('.prGraphSvg')]);
  }catch(_){}
  if(graphs.length) flashGraph(graphs);
  if(!hadPrevSibling) return;
  if(now()-lastActionAt>900) return;
  // 썰·채팅소설: 방금 추가된 글/대사에만 짧은 등장(기존 메시지 전체 반복 금지)
  let msgs=[];
  try{
    if(node.matches&&node.matches('.chatMessage,.snsPost')) msgs.push(node);
    if(node.querySelectorAll&&!msgs.length) msgs=msgs.concat([...node.querySelectorAll('.chatMessage,.snsPost')].slice(0,1));
  }catch(_){}
  if(msgs.length===1){
    const msg=msgs[0];
    if(!msg.closest('.snsChatCapturePreview,#modal')) applyClass(msg,'pm-msg-in',ANIMATION_MS['pm-msg-in']);
  }
}

/* ---------- 관찰자 · 이벤트 ---------- */
function setupObservers(){
  try{
    viewEl=document.getElementById('projectView');
    modalEl=document.getElementById('modal');
    if(window.MutationObserver&&viewEl){
      const viewObs=new MutationObserver(muts=>{
        if(suppressed()||!scopeActive) return;
        for(const m of muts){
          if(m.type==='attributes') noteMutation(m);
        }
        // v3.1.3: 이번 배치의 변경(패널 표시·탭 활성 등)을 모두 큐에 넣은 뒤 한 번에, 마이크로태스크 안에서 바로 적용한다.
        if(pendingShown.length||pendingTabs.length) scheduleFlush();
      });
      viewObs.observe(viewEl,{subtree:true,attributes:true,attributeFilter:['class','style'],attributeOldValue:true});
    }
    if(window.MutationObserver&&modalEl){
      new MutationObserver(()=>{ try{ syncModal(); }catch(_){} }).observe(modalEl,{attributes:true,attributeFilter:['class']});
    }
    if(window.MutationObserver&&viewEl){
      new MutationObserver(muts=>{
        if(suppressed()||docHidden()) return;
        if(!scopeActive) return;
        for(const m of muts){
          if(m.type!=='childList') continue;
          const hadPrev=!!m.previousSibling;
          for(const node of (m.addedNodes||[])) noteAddedNode(node, hadPrev);
        }
      }).observe(viewEl,{childList:true,subtree:true});
    }
    const card=document.getElementById('modalCard');
    if(window.MutationObserver&&card){
      new MutationObserver(muts=>{
        if(suppressed()||docHidden()) return;
        if(!scopeActive) return;
        for(const m of muts){
          if(m.type!=='childList') continue;
          for(const node of (m.addedNodes||[])) noteAddedNode(node, false);
        }
      }).observe(card,{childList:true,subtree:true});
    }
  }catch(_){}
}

function capText(t){ return cap(t); }
document.addEventListener('click', function(e){
  const t=e.target&&e.target.closest?e.target:null;
  if(!t) return;
  const inProject=!!(t.closest&&t.closest('#projectView'));
  const inModal=!!(t.closest&&t.closest('#modal'));
  if(!inProject&&!inModal) return;
  lastActionAt=now();
  if(!scopeActive||suppressed()) return;
  // 즐겨찾기 별 상태 변경은 아주 짧게 톡
  const fav=t.closest('[class*="favorite"],[class*="Favorite"],[data-fav],[data-favorite],[data-fav-toggle]');
  if(fav&&inProject){ const btn=fav.closest('button,[role="button"]')||fav; applyClass(btn,'pm-pop',ANIMATION_MS['pm-pop']); }
  if(t.closest('#studioWorkspaceBack')){
    // v3.1.4: 작업공간 복귀도 컨테이너 transform 모션 없이 같은 프레임에서 즉시 전환한다(레이어 승격/해제 번쩍임 제거).
    return;
  }
  if(t.closest('#studioHub [data-hub]')){
    // v3.1.4: 허브 탭(개요 ↔ 작업 공간) 전환에도 컨테이너 모션을 붙이지 않는다.
    return;
  }
  if(t.closest('[data-hub-open]')){
    // v3.1.4: 허브 타일 → 작업공간 하위 화면 진입은 모션 없이 한 프레임에 딱 전환한다.
    //   (v3.1.3까지 붙이던 pm-enter-fwd(translateX 6px)는 display:none→block으로 새로 보이는 큰 패널에
    //    transform 애니메이션을 걸어 Android WebView에서 합성 레이어 생성/해제 순간 번쩍임을 만들었다.)
    return;
  }
  if(t.closest('#projectView .subtabs button[data-subtab]')){
    // v3.1.4: 하위 탭 버튼 클릭(허브 타일의 tab.click() 포함)에도 컨테이너 진입 모션을 붙이지 않는다.
    return;
  }
  const primaryInModal=t.closest('#modal.pm-modal button.primary');
  if(primaryInModal){
    const card=document.getElementById('modalCard');
    if(card) applyClass(card,'pm-saved-pulse',ANIMATION_MS['pm-saved-pulse']);
  }
}, true);
document.addEventListener('keydown', function(e){
  if(e&&(e.key==='Enter'||e.keyCode===13||e.key===' ')){
    try{ if(e.target&&e.target.closest&&e.target.closest('#projectView')) lastActionAt=now(); }catch(_){}
  }
}, true);

/* 프로젝트 진입(openProject)을 감싸 개요 콘텐츠에 짧은 페이드+이동을 준다.
   v3.1.1: 45ms 폴링(runWhen) 대신 whenHubRendered로, 개요가 그려지는 바로 그 마이크로태스크(첫 페인트 전)에 클래스를 붙인다.
   표지 이미지를 IndexedDB에서 불러오느라 innerHTML이 늦어져도, 이미 보이던 화면 위에 뒤늦게 클래스가 붙어 깜박이지 않는다. */
(function(){
  const orig=window.openProject;
  if(typeof orig!=='function') return;
  window.openProject=function(){
    // v3.1.2: 프라미스가 풀리기 전에 감시를 걸어 둔다 — renderHub()의 innerHTML 교체 마이크로태스크에서 바로 모션을 붙인다.
    try{ armEntryMotion(900); }catch(_){}
    const result=orig.apply(this,arguments);
    try{
      Promise.resolve(result).then(()=>{
        syncScope();
      }).catch(()=>{});
    }catch(_){}
    return result;
  };
})();

/* 채팅소설 캡처: 최종 상태의 정상 화면을 담을 수 있도록 캡처 동안 신규 모션을 잠시 멈춘다. */
(function(){
  const orig=window.captureSnsChatNovel;
  if(typeof orig!=='function') return;
  window.captureSnsChatNovel=function(){
    pause();
    let result;
    try{ result=orig.apply(this,arguments); }
    catch(err){ resume(); throw err; }
    return Promise.resolve(result).then(v=>{ resume(); return v; },err=>{ resume(); throw err; });
  };
})();

/* 화면 전환(하단 메뉴·프로젝트 닫기) 직후 스코프를 바로 갱신해 다른 화면에 전용 클래스가 남지 않게 한다. */
(function(){
  const origSwitch=window.studioSwitchPage;
  if(typeof origSwitch==='function'){
    window.studioSwitchPage=function(){ const r=origSwitch.apply(this,arguments); try{ syncScope(); }catch(_){} return r; };
  }
  const origClose=window.closeProject;
  if(typeof origClose==='function'){
    window.closeProject=function(){ const r=origClose.apply(this,arguments); try{ syncScope(); }catch(_){} return r; };
  }
})();

/* 앱 백그라운드 이동: 실행 중인 신규 모션을 정리한다. 복귀 직후에는 302 복구/재렌더링이 일어나므로 잠시 모션을 억제한다. */
try{
  document.addEventListener('visibilitychange',function(){
    if(docHidden()){ clearMotionClasses(); }
    else { suppressFor(1200); syncScope(); }
  });
  window.addEventListener('pageshow',function(){ suppressFor(1200); });
  window.addEventListener('focus',function(){ suppressFor(600); });
}catch(_){}
try{
  const prevRecover=window.studioRecoverVisibleScreen;
  if(typeof prevRecover==='function'){
    window.studioRecoverVisibleScreen=function(){ suppressFor(1500); return prevRecover.apply(this,arguments); };
  }
  const prevRepair=window.studioResumeRepair;
  if(typeof prevRepair==='function'){
    window.studioResumeRepair=function(){ suppressFor(1500); try{ return prevRepair.apply(this,arguments); } finally { clearMotionClasses(); } };
  }
}catch(_){}

function suppressFor(ms){ suppressUntil=Math.max(suppressUntil, now()+(Number(ms)||0)); }
function pause(){ paused=true; try{ document.body&&document.body.classList.add('pm-paused'); }catch(_){} clearMotionClasses(); }
function resume(){ paused=false; try{ document.body&&document.body.classList.remove('pm-paused'); }catch(_){} }

/* v3.1.4: 012-core-app.js의 구형 탭 모션(restartMotion → .motion-section-enter, animateStagger → .motion-stagger)을
   프로젝트 화면(#projectView) 안에서는 아예 호출하지 않는다.
   - restartMotion(012:38)은 .motion-section-enter(index.html의 motionSectionIn, from opacity:0)를 붙이며 void el.offsetWidth로
     강제 리플로우까지 일으켰다. 318 CSS의 animation:none!important로 페이드는 막았지만, 클래스 교체와 강제 리플로우가
     그대로 남아 하위 화면(.subsec)을 보여 줄 때마다 스타일·레이어를 다시 만들었다.
   - animateStagger(012:39)도 30ms 뒤에 .item.motion-stagger(from opacity:0 motionFadeUp)를 붙여 같은 일을 반복했다.
   이제 #projectView 안의 대상이면 두 함수 모두 클래스를 붙이지 않고 바로 돌아간다(318 자체 모션은 유지). */
(function(){
  const legacyRestart=window.restartMotion;
  if(typeof legacyRestart==='function'){
    window.restartMotion=function(el){
      try{ if(el&&el.closest&&el.closest('#projectView')) return; }catch(_){}
      return legacyRestart.apply(this,arguments);
    };
  }
  const legacyStagger=window.animateStagger;
  if(typeof legacyStagger==='function'){
    window.animateStagger=function(root){
      try{ if(root&&root.nodeType===1&&root.closest&&root.closest('#projectView')) return; }catch(_){}
      return legacyStagger.apply(this,arguments);
    };
  }
})();

function boot(){
  try{
    viewEl=document.getElementById('projectView');
    modalEl=document.getElementById('modal');
    setupObservers();
    syncScope();
    setInterval(syncScope, 300);
  }catch(_){}
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot,{once:true}); else boot();

window.csProjectMotion={
  PREFIX, PM_CLASSES, STAGGER_SELECTOR, CREATIVE_TYPES,
  isActive: inCreativeProject,
  currentProject,
  syncScope,
  hasFixedDescendant,
  safeTarget,
  enter, stagger, enterOverview, applyClass, clearMotionClass, clearMotionClasses,
  whenHubRendered,
  armEntryMotion,
  flashGraph,
  syncModal,
  pause, resume, suppressFor,
  isPaused: ()=>paused,
  isSuppressed: suppressed,
  _state: function(){
    return {
      active: scopeActive,
      paused: paused,
      suppressed: suppressed(),
      suppressUntil: suppressUntil,
      modalPending: modalMotionPending,
      modal: !!(modalEl&&modalEl.classList.contains('pm-modal')),
      bodyScope: !!(document.body&&document.body.classList.contains('pm-scope')),
      staggerKeys: [...staggerSeen],
      running: timers.size,
      dbg: {notes:dbg.notes,charts:dbg.charts,flashes:dbg.flashes,enters:dbg.enters,lastEnter:dbg.lastEnter,errors:dbg.errors.slice(0,3)}
    };
  },
  _resetStagger: function(){ staggerSeen.clear(); lastGraphAt=0; graphSigAt.clear(); },
  _noteAction: function(){ lastActionAt=now(); }
};
})();
