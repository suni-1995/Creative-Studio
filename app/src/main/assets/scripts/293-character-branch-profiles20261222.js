
(function(){
  'use strict';
  if(window.csCharacterBranchProfiles) return;

  const CS=window.csCharacterSkills||{};
  const CG=window.csCharacterStatGraph||{};
  const pendingReturn=new Map();

  function trim(v){ return String(v==null?'':v).trim(); }
  function skillDocs(){ return (db.settings||[]).filter(s=>s&&s.project===currentProjectId&&s.type==='스킬'); }

  /* ---------- 데이터 정규화 / 공통 스킬 해석 ---------- */
  function normalizeBranchProfiles(character){
    if(!character) return [];
    if(!Array.isArray(character.branchProfiles)) character.branchProfiles=[];
    let changed=false;
    const out=[];
    for(const bp of character.branchProfiles){
      if(!bp||typeof bp!=='object'){ changed=true; continue; }
      if(!bp.id){ bp.id='bp_'+uid(); changed=true; }
      if(!Array.isArray(bp.commonSkills)){ bp.commonSkills=[]; changed=true; }
      if(!Array.isArray(bp.individualSkills)){ bp.individualSkills=[]; changed=true; }
      if(typeof bp.title!=='string'){ bp.title=bp.title==null?'':String(bp.title); changed=true; }
      if(typeof bp.period!=='string'){ bp.period=bp.period==null?'':String(bp.period); changed=true; }
      if(typeof bp.body!=='string'){ bp.body=bp.body==null?'':String(bp.body); changed=true; }
      for(const s of bp.individualSkills){
        if(s&&typeof s==='object'&&!s.id){ s.id='isk_'+uid(); changed=true; }
      }
      out.push(bp);
    }
    if(out.length!==character.branchProfiles.length){ character.branchProfiles=out; changed=true; }
    if(changed){ try{ persist(); }catch(_){ } }
    return out;
  }
  function branchById(character, branchId){
    if(!character||!Array.isArray(character.branchProfiles)) return null;
    return character.branchProfiles.find(x=>x&&x.id===branchId)||null;
  }
  function resolveCommonSkillDocs(rawList, projectId){
    const out=[];
    for(const item of Array.isArray(rawList)?rawList:[]){
      let ref='';
      if(typeof item==='string') ref=item;
      else if(item&&typeof item==='object') ref=item.id||item.key||item.settingId||'';
      ref=trim(ref); if(!ref) continue;
      let doc=(db.settings||[]).find(s=>s&&s.id===ref);
      if(!doc) doc=(db.settings||[]).find(s=>s&&s.type==='스킬'&&s.key===ref);
      if(!doc||doc.type!=='스킬') continue;
      if(projectId && (doc.project||'')!==projectId) continue;
      if(out.some(d=>d.id===doc.id)) continue;
      out.push(doc);
    }
    return out;
  }

  /* ---------- 상세 화면: 분기별 프로필 카드 ---------- */
  function branchStatSectionHtml(character, bp){
    const cid=esc(character.id||''), bid=esc(bp.id||'');
    const items=CG.normalizeStatItems?CG.normalizeStatItems(bp.statGraph):null;
    if(!items){
      return `<div class="detailSection branchStatSection" data-branch-stat-section="empty">
        <div class="characterStatHead"><div class="detailLabel">능력치 그래프</div></div>
        <button type="button" class="characterStatAddBtn" data-branch-stat-add onclick="openBranchStatGraphEditor('${cid}','${bid}')">능력치 그래프 추가</button>
      </div>`;
    }
    const total=CG.statTotalOf(items), rank=CG.statRankForTotal(total);
    const legend=items.map((it,i)=>{
      const isMax=it.value>100;
      return `<div class="characterStatLegendRow" data-branch-stat-row-index="${i}"><span class="characterStatLegendName" title="${esc(it.name)}">${esc(it.name)}</span><span class="characterStatLegendVal${isMax?' isMax':''}">${isMax?'<span class="characterStatMaxTag">MAX</span>':''}<span data-branch-stat-legend-value="${it.value}">${esc(String(it.value))}</span></span></div>`;
    }).join('');
    return `<div class="detailSection branchStatSection" data-branch-stat-section="graph" data-stat-total="${total}" data-stat-rank="${rank}">
      <div class="characterStatHead">
        <div class="detailLabel">능력치 그래프</div>
        <div class="characterStatActions">
          <button type="button" data-branch-stat-edit onclick="openBranchStatGraphEditor('${cid}','${bid}')">수정</button>
          <button type="button" data-branch-stat-remove onclick="removeBranchStatGraph('${cid}','${bid}')">그래프 제거</button>
        </div>
      </div>
      <div class="characterStatCard">
        <div class="characterStatTop">
          <div class="characterStatTotal"><span>총합</span><b data-branch-stat-total-value>${esc(String(total))}</b></div>
          <div class="characterStatRank"><span class="characterStatRankLabel">종합 랭크</span><span class="characterStatRankBadge${rank==='F'?' rank-low':''}" data-branch-stat-rank-badge>${esc(rank)}</span></div>
        </div>
        <div class="characterStatChartWrap">${CG.statRadarSvg(items)}</div>
        <div class="characterStatLegend">${legend}</div>
      </div>
    </div>`;
  }
  function branchSkillSectionHtml(character, bp){
    const cid=esc(character.id||''), bid=esc(bp.id||'');
    const projectId=character.project||currentProjectId;
    const commons=resolveCommonSkillDocs(bp.commonSkills, projectId);
    const inds=(bp.individualSkills||[]).filter(s=>s&&typeof s==='object'&&CS.skillTrim(s.name));
    const rail=obj=>{ const kind=CS.skillKindLabel(obj), meta=CS.skillMetaOf(obj), attr=meta.skillAttr||''; return `<span class="characterSkillRail"><span class="characterSkillBadge">${esc(kind)}</span>${attr?`<span class="characterSkillAttr" data-skill-attr-badge>${esc(attr)}</span>`:''}</span>`; };
    const commonRows=commons.map(doc=>{
      const meta=CS.skillMetaText(doc), desc=CS.skillRowDescText(CS.pdfSkillPlainText(doc));
      return `<button type="button" class="characterSkillRow csSkillDescRow" data-skill-source="common" data-setting-id="${esc(doc.id)}" data-branch-id="${bid}" onclick="openCommonSkillDetail('${esc(doc.id)}','${cid}','${bid}')">${rail(doc)}<span class="characterSkillMain"><span class="characterSkillName">${esc(doc.title||'제목 없음')}</span>${desc?`<span class="characterSkillDesc">${esc(desc)}</span>`:''}</span>${meta?`<span class="characterSkillMeta">${esc(meta)}</span>`:''}</button>`;
    }).join('');
    const indRows=inds.map(s=>{
      const sid=esc(s.id||''), meta=CS.skillMetaText(s), desc=CS.skillRowDescText(CS.skillDescOf(s));
      return `<button type="button" class="characterSkillRow csSkillDescRow" data-skill-source="individual" data-skill-id="${sid}" data-branch-id="${bid}" onclick="openIndividualSkillDetail('${cid}','${sid}','${bid}')">${rail(s)}<span class="characterSkillMain"><span class="characterSkillName">${esc(CS.skillTrim(s.name))}</span>${desc?`<span class="characterSkillDesc">${esc(desc)}</span>`:''}</span>${meta?`<span class="characterSkillMeta">${esc(meta)}</span>`:''}</button>`;
    }).join('');
    return `<div class="detailSection characterSkillSection branchSkillSection" data-branch-skill-section="${bid}">
      <div class="characterSkillHead">
        <div class="detailLabel">스킬</div>
        <div class="characterSkillActions">
          <button type="button" data-branch-common-skill-pick onclick="openCommonSkillPicker('${cid}','${bid}')">공통 스킬 연결</button>
          <button type="button" data-branch-individual-skill-add onclick="openIndividualSkillEditor('${cid}','','${bid}')">개별 스킬 추가</button>
        </div>
      </div>
      <div class="characterSkillGroup" data-skill-group="common">
        <div class="characterSkillGroupTitle">공통 스킬</div>
        ${commonRows||'<div class="characterSkillEmpty">연결된 공통 스킬이 없습니다.</div>'}
      </div>
      <div class="characterSkillGroup" data-skill-group="individual">
        <div class="characterSkillGroupTitle">개별 스킬</div>
        ${indRows||'<div class="characterSkillEmpty">등록된 개별 스킬이 없습니다.</div>'}
      </div>
    </div>`;
  }
  function branchCardHtml(character, bp, index){
    const cid=esc(character.id||''), bid=esc(bp.id||'');
    const plain=bp.bodyHtml?String(sanitizeRich(bp.bodyHtml)).replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').trim():String(bp.body||'').trim();
    const body=plain?(bp.bodyHtml?sanitizeRich(bp.bodyHtml):esc(bp.body||'').replace(/\n/g,'<br>')):'<span class="meta">작성된 내용이 없습니다.</span>';
    return `<section class="branchProfileCard" data-branch-profile="${bid}" data-branch-id="${bid}">
      <div class="branchProfileHead">
        <div class="branchProfileTitleWrap">
          <div class="branchProfileTitle" data-branch-title>${esc(trim(bp.title)||('분기 '+(index+1)))}</div>
          <div class="meta branchProfilePeriod" data-branch-period>${esc(trim(bp.period)||'시기 미지정')}</div>
        </div>
        <div class="branchProfileActions">
          <button type="button" data-branch-edit onclick="openBranchProfileEditor('${cid}','${bid}')">수정</button>
          <button type="button" class="danger" data-branch-delete onclick="deleteBranchProfile('${cid}','${bid}')">삭제</button>
        </div>
      </div>
      ${branchStatSectionHtml(character, bp)}
      ${branchSkillSectionHtml(character, bp)}
      <div class="detailSection branchBodySection">
        <div class="detailLabel">내용</div>
        <div class="detailBody" data-branch-body>${body}</div>
      </div>
    </section>`;
  }
  function branchPaneHtml(character){
    const list=normalizeBranchProfiles(character);
    const cid=esc(character.id||'');
    const cards=list.map((bp,i)=>branchCardHtml(character,bp,i)).join('');
    return `<div class="charBranchList" data-branch-list>${cards||'<div class="empty charBranchEmpty">아직 기록한 분기별 프로필이 없습니다.<br>아래 [+ 분기 추가]로 시기별 변화를 기록해 보세요.</div>'}</div>
    <button type="button" class="branchAddBtn" data-branch-add onclick="addBranchProfile('${cid}')">+ 분기 추가</button>`;
  }

  /* ---------- 상세 화면 구성: [현재 프로필] | [분기별 프로필] 탭 ---------- */
  function captureContext(charId){
    if(charId==null) return;
    const card=document.getElementById('modalCard'); if(!card) return;
    const tabs=card.querySelector('[data-character-profile-tabs]');
    if(!tabs||String(tabs.dataset.characterId)!==String(charId)) return;
    const active=tabs.querySelector('.charProfileTab.active')?.dataset.profileTab||'current';
    pendingReturn.set(String(charId),{tab:active, scrollTop:Number(card.scrollTop)||0});
  }
  function scheduleCardScroll(charId, y){
    const apply=()=>{
      const card=document.getElementById('modalCard'); if(!card) return;
      const tabs=card.querySelector('[data-character-profile-tabs]');
      if(!tabs||tabs.dataset.characterId!==String(charId)) return;
      card.scrollTop=y;
    };
    apply();
    if(typeof requestAnimationFrame==='function'){ try{ requestAnimationFrame(apply); }catch(_){ } }
    setTimeout(apply,60);
    setTimeout(apply,180);
  }
  window.csSetCharacterProfileTab=function(charId, tab){
    const card=document.getElementById('modalCard'); if(!card) return;
    const tabs=card.querySelector('[data-character-profile-tabs]');
    if(!tabs||String(tabs.dataset.characterId)!==String(charId)) return;
    const which=tab==='branch'?'branch':'current';
    tabs.querySelectorAll('.charProfileTab').forEach(b=>{
      const on=b.dataset.profileTab===which;
      b.classList.toggle('active',on);
      b.setAttribute('aria-selected',on?'true':'false');
    });
    card.querySelectorAll('[data-profile-pane]').forEach(p=>{
      p.classList.toggle('hidden',p.dataset.profilePane!==which);
    });
  };
  function buildCharacterProfileView(charId){
    const card=document.getElementById('modalCard'); if(!card) return;
    const stack=card.querySelector('.stack'); if(!stack) return;
    if(card.querySelector('[data-character-profile-tabs]')) return;
    const character=getDoc('characters',charId); if(!character) return;
    const contentSec=[...stack.children].find(el=>el.classList&&el.classList.contains('detailSection')&&el.querySelector('.detailLabel')?.textContent.trim()==='내용');
    if(!contentSec) return;
    stack.classList.add('charProfileStack');
    const cid=esc(character.id||'');
    const tabs=document.createElement('div');
    tabs.className='charProfileTabs';
    tabs.dataset.characterProfileTabs='1';
    tabs.dataset.characterId=String(character.id||'');
    tabs.setAttribute('role','tablist');
    tabs.innerHTML=`<button type="button" role="tab" class="charProfileTab active" aria-selected="true" data-profile-tab="current" onclick="csSetCharacterProfileTab('${cid}','current')">현재 프로필</button><button type="button" role="tab" class="charProfileTab" aria-selected="false" data-profile-tab="branch" onclick="csSetCharacterProfileTab('${cid}','branch')">분기별 프로필</button>`;
    contentSec.parentNode.insertBefore(tabs,contentSec);
    const curPane=document.createElement('div');
    curPane.className='charProfilePane charProfileCurrentPane';
    curPane.dataset.profilePane='current';
    tabs.insertAdjacentElement('afterend',curPane);
    let node=contentSec;
    while(node && !(node.classList&&node.classList.contains('detailFooter'))){
      const next=node.nextElementSibling;
      curPane.appendChild(node);
      node=next;
    }
    const branchPane=document.createElement('div');
    branchPane.className='charProfilePane charBranchPane hidden';
    branchPane.dataset.profilePane='branch';
    branchPane.innerHTML=branchPaneHtml(character);
    curPane.insertAdjacentElement('afterend',branchPane);
    const pending=pendingReturn.get(String(character.id));
    if(pending){
      pendingReturn.delete(String(character.id));
      const which=pending.tab==='branch'?'branch':'current';
      window.csSetCharacterProfileTab(character.id, which);
      if(typeof pending.scrollTop==='number') scheduleCardScroll(character.id, pending.scrollTop);
      if(pending.scrollToBranchId){
        for(const delay of [0,60,180]){
          setTimeout(()=>{
            const c2=document.getElementById('modalCard');
            const tabs2=c2&&c2.querySelector('[data-character-profile-tabs]');
            if(!tabs2||tabs2.dataset.characterId!==String(character.id)) return;
            const target=c2.querySelector('[data-branch-profile="'+String(pending.scrollToBranchId).replace(/"/g,'')+'"]');
            if(target&&typeof target.scrollIntoView==='function'){ try{ target.scrollIntoView({block:'start'}); }catch(_){ try{ target.scrollIntoView(); }catch(__){ } } }
            else if(c2){ c2.scrollTop=c2.scrollHeight||0; }
          }, delay);
        }
      }
    }
  }

  /* ---------- 분기 추가 · 이름/시기/내용 편집 · 삭제 ---------- */
  function openBranchEditorModal(c, bp, isNew){
    const cid=esc(c.id), bid=esc(bp.id);
    openModal(`<div class="stack branchProfileEditor" data-branch-profile-editor="${bid}"${isNew?' data-branch-profile-new="1"':''}>
      <div><h2>${isNew?'분기 프로필 추가':'분기 프로필'}</h2><div class="meta">${esc(c.name||'캐릭터')} · 시기별로 바뀐 모습을 기록합니다.</div></div>
      <div class="row">
        <input id="branchTitle" placeholder="분기 이름 (예: 1부, 각성 후, 3년 뒤)" maxlength="80" value="${esc(bp.title||'')}">
        <input id="branchPeriod" placeholder="시기 (예: 1부 · 10년 전)" maxlength="80" value="${esc(bp.period||'')}">
      </div>
      <textarea id="branchBody" placeholder="이 시기의 내용을 입력하세요.">${esc(bp.body||'')}</textarea>
      <div class="right">
        ${isNew?'':`<button type="button" class="danger" onclick="deleteBranchProfile('${cid}','${bid}')">삭제</button>`}
        <button type="button" data-branch-profile-cancel onclick="viewDoc('characters','${cid}')">취소</button>
        <button type="button" class="primary" data-branch-profile-save onclick="saveBranchProfile('${cid}','${bid}')">저장</button>
      </div>
    </div>`);
    const card=document.getElementById('modalCard'); if(card) card.scrollTop=0;
  }
  window.addBranchProfile=function(charId){
    const c=getDoc('characters',charId); if(!c) return;
    captureContext(charId);
    /* v2.4.1: 빈 분기를 먼저 저장하지 않고 작성 모달을 바로 연다. 취소하면 아무것도 남지 않는다. */
    const draft={id:'bp_'+uid(),title:'',period:'',statGraph:null,commonSkills:[],individualSkills:[],body:'',bodyHtml:''};
    openBranchEditorModal(c, draft, true);
  };
  window.openBranchProfileEditor=function(charId, branchId){
    captureContext(charId);
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
    openBranchEditorModal(c, bp, false);
  };
  window.saveBranchProfile=function(charId, branchId){
    const c=getDoc('characters',charId); if(!c) return;
    let bp=branchById(c,branchId);
    const isNew=!bp;
    if(isNew){
      bp={id:branchId,title:'',period:'',statGraph:null,commonSkills:[],individualSkills:[],body:'',bodyHtml:''};
      if(!Array.isArray(c.branchProfiles)) c.branchProfiles=[];
      c.branchProfiles.push(bp);
    }
    bp.title=trim(v('branchTitle')).slice(0,80);
    bp.period=trim(v('branchPeriod')).slice(0,80);
    bp.body=String(v('branchBody')||'');
    bp.bodyHtml='';
    c.updated=Date.now(); persist();
    if(isNew) pendingReturn.set(String(charId),{tab:'branch',scrollTop:0,scrollToBranchId:bp.id});
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  };
  window.deleteBranchProfile=function(charId, branchId){
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
    if(typeof confirm==='function'&&!confirm(`'${trim(bp.title)||'분기'}' 프로필을 삭제할까요?`)) return;
    captureContext(charId);
    c.branchProfiles=(c.branchProfiles||[]).filter(x=>x!==bp);
    c.updated=Date.now(); persist();
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  };

  /* ---------- 분기 능력치 그래프 편집 (기존 그래프 렌더러·편집 UI 재사용) ---------- */
  window.openBranchStatGraphEditor=function(charId, branchId){
    captureContext(charId);
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
    const existing=CG.normalizeStatItems?CG.normalizeStatItems(bp.statGraph):null;
    const items=existing||Array.from({length:6},(_,i)=>({name:'',value:50}));
    const rows=items.map((it,i)=>`<div class="characterStatEditorRow" data-stat-editor-row="${i}">
      <input type="text" class="characterStatNameInput" maxlength="24" placeholder="능력치 ${i+1} 이름 (예: 힘, 마력)" value="${esc(it.name)}" oninput="updateStatEditorPreview()" aria-label="능력치 ${i+1} 이름">
      <input type="number" class="characterStatValueInput" inputmode="numeric" min="0" max="99999" step="1" placeholder="100" value="${esc(String(it.value))}" oninput="updateStatEditorPreview()" aria-label="능력치 ${i+1} 수치">
      <span class="characterStatEditorBadge${it.value>100?' max':''}" aria-hidden="true">${it.value>100?'MAX':''}</span>
    </div>`).join('');
    const cid=esc(c.id), bid=esc(bp.id);
    openModal(`<div class="stack characterStatEditor branchStatEditor" data-branch-stat-editor="${bid}" data-character-id="${cid}">
      <div><h2>분기 능력치 그래프</h2><div class="meta">${esc(c.name||'캐릭터')} · ${esc(trim(bp.title)||'분기')}${trim(bp.period)?' · '+esc(trim(bp.period)):''}</div></div>
      <div class="note characterStatEditorNote">100이 표준 기준입니다. 100을 넘으면 그래프 꼭짓점은 100 위치(MAX)에 고정되고, 총합 랭크는 실제 입력 수치의 합으로 계산됩니다.</div>
      <div class="characterStatEditorPreview" id="characterStatEditorPreview"></div>
      <div class="characterStatEditorRows" id="characterStatEditorRows">${rows}</div>
      <div class="characterStatEditorLegendNote">총합 랭크 기준 · 600 S / 500 A / 400 B / 300 C / 200 D / 100 E (100 미만 F)</div>
      <div class="right">
        ${existing?`<button type="button" class="danger" onclick="removeBranchStatGraph('${cid}','${bid}')">그래프 제거</button>`:''}
        <button type="button" onclick="viewDoc('characters','${cid}')">취소</button>
        <button type="button" class="primary" data-branch-stat-save onclick="saveBranchStatGraph('${cid}','${bid}')">저장</button>
      </div>
    </div>`);
    const card=document.getElementById('modalCard'); if(card) card.scrollTop=0;
    try{ window.updateStatEditorPreview(); }catch(_){ }
  };
  window.saveBranchStatGraph=function(charId, branchId){
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
    const rows=[...document.querySelectorAll('#characterStatEditorRows .characterStatEditorRow')];
    if(rows.length!==6){ alert('능력치 6개를 입력해 주세요.'); return; }
    const items=[];
    for(let i=0;i<6;i++){
      const row=rows[i];
      let name=row.querySelector('.characterStatNameInput')?.value.trim()||'';
      if(!name) name='능력치 '+(i+1);
      const value=CG.statNumber(row.querySelector('.characterStatValueInput')?.value);
      items.push({name:name.slice(0,24),value});
    }
    bp.statGraph={items};
    c.updated=Date.now(); persist();
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  };
  window.removeBranchStatGraph=function(charId, branchId){
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp||!bp.statGraph) return;
    if(typeof confirm==='function'&&!confirm('분기 능력치 그래프를 제거할까요?\n\n다른 내용은 그대로 유지됩니다.')) return;
    captureContext(charId);
    delete bp.statGraph;
    c.updated=Date.now(); persist();
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  };

  /* ---------- 분기 공통 스킬: 연결 피커 / 상세 모달 / 연결 해제 ---------- */
  window.filterBranchCommonSkillPicker=function(q){
    const query=String(q||'').trim().toLowerCase();
    const list=document.getElementById('commonSkillPickList'); if(!list) return;
    list.dataset.filter=query;
    list.querySelectorAll('[data-skill-pick-row]').forEach(row=>{
      row.classList.toggle('hidden',!!query&&!String(row.dataset.search||'').includes(query));
    });
    if(typeof CS.refreshSkillPickerGroups==='function') CS.refreshSkillPickerGroups(list);
  };
  window.saveBranchCommonSkillLinks=function(charId, branchId){
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
    const ids=[...document.querySelectorAll('#commonSkillPickList input[name=branchCommonSkillPick]:checked')].map(x=>x.value).filter(id=>{ const d=getDoc('settings',id); return d&&d.type==='스킬'; });
    bp.commonSkills=ids;
    c.updated=Date.now(); persist();
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  };
  function openBranchCommonSkillDetail(settingId, charId, branchId){
    const doc=getDoc('settings',settingId);
    if(!doc||doc.type!=='스킬'){
      alert('연결된 스킬 설정 문서를 찾을 수 없습니다.');
      if(charId&&getDoc('characters',charId)) viewDoc('characters',charId);
      return;
    }
    if(typeof CS.ensureSkillKey==='function'){ try{ CS.ensureSkillKey(doc); }catch(_){ } }
    const m=CS.skillMetaOf(doc), kind=CS.skillKindLabel(doc);
    const plain=String(doc.body||'').trim();
    const body=doc.bodyHtml?sanitizeRich(doc.bodyHtml):esc(doc.body||'').replace(/\n/g,'<br>');
    const cid=esc(charId||''), bid=esc(branchId||'');
    openModal(`<div class="stack skillDetailModal" data-skill-detail="common" data-setting-id="${esc(doc.id)}" data-branch-id="${bid}">
      <div><div class="detailLabel">분기 공통 스킬 · ${esc(kind)}</div><h2>${esc(doc.title||'제목 없음')}</h2></div>
      <div class="skillDetailMetaGrid">
        <div><span>세부 분류</span><b data-skill-detail-kind>${esc(kind)}</b></div>
        <div><span>속성</span><b data-skill-detail-attr>${esc(m.skillAttr||'미지정')}</b></div>
        <div><span>레벨</span><b data-skill-detail-level>${esc(m.skillLevel||'미지정')}</b></div>
        <div><span>등급</span><b data-skill-detail-grade>${esc(m.skillGrade||'미지정')}</b></div>
      </div>
      <div class="detailSection skillDetailDescSection"><div class="detailLabel">상세 설명</div><div class="detailBody" data-skill-detail-desc>${(plain||doc.bodyHtml)?body:'<span class="emptyText">작성된 설명이 없습니다.</span>'}</div></div>
      <div class="right">
        <button type="button" onclick="unlinkCommonSkill('${cid}','${esc(doc.id)}','${bid}')">연결 해제</button>
        <button type="button" data-skill-open-setting onclick="openSettingFromSkill('${esc(doc.id)}')">설정 문서 편집</button>
        <button type="button" class="primary" onclick="viewDoc('characters','${cid}')">닫기</button>
      </div>
    </div>`);
    const card=document.getElementById('modalCard'); if(card) card.scrollTop=0;
  }

  /* ---------- 분기 개별 스킬: 상세 모달 / 편집 / 삭제 ---------- */
  function openBranchIndividualSkillDetail(charId, skillId, branchId){
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
    const s=(bp.individualSkills||[]).find(x=>x&&x.id===skillId);
    if(!s){ alert('스킬을 찾을 수 없습니다.'); viewDoc('characters',charId); return; }
    const m=CS.skillMetaOf(s), kind=CS.skillKindLabel(s), desc=CS.skillDescOf(s);
    const cid=esc(c.id), bid=esc(bp.id), sid=esc(s.id);
    openModal(`<div class="stack skillDetailModal" data-skill-detail="individual" data-skill-id="${sid}" data-branch-id="${bid}">
      <div><div class="detailLabel">분기 개별 스킬 · ${esc(kind)}</div><h2>${esc(CS.skillTrim(s.name)||'제목 없음')}</h2></div>
      <div class="skillDetailMetaGrid">
        <div><span>세부 분류</span><b data-skill-detail-kind>${esc(kind)}</b></div>
        <div><span>속성</span><b data-skill-detail-attr>${esc(m.skillAttr||'미지정')}</b></div>
        <div><span>레벨</span><b data-skill-detail-level>${esc(m.skillLevel||'미지정')}</b></div>
        <div><span>등급</span><b data-skill-detail-grade>${esc(m.skillGrade||'미지정')}</b></div>
      </div>
      <div class="detailSection skillDetailDescSection"><div class="detailLabel">설명</div><div class="detailBody" data-skill-detail-desc>${desc.trim()?esc(desc).replace(/\n/g,'<br>'):'<span class="emptyText">작성된 설명이 없습니다.</span>'}</div></div>
      <div class="right">
        <button type="button" class="danger" onclick="deleteIndividualSkill('${cid}','${sid}','${bid}')">삭제</button>
        <button type="button" onclick="viewDoc('characters','${cid}')">닫기</button>
        <button type="button" class="primary" onclick="openIndividualSkillEditor('${cid}','${sid}','${bid}')">수정</button>
      </div>
    </div>`);
    const card=document.getElementById('modalCard'); if(card) card.scrollTop=0;
  }
  function openBranchIndividualSkillEditor(charId, skillId, branchId){
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
    const s=skillId?(bp.individualSkills||[]).find(x=>x&&x.id===skillId):null;
    if(skillId&&!s){ alert('스킬을 찾을 수 없습니다.'); viewDoc('characters',charId); return; }
    const editing=!!s, m=CS.skillMetaOf(s||{}), cid=esc(c.id), bid=esc(bp.id);
    const kinds=(CS.SKILL_KINDS||['버프','스킬','기타']);
    const kindOpts=kinds.map(k=>`<option value="${k}" ${m.skillKind===k?'selected':''}>${k}</option>`).join('');
    openModal(`<div class="stack individualSkillEditor" data-individual-skill-editor="${cid}" data-branch-id="${bid}">
      <div><h2>${editing?'개별 스킬 수정':'개별 스킬 추가'}</h2><div class="meta">${esc(c.name||'캐릭터')} · ${esc(trim(bp.title)||'분기')} 전용 스킬</div></div>
      <input id="indSkillName" placeholder="스킬 이름 (예: 헌팅 스킬)" maxlength="80" value="${esc(s?CS.skillTrim(s.name):'')}">
      <div class="skillEditorRow">
        <select id="indSkillKind">${kindOpts}</select>
        <input id="indSkillKindCustom" class="${m.skillKind==='기타'?'':'hidden'}" placeholder="세부 분류 직접 입력" value="${esc(m.skillKindCustom)}">
        <input id="indSkillLevel" placeholder="레벨 (예: Lv.3)" value="${esc(m.skillLevel)}">
      </div>
      <input id="indSkillGrade" placeholder="등급 (예: A급, 희귀)" value="${esc(m.skillGrade)}">
      ${CS.skillAttrFieldHtml?CS.skillAttrFieldHtml(m.skillAttr,'indSkillAttr'):''}
      <textarea id="indSkillDesc" placeholder="스킬 설명">${esc(s?CS.skillDescOf(s):'')}</textarea>
      <div class="right">
        ${editing?`<button type="button" class="danger" onclick="deleteIndividualSkill('${cid}','${esc(s.id)}','${bid}')">삭제</button>`:''}
        <button type="button" onclick="viewDoc('characters','${cid}')">취소</button>
        <button type="button" class="primary" data-individual-skill-save onclick="saveIndividualSkill('${cid}','${editing?esc(s.id):''}','${bid}')">저장</button>
      </div>
    </div>`);
    const kindSel=document.getElementById('indSkillKind');
    if(kindSel){
      try{ syncAppSelect(kindSel); }catch(_){ }
      const toggle=()=>{ const cu=document.getElementById('indSkillKindCustom'); if(cu) cu.classList.toggle('hidden',kindSel.value!=='기타'); };
      kindSel.addEventListener('change',toggle);
      toggle();
    }
    const card=document.getElementById('modalCard'); if(card) card.scrollTop=0;
  }
  function saveBranchIndividualSkill(charId, skillId, branchId, name, kind, custom, level, grade, description, attr){
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
    if(!Array.isArray(bp.individualSkills)) bp.individualSkills=[];
    const skillAttr=CS.skillAttrValue?CS.skillAttrValue(attr):trim(attr).slice(0,30);
    if(skillAttr&&typeof CS.rememberSkillAttrCustom==='function') CS.rememberSkillAttrCustom(skillAttr);
    const data={name:name.slice(0,80),skillKind:kind,skillKindCustom:custom,skillLevel:level,skillGrade:grade,skillAttr,description};
    if(skillId){
      const s=bp.individualSkills.find(x=>x&&x.id===skillId);
      if(!s){ alert('스킬을 찾을 수 없습니다.'); viewDoc('characters',charId); return; }
      Object.assign(s,data);
    }else{
      bp.individualSkills.push({id:'isk_'+uid(),...data});
    }
    c.updated=Date.now(); persist();
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  }
  function deleteBranchIndividualSkill(charId, skillId, branchId){
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
    const arr=Array.isArray(bp.individualSkills)?bp.individualSkills:[];
    const s=arr.find(x=>x&&x.id===skillId); if(!s) return;
    if(typeof confirm==='function'&&!confirm(`'${CS.skillTrim(s.name)||'스킬'}'을(를) 삭제할까요?`)) return;
    captureContext(charId);
    bp.individualSkills=arr.filter(x=>x&&x.id!==skillId);
    c.updated=Date.now(); persist();
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  }

  /* ---------- 기존 스킬 함수 래핑 (스크롤 위치 기억 + 분기 문맥 지원) ---------- */
  const baseOpenCommonSkillPicker=window.openCommonSkillPicker;
  const baseOpenCommonSkillDetail=window.openCommonSkillDetail;
  const baseUnlinkCommonSkill=window.unlinkCommonSkill;
  const baseOpenIndividualSkillDetail=window.openIndividualSkillDetail;
  const baseOpenIndividualSkillEditor=window.openIndividualSkillEditor;
  const baseSaveIndividualSkill=window.saveIndividualSkill;
  const baseDeleteIndividualSkill=window.deleteIndividualSkill;

  window.openCommonSkillPicker=function(charId, branchId){
    captureContext(charId);
    if(!branchId) return baseOpenCommonSkillPicker.apply(this,arguments);
    const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
    const docs=skillDocs();
    const linked=new Set(resolveCommonSkillDocs(bp.commonSkills,c.project||currentProjectId).map(d=>d.id));
    const rows=CS.skillGroupRowsHtml(docs, linked, 'branchCommonSkillPick', {dash:false});
    openModal(`<div class="stack commonSkillPicker" data-common-skill-picker="${esc(c.id)}" data-branch-id="${esc(bp.id)}">
      <div><h2>공통 스킬 연결</h2><div class="meta">${esc(c.name||'캐릭터')} · ${esc(trim(bp.title)||'분기')}${trim(bp.period)?' · '+esc(trim(bp.period)):''}</div></div>
      <div class="note">설정의 '스킬' 문서를 골라 연결하면 설정에서 수정한 이름·분류·레벨·등급·설명이 이 분기 프로필에도 자동으로 반영됩니다.</div>
      <input id="commonSkillSearch" class="search" placeholder="스킬명 / 분류 / 등급 / 설명 검색" oninput="filterBranchCommonSkillPicker(this.value)">
      <div class="commonSkillPickList" id="commonSkillPickList">${rows||'<div class="empty">설정에 \'스킬\' 유형 문서가 없습니다.<br>설정 → 스킬에서 먼저 스킬 문서를 만들어 주세요.</div>'}</div>
      <div class="right"><button type="button" onclick="viewDoc('characters','${esc(c.id)}')">취소</button><button type="button" class="primary" data-branch-common-skill-save onclick="saveBranchCommonSkillLinks('${esc(c.id)}','${esc(bp.id)}')">저장</button></div>
    </div>`);
    const card=document.getElementById('modalCard'); if(card) card.scrollTop=0;
    if(typeof CS.bindSkillPickerGroupCounts==='function') CS.bindSkillPickerGroupCounts();
    else if(typeof CS.refreshSkillPickerGroups==='function') CS.refreshSkillPickerGroups(document.getElementById('commonSkillPickList'));
  };
  window.openCommonSkillDetail=function(settingId, charId, branchId){
    captureContext(charId);
    if(branchId) return openBranchCommonSkillDetail(settingId, charId, branchId);
    return baseOpenCommonSkillDetail.apply(this,arguments);
  };
  window.unlinkCommonSkill=function(charId, settingId, branchId){
    if(branchId){
      const c=getDoc('characters',charId); const bp=branchById(c,branchId); if(!c||!bp) return;
      const ids=resolveCommonSkillDocs(bp.commonSkills,c.project||currentProjectId).map(d=>d.id).filter(id=>id!==settingId);
      bp.commonSkills=ids;
      c.updated=Date.now(); persist();
      try{ renderCharacters(); }catch(_){ }
      return viewDoc('characters',charId);
    }
    return baseUnlinkCommonSkill.apply(this,arguments);
  };
  window.openIndividualSkillDetail=function(charId, skillId, branchId){
    captureContext(charId);
    if(branchId) return openBranchIndividualSkillDetail(charId, skillId, branchId);
    return baseOpenIndividualSkillDetail.apply(this,arguments);
  };
  window.openIndividualSkillEditor=function(charId, skillId, branchId){
    captureContext(charId);
    if(branchId) return openBranchIndividualSkillEditor(charId, skillId, branchId);
    return baseOpenIndividualSkillEditor.apply(this,arguments);
  };
  window.saveIndividualSkill=function(charId, skillId, branchId){
    if(branchId){
      const name=CS.skillTrim(v('indSkillName'));
      if(!name){ alert('스킬 이름을 입력해 주세요.'); return; }
      const kinds=CS.SKILL_KINDS||['버프','스킬','기타'];
      const kindRaw=v('indSkillKind');
      const kind=kinds.includes(kindRaw)?kindRaw:'스킬';
      const custom=kind==='기타'?CS.skillTrim(v('indSkillKindCustom')).slice(0,40):'';
      const level=CS.skillTrim(v('indSkillLevel')).slice(0,40);
      const grade=CS.skillTrim(v('indSkillGrade')).slice(0,40);
      const attr=CS.skillAttrValue?CS.skillAttrValue(v('indSkillAttr')):CS.skillTrim(v('indSkillAttr')).slice(0,30);
      const description=String(v('indSkillDesc')||'');
      return saveBranchIndividualSkill(charId,skillId,branchId,name,kind,custom,level,grade,description,attr);
    }
    return baseSaveIndividualSkill.apply(this,arguments);
  };
  window.deleteIndividualSkill=function(charId, skillId, branchId){
    if(branchId) return deleteBranchIndividualSkill(charId, skillId, branchId);
    return baseDeleteIndividualSkill.apply(this,arguments);
  };

  /* ---------- PDF 내보내기 ---------- */
  function branchSkillMetaOf(obj){
    const m=CS.skillMetaOf(obj);
    return [m.skillLevel?('레벨 '+m.skillLevel):'', m.skillGrade?('등급 '+m.skillGrade):''].filter(Boolean).join(' · ');
  }
  function branchPdfRowHtml(kindLabel, name, meta, desc, attrs, attr){
    const descHtml=desc?esc(desc).replace(/\n/g,'<br>'):'';
    return `<tr ${attrs||''}><th><span class="pdfSkillName">${esc(name)}</span><span class="pdfSkillBadge">${esc(kindLabel)}</span>${attr?`<span class="pdfSkillAttrBadge">${esc(attr)}</span>`:''}</th><td>${meta?`<div class="pdfSkillMeta">${esc(meta)}</div>`:''}${descHtml?`<div class="pdfSkillDesc">${descHtml}</div>`:''}${(!meta&&!descHtml)?'<div class="pdfSkillDesc">설명 없음</div>':''}</td></tr>`;
  }
  function branchPdfSkillBlockHtml(character, bp){
    const projectId=character.project||currentProjectId;
    const commons=resolveCommonSkillDocs(bp.commonSkills, projectId);
    const inds=(bp.individualSkills||[]).filter(s=>s&&typeof s==='object'&&CS.skillTrim(s.name));
    if(!commons.length&&!inds.length) return '';
    let commonHtml='';
    if(commons.length){
      commonHtml=`<div class="pdfSkillGroup" data-pdf-skill-group="common"><div class="pdfSkillGroupTitle">공통 스킬</div><table class="metaTable pdfSkillTable"><tbody>${commons.map(d=>branchPdfRowHtml(CS.skillKindLabel(d),d.title||'제목 없음',branchSkillMetaOf(d),CS.pdfSkillPlainText(d),`data-pdf-skill-source="common" data-setting-id="${esc(d.id)}"`,CS.skillMetaOf(d).skillAttr)).join('')}</tbody></table></div>`;
    }
    let indHtml='';
    if(inds.length){
      indHtml=`<div class="pdfSkillGroup" data-pdf-skill-group="individual"><div class="pdfSkillGroupTitle">개별 스킬</div><table class="metaTable pdfSkillTable"><tbody>${inds.map((s,i)=>branchPdfRowHtml(CS.skillKindLabel(s),CS.skillTrim(s.name),branchSkillMetaOf(s),CS.skillDescOf(s).trim(),`data-pdf-skill-source="individual" data-skill-index="${i}"`,CS.skillMetaOf(s).skillAttr)).join('')}</tbody></table></div>`;
    }
    return `<section class="pdfCharacterSkillBlock pdfBranchSkillBlock" data-pdf-branch-skills="1"><h4>스킬</h4>${commonHtml}${indHtml}</section>`;
  }
  function branchProfilePdfHtml(character){
    const list=normalizeBranchProfiles(character);
    if(!list.length) return '';
    const blocks=list.map((bp,i)=>{
      const title=esc(trim(bp.title)||('분기 '+(i+1)));
      const period=trim(bp.period);
      const stat=window.csPdfCharacterExtras&&typeof window.csPdfCharacterExtras.pdfStatGraphHtml==='function'?window.csPdfCharacterExtras.pdfStatGraphHtml({statGraph:bp.statGraph}):'';
      const skills=branchPdfSkillBlockHtml(character,bp);
      const body=pdfBodyHtml(bp);
      return `<section class="pdfBranchProfile" data-pdf-branch-id="${esc(bp.id||'')}">
        <div class="pdfBranchHead"><h5>${title}</h5>${period?`<span class="pdfBranchPeriod">${esc(period)}</span>`:''}</div>
        ${stat}
        ${skills}
        <section class="entryBody pdfBranchBody"><h4>내용</h4><div class="bodyText">${body}</div></section>
      </section>`;
    }).join('');
    return `<section class="pdfBranchProfiles" data-pdf-branch-profiles="1"><h4>분기별 프로필</h4>${blocks}</section>`;
  }

  const prevProjectEntryHtmlBranch=projectEntryHtml;
  projectEntryHtml=async function(kind,x){
    const html=await prevProjectEntryHtmlBranch.apply(this,arguments);
    try{
      if(kind==='characters'&&x){
        const block=branchProfilePdfHtml(x);
        if(block){
          const j=html.lastIndexOf('</div>');
          return j>=0?html.slice(0,j)+block+html.slice(j):html+block;
        }
      }
    }catch(_){ }
    return html;
  };
  const prevPdfDocumentHtmlBranch=pdfDocumentHtml;
  pdfDocumentHtml=async function(kind,x){
    const html=await prevPdfDocumentHtmlBranch.apply(this,arguments);
    try{
      if(kind==='characters'&&x){
        const block=branchProfilePdfHtml(x);
        if(block){
          const j=html.lastIndexOf('</article>');
          return j>=0?html.slice(0,j)+block+html.slice(j):html+block;
        }
      }
    }catch(_){ }
    return html;
  };
  const prevPdfPrintCssBranch=pdfPrintCss;
  pdfPrintCss=function(){
    let base='';
    try{ base=prevPdfPrintCssBranch.apply(this,arguments)||''; }catch(_){ base=''; }
    return base+`
.pdfBranchProfiles{margin-top:16px;break-inside:auto!important;page-break-inside:auto!important}
.pdfBranchProfiles>h4{font-size:11pt;margin:0 0 8px;padding-bottom:5px;border-bottom:1px solid #d8d6dc}
.pdfBranchProfile{margin:0 0 14px;padding:10px 11px;border:1px solid #dedce3;border-radius:8px;background:#fff;break-inside:auto!important;page-break-inside:auto!important}
.pdfBranchProfile:last-child{margin-bottom:0}
.pdfBranchHead{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin:0 0 8px;break-after:avoid!important;page-break-after:avoid!important}
.pdfBranchHead h5{font-size:10.4pt;font-weight:820;margin:0;color:#202027}
.pdfBranchPeriod{font-size:8.8pt;color:#55535e;font-weight:680}
.pdfBranchProfile .pdfStatGraphBlock{margin-top:6px;break-inside:avoid!important;page-break-inside:avoid!important}
.pdfBranchProfile .pdfCharacterSkillBlock{margin-top:8px}
.pdfBranchProfile .pdfBranchBody{margin-top:8px}
.pdfBranchProfile .pdfStatGraphBlock h4,.pdfBranchProfile .pdfCharacterSkillBlock h4,.pdfBranchProfile .pdfBranchBody h4{font-size:9.8pt;margin:0 0 5px}
`;
  };

  /* ---------- TXT 내보내기 ---------- */
  function branchProfileTxt(bp, character, index){
    const projectId=character.project||currentProjectId;
    const lines=[];
    lines.push(`[${trim(bp.title)||('분기 '+(index+1))}${trim(bp.period)?' · '+trim(bp.period):''}]`);
    const items=CG.normalizeStatItems?CG.normalizeStatItems(bp.statGraph):null;
    if(items&&items.length){
      const total=CG.statTotalOf(items), rank=CG.statRankForTotal(total);
      lines.push(`능력치: ${items.map(it=>it.name+' '+it.value).join(', ')} (총합 ${total} · ${rank})`);
    }
    const commons=resolveCommonSkillDocs(bp.commonSkills, projectId);
    const inds=(bp.individualSkills||[]).filter(s=>s&&typeof s==='object'&&CS.skillTrim(s.name));
    if(commons.length||inds.length){
      lines.push('스킬:');
      for(const d of commons){
        const m=CS.skillMetaOf(d), desc=CS.pdfSkillPlainText(d);
        lines.push(`- [공통] ${d.title||'제목 없음'} (${CS.skillKindLabel(d)}${m.skillAttr?' · '+m.skillAttr:''}${m.skillLevel?' · '+m.skillLevel:''}${m.skillGrade?' · '+m.skillGrade:''})${desc?': '+desc.replace(/\n/g,' / '):''}`);
      }
      for(const s of inds){
        const m=CS.skillMetaOf(s), desc=CS.skillDescOf(s).trim();
        lines.push(`- [개별] ${CS.skillTrim(s.name)} (${CS.skillKindLabel(s)}${m.skillAttr?' · '+m.skillAttr:''}${m.skillLevel?' · '+m.skillLevel:''}${m.skillGrade?' · '+m.skillGrade:''})${desc?': '+desc.replace(/\n/g,' / '):''}`);
      }
    }
    const body=trim(bp.body);
    if(body) lines.push(`내용: ${body.replace(/\n/g,' / ')}`);
    return lines.join('\n');
  }
  const prevItemTextBranch=itemText;
  itemText=function(kind,x){
    let out=prevItemTextBranch.apply(this,arguments);
    try{
      if(kind==='characters'&&x&&Array.isArray(x.branchProfiles)&&x.branchProfiles.length&&typeof out==='string'){
        const blocks=x.branchProfiles.filter(bp=>bp&&typeof bp==='object').map((bp,i)=>branchProfileTxt(bp,x,i));
        if(blocks.length) out+=`\n\n분기별 프로필:\n${blocks.join('\n\n')}`;
      }
    }catch(_){ }
    return out;
  };

  /* 모달을 완전히 닫는 다른 경로(뒤로가기 등)에서는 복원 대기 상태를 비웁니다. */
  const baseCloseModalBranch=window.closeModal;
  if(typeof baseCloseModalBranch==='function'){
    window.closeModal=function(){ pendingReturn.clear(); return baseCloseModalBranch.apply(this,arguments); };
  }

  /* ---------- viewDoc 래핑: 캐릭터 상세에 프로필 전환 탭 구성 ---------- */
  const prevViewDocBranch=window.viewDoc;
  window.viewDoc=async function(kind,id){
    const result=await prevViewDocBranch.apply(this,arguments);
    try{ if(kind==='characters') buildCharacterProfileView(id); }catch(_){ }
    return result;
  };

  window.csCharacterBranchProfiles={
    normalizeBranchProfiles, branchById, resolveCommonSkillDocs,
    branchPaneHtml, branchCardHtml, branchStatSectionHtml, branchSkillSectionHtml, branchProfilePdfHtml, branchPdfSkillBlockHtml, branchProfileTxt,
    buildCharacterProfileView, captureContext
  };
})();
