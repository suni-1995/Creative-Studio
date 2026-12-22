
(function(){
  'use strict';
  if(window.csDbStorage) return;

  const DB_STORE='db';
  const DB_RECORD='__creative_studio_storyhand_db__';

  function idbAvailable(){
    try{ return typeof indexedDB!=='undefined' && !!indexedDB; }catch(_){ return false; }
  }
  async function dbPutRecord(json){
    if(!idbAvailable()) throw new Error('IndexedDB를 사용할 수 없습니다.');
    const d=await idb();
    return new Promise((res,rej)=>{
      try{
        const tx=d.transaction(DB_STORE,'readwrite');
        tx.objectStore(DB_STORE).put({id:DB_RECORD, data:json, savedAt:Date.now()});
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
  function shouldPreferIdb(localDb, idbDb){
    if(!idbDb||isBlankDb(idbDb)) return false;
    if(!localDb||isBlankDb(localDb)) return true;
    const l=dbStamp(localDb), r=dbStamp(idbDb);
    if(r.max>l.max) return true;
    if(r.max===l.max && r.size>l.size+64) return true;
    return false;
  }

  let writeChain=Promise.resolve();
  let lastSaveError=null;
  function queueIdbSave(json){
    const run=()=>dbPutRecord(json).catch(e=>{ lastSaveError=String(e&&(e.message||e)); return false; });
    writeChain=writeChain.then(run,run);
    return writeChain;
  }

  /* 기존 persist를 감싼다. localStorage에 쓸 수 없거나 용량 초과(QuotaExceededError)여도
   * 오류를 밖으로 내보내지 않고, IndexedDB에 항상 전체 db 스냅샷을 비동기로 저장한다. */
  const basePersist=window.persist;
  window.persist=function(){
    let localOk=true;
    try{ basePersist.apply(this,arguments); }catch(e){ localOk=false; }
    let json='';
    try{ json=JSON.stringify(db); }catch(_){ json=''; }
    if(json){
      try{ queueIdbSave(json); }catch(_){ }
    }
    return localOk;
  };

  const baseRestoreAuto=window.restoreAutoBackup;
  if(typeof baseRestoreAuto==='function'){
    window.restoreAutoBackup=function(){
      const r=baseRestoreAuto.apply(this,arguments);
      try{ queueIdbSave(JSON.stringify(db)); }catch(_){ }
      return r;
    };
  }

  let initPromise=null;
  function initDbStorage(){
    if(initPromise) return initPromise;
    initPromise=(async function(){
      let localDb=null, localValid=false;
      try{
        const raw=localStorage.getItem(KEY);
        if(raw){ try{ localDb=normalize(JSON.parse(raw)); localValid=true; }catch(_){ localDb=null; } }
      }catch(_){ }
      let rec=null;
      try{ rec=await dbGetRecord(); }catch(_){ rec=null; }
      const idbDb=parseSnapshot(rec);
      if(!idbDb){
        if(localValid){
          try{ await queueIdbSave(JSON.stringify(localDb)); }catch(_){ }
          return {source:'local', restored:false, migrated:true};
        }
        return {source:'none', restored:false, migrated:false};
      }
      if(shouldPreferIdb(localValid?localDb:null, idbDb)){
        db=idbDb;
        try{ localStorage.setItem(KEY, JSON.stringify(db)); }catch(_){ }
        try{ renderAll(); }catch(_){ }
        return {source:'idb', restored:true, migrated:false};
      }
      if(localValid){
        if(!rec || JSON.stringify(parseSnapshot(rec))!==JSON.stringify(localDb)){
          try{ await queueIdbSave(JSON.stringify(localDb)); }catch(_){ }
        }
        return {source:'local', restored:false, migrated:!rec};
      }
      return {source:'local', restored:false, migrated:false};
    })();
    return initPromise;
  }

  window.csDbStorage={
    DB_STORE, DB_RECORD,
    init: initDbStorage,
    getSnapshotRaw: dbGetRecord,
    saveNow: function(){ try{ return queueIdbSave(JSON.stringify(db)); }catch(_){ return Promise.resolve(false); } },
    flush: function(){ return writeChain; },
    dbStamp, shouldPreferIdb, isBlankDb, parseSnapshot,
    get lastError(){ return lastSaveError; }
  };

  /* 앱 시작 시 localStorage ↔ IndexedDB 자동 비교·이관·복구 */
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded', function(){ initDbStorage(); }, {once:true});
  } else {
    setTimeout(function(){ initDbStorage(); }, 0);
  }
})();
