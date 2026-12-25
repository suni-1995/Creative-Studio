
// ===== FIX26 backup stabilization phase 1 =====
(function(){
  const ZIP_LAST_BACKUP_KEY='creative_studio_storyhand_last_zip_backup_v2';

  renderLastBackup=function(){
    const el=document.getElementById('lastBackupInfo');
    if(!el)return;
    const t=Number(localStorage.getItem(ZIP_LAST_BACKUP_KEY)||0);
    el.textContent=t?`마지막 백업: ${fmt(t)}`:'마지막 백업: 없음';
  };

  function backupFolderName(){
    try{return String(window.Android?.getBackupFolderName?.()||'').trim()}catch(_){return ''}
  }
  function hasBackupFolder(){
    try{return !!window.Android?.hasBackupFolder?.()}catch(_){return false}
  }
  window.renderBackupFolderInfo=function(){
    const el=document.getElementById('backupFolderInfo');if(!el)return;
    const ok=hasBackupFolder(),name=backupFolderName();
    el.textContent=ok?`백업 폴더: ${name||'지정됨'}`:'백업 폴더: 첫 백업 시 선택';
  };
  window.changeBackupFolder=function(){
    if(!window.Android?.chooseBackupFolder){alert('백업 폴더 변경은 Android 앱에서 사용할 수 있습니다.');return}
    Android.chooseBackupFolder();
  };
  window.backupFolderChanged=function(){
    renderBackupFolderInfo();
    zipStatus('백업 폴더가 설정되었습니다.');
  };
  window.backupFolderPickRequested=function(){
    zipStatus('처음 사용할 백업 폴더를 선택해 주세요.',95);
  };
  window.zipBackupNativeFail=function(message){
    zipStatus(message||'전체 ZIP 백업에 실패했습니다.',0,'error');
  };

  exportZipBackup=async function(){
    if(!window.Android?.beginZipBackup||!window.Android?.addZipDataUrl||!window.Android?.finishZipBackup){alert('전체 ZIP 백업은 Android 앱에서 사용할 수 있습니다.');return}
    const {ids,meta}=studioGeneralBackupSnapshot();
    meta._backupFormat='storyhand-zip-v1';
    meta._backupCreated=Date.now();
    try{
      zipStatus(`전체 백업 준비 중… 첨부 파일 ${ids.length}개`,0);
      if(!Android.beginZipBackup(JSON.stringify(meta)))throw new Error('ZIP 백업을 시작하지 못했습니다.');
      let done=0,missing=0;
      for(const id of ids){
        const data=await getFile(id);
        if(data){if(!Android.addZipDataUrl(id,data))throw new Error(`첨부 파일을 백업하지 못했습니다: ${id}`)}else missing++;
        done++;
        zipStatus(`전체 백업 생성 중… ${done}/${ids.length}${missing?` · 누락 ${missing}`:''}`,ids.length?Math.round(done/ids.length*90):90);
        await new Promise(r=>setTimeout(r,0));
      }
      zipStatus('백업 파일 검증 및 저장 중…',95);
      const d=new Date(),ds=''+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
      if(!Android.finishZipBackup('전체백업_'+ds+'.zip'))throw new Error('ZIP 파일을 마무리하지 못했습니다.');
    }catch(e){
      zipStatus('전체 ZIP 백업 실패',0,'error');
      alert(e?.message||'전체 ZIP 백업 중 오류가 발생했습니다.');
    }
  };

  zipBackupSaved=function(){
    localStorage.setItem(ZIP_LAST_BACKUP_KEY,String(Date.now()));
    renderLastBackup();
    renderBackupFolderInfo();
    zipStatus('백업 파일이 저장되었습니다.',100,'done');
  };
  window.zipBackupSaved=zipBackupSaved;

  const style=document.createElement('style');
  style.textContent=`
    .backupSummaryBox{display:grid;gap:4px;padding:13px 14px;border:1px solid var(--line);border-radius:14px;background:color-mix(in srgb,var(--theme) 4%,var(--card))}
    .backupSummaryMain{font-size:13px;font-weight:800;color:var(--ink)}
    .backupPrimaryBtn{min-height:48px;font-size:14px}
    .legacyBackupBox{border:1px solid var(--line);border-radius:14px;background:var(--card);overflow:hidden}
    .legacyBackupBox>summary{cursor:pointer;list-style:none;padding:13px 14px;font-size:13px;font-weight:780;color:var(--muted);display:flex;justify-content:space-between;align-items:center}
    .legacyBackupBox>summary::-webkit-details-marker{display:none}
    .legacyBackupBox>summary:after{content:'▾';font-size:12px}
    .legacyBackupBox:not([open])>summary:after{content:'▸'}
    .legacyBackupBody{padding:0 12px 12px;border-top:1px solid var(--line)}
    .legacyBackupBody>.note{margin-top:12px}
  `;
  document.head.appendChild(style);
  setTimeout(()=>{renderLastBackup();renderBackupFolderInfo()},0);
})();
