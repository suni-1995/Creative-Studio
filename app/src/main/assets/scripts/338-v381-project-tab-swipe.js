/* v3.8.2: 프로젝트 내부 스와이프가 '하단 메뉴'(339-v382-project-nav-swipe.js) 기준으로 교체되어 이 스크립트(338, v3.8.1
   개요 ↔ 작업 공간 상단 탭 스와이프)는 비활성화되었다.
   - v3.8.1 실기기 제보: 프로젝트에서 스와이프하면 미리보기 판이 문서 좌표로 화면 밖에 놓여 까만 빈 공간만 보였고
     (문서 폭 345→567px 넘침 + Android WebView 가로 팬), 애초에 메모·음악 등 다른 하단 메뉴로 갈 수 없었다.
   - 상단 개요/작업 공간 탭은 직접 눌러서만 전환한다(119 renderHub 경로 그대로 · 스와이프 없음).
   - 이 파일은 로드 순서·이전 참조 호환을 위해 남겨 둔 비활성 스텁이다. */
(function(){
'use strict';
if(window.csProjectTabSwipe) return;
window.csProjectTabSwipe={
  disabled:true,
  ORDER:[],
  state:function(){ return null; },
  limits:{},
  onStart:function(){}, onMove:function(){}, onEnd:function(){}, onCancel:function(){},
  computeParts:function(){ return {layers:[], fixed:[]}; },
  isFixedPosition:function(){ return false; },
  reducedMotion:function(){ return false; },
  cancelActiveTransition:function(){},
  get pane(){ return null; },
  get paneTab(){ return ''; },
  get lastEnd(){ return null; },
  get lastEnter(){ return null; },
  _clearLastEnter:function(){},
  _isActive:function(){ return false; },
  _diag:function(){ return {disabled:true}; }
};
})();
