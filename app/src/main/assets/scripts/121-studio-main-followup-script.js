
(function(){
const view=document.getElementById('projectView');if(!view)return;
let workspaceKey=null;
const labels={quickMemos:'빠른 메모',diaries:'일기',pictureDiaries:'그림일기',calendar:'캘린더',settings:'설정',characters:'캐릭터',relations:'관계도',images:'이미지',videos:'동영상',sources:'소스파일',stories:'썰 / 장문',serials:'연재본 편집',timeline:'타임라인'};
const back=document.createElement('button');back.id='studioWorkspaceBack';back.type='button';back.textContent='← 작업 공간';
view.querySelector('.hero')?.insertAdjacentElement('afterend',back);
function backToWorkspace(){if(['sseol','sns'].includes(workspaceKey)||view.querySelector('.studioWorkspaceActive:is(#projectSseol,#projectSns)')){document.activeElement?.blur?.();document.body.classList.remove('snsKeyboardActive');view.querySelectorAll('.snsKeyboardOpen').forEach(el=>el.classList.remove('snsKeyboardOpen'));const nav=document.getElementById('studioBottomNav');nav?.style.removeProperty('display');nav?.style.removeProperty('visibility')}workspaceKey=null;view.classList.remove('studioWorkspaceDetail');view.classList.add('studioHubLanding');view.querySelectorAll('.subsec').forEach(el=>el.classList.remove('studioWorkspaceActive'));const tab=view.querySelector('#studioHubTabs [data-hub="workspace"]');if(tab)tab.click();else view.querySelector('[data-hub="workspace"]')?.click();window.scrollTo(0,0)}
back.addEventListener('click',backToWorkspace);
view.addEventListener('click',e=>{const b=e.target.closest('[data-hub-open]');if(!b)return;const key=b.dataset.hubOpen,tab=view.querySelector('.subtabs button[data-subtab="'+key+'"]');if(!tab)return;workspaceKey=key;setTimeout(()=>{view.classList.remove('studioHubLanding');view.classList.add('studioWorkspaceDetail');view.querySelectorAll('.subsec').forEach(el=>el.classList.toggle('studioWorkspaceActive',el.id==='project'+key[0].toUpperCase()+key.slice(1)));back.textContent='← 작업 공간　/　'+(labels[key]||tab.textContent.trim());window.scrollTo(0,0)},0)});
const oldBack=window.handleNativeBack;
window.handleNativeBack=function(){const modal=document.getElementById('modal');if(modal&&!modal.classList.contains('hidden'))return oldBack?.()||'handled';if(workspaceKey&&currentProjectId&&!view.classList.contains('hidden')){backToWorkspace();return'handled'}return typeof oldBack==='function'?oldBack():'exit'};
const oldOpen=window.openProject;if(typeof oldOpen==='function')window.openProject=function(){workspaceKey=null;view.classList.remove('studioWorkspaceDetail');return oldOpen.apply(this,arguments)};
const oldClose=window.closeProject;if(typeof oldClose==='function')window.closeProject=function(){workspaceKey=null;view.classList.remove('studioWorkspaceDetail');return oldClose.apply(this,arguments)};
function addStats(){const hub=document.getElementById('studioHub');if(!hub||hub.querySelector('.studioOverviewStats')||!currentProjectId)return;const title=hub.querySelector('.studioHubTitle');if(!title||typeof projectStatsHtml!=='function')return;const p=(db.projects||[]).find(x=>x.id===currentProjectId);if(!p)return;const stats=document.createElement('div');stats.className='studioOverviewStats';stats.innerHTML=projectStatsHtml(p);title.insertAdjacentElement('afterend',stats)}
const observer=new MutationObserver(()=>{if(!view.classList.contains('studioWorkspaceDetail'))addStats()});const hub=document.getElementById('studioHub');if(hub)observer.observe(hub,{childList:true});addStats();
})();
