
(function(){
 const view=document.getElementById('projectView'),hub=document.getElementById('studioHub'),backup=document.getElementById('backupTrash');
 if(!view||!hub||!backup)return;
 let trashOpen=false;
 const back=document.createElement('button');back.id='studioProjectTrashBack';back.type='button';back.textContent='← 작업 공간';
 backup.insertAdjacentElement('afterbegin',back);
 function closeTrash(){if(!trashOpen)return false;trashOpen=false;document.body.classList.remove('studioProjectTrashOpen');backup.classList.add('hidden');document.getElementById('projects')?.classList.remove('hidden');view.classList.remove('hidden');hub.querySelector('[data-hub="workspace"]')?.click();window.scrollTo(0,0);return true}
 function addButton(){
   const tabs=hub.querySelector('#studioHubTabs');if(!tabs)return;
   let btn=hub.querySelector('.studioWorkspaceTrash');
   const workspace=hub.querySelector('#studioHubTabs [data-hub="workspace"]')?.classList.contains('active');
   if(!workspace){btn?.remove();return}
   if(!btn){btn=document.createElement('button');btn.type='button';btn.className='studioWorkspaceTrash';hub.appendChild(btn)}
   const p=(db.projects||[]).find(x=>x.id===currentProjectId);
   btn.textContent=p?.projectType==='sns'?'타래 삭제':'휴지통';
 }
 hub.addEventListener('click',e=>{if(!e.target.closest('.studioWorkspaceTrash'))return;
   if(!currentProjectId)return;
   trashOpen=true;document.body.classList.add('studioProjectTrashOpen');
   document.getElementById('projects')?.classList.add('hidden');backup.classList.remove('hidden');
   if(typeof openBackupTrashPane==='function')openBackupTrashPane('trash');
   window.scrollTo(0,0);
 });
 back.addEventListener('click',closeTrash);
 const observer=new MutationObserver(addButton);observer.observe(hub,{childList:true,subtree:false});
 hub.addEventListener('click',e=>{if(e.target.closest('[data-hub]'))queueMicrotask(addButton)});
 addButton();
 const previousBack=window.handleNativeBack;
 window.handleNativeBack=function(){if(trashOpen){const modal=document.getElementById('modal');if(modal&&!modal.classList.contains('hidden'))return previousBack?.()||'handled';closeTrash();return 'handled'}return typeof previousBack==='function'?previousBack():'exit'};
 document.getElementById('studioBottomNav')?.addEventListener('click',e=>{if(trashOpen&&e.target.closest('[data-studio-nav]')){trashOpen=false;document.body.classList.remove('studioProjectTrashOpen')}} ,true);
})();
