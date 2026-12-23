
// ===== v2.5.5: 설정 ↔ 캐릭터 양방향 연동 =====
// - 설정 작성·수정 창(앱)에 '연동 캐릭터' 선택 칸(같은 프로젝트 캐릭터 체크 목록 · 검색 · 스크롤)을 추가한다.
// - 저장 시 설정 종류(type)에 따라 캐릭터 데이터에도 즉시 반영하고, 체크 해제 시 기존 연결만 비운다.
//   1) 종족(raceId) · 2) 지역(regionId) · 3) 분류(classificationId)
//   4) 스킬(commonSkills, id/key 규칙은 291/293과 동일) — branchProfiles[].commonSkills는 덮어쓰지 않고 (분기 스킬)로 표시
//   5) 그 외 모든 종류(세계관·조직·아이템·기타) — 설정.linkedIds ↔ 캐릭터.linkedIds 양방향 문서 링크
// - 이미 연결된 캐릭터는 체크된 상태로 시작하고, 제목·본문만 고쳐 저장해도 연결이 유지된다.
// - 신규 설정(아직 저장 전)에서도 저장 시 새 설정 ID로 캐릭터 쪽에 반영된다.
// - 캐릭터 상세 창에서 linkedIds(역방향만 있는 경우 포함)로 연결된 설정을 간결하게 노출한다.
(function(){
  'use strict';
  if(window.csSettingCharacterSync) return;

  const KIND='settings';

  function trim(v){ return String(v==null?'':v).trim(); }
  function escAttr(v){ return esc(String(v==null?'':v)); }
  function linkedIdsOf(obj){
    return Array.isArray(obj&&obj.linkedIds)?obj.linkedIds.map(trim).filter(Boolean):[];
  }
  function sameProjectCharacters(pid){
    const project=pid||currentProjectId||'';
    return (db.characters||[]).filter(c=>c&&typeof c==='object'&&(c.project||'')===project);
  }

  /* ---------- 303과 같은 매칭 규칙 ---------- */
  function skillRefValue(item){
    if(typeof item==='string') return item;
    if(item&&typeof item==='object') return item.id||item.key||item.settingId||'';
    return '';
  }
  function resolveSkillDocId(ref, projectId){
    ref=trim(ref); if(!ref) return '';
    const settings=(db.settings||[]);
    let doc=settings.find(s=>s&&s.id===ref);
    if(!doc) doc=settings.find(s=>s&&s.type==='스킬'&&s.key===ref);
    if(!doc) return '';
    if((doc.project||'')!==(projectId||'')) return '';
    if(doc.type!=='스킬') return '';
    return doc.id;
  }
  function skillListLinksDoc(rawList, doc, projectId){
    if(!Array.isArray(rawList)||!doc) return false;
    for(const item of rawList){
      if(resolveSkillDocId(skillRefValue(item), projectId)===doc.id) return true;
    }
    return false;
  }
  function branchLabels(c, doc, projectId){
    if(!c||!doc||doc.type!=='스킬') return [];
    const branches=Array.isArray(c.branchProfiles)?c.branchProfiles:[];
    const out=[];
    branches.forEach((bp,i)=>{
      if(!bp||typeof bp!=='object') return;
      if(skillListLinksDoc(bp.commonSkills, doc, projectId)){
        const title=trim(bp.title)||('분기 '+(i+1));
        if(!out.includes(title)) out.push(title);
      }
    });
    return out;
  }
  function pairLinked(c, doc){
    if(!c||!doc||!doc.id) return false;
    const setRef='settings:'+doc.id;
    const charRef='characters:'+c.id;
    return linkedIdsOf(c).includes(setRef)||linkedIdsOf(doc).includes(charRef);
  }
  function directLink(c, doc, type){
    if(!c||!doc||!doc.id) return false;
    const pid=c.project||doc.project||currentProjectId;
    if(type==='종족') return trim(c.raceId)===doc.id;
    if(type==='지역') return trim(c.regionId)===doc.id;
    if(type==='분류') return trim(c.classificationId)===doc.id;
    if(type==='스킬') return skillListLinksDoc(c.commonSkills, doc, pid);
    return false;
  }
  function baselineChecked(c, doc, type){
    return directLink(c, doc, type) || pairLinked(c, doc);
  }

  /* ---------- 연동 캐릭터 선택 칸 HTML ---------- */
  function typeNote(type){
    if(type==='종족') return '체크한 캐릭터의 종족을 이 설정으로 지정합니다. 체크를 풀면 이 설정을 가리키던 종족만 비워요.';
    if(type==='지역') return '체크한 캐릭터의 지역을 이 설정으로 지정합니다. 체크를 풀면 이 설정을 가리키던 지역만 비워요.';
    if(type==='분류') return '체크한 캐릭터의 분류를 이 설정으로 지정합니다. 체크를 풀면 이 설정을 가리키던 분류만 비워요.';
    if(type==='스킬') return '체크하면 캐릭터의 공통 스킬에 추가됩니다. 분기별 프로필의 스킬은 건드리지 않고 그대로 보존해요.';
    return '체크하면 설정과 캐릭터의 문서 링크(linkedIds)에 양방향으로 연결됩니다.';
  }
  function badgesFor(c, doc, type, pid){
    const out=[];
    const add=(cls,text)=>{ if(text&&!out.some(b=>b.text===text)) out.push({cls,text}); };
    if(type==='스킬'){
      const branches=branchLabels(c, doc, pid);
      if(branches.length) add('is-branch','(분기 스킬) '+branches.join(' · '));
      if(skillListLinksDoc(c.commonSkills, doc, pid)) add('is-direct','공통 스킬');
    }else if(directLink(c, doc, type)){
      if(type==='종족') add('is-direct','종족 지정됨');
      else if(type==='지역') add('is-direct','지역 지정됨');
      else if(type==='분류') add('is-direct','분류 지정됨');
    }
    if(pairLinked(c, doc)) add('is-link','문서 연결');
    return out;
  }
  function sectionHtml(doc, type, pid){
    const characters=sameProjectCharacters(pid);
    const rows=characters.map(c=>{
      const checked=baselineChecked(c, doc, type);
      const badges=badgesFor(c, doc, type, pid);
      return `<label class="settingCharSyncRow" data-setting-char-sync-row="${escAttr(c.id)}">`
        +`<input type="checkbox" class="settingCharSyncCheck" name="settingLinkedCharPick" value="${escAttr(c.id)}" data-setting-char-pick="${escAttr(c.id)}" ${checked?'checked':''} onchange="updateSettingCharSyncCount()">`
        +`<span class="settingCharSyncMain"><span class="settingCharSyncName">${esc(trim(c.name)||'이름 없음')}</span>`
        +(badges.length?`<span class="settingCharSyncMeta">${badges.map(b=>`<span class="settingCharSyncBadge ${b.cls}">${esc(b.text)}</span>`).join('')}</span>`:'')
        +`</span></label>`;
    }).join('');
    const search=characters.length>4?`<input id="settingCharSyncSearch" class="search settingCharSyncSearch" placeholder="캐릭터 이름 검색" oninput="filterSettingCharSync(this.value)">`:'';
    return `<section class="linkedBox settingCharSyncSection" id="settingCharSyncSection" data-setting-char-sync-section="${escAttr(doc.id||'')}" data-setting-char-sync-type="${escAttr(type)}">`
      +`<div class="settingCharSyncHead"><b>연동 캐릭터</b><span class="settingCharSyncCount" id="settingCharSyncCount"></span></div>`
      +`<div class="meta settingCharSyncNote">${esc(typeNote(type))}</div>`
      +search
      +`<div class="settingCharSyncList" id="settingCharSyncList">${rows||'<div class="meta">이 프로젝트에 캐릭터가 없습니다. 캐릭터를 먼저 만들어 주세요.</div>'}</div>`
      +`</section>`;
  }
  function editorCard(){ return document.getElementById('modalCard'); }
  function isSettingEditor(card){
    return !!(card && card.querySelector('#stitle') && card.querySelector('#stype'));
  }
  function settingIdFromCard(card){
    const btn=[...card.querySelectorAll('button')].find(b=>String(b.getAttribute('onclick')||'').includes('saveSetting('));
    const m=/saveSetting\('([^']+)'\)/.exec(btn?btn.getAttribute('onclick'):'');
    if(m) return m[1];
    const sec=card.querySelector('#settingCharSyncSection');
    return sec?(sec.getAttribute('data-setting-char-sync-section')||''):'';
  }
  function injectSettingCharSyncSection(){
    const card=editorCard();
    if(!isSettingEditor(card)) return false;
    const id=settingIdFromCard(card);
    const stype=card.querySelector('#stype');
    const type=trim(stype?stype.value:'세계관')||'세계관';
    const existingDoc=id?getDoc(KIND,id):null;
    const doc=existingDoc?Object.assign({},existingDoc,{ type }):{ id:id||'', title:'', type, linkedIds:[], project:currentProjectId };
    const holder=document.createElement('div');
    holder.innerHTML=sectionHtml(doc, type, doc.project||currentProjectId).trim();
    const section=holder.firstElementChild;
    if(!section) return false;
    const old=card.querySelector('#settingCharSyncSection');
    if(old){ old.replaceWith(section); }
    else{
      const boxes=[...card.querySelectorAll('.linkedBox')];
      const picker=boxes.find(b=>b.querySelector('input[name="linkedDoc"],input[name="linkedDoc[]"]')||String(b.textContent||'').includes('문서 링크'));
      if(picker) picker.insertAdjacentElement('beforebegin', section);
      else{
        const right=[...card.querySelectorAll('.right')].pop();
        if(right) right.insertAdjacentElement('beforebegin', section);
        else (card.querySelector('.stack')||card).appendChild(section);
      }
    }
    window.updateSettingCharSyncCount();
    return true;
  }
  window.updateSettingCharSyncCount=function(){
    const sec=document.getElementById('settingCharSyncSection');
    if(!sec) return;
    const boxes=[...sec.querySelectorAll('input[name="settingLinkedCharPick"]')];
    const selected=boxes.filter(b=>b.checked).length;
    const count=sec.querySelector('#settingCharSyncCount');
    if(count) count.textContent=`${selected}명 선택 · 전체 ${boxes.length}명`;
  };
  window.filterSettingCharSync=function(q){
    const sec=document.getElementById('settingCharSyncSection');
    if(!sec) return;
    const query=trim(q).toLowerCase();
    sec.querySelectorAll('[data-setting-char-sync-row]').forEach(row=>{
      row.classList.toggle('hidden', !!query && !String(row.textContent||'').toLowerCase().includes(query));
    });
  };

  /* ---------- 저장 시 캐릭터 양방향 반영 ---------- */
  function snapshotDoc(doc){
    if(!doc) return null;
    try{ return JSON.parse(JSON.stringify(doc)); }catch(_){ return Object.assign({},doc); }
  }
  function removePair(c, doc){
    if(Array.isArray(c.linkedIds)) c.linkedIds=c.linkedIds.filter(v=>trim(v)!=='settings:'+doc.id);
    if(Array.isArray(doc.linkedIds)) doc.linkedIds=doc.linkedIds.filter(v=>trim(v)!=='characters:'+c.id);
  }
  function addPair(c, doc){
    if(!Array.isArray(doc.linkedIds)) doc.linkedIds=[];
    if(!doc.linkedIds.map(trim).includes('characters:'+c.id)) doc.linkedIds.push('characters:'+c.id);
    if(!Array.isArray(c.linkedIds)) c.linkedIds=[];
    if(!c.linkedIds.map(trim).includes('settings:'+doc.id)) c.linkedIds.push('settings:'+doc.id);
  }
  function addSkillToCommon(c, doc){
    if(!Array.isArray(c.commonSkills)) c.commonSkills=[];
    if(skillListLinksDoc(c.commonSkills, doc, c.project||doc.project)) return false;
    c.commonSkills.push(doc.id);
    return true;
  }
  function removeSkillFromCommon(c, doc){
    if(!Array.isArray(c.commonSkills)) return false;
    const beforeLen=c.commonSkills.length;
    const pid=c.project||doc.project;
    const key=trim(doc.key);
    c.commonSkills=c.commonSkills.filter(item=>{
      const ref=trim(skillRefValue(item));
      if(!ref) return false;
      if(ref===doc.id||(key&&ref===key)) return false;
      return resolveSkillDocId(ref, pid)!==doc.id;
    });
    return c.commonSkills.length!==beforeLen;
  }
  function applySettingCharSync(doc, beforeDoc, selected, type){
    if(!doc||!doc.id) return;
    const pid=doc.project||currentProjectId;
    const before=beforeDoc&&beforeDoc.id===doc.id?beforeDoc:{ id:doc.id, type, linkedIds:[], project:pid };
    const chars=sameProjectCharacters(pid);
    let changed=false;
    for(const c of chars){
      const isSelected=selected.has(c.id);
      const wasLinked=baselineChecked(c, before, type);
      let touched=false;
      if(isSelected){
        if(type==='종족'){ if(trim(c.raceId)!==doc.id){ c.raceId=doc.id; touched=true; } }
        else if(type==='지역'){ if(trim(c.regionId)!==doc.id){ c.regionId=doc.id; touched=true; } }
        else if(type==='분류'){ if(trim(c.classificationId)!==doc.id){ c.classificationId=doc.id; touched=true; } }
        else if(type==='스킬'){ if(addSkillToCommon(c,doc)) touched=true; }
        else{
          const both=linkedIdsOf(c).includes('settings:'+doc.id)&&linkedIdsOf(doc).includes('characters:'+c.id);
          if(!both){ addPair(c,doc); touched=true; }
        }
      }else if(wasLinked){
        if(type==='종족'){ if(trim(c.raceId)===doc.id){ c.raceId=''; touched=true; } }
        else if(type==='지역'){ if(trim(c.regionId)===doc.id){ c.regionId=''; touched=true; } }
        else if(type==='분류'){ if(trim(c.classificationId)===doc.id){ c.classificationId=''; touched=true; } }
        else if(type==='스킬'){ if(removeSkillFromCommon(c,doc)) touched=true; }
        if(pairLinked(c,doc)){ removePair(c,doc); touched=true; }
      }
      if(touched){ try{ c.updated=Date.now(); }catch(_){ } changed=true; }
    }
    if(changed){
      try{ doc.updated=Date.now(); }catch(_){ }
      try{ persist(); }catch(_){ }
      try{ renderCharacters(); }catch(_){ }
      try{ renderSettings(); }catch(_){ }
    }
  }

  /* ---------- newSetting / saveSetting 래핑 ---------- */
  const prevNewSetting=newSetting;
  newSetting=async function(x){
    let arg=x;
    try{
      if(x && typeof x==='object' && !x.id){ arg=Object.assign({},x,{ id:uid() }); }
    }catch(_){ }
    const result=await prevNewSetting.call(this, arg);
    try{
      injectSettingCharSyncSection();
      const card=editorCard();
      const stype=card&&card.querySelector('#stype');
      if(stype && !stype.dataset.settingCharSyncBound){
        stype.dataset.settingCharSyncBound='1';
        stype.addEventListener('change',()=>{ try{ injectSettingCharSyncSection(); }catch(_){ } });
      }
    }catch(_){ }
    return result;
  };

  const prevSaveSetting=saveSetting;
  saveSetting=function(id){
    const card=editorCard();
    const sec=card?card.querySelector('#settingCharSyncSection'):null;
    const selected=sec?new Set([...sec.querySelectorAll('input[name="settingLinkedCharPick"]:checked')].map(b=>b.value)):null;
    const stype=card?card.querySelector('#stype'):null;
    const wantTitle=trim(card&&card.querySelector('#stitle')?card.querySelector('#stitle').value:(typeof v==='function'?v('stitle'):''));
    const wantType=stype?trim(stype.value):'';
    const before=snapshotDoc(getDoc(KIND,id));
    const result=prevSaveSetting.apply(this,arguments);
    try{
      const modal=document.getElementById('modal');
      const closed=!modal||modal.classList.contains('hidden')||modal.classList.contains('closing');
      const doc=getDoc(KIND,id);
      if(closed && doc && trim(doc.title)===wantTitle && selected){
        applySettingCharSync(doc, before, selected, trim(doc.type)||wantType);
      }
    }catch(_){ }
    return result;
  };

  /* ---------- 캐릭터 상세: linkedIds로 연결된 설정(역방향 포함) 간결 노출 ---------- */
  function injectCharacterLinkedSettings(charId){
    const card=document.getElementById('modalCard');
    if(!card) return;
    const c=getDoc('characters',charId);
    if(!c) return;
    const own=linkedIdsOf(c);
    const pid=c.project||currentProjectId;
    const reverse=[];
    for(const s of (db.settings||[])){
      if(!s||typeof s!=='object'||(s.project||'')!==pid) continue;
      if(own.includes('settings:'+s.id)) continue;
      if(linkedIdsOf(s).includes('characters:'+c.id)) reverse.push(s);
    }
    if(!reverse.length) return;
    const chips=linkedChips(reverse.map(s=>'settings:'+s.id));
    if(!chips) return;
    const existing=[...card.querySelectorAll('.detailSection')].find(sec=>{
      const label=sec.querySelector('.detailLabel');
      return label&&trim(label.textContent)==='연결 문서'&&sec.querySelector('.chips');
    });
    if(existing){
      existing.querySelector('.chips').insertAdjacentHTML('beforeend',chips);
      return;
    }
    const holder=document.createElement('div');
    holder.className='detailSection characterLinkedSettings';
    holder.setAttribute('data-character-linked-settings','');
    holder.innerHTML=`<div class="detailLabel">연결 문서</div><div class="chips">${chips}</div>`;
    const pane=card.querySelector('[data-profile-pane="current"]');
    if(pane) pane.appendChild(holder);
    else{
      const foot=card.querySelector('.detailFooter');
      if(foot) foot.insertAdjacentElement('beforebegin',holder);
      else (card.querySelector('.stack')||card).appendChild(holder);
    }
  }
  const prevViewDocSync=window.viewDoc;
  window.viewDoc=async function(kind,id){
    const result=await prevViewDocSync.apply(this,arguments);
    try{
      if(kind==='characters' && currentProjectId) injectCharacterLinkedSettings(id);
    }catch(_){ }
    return result;
  };

  window.csSettingCharacterSync={
    KIND, baselineChecked, directLink, pairLinked, branchLabels,
    applySettingCharSync, injectSettingCharSyncSection, injectCharacterLinkedSettings
  };
})();
