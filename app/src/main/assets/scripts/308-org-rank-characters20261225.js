// ===== v2.7.0: 조직도 계급별 캐릭터 연동 =====
// - 관계/조직도(종류 '소속')의 각 계급(r.ranks[i])마다 연결된 캐릭터 ID 목록을
//   평행 배열 r.rankCharacterIds[i] = string[] 로 저장한다(rankNotes와 같은 규칙 · 중복 제거 · 같은 프로젝트 캐릭터만).
//   기존 데이터에 rankCharacterIds가 없어도 빈 배열로 안전하게 동작하고, 저장 전에는 필드를 새로 만들지 않는다.
// - 조직도 입력·수정 창: 각 계급 블록(.rankDetailRow) 안, 이름/설명 아래 · '+ 계급 추가' 위(각 계급 블록 안쪽)에
//   설정 '연동 캐릭터'(304)와 같은 접기 피커(<details> · sticky 검색 · 고정 높이 박스 안쪽 스크롤 · 그룹 2차 접기)를 붙인다.
//   접힌 상태에서도 선택한 캐릭터 이름 칩과 'N명 선택' 배지를 보여 주고, 새 계급을 추가해도 기존 계급의 선택은 그대로다.
// - 조직도 상세 창 '구조'(relationViz): 각 계급 카드의 이름·설명 아래(↓ 화살표 위)에
//   설정 상세 '연동 캐릭터'(303)와 같은 디자인으로 '캐릭터 이름 + [프로필]' 줄을 표시한다(0명이면 숨김, 없는 ID는 무시).
// - [프로필] → 캐릭터 프로필 + '← 조직도로 돌아가기' 버튼 → 원래 조직도 상세 + 스크롤 위치 복귀.
// - PDF(pdfMetaRows) · TXT(itemText)에 계급별 캐릭터 이름 표시(0명 계급은 숨김). 조직도 문서의 linkedIds는 건드리지 않는다.
(function(){
  'use strict';
  if(window.csOrgRankCharacters) return;

  const KIND='relations';
  const RETURN_LABEL='← 조직도로 돌아가기';
  let orgReturnContext=null;      // { charId, relationId, scroll }
  let pendingOrgScroll=null;      // { id, y }
  let lastRelationDetail={ id:'', at:0 };
  let inEditor=false;             // 계급 편집 창의 '미리보기'에서는 [프로필] 버튼을 그리지 않는다.
  let pickerSeq=0;

  function trim(v){ return String(v==null?'':v).trim(); }
  function escAttr(v){ return esc(String(v==null?'':v)); }
  function projectIdOfRelation(r){ return (r&&r.project)||currentProjectId||''; }

  /* ------------------------------------------------------------------ *
   *  데이터 모델 — 계급별 characterIds(rankCharacterIds[i])
   * ------------------------------------------------------------------ */
  function sameProjectCharacters(pid){
    const project=pid||currentProjectId||'';
    return (db.characters||[]).filter(c=>c&&typeof c==='object'&&(c.project||'')===project);
  }
  function validCharacterIds(ids, pid){
    const project=pid||currentProjectId||'';
    const out=[];
    for(const raw of (Array.isArray(ids)?ids:[])){
      const id=trim(raw);
      if(!id||out.includes(id)) continue;
      const c=getDoc('characters', id);
      if(!c||typeof c!=='object') continue;
      if((c.project||'')!==project) continue;
      out.push(id);
    }
    return out;
  }
  function rankCharacterIdsAt(r, i){
    const arr=r&&Array.isArray(r.rankCharacterIds)?r.rankCharacterIds:[];
    const raw=Array.isArray(arr[i])?arr[i]:[];
    return validCharacterIds(raw, projectIdOfRelation(r));
  }
  function normalizeRankCharacterIds(r){
    const ranks=Array.isArray(r&&r.ranks)?r.ranks:[];
    return ranks.map((_,i)=>rankCharacterIdsAt(r,i));
  }
  function rankEntriesWithCharacters(r){
    const ranks=Array.isArray(r&&r.ranks)?r.ranks:[];
    const out=[];
    ranks.forEach((name,i)=>{
      const ids=rankCharacterIdsAt(r,i);
      if(!ids.length) return;
      const characters=ids.map(id=>getDoc('characters',id)).filter(Boolean)
        .map(c=>({ id:c.id, name:trim(c.name)||'이름 없음' }));
      if(characters.length) out.push({ index:i, rank:trim(name)||('계급 '+(i+1)), characters });
    });
    return out;
  }

  /* ------------------------------------------------------------------ *
   *  조직도 상세 '구조' — 계급 카드 안 캐릭터 목록 (이름 + [프로필])
   * ------------------------------------------------------------------ */
  function rankCharRowsHtml(chars, relationId, interactive){
    const rows=(chars||[]).map(c=>{
      const cid=escAttr(c.id), name=esc(c.name||'이름 없음');
      if(interactive){
        const rid=escAttr(relationId||'');
        return `<div class="orgRankCharRow" data-org-rank-char="${cid}">`
          +`<div class="orgRankCharMain"><span class="orgRankCharName">${name}</span></div>`
          +`<button type="button" class="orgRankCharProfileBtn" data-org-rank-profile-btn="${cid}" data-org-relation-id="${rid}" aria-label="${escAttr(c.name||'이름 없음')} 프로필 보기" onclick="openCharacterProfileFromOrg('${cid}','${rid}')">프로필</button>`
          +`</div>`;
      }
      return `<div class="orgRankCharRow" data-org-rank-char="${cid}">`
        +`<div class="orgRankCharMain"><span class="orgRankCharName">${name}</span></div>`
        +`</div>`;
    }).join('');
    return `<div class="orgRankChars" data-org-rank-chars>${rows}</div>`;
  }
  function relationViz(r, opts){
    if(!r) return '<div class="meta">미리보기가 없습니다.</div>';
    if(r.kind==='소속'){
      const ranks=Array.isArray(r.ranks)?r.ranks:[];
      if(!ranks.length) return '<div class="meta">계급을 추가하면 조직도 미리보기가 표시됩니다.</div>';
      const notes=Array.isArray(r.rankNotes)?r.rankNotes:[];
      const interactive=!(opts&&opts.preview)&&!inEditor;
      const blocks=ranks.map((rank,i)=>{
        const ids=rankCharacterIdsAt(r,i);
        const chars=ids.map(id=>getDoc('characters',id)).filter(Boolean)
          .map(c=>({ id:c.id, name:trim(c.name)||'이름 없음' }));
        const charsHtml=chars.length?rankCharRowsHtml(chars, r.id||'', interactive):'';
        return `<div class="linkedBox orgRankBlock" style="text-align:center"><b>${esc(rank)}</b>`
          +(notes[i]?`<div class="meta" style="margin-top:5px">${esc(notes[i])}</div>`:'')
          +charsHtml
          +(i<ranks.length-1?'<div class="meta" style="margin-top:6px">↓</div>':'')
          +`</div>`;
      }).join('');
      return `<div class="stack orgRankStack" style="margin-top:10px">${blocks}</div>`;
    }
    const members=String(r.members||r.people||'').split(',').map(x=>x.trim()).filter(Boolean);
    if(!members.length) return '<div class="meta">대상을 입력하면 관계 미리보기가 표시됩니다.</div>';
    return `<div class="chips" style="margin-top:10px">${members.map(x=>`<span class="pill">${esc(x)}</span>`).join('')}</div>`;
  }
  window.relationViz=relationViz;

  /* ------------------------------------------------------------------ *
   *  계급 편집 창 — 캐릭터 선택 피커 (접기 · 그룹 2차 접기 · 고정 박스 스크롤)
   * ------------------------------------------------------------------ */
  function groupNameOf(c){ return trim(c&&c.group); }
  function managedGroupNames(pid){
    return (Array.isArray(db.characterGroups)?db.characterGroups:[])
      .filter(g=>g&&g.project===pid&&trim(g.name))
      .slice()
      .sort((a,b)=>(Number(a.created)||0)-(Number(b.created)||0)||trim(a.name).localeCompare(trim(b.name),'ko'))
      .map(g=>trim(g.name));
  }
  function groupsFor(characters, pid){
    const map=new Map();
    for(const c of characters){
      const name=groupNameOf(c);
      const key=name?'g:'+name:'__none__';
      if(!map.has(key)) map.set(key,{key,name,label:name||'그룹 없음',items:[]});
      map.get(key).items.push(c);
    }
    const order=new Map(managedGroupNames(pid).map((n,i)=>[n,i]));
    const groups=[...map.values()];
    groups.sort((a,b)=>{
      if(a.key==='__none__'&&b.key!=='__none__') return 1;
      if(b.key==='__none__'&&a.key!=='__none__') return -1;
      if(a.key==='__none__') return 0;
      const ai=order.has(a.name)?order.get(a.name):99999;
      const bi=order.has(b.name)?order.get(b.name):99999;
      if(ai!==bi) return ai-bi;
      return a.name.localeCompare(b.name,'ko');
    });
    return groups;
  }
  function groupPickText(count){ return count>0?`${count}명 선택`:''; }
  function pickerHtml(relationId, seq, selectedIds, pid){
    const characters=sameProjectCharacters(pid);
    const sel=new Set(validCharacterIds(selectedIds, pid));
    const groups=groupsFor(characters, pid);
    const groupsHtml=groups.map(g=>{
      const rows=g.items.map(c=>{
        const cid=escAttr(c.id), name=trim(c.name)||'이름 없음';
        return `<label class="orgRankCharPickRow" data-org-rank-char-row="${cid}">`
          +`<input type="checkbox" class="orgRankCharCheck" name="orgRankCharPick" value="${cid}" data-org-rank-char-pick="${cid}" ${sel.has(c.id)?'checked':''} onchange="updateOrgRankCharCount(this)">`
          +`<span class="orgRankCharPickName">${esc(name)}</span></label>`;
      }).join('');
      const picked=g.items.filter(c=>sel.has(c.id)).length;
      return `<details class="orgRankCharGroup" data-org-rank-group="${escAttr(g.key)}" data-org-rank-group-name="${escAttr(g.name)}">`
        +`<summary class="orgRankCharGroupHead"><span class="orgRankCharGroupName"><b>${esc(g.label)}</b></span>`
        +`<span class="orgRankCharGroupMeta"><span class="orgRankCharGroupPick${picked?' has-pick':''}" data-org-rank-group-pick>${esc(groupPickText(picked))}</span><span class="orgRankCharGroupCount">${g.items.length}명</span></span></summary>`
        +`<div class="orgRankCharGroupRows">${rows}</div>`
        +`</details>`;
    }).join('');
    const listHtml=characters.length
      ? groupsHtml+'<div class="meta orgRankCharEmpty hidden" data-org-rank-empty>검색 결과가 없습니다.</div>'
      : '<div class="meta">이 프로젝트에 캐릭터가 없습니다. 캐릭터를 먼저 만들어 주세요.</div>';
    const search=characters.length>4?`<input class="search orgRankCharSearch" data-org-rank-search placeholder="캐릭터 이름 검색" oninput="filterOrgRankChars(this)">`:'';
    const selectedChars=characters.filter(c=>sel.has(c.id));
    const chips=selectedChars.map(c=>`<span class="orgRankCharChip" data-org-rank-chip="${escAttr(c.id)}">${esc(trim(c.name)||'이름 없음')}</span>`).join('');
    return `<details class="linkedBox uiux1v05LinkedBox orgRankCharPicker" data-org-rank-picker data-org-rank-picker-seq="${seq}" data-org-relation-id="${escAttr(relationId||'')}">`
      +`<summary class="orgRankCharSummary"><span class="orgRankCharSummaryText"><b>캐릭터 추가</b><span class="meta orgRankCharCount" data-org-rank-count>${sel.size}명 선택 · 전체 ${characters.length}명</span><span class="meta orgRankCharHint">탭하여 열기</span></span></summary>`
      +`<div class="orgRankCharChips${sel.size?'':' hidden'}" data-org-rank-chips>${chips}</div>`
      +`<div class="uiux1v05LinkedBody orgRankCharBody">`
      +`<div class="orgRankCharScroll" data-org-rank-scroll>`
      +`<div class="orgRankCharSticky">`
      +`<div class="meta orgRankCharNote">이 계급에 속한 캐릭터를 체크하세요. 조직도 상세에 캐릭터 이름과 [프로필] 버튼으로 표시됩니다.</div>`
      +search
      +`</div>`
      +`<div class="orgRankCharList" data-org-rank-list>${listHtml}</div>`
      +`</div>`
      +`</div></details>`;
  }
  function refreshPicker(sec){
    if(!sec) return;
    const boxes=[...sec.querySelectorAll('input[data-org-rank-char-pick]')];
    const count=sec.querySelector('[data-org-rank-count]');
    const selectedBoxes=boxes.filter(b=>b.checked);
    if(count) count.textContent=`${selectedBoxes.length}명 선택 · 전체 ${boxes.length}명`;
    sec.querySelectorAll('[data-org-rank-group]').forEach(group=>{
      const picked=[...group.querySelectorAll('input[data-org-rank-char-pick]')].filter(b=>b.checked).length;
      const badge=group.querySelector('[data-org-rank-group-pick]');
      if(!badge) return;
      badge.textContent=groupPickText(picked);
      badge.classList.toggle('has-pick', picked>0);
    });
    const chips=sec.querySelector('[data-org-rank-chips]');
    if(chips){
      const names=selectedBoxes.map(b=>{
        const row=b.closest('[data-org-rank-char-row]');
        return row?trim(row.querySelector('.orgRankCharPickName')?.textContent):'';
      }).filter(Boolean);
      chips.innerHTML=names.map(n=>`<span class="orgRankCharChip">${esc(n)}</span>`).join('');
      chips.classList.toggle('hidden', names.length===0);
    }
  }
  window.updateOrgRankCharCount=function(el){
    const sec=el&&el.closest?el.closest('[data-org-rank-picker]'):null;
    refreshPicker(sec);
  };
  window.filterOrgRankChars=function(input){
    const sec=input&&input.closest?input.closest('[data-org-rank-picker]'):null;
    if(!sec) return;
    const query=trim(input.value).toLowerCase();
    if(!(sec.__rankAutoOpened instanceof Set)) sec.__rankAutoOpened=new Set();
    const autoOpened=sec.__rankAutoOpened;
    let visibleTotal=0;
    sec.querySelectorAll('[data-org-rank-group]').forEach(group=>{
      let visible=0;
      group.querySelectorAll('[data-org-rank-char-row]').forEach(row=>{
        const show=!query||String(row.textContent||'').toLowerCase().includes(query);
        row.classList.toggle('hidden', !show);
        if(show) visible++;
      });
      group.classList.toggle('hidden', visible===0);
      visibleTotal+=visible;
      const key=group.getAttribute('data-org-rank-group')||'';
      if(query&&visible>0){
        if(!group.hasAttribute('open')){ group.setAttribute('open',''); autoOpened.add(key); }
      }else if(!query&&autoOpened.has(key)){
        group.removeAttribute('open'); autoOpened.delete(key);
      }
    });
    const empty=sec.querySelector('[data-org-rank-empty]');
    if(empty) empty.classList.toggle('hidden', !query||visibleTotal>0);
  };

  /* ------------------------------------------------------------------ *
   *  newRelation / addRankRow / saveRelation 래핑
   * ------------------------------------------------------------------ */
  function relationIdFromCard(card){
    if(!card) return '';
    const btn=[...card.querySelectorAll('button')].find(b=>/saveRelation\('/.test(String(b.getAttribute('onclick')||'')));
    const m=btn?/saveRelation\('([^']+)'\)/.exec(String(btn.getAttribute('onclick')||'')):null;
    if(m) return m[1];
    const p=card.querySelector('[data-org-rank-picker]');
    return p?(p.getAttribute('data-org-relation-id')||''):'';
  }
  function appendPicker(row, relationId, selectedIds, pid){
    if(!row||row.querySelector('[data-org-rank-picker]')) return;
    pickerSeq++;
    const holder=document.createElement('div');
    holder.innerHTML=pickerHtml(relationId, pickerSeq, selectedIds, pid).trim();
    const picker=holder.firstElementChild;
    if(picker) row.appendChild(picker);
  }
  function injectPickersIntoEditor(){
    const card=document.getElementById('modalCard');
    if(!card) return false;
    const rows=[...card.querySelectorAll('#rankList .rankDetailRow')];
    if(!rows.length) return false;
    const rid=relationIdFromCard(card);
    if(!rid) return false;
    const doc=getDoc(KIND, rid);
    const pid=(doc&&doc.project)||currentProjectId;
    const initial=doc?normalizeRankCharacterIds(doc):[];
    rows.forEach((row,i)=>{
      const existing=row.querySelector('[data-org-rank-picker]');
      if(existing){
        if(existing.getAttribute('data-org-relation-id')!==rid) existing.setAttribute('data-org-relation-id', rid);
        return;
      }
      appendPicker(row, rid, initial[i]||[], pid);
    });
    return true;
  }
  window.injectOrgRankCharPickers=injectPickersIntoEditor;

  const prevNewRelation=window.newRelation;
  if(typeof prevNewRelation==='function'){
    window.newRelation=async function(r){
      let result;
      inEditor=true;
      try{ result=prevNewRelation.apply(this, arguments); }
      finally{ inEditor=false; }
      try{ result=await result; }catch(_){ }
      try{ injectPickersIntoEditor(); }catch(_){ }
      return result;
    };
  }
  const prevAddRankRow=window.addRankRow;
  window.addRankRow=function(){
    const result=typeof prevAddRankRow==='function'?prevAddRankRow.apply(this, arguments):undefined;
    try{
      const card=document.getElementById('modalCard');
      const rows=card?[...card.querySelectorAll('#rankList .rankDetailRow')]:[];
      const row=rows[rows.length-1];
      if(row&&!row.querySelector('[data-org-rank-picker]')){
        const rid=relationIdFromCard(card);
        const doc=rid?getDoc(KIND, rid):null;
        const pid=(doc&&doc.project)||currentProjectId;
        appendPicker(row, rid, [], pid);
      }
    }catch(_){ }
    return result;
  };

  function collectRankCharacters(card){
    const rows=card?[...card.querySelectorAll('#rankList .rankDetailRow')]:[];
    if(!rows.length) return null;
    const out=[];
    for(const row of rows){
      const name=trim(row.querySelector('.rankInput')?.value||'');
      if(!name) continue;
      const ids=[...row.querySelectorAll('input[data-org-rank-char-pick]:checked')].map(b=>b.value);
      out.push(ids);
    }
    return out;
  }
  function snapshotDoc(doc){
    if(!doc) return null;
    try{ return JSON.parse(JSON.stringify(doc)); }catch(_){ return Object.assign({}, doc); }
  }
  function applyRankCharacters(doc, before, collected){
    if(!doc||!doc.id) return false;
    const pid=doc.project||currentProjectId||'';
    const ranks=Array.isArray(doc.ranks)?doc.ranks:[];
    const next=ranks.map((_,i)=>validCharacterIds(collected[i]||[], pid));
    const prev=before&&Array.isArray(before.rankCharacterIds)?before.rankCharacterIds:null;
    const prevNorm=ranks.map((_,i)=>rankCharacterIdsAt(before?Object.assign({project:pid}, before):{ranks, rankCharacterIds:[], project:pid}, i));
    let changed=JSON.stringify(next)!==JSON.stringify(prevNorm);
    if(trim(doc.kind)==='소속'){
      if(changed||next.some(a=>a.length)||prev){
        doc.rankCharacterIds=next;
      }
    }else if(doc.rankCharacterIds){
      delete doc.rankCharacterIds;
      changed=true;
    }
    if(changed){
      try{ doc.updated=Date.now(); }catch(_){ }
      try{ persist(); }catch(_){ }
      try{ if(typeof renderRelations==='function') renderRelations(); }catch(_){ }
    }
    return changed;
  }

  const prevSaveRelation=window.saveRelation;
  if(typeof prevSaveRelation==='function'){
    window.saveRelation=async function(id){
      const card=document.getElementById('modalCard');
      const collected=collectRankCharacters(card);
      const wantTitle=trim(card&&card.querySelector('#rtitle')?card.querySelector('#rtitle').value:'');
      const before=snapshotDoc(getDoc(KIND, id));
      const result=await prevSaveRelation.apply(this, arguments);
      try{
        const modal=document.getElementById('modal');
        const closed=!modal||modal.classList.contains('hidden')||modal.classList.contains('closing');
        const doc=getDoc(KIND, id);
        if(closed&&doc&&trim(doc.title)===wantTitle&&collected){
          applyRankCharacters(doc, before, collected);
        }
      }catch(_){ }
      return result;
    };
  }

  /* ------------------------------------------------------------------ *
   *  [프로필] → 캐릭터 프로필 + '← 조직도로 돌아가기' · 스크롤 복귀
   * ------------------------------------------------------------------ */
  function injectOrgReturnButton(charId){
    if(!orgReturnContext||orgReturnContext.charId!==String(charId)) return;
    const card=document.getElementById('modalCard');
    if(!card) return;
    const tabs=card.querySelector('[data-character-profile-tabs]');
    if(!tabs||String(tabs.dataset.characterId)!==String(charId)) return;
    const foot=card.querySelector('.detailFooter');
    if(!foot) return;
    foot.querySelectorAll('.orgProfileReturnBtn').forEach(b=>b.remove());
    const rid=String(orgReturnContext.relationId||'');
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='orgProfileReturnBtn';
    btn.setAttribute('data-org-return', rid);
    btn.textContent=RETURN_LABEL;
    btn.onclick=function(){ window.returnToOrgFromProfile(rid); };
    foot.appendChild(btn);
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
  }
  function scheduleOrgReturnButton(charId){
    try{ injectOrgReturnButton(charId); }catch(_){ }
    [60,180,400,800].forEach(ms=>setTimeout(()=>{ try{ injectOrgReturnButton(charId); }catch(_){ } }, ms));
  }
  window.openCharacterProfileFromOrg=function(charId, relationId){
    const c=getDoc('characters', charId);
    if(!c){ alert('연동된 캐릭터를 찾을 수 없습니다.'); return; }
    const card=document.getElementById('modalCard');
    const scroll=card?(Number(card.scrollTop)||0):0;
    orgReturnContext={ charId:String(charId), relationId:String(relationId||''), scroll };
    pendingOrgScroll=null;
    try{ return window.viewDoc('characters', charId); }catch(_){ }
  };
  window.returnToOrgFromProfile=function(relationId){
    const rid=String(relationId||(orgReturnContext&&orgReturnContext.relationId)||'');
    const ctx=orgReturnContext;
    orgReturnContext=null;
    const doc=getDoc(KIND, rid);
    if(!doc){ alert('조직도를 찾을 수 없습니다.'); return; }
    const y=(ctx&&ctx.relationId===rid)?(Number(ctx.scroll)||0):0;
    pendingOrgScroll=y>0?{ id:rid, y }:null;
    try{ return window.viewDoc(KIND, rid); }catch(_){ }
  };
  function isRelationDetailCard(card, id){
    if(!card) return false;
    const wanted=String(id);
    return [...card.querySelectorAll('.detailFooter button')].some(b=>String(b.getAttribute('onclick')||'').includes("'relations','"+wanted+"'"));
  }
  function scheduleOrgScrollRestore(id){
    if(!pendingOrgScroll||pendingOrgScroll.id!==String(id)) return;
    const target=pendingOrgScroll; pendingOrgScroll=null;
    const apply=()=>{
      const card=document.getElementById('modalCard'); if(!card) return;
      const modal=document.getElementById('modal'); if(modal&&modal.classList.contains('hidden')) return;
      if(String(lastRelationDetail.id)!==String(id)) return;
      if(!isRelationDetailCard(card, id)) return;
      card.scrollTop=target.y;
    };
    [90,240,420].forEach(ms=>setTimeout(apply, ms));
  }

  const prevViewDocOrg=window.viewDoc;
  window.viewDoc=async function(kind, id){
    const result=await prevViewDocOrg.apply(this, arguments);
    try{
      if(kind==='relations'){
        orgReturnContext=null;
        lastRelationDetail={ id:String(id), at:Date.now() };
        scheduleOrgScrollRestore(id);
      }else if(kind==='characters'){
        if(orgReturnContext&&orgReturnContext.charId===String(id)) scheduleOrgReturnButton(id);
        else orgReturnContext=null;
      }else{
        orgReturnContext=null;
      }
    }catch(_){ }
    return result;
  };
  const prevCloseModalOrg=window.closeModal;
  if(typeof prevCloseModalOrg==='function'){
    window.closeModal=function(){
      orgReturnContext=null;
      pendingOrgScroll=null;
      return prevCloseModalOrg.apply(this, arguments);
    };
  }

  /* ------------------------------------------------------------------ *
   *  PDF / TXT — 계급별 캐릭터 이름 (0명 계급은 숨김)
   * ------------------------------------------------------------------ */
  const prevPdfMetaRowsOrg=window.pdfMetaRows;
  if(typeof prevPdfMetaRowsOrg==='function'){
    window.pdfMetaRows=function(kind, x){
      const rows=prevPdfMetaRowsOrg.apply(this, arguments)||[];
      try{
        if(kind==='relations'&&x&&x.kind==='소속'){
          rankEntriesWithCharacters(x).forEach(e=>{
            rows.push(['계급 · '+e.rank, e.characters.map(c=>c.name).join(', ')]);
          });
        }
      }catch(_){ }
      return rows;
    };
  }
  const prevItemTextOrg=window.itemText;
  if(typeof prevItemTextOrg==='function'){
    window.itemText=function(kind, x){
      let out=prevItemTextOrg.apply(this, arguments);
      try{
        if(kind==='relations'&&x&&x.kind==='소속'&&typeof out==='string'){
          const entries=rankEntriesWithCharacters(x);
          if(entries.length){
            out+=`\n\n계급별 캐릭터:\n`+entries.map(e=>`- ${e.rank}: ${e.characters.map(c=>c.name).join(', ')}`).join('\n');
          }
        }
      }catch(_){ }
      return out;
    };
  }

  window.csOrgRankCharacters={
    KIND, RETURN_LABEL,
    validCharacterIds, rankCharacterIdsAt, normalizeRankCharacterIds, rankEntriesWithCharacters,
    relationViz, rankCharRowsHtml, pickerHtml, injectPickersIntoEditor, collectRankCharacters, applyRankCharacters,
    openCharacterProfileFromOrg, returnToOrgFromProfile,
    getReturnContext:()=>orgReturnContext
  };
})();
