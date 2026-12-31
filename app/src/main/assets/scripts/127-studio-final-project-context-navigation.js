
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
/* v4.4.2: 프로젝트 안에서 마지막으로 보고 있던 프로젝트 홈(개요/작업 공간 + 스크롤) 스냅샷.
   메모·음악·백업·휴지통으로 가는 순간에 잡아 두고, 첫 탭(프로젝트)이나 뒤로가기로 돌아오면 그 화면 그대로 복원한다. */
let hubReturn=null;
/* v3.8.3: 339 스와이프 드래그 중 인접 화면은 고정 스테이지(#csProjNavStage) 안에 잠깐 옮겨져 'hidden' 이 풀린다.
   스테이지 안의 섹션은 지금 보고 있는 화면이 아니므로 visible 판정과 하단 active 판정에서 뺀다. */
function inPagerStage(el){try{return !!(el&&el.closest&&el.closest('#csProjNavStage'))}catch(_){return false}}
function memoVisible(){return !!memo&&!memo.classList.contains('hidden')&&!inPagerStage(memo)}
function projectsVisible(){return !projects.classList.contains('hidden')&&!view.classList.contains('hidden')&&!inPagerStage(projects)}
function backupVisible(){return !!backup&&!backup.classList.contains('hidden')&&!inPagerStage(backup)}
/* v3.8.3: 하단 5개 탭(프로젝트/홈 · 메모 · 음악 · 백업 · 내보내기/휴지통) 중 지금 화면에 맞는 탭.
   v4.4.2: 프로젝트 안에서는 첫 탭이 항상 '프로젝트'(data-studio-nav="projects") 이므로 홈 화면(허브)은 'projects' 로 표시한다. */
