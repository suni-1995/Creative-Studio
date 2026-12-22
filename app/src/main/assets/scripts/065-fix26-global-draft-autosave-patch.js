
// ===== FIX26: 앱 전체 편집 임시 자동저장 확장 =====
(function(){
  const PREFIX='storyhand_global_autodraft_v1:';
  const timers=new Map();

  function hashText(s){
    let h=2166136261;
    for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
    return (h>>>0).toString(36);
  }
  function isExcludedField(el){
    if(!el)return true;
    const type=String(el.type||'').toLowerCase();
    const id=String(el.id||'').toLowerCase();
    const name=String(el.name||'').toLowerCase();
    const cls=String(el.className||'').toLowerCase();
    if(['file','password','button','submit','reset'].includes(type))return true;
    if(type==='search')return true;
    if(/pin|password|passwd|secret/.test(id+' '+name))return true;
    if(/search/.test(id+' '+name+' '+cls))return true;
    if(el.closest?.('.fix26DraftRecovery,.fix26GlobalDraftRecovery'))return true;
    return false;
  }
  function editableFields(root){
    if(!root)return [];
    return [...root.querySelectorAll('input,textarea,select,[contenteditable="true"]')].filter(el=>!isExcludedField(el));
  }
  function saveButton(root){
    return [...(root?.querySelectorAll('button')||[])].find(b=>{
      const text=(b.textContent||'').trim();
      const oc=String(b.getAttribute('onclick')||'');
      return text.includes('저장') && (/save/i.test(oc)||b.classList.contains('primary'));
    })||null;
  }
  function contextSignature(root,btn){
    const heading=(root.querySelector('h1,h2,h3')?.textContent||'편집').trim();
    const raw=String(btn?.getAttribute('onclick')||'save').replace(/\s+/g,' ');
    const m=raw.match(/([A-Za-z_$][\w$]*)\s*\(\s*['"]?([^'") ,]*)/);
    const fn=m?.[1]||'save',arg=m?.[2]||'';
    const kindMap={saveProject:'projects',saveSetting:'settings',saveCharacter:'characters',saveRelation:'relations',saveImage:'images',saveSource:'sources',saveTimeline:'timeline',saveVideo:'videos',saveDiary:'diaries',savePictureDiary:'pictureDiaries',saveQuickMemoEdit:'quickMemos',saveLedgerEdit:'ledgerEntries'};
    let token=arg||'new';
    const kind=kindMap[fn];
    if(kind&&arg){
      const arr=db[kind]||[];
      // 새 항목은 열 때마다 임시 id가 달라지므로 모두 동일한 new 슬롯을 사용합니다.
      if(!arr.some(x=>x&&x.id===arg))token='new';
    }
    if(!arg)token='new';
    return `${currentProjectId||'root'}|${heading}|${fn}|${token}`;
  }
  function draftKey(sig){return PREFIX+hashText(sig)}
  function fieldKey(el,index){
    if(el.id)return 'id:'+el.id;
    if(el.name)return `name:${el.name}:${index}`;
    return 'idx:'+index;
  }
  function snapshot(root,sig){
    const fields={};
    editableFields(root).forEach((el,i)=>{
      const key=fieldKey(el,i);
      if(el.matches('[contenteditable="true"]'))fields[key]={kind:'html',value:el.innerHTML};
      else if(el.type==='checkbox'||el.type==='radio')fields[key]={kind:'checked',value:!!el.checked};
      else fields[key]={kind:'value',value:el.value};
    });
    return {sig,project:currentProjectId||null,updated:Date.now(),fields};
  }
  function readDraft(sig){
    try{const raw=localStorage.getItem(draftKey(sig));return raw?JSON.parse(raw):null}catch(_){return null}
  }
  function removeDraft(sig){try{localStorage.removeItem(draftKey(sig))}catch(_){}}
  function setStatus(root,text,state=''){
    const el=root.querySelector(':scope > .fix26GlobalDraftStatus, .fix26GlobalDraftStatus');
    if(!el)return;el.textContent=text;el.dataset.state=state;
  }
  function ensureStatus(root,btn){
    let status=root.querySelector('.fix26GlobalDraftStatus');if(status)return status;
    status=document.createElement('div');status.className='fix26GlobalDraftStatus';status.textContent='저장됨';status.dataset.state='saved';
    const foot=btn?.closest('.right,.fix26StickyEditFooter');
    if(foot)foot.insertAdjacentElement('beforebegin',status);else{status.classList.add('fix26GlobalDraftStatusInline');root.appendChild(status);}
    return status;
  }
  function writeDraft(root,sig){
    setStatus(root,'저장 중','saving');
    try{localStorage.setItem(draftKey(sig),JSON.stringify(snapshot(root,sig)));setStatus(root,'임시 저장됨','draft')}
    catch(_){setStatus(root,'저장 실패','error')}
  }
  function schedule(root,sig){
    const key=draftKey(sig);clearTimeout(timers.get(key));setStatus(root,'입력 중','editing');
    timers.set(key,setTimeout(()=>writeDraft(root,sig),1800));
  }
  function resolveField(root,key){
    if(key.startsWith('id:'))return document.getElementById(key.slice(3));
    if(key.startsWith('name:')){
      const parts=key.split(':');const name=parts[1],idx=Number(parts[2])||0;
      return [...root.querySelectorAll(`[name="${CSS.escape(name)}"]`)].filter(x=>!isExcludedField(x))[idx]||null;
    }
    if(key.startsWith('idx:'))return editableFields(root)[Number(key.slice(4))]||null;
    return null;
  }
  function applyDraft(root,draft){
    for(const [key,data] of Object.entries(draft?.fields||{})){
      const el=resolveField(root,key);if(!el)continue;
      if(data.kind==='html')el.innerHTML=String(data.value??'');
      else if(data.kind==='checked')el.checked=!!data.value;
      else el.value=String(data.value??'');
      try{if(el.tagName==='SELECT'&&typeof syncAppSelect==='function')syncAppSelect(el)}catch(_){ }
    }
    setStatus(root,'임시 내용 복구됨','draft');
  }
  function openRecovery(root,sig,draft){
    if(document.getElementById('fix26GlobalDraftRecovery'))return;
    const layer=document.createElement('div');layer.id='fix26GlobalDraftRecovery';layer.className='fix26GlobalDraftRecovery';
    layer.innerHTML=`<div class="fix26GlobalDraftRecoveryCard"><div class="fix26GlobalDraftRecoveryIcon">↺</div><h3>저장되지 않은 작성 내용이 있습니다.</h3><div class="fix26GlobalDraftRecoveryMeta">${new Date(Number(draft.updated)||Date.now()).toLocaleString()}</div><p>이 편집창에서 마지막으로 임시 저장된 내용을 복구할까요?</p><div class="fix26GlobalDraftRecoveryActions"><button type="button" data-keep>기존 저장본 유지</button><button type="button" class="primary" data-restore>임시 내용 복구</button></div></div>`;
    document.body.appendChild(layer);
    layer.querySelector('[data-keep]').onclick=()=>{removeDraft(sig);layer.remove();setStatus(root,'저장됨','saved')};
    layer.querySelector('[data-restore]').onclick=()=>{applyDraft(root,draft);layer.remove()};
  }
  function watchSuccessfulSave(root,btn,sig){
    if(btn.dataset.fix26GlobalSaveWatch==='1')return;
    btn.dataset.fix26GlobalSaveWatch='1';
    btn.addEventListener('click',()=>{
      // 검증 실패로 같은 편집창이 남으면 임시본을 유지합니다.
      let tries=0;
      const check=()=>{
        tries++;
        const modal=document.getElementById('modal');
        const same=btn.isConnected && root.isConnected && saveButton(root)===btn;
        const modalClosed=modal?.classList.contains('hidden')||getComputedStyle(modal||document.body).display==='none';
        if(!same||modalClosed){removeDraft(sig);clearTimeout(timers.get(draftKey(sig)));return}
        if(tries<12)setTimeout(check,350);
      };
      setTimeout(check,250);
    },true);
  }
  function installRoot(root){
    if(!root)return;
    // 썰/장문·연재분은 이미 전용 자동저장이 있으므로 중복 설치하지 않습니다.
    if(root.querySelector('#tbody,#serialBody'))return;
    const btn=saveButton(root);if(!btn)return;
    const fields=editableFields(root);if(!fields.length)return;
    const sig=contextSignature(root,btn);

    // #modalCard는 모든 편집창이 같은 DOM을 재사용합니다.
    // 이전 편집창의 설치표시/이벤트가 남아 다음 문서를 막지 않도록
    // 현재 저장 함수(문서 id 포함)와 상태 UI를 기준으로 매번 교체합니다.
    const alreadyCurrent=root.dataset.fix26GlobalDraftInstalled==='1' &&
      root.dataset.fix26GlobalDraftSig===sig &&
      !!root.querySelector('.fix26GlobalDraftStatus') &&
      btn.dataset.fix26GlobalSaveWatch==='1';
    if(alreadyCurrent)return;

    if(root.__fix26GlobalDraftTrigger){
      try{root.removeEventListener('input',root.__fix26GlobalDraftTrigger,true)}catch(_){ }
      try{root.removeEventListener('change',root.__fix26GlobalDraftTrigger,true)}catch(_){ }
    }
    root.querySelectorAll('.fix26GlobalDraftStatus').forEach(x=>x.remove());
    root.dataset.fix26GlobalDraftInstalled='1';root.dataset.fix26GlobalDraftSig=sig;
    ensureStatus(root,btn);
    const trigger=e=>{if(isExcludedField(e.target))return;schedule(root,sig)};
    root.__fix26GlobalDraftTrigger=trigger;
    root.addEventListener('input',trigger,true);root.addEventListener('change',trigger,true);
    watchSuccessfulSave(root,btn,sig);
    const draft=readDraft(sig);if(draft)setTimeout(()=>{if(root.isConnected&&root.dataset.fix26GlobalDraftSig===sig)openRecovery(root,sig,draft)},100);
  }
  function autosaveContainerForButton(btn){
    if(!btn)return null;
    const preferred=btn.closest('.ledgerForm,.memoComposer,.memoQuickScratchComposer,.projectMemoQuick,.projectCard,.card,.stack');
    if(preferred&&editableFields(preferred).length)return preferred;
    let node=btn.parentElement;
    while(node&&node!==document.body){if(editableFields(node).length)return node;node=node.parentElement}
    return null;
  }
  function installAll(){
    const modal=document.getElementById('modal'),card=document.getElementById('modalCard');
    if(card&&!modal?.classList.contains('hidden'))installRoot(card);
    // 화면 안에 직접 노출되는 메모/가계부/빠른메모 입력창까지 포함합니다.
    document.querySelectorAll('#projectView button,#projectList button').forEach(btn=>{
      const text=(btn.textContent||'').trim(),oc=String(btn.getAttribute('onclick')||'');
      if(!text.includes('저장')||!/save/i.test(oc))return;
      const root=autosaveContainerForButton(btn);if(root)installRoot(root);
    });
    document.querySelectorAll('.memoComposer,.memoQuickScratchComposer,.ledgerForm,.projectMemoQuick').forEach(installRoot);
  }

  const baseOpenModalGlobalDraft=window.openModal;
  window.openModal=function(...args){
    const card=document.getElementById('modalCard');
    if(card){
      card.dataset.fix26GlobalDraftInstalled='';
      card.dataset.fix26GlobalDraftSig='';
      card.querySelectorAll('.fix26GlobalDraftStatus').forEach(x=>x.remove());
    }
    const r=baseOpenModalGlobalDraft.apply(this,args);
    setTimeout(installAll,40);setTimeout(installAll,180);return r;
  };
  const mo=new MutationObserver(()=>{clearTimeout(window.__fix26GlobalDraftScan);window.__fix26GlobalDraftScan=setTimeout(installAll,60)});
  mo.observe(document.body,{childList:true,subtree:true});
  setTimeout(installAll,100);

  const style=document.createElement('style');style.id='fix26GlobalDraftStyles';style.textContent=`
    .fix26GlobalDraftStatus{justify-self:end;width:max-content;max-width:100%;margin:5px 0 2px auto;padding:5px 9px;border:1px solid var(--line);border-radius:999px;background:var(--soft);color:var(--muted);font-size:10px;font-weight:800;line-height:1.2}
    .fix26GlobalDraftStatusInline{grid-column:1/-1!important;justify-self:end!important}.fix26GlobalDraftStatus[data-state="draft"]{color:var(--theme);background:color-mix(in srgb,var(--theme) 8%,var(--soft))}.fix26GlobalDraftStatus[data-state="saving"]{opacity:.75}.fix26GlobalDraftStatus[data-state="error"]{color:#b64e58;background:#fff3f3;border-color:#f0d7da}
    .fix26GlobalDraftRecovery{position:fixed;inset:0;z-index:140;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(20,18,24,.6);backdrop-filter:blur(5px)}
    .fix26GlobalDraftRecoveryCard{width:min(450px,100%);display:grid;gap:12px;padding:21px;border:1px solid var(--line);border-radius:20px;background:var(--card);box-shadow:0 24px 70px rgba(0,0,0,.28)}
    .fix26GlobalDraftRecoveryIcon{width:44px;height:44px;display:grid;place-items:center;border-radius:14px;background:color-mix(in srgb,var(--theme) 12%,var(--soft));color:var(--theme);font-size:22px;font-weight:900}.fix26GlobalDraftRecoveryCard h3{margin:0;font-size:18px}.fix26GlobalDraftRecoveryCard p{margin:0;color:var(--muted);font-size:12px;line-height:1.65}.fix26GlobalDraftRecoveryMeta{font-size:11px;color:var(--muted)}.fix26GlobalDraftRecoveryActions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    @media(max-width:680px){.fix26GlobalDraftRecoveryActions{grid-template-columns:1fr}}
  `;document.head.appendChild(style);
})();
