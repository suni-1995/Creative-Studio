
(function(){
  const unlockedProjects=new Set();
  const delay=ms=>new Promise(r=>setTimeout(r,ms));

  function bytesToHex(bytes){return [...bytes].map(b=>b.toString(16).padStart(2,'0')).join('')}
  function randomSalt(){
    try{const a=new Uint8Array(16);crypto.getRandomValues(a);return bytesToHex(a)}catch(_){return uid()+uid()}
  }
  async function pinDigest(pin,salt){
    const raw=String(salt||'')+'|'+String(pin||'');
    try{
      if(crypto?.subtle&&window.TextEncoder){
        const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
        return 'sha256:'+bytesToHex(new Uint8Array(buf));
      }
    }catch(_){ }
    let h1=2166136261>>>0,h2=0x9e3779b9>>>0;
    for(let i=0;i<raw.length;i++){const c=raw.charCodeAt(i);h1=Math.imul(h1^c,16777619)>>>0;h2=Math.imul(h2^(c+i),2246822519)>>>0}
    return 'local:'+h1.toString(16).padStart(8,'0')+h2.toString(16).padStart(8,'0');
  }
  async function verifyPinValue(p,pin){
    if(!p?.lockEnabled)return true;
    if(!p.lockHash)return false;
    return (await pinDigest(pin,p.lockSalt||''))===p.lockHash;
  }

  let pinRequest=null;
  window.submitProjectPin=async function(){
    if(!pinRequest)return;
    const input=document.getElementById('projectPinGateInput');
    const err=document.getElementById('projectPinGateError');
    const pin=String(input?.value||'');
    if(!/^\d{4,8}$/.test(pin)){if(err)err.textContent='4~8자리 숫자를 입력해 주세요.';return}
    const ok=await verifyPinValue(pinRequest.project,pin);
    if(!ok){if(err)err.textContent='번호가 맞지 않습니다.';if(input){input.value='';input.focus()}return}
    const done=pinRequest.resolve;pinRequest=null;closeModal();await delay(210);done(true);
  };
  window.cancelProjectPin=function(){
    if(!pinRequest)return;const done=pinRequest.resolve;pinRequest=null;closeModal();done(false);
  };
  window.requestStandaloneMemoPin=(p)=>requestProjectPin(p,'메모 확인');
  window.requestStandaloneCalendarPin=(p)=>requestProjectPin(p,'캘린더 확인');
  window.requestStandaloneBlogPin=(p)=>requestProjectPin(p,'블로그 확인');
  window.studioBlogPinDigest=pinDigest;
  window.studioBlogNewSalt=randomSalt;
  function requestProjectPin(p,purpose='프로젝트 열기'){
    if(!p?.lockEnabled||unlockedProjects.has(p.id))return Promise.resolve(true);
    return new Promise(resolve=>{
      pinRequest={project:p,resolve};
      openModal(`<div class="stack"><h2>${esc(p.secretMode?'시크릿 프로젝트':(p.name||'프로젝트'))}</h2><div class="note">${esc(purpose)}를 위해 잠금 번호를 입력해 주세요.</div><input id="projectPinGateInput" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" placeholder="4~8자리 숫자" onkeydown="if(event.key==='Enter')submitProjectPin()">${p.lockHint?`<details class="projectHintGate"><summary>힌트 확인</summary><div class="note">${esc(p.lockHint)}</div></details>`:''}<div id="projectPinGateError" class="projectPinError"></div><div class="right"><button onclick="cancelProjectPin()">취소</button><button class="primary" onclick="submitProjectPin()">확인</button></div></div>`);
      setTimeout(()=>document.getElementById('projectPinGateInput')?.focus(),80);
    });
  }

  function injectProjectPrivacyControls(p,existing){
    const card=document.getElementById('modalCard');if(!card||document.getElementById('pLockEnabled'))return;
    const footer=[...card.querySelectorAll('.right')].pop();if(!footer)return;
    const box=document.createElement('div');box.className='projectPrivacyBox';
    box.innerHTML=`<label class="checkRow"><input id="pLockEnabled" type="checkbox" ${p?.lockEnabled?'checked':''} onchange="toggleProjectLockFields()"> 잠금 설정</label><div class="privacyHelp">프로젝트를 열거나 목록에서 수정할 때 4~8자리 숫자 번호를 확인합니다. 번호를 잊으면 앱에서 확인할 수 없으니 기억할 수 있는 번호를 사용해 주세요.</div><div id="projectPinFields" class="projectPinFields ${p?.lockEnabled?'':'hidden'}"><input id="pLockPin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" placeholder="${p?.lockEnabled?'새 번호 (변경할 때만)':'4~8자리 숫자'}"><input id="pLockPinConfirm" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" placeholder="번호 확인"></div>${p?.lockEnabled?'<div class="privacyHelp">현재 잠금이 설정되어 있습니다. 번호를 바꾸지 않으려면 번호 칸은 비워 두세요.</div>':''}<label class="checkRow"><input id="pSecretMode" type="checkbox" ${p?.secretMode?'checked':''}> 시크릿 모드</label><div class="privacyHelp">프로젝트 목록에서는 제목을 포함한 모든 기본 내용을 숨기고 “시크릿 모드 중입니다” 안내만 표시합니다. 카드를 열어 프로젝트 안으로 들어가면 평소와 동일하게 표시됩니다.</div>`;
    footer.before(box);
    adjustModalPlacement();
  }
  window.toggleProjectLockFields=function(){
    const on=!!document.getElementById('pLockEnabled')?.checked;
    document.getElementById('projectPinFields')?.classList.toggle('hidden',!on);
    setTimeout(adjustModalPlacement,0);
  };

  const __newProjectPrivacyBase=newProject;
  newProject=async function(p){
    let obj=p;
    if(typeof obj==='string')obj=decodeObj(obj);
    const existing=obj?.id?db.projects.find(x=>x.id===obj.id):null;
    if(existing?.lockEnabled&&!unlockedProjects.has(existing.id)){
      const ok=await requestProjectPin(existing,'프로젝트 수정');if(!ok)return;
    }
    const r=__newProjectPrivacyBase(obj);
    const saveBtn=[...document.querySelectorAll('#modalCard button')].find(b=>(b.textContent||'').trim()==='저장');
    const saveId=saveBtn?.getAttribute('onclick')?.match(/saveProject\('([^']+)'\)/)?.[1]||obj?.id||'';
    const current=existing||db.projects.find(x=>x.id===saveId)||obj||{};
    injectProjectPrivacyControls(current,existing);
    return r;
  };

  const __saveProjectPrivacyBase=saveProject;
  saveProject=async function(id){
    const old=db.projects.find(x=>x.id===id);
    const lockOn=!!document.getElementById('pLockEnabled')?.checked;
    const secretOn=!!document.getElementById('pSecretMode')?.checked;
    const lockHint=String(document.getElementById('pLockHint')?.value||'').trim();
    const pin=String(document.getElementById('pLockPin')?.value||'');
    const pin2=String(document.getElementById('pLockPinConfirm')?.value||'');
    let lockSalt=old?.lockSalt||'',lockHash=old?.lockHash||'';
    if(lockOn){
      if(pin||!lockHash){
        if(!/^\d{4,8}$/.test(pin))return alert('잠금 번호는 4~8자리 숫자로 입력해 주세요.');
        if(pin!==pin2)return alert('잠금 번호 확인이 맞지 않습니다.');
        lockSalt=randomSalt();lockHash=await pinDigest(pin,lockSalt);
      }
    }else{lockSalt='';lockHash=''}
    const r=await __saveProjectPrivacyBase(id);
    const saved=db.projects.find(x=>x.id===id);if(!saved)return r;
    saved.lockHint=lockOn?lockHint:'';saved.lockEnabled=lockOn;saved.lockSalt=lockSalt;saved.lockHash=lockHash;saved.secretMode=secretOn;
    if(lockOn&&currentProjectId===id)unlockedProjects.add(id);else unlockedProjects.delete(id);
    persist();renderProjects();
    return r;
  };

  let projectOpenVersion=0;
  const __openProjectPrivacyBase=openProject;
  openProject=async function(id){
    const p=db.projects.find(x=>x.id===id);if(!p)return;
    const version=++projectOpenVersion;
    if(p.lockEnabled&&!unlockedProjects.has(id)){
      const ok=await requestProjectPin(p,'프로젝트 열기');if(!ok||version!==projectOpenVersion)return;
      unlockedProjects.add(id);
    }
    if(version!==projectOpenVersion)return;
    const r=__openProjectPrivacyBase(id);
    document.getElementById('secretProjectInsideEdit')?.remove();
    if(p.secretMode){
      const crumb=document.querySelector('#projectView .crumb');
      if(crumb){
        const btn=document.createElement('button');
        btn.id='secretProjectInsideEdit';btn.className='secretProjectInsideEdit';btn.type='button';btn.textContent='프로젝트 수정';
        btn.onclick=()=>newProject(encodeObj(p));
        crumb.appendChild(btn);
      }
    }
    return r;
  };
  const __closeProjectPrivacyBase=closeProject;
  closeProject=function(){++projectOpenVersion;const id=currentProjectId;document.getElementById('secretProjectInsideEdit')?.remove();const r=__closeProjectPrivacyBase();if(id)unlockedProjects.delete(id);updateTrashScopeUi();return r};

  // 시크릿 프로젝트는 목록에서 제목을 포함한 프로젝트 기본 내용을 모두 숨깁니다.
  renderProjects=async function(){
    const q=v('projectSearch').toLowerCase(),mode=v('projectSort')||'latest';
    const arr=sortArr(db.projects.filter(p=>{
      if(p.secretMode)return !q;
      const hay=`${p.name||''} ${p.desc||''}`;
      return hay.toLowerCase().includes(q);
    }),mode),shown=arr.slice(0,limits.projects),blocks=[];
    for(const p of shown){
      if(p.secretMode){
        blocks.push(`<div class="card projectCard secretProjectCard" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')" aria-label="시크릿 프로젝트 열기"><div class="projectActions secretProjectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button></div></div>`);
        continue;
      }
      let cover='';if(p.coverImageId)cover=await getFile(p.coverImageId);
      if(p.projectType==='memo'){
        const count=(db.quickMemos||[]).filter(x=>x.project===p.id).length;
        blocks.push(`<div class="card projectCard memoProjectCard" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')"><div class="projectHead"><div class="projectTitleWrap"><h3>${esc(p.name)}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span></div><div class="projectMemoQuick" data-project-id="${p.id}" onclick="event.stopPropagation()"><textarea rows="1" placeholder="여기에 바로 메모를 작성해 주세요." onclick="event.stopPropagation()"></textarea></div><div class="projectActions"><span class="memoCountInline" data-memo-count>메모 ${count}</span><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button><button class="danger" onclick="event.stopPropagation();trashProject('${p.id}')">삭제</button><button class="primary" type="button" onpointerdown="event.preventDefault()" onclick="event.stopPropagation();saveProjectCardMemo('${p.id}')">저장</button></div></div>`);continue;
      }
      if(p.projectType==='ledger'){
        blocks.push(`<div class="card projectCard ledgerProjectCard" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')"><div class="ledgerProjectMain"><div class="projectTitleWrap"><h3>${esc(p.name)}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span><div class="projectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button><button class="danger" onclick="event.stopPropagation();trashProject('${p.id}')">삭제</button></div></div></div>`);continue;
      }
      blocks.push(`<div class="card projectCard" style="--pcolor:${p.color||'#7b61a8'}" onclick="openProject('${p.id}')"><div class="projectHead ${cover?'hasCover':''}">${cover?`<img class="projectCover" src="${cover}" alt="">`:''}<div class="projectTitleWrap"><h3>${esc(p.name)}</h3><div class="meta">${fmt(p.updated||p.created)}</div></div><span class="typeBadge">${projectTypeLabel(p.projectType)}</span></div><div class="projectDesc">${esc(p.desc||'설명 없음')}</div>${expandedProjectStatsHtml(p)}<div class="projectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(p)})">수정</button><button class="danger" onclick="event.stopPropagation();trashProject('${p.id}')">삭제</button></div></div>`);
    }
    const host=document.getElementById('projectList');if(host)host.innerHTML=blocks.length?blocks.join(''):'<div class="empty">새 프로젝트를 만들어 보세요.</div>';
    toggleMore('projectMore',arr.length,limits.projects);setTimeout(()=>animateStagger(host),20);
  };

  function trashScopeItems(){
    if(currentProjectId)return (db.trash||[]).filter(t=>t.kind!=='project'&&t.data?.project===currentProjectId);
    return (db.trash||[]).filter(t=>t.kind==='project'||t.kind==='standaloneMemos'||window.studioCalendarTrash?.(t)||window.studioLedgerTrash?.(t));
  }
  function updateTrashScopeUi(){
    const tab=document.getElementById('backupTrashTrashBtn');
    const sec=document.getElementById('trash');
    const h=sec?.querySelector('.toolbar h2'),empty=sec?.querySelector('#trashEmptyBtn, button.danger.trashEmptyBottomBtn, .toolbar button.danger');
    const old=sec?.querySelector('.trashScopeNote');old?.remove();
    if(currentProjectId){
      if(tab)tab.textContent='휴지통';if(h)h.textContent='프로젝트 휴지통';if(empty)empty.textContent='이 프로젝트 휴지통 비우기';
      h?.closest('.toolbar')?.insertAdjacentHTML('afterend','<div class="trashScopeNote">현재 프로젝트에서 삭제한 세부 항목만 표시합니다. 삭제된 다른 프로젝트나 다른 프로젝트의 항목은 여기 보이지 않습니다.</div>');
    }else{
      if(tab)tab.textContent='휴지통';if(h)h.textContent='휴지통';if(empty)empty.textContent='휴지통 비우기';
      h?.closest('.toolbar')?.insertAdjacentHTML('afterend','<div class="trashScopeNote">삭제한 프로젝트, 메모, 캘린더 및 가계부 기록을 표시합니다. 프로젝트 내부의 세부 항목은 각 프로젝트 안의 휴지통에서 확인합니다.</div>');
    }
  }
  renderTrash=function(){
    updateTrashScopeUi();
    const rows=trashScopeItems();
    trashList.innerHTML=rows.length?rows.map(t=>{const title=t.kind==='project'?t.data.project.name:t.kind==='standaloneMemos'?(window.standaloneMemoTrashTitle?.(t.data)||'메모'):window.studioCalendarTrash?.(t)?window.studioCalendarTrashTitle(t):window.studioLedgerTrash?.(t)?window.studioLedgerTrashTitle(t):titleOf(t.kind,t.data);return `<div class="card trashRow"><div><b>${esc(title)}</b><div class="meta">${t.kind==='standaloneMemos'?'메모':window.studioCalendarTrash?.(t)?'캘린더':window.studioLedgerTrash?.(t)?'가계부':kindLabel(t.kind)} · 삭제 ${fmt(t.deletedAt)}</div></div><div class="right"><button onclick="restoreTrash('${t.id}')">복원</button><button class="danger" onclick="purgeTrash('${t.id}')">영구삭제</button></div></div>`}).join(''):`<div class="empty">${currentProjectId?'이 프로젝트에서 삭제한 항목이 없습니다.':'삭제한 프로젝트나 메모가 없습니다.'}</div>`;
  };

  restoreTrash=function(id){
    const t=(db.trash||[]).find(x=>x.id===id);if(!t)return;
    if(t.kind==='project'){
      if(currentProjectId)return;
      db.projects.push(t.data.project);for(const [k,arr] of Object.entries(t.data.items||{})){if(!Array.isArray(db[k]))db[k]=[];db[k].push(...arr)}
    }else{
      if(t.kind==='standaloneMemos'||window.studioCalendarTrash?.(t)||window.studioLedgerTrash?.(t)){if(currentProjectId)return;}else if(!currentProjectId||t.data?.project!==currentProjectId)return;
      if(!Array.isArray(db[t.kind]))db[t.kind]=[];db[t.kind].push(t.data);
    }
    db.trash=db.trash.filter(x=>x.id!==id);persist();renderTrash();renderAll();
  };

  function trashFileIds(t){
    const ids=new Set();const add=x=>{if(x)ids.add(x)};
    const addImage=x=>{if(typeof imageFileIds==='function'){for(const id of imageFileIds(x||{}))add(id)}else add(x?.id)};
    const addObj=(kind,x)=>{
      if(!x)return;
      if(kind==='images')addImage(x);
      if(kind==='sources'||kind==='videos')add(x.id);
      if(kind==='pictureDiaries')add(x.imageId);
      if(kind==='timeline'){add(x.timelineImageId);for(const id of(x.diaryImageIds||[]))add(id);for(const sub of(x.subitems||[]))for(const id of(sub.imageIds||[]))add(id);}
      if(kind==='characters'||kind==='settings')for(const m of(x.musicTracks||[]))add(m?.id);
    };
    if(t.kind==='project'){for(const [k,arr] of Object.entries(t.data?.items||{}))for(const x of(arr||[]))addObj(k,x)}else addObj(t.kind,t.data);
    return [...ids];
  }
  async function purgeTrashDirect(t){
    const projectMusicIds=typeof collectInternalIdsFromObjectExp3==='function'?[...collectInternalIdsFromObjectExp3(t)]:[];
    for(const fid of trashFileIds(t))await delFile(fid);
    db.trash=db.trash.filter(x=>x.id!==t.id);
    if(typeof cleanupProjectMusicCandidatesExp3==='function')cleanupProjectMusicCandidatesExp3(projectMusicIds);
  }
  purgeTrash=async function(id){
    const t=(db.trash||[]).find(x=>x.id===id);if(!t)return;
    const allowed=currentProjectId?(t.kind!=='project'&&t.data?.project===currentProjectId):(t.kind==='project'||t.kind==='standaloneMemos'||window.studioCalendarTrash?.(t)||window.studioLedgerTrash?.(t));if(!allowed)return;
    if(!confirm('영구 삭제하시겠습니까? 삭제 후에는 복원할 수 없습니다.'))return;
    await purgeTrashDirect(t);persist();renderTrash();
  };
  emptyTrash=async function(){
    const rows=trashScopeItems();if(!rows.length)return;
    const msg=currentProjectId?'이 프로젝트 휴지통의 모든 항목을 영구 삭제하시겠습니까?':'삭제한 프로젝트, 메모, 캘린더 및 가계부 기록을 모두 영구 삭제하시겠습니까?';
    if(!confirm(msg))return;
    for(const t of [...rows])await purgeTrashDirect(t);persist();renderTrash();
  };

  // 상단 휴지통을 누르는 순간 현재 위치에 맞는 범위를 다시 계산합니다.
  document.getElementById('backupTrashTrashBtn')?.addEventListener('click',()=>setTimeout(renderTrash,0));

  const __updateTopExportBackupModePrivacy=typeof updateTopExportBackupMode==='function'?updateTopExportBackupMode:null;
  if(__updateTopExportBackupModePrivacy){
    updateTopExportBackupMode=function(){const r=__updateTopExportBackupModePrivacy();updateTrashScopeUi();return r};
  }
  const __openProjectTrashUi=openProject;
  openProject=async function(id){const r=await __openProjectTrashUi(id);if(currentProjectId===id)updateTrashScopeUi();return r};



  // ===== fix25: 그룹/폴더 UI 정리 + 문서 링크 지원 =====
  (function(){
    if(!window._projectGroupOpenState) window._projectGroupOpenState={};
    function ensureFolderMeta(){
      let changed=false;
      if(!Array.isArray(db.storyFolders)) db.storyFolders=[];
      for(const f of db.storyFolders){
        if(!Array.isArray(f.linkedIds)){f.linkedIds=[];changed=true}
      }
      for(const key of ['characterGroups','settingGroups']){
        if(!Array.isArray(db[key])) db[key]=[];
        for(const g of db[key]) if(!Array.isArray(g.linkedIds)){g.linkedIds=[];changed=true}
      }
      if(changed) persist();
    }
    ensureFolderMeta();

    function currentOpenKey(section,key){return `${currentProjectId||''}:${section}:${key}`}
    function groupPanelIsOpen(section,key){return !!window._projectGroupOpenState[currentOpenKey(section,key)]}
    function groupPanelToggle(section,key){
      const ck=currentOpenKey(section,key);
      window._projectGroupOpenState[ck]=!window._projectGroupOpenState[ck];
      if(section==='stories') renderStories();
      else if(section==='characters') renderCharacters();
      else if(section==='settings') renderSettings();
    }
    window.groupPanelToggle=groupPanelToggle;
    window.groupPanelToggleEncoded=function(section,key){groupPanelToggle(decodeURIComponent(section),decodeURIComponent(key))};

    function groupLinkedChips(ids){
      const html=linkedChips(Array.isArray(ids)?ids:[]);
      return html?`<div class="chips groupPanelLinks">${html}</div>`:'';
    }
    function groupItemsScroller(innerHtml){
      return `<div class="groupPanelItemsScroll">${innerHtml||'<div class="groupPanelEmpty">아직 항목이 없습니다.</div>'}</div>`;
    }
    // Folder/group external links are stored alongside existing linkedIds; no migration needed.
    function groupExternalLinks(arr){
      return (Array.isArray(arr)?arr:[]).map(x=>{
        let url=String(x?.url||'').trim();if(url&&!/^https?:\/\//i.test(url))url='https://'+url;
        try{const u=new URL(url);return /^https?:$/.test(u.protocol)?{name:String(x?.name||'').trim(),url:u.href}:null}catch(_){return null}
      }).filter(Boolean);
    }
    function groupExternalEditor(arr){
      const rows=groupExternalLinks(arr);
      return `<div class="groupExternalEditor"><b>외부 링크</b><div class="meta">폴더나 그룹에 관련 사이트를 여러 개 연결할 수 있습니다.</div><div id="groupExternalRows">${(rows.length?rows:[{name:'',url:''}]).map(groupExternalRow).join('')}</div><button type="button" onclick="addGroupExternalRow()">+ 링크 추가</button></div>`;
    }
    function groupExternalRow(x){return `<div class="groupExternalRow"><input class="groupExternalName" placeholder="링크 이름 (선택)" value="${esc(x.name||'')}"><input class="groupExternalUrl" inputmode="url" placeholder="https://..." value="${esc(x.url||'')}"><button type="button" class="danger" onclick="this.closest('.groupExternalRow').remove()">삭제</button></div>`}
    window.addGroupExternalRow=function(){document.getElementById('groupExternalRows')?.insertAdjacentHTML('beforeend',groupExternalRow({name:'',url:''}))};
    function collectGroupExternalLinks(){
      const out=[];
      document.querySelectorAll('#groupExternalRows .groupExternalRow').forEach(r=>{
        const raw=r.querySelector('.groupExternalUrl')?.value.trim()||'';
        if(!raw)return;
        const parsed=groupExternalLinks([{name:r.querySelector('.groupExternalName')?.value||'',url:raw}]);
        if(!parsed.length)throw new Error('외부 링크 주소를 확인해 주세요.');
        out.push(parsed[0]);
      });return out;
    }
    window.showGroupExternalLinks=function(encoded){
      let arr=[];try{arr=JSON.parse(decodeURIComponent(encoded))}catch(_){return}
      const links=groupExternalLinks(arr);
      openModal(`<div class="stack"><h2>관련 외부 링크</h2><div class="groupExternalView">${links.map(x=>`<button type="button" class="groupExternalVisit" onclick="openExternalUrl('${encodeURIComponent(x.url)}')"><span>${esc(x.name||new URL(x.url).hostname)}</span><span aria-hidden="true">↗</span></button>`).join('')}</div><div class="right"><button onclick="closeModal()">닫기</button></div></div>`);
    };
    function groupPanelHtml(section,key,title,countText,bodyHtml,linkedIds,extraClass='',externalLinks=[]){
      const open=groupPanelIsOpen(section,key);
      const sec=encodeURIComponent(section), ky=encodeURIComponent(key);
      return `<div class="groupPanel ${open?'open':''} ${extraClass}" data-cs-scroll-key="${esc(section+'::'+key)}"><div class="groupPanelHead"><div class="groupPanelTitleRow"><div class="groupPanelTitle">${title}</div><div class="groupPanelMeta">${groupExternalLinks(externalLinks).length?`<button type="button" class="groupExternalTrigger" title="외부 링크" onclick="event.stopPropagation();showGroupExternalLinks('${encodeURIComponent(JSON.stringify(groupExternalLinks(externalLinks)))}')">↗ ${groupExternalLinks(externalLinks).length}</button>`:''}<div class="groupPanelCount">${countText}</div></div></div></div><button type="button" class="groupPanelToggle" onclick="event.stopPropagation();groupPanelToggleEncoded('${sec}','${ky}')">${open?'▲ 접기':'▼ 열기'}</button>${open?`<div class="groupPanelBody">${groupLinkedChips(linkedIds)}${groupItemsScroller(bodyHtml)}</div>`:''}</div>`;
    }

    window.settingsGroupPanelHtml=groupPanelHtml;
    function getManagedGroupsWithMeta(kind){
      const store=groupStoreName(kind);
      const arr=ensureManagedGroups(kind);
      let changed=false;
      for(const g of arr) if(!Array.isArray(g.linkedIds)){g.linkedIds=[];changed=true}
      if(changed) persist();
      return db[store].filter(x=>x.project===currentProjectId).sort((a,b)=>(a.created||0)-(b.created||0));
    }

    function openGroupLinksModal(kind,id){
      const isStory=kind==='stories';
      const source=isStory?(db.storyFolders||[]):(db[groupStoreName(kind)]||[]);
      const obj=id?source.find(x=>x.id===id&&x.project===currentProjectId):null;
      const label=isStory?'썰 / 장문 폴더':groupLabelFor(kind)+' 그룹';
      const title=(id?'수정':'새 ')+label;
      const name=obj?.name||'';
      const colorField=isStory?`<select id="groupEditorColor" class="folderColorSelect">${Object.entries(FOLDER_COLORS).map(([k,v])=>`<option value="${k}" ${((obj?.color)||'yellow')===k?'selected':''}>${v[0]}</option>`).join('')}</select>`:'';
      openModal(`<div class="stack"><h2>${title}</h2><div class="row"> <input id="groupEditorName" placeholder="${isStory?'폴더':'그룹'} 이름" value="${esc(name)}"> ${colorField||''}</div>${linkedPicker(obj?.linkedIds||[])}${groupExternalEditor(obj?.externalLinks||[])}<div class="right">${id?`<button class="danger" onclick="${isStory?`deleteStoryFolder('${id}')`:`deleteManagedGroup('${kind}','${id}')`}">삭제</button>`:''}<button onclick="${isStory?'openStoryFolderManager()':`openManagedGroupManager('${kind}')`}">취소</button><button class="primary" onclick="saveGroupLinksModal('${kind}','${id||''}')">저장</button></div></div>`);
      document.querySelectorAll('.folderColorSelect').forEach(syncAppSelect);
    }
    window.openGroupLinksModal=openGroupLinksModal;
    window.saveGroupLinksModal=function(kind,id){
      ensureFolderMeta();
      const isStory=kind==='stories';
      const name=String(v('groupEditorName')||'').trim();
      if(!name) return alert(`${isStory?'폴더':'그룹'} 이름을 입력해 주세요.`);
      let externalLinks;try{externalLinks=collectGroupExternalLinks()}catch(e){return alert(e.message)}
      if(isStory){
        const arr=db.storyFolders.filter(f=>f.project===currentProjectId);
        const dup=arr.find(f=>f.name===name&&f.id!==id);
        if(dup) return alert('같은 이름의 폴더가 이미 있습니다.');
        let target=id?db.storyFolders.find(f=>f.id===id&&f.project===currentProjectId):null;
        if(target){
          target.name=name;
          target.color=FOLDER_COLORS[v('groupEditorColor')]?v('groupEditorColor'):'yellow';
          target.linkedIds=linkedValues();
          target.externalLinks=externalLinks;
          target.updated=Date.now();
        }else{
          const now=Date.now();db.storyFolders.push({id:uid(),name,color:FOLDER_COLORS[v('groupEditorColor')]?v('groupEditorColor'):'yellow',linkedIds:linkedValues(),externalLinks,project:currentProjectId,created:now,updated:now});
        }
        persist();
        closeModal();
        openStoryFolderManager();
        renderStories();
        refreshStoryFolderFilter();
        return;
      }
      const store=groupStoreName(kind);
      const arr=(db[store]||[]).filter(g=>g.project===currentProjectId);
      const dup=arr.find(g=>g.name===name&&g.id!==id);
      if(dup) return alert('같은 이름의 그룹이 이미 있습니다.');
      let target=id?db[store].find(g=>g.id===id&&g.project===currentProjectId):null;
      if(target){
        const oldName=target.name;
        target.name=name;
        target.linkedIds=linkedValues();
        target.externalLinks=externalLinks;
        target.updated=Date.now();
        if(oldName!==name){
          for(const item of(db[groupItemKind(kind)]||[])) if(item.project===currentProjectId&&item.group===oldName) item.group=name;
        }
      }else{
        {const now=Date.now();db[store].push({id:uid(),name,linkedIds:linkedValues(),externalLinks,project:currentProjectId,created:now,updated:now});}
      }
      persist();
      closeModal();
      openManagedGroupManager(kind);
      if(kind==='characters') renderCharacters(); else renderSettings();
    };

    openManagedGroupManager=function(kind){
      const arr=getManagedGroupsWithMeta(kind),label=groupLabelFor(kind);
      openModal(`<div class="stack"><h2>${label} 그룹 관리</h2><div class="note">썰 / 장문 폴더처럼 그룹을 먼저 만든 뒤 ${label} 작성 화면에서 선택합니다. 필요하면 그룹 자체에 관련 문서 링크도 붙일 수 있습니다.</div><button class="primary" onclick="openGroupLinksModal('${kind}','')">+ 그룹 추가</button><div class="groupManagerList">${arr.length?arr.map(g=>`<div class="groupManagerRow"><div class="groupManagerInfo"><div class="groupManagerName">${esc(g.name)}</div><div class="groupManagerMeta">${(db[groupItemKind(kind)]||[]).filter(x=>x.project===currentProjectId&&x.group===g.name).length}${kind==='characters'?'명':'개'} · 링크 ${(g.linkedIds||[]).length}개</div></div><div class="groupManagerActions"><button onclick="openGroupLinksModal('${kind}','${g.id}')">수정</button><button class="danger" onclick="deleteManagedGroup('${kind}','${g.id}')">삭제</button></div></div>`).join(''):'<div class="empty">아직 만든 그룹이 없습니다.</div>'}</div><div class="right"><button onclick="closeModal()">닫기</button></div></div>`)};

    addManagedGroup=function(kind){openGroupLinksModal(kind,'')};
    addStoryFolder=function(){openGroupLinksModal('stories','')};

    openStoryFolderManager=function(){
      ensureFolderMeta();
      let arr=db.storyFolders.filter(f=>f.project===currentProjectId);
      openModal(`<div class="stack"><h2>썰 / 장문 폴더</h2><div class="note">폴더를 만들고 문서를 나눠 담을 수 있습니다. 폴더 자체에 관련 문서 링크도 연결할 수 있습니다.</div><button class="primary" onclick="openGroupLinksModal('stories','')">+ 폴더 추가</button><div class="groupManagerList">${arr.length?arr.map(f=>`<div class="groupManagerRow"><div class="groupManagerInfo"><div class="groupManagerName groupManagerFolderName">${folderColorIcon(f.id)}<span>${esc(f.name)}</span></div><div class="groupManagerMeta">${db.stories.filter(x=>x.project===currentProjectId&&x.folderId===f.id).length}개 · 링크 ${(f.linkedIds||[]).length}개</div></div><div class="groupManagerActions"><button onclick="openGroupLinksModal('stories','${f.id}')">수정</button><button class="danger" onclick="deleteStoryFolder('${f.id}')">삭제</button></div></div>`).join(''):'<div class="empty">아직 폴더가 없습니다.</div>'}</div><div class="right"><button onclick="closeModal()">닫기</button></div></div>`)};

    deleteManagedGroup=function(kind,id){
      const store=groupStoreName(kind),g=(db[store]||[]).find(x=>x.id===id);
      if(!g)return;
      if(!confirm(`'${g.name}' 그룹을 삭제할까요? 그룹 안의 항목은 삭제되지 않고 미분류로 이동합니다.`))return;
      for(const x of(db[groupItemKind(kind)]||[])) if(x.project===currentProjectId&&x.group===g.name) x.group='';
      db[store]=db[store].filter(x=>x.id!==id);
      persist();
      openManagedGroupManager(kind);
      if(kind==='characters')renderCharacters(); else renderSettings();
    };
    deleteStoryFolder=function(id){
      let f=db.storyFolders.find(x=>x.id===id);
      if(!f)return;
      if(!confirm(`'${f.name}' 폴더를 삭제할까요? 안의 문서는 삭제되지 않고 '폴더 없음'으로 이동합니다.`))return;
      for(let s of db.stories)if(s.folderId===id)s.folderId='';
      db.storyFolders=db.storyFolders.filter(x=>x.id!==id);
      persist();
      openStoryFolderManager();
      renderStories();
      refreshStoryFolderFilter();
    };

    renderSettings=function(){
      const a=listData('settings',['title','type','tags','body','status','group']);
      const managed=getManagedGroupsWithMeta('settings');
      const map=new Map();
      for(const g of managed) map.set(g.name,{title:g.name,linkedIds:g.linkedIds||[],externalLinks:g.externalLinks||[],items:[]});
      for(const x of a){ const n=groupName(x); if(!map.has(n)) map.set(n,{title:n,linkedIds:[],externalLinks:[],items:[]}); map.get(n).items.push(x); }
      const order=[...map.entries()].sort((a,b)=>{
        const ap=a[0]==='미분류'?1:0, bp=b[0]==='미분류'?1:0;
        if(ap!==bp) return ap-bp;
        return a[0].localeCompare(b[0],'ko');
      });
      settingsList.innerHTML=order.length?order.map(([name,data])=>{
        const body=data.items.map(x=>`<div class="item ${x.favorite?'favorite':''}" onclick="viewDoc('settings','${x.id}')">${itemTop(x.title,creativeStatusValue(x.status),`${esc(x.type)} · ${fmt(x.updated)}`,'settings',x)}<div class="itemBody"><div class="chips"><span class="pill">그룹 · ${esc(groupName(x))}</span></div>${tags(x.tags)}<div class="chips">${linkedChips(x.linkedIds)}</div>${isAdvancedProject()&&(x.musicTracks||[]).length?`<div class="meta">🎵 음악 ${(x.musicTracks||[]).length}곡</div>`:''}<div class="snippet">${esc(x.body||'내용 없음')}</div></div></div>`).join('');
        return groupPanelHtml('settings',name,esc(data.title),`${data.items.length}개`,body,data.linkedIds||[],'',data.externalLinks||[]);
      }).join(''):'<div class="empty">등록된 설정 문서가 없습니다.</div>';
    };

    renderCharacters=async function(){
      const a=listData('characters',['name','alias','role','tags','body','status','group']);
      const managed=getManagedGroupsWithMeta('characters');
      const map=new Map();
      for(const g of managed) map.set(g.name,{title:g.name,linkedIds:g.linkedIds||[],externalLinks:g.externalLinks||[],items:[]});
      for(const x of a){ const n=groupName(x); if(!map.has(n)) map.set(n,{title:n,linkedIds:[],externalLinks:[],items:[]}); map.get(n).items.push(x); }
      const order=[...map.entries()].sort((a,b)=>{
        const ap=a[0]==='미분류'?1:0, bp=b[0]==='미분류'?1:0;
        if(ap!==bp) return ap-bp;
        return a[0].localeCompare(b[0],'ko');
      });
      const out=[];
      for(const [name,data] of order){
        const rows=[];
        for(const c of data.items){
          let portrait=c.portraitId?await getFile(c.portraitId):'',race=getDoc('settings',c.raceId)?.title,region=getDoc('settings',c.regionId)?.title,classification=getDoc('settings',c.classificationId)?.title,rels=(c.relationIds||[]).map(id=>{let r=getDoc('relations',id);return r?`${r.title}${c.relationRanks?.[id]?' · '+c.relationRanks[id]:''}`:''}).filter(Boolean);
          rows.push(`<div class="item ${c.favorite?'favorite':''}" onclick="viewDoc('characters','${c.id}')"><div class="characterCardTop ${portrait?'':'characterCardNoImage'}">${portrait?`<img class="characterPortraitBig" src="${portrait}">`:''}<div class="characterSummary"><div class="itemTitleLine"><span class="itemTitle">${esc(c.name)}</span><span class="status">${esc(c.status||'아이디어')}</span></div><div class="meta itemMeta">${esc(c.age||'나이 미정')} · ${esc(c.role||'역할 미정')} · <span class="studioCharacterUpdated">${fmt(c.updated)}</span></div>${c.alias?`<div class="meta" style="margin-top:5px">별칭 · ${esc(c.alias)}</div>`:''}</div><div class="characterFav">${favButton('characters',c)}</div></div><div class="itemBody"><div class="chips"><span class="pill">그룹 · ${esc(groupName(c))}</span>${race?`<span class="pill">종족 · ${esc(race)}</span>`:''}${region?`<span class="pill">지역 · ${esc(region)}</span>`:''}${classification?`<span class="pill">분류 · ${esc(classification)}</span>`:''}${(isAdvancedProject()||currentProjectType()==='fanwork')&&(c.musicTracks||[]).length?`<span class="pill">🎵 캐릭터송 ${(c.musicTracks||[]).length}곡</span>`:''}</div>${tags(c.tags)}${rels.length?`<div class="meta">관계/소속 · ${rels.map(esc).join(' · ')}</div>`:''}<div class="chips">${linkedChips(c.linkedIds)}</div><div class="snippet">${esc(c.body||'설정 없음')}</div></div></div>`);
        }
        out.push(groupPanelHtml('characters',name,esc(data.title),`${data.items.length}명`,rows.join(''),data.linkedIds||[],'',data.externalLinks||[]));
      }
      charactersList.innerHTML=out.length?out.join(''):'<div class="empty">등록된 캐릭터가 없습니다.</div>';
    };

    function storyFolderMeta(id){
      if(!id) return {name:'폴더 없음',linkedIds:[],externalLinks:[],color:'gray'};
      const f=(db.storyFolders||[]).find(x=>x.id===id&&x.project===currentProjectId);
      return {name:f?.name||'폴더 없음',linkedIds:Array.isArray(f?.linkedIds)?f.linkedIds:[],externalLinks:f?.externalLinks||[],color:f?.color||'yellow'};
    }
    renderStories=async function(){
      refreshStoryFolderFilter();
      let a=listData('stories',['title','tags','body','status']),folder=v('storiesFolderFilter');
      if(folder==='__none') a=a.filter(x=>!x.folderId); else if(folder) a=a.filter(x=>x.folderId===folder);
      const map=new Map();
      const allFolders=(db.storyFolders||[]).filter(f=>f.project===currentProjectId);
      if(!folder || folder===''){ for(const f of allFolders) map.set(f.id,{title:f.name,linkedIds:f.linkedIds||[],externalLinks:f.externalLinks||[],items:[],color:f.color||'yellow'}); }
      else if(folder==='__none'){ map.set('__none',{title:'폴더 없음',linkedIds:[],externalLinks:[],items:[],color:'gray'}); }
      else { const meta=storyFolderMeta(folder); map.set(folder,{title:meta.name,linkedIds:meta.linkedIds,externalLinks:meta.externalLinks||[],items:[],color:meta.color}); }
      for(const x of a){
        const key=x.folderId||'__none';
        if(!map.has(key)){ const meta=storyFolderMeta(x.folderId); map.set(key,{title:meta.name,linkedIds:meta.linkedIds||[],externalLinks:meta.externalLinks||[],items:[],color:meta.color||'yellow'}); }
        map.get(key).items.push(x);
      }
      const sortMode=document.getElementById('storiesSort')?.value||'latest';
      const project=(db.projects||[]).find(p=>p.id===currentProjectId);
      const savedOrder=project?.categoryGroupOrder?.stories||[];
      const folderRank=key=>savedOrder.indexOf(key==='__none'?'__none':'g:'+key);
      const folderStamp=(key,data)=>{const f=allFolders.find(x=>x.id===key);return Number(f?.updated||f?.created||Math.max(0,...data.items.map(x=>Number(x.updated||x.created||0))))};
      const order=[...map.entries()].sort((a,b)=>{
        if(sortMode==='manual'){const ai=folderRank(a[0]),bi=folderRank(b[0]);if(ai!==bi)return (ai<0?1e9:ai)-(bi<0?1e9:bi)}
        if(sortMode==='latest'||sortMode==='oldest'){const diff=folderStamp(a[0],a[1])-folderStamp(b[0],b[1]);if(diff)return sortMode==='latest'?-diff:diff}
        return a[1].title.localeCompare(b[1].title,'ko');
      });
      for(const [,data] of order){
        if(sortMode==='manual')data.items.sort((a,b)=>Number(a.displayOrder??1e9)-Number(b.displayOrder??1e9));
        else if(sortMode==='latest'||sortMode==='oldest')data.items.sort((a,b)=>sortMode==='latest'?Number(b.updated||b.created||0)-Number(a.updated||a.created||0):Number(a.updated||a.created||0)-Number(b.updated||b.created||0));
        else if(sortMode==='name')data.items.sort((a,b)=>String(a.title||'').localeCompare(String(b.title||''),'ko'));
      }
      const panels=[];
      for(const [key,data] of order){
        const rows=[];
        for(const x of data.items){
          let thumbs=[];
          for(let iid of (x.imageIds||[]).slice(0,4)){let d=await getFile(iid);if(d)thumbs.push(`<img class="storyThumb" src="${d}">`)}
          const folderName=storyFolderName(x.folderId);
          rows.push(`<div class="item ${x.favorite?'favorite':''}" onclick="viewDoc('stories','${x.id}')">${itemTop(x.title,creativeStatusValue(x.status),`${folderName?esc(folderName)+' · ':''}${fmt(x.updated)} · ${(x.body||'').length.toLocaleString()}자`,'stories',x)}<div class="itemBody">${folderName?`<div class="chips"><span class="pill storyFolderPill">${folderColorIcon(x.folderId)}${esc(folderName)}</span></div>`:''}${tags(x.tags)}<div class="chips">${linkedChips(x.linkedIds)}</div><div class="snippet">${esc(x.body||'내용 없음')}</div>${thumbs.length?`<div class="thumbRow">${thumbs.join('')}</div>`:''}</div></div>`);
        }
        const title=`<span class="storyFolderHead">${key!=='__none'?folderColorIcon(key):'<span class="folderColorIcon" style="--folder:#8d8b91"></span>'}<span class="groupPanelNameText">${esc(data.title)}</span></span>`;
        const readAction=key!=='__none'&&data.items.length?`<button type="button" class="fix19StoryReadButton" onclick="event.preventDefault();event.stopPropagation();fix19ReadStoryFolder('${key}')">읽기모드</button>`:'';
        let panelHtml=groupPanelHtml('stories',key,title,`${data.items.length}개 문서`,rows.join(''),data.linkedIds||[],'storyFolderPanel',data.externalLinks||[]);
        // 읽기모드는 폴더 헤더의 문서 수 옆에 배치한다. 기존 열기/접기 동작은 유지.
        if(readAction)panelHtml=panelHtml.replace(`<div class="groupPanelCount">${data.items.length}개 문서</div>`,`<div class="storyFolderHeaderActions"><span class="groupPanelCount">${data.items.length}개 문서</span>${readAction}</div>`);
        panels.push(panelHtml);
      }
      storiesList.innerHTML=panels.length?panels.join(''):'<div class="empty">저장된 썰이 없습니다.</div>';
      setTimeout(()=>animateStagger(storiesList),20);
    };

    const style=document.createElement('style');
    style.textContent=`
      .groupManagerList{display:grid;gap:12px;max-height:min(58vh,560px);overflow:auto;padding-right:2px}
      .groupManagerRow{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 16px;border:1px solid var(--line);border-radius:16px;background:var(--card)}
      .groupManagerInfo{min-width:0;display:grid;gap:4px}
      .groupManagerName{font-weight:800;font-size:15px;display:flex;align-items:center;gap:8px;min-width:0}
      .groupManagerFolderName span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .groupManagerMeta{font-size:12px;color:var(--muted)}
      .groupManagerActions{display:flex;gap:8px;flex-wrap:wrap}
      .groupPanel{border:1px solid var(--line);border-radius:18px;background:var(--card);overflow:hidden;margin-bottom:12px;box-shadow:var(--shadow)}
      .groupPanelHead{padding:16px 16px 10px}
      .groupPanelTitleRow{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
      .groupPanelTitle{font-size:17px;font-weight:800;line-height:1.35;min-width:0;word-break:break-word}
      .groupPanelCount{font-size:12px;color:var(--muted);white-space:nowrap;padding-top:2px}
      .groupPanelToggle{width:100%;border-radius:0;border-left:0;border-right:0;border-bottom:0;border-top:1px solid var(--line);background:color-mix(in srgb,var(--theme) 5%,var(--card));padding:12px 14px;font-size:14px}
      .groupPanel.open .groupPanelToggle{background:color-mix(in srgb,var(--theme) 8%,var(--card));color:var(--theme)}
      .groupPanelBody{padding:12px 14px 14px;border-top:1px solid var(--line);background:color-mix(in srgb,var(--theme) 2%,var(--card))}
      .groupPanelLinks{margin-bottom:10px}
      .groupPanelItemsScroll{display:grid;gap:10px;max-height:390px;overflow:auto;padding-right:2px}
      .groupPanelEmpty{border:1px dashed var(--line);border-radius:14px;padding:18px 14px;text-align:center;color:var(--muted);background:rgba(255,255,255,.4)}
      .storyFolderHead{display:inline-flex;align-items:center;gap:8px}
      @media (max-width:680px){
        .groupManagerRow{align-items:flex-start;flex-direction:column}
        .groupManagerActions{width:100%}
        .groupManagerActions button{flex:1}
        .groupPanelHead{padding:14px 14px 10px}
        .groupPanelTitle{font-size:16px}
        .groupPanelItemsScroll{max-height:360px}
      }
    `;
    document.head.appendChild(style);
  })();


  // fix25: 즐겨찾기는 카테고리 목록의 정렬에 영향을 주지 않고, 프로젝트 첫 화면 '최근'의 즐겨찾기 영역에서만 우선 노출합니다.
  updateTrashScopeUi();
  setTimeout(()=>{try{window.renderProjects?.()}catch(_){ }},0);
})();
