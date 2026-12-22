
(function(){
  const SNS='sns';
  const isSseol=()=>studioCreativeType(currentProjectType())&&!studioSnsTabActive();
  const isCrossSns=()=>currentProjectType()===SNS||studioSnsTabActive();
  const activeScope=()=>isCrossSns()?'sns':'sseol';
  const snsHost=()=>document.getElementById(currentProjectType()===SNS?'projectRecent':isCrossSns()?'projectSns':'projectSseol');
  const snsEditorActive=()=>currentProjectType()===SNS||(studioCreativeType(currentProjectType())&&!!document.querySelector('#projectView .subtabs [data-subtab="sseol"].active,#projectView .subtabs [data-subtab="sns"].active'));

  if(!Array.isArray(db.socialPosts))db.socialPosts=[];
  if(!Array.isArray(db.socialThreads))db.socialThreads=[];
  let pendingQuote=null, pendingThreadLink=null, pendingDraft='', currentSnsThreadId='';
  const snsDraftKey=(pid,tid)=>'creativeStudio:snsDraft:'+pid+':'+tid;
  function storeSnsDraft(pid=currentProjectId,tid=currentSnsThreadId,text=pendingDraft){
    if(!pid||!tid)return;
    try{const key=snsDraftKey(pid,tid);if(text)localStorage.setItem(key,text);else localStorage.removeItem(key)}catch(_){}
  }
  function readSnsDraft(pid=currentProjectId,tid=currentSnsThreadId){
    try{return localStorage.getItem(snsDraftKey(pid,tid))||''}catch(_){return ''}
  }
  function captureSnsDraft(){
    const ta=document.getElementById('snsComposerText');
    if(ta){pendingDraft=ta.value;storeSnsDraft()}
  }
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')captureSnsDraft()});
  window.addEventListener('pagehide',captureSnsDraft);

  const quoteKinds=['settings','characters','relations','stories','serials'];
  const quoteKindLabel=k=>({settings:'설정',characters:'캐릭터',relations:'관계도',stories:'썰 / 장문',serials:'연재본'}[k]||k);
  const quoteTitle=(k,x)=>k==='characters'?(x?.name||'이름 없음'):(x?.title||x?.episode||'제목 없음');
  const quoteSnippet=(k,x)=>{
    if(!x)return '';
    if(k==='characters')return x.summary||x.memo||x.desc||x.profile||'';
    if(k==='relations')return x.note||x.desc||x.memo||'';
    return x.body||x.note||x.desc||x.summary||'';
  };
  const quoteDoc=(q)=>q&&studioCanReferenceProject(q.projectId)?((db[q.kind]||[]).find(x=>x.id===q.id&&x.project===q.projectId)):null;
  const quoteProject=(q)=>q?projectById(q.projectId):null;
  function socialThreads(pid=currentProjectId){return (db.socialThreads||[]).filter(t=>t.project===pid&&studioSocialScope(t)===activeScope()).sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0))}
  function ensureSocialThread(pid=currentProjectId){
    if(!pid)return null;if(!Array.isArray(db.socialThreads))db.socialThreads=[];
    let list=socialThreads(pid);
    if(!list.length){const t={id:uid(),project:pid,scope:activeScope(),name:'기본 타래',created:Date.now(),updated:Date.now()};db.socialThreads.push(t);for(const p of(db.socialPosts||[]))if(p.project===pid&&!p.threadId&&studioSocialScope(p)===activeScope())p.threadId=t.id;persist();list=[t]}
    else{const fallback=list[list.length-1];let changed=false;for(const p of(db.socialPosts||[]))if(p.project===pid&&!p.threadId&&studioSocialScope(p)===activeScope()){p.threadId=fallback.id;changed=true}if(changed)persist()}
    if(!currentSnsThreadId||!list.some(t=>t.id===currentSnsThreadId))currentSnsThreadId=list[0].id;
    return list.find(t=>t.id===currentSnsThreadId)||list[0];
  }
  function threadById(id){return (db.socialThreads||[]).find(t=>t.id===id)||null}
  function threadLinkHtml(id,pending=false){const t=threadById(id);if(!t)return `<div class="snsThreadLinkCard"><div class="snsThreadLinkHead">↗ 연결된 타래</div><div class="snsThreadEmptyNote">연결된 타래를 찾을 수 없습니다.</div></div>`;return `<div class="snsThreadLinkCard ${pending?'snsThreadLinkPending':''}" onclick="${pending?'':'switchSnsThread(\''+t.id+'\')'}"><div class="snsThreadLinkHead">↗ 다른 타래로 이동</div><div class="snsThreadLinkName">${esc(t.name||'이름 없는 타래')}</div>${pending?`<button type="button" class="danger" onclick="event.stopPropagation();clearSnsPendingThreadLink()">×</button>`:''}</div>`}
  function renderCreativeSnsLinks(host){
    const p=projectById(currentProjectId);if(!p||!host)return;
    const linked=(p.snsLinkedProjects||[]).map(id=>projectById(id)).filter(Boolean);
    const area=host.querySelector('.snsTopArea');if(!area)return;
    area.insertAdjacentHTML('afterend','<div class="card studioSnsLinks"><div class="toolbar"><b>연결된 프로젝트</b><button type="button" onclick="openCreativeSnsLinks()">연결 관리</button></div>'+ (linked.length?linked.map(q=>'<button type="button" class="studioSnsLinkedRow" data-creative-sns-project="'+esc(q.id)+'">'+esc(q.secretMode?'비공개 프로젝트':q.name||'프로젝트')+'<span>›</span></button>').join(''):'<div class="meta">같은 세계관의 다른 작품을 연결해 보세요.</div>')+'</div>');
    host.querySelectorAll('[data-creative-sns-project]').forEach(b=>b.onclick=()=>{captureSnsDraft();window.openProject(b.dataset.creativeSnsProject)});
  }
  window.openCreativeSnsLinks=function(){
    if(!studioSnsTabActive())return;
    const p=projectById(currentProjectId);if(!p)return;
    const chosen=new Set(p.snsLinkedProjects||[]);
    const candidates=(db.projects||[]).filter(q=>q.id!==p.id&&studioCreativeType(q.projectType)&&(!q.secretMode||chosen.has(q.id)));
    openModal('<div class="stack"><h2>프로젝트 연결</h2><div class="meta">다른 작품을 연결하면 해당 프로젝트의 자료를 인용할 수 있습니다. 연결을 해제해도 작성한 기록은 유지됩니다.</div>'+ (candidates.length?candidates.map(q=>'<label class="studioSnsLinkChoice"><input type="checkbox" data-creative-sns-link="'+esc(q.id)+'" '+(chosen.has(q.id)?'checked':'')+'><span>'+esc(q.secretMode?'비공개 프로젝트':q.name||'프로젝트')+(q.lockEnabled?' · 잠금':'')+'</span></label>').join(''):'<div class="empty">연결할 프로젝트가 없습니다.</div>')+'<div class="right"><button onclick="closeModal()">취소</button><button type="button" class="primary" id="saveCreativeSnsLinks">저장</button></div></div>');
    document.getElementById('saveCreativeSnsLinks').onclick=()=>{
      if(currentProjectId!==p.id)return;
      const before=p.snsLinkedProjects;
      const ids=[...document.querySelectorAll('#modalCard [data-creative-sns-link]:checked')].map(b=>b.dataset.creativeSnsLink);
      const missing=[...chosen].filter(id=>!candidates.some(q=>q.id===id));
      p.snsLinkedProjects=[...new Set([...ids,...missing])];
      try{persist()}catch(e){p.snsLinkedProjects=before;return alert('연결을 저장하지 못했습니다.')}
      closeModal();window.renderSnsProject();
    };
  };
  function socialThreadsCreated(pid=currentProjectId){return (db.socialThreads||[]).filter(t=>t.project===pid).sort((a,b)=>(a.created||0)-(b.created||0))}
  function socialPostsInThread(threadId,pid=currentProjectId){return (db.socialPosts||[]).filter(x=>x.project===pid&&x.threadId===threadId).sort((a,b)=>(a.created||0)-(b.created||0))}

  const _label=projectTypeLabel;
  projectTypeLabel=function(t){return ['advanced','general','short'].includes(t)?'작품':t===SNS?'SNS 프로젝트':_label(t)};

  const _visible=projectTypeVisibleTabs;
  projectTypeVisibleTabs=function(t){return t===SNS?['recent']:_visible(t)};

  const _stats=expandedProjectStatsHtml;
  expandedProjectStatsHtml=function(p){
    if(p?.projectType===SNS){const n=(db.socialPosts||[]).filter(x=>x.project===p.id).length;return `<div class="projectStats"><span class="statPill">기록 ${n}</span><span class="statPill">SNS</span></div>`}
    return _stats(p);
  };
  projectStatsHtml=expandedProjectStatsHtml;

  const _newProject=newProject;
  newProject=async function(p){
    let obj=p;if(typeof obj==='string'){try{obj=decodeObj(obj)}catch(_){}}obj=obj||{};
    const existing=obj.id?(db.projects||[]).find(x=>x.id===obj.id):null;
    const r=await _newProject(p);const card=document.getElementById('modalCard');if(!card)return r;
    let sel=document.getElementById('ptype');
    if(existing?.projectType===SNS&&sel){
      const locked=document.createElement('div');locked.className='projectTypeLocked';locked.textContent='SNS 프로젝트 (변경 불가)';
      const note=document.createElement('div');note.className='note projectTypeLockNote';note.textContent='SNS 프로젝트는 타임라인 기록 전용 유형으로 생성 후 변경할 수 없습니다.';
      sel.replaceWith(locked);locked.after(note);sel=null;
    }else if(!existing&&sel&&!sel.querySelector('option[value="sns"]')){
      const o=document.createElement('option');o.value=SNS;o.textContent='SNS 프로젝트';sel.appendChild(o);try{syncAppSelect(sel)}catch(_){ }
    }
    return r;
  };

  const _saveProject=saveProject;
  saveProject=async function(id){
    const old=(db.projects||[]).find(x=>x.id===id),requested=old?.projectType===SNS?SNS:(document.getElementById('ptype')?.value||'');
    /* 기존 SNS 수정 화면은 ptype을 잠금 문구로 바꾸므로, 기본 저장 함수가 general로 되돌리지 않게
       저장 순간에만 숨김 select를 제공한다. 기본 저장의 renderAll 한 번만 사용하고 별도 renderProjects는 하지 않는다. */
    let tempType=null;
    if(old?.projectType===SNS&&!document.getElementById('ptype')){
      tempType=document.createElement('select');tempType.id='ptype';tempType.style.display='none';
      tempType.innerHTML='<option value="sns" selected>SNS 프로젝트</option>';
      document.getElementById('modalCard')?.appendChild(tempType);
    }
    const r=await _saveProject(id);tempType?.remove();
    const d=(db.projects||[]).find(x=>x.id===id);if(!d)return r;
    if(requested===SNS||old?.projectType===SNS){d.projectType=SNS;d.projectTypeVersion=Math.max(Number(d.projectTypeVersion)||0,7);persist();}
    return r;
  };

  function resetSnsTabUi(){
    const btn=document.querySelector('[data-subtab="recent"]');if(btn)btn.textContent='최근';
    /* SNS에서 숨긴 동적 탭은 일반 프로젝트로 돌아올 때 반드시 복구한다. */
    document.getElementById('fix26HistoryTab')?.classList.remove('hidden');
  }
  const _openProject=openProject;
  openProject=async function(id){
    const previousId=currentProjectId;
    if(previousId!==id)resetCreativeSocialEditor();
    const r=await _openProject(id),p=projectById(id);if(currentProjectId!==id)return r;
    if(previousId!==id){currentSnsThreadId='';pendingDraft='';pendingQuote=null;pendingThreadLink=null;}
    resetSnsTabUi();
    document.body.classList.toggle('snsProjectActive',p?.projectType===SNS);
    if(p?.projectType===SNS){
      const btn=document.querySelector('[data-subtab="recent"]');if(btn){btn.textContent='SNS 기록';btn.classList.remove('hidden');btn.classList.add('active')}
      document.querySelectorAll('.subtabs button').forEach(b=>{if(b.dataset.subtab!=='recent')b.classList.add('hidden');else b.classList.remove('hidden')});
      document.querySelectorAll('.subsec').forEach(s=>s.classList.add('hidden'));document.getElementById('projectRecent')?.classList.remove('hidden');
      /* _openProject 내부 renderRecent가 이미 SNS 전용 renderSnsProject로 분기한다. 여기서 다시 렌더하지 않는다. */
    }
    return r;
  };
  const _closeProject=closeProject;
  closeProject=function(){
    const wasSns=currentProjectType()===SNS;
    captureSnsDraft();
    const r=_closeProject();
    currentSnsThreadId='';pendingThreadLink=null;
    /* fix30 round4: 공용 프로젝트 전환 지연을 제거했으므로 SNS 전용 상태도 즉시 정리한다. */
    resetSnsTabUi();document.body.classList.remove('snsKeyboardActive','snsProjectActive');
    if(wasSns){const trashTab=document.getElementById('backupTrashTrashBtn');if(trashTab)trashTab.textContent='휴지통';}
    return r;
  };

  function quoteHtml(q,pending=false){
    const x=quoteDoc(q),pr=quoteProject(q);if(!x||!pr)return `<div class="snsQuoteCard"><div class="snsQuoteHead">인용 자료 없음</div><div class="snsQuoteSnippet">원본이 삭제되었거나 찾을 수 없습니다.</div></div>`;
    return `<div class="snsQuoteCard ${pending?'snsQuotePending':''}" onclick="${pending?'':'openSnsQuote(\''+q.kind+'\',\''+q.id+'\')'}"><div class="snsQuoteHead">${esc(pr.name)} · ${esc(quoteKindLabel(q.kind))}</div><div class="snsQuoteTitle">${esc(quoteTitle(q.kind,x))}</div>${quoteSnippet(q.kind,x)?`<div class="snsQuoteSnippet">${esc(quoteSnippet(q.kind,x))}</div>`:''}${pending?`<button type="button" class="danger" onclick="event.stopPropagation();clearSnsPendingQuote()">×</button>`:''}</div>`;
  }

  let snsPendingImages=[];
  const snsImagesByPost=new Map();
  function snsImageIds(p){return Array.isArray(p.images)?p.images.slice(0,4):[]}
  async function hydrateSnsImages(root=document){const nodes=[...root.querySelectorAll('[data-sns-image-id]')];await Promise.all(nodes.map(async el=>{try{const data=await getFile(el.dataset.snsImageId);if(data)el.src=data}catch(_){}}))}
  function snsImageGrid(p){const ids=snsImageIds(p);return ids.length?'<div class="snsPostImages" data-count="'+ids.length+'">'+ids.map((id,i)=>'<img data-sns-image-id="'+esc(id)+'" onclick="openSnsImageViewer(\''+esc(p.id)+'\','+i+')" alt="첨부 이미지 '+(i+1)+'">').join('')+'</div>':''}
  window.openSnsImageViewer=async function(postId,index){const p=(db.socialPosts||[]).find(x=>x.id===postId);if(!p)return;const ids=snsImageIds(p);if(!ids.length)return;const viewer=document.createElement('div');viewer.className='snsImageViewer';viewer.innerHTML='<button aria-label="닫기" onclick="this.parentElement.remove()">×</button><img alt="확대 이미지">';document.body.appendChild(viewer);let current=index;let sequence=0;async function show(n){current=(n+ids.length)%ids.length;const ticket=++sequence;const data=await getFile(ids[current]);if(ticket===sequence&&viewer.isConnected)viewer.querySelector('img').src=data}let startX=null,startY=null;viewer.addEventListener('touchstart',e=>{if(e.touches.length!==1)return;startX=e.touches[0].clientX;startY=e.touches[0].clientY},{passive:true});viewer.addEventListener('touchend',e=>{if(startX===null||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;startX=null;startY=null;if(ids.length>1&&Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.2)show(current+(dx<0?1:-1))},{passive:true});viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.remove()});show(index)};
  function snsPendingImageHtml(){return snsPendingImages.length?'<div class="snsPendingImages">'+snsPendingImages.map((x,i)=>'<button type="button" onclick="removeSnsPendingImage('+i+')" title="이미지 제거"><img src="'+x.data+'"></button>').join('')+'</div>':''}
  window.removeSnsPendingImage=function(i){snsPendingImages.splice(i,1);renderSnsProject()};
  window.openSnsImagePicker=function(){pendingDraft=document.getElementById('snsComposerText')?.value||pendingDraft;openModal('<div class="stack"><h2>이미지 첨부</h2><button onclick="openSnsProjectImages()">프로젝트 이미지 자료</button><button onclick="document.getElementById(\'snsPhoneImageInput\').click()">휴대폰 이미지</button><input id="snsPhoneImageInput" type="file" accept="image/*" multiple style="display:none" onchange="addSnsPhoneImages(this.files)"><div class="right"><button onclick="closeModal()">닫기</button></div></div>')};
  window.openSnsProjectImages=function(){
    const projects=(db.projects||[]).filter(p=>studioSnsSourceAllowed(p.id)&&(db.images||[]).some(x=>x.project===p.id));
    openModal('<div class="stack"><h2>프로젝트 이미지 자료</h2><div class="snsQuoteDocList">'+(projects.length?projects.map(p=>'<button type="button" class="snsQuoteDoc" data-sns-source-project="'+esc(p.id)+'">'+esc(p.name||'이름 없는 프로젝트')+'</button>').join(''):'<div class="empty">인용할 이미지 자료가 없습니다.</div>')+'</div><div class="right"><button onclick="openSnsImagePicker()">뒤로</button></div></div>');
    document.querySelectorAll('[data-sns-source-project]').forEach(el=>el.onclick=()=>openSnsSourceProject(el.dataset.snsSourceProject));
  };
  window.openSnsSourceProject=function(projectId){
    const project=(db.projects||[]).find(p=>p.id===projectId&&studioSnsSourceAllowed(p.id));if(!project)return;
    const items=(db.images||[]).filter(x=>x.project===projectId);
    openModal('<div class="stack"><h2>'+esc(project.name||'프로젝트')+' · 이미지 자료</h2><div class="snsQuoteDocList">'+items.map(x=>'<button type="button" class="snsQuoteDoc" data-sns-source-item="'+esc(x.id)+'">'+esc(x.title||'제목 없는 이미지')+' <span class="meta">('+imageFileIds(x).length+'장)</span></button>').join('')+'</div><div class="right"><button onclick="openSnsProjectImages()">뒤로</button></div></div>');
    document.querySelectorAll('[data-sns-source-item]').forEach(el=>el.onclick=()=>openSnsSourceImageItem(projectId,el.dataset.snsSourceItem));
  };
  window.openSnsSourceImageItem=async function(projectId,itemId){
    const item=(db.images||[]).find(x=>x.id===itemId&&x.project===projectId&&studioSnsSourceAllowed(projectId));if(!item)return;
    const ids=imageFileIds(item),tiles=[];
    for(const id of ids){try{const data=await getFile(id);if(data)tiles.push({id,data})}catch(_){}}
    openModal('<div class="stack"><h2>'+esc(item.title||'이미지 선택')+'</h2><div class="snsSourceImageGrid">'+(tiles.length?tiles.map((x,i)=>'<button type="button" data-sns-source-index="'+i+'" aria-label="이미지 '+(i+1)+' 선택"><img src="'+x.data+'" alt="이미지 '+(i+1)+'"></button>').join(''):'<div class="empty">불러올 이미지가 없습니다.</div>')+'</div><div class="meta">사진을 선택하면 SNS 타래에 한 장씩 추가됩니다. (최대 4장)</div><div class="right"><button onclick="openSnsSourceProject(\''+esc(projectId)+'\')">뒤로</button><button onclick="closeModal();renderSnsProject()">선택 완료</button></div></div>');
    document.querySelectorAll('[data-sns-source-index]').forEach(el=>el.onclick=()=>{if(snsPendingImages.length>=4)return alert('이미지는 최대 4장입니다.');const chosen=tiles[Number(el.dataset.snsSourceIndex)];if(!chosen)return;snsPendingImages.push({data:chosen.data});el.disabled=true;el.classList.add('snsSourceSelected')});
  };
  window.addSnsPhoneImages=async function(files){const chosen=[...files].filter(f=>f.type.startsWith('image/'));if(chosen.length+snsPendingImages.length>4)return alert('이미지는 최대 4장입니다.');try{for(const f of chosen)snsPendingImages.push({data:await fileToData(f)});closeModal();setTimeout(renderSnsProject,210)}catch(e){alert('이미지를 불러오지 못했습니다.')}};
  function snsPostHtml(p){return `<article class="snsPost" data-sns-post="${p.id}"><div class="snsPostText">${esc(p.text||'')}</div>${p.quote?quoteHtml(p.quote):''}${p.threadLinkId?threadLinkHtml(p.threadLinkId):''}${snsImageGrid(p)}<div class="snsPostMeta">${fmt(p.updated||p.created)}</div><div class="snsPostActions"><button type="button" class="snsIconBtn snsLikeBtn ${p.liked?'liked':''}" title="좋아요" aria-label="좋아요" onclick="toggleSnsLike('${p.id}')">${p.liked?'♥':'♡'}</button><button type="button" class="snsIconBtn" title="복사" aria-label="복사" onclick="copySnsPost('${p.id}')">📋</button><button type="button" class="snsIconBtn" title="수정" aria-label="수정" onclick="editSnsPost('${p.id}')">✏️</button><button type="button" class="snsIconBtn danger" title="삭제" aria-label="삭제" onclick="deleteSnsPost('${p.id}')">🗑️</button></div></article>`}
  function refreshSnsTimeline(){const thread=ensureSocialThread(currentProjectId),host=snsHost()?.querySelector('.snsTimeline');if(!thread||!host)return;const posts=socialPostsInThread(thread.id,currentProjectId);host.innerHTML=posts.length?posts.map(snsPostHtml).join(''):'<div class="empty">이 타래에는 아직 기록이 없습니다. 아래에서 첫 기록을 남겨보세요.</div>';hydrateSnsImages(host);requestAnimationFrame(updateSnsJumpTopState)}
  // Keep keyboard state tied to actual viewport changes or composer focus.
  function setSnsKeyboardState(open){
    const active=!!open&&snsEditorActive();
    document.body.classList.toggle('snsKeyboardActive',active);
    const shell=snsHost()?.querySelector('.snsProjectShell');
    shell?.classList.toggle('snsKeyboardOpen',active);
    // Keep the project navigation visible above the keyboard, as in chat novels.
    const nav=document.getElementById('studioBottomNav');
    if(nav){nav.style.removeProperty('display');nav.style.removeProperty('visibility');if(shell)shell.style.setProperty('--studioNavClearance',(nav.getBoundingClientRect().height||90)+'px')}
    if(shell){shell.style.setProperty('--snsKeyboardInset','0px');const vv=window.visualViewport;const available=vv?.height||window.innerHeight;shell.style.setProperty('--snsEditorMaxHeight',Math.max(64,Math.floor(available*.25))+'px');}
  }
  function snsKeyboardIsOpen(){const vv=window.visualViewport;return !!(vv&&vv.height<(window.innerHeight||document.documentElement.clientHeight)*0.88)}
  function snsPageHasScroll(){const se=document.scrollingElement||document.documentElement,vv=window.visualViewport,visible=vv?vv.height:(window.innerHeight||document.documentElement.clientHeight);return !!se&&se.scrollHeight>visible+8}
  function updateSnsJumpTopState(){const btn=document.getElementById('snsJumpTopBtn');if(btn)btn.disabled=!snsPageHasScroll()}
  window.snsComposerScrollTop=function(){if(!snsEditorActive())return;const target=snsHost()?.querySelector('.snsTopArea');target?.scrollIntoView({block:'start',behavior:'smooth'});setTimeout(updateSnsJumpTopState,260)};
  if(!window.__snsJumpTopBound){window.__snsJumpTopBound=true;window.addEventListener('scroll',()=>{if(snsEditorActive())updateSnsJumpTopState()},{passive:true});window.addEventListener('resize',()=>{if(snsEditorActive())updateSnsJumpTopState()},{passive:true})}
  function ensureSnsComposerVisible(smooth=false){
    const ta=snsHost()?.querySelector('#snsComposerText'),composer=ta?.closest('.snsComposer');
    if(!composer)return;
    const vv=window.visualViewport,top=vv?.offsetTop||0,bottom=top+(vv?.height||window.innerHeight);
    const rect=composer.getBoundingClientRect(),nav=document.getElementById('studioBottomNav');
    const navRect=nav?.getBoundingClientRect();
    const limit=Math.min(bottom,navRect?.height?navRect.top:bottom)-10;
    const delta=rect.bottom>limit?rect.bottom-limit:rect.top<top+8?rect.top-(top+8):0;
    if(Math.abs(delta)>2)window.scrollBy({top:delta,behavior:smooth?'smooth':'auto'});
  }
  // Keep the newest post visible immediately above the sticky composer after publishing.
  function revealLatestSnsPost(){
    const timeline=snsHost()?.querySelector('.snsTimeline');
    const latest=timeline?.querySelector('.snsPost:last-of-type');
    const composer=snsHost()?.querySelector('.snsComposer');
    if(!latest||!composer)return;
    const postRect=latest.getBoundingClientRect();
    const composerRect=composer.getBoundingClientRect();
    const delta=postRect.bottom-(composerRect.top-12);
    if(delta>2)window.scrollBy({top:delta,behavior:'auto'});
  }
  function settleSnsComposerView(){if(!snsEditorActive()||document.activeElement?.id!=='snsComposerText'||!snsKeyboardIsOpen())return;setSnsKeyboardState(true);requestAnimationFrame(()=>ensureSnsComposerVisible());setTimeout(()=>ensureSnsComposerVisible(),160)}
  if(window.visualViewport&&!window.__snsViewportBound){
    window.__snsViewportBound=true;
    window.visualViewport.addEventListener('resize',()=>{if(!snsEditorActive())return;const focused=document.activeElement?.id==='snsComposerText',chatFocused=document.activeElement?.id==='chatNovelText';const keyboardOpen=snsKeyboardIsOpen()||focused||chatFocused;setSnsKeyboardState(keyboardOpen);if(focused&&keyboardOpen)settleSnsComposerView();if(chatFocused&&keyboardOpen){requestAnimationFrame(chatEnsureVisible);setTimeout(chatEnsureVisible,100)}});
    window.visualViewport.addEventListener('scroll',()=>{if(snsEditorActive()&&document.activeElement?.id==='snsComposerText')ensureSnsComposerVisible()},{passive:true});
  }

  window.renderSnsProject=function(){
    if(!snsEditorActive())return;
    if(!Array.isArray(db.socialPosts))db.socialPosts=[];if(!Array.isArray(db.socialThreads))db.socialThreads=[];
    const host=snsHost();if(!host)return;
    const currentThread=ensureSocialThread(currentProjectId),threads=socialThreads(currentProjectId);if(!currentThread)return;
    const posts=socialPostsInThread(currentThread.id,currentProjectId);
    const existingComposer=host.querySelector('#snsComposerText');
    if(existingComposer){pendingDraft=existingComposer.value;storeSnsDraft()}
    else pendingDraft=readSnsDraft(currentProjectId,currentThread.id);
    host.innerHTML=`<div class="snsProjectShell"><div class="snsTopArea"><h2 style="margin:0 0 4px">${isSseol()?'썰':'다른 프로젝트 인용'}</h2><div class="meta">타래를 나눠 기록하고, 글에서 다른 타래로 자유롭게 이동할 수 있습니다.</div></div><div class="snsThreadBar"><select id="snsThreadSelect" onchange="switchSnsThread(this.value)">${threads.map(t=>`<option value="${t.id}" ${t.id===currentThread.id?'selected':''}>${esc(t.name||'이름 없는 타래')}</option>`).join('')}</select><button type="button" onclick="openNewSnsThread()">＋ 새 타래</button></div><div class="snsTimeline">${posts.length?posts.map(snsPostHtml).join(''):'<div class="empty">이 타래에는 아직 기록이 없습니다. 아래에서 첫 기록을 남겨보세요.</div>'}</div><div class="snsComposer"><textarea id="snsComposerText" placeholder="기록을 남겨보세요...">${esc(pendingDraft)}</textarea>${pendingQuote?quoteHtml(pendingQuote,true):''}${pendingThreadLink?threadLinkHtml(pendingThreadLink,true):''}${snsPendingImageHtml()}<div class="snsComposerActions"><button type="button" class="snsQuoteBtn" onclick="openSnsQuotePicker()">＋ 자료 인용</button><button type="button" onclick="openSnsImagePicker()">▧ 이미지</button><button type="button" onclick="openSnsThreadLinkPicker()">↗ 타래 연결</button><button type="button" class="primary" onclick="saveSnsPost()">작성</button></div></div></div>`;
    if(studioSnsTabActive())renderCreativeSnsLinks(host);
    try{syncAppSelect(document.getElementById('snsThreadSelect'))}catch(_){ }
    const nav=document.getElementById('studioBottomNav');host.querySelector('.snsProjectShell')?.style.setProperty('--studioNavClearance',(nav?.getBoundingClientRect().height||90)+'px');
    const ta=document.getElementById('snsComposerText');if(ta){ta.oninput=()=>{pendingDraft=ta.value;storeSnsDraft()};ta.addEventListener('blur',()=>{setTimeout(()=>{if(document.activeElement?.id!=='snsComposerText'&&document.activeElement?.id!=='chatNovelText')setSnsKeyboardState(snsKeyboardIsOpen())},160)});ta.addEventListener('focus',()=>{setSnsKeyboardState(true);requestAnimationFrame(()=>requestAnimationFrame(()=>{settleSnsComposerView();updateSnsJumpTopState()}))})}hydrateSnsImages(host);requestAnimationFrame(updateSnsJumpTopState)
    const blurComposer=ev=>{if(!ev.target.closest('.snsComposer')){document.getElementById('snsComposerText')?.blur();setSnsKeyboardState(false)}};
    host.querySelector('.snsTopArea')?.addEventListener('pointerdown',blurComposer);host.querySelector('.snsThreadBar')?.addEventListener('pointerdown',blurComposer);host.querySelector('.snsTimeline')?.addEventListener('pointerdown',blurComposer);
    host.querySelector('.snsTopArea')?.addEventListener('touchstart',blurComposer,{passive:true});host.querySelector('.snsTimeline')?.addEventListener('touchmove',blurComposer,{passive:true});
  };


  /* Chat novel: isolated data and UI; SNS threads and posts remain unchanged. */
  if(!Array.isArray(db.snsChatRooms))db.snsChatRooms=[];
  if(!Array.isArray(db.snsChatMessages))db.snsChatMessages=[];
  let chatMode=false,chatRoomOpen=false,chatRoomId='',chatSide='left',chatQuote=null,chatDraft='',chatDraftProjectId='';
  const chatDraftKey=(pid,rid)=>'creativeStudio:chatDraft:'+pid+':'+rid;
  function saveChatDraft(){const pid=chatDraftProjectId||currentProjectId;const room=(db.snsChatRooms||[]).find(r=>r.project===pid&&r.id===chatRoomId)||(db.snsChatRooms||[]).find(r=>r.project===pid);if(!pid||!room)return;const ta=document.getElementById('chatNovelText');if(ta&&currentProjectId===pid)chatDraft=ta.value;try{if(chatDraft)localStorage.setItem(chatDraftKey(pid,room.id),chatDraft);else localStorage.removeItem(chatDraftKey(pid,room.id))}catch(_){}}
  function loadChatDraft(roomId){const room=roomId?chatRooms().find(r=>r.id===roomId):chatRoom();if(!room)return '';try{return localStorage.getItem(chatDraftKey(currentProjectId,room.id))||''}catch(_){return ''}}
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&chatMode)saveChatDraft()});
  window.addEventListener('blur',()=>{if(chatMode)saveChatDraft()});
  window.addEventListener('pagehide',()=>{if(chatMode)saveChatDraft()});
  // Capture the current chat draft before home/dashboard navigation removes the composer.
  document.addEventListener('click',e=>{if(chatMode&&document.getElementById('chatNovelText')&&e.target.closest('[data-studio-nav], #studioBottomNav, .crumb button'))saveChatDraft()},true);
  const chatDraftCloseProject=window.closeProject;
  window.closeProject=function(){if(chatMode&&document.getElementById('chatNovelText'))saveChatDraft();return chatDraftCloseProject.apply(this,arguments)};
  function resetCreativeSocialEditor(){
    captureSnsDraft();
    if(chatMode&&document.getElementById('chatNovelText'))saveChatDraft();
    chatMode=false;chatRoomOpen=false;chatRoomId='';chatDraftProjectId='';chatDraft='';chatQuote=null;
    currentSnsThreadId='';pendingDraft='';pendingQuote=null;pendingThreadLink=null;snsPendingImages=[];
    document.getElementById('projectSseol').innerHTML='';
    document.getElementById('projectSns').innerHTML='';
    setSnsKeyboardState(false);
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('#projectView .subtabs [data-subtab],#studioHub [data-hub-open],#studioHub [data-hub],#studioWorkspaceBack,#studioBottomNav [data-studio-nav]');
    if(!b)return;
    const key=b.dataset.subtab||b.dataset.hubOpen;
    const active=document.querySelector('#projectView .subtabs [data-subtab].active')?.dataset.subtab;
    if((active==='sseol'||active==='sns')&&key!==active){
      // Memo is a temporary detour: retain the editor and its pending attachments.
      if(b.dataset.studioNav==='memo'){captureSnsDraft();if(chatMode)saveChatDraft();setSnsKeyboardState(false);return;}
      resetCreativeSocialEditor();
    }
  },true);
  const chatRooms=()=>db.snsChatRooms.filter(r=>r.project===currentProjectId);
  const chatRoom=()=>chatRooms().find(r=>r.id===chatRoomId)||chatRooms()[0]||null;
  const chatCreativeTypes=['advanced','general','short','fanwork'];
  const chatCharacters=r=>r?.project===currentProjectId?(db.characters||[]).filter(c=>c.project===currentProjectId):[];
  const chatEsc=x=>esc(x==null?'':String(x));
  const chatQuoteKinds=['settings','characters','relations','stories','serials'];
  const chatKindLabel=k=>({settings:'설정',characters:'캐릭터',relations:'관계도',stories:'썰 / 장문',serials:'연재본'}[k]||k);
  const chatQuoteName=q=>{if(!studioCanReferenceProject(q.projectId))return '잠긴 자료';const x=(db[q.kind]||[]).find(v=>v.id===q.id&&v.project===q.projectId);return x?(x.name||x.title||x.episode||'이름 없음'):'원본 없음'};
  const chatAvatar=c=>'<span class="chatAvatar"'+(c?.portraitId?' data-chat-portrait="'+chatEsc(c.portraitId)+'"':'')+'>♙</span>';
  async function chatHydrate(){for(const el of document.querySelectorAll('[data-chat-portrait]')){try{const img=(db.images||[]).find(x=>x.id===el.dataset.chatPortrait);const id=el.dataset.chatPortrait;const data=id?await getFile(id):'';if(data&&el.isConnected){el.textContent='';const node=document.createElement('img');node.src=data;node.alt='캐릭터 프로필';el.appendChild(node)}}catch(_){}}}
  const chatQuoteCard=q=>q?'<button type="button" class="chatQuoteCard" data-chat-preview-kind="'+chatEsc(q.kind)+'" data-chat-preview-id="'+chatEsc(q.id)+'">▤ '+chatEsc(chatKindLabel(q.kind))+' · '+chatEsc(chatQuoteName(q))+' ›</button>':'';

  // Capture at most 20 messages per PNG, with an additional height limit for Android image viewers.
  window.captureSnsChatNovel=async function(){
    const room=chatRoom();if(!room)return alert('캡쳐할 채팅방을 선택해 주세요.');
    const messages=(db.snsChatMessages||[]).filter(m=>m.project===currentProjectId&&m.roomId===room.id).sort((a,b)=>a.created-b.created);
    if(!messages.length)return alert('캡쳐할 대화가 없습니다.');
    const btn=document.querySelector('.chatCaptureHeading button');if(btn?.disabled)return;
    if(btn){btn.disabled=true;btn.textContent='캡쳐 중...'}
    try{
      const width=900,pad=32,gap=18,avatar=62,bubbleMax=660,lineHeight=38,maxHeight=1800,maxPerPage=10;
      const measure=document.createElement('canvas').getContext('2d');measure.font='28px sans-serif';
      const wrap=(value,max)=>{const out=[];for(const paragraph of String(value||'').split('\n')){if(!paragraph){out.push('');continue}let line='';for(const ch of paragraph){if(line&&measure.measureText(line+ch).width>max){out.push(line);line=ch}else line+=ch}out.push(line)}return out.length?out:['']};
      const chars=chatCharacters(room),portraits=new Map();
      for(const m of messages){const c=chars.find(x=>x.id===m.characterId);if(!c?.portraitId||portraits.has(c.portraitId))continue;try{const data=await getFile(c.portraitId);if(data){const img=new Image();img.src=data;await img.decode();portraits.set(c.portraitId,img)}}catch(_){}}
      const blocks=[];
      for(const m of messages){
        const narration=m.side==='narration',c=chars.find(x=>x.id===m.characterId),name=m.characterName||c?.name||'캐릭터 없음';
        const textLines=wrap(m.text||'',narration?width-pad*2-90:bubbleMax-52);
        const quote=m.quote?chatKindLabel(m.quote.kind)+' · '+chatQuoteName(m.quote):'';
        const quoteLines=quote?wrap(quote,bubbleMax-92):[];
        // A single very long message can continue on the next image without truncation.
        let offset=0,first=true;
        while(offset<textLines.length){
          const availableLines=26;
          const lines=textLines.slice(offset,offset+availableLines);offset+=lines.length;
          const last=offset>=textLines.length;
          const qlines=last?quoteLines:[];
          const bubbleH=lines.length*lineHeight+32+(qlines.length?14+qlines.length*30+26:0);
          blocks.push({m,c,name,narration,lines,qlines,bubbleH,height:narration?bubbleH+12:Math.max(avatar,bubbleH+38),messageStart:first,continued:!first});
          first=false;
        }
      }
      const pages=[];let page=[],height=pad*2,count=0;
      for(const block of blocks){
        const increment=block.height+(page.length?gap:0);
        if(page.length&&(height+increment>maxHeight||(block.messageStart&&count>=maxPerPage))){
          pages.push(page);page=[];height=pad*2;count=0;
        }
        page.push(block);height+=block.height+(page.length>1?gap:0);
        if(block.messageStart)count++;
      }
      if(page.length)pages.push(page);
      const captures=[];
      const rounded=(ctx,x,y,w,h,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()};
      const write=(ctx,value,x,y,color,size=28,weight='400')=>{ctx.fillStyle=color;ctx.font=weight+' '+size+'px sans-serif';ctx.fillText(value,x,y)};
      for(let p=0;p<pages.length;p++){
        const items=pages[p],h=pad*2+items.reduce((n,b)=>n+b.height,0)+gap*(items.length-1);
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=Math.ceil(h);
        const ctx=canvas.getContext('2d');if(!ctx)throw Error('이미지 생성 기능을 사용할 수 없습니다.');
        ctx.fillStyle='#19171e';ctx.fillRect(0,0,width,h);ctx.textBaseline='top';
        let y=pad;
        for(const b of items){
          const right=b.m.side==='right';
          const textWidth=Math.max(...b.lines.map(line=>measure.measureText(line).width),80);
          const quoteWidth=b.qlines.length?Math.max(...b.qlines.map(line=>line.length*22))+100:0;
          const bw=b.narration?width-pad*2-28:Math.min(bubbleMax,Math.max(100,textWidth+52,quoteWidth));
          const bx=b.narration?pad+14:right?width-pad-avatar-18-bw:pad+avatar+18;
          if(!b.narration){
            const ax=right?width-pad-avatar:pad,img=b.c?.portraitId&&portraits.get(b.c.portraitId);
            ctx.save();ctx.beginPath();ctx.arc(ax+avatar/2,y+avatar/2,avatar/2,0,Math.PI*2);ctx.clip();
            if(img)ctx.drawImage(img,ax,y,avatar,avatar);else{ctx.fillStyle='#6c5a82';ctx.fillRect(ax,y,avatar,avatar)}ctx.restore();
            write(ctx,b.name+(b.continued?' (계속)':''),bx,y,'#c5bdce',21,'500');
          }
          const by=b.narration?y:y+38;
          rounded(ctx,bx,by,bw,b.bubbleH,23,b.narration?'#302b38':'#3b3449');
          let ty=by+16;
          for(const line of b.lines){if(b.narration){ctx.textAlign='center';write(ctx,line,bx+bw/2,ty,'#c5bdce');ctx.textAlign='start'}else write(ctx,line,bx+24,ty,'#f5f1fa');ty+=lineHeight}
          if(b.qlines.length){ty+=14;rounded(ctx,bx+18,ty,bw-36,b.qlines.length*30+26,12,'#514761');ty+=13;for(const line of b.qlines){write(ctx,line,bx+32,ty,'#e6d9fa',21);ty+=30}}
          y+=b.height+gap;
        }
        captures.push(canvas.toDataURL('image/png'));
        await new Promise(resolve=>setTimeout(resolve,30));
        canvas.width=0;canvas.height=0;
      }
      window.snsChatCaptureImages=captures;
      window.snsChatCaptureRoomName=room.name;
      window.snsChatCapturePage=0;
      window.showSnsChatCapturePreview();
    }catch(err){console.error('chat capture',err);alert('캡쳐 중 오류가 발생했습니다: '+(err?.message||err))}
    finally{if(btn){btn.disabled=false;btn.textContent='📷 캡쳐하기'}}
  };


  window.showSnsChatCapturePreview=function(){
    const images=window.snsChatCaptureImages||[];if(!images.length)return;
    const n=Math.max(0,Math.min(window.snsChatCapturePage||0,images.length-1));window.snsChatCapturePage=n;
    openModal('<div class="stack snsChatCapturePreview"><div class="toolbar"><h2 style="margin:0">채팅소설 캡쳐 미리보기</h2><span class="pill">총 '+images.length+'장</span></div><div class="meta">'+esc(window.snsChatCaptureRoomName||'채팅방')+' · '+(n+1)+' / '+images.length+'</div><div class="snsCaptureImageViewport"><img alt="채팅소설 이미지 미리보기" src="'+images[n]+'"></div><div class="snsCapturePager"><button type="button" id="snsCapturePrev" '+(n===0?'disabled':'')+'>이전</button><button type="button" id="snsCaptureNext" '+(n===images.length-1?'disabled':'')+'>다음</button></div><div class="snsCaptureActions"><button type="button" id="snsCaptureCancel">취소</button><button type="button" class="primary" id="snsCaptureSave">이미지 '+images.length+'장 저장</button></div></div>');
    document.getElementById('snsCapturePrev').onclick=()=>{window.snsChatCapturePage=n-1;window.showSnsChatCapturePreview()};
    document.getElementById('snsCaptureNext').onclick=()=>{window.snsChatCapturePage=n+1;window.showSnsChatCapturePreview()};
    document.getElementById('snsCaptureCancel').onclick=()=>{window.snsChatCaptureImages=null;closeModal()};
    document.getElementById('snsCaptureSave').onclick=async()=>{
      const button=document.getElementById('snsCaptureSave');button.disabled=true;button.textContent='저장 중...';
      try{
        for(let i=0;i<images.length;i++){
          const filename='채팅소설_'+(window.snsChatCaptureRoomName||'채팅방')+'_'+String(i+1).padStart(2,'0')+'.png';
          if(window.Android&&typeof Android.saveChatCapturePng==='function'){
            if(!Android.saveChatCapturePng(filename,images[i]))throw new Error((i+1)+'번째 이미지 저장 실패');
          }else appSaveDataUrl(images[i],filename);
          await new Promise(resolve=>setTimeout(resolve,250));
        }
        window.snsChatCaptureImages=null;closeModal();alert('이미지 '+images.length+'장의 저장을 요청했습니다.');
      }catch(e){button.disabled=false;button.textContent='다시 저장';alert('저장 중 오류: '+(e.message||e))}
    };
  };
  function chatMessagesHtml(r){
    const messages=db.snsChatMessages.filter(m=>m.roomId===r.id&&m.project===currentProjectId).sort((a,b)=>a.created-b.created);
    if(!messages.length)return '<div class="empty">아직 대화가 없습니다. 아래에서 첫 대화를 작성해 보세요.</div>';
    return messages.map(m=>{
      const c=chatCharacters(r).find(x=>x.id===m.characterId),name=m.characterName||c?.name||'캐릭터 없음';
      const content='<div class="chatText">'+chatEsc(m.text)+'</div>'+chatQuoteCard(m.quote);
      const actions='';const gesture=' data-chat-message-id="'+chatEsc(m.id)+'"';
      return m.side==='narration'?'<div class="chatNarration"'+gesture+'>'+content+'</div>':'<div class="chatMessage '+(m.side==='right'?'right':'left')+'"'+gesture+'>'+chatAvatar(c)+'<div class="chatMessageBody"><div class="chatName">'+chatEsc(name)+'</div><div class="chatBubble">'+content+'</div>'+actions+'</div></div>';
    }).join('');
  }
  function chatRender(){
    const host=snsHost();if(!host||!(isSseol()||currentProjectType()===SNS))return;
    const rooms=chatRooms(),r=chatRoomOpen?chatRoom():null;if(r){if(chatDraftProjectId!==currentProjectId||chatRoomId!==r.id){chatDraftProjectId=currentProjectId;chatRoomId=r.id;chatDraft=loadChatDraft(r.id)}else if(!document.getElementById('chatNovelText'))chatDraft=loadChatDraft(r.id);}
    /* v2.4.2: 제목·설명 아래에 [썰 기록] [채팅소설 만들기] 버튼이 오도록 순서 변경 */
    host.innerHTML='<div class="snsProjectShell chatNovelShell">'+
      '<div class="snsTopArea"><div class="chatCaptureHeading"><h2 style="margin:0">채팅소설</h2><button type="button" onclick="captureSnsChatNovel()">📷 캡쳐하기</button></div><div class="meta">현재 프로젝트의 등장인물로 채팅소설을 작성합니다.</div></div>'+
      '<div class="chatModeSwitch"><button type="button" onclick="switchSnsChatMode(false)">썰 기록</button><button type="button" class="primary">채팅소설 만들기</button></div>'+
      '<div class="snsThreadBar"><select id="chatRoomSelect" onchange="switchSnsChatRoom(this.value)">'+(rooms.length?rooms.map(x=>'<option value="'+chatEsc(x.id)+'" '+(x.id===r?.id?'selected':'')+'>'+chatEsc(x.name)+'</option>').join(''):'<option value="">채팅방 없음</option>')+'</select><button type="button" onclick="openNewSnsChatRoom()">＋ 새 채팅방</button></div>'+
      (r?'<div class="chatTimeline">'+chatMessagesHtml(r)+'</div>'+
      '<div class="snsComposer chatComposer"><div class="chatSideButtons"><button type="button" onclick="chooseSnsChatSide(\'left\')">'+chatEsc(chatCharacters(r).find(c=>c.id===r.leftId)?.name||'왼쪽 캐릭터')+'</button><button type="button" onclick="openSnsChatQuotePicker()">인용</button><button type="button" onclick="chooseSnsChatSide(\'narration\')">설명문</button><button type="button" onclick="chooseSnsChatSide(\'right\')">'+chatEsc(chatCharacters(r).find(c=>c.id===r.rightId)?.name||'오른쪽 캐릭터')+'</button></div>'+
      '<div class="meta" id="chatSelectedSide">'+chatEsc(chatSide==='narration'?'설명문':chatSide==='left'?(chatCharacters(r).find(c=>c.id===r.leftId)?.name||'왼쪽 캐릭터'):(chatCharacters(r).find(c=>c.id===r.rightId)?.name||'오른쪽 캐릭터'))+'</div><textarea id="chatNovelText" placeholder="대사 또는 설명문 작성...">'+chatEsc(chatDraft)+'</textarea><div id="chatQuotePending">'+chatQuoteCard(chatQuote)+'</div><button type="button" class="primary chatSubmit" onclick="saveSnsChatMessage()">작성</button></div>' :rooms.length?'<div class="chatRoomList">'+rooms.map(room=>'<button type="button" class="chatRoomListItem" onclick="switchSnsChatRoom(\''+chatEsc(room.id)+'\')"><strong>'+chatEsc(room.name)+'</strong></button>').join('')+'</div>':'<div class="empty">새 채팅방을 만들어 채팅소설을 작성해 주세요.</div>')+'</div>';
    const sel=document.getElementById('chatRoomSelect');try{if(sel)syncAppSelect(sel)}catch(_){}
    const ta=document.getElementById('chatNovelText');if(ta){ta.oninput=()=>{chatDraft=ta.value;saveChatDraft()};ta.addEventListener('focus',()=>{setSnsKeyboardState(true);requestAnimationFrame(chatEnsureVisible);setTimeout(chatEnsureVisible,200)});ta.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement?.id!=='snsComposerText'&&document.activeElement?.id!=='chatNovelText')setSnsKeyboardState(snsKeyboardIsOpen())},180))}
    chatHydrate();chatBindQuotePreviews();chatBindLongPress();
  }
  const _originalSnsChatRender=window.renderSnsProject;
  window.renderSnsProject=function(){
    if((isSseol()||currentProjectType()===SNS)&&chatMode&&snsEditorActive()){chatRender();return;}
    _originalSnsChatRender.apply(this,arguments);
    if(!(isSseol()||currentProjectType()===SNS)||!snsEditorActive())return;
    const shell=snsHost()?.querySelector('.snsProjectShell');
    /* v2.4.2: 제목·설명(snsTopArea) 아래, 타래 선택 줄 위에 [썰 기록] [채팅소설 만들기] 버튼 배치 */
    if(shell&&!shell.querySelector('.chatModeSwitch')){const sw='<div class="chatModeSwitch"><button type="button" class="primary">썰 기록</button><button type="button" onclick="switchSnsChatMode(true)">채팅소설 만들기</button></div>';const top=shell.querySelector('.snsTopArea');if(top)top.insertAdjacentHTML('afterend',sw);else shell.insertAdjacentHTML('afterbegin',sw);}
  };
  window.switchSnsChatMode=function(on){if(on&&!isSseol()&&currentProjectType()!==SNS)return;if(on===chatMode)return;if(on)captureSnsDraft();if(chatMode)saveChatDraft();if(on){if(!Array.isArray(db.snsChatRooms))db.snsChatRooms=[];if(!Array.isArray(db.snsChatMessages))db.snsChatMessages=[];}chatMode=!!on;chatRoomOpen=false;if(chatMode)chatDraftProjectId=currentProjectId;chatQuote=null;chatDraft=chatMode?loadChatDraft(chatRoom()?.id):'';setSnsKeyboardState(false);if(chatMode)chatRender();else window.renderSnsProject()};
  window.switchSnsChatRoom=function(id){if(!chatRooms().some(r=>r.id===id))return;saveChatDraft();chatRoomOpen=true;chatRoomId=id;chatDraftProjectId=currentProjectId;chatSide='left';chatDraft=loadChatDraft(id);chatQuote=null;chatRender()};
  window.openNewSnsChatRoom=function(){
    const p=projectById(currentProjectId);if(!p||!chatCreativeTypes.includes(p.projectType))return;
    openModal('<div class="stack"><h2>새 채팅방</h2><input id="chatNewName" placeholder="채팅방 이름 (예: 1화)"><div class="right"><button onclick="closeModal()">취소</button><button class="primary" onclick="createSnsChatRoom()">만들기</button></div></div>');
  };
  window.createSnsChatRoom=function(){
    const name=document.getElementById('chatNewName')?.value.trim(),sourceProject=currentProjectId;
    if(!name||!chatCreativeTypes.includes(projectById(sourceProject)?.projectType))return alert('채팅방 이름을 입력해 주세요.');
    const r={id:uid(),project:currentProjectId,sourceProject,name,leftId:'',rightId:'',created:Date.now()};
    saveChatDraft();db.snsChatRooms.push(r);chatRoomOpen=true;chatRoomId=r.id;chatDraftProjectId=currentProjectId;chatDraft='';chatQuote=null;persist();closeModal();setTimeout(chatRender,210);
  };
  function chatBindLongPress(){document.querySelectorAll('.chatNovelShell [data-chat-message-id]').forEach(el=>{let timer=null,x=0,y=0,triggered=false;const cancel=()=>{clearTimeout(timer);timer=null};el.addEventListener('touchstart',e=>{if(e.target.closest('.chatQuoteCard'))return;x=e.touches[0].clientX;y=e.touches[0].clientY;triggered=false;cancel();timer=setTimeout(()=>{triggered=true;chatMessageMenu(el.dataset.chatMessageId)},550)},{passive:true});el.addEventListener('touchmove',e=>{if(Math.abs(e.touches[0].clientX-x)>12||Math.abs(e.touches[0].clientY-y)>12)cancel()},{passive:true});el.addEventListener('touchend',cancel);el.addEventListener('touchcancel',cancel);el.addEventListener('contextmenu',e=>{e.preventDefault();cancel();if(!triggered)chatMessageMenu(el.dataset.chatMessageId)})})}
  function chatMessageMenu(id){if(!db.snsChatMessages.some(x=>x.id===id&&x.project===currentProjectId))return;openModal('<div class="stack"><h2>채팅 관리</h2><button type="button" id="chatManageEdit">수정</button><button type="button" id="chatManageDelete">삭제</button><div class="right"><button type="button" onclick="closeModal()">닫기</button></div></div>');document.getElementById('chatManageEdit').onclick=()=>{window.editSnsChatMessage(id)};document.getElementById('chatManageDelete').onclick=()=>{closeModal();setTimeout(()=>window.deleteSnsChatMessage(id),200)}}
  function chatBindQuotePreviews(){document.querySelectorAll('.chatNovelShell [data-chat-preview-kind]').forEach(el=>{el.onclick=()=>window.openSnsQuote(el.dataset.chatPreviewKind,el.dataset.chatPreviewId)})}
  function chatEnsureVisible(){
    const el=document.querySelector('.chatNovelShell .chatComposer');if(!el)return;
    const vv=window.visualViewport,top=vv?.offsetTop||0,bottom=top+(vv?.height||window.innerHeight),rect=el.getBoundingClientRect();
    const nav=document.getElementById('studioBottomNav');
    const navHeight=nav?.getBoundingClientRect().height||90;
    const limit=Math.min(bottom-10,nav?.getBoundingClientRect().top??bottom)-10;
    const delta=rect.bottom>limit?rect.bottom-limit:rect.top<top+8?rect.top-(top+8):0;
    if(Math.abs(delta)>2)window.scrollBy(0,delta);
  }
  function chatRevealLatest(){
    const timeline=document.querySelector('.chatNovelShell .chatTimeline');
    const latest=timeline?.lastElementChild,composer=document.querySelector('.chatNovelShell .chatComposer');
    if(!latest||!composer)return;
    const gap=12,delta=latest.getBoundingClientRect().bottom-(composer.getBoundingClientRect().top-gap);
    if(delta>2)window.scrollBy({top:delta,behavior:'auto'});
  }
  function chatRefresh(focus){chatRender();if(focus){document.getElementById('chatNovelText')?.focus({preventScroll:true});requestAnimationFrame(chatEnsureVisible)}}
  window.chooseSnsChatSide=function(side){
    const r=chatRoom();if(!r)return;
    chatDraft=document.getElementById('chatNovelText')?.value??chatDraft;
    if(side==='narration'){chatSide=side;chatRefresh(true);return}
    const chars=chatCharacters(r),groups=(db.characterGroups||[]).filter(g=>g.project===currentProjectId);
    const names=[...new Set([...groups.map(g=>g.name),...chars.map(c=>c.group||'').filter(Boolean)])];
    const selected=chars.filter(c=>c.id===r[side+'Id']);
    const quickPick=selected.length?'<div class="chatQuickCharacter"><div class="meta">현재 선택한 캐릭터</div>'+selected.map(c=>'<button type="button" class="snsQuoteDoc chatCharacterOption" data-character-id="'+chatEsc(c.id)+'">'+chatEsc(c.name||'이름 없음')+'</button>').join('')+'</div>':'';
    const groupBlock=name=>{const list=chars.filter(c=>(c.group||'')===name);return list.length?'<details class="snsQuoteCategory"><summary>'+chatEsc(name||'미분류')+' ('+list.length+')</summary><div class="snsQuoteDocList">'+list.map(c=>'<button type="button" class="snsQuoteDoc chatCharacterOption" data-character-id="'+chatEsc(c.id)+'">'+chatEsc(c.name||'이름 없음')+'</button>').join('')+'</div></details>':''};
    openModal('<div class="stack"><h2>'+(side==='left'?'왼쪽':'오른쪽')+' 캐릭터</h2>'+quickPick+names.map(groupBlock).join('')+groupBlock('')+(chars.length?'':'<div class="empty">등록된 캐릭터가 없습니다.</div>')+'<div class="right"><button onclick="closeModal()">닫기</button></div></div>');
    document.getElementById('modalCard').querySelectorAll('.chatCharacterOption').forEach(btn=>btn.addEventListener('click',()=>setSnsChatCharacter(side,btn.dataset.characterId)));
  };
  window.setSnsChatCharacter=function(side,id){
    const r=chatRoom(),c=r&&chatCharacters(r).find(x=>String(x.id)===String(id));
    if(!c){alert('캐릭터를 찾을 수 없습니다.');return}
    r[side+'Id']=c.id;chatSide=side;persist();closeModal();setTimeout(()=>chatRefresh(true),230);
  };
  window.openSnsChatQuotePicker=function(){
    const r=chatRoom();if(!r)return;
    chatDraft=document.getElementById('chatNovelText')?.value??chatDraft;
    const pr=projectById(currentProjectId);
    if(r.project!==currentProjectId)return;
    const sections=chatQuoteKinds.map(k=>{
      const docs=(db[k]||[]).filter(x=>x.project===currentProjectId);
      return docs.length?'<details class="snsQuoteCategory"><summary>'+chatKindLabel(k)+' <span class="meta">'+docs.length+'개</span></summary><div class="snsQuoteCategoryBody"><div class="snsQuoteDocList">'+docs.map(x=>'<button type="button" class="snsQuoteDoc chatQuoteOption" data-quote-kind="'+chatEsc(k)+'" data-quote-id="'+chatEsc(x.id)+'"><b>'+chatEsc(x.name||x.title||x.episode||'이름 없음')+'</b></button>').join('')+'</div></div></details>':'';
    }).join('');
    openModal('<div class="stack"><h2>자료 인용</h2><div class="note">현재 창작 프로젝트의 자료를 선택할 수 있습니다.</div><div class="snsQuoteProjectGroup"><div class="snsQuoteProjectHeader"><div class="snsQuoteProjectTitle">'+chatEsc(pr?.name||'현재 프로젝트')+'</div></div>'+ (sections||'<div class="empty">인용할 자료가 없습니다.</div>')+'</div><div class="right"><button onclick="closeModal()">닫기</button></div></div>');
    document.getElementById('modalCard').querySelectorAll('.chatQuoteOption').forEach(btn=>btn.addEventListener('click',()=>chooseSnsChatQuote(btn.dataset.quoteKind,btn.dataset.quoteId)));
  };
  window.chooseSnsChatQuote=function(kind,id){
    const r=chatRoom();if(!r||r.project!==currentProjectId||!chatQuoteKinds.includes(kind)||!(db[kind]||[]).some(x=>String(x.id)===String(id)&&x.project===currentProjectId)){alert('인용 자료를 찾을 수 없습니다.');return}
    chatQuote={kind,id,projectId:currentProjectId};closeModal();setTimeout(()=>chatRefresh(true),230);
  };
  window.saveSnsChatMessage=function(){
    const r=chatRoom();if(!r)return;const text=document.getElementById('chatNovelText')?.value.trim()||'';
    if(!text&&!chatQuote)return alert('대사, 설명문 또는 인용을 입력해 주세요.');
    const c=chatCharacters(r).find(x=>x.id===r[chatSide+'Id']);
    if(chatSide!=='narration'&&!c)return alert('먼저 캐릭터를 선택해 주세요.');
    db.snsChatMessages.push({id:uid(),project:currentProjectId,roomId:r.id,side:chatSide,characterId:c?.id||'',characterName:c?.name||'',text,quote:chatQuote?{...chatQuote}:null,created:Date.now()});
    chatDraft='';chatQuote=null;persist();const ta=document.getElementById('chatNovelText');if(ta)ta.value='';saveChatDraft();const pending=document.getElementById('chatQuotePending');if(pending)pending.innerHTML='';const timeline=document.querySelector('.chatNovelShell .chatTimeline');if(timeline){timeline.innerHTML=chatMessagesHtml(r);chatHydrate();chatBindQuotePreviews();chatBindLongPress()}if(ta){ta.focus({preventScroll:true});requestAnimationFrame(()=>{chatEnsureVisible();chatRevealLatest();setTimeout(()=>{chatEnsureVisible();chatRevealLatest()},120)})}
  };
  window.editSnsChatMessage=function(id){
    const m=db.snsChatMessages.find(x=>x.id===id&&x.project===currentProjectId);if(!m)return;
    openModal('<div class="stack"><h2>대사 수정</h2><textarea id="chatEditText">'+chatEsc(m.text)+'</textarea><div class="right"><button type="button" onclick="closeModal()">취소</button><button type="button" class="primary" id="chatEditSaveBtn">저장</button></div></div>');document.getElementById('chatEditSaveBtn')?.addEventListener('click',()=>window.saveSnsChatEdit(id));
  };
  window.saveSnsChatEdit=function(id){const m=db.snsChatMessages.find(x=>x.id===id&&x.project===currentProjectId);if(!m)return;const text=document.getElementById('chatEditText')?.value.trim()||'';if(!text&&!m.quote)return alert('내용을 입력해 주세요.');m.text=text;m.updated=Date.now();persist();closeModal();const room=chatRoom(),timeline=document.querySelector('.chatNovelShell .chatTimeline');if(room&&timeline){timeline.innerHTML=chatMessagesHtml(room);chatHydrate();chatBindQuotePreviews();chatBindLongPress()}else chatRender()};
  window.deleteSnsChatMessage=function(id){if(!confirm('이 대사를 삭제할까요?'))return;db.snsChatMessages=db.snsChatMessages.filter(x=>!(x.id===id&&x.project===currentProjectId));persist();chatRender()};
  const _openProjectChat=openProject;
  openProject=async function(id){if(chatMode)saveChatDraft();const r=await _openProjectChat.apply(this,arguments);chatMode=false;chatRoomId='';chatDraftProjectId='';chatDraft='';chatQuote=null;return r};
  const _closeProjectChat=closeProject;
  closeProject=function(){if(chatMode)saveChatDraft();chatMode=false;chatRoomId='';chatDraftProjectId='';chatDraft='';chatQuote=null;return _closeProjectChat.apply(this,arguments)};

  // SNS 프로젝트에서는 공용 '최근' 렌더가 타임라인을 덮어쓰지 않도록 최종 분기합니다.
  const _renderRecentForSns=renderRecent;
  renderRecent=function(){
    if(currentProjectType()===SNS){renderSnsProject();return;}
    return _renderRecentForSns.apply(this,arguments);
  };

  window.saveSnsPost=async function(){
    const ta=document.getElementById('snsComposerText'),text=String(ta?.value||'').trim(),thread=ensureSocialThread(currentProjectId);if(!text&&!pendingQuote&&!pendingThreadLink&&!snsPendingImages.length)return alert('내용을 입력하거나 이미지/자료/타래를 연결해 주세요.');
    const now=Date.now(),post={id:uid(),project:currentProjectId,scope:activeScope(),threadId:thread?.id||'',text,quote:pendingQuote?{...pendingQuote}:null,threadLinkId:pendingThreadLink||'',liked:false,created:now,updated:now,images:[]};try{for(const image of snsPendingImages){const id=uid();await putFile(id,image.data);post.images.push(id)}}catch(e){return alert('이미지 저장에 실패했습니다.')}snsPendingImages=[];document.querySelector('.snsComposer .snsPendingImages')?.remove();db.socialPosts.push(post);if(thread)thread.updated=now;pendingQuote=null;pendingThreadLink=null;pendingDraft='';storeSnsDraft(currentProjectId,thread?.id||'','');persist();refreshSnsTimeline();if(ta){ta.value='';ta.focus({preventScroll:true});try{ta.setSelectionRange(0,0)}catch(_){}}document.querySelector('.snsComposer .snsQuotePending')?.remove();document.querySelector('.snsComposer .snsThreadLinkPending')?.remove();setSnsKeyboardState(true);requestAnimationFrame(()=>requestAnimationFrame(()=>{const fresh=document.getElementById('snsComposerText');fresh?.focus({preventScroll:true});try{fresh?.setSelectionRange(0,0)}catch(_){ }settleSnsComposerView();revealLatestSnsPost();setTimeout(()=>{ensureSnsComposerVisible(false);revealLatestSnsPost();updateSnsJumpTopState()},160)}));
  };
  window.toggleSnsLike=function(id){const x=(db.socialPosts||[]).find(p=>p.id===id);if(!x)return;x.liked=!x.liked;x.updated=Date.now();persist();renderSnsProject()};
  window.copySnsPost=async function(id){const x=(db.socialPosts||[]).find(p=>p.id===id);if(!x)return;let text=x.text||'';if(x.quote){const q=quoteDoc(x.quote),pr=quoteProject(x.quote);if(q&&pr)text+=`${text?'\n\n':''}[인용] ${pr.name} · ${quoteKindLabel(x.quote.kind)} · ${quoteTitle(x.quote.kind,q)}`};if(x.threadLinkId){const t=threadById(x.threadLinkId);if(t)text+=`${text?'\n\n':''}[타래 이동] ${t.name}`};if(typeof copyPlainText==='function')return copyPlainText(text,'SNS 기록을 복사했습니다.');try{await navigator.clipboard.writeText(text);alert('SNS 기록을 복사했습니다.')}catch(_){alert('복사에 실패했습니다.')}};
  window.editSnsPost=function(id){const x=(db.socialPosts||[]).find(p=>p.id===id);if(!x)return;openModal(`<div class="stack"><h2>SNS 기록 수정</h2><textarea id="snsEditText" style="min-height:180px">${esc(x.text||'')}</textarea>${x.quote?quoteHtml(x.quote):''}${x.threadLinkId?threadLinkHtml(x.threadLinkId):''}<div class="right"><button onclick="closeModal()">취소</button><button class="primary" onclick="saveSnsPostEdit('${id}')">저장</button></div></div>`)};
  window.saveSnsPostEdit=function(id){const x=(db.socialPosts||[]).find(p=>p.id===id);if(!x)return;const text=v('snsEditText').trim();if(!text&&!x.quote&&!x.threadLinkId&&!snsImageIds(x).length)return alert('내용이 비어 있습니다.');x.text=text;x.updated=Date.now();persist();closeModal();renderSnsProject()};
  window.deleteSnsPost=function(id){const x=(db.socialPosts||[]).find(p=>p.id===id);if(!x||!confirm('이 SNS 기록을 삭제할까요?'))return;db.socialPosts=db.socialPosts.filter(p=>p.id!==id);persist();renderSnsProject()};
  const snsPreviousCollectBackupFileIds=window.collectBackupFileIds;
  if(typeof snsPreviousCollectBackupFileIds==='function')window.collectBackupFileIds=function(){const ids=new Set(snsPreviousCollectBackupFileIds.apply(this,arguments));for(const p of[...(db.socialPosts||[]),...(db.trash||[]).flatMap(t=>t?.kind==='project'?(t.data?.items?.socialPosts||[]):[])])for(const id of snsImageIds(p))ids.add(id);return [...ids]};
  window.clearSnsPendingQuote=function(){pendingQuote=null;renderSnsProject()};
  window.clearSnsPendingThreadLink=function(){pendingThreadLink=null;renderSnsProject()};
  window.switchSnsThread=function(id){if(!socialThreads().some(t=>t.id===id))return;captureSnsDraft();currentSnsThreadId=id;pendingDraft=readSnsDraft(currentProjectId,id);pendingThreadLink=null;renderSnsProject();setTimeout(()=>snsHost()?.scrollIntoView({block:'start'}),0)};
  window.openNewSnsThread=function(){pendingDraft=document.getElementById('snsComposerText')?.value||pendingDraft;openModal(`<div class="stack"><h2>새 타래</h2><input id="snsNewThreadName" placeholder="타래 이름"><div class="right"><button onclick="closeModal()">취소</button><button class="primary" onclick="createSnsThread()">만들기</button></div></div>`);setTimeout(()=>document.getElementById('snsNewThreadName')?.focus(),80)};
  window.createSnsThread=function(){captureSnsDraft();const name=String(document.getElementById('snsNewThreadName')?.value||'').trim();if(!name)return alert('타래 이름을 입력해 주세요.');if(!Array.isArray(db.socialThreads))db.socialThreads=[];const t={id:uid(),project:currentProjectId,scope:activeScope(),name,created:Date.now(),updated:Date.now()};db.socialThreads.push(t);currentSnsThreadId=t.id;pendingDraft=readSnsDraft(currentProjectId,t.id);persist();closeModal();setTimeout(renderSnsProject,210)};
  window.openSnsThreadLinkPicker=function(){pendingDraft=document.getElementById('snsComposerText')?.value||pendingDraft;const cur=ensureSocialThread(currentProjectId),list=socialThreads(currentProjectId).filter(t=>t.id!==cur?.id);openModal(`<div class="stack"><h2>다른 타래 연결</h2><div class="note">현재 글에서 이동할 타래를 선택합니다. 연결된 카드를 누르면 해당 타래로 이동합니다.</div>${list.length?`<div class="snsQuoteDocList">${list.map(t=>`<button type="button" class="snsQuoteDoc" onclick="chooseSnsThreadLink('${t.id}')"><b>↗ ${esc(t.name||'이름 없는 타래')}</b><div class="meta">${(db.socialPosts||[]).filter(p=>p.project===currentProjectId&&p.threadId===t.id).length}개 기록</div></button>`).join('')}</div>`:'<div class="empty">연결할 다른 타래가 없습니다. 먼저 새 타래를 만들어 주세요.</div>'}<div class="right"><button onclick="closeModal()">닫기</button></div></div>`)};
  window.chooseSnsThreadLink=function(id){if(!socialThreads().some(t=>t.id===id))return;pendingThreadLink=id;closeModal();setTimeout(renderSnsProject,210)};

  window.openSnsQuotePicker=function(){
    pendingDraft=document.getElementById('snsComposerText')?.value||pendingDraft;
    const internalQuote=!isCrossSns();
    const projects=(db.projects||[]).filter(p=>studioSnsSourceAllowed(p.id)&&studioCreativeType(p.projectType));
    const groups=projects.map(p=>{const parts=[];for(const k of quoteKinds){const arr=(db[k]||[]).filter(x=>x.project===p.id);if(!arr.length)continue;parts.push(`<details class="selectExportSubgroup"><summary>${esc(quoteKindLabel(k))} <span class="meta">${arr.length}</span></summary><div class="snsQuoteDocList">${arr.map(x=>`<button type="button" class="snsQuoteDoc" onclick="chooseSnsQuote('${p.id}','${k}','${x.id}')"><b>${esc(quoteTitle(k,x))}</b>${quoteSnippet(k,x)?`<div class="meta">${esc(String(quoteSnippet(k,x)).slice(0,100))}</div>`:''}</button>`).join('')}</div></details>`)}return parts.length?`<section class="snsQuoteProjectGroup"><b>${esc(p.name)}</b>${parts.join('')}</section>`:''}).filter(Boolean).join('');
    openModal(`<div class="stack"><h2>자료 인용</h2><div class="note">${isSseol()?'현재 프로젝트의 설정 · 캐릭터 · 관계도 · 장문 · 연재본을 인용할 수 있습니다.':'현재 프로젝트와 연결된 프로젝트의 설정 · 캐릭터 · 관계도 · 장문 · 연재본을 인용할 수 있습니다.'}</div>${groups||'<div class="empty">인용할 수 있는 자료가 없습니다.</div>'}<div class="right"><button onclick="closeModal()">닫기</button></div></div>`);
  };
  window.chooseSnsQuote=function(projectId,kind,id){if(!studioSnsSourceAllowed(projectId))return;const found=(db[kind]||[]).some(x=>x.id===id&&x.project===projectId);if(!found)return;pendingQuote={projectId,kind,id};closeModal();setTimeout(renderSnsProject,210)};
  window.openSnsQuote=function(kind,id){const x=(db[kind]||[]).find(v=>v.id===id);if(!x)return alert('인용 원본을 찾을 수 없습니다.');const pr=projectById(x.project),title=quoteTitle(kind,x);let body='';try{body=typeof itemText==='function'?itemText(kind,x):quoteSnippet(kind,x)}catch(_){body=quoteSnippet(kind,x)}body=String(body||'').trim();openModal(`<div class="stack"><div class="detailHead"><div><div class="detailTitle">${esc(title)}</div><div class="detailMeta">${esc(pr?.name||'프로젝트 없음')} · ${esc(quoteKindLabel(kind))}</div></div></div><div class="detailSection"><div class="detailLabel">인용 원본</div><div class="detailBody">${esc(body||'내용 없음').replace(/\n/g,'<br>')}</div></div><div class="right"><button onclick="closeModal()">닫기</button><button type="button" class="primary" onclick="goToSnsQuoteSource('${kind}','${id}')">해당 항목으로 이동</button></div></div>`)};
  window.goToSnsQuoteSource=async function(kind,id){
    const x=(db[kind]||[]).find(v=>v.id===id);
    if(!x||!projectById(x.project))return alert('인용 원본을 찾을 수 없습니다.');
    closeModal();
    if(currentProjectId!==x.project){
      await window.openProject(x.project);
      if(currentProjectId!==x.project)return;
    }
    const hubWorkspace=document.querySelector('#studioHubTabs [data-hub="workspace"]');
    if(hubWorkspace)hubWorkspace.click();
    const category=document.querySelector('#studioHub [data-hub-open="'+kind+'"]');
    if(category)category.click();
    else document.querySelector('#projectView .subtabs button[data-subtab="'+kind+'"]')?.click();
    await viewDoc(kind,id);
  };

  function snsExportPostText(p){let out=String(p.text||'').trim();if(p.quote){const q=quoteDoc(p.quote);out+=`${out?'\n':''}[인용] ${q?quoteTitle(p.quote.kind,q):'원본 없음'}`}if(p.threadLinkId){const t=threadById(p.threadLinkId);if(t)out+=`${out?'\n':''}[타래 이동] ${t.name}`;}return out}
  function snsThreadTxt(t){const posts=socialPostsInThread(t.id,t.project);return [`# ${t.name||'이름 없는 타래'}`,...posts.map(p=>`${snsExportPostText(p)}\n${fmt(p.updated||p.created)}`)].join('\n\n')}
  function snsProjectTxt(pid){const p=projectById(pid),threads=socialThreadsCreated(pid);return [`${p?.name||'SNS 프로젝트'}`,...threads.map(snsThreadTxt)].join('\n\n====================\n\n')}
  function snsPostPdfHtml(p){let extra='';if(p.quote){const q=quoteDoc(p.quote);extra+=`<div class="meta" style="margin-top:7px">인용 · ${esc(q?quoteTitle(p.quote.kind,q):'원본 없음')}</div>`}if(p.threadLinkId){const t=threadById(p.threadLinkId);if(t)extra+=`<div class="meta" style="margin-top:4px">타래 이동 · ${esc(t.name||'이름 없는 타래')}</div>`}return `<div class="projectEntry"><div class="bodyText">${esc(p.text||'').replace(/\n/g,'<br>')}</div>${extra}<div class="meta" style="margin-top:7px">${esc(fmt(p.updated||p.created))}</div></div>`}
  function snsThreadPdfHtml(t){const posts=socialPostsInThread(t.id,t.project);return `<section class="projectSection"><h2>${esc(t.name||'이름 없는 타래')}</h2>${posts.length?posts.map(snsPostPdfHtml).join(''):'<div class="meta">기록 없음</div>'}</section>`}
  function snsProjectPdfHtml(pid){const p=projectById(pid),threads=socialThreadsCreated(pid);return `<article class="pdfDoc"><header class="pdfHead"><div class="pdfEyebrow">SNS 프로젝트</div><h1>${esc(p?.name||'SNS 프로젝트')}</h1><p class="lead">타래 ${threads.length}개</p></header>${threads.map(snsThreadPdfHtml).join('')}</article>`}

  const _exportTxtSns=exportTxt;exportTxt=function(){if(currentProjectType()===SNS){const p=projectById(currentProjectId);if(!p)return;return appSaveBlob(new Blob(['\ufeff'+snsProjectTxt(currentProjectId)],{type:'text/plain;charset=utf-8'}),p.name+'.txt')}return _exportTxtSns.apply(this,arguments)};
  const _exportPdfSns=exportPdf;exportPdf=async function(){if(currentProjectType()===SNS){const p=projectById(currentProjectId);if(!p)return;return appPrint(p.name,snsProjectPdfHtml(currentProjectId))}return _exportPdfSns.apply(this,arguments)};

  const _renderSelectedExportSns=renderSelectedExport;renderSelectedExport=function(){const card=document.getElementById('selectedExportCard'),host=document.getElementById('selectExportGroups'),cat=document.getElementById('selectExportCategory'),tools=card?.querySelector('.selectExportTools'),head=card?.querySelector('h2'),note=card?.querySelector('.note'),btn=card?.querySelector('button.primary');if(currentProjectType()===SNS&&host){const threads=socialThreadsCreated(currentProjectId),selected=(currentSnsThreadId&&threads.some(t=>t.id===currentSnsThreadId)?currentSnsThreadId:threads[0]?.id)||'';if(head)head.textContent='타래 PDF';if(note)note.textContent='타래 하나를 선택해 해당 타래만 PDF로 저장합니다.';if(cat)cat.style.display='none';if(tools)tools.style.display='none';if(btn)btn.textContent='선택 타래 PDF로 저장';host.innerHTML=threads.length?`<div class="snsExportThreadRows">${threads.map(t=>`<label class="snsExportThreadRow"><input type="radio" name="snsThreadPdfPick" value="${t.id}" ${t.id===selected?'checked':''}><span><b>${esc(t.name||'이름 없는 타래')}</b><div class="meta">${socialPostsInThread(t.id,currentProjectId).length}개 기록 · 생성 ${fmt(t.created)}</div></span></label>`).join('')}</div>`:'<div class="empty">타래가 없습니다.</div>';return}if(head)head.textContent='선택 항목 PDF';if(note)note.textContent='카테고리를 고른 뒤 필요한 문서만 선택하여 하나의 PDF로 묶어 저장할 수 있습니다.';if(cat)cat.style.display='';if(tools)tools.style.display='';if(btn)btn.textContent='선택 항목 PDF로 저장';return _renderSelectedExportSns.apply(this,arguments)};
  const _exportSelectedPdfSns=exportSelectedPdf;exportSelectedPdf=async function(){if(currentProjectType()===SNS){const id=document.querySelector('input[name="snsThreadPdfPick"]:checked')?.value,t=threadById(id);if(!t)return alert('내보낼 타래를 선택해 주세요.');const p=projectById(currentProjectId);return appPrint(`${p?.name||'SNS'}_${t.name||'타래'}`,`<article class="pdfDoc"><header class="pdfHead"><div class="pdfEyebrow">SNS 타래</div><h1>${esc(p?.name||'SNS 프로젝트')}</h1></header>${snsThreadPdfHtml(t)}</article>`)}return _exportSelectedPdfSns.apply(this,arguments)};

  const _renderTrashSns=renderTrash;renderTrash=function(){if(currentProjectType()===SNS){const sec=document.getElementById('trash'),h=sec?.querySelector('.toolbar h2'),action=sec?.querySelector('.toolbar button.danger');sec?.querySelector('.trashScopeNote')?.remove();sec?.querySelector('.snsThreadTrashNote')?.remove();if(h)h.textContent='SNS 타래 삭제';if(action)action.textContent='선택 삭제';h?.closest('.toolbar')?.insertAdjacentHTML('afterend','<div class="trashScopeNote snsThreadTrashNote">삭제할 타래를 선택해 주세요. 타래를 삭제하면 그 안의 SNS 기록도 함께 삭제됩니다.</div>');const threads=socialThreadsCreated(currentProjectId);trashList.innerHTML=threads.length?threads.map(t=>`<label class="snsThreadTrashRow"><input type="checkbox" name="snsThreadTrashPick" value="${t.id}"><span><span class="snsThreadTrashName">${esc(t.name||'이름 없는 타래')}</span><div class="meta">${socialPostsInThread(t.id,currentProjectId).length}개 기록 · 생성 ${fmt(t.created)}</div></span></label>`).join(''):'<div class="empty">삭제할 타래가 없습니다.</div>';return}document.querySelector('.snsThreadTrashNote')?.remove();return _renderTrashSns.apply(this,arguments)};
  const _emptyTrashSns=emptyTrash;emptyTrash=async function(){if(currentProjectType()===SNS){const ids=[...document.querySelectorAll('input[name="snsThreadTrashPick"]:checked')].map(x=>x.value);if(!ids.length)return alert('삭제할 타래를 선택해 주세요.');const count=(db.socialPosts||[]).filter(p=>p.project===currentProjectId&&ids.includes(p.threadId)).length;if(!confirm(`선택한 ${ids.length}개 타래와 그 안의 기록 ${count}개를 삭제할까요?`))return;db.socialThreads=(db.socialThreads||[]).filter(t=>!(t.project===currentProjectId&&ids.includes(t.id)));db.socialPosts=(db.socialPosts||[]).filter(p=>!(p.project===currentProjectId&&ids.includes(p.threadId)));for(const p of(db.socialPosts||[]))if(p.project===currentProjectId&&ids.includes(p.threadLinkId))p.threadLinkId='';if(ids.includes(currentSnsThreadId))currentSnsThreadId='';persist();renderTrash();return}return _emptyTrashSns.apply(this,arguments)};

  const _trashProject=window.trashProject;
  window.trashProject=function(pid){
    const keys=['socialPosts','socialThreads','snsChatRooms','snsChatMessages'],items={};for(const k of keys)items[k]=(db[k]||[]).filter(x=>x.project===pid);const r=_trashProject.apply(this,arguments);const t=(db.trash||[]).find(x=>x.kind==='project'&&x.data?.project?.id===pid);if(t&&!(db.projects||[]).some(p=>p.id===pid)){t.data.items=t.data.items||{};for(const k of keys)if(items[k].length){t.data.items[k]=items[k];db[k]=(db[k]||[]).filter(x=>x.project!==pid)}persist()}return r;
  };

  const _restoreTrash=window.restoreTrash;
  window.restoreTrash=function(id){const t=(db.trash||[]).find(x=>x.id===id);if(t?.kind==='project'){studioUnifyCreativeData(db);for(const k of ['socialPosts','socialThreads','snsChatRooms','snsChatMessages'])if(!Array.isArray(db[k]))db[k]=[]}return _restoreTrash.apply(this,arguments)};
})();
