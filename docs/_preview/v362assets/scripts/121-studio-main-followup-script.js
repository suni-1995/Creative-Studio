
(function(){
const view=document.getElementById('projectView');if(!view)return;
let workspaceKey=null;
const labels={quickMemos:'빠른 메모',diaries:'일기',pictureDiaries:'그림일기',calendar:'캘린더',settings:'설정',characters:'캐릭터',relations:'관계도',images:'이미지',videos:'동영상',sources:'소스파일',stories:'장문',serials:'연재본 편집',timeline:'타임라인'};
const back=document.createElement('button');back.id='studioWorkspaceBack';back.type='button';back.textContent='← 작업 공간';
view.querySelector('.hero')?.insertAdjacentElement('afterend',back);
function backToWorkspace(){if(['sseol','sns'].includes(workspaceKey)||view.querySelector('.studioWorkspaceActive:is(#projectSseol,#projectSns)')){document.activeElement?.blur?.();document.body.classList.remove('snsKeyboardActive');view.querySelectorAll('.snsKeyboardOpen').forEach(el=>el.classList.remove('snsKeyboardOpen'));const nav=document.getElementById('studioBottomNav');nav?.style.removeProperty('display');nav?.style.removeProperty('visibility')}workspaceKey=null;view.classList.remove('studioWorkspaceDetail');view.classList.add('studioHubLanding');view.querySelectorAll('.subsec').forEach(el=>el.classList.remove('studioWorkspaceActive'));const tab=view.querySelector('#studioHubTabs [data-hub="workspace"]');if(tab)tab.click();else view.querySelector('[data-hub="workspace"]')?.click();window.scrollTo(0,0)}
back.addEventListener('click',backToWorkspace);
/* v3.1.4: 작업공간 메뉴 진입은 클릭 이벤트 안에서 동기로 끝낸다.
   예전에는 setTimeout(...,0)으로 studioWorkspaceDetail·studioWorkspaceActive를 다음 태스크에 붙였다.
   그 사이 119의 [data-hub-open] 핸들러가 studioHubLanding을 먼저 떼어내, 같은 클릭에서
   'studioHubLanding도 studioWorkspaceDetail도 없는' 프레임(히어로·개요·하위 패널이 함께 보이는 상태)이
   한 프레임 그려진 뒤 상세 화면으로 바뀌었다 — 메뉴 진입 때마다 개요가 번쩍이고 스크롤이 튀었다. */
function openWorkspaceSub(key){
  if(!key)return false;
  const tab=view.querySelector('.subtabs button[data-subtab="'+key+'"]');if(!tab)return false;
  workspaceKey=key;
  const targetId='project'+key[0].toUpperCase()+key.slice(1);
  view.classList.remove('studioHubLanding');
  view.classList.add('studioWorkspaceDetail');
  view.querySelectorAll('.subsec').forEach(el=>el.classList.toggle('studioWorkspaceActive',el.id===targetId));
  back.textContent='← 작업 공간　/　'+(labels[key]||tab.textContent.trim());
  window.scrollTo(0,0);
  return true;
}
window.studioOpenWorkspaceSub=openWorkspaceSub;
view.addEventListener('click',e=>{const b=e.target.closest('[data-hub-open]');if(!b)return;openWorkspaceSub(b.dataset.hubOpen)});
const oldBack=window.handleNativeBack;
window.handleNativeBack=function(){const modal=document.getElementById('modal');if(modal&&!modal.classList.contains('hidden'))return oldBack?.()||'handled';if(workspaceKey&&currentProjectId&&!view.classList.contains('hidden')){backToWorkspace();return'handled'}return typeof oldBack==='function'?oldBack():'exit'};
const oldOpen=window.openProject;if(typeof oldOpen==='function')window.openProject=function(){workspaceKey=null;view.classList.remove('studioWorkspaceDetail');return oldOpen.apply(this,arguments)};
const oldClose=window.closeProject;if(typeof oldClose==='function')window.closeProject=function(){workspaceKey=null;view.classList.remove('studioWorkspaceDetail');return oldClose.apply(this,arguments)};
function addStats(){const hub=document.getElementById('studioHub');if(!hub||hub.querySelector('.studioOverviewStats')||!currentProjectId)return;const title=hub.querySelector('.studioHubTitle');if(!title||typeof projectStatsHtml!=='function')return;const p=(db.projects||[]).find(x=>x.id===currentProjectId);if(!p)return;const stats=document.createElement('div');stats.className='studioOverviewStats';stats.innerHTML=projectStatsHtml(p);title.insertAdjacentElement('afterend',stats)}
const observer=new MutationObserver(()=>{if(!view.classList.contains('studioWorkspaceDetail'))addStats()});const hub=document.getElementById('studioHub');if(hub)observer.observe(hub,{childList:true});addStats();
})();
