
(function(){
 const supported=new Set(['advanced','general','short','fanwork']);
 const nav=document.querySelector('#backupTrash .backupTrashNav');
 if(!nav||document.getElementById('creativeThreadManager'))return;
 nav.classList.add('creativeThreadNav');
 const exportBtn=document.getElementById('backupTrashExportBtn');
 const trashBtn=document.getElementById('backupTrashTrashBtn');
 const manageBtn=document.createElement('button');
 manageBtn.id='creativeThreadManageBtn';
 manageBtn.type='button';
 manageBtn.textContent='타래 관리';
 exportBtn.after(manageBtn);
 const pane=document.createElement('div');
 pane.id='creativeThreadManager';
 pane.className='hidden';
 pane.innerHTML='<div class="card stack"><h2>타래 관리</h2><div class="studioThreadKinds"><button type="button" data-thread-kind="sseol">썰타래</button><button type="button" data-thread-kind="sns">SNS타래</button><button type="button" data-thread-kind="chat">채팅 소설</button></div><div class="meta" id="creativeThreadNote"></div><div class="creativeThreadActions"><label><input id="creativeThreadSelectAll" type="checkbox"> 전체 선택</label><button id="creativeThreadDelete" type="button" class="danger">선택 삭제</button></div><div id="creativeThreadRows" class="stack"></div></div>';
 document.getElementById('trash').after(pane);
 const isSupported=()=>supported.has(currentProjectType())&&!!currentProjectId;
 const originalOpen=window.openBackupTrashPane;
 let manageKind='sseol';
 const kindName=()=>({sseol:'썰타래',sns:'SNS타래',chat:'채팅 소설'})[manageKind];
 const managedRows=()=>manageKind==='chat'?(db.snsChatRooms||[]).filter(t=>t.project===currentProjectId):(db.socialThreads||[]).filter(t=>t.project===currentProjectId&&studioSocialScope(t)===manageKind);
 function render(){
   const rows=document.getElementById('creativeThreadRows');
   const chat=manageKind==='chat',threads=managedRows();
   pane.querySelectorAll('[data-thread-kind]').forEach(b=>b.classList.toggle('active',b.dataset.threadKind===manageKind));
   document.getElementById('creativeThreadNote').textContent='선택한 '+kindName()+'와 내부 기록을 삭제합니다. 삭제한 기록은 복원할 수 없습니다.';
   rows.innerHTML=threads.length?threads.map(t=>{
     const count=chat?(db.snsChatMessages||[]).filter(p=>p.project===currentProjectId&&p.roomId===t.id).length:(db.socialPosts||[]).filter(p=>p.project===currentProjectId&&p.threadId===t.id).length;
     return '<label class="creativeThreadRow"><input type="checkbox" class="creativeThreadPick" value="'+esc(t.id)+'"><span><b>'+esc(t.name||'이름 없음')+'</b><div class="meta">'+count+(chat?'개 대화':'개 기록')+'</div></span></label>';
   }).join(''):'<div class="empty">관리할 '+kindName()+'가 없습니다.</div>';
   document.getElementById('creativeThreadSelectAll').checked=false;
 }
 pane.querySelectorAll('[data-thread-kind]').forEach(b=>b.onclick=()=>{manageKind=b.dataset.threadKind;render()});
 function open(which){
   const enabled=isSupported();
   manageBtn.classList.toggle('hidden',!enabled);
   if(!enabled&&which==='threads')which='export';
   if(which==='threads'){
     manageKind='sseol';
     document.getElementById('export').classList.add('hidden');
     document.getElementById('trash').classList.add('hidden');
     pane.classList.remove('hidden');
     exportBtn.classList.remove('active');
     trashBtn.classList.remove('active');
     manageBtn.classList.add('active');
     render();
   }else{
     pane.classList.add('hidden');
     manageBtn.classList.remove('active');
     if(typeof originalOpen==='function')originalOpen.call(window,which);
   }
 }
 window.openBackupTrashPane=function(which){return open(which)};
 manageBtn.addEventListener('click',()=>open('threads'));
 document.getElementById('creativeThreadSelectAll').addEventListener('change',e=>{
   pane.querySelectorAll('.creativeThreadPick').forEach(x=>x.checked=e.target.checked);
 });
 document.getElementById('creativeThreadDelete').addEventListener('click',()=>{
   if(!isSupported())return;
   const picked=new Set([...pane.querySelectorAll('.creativeThreadPick:checked')].map(x=>x.value));
   const ids=new Set(managedRows().filter(t=>picked.has(t.id)).map(t=>t.id)),pid=currentProjectId;
   if(!ids.size)return alert('삭제할 항목을 선택해 주세요.');
   const chat=manageKind==='chat',key=chat?'snsChatRooms':'socialThreads',dataKey=chat?'snsChatMessages':'socialPosts',ref=chat?'roomId':'threadId';
   const count=(db[dataKey]||[]).filter(p=>p.project===pid&&ids.has(p[ref])).length;
   if(!confirm('선택한 '+ids.size+'개 '+kindName()+'와 내부 기록 '+count+'개를 영구 삭제하시겠습니까?'))return;
   const previous=db[key],previousData=db[dataKey];
   db[key]=(previous||[]).filter(t=>!(t.project===pid&&ids.has(t.id)));
   db[dataKey]=(previousData||[]).filter(p=>!(p.project===pid&&ids.has(p[ref]))).map(p=>!chat&&p.project===pid&&ids.has(p.threadLinkId)?{...p,threadLinkId:''}:p);
   try{persist()}catch(e){db[key]=previous;db[dataKey]=previousData;return alert('삭제 내용을 저장하지 못했습니다.')}
   for(const id of ids)try{localStorage.removeItem('creativeStudio:'+(chat?'chatDraft':'snsDraft')+':'+pid+':'+id)}catch(_){}
   render();
 });
 // Project navigation may hide the original header; restore it for thread management.
 const refresh=()=>{
   const enabled=isSupported();
   manageBtn.classList.toggle('hidden',!enabled);
   if(pane.classList.contains('hidden'))return;
   if(!enabled)open('export');
 };
 document.addEventListener('click',e=>{
   if(e.target.closest('[data-studio-nav],.subtabs,[data-tab]'))setTimeout(refresh,0);
 },true);
 refresh();
})();
