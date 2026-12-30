
(function(){
'use strict';
const nav=document.getElementById('studioBottomNav');
const projects=document.getElementById('projects');
const view=document.getElementById('projectView');
const music=document.getElementById('music');
const backup=document.getElementById('backupTrash');
if(!nav||!projects||!view||!music||!backup)return;
const normalMarkup=nav.innerHTML;
const memo=document.getElementById('studioStandaloneMemo');
let projectMarkup=false,memoReturn=null;
/* v3.8.3: 339 스와이프 드래그 중 인접 화면은 고정 스테이지(#csProjNavStage) 안에 잠깐 옮겨져 'hidden' 이 풀린다.
   스테이지 안의 섹션은 지금 보고 있는 화면이 아니므로 visible 판정과 하단 active 판정에서 뺀다. */
function inPagerStage(el){try{return !!(el&&el.closest&&el.closest('#csProjNavStage'))}catch(_){return false}}
function memoVisible(){return !!memo&&!memo.classList.contains('hidden')&&!inPagerStage(memo)}
function projectsVisible(){return !projects.classList.contains('hidden')&&!view.classList.contains('hidden')&&!inPagerStage(projects)}
function backupVisible(){return !!backup&&!backup.classList.contains('hidden')&&!inPagerStage(backup)}
/* v3.8.3: 하단 5개 탭(홈 · 메모 · 음악 · 백업 · 내보내기/휴지통) 중 지금 화면에 맞는 탭.
   이전에는 메모/홈일 때만 active 를 다시 칠해서 백업·휴지통 화면에 들어가도 직전 탭(음악 등)이 active 로 남았다. */
function activeProjectTab(){
 if(memoVisible())return 'memo';
 if(backupVisible()){
   const t=document.getElementById('trash'),e=document.getElementById('export');
   if(t&&!t.classList.contains('hidden'))return 'trash';
   if(e&&!e.classList.contains('hidden'))return 'backup';
   return null;
 }
 if(music&&!music.classList.contains('hidden')&&!inPagerStage(music))return 'music';
 if(projectsVisible())return 'home';
 return null;
}
function setNavActive(tab){if(!tab)return;nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.studioNav===tab));}
function project(){return (db.projects||[]).find(p=>p.id===currentProjectId)||null}
function isWorkspace(){return !!document.querySelector('#studioHubTabs [data-hub="workspace"].active')}
function context(){const p=project();return p?{id:p.id,workspace:isWorkspace(),color:p.color||'#7b61a8'}:null}
function renderProjectNav(){
 const p=project();
 if(!p){
   if(projectMarkup){nav.innerHTML=normalMarkup;projectMarkup=false}
   nav.removeAttribute('data-project-context');
   memoReturn=null;
   return;
 }
 if(!projectMarkup){
   nav.innerHTML=[['home','⌂','홈'],['memo','▤','메모'],['music','♫','음악'],['backup','▣','백업'],['trash','▤',p.projectType==='sns'?'타래 삭제':'휴지통']]
    .map(([id,ico,label])=>`<button type="button" data-studio-nav="${id}" aria-label="${label}"><span class="studioNavIcon">${ico}</span>${id==='trash'?`<span class="studioNavDualLabel"><span>내보내기</span><span>${label}</span></span>`:`<span>${label}</span>`}</button>`).join('');
   projectMarkup=true;
 }
 const first=nav.firstElementChild;
 const returnToProject=memoVisible();
 if(first){const action=returnToProject?'projects':'home',label=returnToProject?'프로젝트':'홈';if(first.dataset.studioNav!==action){first.dataset.studioNav=action;first.setAttribute('aria-label',label);first.firstElementChild.textContent=returnToProject?'▱':'⌂';first.lastElementChild.textContent=label;}}
 setNavActive(returnToProject?'memo':activeProjectTab());
 const trash=nav.querySelector('[data-studio-nav="trash"] .studioNavDualLabel span:last-child');
 if(trash)trash.textContent=p.projectType==='sns'?'타래 삭제':'휴지통';
 nav.dataset.projectContext='yes';
}
window.studioSyncProjectNav=renderProjectNav;
function showOnly(sec){document.querySelectorAll('.tabsec').forEach(s=>s.classList.add('hidden'));sec?.classList.remove('hidden');window.scrollTo(0,0)}
function returnFromMemo(){
 const p=project();if(!p||!memoVisible())return false;
 const saved=memoReturn;memoReturn=null;awayContext=null;window.__studioReturnToProject=null;
 document.body.classList.remove('studioProjectMusicContext','studioProjectBackupOnly');
 document.getElementById('projectHome')?.classList.add('hidden');view.classList.remove('hidden');
 if(typeof window.studioSwitchPage==='function')window.studioSwitchPage('projects');else{showOnly(projects);document.body.classList.add('studioDetail');}
 renderProjectNav();
 const y=saved?.id===p.id?saved.scrollY:0;window.scrollTo(0,y);requestAnimationFrame(()=>{if(currentProjectId===p.id&&projectsVisible())window.scrollTo(0,y);});return true;
}
window.studioReturnFromMemo=returnFromMemo;
/* v3.8.3: 339 메모→홈 스와이프 미리보기가 복귀할 스크롤 위치를 미리 맞출 수 있게 공개 */
window.studioMemoReturnState=function(){try{return memoReturn&&memoReturn.id===currentProjectId?{id:memoReturn.id,scrollY:Math.max(0,Number(memoReturn.scrollY)||0)}:null}catch(_){return null}};
function restoreProject(ctx){
 if(!ctx||!project()||currentProjectId!==ctx.id)return false;
 showOnly(projects);view.classList.remove('hidden');document.getElementById('projectHome')?.classList.add('hidden');document.body.classList.add('studioDetail');document.body.classList.remove('studioProjectMusicContext','studioProjectBackupOnly');
 if(ctx.workspace){setTimeout(()=>document.querySelector('#studioHubTabs [data-hub="workspace"]')?.click(),0)}
 else setTimeout(()=>document.querySelector('#studioHubTabs [data-hub="overview"]')?.click(),0);
 renderProjectNav();return true;
}
let awayContext=null;
nav.addEventListener('click',function(e){
 const b=e.target.closest('[data-studio-nav]');if(!b||!project())return;
 const action=b.dataset.studioNav;
 if(!['home','projects','memo','music','backup','trash'].includes(action))return;
 if(action==='memo'){
   if(memoVisible()){e.preventDefault();e.stopImmediatePropagation();return;}
   if(projectsVisible())memoReturn={id:currentProjectId,scrollY:window.scrollY};
   else if(!memoReturn||memoReturn.id!==currentProjectId)memoReturn={id:currentProjectId,scrollY:0};
   awayContext=null;window.__studioReturnToProject=null;
   document.body.classList.remove('studioProjectMusicContext','studioProjectBackupOnly');
   return;
 }
 if(action==='projects'&&memoVisible()){e.preventDefault();e.stopImmediatePropagation();returnFromMemo();return;}
 if(action!=='backup')document.body.classList.remove('studioProjectBackupOnly');
 if(action==='music'){
   awayContext=context();
   const c=awayContext.color||'#7b61a8';document.documentElement.style.setProperty('--studio-project-music-color',c);document.body.classList.add('studioProjectMusicContext');
   setTimeout(()=>{try{window.syncNativeMusicAppearance?.()}catch(_){ }},0);
   return; // core switchTo handles Music, while retaining currentProjectId.
 }
 if(action==='backup'){
   e.preventDefault();e.stopImmediatePropagation();awayContext=context();
   window.__studioReturnToProject=awayContext?{id:awayContext.id,workspace:!!awayContext.workspace,detail:false,subtab:''}:null;
   showOnly(backup);document.body.classList.remove('studioDetail','studioProjectMusicContext');document.body.classList.add('studioProjectBackupOnly');
   if(typeof openBackupTrashPane==='function')openBackupTrashPane('export');
   backup.querySelector('#export')?.classList.remove('hidden');backup.querySelector('#trash')?.classList.add('hidden');
   renderProjectNav();return;
 }
 if(action==='trash'){
   e.preventDefault();e.stopImmediatePropagation();awayContext=context();
   /* Keep a public return context because this handler stops later nav listeners. */
   window.__studioReturnToProject=awayContext?{id:awayContext.id,workspace:!!awayContext.workspace,detail:false,subtab:'',fromTrash:true}:null;
   showOnly(backup);document.body.classList.remove('studioDetail');if(typeof openBackupTrashPane==='function')openBackupTrashPane('trash');renderProjectNav();return;
 }
 if(action==='projects'){
   e.preventDefault();e.stopImmediatePropagation();awayContext=null;showOnly(projects);view.classList.remove('hidden');document.getElementById('projectHome')?.classList.add('hidden');document.body.classList.add('studioDetail');renderProjectNav();setTimeout(()=>document.querySelector('#studioHubTabs [data-hub=\"overview\"]')?.click(),0);return;
 }
 if(action==='home'){
   awayContext=null;document.body.classList.remove('studioProjectMusicContext');
   // Let the core navigation close the project and render Home.
 }
},true);
const previousBack=window.handleNativeBack;
window.handleNativeBack=function(){
 const modal=document.getElementById('modal');
 if(modal&&!modal.classList.contains('hidden'))return previousBack?.()||'handled';
 if(currentProjectId){
   // Music / backup / project trash always return to the exact project hub first.
   if(music&&!music.classList.contains('hidden')||backup&&!backup.classList.contains('hidden')){
     const ctx=awayContext||context();awayContext=null;return restoreProject(ctx)?'handled':'handled';
   }
   if(view&&!view.classList.contains('hidden')){
     if(view.classList.contains('studioWorkspaceDetail')){document.getElementById('studioWorkspaceBack')?.click();return'handled'}
     if(isWorkspace()){document.querySelector('#studioHubTabs [data-hub="overview"]')?.click();return'handled'}
     if(view.classList.contains('studioHubLanding')){
       closeProject();renderProjectNav();
       // Stay on the project list; next Back goes Home.
       document.querySelector('#studioBottomNav [data-studio-nav="home"]')?.click();return'handled';
     }
   }
 }
 return typeof previousBack==='function'?previousBack():'exit';
};
// Re-render whenever opening/closing a project changes the project view.
new MutationObserver(()=>queueMicrotask(renderProjectNav)).observe(view,{attributes:true,attributeFilter:['class']});
new MutationObserver(()=>queueMicrotask(renderProjectNav)).observe(document.getElementById('projectHome'),{attributes:true,attributeFilter:['class']});
if(memo)new MutationObserver(()=>queueMicrotask(renderProjectNav)).observe(memo,{attributes:true,attributeFilter:['class']});
/* v3.8.3: 백업·휴지통·음악 화면 진입/이탈(또는 백업↔휴지통 패널 전환)에도 하단 active 표시를 맞춘다. */
[backup,music,document.getElementById('trash'),document.getElementById('export')].forEach(el=>{if(el)new MutationObserver(()=>queueMicrotask(renderProjectNav)).observe(el,{attributes:true,attributeFilter:['class']});});
renderProjectNav();
})();
