// ===== v3.0.3: 백업·복원·저장 안정성 전면 보강 =====
// ① 전체·블로그 백업 첨부 파일 전수 수집(이미지·동영상·음악·소스·캐릭터 이미지·장문/타임라인/일기/캐릭터 타임라인/창작물/SNS/휴지통/표지 등)
//    · 필요한 첨부 파일을 읽거나 ZIP에 저장하지 못하면 백업 실패 — 기존 정상 백업은 그대로 두고 임시 파일만 정리
//    · 이미 삭제되었거나 잘못된 참조는 임의로 삭제하지 않고 '참조만 남은 항목'으로 구분해 안내
//    · 새 백업에는 검증용 매니페스트(_backupManifest)를 기록(없는 구버전 백업도 복원 가능)
// ② 모든 복원 경로(목록·직접 선택·전체/블로그 ZIP·기존 JSON)에서 대상 검증 → 복원 전 안전 백업(별도 파일명) → 적용
//    · 안전 백업 생성/검증 실패 시 복원 중단 · 복원 성공 + 내부 저장 확인 뒤에만 오래된 안전 백업 정리
// ③ 백업 도중 강제 종료 대비: 앱 시작·백업 폴더 접근 시 잔존 .pending/.prev 확인·복구(네이티브) · 중복 실행 락
// ④ 복원 실패 시 롤백 + 실제 저장 확인 전에는 완료 안내 금지
(function(){
  'use strict';
  if(window.csBackupSafetyV303) return;

  const MANAGED_GENERAL_FILE='전체백업.zip';
  const MANAGED_BLOG_FILE='블로그백업.zip';
  const SAFETY_PREFIX='복원전_안전백업_';
  // v3.0.4: 복원 성공 + 내부 저장 확인 뒤에는 복원 전 안전 백업을 남기지 않는다(실패·오류·중단 시에만 보존).
  const SAFETY_KEEP=0;
  const SAFETY_RE=/^복원전_안전백업_(전체|블로그)_\d{8}_\d{6}(?:_\d+)?\.zip$/;
  const LEDGER_KEY='creative_studio_attachment_ledger_v1';
  // v3.0.4: 레거시 음악 트랙(IndexedDB 파일)의 저장 키는 addCharacterMusic/addSettingMusic 이 만드는
  // 'music_…' / 'smusic_…' 뿐이다. 그 밖의 m.id(음악 라이브러리·트랙 메타 ID)는 파일 참조가 아니다.
  const LEGACY_MUSIC_ID_RE=/^(?:music|smusic)_[A-Za-z0-9_-]+$/;

  const hasAndroid=()=>typeof window.Android!=='undefined' && window.Android!==null;
  const clone=o=>JSON.parse(JSON.stringify(o));
  const tick=()=>new Promise(r=>setTimeout(r,0));
  const pad2=n=>String(n).padStart(2,'0');

  function zipStatus(msg,percent,stateName){
    try{ if(typeof window.zipStatus==='function'){ window.zipStatus(msg,percent==null?null:percent,stateName||'active'); } }catch(_){ }
  }
  function userAlert(msg){ try{ window.alert(msg); }catch(_){ } }

  /* ------------------------------------------------------------------ *
   *  중복 실행 방지 락 (백업·안전 백업·기존 JSON 복원) + 복원 상태
   * ------------------------------------------------------------------ */
  const lock={busy:false, kind:''};
  let restoreContext=null;
  let lastSafetyFiles=[];
  let lastReport=null;
  let activeCreatedTrack=null;

  function acquireLock(kind){
    if(lock.busy) return false;
    lock.busy=true; lock.kind=String(kind||'');
    return true;
  }
  function releaseLock(){
    lock.busy=false; lock.kind='';
  }
  function reportBusy(label){
    const msg='다른 백업 또는 복원 작업이 진행 중입니다. 끝난 뒤 다시 시도해 주세요.';
    zipStatus(msg,0,'error');
    userAlert(label+'을(를) 시작하지 못했습니다.\n'+msg);
  }

  /* ------------------------------------------------------------------ *
   *  첨부 파일 저장 이력(생성/삭제) — 실제로 필요한데 사라진 파일과
   *  이미 삭제된 참조를 구분하기 위한 UUID별 기록
   * ------------------------------------------------------------------ */
  let ledger=loadLedger();
  function loadLedger(){
    try{
      const raw=localStorage.getItem(LEDGER_KEY);
      if(raw){ const o=JSON.parse(raw); return {created:(o&&o.created)||{}, deleted:(o&&o.deleted)||{}}; }
    }catch(_){ }
    return {created:{},deleted:{}};
  }
  function trimLedger(){
    const trim=(obj,max)=>{
      const keys=Object.keys(obj);
      if(keys.length<=max) return;
      keys.sort((a,b)=>(Number(obj[a])||0)-(Number(obj[b])||0));
      for(let i=0;i<keys.length-max;i++) delete obj[keys[i]];
    };
    trim(ledger.created,6000); trim(ledger.deleted,1500);
  }
  function saveLedger(){ try{ trimLedger(); localStorage.setItem(LEDGER_KEY,JSON.stringify(ledger)); }catch(_){ } }
  function markLedgerCreated(id){
    if(!id||typeof id!=='string') return;
    if(ledger.deleted[id]) delete ledger.deleted[id];
    ledger.created[id]=Date.now(); saveLedger();
  }
  function markLedgerDeleted(id){
    if(!id||typeof id!=='string') return;
    if(ledger.created[id]) delete ledger.created[id];
    ledger.deleted[id]=Date.now(); saveLedger();
  }

  // 모든 파일 저장·삭제는 putFile/delFile/clearFiles 를 지나므로 여기서 이력을 남긴다.
  const origPutFile=window.putFile;
  if(typeof origPutFile==='function'){
    window.putFile=async function(id,data){
      const r=await origPutFile.apply(this,arguments);
      if(data) markLedgerCreated(id);
      try{ if(activeCreatedTrack&&id) activeCreatedTrack.add(id); }catch(_){ }
      return r;
    };
  }
  const origDelFile=window.delFile;
  if(typeof origDelFile==='function'){
    window.delFile=async function(id){
      const r=await origDelFile.apply(this,arguments);
      markLedgerDeleted(id);
      return r;
    };
  }
  const origClearFiles=window.clearFiles;
  if(typeof origClearFiles==='function'){
    window.clearFiles=async function(){
      const r=await origClearFiles.apply(this,arguments);
      ledger={created:{},deleted:{}}; saveLedger();
      return r;
    };
  }

  /* ------------------------------------------------------------------ *
   *  첨부 참조 전수 수집 (필드 이름 기준 재귀 탐색 + 기록 배열 직접 처리)
   * ------------------------------------------------------------------ */
  const SINGLE_ID_KEYS={
    imageId:'이미지', timelineImageId:'타임라인 이미지', portraitId:'캐릭터 이미지',
    coverImageId:'표지 이미지', specialCoverImageId:'대표 이미지'
  };
  const ARRAY_ID_KEYS={ imageIds:'이미지', diaryImageIds:'일기 이미지', fileIds:'이미지' };
  const FILE_RECORD_KINDS={ images:'이미지', sources:'소스파일', videos:'동영상' };
  const SKIP_KEYS=new Set(['editHistory','recentViews']);

  function isValidAttachmentId(id){
    if(typeof id!=='string') return false;
    const s=id.trim();
    if(!s||s.length>300||s==='undefined'||s==='null') return false;
    if(/[\u0000-\u001f\u007f/\\]/.test(s)) return false;
    if(/^data:/i.test(s)||/^https?:/i.test(s)) return false;
    return true;
  }
  function ownerName(o){
    if(!o||typeof o!=='object') return '';
    const t=o.title||o.name||o.label||o.text||o.caption||o.blog&&o.blog.name||'';
    return String(t).replace(/\s+/g,' ').trim().slice(0,40);
  }
  function collectGeneralRefs(root){
    const refs=[];
    const seen=new Set();
    function add(rawId,kind,owner,path){
      if(rawId==null) return;
      if(typeof rawId!=='string'){
        if(typeof rawId==='number') return; // 숫자 id는 첨부 파일 id가 아니다
        refs.push({id:String(rawId),kind,owner,path,invalid:true}); return;
      }
      const id=rawId.trim();
      if(!id) return;
      refs.push({id,kind,owner,path,invalid:!isValidAttachmentId(id)});
    }
    function walk(val,path,owner,trashPrefix,depth){
      if(depth>48||val==null) return;
      if(Array.isArray(val)){
        const key=path.slice(path.lastIndexOf('.')+1);
        const recKind=FILE_RECORD_KINDS[key];
        for(const item of val){
          if(typeof item==='string'){
            if(key==='images') add(item,trashPrefix+'이미지',owner,path);
            continue;
          }
          if(item&&typeof item==='object'){
            if(recKind){
              const ow=ownerName(item)||owner;
              if(typeof item.id==='string') add(item.id,trashPrefix+recKind,ow,path+'.id');
              if(Array.isArray(item.fileIds)) for(const f of item.fileIds) add(f,trashPrefix+'이미지',ow,path+'.fileIds');
            }
            walk(item,path+'[]',ownerName(item)||owner,trashPrefix,depth+1);
          }
        }
        return;
      }
      if(typeof val!=='object') return;
      if(seen.has(val)) return; seen.add(val);
      for(const [k,v] of Object.entries(val)){
        if(SKIP_KEYS.has(k)) continue;
        if(k==='trash'&&Array.isArray(v)){
          for(const t of v){
            if(t==null) continue;
            const ow=ownerName(t&&t.data)||owner;
            walk(t,path+'.trash',ow,'휴지통 · ',depth+1);
          }
          continue;
        }
        if(Object.prototype.hasOwnProperty.call(SINGLE_ID_KEYS,k)){
          if(typeof v==='string'&&v.trim()) add(v,trashPrefix+SINGLE_ID_KEYS[k],owner,path+'.'+k);
          else if(v!=null&&typeof v==='object'&&!Array.isArray(v)&&false){ /* 참조 객체 아님 */ }
          continue;
        }
        if(Object.prototype.hasOwnProperty.call(ARRAY_ID_KEYS,k)&&Array.isArray(v)){
          for(const id of v) add(id,trashPrefix+ARRAY_ID_KEYS[k],owner,path+'.'+k);
          continue;
        }
        if(k==='images'&&Array.isArray(v)){
          walk(v,path+'.images',owner,trashPrefix,depth+1);
          continue;
        }
        if(k==='musicTracks'&&Array.isArray(v)){
          for(const m of v){
            if(!m||typeof m!=='object') continue;
            // v3.0.4: 트랙 메타 ID(m.id)와 실제 저장 파일 ID를 구분한다.
            //  · 기기 보관본 트랙(internalMusicId 64hex)의 파일은 checkNativeMedia()가 기기에서 확인한다.
            //  · 레거시 IDB 트랙만 m.id 가 IndexedDB 파일 키다. 이력(ledger)에 저장 기록이 있거나
            //    레거시 키 형식(music_/smusic_)일 때만 파일 참조로 수집해 잘못된 ID 수집 오탐을 막는다.
            const mid=typeof m.id==='string'?m.id.trim():'';
            if(!mid) continue;
            if(LEGACY_MUSIC_ID_RE.test(mid)||ledger.created[mid]||ledger.deleted[mid]){
              add(mid,trashPrefix+'음악',owner,path+'.musicTracks');
            }
          }
          continue;
        }
        if(v&&typeof v==='object') walk(v,path+'.'+k,owner,trashPrefix,depth+1);
      }
    }
    walk(root,'$','','',0);
    return refs;
  }

  function collectBlogRefs(meta){
    const refs=[];
    const add=(id,kind,owner)=>{
      if(id==null) return;
      if(typeof id!=='string'||!id.trim()) return;
      refs.push({id:id.trim(),kind,owner,path:'blog',invalid:!isValidAttachmentId(id)});
    };
    const addHtml=(html,owner)=>{
      const re=/data-blog-file=["']([^"']+)["']/g; let m; const s=String(html||'');
      while((m=re.exec(s))) add(m[1],'블로그 첨부 이미지',owner);
    };
    const addBlog=p=>{
      if(!p||typeof p!=='object') return;
      const owner=String((p.blog&&p.blog.name)||p.name||'블로그').replace(/\s+/g,' ').trim().slice(0,40);
      add(p.coverImageId,'블로그 대표 이미지',owner);
      add(p.specialCoverImageId,'블로그 대표 이미지',owner);
      for(const x of ((p.blog&&p.blog.posts)||[])){
        if(!x) continue;
        addHtml(x.html,x.title||'게시글');
        if(x.revision) addHtml(x.revision.html,x.title||'게시글');
      }
    };
    for(const p of (meta.standaloneBlogs||[])) addBlog(p);
    for(const p of (meta.projects||[])) if(p&&p.projectType==='blog') addBlog(p);
    for(const t of (meta.trash||[])) if(t&&t.kind==='project'&&t.data&&t.data.project&&t.data.project.projectType==='blog') addBlog(t.data.project);
    return refs;
  }

  function mergeRefs(refs){
    const map=new Map();
    for(const r of refs){
      if(!r||!r.id) continue;
      let row=map.get(r.id);
      if(!row){ row={id:r.id, kinds:[], owners:[], reasons:[], invalid:false, paths:[]}; map.set(r.id,row); }
      if(r.invalid) row.invalid=true;
      if(r.kind&&!row.kinds.includes(r.kind)) row.kinds.push(r.kind);
      if(r.owner&&!row.owners.includes(r.owner)) row.owners.push(r.owner);
      if(r.path&&!row.paths.includes(r.path)) row.paths.push(r.path);
    }
    return map;
  }

  async function classifyRefs(refs){
    const map=mergeRefs(refs);
    const present=[], missingRequired=[], stale=[], unconfirmed=[];
    for(const row of map.values()){
      if(row.invalid){ row.reason='잘못된 참조(파일 ID 형식이 올바르지 않음)'; stale.push(row); continue; }
      let data='';
      try{ data=await getFile(row.id); }catch(_){ data=''; }
      if(typeof data==='string'&&data.length>0){ present.push(row); continue; }
      if(ledger.deleted[row.id]){ row.reason='이미 삭제된 첨부 파일 참조'; stale.push(row); }
      else if(ledger.created[row.id]){ row.reason='저장된 첨부 파일을 읽지 못했습니다'; missingRequired.push(row); }
      else {
        /* v3.2.0: 저장 이력이 없다고 "삭제 추정"으로 단정하지 않는다 — 삭제 확인과 상태 미확인을 구분 */
        row.unconfirmed=true; row.reason='상태 미확인 · 파일을 찾을 수 없음(저장·삭제 이력 없음)'; unconfirmed.push(row); stale.push(row);
      }
    }
    return {present, missingRequired, stale, unconfirmed};
  }

  /* 기기(네이티브)에 저장된 음악·동영상(internalMusicId / internalVideoId) 확인 */
  function collectNativeMediaRefs(root){
    const ids=new Map();
    const seen=new Set();
    (function walk(v,depth){
      if(depth>48||!v||typeof v!=='object'||seen.has(v)) return;
      seen.add(v);
      if(Array.isArray(v)){ for(const x of v) walk(x,depth+1); return; }
      for(const [k,val] of Object.entries(v)){
        if(SKIP_KEYS.has(k)) continue;
        if((k==='internalMusicId'||k==='internalVideoId')&&typeof val==='string'&&/^[0-9a-fA-F]{64}$/.test(val)){
          const id=val.toLowerCase();
          if(!ids.has(id)) ids.set(id,{id, kind:(k==='internalVideoId'||v.blogMediaKind==='video')?'동영상':'음악', owner:ownerName(v)});
          continue;
        }
        if(val&&typeof val==='object') walk(val,depth+1);
      }
    })(root,0);
    return [...ids.values()];
  }
  function checkNativeMedia(root){
    const out=[];
    if(!(hasAndroid()&&typeof Android.hasInternalProjectMusic==='function')) return out;
    for(const ref of collectNativeMediaRefs(root)){
      let exists=true;
      try{ exists=!!Android.hasInternalProjectMusic(ref.id); }catch(_){ exists=true; }
      if(!exists){
        out.push({id:ref.id, kinds:[ref.kind], owners:ref.owner?[ref.owner]:[], reason:'기기에 저장된 '+ref.kind+' 파일을 찾을 수 없습니다', native:true});
      }
    }
    return out;
  }

  function groupByKind(list){
    const groups=new Map();
    for(const r of list){
      const kind=(r.kinds&&r.kinds[0])||'첨부 파일';
      let g=groups.get(kind); if(!g){ g={kind,count:0,owners:[]}; groups.set(kind,g); }
      g.count++;
      for(const o of (r.owners||[])) if(o&&!g.owners.includes(o)) g.owners.push(o);
    }
    return [...groups.values()];
  }

  function missingMessage(scopeLabel, missingRequired, stale, unconfirmed){
    const lines=[`${scopeLabel} 백업을 만들지 못했습니다.`,''];
    lines.push(`필요한 첨부 파일 ${missingRequired.length}개를 읽거나 ZIP에 저장하지 못했습니다.`);
    for(const g of groupByKind(missingRequired)){
      const ow=g.owners.length?` (${g.owners.slice(0,3).map(o=>'「'+o+'」').join(', ')}${g.owners.length>3?' 등':''})`:'';
      lines.push(`- ${g.kind} · ${g.count}개${ow}`);
    }
    if(missingRequired.some(r=>r&&r.native)){
      lines.push('기기에 저장된(앱 보관본) 음악·영상 파일이 사라진 항목은 해당 캐릭터·설정에서 음악을 다시 선택하면 다시 보관됩니다.');
    }
    lines.push('', '기존 정상 백업은 그대로 유지했습니다. 저장 공간을 확인한 뒤 다시 시도해 주세요.');
    const unc=Array.isArray(unconfirmed)?unconfirmed:(stale||[]).filter(r=>r&&r.unconfirmed);
    const confirmed=(stale||[]).filter(r=>!r||!r.unconfirmed);
    if(confirmed.length){
      lines.push('', `참조만 남은 항목 ${confirmed.length}개(이미 삭제되었거나 잘못된 참조)는 백업 대상에서 제외했습니다. 해당 데이터는 임의로 삭제하지 않았습니다.`);
      for(const g of groupByKind(confirmed).slice(0,5)) lines.push(`- ${g.kind} · ${g.count}개`);
    }
    if(unc.length){
      lines.push('', `상태를 확인할 수 없는 참조 ${unc.length}개가 있습니다(삭제 이력 없음 · 실제 파일 없음). 삭제가 확인된 참조와 구분했고, 해당 데이터는 임의로 삭제하지 않았습니다.`);
      for(const g of groupByKind(unc).slice(0,5)) lines.push(`- ${g.kind} · ${g.count}개`);
    }
    return lines.join('\n');
  }
  /* v3.2.0: 백업은 성공했지만 상태 미확인 참조가 있을 때 정확히 안내 */
  function unconfirmedNote(snapshot){
    const unc=snapshot&&Array.isArray(snapshot.unconfirmed)?snapshot.unconfirmed:[];
    if(!unc.length) return '';
    const parts=groupByKind(unc).slice(0,5).map(g=>`${g.kind} ${g.count}개`).join(', ');
    return `\n\n참고: 참조는 남아 있지만 실제 파일을 찾을 수 없고 삭제 이력도 없는 항목 ${unc.length}개(${parts})가 있습니다. 삭제 여부를 확인할 수 없어 이번 백업에 포함하지 못했고, 해당 데이터는 그대로 두었습니다.`;
  }

  /* ------------------------------------------------------------------ *
   *  스냅샷 + 검증 매니페스트
   * ------------------------------------------------------------------ */
  async function buildGeneralSnapshot(){
    const base=window.studioGeneralBackupData(db);
    let meta; try{ meta=clone(base); }catch(e){ throw new Error('백업 데이터를 준비하지 못했습니다: '+(e&&e.message||e)); }
    delete meta._backupManifest;
    const refs=collectGeneralRefs(meta);
    const cls=await classifyRefs(refs);
    const nativeMissing=checkNativeMedia(meta);
    const created=Date.now();
    meta._backupFormat='storyhand-zip-v1';
    meta._backupScope='general-excludes-blog-v1';
    meta._backupCreated=created;
    meta._backupManifest={
      version:1, scope:'general', format:'storyhand-zip-v1', createdAt:created,
      attachments:cls.present.map(r=>({id:r.id, kind:(r.kinds&&r.kinds[0])||'첨부'})),
      attachmentCount:cls.present.length
    };
    return {
      scope:'general', meta, present:cls.present,
      missingRequired:[...cls.missingRequired, ...nativeMissing],
      stale:cls.stale, unconfirmed:cls.unconfirmed||[]
    };
  }

  async function buildBlogSnapshot(){
    const snap=window.studioBlogBackupSnapshot();
    let meta; try{ meta=clone(snap.meta); }catch(e){ throw new Error('블로그 백업 데이터를 준비하지 못했습니다: '+(e&&e.message||e)); }
    delete meta._backupManifest;
    const refs=collectBlogRefs(meta);
    // studioBlogBackupSnapshot().ids 와 같은 집합이 되도록 누락된 id가 있으면 함께 분류한다.
    const known=new Set(refs.filter(r=>!r.invalid).map(r=>r.id.trim()));
    for(const id of (snap.ids||[])) if(id&&!known.has(id)) refs.push({id:String(id).trim(),kind:'블로그 첨부 파일',owner:'',path:'ids',invalid:!isValidAttachmentId(String(id))});
    const cls=await classifyRefs(refs);
    const nativeMissing=checkNativeMedia(meta);
    const created=meta._backupCreated||Date.now();
    meta.format='creative-blog-zip-v1';
    meta._backupFormat='creative-blog-zip-v1';
    meta._backupScope='blog-only-v1';
    meta._backupCreated=created;
    meta._backupManifest={
      version:1, scope:'blog', format:'creative-blog-zip-v1', createdAt:created,
      attachments:cls.present.map(r=>({id:r.id, kind:(r.kinds&&r.kinds[0])||'첨부'})),
      attachmentCount:cls.present.length
    };
    return {
      scope:'blog', meta, present:cls.present,
      missingRequired:[...cls.missingRequired, ...nativeMissing],
      stale:cls.stale, unconfirmed:cls.unconfirmed||[]
    };
  }

  /* ------------------------------------------------------------------ *
   *  네이티브 ZIP 작성(진행률 → finishZipBackup → 저장/검증 콜백 대기)
   * ------------------------------------------------------------------ */
  let pendingNativeZip=null;

  function runNativeZipWrite(snapshot, fileName){
    return new Promise((resolve)=>{
      if(!hasAndroid()||typeof Android.beginZipBackup!=='function'||typeof Android.addZipDataUrl!=='function'||typeof Android.finishZipBackup!=='function'){
        resolve({ok:false, error:'ZIP 백업은 Android 앱에서 사용할 수 있습니다.'}); return;
      }
      if(pendingNativeZip){ resolve({ok:false, error:'다른 ZIP 백업 작업이 아직 끝나지 않았습니다.'}); return; }
      let started=false;
      try{ started=Android.beginZipBackup(JSON.stringify(snapshot.meta)); }
      catch(e){ resolve({ok:false, error:'ZIP 백업을 시작하지 못했습니다: '+(e&&e.message||e)}); return; }
      if(!started){
        let why=''; try{ why=String(Android.getLastBackupStartError&&Android.getLastBackupStartError()||''); }catch(_){ }
        resolve({ok:false, error:why||'ZIP 백업을 시작하지 못했습니다. (저장 공간 또는 첨부 파일을 확인해 주세요)'}); return;
      }
      pendingNativeZip={fileName, resolve, snapshot};
      (async()=>{
        try{
          const list=snapshot.present||[];
          // v3.0.4: 복원 전 안전 백업은 '전체 백업'과 다른 문구로 표시해 사용자가 오해하지 않게 한다.
          const preRestore=!!(snapshot.meta&&snapshot.meta._backupPurpose==='pre-restore');
          const scopeWord=snapshot.scope==='blog'?'블로그':'전체';
          const labelPrefix=preRestore?`복원 전 안전 백업(${scopeWord})`:`${scopeWord} 백업`;
          let done=0;
          zipStatus(`${labelPrefix} 준비 중… 첨부 파일 ${list.length}개`,0);
          for(const ref of list){
            let data='';
            try{ data=await getFile(ref.id); }catch(_){ data=''; }
            if(!data||typeof data!=='string'){
              const kind=(ref.kinds&&ref.kinds[0])||'첨부 파일';
              const ow=ref.owners&&ref.owners[0]?` 「${ref.owners[0]}」`:'';
              throw new Error(`첨부 파일을 읽지 못했습니다: ${kind}${ow}`);
            }
            let added=false;
            try{
              if(typeof Android.addZipDataUrlChunk==='function'&&typeof data==='string'&&/^data:[^,]*;base64,/i.test(data)){
                /* v3.2.0: 대용량 첨부를 잘게 나눠 스트리밍 기록(네이티브가 전체 byte[] 를 메모리에 올리지 않음) */
                const comma=data.indexOf(',');
                const mime=data.slice(5,comma).replace(/;base64$/i,'');
                const payload=data.slice(comma+1);
                const CHUNK=262144; /* 4의 배수 — base64 경계가 깨지지 않음 */
                added=true;
                for(let off=0;off<payload.length||off===0;off+=CHUNK){
                  const chunk=payload.slice(off,off+CHUNK);
                  const first=off===0, last=off+CHUNK>=payload.length;
                  let partOk=false; try{ partOk=Android.addZipDataUrlChunk(ref.id,mime,chunk,first,last); }catch(_){ partOk=false; }
                  if(!partOk){ added=false; break; }
                  if(!last) await tick();
                }
              } else {
                added=Android.addZipDataUrl(ref.id,data);
              }
            }catch(_){ added=false; }
            if(!added){
              const kind=(ref.kinds&&ref.kinds[0])||'첨부 파일';
              const ow=ref.owners&&ref.owners[0]?` 「${ref.owners[0]}」`:'';
              throw new Error(`첨부 파일을 ZIP에 저장하지 못했습니다: ${kind}${ow}`);
            }
            done++;
            zipStatus(`${labelPrefix} 생성 중… ${done}/${list.length}`,list.length?Math.min(90,Math.round(done/list.length*88)):88);
            await tick();
          }
          zipStatus(preRestore?'복원 전 안전 백업 검증 및 저장 중…':'백업 파일 검증 및 저장 중…',95);
          let fin=false;
          try{ fin=Android.finishZipBackup(fileName); }catch(_){ fin=false; }
          if(!fin){
            let why=''; try{ why=String(Android.getLastBackupStartError&&Android.getLastBackupStartError()||''); }catch(_){ }
            throw new Error(why||'ZIP 파일을 마무리하지 못했습니다.');
          }
          // 이제 네이티브가 임시 저장 → 전체 무결성 검증 → 교체를 마친 뒤
          // zipBackupFileSaved / zipBackupNativeFail 로 결과를 알려 준다.
        }catch(e){
          const p=pendingNativeZip; pendingNativeZip=null;
          try{ if(snapshot.scope==='blog') Android.abortBlogZipBackup&&Android.abortBlogZipBackup(); else if(Android.abortZipBackup) Android.abortZipBackup(); }catch(_){ }
          if(p) p.resolve({ok:false, error:String(e&&e.message||e)});
        }
      })();
    });
  }

  /* 네이티브 완료/실패 콜백을 가로채 대기 중인 ZIP 작성 약속을 해결한다. */
  const prevZipSaved=window.zipBackupFileSaved;
  window.zipBackupFileSaved=function(name){
    let result;
    try{ result=typeof prevZipSaved==='function'?prevZipSaved.apply(this,arguments):undefined; }catch(e){ console.error(e); }
    try{
      const n=String(name||'');
      const p=pendingNativeZip;
      if(p&&p.fileName===n){ pendingNativeZip=null; p.resolve({ok:true, fileName:n}); }
    }catch(e){ console.error(e); }
    return result;
  };
  const prevZipNativeFail=window.zipBackupNativeFail;
  window.zipBackupNativeFail=function(message){
    let result;
    try{ result=typeof prevZipNativeFail==='function'?prevZipNativeFail.apply(this,arguments):undefined; }catch(e){ console.error(e); }
    try{
      const p=pendingNativeZip;
      if(p){ pendingNativeZip=null; p.resolve({ok:false, error:String(message||'백업 파일을 저장하지 못했습니다.')}); }
    }catch(e){ console.error(e); }
    return result;
  };

  /* ------------------------------------------------------------------ *
   *  전체·블로그 백업 내보내기 (v3.0.3)
   * ------------------------------------------------------------------ */
  function failBackup(scopeLabel, message){
    zipStatus(scopeLabel==='블로그'?'블로그 백업 실패':'전체 ZIP 백업 실패',0,'error');
    userAlert(message);
  }

  async function exportGeneralBackupV303(){
    if(!hasAndroid()||typeof Android.beginZipBackup!=='function'||typeof Android.addZipDataUrl!=='function'||typeof Android.finishZipBackup!=='function'){
      userAlert('전체 ZIP 백업은 Android 앱에서 사용할 수 있습니다.'); return;
    }
    if(!acquireLock('backup-general')){ reportBusy('전체 백업'); return; }
    try{
      zipStatus('전체 백업 준비 중…',0);
      await maybeRecoverBackups('access');
      const snapshot=await buildGeneralSnapshot();
      lastReport={scope:'general', at:Date.now(), present:snapshot.present.length, missingRequired:snapshot.missingRequired, stale:snapshot.stale, unconfirmed:snapshot.unconfirmed||[]};
      if(snapshot.missingRequired.length){
        failBackup('전체', missingMessage('전체', snapshot.missingRequired, snapshot.stale, snapshot.unconfirmed));
        return;
      }
      zipStatus(`전체 백업 준비 중… 첨부 파일 ${snapshot.present.length}개`,0);
      const res=await runNativeZipWrite(snapshot, MANAGED_GENERAL_FILE);
      if(!res.ok) throw new Error(res.error||'전체 백업 파일을 저장하지 못했습니다.');
      const uncNote=unconfirmedNote(snapshot); if(uncNote){ userAlert('전체 백업이 완료되었습니다.'+uncNote); }
    }catch(e){
      failBackup('전체', (e&&e.message||'전체 ZIP 백업 중 오류가 발생했습니다.')+'\n\n기존 정상 백업은 그대로 유지했습니다.');
    }finally{ releaseLock(); }
  }

  async function exportBlogBackupV303(){
    if(!hasAndroid()||typeof Android.beginZipBackup!=='function'||typeof Android.addZipDataUrl!=='function'||typeof Android.finishZipBackup!=='function'){
      userAlert('블로그 백업은 Android 앱에서 사용할 수 있습니다.'); return;
    }
    if(!acquireLock('backup-blog')){ reportBusy('블로그 백업'); return; }
    try{
      zipStatus('블로그 백업 준비 중…',0);
      await maybeRecoverBackups('access');
      const snapshot=await buildBlogSnapshot();
      lastReport={scope:'blog', at:Date.now(), present:snapshot.present.length, missingRequired:snapshot.missingRequired, stale:snapshot.stale, unconfirmed:snapshot.unconfirmed||[]};
      if(snapshot.missingRequired.length){
        failBackup('블로그', missingMessage('블로그', snapshot.missingRequired, snapshot.stale, snapshot.unconfirmed));
        return;
      }
      zipStatus(`블로그 백업 준비 중… 첨부 파일 ${snapshot.present.length}개`,0);
      const res=await runNativeZipWrite(snapshot, MANAGED_BLOG_FILE);
      if(!res.ok) throw new Error(res.error||'블로그 백업 파일을 저장하지 못했습니다.');
      const uncNote=unconfirmedNote(snapshot); if(uncNote){ userAlert('블로그 백업이 완료되었습니다.'+uncNote); }
    }catch(e){
      failBackup('블로그', (e&&e.message||'블로그 백업 중 오류가 발생했습니다.')+'\n\n기존 정상 백업은 그대로 유지했습니다.');
    }finally{ releaseLock(); }
  }
  window.exportZipBackup=exportGeneralBackupV303;
  window.exportStudioBlogBackup=exportBlogBackupV303;

  /* ------------------------------------------------------------------ *
   *  복원 전 안전 백업
   * ------------------------------------------------------------------ */
  function safetyName(scope,d){
    d=d||new Date();
    return `${SAFETY_PREFIX}${scope==='blog'?'블로그':'전체'}_${d.getFullYear()}${pad2(d.getMonth()+1)}${pad2(d.getDate())}_${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}.zip`;
  }
  function isSafetyBackupName(name){
    try{ return SAFETY_RE.test(String(name||'').normalize('NFC')); }catch(_){ return false; }
  }
  function generalHasData(){
    try{
      const d=window.studioGeneralBackupData(db);
      for(const [k,v] of Object.entries(d)){
        if(k==='editHistory'||k==='recentViews'||k==='_backupManifest') continue;
        if(Array.isArray(v)&&v.length) return true;
      }
    }catch(_){ }
    return false;
  }
  function blogHasData(){
    try{
      const d=window.studioBlogBackupData(db);
      if((d.standaloneBlogs||[]).length) return true;
      if((d.projects||[]).some(p=>p&&p.projectType==='blog')) return true;
      if((d.trash||[]).some(t=>t&&t.kind==='project'&&t.data&&t.data.project&&t.data.project.projectType==='blog')) return true;
    }catch(_){ }
    return false;
  }

  async function createSafetyBackupsForRestore(targetType){
    targetType=targetType==='blog'?'blog':'general';
    if(!hasAndroid()||typeof Android.beginZipBackup!=='function'||typeof Android.finishZipBackup!=='function'){
      return {ok:true, files:[], offline:true};
    }
    const own=targetType;
    const other=own==='blog'?'general':'blog';
    const order=[own,other];
    const files=[];
    for(const scope of order){
      if(scope!==own){
        const otherHas=scope==='blog'?blogHasData():generalHasData();
        if(!otherHas) continue; // 보호할 상대 스코프 데이터가 없으면 생략
      }
      let snapshot;
      try{
        snapshot=scope==='blog'?await buildBlogSnapshot():await buildGeneralSnapshot();
      }catch(e){
        return {ok:false, error:String(e&&e.message||e)+' (현재 데이터를 안전 백업으로 준비하지 못했습니다)', failedScope:scope};
      }
      if(snapshot.missingRequired&&snapshot.missingRequired.length){
        return {ok:false, error:missingMessage(scope==='blog'?'블로그':'전체', snapshot.missingRequired, snapshot.stale, snapshot.unconfirmed), failedScope:scope};
      }
      snapshot.meta._backupPurpose='pre-restore';
      const name=safetyName(scope);
      zipStatus(`복원 전 안전 백업 생성 중… (${scope==='blog'?'블로그':'전체'})`,3);
      const res=await runNativeZipWrite(snapshot, name);
      if(!res.ok){
        return {ok:false, error:String(res.error||'안전 백업 파일을 저장하거나 검증하지 못했습니다.'), failedScope:scope};
      }
      files.push({scope, name:res.fileName||name});
    }
    lastSafetyFiles=files.map(f=>f.name);
    return {ok:true, files};
  }

  // v3.0.4: 복원이 완료되고 ensurePersisted() 내부 저장 검증까지 끝난 뒤에만 호출한다.
  //        복원 성공 뒤에는 전체백업.zip · 블로그백업.zip 만 남기도록 안전 백업을 자동 삭제(keep=0)한다.
  //        복원 실패·오류·중단 경로에서는 절대 호출하지 않아 되돌림용 안전 백업을 보존한다.
  function pruneSafetyBackupsAfterSuccess(){
    /* v3.2.0: 이번 복원에서 만든 안전 백업만 정리한다. 과거 복원 실패로 보존된 안전 백업·고정 백업·수동 백업은 건드리지 않는다. */
    const mine=(restoreContext&&Array.isArray(restoreContext.safetyFiles))?restoreContext.safetyFiles.slice():(lastSafetyFiles||[]).slice();
    try{
      if(hasAndroid()&&typeof Android.pruneSafetyBackupsNamed==='function'){
        const byScope={general:[],blog:[]};
        for(const n of mine){ const s=String(n||''); if(!isSafetyBackupName(s)) continue; if(s.indexOf(SAFETY_PREFIX+'블로그_')===0) byScope.blog.push(s); else if(s.indexOf(SAFETY_PREFIX+'전체_')===0) byScope.general.push(s); }
        for(const scope of ['general','blog']){ if(byScope[scope].length) Android.pruneSafetyBackupsNamed(scope, JSON.stringify(byScope[scope])); }
      } else if(hasAndroid()&&typeof Android.pruneSafetyBackups==='function'){
        /* 구버전 네이티브 브리지 호환 */
        Android.pruneSafetyBackups('general', SAFETY_KEEP);
        Android.pruneSafetyBackups('blog', SAFETY_KEEP);
      }
    }catch(_){ }
    lastSafetyFiles=[];
  }

  function restoreFailureMessage(message, scopeLabel, rolledBack){
    let s=String(message||'복원에 실패했습니다.');
    if(rolledBack===false){
      s+=`\n\n기존 데이터를 되돌리려 했지만 되돌린 데이터를 저장하지 못했습니다. 앱을 닫지 말고 복원 목록에서 복원 전 안전 백업을 선택해 다시 되돌려 주세요.`;
    }else{
      s+=`\n\n기존 데이터를 이전 상태로 되돌렸습니다.`;
    }
    const sf=(restoreContext&&restoreContext.safetyFiles)||lastSafetyFiles;
    if(sf&&sf.length) s+=`\n복원 전 안전 백업(${sf.join(', ')})도 보관되어 있습니다. 필요하면 ${scopeLabel} 백업 복원 목록에서 그 파일을 선택해 되돌릴 수 있습니다.`;
    return s;
  }

  /* ------------------------------------------------------------------ *
   *  네이티브 복원 준비 완료 → 안전 백업 → 계속 진행 (모든 ZIP 복원 공통)
   * ------------------------------------------------------------------ */
  function failRestoreBeforeApply(type, message){
    const label=type==='blog'?'블로그':'전체';
    const msg=String(message||(label+' 백업 복원을 시작하지 못했습니다.'));
    zipStatus(`${label} 백업 복원 중단`,0,'error');
    userAlert(msg);
    restoreContext=null;
  }

  window.csRestoreReady=async function(type, infoJson){
    type=type==='blog'?'blog':'general';
    let info={}; try{ info=JSON.parse(infoJson||'{}'); }catch(_){ }
    if(!acquireLock('restore-'+type)){
      restoreContext=null;
      try{ if(hasAndroid()&&typeof Android.abortPickedRestore==='function') Android.abortPickedRestore(); }catch(_){ }
      failRestoreBeforeApply(type, '다른 백업 또는 복원 작업이 진행 중입니다. 끝난 뒤 다시 시도해 주세요.');
      return;
    }
    restoreContext={type, phase:'safety', info, safetyFiles:[]};
    try{
      zipStatus(`${type==='blog'?'블로그':'전체'} 백업 검증 완료 · 복원 전 안전 백업 준비 중…`,4);
      const safety=await createSafetyBackupsForRestore(type);
      if(!safety.ok){
        throw new Error('복원 전 안전 백업을 만들지 못해 복원을 중단했습니다.\n\n'+(safety.error||''));
      }
      restoreContext.safetyFiles=safety.files.map(f=>f.name);
      restoreContext.phase='applying';
      zipStatus('안전 백업 완료 · 복원 데이터를 준비하는 중…',10);
      if(!hasAndroid()||typeof Android.proceedZipRestore!=='function'){
        throw new Error('이 버전의 앱에서는 복원을 계속할 수 없습니다.');
      }
      Android.proceedZipRestore();
    }catch(e){
      const msg=String(e&&e.message||'복원을 시작하지 못했습니다.');
      restoreContext=null;
      try{ if(hasAndroid()&&typeof Android.abortPickedRestore==='function') Android.abortPickedRestore(); }catch(_){ }
      releaseLock();
      failRestoreBeforeApply(type, msg);
    }
  };

  // 네이티브 fallback: csRestoreReady 가 없는 경우를 위한 정리 훅
  window.abortZipRestoreFallback=function(){
    restoreContext=null;
    try{ if(hasAndroid()&&typeof Android.abortPickedRestore==='function') Android.abortPickedRestore(); }catch(_){ }
    releaseLock();
  };

  /* ------------------------------------------------------------------ *
   *  전체 ZIP 복원 적용 — 임시 영역 검증 → 적용 → 저장 확인 → 성공 안내,
   *  실패 시 첨부·데이터·기기 음악까지 롤백
   * ------------------------------------------------------------------ */
  async function rollbackGeneralRestore(st, previousDbRaw){
    let ok=true, savedOk=true;
    try{
      for(const rb of (st.rollbackMedia||[])){
        if(rb.hadOld&&rb.tempId){
          const old=await getFile(rb.tempId).catch(()=> '');
          if(old) await putFile(rb.id,old); else ok=false;
          try{ await delFile(rb.tempId); }catch(_){ }
        }else if(!rb.hadOld){
          try{ await delFile(rb.id); }catch(_){ }
        }
      }
    }catch(_){ ok=false; }
    try{ if(hasAndroid()&&typeof Android.discardRestoredInternalMusic==='function') Android.discardRestoredInternalMusic(); }catch(_){ }
    if(previousDbRaw){
      try{
        db=normalize(JSON.parse(previousDbRaw));
        try{ persist(); }catch(_){ ok=false; }
        /* v3.2.0: 되돌린 데이터가 실제로 저장됐는지까지 확인한다 */
        if(window.csDbStorage&&typeof window.csDbStorage.ensurePersisted==='function'){
          try{ savedOk=await window.csDbStorage.ensurePersisted(); }catch(_){ savedOk=false; }
          if(savedOk===false) ok=false;
        }
        try{ applyTheme(); renderAll(); }catch(_){ }
      }catch(_){ ok=false; }
    }
    return ok;
  }

  window.zipRestoreFinish=async function(){
    if(!__zipRestore) return;
    const st=__zipRestore;
    st.rollbackMedia=st.rollbackMedia||[];
    let previousDbRaw=null; try{ previousDbRaw=JSON.stringify(db); }catch(_){ }
    try{
      // ① 임시 영역에 준비된 첨부 파일 검증 — 여기까지는 현재 데이터를 건드리지 않는다.
      for(const it of (st.items||[])){
        const d=await getFile(it.tempId).catch(()=> '');
        if(!d) throw new Error('복원할 첨부 파일이 임시 영역에 없습니다.');
      }
      zipStatus('복원 데이터를 적용하는 중…',60);
      // ② 첨부 파일 적용(이전 파일은 임시로 보관해 두고 실패 시 되돌린다)
      for(let i=0;i<(st.items||[]).length;i++){
        const it=st.items[i];
        const data=await getFile(it.tempId).catch(()=> '');
        if(!data) throw new Error('복원할 첨부 파일을 읽지 못했습니다.');
        const oldData=await getFile(it.id).catch(()=> '');
        if(oldData){
          const oldTemp=`__ziprestore_old__${st.session}__${it.id}`;
          await putFile(oldTemp,oldData);
          st.rollbackMedia.push({id:it.id,tempId:oldTemp,hadOld:true});
        }else{
          st.rollbackMedia.push({id:it.id,tempId:'',hadOld:false});
        }
        await putFile(it.id,data);
        const check=await getFile(it.id).catch(()=> '');
        if(check!==data) throw new Error('첨부 파일을 저장하지 못했습니다.');
        zipStatus(`복원 데이터를 적용하는 중… ${i+1}/${st.items.length}`,st.items.length?60+Math.round((i+1)/st.items.length*28):88);
      }
      // ③ 기기 음악·영상 보관본 반영
      if(hasAndroid()&&typeof Android.commitRestoredInternalMusic==='function'&&Android.commitRestoredInternalMusic()===false){
        throw new Error('기기 음악·영상 보관본을 복원하지 못했습니다.');
      }
      // ④ 데이터 교체 + 실제 저장 확인
      const previousDb=db;
      const nextDb=st.nextDb;
      try{ nextDb._saveSeq=Math.max(Number(previousDb&&previousDb._saveSeq)||0, Number(nextDb._saveSeq)||0); }catch(_){ }
      db=nextDb;
      try{ persist(); }catch(e){ db=previousDb; throw e; }
      zipStatus('복원 데이터 저장 확인 중…',95);
      let savedOk=true;
      if(window.csDbStorage&&typeof window.csDbStorage.ensurePersisted==='function'){
        savedOk=await window.csDbStorage.ensurePersisted();
      }
      if(!savedOk) throw new Error('내부 저장소에 복원 데이터를 저장하지 못했습니다. 저장 공간을 확인한 뒤 다시 시도해 주세요.');
      currentProjectId=null;
      for(const it of (st.items||[])){ try{ await delFile(it.tempId); }catch(_){ } }
      for(const rb of st.rollbackMedia){ if(rb.tempId){ try{ await delFile(rb.tempId); }catch(_){ } } }
      try{ applyTheme(); renderAll(); }catch(_){ }
      try{ document.getElementById('projectView')?.classList.add('hidden'); document.getElementById('projectHome')?.classList.remove('hidden'); }catch(_){ }
      __zipRestore=null;
      // ⑤ 성공 + 저장 확인이 끝난 뒤에만 오래된 안전 백업 정리
      pruneSafetyBackupsAfterSuccess();
      zipStatus('ZIP 백업 복원이 완료되었습니다.',100,'done');
      userAlert('전체 ZIP 백업 복원이 완료되었습니다.');
    }catch(e){
      const rolled=await rollbackGeneralRestore(st, previousDbRaw);
      try{ for(const it of (st.items||[])) await delFile(it.tempId); }catch(_){ }
      __zipRestore=null;
      const msg=restoreFailureMessage(e&&e.message||'복원 데이터를 적용하지 못했습니다.', '전체', rolled);
      zipStatus('ZIP 백업 복원 실패',0,'error');
      userAlert(msg);
    }finally{
      try{ if(hasAndroid()&&typeof Android.endZipRestore==='function') Android.endZipRestore(); }catch(_){ }
      restoreContext=null;
      releaseLock();
    }
  };

  const prevZipRestoreFail=window.zipRestoreFail;
  window.zipRestoreFail=async function(){
    const r=typeof prevZipRestoreFail==='function'?await prevZipRestoreFail.apply(this,arguments):undefined;
    try{ if(hasAndroid()&&typeof Android.endZipRestore==='function') Android.endZipRestore(); }catch(_){ }
    restoreContext=null;
    releaseLock();
    return r;
  };

  /* 블로그 ZIP 복원(310)도 복원 락을 쓰고, 끝나면 반드시 해지한다. */
  const prevBlogZipFinish=window.studioBlogRestoreFinish;
  if(typeof prevBlogZipFinish==='function'){
    window.studioBlogRestoreFinish=async function(){
      try{ return await prevBlogZipFinish.apply(this,arguments); }
      finally{ restoreContext=null; releaseLock(); }
    };
  }
  const prevBlogZipFail=window.studioBlogRestoreFail;
  if(typeof prevBlogZipFail==='function'){
    window.studioBlogRestoreFail=async function(){
      try{ return await prevBlogZipFail.apply(this,arguments); }
      finally{ restoreContext=null; releaseLock(); }
    };
  }

  /* ------------------------------------------------------------------ *
   *  기존 JSON 복원 (전체) — 복원 전 안전 백업 + 임시 준비 + 롤백 + 저장 확인
   * ------------------------------------------------------------------ */
  async function legacyGeneralRestoreFromText(text){
    let x=null;
    try{ x=JSON.parse(text); }catch(_){ userAlert('올바른 백업 파일이 아닙니다.'); return; }
    if(!x||typeof x!=='object'||!Object.keys(emptyDB()).some(k=>Array.isArray(x[k]))){ userAlert('올바른 백업 파일이 아닙니다.'); return; }
    if(!acquireLock('restore-legacy-general')){ reportBusy('기존 JSON 복원'); return; }
    let previousDbRaw=null, applied=false, staged=[], prevFiles=[];
    try{
      const safety=await createSafetyBackupsForRestore('general');
      if(!safety.ok) throw new Error('복원 전 안전 백업을 만들지 못해 복원을 중단했습니다.\n\n'+(safety.error||''));
      lastSafetyFiles=safety.files.map(f=>f.name);
      const raw=clone(x);
      const files=raw._fileData||raw._imageData||{};
      delete raw._fileData; delete raw._imageData;
      const next=normalize(window.studioMergeGeneralRestore(raw));
      const skip=window.studioGeneralRestoreSkipFiles?.(raw)||new Set();
      const session='legacy_'+Date.now()+'_'+Math.random().toString(36).slice(2);
      zipStatus('기존 JSON 백업 복원 준비 중…',40);
      // ① 첨부 파일 임시 영역 준비·검증
      for(const [id,d] of Object.entries(files)){
        if(skip.has(id)) continue;
        if(typeof id!=='string'||!isValidAttachmentId(id)||typeof d!=='string'||!d){ throw new Error('백업 첨부 파일이 올바르지 않습니다.'); }
        const tempId='__legacyrestore__'+session+'__'+id;
        await putFile(tempId,d);
        const back=await getFile(tempId).catch(()=> '');
        if(back!==d) throw new Error('첨부 파일을 임시 영역에 저장하지 못했습니다.');
        staged.push({id,tempId});
      }
      // ② 적용
      previousDbRaw=JSON.stringify(db);
      for(const it of staged){
        const old=await getFile(it.id).catch(()=> '');
        prevFiles.push({id:it.id,old:old||''});
        await putFile(it.id,await getFile(it.tempId));
      }
      const previousDb=db;
      try{ next._saveSeq=Math.max(Number(previousDb&&previousDb._saveSeq)||0, Number(next._saveSeq)||0); }catch(_){ }
      db=next; applied=true;
      persist();
      zipStatus('복원 데이터 저장 확인 중…',85);
      let savedOk=true;
      if(window.csDbStorage&&typeof window.csDbStorage.ensurePersisted==='function') savedOk=await window.csDbStorage.ensurePersisted();
      if(!savedOk) throw new Error('내부 저장소에 복원 데이터를 저장하지 못했습니다.');
      for(const it of staged){ try{ await delFile(it.tempId); }catch(_){ } }
      pruneSafetyBackupsAfterSuccess();
      try{ applyTheme(); renderAll(); }catch(_){ }
      userAlert('복원이 완료되었습니다.');
    }catch(e){
      // 롤백
      try{
        for(const pv of prevFiles){
          if(pv.old) await putFile(pv.id,pv.old); else await delFile(pv.id);
        }
      }catch(_){ }
      let rolled=true;
      if(previousDbRaw){
        try{
          db=normalize(JSON.parse(previousDbRaw));
          persist();
          if(window.csDbStorage&&typeof window.csDbStorage.ensurePersisted==='function'){
            const rbOk=await window.csDbStorage.ensurePersisted();
            if(rbOk===false) rolled=false;
          }
          try{ renderAll(); }catch(_){ }
        }catch(_){ rolled=false; }
      }
      try{ for(const it of staged){ await delFile(it.tempId); } }catch(_){ }
      const msg=applied
        ? restoreFailureMessage(e&&e.message||'기존 JSON 복원에 실패했습니다.','전체',rolled)
        : String(e&&e.message||'기존 JSON 복원에 실패했습니다.');
      zipStatus('복원 실패',0,'error');
      userAlert(msg);
    }finally{ releaseLock(); restoreContext=null; }
  }

  window.importData=async function(e){
    const f=e&&e.target&&e.target.files&&e.target.files[0];
    if(!f) return;
    let text='';
    try{ text=await f.text(); }catch(_){
      text=await new Promise((res,rej)=>{ try{ const r=new FileReader(); r.onload=()=>res(String(r.result||'')); r.onerror=rej; r.readAsText(f); }catch(err){ rej(err); } });
    }
    try{ if(e&&e.target) e.target.value=''; }catch(_){ }
    await legacyGeneralRestoreFromText(text);
  };

  /* 기존 블로그 JSON 복원 — 안전 백업 + 저장 확인 + 실패 시 되돌림 */
  const prevLegacyBlogRestore=window.csBlogLegacyRestore;
  if(typeof prevLegacyBlogRestore==='function'){
    window.csBlogLegacyRestore=async function(file){
      if(!file) return;
      if(!acquireLock('restore-legacy-blog')){ reportBusy('기존 블로그 JSON 복원'); return; }
      let text=''; try{ text=await file.text(); }catch(_){ }
      const created=new Set();
      let before=null;
      try{
        let o=null; try{ o=JSON.parse(text); }catch(_){ }
        if(!o||o.format!=='creative-blog-v1'||!Array.isArray(o.blog&&o.blog.posts)||!Array.isArray(o.blog&&o.blog.categories)||!o.files){
          throw new Error('블로그 백업 파일이 아닙니다.');
        }
        const safety=await createSafetyBackupsForRestore('blog');
        if(!safety.ok) throw new Error('복원 전 안전 백업을 만들지 못해 복원을 중단했습니다.\n\n'+(safety.error||''));
        lastSafetyFiles=safety.files.map(f=>f.name);
        before=JSON.stringify({standaloneBlogs:db.standaloneBlogs||[],projects:db.projects||[],trash:db.trash||[]});
        const queued=[]; const realAlert=window.alert;
        window.alert=(m)=>{ queued.push(String(m)); };
        activeCreatedTrack=created;
        try{ await prevLegacyBlogRestore({text:async()=>text}); }
        finally{ activeCreatedTrack=null; window.alert=realAlert; }
        const success=queued.some(m=>m.includes('복원했습니다'));
        if(!success){
          // blog.js 가 자체적으로 실패 안내를 띄웠다 — 실패 알림만 그대로 전달
          for(const m of queued) userAlert(m);
          return;
        }
        let savedOk=true;
        if(window.csDbStorage&&typeof window.csDbStorage.ensurePersisted==='function') savedOk=await window.csDbStorage.ensurePersisted();
        if(!savedOk) throw new Error('내부 저장소에 복원 데이터를 저장하지 못해 이전 상태로 되돌렸습니다.');
        pruneSafetyBackupsAfterSuccess();
        for(const m of queued) userAlert(m);
      }catch(e){
        if(before){
          let rolled=true;
          try{
            const snap=JSON.parse(before);
            db.standaloneBlogs=snap.standaloneBlogs; db.projects=snap.projects; db.trash=snap.trash;
            persist();
            if(window.csDbStorage&&typeof window.csDbStorage.ensurePersisted==='function'){
              const rbOk=await window.csDbStorage.ensurePersisted();
              if(rbOk===false) rolled=false;
            }
            try{ renderAll(); }catch(_){ }
          }catch(_){ rolled=false; }
          try{ for(const id of created){ await delFile(id); } }catch(_){ }
          restoreContext={safetyFiles:lastSafetyFiles.slice()};
          userAlert(restoreFailureMessage(e&&e.message||'블로그 JSON 복원에 실패했습니다.','블로그',rolled));
        }else{
          userAlert(String(e&&e.message||'블로그 JSON 복원에 실패했습니다.'));
        }
      }finally{ releaseLock(); restoreContext=null; }
    };
  }

  /* ------------------------------------------------------------------ *
   *  강제 종료 잔존 임시 파일 복구 · 앱 시작/백업 폴더 접근 시 확인
   * ------------------------------------------------------------------ */
  let recoveryRunning=false, lastRecovery=null, lastRecoveryProblems=[], startupRecoveryShown=false;

  async function maybeRecoverBackups(reason){
    if(recoveryRunning||!hasAndroid()||typeof Android.recoverInterruptedBackups!=='function') return null;
    recoveryRunning=true;
    try{
      let r={};
      const raw=Android.recoverInterruptedBackups();
      try{ r=JSON.parse(raw||'{}'); }catch(_){ r={}; }
      lastRecovery=r;
      const rec=Array.isArray(r.recovered)?r.recovered:[];
      const probs=Array.isArray(r.problems)?r.problems:[];
      lastRecoveryProblems=probs;
      if(rec.length){
        const names=rec.map(x=>(x.folder?x.folder+' · ':'')+(x.to||x.file||x.name||'백업')).join(', ');
        const msg=`중단된 백업 작업에서 이전 정상 백업을 복구했습니다: ${names}`;
        zipStatus(msg,100,'done');
        if(reason!=='startup'||!startupRecoveryShown){ startupRecoveryShown=true; userAlert(msg); }
      }
      if(probs.length&&reason!=='startup'){
        userAlert('백업 폴더 확인이 필요합니다.\n'+probs.join('\n'));
      }
      if((rec.length||probs.length)&&reason!=='startup'){
        try{ window.csBackupV290&&window.csBackupV290.renderBackupScreen&&window.csBackupV290.renderBackupScreen(); }catch(_){ }
      }
      return r;
    }catch(e){ return null; }
    finally{ recoveryRunning=false; }
  }

  const prevFolderChanged=window.backupFolderChanged;
  window.backupFolderChanged=function(){
    let r;
    try{ r=typeof prevFolderChanged==='function'?prevFolderChanged.apply(this,arguments):undefined; }catch(e){ console.error(e); }
    setTimeout(()=>{ try{ maybeRecoverBackups('folder'); }catch(_){ } },60);
    return r;
  };
  const prevBackupRender=window.studioBackupRender;
  window.studioBackupRender=function(){
    const r=typeof prevBackupRender==='function'?prevBackupRender.apply(this,arguments):undefined;
    return r;
  };
  const prevStudioBackupRestore=window.studioBackupRestore;
  window.studioBackupRestore=function(){
    try{ maybeRecoverBackups('access'); }catch(_){ }
    return typeof prevStudioBackupRestore==='function'?prevStudioBackupRestore.apply(this,arguments):undefined;
  };

  /* ------------------------------------------------------------------ *
   *  시작 시: 저장소 초기화 완료 뒤 잔존 임시 백업 복구 + 첨부 이력 보강
   * ------------------------------------------------------------------ */
  function primeLedgerFromDb(){
    try{
      const refs=[...collectGeneralRefs(db), ...collectBlogRefs(db)];
      const ids=new Set();
      for(const r of refs){ if(r&&r.id&&!r.invalid) ids.add(r.id.trim()); }
      (async()=>{
        for(const id of ids){
          if(ledger.created[id]||ledger.deleted[id]) continue;
          let data=''; try{ data=await getFile(id); }catch(_){ data=''; }
          if(typeof data==='string'&&data.length>0) markLedgerCreated(id);
        }
      })();
    }catch(_){ }
  }
  setTimeout(async()=>{
    try{
      if(window.csDbStorage&&typeof window.csDbStorage.init==='function') await window.csDbStorage.init().catch(()=>{ });
    }catch(_){ }
    try{ await maybeRecoverBackups('startup'); }catch(_){ }
    primeLedgerFromDb();
  },1200);

  /* ------------------------------------------------------------------ *
   *  공개 API (테스트·진단용)
   * ------------------------------------------------------------------ */
  window.csBackupV303={
    MANAGED_GENERAL_FILE, MANAGED_BLOG_FILE, SAFETY_PREFIX, SAFETY_KEEP, LEDGER_KEY,
    isSafetyBackupName, safetyName,
    collectGeneralRefs, collectBlogRefs, classifyRefs, collectNativeMediaRefs, groupByKind, missingMessage,
    buildGeneralSnapshot, buildBlogSnapshot, runNativeZipWrite,
    createSafetyBackupsForRestore, pruneSafetyBackupsAfterSuccess,
    legacyGeneralRestoreFromText, maybeRecoverBackups, primeLedgerFromDb,
    ledger: ()=>ledger,
    lockState: ()=>Object.assign({},lock),
    isLocked: ()=>lock.busy,
    get lastReport(){ return lastReport; },
    get lastSafetyFiles(){ return lastSafetyFiles.slice(); },
    get restoreContext(){ return restoreContext; },
    get lastRecovery(){ return lastRecovery; },
    get lastRecoveryProblems(){ return lastRecoveryProblems.slice(); },
    restoreFailureMessage
  };
  window.csBackupV303.isValidAttachmentId=isValidAttachmentId;
  window.csBackupV303.isLegacyMusicId=id=>LEGACY_MUSIC_ID_RE.test(String(id||'').trim());
  window.csBackupV303.generalHasData=generalHasData;
  window.csBackupV303.blogHasData=blogHasData;

  window.studioGeneralBackupSnapshotV303=buildGeneralSnapshot;
  window.studioBlogBackupSnapshotV303=buildBlogSnapshot;
})();
