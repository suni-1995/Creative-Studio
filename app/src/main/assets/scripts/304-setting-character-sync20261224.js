
// ===== v2.5.7: 설정 ↔ 캐릭터 양방향 연동 (고정 박스 + 그룹 2차 접기 + 안쪽 스크롤) =====
// - 바깥 접기(1차)는 <details class="linkedBox uiux1v05LinkedBox"> 그대로, 펼치면 고정 높이 박스(max-height:min(340px,50vh))
//   안에서만 세로 스크롤(overscroll-behavior:contain)이 되고, 안내문·검색 입력칸은 박스 상단에 sticky로 붙는다.
// - 펼친 박스 안의 캐릭터 group(교사·학생 등)은 문서 링크의 카테고리 행처럼 <details>로 2차 접기(기본 접힘)되고,
//   헤더에 그룹 이름 · 선택 수 배지('N명 선택') · 인원 수 · '+'/'^' 토글을 표시한다.
// - 검색어가 있으면 일치 항목이 있는 그룹만 남기고 그 그룹들은 자동으로 펼쳐 보여 준다.
// - summary에는 제목과 현재 선택 현황('N명 선택 · 전체 M명')을 표시한다.
// ===== v2.5.6: 설정 ↔ 캐릭터 양방향 연동 (접기·그룹 목록) =====
// - 설정 작성·수정 창(앱)의 '연동 캐릭터' 선택 칸을 문서 링크처럼 접힌 <details>로 바꾸고,
//   펼치면 검색 입력칸 아래 캐릭터 group(교사·학생 등)별로 묶어 자연스럽게 아래로 펼쳐지게 한다(안쪽 스크롤 제거).
// - summary에는 제목과 현재 선택 현황('N명 선택 · 전체 M명')을 표시한다.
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
    if(type==='직업') return Array.isArray(c.jobIds)&&c.jobIds.map(trim).includes(doc.id);
    if(type==='특수') return Array.isArray(c.specialIds)&&c.specialIds.map(trim).includes(doc.id);
    return false;
  }
  function baselineChecked(c, doc, type){
    return directLink(c, doc, type) || pairLinked(c, doc);
  }

  /* ---------- 캐릭터 그룹(폴더)별 묶음 ---------- */
  function characterGroupName(c){ return trim(c&&c.group); }
  function managedCharacterGroupNames(pid){
    return (Array.isArray(db.characterGroups)?db.characterGroups:[])
      .filter(g=>g&&g.project===pid&&trim(g.name))
      .slice()
      .sort((a,b)=>(Number(a.created)||0)-(Number(b.created)||0)||trim(a.name).localeCompare(trim(b.name),'ko'))
      .map(g=>trim(g.name));
  }
  function characterGroupsFor(characters, pid){
    const map=new Map();
    for(const c of characters){
      const name=characterGroupName(c);
      const key=name?'g:'+name:'__none__';
      if(!map.has(key)) map.set(key,{key,name,label:name||'그룹 없음',items:[]});
      map.get(key).items.push(c);
    }
    const managed=managedCharacterGroupNames(pid);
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

  /* ---------- 연동 캐릭터 선택 칸 HTML ---------- */
  function typeNote(type){
    if(type==='종족') return '체크한 캐릭터의 종족을 이 설정으로 지정합니다. 체크를 풀면 이 설정을 가리키던 종족만 비워요.';
    if(type==='지역') return '체크한 캐릭터의 지역을 이 설정으로 지정합니다. 체크를 풀면 이 설정을 가리키던 지역만 비워요.';
    if(type==='분류') return '체크한 캐릭터의 분류를 이 설정으로 지정합니다. 체크를 풀면 이 설정을 가리키던 분류만 비워요.';
    if(type==='스킬') return '체크하면 캐릭터의 공통 스킬에 추가됩니다. 분기별 프로필의 스킬은 건드리지 않고 그대로 보존해요.';
    if(type==='직업') return '체크한 캐릭터의 직업(jobIds · 복수)에 추가됩니다. 체크를 풀면 이 설정을 가리키던 직업만 빠져요.';
    if(type==='특수') return '체크한 캐릭터의 특수(specialIds · 가호·패시브·버프)에 추가됩니다. 스킬과 별도로 저장돼요.';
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
      else if(type==='직업') add('is-direct','직업 지정됨');
      else if(type==='특수') add('is-direct','특수 지정됨');
    }
    if(pairLinked(c, doc)) add('is-link','문서 연결');
    return out;
  }
  function noteOf(doc,charId){
    const map=doc&&doc.linkedCharNotes;
    if(!map||typeof map!=='object'||Array.isArray(map)) return '';
    return trim(map[charId]);
  }
  function charRowHtml(c, doc, type, pid){
    const checked=baselineChecked(c, doc, type);
    const badges=badgesFor(c, doc, type, pid);
    const gradeSel=type==='특수'?charGradeSelectHtml(c, doc):'';
    const noteVal=noteOf(doc,c.id);
    const rowLabel=`<label class="settingCharSyncRow" data-setting-char-sync-row="${escAttr(c.id)}" data-setting-char-sync-group-of="${escAttr(characterGroupName(c)||'__none__')}">`
      +`<input type="checkbox" class="settingCharSyncCheck" name="settingLinkedCharPick" value="${escAttr(c.id)}" data-setting-char-pick="${escAttr(c.id)}" ${checked?'checked':''} onchange="updateSettingCharSyncCount()">`
      +`<span class="settingCharSyncMain"><span class="settingCharSyncName">${esc(trim(c.name)||'이름 없음')}</span>`
      +(badges.length?`<span class="settingCharSyncMeta">${badges.map(b=>`<span class="settingCharSyncBadge ${b.cls}">${esc(b.text)}</span>`).join('')}</span>`:'')
      +`</span></label>`;
    // v3.0.5: 연동 캐릭터별 짧은 설명 — 체크한 캐릭터 아래에만 보이는 텍스트박스
    const noteBox=`<div class="settingCharSyncNoteWrap${checked?'':' hidden'}" data-setting-char-note-wrap="${escAttr(c.id)}">`
      +`<textarea class="settingCharSyncNoteInput" data-setting-char-note="${escAttr(c.id)}" rows="1" placeholder="연결 문서 자리에 표시할 짧은 설명 (예: 주인공의 스승 · 조직의 수장)" aria-label="${escAttr((trim(c.name)||'캐릭터')+' 연동 설명')}">${esc(noteVal)}</textarea></div>`;
    if(!gradeSel) return `<div class="settingCharSyncRowWrap" data-setting-char-sync-wrap="${escAttr(c.id)}">${rowLabel}${noteBox}</div>`;
    // v3.0.2: 특수 등급 선택 — 체크된 캐릭터에만 보이고, 아래 드롭다운에서 등급을 고른다
    return `<div class="settingCharSyncRowWrap" data-setting-char-sync-wrap="${escAttr(c.id)}">${rowLabel}`
      +`<div class="settingCharSyncGrade${checked?'':' hidden'}" data-setting-char-grade-wrap="${escAttr(c.id)}">${gradeSel}</div>${noteBox}</div>`;
  }
  function specialGradeListOf(doc){
    if(!doc||!Array.isArray(doc.specialGrades)) return [];
    const base=[];
    for(const g of doc.specialGrades){
      if(!g||typeof g!=='object') continue;
      const grade=trim(g.grade), label=trim(g.label);
      if(!grade&&!label) continue;
      base.push({ value:grade||label, grade, label });
    }
    /* v3.1.7: 등급명이 같은 항목도 고유 키로 구별(유일하면 기존 값 그대로 · 겹치면 '등급 · 요약') */
    const counts={};
    base.forEach(e=>{ counts[e.value]=(counts[e.value]||0)+1; });
    const used={};
    return base.map(e=>{
      let key=e.value;
      if(counts[e.value]>1){
        key=e.label?`${e.value} · ${e.label}`:e.value;
        used[key]=(used[key]||0)+1;
        if(used[key]>1) key=`${key} #${used[key]}`;
      }
      return Object.assign({ key }, e);
    });
  }
  function resolveSettingGradeKey(list, cur){
    const value=trim(cur);
    if(!value||!Array.isArray(list)) return '';
    const byKey=list.find(e=>e.key===value); if(byKey) return byKey.key;
    const byValue=list.find(e=>e.value===value||e.grade===value); if(byValue) return byValue.key;
    const byLabel=list.find(e=>e.label&&e.label===value); if(byLabel) return byLabel.key;
    return '';
  }
  function charGradeValue(c, doc){
    const map=c&&c.specialGradeMap;
    if(!map||typeof map!=='object'||Array.isArray(map)) return '';
    return trim(map[doc.id]);
  }
  function charGradeSelectHtml(c, doc){
    const list=specialGradeListOf(doc);
    if(!list.length) return '';
    const cur=charGradeValue(c, doc);
    const picked=resolveSettingGradeKey(list, cur);
    let opts=list.map(g=>{
      const sel=g.key===picked||g.key===cur;
      return `<option value="${escAttr(g.key)}" ${sel?'selected':''}>${esc(g.value)}${g.label?` · ${esc(g.label)}`:''}</option>`;
    }).join('');
    if(cur&&!picked) opts+=`<option value="${escAttr(cur)}" selected>${esc(cur)}</option>`;
    return `<select class="settingCharSyncGradeSelect" data-setting-char-grade="${escAttr(doc.id)}" data-setting-char-grade-char="${escAttr(c.id)}" aria-label="${escAttr(trim(c.name)||'캐릭터')} ${escAttr(docTitleForGrade(doc))} 등급 선택"><option value="">등급 미지정</option>${opts}</select>`;
  }
  function docTitleForGrade(doc){ return trim(doc&&doc.title)||'특수'; }
  function groupPickText(count){ return count>0?`${count}명 선택`:''; }
  function sectionHtml(doc, type, pid){
    const characters=sameProjectCharacters(pid);
    const selectedCount=characters.filter(c=>baselineChecked(c,doc,type)).length;
    const groups=characterGroupsFor(characters,pid);
    const groupsHtml=groups.map(g=>{
      const rows=g.items.map(c=>charRowHtml(c,doc,type,pid)).join('');
      const picked=g.items.filter(c=>baselineChecked(c,doc,type)).length;
      return `<details class="settingCharSyncGroup" data-setting-char-sync-group="${escAttr(g.key)}" data-setting-char-group-name="${escAttr(g.name)}">`
        +`<summary class="settingCharSyncGroupHead"><span class="settingCharSyncGroupName"><b>${esc(g.label)}</b></span>`
        +`<span class="settingCharSyncGroupMeta"><span class="settingCharSyncGroupPick${picked?' has-pick':''}" data-setting-char-group-pick>${esc(groupPickText(picked))}</span><span class="settingCharSyncGroupCount">${g.items.length}명</span></span></summary>`
        +`<div class="settingCharSyncGroupRows">${rows}</div>`
        +`</details>`;
    }).join('');
    const listHtml=characters.length
      ? groupsHtml+'<div class="meta settingCharSyncEmpty hidden" id="settingCharSyncEmpty">검색 결과가 없습니다.</div>'
      : '<div class="meta">이 프로젝트에 캐릭터가 없습니다. 캐릭터를 먼저 만들어 주세요.</div>';
    const search=characters.length>4?`<input id="settingCharSyncSearch" class="search settingCharSyncSearch" placeholder="캐릭터 이름 검색" oninput="filterSettingCharSync(this.value)">`:'';
    return `<details class="linkedBox uiux1v05LinkedBox settingCharSyncSection" id="settingCharSyncSection" data-setting-char-sync-section="${escAttr(doc.id||'')}" data-setting-char-sync-type="${escAttr(type)}">`
      +`<summary class="settingCharSyncSummary"><span class="settingCharSyncSummaryText"><b>연동 캐릭터</b><span class="meta settingCharSyncCount" id="settingCharSyncCount">${selectedCount}명 선택 · 전체 ${characters.length}명</span><span class="meta settingCharSyncHint">탭하여 열기</span></span></summary>`
      +`<div class="uiux1v05LinkedBody settingCharSyncBody">`
      +`<div class="settingCharSyncScroll" data-setting-char-sync-scroll>`
      +`<div class="settingCharSyncSticky">`
      +`<div class="meta settingCharSyncNote">${esc(typeNote(type))}</div>`
      +search
      +`</div>`
      +`<div class="settingCharSyncList" id="settingCharSyncList">${listHtml}</div>`
      +`</div>`
      +`</div></details>`;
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
  function refreshGroupPickBadges(sec){
    sec.querySelectorAll('[data-setting-char-sync-group]').forEach(group=>{
      const boxes=[...group.querySelectorAll('input[name="settingLinkedCharPick"]')];
      const picked=boxes.filter(b=>b.checked).length;
      const badge=group.querySelector('[data-setting-char-group-pick]');
      if(!badge) return;
      badge.textContent=groupPickText(picked);
      badge.classList.toggle('has-pick', picked>0);
    });
  }
  window.updateSettingCharSyncCount=function(){
    const sec=document.getElementById('settingCharSyncSection');
    if(!sec) return;
    const boxes=[...sec.querySelectorAll('input[name="settingLinkedCharPick"]')];
    const selected=boxes.filter(b=>b.checked).length;
    const count=sec.querySelector('#settingCharSyncCount');
    if(count) count.textContent=`${selected}명 선택 · 전체 ${boxes.length}명`;
    refreshGroupPickBadges(sec);
    sec.querySelectorAll('[data-setting-char-grade-wrap]').forEach(wrap=>{
      const cid=wrap.getAttribute('data-setting-char-grade-wrap');
      const cb=sec.querySelector(`input[name="settingLinkedCharPick"][value="${cid}"]`);
      wrap.classList.toggle('hidden', !(cb&&cb.checked));
    });
    sec.querySelectorAll('[data-setting-char-note-wrap]').forEach(wrap=>{
      const cid=wrap.getAttribute('data-setting-char-note-wrap');
      const cb=sec.querySelector(`input[name="settingLinkedCharPick"][value="${cid}"]`);
      wrap.classList.toggle('hidden', !(cb&&cb.checked));
    });
  };
  window.filterSettingCharSync=function(q){
    const sec=document.getElementById('settingCharSyncSection');
    if(!sec) return;
    const query=trim(q).toLowerCase();
    if(!(sec.__syncAutoOpened instanceof Set)) sec.__syncAutoOpened=new Set();
    const autoOpened=sec.__syncAutoOpened;
    let visibleTotal=0;
    sec.querySelectorAll('[data-setting-char-sync-group]').forEach(group=>{
      let visible=0;
      group.querySelectorAll('[data-setting-char-sync-row]').forEach(row=>{
        const nameEl=row.querySelector('.settingCharSyncName');
        const name=String((nameEl?nameEl.textContent:row.textContent)||'').toLowerCase();
        const show=!query || name.includes(query);
        row.classList.toggle('hidden', !show);
        const wrap=row.closest('.settingCharSyncRowWrap');
        const gradeWrap=wrap&&wrap.querySelector('[data-setting-char-grade-wrap]');
        const noteWrap=wrap&&wrap.querySelector('[data-setting-char-note-wrap]');
        if(gradeWrap){ const cb=row.querySelector('input[name="settingLinkedCharPick"]'); gradeWrap.classList.toggle('hidden', !show || !(cb&&cb.checked)); }
        if(noteWrap){ const cb=row.querySelector('input[name="settingLinkedCharPick"]'); noteWrap.classList.toggle('hidden', !show || !(cb&&cb.checked)); }
        if(show) visible++;
      });
      group.classList.toggle('hidden', visible===0);
      visibleTotal+=visible;
      const key=group.getAttribute('data-setting-char-sync-group')||'';
      if(query && visible>0){
        // 검색 중에는 일치 항목이 있는 그룹을 자동으로 펼쳐 결과를 바로 보여 준다.
        if(!group.hasAttribute('open')){ group.setAttribute('open',''); autoOpened.add(key); }
      }else if(!query && autoOpened.has(key)){
        // 검색을 지우면 자동으로 펼쳤던 그룹만 다시 접는다(사용자가 직접 연 그룹은 유지).
        group.removeAttribute('open'); autoOpened.delete(key);
      }
    });
    const empty=sec.querySelector('#settingCharSyncEmpty');
    if(empty) empty.classList.toggle('hidden', !query || visibleTotal>0);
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
  function applySettingCharSync(doc, beforeDoc, selected, type, gradeMap, noteMap){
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
        else if(type==='직업'){ if(!Array.isArray(c.jobIds)) c.jobIds=[]; if(!c.jobIds.map(trim).includes(doc.id)){ c.jobIds.push(doc.id); touched=true; } }
        else if(type==='특수'){ if(!Array.isArray(c.specialIds)) c.specialIds=[]; if(!c.specialIds.map(trim).includes(doc.id)){ c.specialIds.push(doc.id); touched=true; } }
        else{
          const both=linkedIdsOf(c).includes('settings:'+doc.id)&&linkedIdsOf(doc).includes('characters:'+c.id);
          if(!both){ addPair(c,doc); touched=true; }
        }
      }else if(wasLinked){
        if(type==='종족'){ if(trim(c.raceId)===doc.id){ c.raceId=''; touched=true; } }
        else if(type==='지역'){ if(trim(c.regionId)===doc.id){ c.regionId=''; touched=true; } }
        else if(type==='분류'){ if(trim(c.classificationId)===doc.id){ c.classificationId=''; touched=true; } }
        else if(type==='스킬'){ if(removeSkillFromCommon(c,doc)) touched=true; }
        else if(type==='직업'){ if(Array.isArray(c.jobIds)&&c.jobIds.map(trim).includes(doc.id)){ c.jobIds=c.jobIds.filter(v=>trim(v)!==doc.id); touched=true; } }
        else if(type==='특수'){ if(Array.isArray(c.specialIds)&&c.specialIds.map(trim).includes(doc.id)){ c.specialIds=c.specialIds.filter(v=>trim(v)!==doc.id); touched=true; } }
        if(pairLinked(c,doc)){ removePair(c,doc); touched=true; }
      }
      // v3.0.2: 특수 등급 매핑 — 체크된 캐릭터에만 유지, 체크를 풀면 해당 특수의 등급도 제거
      if(type==='특수'){
        const map=(c.specialGradeMap&&typeof c.specialGradeMap==='object'&&!Array.isArray(c.specialGradeMap))?Object.assign({},c.specialGradeMap):{};
        const hasKey=Object.prototype.hasOwnProperty.call(map,doc.id);
        if(isSelected){
          const hasGrade=gradeMap&&Object.prototype.hasOwnProperty.call(gradeMap,c.id);
          const want=hasGrade?trim(gradeMap[c.id]):(hasKey?trim(map[doc.id]):'');
          if(want){ if(map[doc.id]!==want){ map[doc.id]=want; touched=true; } }
          else if(hasKey){ delete map[doc.id]; touched=true; }
        }else if(hasKey){ delete map[doc.id]; touched=true; }
        if(Object.keys(map).length){ c.specialGradeMap=map; }
        else if(c.specialGradeMap){ try{ delete c.specialGradeMap; }catch(_){ } }
      }
      if(touched){ try{ c.updated=Date.now(); }catch(_){ } changed=true; }
    }
    // v3.0.5: 연동 캐릭터별 짧은 설명 — 선택된 캐릭터만 linkedCharNotes[charId]에 보존(빈 값·해제는 제거)
    try{
      const beforeNotes=(doc.linkedCharNotes&&typeof doc.linkedCharNotes==='object'&&!Array.isArray(doc.linkedCharNotes))?doc.linkedCharNotes:{};
      const nextNotes={};
      for(const c of chars){
        if(!selected.has(c.id)) continue;
        const value=(noteMap&&Object.prototype.hasOwnProperty.call(noteMap,c.id))?trim(noteMap[c.id]):trim(beforeNotes[c.id]);
        if(value) nextNotes[c.id]=value;
      }
      const same=Object.keys(beforeNotes).length===Object.keys(nextNotes).length&&Object.keys(nextNotes).every(k=>beforeNotes[k]===nextNotes[k]);
      if(!same){
        if(Object.keys(nextNotes).length) doc.linkedCharNotes=nextNotes;
        else if(doc.linkedCharNotes) delete doc.linkedCharNotes;
        changed=true;
      }
    }catch(_){ }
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
    const gradeMap={};
    const noteMap={};
    try{
      if(sec) sec.querySelectorAll('[data-setting-char-grade]').forEach(sel=>{
        const cid=sel.getAttribute('data-setting-char-grade-char');
        if(cid) gradeMap[cid]=trim(sel.value);
      });
      if(sec) sec.querySelectorAll('[data-setting-char-note]').forEach(ta=>{
        const cid=ta.getAttribute('data-setting-char-note');
        if(cid) noteMap[cid]=trim(ta.value);
      });
    }catch(_){ }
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
        applySettingCharSync(doc, before, selected, trim(doc.type)||wantType, gradeMap, noteMap);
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
    characterGroupsFor, managedCharacterGroupNames,
    applySettingCharSync, injectSettingCharSyncSection, injectCharacterLinkedSettings
  };
})();
