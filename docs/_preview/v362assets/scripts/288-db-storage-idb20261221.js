
(function(){
  'use strict';
  if(window.csDbStorage) return;

  // v3.0.3: 최신본 판단을 "내부 최대 수정 시간 + JSON 크기" 휴리스틱에서
  // 저장본 자체에 기록하는 저장 버전(_saveSeq, 단조 증가) + 저장 시각(_savedAt) 비교로 바꿨다.
  // 삭제·복원·초기화로 데이터가 작아지거나 내부 수정 시간이 줄어도 최신 저장본이 정확히 이긴다.
  const DB_STORE='db';
  const DB_RECORD='__creative_studio_storyhand_db__';
  const KEY_NAME='creative_studio_storyhand_v1';

  function idbAvailable(){
    try{ return typeof indexedDB!=='undefined' && !!indexedDB; }catch(_){ return false; }
  }
  async function dbPutRecord(json, seq){
    if(!idbAvailable()) throw new Error('IndexedDB를 사용할 수 없습니다.');
    const d=await idb();
    return new Promise((res,rej)=>{
      try{
        const tx=d.transaction(DB_STORE,'readwrite');
        const rec={id:DB_RECORD, data:json, savedAt:Date.now(), saveSeq:Number(seq)||0, rev:Number(seq)||0};
        tx.objectStore(DB_STORE).put(rec);
        tx.oncomplete=()=>res(true);
        tx.onerror=()=>rej(tx.error||new Error('저장 실패'));
        tx.onabort=()=>rej(tx.error||new Error('저장 중단'));
      }catch(e){ rej(e); }
    });
  }
  async function dbGetRecord(){
    if(!idbAvailable()) return null;
    const d=await idb();
    return new Promise((res,rej)=>{
      try{
        const rq=d.transaction(DB_STORE).objectStore(DB_STORE).get(DB_RECORD);
        rq.onsuccess=()=>res(rq.result||null);
        rq.onerror=()=>rej(rq.error||new Error('읽기 실패'));
      }catch(e){ rej(e); }
    });
  }
  function parseSnapshot(rec){
    if(!rec||rec.data==null) return null;
    let raw=rec.data;
    if(typeof raw==='string'){ try{ raw=JSON.parse(raw); }catch(_){ return null; } }
    if(!raw||typeof raw!=='object') return null;
    const candidate=(raw.db&&typeof raw.db==='object'&&Array.isArray(raw.db.projects))?raw.db:(Array.isArray(raw.projects)?raw:null);
    if(!candidate) return null;
    try{ return normalize(candidate); }catch(_){ return null; }
  }
  function snapshotMeta(rec){
    // 저장본에 기록된 저장 버전·시각을 읽는다. (구버전 저장본에는 없을 수 있다 → 0)
    if(!rec) return {exists:false, seq:0, savedAt:0, db:null};
    let raw=rec.data;
    if(typeof raw==='string'){ try{ raw=JSON.parse(raw); }catch(_){ raw=null; } }
    if(!raw||typeof raw!=='object') return {exists:false, seq:0, savedAt:0, db:null};
    const dbSnap=parseSnapshot(rec);
    if(!dbSnap) return {exists:false, seq:0, savedAt:0, db:null};
    const seq=Math.max(0, Number(raw._saveSeq)||Number(rec.saveSeq)||Number(rec.rev)||0);
    const savedAt=Math.max(0, Number(raw._savedAt)||Number(rec.savedAt)||0);
    return {exists:true, seq, savedAt, db:dbSnap};
  }
  function localSnapshot(){
    let raw=null;
    try{ raw=localStorage.getItem(KEY_NAME); }catch(_){ raw=null; }
    if(!raw) return {exists:false, seq:0, savedAt:0, db:null};
    let parsed=null; try{ parsed=JSON.parse(raw); }catch(_){ return {exists:false, seq:0, savedAt:0, db:null}; }
    if(!parsed||typeof parsed!=='object'||!Array.isArray(parsed.projects)) return {exists:false, seq:0, savedAt:0, db:null};
    let dbSnap=null; try{ dbSnap=normalize(parsed); }catch(_){ return {exists:false, seq:0, savedAt:0, db:null}; }
    return {exists:true, seq:Math.max(0, Number(parsed._saveSeq)||0), savedAt:Math.max(0, Number(parsed._savedAt)||0), db:dbSnap};
  }
  function dbStamp(d){
    let empty={}; try{ empty=emptyDB()||{}; }catch(_){ }
    let max=0,count=0;
    for(const k of Object.keys(empty)){
      const arr=Array.isArray(d&&d[k])?d[k]:[];
      count+=arr.length;
      for(const x of arr){
        if(!x||typeof x!=='object') continue;
        for(const f of ['updated','created','deletedAt','viewed','time']) if(typeof x[f]==='number'&&x[f]>max) max=x[f];
        if(x.project&&typeof x.project==='object'&&typeof x.project.updated==='number'&&x.project.updated>max) max=x.project.updated;
      }
    }
    let size=0; try{ size=JSON.stringify(d||{}).length; }catch(_){ }
    return {max,count,size};
  }
  function isBlankDb(d){ return !d || dbStamp(d).count===0; }
  // 구버전(저장 버전 없음) 저장본끼리 비교할 때만 쓰는 기존 휴리스틱.
  function shouldPreferIdb(localDb, idbDb){
    if(!idbDb||isBlankDb(idbDb)) return false;
    if(!localDb||isBlankDb(localDb)) return true;
    const l=dbStamp(localDb), r=dbStamp(idbDb);
    if(r.max>l.max) return true;
    if(r.max===l.max && r.size>l.size+64) return true;
    return false;
  }
  function chooseSource(local, remote){
    if(!local.exists&&!remote.exists) return 'none';
    if(!remote.exists) return 'local';
    if(!local.exists) return 'idb';
    const lSeq=local.seq||0, rSeq=remote.seq||0;
    if(lSeq>0||rSeq>0){
      if(rSeq>lSeq) return 'idb';
      if(lSeq>rSeq) return 'local';
      if(remote.savedAt>local.savedAt) return 'idb';
      if(local.savedAt>remote.savedAt) return 'local';
      let lj='',rj=''; try{ lj=JSON.stringify(local.db); rj=JSON.stringify(remote.db); }catch(_){ }
      if(lj!==rj) return shouldPreferIdb(local.db, remote.db)?'idb':'local';
      return 'local';
    }
    return shouldPreferIdb(local.db, remote.db)?'idb':'local';
  }

  let saveSeq=Math.max(0, Number((typeof db!=='undefined'&&db&&db._saveSeq)||0));
  let lastSavedAt=Math.max(0, Number((typeof db!=='undefined'&&db&&db._savedAt)||0));
  let savedSeqIdb=0, savedSeqLocal=0, pendingSeq=0, latestRequestedSeq=0;
  let lastSaveError=null, lastIdbError=null;
  const localOkBySeq=new Map();
  let writeChain=Promise.resolve(true);

  function queueIdbSave(json, seq){
    if(seq==null) seq=Math.max(0, Number(db&&db._saveSeq)||0);
    pendingSeq=Math.max(pendingSeq, Number(seq)||0);
    const job=()=>dbPutRecord(json,seq).then(()=>{
      savedSeqIdb=Math.max(savedSeqIdb, Number(seq)||0);
      lastIdbError=null;
      settleOutcome(seq, true, null);
      return true;
    }).catch(e=>{
      lastIdbError=String(e&&(e.message||e));
      settleOutcome(seq, false, lastIdbError);
      return false;
    });
    writeChain=writeChain.then(job,job);
    return writeChain;
  }
  function settleOutcome(seq, idbOk, idbErr){
    const localOk=!!localOkBySeq.get(seq);
    if(numberOfSeq(seq)<latestRequestedSeq) return; // 더 최신 저장 요청이 있으면 그 결과가 최종 상태
    if(idbOk||localOk){
      lastSaveError=null;
      hideSaveFailureBanner();
      return;
    }
    lastSaveError='저장하지 못했습니다: '+((idbErr||'저장소 오류')+(localOk?'':' · 휴대폰 저장 공간(로컬 저장소)과 IndexedDB 모두 저장에 실패했습니다.'));
    showSaveFailureBanner(lastSaveError);
    try{ window.dispatchEvent(new CustomEvent('cs-save-failed',{detail:{seq, message:lastSaveError}})); }catch(_){ }
  }
  function numberOfSeq(s){ const n=Number(s)||0; return n; }

  function showSaveFailureBanner(message){
    try{
      if(typeof document==='undefined'||!document.body) return;
      let el=document.getElementById('csSaveFailureBanner');
      if(!el){
        el=document.createElement('div');
        el.id='csSaveFailureBanner';
        el.setAttribute('role','alert');
        el.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:99999;display:flex;gap:10px;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:14px;background:#3a2630;color:#fff;font-size:13px;line-height:1.45;box-shadow:0 8px 24px rgba(0,0,0,.28)';
        document.body.appendChild(el);
      }
      el.innerHTML=`<span class="csSaveFailureText"></span><button type="button" id="csSaveFailureRetry" style="flex:none;min-height:40px;padding:0 12px;border-radius:10px;border:0;background:#fff;color:#3a2630;font-weight:800">다시 시도</button>`;
      el.querySelector('.csSaveFailureText').textContent=message||'저장하지 못했습니다.';
      const btn=el.querySelector('#csSaveFailureRetry');
      if(btn) btn.onclick=()=>{ try{ window.csDbStorage&&window.csDbStorage.retrySave(); }catch(_){ } };
    }catch(_){ }
  }
  function hideSaveFailureBanner(){
    try{ const el=typeof document!=='undefined'?document.getElementById('csSaveFailureBanner'):null; if(el) el.remove(); }catch(_){ }
  }

  function writeLocal(json, seq){
    let ok=false;
    try{
      const cur=localStorage.getItem(KEY_NAME);
      if(cur!==json) localStorage.setItem(KEY_NAME,json);
      ok=localStorage.getItem(KEY_NAME)===json;
    }catch(_){ ok=false; }
    if(ok) savedSeqLocal=Math.max(savedSeqLocal, Number(seq)||0);
    return ok;
  }

  /* 기존 persist(마이그레이션 래퍼 포함)를 감싼다.
   * 저장 직전에 db 자체에 _saveSeq(단조 증가) · _savedAt 을 기록하고
   * localStorage 저장 실패(용량 초과 등)와 무관하게 IndexedDB에 항상 전체 스냅샷을 저장한다.
   * 둘 다 저장에 실패하면 화면에 재시도 가능한 안내 배너를 띄운다. */
  const basePersist=window.persist;
  window.persist=function(){
    let seq=0;
    try{
      seq=(saveSeq=Math.max(saveSeq, Number(db&&db._saveSeq)||0)+1);
      db._saveSeq=seq;
      lastSavedAt=Math.max(Date.now(), lastSavedAt+1);
      db._savedAt=lastSavedAt;
    }catch(_){ return false; }
    latestRequestedSeq=Math.max(latestRequestedSeq, seq);
    let json='';
    try{ json=JSON.stringify(db); }catch(e){ json=''; }
    if(!json){
      lastSaveError='저장하지 못했습니다: 데이터를 직렬화할 수 없습니다.';
      showSaveFailureBanner(lastSaveError);
      return false;
    }
    try{ if(typeof basePersist==='function') basePersist.apply(this,arguments); }catch(_){ }
    let localOk=false;
    try{ localOk=writeLocal(json,seq); }catch(_){ localOk=false; }
    localOkBySeq.set(seq, localOk);
    if(localOkBySeq.size>24){ const first=localOkBySeq.keys().next().value; localOkBySeq.delete(first); }
    if(!localOk) savedSeqLocal=savedSeqLocal; // keep previous
    try{ queueIdbSave(json,seq); }catch(e){
      lastIdbError=String(e&&(e.message||e));
      settleOutcome(seq,false,lastIdbError);
    }
    return localOk;
  };

  const baseRestoreAuto=window.restoreAutoBackup;
  if(typeof baseRestoreAuto==='function'){
    window.restoreAutoBackup=function(){
      const r=baseRestoreAuto.apply(this,arguments);
      try{ persist(); }catch(_){ }
      return r;
    };
  }

  // 하위 호환: 저장본에 _saveSeq 가 없으면(구버전) 지금 저장본 기준으로 다음 버전 번호를 잡아 준다.
  function stampMeta(d, minSeq){
    const cur=Math.max(0, Number(d._saveSeq)||0, Number(minSeq)||0);
    d._saveSeq=cur>0?cur:(saveSeq+1);
    if(!Number(d._savedAt)) d._savedAt=Date.now();
    saveSeq=Math.max(saveSeq, Number(d._saveSeq)||0);
    lastSavedAt=Math.max(lastSavedAt, Number(d._savedAt)||0);
    return d;
  }

  let initPromise=null;
  function initDbStorage(){
    if(initPromise) return initPromise;
    initPromise=(async function(){
      const local=localSnapshot();
      let rec=null;
      try{ rec=await dbGetRecord(); }catch(_){ rec=null; }
      const remote=snapshotMeta(rec);
      const source=chooseSource(local, remote);
      if(source==='none'){
        return {source:'none', restored:false, migrated:false};
      }
      if(source==='idb'){
        db=stampMeta(remote.db, Math.max(local.seq||0, remote.seq||0));
        let json=''; try{ json=JSON.stringify(db); }catch(_){ json=''; }
        try{ if(json) writeLocal(json, db._saveSeq); }catch(_){ }
        // 화면 갱신을 먼저 하고, 버전이 새로 붙은 저장본(구버전 이관 등)은 IndexedDB에도 같은 버전으로 기록한다.
        try{ if(typeof document!=='undefined'&&document) renderAll(); }catch(_){ }
        try{
          let remoteRaw=''; try{ remoteRaw=(rec&&typeof rec.data==='string')?rec.data:JSON.stringify(rec&&rec.data); }catch(_){ remoteRaw=''; }
          if(json && (remote.seq!==db._saveSeq || remoteRaw!==json)) queueIdbSave(json, db._saveSeq);
        }catch(_){ }
        return {source:'idb', restored:true, migrated:remote.seq===0, seq:db._saveSeq};
      }
      // local wins
      db=stampMeta(local.db, Math.max(local.seq||0, remote.seq||0));
      const json=JSON.stringify(db);
      // 아직 IndexedDB에 이 저장본이 없거나 다른(구) 저장본이면 미러링한다.
      let needMirror=!remote.exists;
      if(remote.exists){
        let rj=''; try{ rj=JSON.stringify(remote.db); }catch(_){ }
        needMirror=remote.seq!==db._saveSeq || rj!==json;
      }
      if(needMirror){ try{ await queueIdbSave(json, db._saveSeq); }catch(_){ } }
      const localNow=localSnapshot();
      if(localNow.exists && localNow.seq!==db._saveSeq){ try{ writeLocal(json, db._saveSeq); }catch(_){ } }
      return {source:'local', restored:false, migrated:!remote.exists||!local.seq||!remote.seq, seq:db._saveSeq};
    })();
    return initPromise;
  }

  async function checkSeqSaved(seq){
    if(!seq) return false;
    try{
      const raw=localStorage.getItem(KEY_NAME);
      if(raw){ const o=JSON.parse(raw); if(o&&Number(o._saveSeq)===seq) return true; }
    }catch(_){ }
    try{
      await writeChain;
      const rec=await dbGetRecord();
      if(rec&&rec.data!=null){
        let o=rec.data;
        if(typeof o==='string'){ try{ o=JSON.parse(o); }catch(_){ o=null; } }
        if(o&&Number(o._saveSeq)===seq) return true;
      }
    }catch(_){ }
    return false;
  }

  async function retrySave(){
    let json=''; try{ json=JSON.stringify(db); }catch(_){ json=''; }
    if(!json) return false;
    const seq=Math.max(0, Number(db._saveSeq)||0);
    let localOk=false;
    try{ localOk=writeLocal(json,seq); }catch(_){ localOk=false; }
    localOkBySeq.set(seq,localOk);
    let idbOk=false, idbErr=null;
    try{ await dbPutRecord(json,seq); idbOk=true; savedSeqIdb=Math.max(savedSeqIdb,seq); lastIdbError=null; }
    catch(e){ idbErr=String(e&&(e.message||e)); lastIdbError=idbErr; }
    if(idbOk||localOk){
      lastSaveError=null; hideSaveFailureBanner();
      try{ window.dispatchEvent(new CustomEvent('cs-save-recovered',{detail:{seq}})); }catch(_){ }
      return true;
    }
    lastSaveError='저장하지 못했습니다: '+((idbErr||'저장소 오류')+' · 휴대폰 저장 공간(로컬 저장소)과 IndexedDB 모두 저장에 실패했습니다.');
    showSaveFailureBanner(lastSaveError);
    return false;
  }

  // 복원·초기화 뒤 "실제로 저장이 끝났는지" 확인하는 용도. 저장돼 있지 않으면 한 번 다시 저장해 본다.
  async function ensurePersisted(){
    const seq=Math.max(0, Number(db&&db._saveSeq)||0);
    if(!seq) return false;
    if(await checkSeqSaved(seq)) return true;
    await retrySave();
    return await checkSeqSaved(Math.max(0, Number(db&&db._saveSeq)||0));
  }

  window.csDbStorage={
    DB_STORE, DB_RECORD, KEY:KEY_NAME,
    init: initDbStorage,
    getSnapshotRaw: dbGetRecord,
    saveNow: function(){ try{ const json=JSON.stringify(db); return queueIdbSave(json, Number(db&&db._saveSeq)||0); }catch(_){ return Promise.resolve(false); } },
    flush: function(){ return writeChain; },
    dbStamp, shouldPreferIdb, isBlankDb, parseSnapshot, snapshotMeta, localSnapshot, chooseSource,
    ensurePersisted, checkSeqSaved, retrySave,
    getState: ()=>({seq:saveSeq, local:localSnapshot().seq, pendingSeq, savedSeqIdb, savedSeqLocal, lastIdbError, lastError:lastSaveError}),
    get lastError(){ return lastSaveError; },
    get saveSeq(){ return saveSeq; }
  };

  /* 앱 시작 시 localStorage ↔ IndexedDB 비교·이관·복구 */
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded', function(){ initDbStorage(); }, {once:true});
  } else {
    setTimeout(function(){ initDbStorage(); }, 0);
  }
})();
