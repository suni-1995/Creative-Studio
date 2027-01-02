/* ===== v3.8.1 (337 script): 앱 전체 떠 있는 팝업·드롭다운·시트의 뒤로가기 우선 닫기 + 유령 팝업 원천 차단 =====
   - 사용자 제보: 작업 공간 `썰` 화면에서 타래 선택 창(.appSelectOverlay)을 띄운 채 안드로이드 뒤로가기를 누르면,
     그 선택 창은 그대로 떠 있는데 뒤 화면이 홈까지 바뀌어 버린다(스크린샷 2026-12-30).
   - 원인:
       · `window.handleNativeBack` 체인은 184(최종 라우터) 이후에 215·217·279·299·301·305·306·315·317·329·333·334 가
         감싸는 구조인데, 093 에 있던 `.appSelectOverlay` 닫기 래퍼는 184 가 `window.handleNativeBack` 을
         통째로 새로 지정하면서 사라졌다(체인에서 빠짐). 그래서 334 의 leafOverlayOpen() 이 "하위 레이어가 열려 있다"고
         판단해 prevBack 으로 넘겨도, 그 아래 체인 어디에도 그 레이어를 닫는 주체가 없어 레이어는 그대로 남고
         라우터(184)가 뒤 화면을 바꿔 버린다.
       · 화면/탭/모달이 바뀌어도 떠 있는 레이어를 함께 정리하는 공통 안전장치가 없어, 전환이 겹치면
         홈·다른 화면 위에 유령 팝업이 남을 수 있었다.
   - 수정(이 파일, 가장 마지막에 로드되어 체인의 최상단):
       ① 앱 전체의 떠 있는 레이어를 한 표로 정의하고, 그중 "실제로 화면에 떠 있는 가장 위 레이어" 하나만 닫는다.
          닫기는 각 레이어를 만든 코드의 정식 닫기 함수(또는 그 레이어의 취소 버튼 클릭)를 쓴다
          → 입력 중이던 창은 취소 경로로 닫혀 저장/확인 동작이 절대 일어나지 않는다.
          순서는 실제 계산된 z-index(같으면 DOM 뒤쪽이 위)로 정한다.
       ② 뒤로가기(handleNativeBack)·Escape: 레이어가 하나라도 떠 있으면 그것만 닫고 'handled' (뒤 화면 유지).
          두 번째 뒤로가기부터 기존 체인(329/333/334 → 184 라우터)이 그대로 동작한다.
       ③ 유령 팝업 안전장치(sweep): 화면 이동(하단 메뉴·허브 탭·허브 타일·작업공간 뒤로·하위 탭·openProject/
          closeProject/switchTo/openModal·closeModal)이 시작되는 순간 떠 있던 레이어를 기억해 두고,
          전환이 끝난 다음 틱에 그 레이어들만 닫는다. 새 화면에서 새로 연 레이어는 건드리지 않는다.
       ④ v3.6.4(329 프로필 A→B→C) · v3.6.6(334 문서 30단계·333 휴지통 복귀) · v3.6.9(335 스크롤 복원) ·
          v3.6.1(327 스케줄 알림 홈) · v3.8.0(336 홈 4탭 뷰페이저) 동작은 손대지 않는다(레이어가 없으면 그대로 통과).
   - 참고: 093 의 `.appSelectOverlay` 전용 래퍼는 그대로 두었다(체인에서 빠져 있지만 무해). 이 파일이 실제 담당한다. */
