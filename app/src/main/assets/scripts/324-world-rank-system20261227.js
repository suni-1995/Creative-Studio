
// ===== v3.3.0: 설정 · 세계관 [계급] 시스템 (앱) =====
// v3.3.1: 캐릭터 상세 계급 박스 2열 정렬(좌 계급 : 등급 / 우 짧은 설명) · 캐릭터 PDF 계급 박스를 상단 메타 표 바로 아래(능력치 그래프 위)로 이동 · 설정 계급 PDF 등급별 테두리 카드 · 캐릭터 편집 창 계급 선택을 분류 바로 위로 이동
// - 설정 문서 type '계급' — rankName(계급 명칭, 작가 자유 지정) + rankTiers[{id,name,desc}](등급 목록 · 추가/수정/삭제/순서 이동)
// - 캐릭터 [현재 프로필] · [분기별 프로필] 에 linkedRanks[{rankId,tierId,tierName}] 복수 선택 (rankId/tierId 영구 참조 → 등급명을 바꿔도 자동 반영)
// - 캐릭터 상세 [현재 프로필]/[분기별 프로필] '내용' 바로 위:  계급 : 백작   황태자의 조력자  (복수는 줄별 · 탭하면 계급 설정으로)
// - 계급 설정 상세: 등급마다 `황가 : 아틀라티스 고국의 황가` + 구분선 + `관련 캐릭터` 이름 + 분기 배지(1부) + [프로필] (분기 연결이면 분기별 프로필 탭으로 이동)
// - PDF/TXT: 계급 설정(등급별 테두리 카드 · 관련 캐릭터 · break-inside:avoid · 강제 페이지 나눔 없음) · 캐릭터 현재/분기 프로필 메타 표 아래(능력치 그래프 위) 계급 박스
// - 새 전용 모듈 + 최소 연결 패치 (기존 312 특수/직업 · 308 조직도 계급별 캐릭터 패턴과 동일한 UX)
(function(){
  'use strict';
  if(window.csWorldRankSystem) return;

  const KIND='settings';
  const RANK_TYPE='계급';

  function trim(v){ return String(v==null?'':v).trim(); }
  function escAttr(v){ return esc(String(v==null?'':v)); }
  function creative(){ return !!currentProjectId && ['advanced','general','short','fanwork'].includes(currentProjectType()); }
  function pidOf(obj){ return (obj&&obj.project)||currentProjectId||''; }
  function modalClosed(){
    const m=document.getElementById('modal');
    return !m||m.classList.contains('hidden')||m.classList.contains('closing');
  }
  function newTierId(){ return 'rt_'+uid(); }

  /* ================================================================== *
   *  데이터 모델 — rankName / rankTiers[{id,name,desc}] / linkedRanks
   * ================================================================== */
  function normalizeRankTiers(raw){
    if(!Array.isArray(raw)) return [];
    const out=[]; const seen=new Set();
    raw.forEach((t,i)=>{
      if(!t||typeof t!=='object') return;
      const name=trim(t.name).slice(0,60);
      const desc=String(t.desc==null?'':t.desc).slice(0,300);
      if(!name&&!desc.trim()) return;
      let id=trim(t.id).slice(0,80)||('rt_'+(i+1));
      while(seen.has(id)) id=(trim(t.id)||('rt_'+(i+1)))+'_'+(out.length+1);
      seen.add(id);
      out.push({id,name,desc});
    });
    return out;
  }
  function rankNameOf(doc){ return doc&&doc.type===RANK_TYPE?trim(doc.rankName).slice(0,40):''; }
  /* 캐릭터 프로필·PDF 줄의 왼쪽 라벨은 항상 '계급' (예: 계급 : 백작  황태자의 조력자) */
  function rankLabelOf(doc){ return '계급'; }
  function rankTiersOf(doc){ return doc&&doc.type===RANK_TYPE?normalizeRankTiers(doc.rankTiers):[]; }
  function rankDocById(id){
    const d=getDoc(KIND, trim(id));
    return d&&d.type===RANK_TYPE?d:null;
  }
  function checkRankRefs(raw, pid){
    const project=pid||currentProjectId||'';
    const out=[]; const seen=new Set();
    for(const r of (Array.isArray(raw)?raw:[])){
      if(!r||typeof r!=='object') continue;
      const rankId=trim(r.rankId), tierId=trim(r.tierId);
      if(!rankId||!tierId) continue;
      const key=rankId+'::'+tierId;
      if(seen.has(key)) continue;
      const doc=rankDocById(rankId);
      if(!doc||(doc.project||'')!==project) continue;
      seen.add(key);
      out.push({rankId:doc.id,tierId,tierName:trim(r.tierName).slice(0,60),note:trim(r.note).slice(0,120)});
    }
    return out;
  }
  function resolveRankRef(ref, pid){
    const doc=rankDocById(ref.rankId);
    if(!doc||(doc.project||'')!==(pid||currentProjectId||'')) return null;
    const tier=rankTiersOf(doc).find(t=>t.id===ref.tierId)||null;
    return {
      doc, rankId:doc.id, tierId:ref.tierId,
      label:rankLabelOf(doc),
      tierName:tier?(tier.name||''):(trim(ref.tierName)||''),
      tierDesc:tier?trim(tier.desc):'',
      note:trim(ref.note).slice(0,120),
      missing:!tier
    };
  }
  function resolvedRanksFor(obj, pid){
    return checkRankRefs(obj&&obj.linkedRanks, pid).map(r=>resolveRankRef(r, pid)).filter(Boolean);
  }
  function branchLabelOf(bp, index){ return trim(bp&&bp.title)||('분기 '+(index+1)); }
  function charactersForTier(doc, tierId){
    if(!doc||doc.type!==RANK_TYPE) return [];
    const project=doc.project||currentProjectId||'';
    const out=[];
    for(const c of (db.characters||[])){
      if(!c||typeof c!=='object'||(c.project||'')!==project) continue;
      const curRef=checkRankRefs(c.linkedRanks, project).find(r=>r.rankId===doc.id&&r.tierId===tierId)||null;
      const cur=!!curRef;
      const branches=[];
      (Array.isArray(c.branchProfiles)?c.branchProfiles:[]).forEach((bp,i)=>{
        if(!bp||typeof bp!=='object') return;
        const ref=checkRankRefs(bp.linkedRanks, project).find(r=>r.rankId===doc.id&&r.tierId===tierId);
        if(ref) branches.push({ id:trim(bp.id)||'', title:branchLabelOf(bp,i), index:i, note:ref.note||'' });
      });
      if(cur||branches.length){
        const note=(curRef&&curRef.note)||(branches.find(b=>b.note)||{}).note||'';
        out.push({ character:c, current:cur, note, branches });
      }
    }
    return out;
  }

  /* ================================================================== *
   *  계급 설정 상세 — 등급별 `이름 : 설명` + 구분선 + 관련 캐릭터 + [프로필]
   * ================================================================== */
  function rankTierCardsHtml(doc){
    const tiers=rankTiersOf(doc);
    if(!tiers.length) return '';
    const rid=escAttr(doc.id||'');
    const cards=tiers.map((t,idx)=>{
      const entries=charactersForTier(doc, t.id);
      const charsHtml=entries.length
        ? entries.map(({character:c,branches,note})=>{
            const cid=escAttr(c.id||'');
            const name=trim(c.name)||'이름 없음';
            const badges=(branches||[]).map(b=>`<span class="wrBranchBadge" data-wr-branch-badge="${escAttr(b.id)}"${b.note?` title="${escAttr(b.note)}"`:''}>${esc(b.title)}</span>`).join('');
            const firstBranch=branches&&branches[0]?branches[0].id:'';
            return `<div class="wrRankCharRow" data-wr-rank-char="${cid}">`
              +`<div class="wrRankCharMain"><span class="wrRankCharName">${esc(name)}</span>${badges?`<span class="wrRankCharBadges">${badges}</span>`:''}${note?`<span class="wrRankCharNote" data-wr-rank-char-note>${esc(note)}</span>`:''}</div>`
              +`<button type="button" class="wrRankCharProfileBtn" data-wr-rank-profile-btn="${cid}" data-wr-rank-id="${rid}" data-wr-tier-id="${escAttr(t.id)}" data-wr-branch-id="${escAttr(firstBranch)}" aria-label="${escAttr(name)} 프로필 보기" onclick="openCharacterProfileFromRank('${cid}','${rid}','${escAttr(t.id)}','${escAttr(firstBranch)}')">프로필</button>`
              +`</div>`;
          }).join('')
        : '<div class="wrRankNoChars" data-wr-rank-nochars>등록된 캐릭터 없음</div>';
      return `<div class="wrRankTierCard" data-wr-rank-tier="${escAttr(t.id)}">`
        +`<div class="wrRankTierHead"><b class="wrRankTierName">${esc(t.name||('등급 '+(idx+1)))}</b>${t.desc.trim()?`<span class="wrRankTierSep"> : </span><span class="wrRankTierDesc">${esc(t.desc)}</span>`:''}</div>`
        +`<div class="wrRankTierDivider" aria-hidden="true"></div>`
        +`<div class="wrRankTierCharsLabel">관련 캐릭터</div>`
        +`<div class="wrRankTierChars">${charsHtml}</div>`
        +`</div>`;
    }).join('');
    return `<div class="detailSection wrRankDetailSection" data-wr-rank-detail="${rid}">`
      +`<div class="csRelSectionHead"><div class="detailLabel">${esc(rankNameOf(doc)||'계급 등급')}</div><span class="csRelSectionCount">${tiers.length}개</span></div>`
      +`<div class="wrRankTierList">${cards}</div></div>`;
  }
  function injectRankDetailSection(id){
    const card=document.getElementById('modalCard'); if(!card) return false;
    const doc=getDoc(KIND, id); if(!doc||doc.type!==RANK_TYPE) return false;
    // 같은 설정 상세인지 확인 (제목 + 푸터 버튼) — openModal 직후 잠깐 hidden 이어도 즉시 주입한다
    const footBtn=[...card.querySelectorAll('.detailFooter button')].some(b=>String(b.getAttribute('onclick')||'').includes("'settings','"+String(id)+"'"));
    if(!footBtn) return false;
    const titleEl=card.querySelector('.detailTitle');
    if(titleEl&&trim(titleEl.textContent)!==trim(titleOf(KIND,doc))) return false;
    card.querySelectorAll('[data-wr-rank-detail]').forEach(el=>el.remove());
    const html=rankTierCardsHtml(doc); if(!html) return true;
    const holder=document.createElement('div');
    holder.innerHTML=html.trim();
    const node=holder.firstElementChild; if(!node) return false;
    const stack=card.querySelector('.stack')||card;
    const contentSec=[...stack.children].find(el=>el.classList&&el.classList.contains('detailSection')&&el.querySelector(':scope > .detailLabel')?.textContent.trim()==='내용');
    if(contentSec) contentSec.insertAdjacentElement('afterend',node);
    else{
      const anchor=card.querySelector('[data-setting-linked-chars]')||card.querySelector('.fix28CommentSection')||card.querySelector('.detailFooter');
      if(anchor) anchor.insertAdjacentElement('beforebegin',node);
      else (card.querySelector('.stack')||card).appendChild(node);
    }
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
    return true;
  }

  /* [프로필] → 캐릭터 프로필 (분기 연결만 있으면 분기별 프로필 탭 + 해당 분기로 이동 · '← 설정으로 돌아가기'는 303 재사용) */
  function scheduleBranchJump(charId, rankId, tierId, branchId){
    const apply=()=>{
      const card=document.getElementById('modalCard'); if(!card) return;
      const tabs=card.querySelector('[data-character-profile-tabs]');
      if(!tabs||String(tabs.dataset.characterId)!==String(charId)) return;
      try{ window.csSetCharacterProfileTab(charId,'branch'); }catch(_){ }
      const bc=[...card.querySelectorAll('[data-branch-profile]')].find(el=>el.getAttribute('data-branch-profile')===String(branchId));
      if(bc){
        bc.classList.add('wrBranchFocus');
        try{ if(typeof bc.scrollIntoView==='function') bc.scrollIntoView({block:'start'}); }catch(_){ }
        setTimeout(()=>{ try{ bc.classList.remove('wrBranchFocus'); }catch(_){ } },1800);
      }
    };
    [0,60,180,320].forEach(ms=>setTimeout(apply,ms));
  }
  window.openCharacterProfileFromRank=function(charId, rankId, tierId, branchId){
    const c=getDoc('characters', charId);
    if(!c){ alert('연결된 캐릭터를 찾을 수 없습니다.'); return; }
    let p=null;
    try{
      if(typeof window.openCharacterProfileFromSetting==='function') p=window.openCharacterProfileFromSetting(charId, rankId);
      else p=window.viewDoc('characters', charId);
    }catch(_){ try{ p=window.viewDoc('characters', charId); }catch(__){ } }
    try{
      const cur=checkRankRefs(c.linkedRanks, pidOf(c)).some(r=>r.rankId===String(rankId)&&r.tierId===String(tierId));
      if(branchId && !cur) Promise.resolve(p).then(()=>scheduleBranchJump(charId, rankId, tierId, branchId));
    }catch(_){ }
    return p;
  };
  window.openRankSettingFromCharacter=function(charId, rankId){
    try{
      if(typeof window.openSettingFromCharacter==='function') return window.openSettingFromCharacter(charId, rankId);
    }catch(_){ }
    return window.viewDoc(KIND, rankId);
  };

  /* ================================================================== *
   *  캐릭터 상세 [현재 프로필]/[분기별 프로필] — '내용' 바로 위 계급 줄
   * ================================================================== */
  function rankLinesHtml(refs, pid, sourceCharId, attrs){
    const list=checkRankRefs(refs, pid).map(r=>resolveRankRef(r, pid)).filter(Boolean);
    if(!list.length) return '';
    const cid=escAttr(sourceCharId||'');
    const rows=list.map(e=>{
      const rid=escAttr(e.rankId);
      const label=esc(e.label);
      const tier=esc(e.tierName||'(등급 이름 없음)');
      // v3.3.1: 왼쪽 `계급 : 등급` / 오른쪽 짧은 설명 2열 grid (설명이 없으면 왼쪽 열만) — 탭하면 계급 설정으로 이동
      const desc=e.note?` <span class="wrProfileRankDesc" data-wr-profile-rank-note>${esc(e.note)}</span>`:'';
      return `<button type="button" class="wrProfileRankRow${e.missing?' is-missing':''}${e.note?' has-note':''}" data-wr-profile-rank data-rank-id="${rid}" data-tier-id="${escAttr(e.tierId)}" aria-label="${escAttr((e.label||'계급')+' '+(e.tierName||'')+' 설정 열기')}" onclick="openRankSettingFromCharacter('${cid}','${rid}')">`
        +`<span class="wrProfileRankMain"><span class="wrProfileRankLabel">${label}</span><span class="wrProfileRankColon"> : </span><span class="wrProfileRankTier">${tier}</span></span>${desc}</button>`;
    }).join('');
    return `<div class="wrProfileRanks" data-wr-profile-ranks="${escAttr(attrs||cid)}">${rows}</div>`;
  }
  function injectCharacterRankBlocks(charId){
    const card=document.getElementById('modalCard'); if(!card) return false;
    const character=getDoc('characters', charId); if(!character) return false;
    const tabs=card.querySelector('[data-character-profile-tabs]');
    const stack=card.querySelector('.stack');
    if(tabs&&String(tabs.dataset.characterId)!==String(charId)) return false;
    if(!tabs&&stack){
      const dt=card.querySelector('.detailTitle');
      if(dt&&trim(dt.textContent)!==trim(character.name||'이름 없음')) return false;
    }
    if(!tabs&&!stack) return false;
    card.querySelectorAll('[data-wr-profile-ranks]').forEach(el=>el.remove());
    const pid=pidOf(character);
    // 현재 프로필: '내용' 섹션 바로 위
    const curPane=tabs?card.querySelector('[data-profile-pane="current"]'):stack;
    if(curPane){
      const curHtml=rankLinesHtml(character.linkedRanks, pid, character.id, 'current:'+character.id);
      if(curHtml){
        const contentSec=[...curPane.querySelectorAll(':scope > .detailSection')].find(el=>el.querySelector(':scope > .detailLabel')?.textContent.trim()==='내용');
        const holder=document.createElement('div'); holder.innerHTML=curHtml.trim();
        const node=holder.firstElementChild;
        if(node){
          if(contentSec) contentSec.insertAdjacentElement('beforebegin',node);
          else curPane.insertAdjacentElement('afterbegin',node);
        }
      }
    }
    // 분기별 프로필: 각 분기 카드의 '내용' 바로 위
    (Array.isArray(character.branchProfiles)?character.branchProfiles:[]).forEach(bp=>{
      if(!bp||typeof bp!=='object') return;
      const bpId=String(bp.id||'');
      const bpHtml=rankLinesHtml(bp.linkedRanks, pid, character.id, 'branch:'+bpId);
      if(!bpHtml) return;
      const branchCard=[...card.querySelectorAll('[data-branch-profile]')].find(el=>el.getAttribute('data-branch-profile')===bpId);
      if(!branchCard) return;
      const bodySec=branchCard.querySelector('.branchBodySection');
      const holder=document.createElement('div'); holder.innerHTML=bpHtml.trim();
      const node=holder.firstElementChild;
      if(!node) return;
      if(bodySec) bodySec.insertAdjacentElement('beforebegin',node);
      else branchCard.appendChild(node);
    });
    return true;
  }

  /* ================================================================== *
   *  계급 설정 편집 창 — 계급 명칭 + 등급 목록(추가 · 삭제 · 순서 이동)
   * ================================================================== */
  function rankTierEditorRowHtml(t,i){
    const id=escAttr(t.id||'');
    return `<div class="csSubCard wrTierEditCard" data-cs-rank-tier-row="${i}" data-tier-id="${id}">`
      +`<div class="csSubHead"><b class="csSubNum" data-cs-sub-num>${i+1}.</b>`
      +`<span class="wrTierMoveBtns">`
      +`<button type="button" class="wrTierMoveBtn" data-wr-tier-move="up" onclick="csMoveRankTier(this,-1)" aria-label="등급 위로 이동"${i===0?' disabled':''}>↑</button>`
      +`<button type="button" class="wrTierMoveBtn" data-wr-tier-move="down" onclick="csMoveRankTier(this,1)" aria-label="등급 아래로 이동">↓</button>`
      +`</span>`
      +`<button type="button" class="danger csSubDelBtn" onclick="csRemoveRankTier(this)">삭제</button></div>`
      +`<input class="csRankTierName" maxlength="60" placeholder="등급 이름 (예: 황가, 백작, S)" value="${escAttr(t.name||'')}">`
      +`<textarea class="csRankTierDesc" maxlength="300" placeholder="등급 설명 (예: 아틀라티스 고국의 황가)">${esc(t.desc||'')}</textarea>`
      +`</div>`;
  }
  function rankTypeEditorHtml(doc){
    const tiers=rankTiersOf(doc);
    const rows=tiers.map(rankTierEditorRowHtml).join('');
    return `<div class="csTypeBlock wrTypeBlock" data-cs-type-block="rank" data-cs-rank-block>`
      +`<div class="detailLabel">계급 명칭</div>`
      +`<input id="csRankNameInput" class="csTypeInput wrRankNameInput" maxlength="40" placeholder="작가가 정하는 계급 이름 (예: 아틀란티스 작위, 마법사 랭크)" value="${escAttr(rankNameOf(doc))}">`
      +`<div class="meta wrRankNameNote">비워 두면 화면에 '계급'으로 표시됩니다.</div>`
      +`<div class="detailLabel wrRankTiersLabel">등급 목록</div>`
      +`<div class="csSubList wrTierList" id="csRankTierList" data-cs-rank-tier-list>${rows||'<div class="meta csSubEmpty">아직 등급이 없습니다. [등급 추가]로 등급을 적어 보세요.</div>'}</div>`
      +`<button type="button" class="csSubAddBtn" onclick="csAddRankTier()">＋ 등급 추가</button>`
      +`</div>`;
  }
  function settingEditorDoc(){
    const card=document.getElementById('modalCard');
    if(!card||!card.querySelector('#stitle')||!card.querySelector('#stype')) return null;
    const btn=[...card.querySelectorAll('button')].find(b=>String(b.getAttribute('onclick')||'').includes('saveSetting('));
    const m=/saveSetting\('([^']+)'\)/.exec(btn?btn.getAttribute('onclick'):'');
    const id=m?m[1]:'';
    const existing=id?getDoc(KIND,id):null;
    const stype=trim(card.querySelector('#stype').value);
    const type=stype||(existing?existing.type:'세계관');
    const base=existing?Object.assign({},existing):{ id:id||'', title:'', type, linkedIds:[], project:currentProjectId };
    base.type=type;
    return { card, id, existing, doc:base, type };
  }
  function insertRankFieldsHolder(card, holder){
    const typeFields=card.querySelector('#csTypeFieldsV300');
    if(typeFields&&typeFields.children.length){ typeFields.insertAdjacentElement('afterend',holder); return; }
    const rel=card.querySelector('#csRelSections');
    if(rel){ rel.insertAdjacentElement('afterend',holder); return; }
    const sync=card.querySelector('#settingCharSyncSection');
    if(sync){ sync.insertAdjacentElement('afterend',holder); return; }
    const group=card.querySelector('#sgroup');
    if(group){
      const anc=(group.nextElementSibling&&group.nextElementSibling.classList&&group.nextElementSibling.classList.contains('appSelectButton'))?group.nextElementSibling:group;
      anc.insertAdjacentElement('afterend',holder);
      return;
    }
    const right=[...card.querySelectorAll('.right')].pop();
    if(right) right.insertAdjacentElement('beforebegin',holder);
    else (card.querySelector('.stack')||card).appendChild(holder);
  }
  function injectRankTypeFields(){
    const info=settingEditorDoc(); if(!info) return false;
    const { card, doc, type }=info;
    let holder=card.querySelector('#csRankTypeFields');
    if(type!==RANK_TYPE){ if(holder) holder.remove(); return false; }
    const html=rankTypeEditorHtml(doc);
    if(!holder){
      holder=document.createElement('div');
      holder.id='csRankTypeFields';
      holder.className='csTypeFields csRankTypeFields';
      holder.setAttribute('data-wr-rank-fields', RANK_TYPE);
      insertRankFieldsHolder(card, holder);
    }
    holder.innerHTML=html;
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
    return true;
  }
  function renumberRankTierRows(list){
    if(!list) return;
    const rows=[...list.querySelectorAll('[data-cs-rank-tier-row]')];
    rows.forEach((row,i)=>{
      row.setAttribute('data-cs-rank-tier-row', String(i));
      const num=row.querySelector('[data-cs-sub-num]');
      if(num) num.textContent=(i+1)+'.';
      const up=row.querySelector('[data-wr-tier-move="up"]');
      const down=row.querySelector('[data-wr-tier-move="down"]');
      if(up) up.disabled=(i===0);
      if(down) down.disabled=(i===rows.length-1);
    });
  }
  window.csAddRankTier=function(){
    const list=document.getElementById('csRankTierList'); if(!list) return;
    const empty=list.querySelector('.csSubEmpty'); if(empty) empty.remove();
    const i=list.querySelectorAll('[data-cs-rank-tier-row]').length;
    list.insertAdjacentHTML('beforeend', rankTierEditorRowHtml({id:newTierId(),name:'',desc:''}, i));
    renumberRankTierRows(list);
    const last=[...list.querySelectorAll('[data-cs-rank-tier-row]')].pop();
    const inp=last&&last.querySelector('.csRankTierName');
    if(inp){ try{ inp.focus(); }catch(_){ } }
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
  };
  window.csRemoveRankTier=function(btn){
    const row=btn&&btn.closest?btn.closest('[data-cs-rank-tier-row]'):null; if(!row) return;
    const list=row.parentElement; row.remove();
    if(list&&!list.querySelector('[data-cs-rank-tier-row]')){
      list.innerHTML='<div class="meta csSubEmpty">아직 등급이 없습니다. [등급 추가]로 등급을 적어 보세요.</div>';
    }else renumberRankTierRows(list);
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
  };
  window.csMoveRankTier=function(btn, dir){
    const row=btn&&btn.closest?btn.closest('[data-cs-rank-tier-row]'):null; if(!row) return;
    const list=row.parentElement;
    const sib=dir<0?row.previousElementSibling:row.nextElementSibling;
    if(!sib||!sib.hasAttribute||!sib.hasAttribute('data-cs-rank-tier-row')) return;
    if(dir<0) list.insertBefore(row, sib);
    else list.insertBefore(sib, row);
    renumberRankTierRows(list);
  };
  function captureRankFieldsFromCard(card){
    if(!card) return null;
    const block=card.querySelector('#csRankTypeFields');
    if(!block) return null;
    const rankName=trim(block.querySelector('#csRankNameInput')?.value).slice(0,40);
    const tiers=[...block.querySelectorAll('[data-cs-rank-tier-row]')].map(row=>{
      const id=trim(row.getAttribute('data-tier-id'))||newTierId();
      row.setAttribute('data-tier-id', id);
      return {
        id,
        name:trim(row.querySelector('.csRankTierName')?.value).slice(0,60),
        desc:String(row.querySelector('.csRankTierDesc')?.value||'').slice(0,300)
      };
    }).filter(t=>t.name||t.desc.trim());
    const seen=new Set();
    const unique=[];
    for(const t of tiers){
      let id=t.id;
      while(seen.has(id)) id=id+'_'+(unique.length+1);
      seen.add(id);
      unique.push({id,name:t.name,desc:t.desc});
    }
    return { rankName, rankTiers: unique };
  }
  function applyRankFields(doc, captured){
    if(!doc||!captured||doc.type!==RANK_TYPE) return false;
    let changed=false;
    const wantName=trim(captured.rankName).slice(0,40);
    if((doc.rankName||'')!==wantName){
      if(wantName) doc.rankName=wantName; else delete doc.rankName;
      changed=true;
    }
    const want=normalizeRankTiers(captured.rankTiers);
    if(JSON.stringify(rankTiersOf(doc))!==JSON.stringify(want)){
      if(want.length) doc.rankTiers=want; else delete doc.rankTiers;
      changed=true;
    }
    if(changed){
      try{ doc.updated=Date.now(); }catch(_){ }
      try{ persist(); }catch(_){ }
      try{ renderSettings(); }catch(_){ }
    }
    return changed;
  }
  function cleanupRanksOnTypeChange(doc, beforeType){
    if(!doc||beforeType!==RANK_TYPE||doc.type===RANK_TYPE) return false;
    const pid=pidOf(doc); let changed=false;
    for(const c of (db.characters||[])){
      if(!c||typeof c!=='object'||(c.project||'')!==pid) continue;
      let touched=false;
      if(Array.isArray(c.linkedRanks)){
        const next=c.linkedRanks.filter(r=>!r||trim(r.rankId)!==doc.id);
        if(next.length!==c.linkedRanks.length){ if(next.length) c.linkedRanks=next; else delete c.linkedRanks; touched=true; }
      }
      for(const bp of (Array.isArray(c.branchProfiles)?c.branchProfiles:[])){
        if(!bp||typeof bp!=='object'||!Array.isArray(bp.linkedRanks)) continue;
        const next=bp.linkedRanks.filter(r=>!r||trim(r.rankId)!==doc.id);
        if(next.length!==bp.linkedRanks.length){ if(next.length) bp.linkedRanks=next; else delete bp.linkedRanks; touched=true; }
      }
      if(touched){ try{ c.updated=Date.now(); }catch(_){ } changed=true; }
    }
    if(changed){
      try{ persist(); }catch(_){ }
      try{ renderCharacters(); }catch(_){ }
    }
    return changed;
  }
  const prevNewSettingV330=window.newSetting;
  window.newSetting=async function(x){
    const result=await prevNewSettingV330.apply(this,arguments);
    try{
      if(creative()){
        injectRankTypeFields();
        const card=document.getElementById('modalCard');
        const stype=card&&card.querySelector('#stype');
        if(stype&&!stype.dataset.csRankV330Bound){
          stype.dataset.csRankV330Bound='1';
          stype.addEventListener('change',()=>{ try{ injectRankTypeFields(); }catch(_){ } });
        }
      }
    }catch(_){ }
    return result;
  };
  const prevSaveSettingV330=window.saveSetting;
  window.saveSetting=function(id){
    let captured=null, beforeType='';
    try{
      const info=settingEditorDoc();
      if(info){
        beforeType=info.existing?trim(info.existing.type):'';
        captured=captureRankFieldsFromCard(info.card);
      }
    }catch(_){ }
    const result=prevSaveSettingV330.apply(this,arguments);
    try{
      if(captured&&modalClosed()){
        const doc=getDoc(KIND,id);
        if(doc){
          const wantTitle=trim(document.getElementById('stitle')?.value||'');
          if(!wantTitle||trim(doc.title)===wantTitle){
            if(doc.type===RANK_TYPE) applyRankFields(doc,captured);
            if(beforeType===RANK_TYPE) cleanupRanksOnTypeChange(doc,beforeType);
          }
        }
      }
    }catch(_){ }
    return result;
  };

  /* ================================================================== *
   *  계급 복수 선택 피커 (캐릭터 현재 프로필 & 분기별 프로필 공용)
   * ================================================================== */
  function rankDocsForProject(pid){
    return (db.settings||[]).filter(s=>s&&typeof s==='object'&&(s.project||'')===(pid||currentProjectId||'')&&s.type===RANK_TYPE);
  }
  function rankPickerHtml(refs, pid, opts){
    const docs=rankDocsForProject(pid);
    const cleanRefs=checkRankRefs(refs, pid);
    const sel=new Set(cleanRefs.map(r=>r.rankId+'::'+r.tierId));
    const noteMap=new Map(cleanRefs.map(r=>[r.rankId+'::'+r.tierId,r.note||'']));
    let totalTiers=0;
    const groups=docs.map(doc=>{
      const tiers=rankTiersOf(doc);
      totalTiers+=tiers.length;
      const picked=tiers.filter(t=>sel.has(doc.id+'::'+t.id)).length;
      const rows=tiers.length?tiers.map(t=>{
        const key=doc.id+'::'+t.id, checked=sel.has(key);
        const noteVal=noteMap.get(key)||'';
        return `<div class="wrTierPickItem" data-wr-tier-item="${escAttr(t.id)}">`
          +`<label class="wrTierPickRow" data-wr-tier-row="${escAttr(t.id)}" data-wr-rank-row="${escAttr(doc.id)}">`
          +`<input type="checkbox" class="wrTierCheck" data-wr-rank-check data-rank-id="${escAttr(doc.id)}" data-tier-id="${escAttr(t.id)}" data-tier-name="${escAttr(t.name||'')}" value="${escAttr(key)}" ${checked?'checked':''} onchange="updateWrRankPickerCount(this)">`
          +`<span class="wrTierPickMain"><span class="wrTierPickName">${esc(t.name||'(등급 이름 없음)')}</span>${t.desc.trim()?`<span class="wrTierPickDesc">${esc(t.desc)}</span>`:''}</span></label>`
          +`<div class="wrTierNoteWrap${checked?'':' hidden'}" data-wr-tier-note-wrap>`
          +`<input type="text" class="wrTierNoteInput" data-wr-tier-note data-rank-id="${escAttr(doc.id)}" data-tier-id="${escAttr(t.id)}" maxlength="120" placeholder="짧은 설명 (예: 황태자의 조력자)" value="${escAttr(noteVal)}" aria-label="${escAttr((t.name||'등급')+' 짧은 설명')}">`
          +`</div></div>`;
      }).join(''):'<div class="meta wrTierEmpty">이 계급에 등록된 등급이 없습니다. 먼저 계급 설정에서 등급을 추가해 주세요.</div>';
      return `<details class="wrRankGroup" data-wr-rank-group="${escAttr(doc.id)}">`
        +`<summary class="wrRankGroupHead"><span class="wrRankGroupName"><b>${esc(trim(doc.title)||'계급 설정')}</b>${rankNameOf(doc)?`<span class="meta wrRankGroupSub">${esc(rankNameOf(doc))}</span>`:''}</span>`
        +`<span class="wrRankGroupMeta"><span class="wrRankGroupPick${picked?' has-pick':''}" data-wr-group-pick>${picked?picked+'개 선택':''}</span><span class="wrRankGroupCount">${tiers.length}개 등급</span></span></summary>`
        +`<div class="wrRankGroupRows">${rows}</div></details>`;
    }).join('');
    const listHtml=docs.length?groups:'<div class="meta wrPickerEmpty">이 프로젝트에 계급 설정이 없습니다. 설정 · 세계관에서 유형을 계급으로 만들어 주세요.</div>';
    return `<details class="linkedBox uiux1v05LinkedBox wrPicker" id="${escAttr(opts.id)}" data-wr-picker="${escAttr(opts.field)}">`
      +`<summary class="wrPickerSummary"><span class="wrPickerSummaryText"><b>계급 (복수 선택)</b><span class="meta wrPickerCount">${sel.size}개 선택 · 전체 ${totalTiers}개 등급</span><span class="meta wrPickerHint">탭하여 열기</span></span></summary>`
      +`<div class="uiux1v05LinkedBody wrPickerBody">`
      +`<div class="wrPickerScroll">`
      +`<div class="wrPickerSticky"><div class="meta wrPickerNote">${esc(opts.note||'')}</div></div>`
      +`<div class="wrPickerList">${listHtml}</div>`
      +`</div></div></details>`;
  }
  window.updateWrRankPickerCount=function(el){
    const picker=el&&el.closest?el.closest('[data-wr-picker]'):null;
    if(!picker) return;
    if(el&&el.hasAttribute&&el.hasAttribute('data-wr-rank-check')){
      const item=el.closest('[data-wr-tier-item]');
      const wrap=item&&item.querySelector('[data-wr-tier-note-wrap]');
      if(wrap) wrap.classList.toggle('hidden', !el.checked);
    }
    const boxes=[...picker.querySelectorAll('input[data-wr-rank-check]')];
    const count=picker.querySelector('.wrPickerCount');
    if(count) count.textContent=`${boxes.filter(b=>b.checked).length}개 선택 · 전체 ${boxes.length}개 등급`;
    picker.querySelectorAll('[data-wr-rank-group]').forEach(group=>{
      const picked=[...group.querySelectorAll('input[data-wr-rank-check]')].filter(b=>b.checked).length;
      const badge=group.querySelector('[data-wr-group-pick]');
      if(!badge) return;
      badge.textContent=picked?picked+'개 선택':'';
      badge.classList.toggle('has-pick',picked>0);
    });
  };
  function captureRankRefs(holder, pid){
    if(!holder) return null;
    const refs=[];
    holder.querySelectorAll('input[data-wr-rank-check]:checked').forEach(cb=>{
      const rankId=cb.getAttribute('data-rank-id')||'';
      const tierId=cb.getAttribute('data-tier-id')||'';
      const tierName=cb.getAttribute('data-tier-name')||'';
      const item=cb.closest('[data-wr-tier-item]');
      const noteInput=item&&item.querySelector('input[data-wr-tier-note]');
      const note=noteInput?trim(noteInput.value).slice(0,120):'';
      if(rankId&&tierId) refs.push({rankId,tierId,tierName,note});
    });
    return checkRankRefs(refs, pid);
  }

  /* ---------- 캐릭터 현재 프로필 편집 창 ---------- */
  /* v3.3.1: `계급 (복수 선택)` 을 `분류` 필드 바로 위로 배치 (분류 → [계급] → 직업·특수) */
  function injectCharacterRankPicker(character){
    if(!creative()) return false;
    const card=document.getElementById('modalCard'); if(!card||!card.querySelector('#cname')) return false;
    card.querySelectorAll('#csCharRankPickerHolder').forEach(el=>el.remove());
    const holder=document.createElement('div');
    holder.id='csCharRankPickerHolder';
    holder.className='csRelSections csCharRankPickerHolder';
    holder.setAttribute('data-wr-char-rank-picker','');
    holder.innerHTML=rankPickerHtml(character&&character.linkedRanks, pidOf(character), {
      id:'csCharRankPicker', field:'linkedRanks',
      note:'이 캐릭터의 계급·신분·랭크를 여러 개 선택할 수 있습니다. 계급 설정 상세의 등급별 관련 캐릭터에도 함께 표시됩니다.'
    }).trim();
    const classification=card.querySelector('#cclassification');
    const clsBlock=classification?(classification.closest('.stack')||classification):null;
    if(clsBlock) clsBlock.insertAdjacentElement('beforebegin',holder);
    else{
      const pickers=card.querySelector('#csCharEditorPickers');
      if(pickers) pickers.insertAdjacentElement('beforebegin',holder);
      else{
        const anchor2=card.querySelector('#crace')?.closest('.row');
        if(anchor2) anchor2.insertAdjacentElement('afterend',holder);
        else{
          const right=[...card.querySelectorAll('.right')].pop();
          if(right) right.insertAdjacentElement('beforebegin',holder);
          else (card.querySelector('.stack')||card).appendChild(holder);
        }
      }
    }
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
    return true;
  }
  const prevNewCharacterV330=window.newCharacter;
  window.newCharacter=async function(x){
    const result=await prevNewCharacterV330.apply(this,arguments);
    try{
      const obj=x==null?{}:(typeof x==='string'?decodeObj(x):x);
      const doc=obj&&obj.id?getDoc('characters',obj.id):null;
      const base=doc||obj||{};
      injectCharacterRankPicker(base);
    }catch(_){ }
    return result;
  };
  function applyCharacterRanks(id, refs){
    const c=getDoc('characters',id); if(!c) return false;
    const pid=pidOf(c);
    const next=checkRankRefs(refs, pid);
    const before=Array.isArray(c.linkedRanks)?c.linkedRanks:[];
    const same=JSON.stringify(before.map(r=>({rankId:trim(r&&r.rankId),tierId:trim(r&&r.tierId),note:trim(r&&r.note)})))===JSON.stringify(next.map(r=>({rankId:r.rankId,tierId:r.tierId,note:r.note})));
    if(same){
      if(next.length&&!Array.isArray(c.linkedRanks)) c.linkedRanks=next;
      // tierName 스냅샷만 보정
      if(next.length&&JSON.stringify(before.map(r=>trim(r&&r.tierName)))!==JSON.stringify(next.map(r=>r.tierName))) c.linkedRanks=next;
      return false;
    }
    if(next.length) c.linkedRanks=next; else delete c.linkedRanks;
    c.updated=Date.now();
    try{ persist(); }catch(_){ }
    try{ renderCharacters(); }catch(_){ }
    return true;
  }
  const prevSaveCharacterV330=window.saveCharacter;
  window.saveCharacter=function(id){
    let captured=null;
    try{
      const card=document.getElementById('modalCard');
      const holder=card&&card.querySelector('#csCharRankPickerHolder');
      if(holder){
        const c0=getDoc('characters',id);
        captured=captureRankRefs(holder, (c0&&c0.project)||currentProjectId||'');
      }
    }catch(_){ }
    const result=prevSaveCharacterV330.apply(this,arguments);
    if(captured){
      const apply=()=>{ try{ if(modalClosed()) applyCharacterRanks(id,captured); }catch(_){ } };
      apply();
      try{ Promise.resolve(result).then(apply); }catch(_){ }
    }
    return result;
  };

  /* ---------- 캐릭터 분기별 프로필 편집 창 ---------- */
  function branchEditorInfo(card){
    if(!card) return null;
    const btn=[...card.querySelectorAll('button')].find(b=>/saveBranchProfile\('/.test(String(b.getAttribute('onclick')||'')));
    const m=btn?/saveBranchProfile\('([^']*)','([^']*)'\)/.exec(String(btn.getAttribute('onclick')||'')):null;
    if(!m) return null;
    return { charId:m[1], branchId:m[2] };
  }
  function injectBranchRankPicker(charId, branchId){
    const card=document.getElementById('modalCard'); if(!card) return false;
    const stack=card.querySelector('.branchProfileEditor'); if(!stack) return false;
    card.querySelectorAll('#csBranchRankPickerHolder').forEach(el=>el.remove());
    const c=getDoc('characters',charId); if(!c) return false;
    const bp=(Array.isArray(c.branchProfiles)?c.branchProfiles:[]).find(x=>x&&x.id===branchId)||null;
    const holder=document.createElement('div');
    holder.id='csBranchRankPickerHolder';
    holder.className='csBranchRankPickerHolder';
    holder.setAttribute('data-wr-branch-rank-picker','');
    holder.innerHTML=rankPickerHtml(bp?bp.linkedRanks:[], pidOf(c), {
      id:'csBranchRankPicker', field:'branchLinkedRanks',
      note:'이 시기의 프로필에 해당하는 계급·등급을 선택합니다. 여러 개 선택할 수 있습니다.'
    }).trim();
    const body=card.querySelector('#branchBody');
    if(body) body.insertAdjacentElement('beforebegin',holder);
    else{
      const right=stack.querySelector('.right');
      if(right) right.insertAdjacentElement('beforebegin',holder);
      else stack.appendChild(holder);
    }
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
    return true;
  }
  const prevOpenBranchV330=window.openBranchProfileEditor;
  if(typeof prevOpenBranchV330==='function'){
    window.openBranchProfileEditor=function(charId, branchId){
      const r=prevOpenBranchV330.apply(this,arguments);
      try{ injectBranchRankPicker(charId, branchId); }catch(_){ }
      return r;
    };
  }
  const prevAddBranchV330=window.addBranchProfile;
  if(typeof prevAddBranchV330==='function'){
    window.addBranchProfile=function(charId){
      const r=prevAddBranchV330.apply(this,arguments);
      try{
        const card=document.getElementById('modalCard');
        const info=branchEditorInfo(card);
        if(info) injectBranchRankPicker(info.charId, info.branchId);
      }catch(_){ }
      return r;
    };
  }
  const prevSaveBranchV330=window.saveBranchProfile;
  if(typeof prevSaveBranchV330==='function'){
    window.saveBranchProfile=function(charId, branchId){
      let refs=null;
      try{
        const card=document.getElementById('modalCard');
        const holder=card&&card.querySelector('#csBranchRankPickerHolder');
        if(holder){
          const c0=getDoc('characters',charId);
          refs=captureRankRefs(holder, (c0&&c0.project)||currentProjectId||'');
        }
      }catch(_){ }
      const result=prevSaveBranchV330.apply(this,arguments);
      if(refs){
        try{
          /* v3.6.3: 분기 프로필 저장은 편집 모달을 닫는 대신 `viewDoc('characters')` 로 상세 화면을
             다시 그린다. 캐릭터에 초상화·음악이 있으면 viewDoc 이 비동기 getFile 을 await 하는 동안
             모달이 아직 열려 있어(modalClosed() false) 아래 저장 블록이 통째로 건너뛰어졌다.
             → 모달 상태를 따지지 않고 항상 저장한 뒤, 상세 화면이 그려진 뒤 계급 박스를 다시 주입한다. */
          const c=getDoc('characters',charId);
          const bp=c&&(Array.isArray(c.branchProfiles)?c.branchProfiles:[]).find(x=>x&&x.id===branchId);
          if(bp){
            if(refs.length) bp.linkedRanks=refs; else delete bp.linkedRanks;
            c.updated=Date.now();
            persist();
            try{ renderCharacters(); }catch(_){ }
            const reinject=()=>{ try{ injectCharacterRankBlocks(charId); }catch(_){ } };
            reinject();
            [40,130,320,640].forEach(ms=>setTimeout(reinject,ms));
            try{ Promise.resolve(result).then(reinject); }catch(_){ }
          }
        }catch(_){ }
      }
      return result;
    };
  }

  /* ================================================================== *
   *  viewDoc 래핑 — 계급 상세 / 캐릭터 프로필 계급 줄
   * ================================================================== */
  const prevViewDocV330=window.viewDoc;
  window.viewDoc=async function(kind,id){
    const result=await prevViewDocV330.apply(this,arguments);
    try{
      if(kind==='settings'){
        const doc=getDoc(KIND,id);
        if(doc&&doc.type===RANK_TYPE){
          const run=()=>{ try{ injectRankDetailSection(id); }catch(_){ } };
          run();
          [40,130,320,640].forEach(ms=>setTimeout(run,ms));
        }
      }else if(kind==='characters'){
        const run=()=>{ try{ injectCharacterRankBlocks(id); }catch(_){ } };
        run();
        [40,130,320,640].forEach(ms=>setTimeout(run,ms));
      }
    }catch(_){ }
    return result;
  };

  /* ================================================================== *
   *  PDF · TXT
   * ================================================================== */
  function insertBeforeCommentOrEnd(html,block,entryMode){
    if(!block) return html;
    html=String(html||'');
    const ci=html.indexOf('<section class="fix28PdfComments"');
    if(ci>=0){
      if(entryMode){ const closeIdx=html.lastIndexOf('</div>',ci); if(closeIdx>=0) return html.slice(0,closeIdx)+block+html.slice(closeIdx); return html.slice(0,ci)+block+html.slice(ci); }
      return html.slice(0,ci)+block+html.slice(ci);
    }
    if(entryMode){ const j=html.lastIndexOf('</div>'); return j>=0?html.slice(0,j)+block+html.slice(j):html+block; }
    const end=html.lastIndexOf('</article>'); return end>=0?html.slice(0,end)+block+html.slice(end):html+block;
  }
  function settingRankPdfBlockHtml(doc){
    if(!doc||doc.type!==RANK_TYPE) return '';
    const tiers=rankTiersOf(doc);
    if(!tiers.length) return '';
    // v3.3.1: 등급별 깔끔한 테두리 카드 — 상단 연회색 틴트 헤더(`A급 : 설명`) + 하단 흰 배경 패딩 영역(`관련 캐릭터` + 목록)
    const cards=tiers.map((t,idx)=>{
      const entries=charactersForTier(doc, t.id);
      const charsHtml=entries.length
        ? entries.map(({character:c,branches,note})=>{
            const name=esc(trim(c.name)||'이름 없음');
            const badges=(branches||[]).map(b=>`<span class="wrPdfBranchBadge">(${esc(b.title)})</span>`).join(' ');
            return `<div class="wrPdfRankChar" data-pdf-rank-char="${escAttr(c.id||'')}">${name}${badges?' '+badges:''}${note?` <span class="wrPdfRankCharNote">— ${esc(note)}</span>`:''}</div>`;
          }).join('')
        : '<div class="wrPdfRankNoChars">등록된 캐릭터 없음</div>';
      return `<div class="wrPdfRankTier" data-pdf-rank-tier="${escAttr(t.id)}">`
        +`<div class="wrPdfRankTierHead"><b class="wrPdfRankTierName">${esc(t.name||('등급 '+(idx+1)))}</b>${t.desc.trim()?`<span class="wrPdfRankTierSep"> : </span><span class="wrPdfRankTierDesc">${esc(t.desc)}</span>`:''}</div>`
        +`<div class="wrPdfRankTierBody">`
        +`<div class="wrPdfRankCharsLabel">관련 캐릭터</div>`
        +`<div class="wrPdfRankChars">${charsHtml}</div>`
        +`</div></div>`;
    }).join('');
    return `<section class="wrPdfRankBlock" data-pdf-rank-setting="${escAttr(doc.id||'')}">`
      +`<h4>${esc(rankNameOf(doc)||'계급')}<span class="csSettingRelPdfCount">등급 ${tiers.length}개</span></h4>`
      +`<div class="wrPdfRankTierList">${cards}</div></section>`;
  }
  /* v3.3.1: 캐릭터 프로필 계급 박스 — 위 메타 표와 톤을 맞춘 표 형식(왼쪽 헤더셀 `계급` + 오른쪽 줄별 `A급  짧은 설명`) */
  function charPdfRankLinesHtml(refs, pid, attrs){
    const list=checkRankRefs(refs, pid).map(r=>resolveRankRef(r, pid)).filter(Boolean);
    if(!list.length) return '';
    const rows=list.map(e=>{
      const desc=e.note?` <span class="wrPdfRankLineDesc">${esc(e.note)}</span>`:'';
      return `<tr data-pdf-rank-line="${escAttr(e.rankId)}"><th>${esc(e.label)}</th><td><b class="wrPdfRankLineTier">${esc(e.tierName||'')}</b>${desc}</td></tr>`;
    }).join('');
    return `<section class="wrPdfRankBox" data-pdf-char-ranks="${escAttr(attrs||'1')}"><table class="wrPdfRankTable"><tbody>${rows}</tbody></table></section>`;
  }
  /* 현재 프로필: 상단 메타 표(분류 행) 바로 아래 = `능력치 그래프` 바로 위에 계급 박스를 둔다. */
  function charRankCurrentAnchor(html, entryMode){
    const markers=['<section class="pdfStatGraphBlock"','<section class="pdfCharacterSkillBlock','<section class="pdfCharacterJobBlock', entryMode?'<section class="entryBody">':'<section class="pdfBody">'];
    let best=-1;
    for(const mk of markers){
      const i=html.indexOf(mk);
      if(i>=0&&(best<0||i<best)) best=i;
    }
    if(best>=0) return best;
    for(const heroEnd of ['</tbody></table></div></section>','</tbody></table></section>']){
      const hi=html.indexOf(heroEnd);
      if(hi>=0) return hi+heroEnd.length;
    }
    return -1;
  }
  /* 분기별 프로필: 각 분기 카드 머리글 바로 아래(첫 블록인 능력치 그래프 바로 위)에 계급 박스를 둔다. */
  function insertBranchRankBox(html, bpId, block){
    const bpMarker='data-pdf-branch-id="'+escAttr(bpId)+'"';
    const bpAt=html.indexOf(bpMarker);
    if(bpAt<0) return html;
    const nextBp=html.indexOf('data-pdf-branch-id="', bpAt+bpMarker.length);
    const end=nextBp>0?nextBp:html.length;
    let best=-1;
    for(const mk of ['<section class="pdfStatGraphBlock"','<section class="pdfCharacterSkillBlock','<section class="entryBody pdfBranchBody">']){
      const i=html.indexOf(mk, bpAt);
      if(i>=0&&i<end&&(best<0||i<best)) best=i;
    }
    if(best<0){
      const headAt=html.indexOf('<div class="pdfBranchHead">', bpAt);
      if(headAt>=0&&headAt<end){
        const close=html.indexOf('</div>', headAt);
        if(close>=0&&close<end) best=close+'</div>'.length;
      }
    }
    if(best<0) return html;
    return html.slice(0,best)+block+html.slice(best);
  }
  function insertCharRankPdf(html, character, entryMode){
    if(!html||!character) return html;
    const pid=pidOf(character);
    // 현재 프로필: 상단 메타 표 바로 아래 — 능력치 그래프 바로 위
    const curBlock=charPdfRankLinesHtml(character.linkedRanks, pid, 'current');
    if(curBlock){
      const at=charRankCurrentAnchor(html, entryMode);
      if(at>=0) html=html.slice(0,at)+curBlock+html.slice(at);
    }
    // 분기별 프로필: 각 분기 카드 머리글 바로 아래 — 분기 능력치 그래프 바로 위
    (Array.isArray(character.branchProfiles)?character.branchProfiles:[]).forEach(bp=>{
      if(!bp||typeof bp!=='object'||!trim(bp.id)) return;
      const block=charPdfRankLinesHtml(bp.linkedRanks, pid, 'branch:'+bp.id);
      if(!block) return;
      html=insertBranchRankBox(html, bp.id, block);
    });
    return html;
  }
  const prevProjectEntryV330=window.projectEntryHtml;
  if(typeof prevProjectEntryV330==='function'){
    window.projectEntryHtml=async function(kind,x){
      let html=await prevProjectEntryV330.apply(this,arguments);
      try{
        if(kind==='settings'&&x&&x.type===RANK_TYPE) html=insertBeforeCommentOrEnd(html, settingRankPdfBlockHtml(x), true);
        else if(kind==='characters'&&x) html=insertCharRankPdf(html, x, true);
      }catch(_){ }
      return html;
    };
  }
  const prevPdfDocumentV330=window.pdfDocumentHtml;
  if(typeof prevPdfDocumentV330==='function'){
    window.pdfDocumentHtml=async function(kind,x){
      let html=await prevPdfDocumentV330.apply(this,arguments);
      try{
        if(kind==='settings'&&x&&x.type===RANK_TYPE) html=insertBeforeCommentOrEnd(html, settingRankPdfBlockHtml(x), false);
        else if(kind==='characters'&&x) html=insertCharRankPdf(html, x, false);
      }catch(_){ }
      return html;
    };
  }
  const prevItemTextV330=window.itemText;
  if(typeof prevItemTextV330==='function'){
    window.itemText=function(kind,x){
      let out=prevItemTextV330.apply(this,arguments);
      try{
        if(kind==='settings'&&x&&x.type===RANK_TYPE&&typeof out==='string'){
          const tiers=rankTiersOf(x);
          if(tiers.length){
            const lines=tiers.map(t=>{
              const entries=charactersForTier(x,t.id);
              const names=entries.map(({character:c,branches,note})=>{
                const nm=trim(c.name)||'이름 없음';
                const bs=(branches||[]).map(b=>`(${b.title})`).join(' ');
                return nm+(bs?' '+bs:'')+(note?' — '+note:'');
              }).join(', ');
              return `- ${t.name||'등급'}${t.desc.trim()?' : '+t.desc.replace(/\s+/g,' ').trim():''}\n  관련 캐릭터: ${names||'등록된 캐릭터 없음'}`;
            });
            out+=`\n\n계급 등급:\n`+lines.join('\n');
          }
        }else if(kind==='characters'&&x&&typeof out==='string'){
          const list=checkRankRefs(x.linkedRanks, pidOf(x)).map(r=>resolveRankRef(r, pidOf(x))).filter(Boolean);
          if(list.length){
            const lines=list.map(e=>`${e.label}: ${e.tierName}${e.note?'  '+e.note.replace(/\s+/g,' ').trim():''}`);
            const sep=out.indexOf('\n\n');
            if(sep>=0) out=out.slice(0,sep)+'\n'+lines.join('\n')+out.slice(sep);
            else out+='\n\n'+lines.join('\n');
          }
        }
      }catch(_){ }
      return out;
    };
  }
  const prevPdfPrintCssV330=window.pdfPrintCss;
  if(typeof prevPdfPrintCssV330==='function'){
    window.pdfPrintCss=function(){
      let base='';
      try{ base=prevPdfPrintCssV330.apply(this,arguments)||''; }catch(_){ base=''; }
      return base+`
.wrPdfRankBlock{margin-top:14px;break-inside:auto!important;page-break-inside:auto!important}
.wrPdfRankBlock h4{display:flex;align-items:baseline;gap:8px;font-size:10.4pt;margin:0 0 7px;padding-bottom:5px;border-bottom:1px solid #d8d6dc;font-weight:820;color:#202027}
.wrPdfRankTierList{display:block}
/* v3.3.1: 등급별 테두리 카드 — 상단 연회색 틴트 헤더 + 하단 흰 배경 패딩 영역 · 카드 간 여유 간격 · break-inside:avoid */
.wrPdfRankTier{margin:0 0 10px;border:1px solid #d8d5e0;border-radius:7px;overflow:hidden;background:#fff;break-inside:avoid!important;page-break-inside:avoid!important}
.wrPdfRankTier:last-child{margin-bottom:0}
.wrPdfRankTierHead{padding:6px 10px;background:#f3f2f5;border-bottom:1px solid #e2e0e6;font-size:10pt;line-height:1.45;color:#202027;font-weight:700}
.wrPdfRankTierName{font-weight:850;color:#202027}
.wrPdfRankTierSep{color:#55535e;font-weight:700}
.wrPdfRankTierDesc{color:#55535e;font-weight:600}
.wrPdfRankTierBody{padding:7px 10px 8px;background:#fff}
.wrPdfRankCharsLabel{font-size:8.8pt;font-weight:780;color:#55535e;margin:0 0 3px}
.wrPdfRankChars{display:block}
.wrPdfRankChar{font-size:9.4pt;line-height:1.55;color:#202027;padding:1px 0}
.wrPdfRankCharNote{font-size:8.8pt;color:#66636d;font-weight:600}
.wrPdfBranchBadge{font-size:8.4pt;color:#6a6875;font-weight:680}
.wrPdfRankNoChars{font-size:9pt;color:#8b8894}
/* v3.3.1: 캐릭터 프로필 계급 박스 — 메타 표와 같은 톤(얇은 #d8d5e0 테두리 + 은은한 #f5f4f8 배경 · 왼쪽 헤더셀 '계급' + 오른쪽 줄별 'A급  설명') */
.wrPdfRankBox{margin:0 0 14px;border:1px solid #d8d5e0;border-radius:6px;background:#f5f4f8;break-inside:avoid!important;page-break-inside:avoid!important;overflow:hidden}
.wrPdfRankTable{width:100%;border-collapse:collapse;margin:0!important;font-size:9.4pt}
.wrPdfRankTable th{width:16%;padding:6px 9px;background:#efeef3;border-right:1px solid #e2e0e6;border-bottom:1px solid #e2e0e6;text-align:left;font-weight:780;color:#55535e;vertical-align:top;white-space:nowrap}
.wrPdfRankTable td{padding:6px 9px;background:#f9f8fb;border-bottom:1px solid #e2e0e6;color:#202027;line-height:1.5;vertical-align:top;overflow-wrap:anywhere}
.wrPdfRankTable tr:last-child th,.wrPdfRankTable tr:last-child td{border-bottom:0}
.wrPdfRankLineTier{font-weight:850;color:#202027}
.wrPdfRankLineDesc{font-weight:600;color:#55535e}
`;
    };
  }

  window.csWorldRankSystem={
    RANK_TYPE,
    normalizeRankTiers, rankNameOf, rankLabelOf, rankTiersOf, checkRankRefs, resolveRankRef, resolvedRanksFor,
    charactersForTier, rankTierCardsHtml, injectRankDetailSection,
    rankLinesHtml, injectCharacterRankBlocks,
    rankTypeEditorHtml, injectRankTypeFields, captureRankFieldsFromCard, applyRankFields, cleanupRanksOnTypeChange,
    rankPickerHtml, captureRankRefs, injectCharacterRankPicker, applyCharacterRanks, injectBranchRankPicker,
    openCharacterProfileFromRank, openRankSettingFromCharacter,
    settingRankPdfBlockHtml, charPdfRankLinesHtml, insertCharRankPdf
  };
})();
