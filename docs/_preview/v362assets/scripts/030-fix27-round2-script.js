
(()=>{
  const FAN='fanwork';
  const ensureStore=()=>{if(!Array.isArray(db.creativeWorks))db.creativeWorks=[];};ensureStore();

  /* 프로젝트 유형 선택 순서 고정 */
  const __fix27R2NewProject=window.newProject;
  window.newProject=async function(...args){
    const r=await __fix27R2NewProject.apply(this,args);
    setTimeout(()=>{
      const s=document.getElementById('ptype');if(!s)return;
      const order=['advanced','general','short','fanwork','diary','ledger','memo'];
      const map=new Map([...s.options].map(o=>[o.value,o]));
      for(const key of order){const o=map.get(key);if(o)s.appendChild(o)}
      try{syncAppSelect(s)}catch(_){ }
    },0);
    return r;
  };

  /* 창작물 탭/섹션 추가: 마지막 줄 왼쪽 창작물, 오른쪽 수정 이력 */
  function ensureCreativeWorkUi(){
    const tabs=document.querySelector('#projectView .subtabs');if(!tabs)return;
    let history=document.getElementById('fix26HistoryTab');
    let btn=document.getElementById('fix27CreativeWorksTab');
    if(!btn){
      btn=document.createElement('button');btn.id='fix27CreativeWorksTab';btn.type='button';btn.dataset.subtab='creativeWorks';btn.textContent='창작물';
      btn.onclick=()=>{
        document.querySelectorAll('#projectView .subtabs button').forEach(x=>x.classList.remove('active'));btn.classList.add('active');
        document.querySelectorAll('#projectView .subsec').forEach(s=>s.classList.add('hidden'));
        const sec=document.getElementById('projectCreativeWorks');if(sec)sec.classList.remove('hidden');renderCreativeWorks();
      };
    }
    if(history)tabs.insertBefore(btn,history);else tabs.appendChild(btn);
    if(history&&history.nextElementSibling)tabs.appendChild(history);
    let sec=document.getElementById('projectCreativeWorks');
    if(!sec){sec=document.createElement('div');sec.id='projectCreativeWorks';sec.className='subsec hidden';document.getElementById('projectView').appendChild(sec)}
    setupCreativeWorkSection();
  }
  const __fix27R2Visible=window.projectTypeVisibleTabs;
  window.projectTypeVisibleTabs=function(type){const a=__fix27R2Visible(type);if(type===FAN&&!a.includes('creativeWorks'))a.push('creativeWorks');return a};
  const __fix27R2Apply=window.applyProjectType;
  window.applyProjectType=function(p){ensureCreativeWorkUi();const r=__fix27R2Apply(p);document.getElementById('fix27CreativeWorksTab')?.classList.toggle('hidden',p?.projectType!==FAN);return r};
  ensureCreativeWorkUi();

  function setupCreativeWorkSection(){
    const sec=document.getElementById('projectCreativeWorks');if(!sec||sec.dataset.ready)return;sec.dataset.ready='1';
    sec.innerHTML=`<div class="toolbar"><div><h3 style="margin:0 0 4px">창작물</h3><div class="meta" id="creativeWorksCount">타 사이트 창작물 번역·링크·이미지 보관소</div></div><button class="primary" type="button" onclick="newCreativeWork()">+ 새 항목</button></div><div class="toolbar"><input id="creativeWorksSearch" class="search" placeholder="제목 / 태그 / 내용 검색..." oninput="renderCreativeWorks()"><div class="right"><select id="creativeWorksType" class="filterSel" onchange="renderCreativeWorks()"><option value="">전체 유형</option><option value="text">글</option><option value="image">이미지</option></select><select id="creativeWorksSort" class="sorter" onchange="renderCreativeWorks()"><option value="latest">최신순</option><option value="oldest">오래된 순</option><option value="name">이름순</option></select></div></div><div id="creativeWorksList" class="stack"></div>`;
    try{syncAppSelect(document.getElementById('creativeWorksType'));syncAppSelect(document.getElementById('creativeWorksSort'))}catch(_){ }
  }

  function cwCleanUrl(raw){let s=String(raw||'').trim();if(!s)return '';if(!/^https?:\/\//i.test(s))s='https://'+s;try{const u=new URL(s);return /^https?:$/.test(u.protocol)?u.href:''}catch(_){return ''}}
  function cwLinksHtml(arr=[]){arr=Array.isArray(arr)?arr:[];return `<div class="linkedBox"><b>외부 링크</b><div class="meta">Pixiv, 포스타입, 원문 페이지 등 필요한 링크를 함께 보관할 수 있습니다.</div><div id="creativeWorkLinkRows" class="creativeWorkLinkRows">${(arr.length?arr:[{}]).map(x=>cwLinkRow(x)).join('')}</div><button type="button" onclick="addCreativeWorkLinkRow()">+ 링크 추가</button></div>`}
  function cwLinkRow(x={}){return `<div class="creativeWorkLinkRow"><input class="cwLinkName" placeholder="링크 이름 (선택)" value="${esc(x.name||'')}"><input class="cwLinkUrl" inputmode="url" placeholder="https://..." value="${esc(x.url||'')}"><button type="button" class="danger" onclick="this.closest('.creativeWorkLinkRow').remove()">삭제</button></div>`}
  window.addCreativeWorkLinkRow=()=>document.getElementById('creativeWorkLinkRows')?.insertAdjacentHTML('beforeend',cwLinkRow());
  function cwCollectLinks(){const out=[];document.querySelectorAll('#creativeWorkLinkRows .creativeWorkLinkRow').forEach(r=>{const raw=r.querySelector('.cwLinkUrl')?.value||'',url=cwCleanUrl(raw);if(raw.trim()&&!url)throw new Error('외부 링크 주소를 확인해 주세요.');if(url)out.push({name:(r.querySelector('.cwLinkName')?.value||'').trim(),url})});return out}

  window.newCreativeWork=function(){
    openModal(`<div class="stack"><h2>창작물 추가</h2><div class="note">보관할 자료 유형을 선택해 주세요.</div><button class="primary" type="button" onclick="closeModal();openCreativeWorkText()">📝 글</button><button class="primary" type="button" onclick="closeModal();openCreativeWorkImage()">🖼️ 이미지</button><button type="button" onclick="closeModal()">취소</button></div>`);
  };

  window.openCreativeWorkText=function(id=''){
    ensureStore();const x=(db.creativeWorks||[]).find(z=>z.id===id)||{id:uid(),type:'text',title:'',episode:'',status:'초안',tags:'',body:'',externalLinks:[],project:currentProjectId};
    openModal(`<div class="stack"><h2>창작물 · 글</h2><div class="row"><input id="cwTitle" placeholder="제목" value="${esc(x.title||'')}"><input id="cwEpisode" placeholder="회차 / 부제" value="${esc(x.episode||'')}"></div><div class="row"><select id="cwStatus"><option ${x.status==='초안'?'selected':''}>초안</option><option ${x.status==='번역중'?'selected':''}>번역중</option><option ${x.status==='완성'?'selected':''}>완성</option><option ${x.status==='보류'?'selected':''}>보류</option></select><input id="cwTags" placeholder="태그" value="${esc(x.tags||'')}"></div><button class="creativeWorkContentButton" type="button" onclick="openCreativeWorkWriting()">✍ 내용 입력하기</button><div id="cwBody" class="creativeWorkBodyBox">${esc(x.body||'')}</div><div class="meta"><span id="cwBodyCount">${String(x.body||'').length.toLocaleString()}</span>자</div>${cwLinksHtml(x.externalLinks||[])}<div class="right">${id?`<button class="danger" onclick="trashCreativeWork('${id}')">삭제</button>`:''}<button onclick="closeModal()">닫기</button><button class="primary" onclick="saveCreativeWorkText('${x.id}')">저장</button></div></div>`);
    document.getElementById('cwBody').dataset.text=x.body||'';try{enhanceAllSelects(document.getElementById('modalCard'))}catch(_){ }
  };
  window.openCreativeWorkWriting=function(){
    const body=document.getElementById('cwBody');if(!body)return;const old=body.dataset.text||body.textContent||'';
    const layer=document.createElement('div');layer.className='creativeWorkFullscreen';layer.id='creativeWorkFullscreen';layer.innerHTML=`<div class="toolbar"><b>내용 입력하기</b><span class="meta">긴 글 입력용</span></div><textarea id="cwWritingArea" spellcheck="false"></textarea><div class="right"><button type="button" onclick="document.getElementById('creativeWorkFullscreen')?.remove()">취소</button><button class="primary" type="button" onclick="applyCreativeWorkWriting()">적용</button></div>`;document.body.appendChild(layer);const ta=document.getElementById('cwWritingArea');ta.value=old;ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);
  };
  window.applyCreativeWorkWriting=function(){const ta=document.getElementById('cwWritingArea'),body=document.getElementById('cwBody');if(!ta||!body)return;body.dataset.text=ta.value;body.textContent=ta.value;const c=document.getElementById('cwBodyCount');if(c)c.textContent=ta.value.length.toLocaleString();document.getElementById('creativeWorkFullscreen')?.remove()};
  window.saveCreativeWorkText=function(id){
    const title=v('cwTitle').trim();if(!title)return alert('제목을 입력해 주세요.');let links;try{links=cwCollectLinks()}catch(e){return alert(e.message)}
    ensureStore();const old=(db.creativeWorks||[]).find(x=>x.id===id)||{};const body=document.getElementById('cwBody')?.dataset?.text||document.getElementById('cwBody')?.textContent||'';
    const obj={...old,id,title,type:'text',episode:v('cwEpisode'),status:v('cwStatus')||'초안',tags:v('cwTags'),body,externalLinks:links,project:currentProjectId,created:old.created||Date.now(),updated:Date.now()};const i=db.creativeWorks.findIndex(x=>x.id===id);i>=0?db.creativeWorks[i]=obj:db.creativeWorks.unshift(obj);persist();closeModal();renderCreativeWorks();
  };

  window.openCreativeWorkImage=async function(id=''){
    ensureStore();const x=(db.creativeWorks||[]).find(z=>z.id===id)||{id:uid(),type:'image',title:'',tags:'',note:'',imageIds:[],externalLinks:[],project:currentProjectId};window.__cwImageEdit={id:x.id,images:[...(x.imageIds||[])],originalImages:[...(x.imageIds||[])],removed:[]};
    openModal(`<div class="stack"><h2>창작물 · 이미지</h2><input id="cwImageTitle" placeholder="제목" value="${esc(x.title||'')}"><input id="cwImageTags" placeholder="태그" value="${esc(x.tags||'')}"><textarea id="cwImageNote" style="min-height:100px" placeholder="메모 / 번역 설명">${esc(x.note||'')}</textarea><div class="linkedBox"><div><b>이미지</b><div class="meta">최대 30장까지 등록할 수 있습니다.</div></div><label class="btn" style="text-align:center">+ 이미지 추가<input id="cwImageFiles" type="file" accept="image/*" multiple hidden onchange="addCreativeWorkImages(event)"></label><div id="cwImageGallery" class="creativeWorkGallery"></div><div class="meta" id="cwImageCounter">0 / 30</div></div>${cwLinksHtml(x.externalLinks||[])}<div class="right">${id?`<button class="danger" onclick="trashCreativeWork('${id}')">삭제</button>`:''}<button onclick="closeModal()">닫기</button><button class="primary" onclick="saveCreativeWorkImage('${x.id}')">저장</button></div></div>`);await renderCreativeWorkImageEditor();
  };
  async function renderCreativeWorkImageEditor(){const host=document.getElementById('cwImageGallery');if(!host)return;const ids=window.__cwImageEdit?.images||[],out=[];for(const fid of ids){const d=await getFile(fid);if(d)out.push(`<div class="creativeWorkGalleryItem" data-id="${fid}"><img src="${d}"><button type="button" onclick="removeCreativeWorkImage('${fid}')">×</button></div>`)}host.innerHTML=out.join('')||'<div class="meta">등록된 이미지가 없습니다.</div>';const c=document.getElementById('cwImageCounter');if(c)c.textContent=`${ids.length} / 30`}
  window.addCreativeWorkImages=async function(e){let files=[...(e.target.files||[])];const ed=window.__cwImageEdit;if(!ed)return;const left=30-ed.images.length;if(files.length>left){alert(`이미지는 최대 30장까지 등록할 수 있습니다. 이번에는 ${left}장만 추가합니다.`);files=files.slice(0,left)}for(const f of files){const fid='cwimg_'+uid(),data=await fileToData(f);await putFile(fid,data);ed.images.push(fid)}e.target.value='';await renderCreativeWorkImageEditor()};
  window.removeCreativeWorkImage=async function(fid){const ed=window.__cwImageEdit;if(!ed)return;ed.images=ed.images.filter(x=>x!==fid);if((ed.originalImages||[]).includes(fid)&&!(ed.removed||[]).includes(fid))ed.removed.push(fid);else if(!(ed.originalImages||[]).includes(fid))await delFile(fid);await renderCreativeWorkImageEditor()};
  window.saveCreativeWorkImage=async function(id){const title=v('cwImageTitle').trim();if(!title)return alert('제목을 입력해 주세요.');const ed=window.__cwImageEdit||{},ids=[...(ed.images||[])];if(!ids.length)return alert('이미지를 한 장 이상 등록해 주세요.');let links;try{links=cwCollectLinks()}catch(e){return alert(e.message)}ensureStore();const old=(db.creativeWorks||[]).find(x=>x.id===id)||{};const obj={...old,id,title,type:'image',tags:v('cwImageTags'),note:v('cwImageNote'),imageIds:ids,externalLinks:links,project:currentProjectId,created:old.created||Date.now(),updated:Date.now()};const i=db.creativeWorks.findIndex(x=>x.id===id);i>=0?db.creativeWorks[i]=obj:db.creativeWorks.unshift(obj);for(const fid of(ed.removed||[]))if(!ids.includes(fid))await delFile(fid);window.__cwImageEdit=null;persist();closeModal();renderCreativeWorks()};

  window.openCreativeWork=async function(id){const x=(db.creativeWorks||[]).find(z=>z.id===id);if(!x)return;x.type==='image'?openCreativeWorkImage(id):openCreativeWorkText(id)};
  window.renderCreativeWorks=async function(){
    ensureStore();const host=document.getElementById('creativeWorksList');if(!host)return;const q=(v('creativeWorksSearch')||'').toLowerCase(),type=v('creativeWorksType'),sort=v('creativeWorksSort')||'latest';let a=db.creativeWorks.filter(x=>x.project===currentProjectId&&(!type||x.type===type)&&`${x.title||''} ${x.tags||''} ${x.body||''} ${x.note||''}`.toLowerCase().includes(q));if(sort==='oldest')a.sort((a,b)=>(a.updated||a.created||0)-(b.updated||b.created||0));else if(sort==='name')a.sort((a,b)=>String(a.title||'').localeCompare(String(b.title||''),'ko'));else a.sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));const count=document.getElementById('creativeWorksCount');if(count)count.textContent=`이 프로젝트에 ${a.length}개 · 타 사이트 창작물 번역·링크·이미지 보관소`;
    const blocks=[];for(const x of a){let thumbs='';if(x.type==='image'){const arr=[];for(const fid of (x.imageIds||[]).slice(0,4)){const d=await getFile(fid);if(d)arr.push(`<img src="${d}">`)}if(arr.length)thumbs=`<div class="creativeWorkPreviewThumbs">${arr.join('')}</div>`}const linkCount=(x.externalLinks||[]).length;blocks.push(`<div class="item" onclick="openCreativeWork('${x.id}')"><b>${esc(x.title||'제목 없음')}</b><span class="creativeWorkTypeBadge">${x.type==='image'?'이미지':'글'}</span><div class="meta">${x.episode?esc(x.episode)+' · ':''}${fmt(x.updated)}${x.type==='image'?` · ${(x.imageIds||[]).length}장`:''}${linkCount?` · 링크 ${linkCount}개`:''}</div>${tags(x.tags||'')}${thumbs}<div class="snippet">${esc(x.type==='image'?(x.note||'메모 없음'):(x.body||'내용 없음'))}</div></div>`)}host.innerHTML=blocks.join('')||'<div class="empty">보관된 창작물이 없습니다.</div>';
  };
  window.trashCreativeWork=function(id){ensureStore();const x=db.creativeWorks.find(z=>z.id===id);if(!x||!confirm('휴지통으로 이동하시겠습니까?'))return;db.trash.unshift({id:uid(),kind:'creativeWorks',data:x,deletedAt:Date.now()});db.creativeWorks=db.creativeWorks.filter(z=>z.id!==id);persist();closeModal();renderCreativeWorks();renderTrash()};

  /* 공통 라벨/열기/프로젝트 휴지통에 창작물 편입 */
  const __cwKindLabel=window.kindLabel;window.kindLabel=k=>k==='creativeWorks'?'창작물':__cwKindLabel(k);
  const __cwTitleOf=window.titleOf;window.titleOf=(k,x)=>k==='creativeWorks'?(x?.title||'제목 없음'):__cwTitleOf(k,x);
  const __cwOpenDoc=window.openDoc;window.openDoc=(k,id)=>k==='creativeWorks'?openCreativeWork(id):__cwOpenDoc(k,id);
  const __cwTrashProject=window.trashProject;window.trashProject=function(pid){ensureStore();const before=[...db.creativeWorks.filter(x=>x.project===pid)];const r=__cwTrashProject(pid);const t=db.trash.find(x=>x.kind==='project'&&x.data?.project?.id===pid);if(t&&before.length){t.data.items=t.data.items||{};t.data.items.creativeWorks=before;db.creativeWorks=db.creativeWorks.filter(x=>x.project!==pid);persist()}return r};
  const __cwPurgeTrash=window.purgeTrash;window.purgeTrash=async function(id){const t=db.trash.find(x=>x.id===id),ids=[];if(t?.kind==='creativeWorks')ids.push(...(t.data?.imageIds||[]));if(t?.kind==='project')for(const x of(t.data?.items?.creativeWorks||[]))ids.push(...(x.imageIds||[]));await __cwPurgeTrash(id);for(const fid of ids)await delFile(fid)};

  const __cwEmptyTrash=window.emptyTrash;window.emptyTrash=async function(){const ids=[];for(const t of(db.trash||[])){if(t?.kind==='creativeWorks')ids.push(...(t.data?.imageIds||[]));if(t?.kind==='project')for(const x of(t.data?.items?.creativeWorks||[]))ids.push(...(x.imageIds||[]))}await __cwEmptyTrash();for(const fid of ids)await delFile(fid)};

  /* 최초 배치 및 fanwork 진입 시 정렬 */
  const __cwOpenProject=window.openProject;window.openProject=async function(id){ensureCreativeWorkUi();const r=await __cwOpenProject(id);if(currentProjectId!==id)return r;const p=db.projects.find(x=>x.id===id);document.getElementById('fix27CreativeWorksTab')?.classList.toggle('hidden',p?.projectType!==FAN);return r};
})();