(function(){
'use strict';
if(window.csOverlayDismiss) return;

function byId(id){ return document.getElementById(id); }
function has(el){ return !!(el && el.nodeType===1 && el.isConnected!==false && document.documentElement.contains(el)); }

/* ---------- 닫기 도우미 ---------- */
function clickIn(el, sel){
  try{
    const b=el.querySelector(sel);
    if(b){ b.click(); return true; }
  }catch(_){ }
  return false;
}
function removeEl(el){
  try{ el.remove(); return true; }catch(_){ return false; }
}
function callFn(name){
  try{
    const fn=window[name];
    if(typeof fn==='function'){ fn(); return true; }
  }catch(_){ }
  return false;
}

/* ---------- 떠 있는 레이어 표 (전수 조사 결과) ----------
   sel     : 레이어 선택자(여러 개면 각각 별도 항목)
   close   : 정식 닫기 경로. 없으면 el.remove()
   inside  : 모달/화면 안쪽 레이어라 바깥 화면이 바뀌면 자동으로 사라지는 경우(스윕 대상 아님)
   editor  : 입력 중인 창 — 취소 버튼 클릭으로만 닫는다(입력 내용 저장/확인 금지) */
const LAYERS=[
  /* 색상 선택(전역) */
  { name:'색상 선택(v63)', sel:'.v63ColorBackdrop', close:function(el){ return clickIn(el,'.v63Cancel')||removeEl(el); } },
  /* 이미지 확대 보기 */
  { name:'SNS 이미지 확대', sel:'.snsImageViewer', close:removeEl },
  { name:'이미지 확대 뷰어', sel:'#csImageViewer', close:function(el){ return (typeof window.csCloseImageViewer==='function'&&window.csCloseImageViewer())||removeEl(el); } },
  /* 가계부 항목 등록 */
  { name:'가계부 항목 등록', sel:'#ledgerRegistrationOverlay', close:function(el){ return callFn('ledgerRegistrationClose')||removeEl(el); } },
  /* 일기 모양 색상 팔레트 */
  { name:'일기 색상 팔레트', sel:'.diaryPaletteOverlay', close:function(el){ return clickIn(el,'.diaryPaletteCancel')||removeEl(el); } },
  /* 타임라인 분류 선택 · 새 분류 만들기 */
  { name:'타임라인 분류 선택', sel:'.timelineCategoryPickerOverlay', close:removeEl },
  { name:'타임라인 새 분류', sel:'#timelineQuickCategoryOverlay', close:function(el){ return callFn('closeQuickTimelineCategoryDialog')||removeEl(el); } },
  /* 음악 */
  { name:'프로젝트 음악 선택', sel:'#projectMusicPickerOverlay', close:function(el){ return callFn('closeProjectMusicLibraryExp3')||removeEl(el); } },
  { name:'음악 삭제 확인', sel:'#musicDeleteConfirmDialog', close:removeEl },
  /* 긴 글 입력·펼쳐 쓰기 (입력 중 → 취소 버튼) */
  { name:'긴 글 입력 창', sel:'#creativeWorkFullscreen', close:removeEl },
  { name:'본문 펼쳐쓰기', sel:'#fix26WritingExpand', close:function(el){ return clickIn(el,'[data-cancel]')||removeEl(el); } },
  { name:'창작물 내용 입력', sel:'#cwUnifiedWritingOverlay', close:function(el){ return clickIn(el,'[data-cancel]')||removeEl(el); } },
  /* 본문 주석·내부 링크 (편집 중 → 취소 경로) */
  { name:'본문 주석·내부 링크', sel:'#fix26LongMetaOverlay', close:function(el){ return callFn('fix26CloseLongMetaOverlay')||clickIn(el,'.fix26MetaActions button')||removeEl(el); } },
  { name:'본문 주석 보기', sel:'#fix26ReaderNoteOverlay', close:removeEl },
  /* 임시 저장 복구 안내 (뒤로가기 = 기존 내용 유지) */
  { name:'임시 저장 복구', sel:'#fix26DraftRecovery', close:function(el){ return clickIn(el,'[data-keep]')||removeEl(el); } },
  { name:'임시 저장 복구(전역)', sel:'#fix26GlobalDraftRecovery', close:function(el){ return clickIn(el,'[data-keep]')||removeEl(el); } },
  { name:'임시 저장 복구(창작물)', sel:'#fix27CwDraftRecovery', close:function(el){ return clickIn(el,'[data-keep]')||removeEl(el); } },
  { name:'임시 저장 복구(창작물 9)', sel:'#fix27Cw9DraftRecovery', close:function(el){ return clickIn(el,'[data-keep]')||removeEl(el); } },
  { name:'임시 저장 복구(통합)', sel:'#cwUnifiedRecovery', close:function(el){ return clickIn(el,'[data-keep]')||removeEl(el); } },
  /* 북마크 이름 입력·삭제 확인 */
  { name:'북마크 입력(구)', sel:'#fix25BookmarkDialog', close:removeEl },
  { name:'북마크 입력', sel:'#fix26BookmarkDialog', close:function(el){ return callFn('closeBmDialog')||removeEl(el); } },
  /* 하단 시트형 선택(앱 공용 커스텀 셀렉트) — 썰 타래 선택 창 포함 */
  { name:'선택 창(드롭다운)', sel:'.appSelectOverlay', close:removeEl },
  /* 그룹형 캐릭터·관계 피커 */
  { name:'관계 피커', sel:'#prTargetPickerLayer', close:function(el){ return callFn('prCloseTargetPicker')||removeEl(el); } },
  { name:'캐릭터 피커', sel:'#rcCharPickerLayer', close:function(el){ return callFn('rcCloseCharPicker')||removeEl(el); } },
  /* 창작소 스타일 입력 창(네이티브 prompt 대체) — 취소 = null 반환 */
  { name:'입력 창', sel:'#cs342AskLayer', close:function(el){ return clickIn(el,'[data-cs342-ask="cancel"]')||removeEl(el); } },
  /* 블로그 음악 선택 */
  { name:'블로그 음악 선택', sel:'.blogMediaPicker', close:function(el){ return clickIn(el,'[data-close]')||removeEl(el); } },
  /* 휴게실 이어하기 안내 */
  { name:'게임 이어하기', sel:'#grResumeOverlay', close:removeEl },
  /* 연재본 1차 오타·표기 점검 시트(v3.8.4 · 340) — 닫기 = csProofClose(텍스트는 그대로, 시트만 닫힘) */
  { name:'연재본 오타·표기 점검', sel:'#csProofLayer', close:function(el){ return callFn('csProofClose')||removeEl(el); } },
  /* 시크릿 메모 시트(v4.1.0 · 341) — 닫기 = csSecretClose(슬라이드 다운, 열려 있던 메모는 다시 잠김) */
  { name:'시크릿 메모', sel:'#csSecretLayer', close:function(el){ return callFn('csSecretClose')||removeEl(el); } },
  /* 시크릿 메모 PIN·관리 입력 창(v4.1.0 · 341) — z-index 1300 으로 시트보다 위 → 뒤로가기 1회에 먼저 닫힘 */
  { name:'시크릿 메모 PIN 입력', sel:'#csSecretPromptLayer', close:function(el){ return callFn('csSecretPromptClose')||removeEl(el); } },
  /* 배경 명칭 사전 전체 화면 오버레이(v4.2.0 · 342) — 닫기 = csBgDictClose(도구함 화면 유지) */
  { name:'배경 명칭 사전', sel:'#csBgDictLayer', close:function(el){ return callFn('csBgDictClose')||removeEl(el); } },
  /* 배경 명칭 사전 내 명칭 입력 창(v4.2.0 · 342) — z-index 1300 으로 사전보다 위 → 뒤로가기 1회에 먼저 닫힘(저장 안 함) */
  { name:'배경 명칭 입력', sel:'#csBgDictFormLayer', close:function(el){ return callFn('csBgDictFormClose')||removeEl(el); } },
  /* 배경 명칭 사전 대표 일러스트 미리보기(v4.3.0 · 342) — z-index 1400 으로 사전·입력 창보다 위 → 뒤로가기 1회에 라이트박스먼저 닫힘(사전 유지) */
  { name:'배경 명칭 일러스트', sel:'#csBgDictLightbox', close:function(el){ return callFn('csBgDictLightboxClose')||removeEl(el); } },
  /* 소재 보관함 전체 화면 오버레이(v4.4.0 · 344) — 닫기 = csIdeaVaultClose(도구함 화면 유지) */
  { name:'소재 보관함', sel:'#csIdeaVaultLayer', close:function(el){ return callFn('csIdeaVaultClose')||removeEl(el); } },
  /* 소재 보관함 소재 등록·수정 창(v4.4.0 · 344) — z-index 1300 으로 보관함보다 위 → 뒤로가기 1회에 먼저 닫힘(저장 안 함) */
  { name:'소재 등록·수정', sel:'#csIdeaVaultFormLayer', close:function(el){ return callFn('csIdeaVaultFormClose')||removeEl(el); } },
  /* 소재 보관함 프로젝트로 보내기 바텀시트(v4.4.0 · 344) — z-index 1300 으로 보관함보다 위 → 뒤로가기 1회에 먼저 닫힘 */
  { name:'프로젝트로 보내기', sel:'#csIdeaVaultSendLayer', close:function(el){ return callFn('csIdeaVaultSendClose')||removeEl(el); } },
  /* 소재 보관함 내 대사/묘사 기록 창(v4.4.0 · 344) — z-index 1300 으로 보관함보다 위 → 뒤로가기 1회에 먼저 닫힘(저장 안 함) */
  { name:'내 대사·묘사 기록', sel:'#csIdeaVaultLineFormLayer', close:function(el){ return callFn('csIdeaVaultLineFormClose')||removeEl(el); } },
  /* 프로젝트 메모 바텀시트(v4.5.1 · 347) — 닫기 = csProjectMemoClose(슬라이드 다운, 열려 있던 메모는 다시 잠김) */
  { name:'프로젝트 메모', sel:'#csProjectMemoLayer', close:function(el){ return callFn('csProjectMemoClose')||removeEl(el); } },
  /* 프로젝트 메모 PIN·관리 입력 창(v4.5.1 · 347) — z-index 1300 으로 시트보다 위 → 뒤로가기 1회에 먼저 닫힘 */
  { name:'프로젝트 메모 PIN 입력', sel:'#csProjectMemoPromptLayer', close:function(el){ return callFn('csProjectMemoPromptClose')||removeEl(el); } },
  /* 블로그 글 잠금 설정 창(v4.5.1 · 348) — z-index 1250 으로 편집 화면 위 */
  { name:'블로그 글 잠금 설정', sel:'#csBlogLockLayer', close:function(el){ return callFn('csBlogLockClose')||removeEl(el); } },
  /* 블로그 비밀글 PIN 잠금 해제 창(v4.5.1 · 348) — z-index 1300 으로 읽기 화면 위, 뒤로가기 1회에 먼저 닫힘 */
  { name:'블로그 비밀글 PIN', sel:'#csBlogPostPromptLayer', close:function(el){ return callFn('csBlogPostPromptClose')||removeEl(el); } },
  /* 60초 팡팡 게임 방법 창(v4.5.1 · match3.js) — 닫기 = m3HelpClose(도움말만 닫히고 게임은 이어짐) */
  { name:'60초 팡팡 게임 방법', sel:'#m3HelpLayer', close:function(el){ return callFn('m3HelpClose')||removeEl(el); } },
  /* 커스텀 계산기 만들기·수정 창(v4.9.0 · 351) — 닫기 = csCalcFormClose(저장하지 않고 닫기) */
  { name:'커스텀 계산기 만들기·수정', sel:'#csCalcFormLayer', close:function(el){ return callFn('csCalcFormClose')||removeEl(el); } },
  /* 커스텀 계산기 삭제·기록 확인 창(v4.9.0 · 351) — z-index 1320 으로 위 → 뒤로가기 1회에 먼저 닫힘(실행 안 함) */
  { name:'커스텀 계산기 삭제·기록 확인', sel:'#csCalcConfirmLayer', close:function(el){ return callFn('csCalcConfirmClose')||removeEl(el); } }
];

/* ---------- 열림 판정(숨김 클래스/표시 스타일) ---------- */
function open(el){
  if(!has(el)) return false;
  if(el.classList&&el.classList.contains('hidden')) return false;
  try{
    const cs=window.getComputedStyle(el);
    if(!cs) return true;
    if(cs.display==='none') return false;
    if(cs.visibility==='hidden'||cs.visibility==='collapse') return false;
    /* opacity 는 보지 않는다: .appSelectOverlay 처럼 등장 애니메이션(opacity 0→1) 중인 레이어를
       '닫힌 것'으로 오판하면 뒤로가기가 그대로 라우터로 새어 나가 사용자 제보 버그가 재현된다. */
  }catch(_){ }
  return true;
}
function zOf(el){
  try{ const z=parseInt(window.getComputedStyle(el).zIndex,10); return isNaN(z)?0:z; }catch(_){ return 0; }
}
/* 같은 z-index 면 DOM 뒤쪽(나중에 그려지는) 레이어가 위 */
function laterThan(a,b){
  try{
    const r=a.compareDocumentPosition(b);
    return !!(r & Node.DOCUMENT_POSITION_PRECEDING);
  }catch(_){ return false; }
}

let lastDismissed=null;

/* 현재 떠 있는 레이어 목록(위 → 아래 정렬) */
function openLayers(){
  const out=[];
  for(let i=0;i<LAYERS.length;i++){
    const spec=LAYERS[i];
    let nodes=[];
    try{ nodes=[...document.querySelectorAll(spec.sel)]; }catch(_){ nodes=[]; }
    for(let j=0;j<nodes.length;j++){
      const el=nodes[j];
      if(!open(el)) continue;
      out.push({spec:spec, el:el, z:zOf(el), order:i});
    }
  }
  out.sort(function(a,b){
    if(b.z!==a.z) return b.z-a.z;
    if(laterThan(a.el,b.el)) return -1;
    if(laterThan(b.el,a.el)) return 1;
    return b.order-a.order;
  });
  return out;
}

function closeLayer(item){
  if(!item||!item.el) return false;
  let done=false;
  try{ done=!!item.spec.close(item.el); }catch(_){ done=false; }
  if(!done) done=removeEl(item.el);
  /* 닫는 애니메이션 타이머가 남아 있어도 이미 빠진 노드는 무해 */
  lastDismissed={name:item.spec.name, sel:item.spec.sel, at:Date.now()};
  return done;
}

/* 가장 위 레이어 하나만 닫는다(뒤로가기 1회 = 레이어 1개). */
function dismissTop(){
  const list=openLayers();
  if(!list.length) return false;
  return closeLayer(list[0]);
}
/* 스윕: 넘겨받은 노드들(또는 지금 떠 있는 모든 레이어)을 즉시 닫는다. */
function sweepAll(list){
  const items=list||openLayers();
  let n=0;
  for(let i=0;i<items.length;i++){
    const it=items[i];
    if(!open(it.el)) continue;
    if(closeLayer(it)) n++;
  }
  return n;
}
function anyOpen(){ return openLayers().length>0; }
function openCount(){ return openLayers().length; }

/* ---------- 뒤로가기: 떠 있는 레이어 우선 ---------- */
const prevBack=window.handleNativeBack;
window.handleNativeBack=function(){
  try{
    if(dismissTop()) return 'handled';
  }catch(_){ }
  return typeof prevBack==='function'?prevBack.apply(this,arguments):'exit';
};

/* ---------- Escape: 같은 규칙(창 안 입력칸의 Escape 는 그 창이 먼저 처리) ---------- */
try{
  window.addEventListener('keydown',function(ev){
    if(!ev||ev.key!=='Escape'||ev.defaultPrevented) return;
    const list=openLayers();
    if(!list.length) return;
    /* 입력 중인 창이 있고 포커스가 그 안에 있으면 그 창의 자체 Escape 처리를 존중 */
    const focused=document.activeElement;
    if(focused&&focused.nodeType===1&&list[0].el.contains(focused)) return;
    ev.preventDefault();
    closeLayer(list[0]);
  },true);
}catch(_){ }

/* ---------- 유령 팝업 안전장치 ----------
   화면 이동이 "시작되는 순간" 떠 있던 레이어만 기억했다가, 전환이 끝난 다음 틱에 그것들만 닫는다.
   (새 화면에서 새로 연 레이어는 목록에 없으므로 건드리지 않는다.) */
function snapshot(){
  try{ return openLayers(); }catch(_){ return []; }
}
function scheduleSweep(list){
  if(!list||!list.length) return;
  const run=function(){
    for(let i=0;i<list.length;i++){
      const it=list[i];
      if(it&&it.el&&open(it.el)) closeLayer(it);
    }
  };
  try{ setTimeout(run,0); }catch(_){ run(); }
}
/* 하단 메뉴·허브 탭·허브 타일·작업공간 뒤로·하위 탭·가이드 이동 */
const NAV_SELECTOR='#studioBottomNav [data-studio-nav],#studioHubTabs [data-hub],#studioHub [data-hub],'+
  '[data-hub-open],#studioWorkspaceBack,#projectView .subtabs button[data-subtab],[data-studio-go],[data-studio-create]';
document.addEventListener('click',function(e){
  try{
    const t=e.target&&e.target.nodeType===1?e.target:(e.target&&e.target.parentElement)||null;
    if(!t||typeof t.closest!=='function') return;
    const isNav=!!t.closest(NAV_SELECTOR);
    /* 모달이 열리는 클릭(새 프로젝트·편집 등)도 화면이 바뀌는 이동이라 함께 정리한다. */
    if(!isNav) return;
    const list=snapshot();
    if(list.length) scheduleSweep(list);
  }catch(_){ }
},true);

/* 화면 전환 함수 자체도 감싼다(버튼이 아닌 경로: 알림·복귀·프로그램 이동). */
function wrapNavFn(name){
  try{
    const orig=window[name];
    if(typeof orig!=='function') return;
    window[name]=function(){
      const list=snapshot();
      const r=orig.apply(this,arguments);
      if(list.length) scheduleSweep(list);
      return r;
    };
  }catch(_){ }
}
wrapNavFn('openProject'); wrapNavFn('closeProject'); wrapNavFn('studioSwitchPage');
wrapNavFn('openModal');
/* 모달 닫기는 "같이 떠 있던 시트"까지 반드시 정리한다(모달 위에서 연 셀렉트 등). */
try{
  const prevClose=window.closeModal;
  if(typeof prevClose==='function'){
    window.closeModal=function(){
      const list=snapshot();
      const r=prevClose.apply(this,arguments);
      if(list.length) scheduleSweep(list);
      return r;
    };
  }
}catch(_){ }

window.csOverlayDismiss={
  dismissTop:dismissTop,
  dismissAll:function(){ return sweepAll(null); },
  anyOpen:anyOpen,
  count:openCount,
  layers:function(){ return LAYERS.map(function(x){return {name:x.name, sel:x.sel};}); },
  openLayers:function(){ return openLayers().map(function(x){return {name:x.name, sel:x.spec.sel, z:x.z};}); },
  get lastDismissed(){ return lastDismissed; }
};
})();
