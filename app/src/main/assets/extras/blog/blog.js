(function app(){
 const E=window.BlogEditor,isBlog=p=>p?.projectType==='blog';
 // Keep older migrated data locally, but only a separately created blog is active.
 const BLOG_STORE='standaloneBlogs';
 let activeBlogId='',opening=false;
 const allBlogs=()=>Array.isArray(db[BLOG_STORE])?db[BLOG_STORE]:[];
 const blogs=()=>allBlogs().filter(p=>typeof p?.id==='string'&&p.id.startsWith('standalone_blog_')).sort((a,b)=>(b.created||0)-(a.created||0)).slice(0,1);
 const project=()=>blogs().find(p=>p.id===activeBlogId)||null;
 const blogName=p=>String(p?.blog?.name||p?.name||'').trim()||'나만의 블로그';
 window.studioBlogEntranceName=()=>{const rows=blogs();return rows.length===1&&!rows[0].secretMode?blogName(rows[0]):'나만의 블로그'};
 function syncBlogEntranceName(){const title=document.querySelector('.studioBlogEntranceText strong');if(title)title.textContent=window.studioBlogEntranceName()}

 function normLock(x){
   if(!x||typeof x!=='object')return;
   const ok=!!x.lockEnabled&&typeof x.lockSalt==='string'&&x.lockSalt&&/^[0-9a-f]{64}$/i.test(String(x.lockHash||''));
   x.lockEnabled=ok;
   if(ok){x.lockSalt=String(x.lockSalt);x.lockHash=String(x.lockHash).toLowerCase();x.lockHint=String(x.lockHint==null?'':x.lockHint).replace(/\r?\n/g,' ').trim().slice(0,60)}
   else{x.lockSalt='';x.lockHash='';x.lockHint=''}
 }
 function migrateBlogs(d){
   if(!Array.isArray(d[BLOG_STORE]))d[BLOG_STORE]=[];
   for(const p of d[BLOG_STORE])if(p&&p.blog&&Array.isArray(p.blog.posts))for(const x of p.blog.posts){normLock(x);if(x.revision)normLock(x.revision)}
   const old=(d.projects||[]).filter(isBlog);
   const seen=new Set(d[BLOG_STORE].map(p=>p.id));
   for(const p of old)if(!seen.has(p.id)){d[BLOG_STORE].push(p);seen.add(p.id)}
   if(old.length)d.projects=d.projects.filter(p=>!isBlog(p));
   return d;
 }
 const previousNormalize=normalize;normalize=function(d){return migrateBlogs(previousNormalize(d))};
 const previousPersist=persist;persist=function(){migrateBlogs(db);return previousPersist.apply(this,arguments)};
 const needsMigration=(db.projects||[]).some(isBlog);
 migrateBlogs(db);
 if(needsMigration)try{persist()}catch(e){console.error(e);alert('블로그 이전 내용을 저장하지 못했습니다. 저장 공간을 확인해 주세요.')}
 const data=p=>{p.blog=p.blog&&typeof p.blog==='object'?p.blog:{};p.blog.posts=Array.isArray(p.blog.posts)?p.blog.posts:[];p.blog.categories=Array.isArray(p.blog.categories)?p.blog.categories:[];return p.blog};
 const root=document.createElement('section');root.id='blogRoot';root.hidden=true;document.body.appendChild(root);
 const $=s=>root.querySelector(s);let page='home',filter='',query='',editor=null,editing=null,preview=false;
 /* v4.5.1: 비밀글(4자리 PIN) — 이번에 연 글만 세션에서 열림, 화면을 떠나면 자동 재잠금 */
 const unlockedPosts=new Set();
 let selecting=false,selected=new Set(),press=null,suppressClickUntil=0,zipBusy=false,zipName='',restoreTarget='',restoreState=null;
 const FAVORITE_FILTER='__favorite__';const FAVORITE_NAME='★ 즐겨찾기';
 const AUTOSAVE_MS=120000;let autosaveTimer=0,editorDirty=false;
 const posts=()=>data(project()).posts,live=()=>posts().filter(x=>x.status==='published').sort((a,b)=>(b.published||b.updated)-(a.published||a.updated));
 const cats=()=>data(project()).categories,parents=()=>cats().filter(c=>!c.parentId||!cats().some(p=>p.id===c.parentId&&!p.parentId)),children=id=>cats().filter(c=>c.parentId===id),findCat=id=>cats().find(c=>c.id===id);
 const cat=id=>{const c=findCat(id);return c?(c.parentId&&findCat(c.parentId)?findCat(c.parentId).name+' / ':'')+c.name:'미분류'},opts=id=>'<option value="">미분류</option>'+parents().map(c=>`<option value="${esc(c.id)}" ${id===c.id?'selected':''}>${esc(c.name)}</option>${children(c.id).map(k=>`<option value="${esc(k.id)}" ${id===k.id?'selected':''}>　↳ ${esc(k.name)}</option>`).join('')}`).join('');
 const count=x=>E.plain(x.html).length.toLocaleString('ko-KR')+'자';
 function mediaIds(v){const out=new Set();const walk=x=>{if(!x||typeof x!=='object')return;if(x.blogMediaKind==='audio'&&x.internalMusicId)out.add(x.internalMusicId);if(x.blogMediaKind==='video'&&x.internalVideoId)out.add(x.internalVideoId);for(const y of Object.values(x))walk(y)};walk(v);return [...out]}
 window.cleanupBlogMedia=ids=>{const refs=collectReferencedInternalMusicIdsExp3();for(const id of ids||[])if(id&&!refs.has(id))try{Android.deleteInternalProjectMusic(id)}catch(_){}};
 function persistBlog(){project().updated=Date.now();persist()}
 function clearAutosave(){if(autosaveTimer){clearTimeout(autosaveTimer);autosaveTimer=0}}
 function dispose(){clearAutosave();editor?.dispose();editor=null;editing=null;preview=false;editorDirty=false}
 function go(p){if(zipBusy)return;clearSelection();unlockedPosts.clear();dispose();page=p;render()}
 function show(){root.hidden=false;document.body.classList.add('blogProjectActive');root.style.setProperty('--blog-accent',/^#[0-9a-f]{6}$/i.test(project().color||'')?project().color:'#7b61a8');filter='';query='';go('home')}
 function hide(){clearSelection();unlockedPosts.clear();dispose();root.hidden=true;root.innerHTML='';activeBlogId='';document.body.classList.remove('blogProjectActive')}
 async function openBlog(id){
   if(opening||zipBusy)return;
   opening=true;
   try{
     const initial=db;
     let p=blogs().find(x=>x.id===id);
     if(!p&&!blogs().length){
       const now=Date.now();p={id:'standalone_blog_'+uid(),projectType:'blog',projectTypeVersion:5,name:'나만의 블로그',desc:'',color:'#7b61a8',created:now,updated:now,blog:{posts:[],categories:[]}};
       allBlogs().push(p);try{persist()}catch(e){allBlogs().pop();throw e}
     }
     if(!p)return;
     if(p.lockEnabled&&(!window.requestStandaloneBlogPin||!(await window.requestStandaloneBlogPin(p))))return;
     if(db!==initial||!blogs().includes(p))return;
     activeBlogId=p.id;show();
   }catch(e){alert(e.message||'블로그를 열지 못했습니다.')}finally{opening=false}
 }
 window.studioOpenBlog=function(){if(opening||zipBusy||!root.hidden)return;return openBlog(blogs()[0]?.id)};
 const open=window.openProject;window.openProject=async function(){if(!root.hidden){if(zipBusy)return;if(editor&&!leaveEditor())return;hide()}return open.apply(this,arguments)};
 const back=window.handleNativeBack;window.handleNativeBack=function(){if(!root.hidden&&isBlog(project())){const m=document.getElementById('modal');if(m&&!m.classList.contains('hidden'))return back.apply(this,arguments);if(zipBusy)return'handled';if(editor&&!leaveEditor())return'handled';backPage();return'handled'}return back.apply(this,arguments)};
 function backPage(){if(zipBusy)return;if(selecting){clearSelection();syncSelection();return}if(preview){const id=editing?.id;if(id)edit(id)}else if(page==='home'){hide();window.studioSwitchPage?.('home')}else if(['settings','trash'].includes(page))go('manage');else go('home')}
 const head=(t,action='')=>`<header class="blogHeader"><button data-act="back" aria-label="뒤로">‹</button><b>${esc(t)}</b>${action}</header>`;
 const navIcon=k=>{const paths={"home":"M3 10 12 3l9 7v11h-7v-7h-4v7H3z","music":"M9 5 21 2v15a4 4 0 1 1-2-3.46V7l-8 2v10a4 4 0 1 1-2-3.46z","categories":"M2 5h8l2 3h10v12H2z","drafts":"M4 3h14l3 3v15H3V3zm2 3v12h12V7l-2-2H6zm2 0h7v5H8zm0 8h8v4H8z"};if(k==='manage')return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16M8 3v6M15 9v6M10 15v6"/></svg>';return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'};
 const nav=()=>`<nav class="blogNav">${[['home','홈'],['drafts','임시저장'],['categories','분류 관리'],['manage','관리']].map(([k,n])=>`<button data-go="${k}" class="${(page===k||k==='home'&&['read','editor'].includes(page)||k==='manage'&&['trash','settings'].includes(page))?'active':''}"><span class="blogNavIcon">${navIcon(k)}</span><span>${n}</span></button>`).join('')}</nav>`;
 // Resume without replacing a live editor or a playing video.
 let resumeTimer=0;
 window.refreshBlogViewport=function(){
   if(root.hidden||!isBlog(project())||zipBusy)return;
   root.hidden=false;document.body.classList.add('blogProjectActive');
   if(!root.querySelector('.blogHeader')||!root.querySelector('.blogMain')){
     const scroll=root.scrollTop,id=editing?.id||root.dataset.post;
     if(page==='editor'&&id){if(preview&&editing){article({...editing,...(editing.revision||{})},true)}else{edit(id)}}
     else if(page==='read'&&id){read(id);if(!root.querySelector('.blogMain'))go('home')}
     else{if(page==='editor'||page==='read')page='home';render()}
     root.scrollTop=scroll;
   }
   const nav=root.querySelector('.blogNav'),head=root.querySelector('.blogHeader'),dock=root.querySelector('.blogReadDock');
   if(nav)root.style.setProperty('--blog-nav-height',Math.ceil(nav.getBoundingClientRect().height)+'px');
   if(head)root.style.setProperty('--blog-editor-head',Math.ceil(head.getBoundingClientRect().height)+'px');
   if(dock)root.style.setProperty('--blog-read-dock-height',Math.ceil(dock.getBoundingClientRect().height)+'px');
   // Force a new compositing pass of the fixed-position blog surface.
   root.classList.add('blogResumePaint');void root.offsetHeight;
   requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.remove('blogResumePaint')));
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden)return;clearTimeout(resumeTimer);resumeTimer=setTimeout(()=>window.refreshBlogViewport(),80)});
 window.addEventListener('pageshow',()=>{if(!document.hidden)window.refreshBlogViewport()});
 function ensureNav(){if(!root.querySelector('.blogNav'))root.insertAdjacentHTML('beforeend',nav());const n=root.querySelector('.blogNav');if(n)root.style.setProperty('--blog-nav-height',Math.ceil(n.getBoundingClientRect().height)+'px')}
 function filterChips(){return `<div class="blogChips"><button data-filter="" class="${!filter?'active':''}">전체</button><button data-filter="${FAVORITE_FILTER}" class="${filter===FAVORITE_FILTER?'active':'blogFavoriteChip'}" aria-label="즐겨찾기">${FAVORITE_NAME}</button>${parents().map(c=>`<button data-filter="${esc(c.id)}" class="${filter===c.id||findCat(filter)?.parentId===c.id?'active':''}">${esc(c.name)}</button>`).join('')}</div>${filter&&(children(findCat(filter)?.parentId||filter).length)?`<div class="blogChips blogSubChips"><button data-filter="${esc(findCat(filter)?.parentId||filter)}" class="${!findCat(filter)?.parentId?'active':''}">전체</button>${children(findCat(filter)?.parentId||filter).map(c=>`<button data-filter="${esc(c.id)}" class="${filter===c.id?'active':''}">${esc(c.name)}</button>`).join('')}</div>`:''}`}
 function categoryRow(c){return `<div class="blogRow"><input value="${esc(c.name)}" aria-label="분류 이름"><button data-category-save="${esc(c.id)}">저장</button><button class="blogDanger" data-category-delete="${esc(c.id)}">삭제</button></div>`}
 function settingsModal(){
   const p=project(),b=data(p);let coverData=null,removeCover=false,reading=false;
   const color=/^#[0-9a-f]{6}$/i.test(p.color||'')?p.color:'#7b61a8';
   openModal('<div class="stack"><h2>블로그 설정</h2><label>블로그 이름<input id="blogName" value="'+esc(blogName(p))+'"></label><label>소개<textarea id="blogIntro">'+esc(b.intro??p.desc??'')+'</textarea></label><label>테마 색상<input type="color" id="blogThemeColor" value="'+color+'"></label><div class="blogSettingsCover"><small>대표 이미지</small><img id="blogCoverPreview" alt="대표 이미지" hidden><div class="row"><button id="blogCoverChoose" type="button">이미지 선택</button><button id="blogCoverRemove" type="button">이미지 제거</button></div><input id="blogCoverInput" type="file" accept="image/*" hidden></div><label class="checkRow"><input id="blogLockOn" type="checkbox" '+(p.lockEnabled?'checked':'')+'> 잠금 설정</label><div id="blogLockFields" '+(p.lockEnabled?'':'hidden')+'><input id="blogLockPin" type="password" inputmode="numeric" maxlength="8" placeholder="'+(p.lockEnabled?'새 번호 (변경할 때만)':'4~8자리 숫자')+'"><input id="blogLockConfirm" type="password" inputmode="numeric" maxlength="8" placeholder="번호 확인"><input id="blogLockHint" placeholder="비밀번호 힌트 (선택)" value="'+esc(p.lockHint||'')+'"></div><div class="right"><button onclick="closeModal()">취소</button><button class="primary" id="blogSettingsSave">저장</button></div></div>');
   const el=id=>document.getElementById(id),preview=el('blogCoverPreview'),save=el('blogSettingsSave'),input=el('blogCoverInput');
   const paint=d=>{if(!preview.isConnected)return;preview.hidden=!E.validImage(d);if(!preview.hidden)preview.src=d;else preview.removeAttribute('src')};
   if(p.coverImageId)getFile(p.coverImageId).then(d=>{if(!removeCover&&!coverData&&!reading)paint(d)}).catch(console.error);
   el('blogCoverChoose').onclick=()=>input.click();
   el('blogCoverRemove').onclick=()=>{if(reading)return;coverData=null;removeCover=true;input.value='';paint(null)};
   input.onchange=()=>{const file=input.files?.[0];if(!file)return;const reader=new FileReader();reading=true;save.disabled=true;reader.onload=()=>{reading=false;save.disabled=false;if(!E.validImage(reader.result))return alert('지원되는 이미지 파일을 선택해 주세요.');coverData=reader.result;removeCover=false;paint(coverData)};reader.onerror=()=>{reading=false;save.disabled=false;alert('이미지를 읽지 못했습니다.')};reader.readAsDataURL(file)};
   el('blogLockOn').onchange=()=>{el('blogLockFields').hidden=!el('blogLockOn').checked};
   save.onclick=async()=>{
     if(reading||save.disabled)return;
     const name=el('blogName').value.trim(),intro=el('blogIntro').value,theme=el('blogThemeColor').value,lock=el('blogLockOn').checked,pin=el('blogLockPin').value,confirmPin=el('blogLockConfirm').value,hint=el('blogLockHint').value.trim();
     if(!name)return alert('블로그 이름을 입력해 주세요.');
     if(lock&&(pin||!p.lockHash)&&(!/^\d{4,8}$/.test(pin)||pin!==confirmPin))return alert('4~8자리 숫자 번호와 번호 확인을 입력해 주세요.');
     save.disabled=true;let added='',old=null,oldBlog=null;
     try{
       let salt=p.lockSalt||'',hash=p.lockHash||'';
       if(lock&&(pin||!hash)){salt=window.studioBlogNewSalt();hash=await window.studioBlogPinDigest(pin,salt)}
       if(project()!==p||!save.isConnected)return;
       if(coverData){added='blog_cover_'+uid();await putFile(added,coverData)}
       if(project()!==p||!save.isConnected){if(added)await delFile(added);return}
       old={...p};oldBlog={...b};
       Object.assign(p,{name,desc:intro,color:theme,lockEnabled:lock,lockSalt:lock?salt:'',lockHash:lock?hash:'',lockHint:lock?hint:''});
       b.name=name;b.intro=intro;
       if(added||removeCover){p.coverImageId=added;p.specialCoverImageId=added}
       persistBlog();old=null;oldBlog=null;added='';
       root.style.setProperty('--blog-accent',theme);syncBlogEntranceName();closeModal();render();
     }catch(e){if(old){for(const k of Object.keys(p))if(!(k in old))delete p[k];Object.assign(p,old);for(const k of Object.keys(b))if(!(k in oldBlog))delete b[k];Object.assign(b,oldBlog)}if(added)try{await delFile(added)}catch(_){}alert(e.message||'블로그 설정을 저장하지 못했습니다.')}
     finally{save.disabled=false}
   };
 }
 function backupModal(){if(window.csBackupV290&&typeof window.csBackupV290.openBlogBackupModal==='function'){return window.csBackupV290.openBlogBackupModal()}alert('블로그 백업 창을 열 수 없습니다.')}
 window.csBlogLegacyRestore=function(file){return restoreBackup(file)};
 const LOCK_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
 function card(x,extra=''){const id=x.lockEnabled?'':E.files(x.html)[0];const locked=!!x.lockEnabled;return `<button class="blogPost${x.favorite?' blogPostFavorite':''}${locked?' blogPostLocked':''}${extra?' '+extra:''}" data-read="${esc(x.id)}"><span class="blogSelectMark" aria-hidden="true">✓</span><div><div class="blogPostHeading"><small>${esc(cat(x.category))}</small><div class="blogPostTitleLine">${x.favorite?'<span class="blogFavStar" role="img" aria-label="즐겨찾기">★</span>':''}${locked?`<span class="blogLockBadge">${LOCK_SVG}잠김</span>`:''}<strong>${esc(x.title||'제목 없음')}</strong></div></div>${locked?'<p class="blogPostLockedNote">비밀글 · 4자리 PIN을 입력하면 내용을 볼 수 있어요</p>':`<p>${esc(E.plain(x.html,true).slice(0,110))}</p>`}<small>${esc(fmt(x.published||x.updated))}${locked?' · 비밀글':''}</small></div>${id?`<img data-blog-file="${esc(id)}" alt="">`:''}</button>`}
 function visiblePosts(){const q=query.toLowerCase();return live().filter(x=>{const inFilter=!filter||(filter===FAVORITE_FILTER?!!x.favorite:(x.category===filter||findCat(x.category)?.parentId===filter));const hay=[x.title,x.tags].concat(x.lockEnabled?[]:[E.plain(x.html)]).join(' ').toLowerCase();return inFilter&&(!q||hay.includes(q))})}
 function catGroupOf(x){const c=findCat(x.category);if(!c)return{parent:null,sub:null};if(!c.parentId)return{parent:c,sub:null};const p=findCat(c.parentId);if(p&&!p.parentId)return{parent:p,sub:c};return{parent:c,sub:null}}
 function groupedPosts(normal){const map=new Map();for(const x of normal){const{parent,sub}=catGroupOf(x);const key=parent?parent.id:'__none__';if(!map.has(key))map.set(key,{key,parent:parent||null,name:parent?parent.name:'미분류',direct:[],subs:new Map()});const g=map.get(key);if(sub){if(!g.subs.has(sub.id))g.subs.set(sub.id,{cat:sub,posts:[]});g.subs.get(sub.id).posts.push(x)}else g.direct.push(x)}const groups=[],seen=new Set();for(const p of parents())if(map.has(p.id)){groups.push(map.get(p.id));seen.add(p.id)}for(const [k,g] of map)if(k!=='__none__'&&!seen.has(k))groups.push(g);if(map.has('__none__'))groups.push(map.get('__none__'));for(const g of groups){const order=[],used=new Set();if(g.parent)for(const c of children(g.parent.id))if(g.subs.has(c.id)){order.push(g.subs.get(c.id));used.add(c.id)}for(const [k,s] of g.subs)if(!used.has(k))order.push(s);g.subOrder=order}return groups}
 function groupHtml(g){const count=g.direct.length+g.subOrder.reduce((n,s)=>n+s.posts.length,0),isNone=g.key==='__none__',hasSub=g.subOrder.length>0;return `<section class="blogCatGroup${isNone?' blogCatGroupNone':''}${hasSub?' blogCatGroupWithSub':''}" data-cat-group="${esc(g.key)}"><div class="blogCatGroupHead"><span class="blogCatGroupName">${esc(g.name)}</span><small class="blogCatGroupCount">${count}</small></div><div class="blogCatGroupBody${hasSub?' blogCatGroupLine':''}">${g.direct.map(x=>card(x)).join('')}${g.subOrder.map(s=>`<div class="blogSubGroup"><div class="blogSubGroupLabel">${esc(s.cat.name)}</div><div class="blogSubGroupPosts">${s.posts.map(x=>card(x,'blogSubPost')).join('')}</div></div>`).join('')}</div></section>`}
 function listHtml(arr){if(!arr.length)return '<div class="blogEmpty">게시글이 없습니다.</div>';const fav=arr.filter(x=>x.favorite),normal=arr.filter(x=>!x.favorite);let html='';if(fav.length)html+=`<div class="blogFavSection">${normal.length?`<div class="blogFavSectionLabel"><span class="blogFavStar" aria-hidden="true">★</span>즐겨찾기<small>${fav.length}</small></div>`:''}${fav.map(x=>card(x)).join('')}</div>`;if(fav.length&&normal.length)html+='<div class="blogFavDivider" role="separator" aria-label="즐겨찾기 구역 구분선"></div>';if(normal.length)html+=`<div class="blogCatList">${groupedPosts(normal).map(groupHtml).join('')}</div>`;return html}
 function list(){const l=$('#blogList');if(!l)return;const arr=visiblePosts(),ids=new Set(arr.map(x=>x.id));for(const id of selected)if(!ids.has(id))selected.delete(id);l.innerHTML=listHtml(arr);E.hydrate(l);syncSelection()}
 function clearSelection(){selecting=false;selected.clear();cancelPress()}
 function cancelPress(){if(press){clearTimeout(press.timer);press=null}}
 function syncSelection(){root.classList.toggle('blogSelecting',selecting&&page==='home');root.querySelectorAll('.blogPost').forEach(el=>{const on=selected.has(el.dataset.read);el.classList.toggle('blogSelected',on);if(selecting)el.setAttribute('aria-pressed',String(on));else el.removeAttribute('aria-pressed')});const old=$('.blogBulkBar');if(!selecting||page!=='home'){old?.remove();return}const html=`<div class="blogBulkBar"><b>${selected.size}개 선택</b><div><button data-act="bulk-cancel">취소</button><button data-act="bulk-all">전체선택</button><button class="blogDanger" data-act="bulk-delete" ${selected.size?'':'disabled'}>삭제</button></div></div>`;if(old)old.outerHTML=html;else root.insertAdjacentHTML('beforeend',html)}
 root.addEventListener('pointerdown',e=>{if(page!=='home'||selecting||zipBusy||e.button!==0)return;const card=e.target.closest('.blogPost');if(!card)return;cancelPress();const id=card.dataset.read;press={x:e.clientX,y:e.clientY,id:e.pointerId,timer:setTimeout(()=>{selecting=true;selected.add(id);suppressClickUntil=Date.now()+900;cancelPress();syncSelection()},500)}});
 root.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)cancelPress()});
 for(const type of ['pointerup','pointercancel','pointerleave'])root.addEventListener(type,()=>cancelPress());
 root.addEventListener('contextmenu',e=>{if(e.target.closest('.blogPost'))e.preventDefault()});
 function render(){const p=project();if(!isBlog(p)){hide();return}const b=data(p);
 if(page==='home'){root.innerHTML=head(blogName(p))+`<main class="blogMain">${p.coverImageId?'<img class="blogCover" id="blogCover" alt="" hidden>':''}<h1>${esc(blogName(p))}</h1>${(b.intro??p.desc)?`<p>${esc(b.intro??p.desc)}</p>`:''}<section class="blogPostsBox"><h2>게시글</h2><input id="blogSearch" placeholder="제목, 내용, 태그 검색" value="${esc(query)}"><div id="blogFilters">${filterChips()}</div><div id="blogList"></div></section></main><button class="blogFab" data-act="new">+ 새 글</button>`+nav();const cover=$('#blogCover');if(cover)getFile(p.coverImageId).then(d=>{if(cover.isConnected&&E.validImage(d)){cover.src=d;cover.hidden=false}}).catch(console.error);list();$('#blogSearch').oninput=e=>{query=e.target.value;list()}}
 else if(page==='drafts'){const drafts=posts().filter(x=>x.status==='draft'||(x.status==='published'&&x.revision)).sort((a,b)=>b.updated-a.updated);root.innerHTML=head('임시저장')+`<main class="blogMain blogDraftMain ${drafts.length?'':'blogDraftEmptyMain'}">${drafts.length?drafts.map(x=>`<div class="blogRow"><button data-edit="${esc(x.id)}">${esc(x.revision?.title||x.title||'제목 없음')}<small>${esc(fmt(x.updated))}</small></button><button data-draft-delete="${esc(x.id)}">삭제</button></div>`).join(''):'<div class="blogEmpty blogDraftEmpty">임시저장 글이 없습니다.</div>'}</main><div class="blogDraftFooter"><button class="primary" data-act="new">+ 새 글</button></div>`+nav();}
 else if(page==='categories')root.innerHTML=head('분류 관리')+`<main class="blogMain"><section class="blogPanel"><h3>기본 분류</h3><div class="blogRow blogPinnedRow"><input value="${FAVORITE_NAME}" disabled aria-label="기본 분류 이름"><span class="blogPinnedTag">고정</span></div><small class="blogPinnedNote">즐겨찾기는 모든 글을 모아 보는 기본 대분류입니다. 이름 변경·삭제는 할 수 없습니다.</small></section><section class="blogPanel"><h3>대분류 추가</h3><div class="blogRow"><input id="blogNewCategory" placeholder="새 대분류 이름"><button data-act="category-add">추가</button></div></section>${parents().map(c=>`<section class="blogPanel"><small>대분류</small>${categoryRow(c)}<div class="blogSubCategories"><small>중분류</small>${children(c.id).map(categoryRow).join('')}<div class="blogRow"><input placeholder="새 중분류 이름"><button data-sub-add="${esc(c.id)}">추가</button></div></div></section>`).join('')}</main>`+nav();
 else if(page==='manage')root.innerHTML=head('관리')+`<main class="blogMain blogManageMain"><section class="blogPanel blogManageProfile"><h3>블로그 설정</h3><div class="blogManagePreview"><div class="blogManageProfileIcon" aria-hidden="true">✎</div><div class="blogManageProfileText"><small>블로그 이름</small><strong>${esc(blogName(p))}</strong><small>소개</small><p>${esc((b.intro??p.desc)||'등록된 소개가 없습니다.')}</p></div></div><div class="blogManageGrid"><button class="wide" data-act="settings-modal"><span>⚙️</span>블로그 설정</button></div></section><section class="blogPanel blogManageStorage"><h3>데이터 관리</h3><div class="blogManageNote">블로그 설정과 글, 첨부 이미지·음악·영상을 백업하거나 복원할 수 있습니다.</div><div class="blogManageGrid"><button class="wide" data-act="backup-modal"><span>💾</span>블로그 백업 &amp; 복원</button><button class="wide blogDanger" data-go="trash"><span>🗑️</span>휴지통</button></div></section></main>`+nav();
 else if(page==='settings')root.innerHTML=head('블로그 설정')+`<main class="blogMain"><label>블로그 이름<input id="blogName" value="${esc(blogName(p))}"></label><label>소개<textarea id="blogIntro">${esc(b.intro??p.desc??'')}</textarea></label><button data-act="settings-save">저장</button></main>`;
 else if(page==='trash'){const trashed=posts().filter(x=>x.status==='trash');root.innerHTML=head('휴지통')+`<main class="blogMain blogTrashMain">${trashed.map(x=>`<div class="blogRow"><b>${esc(x.title||'제목 없음')}</b><button data-restore="${esc(x.id)}">복원</button><button data-delete="${esc(x.id)}">영구 삭제</button></div>`).join('')||'<div class="blogEmpty">휴지통이 비어 있습니다.</div>'}</main><div class="blogTrashFooter"><button class="blogDanger" data-act="trash-all" ${trashed.length?'':'disabled'}>전체 삭제</button></div>`;}
 ensureNav();if(page==='drafts'||page==='trash'){const n=root.querySelector('.blogNav');if(n)root.style.setProperty('--blog-draft-nav-height',Math.ceil(n.getBoundingClientRect().height)+'px')}root.scrollTop=0}
 function edit(id){
   let x=id?(editing&&editing.id===id?editing:posts().find(z=>z.id===id)):null;
   if(x&&x.lockEnabled&&!unlockedPosts.has(x.id)){
     if(window.csBlogTools&&typeof window.csBlogTools.openPostPrompt==='function'){
       window.csBlogTools.openPostPrompt(x,function(){unlockedPosts.clear();unlockedPosts.add(x.id);edit(id)});
     }
     return;
   }
   if(x&&x.lockEnabled)unlockedPosts.add(x.id);
   if(!x){x={id:uid(),title:'',html:'',tags:'',category:'',favorite:false,status:'draft',created:Date.now(),updated:Date.now()};}
   dispose();editing=x;page='editor';editorDirty=false;
   root.innerHTML=head('글 작성')+'<main class="blogMain blogEditorMain"><div id="blogEditorHost"></div><div class="blogActions"><button data-act="preview">미리보기</button><button data-act="draft">임시저장</button><button class="primary" data-act="publish">게시하기</button></div></main>'+nav();
   root.scrollTop=0;const n=$('.blogNav'),header=$('.blogHeader');root.style.setProperty('--blog-nav-height',Math.ceil(n.getBoundingClientRect().height)+'px');root.style.setProperty('--blog-editor-head',Math.ceil(header.getBoundingClientRect().height)+'px');
   const h=$('#blogEditorHost');editor=E.mount(h,x.revision||x,opts((x.revision||x).category));
   setSaveStatus(isPersistedEditing()?'변경 후 2분 간격으로 자동 저장됩니다':'작성하면 2분 간격으로 자동 저장됩니다');
   h.addEventListener('blogchange',()=>{editorDirty=true;scheduleAutosave()});
 }
 function setSaveStatus(text){const el=$('#blogSaveStatus');if(el)el.textContent=text}
 function currentDraft(){try{return editor?editor.read():null}catch(_){return null}}
 function isBlankDraft(v){if(!v)return true;const html=v.html||'';return !String(v.title||'').trim()&&!String(v.tags||'').trim()&&!String(E.plain(html)).trim()&&E.files(html).length===0&&!(v.media&&v.media.length)}
 function isPersistedEditing(){return !!(editing&&posts().includes(editing))}
 function saveDraft(mode){
   if(!editor||!editing)return false;
   const v=editor.read(),added=!isPersistedEditing();
   if(added&&isBlankDraft(v)){clearAutosave();if(mode!=='auto')setSaveStatus('내용을 입력하면 임시저장할 수 있어요');return false;}
   const old=mediaIds(editing);
   if(editing.status==='published')editing.revision=v;else Object.assign(editing,v);
   editing.updated=Date.now();
   if(added)posts().push(editing);
   try{persistBlog()}catch(e){if(added){const arr=posts(),k=arr.indexOf(editing);if(k>=0)arr.splice(k,1)}throw e}
   window.cleanupBlogMedia(old);
   clearAutosave();editorDirty=false;
   setSaveStatus(mode==='auto'?'자동 저장됨':'임시저장됨');
   return true;
 }
 function scheduleAutosave(){
   if(!editor||!editing)return;
   const v=currentDraft();
   if(!isPersistedEditing()&&isBlankDraft(v)){setSaveStatus('내용을 입력하면 2분 간격으로 자동 저장됩니다');return;}
   setSaveStatus('수정됨 · 2분 간격 자동 저장');
   if(autosaveTimer)return;
   autosaveTimer=setTimeout(()=>{autosaveTimer=0;try{if(editorDirty&&editor&&editing)saveDraft('auto')}catch(e){setSaveStatus('저장 실패: '+e.message)}},AUTOSAVE_MS);
 }
 function leaveEditor(){
   if(!editor||!editing)return true;
   if(!editorDirty)return true;
   const v=currentDraft();
   if(isBlankDraft(v)){clearAutosave();return true;}
   if(confirm('저장하지 않은 내용이 있습니다. 임시저장할까요?'))return saveDraft('manual')!==false;
   return confirm('저장하지 않고 나가면 지금까지 쓴 내용이 사라집니다. 나갈까요?');
 }
 // v3.1.11: 분류가 있는 글은 같은 최상위 대분류(직속 + 하위 중분류 전부) 안에서만 이전/다음 글 이동, 미분류 글은 전체 글 기준.
 function navRoot(x){const c=findCat(x.category);if(!c)return null;const p=c.parentId?findCat(c.parentId):null;return p&&!p.parentId?p:c}
 function navList(x){const all=live(),root=navRoot(x);if(!root)return all;return all.filter(z=>{const r=navRoot(z);return r&&r.id===root.id})}
 function article(x,pre=false){const arr=navList(x),i=arr.findIndex(z=>z.id===x.id);const locked=!!x.lockEnabled;root.innerHTML=head(pre?'미리보기':'게시글',pre?'':'<button data-act="post-menu" aria-label="더보기">⋮</button>')+`<main class="blogMain blogArticle${locked?' blogArticleLocked':''}">${pre?'':`<button class="blogArticleEdit" data-edit="${esc(x.id)}">수정</button>`}<small>${esc(cat(x.category))}${locked?` · <span class="blogLockBadge">${LOCK_SVG}비밀글</span>`:''}</small><h1>${x.favorite?'<span class="blogFavStar" role="img" aria-label="즐겨찾기">★</span> ':''}${esc(x.title||'제목 없음')}</h1><small>${esc(fmt(x.published||x.updated))} · ${count(x)}</small><div class="blogArticleBody">${E.clean(x.html)}</div><div class="blogTags">${String(x.tags||'').split(',').map(t=>t.trim()).filter(Boolean).map(t=>`<span>#${esc(t)}</span>`).join('')}</div></main>${!pre?`<div class="blogReadFooter"><button ${i>0?`data-read="${esc(arr[i-1].id)}"`:'disabled'}>‹ 이전 글</button><button ${i>=0&&i<arr.length-1?`data-read="${esc(arr[i+1].id)}"`:'disabled'}>다음 글 ›</button></div>`:''}`;root.dataset.post=x.id;ensureNav();if(!pre){const footer=$('.blogReadFooter'),n=$('.blogNav'),dock=document.createElement('div');dock.className='blogReadDock';root.appendChild(dock);dock.append(footer,n);root.style.setProperty('--blog-read-dock-height',Math.ceil(dock.getBoundingClientRect().height)+'px')}E.hydrate(root);E.enhanceArticle?.(root);E.hydrateMedia(root,x.media);root.scrollTop=0}
 function read(id){const x=posts().find(z=>z.id===id&&z.status==='published');if(!x)return;if(x.lockEnabled&&!unlockedPosts.has(x.id)){if(window.csBlogTools&&typeof window.csBlogTools.openPostPrompt==='function'){window.csBlogTools.openPostPrompt(x,function(){unlockedPosts.clear();unlockedPosts.add(x.id);read(id)})}return}unlockedPosts.clear();if(x.lockEnabled)unlockedPosts.add(x.id);dispose();page='read';article(x)}
 function trash(id,destination='home'){const x=posts().find(z=>z.id===id);if(x&&confirm('휴지통으로 이동할까요?')){x.previousStatus=x.status;x.status='trash';persistBlog();if(destination===page){const scroll=root.scrollTop;render();root.scrollTop=scroll}else go(destination)}}
 function fileIds(b){return [...new Set((b?.posts||[]).flatMap(x=>[...E.files(x.html),...E.files(x.revision?.html)]))]}
 function blogRows(source){return [...(source.standaloneBlogs||[]),...(source.projects||[]).filter(isBlog),...(source.trash||[]).filter(t=>t.kind==='project'&&isBlog(t.data?.project)).map(t=>t.data.project)]}
 function blogImageIds(source){return new Set(blogRows(source).flatMap(p=>[p.coverImageId,p.specialCoverImageId,...fileIds(p.blog)].filter(Boolean)))}
 window.studioGeneralRestoreSkipFiles=function(raw){
   const excluded=blogImageIds(raw),protectedIds=blogImageIds(db),current=db;
   let generalIds;try{db=studioGeneralBackupData(raw);generalIds=new Set(collectBackupFileIds())}finally{db=current}
   return new Set([...protectedIds,...[...excluded].filter(id=>!generalIds.has(id))]);
 };
 function blogBackupSettings(p){
   return {name:blogName(p),intro:String(p.blog?.intro??p.desc??''),color:/^#[0-9a-f]{6}$/i.test(p.color||'')?p.color:'#7b61a8',lockEnabled:!!p.lockEnabled,lockSalt:String(p.lockSalt||''),lockHash:String(p.lockHash||''),lockHint:String(p.lockHint||''),secretMode:!!p.secretMode};
 }
 function validateBackupSettings(o){
   if(o.settings===undefined)return;
   const s=o.settings;
   if(!s||typeof s!=='object'||Array.isArray(s)||typeof s.name!=='string'||!s.name.trim()||typeof s.intro!=='string'||!/^#[0-9a-f]{6}$/i.test(s.color||'')||typeof s.lockEnabled!=='boolean'||typeof s.secretMode!=='boolean'||typeof s.lockSalt!=='string'||typeof s.lockHash!=='string'||typeof s.lockHint!=='string'||(s.lockEnabled&&(!s.lockSalt||!s.lockHash)))throw Error('블로그 설정 백업이 올바르지 않습니다.');
 }

 const collect=window.collectBackupFileIds;window.collectBackupFileIds=function(){const ids=new Set(collect.apply(this,arguments));for(const p of [...db.projects,...allBlogs(),...(db.trash||[]).filter(t=>t.kind==='project').map(t=>t.data?.project)])if(isBlog(p))for(const id of fileIds(p.blog))ids.add(id);return [...ids]};
 function setZipStatus(message){let el=$('.blogZipStatus');if(!el){el=document.createElement('div');el.className='blogZipStatus';el.setAttribute('role','status');root.appendChild(el)}el.textContent=message}
 function finishZipStatus(){zipBusy=false;zipName='';$('.blogZipStatus')?.remove()}
 async function backup(){if(zipBusy)return;if(!window.Android?.beginZipBackup||!Android.addZipDataUrl||!Android.finishZipBackup)return alert('Android ZIP 백업을 지원하지 않는 버전입니다.');const p=project(),b=JSON.parse(JSON.stringify({posts:data(p).posts,categories:data(p).categories})),coverImageId=p.coverImageId||'',ids=[...new Set([...fileIds(b),...(coverImageId?[coverImageId]:[])])];zipBusy=true;zipName='블로그백업.zip';try{setZipStatus('블로그 ZIP 백업 준비 중…');if(!Android.beginZipBackup(JSON.stringify({format:'creative-blog-zip-v1',blog:b,settings:blogBackupSettings(p),coverImageId})))throw Error('ZIP 생성에 실패했습니다.');let done=0;for(const id of ids){const d=await getFile(id);if(!d||!Android.addZipDataUrl(id,d))throw Error('첨부 파일 백업 실패: '+id);setZipStatus('이미지 저장 중… '+(++done)+'/'+ids.length);await new Promise(r=>setTimeout(r,0))}setZipStatus('ZIP 저장 중…');if(!Android.finishZipBackup(zipName))throw Error('ZIP 파일을 마무리하지 못했습니다.')}catch(e){Android.abortBlogZipBackup?.();finishZipStatus();alert(e.message)}}
 const prevSaved=window.zipBackupFileSaved;window.zipBackupFileSaved=function(name){if(zipName&&name===zipName){finishZipStatus();alert('블로그 ZIP 백업이 완료되었습니다.');return}return prevSaved?.apply(this,arguments)};
 const prevFail=window.zipBackupNativeFail;window.zipBackupNativeFail=function(message){if(zipName){finishZipStatus();alert(message||'블로그 ZIP 백업에 실패했습니다.');return}return prevFail?.apply(this,arguments)};
 function applyRestored(p,o,ids){const remap=h=>{const t=E.template(h);for(const im of t.content.querySelectorAll('img[data-blog-file]'))im.dataset.blogFile=ids.get(im.dataset.blogFile)||'';return E.clean(t.innerHTML)};const fields=x=>{const lockOk=!!x.lockEnabled&&typeof x.lockSalt==='string'&&x.lockSalt&&/^[0-9a-f]{64}$/i.test(String(x.lockHash||''));return {title:String(x.title||''),tags:String(x.tags||''),category:String(x.category||''),favorite:!!x.favorite,html:remap(x.html),media:E.normalizeMedia(x.html,x.media),lockEnabled:lockOk,lockSalt:lockOk?String(x.lockSalt):'',lockHash:lockOk?String(x.lockHash).toLowerCase():'',lockHint:lockOk?String(x.lockHint==null?'':x.lockHint).replace(/\r?\n/g,' ').trim().slice(0,60):''}};const cats=o.blog.categories.map(c=>({id:String(c.id),name:String(c.name||''),parentId:String(c.parentId||'')}));const rows=o.blog.posts.map(x=>({...fields(x),id:uid(),status:['draft','published','trash'].includes(x.status)?x.status:'draft',previousStatus:x.previousStatus==='published'?'published':'draft',created:Number(x.created)||Date.now(),updated:Number(x.updated)||Date.now(),published:Number(x.published)||0,...(x.revision?{revision:fields(x.revision)}:{})}));if(project()!==p)throw Error('블로그가 변경되었습니다.');validateBackupSettings(o);const previous={...p},old=p.blog;p.blog={...(old||{}),categories:cats,posts:rows};if(o.settings){const s=o.settings;Object.assign(p,{name:s.name,desc:s.intro,color:s.color,lockEnabled:s.lockEnabled,lockSalt:s.lockEnabled?s.lockSalt:'',lockHash:s.lockEnabled?s.lockHash:'',lockHint:s.lockEnabled?s.lockHint:'',secretMode:s.secretMode});p.blog.name=s.name;p.blog.intro=s.intro;p.coverImageId=o.coverImageId?ids.get(o.coverImageId)||'':'';p.specialCoverImageId=p.coverImageId}try{persistBlog()}catch(e){for(const k of Object.keys(p))if(!(k in previous))delete p[k];Object.assign(p,previous);throw e}root.style.setProperty('--blog-accent',/^#[0-9a-f]{6}$/i.test(p.color||'')?p.color:'#7b61a8');syncBlogEntranceName();window.cleanupBlogMedia(mediaIds(old))}
 async function failRestore(message){const st=restoreState;restoreState=null;restoreTarget='';try{Android.abortBlogZipRestore?.();Android.discardRestoredInternalMusic?.()}catch(e){}if(st)for(const id of st.ids.values())try{await delFile(id)}catch(e){}finishZipStatus();alert(message||'블로그 ZIP 복원에 실패했습니다.')}
 window.blogZipRestoreCancel=()=>{restoreTarget='';restoreState=null;finishZipStatus()};
 window.blogZipRestoreBegin=(b64,total)=>{try{const p=project(),o=JSON.parse(decodeUtf8Base64(b64));if(!zipBusy||!isBlog(p)||p.id!==restoreTarget||o.format!=='creative-blog-zip-v1'||!Array.isArray(o.blog?.posts)||!Array.isArray(o.blog?.categories))throw Error('올바른 블로그 ZIP 백업이 아닙니다.');validateBackupSettings(o);const expected=new Set([...fileIds(o.blog),...(o.coverImageId?[o.coverImageId]:[])]);if(expected.size!==Number(total))throw Error('ZIP 첨부 파일 개수가 일치하지 않습니다.');restoreState={p,o,expected,ids:new Map(),chunks:[],current:'',total:Number(total)};setZipStatus('복원 준비 중… 0/'+total);return'ok'}catch(e){failRestore(e.message);return'error'}};
 window.blogZipRestoreChunk=(id,b64)=>{const st=restoreState;if(!st)return;if(st.current!==id){st.current=id;st.chunks=[]}st.chunks.push(b64)};
 window.blogZipRestoreEntryDone=async(id,mime)=>{const st=restoreState;if(!st)return;try{if(!st.expected.has(id)||st.ids.has(id)||(st.current&&st.current!==id))throw Error('잘못된 첨부 파일입니다.');const d='data:'+mime+';base64,'+st.chunks.join('');if(!E.validImage(d)||!st.chunks.length)throw Error('이미지 형식이 올바르지 않습니다.');const fresh='blog_'+uid();st.ids.set(id,fresh);st.chunks=[];st.current='';await putFile(fresh,d);setZipStatus('복원 준비 중… '+st.ids.size+'/'+st.total);Android.zipRestoreEntryAck()}catch(e){await failRestore(e.message)}};
 window.blogZipRestoreFinish=async()=>{const st=restoreState;if(!st)return;try{if(st.ids.size!==st.expected.size)throw Error('첨부 파일이 누락되었습니다.');if(Android.commitRestoredInternalMusic()===false)throw Error('음악·영상 보관본 복원 실패');applyRestored(st.p,st.o,st.ids);restoreState=null;restoreTarget='';finishZipStatus();go('home');alert('블로그 ZIP 복원이 완료되었습니다.')}catch(e){await failRestore(e.message)}};
 window.blogZipRestoreFail=message=>failRestore(message);
 async function restoreBackup(f){if(!f||zipBusy)return;const ids=new Map();try{const p=project(),o=JSON.parse(await f.text());if(mediaIds(o.blog).length)throw Error('음악·영상이 있는 백업은 ZIP으로 복원해 주세요.');if(o.format!=='creative-blog-v1'||!Array.isArray(o.blog?.posts)||!Array.isArray(o.blog?.categories)||!o.files)throw Error('블로그 백업 파일이 아닙니다.');validateBackupSettings(o);if(!confirm('현재 블로그를 백업 내용으로 교체할까요? 설정은 백업에 포함된 경우에만 복원합니다.'))return;zipBusy=true;for(const id of new Set([...fileIds(o.blog),...(o.coverImageId?[o.coverImageId]:[])])){const d=o.files[id];if(!E.validImage(d))throw Error('백업 이미지가 누락되었거나 잘못되었습니다.');const n='blog_'+uid();ids.set(id,n);await putFile(n,d)}applyRestored(p,o,ids);finishZipStatus();go('home');alert('블로그를 복원했습니다.')}catch(e){for(const id of ids.values())try{await delFile(id)}catch(_){}finishZipStatus();alert(e.message||'복원 실패')}}
 root.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset,a=d.act;try{
 if(zipBusy)return;
 if(a==='bulk-cancel'){clearSelection();syncSelection();return}
 if(a==='bulk-all'){for(const x of visiblePosts())selected.add(x.id);syncSelection();return}
 if(a==='bulk-delete'){if(selected.size&&confirm('선택한 '+selected.size+'개 게시글을 휴지통으로 이동할까요?')){for(const x of posts())if(selected.has(x.id)&&x.status==='published'){x.previousStatus=x.status;x.status='trash'}persistBlog();clearSelection();list()}return}
 if(d.go){if(editor&&!leaveEditor())return;go(d.go);return}if(d.filter!==undefined){filter=d.filter;$('#blogFilters').innerHTML=filterChips();list();return}
 if(d.read){if(Date.now()<suppressClickUntil)return;if(selecting&&page==='home'){if(selected.has(d.read))selected.delete(d.read);else selected.add(d.read);syncSelection();return}read(d.read);return}if(d.edit){edit(d.edit);return}
 if(d.draftDelete){const x=posts().find(z=>z.id===d.draftDelete);if(x?.status==='published'){if(confirm('수정 중인 임시저장 내용을 삭제할까요?')){const old=mediaIds(x.revision);delete x.revision;persistBlog();window.cleanupBlogMedia(old);render()}}else trash(d.draftDelete,'drafts');return}
 if(d.restore){const x=posts().find(z=>z.id===d.restore);if(x){x.status=x.previousStatus==='published'?'published':'draft';persistBlog();render()}return}
 if(a==='trash-all'){const b=data(project()),n=b.posts.filter(x=>x.status==='trash').length;if(n&&confirm('휴지통의 게시글 '+n+'개를 모두 영구 삭제할까요? 삭제 후에는 복원할 수 없습니다.')){const old=b.posts;b.posts=old.filter(x=>x.status!=='trash');try{persistBlog()}catch(e){b.posts=old;throw e}window.cleanupBlogMedia(mediaIds(old.filter(x=>x.status==='trash')));render()}return}
 if(d.delete){if(confirm('글을 영구 삭제할까요?')){const b=data(project());const old=b.posts;b.posts=old.filter(x=>x.id!==d.delete);try{persistBlog()}catch(e){b.posts=old;throw e}window.cleanupBlogMedia(mediaIds(old.filter(x=>x.id===d.delete)));render()}return}
 if(d.categorySave){const c=data(project()).categories.find(z=>z.id===d.categorySave),name=t.parentElement.querySelector('input').value.trim();if(c&&name){c.name=name;persistBlog();render()}return}
 if(d.categoryDelete){const c=findCat(d.categoryDelete);if(!c)return;const isParent=!c.parentId;if(confirm(isParent?'대분류와 하위 중분류를 삭제하고 해당 글을 미분류로 변경할까요?':'중분류를 삭제하고 해당 글을 대분류로 이동할까요?')){const b=data(project()),removed=new Set([c.id,...(isParent?children(c.id).map(k=>k.id):[])]),dest=isParent?'':c.parentId;b.categories=b.categories.filter(k=>!removed.has(k.id));for(const x of b.posts){if(removed.has(x.category))x.category=dest;if(removed.has(x.revision?.category))x.revision.category=dest}if(removed.has(filter))filter=dest;persistBlog();render()}return}
 if(d.subAdd){const name=t.parentElement.querySelector('input').value.trim();if(name){cats().push({id:uid(),name,parentId:d.subAdd});persistBlog();render()}return}
 if(a==='back'){if(editor&&!leaveEditor())return;backPage()}if(a==='new')edit();
 if(a==='category-add'){const name=$('#blogNewCategory').value.trim();if(name){data(project()).categories.push({id:uid(),name});persistBlog();render()}}
 if(a==='settings-save'){const p=project(),b=data(p),name=$('#blogName').value.trim();if(!name)return alert('블로그 이름을 입력해 주세요.');b.name=p.name=name;b.intro=p.desc=$('#blogIntro').value;persistBlog();syncBlogEntranceName();go('manage')}
 if(a==='settings-modal')settingsModal();if(a==='backup-modal')backupModal();if(a==='backup')await backup();
 if(a==='preview'){saveDraft('manual');const x={...editing,...(editing.revision||{})};editor.dispose();editor=null;preview=true;article(x,true)}
 if(a==='draft'){if(saveDraft('manual')===false)return;go('drafts')}
 if(a==='publish'){const v=editor.read();if(!v.title.trim())return alert('제목을 입력해 주세요.');const old=mediaIds(editing),added=!isPersistedEditing();Object.assign(editing,v,{status:'published',published:editing.published||Date.now(),updated:Date.now()});delete editing.revision;if(added)posts().push(editing);try{persistBlog()}catch(e){if(added){const arr=posts(),k=arr.indexOf(editing);if(k>=0)arr.splice(k,1)}throw e}if(editing.lockEnabled){unlockedPosts.clear();unlockedPosts.add(editing.id)}clearAutosave();editorDirty=false;window.cleanupBlogMedia(old);read(editing.id)}
 if(a==='post-menu'){const id=root.dataset.post;openModal(`<div class="stack"><h2>게시글 관리</h2><button class="danger" id="blogModalTrash">삭제</button><button onclick="closeModal()">닫기</button></div>`);document.getElementById('blogModalTrash').onclick=()=>{closeModal();trash(id)}}
 }catch(err){alert(err.message||'블로그 작업 중 오류가 발생했습니다.')}});
 window.csBlogHost={
   editing:()=>editing,
   persist:()=>{try{persistBlog();return true}catch(_){return false}},
   refresh:()=>render(),
   page:()=>page,
   isUnlocked:(id)=>unlockedPosts.has(id),
   markUnlocked:(id)=>{unlockedPosts.clear();if(id)unlockedPosts.add(id)},
   clearUnlocked:()=>unlockedPosts.clear(),
   lockSvg:LOCK_SVG,
   root
 };
 syncBlogEntranceName();
 if(needsMigration)renderAll();
})();