function activeProjectTab(){
 if(memoVisible())return 'memo';
 if(backupVisible()){
   const t=document.getElementById('trash'),e=document.getElementById('export');
   if(t&&!t.classList.contains('hidden'))return 'trash';
   if(e&&!e.classList.contains('hidden'))return 'backup';
   return null;
 }
 if(music&&!music.classList.contains('hidden')&&!inPagerStage(music))return 'music';
 if(projectsVisible())return 'projects';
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
   memoReturn=null;hubReturn=null;
   return;
 }
 if(!projectMarkup){
   nav.innerHTML=[['projects','▱','프로젝트'],['memo','▤','메모'],['music','♫','음악'],['backup','▣','백업'],['trash','▤',p.projectType==='sns'?'타래 삭제':'휴지통']]
    .map(([id,ico,label])=>`<button type="button" data-studio-nav="${id}" aria-label="${label}"><span class="studioNavIcon">${ico}</span>${id==='trash'?`<span class="studioNavDualLabel"><span>내보내기</span><span>${label}</span></span>`:`<span>${label}</span>`}</button>`).join('');
   projectMarkup=true;
 }
 const first=nav.firstElementChild;
 const returnToProject=memoVisible();
 /* v4.4.2: 프로젝트 컨텍스트의 첫 탭은 메모·음악·백업·휴지통 어디에 있든 항상 '▱ 프로젝트' 다.
    (v3.8.3까지는 메모에만 프로젝트로 바뀌고 나머지 탭에서는 '홈'으로 바뀌어, 탭하면 프로젝트가 닫혔다.) */
 if(first){const action='projects',label='프로젝트';if(first.dataset.studioNav!==action){first.dataset.studioNav=action;first.setAttribute('aria-label',label);first.firstElementChild.textContent='▱';first.lastElementChild.textContent=label;}}
 setNavActive(returnToProject?'memo':activeProjectTab());
 const trash=nav.querySelector('[data-studio-nav="trash"] .studioNavDualLabel span:last-child');
 if(trash)trash.textContent=p.projectType==='sns'?'타래 삭제':'휴지통';
 nav.dataset.projectContext='yes';
}
window.studioSyncProjectNav=renderProjectNav;
function showOnly(sec){document.querySelectorAll('.tabsec').forEach(s=>s.classList.add('hidden'));sec?.classList.remove('hidden');window.scrollTo(0,0)}
/* v4.4.2: 프로젝트 홈(개요 · 작업 공간 허브 · 작업 공간 하위 메뉴) + 스크롤 위치를 스냅샷으로 잡는다. */
function captureHubState(){
 const p=project();if(!p||!projectsVisible())return null;
 const y=Math.max(0,Number(window.scrollY)||0);
 if(view.classList.contains('studioWorkspaceDetail')){
   const sub=view.querySelector('.subsec.studioWorkspaceActive');
   let key=sub&&sub.id?sub.id.replace(/^project/,''):'';if(key)key=key.charAt(0).toLowerCase()+key.slice(1);
   return {id:p.id,workspace:true,detail:true,sub:key,scrollY:y};
 }
 return {id:p.id,workspace:isWorkspace(),detail:false,sub:'',scrollY:y};
}
function rememberHubBeforeLeaving(){
 if(!projectsVisible())return;
 const st=captureHubState();if(st)hubReturn=st;
}
/* v4.4.2: 메모·음악·백업·휴지통에서 프로젝트로 복귀 — DOM 은 그대로 두고(마지막 개요/작업 공간 그대로) 보이기만 되돌린 뒤 저장한 스크롤로 내린다. */
function restoreHubState(st){
 const p=project();if(!p)return false;
 const live={id:p.id,workspace:isWorkspace(),detail:view.classList.contains('studioWorkspaceDetail'),sub:'',scrollY:Math.max(0,Number(window.scrollY)||0)};
 if(live.detail){const act=view.querySelector('.subsec.studioWorkspaceActive');let k=act&&act.id?act.id.replace(/^project/,''):'';if(k)k=k.charAt(0).toLowerCase()+k.slice(1);live.sub=k;}
 const s=(st&&st.id===p.id)?st:live;
 /* v4.4.2: 119 switchTo 의 active 상태를 'projects' 로 맞춰 둔다 — 나중에 184 가 closeProject 로 홈에 나갈 때
    119 close 래퍼(active==='projects' 일 때 switchTo('home'))가 홈 화면(studioHome)을 정상적으로 켜도록. */
 if(!projectsVisible()&&typeof window.studioSwitchPage==='function'){try{window.studioSwitchPage('projects');}catch(_){ }}
 showOnly(projects);view.classList.remove('hidden');document.getElementById('projectHome')?.classList.add('hidden');
 document.body.classList.add('studioDetail');
 document.body.classList.remove('studioProjectMusicContext','studioProjectBackupOnly');
 hubReturn=null;memoReturn=null;awayContext=null;window.__studioReturnToProject=null;
 try{window.__studioTrashReturned=false;}catch(_){ }
 if(s.detail&&s.sub){
   view.classList.remove('studioHubLanding');view.classList.add('studioWorkspaceDetail');
   const subId='project'+s.sub.charAt(0).toUpperCase()+s.sub.slice(1);
   view.querySelectorAll('.subsec').forEach(el=>el.classList.toggle('studioWorkspaceActive',el.id===subId));
   try{window.studioOpenWorkspaceSub&&window.studioOpenWorkspaceSub(s.sub);}catch(_){ }
 }else{
   if(view.classList.contains('studioWorkspaceDetail')||!view.classList.contains('studioHubLanding')){
     view.classList.remove('studioWorkspaceDetail');
     view.querySelectorAll('.subsec').forEach(el=>el.classList.remove('studioWorkspaceActive'));
     view.classList.add('studioHubLanding');
   }
   const want=s.workspace?'workspace':'overview';
   const tab=document.querySelector('#studioHubTabs [data-hub="'+want+'"]');
   if(tab&&!tab.classList.contains('active')){try{tab.click();}catch(_){ }}
 }
 renderProjectNav();
 const y=Math.max(0,Number(s.scrollY)||0);
 window.scrollTo(0,y);
 requestAnimationFrame(()=>{if(currentProjectId===p.id&&projectsVisible())window.scrollTo(0,y);});
 return true;
}
window.csV442ProjectNav={
 captureHubState:captureHubState,
 restoreHubState:restoreHubState,
 get hubReturn(){return hubReturn?{id:hubReturn.id,workspace:!!hubReturn.workspace,detail:!!hubReturn.detail,sub:hubReturn.sub||'',scrollY:Math.max(0,Number(hubReturn.scrollY)||0)}:null;},
 clear:function(){hubReturn=null;memoReturn=null;awayContext=null;window.__studioReturnToProject=null;try{window.__studioTrashReturned=false;}catch(_){ }}
};
function returnFromMemo(){
 const p=project();if(!p||!memoVisible())return false;
 const saved=memoReturn;memoReturn=null;hubReturn=null;awayContext=null;window.__studioReturnToProject=null;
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
   if(projectsVisible()){rememberHubBeforeLeaving();memoReturn={id:currentProjectId,scrollY:hubReturn?hubReturn.scrollY:window.scrollY};}
   else if(!memoReturn||memoReturn.id!==currentProjectId)memoReturn={id:currentProjectId,scrollY:hubReturn&&hubReturn.id===currentProjectId?hubReturn.scrollY:0};
   awayContext=null;window.__studioReturnToProject=null;
   document.body.classList.remove('studioProjectMusicContext','studioProjectBackupOnly');
   return;
 }
 if(action==='projects'&&memoVisible()){e.preventDefault();e.stopImmediatePropagation();returnFromMemo();return;}
 if(action!=='backup')document.body.classList.remove('studioProjectBackupOnly');
 if(action==='music'){
   rememberHubBeforeLeaving();
   awayContext=context();
   const c=awayContext.color||'#7b61a8';document.documentElement.style.setProperty('--studio-project-music-color',c);document.body.classList.add('studioProjectMusicContext');
   setTimeout(()=>{try{window.syncNativeMusicAppearance?.()}catch(_){ }},0);
   return; // core switchTo handles Music, while retaining currentProjectId.
 }
 if(action==='backup'){
   e.preventDefault();e.stopImmediatePropagation();rememberHubBeforeLeaving();awayContext=context();
   window.__studioReturnToProject=awayContext?{id:awayContext.id,workspace:!!awayContext.workspace,detail:false,subtab:''}:null;
   showOnly(backup);document.body.classList.remove('studioDetail','studioProjectMusicContext');document.body.classList.add('studioProjectBackupOnly');
   if(typeof openBackupTrashPane==='function')openBackupTrashPane('export');
   backup.querySelector('#export')?.classList.remove('hidden');backup.querySelector('#trash')?.classList.add('hidden');
   renderProjectNav();return;
 }
 if(action==='trash'){
   e.preventDefault();e.stopImmediatePropagation();rememberHubBeforeLeaving();awayContext=context();
   /* Keep a public return context because this handler stops later nav listeners. */
   window.__studioReturnToProject=awayContext?{id:awayContext.id,workspace:!!awayContext.workspace,detail:false,subtab:'',fromTrash:true}:null;
   showOnly(backup);document.body.classList.remove('studioDetail');if(typeof openBackupTrashPane==='function')openBackupTrashPane('trash');renderProjectNav();return;
 }
 if(action==='projects'){
   e.preventDefault();e.stopImmediatePropagation();
   /* v4.4.2: 첫 탭 '프로젝트' — 메모·음악·백업·휴지통 어디에 있었든 마지막 프로젝트 화면(개요/작업 공간 + 스크롤) 그대로 복귀. */
   if(view.classList.contains('studioWorkspaceDetail')&&!hubReturn){document.getElementById('studioWorkspaceBack')?.click();return;}
   restoreHubState(hubReturn);return;
 }
 if(action==='home'){
   if(currentProjectId){e.preventDefault();e.stopImmediatePropagation();restoreHubState(hubReturn);return;}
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
     if(restoreHubState(hubReturn))return 'handled';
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
/* v4.4.2: 프로젝트를 열고 닫을 때 프로젝트 복귀 스냅샷을 비운다(다른 프로젝트에 남은 스냅샷 재사용 방지). */
try{
 if(typeof window.openProject==='function'&&!window.openProject.__csV442ClearHub){
   const prevOpen=window.openProject;
   const wrappedOpen=function(){hubReturn=null;memoReturn=null;awayContext=null;return prevOpen.apply(this,arguments)};
   wrappedOpen.__csV442ClearHub=true;window.openProject=wrappedOpen;
 }
 if(typeof window.closeProject==='function'&&!window.closeProject.__csV442ClearHub){
   const prevClose=window.closeProject;
   const wrappedClose=function(){hubReturn=null;memoReturn=null;awayContext=null;return prevClose.apply(this,arguments)};
   wrappedClose.__csV442ClearHub=true;window.closeProject=wrappedClose;
 }
}catch(_){ }
// Re-render whenever opening/closing a project changes the project view.
new MutationObserver(()=>queueMicrotask(renderProjectNav)).observe(view,{attributes:true,attributeFilter:['class']});
new MutationObserver(()=>queueMicrotask(renderProjectNav)).observe(document.getElementById('projectHome'),{attributes:true,attributeFilter:['class']});
if(memo)new MutationObserver(()=>queueMicrotask(renderProjectNav)).observe(memo,{attributes:true,attributeFilter:['class']});
/* v3.8.3: 백업·휴지통·음악 화면 진입/이탈(또는 백업↔휴지통 패널 전환)에도 하단 active 표시를 맞춘다. */
[backup,music,document.getElementById('trash'),document.getElementById('export')].forEach(el=>{if(el)new MutationObserver(()=>queueMicrotask(renderProjectNav)).observe(el,{attributes:true,attributeFilter:['class']});});
renderProjectNav();
})();
