// ===== v2.6.0: 장문 문장 보관함 ([장문 보관함] | [문장 보관함]) =====
// - v2.6.3: 문장 보관함 카드 길게 탭 선택모드(공용 bulkSelection · ✓ 없이 var(--theme) outline · 취소/PDF 내보내기/선택 삭제 → db.trash kind:'sentenceVault' · 뒤로가기·필터·검색·정렬·탭 전환 시 해제)
// - 장문 보관함 화면 상단에 [장문 보관함] | [문장 보관함] 전환 버튼(연재본 떡밥 노트 전환과 같은 디자인)
// - 문장 보관함: 분류 필터(전체/대사/묘사/독백/삭제 원고) · 검색 · 정렬 · + 문장 추가 · 목록 PDF/TXT 내보내기
// - 깔끔한 구분선 카드(분류 · 라벨/캐릭터, 문장, 태그, 원본 장문 pill)
// - 추가/수정 모달: 분류·문장·보조 라벨·태그·메모·출처 맥락 + 원본 장문 선택(2차 접기 피커) + 관련 캐릭터 선택(2차 접기 피커)
//   v2.5.7 패턴: 접힌 <details> · 고정 높이 박스(max-height:min(340px,50vh); overscroll-behavior:contain) 안쪽 스크롤 · sticky 검색 · 그룹 2차 접기(기본 접힘) · 검색 시 일치 그룹 자동 펼침 · 선택 배지 · +/^ 토글
// - v2.7.2: 담기 플로팅 버튼 수정 — touchstart preventDefault 제거(touchend에서 실행 · 합성 click 중복 가드) · 선택 해제/모달 닫기/화면 이탈 시 즉시 숨김(30초 유지 제거 · MutationObserver/closeModal/hashchange/visibilitychange) · 2×2 스티키 푸터 높이만큼 위로 띄우기
// - 장문 상세/읽기 화면에서 본문을 선택하면 [문장 보관함에 담기] 버튼이 나타나 선택한 텍스트 + 원본 장문(sourceStoryId) + 출처 맥락이 채워진 채 등록 모달이 열린다.
// - 카드 탭 → 상세(분류·본문·출처 맥락·원본 장문 이동·관련 캐릭터 [프로필]·복사·수정·삭제)
// - 삭제는 기존 db.trash 휴지통 경유(kind: 'sentenceVault', 라벨 '문장 보관함')
// - 프로젝트 전체 PDF/TXT·선택 항목 PDF 내보내기에 문장 보관함 항목이 1개 이상일 때만 섹션 포함(0개면 숨김)
// - 뒤로가기: 문장 보관함 → 장문 보관함 → 작업 공간 2단계 · 302 앱 복귀 보호와 연동
(function(){
  'use strict';
  if(window.csSentenceVault) return;

  const KIND='sentenceVault';
  const CREATIVE_TYPES=['advanced','general','short','fanwork'];
  const CATS={dialogue:'대사',description:'묘사',monologue:'독백',deleted:'삭제 원고'};
  const CAT_KEYS=['dialogue','description','monologue','deleted'];
  const CAT_ORDER={dialogue:0,description:1,monologue:2,deleted:3};

  const state={
    mode:'list',           // 'list' | 'vault'
    category:'all',
    query:'',
    sort:'latest',
    origHeaderTitle:'',
    origHeaderCount:null,
    origBackText:'',
    backTextSaved:false,
    charPickerOpen:new Set(),
    storyPickerOpen:new Set(),
    returnScroll:0,
    captureReturn:null
  };

  /* ------------------------------------------------------------------ *
   *  데이터 정규화 / 저장 구조
   * ------------------------------------------------------------------ */
  function svNormalizeItem(n){
    if(!n||typeof n!=='object') return null;
    if(!n.id) n.id=uid();
    n.project=String(n.project||n.projectId||currentProjectId||'');
    n.projectId=String(n.projectId||n.project||'');
    if(!CAT_KEYS.includes(n.category)) n.category='dialogue';
    n.text=String(n.text==null?'':n.text);
    n.label=String(n.label==null?'':n.label).trim();
    n.sourceStoryId=String(n.sourceStoryId==null?'':n.sourceStoryId).trim();
    n.sourceExcerpt=String(n.sourceExcerpt==null?'':n.sourceExcerpt);
    n.characterIds=Array.isArray(n.characterIds)?[...new Set(n.characterIds.map(v=>String(v||'').trim()).filter(Boolean))]:[];
    n.memo=String(n.memo==null?'':n.memo);
    n.tags=Array.isArray(n.tags)?[...new Set(n.tags.map(v=>String(v||'').trim()).filter(Boolean))]:String(n.tags==null?'':n.tags).split(',').map(v=>v.trim()).filter(Boolean);
    if(n.manualOrder==null||!Number.isFinite(Number(n.manualOrder))) n.manualOrder=0;
    else n.manualOrder=Number(n.manualOrder);
    if(!n.createdAt) n.createdAt=n.created||Date.now();
    if(!n.updatedAt) n.updatedAt=n.createdAt;
    return n;
  }
  function svEnsureDBShape(d){
    if(!d||typeof d!=='object') return d;
    if(!Array.isArray(d.sentenceVault)) d.sentenceVault=[];
    d.sentenceVault=d.sentenceVault.map(svNormalizeItem).filter(Boolean);
    return d;
  }
  (function patchStorage(){
    const baseEmpty=window.emptyDB;
    if(typeof baseEmpty==='function'&&!baseEmpty.__svPatched){
      window.emptyDB=function(){ const d=baseEmpty.apply(this,arguments); if(d&&typeof d==='object') d.sentenceVault=[]; return d; };
      window.emptyDB.__svPatched=true;
    }
    const baseNormalize=window.normalize;
    if(typeof baseNormalize==='function'&&!baseNormalize.__svPatched){
      window.normalize=function(d){ const out=baseNormalize.apply(this,arguments); return svEnsureDBShape(out); };
      window.normalize.__svPatched=true;
    }
    try{ svEnsureDBShape(db); }catch(_){ }
  })();

  (function patchTrashAndLabels(){
    const baseKindLabel=window.kindLabel;
    if(typeof baseKindLabel==='function'&&!baseKindLabel.__svPatched){
      window.kindLabel=function(k){ if(k===KIND) return '문장 보관함'; return baseKindLabel.apply(this,arguments); };
      window.kindLabel.__svPatched=true;
    }
    const baseTitleOf=window.titleOf;
    if(typeof baseTitleOf==='function'&&!baseTitleOf.__svPatched){
      window.titleOf=function(k,x){ if(k===KIND) return svTrashTitle(x); return baseTitleOf.apply(this,arguments); };
      window.titleOf.__svPatched=true;
    }
    const baseTrashProject=window.trashProject;
    if(typeof baseTrashProject==='function'&&!baseTrashProject.__svPatched){
      window.trashProject=function(pid){
        const items=(db.sentenceVault||[]).filter(x=>x&&x.project===pid);
        const result=baseTrashProject.apply(this,arguments);
        try{
          const trashed=(db.trash||[]).find(x=>x.kind==='project'&&x.data&&x.data.project&&x.data.project.id===pid);
          const still=(db.projects||[]).some(p=>p.id===pid);
          if(trashed&&!still&&items.length){
            trashed.data.items=trashed.data.items||{};
            trashed.data.items[KIND]=items;
            db.sentenceVault=(db.sentenceVault||[]).filter(x=>x.project!==pid);
            persist();
          }
        }catch(_){ }
        return result;
      };
      window.trashProject.__svPatched=true;
    }
  })();

  /* ------------------------------------------------------------------ *
   *  공통 유틸
   * ------------------------------------------------------------------ */
  function svCanUse(){
    if(!currentProjectId) return false;
    try{ if(window.studioCalendarActive?.()||window.studioLedgerActive?.()) return false; }catch(_){ }
    return CREATIVE_TYPES.includes(currentProjectType());
  }
  function svStoriesVisible(){
    const host=document.getElementById('projectStories');
    if(!host) return false;
    const pv=document.getElementById('projectView');
    if(pv&&pv.classList.contains('hidden')) return false;
    if(!host.classList.contains('hidden')) return true;
    return host.classList.contains('studioWorkspaceActive');
  }
  function svTrim(v){ return String(v==null?'':v).trim(); }
  function svItemsOf(pid){
    const arr=Array.isArray(db.sentenceVault)?db.sentenceVault:[];
    for(const n of arr) svNormalizeItem(n);
    return arr.filter(x=>x&&x.project===pid);
  }
  function svStoryLabel(id){ const s=getDoc('stories',id); if(!s) return ''; return svTrim(s.title)||'제목 없는 장문'; }
  function svCharName(id){ const c=getDoc('characters',id); if(!c) return ''; return svTrim(c.name)||'이름 없음'; }
  function svDisplayLabel(n){
    if(!n) return '';
    const label=svTrim(n.label);
    if(label) return label;
    const names=(n.characterIds||[]).map(svCharName).filter(Boolean);
    return names.length?names.join(', '):'';
  }
  function svTrashTitle(x){
    const t=svTrim(x&&x.text).replace(/\s+/g,' ');
    if(!t) return '문장';
    return t.length>34?t.slice(0,34)+'…':t;
  }
  function svGuessCategory(text){
    const t=String(text||'').trim();
    if(/^[["'“”‘’「」『』]/.test(t)||/(^|\s)[「『“"][^」』”"]+[」』”"]/.test(t)||/[」』”"]$/.test(t)) return 'dialogue';
    return 'description';
  }
  function svExcerptFor(story, text){
    if(!story) return '';
    const body=String(story.body||'');
    const needle=String(text||'').trim();
    if(!body||!needle) return '';
    let idx=body.indexOf(needle);
    if(idx<0){ const flat=needle.replace(/\s+/g,' '); const bodyFlat=body.replace(/\s+/g,' '); const i2=bodyFlat.indexOf(flat); if(i2>=0){ return (i2>0?'…':'')+bodyFlat.slice(Math.max(0,i2-40), i2+flat.length+40)+(i2+flat.length<bodyFlat.length?'…':''); } return ''; }
    const start=Math.max(0,idx-40), end=Math.min(body.length, idx+needle.length+40);
    return (start>0?'…':'')+body.slice(start,end).replace(/\s+/g,' ').trim()+(end<body.length?'…':'');
  }

  /* 장문 목록(폴더 순서 → 직접 순서 → 만든 순) */
  function svStoryFolderOrder(pid){
    const p=(db.projects||[]).find(x=>x.id===pid);
    const saved=(p&&p.categoryGroupOrder&&Array.isArray(p.categoryGroupOrder.stories))?p.categoryGroupOrder.stories:[];
    const rank=id=>{ const i=saved.indexOf('g:'+id); return i>=0?i:1e9; };
    return (db.storyFolders||[]).filter(f=>f&&f.project===pid).slice()
      .sort((a,b)=>rank(a.id)-rank(b.id)||String(a.name||'').localeCompare(String(b.name||''),'ko')||(a.created||0)-(b.created||0));
  }
  function svProjectStoriesSorted(pid){
    const folders=svStoryFolderOrder(pid);
    const order=new Map(folders.map((f,i)=>[f.id,i]));
    return (db.stories||[]).filter(x=>x&&x.project===pid).slice().sort((a,b)=>{
      const ai=a.folderId&&order.has(a.folderId)?order.get(a.folderId):(a.folderId?9998:9999);
      const bi=b.folderId&&order.has(b.folderId)?order.get(b.folderId):(b.folderId?9998:9999);
      if(ai!==bi) return ai-bi;
      const ao=a.displayOrder==null||a.displayOrder===''?1e9:Number(a.displayOrder);
      const bo=b.displayOrder==null||b.displayOrder===''?1e9:Number(b.displayOrder);
      if(ao!==bo) return ao-bo;
      return (a.created||0)-(b.created||0);
    });
  }
  function svStoryGroups(stories, pid){
    const folders=svStoryFolderOrder(pid);
    const folderNameById=new Map(folders.map(f=>[f.id, svTrim(f.name)]));
    const map=new Map();
    for(const s of stories){
      const fname=(s.folderId&&folderNameById.get(s.folderId))||svTrim(s.folder)||'';
      const key=fname?'f:'+fname:'__none__';
      if(!map.has(key)) map.set(key,{key,name:fname,label:fname||'폴더 없음',items:[]});
      map.get(key).items.push(s);
    }
    const order=new Map();
    folders.forEach((f,i)=>{ const nm=svTrim(f.name); if(nm&&!order.has(nm)) order.set(nm,i); });
    const groups=[...map.values()];
    groups.sort((a,b)=>{
      if(a.key==='__none__'&&b.key!=='__none__') return 1;
      if(b.key==='__none__'&&a.key!=='__none__') return -1;
      if(a.key==='__none__'&&b.key==='__none__') return 0;
      const ai=order.has(a.name)?order.get(a.name):99999, bi=order.has(b.name)?order.get(b.name):99999;
      if(ai!==bi) return ai-bi;
      return a.name.localeCompare(b.name,'ko');
    });
    return groups;
  }
  function svCharGroupName(c){ return svTrim(c&&c.group); }
  function svManagedCharGroupNames(pid){
    return (Array.isArray(db.characterGroups)?db.characterGroups:[])
      .filter(g=>g&&g.project===pid&&svTrim(g.name))
      .slice()
      .sort((a,b)=>(Number(a.created)||0)-(Number(b.created)||0)||svTrim(a.name).localeCompare(svTrim(b.name),'ko'))
      .map(g=>svTrim(g.name));
  }
  function svCharGroups(chars, pid){
    const map=new Map();
    for(const c of chars){
      const name=svCharGroupName(c);
      const key=name?'g:'+name:'__none__';
      if(!map.has(key)) map.set(key,{key,name,label:name||'그룹 없음',items:[]});
      map.get(key).items.push(c);
    }
    const managed=svManagedCharGroupNames(pid||currentProjectId);
    const order=new Map(managed.map((n,i)=>[n,i]));
    const groups=[...map.values()];
    groups.sort((a,b)=>{
      if(a.key==='__none__'&&b.key!=='__none__') return 1;
      if(b.key==='__none__'&&a.key!=='__none__') return -1;
      if(a.key==='__none__'&&b.key==='__none__') return 0;
      const ai=order.has(a.name)?order.get(a.name):99999, bi=order.has(b.name)?order.get(b.name):99999;
      if(ai!==bi) return ai-bi;
      return a.name.localeCompare(b.name,'ko');
    });
    return groups;
  }
  function svSortItems(arr){
    const a=[...arr];
    if(state.sort==='oldest') a.sort((x,y)=>(x.createdAt||0)-(y.createdAt||0)||(x.updatedAt||0)-(y.updatedAt||0));
    else if(state.sort==='category') a.sort((x,y)=>(CAT_ORDER[x.category]??9)-(CAT_ORDER[y.category]??9)||(y.updatedAt||0)-(x.updatedAt||0));
    else if(state.sort==='text') a.sort((x,y)=>String(x.text||'').localeCompare(String(y.text||''),'ko'));
    else a.sort((x,y)=>(y.updatedAt||0)-(x.updatedAt||0)||(y.createdAt||0)-(x.createdAt||0));
    return a;
  }
  function svItemMatches(n, q){
    if(state.category!=='all'&&n.category!==state.category) return false;
    if(!q) return true;
    const parts=[n.text,n.label,n.memo,(n.tags||[]).join(' '),n.sourceExcerpt,CATS[n.category]||''];
    if(n.sourceStoryId) parts.push(svStoryLabel(n.sourceStoryId));
    for(const id of (n.characterIds||[])) parts.push(svCharName(id));
    return parts.join(' ').toLowerCase().includes(q);
  }
  function svFilteredSorted(){
    const pid=currentProjectId; if(!pid) return [];
    const q=svTrim(state.query).toLowerCase();
    return svSortItems(svItemsOf(pid).filter(n=>svItemMatches(n,q)));
  }

  /* ------------------------------------------------------------------ *
   *  상단 모드 탭 [장문 보관함] | [문장 보관함] + 패널 구성
   * ------------------------------------------------------------------ */
  function svHeadOf(host){
    return host.querySelector(':scope > .toolbar.svHead')||host.querySelector(':scope > .toolbar.storyHeadingRow')||host.querySelector(':scope > .toolbar');
  }
  function svEnsureChrome(){
    const host=document.getElementById('projectStories');
    if(!host) return null;
    if(!svCanUse()) return null;
    const head=svHeadOf(host);
    if(head) head.classList.add('svHead');
    let tabs=host.querySelector(':scope > .svModeTabs');
    if(!tabs){
      tabs=document.createElement('div');
      tabs.className='svModeTabs'; tabs.setAttribute('role','tablist'); tabs.setAttribute('aria-label','장문 화면 전환');
      tabs.innerHTML=`<button type="button" class="svModeTab" role="tab" data-sv-mode="list" aria-selected="true" onclick="svSetMode('list')">장문 보관함</button><button type="button" class="svModeTab" role="tab" data-sv-mode="vault" aria-selected="false" onclick="svSetMode('vault')">문장 보관함</button>`;
      if(head&&head.parentElement===host) head.insertAdjacentElement('afterend',tabs);
      else host.insertBefore(tabs,host.firstChild);
    }
    let panel=host.querySelector(':scope > #svPanel');
    if(!panel){
      panel=document.createElement('div');
      panel.id='svPanel'; panel.className='svPanel';
      panel.innerHTML=`<div class="svCatStrip" role="tablist" aria-label="문장 분류 필터">`+[['all','전체'],...CAT_KEYS.map(k=>[k,CATS[k]])].map(([k,l])=>`<button type="button" data-sv-cat="${k}" onclick="svSetCategory('${k}')">${l}</button>`).join('')+`</div>
        <div class="svToolbar">
          <input id="svSearch" class="search" placeholder="문장/라벨/태그/메모/장문/캐릭터 검색..." oninput="svSetQuery(this.value)">
          <select id="svSort" onchange="svSetSort(this.value)" aria-label="문장 정렬"><option value="latest">최신순</option><option value="category">분류순</option><option value="text">본문순</option><option value="oldest">오래된순</option></select>
        </div>
        <div class="svActionRow">
          <button type="button" class="primary svAddBtn" onclick="svNewItem()">+ 문장 추가</button>
          <button type="button" id="svExportTxt" onclick="svExportList('txt')">TXT 내보내기</button>
          <button type="button" id="svExportPdf" onclick="svExportList('pdf')">PDF 내보내기</button>
        </div>
        <div id="svList" class="svList"></div>`;
      host.appendChild(panel);
      const search=document.getElementById('svSearch'); if(search&&state.query) search.value=state.query;
      const sortSel=document.getElementById('svSort'); if(sortSel) sortSel.value=state.sort;
    }
    return panel;
  }

  function svApplyHeader(){
    const host=document.getElementById('projectStories'); if(!host) return;
    const head=svHeadOf(host);
    const h3=head?head.querySelector('h3'):null;
    const count=document.getElementById('storiesCount');
    if(state.mode==='list'){
      if(h3){
        const cur=svTrim(h3.textContent);
        if(cur&&cur!=='문장 보관함') state.origHeaderTitle=cur;
        const wanted=state.origHeaderTitle||'장문';
        if(cur!==wanted) h3.textContent=wanted;
      }
      if(count){
        const cur=String(count.textContent||'');
        if(!cur.includes('아까운 대사와 묘사를')) state.origHeaderCount=cur;
        if(state.origHeaderCount!=null&&cur!==state.origHeaderCount) count.textContent=state.origHeaderCount;
      }
    }else{
      if(h3){
        if(!state.origHeaderTitle) state.origHeaderTitle=svTrim(h3.textContent)||'장문';
        const wanted='문장 보관함';
        if(svTrim(h3.textContent)!==wanted) h3.textContent=wanted;
      }
      if(count&&currentProjectId){
        const n=svItemsOf(currentProjectId).length;
        const desc=`이 프로젝트에 ${n}개 · 아까운 대사와 묘사를 모아 두고 원본 장문과 연결합니다.`;
        if(count.textContent!==desc) count.textContent=desc;
      }
    }
    const back=document.getElementById('studioWorkspaceBack');
    if(back){
      const view=document.getElementById('projectView');
      const detail=!!(view&&view.classList.contains('studioWorkspaceDetail')&&host.classList.contains('studioWorkspaceActive'));
      if(detail&&state.mode==='vault'){
        if(!state.backTextSaved){ state.origBackText=back.textContent; state.backTextSaved=true; }
        if(back.textContent!=='← 장문 보관함') back.textContent='← 장문 보관함';
      }else if(state.backTextSaved){
        if(state.origBackText&&back.textContent!==state.origBackText) back.textContent=state.origBackText;
        state.backTextSaved=false;
      }
    }
  }

  function svApplyModeUi(){
    const host=document.getElementById('projectStories'); if(!host) return;
    if(!svCanUse()){ host.classList.remove('svVaultMode'); return; }
    svEnsureChrome();
    const head=svHeadOf(host); if(head) head.classList.add('svHead');
    host.classList.toggle('svVaultMode',state.mode==='vault');
    const panel=host.querySelector(':scope > #svPanel');
    if(panel){ panel.classList.toggle('hidden',state.mode!=='vault'); panel.style.display=state.mode==='vault'?'':'none'; }
    const tabs=host.querySelector(':scope > .svModeTabs');
    if(tabs){
      tabs.querySelectorAll('.svModeTab').forEach(btn=>{
        const on=btn.getAttribute('data-sv-mode')===state.mode;
        btn.classList.toggle('active',on);
        btn.setAttribute('aria-selected',on?'true':'false');
      });
    }
    svApplyHeader();
  }

  function svSetMode(mode){
    const next=mode==='vault'?'vault':'list';
    try{ svCancelSelection(); }catch(_){ }
    state.mode=next;
    if(next!=='vault'){ window.__svReturnStory=null; }
    svApplyModeUi();
    if(next==='vault') svRender();
    return next;
  }
  window.svSetMode=svSetMode;

  /* ------------------------------------------------------------------ *
   *  카드 / 목록 렌더
   * ------------------------------------------------------------------ */
  function svStoryPillHtml(id){
    const story=getDoc('stories',id);
    if(!story) return '';
    return `<button type="button" class="linkChip svStoryPill" data-sv-story-id="${esc(id)}" onclick="event.stopPropagation();svOpenStory('${esc(id)}')">${esc(svStoryLabel(id))}</button>`;
  }
  function svCharPillHtml(id){
    const c=getDoc('characters',id);
    if(!c) return '';
    return `<button type="button" class="linkChip svCharPill" data-sv-char-id="${esc(id)}" onclick="event.stopPropagation();svOpenCharacter('${esc(id)}')">${esc(svCharName(id))}</button>`;
  }
  function svCardHtml(n){
    const cat=CATS[n.category]||CATS.dialogue;
    const label=svDisplayLabel(n);
    const storyId=n.sourceStoryId&&getDoc('stories',n.sourceStoryId)?n.sourceStoryId:'';
    const chars=(n.characterIds||[]).filter(id=>!!getDoc('characters',id));
    const tagLine=(n.tags||[]).length?`<div class="svCardTags">태그: ${n.tags.map(t=>esc(t)).join(', ')}</div>`:'';
    const foot=(storyId||chars.length)?`<div class="svCardFoot">${storyId?svStoryPillHtml(storyId):''}${chars.map(svCharPillHtml).join('')}</div>`:'';
    return `<div class="item svCard svCat-${esc(n.category)}" data-sv-id="${esc(n.id)}" onclick="svOpenDetail('${esc(n.id)}')">
      <div class="svCardMeta"><span class="svCatLabel">${esc(cat)}</span>${label?`<span class="svMetaSep">·</span><span class="svCardLabel">${esc(label)}</span>`:''}</div>
      <div class="svCardText">${esc(n.text||'')}</div>
      ${tagLine}${foot}
    </div>`;
  }

  function svRender(){
    const panel=svEnsureChrome(); if(!panel) return;
    const pid=currentProjectId; if(!pid) return;
    const all=svItemsOf(pid);
    const strip=panel.querySelector('.svCatStrip');
    if(strip) strip.querySelectorAll('button').forEach(b=>b.classList.toggle('active',(b.getAttribute('data-sv-cat')||'all')===state.category));
    const sortSel=document.getElementById('svSort'); if(sortSel) sortSel.value=state.sort;
    const search=document.getElementById('svSearch'); if(search&&search.value!==state.query) search.value=state.query;
    const list=document.getElementById('svList');
    if(list){
      const filtered=svFilteredSorted();
      if(!all.length){
        list.innerHTML='<div class="empty">아직 담아 둔 문장이 없습니다.<div class="svEmptyActions"><button type="button" class="primary" onclick="svNewItem()">+ 문장 추가</button></div></div>';
      }else if(!filtered.length){
        list.innerHTML='<div class="empty">조건에 맞는 문장이 없습니다.</div>';
      }else{
        list.innerHTML=filtered.map(svCardHtml).join('');
      }
      try{ svDecorateBulkCards(list); }catch(_){ }
      try{ if(svHasSelection()) updateBulkUI(); }catch(_){ }
    }
    svApplyHeader();
  }
  window.svSetCategory=function(c){ try{ svCancelSelection(); }catch(_){ } state.category=(CAT_KEYS.includes(c)||c==='all')?c:'all'; svRender(); };
  window.svSetQuery=function(q){ try{ svCancelSelection(); }catch(_){ } state.query=String(q==null?'':q); svRender(); };
  window.svSetSort=function(s){ try{ svCancelSelection(); }catch(_){ } state.sort=['latest','oldest','category','text'].includes(s)?s:'latest'; svRender(); };

  /* ------------------------------------------------------------------ *
   *  피커(원본 장문 · 관련 캐릭터) — v2.5.7 패턴
   * ------------------------------------------------------------------ */
  document.addEventListener('toggle',function(e){
    const group=e.target;
    if(!group||!group.matches) return;
    if(group.matches('details.svCharGroup')&&group.closest&&group.closest('#svCharResults')){
      const search=document.getElementById('svCharSearch');
      if(search&&svTrim(search.value)) return;
      const key=group.getAttribute('data-sv-char-group-key')||'';
      if(!(state.charPickerOpen instanceof Set)) state.charPickerOpen=new Set();
      if(group.open) state.charPickerOpen.add(key); else state.charPickerOpen.delete(key);
      return;
    }
    if(group.matches('details.svPickGroup')&&group.closest&&group.closest('#svStoryResults')){
      const search=document.getElementById('svStorySearch');
      if(search&&svTrim(search.value)) return;
      const key=group.getAttribute('data-sv-pick-group')||'';
      if(!(state.storyPickerOpen instanceof Set)) state.storyPickerOpen=new Set();
      if(group.open) state.storyPickerOpen.add(key); else state.storyPickerOpen.delete(key);
    }
  },true);

  function svAutoFilter(list, q){
    if(!list) return 0;
    if(!(list.__svAutoOpened instanceof Set)) list.__svAutoOpened=new Set();
    const autoOpened=list.__svAutoOpened;
    let visibleTotal=0;
    list.querySelectorAll('.svPickRow').forEach(row=>{
      const hay=String(row.getAttribute('data-sv-pick-text')||'');
      const show=!q||hay.includes(q);
      row.style.display=show?'':'none';
      if(show) visibleTotal++;
    });
    list.querySelectorAll('details.svPickGroup').forEach(group=>{
      const rows=[...group.querySelectorAll('.svPickRow')];
      const visible=rows.filter(row=>row.style.display!=='none').length;
      const hasNone=!!group.querySelector('.checkRow[data-sv-none-row]');
      const show=visible>0||(!q&&hasNone);
      group.style.display=show?'':'none';
      const key=group.getAttribute('data-sv-pick-group')||'';
      if(q&&visible>0){
        if(!group.hasAttribute('open')){ group.setAttribute('open',''); autoOpened.add(key); }
      }else if(!q&&autoOpened.has(key)){
        group.removeAttribute('open'); autoOpened.delete(key);
      }
    });
    const empty=list.querySelector('.svPickNoResult');
    if(empty) empty.classList.toggle('hidden', !q||visibleTotal>0);
    return visibleTotal;
  }
  window.svFilterStoryPicker=function(q){
    const list=document.getElementById('svStoryResults'); if(!list) return;
    svAutoFilter(list, svTrim(q).toLowerCase());
  };
  window.svFilterPicker=svFilterStoryPicker;

  function svUpdatePickerCounts(){
    const card=document.getElementById('modalCard');
    if(!card) return;
    // 원본 장문(단일 선택)
    const storyPicker=card.querySelector('[data-sv-picker="story"]');
    if(storyPicker){
      const total=Number(storyPicker.getAttribute('data-sv-pick-total'))||0;
      const checked=card.querySelector('input[name="svSourceStory"]:checked');
      const selectedId=checked?checked.value:'';
      const el=document.getElementById('svStoryCount');
      if(el) el.textContent=(selectedId?'1편 선택':'연결 없음')+` · 전체 ${total}편`;
      storyPicker.querySelectorAll('details.svPickGroup').forEach(group=>{
        const picked=group.querySelectorAll('input[name="svSourceStory"]:checked').length;
        const badge=group.querySelector('[data-sv-pick-group-pick]');
        if(!badge) return;
        badge.textContent=picked?'1개 선택':'';
        badge.classList.toggle('has-pick',picked>0);
      });
    }
    // 관련 캐릭터(다중 선택)
    const charPicker=card.querySelector('[data-sv-char-picker]');
    if(charPicker){
      const total=Number(charPicker.getAttribute('data-sv-char-total'))||0;
      const selected=card.querySelectorAll('#svSelectedChars [data-sv-char-id]').length;
      const el=document.getElementById('svCharCount');
      if(el) el.textContent=`${selected}명 선택 · 전체 ${total}명`;
    }
  }
  window.svUpdatePickerCounts=svUpdatePickerCounts;

  function svStoryPickerHtml(selectedId){
    const stories=svProjectStoriesSorted(currentProjectId);
    const selectedSet=new Set(selectedId?[selectedId]:[]);
    const selectedCount=stories.filter(s=>selectedSet.has(s.id)).length;
    const groups=svStoryGroups(stories,currentProjectId);
    const groupHtml=groups.map(g=>{
      const rows=g.items.map(s=>{
        const text=svStoryLabel(s.id)+' '+g.name+' '+svTrim(s.writingType)+' '+svTrim(s.tags);
        return `<label class="checkRow svPickRow" data-sv-pick-text="${esc(text.toLowerCase())}" data-sv-story-group="${esc(g.key)}"><input type="radio" name="svSourceStory" value="${esc(s.id)}" ${selectedSet.has(s.id)?'checked':''} onchange="svUpdatePickerCounts()"><span>${esc(svStoryLabel(s.id))}</span></label>`;
      }).join('');
      const picked=g.items.filter(s=>selectedSet.has(s.id)).length;
      return `<details class="svPickGroup" data-sv-pick-group="${esc(g.key)}">`
        +`<summary class="svPickGroupHead"><span class="svPickGroupName"><b>${esc(g.label)}</b></span>`
        +`<span class="svPickGroupMeta"><span class="svPickGroupPick${picked?' has-pick':''}" data-sv-pick-group-pick>${picked?'1개 선택':''}</span><span class="svPickGroupCount">${g.items.length}편</span></span></summary>`
        +`<div class="svPickGroupRows">${rows}</div>`
        +`</details>`;
    }).join('');
    const noneRow=`<label class="checkRow svPickRow svPickNoneRow" data-sv-none-row="1" data-sv-pick-text="연결 없음"><input type="radio" name="svSourceStory" value="" ${selectedCount?'':'checked'} onchange="svUpdatePickerCounts()"><span>연결 없음</span></label>`;
    const listHtml=stories.length
      ? noneRow+groupHtml+'<div class="svPickerEmpty svPickNoResult hidden">검색 결과가 없습니다.</div>'
      : '<div class="svPickerEmpty">등록된 장문이 없습니다.</div>';
    return `<details class="svPickerBox" id="svStoryPicker" data-sv-picker="story" data-sv-pick-total="${stories.length}">`
      +`<summary class="svPickerSummary"><span class="svPickerSummaryText"><b>원본 장문</b><span class="svPickerCount" id="svStoryCount">${selectedCount?'1편 선택':'연결 없음'} · 전체 ${stories.length}편</span><span class="meta svPickerHint">탭하여 열기</span></span></summary>`
      +`<div class="svPickerBody">`
      +`<div class="svPickerScroll" data-sv-picker-scroll>`
      +`<div class="svPickerSticky">`
      +`<div class="meta">문장의 출처가 되는 장문을 고릅니다.</div>`
      +`<input id="svStorySearch" class="svPickerSearch" placeholder="장문 제목 / 폴더 검색..." oninput="svFilterStoryPicker(this.value)">`
      +`</div>`
      +`<div id="svStoryResults" class="svPickerList">${listHtml}</div>`
      +`</div>`
      +`</div></details>`;
  }

  function svCharChipHtml(c){
    return `<span class="svCharChip" data-sv-char-id="${esc(c.id)}">${esc(c.name||'이름 없음')}<button type="button" aria-label="관련 캐릭터 빼기" onclick="svRemoveRelatedChar('${esc(c.id)}')">×</button></span>`;
  }
  function svCharCandidateHtml(selectedIds, query){
    const pickedIds=Array.isArray(selectedIds)?selectedIds:[];
    const q=svTrim(query).toLowerCase();
    const chars=(db.characters||[]).filter(c=>c&&c.project===currentProjectId);
    if(!chars.length) return '<div class="svPickerEmpty">등록된 캐릭터가 없습니다.</div>';
    const list=chars.filter(c=>!q||[c.name,c.alias,c.role].map(x=>String(x||'')).join(' ').toLowerCase().includes(q));
    if(!list.length) return '<div class="svPickerEmpty">검색 결과가 없습니다.</div>';
    const groups=svCharGroups(list,currentProjectId);
    const openSet=(state.charPickerOpen instanceof Set)?state.charPickerOpen:new Set();
    return groups.map(g=>{
      const picked=g.items.filter(c=>pickedIds.includes(c.id)).length;
      const isOpen=!!q||openSet.has(g.key);
      const rows=g.items.map(c=>`<button type="button" class="svCharCandidate ${pickedIds.includes(c.id)?'active':''}" data-sv-char-candidate="${esc(c.id)}" data-sv-char-group="${esc(g.key)}" onclick="svAddRelatedChar('${esc(c.id)}')"><span><b>${esc(c.name||'이름 없음')}</b>${c.role?` <span class="meta">${esc(c.role)}</span>`:''}</span><span class="svCharAdd">+</span></button>`).join('');
      return `<details class="svCharGroup" data-sv-char-group-key="${esc(g.key)}"${isOpen?' open':''}>`
        +`<summary class="svCharGroupHead"><span class="svCharGroupName"><b>${esc(g.label)}</b></span>`
        +`<span class="svCharGroupMeta"><span class="svCharGroupPick${picked?' has-pick':''}" data-sv-char-group-pick>${picked?`${picked}명 선택`:''}</span><span class="svCharGroupCount">${g.items.length}명</span></span></summary>`
        +`<div class="svCharGroupRows">${rows}</div>`
        +`</details>`;
    }).join('');
  }
  function svSelectedCharIds(){
    return [...document.querySelectorAll('#svSelectedChars [data-sv-char-id]')].map(el=>el.getAttribute('data-sv-char-id')).filter(Boolean);
  }
  function svRenderCharPickerDom(ids, q){
    const sel=document.getElementById('svSelectedChars');
    if(sel){
      const chars=ids.map(id=>getDoc('characters',id)).filter(Boolean);
      sel.innerHTML=chars.length?chars.map(svCharChipHtml).join(''):'<span class="svPickerEmpty">선택된 캐릭터가 없습니다.</span>';
    }
    const res=document.getElementById('svCharResults');
    if(res) res.innerHTML=svCharCandidateHtml(ids,q);
    try{ svUpdatePickerCounts(); }catch(_){ }
  }
  window.svAddRelatedChar=function(id){
    if(!getDoc('characters',id)) return;
    const ids=svSelectedCharIds();
    if(ids.includes(id)) return;
    ids.push(id);
    svRenderCharPickerDom(ids, document.getElementById('svCharSearch')?.value||'');
  };
  window.svRemoveRelatedChar=function(id){
    const ids=svSelectedCharIds().filter(x=>x!==id);
    svRenderCharPickerDom(ids, document.getElementById('svCharSearch')?.value||'');
  };
  window.svFilterCharPicker=function(q){ svRenderCharPickerDom(svSelectedCharIds(), String(q||'')); };

  function svCharPickerHtml(selectedIds){
    const allChars=(db.characters||[]).filter(c=>c&&c.project===currentProjectId);
    const selectedSet=new Set(selectedIds||[]);
    const chars=allChars.filter(c=>selectedSet.has(c.id));
    return `<details class="svPickerBox" id="svCharPicker" data-sv-char-picker="1" data-sv-char-total="${allChars.length}">`
      +`<summary class="svPickerSummary"><span class="svPickerSummaryText"><b>관련 캐릭터</b><span class="svPickerCount" id="svCharCount">${chars.length}명 선택 · 전체 ${allChars.length}명</span><span class="meta svPickerHint">탭하여 열기</span></span></summary>`
      +`<div class="svPickerBody">`
      +`<div id="svSelectedChars" class="svCharSelected">${chars.length?chars.map(svCharChipHtml).join(''):'<span class="svPickerEmpty">선택된 캐릭터가 없습니다.</span>'}</div>`
      +`<div class="svPickerScroll" data-sv-picker-scroll>`
      +`<div class="svPickerSticky">`
      +`<div class="meta">문장과 관련된 캐릭터(화자·등장인물)를 골라 둡니다.</div>`
      +`<input id="svCharSearch" class="svPickerSearch" placeholder="캐릭터 이름 검색..." oninput="svFilterCharPicker(this.value)">`
      +`</div>`
      +`<div id="svCharResults" class="svCharResults">${svCharCandidateHtml(selectedIds||[],'')}</div>`
      +`</div>`
      +`</div></details>`;
  }

  /* ------------------------------------------------------------------ *
   *  추가 / 수정 / 삭제 / 상세
   * ------------------------------------------------------------------ */
  function svReopenAfterCapture(cap){
    if(!cap) return;
    try{
      if(cap.kind==='reader'&&typeof window.openLongReader==='function') window.openLongReader('stories',cap.storyId);
      else if(cap.kind==='detail'&&typeof window.viewDoc==='function') window.viewDoc('stories',cap.storyId);
    }catch(_){ }
  }
  window.svNewItem=function(id, prefill){
    const existing=id?getDoc(KIND,id):null;
    state.charPickerOpen=new Set();
    state.storyPickerOpen=new Set();
    state.returnScroll=state.returnScroll||0;
    svHideFloat();
    const pf=(!existing&&prefill&&typeof prefill==='object')?prefill:{};
    const x=existing||{
      id:uid(),project:currentProjectId,projectId:currentProjectId,
      category:CAT_KEYS.includes(pf.category)?pf.category:'dialogue',
      text:pf.text||'',label:'',
      sourceStoryId:pf.sourceStoryId||'',
      sourceExcerpt:pf.sourceExcerpt||'',
      characterIds:Array.isArray(pf.characterIds)?[...pf.characterIds]:[],
      memo:'',tags:[]
    };
    const catOpts=CAT_KEYS.map(k=>`<option value="${k}" ${(CAT_KEYS.includes(x.category)?x.category:'dialogue')===k?'selected':''}>${CATS[k]}</option>`).join('');
    openModal(`<div class="stack svEditor">
      <h2>${existing?'문장 수정':'새 문장'}</h2>
      <div class="meta">분류</div>
      <select id="svCategory" aria-label="분류">${catOpts}</select>
      <textarea id="svText" placeholder="보관할 문장 · 대사 · 묘사 · 독백">${esc(x.text||'')}</textarea>
      <input id="svLabel" placeholder="보조 라벨 (예: 배경, 아카데미편, 캐릭터명 · 선택)" value="${esc(x.label||'')}">
      <input id="svTags" placeholder="태그 (쉼표로 구분 · 예: 이별, 재회)" value="${esc((x.tags||[]).join(', '))}">
      <textarea id="svMemo" placeholder="작가 메모 (선택)">${esc(x.memo||'')}</textarea>
      <input id="svSourceExcerpt" placeholder="출처 맥락 (선택 · 원본 장문에서 자동으로 채워집니다)" value="${esc(x.sourceExcerpt||'')}">
      ${svStoryPickerHtml(x.sourceStoryId||'')}
      ${svCharPickerHtml(x.characterIds||[])}
      <div class="right">${existing?`<button type="button" class="danger" onclick="svDeleteItem('${esc(x.id)}')">삭제</button>`:''}<button type="button" onclick="svCancelEditor()">닫기</button><button type="button" class="primary" onclick="svSaveItem('${esc(x.id)}')">저장</button></div>
    </div>`);
    try{ svUpdatePickerCounts(); }catch(_){ }
  };
  window.svEditItem=function(id){ if(getDoc(KIND,id)) window.svNewItem(id); };

  window.svSaveItem=function(id){
    const text=String(document.getElementById('svText')?.value||'').trim();
    if(!text){ alert('문장을 입력해 주세요.'); return; }
    const old=getDoc(KIND,id)||{};
    const catVal=document.getElementById('svCategory')?.value;
    const category=CAT_KEYS.includes(catVal)?catVal:'dialogue';
    const label=svTrim(document.getElementById('svLabel')?.value).slice(0,80);
    const memo=String(document.getElementById('svMemo')?.value||'');
    const sourceExcerpt=String(document.getElementById('svSourceExcerpt')?.value||'');
    const checked=document.querySelector('#modalCard input[name="svSourceStory"]:checked');
    const sourceStoryId=checked&&checked.value&&getDoc('stories',checked.value)?checked.value:'';
    const characterIds=svSelectedCharIds().filter(cid=>!!getDoc('characters',cid));
    const tags=[...new Set(String(document.getElementById('svTags')?.value||'').split(',').map(s=>s.trim()).filter(Boolean))];
    const siblings=svItemsOf(currentProjectId).filter(x=>x.id!==id);
    const keepOrder=old.manualOrder!=null;
    const manualOrder=keepOrder?Number(old.manualOrder)||0:(siblings.length?Math.max(...siblings.map(x=>Number(x.manualOrder)||0))+1:0);
    const item={
      ...old,id,project:currentProjectId,projectId:currentProjectId,
      category,text,label,sourceStoryId,sourceExcerpt,characterIds,memo,tags,
      createdAt:old.createdAt||Date.now(),updatedAt:Date.now(),manualOrder
    };
    if(!Array.isArray(db.sentenceVault)) db.sentenceVault=[];
    const i=db.sentenceVault.findIndex(x=>x.id===id);
    if(i>=0) db.sentenceVault[i]=item; else db.sentenceVault.push(item);
    persist();
    const cap=state.captureReturn; state.captureReturn=null;
    svHideFloat();
    closeModal();
    svApplyModeUi();
    if(state.mode==='vault') svRender();
    svReopenAfterCapture(cap);
  };
  window.svCancelEditor=function(){
    const cap=state.captureReturn; state.captureReturn=null;
    svHideFloat();
    closeModal();
    svReopenAfterCapture(cap);
  };

  window.svDeleteItem=function(id){
    const n=getDoc(KIND,id); if(!n) return;
    // v2.5.3 패턴: 다른 항목들과 같은 휴지통 이동(소프트 삭제)
    if(typeof window.trashItem==='function'){ window.trashItem(KIND,id); return; }
    if(!confirm('휴지통으로 이동하시겠습니까?')) return;
    if(!Array.isArray(db.trash)) db.trash=[];
    db.trash.unshift({id:uid(),kind:KIND,data:n,deletedAt:Date.now()});
    db.sentenceVault=(db.sentenceVault||[]).filter(x=>x.id!==id);
    persist(); closeModal();
    try{ if(typeof renderAll==='function') renderAll(); else svRender(); }catch(_){ svRender(); }
  };

  function svLegacyCopy(text){
    try{
      const ta=document.createElement('textarea');
      ta.value=text; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.left='-9999px'; ta.style.opacity='0';
      document.body.appendChild(ta); ta.select();
      const ok=document.execCommand&&document.execCommand('copy');
      ta.remove();
      alert(ok?'문장을 복사했습니다.':'문장을 복사하지 못했습니다.');
    }catch(_){ alert('문장을 복사하지 못했습니다.'); }
  }
  window.svCopyText=function(id){
    const n=getDoc(KIND,id); if(!n) return;
    const text=String(n.text||'');
    try{
      if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){
        navigator.clipboard.writeText(text).then(()=>alert('문장을 복사했습니다.'),()=>svLegacyCopy(text));
        return;
      }
    }catch(_){ }
    svLegacyCopy(text);
  };

  window.svOpenDetail=function(id){
    const n=getDoc(KIND,id); if(!n) return;
    const cat=CATS[n.category]||CATS.dialogue;
    const label=svDisplayLabel(n);
    const storyId=n.sourceStoryId&&getDoc('stories',n.sourceStoryId)?n.sourceStoryId:'';
    const chars=(n.characterIds||[]).map(cid=>({id:cid,doc:getDoc('characters',cid)})).filter(o=>o.doc);
    const charBlock=chars.length?`<div class="detailSection"><div class="detailLabel">관련 캐릭터</div><div class="svDetailChars">${chars.map(o=>`<div class="svCharRow"><span>${esc(svTrim(o.doc.name)||'이름 없음')}</span><button type="button" class="svCharProfileBtn" data-sv-char-profile="${esc(o.id)}" onclick="svOpenCharacter('${esc(o.id)}')">프로필</button></div>`).join('')}</div></div>`:'';
    const tagChips=(n.tags||[]).length?`<div class="chips">${tags(n.tags.join(', '))}</div>`:'';
    openModal(`<div class="stack svDetail">
      <div class="detailHead"><div style="min-width:0"><div class="svDetailBadgeRow"><span class="svCatBadge svCat-${esc(n.category)}">${esc(cat)}</span>${label?`<span class="svDetailBadgeLabel">${esc(label)}</span>`:''}</div><div class="detailMeta">${esc(fmt(n.updatedAt||n.createdAt))}</div></div></div>
      <div class="detailSection"><div class="detailLabel">문장</div><div class="detailBody svDetailText">${esc(n.text||'')}</div></div>
      ${storyId?`<div class="detailSection"><div class="detailLabel">원본 장문</div><div class="chips">${svStoryPillHtml(storyId)}</div></div>`:''}
      ${n.sourceExcerpt?`<div class="detailSection"><div class="detailLabel">출처 맥락</div><div class="detailBody svExcerpt">${esc(n.sourceExcerpt)}</div></div>`:''}
      ${charBlock}
      ${n.memo?`<div class="detailSection"><div class="detailLabel">메모</div><div class="detailBody">${esc(n.memo)}</div></div>`:''}
      ${tagChips}
      <div class="detailFooter svDetailFooter">
        <button type="button" onclick="svCopyText('${esc(id)}')">복사</button>
        <button type="button" class="danger" onclick="svDeleteItem('${esc(id)}')">삭제</button>
        <button type="button" onclick="closeModal()">닫기</button>
        <button type="button" class="primary" onclick="svEditItem('${esc(id)}')">수정</button>
      </div>
    </div>`);
  };

  /* ------------------------------------------------------------------ *
   *  원본 장문 이동 / 돌아가기
   * ------------------------------------------------------------------ */
  function svScheduleStoryReturnButton(id){
    const run=()=>{
      if(window.__svReturnStory!==id) return;
      const card=document.getElementById('modalCard'); if(!card) return;
      const stack=card.querySelector(':scope > .stack'); if(!stack) return;
      if(stack.querySelector(':scope > .svReturnBtn')) return;
      const btn=document.createElement('button');
      btn.type='button'; btn.className='svReturnBtn'; btn.textContent='← 문장 보관함으로 돌아가기';
      btn.onclick=function(){ window.svReturnToVault(); };
      stack.prepend(btn);
    };
    try{ run(); }catch(_){ }
    [40,140,320,600].forEach(ms=>setTimeout(()=>{ try{ run(); }catch(_){ } },ms));
  }
  window.svOpenStory=function(storyId){
    if(!getDoc('stories',storyId)){ alert('원본 장문을 찾을 수 없습니다.'); return; }
    window.__svReturnStory=storyId;
    try{ state.returnScroll=Math.max(0,Math.round(window.scrollY||0)); }catch(_){ }
    try{ window.viewDoc('stories',storyId); }catch(_){ }
    svScheduleStoryReturnButton(storyId);
  };
  window.svReturnToVault=function(){
    window.__svReturnStory=null;
    try{ closeModal(); }catch(_){ }
    state.mode='vault';
    svApplyModeUi();
    svRender();
    try{ if(state.returnScroll) window.scrollTo(0,state.returnScroll); }catch(_){ }
  };
  window.svOpenCharacter=function(id){
    if(getDoc('characters',id)&&typeof window.viewDoc==='function') window.viewDoc('characters',id);
  };

  /* ------------------------------------------------------------------ *
   *  장문 상세/읽기 화면: 본문 선택 → 문장 보관함에 담기
   * ------------------------------------------------------------------ */
  let svLastSelection=null;
  let svActivating=false;
  let svActivateUntil=0;
  let svLastPickAt=0;
  let svFloatGuardsReady=false;
  function svFloatIsActivating(){ return svActivating||Date.now()<svActivateUntil; }
  function svFloatActivateStart(){ svActivating=true; }
  function svFloatActivateEnd(){ svActivating=false; svActivateUntil=Date.now()+700; }
  function svApplyFloatPosition(btn){
    if(!btn) return;
    try{
      const card=document.getElementById('modalCard');
      const foot=card?card.querySelector(':scope > .detailFooter.longDetailQuadActions'):null;
      if(foot){
        // v2.7.2: 장문 상세의 2×2 스티키 푸터(PDF/수정/TXT/닫기) 높이만큼 띄워 겹치지 않게 한다.
        let h=0;
        try{ h=Math.round(foot.getBoundingClientRect().height||0); }catch(_){ }
        if(h>0) btn.style.setProperty('--sv-footer-h',h+'px');
        else btn.style.removeProperty('--sv-footer-h');
        btn.classList.add('svFloatAboveFooter');
      }else{
        btn.classList.remove('svFloatAboveFooter');
        btn.style.removeProperty('--sv-footer-h');
      }
    }catch(_){ }
  }
  function svRunFloatPick(ev){
    if(ev){ try{ ev.preventDefault(); ev.stopPropagation(); }catch(_){ } }
    svFloatActivateEnd();
    const now=Date.now();
    // touchend 뒤 브라우저가 합성 click을 보내도 한 번만 실행한다.
    if(now-svLastPickAt<500) return;
    svLastPickAt=now;
    try{ window.svPickFromFloat(); }
    catch(err){
      try{ console.error(err); }catch(_){ }
      alert('문장을 저장 화면으로 옮기지 못했습니다.');
    }
  }
  function svEnsureFloat(){
    let btn=document.getElementById('svFloatPick');
    if(!btn){
      btn=document.createElement('button');
      btn.type='button'; btn.id='svFloatPick'; btn.className='svFloatPick hidden';
      btn.textContent='문장 보관함에 담기';
      // v2.7.2: touchstart에서 preventDefault하면 Android WebView가 합성 click을 취소해 버튼이 먹통이 되던 문제 수정.
      // 터치 중에는 플래그만 세워 선택이 풀려도 버튼을 숨기지 않고, touchend에서 바로 담기 동작을 실행한다.
      btn.addEventListener('touchstart',function(){ svFloatActivateStart(); },{passive:true});
      btn.addEventListener('touchend',function(ev){ svRunFloatPick(ev); },{passive:false});
      btn.addEventListener('touchcancel',function(){ svFloatActivateEnd(); },{passive:true});
      btn.addEventListener('mousedown',function(ev){ svFloatActivateStart(); try{ ev.preventDefault(); }catch(_){ } });
      btn.addEventListener('click',function(ev){ svRunFloatPick(ev); });
      document.body.appendChild(btn);
    }
    svSetupFloatGuards();
    return btn;
  }
  function svHideFloat(){
    const b=document.getElementById('svFloatPick'); if(b) b.classList.add('hidden');
    svLastSelection=null;
  }
  function svFindSelectionRoot(){
    const sel=window.getSelection?window.getSelection():null;
    if(!sel||!sel.rangeCount) return null;
    const r=sel.getRangeAt(0); if(r.collapsed) return null;
    const node=r.commonAncestorContainer;
    const el=node&&node.nodeType===1?node:(node&&node.parentElement);
    if(!el||!el.closest) return null;
    // v2.7.1: 선택을 허용한 장문 상세 본문/읽기 본문 안에서만 담기 버튼을 띄운다.
    const root=el.closest('.svSelectableBody,.svSelectableArticle,.detailBody[data-sv-story-id],.fix26P2Article[data-sv-story-id]');
    if(!root||!root.getAttribute('data-sv-story-id')) return null;
    const modal=document.getElementById('modal');
    if(!modal||modal.classList.contains('hidden')||modal.classList.contains('closing')) return null;
    const card=document.getElementById('modalCard');
    if(!card||!card.contains(root)) return null;
    const text=String(r.toString()||'').replace(/\u00a0/g,' ').trim();
    if(!text) return null;
    return {
      text,
      storyId:root.getAttribute('data-sv-story-id')||'',
      context:root.classList.contains('fix26P2Article')?'reader':'detail'
    };
  }
  function svCheckSelection(){
    try{
      const info=svFindSelectionRoot();
      const btn=svEnsureFloat();
      if(info&&info.storyId){
        svLastSelection={text:info.text,storyId:info.storyId,context:info.context,at:Date.now()};
        svApplyFloatPosition(btn);
        btn.classList.remove('hidden');
      }else if(!svFloatIsActivating()){
        // v2.7.2: 선택이 풀리면 즉시 숨긴다(예전 30초 유지/6초 연장 제거).
        svHideFloat();
      }
    }catch(_){ }
  }
  function svSetupFloatGuards(){
    if(svFloatGuardsReady) return;
    svFloatGuardsReady=true;
    try{
      const modal=document.getElementById('modal');
      if(modal&&typeof MutationObserver!=='undefined'){
        // #modal이 닫히기 시작(closing)하거나 hidden이 되면 즉시 숨긴다.
        new MutationObserver(function(){
          try{
            if(modal.classList.contains('hidden')||modal.classList.contains('closing')) svHideFloat();
            else if(svLastSelection&&!svFloatIsActivating()&&!svFindSelectionRoot()) svHideFloat();
          }catch(_){ }
        }).observe(modal,{attributes:true,attributeFilter:['class']});
      }
      const card=document.getElementById('modalCard');
      if(card&&typeof MutationObserver!=='undefined'){
        // 다른 화면(수정창·다른 상세 등)으로 내용이 바뀌면 장문 상세/읽기 본문이 사라지므로 즉시 숨긴다.
        new MutationObserver(function(){
          try{ if(!svFloatIsActivating()&&!svFindSelectionRoot()) svHideFloat(); }catch(_){ }
        }).observe(card,{childList:true});
      }
    }catch(_){ }
    try{
      const prevCloseSv=window.closeModal;
      if(typeof prevCloseSv==='function'&&!prevCloseSv.__svFloatWrapped){
        const wrappedClose=function(){ svHideFloat(); return prevCloseSv.apply(this,arguments); };
        wrappedClose.__svFloatWrapped=true;
        window.closeModal=wrappedClose;
        try{ if(typeof closeModal!=='undefined') closeModal=wrappedClose; }catch(_){ }
      }
    }catch(_){ }
    window.addEventListener('hashchange',function(){ svHideFloat(); });
    window.addEventListener('popstate',function(){ svHideFloat(); });
    window.addEventListener('pagehide',function(){ svHideFloat(); });
    document.addEventListener('visibilitychange',function(){ try{ if(document.hidden) svHideFloat(); }catch(_){ } });
    // 버튼 밖에서 손을 떼거나 터치가 취소되면 활성 플래그를 내린다.
    document.addEventListener('mouseup',function(){ if(svActivating) svFloatActivateEnd(); },true);
    document.addEventListener('touchcancel',function(){ if(svActivating) svFloatActivateEnd(); },true);
  }
  function svCaptureText(text, storyId, context){
    const clean=String(text||'').replace(/\u00a0/g,' ').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
    if(!clean){ alert('문장을 먼저 선택해 주세요.'); return false; }
    const story=getDoc('stories',storyId);
    const excerpt=svExcerptFor(story, clean);
    state.captureReturn=context==='reader'?{kind:'reader',storyId}:{kind:'detail',storyId};
    window.svNewItem(null,{text:clean,sourceStoryId:storyId||'',sourceExcerpt:excerpt,category:svGuessCategory(clean)});
    return true;
  }
  window.svPickFromFloat=function(){
    const info=svLastSelection;
    svHideFloat();
    if(!info) return alert('문장을 먼저 선택해 주세요.');
    return svCaptureText(info.text,info.storyId,info.context);
  };
  document.addEventListener('selectionchange',function(){ setTimeout(svCheckSelection,0); });
  document.addEventListener('mouseup',function(){ setTimeout(svCheckSelection,0); },true);
  document.addEventListener('touchend',function(){ setTimeout(svCheckSelection,0); },true);
  document.addEventListener('keyup',function(){ setTimeout(svCheckSelection,0); },true);

  function svInjectDetailSelectBar(card, storyId){
    if(!card||card.querySelector('.svDetailSelectHint')) return;
    const stack=card.querySelector(':scope > .stack'); if(!stack) return;
    const body=stack.querySelector('.detailBody'); if(!body) return;
    if(!svTrim(getDoc('stories',storyId)?.body)) return;
    body.setAttribute('data-sv-story-id',storyId);
    body.classList.add('svSelectableBody');
    const hint=document.createElement('div');
    hint.className='svSelectHint svDetailSelectHint';
    hint.textContent='본문에서 문장을 선택하면 [문장 보관함에 담기] 버튼이 나타납니다.';
    body.insertAdjacentElement('beforebegin',hint);
  }
  function svScheduleInjectDetailBar(storyId){
    const run=()=>{
      const card=document.getElementById('modalCard');
      if(!card||card.classList.contains('fix26P2ReaderCard')) return;
      const stack=card.querySelector(':scope > .stack'); if(!stack) return;
      if(!stack.querySelector('.detailTitle')) return;
      const title=svTrim(stack.querySelector('.detailTitle').textContent);
      if(title!==svStoryLabel(storyId)) return;
      svInjectDetailSelectBar(card,storyId);
    };
    try{ run(); }catch(_){ }
    [60,180,400].forEach(ms=>setTimeout(()=>{ try{ run(); }catch(_){ } },ms));
  }
  function svInjectReaderSelectBar(storyId){
    const card=document.getElementById('modalCard'); if(!card) return;
    const reader=card.querySelector('.fix26P2Reader'); if(!reader) return;
    const article=reader.querySelector('.fix26P2Article'); if(!article) return;
    const story=getDoc('stories',storyId); if(!story) return;
    article.setAttribute('data-sv-story-id',storyId);
    article.classList.add('svSelectableArticle');
    if(reader.querySelector('.svReaderSelectHint')) return;
    const hint=document.createElement('div');
    hint.className='svSelectHint svReaderSelectHint';
    hint.style.cssText='max-width:720px;margin:10px auto 0;';
    hint.textContent='본문에서 문장을 선택하면 [문장 보관함에 담기] 버튼이 나타납니다.';
    const related=reader.querySelector('.fix26P2Related');
    if(related) related.insertAdjacentElement('beforebegin',hint);
    else reader.appendChild(hint);
  }
  function svScheduleInjectReaderBar(storyId){
    const run=()=>{
      const card=document.getElementById('modalCard');
      if(!card||!card.classList.contains('fix26P2ReaderCard')) return;
      svInjectReaderSelectBar(storyId);
    };
    try{ run(); }catch(_){ }
    [80,200,380,600].forEach(ms=>setTimeout(()=>{ try{ run(); }catch(_){ } },ms));
  }

  /* viewDoc / openLongReader 래핑 */
  const prevViewDoc=window.viewDoc;
  window.viewDoc=async function(kind,id){
    const r=await prevViewDoc.apply(this,arguments);
    try{
      if(window.__svReturnStory&&(kind!=='stories'||id!==window.__svReturnStory)) window.__svReturnStory=null;
      if(kind==='stories'){
        if(window.__svReturnStory===id) svScheduleStoryReturnButton(id);
        svScheduleInjectDetailBar(id);
      }
    }catch(_){ }
    return r;
  };
  const prevOpenLongReader=window.openLongReader;
  if(typeof prevOpenLongReader==='function'){
    window.openLongReader=async function(kind,id){
      const r=await prevOpenLongReader.apply(this,arguments);
      try{ if(kind==='stories') svScheduleInjectReaderBar(id); }catch(_){ }
      return r;
    };
  }

  /* ------------------------------------------------------------------ *
   *  PDF / TXT 내보내기
   * ------------------------------------------------------------------ */
  function svCharsLabel(x){
    return (x.characterIds||[]).map(svCharName).filter(Boolean).join(', ');
  }
  function svStoryTitleOf(x){
    return x.sourceStoryId?svStoryLabel(x.sourceStoryId):'';
  }
  function svSortForExport(items){
    return [...items].sort((a,b)=>(CAT_ORDER[a.category]??9)-(CAT_ORDER[b.category]??9)||(Number(a.manualOrder)||0)-(Number(b.manualOrder)||0)||(a.createdAt||0)-(b.createdAt||0));
  }
  function svPdfEntryHtml(x){
    x=x||{};
    const cat=CATS[x.category]||CATS.dialogue;
    const label=svDisplayLabel(x);
    const storyTitle=svStoryTitleOf(x);
    const chars=svCharsLabel(x);
    const tagText=(x.tags||[]).join(', ')||'없음';
    const memo=svTrim(x.memo);
    const excerpt=svTrim(x.sourceExcerpt);
    const text=esc(String(x.text||'')).replace(/\n/g,'<br>');
    return `<div class="projectEntry svPdfEntry" data-pdf-sentence-id="${esc(x.id||'')}" data-pdf-sentence-category="${esc(x.category||'')}">`
      +`<div class="entryEyebrow">문장 보관함 · ${esc(cat)}</div>`
      +`<h3>${esc(label||cat)}</h3>`
      +`<table class="metaTable svPdfMetaTable"><tbody>`
      +`<tr><th>분류</th><td>${esc(cat)}</td></tr>`
      +(storyTitle?`<tr><th>원본 장문</th><td>${esc(storyTitle)}</td></tr>`:'')
      +(chars?`<tr><th>관련 캐릭터</th><td>${esc(chars)}</td></tr>`:'')
      +`<tr><th>태그</th><td>${esc(tagText)}</td></tr>`
      +(memo?`<tr><th>메모</th><td>${esc(memo).replace(/\n/g,'<br>')}</td></tr>`:'')
      +`</tbody></table>`
      +`<section class="entryBody"><h4>문장</h4><div class="bodyText svPdfSentenceText">${text}</div>`
      +(excerpt?`<div class="svPdfExcerpt">출처 맥락: ${esc(excerpt)}</div>`:'')
      +`</section></div>`;
  }
  function svPdfProjectSectionHtml(pid){
    const items=svItemsOf(pid);
    if(!items.length) return '';
    let inner='';
    for(const cat of CAT_KEYS){
      const arr=svSortForExport(items.filter(x=>x.category===cat));
      if(!arr.length) continue;
      inner+=`<div class="svPdfCatGroup" data-pdf-sentence-cat="${esc(cat)}"><h3 class="svPdfCatHead">${esc(CATS[cat])}<span class="svPdfCatCount">${arr.length}개</span></h3>${arr.map(svPdfEntryHtml).join('')}</div>`;
    }
    return `<section class="projectSection svPdfSection" data-pdf-section="sentenceVault"><h2>문장 보관함<span>${items.length}</span></h2>${inner}</section>`;
  }
  function svPdfSelectionGroupsHtml(pid, items){
    return CAT_KEYS.map(cat=>{
      const arr=svSortForExport(items.filter(x=>x.category===cat));
      if(!arr.length) return '';
      const rows=arr.map(x=>{
        const label=svDisplayLabel(x);
        const story=svStoryTitleOf(x);
        return `<label class="selectExportRow"><input type="checkbox" name="pdfPick" value="${KIND}:${esc(x.id)}" onchange="fix25SyncExportGroup(this)"><span><b>${esc(svTrashTitle(x))}</b><div class="meta">${esc([CATS[cat],label,story?('원본 '+story):''].filter(Boolean).join(' · '))}</div></span></label>`;
      }).join('');
      return `<details class="selectExportSubgroup23" open data-sv-export-cat="${esc(cat)}"><summary><span class="fix25ExportGroupTitle"><span>${esc(CATS[cat])}</span></span><span class="meta">${arr.length}개</span></summary><div class="selectExportRows">${rows}</div></details>`;
    }).join('');
  }
  function svEntryTxt(x){
    x=x||{};
    const cat=CATS[x.category]||CATS.dialogue;
    const label=svDisplayLabel(x);
    const lines=[];
    lines.push(`[${cat}] ${String(x.text||'')}`);
    if(label) lines.push(`출처: ${label}`);
    const storyTitle=svStoryTitleOf(x);
    if(storyTitle) lines.push(`원본 장문: ${storyTitle}`);
    const chars=svCharsLabel(x);
    if(chars) lines.push(`관련 캐릭터: ${chars}`);
    lines.push(`태그: ${(x.tags||[]).join(', ')||'없음'}`);
    if(svTrim(x.memo)) lines.push(`메모: ${x.memo}`);
    if(svTrim(x.sourceExcerpt)) lines.push(`출처 맥락: ${x.sourceExcerpt}`);
    return lines.join('\n');
  }
  function svProjectTxtSection(pid){
    const items=svItemsOf(pid);
    if(!items.length) return '';
    let out=`\n\n[문장 보관함 ${items.length}개]\n`;
    let idx=1;
    for(const cat of CAT_KEYS){
      const arr=svSortForExport(items.filter(x=>x.category===cat));
      if(!arr.length) continue;
      out+=`\n## ${CATS[cat]}\n`;
      for(const x of arr) out+=`\n${idx++}. ${svEntryTxt(x)}\n`;
    }
    return out;
  }
  function svListHeadingTxt(){
    const pid=currentProjectId;
    const p=(db.projects||[]).find(x=>x.id===pid)||{};
    const cat=state.category==='all'?'전체':(CATS[state.category]||'전체');
    const q=svTrim(state.query);
    return `${p.name||'프로젝트'} · 문장 보관함 (분류: ${cat}${q?' · 검색: '+q:''})`;
  }
  function svListTxtHtml(pid, items){
    let out=`${svListHeadingTxt()}\n${'='.repeat(12)}\n\n`;
    items.forEach((x,i)=>{ out+=`${i+1}. ${svEntryTxt(x)}\n\n`; });
    return out;
  }
  function svListPdfHtml(pid, items){
    const p=(db.projects||[]).find(x=>x.id===pid)||{};
    return `<article class="pdfDoc"><header class="pdfHead"><div class="pdfEyebrow">문장 보관함</div><h1>${esc(p.name||'프로젝트')}</h1><p class="lead">${esc(svListHeadingTxt())} · ${items.length}개 · ${esc(fmt(Date.now()))}</p></header><section class="projectSection">${items.map(svPdfEntryHtml).join('')}</section></article>`;
  }
  window.svExportList=function(format){
    const pid=currentProjectId; if(!pid) return;
    const p=(db.projects||[]).find(x=>x.id===pid)||{name:'프로젝트'};
    const items=svFilteredSorted();
    if(!items.length) return alert('내보낼 문장이 없습니다.');
    if(format==='txt'){
      return appSaveBlob(new Blob(['\ufeff'+svListTxtHtml(pid,items)],{type:'text/plain;charset=utf-8'}), `${p.name||'프로젝트'}_문장보관함.txt`);
    }
    const html=svListPdfHtml(pid,items);
    try{ if(typeof appPrint==='function'&&appPrint(`${p.name||'프로젝트'}_문장보관함`,html)) return; }catch(_){ }
    const w=window.open('','_blank');
    if(!w) return alert('팝업을 허용해 주세요.');
    w.document.write(`<!doctype html><meta charset="utf-8"><style>${pdfPrintCss()}</style>${html}<script>setTimeout(()=>print(),500)<\/script>`);
    w.document.close();
  };

  /* ---------- PDF/TXT 래핑 ---------- */
  const prevItemText=window.itemText;
  window.itemText=function(kind,x){
    if(kind===KIND) return svEntryTxt(x||{});
    return prevItemText.apply(this,arguments);
  };
  const prevBuildTxt=window.buildTxt;
  window.buildTxt=function(pid){
    let out=prevBuildTxt.apply(this,arguments);
    try{ out+=svProjectTxtSection(pid); }catch(_){ }
    return out;
  };
  const prevSelectedExportDefs=window.selectedExportDefs;
  window.selectedExportDefs=function(){
    const defs=prevSelectedExportDefs().map(d=>d.slice());
    if(!defs.some(d=>d[0]===KIND)){
      const item=[KIND,'문장 보관함'];
      let i=defs.findIndex(d=>d[0]==='foreshadows');
      if(i<0) i=defs.findIndex(d=>d[0]==='serials');
      if(i>=0) defs.splice(i+1,0,item); else defs.push(item);
    }
    return defs;
  };
  const prevSelectedEntryHtml=window.selectedEntryHtml;
  window.selectedEntryHtml=async function(kind,x){
    if(kind===KIND) return svPdfEntryHtml(x);
    return prevSelectedEntryHtml.apply(this,arguments);
  };
  const prevProjectEntryHtml=window.projectEntryHtml;
  window.projectEntryHtml=async function(kind,x){
    if(kind===KIND) return svPdfEntryHtml(x);
    return prevProjectEntryHtml.apply(this,arguments);
  };
  const prevPdfDocumentHtml=window.pdfDocumentHtml;
  window.pdfDocumentHtml=async function(kind,x){
    if(kind===KIND) return `<article class="pdfDoc">${svPdfEntryHtml(x)}</article>`;
    return prevPdfDocumentHtml.apply(this,arguments);
  };
  const prevRenderSelectedExport=window.renderSelectedExport;
  window.renderSelectedExport=function(){
    const r=prevRenderSelectedExport.apply(this,arguments);
    try{
      const pid=v('exportProject'), category=v('selectExportCategory'), host=document.getElementById('selectExportGroups');
      if(!host||!pid||category!==KIND) return r;
      const items=svSortForExport(svItemsOf(pid));
      if(!items.length) return r;
      host.innerHTML=svPdfSelectionGroupsHtml(pid,items);
    }catch(_){ }
    return r;
  };
  const prevProjectPdfHtml=window.projectPdfHtml;
  window.projectPdfHtml=async function(pid){
    const html=await prevProjectPdfHtml.apply(this,arguments);
    try{
      const section=svPdfProjectSectionHtml(pid);
      if(!section) return html;
      const marker='<section class="projectSection"><h2>이미지';
      const idx=html.indexOf(marker);
      if(idx>=0) return html.slice(0,idx)+section+html.slice(idx);
      const end=html.lastIndexOf('</article>');
      return end>=0?html.slice(0,end)+section+html.slice(end):html+section;
    }catch(_){ return html; }
  };
  const prevPdfPrintCss=window.pdfPrintCss;
  window.pdfPrintCss=function(){
    let base='';
    try{ base=prevPdfPrintCss.apply(this,arguments)||''; }catch(_){ base=''; }
    return base+`
.svPdfSection>.svPdfCatGroup{margin:0 0 16px}
.svPdfCatHead{display:flex;align-items:baseline;gap:8px;font-size:11.5pt;font-weight:820;line-height:1.35;margin:12px 0 8px;padding:6px 10px;border-left:4px solid #282735;background:#f3f2f5;break-after:avoid!important;page-break-after:avoid!important}
.svPdfCatCount{margin-left:auto;font-size:8.8pt;font-weight:600;color:#777582}
.svPdfEntry{break-inside:avoid!important;page-break-inside:avoid!important}
.svPdfEntry .svPdfMetaTable{margin-bottom:10px;font-size:9.4pt}
.svPdfEntry .svPdfMetaTable th{width:22%;background:#f3f2f5;text-align:left}
.svPdfEntry .svPdfSentenceText{font-size:10.4pt;line-height:1.75}
.svPdfEntry .svPdfExcerpt{margin-top:6px;font-size:8.8pt;color:#66636d}
`;
  };

  /* ------------------------------------------------------------------ *
   *  화면 상태 연동 (renderStories / openProject / 뒤로가기)
   * ------------------------------------------------------------------ */
  const prevRenderStories=window.renderStories;
  window.renderStories=async function(){
    const r=await prevRenderStories.apply(this,arguments);
    try{
      if(svCanUse()){
        svEnsureChrome();
        svApplyModeUi();
        if(state.mode==='vault') svRender();
      }else{
        const host=document.getElementById('projectStories');
        if(host) host.classList.remove('svVaultMode');
      }
    }catch(_){ }
    return r;
  };
  const prevSetupSections=window.setupSections;
  if(typeof prevSetupSections==='function'){
    window.setupSections=function(){
      try{ svCancelSelection(); }catch(_){ }
      state.mode='list'; state.origHeaderTitle=''; state.origHeaderCount=null; state.backTextSaved=false;
      return prevSetupSections.apply(this,arguments);
    };
  }
  const prevOpenProject=window.openProject;
  if(typeof prevOpenProject==='function'){
    window.openProject=function(id){
      try{ svCancelSelection(); }catch(_){ }
      state.mode='list'; state.category='all'; state.query=''; state.sort='latest';
      state.origHeaderTitle=''; state.origHeaderCount=null; state.backTextSaved=false;
      state.returnScroll=0; state.captureReturn=null; window.__svReturnStory=null;
      const r=prevOpenProject.apply(this,arguments);
      try{ setTimeout(()=>{ if(svCanUse()){ svEnsureChrome(); svApplyModeUi(); } },0); }catch(_){ }
      return r;
    };
  }
  const prevCloseProject=window.closeProject;
  if(typeof prevCloseProject==='function'){
    window.closeProject=function(){
      try{ svCancelSelection(); }catch(_){ }
      state.mode='list'; state.origHeaderTitle=''; state.origHeaderCount=null; state.backTextSaved=false; window.__svReturnStory=null;
      return prevCloseProject.apply(this,arguments);
    };
  }

  /* 뒤로가기: 문장 선택모드 → 문장 보관함 → 장문 보관함 → (기존 체인) 작업 공간 */
  const prevHandleNativeBack=window.handleNativeBack;
  window.handleNativeBack=function(){
    const modal=document.getElementById('modal');
    if(modal&&!modal.classList.contains('hidden')) return typeof prevHandleNativeBack==='function'?prevHandleNativeBack.apply(this,arguments):'handled';
    const breakroom=document.getElementById('studioBreakroom');
    if(breakroom&&!breakroom.classList.contains('hidden')) return typeof prevHandleNativeBack==='function'?prevHandleNativeBack.apply(this,arguments):'handled';
    if(svCancelSelection()) return 'handled';
    if(state.mode==='vault'&&svCanUse()&&svStoriesVisible()){
      svSetMode('list');
      return 'handled';
    }
    return typeof prevHandleNativeBack==='function'?prevHandleNativeBack.apply(this,arguments):'exit';
  };
  window.addEventListener('click',function(e){
    const target=e.target;
    const backBtn=target&&target.closest?target.closest('#studioWorkspaceBack'):null;
    if(!backBtn) return;
    if(svCancelSelection()){
      e.preventDefault(); e.stopImmediatePropagation();
      return;
    }
    if(state.mode==='vault'&&svCanUse()&&svStoriesVisible()){
      e.preventDefault(); e.stopImmediatePropagation();
      svSetMode('list');
    }
  },true);

  /* 장문 화면에 들어올 때 모드 탭/패널 동기화 */
  document.addEventListener('click',function(e){
    const target=e.target;
    if(!target||!target.closest) return;
    const sub=target.closest('#projectView .subtabs button[data-subtab="stories"]');
    const hub=target.closest('#studioHub [data-hub-open="stories"],#projectView [data-hub-open="stories"]');
    if(!sub&&!hub) return;
    setTimeout(()=>{
      try{
        if(!svCanUse()) return;
        svEnsureChrome(); svApplyModeUi();
        if(state.mode==='vault') svRender();
      }catch(_){ }
    },40);
  },true);

  /* ================================================================== *
   *  v2.6.3: 문장 보관함 길게 탭 선택모드 (공용 bulkSelection 재사용)
   *  - 길게 탭 진입 · 짧은 탭 토글 · ✓ 배지 없이 var(--theme) outline 강조
   *  - 하단 바: 취소 / PDF 내보내기 / 선택 삭제(db.trash kind:'sentenceVault')
   *  - 필터·검색·정렬·모드 전환·뒤로가기 시 자동 해제
   * ================================================================== */
  function svBulkActive(){ return typeof bulkSelection!=='undefined' && !!bulkSelection && !!bulkSelection.active; }
  function svBulkKey(id){ return typeof bulkKey==='function'?bulkKey(KIND,id):(KIND+'::'+id); }
  function svBulkItemList(){ return (typeof bulkSelection!=='undefined' && bulkSelection && bulkSelection.items)?[...bulkSelection.items.values()]:[]; }
  function svSelectedBulkIds(){
    const out=[];
    for(const t of svBulkItemList()) if(t && t.kind===KIND && t.id) out.push(t.id);
    return out;
  }
  function svHasSelection(){ return svSelectedBulkIds().length>0; }
  function svOnlySelection(){
    const arr=svBulkItemList();
    return arr.length>0 && arr.every(t=>t && t.kind===KIND);
  }
  function svCancelSelection(){
    if(!svHasSelection()) return false;
    try{ cancelBulkSelection(); }catch(_){ }
    return true;
  }
  window.svHasVaultSelection=svHasSelection;
  window.svCancelVaultSelection=svCancelSelection;

  function svDecorateBulkCards(root){
    const scope=(root && typeof root.querySelectorAll==='function')?root:document;
    const cards=[];
    if(scope.nodeType===1 && scope.matches && scope.matches('#svList .svCard[data-sv-id]')) cards.push(scope);
    scope.querySelectorAll?.('#svList .svCard[data-sv-id]').forEach(el=>{ if(!cards.includes(el)) cards.push(el); });
    if(!cards.length) return;
    const active=svBulkActive();
    for(const el of cards){
      const id=el.getAttribute('data-sv-id')||'';
      if(!id) continue;
      el.setAttribute('data-bulk-kind',KIND);
      el.setAttribute('data-bulk-id',id);
      el.classList.add('bulkSelectable');
      const on=!!(active && bulkSelection.items.has(svBulkKey(id)));
      el.classList.toggle('bulkSelected',on);
    }
  }

  const prevParseBulkTargetSv=window.parseBulkTarget;
  window.parseBulkTarget=function(el){
    const card=el?.closest?.('#svList .svCard[data-sv-id]');
    if(card){
      const id=card.getAttribute('data-sv-id')||'';
      if(id && (db.sentenceVault||[]).some(x=>x && x.id===id)) return {kind:KIND,id};
    }
    return typeof prevParseBulkTargetSv==='function'?prevParseBulkTargetSv.apply(this,arguments):null;
  };
  const prevDecorateBulkSelectableSv=window.decorateBulkSelectable;
  if(typeof prevDecorateBulkSelectableSv==='function'){
    window.decorateBulkSelectable=function(root){
      const r=prevDecorateBulkSelectableSv.apply(this,arguments);
      try{ svDecorateBulkCards(root||document); }catch(_){ }
      return r;
    };
  }
  const prevBulkLabelSv=window.bulkLabel;
  if(typeof prevBulkLabelSv==='function'){
    window.bulkLabel=function(kind){ return kind===KIND?'문장 보관함':prevBulkLabelSv.apply(this,arguments); };
  }

  // 하단 선택 바 — 문장 보관함 전용: 상태 변경 버튼 숨김, PDF 버튼 유지, 안내 문구
  const prevUpdateBulkUISv=window.updateBulkUI;
  if(typeof prevUpdateBulkUISv==='function'){
    window.updateBulkUI=function(){
      const r=prevUpdateBulkUISv.apply(this,arguments);
      try{
        const bar=document.getElementById('bulkSelectBar');
        if(!bar) return r;
        const svMode=svOnlySelection();
        const statusBtn=bar.querySelector('#studioBulkStatusBtn');
        if(svMode){
          bar.classList.add('csSvBulkBar');
          if(statusBtn){
            statusBtn.hidden=true;
            statusBtn.style.setProperty('display','none','important');
            statusBtn.setAttribute('aria-hidden','true');
            statusBtn.dataset.csSvHidden='1';
          }
          const meta=bar.querySelector('.meta');
          if(meta) meta.textContent='문장을 눌러 추가 선택할 수 있습니다.';
          const pdf=[...bar.querySelectorAll('.right button')].find(b=>(b.textContent||'').trim()==='PDF 내보내기');
          if(pdf) pdf.style.removeProperty('display');
          // 길게 누르기 직후의 click 억제는 bulkSuppressClickUntil이 담당하므로,
          // 그 뒤 첫 짧은 탭이 길게 누르기 잔여 플래그 때문에 한 번 무시되지 않게 한다.
          setTimeout(()=>{ try{ bulkLongTriggered=false; }catch(_){ } },0);
        }else{
          if(bar.classList.contains('csSvBulkBar')) bar.classList.remove('csSvBulkBar');
          if(statusBtn && statusBtn.dataset.csSvHidden==='1'){
            statusBtn.hidden=false;
            statusBtn.style.removeProperty('display');
            statusBtn.removeAttribute('aria-hidden');
            delete statusBtn.dataset.csSvHidden;
          }
        }
        if(svHasSelection()){
          svDecorateBulkCards(document.getElementById('svList')||document);
          document.querySelectorAll('#svList .svCard[data-bulk-kind="sentenceVault"]').forEach(el=>{
            el.classList.toggle('bulkSelected', bulkSelection.items.has(svBulkKey(el.dataset.bulkId)));
          });
        }
      }catch(_){ }
      return r;
    };
  }

  // 선택 삭제 — db.trash에 kind:'sentenceVault'로 이동(단일 삭제와 같은 휴지통 경유)
  const prevDeleteBulkSelectionSv=window.deleteBulkSelection;
  window.deleteBulkSelection=function(){
    if(!svOnlySelection()) return typeof prevDeleteBulkSelectionSv==='function'?prevDeleteBulkSelectionSv.apply(this,arguments):undefined;
    const ids=new Set(svSelectedBulkIds());
    const arr=(db.sentenceVault||[]).filter(x=>ids.has(x.id));
    if(!arr.length){ try{ cancelBulkSelection(); }catch(_){ } return; }
    if(!confirm(`${arr.length}개 항목을 휴지통으로 이동하시겠습니까?`)) return;
    if(!Array.isArray(db.trash)) db.trash=[];
    for(const item of arr){
      db.trash.unshift({id:uid(),kind:KIND,data:item,deletedAt:Date.now()});
    }
    db.sentenceVault=(db.sentenceVault||[]).filter(x=>!ids.has(x.id));
    persist();
    try{ cancelBulkSelection(); }catch(_){ }
    try{ if(state.mode==='vault') svRender(); }catch(_){ }
    try{ if(typeof renderTrash==='function') renderTrash(); }catch(_){ }
    try{ if(typeof renderProjects==='function') renderProjects(); }catch(_){ }
  };

  try{ svDecorateBulkCards(document); }catch(_){ }

  /* ------------------------------------------------------------------ *
   *  초기화 / 공개 API
   * ------------------------------------------------------------------ */
  try{ svEnsureDBShape(db); svEnsureChrome(); svApplyModeUi(); }catch(_){ }
  try{ svSetupFloatGuards(); }catch(_){ }

  window.csSentenceVault={
    KIND,CATS,CAT_KEYS,CAT_ORDER,state,
    svNormalizeItem,svEnsureDBShape,svCanUse,svStoriesVisible,
    svEnsureChrome,svApplyModeUi,svApplyHeader,svSetMode,svRender,svCardHtml,
    svItemMatches,svSortItems,svFilteredSorted,svDisplayLabel,svStoryLabel,svCharName,
    svNewItem,svEditItem,svDeleteItem,svOpenDetail,svOpenStory,svReturnToVault,svOpenCharacter,svCopyText,
    svSaveItem,svCancelEditor,svUpdatePickerCounts,svFilterStoryPicker,svFilterCharPicker,
    svAddRelatedChar,svRemoveRelatedChar,svSelectedCharIds,
    svStoryFolderOrder,svProjectStoriesSorted,svStoryGroups,svCharGroups,svManagedCharGroupNames,
    svGuessCategory,svExcerptFor,
    svPdfEntryHtml,svPdfProjectSectionHtml,svPdfSelectionGroupsHtml,svEntryTxt,svProjectTxtSection,
    svListPdfHtml,svListTxtHtml,svListHeadingTxt,svExportList,
    svHasSelection,svCancelSelection,svDecorateBulkCards
  };
})();
