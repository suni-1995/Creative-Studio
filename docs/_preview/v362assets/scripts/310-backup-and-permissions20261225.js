// ===== v2.9.1: 백업 및 복원 개편 · 전체↔블로그 화면 분리 · 블로그 백업 모달 통일 · 인라인 진행 표시 =====
// ① Documents/창작소/전체 백업 · 블로그 백업 (표준 SAF, MANAGE_EXTERNAL_STORAGE 없음)
// ② 전체 백업 ⇄ 블로그 백업 완전 분리 (데이터·미디어 서로 침범 금지)
// ③ 더보기 › 백업 및 복원 화면은 [백업 저장 위치 + 전체 백업]만, 블로그 백업은 블로그 내부 모달에서 같은 디자인으로
// ④ 백업하기 진행/결과는 버튼 바로 아래, 복원하기 진행/결과는 복원 창 목록 자리에 표시
// ⑤ 첫 실행 권한 설정 화면 (음악/오디오 · 알림 · 백업 저장 폴더) — 첫 설치 1회만 표시, 다시 열기 버튼 없음
// v3.0.2: 알림 항목에 알림 권한(POST_NOTIFICATIONS·앱 알림 사용) + 정확한 알람(Android 12+, canScheduleExactAlarms) 상태 표시·요청·설정 이동 추가.
//         거부/영구 거부·앱 알림 꺼짐은 앱 알림 설정 화면으로 안내, 복귀(onResume/visibilitychange) 시 배지 즉시 갱신.
(function(){
  'use strict';
  if(window.csBackupV290) return;

  // v3.0.2: 알림 항목이 보강된 권한 설정 화면을 업데이트 후 한 번 더 보여 주기 위해 키를 v2로 올린다.
  const ONBOARD_KEY='creative_studio_permissions_onboarding_done_v2';
  const LAST_GENERAL_KEY='creative_studio_storyhand_last_zip_backup_v2';
  const LAST_BLOG_KEY='creative_studio_storyhand_last_blog_backup_v290';
  const GENERAL_FOLDER='전체 백업';
  const BLOG_FOLDER='블로그 백업';
  // v2.9.2: 관리 백업은 폴더마다 고정 파일명 1개만 유지한다. (임시 파일 → 검증 → 교체 → 이전 자동 백업 정리는 네이티브가 수행)
  const MANAGED_GENERAL_FILE='전체백업.zip';
  const MANAGED_BLOG_FILE='블로그백업.zip';

  const FOLDER_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  const CHECK_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12.4 2.6 2.6L16 9.6"/></svg>';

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
   *  인라인 진행/결과 표시 (버튼 아래 · 복원 창 목록 자리 · 블로그 모달)
   * ------------------------------------------------------------------ */
  const boxes=Object.create(null);
  const state={
    lists:{general:[],blog:[]},
    selected:{general:'',blog:''},
    openPanel:'',
    pendingAfterFolder:null,
    panelPhase:{general:'list',blog:'list'},
    statusElId:'',
    surface:'' // 'main' | 'blog'
  };

  function paintBox(id){
    const el=id?document.getElementById(id):null;
    if(!el) return;
    const b=boxes[id];
    if(!b||!b.msg){
      el.classList.add('hidden');
      el.classList.remove('active','done','error','indeterminate');
      el.innerHTML='';
      return;
    }
    el.classList.remove('hidden','active','done','error','indeterminate');
    el.classList.add(b.kind);
    const p=b.percent==null?null:Math.max(0,Math.min(100,Math.round(Number(b.percent)||0)));
    if(b.kind==='active'&&p==null) el.classList.add('indeterminate');
    el.innerHTML=`<div class="sbInlineText">${esc(b.msg)}</div>${b.kind==='active'?`<div class="sbInlineBar" aria-hidden="true"><span class="sbInlineFill" style="width:${p==null?38:p}%"></span></div>`:''}`;
  }
  function setBox(id,msg,percent,kind){
    if(!id) return;
    boxes[id]=msg?{msg:String(msg),percent:percent==null?null:percent,kind:kind||'active'}:null;
    paintBox(id);
  }
  function clearBox(id){ setBox(id,'',null,'active'); }

  function routeInlineStatus(msg,percent,stateName){
    const kind=stateName==='done'?'done':(stateName==='error'?'error':'active');
    const id=state.statusElId;
    if(!id) return;
    setBox(id,msg,percent,kind);
    if(id==='sbRestoreStatus-general') handleRestoreStatus('general',msg,kind);
    else if(id==='bbRestoreStatus') handleRestoreStatus('blog',msg,kind);
  }

  function handleRestoreStatus(type,msg,kind){
    if(state.openPanel!==type) return;
    if(kind==='active'){
      if(state.panelPhase[type]!=='working'){
        state.panelPhase[type]='working';
        renderPanel(type);
        paintBox(boxIdFor(type));
      }
      return;
    }
    // done / error → 복원 창에 결과를 남기고 목록을 새로 읽어 다시 고를 수 있게 한다.
    state.panelPhase[type]='list';
    refreshList(type);
    renderPanel(type);
    paintBox(boxIdFor(type));
  }

  function boxIdFor(type){ return type==='blog'?'bbRestoreStatus':'sbRestoreStatus-general'; }

  // 모든 zipStatus 호출(전체 백업·전체 복원·블로그 복원·네이티브 콜백)을 인라인 표시로도 흘려보낸다.
  const prevZipStatus=window.zipStatus;
  window.zipStatus=function(msg,percent,stateName){
    let result;
    try{ result=typeof prevZipStatus==='function'?prevZipStatus.apply(this,arguments):undefined; }catch(e){ console.error(e); }
    try{ routeInlineStatus(msg||'',percent==null?null:percent,stateName||'active'); }catch(e){ console.error(e); }
    return result;
  };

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
      if(!Android.finishZipBackup(MANAGED_BLOG_FILE)) throw new Error('ZIP 파일을 마무리하지 못했습니다.');
    }catch(e){
      try{ Android.abortBlogZipBackup?.(); }catch(_){}
      sbStatus('블로그 백업 실패',0,'error');
      alert(e?.message||'블로그 백업 중 오류가 발생했습니다.');
    }finally{ backupBusy=false; }
  }
  window.exportStudioBlogBackup=exportStudioBlogBackup;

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
    let previousRaw=null;
    try{ previousRaw=JSON.stringify({standaloneBlogs:db.standaloneBlogs||[],projects:db.projects||[],trash:db.trash||[]}); }catch(_){}
    try{
      if(st.map.size!==st.expected.size) throw new Error('첨부 파일이 누락되었습니다.');
      let committed=true;
      try{ committed=typeof Android.commitRestoredInternalMusic==='function'?Android.commitRestoredInternalMusic():true; }catch(_){ committed=false; }
      if(committed===false) throw new Error('음악·영상 보관본 복원 실패');
      sbApplyBlogRestore(st.o,st.map);
      persist();
      // v3.0.3: 내부 저장소(localStorage 또는 IndexedDB)에 실제로 저장된 것이 확인되기 전에는 완료로 표시하지 않는다.
      let savedOk=true;
      try{ if(window.csDbStorage&&typeof window.csDbStorage.ensurePersisted==='function') savedOk=await window.csDbStorage.ensurePersisted(); }catch(_){ savedOk=false; }
      if(!savedOk) throw new Error('내부 저장소에 블로그 복원 데이터를 저장하지 못했습니다. 저장 공간을 확인한 뒤 다시 시도해 주세요.');
      applyTheme();
      renderAll();
      __sbBlogRestore=null;
      // v3.0.4: 복원 성공 + 내부 저장 확인이 끝난 뒤에만 복원 전 안전 백업을 자동 삭제(keep=0)한다.
      //         실패 시에는 catch로 빠져 여기까지 오지 않으므로 안전 백업이 그대로 보존된다.
      try{ if(window.csBackupV303&&typeof window.csBackupV303.pruneSafetyBackupsAfterSuccess==='function') window.csBackupV303.pruneSafetyBackupsAfterSuccess(); else if(typeof Android.pruneSafetyBackups==='function'){ Android.pruneSafetyBackups('general',0); Android.pruneSafetyBackups('blog',0); } }catch(_){}
      sbStatus('블로그 백업 복원이 완료되었습니다.',100,'done');
      alert('블로그 백업 복원이 완료되었습니다.');
      renderBackupScreen();
    }catch(e){
      // v3.0.3: 적용 중 오류가 나면 기존 블로그 데이터로 되돌리고 임시 첨부만 정리한다. (안전 백업은 보관)
      let rolled=true;
      try{
        if(previousRaw){
          const snap=JSON.parse(previousRaw);
          db.standaloneBlogs=snap.standaloneBlogs; db.projects=snap.projects; db.trash=snap.trash;
          persist();
          /* v3.2.0: 되돌린 블로그 데이터의 실제 저장 성공까지 확인한다(실패를 복구 성공으로 안내하지 않는다) */
          let backOk=true;
          try{ if(window.csDbStorage&&typeof window.csDbStorage.ensurePersisted==='function') backOk=await window.csDbStorage.ensurePersisted(); }catch(_){ backOk=false; }
          try{ applyTheme(); renderAll(); }catch(_){}
          rolled=backOk!==false;
        }
      }catch(_){ rolled=false; }
      const safeFiles=(window.csBackupV303&&window.csBackupV303.lastSafetyFiles)||[];
      const msg=String(e&&e.message||'블로그 백업 복원에 실패했습니다.')
        +(rolled?'\n\n기존 블로그 데이터를 이전 상태로 되돌렸습니다.':'\n\n기존 블로그 데이터를 되돌리려 했지만 되돌린 데이터를 저장하지 못했습니다. 복원 전 안전 백업으로 되돌려 주세요.')
        +(safeFiles.length?`\n복원 전 안전 백업(${safeFiles.join(', ')})도 보관되어 있습니다.`:'\n복원 전 안전 백업이 있으면 블로그 백업 복원 목록에서 선택해 되돌릴 수 있습니다.');
      await studioBlogRestoreFail(msg);
    }finally{
      try{ if(typeof Android.endZipRestore==='function') Android.endZipRestore(); }catch(_){}
    }
  };

  window.studioBlogRestoreFail=async function(message){
    const st=__sbBlogRestore;
    __sbBlogRestore=null;
    try{ Android.discardRestoredInternalMusic?.(); }catch(_){}
    if(st) for(const fresh of st.map.values()){ try{ await delFile(fresh); }catch(_){ } }
    sbStatus(message||'블로그 백업 복원에 실패했습니다.',0,'error');
    alert(message||'블로그 백업 복원에 실패했습니다.');
    try{ if(typeof Android.endZipRestore==='function') Android.endZipRestore(); }catch(_){}
  };

  window.studioBlogRestoreCancel=function(){
    __sbBlogRestore=null;
    try{
      if(state.openPanel==='blog'){
        state.panelPhase.blog='list';
        clearBox('bbRestoreStatus');
        refreshList('blog');
        renderPanel('blog');
      }else{
        sbStatus('');
      }
    }catch(_){ sbStatus(''); }
  };

  window.zipRestoreCancel=function(){
    try{
      if(state.openPanel==='general'){
        state.panelPhase.general='list';
        clearBox('sbRestoreStatus-general');
        refreshList('general');
        renderPanel('general');
      }
    }catch(_){ }
  };

  /* ------------------------------------------------------------------ *
   *  백업 저장 위치 · 목록 공통
   * ------------------------------------------------------------------ */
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
      const pinned=type==='blog'?MANAGED_BLOG_FILE:MANAGED_GENERAL_FILE;
      // .tmp 임시 파일·숨김 파일은 목록에 절대 노출하지 않는다. 고정 파일(전체백업.zip/블로그백업.zip)은 항상 맨 위(최신 배지)에 둔다.
      return arr.filter(f=>f&&f.name&&!String(f.name).startsWith('.')&&!/\.tmp$/i.test(String(f.name)))
        .sort((a,b)=>(Number(b.modified)||0)-(Number(a.modified)||0)||String(b.name).localeCompare(String(a.name)))
        .sort((a,b)=>Number(b.name===pinned)-Number(a.name===pinned));
    }catch(_){ return []; }
  }
  function refreshList(type){
    state.lists[type]=fetchBackupList(type);
    const list=state.lists[type]||[];
    if(!list.some(f=>f.name===state.selected[type])) state.selected[type]=(list[0]&&list[0].name)||'';
  }
  function lastGeneralBackupText(){
    let g=0;
    try{ g=Number(localStorage.getItem(LAST_GENERAL_KEY)||0)||0; }catch(_){}
    return `마지막 전체 백업: ${g?new Date(g).toLocaleString('ko-KR'):'없음'}`;
  }
  function lastBlogBackupText(){
    let b=0;
    try{ b=Number(localStorage.getItem(LAST_BLOG_KEY)||0)||0; }catch(_){}
    return `마지막 블로그 백업: ${b?new Date(b).toLocaleString('ko-KR'):'없음'}`;
  }
  function updateFolderCard(prefix){
    const connected=hasBackupFolder();
    const nameEl=document.getElementById(prefix+'FolderName');
    const pathEl=document.getElementById(prefix+'FolderPath');
    const checkEl=document.getElementById(prefix+'FolderCheck');
    const btn=document.getElementById(prefix+'ChangeFolderBtn');
    const card=document.getElementById(prefix+'FolderCard');
    if(nameEl) nameEl.textContent=connected?(backupFolderName()||'창작소'):'연결되지 않음';
    if(pathEl) pathEl.textContent=connected?(backupFolderPath()||'내장 저장공간 / Documents / 창작소'):'백업 폴더를 선택해 주세요.';
    if(checkEl) checkEl.classList.toggle('connected',connected);
    if(btn) btn.textContent=connected?'저장 폴더 변경':'저장 폴더 선택';
    if(card) card.classList.toggle('connected',connected);
  }

  /* ------------------------------------------------------------------ *
   *  복원 창 (전체 백업 · 블로그 백업 공용 렌더러)
   * ------------------------------------------------------------------ */
  function panelHostId(type){ return type==='blog'?'bbRestorePanel':'sbRestorePanel-general'; }
  function renderPanel(type){
    const host=document.getElementById(panelHostId(type));
    if(!host) return;
    if(state.openPanel!==type){ host.classList.add('hidden'); host.innerHTML=''; return; }
    host.classList.remove('hidden');
    const isBlog=type==='blog';
    const label=isBlog?'블로그 백업':'전체 백업';
    const statusId=boxIdFor(type);
    const phase=state.panelPhase[type]||'list';
    let body='';
    if(phase==='loading'||phase==='working'){
      body=`<div class="sbInlineStatus hidden" id="${statusId}" role="status" aria-live="polite"></div>`;
    }else{
      const list=state.lists[type]||[];
      body=`<div class="sbInlineStatus hidden" id="${statusId}" role="status" aria-live="polite"></div>`;
      if(!list.length){
        body+=`<div class="sbRestoreEmpty">${label} 폴더에 복원할 백업 파일이 없습니다.</div><button type="button" class="sbDirectBtn" data-sb-direct-restore="${type}">파일에서 직접 선택</button>`;
      }else{
        body+=`<div class="sbRestoreHint">복원할 백업을 선택해 주세요. 가장 최근 백업이 기본 선택됩니다.</div><div class="sbRestoreList" role="radiogroup" aria-label="${label} 백업 목록">${list.map((f,i)=>`<label class="sbRestoreItem ${i===0?'latest':''} ${state.selected[type]===f.name?'selected':''}"><input type="radio" name="sbRestore-${type}" value="${esc(f.name)}" ${state.selected[type]===f.name?'checked':''}><span class="sbRestoreFileMain"><span class="sbRestoreFileName">${esc(f.name)}</span>${i===0?'<span class="sbLatestBadge">최신</span>':''}<span class="sbRestoreMeta">${esc(fileMeta(f))}</span></span></label>`).join('')}</div><div class="sbRestoreActions"><button type="button" class="primary" data-sb-do-restore="${type}">선택한 백업 복원</button><button type="button" class="sbDirectBtn" data-sb-direct-restore="${type}">파일에서 직접 선택</button></div>`;
      }
    }
    host.innerHTML=`<div class="sbRestoreHead"><b>${label} 복원</b><button type="button" class="sbPanelClose" data-sb-close-panel="${type}" aria-label="닫기">×</button></div>${body}`;
    paintBox(statusId);
  }

  function renderBackupScreen(){
    updateFolderCard('sb');
    const last=document.getElementById('lastBackupInfo');
    if(last) last.textContent=lastGeneralBackupText();
    renderPanel('general');
    try{ if(typeof window.renderBackupFolderInfo==='function') window.renderBackupFolderInfo(); }catch(_){}
    renderBlogBackupModal();
  }
  window.studioBackupRender=renderBackupScreen;
  function renderBlogBackupModal(){
    if(!document.getElementById('blogBackupCard')) return;
    updateFolderCard('bb');
    const last=document.getElementById('bbLastBackupInfo');
    if(last) last.textContent=lastBlogBackupText();
    renderPanel('blog');
  }

  function studioBackupBack(){
    state.openPanel='';
    state.statusElId='';
    state.surface='';
    state.panelPhase.general='list';
    clearBox('sbGeneralStatus');
    clearBox('sbRestoreStatus-general');
    try{
      if(typeof window.studioSwitchPage==='function'){ window.studioSwitchPage('more'); return; }
    }catch(_){}
    try{ if(typeof window.home==='function') window.home(); }catch(_){}
  }

  function studioBackupChangeFolder(){
    if(!hasAndroid()||typeof Android.chooseBackupFolder!=='function'){alert('백업 폴더 변경은 Android 앱에서 사용할 수 있습니다.');return}
    state.pendingAfterFolder=null;
    state.statusElId=document.getElementById('blogBackupCard')?'bbStatus':'sbGeneralStatus';
    sbStatus('백업 저장 폴더를 선택해 주세요. (Download·Documents 안의 하위 폴더 예: 창작소)',null,'active');
    try{ Android.chooseBackupFolder(); }catch(e){ sbStatus('폴더 선택을 열지 못했습니다.',0,'error'); }
  }

  function runBackup(type){
    if(type==='blog'){
      state.statusElId='bbStatus';
      // v3.0.4: 313(v3.0.3 안전성 보강)이 덮어쓴 window.exportStudioBlogBackup 을 반드시 거친다.
      //         (지역 함수를 바로 부르면 락·매니페스트·첨부 누락 검사·블로그 전용 문구가 모두 우회된다)
      try{ if(typeof window.exportStudioBlogBackup==='function') return window.exportStudioBlogBackup(); }catch(e){ console.error(e); }
      return exportStudioBlogBackup();
    }
    state.statusElId='sbGeneralStatus';
    try{ if(typeof window.exportZipBackup==='function') return window.exportZipBackup(); }catch(e){ console.error(e); }
    alert('전체 백업을 시작하지 못했습니다.');
  }

  function studioBackupDo(type){
    type=type==='blog'?'blog':'general';
    if(!hasAndroid()||typeof Android.beginZipBackup!=='function'){alert('백업은 Android 앱에서 사용할 수 있습니다.');return}
    state.statusElId=type==='blog'?'bbStatus':'sbGeneralStatus';
    clearBox(state.statusElId);
    if(!hasBackupFolder()){
      state.pendingAfterFolder={action:'backup',type};
      sbStatus('백업 저장 폴더가 연결되어 있지 않습니다. 저장 폴더를 선택하면 백업을 시작합니다.',null,'active');
      try{ Android.chooseBackupFolder?.(); }catch(_){}
      return;
    }
    return runBackup(type);
  }

  function openRestorePanel(type){
    if(!hasBackupFolder()){
      state.pendingAfterFolder={action:'restorePanel',type};
      state.statusElId=type==='blog'?'bbStatus':'sbGeneralStatus';
      sbStatus('백업 저장 폴더가 연결되어 있지 않습니다. 저장 폴더를 선택해 주세요.',null,'active');
      try{ Android.chooseBackupFolder?.(); }catch(_){}
      return;
    }
    state.openPanel=type;
    state.panelPhase[type]='loading';
    state.lists[type]=[];
    state.selected[type]='';
    state.statusElId=boxIdFor(type);
    setBox(state.statusElId,`${type==='blog'?'블로그':'전체'} 백업 목록을 불러오는 중…`,null,'active');
    renderPanel(type);
    if(type==='blog') renderBlogBackupModal(); else renderBackupScreen();
    paintBox(state.statusElId);
    setTimeout(()=>{
      if(state.openPanel!==type) return;
      refreshList(type);
      state.panelPhase[type]='list';
      clearBox(boxIdFor(type));
      renderPanel(type);
    },30);
  }
  window.studioBackupRestore=function(type){
    type=type==='blog'?'blog':'general';
    if(!hasAndroid()){alert('백업 복원은 Android 앱에서 사용할 수 있습니다.');return}
    openRestorePanel(type);
  };

  function directPickRestore(type){
    if(!hasAndroid()){alert('백업 복원은 Android 앱에서 사용할 수 있습니다.');return}
    state.panelPhase[type]='working';
    state.statusElId=boxIdFor(type);
    renderPanel(type);
    sbStatus('복원할 ZIP 백업 파일을 선택해 주세요.',null,'active');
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
    const host=document.getElementById(panelHostId(type));
    const checked=host?.querySelector('input[name="sbRestore-'+type+'"]:checked');
    const name=checked?checked.value:state.selected[type];
    if(!name){ sbStatus('복원할 백업 파일을 선택해 주세요.',0,'error'); return; }
    const msg=type==='blog'
      ? '블로그 백업을 복원하시겠습니까?\n\n현재 블로그 데이터와 미디어가 백업 내용으로 바뀝니다. 다른 창작소 데이터(프로젝트·설정·캐릭터 등)는 그대로 유지됩니다.'
      : '전체 백업을 복원하시겠습니까?\n\n현재 창작소 데이터(프로젝트·설정·캐릭터 등)가 백업 내용으로 바뀝니다. 블로그 데이터와 미디어는 그대로 유지됩니다.';
    if(!confirm(msg)) return;
    state.panelPhase[type]='working';
    state.statusElId=boxIdFor(type);
    renderPanel(type);
    sbStatus(`${type==='blog'?'블로그':'전체'} 백업 복원 준비 중… ${name}`,5);
    try{ Android.restoreBackupFile(type,name); }
    catch(e){ sbStatus('백업 파일을 열지 못했습니다.',0,'error'); alert(e?.message||'백업 파일을 열지 못했습니다.'); }
  }

  /* ------------------------------------------------------------------ *
   *  블로그 내부 「블로그 백업 & 복원」 모달 — 더보기 백업 화면과 같은 카드 디자인
   * ------------------------------------------------------------------ */
  function blogModalHtml(){
    const connected=hasBackupFolder();
    const name=connected?(backupFolderName()||'창작소'):'연결되지 않음';
    const path=connected?(backupFolderPath()||'내장 저장공간 / Documents / 창작소'):'백업 폴더를 선택해 주세요.';
    return `<div class="backupMainCard blogBackupCard" id="blogBackupCard">
      <div class="sbHeader"><button type="button" class="sbBackBtn" data-bb-close aria-label="뒤로">←</button><h2>블로그 백업 &amp; 복원</h2></div>
      <section class="sbCard ${connected?'connected':''}" id="bbFolderCard" aria-labelledby="bbFolderCardTitle">
        <div class="sbCardTitle" id="bbFolderCardTitle">백업 저장 위치</div>
        <div class="sbFolderRow"><span class="sbFolderIcon" aria-hidden="true">${FOLDER_SVG}</span><div class="sbFolderText"><b id="bbFolderName">${esc(name)}</b><div class="sbFolderPath" id="bbFolderPath">${esc(path)}</div></div><span class="sbFolderCheck ${connected?'connected':''}" id="bbFolderCheck" aria-hidden="true">${CHECK_SVG}</span></div>
        <button type="button" class="sbChangeFolderBtn" id="bbChangeFolderBtn">${connected?'저장 폴더 변경':'저장 폴더 선택'}</button>
        <div class="sbNote">앱을 삭제해도 백업 파일은 유지됩니다.<br>Download·Documents 안의 하위 폴더(예: 창작소)를 선택해 주세요.</div>
      </section>
      <section class="sbCard" id="bbBackupCard" data-backup-card="blog" aria-labelledby="bbBackupTitle">
        <div class="sbCardTitle" id="bbBackupTitle">블로그 백업</div>
        <div class="sbBtnRow"><button type="button" class="primary sbActionBtn" id="bbBackupBtn">백업하기</button><button type="button" class="sbActionBtn sbRestoreBtn" id="bbRestoreBtn">복원하기</button></div>
        <div class="sbInlineStatus hidden" id="bbStatus" role="status" aria-live="polite"></div>
        <div class="sbRestorePanel hidden" id="bbRestorePanel"></div>
      </section>
      <div class="sbSplitNote">블로그 대문, 이름, 소개, 테마, 잠금 설정, 게시글, 분류 및 첨부 이미지·음악·영상을 전용 ZIP에 저장합니다. 전체 백업에는 블로그가 포함되지 않습니다.</div>
      <div class="backupSummaryBox sbSummary"><div id="bbLastBackupInfo" class="backupSummaryMain"></div></div>
      <details class="legacyBackupBox"><summary>기존 JSON 백업 · 복원</summary><div class="stack legacyBackupBody"><div class="note">이전 버전의 블로그 JSON 백업 파일을 복원할 때만 사용합니다. 일반 ZIP 백업·복원은 위의 [블로그 백업]을 사용해 주세요.</div><label class="btn" style="text-align:center">기존 JSON 복원<input type="file" accept=".json,application/json" id="bbLegacyFile" hidden></label></div></details>
      <button type="button" class="sbCloseModalBtn" id="bbCloseBtn">닫기</button>
    </div>`;
  }

  function openBlogBackupModal(){
    if(typeof window.openModal!=='function'){ alert('블로그 백업 창을 열 수 없습니다.'); return; }
    state.surface='blog';
    state.openPanel='';
    state.panelPhase.blog='list';
    state.lists.blog=[];
    state.selected.blog='';
    state.statusElId='';
    state.pendingAfterFolder=null;
    boxes.bbStatus=null; boxes.bbRestoreStatus=null; boxes['sbRestoreStatus-general']=null;
    window.openModal(blogModalHtml());
    const legacy=document.getElementById('bbLegacyFile');
    if(legacy) legacy.onchange=()=>{
      const file=legacy.files&&legacy.files[0];
      if(!file) return;
      try{ window.closeModal?.(); }catch(_){}
      if(typeof window.csBlogLegacyRestore==='function') window.csBlogLegacyRestore(file);
      else alert('기존 JSON 복원을 시작할 수 없습니다.');
    };
    renderBlogBackupModal();
  }
  window.openBlogBackupModal=openBlogBackupModal;

  const prevCloseModal=window.closeModal;
  window.closeModal=function(){
    try{
      if(state.surface==='blog'||document.getElementById('blogBackupCard')){
        if(state.openPanel==='blog') state.openPanel='';
        if(state.statusElId==='bbStatus'||state.statusElId==='bbRestoreStatus') state.statusElId='';
        state.panelPhase.blog='list';
      }
    }catch(_){}
    return typeof prevCloseModal==='function'?prevCloseModal.apply(this,arguments):undefined;
  };

  /* ------------------------------------------------------------------ *
   *  클릭/변경 공통 처리 (메인 백업 화면 + 블로그 모달)
   * ------------------------------------------------------------------ */
  function onBackupUiClick(e){
    const target=e.target;
    if(!target||typeof target.closest!=='function') return;
    if(target.closest('[data-bb-close]')||target.closest('#bbCloseBtn')){
      try{ window.closeModal?.(); }catch(_){}
      return;
    }
    if(target.closest('#bbChangeFolderBtn')){ studioBackupChangeFolder(); return; }
    if(target.closest('#bbBackupBtn')){ studioBackupDo('blog'); return; }
    if(target.closest('#bbRestoreBtn')){
      if(!hasAndroid()){alert('백업 복원은 Android 앱에서 사용할 수 있습니다.');return}
      openRestorePanel('blog'); return;
    }
    const t=target.closest('[data-sb-close-panel],[data-sb-direct-restore],[data-sb-do-restore]');
    if(!t) return;
    if(t.hasAttribute('data-sb-close-panel')){
      const type=t.getAttribute('data-sb-close-panel')==='blog'?'blog':'general';
      state.openPanel='';
      state.panelPhase[type]='list';
      clearBox(boxIdFor(type));
      renderPanel(type);
      return;
    }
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
    let audio=false,notif=false,exact=true,backup=false;
    try{ if(hasAndroid()&&typeof Android.hasMusicPermission==='function') audio=!!Android.hasMusicPermission(); }catch(_){}
    try{
      if(hasAndroid()&&typeof Android.hasNotificationPermission==='function') notif=!!Android.hasNotificationPermission();
      else if(hasAndroid()&&typeof Android.hasMusicNotificationPermission==='function') notif=!!Android.hasMusicNotificationPermission();
    }catch(_){}
    // 정확한 알람(Android 12+, SCHEDULE_EXACT_ALARM): 브리지가 없으면 제한 없음으로 본다.
    try{
      if(hasAndroid()&&typeof Android.hasExactAlarmPermission==='function') exact=!!Android.hasExactAlarmPermission();
      else if(hasAndroid()&&typeof Android.isProjectAlarmExact==='function') exact=!!Android.isProjectAlarmExact();
    }catch(_){ exact=true; }
    backup=hasBackupFolder();
    return {audio,notif,exact,backup};
  }

  function notificationItemHtml(s){
    const allOk=!!(s.notif&&s.exact);
    const badge=allOk?'허용됨 ✓':(s.notif?'알람 필요':'미허용');
    const actions=[];
    if(!s.notif) actions.push(`<button type="button" class="poAction" data-po-action="notification">허용</button>`);
    if(!s.exact) actions.push(`<button type="button" class="poAction poActionSub" data-po-action="exactAlarm">알람 설정</button>`);
    const actionHtml=actions.length?actions.join(''):`<button type="button" class="poAction poDone" data-po-action="notification" aria-pressed="true">✓</button>`;
    return `<div class="poItem poItemNotification" data-po-item="notification"><span class="poIcon" aria-hidden="true">🔔</span><div class="poText"><b>알림</b><div class="poDesc">프로젝트 알림과 음악 재생 알림을 표시합니다.</div><div class="poSubStatus" data-po-sub="notifPerm"><span class="poSubDot ${s.notif?'ok':''}"></span>알림 권한 · ${s.notif?'허용됨':'미허용'}</div><div class="poSubStatus" data-po-sub="exactAlarm"><span class="poSubDot ${s.exact?'ok':''}"></span>정확한 알람 · ${s.exact?'허용됨':'필요'}</div></div><div class="poRight"><span class="poBadge ${allOk?'ok':''}" data-po-badge="notification">${badge}</span>${actionHtml}</div></div>`;
  }

  function onboardingHtml(){
    const s=permissionStatus();
    const item=(key,icon,title,desc,ok,okText,btnText)=>`<div class="poItem" data-po-item="${key}"><span class="poIcon" aria-hidden="true">${icon}</span><div class="poText"><b>${title}</b><div class="poDesc">${desc}</div></div><div class="poRight"><span class="poBadge ${ok?'ok':''}" data-po-badge="${key}">${ok?okText:'미허용'}</span><button type="button" class="poAction ${ok?'poDone':''}" data-po-action="${key}" ${ok?'aria-pressed="true"':''}>${ok?'✓':btnText}</button></div></div>`;
    return `<div class="poSheet" role="dialog" aria-modal="true" aria-label="권한 설정"><div class="poHead"><div class="poLogo" aria-hidden="true">✦</div><h2>창작소를 시작하기 전에</h2><p>앱을 편하게 사용하려면 아래 항목을 허용해 주세요.<br>이 안내는 처음 한 번만 표시됩니다.</p></div><div class="poList">${item('audio','🎵','음악 / 오디오 접근','기기의 음악을 불러와 재생합니다.',s.audio,'허용됨 ✓','허용')}${notificationItemHtml(s)}${item('backup','🗂️','백업 저장 폴더','창작소 폴더에 전체 백업과 블로그 백업을 저장합니다.',s.backup,'연결됨 ✓','연결')}</div><div class="poNote">백업 저장 폴더를 연결하면 <b>전체 백업</b> · <b>블로그 백업</b> 폴더가 자동으로 만들어집니다.<br>Download·Documents 안의 하위 폴더(예: 창작소)를 선택해 주세요.</div><div class="poActions"><button type="button" class="primary" data-po-start>시작하기</button><button type="button" data-po-later>나중에 하기</button></div></div>`;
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
      else if(key==='notification'&&!s.notif){
        try{
          if(typeof Android.requestNotificationPermission==='function') Android.requestNotificationPermission();
          else if(typeof Android.requestMusicNotificationPermission==='function') Android.requestMusicNotificationPermission();
        }catch(_){}
      }
      else if(key==='exactAlarm'&&!s.exact){
        try{
          if(typeof Android.openExactAlarmSettings==='function') Android.openExactAlarmSettings();
          else if(typeof Android.openProjectAlarmExactSettings==='function') Android.openProjectAlarmExactSettings();
        }catch(_){}
      }
      else if(key==='backup'&&!s.backup){ try{ Android.chooseBackupFolder(); }catch(_){} }
      return;
    }
    if(e.target.closest('[data-po-start]')||e.target.closest('[data-po-later]')){ finishPermissionSetup(); }
  }
  document.addEventListener('click',onPermissionUiClick);

  function shouldAutoOpenOnboarding(){
    if(!hasAndroid()) return false;
    // 실제 앱 브리지(권한·폴더 API)가 있을 때만 첫 실행 안내를 띄운다.
    if(typeof Android.hasMusicPermission!=='function'||typeof Android.hasBackupFolder!=='function') return false;
    if(typeof Android.hasMusicNotificationPermission!=='function'&&typeof Android.hasNotificationPermission!=='function') return false;
    let done=false;
    try{ done=localStorage.getItem(ONBOARD_KEY)==='1'; }catch(_){}
    if(done) return false;
    const s=permissionStatus();
    if(s.audio&&s.notif&&s.exact&&s.backup){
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
  wrapCallback('onNotificationPermissionResult',()=>refreshPermissionSetup());
  // v3.0.2: 시스템 알림·정확한 알람 설정 화면에서 돌아오면(onResume → studioResumeRepair / visibilitychange / focus) 배지 즉시 갱신
  wrapCallback('studioResumeRepair',()=>refreshPermissionSetup());
  try{ document.addEventListener('visibilitychange',()=>{ if(!document.hidden) refreshPermissionSetup(); }); }catch(_){}
  try{ window.addEventListener('focus',()=>refreshPermissionSetup()); }catch(_){}

  const prevFolderChanged=window.backupFolderChanged;
  window.backupFolderChanged=function(){
    let result;
    try{ result=typeof prevFolderChanged==='function'?prevFolderChanged.apply(this,arguments):undefined; }catch(e){ console.error(e); }
    refreshPermissionSetup();
    updateFolderCard('sb');
    updateFolderCard('bb');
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
        if(state.statusElId==='sbGeneralStatus'||state.statusElId==='sbRestoreStatus-general') sbStatus('전체 백업이 저장되었습니다 · '+n,100,'done');
        if(state.openPanel==='general'&&state.panelPhase.general==='list') refreshList('general');
        renderBackupScreen();
      }else if(n.startsWith('블로그백업')){
        try{ localStorage.setItem(LAST_BLOG_KEY,String(Date.now())); }catch(_){}
        if(state.statusElId==='bbStatus'||state.statusElId==='bbRestoreStatus') sbStatus('블로그 백업이 저장되었습니다 · '+n,100,'done');
        if(state.openPanel==='blog'&&state.panelPhase.blog==='list') refreshList('blog');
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
    try{
      if(which!=='trash'){
        const entering=state.surface!=='main';
        state.surface='main';
        if(entering){
          state.openPanel='';
          state.panelPhase.general='list';
          state.statusElId='';
          clearBox('sbGeneralStatus');
          clearBox('sbRestoreStatus-general');
        }
        renderBackupScreen();
      }
    }catch(_){}
    return result;
  };

  // 가져오기·복원 완료 뒤 화면 갱신
  window.csBackupV290={
    ONBOARD_KEY,LAST_GENERAL_KEY,LAST_BLOG_KEY,GENERAL_FOLDER,BLOG_FOLDER,MANAGED_GENERAL_FILE,MANAGED_BLOG_FILE,
    studioBlogBackupData,studioBlogBackupSnapshot,sbBlogFileIds,sbApplyBlogRestore,
    exportStudioBlogBackup,renderBackupScreen,renderBlogBackupModal,openPermissionSetup,closePermissionSetup,
    permissionStatus,shouldAutoOpenOnboarding,state,fetchBackupList,openBlogBackupModal
  };
  window.csBackupV291=window.csBackupV290;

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
