// ===== v2.9.0: 백업 및 복원 개편 · 전체↔블로그 완전 분리 · 첫 실행 권한 설정 =====
// ① Documents/창작소/전체 백업 · 블로그 백업 (표준 SAF, MANAGE_EXTERNAL_STORAGE 없음)
// ② 전체 백업 ⇄ 블로그 백업 완전 분리 (데이터·미디어 서로 침범 금지)
// ③ 첫 실행 권한 설정 화면 (음악/오디오 · 알림 · 백업 저장 폴더)
(function(){
  'use strict';
  if(window.csBackupV290) return;

  const ONBOARD_KEY='creative_studio_permissions_onboarding_done_v1';
  const LAST_GENERAL_KEY='creative_studio_storyhand_last_zip_backup_v2';
  const LAST_BLOG_KEY='creative_studio_storyhand_last_blog_backup_v290';
  const GENERAL_FOLDER='전체 백업';
  const BLOG_FOLDER='블로그 백업';

  const hasAndroid=()=>typeof window.Android!=='undefined' && window.Android!==null;
  const clone=o=>JSON.parse(JSON.stringify(o));
  const isBlogProject=p=>!!p && p.projectType==='blog';
  function pad2(n){return String(n).padStart(2,'0')}
  function dateStamp(d){d=d||new Date();return ''+d.getFullYear()+pad2(d.getMonth()+1)+pad2(d.getDate())}

  function sbStatus(msg,percent,state){
    try{ if(typeof window.zipStatus==='function'){ window.zipStatus(msg,percent,state); return; } }catch(_){}
    const el=document.getElementById('zipBackupStatus');
    if(el) el.textContent=msg||'';
  }

  /* ------------------------------------------------------------------ *
   *  전체 ↔ 블로그 완전 분리 — 데이터 스냅샷
   * ------------------------------------------------------------------ */
  function studioBlogBackupData(source){
    const src=source&&typeof source==='object'?source:{};
    const blogIds=new Set();
    for(const p of (src.standaloneBlogs||[])) if(p&&p.id) blogIds.add(p.id);
    for(const p of (src.projects||[])) if(isBlogProject(p)&&p.id) blogIds.add(p.id);
    for(const t of (src.trash||[])) if(t&&t.kind==='project'&&isBlogProject(t.data&&t.data.project)&&t.data.project.id) blogIds.add(t.data.project.id);
    const out={};
    out.standaloneBlogs=(src.standaloneBlogs||[]).filter(Boolean).map(clone);
    out.projects=(src.projects||[]).filter(isBlogProject).map(clone);
    out.trash=(src.trash||[]).filter(t=>{
      if(!t) return false;
      if(t.kind==='project') return isBlogProject(t.data&&t.data.project)||blogIds.has(t.data&&t.data.project&&t.data.project.id);
      const pid=t.project!=null?t.project:(t.projectId!=null?t.projectId:(t.data&&(t.data.project!=null?t.data.project:t.data.projectId)));
      return blogIds.has(pid);
    }).map(clone);
    for(const [k,v] of Object.entries(src)){
      if(!Array.isArray(v)||['standaloneBlogs','projects','trash'].includes(k)) continue;
      const rows=v.filter(x=>x&&(blogIds.has(x.project)||blogIds.has(x.projectId)));
      if(rows.length) out[k]=rows.map(clone);
    }
    return out;
  }

  function sbHtmlFileIds(html){
    const out=[];
    const re=/data-blog-file=["']([^"']+)["']/g;
    let m; const s=String(html||'');
    while((m=re.exec(s))) if(m[1]) out.push(m[1]);
    return out;
  }

  function sbBlogFileIds(blog){
    const ids=new Set();
    if(!blog) return [];
    for(const id of [blog.coverImageId,blog.specialCoverImageId]) if(id) ids.add(id);
    for(const x of (blog.blog&&blog.blog.posts)||[]){
      if(!x) continue;
      for(const id of sbHtmlFileIds(x.html)) ids.add(id);
      if(x.revision) for(const id of sbHtmlFileIds(x.revision.html)) ids.add(id);
    }
    return [...ids];
  }

  function studioBlogBackupSnapshot(){
    const meta=studioBlogBackupData(db);
    const ids=new Set();
    const addBlog=p=>{for(const id of sbBlogFileIds(p)) ids.add(id)};
    for(const p of (meta.standaloneBlogs||[])) addBlog(p);
    for(const p of (meta.projects||[])) if(isBlogProject(p)) addBlog(p);
    for(const t of (meta.trash||[])) if(t&&t.kind==='project'&&isBlogProject(t.data&&t.data.project)) addBlog(t.data.project);
    meta.format='creative-blog-zip-v1';
    meta._backupFormat='creative-blog-zip-v1';
    meta._backupScope='blog-only-v1';
    meta._backupCreated=Date.now();
    return {ids:[...ids],meta};
  }

  /* ------------------------------------------------------------------ *
   *  블로그 백업 내보내기 (블로그 데이터·미디어만)
   * ------------------------------------------------------------------ */
  let backupBusy=false;
  async function exportStudioBlogBackup(){
    if(backupBusy){sbStatus('백업이 진행 중입니다…');return}
    if(!hasAndroid()||!Android.beginZipBackup||!Android.addZipDataUrl||!Android.finishZipBackup){alert('블로그 백업은 Android 앱에서 사용할 수 있습니다.');return}
    backupBusy=true;
    try{
      const {ids,meta}=studioBlogBackupSnapshot();
      sbStatus(`블로그 백업 준비 중… 첨부 파일 ${ids.length}개`,0);
      if(!Android.beginZipBackup(JSON.stringify(meta))) throw new Error('ZIP 백업을 시작하지 못했습니다.');
      let done=0;
      for(const id of ids){
        const data=await getFile(id);
        if(!data){throw new Error('블로그 첨부 파일을 찾을 수 없습니다: '+id)}
        if(!Android.addZipDataUrl(id,data)) throw new Error('첨부 파일을 백업하지 못했습니다: '+id);
        done++;
        sbStatus(`블로그 백업 생성 중… ${done}/${ids.length}`,ids.length?Math.round(done/ids.length*90):90);
        await new Promise(r=>setTimeout(r,0));
      }
      sbStatus('백업 파일 검증 및 저장 중…',95);
      if(!Android.finishZipBackup('블로그백업_'+dateStamp()+'.zip')) throw new Error('ZIP 파일을 마무리하지 못했습니다.');
    }catch(e){
      try{ Android.abortBlogZipBackup?.(); }catch(_){}
      sbStatus('블로그 백업 실패',0,'error');
      alert(e?.message||'블로그 백업 중 오류가 발생했습니다.');
    }finally{ backupBusy=false; }
  }

  /* ------------------------------------------------------------------ *
   *  블로그 백업 복원 (현재 앱의 다른 창작소 데이터는 절대 건드리지 않음)
   * ------------------------------------------------------------------ */
  let __sbBlogRestore=null;

  function sbRemapHtml(html,map){
    const E=window.BlogEditor;
    if(!E||typeof E.template!=='function'||typeof E.clean!=='function'){
      return String(html||'').replace(/data-blog-file=["']([^"']+)["']/g,(m,id)=>map.has(id)?'data-blog-file="'+map.get(id)+'"':m);
    }
    const t=E.template(html||'');
    for(const el of t.content.querySelectorAll('[data-blog-file]')){
      const old=el.getAttribute('data-blog-file')||'';
      const fresh=map.get(old);
      if(fresh) el.setAttribute('data-blog-file',fresh); else el.removeAttribute('data-blog-file');
    }
    return E.clean(t.innerHTML);
  }

  function sbRemapBlog(blog,map){
    const c=clone(blog||{});
    const remapId=id=>(id&&map.has(id))?map.get(id):'';
    if(c.coverImageId) c.coverImageId=remapId(c.coverImageId);
    if(c.specialCoverImageId) c.specialCoverImageId=remapId(c.specialCoverImageId)||c.coverImageId||'';
    for(const x of (c.blog&&c.blog.posts)||[]){
      if(!x) continue;
      if(x.html!=null) x.html=sbRemapHtml(x.html,map);
      if(x.revision&&x.revision.html!=null) x.revision.html=sbRemapHtml(x.revision.html,map);
      if(Array.isArray(x.media)) x.media=x.media.map(m=>({...m,sourceUri:''}));
    }
    c.projectType='blog';
    return c;
  }

  function sbApplyBlogRestore(o,map){
    const restoredBlogs=(Array.isArray(o.standaloneBlogs)?o.standaloneBlogs:[]).filter(Boolean).map(p=>sbRemapBlog(p,map));
    const restoredProjects=(Array.isArray(o.projects)?o.projects:[]).filter(isBlogProject).map(p=>sbRemapBlog(p,map));
    const restoredTrash=(Array.isArray(o.trash)?o.trash:[]).filter(Boolean).map(t=>{
      if(t.kind==='project'&&t.data&&t.data.project) return {...t,data:{...t.data,project:sbRemapBlog(t.data.project,map)}};
      return t;
    });
    const oldBlogIds=new Set();
    for(const p of (db.standaloneBlogs||[])) if(p&&p.id) oldBlogIds.add(p.id);
    for(const p of (db.projects||[])) if(isBlogProject(p)&&p.id) oldBlogIds.add(p.id);
    for(const t of (db.trash||[])) if(t&&t.kind==='project'&&isBlogProject(t.data&&t.data.project)&&t.data.project.id) oldBlogIds.add(t.data.project.id);

    db.standaloneBlogs=restoredBlogs;
    if(Array.isArray(o.projects)){
      const restoredProjectIds=new Set(restoredProjects.map(p=>p.id));
      db.projects=(db.projects||[]).filter(p=>!isBlogProject(p)&&!restoredProjectIds.has(p.id)).concat(restoredProjects);
    }
    if(Array.isArray(o.trash)){
      const isOldBlogTrash=t=>{
        if(!t) return false;
        if(t.kind==='project') return isBlogProject(t.data&&t.data.project)||oldBlogIds.has(t.data&&t.data.project&&t.data.project.id);
        const pid=t.project!=null?t.project:(t.projectId!=null?t.projectId:(t.data&&(t.data.project!=null?t.data.project:t.data.projectId)));
        return oldBlogIds.has(pid);
      };
      db.trash=(db.trash||[]).filter(t=>!isOldBlogTrash(t)).concat(restoredTrash);
    }
  }

  window.studioBlogRestoreBegin=function(jsonB64,total){
    try{
      const o=JSON.parse(decodeUtf8Base64(jsonB64));
      if(!o||o.format!=='creative-blog-zip-v1'||!Array.isArray(o.standaloneBlogs)) throw new Error('올바른 블로그 ZIP 백업이 아닙니다.');
      const expected=new Set();
      const add=p=>{for(const id of sbBlogFileIds(p)) expected.add(id)};
      for(const p of o.standaloneBlogs) add(p);
      for(const p of (o.projects||[])) if(isBlogProject(p)) add(p);
      for(const t of (o.trash||[])) if(t&&t.kind==='project'&&isBlogProject(t.data&&t.data.project)) add(t.data.project);
      if(expected.size!==Number(total)) throw new Error('ZIP 첨부 파일 개수가 일치하지 않습니다.');
      __sbBlogRestore={o,expected,map:new Map(),chunks:[],current:'',total:Number(total),session:'blogvault_'+Date.now()+'_'+Math.random().toString(36).slice(2)};
      sbStatus(`블로그 백업 확인 완료 · 첨부 파일 ${total}개 복원 준비 중…`,5);
      return 'ok';
    }catch(e){
      studioBlogRestoreFail(e&&e.message||'블로그 백업 파일을 열 수 없습니다.');
      return 'error';
    }
  };

  window.studioBlogRestoreChunk=function(id,b64){
    const st=__sbBlogRestore;
    if(!st) return;
    if(st.current!==id){st.current=id;st.chunks=[]}
    st.chunks.push(b64);
  };

  window.studioBlogRestoreEntryDone=async function(id,mime){
    const st=__sbBlogRestore;
    if(!st) return;
    try{
      if(!st.expected.has(id)||st.map.has(id)||(st.current&&st.current!==id)) throw new Error('잘못된 첨부 파일입니다.');
      const data='data:'+(mime||'image/png')+';base64,'+st.chunks.join('');
      st.chunks=[];st.current='';
      if(!window.BlogEditor||!window.BlogEditor.validImage(data)) throw new Error('이미지 형식이 올바르지 않습니다.');
      const fresh='blog_'+uid();
      await putFile(fresh,data);
      st.map.set(id,fresh);
      sbStatus(`블로그 백업 복원 준비 중… ${st.map.size}/${st.total}`,st.total?10+Math.round(st.map.size/st.total*70):80);
      try{ Android.zipRestoreEntryAck?.(); }catch(_){}
    }catch(e){
      await studioBlogRestoreFail(e&&e.message);
    }
  };

  window.studioBlogRestoreFinish=async function(){
    const st=__sbBlogRestore;
    if(!st) return;
    try{
      if(st.map.size!==st.expected.size) throw new Error('첨부 파일이 누락되었습니다.');
      let committed=true;
      try{ committed=typeof Android.commitRestoredInternalMusic==='function'?Android.commitRestoredInternalMusic():true; }catch(_){ committed=false; }
      if(committed===false) throw new Error('음악·영상 보관본 복원 실패');
      sbApplyBlogRestore(st.o,st.map);
      persist();
      applyTheme();
      renderAll();
      __sbBlogRestore=null;
      sbStatus('블로그 백업 복원이 완료되었습니다.',100,'done');
      alert('블로그 백업 복원이 완료되었습니다.');
      renderBackupScreen();
    }catch(e){
      await studioBlogRestoreFail(e&&e.message);
    }
  };

  window.studioBlogRestoreFail=async function(message){
    const st=__sbBlogRestore;
    __sbBlogRestore=null;
    try{ Android.discardRestoredInternalMusic?.(); }catch(_){}
    if(st) for(const fresh of st.map.values()){ try{ await delFile(fresh); }catch(_){ } }
    sbStatus(message||'블로그 백업 복원에 실패했습니다.',0,'error');
    alert(message||'블로그 백업 복원에 실패했습니다.');
  };

  window.studioBlogRestoreCancel=function(){
    __sbBlogRestore=null;
    sbStatus('');
  };

  /* ------------------------------------------------------------------ *
   *  백업 및 복원 화면 (3단 카드)
   * ------------------------------------------------------------------ */
  const state={lists:{general:[],blog:[]},selected:{general:'',blog:''},openPanel:'',pendingAfterFolder:null};

  function hasBackupFolder(){
    try{ return !!(hasAndroid()&&typeof Android.hasBackupFolder==='function'&&Android.hasBackupFolder()); }catch(_){ return false; }
  }
  function backupFolderName(){
    try{ return String(Android.getBackupFolderName?.()||'').trim(); }catch(_){ return ''; }
  }
  function backupFolderPath(){
    try{ return String(Android.getBackupFolderPath?.()||'').trim(); }catch(_){ return ''; }
  }
  function formatSize(n){
    n=Number(n)||0;
    if(n>=1024*1024) return (n/(1024*1024)).toFixed(1)+' MB';
    if(n>=1024) return Math.round(n/1024)+' KB';
    return n+' B';
  }
  function fileMeta(f){
    const parts=[];
    if(f&&f.modified) parts.push(new Date(Number(f.modified)).toLocaleString('ko-KR'));
    if(f&&f.size) parts.push(formatSize(f.size));
    return parts.join(' · ');
  }
  function fetchBackupList(type){
    if(!hasAndroid()||typeof Android.listBackupFiles!=='function') return [];
    try{
      const raw=Android.listBackupFiles(type);
      const arr=JSON.parse(raw||'[]');
      if(!Array.isArray(arr)) return [];
      return arr.filter(f=>f&&f.name).sort((a,b)=>(Number(b.modified)||0)-(Number(a.modified)||0)||String(b.name).localeCompare(String(a.name)));
    }catch(_){ return []; }
  }
  function lastBackupText(){
    let g=0,b=0;
    try{ g=Number(localStorage.getItem(LAST_GENERAL_KEY)||0)||0; }catch(_){}
    try{ b=Number(localStorage.getItem(LAST_BLOG_KEY)||0)||0; }catch(_){}
    const f=t=>t?new Date(t).toLocaleString('ko-KR'):'없음';
    return `마지막 전체 백업: ${f(g)} · 블로그 백업: ${f(b)}`;
  }
  function updateFolderCard(){
    const connected=hasBackupFolder();
    const nameEl=document.getElementById('sbFolderName');
    const pathEl=document.getElementById('sbFolderPath');
    const checkEl=document.getElementById('sbFolderCheck');
    const btn=document.getElementById('sbChangeFolderBtn');
    if(nameEl) nameEl.textContent=connected?(backupFolderName()||'창작소'):'연결되지 않음';
    if(pathEl) pathEl.textContent=connected?(backupFolderPath()||'내장 저장공간 / Documents / 창작소'):'백업 폴더를 선택해 주세요.';
    if(checkEl) checkEl.classList.toggle('connected',connected);
    if(btn) btn.textContent=connected?'저장 폴더 변경':'저장 폴더 선택';
    const card=document.getElementById('sbFolderCard');
    if(card) card.classList.toggle('connected',connected);
  }
  function renderRestorePanel(type){
    const host=document.getElementById('sbRestorePanel-'+type);
    if(!host) return;
    if(state.openPanel!==type){host.classList.add('hidden');host.innerHTML='';return}
    host.classList.remove('hidden');
    const list=state.lists[type]||[];
    const label=type==='blog'?'블로그 백업':'전체 백업';
    if(!list.length){
      host.innerHTML=`<div class="sbRestoreHead"><b>${label} 복원</b><button type="button" class="sbPanelClose" data-sb-close-panel="${type}" aria-label="닫기">×</button></div><div class="sbRestoreEmpty">${label} 폴더에 복원할 백업 파일이 없습니다.</div><button type="button" class="sbDirectBtn" data-sb-direct-restore="${type}">파일에서 직접 선택</button>`;
      return;
    }
    host.innerHTML=`<div class="sbRestoreHead"><b>${label} 복원</b><button type="button" class="sbPanelClose" data-sb-close-panel="${type}" aria-label="닫기">×</button></div><div class="sbRestoreHint">복원할 백업을 선택해 주세요. 가장 최근 백업이 기본 선택됩니다.</div><div class="sbRestoreList" role="radiogroup" aria-label="${label} 백업 목록">${list.map((f,i)=>`<label class="sbRestoreItem ${i===0?'latest':''} ${state.selected[type]===f.name?'selected':''}"><input type="radio" name="sbRestore-${type}" value="${esc(f.name)}" ${state.selected[type]===f.name?'checked':''}><span class="sbRestoreFileMain"><span class="sbRestoreFileName">${esc(f.name)}</span>${i===0?'<span class="sbLatestBadge">최신</span>':''}<span class="sbRestoreMeta">${esc(fileMeta(f))}</span></span></label>`).join('')}</div><div class="sbRestoreActions"><button type="button" class="primary" data-sb-do-restore="${type}">선택한 백업 복원</button><button type="button" class="sbDirectBtn" data-sb-direct-restore="${type}">파일에서 직접 선택</button></div>`;
  }
  function renderBackupScreen(){
    updateFolderCard();
    const last=document.getElementById('lastBackupInfo');
    if(last) last.textContent=lastBackupText();
    renderRestorePanel('general');
    renderRestorePanel('blog');
    try{ if(typeof window.renderBackupFolderInfo==='function') window.renderBackupFolderInfo(); }catch(_){}
  }
  window.studioBackupRender=renderBackupScreen;

  function studioBackupBack(){
    state.openPanel='';
    try{
      if(typeof window.studioSwitchPage==='function'){ window.studioSwitchPage('more'); return; }
    }catch(_){}
    try{ if(typeof window.home==='function') window.home(); }catch(_){}
  }

  function studioBackupChangeFolder(){
    if(!hasAndroid()||typeof Android.chooseBackupFolder!=='function'){alert('백업 폴더 변경은 Android 앱에서 사용할 수 있습니다.');return}
    state.pendingAfterFolder=null;
    sbStatus('백업 저장 폴더를 선택해 주세요. (Documents 또는 Documents/창작소)',90);
    try{ Android.chooseBackupFolder(); }catch(e){ sbStatus('폴더 선택을 열지 못했습니다.',0,'error'); }
  }

  function runBackup(type){
    if(type==='blog') return exportStudioBlogBackup();
    try{ if(typeof window.exportZipBackup==='function') return window.exportZipBackup(); }catch(e){ console.error(e); }
    alert('전체 백업을 시작하지 못했습니다.');
  }

  function studioBackupDo(type){
    type=type==='blog'?'blog':'general';
    if(!hasAndroid()||typeof Android.beginZipBackup!=='function'){alert('백업은 Android 앱에서 사용할 수 있습니다.');return}
    if(!hasBackupFolder()){
      state.pendingAfterFolder={action:'backup',type};
      sbStatus('백업 저장 폴더가 연결되어 있지 않습니다. 저장 폴더를 선택하면 백업을 시작합니다.',90);
      try{ Android.chooseBackupFolder?.(); }catch(_){}
      return;
    }
    return runBackup(type);
  }

  function openRestorePanel(type){
    if(!hasBackupFolder()){
      state.pendingAfterFolder={action:'restorePanel',type};
      sbStatus('백업 저장 폴더가 연결되어 있지 않습니다. 저장 폴더를 선택해 주세요.',90);
      try{ Android.chooseBackupFolder?.(); }catch(_){}
      return;
    }
    state.lists[type]=fetchBackupList(type);
    state.selected[type]=(state.lists[type][0]&&state.lists[type][0].name)||'';
    state.openPanel=type;
    renderBackupScreen();
  }
  window.studioBackupRestore=function(type){
    type=type==='blog'?'blog':'general';
    if(!hasAndroid()){alert('백업 복원은 Android 앱에서 사용할 수 있습니다.');return}
    openRestorePanel(type);
  };

  function directPickRestore(type){
    if(!hasAndroid()){alert('백업 복원은 Android 앱에서 사용할 수 있습니다.');return}
    sbStatus('복원할 ZIP 백업 파일을 선택해 주세요.',90);
    try{
      if(type==='blog'){
        if(typeof Android.chooseStudioBlogZipBackup==='function') Android.chooseStudioBlogZipBackup();
        else Android.chooseBlogZipBackup();
      }else{
        Android.chooseZipBackup();
      }
    }catch(e){ sbStatus('파일 선택을 열지 못했습니다.',0,'error'); }
  }

  function doRestoreFromList(type){
    const host=document.getElementById('sbRestorePanel-'+type);
    const checked=host?.querySelector('input[name="sbRestore-'+type+'"]:checked');
    const name=checked?checked.value:state.selected[type];
    if(!name){ sbStatus('복원할 백업 파일을 선택해 주세요.',0,'error'); return; }
    const msg=type==='blog'
      ? '블로그 백업을 복원하시겠습니까?\n\n현재 블로그 데이터와 미디어가 백업 내용으로 바뀝니다. 다른 창작소 데이터(프로젝트·설정·캐릭터 등)는 그대로 유지됩니다.'
      : '전체 백업을 복원하시겠습니까?\n\n현재 창작소 데이터(프로젝트·설정·캐릭터 등)가 백업 내용으로 바뀝니다. 블로그 데이터와 미디어는 그대로 유지됩니다.';
    if(!confirm(msg)) return;
    sbStatus(`${type==='blog'?'블로그':'전체'} 백업 복원 준비 중… ${name}`,5);
    try{ Android.restoreBackupFile(type,name); }
    catch(e){ sbStatus('백업 파일을 열지 못했습니다.',0,'error'); alert(e?.message||'백업 파일을 열지 못했습니다.'); }
  }

  function onBackupUiClick(e){
    const t=e.target.closest?.('[data-sb-close-panel],[data-sb-direct-restore],[data-sb-do-restore]');
    if(!t) return;
    if(t.hasAttribute('data-sb-close-panel')){ state.openPanel=''; renderBackupScreen(); return; }
    if(t.hasAttribute('data-sb-direct-restore')){ directPickRestore(t.getAttribute('data-sb-direct-restore')); return; }
    if(t.hasAttribute('data-sb-do-restore')){ doRestoreFromList(t.getAttribute('data-sb-do-restore')); return; }
  }
  document.addEventListener('click',onBackupUiClick);
  document.addEventListener('change',e=>{
    const r=e.target;
    if(!r||r.type!=='radio'||!r.name||!r.name.startsWith('sbRestore-')) return;
    const type=r.name.slice('sbRestore-'.length);
    state.selected[type]=r.value;
    const host=r.closest('.sbRestoreList');
    if(host) host.querySelectorAll('.sbRestoreItem').forEach(l=>l.classList.toggle('selected',l.querySelector('input')?.checked));
  });

  /* ------------------------------------------------------------------ *
   *  첫 실행 권한 설정 화면 (Onboarding)
   * ------------------------------------------------------------------ */
  function permissionStatus(){
    let audio=false,notif=false,backup=false;
    try{ if(hasAndroid()&&typeof Android.hasMusicPermission==='function') audio=!!Android.hasMusicPermission(); }catch(_){}
    try{ if(hasAndroid()&&typeof Android.hasMusicNotificationPermission==='function') notif=!!Android.hasMusicNotificationPermission(); }catch(_){}
    backup=hasBackupFolder();
    return {audio,notif,backup};
  }

  function onboardingHtml(){
    const s=permissionStatus();
    const item=(key,icon,title,desc,ok,okText,btnText)=>`<div class="poItem" data-po-item="${key}"><span class="poIcon" aria-hidden="true">${icon}</span><div class="poText"><b>${title}</b><div class="poDesc">${desc}</div></div><div class="poRight"><span class="poBadge ${ok?'ok':''}" data-po-badge="${key}">${ok?okText:'미허용'}</span><button type="button" class="poAction ${ok?'poDone':''}" data-po-action="${key}" ${ok?'aria-pressed="true"':''}>${ok?'✓':btnText}</button></div></div>`;
    return `<div class="poSheet" role="dialog" aria-modal="true" aria-label="권한 설정"><div class="poHead"><div class="poLogo" aria-hidden="true">✦</div><h2>창작소를 시작하기 전에</h2><p>앱을 편하게 사용하려면 아래 항목을 허용해 주세요.<br>나중에 <b>더보기 › 권한 설정 다시 열기</b>에서 언제든 바꿀 수 있어요.</p></div><div class="poList">${item('audio','🎵','음악 / 오디오 접근','기기의 음악을 불러와 재생합니다.',s.audio,'허용됨 ✓','허용')}${item('notification','🔔','알림','프로젝트 알림과 음악 재생 알림을 표시합니다.',s.notif,'허용됨 ✓','허용')}${item('backup','🗂️','백업 저장 폴더','Documents / 창작소 폴더에 전체 백업과 블로그 백업을 저장합니다.',s.backup,'연결됨 ✓','연결')}</div><div class="poNote">백업 저장 폴더를 연결하면 <b>전체 백업</b> · <b>블로그 백업</b> 폴더가 자동으로 만들어집니다.</div><div class="poActions"><button type="button" class="primary" data-po-start>시작하기</button><button type="button" data-po-later>나중에 하기</button></div></div>`;
  }

  function refreshPermissionSetup(){
    const root=document.getElementById('permissionOnboarding');
    if(root) root.innerHTML=onboardingHtml();
  }
  function closePermissionSetup(){ const root=document.getElementById('permissionOnboarding'); if(root) root.remove(); }
  function finishPermissionSetup(){
    closePermissionSetup();
    try{ localStorage.setItem(ONBOARD_KEY,'1'); }catch(_){}
  }
  function openPermissionSetup(){
    closePermissionSetup();
    const root=document.createElement('div');
    root.id='permissionOnboarding';
    root.className='permOnboarding';
    root.innerHTML=onboardingHtml();
    document.body.appendChild(root);
    return root;
  }
  window.openPermissionSetup=openPermissionSetup;
  window.closePermissionSetup=closePermissionSetup;

  function onPermissionUiClick(e){
    const root=e.target.closest?.('#permissionOnboarding');
    if(!root) return;
    const actionBtn=e.target.closest('[data-po-action]');
    if(actionBtn){
      const key=actionBtn.getAttribute('data-po-action');
      const s=permissionStatus();
      if(key==='audio'&&!s.audio){ try{ Android.requestMusicPermission(); }catch(_){} }
      else if(key==='notification'&&!s.notif){ try{ Android.requestMusicNotificationPermission(); }catch(_){} }
      else if(key==='backup'&&!s.backup){ try{ Android.chooseBackupFolder(); }catch(_){} }
      return;
    }
    if(e.target.closest('[data-po-start]')||e.target.closest('[data-po-later]')){ finishPermissionSetup(); }
  }
  document.addEventListener('click',onPermissionUiClick);

  function shouldAutoOpenOnboarding(){
    if(!hasAndroid()) return false;
    // 실제 앱 브리지(권한·폴더 API)가 있을 때만 첫 실행 안내를 띄운다.
    if(typeof Android.hasMusicPermission!=='function'||typeof Android.hasBackupFolder!=='function'||typeof Android.hasMusicNotificationPermission!=='function') return false;
    let done=false;
    try{ done=localStorage.getItem(ONBOARD_KEY)==='1'; }catch(_){}
    if(done) return false;
    const s=permissionStatus();
    if(s.audio&&s.notif&&s.backup){
      try{ localStorage.setItem(ONBOARD_KEY,'1'); }catch(_){}
      return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------ *
   *  기존 콜백·화면 연결
   * ------------------------------------------------------------------ */
  function wrapCallback(name,after){
    const prev=window[name];
    window[name]=function(){
      let result;
      try{ result=typeof prev==='function'?prev.apply(this,arguments):undefined; }catch(e){ console.error(e); }
      try{ after.apply(this,arguments); }catch(_){}
      return result;
    };
  }

  wrapCallback('onMusicPermissionResult',()=>refreshPermissionSetup());
  wrapCallback('onMusicNotificationPermissionResult',()=>refreshPermissionSetup());

  const prevFolderChanged=window.backupFolderChanged;
  window.backupFolderChanged=function(){
    let result;
    try{ result=typeof prevFolderChanged==='function'?prevFolderChanged.apply(this,arguments):undefined; }catch(e){ console.error(e); }
    refreshPermissionSetup();
    renderBackupScreen();
    if(state.pendingAfterFolder){
      const pending=state.pendingAfterFolder;
      state.pendingAfterFolder=null;
      setTimeout(()=>{
        if(pending.action==='backup') runBackup(pending.type);
        else openRestorePanel(pending.type);
      },160);
    }
    return result;
  };

  const prevFileSaved=window.zipBackupFileSaved;
  window.zipBackupFileSaved=function(name){
    let result;
    try{ result=typeof prevFileSaved==='function'?prevFileSaved.apply(this,arguments):undefined; }catch(e){ console.error(e); }
    try{
      const n=String(name||'');
      if(n.startsWith('전체백업')){
        try{ localStorage.setItem(LAST_GENERAL_KEY,String(Date.now())); }catch(_){}
        try{ if(typeof window.zipBackupSaved==='function'){ window.zipBackupSaved(); } }catch(_){}
        sbStatus('전체 백업이 저장되었습니다 · '+n,100,'done');
        renderBackupScreen();
      }else if(n.startsWith('블로그백업')){
        try{ localStorage.setItem(LAST_BLOG_KEY,String(Date.now())); }catch(_){}
        sbStatus('블로그 백업이 저장되었습니다 · '+n,100,'done');
        renderBackupScreen();
      }
    }catch(e){ console.error(e); }
    return result;
  };

  const prevNativeFail=window.zipBackupNativeFail;
  window.zipBackupNativeFail=function(message){
    let result;
    try{ result=typeof prevNativeFail==='function'?prevNativeFail.apply(this,arguments):undefined; }catch(e){ console.error(e); }
    try{ renderBackupScreen(); }catch(_){}
    return result;
  };

  const prevOpenPane=window.openBackupTrashPane;
  window.openBackupTrashPane=function(which){
    const result=typeof prevOpenPane==='function'?prevOpenPane.apply(this,arguments):undefined;
    try{
      const nav=document.querySelector('#backupTrash .backupTrashNav');
      if(nav){
        const global=typeof currentProjectId==='undefined'||!currentProjectId;
        nav.classList.toggle('studioGlobalHidden',global);
      }
    }catch(_){}
    try{ if(which!=='trash') renderBackupScreen(); }catch(_){}
    return result;
  };

  function injectMorePermissionEntry(){
    const host=document.getElementById('studioMore');
    if(!host||host.querySelector('[data-studio-backup-permissions]')) return;
    const groups=[...host.querySelectorAll('.studioMoreGroup')];
    const dataGroup=groups.find(g=>(g.querySelector('h3')?.textContent||'').includes('데이터 관리'))||groups[groups.length-1]||host;
    const btn=document.createElement('button');
    btn.type='button';
    btn.setAttribute('data-studio-backup-permissions','1');
    btn.textContent='권한 설정 다시 열기';
    btn.addEventListener('click',()=>openPermissionSetup());
    dataGroup.appendChild(btn);
  }
  const prevSwitchPage=window.studioSwitchPage;
  if(typeof prevSwitchPage==='function'){
    window.studioSwitchPage=function(){
      const result=prevSwitchPage.apply(this,arguments);
      try{ if(arguments[0]==='more') injectMorePermissionEntry(); }catch(_){}
      return result;
    };
  }
  try{
    const moreHost=document.getElementById('studioMore');
    if(moreHost&&typeof MutationObserver==='function') new MutationObserver(()=>injectMorePermissionEntry()).observe(moreHost,{childList:true,subtree:true});
    injectMorePermissionEntry();
  }catch(_){}

  // 가져오기·복원 완료 뒤 화면 갱신
  window.csBackupV290={
    ONBOARD_KEY,LAST_GENERAL_KEY,LAST_BLOG_KEY,GENERAL_FOLDER,BLOG_FOLDER,
    studioBlogBackupData,studioBlogBackupSnapshot,sbBlogFileIds,sbApplyBlogRestore,
    exportStudioBlogBackup,renderBackupScreen,openPermissionSetup,closePermissionSetup,
    permissionStatus,shouldAutoOpenOnboarding,state
  };

  // public global functions for inline handlers / tests
  window.studioBlogBackupData=studioBlogBackupData;
  window.studioBlogBackupSnapshot=studioBlogBackupSnapshot;
  window.studioBackupDo=studioBackupDo;
  window.studioBackupBack=studioBackupBack;
  window.studioBackupChangeFolder=studioBackupChangeFolder;
  window.studioBackupDateStamp=dateStamp;

  setTimeout(()=>{ try{ renderBackupScreen(); }catch(_){} },0);
  setTimeout(()=>{ try{ if(shouldAutoOpenOnboarding()) openPermissionSetup(); }catch(e){ console.error(e); } },700);
})();
