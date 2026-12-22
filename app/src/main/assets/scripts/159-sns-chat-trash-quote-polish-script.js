
(function(){
 const nav=document.querySelector('#backupTrash .backupTrashNav');
 const trash=document.getElementById('trash');
 const trashTab=document.getElementById('backupTrashTrashBtn');
 if(!nav||!trash||!trashTab||document.getElementById('snsChatTrashBtn'))return;
 const isSns=()=>!!currentProjectId&&currentProjectType()==='sns';
 const chatBtn=document.createElement('button');chatBtn.type='button';chatBtn.id='snsChatTrashBtn';chatBtn.textContent='채팅 소설 삭제';chatBtn.className='hidden';trashTab.after(chatBtn);
 const panel=document.createElement('div');panel.id='snsChatTrashPanel';panel.className='hidden';
 panel.innerHTML='<div class="toolbar"><h2>채팅 소설 삭제</h2><button type="button" class="danger" id="snsChatTrashDelete">선택 삭제</button></div><div class="trashScopeNote">삭제할 채팅 소설을 선택해 주세요. 채팅방을 삭제하면 해당 대화 기록도 함께 삭제됩니다.</div><div id="snsChatTrashRows" class="stack"></div>';
 trash.after(panel);
 const render=()=>{
  const rooms=(db.snsChatRooms||[]).filter(r=>r.project===currentProjectId);
  document.getElementById('snsChatTrashRows').innerHTML=rooms.length?rooms.map(r=>{
   const count=(db.snsChatMessages||[]).filter(m=>m.project===currentProjectId&&m.roomId===r.id).length;
   return '<label class="snsThreadTrashRow"><input type="checkbox" name="snsChatTrashPick" value="'+esc(r.id)+'"><span><span class="snsThreadTrashName">'+esc(r.name||'이름 없는 채팅방')+'</span><div class="meta">'+count+'개 대화 · 생성 '+fmt(r.created)+'</div></span></label>';
  }).join(''):'<div class="empty">삭제할 채팅 소설이 없습니다.</div>';
 };
 const sync=()=>{
  const on=isSns();document.body.classList.toggle('snsChatTrashProject',on);
  chatBtn.classList.toggle('hidden',!on);
  if(!on){panel.classList.add('hidden');chatBtn.classList.remove('active')}
 };
 const previousOpen=window.openBackupTrashPane;
 window.openBackupTrashPane=function(which){
  sync();
  if(which==='snsChatTrash'&&isSns()){
   document.getElementById('export')?.classList.add('hidden');
   trash.classList.add('hidden');
   document.getElementById('creativeThreadManager')?.classList.add('hidden');
   document.getElementById('backupTrashExportBtn')?.classList.remove('active');
   trashTab.classList.remove('active');
   document.getElementById('creativeThreadManageBtn')?.classList.remove('active');
   panel.classList.remove('hidden');chatBtn.classList.add('active');render();return;
  }
  panel.classList.add('hidden');chatBtn.classList.remove('active');
  return previousOpen.apply(this,arguments);
 };
 chatBtn.addEventListener('click',()=>window.openBackupTrashPane('snsChatTrash'));
 document.getElementById('snsChatTrashDelete').addEventListener('click',()=>{
  if(!isSns())return;
  const ids=new Set([...panel.querySelectorAll('input[name="snsChatTrashPick"]:checked')].map(x=>x.value));
  if(!ids.size)return alert('삭제할 채팅 소설을 선택해 주세요.');
  const rooms=(db.snsChatRooms||[]).filter(r=>r.project===currentProjectId&&ids.has(r.id));
  if(!rooms.length)return render();
  const count=(db.snsChatMessages||[]).filter(m=>m.project===currentProjectId&&ids.has(m.roomId)).length;
  if(!confirm('선택한 '+rooms.length+'개 채팅 소설과 대화 '+count+'개를 삭제할까요?'))return;
  db.snsChatRooms=db.snsChatRooms.filter(r=>!(r.project===currentProjectId&&ids.has(r.id)));
  db.snsChatMessages=(db.snsChatMessages||[]).filter(m=>!(m.project===currentProjectId&&ids.has(m.roomId)));
  for(const id of ids)try{localStorage.removeItem('creativeStudio:chatDraft:'+currentProjectId+':'+id)}catch(_){}
  persist();render();
 });
 const oldOpenProject=window.openProject;
 window.openProject=async function(){const result=await oldOpenProject.apply(this,arguments);sync();return result};
 const oldCloseProject=window.closeProject;
 window.closeProject=function(){const result=oldCloseProject.apply(this,arguments);sync();return result};
 const oldQuote=window.openSnsQuote;
 window.openSnsQuote=function(kind,id){
  const x=(db[kind]||[]).find(v=>v.id===id);
  if(!x)return alert('인용 원본을 찾을 수 없습니다.');
  const pr=projectById(x.project),title=quoteTitle(kind,x);
  const fields=[];const field=(label,value)=>{if(value!==undefined&&value!==null&&String(value).trim())fields.push('<span class="pill">'+esc(label)+' · '+esc(String(value))+'</span>')};
  if(kind==='settings'){field('분류',x.type);field('상태',x.status)}
  if(kind==='characters'){field('별칭',x.alias);field('나이',x.age);field('역할',x.role);field('상태',x.status);field('종족',db.settings?.find(v=>v.id===x.raceId)?.title);field('지역',db.settings?.find(v=>v.id===x.regionId)?.title)}
  if(kind==='relations'){field('유형',x.kind);field('상태',x.status)}
  if(kind==='stories'||kind==='serials'){field('상태',x.status);field('회차',x.episode)}
  if(x.tags)field('태그',x.tags);
  const body=String(x.body||x.note||x.desc||x.summary||'').trim();
  const safeBody=x.bodyHtml&&typeof sanitizeRich==='function'?sanitizeRich(x.bodyHtml):esc(body||'내용 없음').replace(/\n/g,'<br>');
  openModal('<div class="snsQuoteDetailPolished"><div class="snsQuoteDetailHeader"><div class="snsQuoteDetailTitle">'+esc(title)+'</div><div class="snsQuoteDetailMeta">'+esc(pr?.name||'프로젝트 없음')+' · '+esc(quoteKindLabel(kind))+'</div></div><div class="snsQuoteDetailContent">'+(fields.length?'<div class="detailSection"><div class="detailLabel">기본 정보</div><div class="chips">'+fields.join('')+'</div></div>':'')+'<div class="detailSection"><div class="detailLabel">내용</div><div class="detailBody snsQuoteDetailBody">'+safeBody+'</div></div></div><div class="snsQuoteDetailActions"><button type="button" onclick="closeModal()">닫기</button><button type="button" class="primary" id="snsQuoteDetailGo">해당 항목으로 이동</button></div></div>');
  document.getElementById('snsQuoteDetailGo')?.addEventListener('click',()=>window.goToSnsQuoteSource(kind,id));
 };
 sync();
})();
