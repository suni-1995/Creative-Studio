
(function(){
  'use strict';
  if(window.csCharacterSkills) return;

  const SKILL_KINDS=['버프','스킬','기타'];
  const SKILL_ATTR_MAX=30;

  function skillTrim(v){ return String(v==null?'':v).trim(); }
  function skillMetaOf(obj){
    const rawKind=skillTrim(obj&&obj.skillKind);
    let kind=SKILL_KINDS.includes(rawKind)?rawKind:(rawKind?'기타':'스킬');
    let custom=skillTrim(obj&&obj.skillKindCustom);
    if(rawKind&&!SKILL_KINDS.includes(rawKind)&&!custom) custom=rawKind;
    return {skillKind:kind, skillKindCustom:kind==='기타'?custom:'', skillLevel:skillTrim(obj&&obj.skillLevel).slice(0,40), skillGrade:skillTrim(obj&&obj.skillGrade).slice(0,40), skillAttr:skillAttrValue(obj&&obj.skillAttr)};
  }
  function skillKindLabel(obj){
    const m=skillMetaOf(obj);
    return m.skillKind==='기타'?(m.skillKindCustom||'기타'):m.skillKind;
  }
  function skillMetaText(obj){
    const m=skillMetaOf(obj);
    return [m.skillLevel,m.skillGrade].filter(Boolean).join(' · ');
  }
  /* v4.8.0: 스킬 속성 — 기본 카드 없음. 사용자가 스킬에 저장한 속성만 db.skillAttrCustom 에 쌓여 칩이 된다.
     이미 저장된 스킬(설정·캐릭터 개별·분기별)의 skillAttr 도 처음 열 때 모아 칩으로 보여 준다. */
  function skillAttrValue(v){ return skillTrim(v).slice(0,SKILL_ATTR_MAX); }
  function skillAttrLower(v){ return skillAttrValue(v).toLowerCase(); }
  function skillAttrCustomList(){
    const raw=Array.isArray(db.skillAttrCustom)?db.skillAttrCustom:[];
    const out=[], seen=new Set();
    for(const item of raw){
      const a=skillAttrValue(item); if(!a) continue;
      const l=a.toLowerCase();
      if(seen.has(l)) continue;
      seen.add(l); out.push(a);
    }
    return out;
  }
  function rememberSkillAttrCustom(attr){
    const a=skillAttrValue(attr); if(!a) return false;
    if(!Array.isArray(db.skillAttrCustom)) db.skillAttrCustom=[];
    const l=a.toLowerCase();
    if(db.skillAttrCustom.some(x=>skillAttrValue(x).toLowerCase()===l)) return false;
    db.skillAttrCustom.push(a);
    try{ persist(); }catch(_){ }
    return true;
  }
  /* 기존 스킬에 이미 저장된 속성값을 칩 목록으로 합친다(중복 제거). 바뀐 게 있을 때만 persist. */
  function collectExistingSkillAttrs(){
    const vals=[];
    const add=v=>{ const a=skillAttrValue(v); if(a) vals.push(a); };
    try{
      for(const d of (db.settings||[])){ if(d&&d.type==='스킬') add(d.skillAttr); }
      for(const c of (db.characters||[])){
        if(!c) continue;
        for(const sk of (c.individualSkills||[])) if(sk&&typeof sk==='object') add(sk.skillAttr);
        for(const bp of (c.branchProfiles||[])) if(bp&&Array.isArray(bp.individualSkills)) for(const sk of bp.individualSkills) if(sk&&typeof sk==='object') add(sk.skillAttr);
      }
    }catch(_){ }
    let changed=false;
    for(const a of vals){ if(rememberSkillAttrCustom(a)) changed=true; }
    return changed;
  }
  function removeSkillAttrCustom(attr){
    const l=skillAttrLower(attr); if(!l) return false;
    if(!Array.isArray(db.skillAttrCustom)) return false;
    const before=db.skillAttrCustom.length;
    db.skillAttrCustom=db.skillAttrCustom.filter(x=>skillAttrLower(x)!==l);
    if(db.skillAttrCustom.length!==before){ try{ persist(); }catch(_){ } return true; }
    return false;
  }
  function skillAttrChipHtml(attr, active){
    return `<span class="skillAttrChipWrap"><button type="button" class="skillAttrChip${active?' is-active':''}" data-skill-attr-chip="${esc(attr)}" data-skill-attr-custom="1" aria-pressed="${active?'true':'false'}" onclick="csPickSkillAttrChip(this)">${esc(attr)}</button><button type="button" class="skillAttrChipX" data-skill-attr-remove="${esc(attr)}" aria-label="${esc(attr)} 속성 칩 삭제" onclick="csRemoveSkillAttrChip(this)">×</button></span>`;
  }
  function skillAttrChipsInnerHtml(current){
    const cur=skillAttrLower(current);
    return skillAttrCustomList().map(a=>skillAttrChipHtml(a,cur===a.toLowerCase())).join('');
  }
  function skillAttrFieldHtml(objOrAttr, inputId, opts){
    try{ collectExistingSkillAttrs(); }catch(_){ }
    const attr=typeof objOrAttr==='string'?skillAttrValue(objOrAttr):skillMetaOf(objOrAttr||{}).skillAttr;
    const id=inputId||'skillAttr';
    const label=(opts&&opts.label)||'속성';
    return `<div class="skillAttrField" data-skill-attr-field><span class="skillAttrLabel">${esc(label)}</span><div class="skillAttrChips" data-skill-attr-chips role="group" aria-label="${esc(label)} 빠른 선택">${skillAttrChipsInnerHtml(attr)}</div><input id="${esc(id)}" class="skillAttrInput" data-skill-attr-input maxlength="${SKILL_ATTR_MAX}" placeholder="${esc(label)} 직접 입력" aria-label="${esc(label)}" value="${esc(attr)}" oninput="csSyncSkillAttrChips(this)"></div>`;
  }
  function skillSettingDocs(){
    return (db.settings||[]).filter(s=>s&&s.project===currentProjectId&&s.type==='스킬');
  }
  function ensureSkillKey(doc){
    if(!doc) return '';
    if(!doc.key){ doc.key='skill_'+uid(); try{ persist(); }catch(_){ } }
    return doc.key;
  }
  function commonSkillSettingIds(character){
    const raw=Array.isArray(character&&character.commonSkills)?character.commonSkills:[];
    const out=[];
    for(const item of raw){
      let ref='';
      if(typeof item==='string') ref=item;
      else if(item&&typeof item==='object') ref=item.id||item.key||item.settingId||'';
      ref=skillTrim(ref);
      if(!ref) continue;
      let doc=(db.settings||[]).find(s=>s&&s.id===ref);
      if(!doc) doc=(db.settings||[]).find(s=>s&&s.type==='스킬'&&s.key===ref);
      if(!doc) continue;
      if((doc.project||'')!==currentProjectId) continue;
      if(doc.type!=='스킬') continue;
      if(out.includes(doc.id)) continue;
      out.push(doc.id);
    }
    return out;
  }
  function ensureIndividualSkillIds(character){
    if(!character||!Array.isArray(character.individualSkills)) return;
    let changed=false;
    for(const s of character.individualSkills){
      if(s&&typeof s==='object'&&!s.id){ s.id='isk_'+uid(); changed=true; }
    }
    if(changed){ try{ persist(); }catch(_){ } }
  }
  function individualSkillsOf(character){
    const raw=Array.isArray(character&&character.individualSkills)?character.individualSkills:[];
    return raw.filter(s=>s&&typeof s==='object'&&skillTrim(s.name));
  }
  function pdfSkillPlainText(x){
    if(!x) return '';
    if(x.bodyHtml){
      return String(sanitizeRich(x.bodyHtml)).replace(/<br\s*\/?>/gi,'\n').replace(/<\/div>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\n{3,}/g,'\n\n').trim();
    }
    return String(x.body||'').replace(/\n{3,}/g,'\n\n').trim();
  }
  function skillDescOf(skill){ return String(skill&&skill.description!=null?skill.description:(skill&&skill.desc!=null?skill.desc:(skill&&skill.body!=null?skill.body:''))); }
  /* v3.6.7: 캐릭터 상세 스킬 행에 이름 옆 보조 글씨로 보여 줄 설명 요약(줄바꿈·연속 공백 정리) */
  function skillRowDescText(desc){ return String(desc==null?'':desc).replace(/\s+/g,' ').trim(); }

  window.csSyncSkillAttrChips=function(input){
    if(!input) return;
    const field=input.closest?input.closest('[data-skill-attr-field]'):null; if(!field) return;
    const cur=skillAttrLower(input.value);
    field.querySelectorAll('[data-skill-attr-chip]').forEach(btn=>{
      const on=skillAttrLower(btn.dataset.skillAttrChip)===cur;
      btn.classList.toggle('is-active',on);
      btn.setAttribute('aria-pressed',on?'true':'false');
    });
  };
  window.csPickSkillAttrChip=function(btn){
    if(!btn) return;
    const field=btn.closest?btn.closest('[data-skill-attr-field]'):null; if(!field) return;
    const input=field.querySelector('[data-skill-attr-input]'); if(!input) return;
    const val=skillAttrValue(btn.dataset.skillAttrChip);
    input.value=skillAttrLower(input.value)===val.toLowerCase()?'':val;
    window.csSyncSkillAttrChips(input);
  };
  window.csRemoveSkillAttrChip=function(btn){
    if(!btn) return;
    const attr=skillAttrValue(btn.dataset.skillAttrRemove||'');
    const field=btn.closest?btn.closest('[data-skill-attr-field]'):null;
    removeSkillAttrCustom(attr);
    if(field){
      const input=field.querySelector('[data-skill-attr-input]');
      const chips=field.querySelector('[data-skill-attr-chips]');
      if(chips) chips.innerHTML=skillAttrChipsInnerHtml(input?input.value:'');
    }
  };

  /* ---------- 캐릭터 상세: 스킬 영역 ---------- */
  function characterSkillSectionHtml(character){
    if(!character) return '';
    ensureIndividualSkillIds(character);
    const cid=esc(character.id||'');
    const commons=commonSkillSettingIds(character).map(id=>getDoc('settings',id)).filter(d=>d&&d.type==='스킬');
    const inds=individualSkillsOf(character);
    const rail=obj=>{ const kind=skillKindLabel(obj), attr=skillMetaOf(obj).skillAttr; return `<span class="characterSkillRail"><span class="characterSkillBadge">${esc(kind)}</span>${attr?`<span class="characterSkillAttr" data-skill-attr-badge>${esc(attr)}</span>`:''}</span>`; };
    const commonRows=commons.map(doc=>{
      const meta=skillMetaText(doc), desc=skillRowDescText(pdfSkillPlainText(doc));
      return `<button type="button" class="characterSkillRow csSkillDescRow" data-skill-source="common" data-setting-id="${esc(doc.id)}" onclick="openCommonSkillDetail('${esc(doc.id)}','${cid}')">${rail(doc)}<span class="characterSkillMain"><span class="characterSkillName">${esc(doc.title||'제목 없음')}</span>${desc?`<span class="characterSkillDesc">${esc(desc)}</span>`:''}</span>${meta?`<span class="characterSkillMeta">${esc(meta)}</span>`:''}</button>`;
    }).join('');
    const indRows=inds.map(s=>{
      const sid=esc(s.id||''), meta=skillMetaText(s), desc=skillRowDescText(skillDescOf(s));
      return `<button type="button" class="characterSkillRow csSkillDescRow" data-skill-source="individual" data-skill-id="${sid}" onclick="openIndividualSkillDetail('${cid}','${sid}')">${rail(s)}<span class="characterSkillMain"><span class="characterSkillName">${esc(skillTrim(s.name))}</span>${desc?`<span class="characterSkillDesc">${esc(desc)}</span>`:''}</span>${meta?`<span class="characterSkillMeta">${esc(meta)}</span>`:''}</button>`;
    }).join('');
    return `<div class="detailSection characterSkillSection" data-character-skill-section="${cid}">
      <div class="characterSkillHead">
        <div class="detailLabel">스킬</div>
        <div class="characterSkillActions">
          <button type="button" data-common-skill-pick onclick="openCommonSkillPicker('${cid}')">공통 스킬 연결</button>
          <button type="button" data-individual-skill-add onclick="openIndividualSkillEditor('${cid}','')">개별 스킬 추가</button>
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
  function injectCharacterSkillSection(characterId){
    const card=document.getElementById('modalCard'); if(!card) return;
    const character=getDoc('characters',characterId); if(!character) return;
    card.querySelectorAll('[data-character-skill-section]').forEach(el=>el.remove());
    const stat=card.querySelector('[data-character-stat-section]');
    const basic=[...card.querySelectorAll('.detailSection')].find(el=>el.querySelector('.detailLabel')?.textContent.trim()==='기본 정보');
    const anchor=stat||basic; if(!anchor) return;
    const host=document.createElement('div');
    host.innerHTML=characterSkillSectionHtml(character).trim();
    const section=host.firstElementChild;
    if(section) anchor.insertAdjacentElement('afterend',section);
  }
  function injectSettingSkillDetail(id){
    if(!currentProjectId) return;
    const doc=getDoc('settings',id); if(!doc||doc.type!=='스킬') return;
    const card=document.getElementById('modalCard'); if(!card) return;
    if(card.querySelector('.skillSettingDetailChips')) return;
    const m=skillMetaOf(doc), kind=skillKindLabel(doc);
    const chip=document.createElement('div');
    chip.className='detailSection skillSettingDetailChips';
    chip.innerHTML=`<div class="detailLabel">스킬 정보</div><div class="chips"><span class="pill" data-skill-setting-kind>세부 분류 · ${esc(kind)}</span>${m.skillAttr?`<span class="pill" data-skill-setting-attr>속성 · ${esc(m.skillAttr)}</span>`:''}<span class="pill" data-skill-setting-level>레벨 · ${esc(m.skillLevel||'미지정')}</span><span class="pill" data-skill-setting-grade>등급 · ${esc(m.skillGrade||'미지정')}</span></div>`;
    const contentSec=[...card.querySelectorAll('.detailSection')].find(s=>s.querySelector('.detailLabel')?.textContent.trim()==='내용');
    if(contentSec) contentSec.insertAdjacentElement('beforebegin',chip);
    else card.querySelector('.detailHead')?.insertAdjacentElement('afterend',chip);
  }

  /* ---------- 공통 스킬: 피커 / 상세 모달 / 연결 해제 ---------- */
  /* v3.1.7: 스킬 문서를 설정 그룹(group · 없으면 '미분류')으로 묶어 아코디언으로 보여 준다.
     그룹 헤더 = 접기/펼치기 + 항목 수/선택 수 배지 · 검색 중에는 매칭되는 그룹을 자동 펼침. */
  function skillGroupNameOf(doc){ return skillTrim(doc&&doc.group)||'미분류'; }
  function skillGroupRowsHtml(docs, linked, inputName, opts){
    const dash=!!(opts&&opts.dash);
    const makeRow=d=>{
      const kind=skillKindLabel(d), meta=skillMetaText(d);
      /* v3.6.8: 피커 행에도 스킬 설명을 이름 아래 보조 글씨로 보여 주고(설명 없는 스킬은 기존 한 줄 그대로) 검색도 설명 문구까지 매칭한다 */
      const desc=skillRowDescText(pdfSkillPlainText(d));
      const search=[d.title||'',kind,meta,skillGroupNameOf(d),desc].join(' ').toLowerCase();
      const metaHtml=dash?`<span class="characterSkillMeta">${esc(meta||'—')}</span>`:(meta?`<span class="characterSkillMeta">${esc(meta)}</span>`:'');
      return `<label class="commonSkillPickRow${desc?' has-desc':''}" data-skill-pick-row data-search="${esc(search)}"><input type="checkbox" name="${esc(inputName)}" value="${esc(d.id)}" ${linked.has(d.id)?'checked':''}><span class="characterSkillBadge">${esc(kind)}</span><b>${esc(d.title||'제목 없음')}</b>${metaHtml}${desc?`<span class="commonSkillPickDesc">${esc(desc)}</span>`:''}</label>`;
    };
    const map=new Map();
    for(const d of docs){ const g=skillGroupNameOf(d); if(!map.has(g)) map.set(g,[]); map.get(g).push(d); }
    const groups=[...map.entries()].sort((a,b)=>(a[0]==='미분류'?1:0)-(b[0]==='미분류'?1:0));
    return groups.map(([groupName,items])=>{
      const picked=items.filter(d=>linked.has(d.id)).length;
      return `<section class="commonSkillGroup" data-skill-group data-skill-group-name="${esc(groupName)}">`
        +`<button type="button" class="commonSkillGroupHead" data-skill-group-toggle aria-expanded="true" onclick="toggleCommonSkillGroup(this)">`
        +`<span class="commonSkillGroupArrow" aria-hidden="true">▾</span>`
        +`<span class="commonSkillGroupName">${esc(groupName)}</span>`
        +`<span class="commonSkillGroupCount" data-skill-group-count>${items.length}개</span>`
        +`<span class="commonSkillGroupPicked${picked?' has-pick':''}" data-skill-group-picked>${picked?picked+' 선택':''}</span>`
        +`</button><div class="commonSkillGroupBody">${items.map(makeRow).join('')}</div></section>`;
    }).join('');
  }
  window.toggleCommonSkillGroup=function(btn){
    const group=btn&&btn.closest?btn.closest('[data-skill-group]'):null;
    if(!group) return;
    const collapsed=group.classList.toggle('collapsed');
    btn.setAttribute('aria-expanded',collapsed?'false':'true');
  };
  function refreshSkillPickerGroups(root){
    const list=root||document.getElementById('commonSkillPickList'); if(!list) return;
    const query=String(list.dataset.filter||'').trim().toLowerCase();
    list.classList.toggle('searching',!!query);
    list.querySelectorAll('[data-skill-group]').forEach(group=>{
      const rows=[...group.querySelectorAll('[data-skill-pick-row]')];
      const visible=rows.filter(r=>!r.classList.contains('hidden'));
      group.classList.toggle('hidden',!!query&&!visible.length);
      group.classList.toggle('search-open',!!query&&visible.length>0);
      const picked=rows.filter(r=>r.querySelector('input[type=checkbox]')?.checked).length;
      const badge=group.querySelector('[data-skill-group-picked]');
      if(badge){ badge.textContent=picked?picked+' 선택':''; badge.classList.toggle('has-pick',picked>0); }
      const count=group.querySelector('[data-skill-group-count]');
      if(count) count.textContent=query&&visible.length!==rows.length?`${visible.length}/${rows.length}개`:`${rows.length}개`;
    });
  }
  function bindSkillPickerGroupCounts(){
    const list=document.getElementById('commonSkillPickList'); if(!list) return;
    if(list.dataset.groupBound!=='1'){
      list.dataset.groupBound='1';
      list.addEventListener('change',e=>{ if(e.target&&e.target.matches&&e.target.matches('input[type=checkbox]')) refreshSkillPickerGroups(list); });
    }
    refreshSkillPickerGroups(list);
  }
  window.openCommonSkillPicker=function(charId){
    const c=getDoc('characters',charId); if(!c) return;
    const docs=skillSettingDocs();
    const linked=new Set(commonSkillSettingIds(c));
    const rows=skillGroupRowsHtml(docs, linked, 'commonSkillPick', {dash:true});
    openModal(`<div class="stack commonSkillPicker" data-common-skill-picker="${esc(c.id)}">
      <div><h2>공통 스킬 연결</h2><div class="meta">${esc(c.name||'캐릭터')} · 설정의 '스킬' 문서를 골라 연결하면 설정에서 수정한 이름·분류·레벨·등급·설명이 캐릭터에도 자동으로 반영됩니다.</div></div>
      <input id="commonSkillSearch" class="search" placeholder="스킬명 / 분류 / 등급 / 설명 검색" oninput="filterCommonSkillPicker(this.value)">
      <div class="commonSkillPickList" id="commonSkillPickList">${rows||'<div class="empty">설정에 \'스킬\' 유형 문서가 없습니다.<br>설정 → 스킬에서 먼저 스킬 문서를 만들어 주세요.</div>'}</div>
      <div class="right"><button type="button" onclick="viewDoc('characters','${esc(c.id)}')">취소</button><button type="button" class="primary" data-common-skill-save onclick="saveCommonSkillLinks('${esc(c.id)}')">저장</button></div>
    </div>`);
    const card=document.getElementById('modalCard'); if(card) card.scrollTop=0;
    bindSkillPickerGroupCounts();
  };
  window.filterCommonSkillPicker=function(q){
    const query=String(q||'').trim().toLowerCase();
    const list=document.getElementById('commonSkillPickList'); if(!list) return;
    list.dataset.filter=query;
    list.querySelectorAll('[data-skill-pick-row]').forEach(row=>{
      row.classList.toggle('hidden', !!query && !String(row.dataset.search||'').includes(query));
    });
    refreshSkillPickerGroups(list);
  };
  window.saveCommonSkillLinks=function(charId){
    const c=getDoc('characters',charId); if(!c) return;
    const ids=[...document.querySelectorAll('#commonSkillPickList input[name=commonSkillPick]:checked')].map(x=>x.value).filter(id=>{ const d=getDoc('settings',id); return d&&d.type==='스킬'; });
    c.commonSkills=ids;
    c.updated=Date.now();
    persist();
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  };
  window.unlinkCommonSkill=function(charId, settingId){
    const c=getDoc('characters',charId); if(!c) return;
    c.commonSkills=commonSkillSettingIds(c).filter(id=>id!==settingId);
    c.updated=Date.now();
    persist();
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  };
  window.openCommonSkillDetail=function(settingId, charId){
    const doc=getDoc('settings',settingId);
    if(!doc||doc.type!=='스킬'){
      alert('연결된 스킬 설정 문서를 찾을 수 없습니다.');
      if(charId&&getDoc('characters',charId)) viewDoc('characters',charId);
      return;
    }
    ensureSkillKey(doc);
    const m=skillMetaOf(doc), kind=skillKindLabel(doc);
    const body=doc.bodyHtml?sanitizeRich(doc.bodyHtml):esc(doc.body||'').replace(/\n/g,'<br>');
    const plain=String(doc.body||'').trim();
    const cid=esc(charId||'');
    openModal(`<div class="stack skillDetailModal" data-skill-detail="common" data-setting-id="${esc(doc.id)}">
      <div><div class="detailLabel">공통 스킬 · ${esc(kind)}</div><h2>${esc(doc.title||'제목 없음')}</h2></div>
      <div class="skillDetailMetaGrid">
        <div><span>세부 분류</span><b data-skill-detail-kind>${esc(kind)}</b></div>
        <div><span>속성</span><b data-skill-detail-attr>${esc(m.skillAttr||'미지정')}</b></div>
        <div><span>레벨</span><b data-skill-detail-level>${esc(m.skillLevel||'미지정')}</b></div>
        <div><span>등급</span><b data-skill-detail-grade>${esc(m.skillGrade||'미지정')}</b></div>
      </div>
      <div class="detailSection skillDetailDescSection"><div class="detailLabel">상세 설명</div><div class="detailBody" data-skill-detail-desc>${(plain||doc.bodyHtml)?body:'<span class="emptyText">작성된 설명이 없습니다.</span>'}</div></div>
      <div class="right">
        ${charId?`<button type="button" onclick="unlinkCommonSkill('${cid}','${esc(doc.id)}')">연결 해제</button>`:''}
        <button type="button" data-skill-open-setting onclick="openSettingFromSkill('${esc(doc.id)}')">설정 문서 편집</button>
        <button type="button" class="primary" onclick="${charId?`viewDoc('characters','${cid}')`:'closeModal()'}">닫기</button>
      </div>
    </div>`);
    const card=document.getElementById('modalCard'); if(card) card.scrollTop=0;
  };
  window.openSettingFromSkill=function(settingId){
    const doc=getDoc('settings',settingId);
    if(!doc) return alert('설정 문서를 찾을 수 없습니다.');
    newSetting(doc);
  };

  /* ---------- 개별 스킬: 상세 모달 / 편집 / 삭제 ---------- */
  window.openIndividualSkillDetail=function(charId, skillId){
    const c=getDoc('characters',charId); if(!c) return;
    ensureIndividualSkillIds(c);
    const s=(Array.isArray(c.individualSkills)?c.individualSkills:[]).find(x=>x&&x.id===skillId);
    if(!s){
      alert('스킬을 찾을 수 없습니다.');
      viewDoc('characters',charId);
      return;
    }
    const m=skillMetaOf(s), kind=skillKindLabel(s);
    const desc=skillDescOf(s);
    openModal(`<div class="stack skillDetailModal" data-skill-detail="individual" data-skill-id="${esc(s.id)}">
      <div><div class="detailLabel">개별 스킬 · ${esc(kind)}</div><h2>${esc(skillTrim(s.name)||'제목 없음')}</h2></div>
      <div class="skillDetailMetaGrid">
        <div><span>세부 분류</span><b data-skill-detail-kind>${esc(kind)}</b></div>
        <div><span>속성</span><b data-skill-detail-attr>${esc(m.skillAttr||'미지정')}</b></div>
        <div><span>레벨</span><b data-skill-detail-level>${esc(m.skillLevel||'미지정')}</b></div>
        <div><span>등급</span><b data-skill-detail-grade>${esc(m.skillGrade||'미지정')}</b></div>
      </div>
      <div class="detailSection skillDetailDescSection"><div class="detailLabel">설명</div><div class="detailBody" data-skill-detail-desc>${desc.trim()?esc(desc).replace(/\n/g,'<br>'):'<span class="emptyText">작성된 설명이 없습니다.</span>'}</div></div>
      <div class="right">
        <button type="button" class="danger" onclick="deleteIndividualSkill('${esc(c.id)}','${esc(s.id)}')">삭제</button>
        <button type="button" onclick="viewDoc('characters','${esc(c.id)}')">닫기</button>
        <button type="button" class="primary" onclick="openIndividualSkillEditor('${esc(c.id)}','${esc(s.id)}')">수정</button>
      </div>
    </div>`);
    const card=document.getElementById('modalCard'); if(card) card.scrollTop=0;
  };
  window.openIndividualSkillEditor=function(charId, skillId){
    const c=getDoc('characters',charId); if(!c) return;
    ensureIndividualSkillIds(c);
    const s=skillId?(Array.isArray(c.individualSkills)?c.individualSkills:[]).find(x=>x&&x.id===skillId):null;
    if(skillId&&!s){ alert('스킬을 찾을 수 없습니다.'); viewDoc('characters',charId); return; }
    const editing=!!s;
    const m=skillMetaOf(s||{});
    const kindOpts=SKILL_KINDS.map(k=>`<option value="${k}" ${m.skillKind===k?'selected':''}>${k}</option>`).join('');
    openModal(`<div class="stack individualSkillEditor" data-individual-skill-editor="${esc(c.id)}">
      <div><h2>${editing?'개별 스킬 수정':'개별 스킬 추가'}</h2><div class="meta">${esc(c.name||'캐릭터')} 전용 스킬</div></div>
      <input id="indSkillName" placeholder="스킬 이름 (예: 헌팅 스킬)" maxlength="80" value="${esc(s?skillTrim(s.name):'')}">
      <div class="skillEditorRow">
        <select id="indSkillKind">${kindOpts}</select>
        <input id="indSkillKindCustom" class="${m.skillKind==='기타'?'':'hidden'}" placeholder="세부 분류 직접 입력" value="${esc(m.skillKindCustom)}">
        <input id="indSkillLevel" placeholder="레벨 (예: Lv.3)" value="${esc(m.skillLevel)}">
      </div>
      <input id="indSkillGrade" placeholder="등급 (예: A급, 희귀)" value="${esc(m.skillGrade)}">
      ${skillAttrFieldHtml(m.skillAttr,'indSkillAttr')}
      <textarea id="indSkillDesc" placeholder="스킬 설명">${esc(s?skillDescOf(s):'')}</textarea>
      <div class="right">
        ${editing?`<button type="button" class="danger" onclick="deleteIndividualSkill('${esc(c.id)}','${esc(s.id)}')">삭제</button>`:''}
        <button type="button" onclick="viewDoc('characters','${esc(c.id)}')">취소</button>
        <button type="button" class="primary" data-individual-skill-save onclick="saveIndividualSkill('${esc(c.id)}','${editing?esc(s.id):''}')">저장</button>
      </div>
    </div>`);
    const kindSel=document.getElementById('indSkillKind');
    if(kindSel){
      try{ syncAppSelect(kindSel); }catch(_){ }
      const toggle=()=>{ const cu=document.getElementById('indSkillKindCustom'); if(cu) cu.classList.toggle('hidden', kindSel.value!=='기타'); };
      kindSel.addEventListener('change', toggle);
      toggle();
    }
    const card=document.getElementById('modalCard'); if(card) card.scrollTop=0;
  };
  window.saveIndividualSkill=function(charId, skillId){
    const c=getDoc('characters',charId); if(!c) return;
    const name=skillTrim(v('indSkillName'));
    if(!name){ alert('스킬 이름을 입력해 주세요.'); return; }
    const kindRaw=v('indSkillKind');
    const kind=SKILL_KINDS.includes(kindRaw)?kindRaw:'스킬';
    const custom=kind==='기타'?skillTrim(v('indSkillKindCustom')).slice(0,40):'';
    const level=skillTrim(v('indSkillLevel')).slice(0,40);
    const grade=skillTrim(v('indSkillGrade')).slice(0,40);
    const attr=skillAttrValue(v('indSkillAttr'));
    const description=String(v('indSkillDesc')||'');
    if(attr) rememberSkillAttrCustom(attr);
    if(!Array.isArray(c.individualSkills)) c.individualSkills=[];
    ensureIndividualSkillIds(c);
    const data={name:name.slice(0,80), skillKind:kind, skillKindCustom:custom, skillLevel:level, skillGrade:grade, skillAttr:attr, description};
    if(skillId){
      const s=c.individualSkills.find(x=>x&&x.id===skillId);
      if(!s){ alert('스킬을 찾을 수 없습니다.'); viewDoc('characters',charId); return; }
      Object.assign(s,data);
    }else{
      c.individualSkills.push({id:'isk_'+uid(), ...data});
    }
    c.updated=Date.now();
    persist();
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  };
  window.deleteIndividualSkill=function(charId, skillId){
    const c=getDoc('characters',charId); if(!c) return;
    const arr=Array.isArray(c.individualSkills)?c.individualSkills:[];
    const s=arr.find(x=>x&&x.id===skillId); if(!s) return;
    if(typeof confirm==='function'&&!confirm(`'${skillTrim(s.name)||'스킬'}'을(를) 삭제할까요?`)) return;
    c.individualSkills=arr.filter(x=>x&&x.id!==skillId);
    c.updated=Date.now();
    persist();
    try{ renderCharacters(); }catch(_){ }
    viewDoc('characters',charId);
  };

  /* ---------- 설정 문서 편집창: 스킬 유형일 때 세부 필드 ---------- */
  function readSkillDocFields(){
    const stype=document.getElementById('stype');
    if(!stype) return null;
    if(stype.value!=='스킬') return {isSkill:false};
    const kindSel=document.getElementById('skillKind');
    const rawKind=kindSel?kindSel.value:'스킬';
    const kind=SKILL_KINDS.includes(rawKind)?rawKind:'스킬';
    return {isSkill:true, skillKind:kind, skillKindCustom:kind==='기타'?skillTrim(v('skillKindCustom')).slice(0,40):'', skillLevel:skillTrim(v('skillLevel')).slice(0,40), skillGrade:skillTrim(v('skillGrade')).slice(0,40), skillAttr:skillAttrValue(v('skillAttr'))};
  }
  function injectSettingSkillFields(obj){
    if(!currentProjectId||!['advanced','general','short','fanwork'].includes(currentProjectType())) return;
    const card=document.getElementById('modalCard'); if(!card) return;
    const stype=card.querySelector('#stype'); if(!stype) return;
    if(card.querySelector('#skillDocFields')) return;
    const anchor=card.querySelector('#sgroup')?.closest('.row')||card.querySelector('#sgroup')||stype.closest('.row');
    if(!anchor) return;
    const m=skillMetaOf(obj||{});
    const kindOpts=SKILL_KINDS.map(k=>`<option value="${k}" ${m.skillKind===k?'selected':''}>${k}</option>`).join('');
    const wrap=document.createElement('div');
    wrap.id='skillDocFields';
    wrap.className='row3 skillDocFields';
    wrap.innerHTML=`<select id="skillKind" aria-label="스킬 세부 분류">${kindOpts}</select><input id="skillKindCustom" class="${m.skillKind==='기타'?'':'hidden'}" placeholder="세부 분류 직접 입력" value="${esc(m.skillKindCustom)}"><input id="skillLevel" placeholder="레벨 (예: Lv.3)" value="${esc(m.skillLevel)}"><input id="skillGrade" placeholder="등급 (예: A급, 희귀)" value="${esc(m.skillGrade)}">`;
    anchor.insertAdjacentElement('afterend',wrap);
    const attrWrap=document.createElement('div');
    attrWrap.id='skillAttrFields';
    attrWrap.className='skillAttrFieldWrap';
    attrWrap.innerHTML=skillAttrFieldHtml(obj||{},'skillAttr');
    wrap.insertAdjacentElement('afterend',attrWrap);
    const kindSel=wrap.querySelector('#skillKind');
    try{ syncAppSelect(kindSel); }catch(_){ }
    const toggle=()=>{
      const isSkill=stype.value==='스킬';
      wrap.classList.toggle('hidden',!isSkill);
      attrWrap.classList.toggle('hidden',!isSkill);
      const cu=wrap.querySelector('#skillKindCustom');
      if(cu) cu.classList.toggle('hidden',kindSel.value!=='기타');
    };
    stype.addEventListener('change',toggle);
    kindSel.addEventListener('change',()=>{ try{ syncAppSelect(kindSel); }catch(_){ } toggle(); });
    toggle();
  }

  const prevNewSettingSkill=newSetting;
  newSetting=async function(x){
    const result=await prevNewSettingSkill.apply(this,arguments);
    try{
      const obj=typeof x==='string'?decodeObj(x):(x||{});
      injectSettingSkillFields(obj);
    }catch(_){ }
    return result;
  };
  const prevSaveSettingSkill=saveSetting;
  saveSetting=function(id){
    let skill=null, wantTitle='';
    try{ skill=readSkillDocFields(); wantTitle=skillTrim(v('stitle')); }catch(_){ }
    const result=prevSaveSettingSkill.apply(this,arguments);
    try{
      const doc=getDoc('settings',id);
      if(doc&&doc.title===wantTitle){
        if(skill&&skill.isSkill&&doc.type==='스킬'){
          doc.skillKind=skill.skillKind; doc.skillKindCustom=skill.skillKindCustom; doc.skillLevel=skill.skillLevel; doc.skillGrade=skill.skillGrade; doc.skillAttr=skill.skillAttr;
          if(skill.skillAttr) rememberSkillAttrCustom(skill.skillAttr);
          if(!doc.key) doc.key='skill_'+uid();
          persist();
          try{ renderSettings(); }catch(_){ }
        }else if(doc.type!=='스킬'&&('skillKind' in doc||'skillKindCustom' in doc||'skillLevel' in doc||'skillGrade' in doc||'skillAttr' in doc)){
          delete doc.skillKind; delete doc.skillKindCustom; delete doc.skillLevel; delete doc.skillGrade; delete doc.skillAttr;
          persist();
          try{ renderSettings(); }catch(_){ }
        }
      }
    }catch(_){ }
    return result;
  };

  /* ---------- PDF 내보내기 ---------- */
  function pdfInsertBeforeSkill(html,marker,block){
    if(!block) return html;
    const i=String(html||'').indexOf(marker);
    if(i>=0) return html.slice(0,i)+block+html.slice(i);
    const j=String(html||'').lastIndexOf('</div>');
    return j>=0?html.slice(0,j)+block+html.slice(j):html+block;
  }
  function pdfSkillRowHtml(kindLabel,name,meta,desc,attrs,attr){
    const descHtml=desc?esc(desc).replace(/\n/g,'<br>'):'';
    return `<tr ${attrs||''}><th><span class="pdfSkillName">${esc(name)}</span><span class="pdfSkillBadge">${esc(kindLabel)}</span>${attr?`<span class="pdfSkillAttrBadge">${esc(attr)}</span>`:''}</th><td>${meta?`<div class="pdfSkillMeta">${esc(meta)}</div>`:''}${descHtml?`<div class="pdfSkillDesc">${descHtml}</div>`:''}${(!meta&&!descHtml)?'<div class="pdfSkillDesc">설명 없음</div>':''}</td></tr>`;
  }
  function pdfSkillBlockHtml(character){
    if(!character) return '';
    const commons=commonSkillSettingIds(character).map(id=>getDoc('settings',id)).filter(d=>d&&d.type==='스킬');
    const inds=individualSkillsOf(character);
    if(!commons.length&&!inds.length) return '';
    const metaOf=obj=>{ const m=skillMetaOf(obj); return [m.skillLevel?('레벨 '+m.skillLevel):'', m.skillGrade?('등급 '+m.skillGrade):''].filter(Boolean).join(' · '); };
    let commonHtml='';
    if(commons.length){
      commonHtml=`<div class="pdfSkillGroup" data-pdf-skill-group="common"><div class="pdfSkillGroupTitle">공통 스킬</div><table class="metaTable pdfSkillTable"><tbody>${commons.map(d=>pdfSkillRowHtml(skillKindLabel(d),d.title||'제목 없음',metaOf(d),pdfSkillPlainText(d),`data-pdf-skill-source="common" data-setting-id="${esc(d.id)}"`,skillMetaOf(d).skillAttr)).join('')}</tbody></table></div>`;
    }
    let indHtml='';
    if(inds.length){
      indHtml=`<div class="pdfSkillGroup" data-pdf-skill-group="individual"><div class="pdfSkillGroupTitle">개별 스킬</div><table class="metaTable pdfSkillTable"><tbody>${inds.map((s,i)=>pdfSkillRowHtml(skillKindLabel(s),skillTrim(s.name),metaOf(s),skillDescOf(s).trim(),`data-pdf-skill-source="individual" data-skill-index="${i}"`,skillMetaOf(s).skillAttr)).join('')}</tbody></table></div>`;
    }
    return `<section class="pdfCharacterSkillBlock" data-pdf-character-skills="1"><h4>스킬</h4>${commonHtml}${indHtml}</section>`;
  }
  function pdfSkillSettingMetaRows(doc){
    if(!doc||doc.type!=='스킬') return '';
    const m=skillMetaOf(doc), kind=skillKindLabel(doc);
    return `<tr class="pdfSkillMetaRow"><th>세부 분류</th><td>${esc(kind)}</td></tr><tr class="pdfSkillMetaRow"><th>속성</th><td>${esc(m.skillAttr||'미지정')}</td></tr><tr class="pdfSkillMetaRow"><th>레벨</th><td>${esc(m.skillLevel||'미지정')}</td></tr><tr class="pdfSkillMetaRow"><th>등급</th><td>${esc(m.skillGrade||'미지정')}</td></tr>`;
  }

  const prevPdfMetaTableHtmlSkill=pdfMetaTableHtml;
  pdfMetaTableHtml=function(kind,x){
    let html=prevPdfMetaTableHtmlSkill.apply(this,arguments);
    try{
      if(kind==='settings'&&x&&x.type==='스킬'&&html){
        const rows=pdfSkillSettingMetaRows(x);
        if(rows&&html.includes('</tbody>')) html=html.replace('</tbody>',rows+'</tbody>');
      }
    }catch(_){ }
    return html;
  };
  const prevProjectEntryHtmlSkill=projectEntryHtml;
  projectEntryHtml=async function(kind,x){
    let html=await prevProjectEntryHtmlSkill.apply(this,arguments);
    try{
      if(kind==='characters'&&x){
        const block=pdfSkillBlockHtml(x);
        if(block) html=pdfInsertBeforeSkill(html,'<section class="entryBody">',block);
      }
    }catch(_){ }
    return html;
  };
  const prevPdfDocumentHtmlSkill=pdfDocumentHtml;
  pdfDocumentHtml=async function(kind,x){
    let html=await prevPdfDocumentHtmlSkill.apply(this,arguments);
    try{
      if(kind==='characters'&&x){
        const block=pdfSkillBlockHtml(x);
        if(block) html=pdfInsertBeforeSkill(html,'<section class="pdfBody">',block);
      }
    }catch(_){ }
    return html;
  };

  /* ---------- TXT 내보내기 ---------- */
  const prevItemTextSkill=itemText;
  itemText=function(kind,x){
    let out=prevItemTextSkill.apply(this,arguments);
    try{
      if(kind==='settings'&&x&&x.type==='스킬'&&typeof out==='string'){
        const m=skillMetaOf(x);
        const extra=`세부 분류: ${skillKindLabel(x)}\n속성: ${m.skillAttr||'미지정'}\n레벨: ${m.skillLevel||'미지정'}\n등급: ${m.skillGrade||'미지정'}\n`;
        if(/^분류: [^\n]*\n/.test(out)) out=out.replace(/^(분류: [^\n]*\n)/, `$1${extra}`);
        else out=extra+'\n'+out;
      }else if(kind==='characters'&&x&&typeof out==='string'){
        const lines=[];
        const commons=commonSkillSettingIds(x).map(id=>getDoc('settings',id)).filter(d=>d&&d.type==='스킬');
        for(const d of commons){
          const m=skillMetaOf(d), desc=pdfSkillPlainText(d);
          lines.push(`- [공통] ${d.title||'제목 없음'} (${skillKindLabel(d)}${m.skillAttr?' · '+m.skillAttr:''}${m.skillLevel?' · '+m.skillLevel:''}${m.skillGrade?' · '+m.skillGrade:''})${desc?': '+desc.replace(/\n/g,' / '):''}`);
        }
        for(const s of individualSkillsOf(x)){
          const m=skillMetaOf(s), desc=skillDescOf(s).trim();
          lines.push(`- [개별] ${skillTrim(s.name)} (${skillKindLabel(s)}${m.skillAttr?' · '+m.skillAttr:''}${m.skillLevel?' · '+m.skillLevel:''}${m.skillGrade?' · '+m.skillGrade:''})${desc?': '+desc.replace(/\n/g,' / '):''}`);
        }
        if(lines.length) out+=`\n\n스킬:\n${lines.join('\n')}`;
      }
    }catch(_){ }
    return out;
  };

  /* ---------- PDF 인쇄 CSS (흰 종이 · 고대비) ---------- */
  const prevPdfPrintCssSkill=pdfPrintCss;
  pdfPrintCss=function(){
    let base='';
    try{ base=prevPdfPrintCssSkill.apply(this,arguments)||''; }catch(_){ base=''; }
    return base+`
.pdfCharacterSkillBlock{margin-top:14px;break-inside:avoid!important;page-break-inside:avoid!important}
.pdfCharacterSkillBlock h4{font-size:10.4pt;margin:0 0 8px}
.pdfSkillGroup{margin-top:8px;break-inside:avoid!important;page-break-inside:avoid!important}
.pdfSkillGroupTitle{font-size:8.8pt;font-weight:800;letter-spacing:.04em;color:#55535e;margin:0 0 4px}
.pdfSkillTable{margin:0!important;width:100%!important;font-size:9.2pt;table-layout:fixed!important;break-inside:avoid!important;page-break-inside:avoid!important}
.pdfSkillTable th{width:30%!important;background:#f3f2f5;text-align:left;font-weight:760;color:#202027;overflow-wrap:anywhere;vertical-align:top}
.pdfSkillTable td{width:70%!important;padding:5px 7px;vertical-align:top;background:#fff;overflow-wrap:anywhere}
.pdfSkillName{font-weight:820;color:#202027}
.pdfSkillBadge{display:inline-block;margin-left:6px;padding:0 5px;border:1px solid #282735;border-radius:4px;font-size:7.4pt;font-weight:800;white-space:nowrap;vertical-align:1px;color:#202027}
.pdfSkillAttrBadge{display:inline-block;margin-left:4px;padding:0 5px;border:1px solid #777482;border-radius:4px;background:#f3f2f5;font-size:7.4pt;font-weight:700;white-space:nowrap;vertical-align:1px;color:#3f3d48}
.pdfSkillMeta{font-weight:770;color:#202027;font-variant-numeric:tabular-nums}
.pdfSkillDesc{margin-top:3px;color:#3f3d48;font-size:9.2pt;line-height:1.5}
.pdfSkillMetaRow th{background:#f3f2f5}
.projectEntry.pdfFirstEntry .pdfCharacterSkillBlock,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfCharacterSkillBlock{margin-top:8px}
.projectEntry.pdfFirstEntry .pdfCharacterSkillBlock h4,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfCharacterSkillBlock h4{font-size:9.8pt;margin:0 0 5px}
.projectEntry.pdfFirstEntry .pdfSkillTable,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfSkillTable{font-size:8.6pt}
.projectEntry.pdfFirstEntry .pdfSkillTable th,.projectEntry.pdfFirstEntry .pdfSkillTable td,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfSkillTable th,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfSkillTable td{padding:3px 6px}
`;
  };

  /* ---------- viewDoc 래핑: 캐릭터 스킬 영역 · 설정 스킬 정보 ---------- */
  const prevViewDocSkill=window.viewDoc;
  window.viewDoc=async function(kind,id){
    const result=await prevViewDocSkill.apply(this,arguments);
    try{
      if(kind==='characters') injectCharacterSkillSection(id);
      else if(kind==='settings') injectSettingSkillDetail(id);
    }catch(_){ }
    return result;
  };

  window.csCharacterSkills={
    SKILL_KINDS, SKILL_ATTR_MAX, skillTrim, skillMetaOf, skillKindLabel, skillMetaText,
    skillAttrValue, skillAttrLower, skillAttrCustomList, rememberSkillAttrCustom, collectExistingSkillAttrs, removeSkillAttrCustom,
    skillAttrChipsInnerHtml, skillAttrFieldHtml,
    skillSettingDocs, ensureSkillKey, commonSkillSettingIds, ensureIndividualSkillIds, individualSkillsOf,
    skillGroupNameOf, skillGroupRowsHtml, refreshSkillPickerGroups, bindSkillPickerGroupCounts,
    characterSkillSectionHtml, injectCharacterSkillSection, injectSettingSkillDetail,
    openCommonSkillPicker, filterCommonSkillPicker, saveCommonSkillLinks, unlinkCommonSkill, openCommonSkillDetail, openSettingFromSkill,
    openIndividualSkillDetail, openIndividualSkillEditor, saveIndividualSkill, deleteIndividualSkill,
    pdfSkillBlockHtml, pdfSkillSettingMetaRows, pdfSkillPlainText, skillDescOf, skillRowDescText, injectSettingSkillFields
  };
})();
