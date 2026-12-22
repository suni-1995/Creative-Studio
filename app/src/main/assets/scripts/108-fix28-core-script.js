
(function(){
  if(!Array.isArray(db.serialFolders))db.serialFolders=[];

  // 1) 잠금 번호 확인창: Android WebView에서도 입력 마스킹이 보이도록 보강
  const pinMo=new MutationObserver(()=>{const el=document.getElementById('projectPinGateInput');if(el){el.style.webkitTextSecurity='disc';el.setAttribute('aria-label','4자리 잠금 번호')}});
  pinMo.observe(document.getElementById('modal')||document.body,{childList:true,subtree:true});

  // 2) 가계부 내역도 공통 길게 누르기 선택모드에 편입 + 체크 위치 확보
  function decorateLedgerBulk(){
    if(currentProjectType()!=='ledger')return;
    document.querySelectorAll('#projectRecent .ledgerEntry').forEach(el=>{
      const raw=String(el.getAttribute('onclick')||'');const id=raw.match(/editLedgerEntry\('([^']+)'\)/)?.[1];
      if(id){el.dataset.bulkKind='ledgerEntries';el.dataset.bulkId=id;el.classList.add('bulkSelectable')}
    });
    try{decorateBulkSelectable(document.getElementById('projectRecent'))}catch(_){ }
  }
  const baseRenderLedgerDay=window.renderLedgerDay; if(typeof baseRenderLedgerDay==='function')window.renderLedgerDay=function(){const r=baseRenderLedgerDay.apply(this,arguments);setTimeout(decorateLedgerBulk,0);return r};
  const baseRenderLedgerCalendar=window.renderLedgerCalendar; if(typeof baseRenderLedgerCalendar==='function')window.renderLedgerCalendar=function(){const r=baseRenderLedgerCalendar.apply(this,arguments);setTimeout(decorateLedgerBulk,0);return r};
  const oldBulkLabel=window.bulkLabel; if(typeof oldBulkLabel==='function')window.bulkLabel=function(k){return k==='ledgerEntries'?'가계부 내역':oldBulkLabel(k)};
  const oldKindLabel=window.kindLabel; if(typeof oldKindLabel==='function')window.kindLabel=function(k){return k==='ledgerEntries'?'가계부 내역':oldKindLabel(k)};

  // 3) 이미지 카테고리가 없는 전용 프로젝트도 기존 coverImageId 구조를 그대로 사용해 기기에서 대문 이미지를 직접 선택.
  let pendingSpecialCover=null;
  function installSpecialCoverUpload(p){
    const picker=document.querySelector('#modalCard .projectCoverPicker');if(!picker)return;
    const type=()=>((p?.id?(db.projects||[]).find(x=>x.id===p.id)?.projectType:null)||p?.projectType||document.getElementById('ptype')?.value||'');
    let box=document.getElementById('fix28SpecialCoverUpload');
    if(!box){box=document.createElement('div');box.id='fix28SpecialCoverUpload';box.className='stack';box.innerHTML=`<div class="meta">대문 이미지 직접 넣기</div><label class="btn" style="text-align:center">이미지 선택<input id="fix28SpecialCoverFile" type="file" accept="image/*" hidden></label><div class="meta">기기에서 대문 이미지를 바로 선택할 수 있습니다.</div>`;picker.appendChild(box);const pv=document.getElementById('projectCoverPreview');if(pv){pv.classList.add('fix28MediaPreview');if(pv.querySelector('img')&&!pv.querySelector('.fix28MediaRemove'))pv.insertAdjacentHTML('beforeend','<button type="button" class="fix28MediaRemove" aria-label="대문 이미지 제거" onclick="fix28ClearSpecialCover()">×</button>')}document.getElementById('fix28SpecialCoverFile').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;const data=await fileToData(f);pendingSpecialCover={id:'project_cover_'+uid(),data,clear:false};const pv=document.getElementById('projectCoverPreview');if(pv){pv.classList.add('fix28MediaPreview');pv.innerHTML=`<img src="${data}" alt=""><button type="button" class="fix28MediaRemove" aria-label="대문 이미지 제거" onclick="fix28ClearSpecialCover()">×</button>`}}}
    const decoratePreview=()=>{const pv=document.getElementById('projectCoverPreview');if(!pv)return;pv.classList.add('fix28MediaPreview');if(pv.querySelector('img')&&!pv.querySelector('.fix28MediaRemove'))pv.insertAdjacentHTML('beforeend','<button type="button" class="fix28MediaRemove" aria-label="대문 이미지 제거" onclick="fix28ClearSpecialCover()">×</button>')};
    const refresh=()=>{const show=true;box.classList.toggle('hidden',!show);if(show){const sel=document.getElementById('pcover'),coverId=p?.coverImageId||'';if(coverId&&sel&&![...sel.options].some(o=>o.value===coverId)){const o=document.createElement('option');o.value=coverId;o.textContent='현재 대문 이미지';sel.appendChild(o);sel.value=coverId;try{previewProjectCover(coverId)}catch(_){ }}setTimeout(decoratePreview,50)}};document.getElementById('ptype')?.addEventListener('change',refresh);document.getElementById('pcover')?.addEventListener('change',()=>setTimeout(decoratePreview,50));refresh();setTimeout(decoratePreview,90);
  }
  const newProjectBase=window.newProject;
  window.newProject=async function(p){
    pendingSpecialCover=null;let obj=p;if(typeof obj==='string'){try{obj=decodeObj(obj)}catch(_){obj={}}}
    const r=await newProjectBase.apply(this,arguments);setTimeout(()=>installSpecialCoverUpload(obj||{}),0);return r;
  };
  window.fix28ClearSpecialCover=function(){pendingSpecialCover={clear:true,id:'',data:''};const sel=document.getElementById('pcover');if(sel)sel.value='';const fi=document.getElementById('fix28SpecialCoverFile');if(fi)fi.value='';const pv=document.getElementById('projectCoverPreview');if(pv){pv.classList.add('fix28MediaPreview');pv.innerHTML='<span class="meta">대문 이미지가 선택되지 않았습니다.</span>'}};
  const saveProjectBase28=window.saveProject;
  window.saveProject=async function(id){
    if(pendingSpecialCover){
      const sel=document.getElementById('pcover');
      if(pendingSpecialCover.clear){if(sel)sel.value=''}
      else{await putFile(pendingSpecialCover.id,pendingSpecialCover.data);if(sel){let o=[...sel.options].find(x=>x.value===pendingSpecialCover.id);if(!o){o=document.createElement('option');o.value=pendingSpecialCover.id;o.textContent='직접 선택한 대문 이미지';sel.appendChild(o)}sel.value=pendingSpecialCover.id}}
    }
    const r=await saveProjectBase28.apply(this,arguments);pendingSpecialCover=null;return r;
  };

  // 4) 연재본 폴더/정렬
  function serialFolders(){return (db.serialFolders||[]).filter(f=>f.project===currentProjectId).sort((a,b)=>(a.order??999999)-(b.order??999999)||(a.created||0)-(b.created||0))}
  function serialFoldersForDisplay(mode=serialSortMode()){const arr=serialFolders().slice();if(mode==='oldest')return arr.sort((a,b)=>Number(a.updated||a.created||0)-Number(b.updated||b.created||0)||String(a.name||'').localeCompare(String(b.name||''),'ko'));if(mode==='latest')return arr.sort((a,b)=>Number(b.updated||b.created||0)-Number(a.updated||a.created||0)||String(a.name||'').localeCompare(String(b.name||''),'ko'));return arr}
  function folderName(id){return (db.serialFolders||[]).find(f=>f.id===id)?.name||''}
  function folderColor(f){const c=String(f?.color||'');return /^#[0-9a-f]{6}$/i.test(c)?c:(currentTheme()||'#7b61a8')}
  function serialSortMode(){return localStorage.getItem('fix28SerialSort:'+currentProjectId)||'manual'}
  window.fix28SetSerialSort=function(v){localStorage.setItem('fix28SerialSort:'+currentProjectId,v||'manual');renderSerials()};
  function sortSerials(arr,mode=serialSortMode()){
    arr=[...arr];
    if(mode==='oldest')return arr.sort((a,b)=>(a.created||a.updated||0)-(b.created||b.updated||0));
    if(mode==='latest')return arr.sort((a,b)=>(b.created||b.updated||0)-(a.created||a.updated||0));
    return arr.sort((a,b)=>(a.manualOrder??999999)-(b.manualOrder??999999)||(a.created||a.updated||0)-(b.created||b.updated||0));
  }
  function serialCard(x){return `<div class="item bulkSelectable ${x.favorite?'favorite':''}" data-bulk-kind="serials" data-bulk-id="${x.id}" onclick="viewSerial('${x.id}')">${itemTop(x.title,x.status||'초안',`${x.episode?esc(x.episode)+' · ':''}${fmt(x.updated)} · ${(x.body||'').length.toLocaleString()}자`,'serials',x)}<div class="itemBody"><div class="serialCardMeta">${x.episode?`<span class="pill serialEpisode">${esc(x.episode)}</span>`:''}${tags(x.tags)}</div><div class="snippet">${esc(x.body||'내용 없음')}</div></div></div>`}
  // v2.4.6: 연재본 파일 카드도 장문 폴더와 같은 접기/펼치기 · 내부 직접 정렬 구조를 사용한다.
  const serialOpenFolders=new Set();
  let serialInnerSortFid='';
  function serialFolderItems(fid){
    const items=(db.serials||[]).filter(x=>x.project===currentProjectId&&x.folderId===fid);
    let max=-1;
    for(const x of (db.serials||[])){const n=Number(x.manualOrder);if(Number.isFinite(n))max=Math.max(max,n)}
    let changed=false;
    for(const x of items){if(!(x.manualOrder!==null&&x.manualOrder!==undefined&&x.manualOrder!==''&&Number.isFinite(Number(x.manualOrder)))){x.manualOrder=++max;changed=true}}
    if(changed){try{persist()}catch(_){}}
    return items.slice().sort((a,b)=>Number(a.manualOrder)-Number(b.manualOrder)||(a.created||0)-(b.created||0));
  }
  function serialFolderBadgeType(items){
    const types=[...new Set((items||[]).map(x=>{const t=String(x.writingType||'').trim();return t==='잡썰'?'기타':(t||'본편')}))];
    return types.length===1?types[0]:'';
  }
  function serialInnerSortRows(fid){
    const arr=serialFolderItems(fid);
    return `<div class="fix26StoryInnerSortList">${arr.length?arr.map((x,i)=>`<div class="fix26StoryInnerSortRow"><div class="fix26StoryInnerSortInfo"><b>${esc(x.title||'제목 없음')}</b><span class="meta">${x.episode?esc(x.episode)+' · ':''}${i+1} / ${arr.length}</span></div><div class="fix26StoryInnerSortBtns"><button type="button" ${i===0?'disabled':''} onclick="fix28MoveSerialInFolder('${encodeURIComponent(fid)}','${x.id}',-1)">↑</button><button type="button" ${i===arr.length-1?'disabled':''} onclick="fix28MoveSerialInFolder('${encodeURIComponent(fid)}','${x.id}',1)">↓</button></div></div>`).join(''):'<div class="groupPanelEmpty">정렬할 연재분이 없습니다.</div>'}</div>`;
  }
  window.fix28ToggleSerialFolderOpen=function(fid){
    if(!fid)return;
    if(serialOpenFolders.has(fid)){serialOpenFolders.delete(fid);if(serialInnerSortFid===fid)serialInnerSortFid='';}
    else serialOpenFolders.add(fid);
    try{window.renderSerials()}catch(_){ }
  };
  window.fix28ToggleSerialInnerSort=function(fid){
    if(!fid)return;
    serialOpenFolders.add(fid);
    serialInnerSortFid=serialInnerSortFid===fid?'':fid;
    try{window.renderSerials()}catch(_){ }
  };
  window.fix28MoveSerialInFolder=function(fidEnc,id,dir){
    let fid='';try{fid=decodeURIComponent(String(fidEnc==null?'':fidEnc))}catch(_){fid=String(fidEnc==null?'':fidEnc)}
    const arr=serialFolderItems(fid);const i=arr.findIndex(x=>x.id===id),j=i+Number(dir);
    if(i<0||j<0||j>=arr.length)return;
    [arr[i],arr[j]]=[arr[j],arr[i]];
    arr.forEach((x,n)=>{x.manualOrder=n});
    try{persist()}catch(_){ }
    const getScroller=()=>[...document.querySelectorAll('#serialsList .serialFolderPanel')].find(p=>p.getAttribute('data-serial-folder')===fid)?.querySelector('.groupPanelItemsScroll');
    const top=getScroller()?getScroller().scrollTop:0;
    try{window.renderSerials()}catch(_){ }
    const next=getScroller();if(next)next.scrollTop=top;
  };
  function ensureSerialBar(){
    const sec=document.getElementById('projectSerials');if(!sec)return;
    let bar=document.getElementById('fix28SerialBar');if(bar)return;
    const list=document.getElementById('serialsList');if(!list)return;
    bar=document.createElement('div');bar.id='fix28SerialBar';bar.className='fix28SerialBar';
    bar.innerHTML=`<div class="fix28SerialSortRow"><select id="fix28SerialSort" onchange="fix28SetSerialSort(this.value)"><option value="manual">직접 정렬</option><option value="oldest">오래된순</option><option value="latest">최신순</option></select></div><div class="fix28SerialButtonRow"><button type="button" onclick="fix28OpenSerialOrderManager()">순서 정렬</button><button type="button" onclick="fix28OpenSerialFolderManager()">파일 관리</button></div>`;
    list.before(bar);const s=document.getElementById('fix28SerialSort');s.value=serialSortMode();try{syncAppSelect(s)}catch(_){ }
  }
  const baseNewSerial=window.newSerial;
  window.newSerial=async function(x){
    let obj=x;if(typeof obj==='string'){try{obj=decodeObj(obj)}catch(_){obj={}}}
    const r=await baseNewSerial.apply(this,arguments);
    setTimeout(()=>{
      const anchor=document.getElementById('serialTags');if(!anchor||document.getElementById('fix28SerialFolder'))return;
      const wrap=document.createElement('div');wrap.className='stack';wrap.innerHTML=`<div class="meta">파일</div><select id="fix28SerialFolder"><option value="">미분류</option>${serialFolders().map(f=>`<option value="${f.id}" ${obj?.folderId===f.id?'selected':''}>${esc(f.name)}</option>`).join('')}</select>`;anchor.insertAdjacentElement('afterend',wrap);try{syncAppSelect(document.getElementById('fix28SerialFolder'))}catch(_){ }
    },0);return r;
  };
  const baseSaveSerial=window.saveSerial;
  window.saveSerial=async function(id){
    const old=getDoc('serials',id);const folder=document.getElementById('fix28SerialFolder')?.value||'';const isNew=!old;
    const r=await baseSaveSerial.apply(this,arguments);const d=getDoc('serials',id);if(d){d.folderId=folder;if(!d.created)d.created=old?.created||Date.now();if(isNew||d.manualOrder==null){const sib=(db.serials||[]).filter(x=>x.project===d.project&&x.folderId===folder&&x.id!==id);d.manualOrder=sib.length?Math.max(...sib.map(x=>Number(x.manualOrder)||0))+1:0}persist();try{renderSerials()}catch(_){ }}return r;
  };
  window.renderSerials=function(){
    ensureSerialBar();const list=document.getElementById('serialsList');if(!list)return;
    const mode=serialSortMode(),q=v('serialsSearch').toLowerCase(),tg=v('serialsTag');
    const all=(db.serials||[]).filter(x=>x.project===currentProjectId);
    const tagSet=[...new Set(all.flatMap(x=>String(x.tags||'').split(',').map(t=>t.trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b,'ko'));
    const tagSel=document.getElementById('serialsTag');if(tagSel){const keep=tagSel.value;tagSel.innerHTML='<option value="">모든 태그</option>'+tagSet.map(t=>`<option value="${esc(t)}">#${esc(t)}</option>`).join('');if(tagSet.includes(keep))tagSel.value=keep}
    const arr=all.filter(x=>['title','episode','tags','body','status'].map(f=>x[f]||'').join(' ').toLowerCase().includes(q)&&(!tg||String(x.tags||'').split(',').map(t=>t.trim()).includes(tg)));
    const count=document.getElementById('serialsCount');if(count)count.textContent=`이 프로젝트에 ${all.length}개`;toggleMore('serialsMore',0,999999);
    const folders=serialFoldersForDisplay(mode);let html='';
    for(const f of folders){
      const allItems=serialFolderItems(f.id),itemSet=new Set(arr),items=allItems.filter(x=>itemSet.has(x));
      const fc=folderColor(f),open=serialOpenFolders.has(f.id),sorting=serialInnerSortFid===f.id,badge=serialFolderBadgeType(allItems);
      const bodyInner=sorting?serialInnerSortRows(f.id):(items.length?items.map(serialCard).join(''):'<div class="groupPanelEmpty">이 파일에 연재분이 없습니다.</div>');
      html+=`<div class="groupPanel storyFolderPanel serialFolderPanel${open?' open':''}" data-serial-folder="${esc(f.id)}"><div class="groupPanelHead"><div class="groupPanelTitleRow"><div class="groupPanelTitle"><span class="storyFolderHead"><span class="folderColorIcon" style="--folder:${fc}"></span><span class="groupPanelNameText">${esc(f.name)}</span></span>${badge?`<span class="writingTypeBadge fix26FolderPanelType">${esc(badge)}</span>`:''}</div><div class="groupPanelMeta"><div class="storyFolderHeaderActions"><span class="groupPanelCount fix28SerialFolderCount">${items.length}화</span><button type="button" class="fix19StoryReadButton serialFolderReadButton" onclick="event.preventDefault();event.stopPropagation();fix28ReadSerialFolder('${f.id}')">읽기모드</button></div></div></div></div><button type="button" class="groupPanelToggle" onclick="event.stopPropagation();fix28ToggleSerialFolderOpen('${f.id}')">${open?'▲ 접기':'▼ 열기'}</button><div class="groupPanelBody"><div class="fix26StoryInnerSortBar serialInnerSortBar"><button type="button" class="${sorting?'primary':''}" onclick="event.stopPropagation();fix28ToggleSerialInnerSort('${f.id}')">${sorting?'정렬 완료':'직접 정렬'}</button></div><div class="groupPanelItemsScroll">${bodyInner}</div></div></div>`;
    }
    const loose=sortSerials(arr.filter(x=>!x.folderId),'manual');if(loose.length)html+=`<div class="fix28SerialUnfiled"><div class="toolbar"><h3>미분류</h3></div>${loose.map(serialCard).join('')}</div>`;
    list.innerHTML=html||'<div class="empty">작성 중인 연재본이 없습니다.</div>';setTimeout(()=>{try{decorateBulkSelectable(list)}catch(_){ }},0);
  };
  function fix28SerialFolderManagerHtml(){
    const fs=serialFolders();
    return `<div class="stack"><h2>연재본 파일 관리</h2><div class="fix28FolderManagerFields"><input id="fix28NewSerialFolderColor" type="color" value="${esc(currentTheme()||'#7b61a8')}" aria-label="새 파일 아이콘 색상"><input id="fix28NewSerialFolder" placeholder="예: 시즌 1"></div><button type="button" class="primary" onclick="fix28AddSerialFolder()">+ 파일 추가</button><div id="fix28SerialFolderManagerList" class="fix28SortList">${fs.length?fs.map((f,i)=>`<div class="fix28FolderManageItem"><div class="fix28FolderManageTop"><div class="fix28FolderManageInfo"><span class="fix28FolderIcon" style="--folderColor:${folderColor(f)}"></span><div class="fix28FolderManageNameWrap"><span class="fix28FolderManageName">${esc(f.name)}</span><span class="fix28FolderManageCount">${(db.serials||[]).filter(x=>x.project===currentProjectId&&x.folderId===f.id).length}화</span></div></div><button type="button" ${i===0?'disabled':''} onclick="fix28MoveSerialFolder('${f.id}',-1)">↑</button><button type="button" ${i===fs.length-1?'disabled':''} onclick="fix28MoveSerialFolder('${f.id}',1)">↓</button></div><div class="fix28FolderManageEdit"><input id="fix28FolderColor_${f.id}" type="color" value="${folderColor(f)}" aria-label="파일 아이콘 색상"><input id="fix28FolderName_${f.id}" value="${esc(f.name)}" placeholder="파일 이름"></div><div class="fix28FolderManageActions"><button type="button" class="danger" onclick="fix28DeleteSerialFolder('${f.id}')">삭제</button><button type="button" onclick="fix28SaveSerialFolder('${f.id}')">저장</button></div></div>`).join(''):'<div class="empty">아직 파일이 없습니다.</div>'}</div><div class="right"><button type="button" onclick="closeModal();renderSerials()">닫기</button></div></div>`;
  }
  window.fix28OpenSerialFolderManager=function(){openModal(fix28SerialFolderManagerHtml())};
  window.fix28RefreshSerialFolderManager=function(){const card=document.getElementById('modalCard');if(card)card.innerHTML=fix28SerialFolderManagerHtml();else fix28OpenSerialFolderManager()};



  window.fix28AddSerialFolder=function(){
    const input=document.getElementById('fix28NewSerialFolder'),name=String(input?.value||'').trim();if(!name)return alert('파일 이름을 입력해 주세요.');
    if(!Array.isArray(db.serialFolders))db.serialFolders=[];const pid=currentProjectId;if(!pid)return alert('프로젝트 정보를 찾을 수 없습니다.');
    const color=String(document.getElementById('fix28NewSerialFolderColor')?.value||currentTheme()||'#7b61a8');
    const fs=(db.serialFolders||[]).filter(f=>f.project===pid);db.serialFolders.push({id:uid(),name,color,project:pid,order:fs.length,created:Date.now()});persist();fix28RefreshSerialFolderManager();
  };
  window.fix28SaveSerialFolder=function(id){
    const f=(db.serialFolders||[]).find(x=>x.id===id&&x.project===currentProjectId);if(!f)return;
    const name=String(document.getElementById('fix28FolderName_'+id)?.value||'').trim();if(!name)return alert('파일 이름을 입력해 주세요.');
    const color=String(document.getElementById('fix28FolderColor_'+id)?.value||folderColor(f));
    f.name=name;f.color=/^#[0-9a-f]{6}$/i.test(color)?color:folderColor(f);f.updated=Date.now();persist();fix28RefreshSerialFolderManager();
  };
  window.fix28MoveSerialFolder=function(id,dir){const fs=serialFolders(),i=fs.findIndex(x=>x.id===id),j=i+dir;if(i<0||j<0||j>=fs.length)return;fs.forEach((f,n)=>f.order=n);[fs[i].order,fs[j].order]=[fs[j].order,fs[i].order];persist();fix28RefreshSerialFolderManager()};
  window.fix28DeleteSerialFolder=function(id){const f=(db.serialFolders||[]).find(x=>x.id===id);if(!f||!confirm(`'${f.name}' 파일을 삭제할까요? 안의 연재분은 미분류로 이동합니다.`))return;for(const x of(db.serials||[]))if(x.folderId===id)x.folderId='';db.serialFolders=db.serialFolders.filter(x=>x.id!==id);persist();fix28RefreshSerialFolderManager()};
  window.fix28OpenSerialOrderManager=function(){
    const fs=serialFolders();const options=[`<option value="">미분류</option>`,...fs.map(f=>`<option value="${f.id}">${esc(f.name)}</option>`)].join('');openModal(`<div class="stack"><h2>연재분 직접 정렬</h2><select id="fix28OrderFolder" onchange="fix28RenderSerialOrderRows()">${options}</select><div id="fix28OrderRows"></div><div class="right"><button onclick="closeModal();renderSerials()">닫기</button></div></div>`);try{syncAppSelect(document.getElementById('fix28OrderFolder'))}catch(_){ }fix28RenderSerialOrderRows()};
  window.fix28RenderSerialOrderRows=function(){const fid=document.getElementById('fix28OrderFolder')?.value||'';const arr=sortSerials((db.serials||[]).filter(x=>x.project===currentProjectId&&(x.folderId||'')===fid),'manual');const host=document.getElementById('fix28OrderRows');if(!host)return;host.innerHTML=`<div class="fix28SortList">${arr.length?arr.map((x,i)=>`<div class="fix28SortRow"><div><b>${esc(x.title||'제목 없음')}</b><div class="meta">${esc(x.episode||'회차 미지정')}</div></div><div class="fix28SortBtns"><button ${i===0?'disabled':''} onclick="fix28MoveSerialItem('${x.id}',-1)">↑</button><button ${i===arr.length-1?'disabled':''} onclick="fix28MoveSerialItem('${x.id}',1)">↓</button></div></div>`).join(''):'<div class="empty">연재분이 없습니다.</div>'}</div>`};
  window.fix28MoveSerialItem=function(id,dir){const x=getDoc('serials',id);if(!x)return;const arr=sortSerials((db.serials||[]).filter(z=>z.project===x.project&&(z.folderId||'')===(x.folderId||'')),'manual');arr.forEach((z,i)=>z.manualOrder=i);const i=arr.findIndex(z=>z.id===id),j=i+dir;if(i<0||j<0||j>=arr.length)return;[arr[i].manualOrder,arr[j].manualOrder]=[arr[j].manualOrder,arr[i].manualOrder];persist();fix28RenderSerialOrderRows()};
  function folderSequence(fid){return sortSerials((db.serials||[]).filter(x=>x.project===currentProjectId&&x.folderId===fid),'manual')}
  window.fix28ReadSerialFolder=function(fid,startId=''){const arr=folderSequence(fid);if(!arr.length)return alert('이 파일에 연재분이 없습니다.');const idx=Math.max(0,startId?arr.findIndex(x=>x.id===startId):0);fix28OpenSerialFolderReader(fid,arr[idx]?.id||arr[0].id)};
  window.fix28OpenSerialFolderReader=async function(fid,id){
    const arr=folderSequence(fid),idx=arr.findIndex(x=>x.id===id),x=arr[idx];if(!x)return;
    await openLongReader('serials',id);
    const installNav=(tries=0)=>{const card=document.getElementById('modalCard'),foot=card?.querySelector('.fix26P2Footer');if(!card||!foot){if(tries<6)setTimeout(()=>installNav(tries+1),50);return}card.querySelector('#fix28FolderReaderNav')?.remove();const nav=document.createElement('div');nav.id='fix28FolderReaderNav';nav.className='fix28SerialNav';nav.innerHTML=`<button type="button" ${idx<=0?'disabled':''} onclick="fix28OpenSerialFolderReader('${fid}','${arr[idx-1]?.id||''}')">← 이전화</button><button type="button" class="primary" ${idx>=arr.length-1?'disabled':''} onclick="fix28OpenSerialFolderReader('${fid}','${arr[idx+1]?.id||''}')">다음화 →</button>`;foot.insertAdjacentElement('beforebegin',nav)};installNav();
  };

  // 5) 저장된 문서의 미리보기 코멘트. 작성/편집창에는 코멘트 입력란을 넣지 않는다.
  const COMMENT_KINDS=new Set(['settings','characters','relations','stories','serials','timeline','diaries','pictureDiaries']);
  function ensureComments(x){if(!Array.isArray(x.comments))x.comments=[];return x.comments}
  function commentHtml(kind,id,editable){const x=getDoc(kind,id);if(!x)return '';const rows=ensureComments(x);return `<section class="fix28CommentSection" data-fix28-comments="${kind}:${id}"><div><b>코멘트</b><div class="meta">${rows.length}개</div></div><div class="fix28CommentList">${rows.length?rows.map(c=>`<div class="fix28Comment${editable?' isEditable':''}">${editable?`<button class="fix28CommentDelete danger" type="button" title="코멘트 삭제" aria-label="코멘트 삭제" onclick="fix28DeleteComment('${kind}','${id}','${c.id}')">×</button>`:''}${esc(c.text||'')}<div class="meta">${fmt(c.created)}</div></div>`).join(''):'<div class="meta">아직 코멘트가 없습니다.</div>'}</div>${editable?`<div class="fix28CommentComposer"><textarea id="fix28CommentInput" placeholder="코멘트를 입력해 주세요."></textarea><button class="primary" type="button" onclick="fix28AddComment('${kind}','${id}')">추가</button></div>`:''}</section>`}
  function reopenCommentPreview(kind,id){
    if(kind==='serials')return viewSerial(id);
    if(kind==='diaries')return viewDiaryEntry(id);
    if(kind==='pictureDiaries')return viewPictureDiaryEntry(id);
    if(kind==='timeline'&&currentProjectType()==='diary'&&typeof viewDiaryTimelineEntry==='function')return viewDiaryTimelineEntry(id);
    return viewDoc(kind,id);
  }
  window.fix28AddComment=function(kind,id){const x=getDoc(kind,id),ta=document.getElementById('fix28CommentInput'),text=String(ta?.value||'').trim();if(!x||!text)return;if(!Array.isArray(x.comments))x.comments=[];x.comments.push({id:uid(),text,created:Date.now()});x.updated=Date.now();persist();reopenCommentPreview(kind,id)};
  window.fix28DeleteComment=function(kind,id,commentId){const x=getDoc(kind,id);if(!x||!Array.isArray(x.comments))return;const c=x.comments.find(v=>v.id===commentId);if(!c)return;if(!confirm('이 코멘트를 삭제할까요?'))return;x.comments=x.comments.filter(v=>v.id!==commentId);x.updated=Date.now();persist();reopenCommentPreview(kind,id)};
  function injectPreviewComments(kind,id){if(!COMMENT_KINDS.has(kind))return;const card=document.getElementById('modalCard');if(!card||card.querySelector('[data-fix28-comments]'))return;const foot=card.querySelector('.detailFooter');if(!foot)return;foot.insertAdjacentHTML('beforebegin',commentHtml(kind,id,true));try{adjustModalPlacement()}catch(_){ }}
  const baseViewDoc=window.viewDoc;window.viewDoc=async function(kind,id){const r=await baseViewDoc.apply(this,arguments);if(COMMENT_KINDS.has(kind))setTimeout(()=>injectPreviewComments(kind,id),0);return r};
  const baseViewSerial=window.viewSerial;window.viewSerial=function(id){const r=baseViewSerial.apply(this,arguments);setTimeout(()=>injectPreviewComments('serials',id),0);return r};
  const baseViewDiaryEntry=window.viewDiaryEntry;if(typeof baseViewDiaryEntry==='function')window.viewDiaryEntry=function(id){const r=baseViewDiaryEntry.apply(this,arguments);setTimeout(()=>injectPreviewComments('diaries',id),0);return r};
  const baseViewPictureDiaryEntry=window.viewPictureDiaryEntry;if(typeof baseViewPictureDiaryEntry==='function')window.viewPictureDiaryEntry=async function(id){const r=await baseViewPictureDiaryEntry.apply(this,arguments);setTimeout(()=>injectPreviewComments('pictureDiaries',id),0);return r};
  const baseViewDiaryTimelineEntry=window.viewDiaryTimelineEntry;if(typeof baseViewDiaryTimelineEntry==='function')window.viewDiaryTimelineEntry=async function(id){const r=await baseViewDiaryTimelineEntry.apply(this,arguments);setTimeout(()=>injectPreviewComments('timeline',id),0);return r};
  const baseReader=window.openLongReader;window.openLongReader=async function(kind,id){const r=await baseReader.apply(this,arguments);if(['stories','serials'].includes(kind))setTimeout(()=>{const card=document.getElementById('modalCard');if(!card||card.querySelector('.fix28ReaderComments'))return;const end=card.querySelector('.fix26P2End'),x=getDoc(kind,id),rows=x?ensureComments(x):[];const h=`<section class="fix28ReaderComments"><h3>코멘트</h3>${rows.length?rows.map(c=>`<div class="fix28Comment">${esc(c.text||'')}<div class="meta">${fmt(c.created)}</div></div>`).join(''):'<div class="meta">아직 코멘트가 없습니다.</div>'}</section>`;(end||card.querySelector('.fix26P2Footer'))?.insertAdjacentHTML('beforebegin',h)},0);return r};

  function pdfCommentsHtml(x){const rows=Array.isArray(x?.comments)?x.comments:[];if(!rows.length)return '';return `<section class="fix28PdfComments"><h4>코멘트</h4>${rows.map(c=>`<div class="fix28PdfComment">${esc(c.text||'').replace(/\n/g,'<br>')}<div class="fix28PdfCommentTime">${esc(fmt(c.created))}</div></div>`).join('')}</section>`}
  const basePdfDocumentHtml28=window.pdfDocumentHtml;window.pdfDocumentHtml=async function(kind,x){const html=await basePdfDocumentHtml28.apply(this,arguments);return html.replace(/<\/article>\s*$/,pdfCommentsHtml(x)+'</article>')};
  const baseProjectEntryHtml28=window.projectEntryHtml;window.projectEntryHtml=async function(kind,x){const html=await baseProjectEntryHtml28.apply(this,arguments);return html+pdfCommentsHtml(x)};
  const basePdfPrintCss28=window.pdfPrintCss;window.pdfPrintCss=function(){return basePdfPrintCss28.apply(this,arguments)+`.fix28PdfComments{margin-top:16px;padding-top:10px;border-top:1px solid #d9d7df;break-inside:auto}.fix28PdfComments h4{font-size:9.5pt;margin:0 0 8px}.fix28PdfComment{font-size:8.7pt;line-height:1.5;padding:7px 9px;margin:0 0 6px;border:1px solid #dedce3;border-radius:6px;background:#f7f6f8;break-inside:avoid}.fix28PdfCommentTime{font-size:7.6pt;color:#777582;margin-top:3px}`};

  // 메모 프로젝트의 '메모' 목록은 탭 시 먼저 미리보기. 빠른 메모는 기존 동작 유지.
  window.viewMemoProjectEntry=function(id){
    const x=(db.quickMemos||[]).find(m=>m.id===id&&m.memoType!=='quick');if(!x)return;
    const links=typeof normalizedExternalLinks==='function'?normalizedExternalLinks(x.externalLinks):[];
    openModal(`<div class="stack"><div class="detailHead"><div><div class="detailTitle">${esc(memoDisplayTitle(x))}</div><div class="detailMeta">${fmt(x.updated||x.created)}</div></div></div>${x.tags?`<div class="chips">${memoTagList(x).map(t=>`<span class="tag">#${esc(t)}</span>`).join('')}</div>`:''}<div class="detailSection"><div class="detailLabel">내용</div><div class="memoPreviewDetailBody">${esc(x.text||'내용 없음')}</div></div>${links.length?`<div class="detailSection"><div class="detailLabel">외부 링크</div><div class="externalLinkChips">${links.map(l=>`<button type="button" class="externalLinkChip" onclick="openExternalUrl('${encodeURIComponent(l.url)}')">${esc(externalLinkName(l))}</button>`).join('')}</div></div>`:''}<div class="detailFooter" style="grid-template-columns:repeat(3,minmax(0,1fr))"><button onclick="closeModal()">닫기</button><button class="danger" onclick="deleteMemoProjectPreview('${id}')">삭제</button><button class="primary" onclick="closeModal();setTimeout(()=>editQuickMemo('${id}'),160)">수정</button></div></div>`);
  };
  window.deleteMemoProjectPreview=function(id){const x=(db.quickMemos||[]).find(m=>m.id===id&&m.memoType!=='quick');if(!x||!confirm('이 메모를 삭제할까요?'))return;db.quickMemos=(db.quickMemos||[]).filter(m=>m.id!==id);persist();closeModal();renderMemoProjectList()};

  // 프로젝트 삭제/복원에도 serialFolders가 함께 가도록 기존 범위에 안전하게 연결
  const baseTrashProject=window.trashProject;window.trashProject=function(pid){const folders=(db.serialFolders||[]).filter(x=>x.project===pid);const r=baseTrashProject.apply(this,arguments);const t=(db.trash||[]).find(x=>x.kind==='project'&&x.data?.project?.id===pid);if(t&&folders.length){t.data.items=t.data.items||{};t.data.items.serialFolders=folders;db.serialFolders=db.serialFolders.filter(x=>x.project!==pid);persist()}return r};

  setTimeout(()=>{if(currentProjectId){ensureSerialBar();try{renderSerials()}catch(_){ }decorateLedgerBulk()}},0);
})();
