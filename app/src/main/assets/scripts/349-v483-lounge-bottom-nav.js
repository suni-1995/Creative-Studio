/* v4.8.3 (349 script): 휴게실 목록 화면에서만 하단 메뉴 표시 — 게임 진행 중에는 전체 화면 유지
   - 150 스타일이 body.studioBreakroomActive 일 때 #studioBottomNav 를 숨기므로,
     '목록 화면(.brCards 가 있고 .brGame 이 없는 상태)'에만 body.studioBreakroomList 를 붙여
     351 스타일이 하단 메뉴를 도구함과 똑같이 보여 주게 한다.
   - 게임 화면(.brGame — 내장 5종 + 외부 등록 4종 모두 같은 래퍼)에서는 클래스를 빼서
     기존처럼 하단 메뉴가 숨겨진 전체 화면을 유지한다(게임 로직·점수·오디오·이어하기 무변경).
   - 목록 화면에서는 '더보기' 탭을 활성으로 맞춘다(휴게실은 더보기 하위 화면).
   - 하단 메뉴 클릭 · 뒤로가기로 빠져나가면 #studioBreakroom 이 hidden 이 되고,
     이 스크립트와 151 스크립트가 body 클래스·인라인 display 를 정리한다(유령 레이어 없음). */
(function(){
  'use strict';
  const br=document.getElementById('studioBreakroom');
  const nav=document.getElementById('studioBottomNav');
  if(!br||!nav)return;
  const LIST_CLASS='studioBreakroomList';
  const GAME_CLASS='studioBreakroomInGame';
  let lastList=false;

  function isOpen(){ return !br.classList.contains('hidden'); }
  function hasGame(){ return !!br.querySelector('.brGame'); }
  function hasList(){ return !!br.querySelector('.brCards'); }
  function isList(){ return isOpen() && hasList() && !hasGame(); }

  function sync(){
    const open=isOpen(), list=isList();
    document.body.classList.toggle(LIST_CLASS, list);
    document.body.classList.toggle(GAME_CLASS, open && !list);
    if(list){
      nav.querySelectorAll('button[data-studio-nav]').forEach(function(b){
        b.classList.toggle('active', b.dataset.studioNav==='more');
      });
    }
    if(open && !list && lastList){
      /* 게임으로 들어가는 순간: 휴게실 목록 전용 인라인 스타일이 남지 않도록 sync 만 한다 */
    }
    lastList=list;
  }

  /* 휴게실 DOM 변화(목록↔게임 innerHTML 교체·hidden 토글·외부 게임 mount)를 감시 */
  const mo=new MutationObserver(sync);
  mo.observe(br,{attributes:true,attributeFilter:['class'],childList:true,subtree:true});
  /* 하단 메뉴 버튼 active 가 다른 경로로 바뀌어도 목록 화면이면 더보기를 유지 */
  const navMo=new MutationObserver(function(){
    if(!isList())return;
    const more=nav.querySelector('[data-studio-nav="more"]');
    if(more && !more.classList.contains('active')){
      nav.querySelectorAll('button[data-studio-nav]').forEach(function(b){
        b.classList.toggle('active', b.dataset.studioNav==='more');
      });
    }
  });
  navMo.observe(nav,{attributes:true,subtree:true,attributeFilter:['class'],childList:true});

  /* 하단 메뉴 클릭으로 휴게실을 빠져나간 뒤(119 switchTo → br.hidden) 한 틱 뒤 상태 정리 */
  document.addEventListener('click',function(e){
    const b=e.target&&e.target.closest?e.target.closest('#studioBottomNav [data-studio-nav]'):null;
    if(!b || !isOpen())return;
    setTimeout(sync,0);
  },true);

  /* Android 뒤로가기(337 체인 → 215/217 → 휴게실 [data-br-back] 클릭) 뒤에도 상태 정리 */
  const prevBack=window.handleNativeBack;
  window.handleNativeBack=function(){
    const wasOpen=isOpen();
    const result=typeof prevBack==='function'?prevBack.apply(this,arguments):'exit';
    if(wasOpen)setTimeout(sync,0);
    return result;
  };

  /* 초기 상태 동기화 */
  sync();
})();
