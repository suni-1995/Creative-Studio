
// ===== v2.5.7: 연재본 떡밥 노트 편집 피커 — 고정 박스 + 그룹 2차 접기 + 안쪽 스크롤 =====
// - 바깥 접기(1차)는 <details class="sfPickerBox"> 그대로, 펼치면 고정 높이 박스(max-height:min(340px,50vh)) 안에서만
//   세로 스크롤(overscroll-behavior:contain)이 되고, 안내문·검색 입력칸은 박스 상단에 sticky로 붙는다.
// - 박스 안의 화 폴더별(뿌린/회수한 화)·캐릭터 그룹별(관련 캐릭터) 그룹은 문서 링크 카테고리 행처럼 <details>로 2차 접기(기본 접힘)되고,
//   헤더에 그룹 이름 · 선택 수 배지('N화 선택' / 'N명 선택') · 개수 · '+'/'^' 토글을 표시한다.
// - 검색어가 있으면 일치 항목이 있는 그룹만 남기고 그 그룹들은 자동으로 펼쳐 보여 준다.
// ===== v2.5.6: 연재본 떡밥 노트 편집 피커 접기·그룹 =====
// - 떡밥 편집 창의 '뿌린 화'·'회수한 화'·'관련 캐릭터' 피커를 문서 링크처럼 접힌 <details>로 바꾼다.
// - summary에는 제목 + 선택 현황('N개 선택 · 전체 M화', 'N명 선택 · 전체 M명')을 표시한다.
// - 펼치면 검색 입력칸 아래 화 폴더별(뿌린/회수한 화) · 캐릭터 그룹별(관련 캐릭터)로 묶어 보여 주고,
//   안쪽 max-height/overflow 스크롤을 없애 모달 스크롤로 자연스럽게 이어지게 한다.
// ===== v2.5.0: 연재본 떡밥 노트 ([회차 목록] | [떡밥 노트]) =====
// - 연재본 상단 모드 탭, 화별(뿌린 화 / 회수한 화) 연결, 관련 캐릭터, 폴더별 보기
// - 상태/폴더/검색/정렬 필터, 추가/수정/삭제 모달, 회차 상세 창 연동
// - PDF 전체·선택 항목 / TXT 내보내기, PC 웹 ZIP 왕복(creative-import.js) 연동
(function(){
  'use strict';
  if(window.csSerialForeshadows) return;

  const KIND='foreshadows';
  const CREATIVE_TYPES=['advanced','general','short','fanwork'];
  const STATUS={open:'미회수',progress:'진행중',resolved:'회수완료',dropped:'폐기'};
  const STATUS_KEYS=['open','progress','resolved','dropped'];
  const IMPORTANCE={high:'높음',normal:'보통',low:'낮음'};
  const IMPORTANCE_KEYS=['high','normal','low'];
  const STATUS_ORDER={open:0,progress:1,resolved:2,dropped:3};

  const state={
    mode:'list',
    status:'all',
    folder:'all',
    query:'',
    sort:'latest',
    lastProjectId:null,
    origHeaderTitle:'',
    origBackText:'',
    backTextSaved:false
  };

  /* ------------------------------------------------------------------ *
   *  데이터 정규화 / 저장 구조
   * ------------------------------------------------------------------ */
  function sfNormalizeNote(n){
    if(!n||typeof n!=='object') return null;
    if(!n.id) n.id=uid();
    n.folder=String(n.folder==null?'':n.folder).trim();
    if(!STATUS_KEYS.includes(n.status)) n.status='open';
    if(!IMPORTANCE_KEYS.includes(n.importance)) n.importance='normal';
    n.title=String(n.title==null?'':n.title);
    n.content=String(n.content==null?'':n.content);
    n.tags=Array.isArray(n.tags)?n.tags.map(x=>String(x||'').trim()).filter(Boolean).join(', '):String(n.tags==null?'':n.tags);
    n.plantedSerialIds=Array.isArray(n.plantedSerialIds)?[...new Set(n.plantedSerialIds.map(x=>String(x||'')).filter(Boolean))]:[];
    n.resolvedSerialIds=Array.isArray(n.resolvedSerialIds)?[...new Set(n.resolvedSerialIds.map(x=>String(x||'')).filter(Boolean))]:[];
    n.relatedCharacterIds=Array.isArray(n.relatedCharacterIds)?[...new Set(n.relatedCharacterIds.map(x=>String(x||'')).filter(Boolean))]:[];
    if(n.manualOrder==null||!Number.isFinite(Number(n.manualOrder))) n.manualOrder=0;
    else n.manualOrder=Number(n.manualOrder);
    if(!n.created) n.created=Date.now();
    if(!n.updated) n.updated=n.created;
    return n;
  }
  function sfEnsureDBShape(d){
    if(!d||typeof d!=='object') return d;
    if(!Array.isArray(d.foreshadows)) d.foreshadows=[];
    d.foreshadows=d.foreshadows.map(sfNormalizeNote).filter(Boolean);
    return d;
  }
  (function patchStorage(){
    const baseEmpty=window.emptyDB;
    if(typeof baseEmpty==='function'&&!baseEmpty.__sfPatched){
      window.emptyDB=function(){ const d=baseEmpty.apply(this,arguments); if(d&&typeof d==='object') d.foreshadows=[]; return d; };
      window.emptyDB.__sfPatched=true;
    }
    const baseNormalize=window.normalize;
    if(typeof baseNormalize==='function'&&!baseNormalize.__sfPatched){
      window.normalize=function(d){ const out=baseNormalize.apply(this,arguments); return sfEnsureDBShape(out); };
      window.normalize.__sfPatched=true;
    }
    sfEnsureDBShape(db);
  })();

  (function patchTrashAndLabels(){
    const baseKindLabel=window.kindLabel;
    if(typeof baseKindLabel==='function'&&!baseKindLabel.__sfPatched){
      window.kindLabel=function(k){ if(k===KIND) return '떡밥 노트'; return baseKindLabel.apply(this,arguments); };
      window.kindLabel.__sfPatched=true;
    }
    const baseTrashProject=window.trashProject;
    if(typeof baseTrashProject==='function'&&!baseTrashProject.__sfPatched){
      window.trashProject=function(pid){
        const notes=(db.foreshadows||[]).filter(x=>x&&x.project===pid);
        const result=baseTrashProject.apply(this,arguments);
        try{
          const trashed=(db.trash||[]).find(x=>x.kind==='project'&&x.data&&x.data.project&&x.data.project.id===pid);
          const still=(db.projects||[]).some(p=>p.id===pid);
          if(trashed&&!still&&notes.length){
            trashed.data.items=trashed.data.items||{};
            trashed.data.items[KIND]=notes;
            db.foreshadows=(db.foreshadows||[]).filter(x=>x.project!==pid);
            persist();
          }
        }catch(_){ }
        return result;
      };
      window.trashProject.__sfPatched=true;
    }
  })();

  /* ------------------------------------------------------------------ *
   *  공통 유틸
   * ------------------------------------------------------------------ */
  function sfCanUse(){
    if(!currentProjectId) return false;
    try{ if(window.studioCalendarActive?.()||window.studioLedgerActive?.()) return false; }catch(_){ }
    return CREATIVE_TYPES.includes(currentProjectType());
  }
  function sfSerialsVisible(){
    const host=document.getElementById('projectSerials');
    if(!host) return false;
    const pv=document.getElementById('projectView');
    if(pv&&pv.classList.contains('hidden')) return false;
    if(!host.classList.contains('hidden')) return true;
    return host.classList.contains('studioWorkspaceActive');
  }
  function sfNotesOf(pid){
    return (db.foreshadows||[]).filter(x=>x&&x.project===pid);
  }
  function sfSerialLabel(id){
    const s=getDoc('serials',id); if(!s) return '';
    const ep=String(s.episode||'').trim(), title=String(s.title||'').trim();
    if(ep&&title&&!title.includes(ep)) return ep+' · '+title;
    return title||ep||'제목 없는 화';
  }
  function sfSerialPdfLabel(id){
    const s=getDoc('serials',id); if(!s) return '';
    return [String(s.episode||'').trim(),String(s.title||'').trim()].filter(Boolean).join(' · ')||'제목 없는 화';
  }
  function sfCharName(id){
    const c=getDoc('characters',id); if(!c) return '';
    return String(c.name||'').trim()||'이름 없음';
  }
  function sfSerialFolderNames(pid){
    const fs=(db.serialFolders||[]).filter(f=>f&&f.project===pid).slice().sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0)||(a.created||0)-(b.created||0));
    const names=[];
    for(const f of fs){ const nm=String(f.name||'').trim(); if(nm&&!names.includes(nm)) names.push(nm); }
    return names;
  }
  function sfProjectSerialsSorted(){
    const folders=(db.serialFolders||[]).filter(f=>f&&f.project===currentProjectId).slice().sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
    const order=new Map(folders.map((f,i)=>[f.id,i]));
    return (db.serials||[]).filter(x=>x&&x.project===currentProjectId).slice().sort((a,b)=>{
      const ai=a.folderId&&order.has(a.folderId)?order.get(a.folderId):9999;
      const bi=b.folderId&&order.has(b.folderId)?order.get(b.folderId):9999;
      if(ai!==bi) return ai-bi;
      const ao=Number(a.manualOrder)||0, bo=Number(b.manualOrder)||0;
      if(ao!==bo) return ao-bo;
      return (a.created||0)-(b.created||0);
    });
  }
  function sfSerialFoldersSorted(pid){
    return (db.serialFolders||[]).filter(f=>f&&f.project===pid).slice()
      .sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0)||(a.created||0)-(b.created||0));
  }
  function sfSerialGroups(serials, pid){
    const folders=sfSerialFoldersSorted(pid);
    const folderNameById=new Map(folders.map(f=>[f.id, String(f.name||'').trim()]));
    const map=new Map();
    for(const s of serials){
      const fname=(s.folderId && folderNameById.get(s.folderId)) || String(s.folder||'').trim();
      const key=fname?'f:'+fname:'__none__';
      if(!map.has(key)) map.set(key,{key,name:fname,label:fname||'폴더 없음',items:[]});
      map.get(key).items.push(s);
    }
    const order=new Map();
    folders.forEach((f,i)=>{ const nm=String(f.name||'').trim(); if(nm&&!order.has(nm)) order.set(nm,i); });
    const groups=[...map.values()];
    groups.sort((a,b)=>{
      if(a.key==='__none__'&&b.key!=='__none__') return 1;
      if(b.key==='__none__'&&a.key!=='__none__') return -1;
      if(a.key==='__none__'&&b.key==='__none__') return 0;
      const ai=order.has(a.name)?order.get(a.name):99999;
      const bi=order.has(b.name)?order.get(b.name):99999;
      if(ai!==bi) return ai-bi;
      return a.name.localeCompare(b.name,'ko');
    });
    return groups;
  }
  function sfCharGroupName(c){ return String(c&&c.group==null?'':c.group).trim(); }
  function sfManagedCharGroupNames(pid){
    return (Array.isArray(db.characterGroups)?db.characterGroups:[])
      .filter(g=>g&&g.project===pid&&String(g.name||'').trim())
      .slice()
      .sort((a,b)=>(Number(a.created)||0)-(Number(b.created)||0)||String(a.name||'').trim().localeCompare(String(b.name||'').trim(),'ko'))
      .map(g=>String(g.name||'').trim());
  }
  function sfCharGroups(chars, pid){
    const map=new Map();
    for(const c of chars){
      const name=sfCharGroupName(c);
      const key=name?'g:'+name:'__none__';
      if(!map.has(key)) map.set(key,{key,name,label:name||'그룹 없음',items:[]});
      map.get(key).items.push(c);
    }
    const managed=sfManagedCharGroupNames(pid||currentProjectId);
    const order=new Map(managed.map((n,i)=>[n,i]));
    const groups=[...map.values()];
    groups.sort((a,b)=>{
      if(a.key==='__none__'&&b.key!=='__none__') return 1;
      if(b.key==='__none__'&&a.key!=='__none__') return -1;
      if(a.key==='__none__'&&b.key==='__none__') return 0;
      const ai=order.has(a.name)?order.get(a.name):99999;
      const bi=order.has(b.name)?order.get(b.name):99999;
      if(ai!==bi) return ai-bi;
      return a.name.localeCompare(b.name,'ko');
    });
    return groups;
  }
  function sfSortNoteItems(arr, mode){
    const a=[...arr];
    if(mode==='oldest') a.sort((x,y)=>(x.created||0)-(y.created||0)||(x.updated||0)-(y.updated||0));
    else if(mode==='status') a.sort((x,y)=>(STATUS_ORDER[x.status]??9)-(STATUS_ORDER[y.status]??9)||(y.updated||0)-(x.updated||0));
    else if(mode==='manual') a.sort((x,y)=>(Number(x.manualOrder)||0)-(Number(y.manualOrder)||0)||(x.created||0)-(y.created||0));
    else a.sort((x,y)=>(y.updated||0)-(x.updated||0)||(y.created||0)-(x.created||0));
    return a;
  }
  function sfGroupNotesForList(pid, notes, sortMode){
    const folderOrder=sfSerialFolderNames(pid);
    const map=new Map();
    for(const n of notes){
      const name=String(n.folder||'').trim();
      const key=name?'f:'+name:'__none__';
      if(!map.has(key)) map.set(key,{name:name||'미분류',key,items:[]});
      map.get(key).items.push(n);
    }
    const groups=[...map.values()];
    groups.sort((a,b)=>{
      if(a.key==='__none__'&&b.key!=='__none__') return 1;
      if(b.key==='__none__'&&a.key!=='__none__') return -1;
      if(a.key==='__none__'&&b.key==='__none__') return 0;
      const ai=folderOrder.indexOf(a.name), bi=folderOrder.indexOf(b.name);
      const av=ai>=0?ai:99999, bv=bi>=0?bi:99999;
      if(av!==bv) return av-bv;
      return a.name.localeCompare(b.name,'ko');
    });
    const mode=sortMode||state.sort;
    for(const g of groups) g.items=sfSortNoteItems(g.items,mode);
    return groups;
  }
  function sfNoteMatches(n,q){
    if(state.status!=='all'&&n.status!==state.status) return false;
    if(state.folder!=='all'){
      const key=String(n.folder||'').trim()?'f:'+String(n.folder).trim():'__none__';
      if(key!==state.folder) return false;
    }
    if(!q) return true;
    const parts=[n.title,n.content,n.tags];
    for(const id of (n.plantedSerialIds||[])) parts.push(sfSerialLabel(id));
    for(const id of (n.resolvedSerialIds||[])) parts.push(sfSerialLabel(id));
    for(const id of (n.relatedCharacterIds||[])) parts.push(sfCharName(id));
    return parts.join(' ').toLowerCase().includes(q);
  }

  /* ------------------------------------------------------------------ *
   *  상단 모드 탭 [회차 목록] | [떡밥 노트] + 패널 구성
   * ------------------------------------------------------------------ */
  function sfEnsureChrome(){
    const host=document.getElementById('projectSerials');
    if(!host) return null;
    if(!sfCanUse()) return null;
    let head=host.querySelector(':scope > .toolbar.serialUnifiedHead');
    if(!head) head=host.querySelector(':scope > .toolbar');
    if(head) head.classList.add('serialUnifiedHead');
    let tabs=host.querySelector(':scope > .sfModeTabs');
    if(!tabs){
      tabs=document.createElement('div');
      tabs.className='sfModeTabs'; tabs.setAttribute('role','tablist'); tabs.setAttribute('aria-label','연재본 화면 전환');
      tabs.innerHTML=`<button type="button" class="sfModeTab" role="tab" data-sf-mode="list" aria-selected="true" onclick="sfSetSerialMode('list')">회차 목록</button><button type="button" class="sfModeTab" role="tab" data-sf-mode="notes" aria-selected="false" onclick="sfSetSerialMode('notes')">떡밥 노트</button>`;
      if(head&&head.parentElement===host) head.insertAdjacentElement('afterend',tabs);
      else host.insertBefore(tabs,host.firstChild);
    }
    let panel=host.querySelector(':scope > #sfNotesPanel');
    if(!panel){
      panel=document.createElement('div');
      panel.id='sfNotesPanel'; panel.className='sfPanel';
      panel.innerHTML=`<div class="sfStatusStrip" role="tablist" aria-label="떡밥 상태 필터">`+[['all','전체'],['open','미회수'],['progress','진행중'],['resolved','회수완료'],['dropped','폐기']].map(([k,l])=>`<button type="button" data-sf-status="${k}" onclick="sfSetNoteStatus('${k}')">${l}</button>`).join('')+`</div>
        <div class="sfToolbar">
          <input id="sfNoteSearch" class="search" placeholder="떡밥 제목/내용/태그/화/캐릭터 검색..." oninput="sfSetNoteQuery(this.value)">
          <select id="sfNoteFolderFilter" onchange="sfSetNoteFolder(this.value)" aria-label="떡밥 폴더 필터"></select>
          <select id="sfNoteSort" onchange="sfSetNoteSort(this.value)" aria-label="떡밥 정렬"><option value="latest">최신순</option><option value="oldest">오래된순</option><option value="status">상태순</option><option value="manual">직접 정렬</option></select>
        </div>
        <div id="sfNotesList" class="sfNotesList"></div>`;
      host.appendChild(panel);
      const search=document.getElementById('sfNoteSearch'); if(search&&state.query) search.value=state.query;
      const sortSel=document.getElementById('sfNoteSort'); if(sortSel) sortSel.value=state.sort;
    }
    return panel;
  }

  function sfApplyHeader(){
    const host=document.getElementById('projectSerials'); if(!host) return;
    const head=host.querySelector(':scope > .toolbar.serialUnifiedHead')||host.querySelector(':scope > .toolbar');
    if(head){
      const h3=head.querySelector('h3');
      if(h3){
        if(state.mode==='list'&&!state.origHeaderTitle) state.origHeaderTitle=String(h3.textContent||'').trim();
        const wanted=state.mode==='notes'?'떡밥 노트':(state.origHeaderTitle||'연재본 편집');
        if(h3.textContent!==wanted) h3.textContent=wanted;
      }
    }
    const count=document.getElementById('serialsCount');
    if(count){
      if(state.mode==='notes'&&currentProjectId){
        const n=sfNotesOf(currentProjectId).length;
        const desc=`이 프로젝트에 ${n}개 · 뿌린 화와 회수한 화를 연결해 정리합니다.`;
        if(count.textContent!==desc) count.textContent=desc;
      }else if(currentProjectId){
        const desc=`이 프로젝트에 ${(db.serials||[]).filter(x=>x.project===currentProjectId).length}개`;
        if(count.textContent!==desc) count.textContent=desc;
      }
    }
    const actions=head?head.querySelector('.serialUnifiedActions'):null;
    if(actions){
      const add=[...actions.querySelectorAll('button')].find(b=>/^\+?\s*새 (항목|떡밥)$/.test(String(b.textContent||'').trim()));
      if(add){
        if(!add.__sfOrigOnclick) add.__sfOrigOnclick=add.onclick;
        if(!add.__sfOrigLabel) add.__sfOrigLabel=add.textContent;
        if(state.mode==='notes'){
          add.textContent='+ 새 떡밥';
          add.onclick=function(ev){ if(ev){ev.preventDefault();ev.stopPropagation();} window.sfNewNote(); };
        }else{
          add.textContent=add.__sfOrigLabel||'+ 새 항목';
          add.onclick=add.__sfOrigOnclick||function(){ window.newSerial(); };
        }
      }
      const fileBtn=document.getElementById('serialUnifiedFile');
      if(fileBtn) fileBtn.style.display=state.mode==='notes'?'none':'';
    }
    const back=document.getElementById('studioWorkspaceBack');
    if(back){
      const view=document.getElementById('projectView');
      const detail=!!(view&&view.classList.contains('studioWorkspaceDetail')&&host.classList.contains('studioWorkspaceActive'));
      if(detail&&state.mode==='notes'){
        if(!state.backTextSaved){ state.origBackText=back.textContent; state.backTextSaved=true; }
        if(back.textContent!=='← 회차 목록') back.textContent='← 회차 목록';
      }else if(state.backTextSaved){
        if(state.origBackText&&back.textContent!==state.origBackText) back.textContent=state.origBackText;
        state.backTextSaved=false;
      }
    }
  }

  function sfApplyModeUi(){
    const host=document.getElementById('projectSerials'); if(!host) return;
    if(!sfCanUse()){ host.classList.remove('sfNotesMode'); return; }
    sfEnsureChrome();
    host.classList.toggle('sfNotesMode',state.mode==='notes');
    const panel=host.querySelector(':scope > #sfNotesPanel');
    if(panel){ panel.classList.toggle('hidden',state.mode!=='notes'); panel.style.display=state.mode==='notes'?'':'none'; }
    const tabs=host.querySelector(':scope > .sfModeTabs');
    if(tabs){
      tabs.querySelectorAll('.sfModeTab').forEach(btn=>{
        const on=btn.getAttribute('data-sf-mode')===state.mode;
        btn.classList.toggle('active',on);
        btn.setAttribute('aria-selected',on?'true':'false');
      });
    }
    sfApplyHeader();
  }

  function sfSetSerialMode(mode){
    const next=mode==='notes'?'notes':'list';
    state.mode=next;
    sfApplyModeUi();
    if(next==='notes') sfRenderNotes();
    return next;
  }
  window.sfSetSerialMode=sfSetSerialMode;

  /* ------------------------------------------------------------------ *
   *  떡밥 카드 / 목록 렌더
   * ------------------------------------------------------------------ */
  function sfSerialPillHtml(id){
    const s=getDoc('serials',id);
    if(!s) return '';
    return `<button type="button" class="linkChip sfSerialPill" data-serial-id="${esc(id)}" onclick="event.stopPropagation();sfOpenSerial('${esc(id)}')">${esc(sfSerialLabel(id))}</button>`;
  }
  function sfCharPillHtml(id){
    const c=getDoc('characters',id);
    if(!c) return '';
    return `<button type="button" class="linkChip sfCharPill" data-char-id="${esc(id)}" onclick="event.stopPropagation();sfOpenCharacter('${esc(id)}')">${esc(sfCharName(id))}</button>`;
  }
  function sfPillRowHtml(label, html, emptyText){
    return `<div class="sfPillRow"><span class="sfPillLabel">${label}</span>${html||`<span class="sfPillEmpty">${emptyText||'없음'}</span>`}</div>`;
  }
  function sfCardHtml(n){
    const st=STATUS[n.status]||STATUS.open;
    const imp=IMPORTANCE[n.importance]||IMPORTANCE.normal;
    const manual=state.sort==='manual';
    const planted=(n.plantedSerialIds||[]).map(sfSerialPillHtml).join('');
    const resolved=(n.resolvedSerialIds||[]).map(sfSerialPillHtml).join('');
    const chars=(n.relatedCharacterIds||[]).map(sfCharPillHtml).join('');
    return `<div class="item sfCard sfStatus-${esc(n.status)}" data-sf-id="${esc(n.id)}" onclick="sfOpenNoteDetail('${esc(n.id)}')">
      <div class="sfCardTop">
        <div class="sfCardTitleLine">
          <span class="sfStatusBadge sfStatusBadge-${esc(n.status)}">${esc(st)}</span>
          <span class="sfImportanceBadge sfImportanceBadge-${esc(n.importance)}">${esc(imp)}</span>
          <b class="sfCardTitle">${esc(n.title||'제목 없음')}</b>
        </div>
        <div class="sfCardActions">
          ${manual?`<button type="button" class="sfOrderBtn" aria-label="위로 이동" onclick="event.stopPropagation();sfMoveNote('${esc(n.id)}',-1)">↑</button><button type="button" class="sfOrderBtn" aria-label="아래로 이동" onclick="event.stopPropagation();sfMoveNote('${esc(n.id)}',1)">↓</button>`:''}
          <button type="button" class="sfEditBtn" onclick="event.stopPropagation();sfEditNote('${esc(n.id)}')">수정</button>
        </div>
      </div>
      ${n.content?`<div class="sfCardContent">${esc(n.content)}</div>`:''}
      ${sfPillRowHtml('뿌린 화',planted,'없음')}
      ${sfPillRowHtml('회수한 화',resolved,'없음')}
      ${sfPillRowHtml('관련 캐릭터',chars,'없음')}
      ${n.tags?`<div class="chips sfCardTags">${tags(n.tags)}</div>`:''}
    </div>`;
  }

  function sfRenderNotes(){
    const panel=sfEnsureChrome(); if(!panel) return;
    const pid=currentProjectId; if(!pid) return;
    const all=sfNotesOf(pid);
    const statusStrip=panel.querySelector('.sfStatusStrip');
    if(statusStrip) statusStrip.querySelectorAll('button').forEach(b=>b.classList.toggle('active',(b.getAttribute('data-sf-status')||'all')===state.status));
    const folderSel=document.getElementById('sfNoteFolderFilter');
    if(folderSel){
      const allGroups=sfGroupNotesForList(pid,all,'latest');
      const opts=['<option value="all">모든 폴더</option>'].concat(allGroups.map(g=>`<option value="${esc(g.key)}">${esc(g.name)}</option>`));
      folderSel.innerHTML=opts.join('');
      if(![...folderSel.options].some(o=>o.value===state.folder)) state.folder='all';
      folderSel.value=state.folder;
    }
    const sortSel=document.getElementById('sfNoteSort'); if(sortSel) sortSel.value=state.sort;
    const q=state.query.trim().toLowerCase();
    const filtered=all.filter(n=>sfNoteMatches(n,q));
    const list=document.getElementById('sfNotesList');
    if(list){
      if(!all.length){
        list.innerHTML='<div class="empty">아직 등록된 떡밥이 없습니다.<div class="sfEmptyActions"><button type="button" class="primary" onclick="sfNewNote()">+ 새 떡밥</button></div></div>';
      }else if(!filtered.length){
        list.innerHTML='<div class="empty">조건에 맞는 떡밥이 없습니다.</div>';
      }else{
        const groups=sfGroupNotesForList(pid,filtered);
        list.innerHTML=groups.map(g=>`<details class="sfFolderGroup" open data-sf-folder="${esc(g.key)}"><summary class="sfFolderHead"><span class="sfFolderChevron">▾</span><span class="sfFolderName">${esc(g.name)}</span><span class="sfFolderCount">${g.items.length}개</span></summary><div class="sfFolderBody">${g.items.map(sfCardHtml).join('')}</div></details>`).join('');
      }
    }
    sfApplyHeader();
  }

  /* ------------------------------------------------------------------ *
   *  필터 / 정렬 / 직접 정렬
   * ------------------------------------------------------------------ */
  window.sfSetNoteStatus=function(s){ state.status=(STATUS_KEYS.includes(s)||s==='all')?s:'all'; sfRenderNotes(); };
  window.sfSetNoteFolder=function(val){ state.folder=String(val||'all'); sfRenderNotes(); };
  window.sfSetNoteSort=function(s){ state.sort=['latest','oldest','status','manual'].includes(s)?s:'latest'; sfRenderNotes(); };
  window.sfSetNoteQuery=function(q){ state.query=String(q==null?'':q); sfRenderNotes(); };
  window.sfMoveNote=function(id,dir){
    const x=getDoc(KIND,id); if(!x) return;
    const arr=(db.foreshadows||[]).filter(n=>n&&n.project===x.project&&(String(n.folder||'').trim())===(String(x.folder||'').trim())).slice()
      .sort((a,b)=>(Number(a.manualOrder)||0)-(Number(b.manualOrder)||0)||(a.created||0)-(b.created||0));
    arr.forEach((n,i)=>{ n.manualOrder=i; });
    const i=arr.findIndex(n=>n.id===id), j=i+Number(dir);
    if(i<0||j<0||j>=arr.length) return;
    [arr[i].manualOrder,arr[j].manualOrder]=[arr[j].manualOrder,arr[i].manualOrder];
    persist();
    sfRenderNotes();
  };

  /* ------------------------------------------------------------------ *
   *  추가 / 수정 / 삭제 / 상세 모달
   * ------------------------------------------------------------------ */
  /* v2.5.7: 2차 그룹 접기·검색 자동 펼침 -------------------------------------------------- */
  function sfCharPickerOpenSet(){
    if(!(state.charPickerOpen instanceof Set)) state.charPickerOpen=new Set();
    return state.charPickerOpen;
  }
  document.addEventListener('toggle',function(e){
    const group=e.target;
    if(!group||!group.matches||!group.matches('details.sfCharGroup')) return;
    if(!group.closest||!group.closest('#sfCharResults')) return;
    const search=document.getElementById('sfCharSearch');
    if(search&&String(search.value||'').trim()) return; // 검색 중 자동 펼침은 기록하지 않는다
    const key=group.getAttribute('data-sf-char-group-key')||'';
    const openSet=sfCharPickerOpenSet();
    if(group.open) openSet.add(key); else openSet.delete(key);
  },true);

  function sfFilterPicker(searchId, listId){
    const input=document.getElementById(searchId), list=document.getElementById(listId);
    if(!input||!list) return;
    const q=String(input.value||'').trim().toLowerCase();
    if(!(list.__autoOpened instanceof Set)) list.__autoOpened=new Set();
    const autoOpened=list.__autoOpened;
    let visibleTotal=0;
    list.querySelectorAll('.sfPickRow').forEach(row=>{
      const hay=String(row.getAttribute('data-sf-pick-text')||'');
      const show=!q||hay.includes(q);
      row.style.display=show?'':'none';
      if(show) visibleTotal++;
    });
    list.querySelectorAll('details.sfPickGroup').forEach(group=>{
      const rows=[...group.querySelectorAll('.sfPickRow')];
      const visible=rows.filter(row=>row.style.display!=='none').length;
      group.style.display=visible?'':'none';
      const key=group.getAttribute('data-sf-pick-group')||'';
      if(q && visible>0){
        // 검색 중에는 일치 항목이 있는 그룹을 자동으로 펼친다.
        if(!group.hasAttribute('open')){ group.setAttribute('open',''); autoOpened.add(key); }
      }else if(!q && autoOpened.has(key)){
        group.removeAttribute('open'); autoOpened.delete(key);
      }
    });
    const empty=list.querySelector('.sfPickNoResult');
    if(empty) empty.classList.toggle('hidden', !q||visibleTotal>0);
  }
  window.sfFilterPicker=sfFilterPicker;

  function sfRefreshSerialGroupPicks(list, name){
    if(!list) return;
    list.querySelectorAll('details.sfPickGroup').forEach(group=>{
      const boxes=[...group.querySelectorAll(`input[name="${name}"]`)].filter(b=>b.type==='checkbox');
      const picked=boxes.filter(b=>b.checked).length;
      const badge=group.querySelector('[data-sf-pick-group-pick]');
      if(!badge) return;
      badge.textContent=picked?`${picked}화 선택`:'';
      badge.classList.toggle('has-pick', picked>0);
    });
  }

  window.sfUpdatePickerCounts=function(){
    const card=document.getElementById('modalCard');
    if(!card) return;
    [['sfPlantedSerial','sfPlantedCount','sfPlantedList'],['sfResolvedSerial','sfResolvedCount','sfResolvedList']].forEach(([name,id,listId])=>{
      const boxes=[...card.querySelectorAll(`input[name="${name}"]`)];
      const el=document.getElementById(id);
      if(el) el.textContent=`${boxes.filter(b=>b.checked).length}개 선택 · 전체 ${boxes.length}화`;
      sfRefreshSerialGroupPicks(document.getElementById(listId), name);
    });
    const charCount=document.getElementById('sfCharCount');
    const picker=card.querySelector('[data-sf-char-picker]');
    if(charCount&&picker){
      const total=Number(picker.getAttribute('data-sf-char-total'))||0;
      const selected=card.querySelectorAll('#sfSelectedChars [data-sf-char-id]').length;
      charCount.textContent=`${selected}명 선택 · 전체 ${total}명`;
    }
  };

  function sfSerialPickerHtml(kind, selectedIds){
    const label=kind==='planted'?'뿌린 화':'회수한 화';
    const name=kind==='planted'?'sfPlantedSerial':'sfResolvedSerial';
    const listId=kind==='planted'?'sfPlantedList':'sfResolvedList';
    const searchId=kind==='planted'?'sfPlantedSearch':'sfResolvedSearch';
    const countId=kind==='planted'?'sfPlantedCount':'sfResolvedCount';
    const pickerId=kind==='planted'?'sfPlantedPicker':'sfResolvedPicker';
    const selected=new Set(selectedIds||[]);
    const serials=sfProjectSerialsSorted();
    const selectedCount=serials.filter(s=>selected.has(s.id)).length;
    const groups=sfSerialGroups(serials, currentProjectId);
    const groupHtml=groups.map(g=>{
      const rows=g.items.map(s=>{
        const text=sfSerialLabel(s.id)+' '+String(s.title||'')+' '+String(s.episode||'');
        return `<label class="checkRow sfPickRow" data-sf-pick-text="${esc(text.toLowerCase())}" data-sf-serial-group="${esc(g.key)}"><input type="checkbox" name="${name}" value="${esc(s.id)}" ${selected.has(s.id)?'checked':''} onchange="sfUpdatePickerCounts()"><span>${esc(sfSerialLabel(s.id))}</span></label>`;
      }).join('');
      const picked=g.items.filter(s=>selected.has(s.id)).length;
      return `<details class="sfPickGroup" data-sf-pick-group="${esc(g.key)}">`
        +`<summary class="sfPickGroupHead"><span class="sfPickGroupName"><b>${esc(g.label)}</b></span>`
        +`<span class="sfPickGroupMeta"><span class="sfPickGroupPick${picked?' has-pick':''}" data-sf-pick-group-pick>${picked?`${picked}화 선택`:''}</span><span class="sfPickGroupCount">${g.items.length}화</span></span></summary>`
        +`<div class="sfPickGroupRows">${rows}</div>`
        +`</details>`;
    }).join('');
    const listHtml=serials.length
      ? groupHtml+'<div class="sfPickerEmpty sfPickNoResult hidden">검색 결과가 없습니다.</div>'
      : '<div class="sfPickerEmpty">등록된 연재본 화가 없습니다.</div>';
    return `<details class="sfPickerBox sfCollapsePicker" id="${pickerId}" data-sf-picker="${kind}" data-sf-pick-total="${serials.length}">`
      +`<summary class="sfPickerSummary"><span class="sfPickerSummaryText"><b>${label}</b><span class="sfPickerCount" id="${countId}">${selectedCount}개 선택 · 전체 ${serials.length}화</span><span class="meta sfPickerHint">탭하여 열기</span></span></summary>`
      +`<div class="sfPickerBody">`
      +`<div class="sfPickerScroll" data-sf-picker-scroll>`
      +`<div class="sfPickerSticky">`
      +`<div class="meta">${kind==='planted'?'복선을 심거나 암시를 남긴 화를 고릅니다.':'떡밥을 회수하거나 설명한 화를 고릅니다.'}</div>`
      +`<input id="${searchId}" class="sfPickerSearch" placeholder="${label} 검색..." oninput="sfFilterPicker('${searchId}','${listId}')">`
      +`</div>`
      +`<div id="${listId}" class="sfPickerList">${listHtml}</div>`
      +`</div>`
      +`</div></details>`;
  }

  function sfCharChipHtml(c){
    return `<span class="sfCharChip" data-sf-char-id="${esc(c.id)}">${esc(c.name||'이름 없음')}<button type="button" aria-label="관련 캐릭터 빼기" onclick="sfRemoveRelatedChar('${esc(c.id)}')">×</button></span>`;
  }
  function sfCharCandidateHtml(selectedIds, query){
    const pickedIds=Array.isArray(selectedIds)?selectedIds:[];
    const q=String(query||'').trim().toLowerCase();
    const chars=(db.characters||[]).filter(c=>c&&c.project===currentProjectId);
    if(!chars.length) return '<div class="sfPickerEmpty">등록된 캐릭터가 없습니다.</div>';
    const list=chars.filter(c=>!q||[c.name,c.alias,c.role].map(x=>String(x||'')).join(' ').toLowerCase().includes(q));
    if(!list.length) return '<div class="sfPickerEmpty">검색 결과가 없습니다.</div>';
    const groups=sfCharGroups(list, currentProjectId);
    const openSet=sfCharPickerOpenSet();
    return groups.map(g=>{
      const picked=g.items.filter(c=>pickedIds.includes(c.id)).length;
      const isOpen=!!q || openSet.has(g.key);
      const rows=g.items.map(c=>`<button type="button" class="sfCharCandidate ${pickedIds.includes(c.id)?'active':''}" data-sf-char-candidate="${esc(c.id)}" data-sf-char-group="${esc(g.key)}" onclick="sfAddRelatedChar('${esc(c.id)}')"><span><b>${esc(c.name||'이름 없음')}</b>${c.role?` <span class="meta">${esc(c.role)}</span>`:''}</span><span class="sfCharAdd">+</span></button>`).join('');
      return `<details class="sfCharGroup" data-sf-char-group-key="${esc(g.key)}"${isOpen?' open':''}>`
        +`<summary class="sfCharGroupHead"><span class="sfCharGroupName"><b>${esc(g.label)}</b></span>`
        +`<span class="sfCharGroupMeta"><span class="sfCharGroupPick${picked?' has-pick':''}" data-sf-char-group-pick>${picked?`${picked}명 선택`:''}</span><span class="sfCharGroupCount">${g.items.length}명</span></span></summary>`
        +`<div class="sfCharGroupRows">${rows}</div>`
        +`</details>`;
    }).join('');
  }
  function sfSelectedCharIds(){
    return [...document.querySelectorAll('#sfSelectedChars [data-sf-char-id]')].map(el=>el.getAttribute('data-sf-char-id')).filter(Boolean);
  }
  function sfRenderCharPickerDom(ids, q){
    const sel=document.getElementById('sfSelectedChars');
    if(sel){
      const chars=ids.map(id=>getDoc('characters',id)).filter(Boolean);
      sel.innerHTML=chars.length?chars.map(sfCharChipHtml).join(''):'<span class="sfPickerEmpty">선택된 캐릭터가 없습니다.</span>';
    }
    const res=document.getElementById('sfCharResults');
    if(res) res.innerHTML=sfCharCandidateHtml(ids,q);
    try{ window.sfUpdatePickerCounts(); }catch(_){ }
  }
  window.sfAddRelatedChar=function(id){
    if(!getDoc('characters',id)) return;
    const ids=sfSelectedCharIds();
    if(ids.includes(id)) return;
    ids.push(id);
    sfRenderCharPickerDom(ids,document.getElementById('sfCharSearch')?.value||'');
  };
  window.sfRemoveRelatedChar=function(id){
    const ids=sfSelectedCharIds().filter(x=>x!==id);
    sfRenderCharPickerDom(ids,document.getElementById('sfCharSearch')?.value||'');
  };
  window.sfFilterCharPicker=function(q){ sfRenderCharPickerDom(sfSelectedCharIds(),String(q||'')); };
  window.sfPickChar=function(q){ sfFilterCharPicker(q); };

  function sfCharPickerHtml(selectedIds){
    const allChars=(db.characters||[]).filter(c=>c&&c.project===currentProjectId);
    const selectedSet=new Set(selectedIds||[]);
    const chars=allChars.filter(c=>selectedSet.has(c.id));
    return `<details class="sfPickerBox sfCollapsePicker" id="sfCharPicker" data-sf-char-picker="1" data-sf-char-total="${allChars.length}">`
      +`<summary class="sfPickerSummary"><span class="sfPickerSummaryText"><b>관련 캐릭터</b><span class="sfPickerCount" id="sfCharCount">${chars.length}명 선택 · 전체 ${allChars.length}명</span><span class="meta sfPickerHint">탭하여 열기</span></span></summary>`
      +`<div class="sfPickerBody">`
      +`<div id="sfSelectedChars" class="sfCharSelected">${chars.length?chars.map(sfCharChipHtml).join(''):'<span class="sfPickerEmpty">선택된 캐릭터가 없습니다.</span>'}</div>`
      +`<div class="sfPickerScroll" data-sf-picker-scroll>`
      +`<div class="sfPickerSticky">`
      +`<div class="meta">떡밥과 관련된 캐릭터를 골라 둡니다.</div>`
      +`<input id="sfCharSearch" class="sfPickerSearch" placeholder="캐릭터 이름 검색..." oninput="sfFilterCharPicker(this.value)">`
      +`</div>`
      +`<div id="sfCharResults" class="sfCharResults">${sfCharCandidateHtml(selectedIds||[],'')}</div>`
      +`</div>`
      +`</div></details>`;
  }

  window.sfNewNote=function(id){
    const existing=id?getDoc(KIND,id):null;
    state.charPickerOpen=new Set(); // v2.5.7: 편집 창을 열 때는 캐릭터 그룹을 기본 접힘으로 시작한다
    const x=existing||{id:uid(),project:currentProjectId,title:'',content:'',status:'open',importance:'normal',folder:'',plantedSerialIds:[],resolvedSerialIds:[],relatedCharacterIds:[],tags:''};
    const folders=sfSerialFolderNames(currentProjectId);
    const opts=['<option value="">미분류</option>'].concat(folders.map(n=>`<option value="${esc(n)}" ${x.folder===n?'selected':''}>${esc(n)}</option>`));
    if(x.folder&&!folders.includes(x.folder)) opts.push(`<option value="${esc(x.folder)}" selected>${esc(x.folder)}</option>`);
    openModal(`<div class="stack sfNoteEditor">
      <h2>${existing?'떡밥 수정':'새 떡밥'}</h2>
      <input id="sfNoteTitle" placeholder="떡밥 제목" value="${esc(x.title||'')}">
      <div class="row"><select id="sfNoteStatus" aria-label="상태">${STATUS_KEYS.map(k=>`<option value="${k}" ${x.status===k?'selected':''}>${STATUS[k]}</option>`).join('')}</select><select id="sfNoteImportance" aria-label="중요도">${IMPORTANCE_KEYS.map(k=>`<option value="${k}" ${x.importance===k?'selected':''}>${IMPORTANCE[k]}</option>`).join('')}</select></div>
      <div class="meta">폴더</div>
      <select id="sfNoteFolder" aria-label="폴더">${opts.join('')}</select>
      <textarea id="sfNoteContent" placeholder="떡밥 설명 / 메모">${esc(x.content||'')}</textarea>
      <input id="sfNoteTags" placeholder="태그 (쉼표로 구분)" value="${esc(x.tags||'')}">
      ${sfSerialPickerHtml('planted',x.plantedSerialIds||[])}
      ${sfSerialPickerHtml('resolved',x.resolvedSerialIds||[])}
      ${sfCharPickerHtml(x.relatedCharacterIds||[])}
      <div class="right">${existing?`<button type="button" class="danger" onclick="sfDeleteNote('${esc(x.id)}')">삭제</button>`:''}<button type="button" onclick="closeModal()">닫기</button><button type="button" class="primary" onclick="sfSaveNote('${esc(x.id)}')">저장</button></div>
    </div>`);
  };
  window.sfEditNote=function(id){ if(getDoc(KIND,id)) window.sfNewNote(id); };

  window.sfSaveNote=function(id){
    const title=String(document.getElementById('sfNoteTitle')?.value||'').trim();
    if(!title){ alert('떡밥 제목을 입력해 주세요.'); return; }
    const old=getDoc(KIND,id)||{};
    const folder=String(document.getElementById('sfNoteFolder')?.value||'').trim();
    const planted=[...document.querySelectorAll('#modalCard input[name="sfPlantedSerial"]:checked')].map(el=>el.value).filter(Boolean);
    const resolved=[...document.querySelectorAll('#modalCard input[name="sfResolvedSerial"]:checked')].map(el=>el.value).filter(Boolean);
    const related=sfSelectedCharIds();
    const oldFolder=String(old.folder||'').trim();
    const siblings=(db.foreshadows||[]).filter(x=>x&&x.project===currentProjectId&&String(x.folder||'').trim()===folder&&x.id!==id);
    const keepOrder=old.manualOrder!=null&&oldFolder===folder;
    const manualOrder=keepOrder?Number(old.manualOrder)||0:(siblings.length?Math.max(...siblings.map(x=>Number(x.manualOrder)||0))+1:0);
    const statusVal=document.getElementById('sfNoteStatus')?.value;
    const impVal=document.getElementById('sfNoteImportance')?.value;
    const item={
      ...old,id,project:currentProjectId,title,
      content:String(document.getElementById('sfNoteContent')?.value||''),
      status:STATUS_KEYS.includes(statusVal)?statusVal:'open',
      importance:IMPORTANCE_KEYS.includes(impVal)?impVal:'normal',
      folder,
      plantedSerialIds:[...new Set(planted)],
      resolvedSerialIds:[...new Set(resolved)],
      relatedCharacterIds:[...new Set(related)],
      tags:String(document.getElementById('sfNoteTags')?.value||''),
      created:old.created||Date.now(),updated:Date.now(),manualOrder
    };
    if(!Array.isArray(db.foreshadows)) db.foreshadows=[];
    const i=db.foreshadows.findIndex(x=>x.id===id);
    if(i>=0) db.foreshadows[i]=item; else db.foreshadows.push(item);
    persist();
    closeModal();
    sfRenderNotes();
  };

  window.sfDeleteNote=function(id){
    const note=getDoc(KIND,id);
    if(!note) return;
    // v2.5.3: 다른 항목들과 같은 휴지통 이동(소프트 삭제).
    // trashItem이 '휴지통으로 이동하시겠습니까?' 확인 후 db.trash에 넣고 모달을 닫고 다시 그린다.
    if(typeof window.trashItem==='function'){ window.trashItem(KIND,id); return; }
    if(!confirm('휴지통으로 이동하시겠습니까?')) return;
    if(!Array.isArray(db.trash)) db.trash=[];
    db.trash.unshift({id:uid(),kind:KIND,data:note,deletedAt:Date.now()});
    db.foreshadows=(db.foreshadows||[]).filter(x=>x.id!==id);
    persist();
    closeModal();
    try{ if(typeof renderAll==='function') renderAll(); else sfRenderNotes(); }catch(_){ sfRenderNotes(); }
  };

  window.sfOpenNoteDetail=function(id, fromSerialId){
    const n=getDoc(KIND,id); if(!n) return;
    const serialPills=ids=>(ids||[]).map(sfSerialPillHtml).filter(Boolean).join('')||'<span class="sfPillEmpty">없음</span>';
    const charPills=ids=>(ids||[]).map(sfCharPillHtml).filter(Boolean).join('')||'<span class="sfPillEmpty">없음</span>';
    openModal(`<div class="stack sfNoteDetail">
      <div class="detailHead"><div><div class="sfDetailBadges"><span class="sfStatusBadge sfStatusBadge-${esc(n.status)}">${esc(STATUS[n.status]||STATUS.open)}</span><span class="sfImportanceBadge sfImportanceBadge-${esc(n.importance)}">중요도 ${esc(IMPORTANCE[n.importance]||IMPORTANCE.normal)}</span></div><div class="detailTitle">${esc(n.title||'제목 없음')}</div><div class="detailMeta">${esc(String(n.folder||'').trim()||'미분류')} · ${fmt(n.updated)}</div></div></div>
      <div class="detailSection"><div class="detailLabel">내용</div><div class="detailBody">${n.content?esc(n.content):'<span class="meta">내용이 없습니다.</span>'}</div></div>
      <div class="detailSection"><div class="detailLabel">뿌린 화</div><div class="chips">${serialPills(n.plantedSerialIds)}</div></div>
      <div class="detailSection"><div class="detailLabel">회수한 화</div><div class="chips">${serialPills(n.resolvedSerialIds)}</div></div>
      <div class="detailSection"><div class="detailLabel">관련 캐릭터</div><div class="chips">${charPills(n.relatedCharacterIds)}</div></div>
      ${n.tags?`<div class="chips">${tags(n.tags)}</div>`:''}
      <div class="right sfNoteDetailFooter">${fromSerialId?`<button type="button" onclick="sfOpenSerial('${esc(fromSerialId)}')">← 화로 돌아가기</button>`:''}<button type="button" class="danger" onclick="sfDeleteNote('${esc(id)}')">삭제</button><button type="button" onclick="closeModal()">닫기</button><button type="button" class="primary" onclick="sfEditNote('${esc(id)}')">수정</button></div>
    </div>`);
  };

  window.sfOpenSerial=function(id){ if(getDoc('serials',id)&&typeof window.viewSerial==='function') window.viewSerial(id); };
  window.sfOpenCharacter=function(id){ if(getDoc('characters',id)&&typeof window.viewDoc==='function') window.viewDoc('characters',id); };

  /* ------------------------------------------------------------------ *
   *  회차 상세 창 연동 — 연결된 떡밥이 있으면 본문 영역에 컴팩트 표시
   * ------------------------------------------------------------------ */
  function sfLinkedNotesForSerial(serialId){
    const x=getDoc('serials',serialId);
    if(!x) return {planted:[],resolved:[]};
    const notes=(db.foreshadows||[]).filter(n=>n&&n.project===x.project);
    return {
      planted:notes.filter(n=>(n.plantedSerialIds||[]).includes(serialId)),
      resolved:notes.filter(n=>(n.resolvedSerialIds||[]).includes(serialId))
    };
  }
  function sfNoteChipHtml(n, serialId){
    return `<button type="button" class="linkChip sfSerialNoteChip" data-sf-note-chip="${esc(n.id)}" onclick="event.stopPropagation();sfOpenNoteDetail('${esc(n.id)}','${esc(serialId)}')"><span class="sfNoteChipStatus">${esc(STATUS[n.status]||STATUS.open)}</span>${esc(n.title||'제목 없음')}</button>`;
  }
  function sfSerialBlockHtml(serialId){
    const {planted,resolved}=sfLinkedNotesForSerial(serialId);
    if(!planted.length&&!resolved.length) return '';
    let html=`<section class="sfSerialBlock" data-sf-serial-block="${esc(serialId)}"><div class="sfSerialBlockHead"><b>떡밥</b><span class="meta">${planted.length+resolved.length}개 연결</span></div>`;
    if(planted.length) html+=`<div class="sfSerialBlockGroup"><span class="sfPillLabel">뿌린 떡밥</span>${planted.map(n=>sfNoteChipHtml(n,serialId)).join('')}</div>`;
    if(resolved.length) html+=`<div class="sfSerialBlockGroup"><span class="sfPillLabel">회수한 떡밥</span>${resolved.map(n=>sfNoteChipHtml(n,serialId)).join('')}</div>`;
    return html+'</section>';
  }
  function sfInjectSerialBlock(serialId){
    const card=document.getElementById('modalCard'); if(!card) return;
    if(card.classList.contains('fix26P2ReaderCard')) return;
    const stack=card.querySelector(':scope > .stack'); if(!stack) return;
    card.querySelectorAll('.sfSerialBlock').forEach(el=>el.remove());
    const html=sfSerialBlockHtml(serialId);
    if(!html) return;
    const foot=card.querySelector('.detailFooter');
    if(foot&&foot.parentElement===stack) foot.insertAdjacentHTML('beforebegin',html);
    else stack.insertAdjacentHTML('beforeend',html);
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
  }

  const prevViewSerial=window.viewSerial;
  window.viewSerial=function(id){
    const result=prevViewSerial.apply(this,arguments);
    try{ const card=document.getElementById('modalCard'); if(card) card.__sfSerialViewId=id; }catch(_){ }
    // 297의 2×2 스티키 푸터 승격(0/60/140/240ms) 이후에 .stack 끝에 덧붙인다.
    [260,380].forEach(ms=>setTimeout(()=>{
      try{
        const modal=document.getElementById('modal');
        if(modal&&modal.classList.contains('hidden')) return;
        const card=document.getElementById('modalCard');
        if(!card||card.__sfSerialViewId!==id) return;
        sfInjectSerialBlock(id);
      }catch(_){ }
    },ms));
    return result;
  };

  /* ------------------------------------------------------------------ *
   *  PDF / TXT 내보내기
   * ------------------------------------------------------------------ */
  function sfSerialNamesList(ids){
    const list=(ids||[]).map(sfSerialPdfLabel).filter(Boolean);
    return list.length?list.join(', '):'없음';
  }
  function sfCharNamesList(ids){
    const list=(ids||[]).map(sfCharName).filter(Boolean);
    return list.length?list.join(', '):'없음';
  }
  function sfPdfEntryHtml(x){
    x=x||{};
    const folder=String(x.folder||'').trim()||'미분류';
    const status=STATUS[x.status]||STATUS.open;
    const imp=IMPORTANCE[x.importance]||IMPORTANCE.normal;
    const content=String(x.content||'').trim();
    const body=content?esc(content).replace(/\n/g,'<br>'):'<span class="emptyText">작성된 내용이 없습니다.</span>';
    return `<div class="projectEntry sfPdfEntry" data-pdf-foreshadow-id="${esc(x.id||'')}" data-pdf-foreshadow-status="${esc(x.status||'open')}"><div class="entryEyebrow">떡밥 노트 · ${esc(folder)}</div><h3>${esc(x.title||'제목 없음')}</h3><table class="metaTable sfPdfMetaTable"><tbody><tr><th>상태</th><td>${esc(status)}</td></tr><tr><th>중요도</th><td>${esc(imp)}</td></tr><tr><th>폴더</th><td>${esc(folder)}</td></tr><tr><th>뿌린 화</th><td>${esc(sfSerialNamesList(x.plantedSerialIds))}</td></tr><tr><th>회수한 화</th><td>${esc(sfSerialNamesList(x.resolvedSerialIds))}</td></tr><tr><th>관련 캐릭터</th><td>${esc(sfCharNamesList(x.relatedCharacterIds))}</td></tr><tr><th>태그</th><td>${esc(x.tags||'없음')}</td></tr></tbody></table><section class="entryBody"><h4>내용</h4><div class="bodyText">${body}</div></section></div>`;
  }
  function sfPdfProjectSectionHtml(pid){
    const notes=(db.foreshadows||[]).filter(x=>x&&x.project===pid);
    if(!notes.length) return '';
    const groups=sfGroupNotesForList(pid,notes,'manual');
    let inner='';
    for(const g of groups){
      inner+=`<div class="sfPdfFolderGroup" data-pdf-foreshadow-folder="${esc(g.key)}"><h3 class="sfPdfFolderHead">${esc(g.name)}<span class="sfPdfFolderCount">${g.items.length}개</span></h3>${g.items.map(sfPdfEntryHtml).join('')}</div>`;
    }
    return `<section class="projectSection sfPdfSection" data-pdf-section="foreshadows"><h2>떡밥 노트<span>${notes.length}</span></h2>${inner}</section>`;
  }
  function sfPdfSelectionGroupsHtml(pid, notes){
    const groups=sfGroupNotesForList(pid,notes,'manual');
    return groups.map(g=>{
      const rows=g.items.map(x=>`<label class="selectExportRow"><input type="checkbox" name="pdfPick" value="${KIND}:${esc(x.id)}" onchange="fix25SyncExportGroup(this)"><span><b>${esc(x.title||'제목 없음')}</b><div class="meta">${esc([STATUS[x.status]||STATUS.open,'중요도 '+(IMPORTANCE[x.importance]||IMPORTANCE.normal),'뿌린 화 '+(x.plantedSerialIds||[]).length,'회수한 화 '+(x.resolvedSerialIds||[]).length].join(' · '))}</div></span></label>`).join('');
      return `<details class="selectExportSubgroup23" open data-sf-export-folder="${esc(g.key)}"><summary><span class="fix25ExportGroupTitle"><input class="fix25ExportGroupPick" type="checkbox" onclick="event.stopPropagation()" onchange="fix25ToggleExportGroup(this,this.checked)"><span>${esc(g.name)}</span></span><span class="meta">${g.items.length}개</span></summary><div class="selectExportRows">${rows}</div></details>`;
    }).join('');
  }
  function sfEntryTxt(x){
    x=x||{};
    const lines=[];
    lines.push(String(x.title||'제목 없음'));
    lines.push(`상태: ${STATUS[x.status]||STATUS.open} · 중요도: ${IMPORTANCE[x.importance]||IMPORTANCE.normal} · 폴더: ${String(x.folder||'').trim()||'미분류'}`);
    lines.push(`뿌린 화: ${sfSerialNamesList(x.plantedSerialIds)}`);
    lines.push(`회수한 화: ${sfSerialNamesList(x.resolvedSerialIds)}`);
    lines.push(`관련 캐릭터: ${sfCharNamesList(x.relatedCharacterIds)}`);
    lines.push(`태그: ${x.tags||'없음'}`);
    lines.push('');
    lines.push(String(x.content||'내용 없음'));
    return lines.join('\n');
  }
  function sfNotesTxtSection(pid){
    const notes=(db.foreshadows||[]).filter(x=>x&&x.project===pid);
    if(!notes.length) return '';
    const groups=sfGroupNotesForList(pid,notes,'manual');
    let out=`\n\n[떡밥 노트 ${notes.length}개]\n`;
    let idx=1;
    for(const g of groups){
      out+=`\n## ${g.name}\n`;
      for(const x of g.items) out+=`\n${idx++}. ${sfEntryTxt(x)}\n`;
    }
    return out;
  }

  /* ---------- PDF/TXT 래핑 ---------- */
  const prevItemText=window.itemText;
  window.itemText=function(kind,x){
    if(kind===KIND) return sfEntryTxt(x||{});
    return prevItemText.apply(this,arguments);
  };
  const prevBuildTxt=window.buildTxt;
  window.buildTxt=function(pid){
    let out=prevBuildTxt.apply(this,arguments);
    try{ out+=sfNotesTxtSection(pid); }catch(_){ }
    return out;
  };
  const prevSelectedExportDefs=window.selectedExportDefs;
  window.selectedExportDefs=function(){
    const defs=prevSelectedExportDefs().map(d=>d.slice());
    if(!defs.some(d=>d[0]===KIND)){
      const item=[KIND,'떡밥 노트'];
      const i=defs.findIndex(d=>d[0]==='serials');
      if(i>=0) defs.splice(i+1,0,item); else defs.push(item);
    }
    return defs;
  };
  const prevSelectedEntryHtml=window.selectedEntryHtml;
  window.selectedEntryHtml=async function(kind,x){
    if(kind===KIND) return sfPdfEntryHtml(x);
    return prevSelectedEntryHtml.apply(this,arguments);
  };
  const prevProjectEntryHtml=window.projectEntryHtml;
  window.projectEntryHtml=async function(kind,x){
    if(kind===KIND) return sfPdfEntryHtml(x);
    return prevProjectEntryHtml.apply(this,arguments);
  };
  const prevRenderSelectedExport=window.renderSelectedExport;
  window.renderSelectedExport=function(){
    const r=prevRenderSelectedExport.apply(this,arguments);
    try{
      const pid=v('exportProject'), category=v('selectExportCategory'), host=document.getElementById('selectExportGroups');
      if(!host||!pid||category!==KIND) return r;
      const notes=(db.foreshadows||[]).filter(x=>x&&x.project===pid);
      if(!notes.length) return r;
      host.innerHTML=sfPdfSelectionGroupsHtml(pid,notes);
    }catch(_){ }
    return r;
  };
  const prevProjectPdfHtml=window.projectPdfHtml;
  window.projectPdfHtml=async function(pid){
    const html=await prevProjectPdfHtml.apply(this,arguments);
    try{
      const section=sfPdfProjectSectionHtml(pid);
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
.sfPdfSection>.sfPdfFolderGroup{margin:0 0 16px}
.sfPdfFolderHead{display:flex;align-items:baseline;gap:8px;font-size:11.5pt;font-weight:820;line-height:1.35;margin:12px 0 8px;padding:6px 10px;border-left:4px solid #282735;background:#f3f2f5;break-after:avoid!important;page-break-after:avoid!important}
.sfPdfFolderCount{margin-left:auto;font-size:8.8pt;font-weight:600;color:#777582}
.sfPdfEntry{break-inside:avoid!important;page-break-inside:avoid!important}
.sfPdfEntry .sfPdfMetaTable{margin-bottom:10px;font-size:9.4pt}
.sfPdfEntry .sfPdfMetaTable th{width:22%;background:#f3f2f5;text-align:left}
.sfPdfEntry .bodyText{font-size:9.8pt}
`;
  };

  /* ------------------------------------------------------------------ *
   *  화면 상태 연동 (renderSerials / openProject / 뒤로가기)
   * ------------------------------------------------------------------ */
  const prevRenderSerials=window.renderSerials;
  window.renderSerials=function(){
    const r=prevRenderSerials.apply(this,arguments);
    try{
      if(sfCanUse()){
        sfEnsureChrome();
        sfApplyModeUi();
        if(state.mode==='notes') sfRenderNotes();
      }else{
        const host=document.getElementById('projectSerials');
        if(host) host.classList.remove('sfNotesMode');
      }
    }catch(_){ }
    return r;
  };
  const prevSetupSections=window.setupSections;
  if(typeof prevSetupSections==='function'){
    window.setupSections=function(){
      state.mode='list'; state.origHeaderTitle=''; state.backTextSaved=false;
      return prevSetupSections.apply(this,arguments);
    };
  }
  const prevOpenProject=window.openProject;
  if(typeof prevOpenProject==='function'){
    window.openProject=function(id){
      state.mode='list'; state.status='all'; state.folder='all'; state.query=''; state.sort='latest';
      state.lastProjectId=id; state.origHeaderTitle=''; state.backTextSaved=false;
      const r=prevOpenProject.apply(this,arguments);
      try{ setTimeout(()=>{ if(sfCanUse()){ sfEnsureChrome(); sfApplyModeUi(); } },0); }catch(_){ }
      return r;
    };
  }
  const prevCloseProject=window.closeProject;
  if(typeof prevCloseProject==='function'){
    window.closeProject=function(){
      state.mode='list'; state.origHeaderTitle=''; state.backTextSaved=false;
      return prevCloseProject.apply(this,arguments);
    };
  }

  /* 뒤로가기: 떡밥 노트 → 회차 목록 → (기존 체인) 작업 공간 */
  const prevHandleNativeBack=window.handleNativeBack;
  window.handleNativeBack=function(){
    const modal=document.getElementById('modal');
    if(modal&&!modal.classList.contains('hidden')) return typeof prevHandleNativeBack==='function'?prevHandleNativeBack.apply(this,arguments):'handled';
    const breakroom=document.getElementById('studioBreakroom');
    if(breakroom&&!breakroom.classList.contains('hidden')) return typeof prevHandleNativeBack==='function'?prevHandleNativeBack.apply(this,arguments):'handled';
    if(state.mode==='notes'&&sfCanUse()&&sfSerialsVisible()){
      sfSetSerialMode('list');
      return 'handled';
    }
    return typeof prevHandleNativeBack==='function'?prevHandleNativeBack.apply(this,arguments):'exit';
  };
  window.addEventListener('click',function(e){
    const target=e.target;
    const backBtn=target&&target.closest?target.closest('#studioWorkspaceBack'):null;
    if(!backBtn) return;
    if(state.mode==='notes'&&sfCanUse()&&sfSerialsVisible()){
      e.preventDefault(); e.stopImmediatePropagation();
      sfSetSerialMode('list');
    }
  },true);

  /* 연재본 화면에 들어올 때 모드 탭/패널 동기화 */
  document.addEventListener('click',function(e){
    const target=e.target;
    if(!target||!target.closest) return;
    const sub=target.closest('#projectView .subtabs button[data-subtab="serials"]');
    const hub=target.closest('#studioHub [data-hub-open="serials"],#projectView [data-hub-open="serials"]');
    if(!sub&&!hub) return;
    setTimeout(()=>{
      try{
        if(!sfCanUse()) return;
        sfEnsureChrome(); sfApplyModeUi();
        if(state.mode==='notes') sfRenderNotes();
      }catch(_){ }
    },40);
  },true);

  /* ------------------------------------------------------------------ *
   *  초기화 / 공개 API
   * ------------------------------------------------------------------ */
  try{ sfEnsureDBShape(db); sfEnsureChrome(); sfApplyModeUi(); }catch(_){ }

  window.csSerialForeshadows={
    KIND,STATUS,IMPORTANCE,STATUS_KEYS,IMPORTANCE_KEYS,state,
    sfNormalizeNote,sfEnsureDBShape,sfCanUse,sfNoteMatches,sfGroupNotesForList,sfSortNoteItems,
    sfEnsureChrome,sfApplyModeUi,sfApplyHeader,sfSetSerialMode,sfRenderNotes,sfCardHtml,
    sfSerialBlockHtml,sfInjectSerialBlock,sfLinkedNotesForSerial,
    sfPdfEntryHtml,sfPdfProjectSectionHtml,sfPdfSelectionGroupsHtml,sfEntryTxt,sfNotesTxtSection,
    sfSerialLabel,sfSerialPdfLabel,sfSerialFolderNames,
    sfSerialFoldersSorted,sfSerialGroups,sfCharGroups,sfManagedCharGroupNames
  };
})();
