
/* ===== MP3 EXP3: 고급 프로젝트 캐릭터송 / 설정 음악 ↔ 공용 네이티브 플레이어 ===== */
const projectMusicPendingCleanup=new Set();
let projectMusicPickerTarget='';
let projectMusicPickerReplace=-1;

function projectMusicArray(kind){return kind==='settings'?(window._editingSettingMusic||(window._editingSettingMusic=[])):(window._editingMusic||(window._editingMusic=[]))}
function setProjectMusicArray(kind,a){if(kind==='settings')window._editingSettingMusic=a;else window._editingMusic=a}
function projectMusicDisplayName(m){return m?.title||m?.name||'음악'}
function projectMusicNativeStatus(m){try{return JSON.parse(Android.getProjectMusicStatus(JSON.stringify(m))||'{}')}catch(_){return {original:false,internal:!!m?.id,usingInternal:false}}}
function projectMusicCanNative(m){return !!(m?.internalMusicId&&window.Android?.playProjectMusic)}
function formatProjectMusicMeta(m){const a=[];if(m?.artist)a.push(m.artist);if(m?.duration)a.push(projectMusicFmtTimeExp3(Number(m.duration)||0));if(m?.size)a.push(`${(Number(m.size)/1024/1024).toFixed(Number(m.size)>10*1024*1024?0:1)}MB`);return a.join(' · ')}
function projectMusicRowHtmlExp3(kind,m,i){
  if(!m?.internalMusicId){return `<div class="projectMusicLinkRow legacyProjectMusic"><div><b>${esc(m?.name||'기존 음악')}</b><div class="meta">기존 방식으로 저장된 음악입니다. 새 연결 방식으로 변경하면 공용 플레이어와 연동됩니다.</div></div><div class="right"><button type="button" onclick="changeProjectMusicExp3('${kind}',${i})">변경</button><button type="button" class="danger" onclick="removeProjectMusicExp3('${kind}',${i})">삭제</button></div></div>`}
  const st=projectMusicNativeStatus(m),missing=!st.original&&st.internal,broken=!st.original&&!st.internal;
  return `<div class="projectMusicLinkRow" data-internal-music-id="${esc(m.internalMusicId)}"><div class="projectMusicInfo"><b>♪ ${esc(projectMusicDisplayName(m))}</b><div class="meta">${esc(formatProjectMusicMeta(m)||'음악')}</div>${missing?'<div class="projectMusicFallbackNote">기기 원본이 없어 앱 보관본을 사용 중입니다.</div>':''}${broken?'<div class="projectMusicErrorNote">기기 원본과 앱 보관본을 모두 찾을 수 없습니다.</div>':''}</div><div class="projectMusicActions"><button type="button" ${broken?'disabled':''} onclick="toggleProjectMusicExp3('${kind}',${i},this)">▶ 재생</button>${st.internal?`<button type="button" onclick="saveProjectMusicToDeviceExp3('${kind}',${i})">기기에 저장</button>`:''}<button type="button" onclick="changeProjectMusicExp3('${kind}',${i})">음악 변경</button><button type="button" class="danger" onclick="removeProjectMusicExp3('${kind}',${i})">삭제</button></div></div>`;
}
function renderProjectMusicEditorExp3(kind){
  if(!isAdvancedProject()&&!(kind==='characters'&&currentProjectType()==='fanwork'))return;
  const card=document.getElementById('modalCard');if(!card)return;
  const marker=kind==='settings'?'설정 음악 / 테마곡':'캐릭터송 / 음악';
  const boxes=[...card.querySelectorAll('.linkedBox')];let box=boxes.find(b=>b.textContent.includes(marker));
  if(!box)return;
  box.classList.add('projectMusicExp3Box');box.dataset.musicKind=kind;
  const arr=projectMusicArray(kind);
  box.innerHTML=`<div class="projectMusicHeader"><div><b>🎵 ${marker}</b><div class="meta">선택한 곡만 앱 내부에 한 번 보관하며, 재생은 공용 음악 서비스를 사용합니다.</div></div><div class="projectMusicAddActions"><button type="button" onclick="openProjectMusicLibraryExp3('${kind}',-1)">음악 라이브러리에서 선택</button><button type="button" onclick="chooseProjectMusicFileExp3('${kind}',-1)">파일 직접 선택</button></div></div><div class="projectMusicRows">${arr.length?arr.map((m,i)=>projectMusicRowHtmlExp3(kind,m,i)).join(''):'<div class="meta">등록된 음악이 없습니다.</div>'}</div>`;
}
function enhanceProjectMusicEditorExp3(kind){renderProjectMusicEditorExp3(kind)}
function ensureProjectMusicPickerOverlay(){
  let ov=document.getElementById('projectMusicPickerOverlay');if(ov)return ov;
  ov=document.createElement('div');ov.id='projectMusicPickerOverlay';ov.className='projectMusicPickerOverlay hidden';ov.innerHTML='<div class="projectMusicPickerCard"><div class="projectMusicPickerHead"><div><b>음악 라이브러리에서 선택</b><div class="meta">선택한 곡 한 개만 앱 내부에 보관됩니다.</div></div><button type="button" onclick="closeProjectMusicLibraryExp3()">닫기</button></div><input id="projectMusicPickerSearch" placeholder="곡 제목 / 아티스트 검색" oninput="filterProjectMusicLibraryExp3()"><div id="projectMusicPickerList" class="projectMusicPickerList"></div></div>';document.body.appendChild(ov);return ov;
}
function projectMusicFmtTimeExp3(ms){ms=Math.max(0,Number(ms)||0);const sec=Math.floor(ms/1000),min=Math.floor(sec/60);return `${min}:${String(sec%60).padStart(2,'0')}`}
function readDeviceMusicForProjectExp3(){
  try{
    if(typeof window.getDeviceMusicSnapshot==='function'){
      const shared=window.getDeviceMusicSnapshot(true);
      if(Array.isArray(shared))return shared;
    }
  }catch(_){ }
  try{return (JSON.parse(Android.getMusicLibrary()||'[]')||[]).filter(t=>!window.isMusicHidden?.(t))}catch(_){return []}
}
function openProjectMusicLibraryExp3(kind,replaceIndex=-1){
  if(!window.Android?.importProjectMusic)return alert('Android 앱에서 사용할 수 있습니다.');
  try{if(typeof Android.hasMusicPermission==='function'&&!Android.hasMusicPermission()){Android.requestMusicPermission();return alert('먼저 음악 접근 권한을 허용해 주세요.')}}catch(_){}
  projectMusicPickerTarget=kind;projectMusicPickerReplace=Number(replaceIndex);const ov=ensureProjectMusicPickerOverlay();ov.classList.remove('hidden');const q=document.getElementById('projectMusicPickerSearch');if(q)q.value='';renderProjectMusicLibraryExp3(readDeviceMusicForProjectExp3());
}
function closeProjectMusicLibraryExp3(){document.getElementById('projectMusicPickerOverlay')?.classList.add('hidden')}
let projectMusicPickerCache=[];
function renderProjectMusicLibraryExp3(rows){projectMusicPickerCache=rows||[];const host=document.getElementById('projectMusicPickerList');if(!host)return;host.innerHTML=projectMusicPickerCache.length?projectMusicPickerCache.map((t,i)=>`<button type="button" class="projectMusicLibraryRow" onclick="selectProjectMusicLibraryExp3(${i})"><span><b>${esc(t.title||'제목 없음')}</b><small>${esc(t.artist||'아티스트 정보 없음')}</small></span><small>${projectMusicFmtTimeExp3(t.duration||0)}</small></button>`).join(''):'<div class="empty">기기 음악을 찾지 못했습니다.</div>'}
function filterProjectMusicLibraryExp3(){const q=(v('projectMusicPickerSearch')||'').trim().toLowerCase();const all=readDeviceMusicForProjectExp3();renderProjectMusicLibraryExp3(q?all.filter(t=>`${t.title||''} ${t.artist||''}`.toLowerCase().includes(q)):all)}
function installImportedProjectMusicExp3(meta){
  const kind=projectMusicPickerTarget;if(!kind||!meta?.internalMusicId)return;
  const arr=[...projectMusicArray(kind)];
  const same=arr.findIndex(x=>x.internalMusicId===meta.internalMusicId);
  if(projectMusicPickerReplace>=0&&projectMusicPickerReplace<arr.length){const old=arr[projectMusicPickerReplace];if(old?.internalMusicId&&old.internalMusicId!==meta.internalMusicId)projectMusicPendingCleanup.add(old.internalMusicId);arr[projectMusicPickerReplace]=meta;}
  else if(same<0)arr.push(meta);
  setProjectMusicArray(kind,arr);renderProjectMusicEditorExp3(kind);
}
function selectProjectMusicLibraryExp3(i){
  const t=projectMusicPickerCache[Number(i)];if(!t)return;
  try{
    let raw='';
    if(t.id!=null&&typeof Android.importProjectMusicById==='function')raw=Android.importProjectMusicById(String(t.id));
    if(!raw&&t.uri&&typeof Android.importProjectMusic==='function')raw=Android.importProjectMusic(String(t.uri));
    if(!raw)return alert('선택한 음악을 앱 보관본으로 저장하지 못했습니다.');
    const m=JSON.parse(raw);
    if(!m?.internalMusicId)return alert('선택한 음악 정보를 저장하지 못했습니다.');
    installImportedProjectMusicExp3(m);closeProjectMusicLibraryExp3();
  }catch(_){alert('음악을 가져오지 못했습니다.')}
}
function chooseProjectMusicFileExp3(kind,replaceIndex=-1){projectMusicPickerTarget=kind;projectMusicPickerReplace=Number(replaceIndex);try{Android.chooseProjectMusicFile()}catch(_){alert('파일 선택을 열 수 없습니다.')}}
window.onProjectMusicFilePicked=function(raw){try{installImportedProjectMusicExp3(JSON.parse(raw||'{}'))}catch(_){alert('선택한 음악 정보를 읽지 못했습니다.')}};
window.onProjectMusicFilePickFailed=function(msg){alert(msg||'음악 파일을 가져오지 못했습니다.')};
function changeProjectMusicExp3(kind,i){openProjectMusicLibraryExp3(kind,i)}
function removeProjectMusicExp3(kind,i){const arr=[...projectMusicArray(kind)],m=arr[Number(i)];if(!m||!confirm('이 음악 연결을 삭제하시겠습니까?'))return;if(m.internalMusicId)projectMusicPendingCleanup.add(m.internalMusicId);arr.splice(Number(i),1);setProjectMusicArray(kind,arr);renderProjectMusicEditorExp3(kind)}
function toggleProjectMusicExp3(kind,i,btn){const m=projectMusicArray(kind)[Number(i)];if(!m)return;try{if(typeof Android.isProjectMusicPlaying==='function'&&Android.isProjectMusicPlaying(JSON.stringify(m))){Android.pauseMusic();if(btn)btn.textContent='▶ 재생'}else{Android.playProjectMusic(JSON.stringify(m));if(btn)btn.textContent='■ 일시정지';setTimeout(()=>{try{window.syncNativeMusicState?.()}catch(_){}},250)}}catch(_){alert('이 음악을 재생하지 못했습니다.')}}
function saveProjectMusicToDeviceExp3(kind,i){const m=projectMusicArray(kind)[Number(i)];if(!m?.internalMusicId)return;try{Android.exportProjectMusic(m.internalMusicId,m.name||`${projectMusicDisplayName(m)}.mp3`,m.mime||'audio/*')}catch(_){alert('기기에 저장할 수 없습니다.')}}
function updateProjectMusicSourceUriEverywhereExp3(internalId,newUri){
  const visit=v=>{if(!v)return;if(Array.isArray(v)){for(const x of v)visit(x);return}if(typeof v!=='object')return;if(v.internalMusicId===internalId)v.sourceUri=newUri;for(const x of Object.values(v))visit(x)};visit(db);visit(window._editingMusic);visit(window._editingSettingMusic);persist();
}
window.onProjectMusicExported=function(internalId,newUri){updateProjectMusicSourceUriEverywhereExp3(internalId,newUri);const box=document.querySelector('.projectMusicExp3Box');if(box)renderProjectMusicEditorExp3(box.dataset.musicKind);};
function collectReferencedInternalMusicIdsExp3(){const out=new Set(),visit=v=>{if(!v)return;if(Array.isArray(v)){for(const x of v)visit(x);return}if(typeof v!=='object')return;if(v.internalMusicId)out.add(v.internalMusicId);if(v.internalVideoId)out.add(v.internalVideoId);for(const x of Object.values(v))visit(x)};visit(db.characters||[]);visit(db.settings||[]);visit(db.projects||[]);visit(db.standaloneBlogs||[]);visit(db.trash||[]);return out}
function collectInternalIdsFromObjectExp3(v,out=new Set()){if(!v)return out;if(Array.isArray(v)){for(const x of v)collectInternalIdsFromObjectExp3(x,out);return out}if(typeof v!=='object')return out;if(v.internalMusicId)out.add(v.internalMusicId);if(v.internalVideoId)out.add(v.internalVideoId);for(const x of Object.values(v))collectInternalIdsFromObjectExp3(x,out);return out}
function cleanupProjectMusicCandidatesExp3(ids){const refs=collectReferencedInternalMusicIdsExp3();for(const id of(ids||[])){if(id&&!refs.has(id)){try{Android.deleteInternalProjectMusic(id)}catch(_){}}}}
function cleanupPendingProjectMusicExp3(){const ids=[...projectMusicPendingCleanup];projectMusicPendingCleanup.clear();cleanupProjectMusicCandidatesExp3(ids)}
async function detailMusicExp3(tracks=[]){let rows='';for(let i=0;i<tracks.length;i++){const m=tracks[i];if(m?.internalMusicId){const st=projectMusicNativeStatus(m),fallback=!st.original&&st.internal;rows+=`<div class="projectMusicDetailRow"><div><b>♪ ${esc(projectMusicDisplayName(m))}</b><div class="meta">${esc(formatProjectMusicMeta(m)||'음악')}</div>${fallback?'<div class="projectMusicFallbackNote">기기 원본이 없어 앱 보관본을 사용 중입니다.</div>':''}</div><div class="right"><button type="button" onclick='Android.playProjectMusic(${JSON.stringify(JSON.stringify(m))})'>▶ 재생</button>${fallback?`<button type="button" onclick='Android.exportProjectMusic(${JSON.stringify(m.internalMusicId)},${JSON.stringify(m.name||projectMusicDisplayName(m))},${JSON.stringify(m.mime||'audio/*')})'>기기에 저장</button>`:''}</div></div>`}else{const d=m?.id?await getFile(m.id):'';rows+=`<div class="musicRow"><div><b>${esc(m?.name||'기존 음악')}</b>${d?`<audio controls preload="metadata" src="${d}"></audio>`:'<div class="meta">파일을 불러올 수 없습니다.</div>'}</div></div>`}}return rows}

