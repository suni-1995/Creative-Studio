
// ===== v3.0.0: 설정 2탭(238) 연동 · 문화·법칙 ↔ 지역 양방향 · 직업(복수)·특수 ↔ 캐릭터 양방향 =====
// - 문화/법칙 설정 문서: linkedRegionIds[]  ↔  지역 설정 문서: linkedCultureIds[] / linkedLawIds[]
// - 캐릭터 문서: jobIds[] (직업 · 복수) / specialIds[] (특수 · 가호·패시브·버프, 스킬(commonSkills)과 완전 분리)
// - 설정 편집 창: 문화/법칙 → '연동 지역' 접기 피커, 지역 → '연동 문화' + '연동 법칙' 접기 피커 (v2.5.7 2차 접기·고정 박스 안쪽 스크롤 패턴)
// - 캐릭터 편집 창: '직업'·'특수' 복수 선택 접기 피커
// - 설정 상세: 문화/법칙 → 연동 지역 섹션(지역명 + [열기]), 지역 → 연동 문화·연동 법칙 섹션(이름 + [열기], 0개면 숨김)
// - 캐릭터 상세: 스킬과 별도 칸으로 직업·특수 섹션(탭하면 설정 상세 열기 → '← 캐릭터로 돌아가기')
// - PDF/TXT: 설정 분류(세계관 설정·기본 설정) · 연동 지역/문화/법칙 · 직업/특수 섹션 · 프로젝트 PDF 탭 구분선
(function(){
  'use strict';
  if(window.csSettingsV300Extra) return;

  const WORLD_TYPES=['세계관','지역','종족','분류','문화','법칙'];
  const BASIC_TYPES=['조직','아이템','스킬','직업','특수','기타'];
  const ALL_TYPES=WORLD_TYPES.concat(BASIC_TYPES);
  const KIND='settings';

  function trim(v){ return String(v==null?'':v).trim(); }
  function escAttr(v){ return esc(String(v==null?'':v)); }
  function creative(){ return !!currentProjectId && ['advanced','general','short','fanwork'].includes(currentProjectType()); }
  function pidOf(obj){ return (obj&&obj.project)||currentProjectId||''; }
  function idsOf(obj,field){
    const raw=obj&&Array.isArray(obj[field])?obj[field]:[];
    const out=[];
    for(const item of raw){
      const ref=trim(typeof item==='string'?item:(item&&(item.id||item.settingId)||''));
      if(ref&&!out.includes(ref)) out.push(ref);
    }
    return out;
  }
  function typeOfDoc(doc){ return doc?trim(doc.type):''; }
  function tabOfType(type){ return WORLD_TYPES.includes(type)?'world':'basic'; }
  function tabLabelOfType(type){ return tabOfType(type)==='world'?'세계관 설정':'기본 설정'; }
  function categoryLabelOfType(type){ return tabLabelOfType(type)+' · '+(ALL_TYPES.includes(type)?type:'기타'); }
  function settingsOfType(type,pid){
    return (db.settings||[]).filter(s=>s&&typeof s==='object'&&(s.project||'')===(pid||currentProjectId||'')&&s.type===type);
  }
  function docTitle(doc){ return trim(doc&&doc.title)||'제목 없음'; }
  function withDirParticle(name){
    const s=trim(name)||'설정';
    const code=s.charCodeAt(s.length-1);
    let batchim=false;
    if(code>=0xAC00&&code<=0xD7A3) batchim=((code-0xAC00)%28)!==0;
    return s+(batchim?'으로':'로');
  }
  function snippetOf(doc){
    const plain=doc&&doc.body?String(doc.body).replace(/\s+/g,' ').trim():'';
    if(!plain) return '';
    return plain.length>34?plain.slice(0,34)+'…':plain;
  }

  /* ================================================================== *
   *  문화·법칙 ↔ 지역 연동 해석
   * ================================================================== */
  function linkedRegionsOf(doc){
    if(!doc||doc.type!=='문화'&&doc.type!=='법칙') return [];
    const pid=pidOf(doc);
    const own=idsOf(doc,'linkedRegionIds');
    const regions=settingsOfType('지역',pid);
    const field=doc.type==='문화'?'linkedCultureIds':'linkedLawIds';
    const out=[];
    for(const r of regions){
      if(own.includes(r.id)||idsOf(r,field).includes(doc.id)) out.push(r);
    }
    return out;
  }
  function linkedCultureOrLawOfRegion(region, type){
    if(!region||region.type!=='지역') return [];
    const pid=pidOf(region);
    const field=type==='문화'?'linkedCultureIds':'linkedLawIds';
    const own=idsOf(region,field);
    const docs=settingsOfType(type,pid);
    const out=[];
    for(const d of docs){
      if(own.includes(d.id)||idsOf(d,'linkedRegionIds').includes(region.id)) out.push(d);
    }
    return out;
  }
  function linkedCulturesOfRegion(region){ return linkedCultureOrLawOfRegion(region,'문화'); }
  function linkedLawsOfRegion(region){ return linkedCultureOrLawOfRegion(region,'법칙'); }
  function settingRelationSections(doc){
    if(!doc||doc.type!=='문화'&&doc.type!=='법칙'&&doc.type!=='지역') return [];
    if(doc.type==='문화'||doc.type==='법칙'){
      const regions=linkedRegionsOf(doc);
      return regions.length?[{key:'regions',field:'linkedRegionIds',label:'연동 지역',items:regions}]:[];
    }
    const sections=[];
    const cultures=linkedCulturesOfRegion(doc);
    if(cultures.length) sections.push({key:'cultures',field:'linkedCultureIds',label:'연동 문화',items:cultures});
    const laws=linkedLawsOfRegion(doc);
    if(laws.length) sections.push({key:'laws',field:'linkedLawIds',label:'연동 법칙',items:laws});
    return sections;
  }

  /* ================================================================== *
   *  범용 접기 피커 (2차 접기 · 고정 박스 안쪽 스크롤 · sticky 검색)
   * ================================================================== */
  function groupOfDocs(docs){
    const map=new Map();
    for(const d of docs){
      const name=trim(d.group);
      const key=name?'g:'+name:'__none__';
      if(!map.has(key)) map.set(key,{key,name,label:name||'그룹 없음',items:[]});
      map.get(key).items.push(d);
    }
    const groups=[...map.values()];
    groups.sort((a,b)=>{
      if(a.key==='__none__'&&b.key!=='__none__') return 1;
      if(b.key==='__none__'&&a.key!=='__none__') return -1;
      if(a.key==='__none__') return 0;
      return a.label.localeCompare(b.label,'ko');
    });
    return groups;
  }
  function pickerRowHtml(doc, checked, badgeText){
    return `<label class="csRelRow" data-cs-rel-row="${escAttr(doc.id)}">`
      +`<input type="checkbox" class="csRelCheck" data-cs-rel-check="${escAttr(doc.id)}" value="${escAttr(doc.id)}" ${checked?'checked':''} onchange="updateCsRelPickerCount(this)">`
      +`<span class="csRelRowMain"><span class="csRelRowName">${esc(docTitle(doc))}</span>`
      +(badgeText?`<span class="csRelRowBadge">${esc(badgeText)}</span>`:'')
      +`</span></label>`;
  }
  function pickerHtml(opts){
    // opts: { id, field, type, label, note, docs, selectedIds, multiBadge }
    const docs=opts.docs||[];
    const selected=new Set(opts.selectedIds||[]);
    const selectedCount=docs.filter(d=>selected.has(d.id)).length;
    const groups=groupOfDocs(docs);
    const groupsHtml=groups.map(g=>{
      const rows=g.items.map(d=>pickerRowHtml(d,selected.has(d.id),opts.badgeOf?opts.badgeOf(d):'')).join('');
      const picked=g.items.filter(d=>selected.has(d.id)).length;
      return `<details class="csRelGroup" data-cs-rel-group="${escAttr(g.key)}" data-cs-rel-group-name="${escAttr(g.name)}">`
        +`<summary class="csRelGroupHead"><span class="csRelGroupName"><b>${esc(g.label)}</b></span>`
        +`<span class="csRelGroupMeta"><span class="csRelGroupPick${picked?' has-pick':''}" data-cs-rel-group-pick>${picked?picked+'개 선택':''}</span><span class="csRelGroupCount">${g.items.length}개</span></span></summary>`
        +`<div class="csRelGroupRows">${rows}</div></details>`;
    }).join('');
    const listHtml=docs.length
      ? groupsHtml+'<div class="meta csRelEmpty hidden">검색 결과가 없습니다.</div>'
      : `<div class="meta">이 프로젝트에 ${esc(opts.type)} 설정이 없습니다. 먼저 ${esc(opts.type)} 설정을 만들어 주세요.</div>`;
    const search=docs.length>4?`<input class="search csRelSearch" placeholder="${escAttr(opts.type)} 이름 검색" oninput="filterCsRelPicker(this)">`:'';
    return `<details class="linkedBox uiux1v05LinkedBox csRelPicker" id="${escAttr(opts.id)}" data-cs-rel-picker="${escAttr(opts.field)}" data-cs-rel-type="${escAttr(opts.type)}">`
      +`<summary class="csRelSummary"><span class="csRelSummaryText"><b>${esc(opts.label)}</b><span class="meta csRelCount">${selectedCount}개 선택 · 전체 ${docs.length}개</span><span class="meta csRelHint">탭하여 열기</span></span></summary>`
      +`<div class="uiux1v05LinkedBody csRelBody">`
      +`<div class="csRelScroll" data-cs-rel-scroll>`
      +`<div class="csRelSticky"><div class="meta csRelNote">${esc(opts.note||'')}</div>${search}</div>`
      +`<div class="csRelList">${listHtml}</div>`
      +`</div></div></details>`;
  }
  function refreshPickerCount(picker){
    if(!picker) return;
    const boxes=[...picker.querySelectorAll('input[data-cs-rel-check]')];
    const count=picker.querySelector('.csRelCount');
    if(count) count.textContent=`${boxes.filter(b=>b.checked).length}개 선택 · 전체 ${boxes.length}개`;
    picker.querySelectorAll('[data-cs-rel-group]').forEach(group=>{
      const picked=[...group.querySelectorAll('input[data-cs-rel-check]')].filter(b=>b.checked).length;
      const badge=group.querySelector('[data-cs-rel-group-pick]');
      if(!badge) return;
      badge.textContent=picked?picked+'개 선택':'';
      badge.classList.toggle('has-pick',picked>0);
    });
  }
  window.updateCsRelPickerCount=function(el){
    const picker=el&&el.closest?el.closest('[data-cs-rel-picker]'):null;
    refreshPickerCount(picker);
  };
  window.filterCsRelPicker=function(input){
    const picker=input&&input.closest?input.closest('[data-cs-rel-picker]'):null;
    if(!picker) return;
    const q=trim(input.value).toLowerCase();
    if(!(picker.__autoOpened instanceof Set)) picker.__autoOpened=new Set();
    const auto=picker.__autoOpened;
    let visibleTotal=0;
    picker.querySelectorAll('[data-cs-rel-group]').forEach(group=>{
      let visible=0;
      group.querySelectorAll('[data-cs-rel-row]').forEach(row=>{
        const show=!q||String(row.textContent||'').toLowerCase().includes(q);
        row.classList.toggle('hidden',!show);
        if(show) visible++;
      });
      group.classList.toggle('hidden',visible===0);
      visibleTotal+=visible;
      const key=group.getAttribute('data-cs-rel-group')||'';
      if(q&&visible>0){ if(!group.hasAttribute('open')){group.setAttribute('open','');auto.add(key)} }
      else if(!q&&auto.has(key)){ group.removeAttribute('open');auto.delete(key) }
    });
    const empty=picker.querySelector('.csRelEmpty');
    if(empty) empty.classList.toggle('hidden',!q||visibleTotal>0);
  };

  /* ================================================================== *
   *  설정 편집 창: 연동 지역 / 연동 문화 · 연동 법칙 피커
   * ================================================================== */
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
    return { card, id, doc:base, type };
  }
  function relationSectionsHtml(doc, type){
    const pid=pidOf(doc);
    if(type==='문화'||type==='법칙'){
      const regions=settingsOfType('지역',pid);
      const own=idsOf(doc,'linkedRegionIds');
      const field=type==='문화'?'linkedCultureIds':'linkedLawIds';
      const reverse=new Set();
      for(const r of regions) if(idsOf(r,field).includes(doc.id)) reverse.add(r.id);
      const selected=regions.filter(r=>own.includes(r.id)||reverse.has(r.id)).map(r=>r.id);
      return pickerHtml({
        id:'csRegionLinkPicker', field:'linkedRegionIds', type:'지역', label:'연동 지역',
        note:`이 ${type}에 속한 지역을 체크하세요. 지역 설정의 '연동 ${type}'에도 함께 반영됩니다.`,
        docs:regions, selectedIds:selected
      });
    }
    if(type==='지역'){
      const cultures=settingsOfType('문화',pid), laws=settingsOfType('법칙',pid);
      const selCulture=cultures.filter(c=>idsOf(doc,'linkedCultureIds').includes(c.id)||idsOf(c,'linkedRegionIds').includes(doc.id)).map(c=>c.id);
      const selLaw=laws.filter(c=>idsOf(doc,'linkedLawIds').includes(c.id)||idsOf(c,'linkedRegionIds').includes(doc.id)).map(c=>c.id);
      return pickerHtml({
        id:'csRegionCulturePicker', field:'linkedCultureIds', type:'문화', label:'연동 문화',
        note:'이 지역에 속한 문화를 체크하세요. 문화 설정의 연동 지역에도 함께 반영됩니다.',
        docs:cultures, selectedIds:selCulture
      })+pickerHtml({
        id:'csRegionLawPicker', field:'linkedLawIds', type:'법칙', label:'연동 법칙',
        note:'이 지역에 적용되는 법칙을 체크하세요. 법칙 설정의 연동 지역에도 함께 반영됩니다.',
        docs:laws, selectedIds:selLaw
      });
    }
    return '';
  }
  function injectSettingRelationSections(){
    const info=settingEditorDoc();
    if(!info) return false;
    const { card, doc, type }=info;
    const old=card.querySelector('#csRelSections');
    if(type!=='문화'&&type!=='법칙'&&type!=='지역'){ if(old) old.remove(); return false; }
    const holder=document.createElement('div');
    holder.id='csRelSections';
    holder.className='csRelSections';
    holder.setAttribute('data-cs-rel-sections','');
    holder.setAttribute('data-cs-rel-section-type',type);
    holder.innerHTML=relationSectionsHtml(doc,type).trim();
    const fresh=holder;
    if(old){ old.replaceWith(fresh); return true; }
    const sync=card.querySelector('#settingCharSyncSection');
    if(sync) sync.insertAdjacentElement('afterend',fresh);
    else{
      const groupRow=card.querySelector('#sgroup')?.closest('.row');
      if(groupRow) groupRow.insertAdjacentElement('afterend',fresh);
      else{
        const right=[...card.querySelectorAll('.right')].pop();
        if(right) right.insertAdjacentElement('beforebegin',fresh);
        else (card.querySelector('.stack')||card).appendChild(fresh);
      }
    }
    return true;
  }
  const prevNewSettingV300=newSetting;
  newSetting=async function(x){
    const result=await prevNewSettingV300.apply(this,arguments);
    try{
      if(creative()){
        injectSettingRelationSections();
        const card=document.getElementById('modalCard');
        const stype=card&&card.querySelector('#stype');
        if(stype&&!stype.dataset.csRelV300Bound){
          stype.dataset.csRelV300Bound='1';
          stype.addEventListener('change',()=>{ try{ injectSettingRelationSections(); }catch(_){ } });
        }
      }
    }catch(_){ }
    return result;
  };

  function applyRelationSync(doc, captured){
    const pid=pidOf(doc);
    let changed=false;
    if(doc.type==='문화'||doc.type==='법칙'){
      const regions=settingsOfType('지역',pid);
      const valid=new Set(regions.map(r=>r.id));
      const want=(captured.regions||[]).filter(id=>valid.has(id));
      if(JSON.stringify(idsOf(doc,'linkedRegionIds'))!==JSON.stringify(want)){ doc.linkedRegionIds=want; changed=true; } else doc.linkedRegionIds=want;
      const field=doc.type==='문화'?'linkedCultureIds':'linkedLawIds';
      for(const r of regions){
        const arr=idsOf(r,field);
        const should=want.includes(r.id);
        if(should&&!arr.includes(doc.id)){ r[field]=arr.concat([doc.id]); r.updated=Date.now(); changed=true; }
        else if(!should&&arr.includes(doc.id)){ r[field]=arr.filter(v=>v!==doc.id); r.updated=Date.now(); changed=true; }
        else if(should&&!Array.isArray(r[field])) r[field]=arr;
      }
    }else if(doc.type==='지역'){
      const cultures=settingsOfType('문화',pid), laws=settingsOfType('법칙',pid);
      const cValid=new Set(cultures.map(c=>c.id)), lValid=new Set(laws.map(l=>l.id));
      const wantC=(captured.cultures||[]).filter(id=>cValid.has(id));
      const wantL=(captured.laws||[]).filter(id=>lValid.has(id));
      if(JSON.stringify(idsOf(doc,'linkedCultureIds'))!==JSON.stringify(wantC)){ doc.linkedCultureIds=wantC; changed=true; } else doc.linkedCultureIds=wantC;
      if(JSON.stringify(idsOf(doc,'linkedLawIds'))!==JSON.stringify(wantL)){ doc.linkedLawIds=wantL; changed=true; } else doc.linkedLawIds=wantL;
      for(const c of cultures){
        const arr=idsOf(c,'linkedRegionIds');
        const should=wantC.includes(c.id);
        if(should&&!arr.includes(doc.id)){ c.linkedRegionIds=arr.concat([doc.id]); c.updated=Date.now(); changed=true; }
        else if(!should&&arr.includes(doc.id)){ c.linkedRegionIds=arr.filter(v=>v!==doc.id); c.updated=Date.now(); changed=true; }
        else if(should&&!Array.isArray(c.linkedRegionIds)) c.linkedRegionIds=arr;
      }
      for(const l of laws){
        const arr=idsOf(l,'linkedRegionIds');
        const should=wantL.includes(l.id);
        if(should&&!arr.includes(doc.id)){ l.linkedRegionIds=arr.concat([doc.id]); l.updated=Date.now(); changed=true; }
        else if(!should&&arr.includes(doc.id)){ l.linkedRegionIds=arr.filter(v=>v!==doc.id); l.updated=Date.now(); changed=true; }
        else if(should&&!Array.isArray(l.linkedRegionIds)) l.linkedRegionIds=arr;
      }
    }else return false;
    if(changed){
      try{ doc.updated=Date.now(); }catch(_){ }
      try{ persist(); }catch(_){ }
      try{ renderSettings(); }catch(_){ }
      try{ renderCharacters(); }catch(_){ }
    }
    return changed;
  }
  const prevSaveSettingV300=saveSetting;
  saveSetting=function(id){
    let captured=null;
    try{
      const info=settingEditorDoc();
      const card=info&&info.card;
      const section=card&&card.querySelector('#csRelSections');
      if(card&&section){
        const sets={regions:[],cultures:[],laws:[]};
        section.querySelectorAll('input[data-cs-rel-check]:checked').forEach(cb=>{
          const picker=cb.closest('[data-cs-rel-picker]');
          const field=picker?picker.getAttribute('data-cs-rel-picker'):'';
          if(field==='linkedRegionIds') sets.regions.push(cb.value);
          else if(field==='linkedCultureIds') sets.cultures.push(cb.value);
          else if(field==='linkedLawIds') sets.laws.push(cb.value);
        });
        captured={ sets, title:trim(card.querySelector('#stitle')?.value) };
      }
    }catch(_){ }
    const result=prevSaveSettingV300.apply(this,arguments);
    try{
      if(captured){
        const doc=getDoc(KIND,id);
        if(doc&&trim(doc.title)===captured.title){
          if(doc.type==='문화'||doc.type==='법칙') applyRelationSync(doc,captured.sets);
          else if(doc.type==='지역') applyRelationSync(doc,captured.sets);
        }
      }
    }catch(_){ }
    return result;
  };

  /* ================================================================== *
   *  설정 상세: 연동 지역 / 연동 문화 · 연동 법칙 섹션
   * ================================================================== */
  function isSettingDetailCard(card,id){
    if(!card) return false;
    const modal=document.getElementById('modal');
    if(modal&&modal.classList.contains('hidden')) return false;
    const doc=getDoc(KIND,id); if(!doc) return false;
    const title=card.querySelector('.detailTitle');
    if(title&&trim(title.textContent)!==trim(titleOf(KIND,doc))) return false;
    const footBtn=[...card.querySelectorAll('.detailFooter button')].some(b=>String(b.getAttribute('onclick')||'').includes("'settings','"+String(id)+"'"));
    return footBtn;
  }
  function relSectionHtml(doc, section){
    const sid=escAttr(doc.id);
    const rows=section.items.map(d=>`<div class="csRelDetailRow" data-cs-rel-target="${escAttr(d.id)}">`
      +`<span class="csRelDetailName">${esc(docTitle(d))}</span>`
      +`<button type="button" class="csRelOpenBtn" data-cs-rel-open="${escAttr(d.id)}" onclick="openSettingFromSettingRelation('${escAttr(d.id)}','${sid}')">열기</button>`
      +`</div>`).join('');
    return `<div class="detailSection csSettingRelSection" data-cs-setting-rel="${escAttr(section.key)}" data-cs-rel-of="${sid}">`
      +`<div class="csRelSectionHead"><div class="detailLabel">${esc(section.label)}</div><span class="csRelSectionCount">${section.items.length}개</span></div>`
      +`<div class="csRelDetailList">${rows}</div></div>`;
  }
  function injectSettingRelationSectionsDetail(id){
    const card=document.getElementById('modalCard');
    if(!card||!isSettingDetailCard(card,id)) return false;
    card.querySelectorAll('[data-cs-setting-rel]').forEach(el=>el.remove());
    const doc=getDoc(KIND,id); if(!doc) return false;
    const sections=settingRelationSections(doc);
    if(!sections.length) return true;
    const holder=document.createElement('div');
    holder.innerHTML=sections.map(s=>relSectionHtml(doc,s)).join('');
    const nodes=[...holder.children];
    // 연동 캐릭터(303) 섹션 앞, 없으면 코멘트 앞, 없으면 푸터 앞
    const linkedChars=card.querySelector('[data-setting-linked-chars]');
    const comment=card.querySelector('.fix28CommentSection');
    const foot=card.querySelector('.detailFooter');
    if(linkedChars) nodes.forEach(n=>linkedChars.insertAdjacentElement('beforebegin',n));
    else if(comment) nodes.forEach(n=>comment.insertAdjacentElement('beforebegin',n));
    else if(foot) nodes.forEach(n=>foot.insertAdjacentElement('beforebegin',n));
    else{ const stack=card.querySelector('.stack')||card; nodes.forEach(n=>stack.appendChild(n)); }
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
    return true;
  }

  /* ================================================================== *
   *  상세 ↔ 상세 이동 (열기 · 돌아가기 복귀)
   * ================================================================== */
  let relReturn=null; // { sourceKind, sourceId, targetKind, targetId, scroll }
  let pendingScroll=null; // { kind, id, y }

  function injectReturnButton(){
    if(!relReturn) return;
    const card=document.getElementById('modalCard'); if(!card) return;
    const modal=document.getElementById('modal');
    if(modal&&modal.classList.contains('hidden')) return;
    if(relReturn.targetKind==='settings'){
      if(!isSettingDetailCard(card,relReturn.targetId)) return;
    }else if(relReturn.targetKind==='characters'){
      const tabs=card.querySelector('[data-character-profile-tabs]');
      if(!tabs||String(tabs.dataset.characterId)!==String(relReturn.targetId)&&!card.querySelector('.detailTitle')) return;
      const t=card.querySelector('.detailTitle');
      const c=getDoc('characters',relReturn.targetId);
      if(!c||!t||trim(t.textContent)!==trim(c.name||'이름 없음')) return;
    }
    const foot=card.querySelector('.detailFooter'); if(!foot) return;
    foot.querySelectorAll('.csRelReturnBtn').forEach(b=>b.remove());
    const source=relReturn.sourceKind==='settings'?getDoc(KIND,relReturn.sourceId):getDoc('characters',relReturn.sourceId);
    const label='← '+withDirParticle(relReturn.sourceKind==='settings'?docTitle(source):(trim(source&&source.name)||'캐릭터'))+' 돌아가기';
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='csRelReturnBtn';
    btn.setAttribute('data-cs-rel-return','1');
    btn.textContent=label;
    btn.onclick=function(){ window.csRelReturnFromDetail(); };
    foot.appendChild(btn);
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
  }
  function scheduleInject(id,kind){
    const run=()=>{ try{ injectReturnButton(); }catch(_){ } };
    run();
    [40,140,360,700].forEach(ms=>setTimeout(run,ms));
  }
  function scheduleScrollRestore(){
    if(!pendingScroll) return;
    const target=pendingScroll;
    const apply=()=>{
      const card=document.getElementById('modalCard'); if(!card) return;
      const modal=document.getElementById('modal'); if(modal&&modal.classList.contains('hidden')) return;
      if(relReturn&&relReturn.targetKind===target.kind&&String(relReturn.targetId)!==String(target.id)) return;
      card.scrollTop=target.y;
    };
    [0,60,180,380].forEach(ms=>setTimeout(apply,ms));
  }
  window.openSettingFromSettingRelation=function(targetId, sourceId){
    const target=getDoc(KIND,targetId);
    if(!target){ alert('연결된 설정 문서를 찾을 수 없습니다.'); return; }
    const card=document.getElementById('modalCard');
    const scroll=card?(Number(card.scrollTop)||0):0;
    relReturn={ sourceKind:'settings', sourceId:String(sourceId||''), targetKind:'settings', targetId:String(targetId), scroll };
    pendingScroll=null;
    try{ return window.viewDoc(KIND,targetId); }catch(_){ }
  };
  window.openSettingFromCharacter=function(charId, settingId){
    const target=getDoc(KIND,settingId);
    if(!target){ alert('연결된 설정 문서를 찾을 수 없습니다.'); return; }
    const card=document.getElementById('modalCard');
    const scroll=card?(Number(card.scrollTop)||0):0;
    relReturn={ sourceKind:'characters', sourceId:String(charId||''), targetKind:'settings', targetId:String(settingId), scroll };
    pendingScroll=null;
    try{ return window.viewDoc(KIND,settingId); }catch(_){ }
  };
  window.csRelReturnFromDetail=function(){
    const ctx=relReturn; relReturn=null;
    if(!ctx) return;
    const y=Number(ctx.scroll)||0;
    pendingScroll=y>0?{ kind:ctx.sourceKind, id:ctx.sourceId, y }:null;
    try{ window.viewDoc(ctx.sourceKind,ctx.sourceId); }catch(_){ }
    if(pendingScroll) scheduleScrollRestore();
  };

  /* ================================================================== *
   *  캐릭터 상세: 직업 · 특수 섹션 (스킬과 별도 칸)
   * ================================================================== */
  function characterJobDocs(character){
    if(!character) return [];
    const pid=pidOf(character);
    return idsOf(character,'jobIds').map(id=>getDoc(KIND,id)).filter(d=>d&&d.type==='직업'&&(d.project||'')===pid);
  }
  function characterSpecialDocs(character){
    if(!character) return [];
    const pid=pidOf(character);
    return idsOf(character,'specialIds').map(id=>getDoc(KIND,id)).filter(d=>d&&d.type==='특수'&&(d.project||'')===pid);
  }
  function charRelRowsHtml(character, docs, kindLabel){
    return docs.map(doc=>{
      const snip=snippetOf(doc);
      return `<button type="button" class="characterSkillRow csCharRelRow" data-cs-char-rel="${kindLabel}" data-setting-id="${escAttr(doc.id)}" onclick="openSettingFromCharacter('${escAttr(character.id)}','${escAttr(doc.id)}')">`
        +`<span class="characterSkillBadge">${esc(kindLabel)}</span>`
        +`<span class="characterSkillName">${esc(docTitle(doc))}</span>`
        +`<span class="characterSkillMeta">${esc(snip||'—')}</span></button>`;
    }).join('');
  }
  function characterJobSectionsHtml(character){
    if(!character) return '';
    const cid=escAttr(character.id);
    const jobs=characterJobDocs(character), specials=characterSpecialDocs(character);
    return `<div class="detailSection csCharRelSection csCharJobSection" data-character-job-section="${cid}">`
      +`<div class="characterSkillHead"><div class="detailLabel">직업</div><span class="csCharRelCount">${jobs.length}개</span></div>`
      +`<div class="csCharRelList">${charRelRowsHtml(character,jobs,'직업')||'<div class="characterSkillEmpty">연결된 직업이 없습니다.</div>'}</div>`
      +`</div>`
      +`<div class="detailSection csCharRelSection csCharSpecialSection" data-character-special-section="${cid}">`
      +`<div class="characterSkillHead"><div class="detailLabel">특수</div><span class="csCharRelCount">${specials.length}개</span></div>`
      +`<div class="csCharRelList">${charRelRowsHtml(character,specials,'특수')||'<div class="characterSkillEmpty">연결된 특수가 없습니다.</div>'}</div>`
      +`</div>`;
  }
  function injectCharacterJobSections(charId){
    const card=document.getElementById('modalCard'); if(!card) return false;
    if(!card.querySelector('[data-character-profile-tabs]')&&!card.querySelector('.detailTitle')) return false;
    const character=getDoc('characters',charId); if(!character) return false;
    const title=card.querySelector('.detailTitle');
    if(!title||trim(title.textContent)!==trim(character.name||'이름 없음')) return false;
    card.querySelectorAll('[data-character-job-section],[data-character-special-section]').forEach(el=>el.remove());
    const holder=document.createElement('div');
    holder.innerHTML=characterJobSectionsHtml(character).trim();
    const nodes=[...holder.children];
    const anchor=card.querySelector('[data-character-skill-section]')||card.querySelector('[data-character-stat-section]');
    const basic=[...card.querySelectorAll('.detailSection')].find(el=>el.querySelector('.detailLabel')?.textContent.trim()==='기본 정보');
    const target=anchor||basic;
    if(target) nodes.forEach(n=>target.insertAdjacentElement('afterend',n));
    else{ const pane=card.querySelector('[data-profile-pane="current"]')||card.querySelector('.stack')||card; nodes.forEach(n=>pane.appendChild(n)); }
    return true;
  }
  function scheduleCharacterJobSections(charId){
    const run=()=>{ try{ injectCharacterJobSections(charId); }catch(_){ } };
    run();
    [40,120,300,600].forEach(ms=>setTimeout(run,ms));
  }

  /* ================================================================== *
   *  캐릭터 편집 창: 직업 · 특수 복수 선택 피커
   * ================================================================== */
  function charEditorPickersHtml(character){
    const pid=pidOf(character);
    const jobs=settingsOfType('직업',pid), specials=settingsOfType('특수',pid);
    return pickerHtml({
      id:'csCharJobPicker', field:'jobIds', type:'직업', label:'직업 (복수 선택)',
      note:'이 캐릭터의 직업을 여러 개 선택할 수 있습니다. 직업 설정의 연동 캐릭터에도 함께 반영됩니다.',
      docs:jobs, selectedIds:idsOf(character,'jobIds')
    })+pickerHtml({
      id:'csCharSpecialPicker', field:'specialIds', type:'특수', label:'특수 (가호 · 패시브 · 버프)',
      note:'가호·패시브·버프 같은 특수 능력을 선택합니다. 스킬(공통·개별 스킬)과는 별도로 저장됩니다.',
      docs:specials, selectedIds:idsOf(character,'specialIds')
    });
  }
  function injectCharacterEditorPickers(obj){
    if(!creative()) return false;
    const card=document.getElementById('modalCard'); if(!card||!card.querySelector('#cname')) return false;
    const character=obj&&typeof obj==='object'?obj:{};
    const old=card.querySelector('#csCharEditorPickers');
    if(old) old.remove();
    const holder=document.createElement('div');
    holder.id='csCharEditorPickers';
    holder.className='csRelSections csCharEditorPickers';
    holder.setAttribute('data-cs-char-editor-pickers','');
    holder.innerHTML=charEditorPickersHtml(character).trim();
    const classification=card.querySelector('#cclassification');
    const anchor=classification?(classification.closest('.stack')||classification):card.querySelector('#crace')?.closest('.row');
    if(anchor) anchor.insertAdjacentElement('afterend',holder);
    else{
      const link=[...card.querySelectorAll('.linkedBox')].find(b=>b.querySelector('input[name="linkedDoc"]'));
      if(link) link.insertAdjacentElement('beforebegin',holder);
      else{ const right=[...card.querySelectorAll('.right')].pop(); if(right) right.insertAdjacentElement('beforebegin',holder); else (card.querySelector('.stack')||card).appendChild(holder); }
    }
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
    return true;
  }
  const prevNewCharacterV300=newCharacter;
  newCharacter=async function(x){
    const result=await prevNewCharacterV300.apply(this,arguments);
    try{
      const obj=x==null?{}:(typeof x==='string'?decodeObj(x):x);
      injectCharacterEditorPickers(obj);
    }catch(_){ }
    return result;
  };
  function applyCharacterJobSpecial(id, captured){
    const c=getDoc('characters',id); if(!c) return false;
    const pid=pidOf(c);
    const jobValid=new Set(settingsOfType('직업',pid).map(d=>d.id));
    const spValid=new Set(settingsOfType('특수',pid).map(d=>d.id));
    const jobs=(captured.jobs||[]).filter(id=>jobValid.has(id));
    const specials=(captured.specials||[]).filter(id=>spValid.has(id));
    let changed=false;
    if(JSON.stringify(idsOf(c,'jobIds'))!==JSON.stringify(jobs)){ c.jobIds=jobs; changed=true; } else c.jobIds=jobs;
    if(JSON.stringify(idsOf(c,'specialIds'))!==JSON.stringify(specials)){ c.specialIds=specials; changed=true; } else c.specialIds=specials;
    if(changed){
      try{ c.updated=Date.now(); }catch(_){ }
      try{ persist(); }catch(_){ }
      try{ renderCharacters(); }catch(_){ }
    }
    return changed;
  }
  const prevSaveCharacterV300=saveCharacter;
  saveCharacter=function(id){
    let captured=null;
    try{
      const card=document.getElementById('modalCard');
      const holder=card&&card.querySelector('#csCharEditorPickers');
      if(holder){
        const jobs=[...holder.querySelectorAll('#csCharJobPicker input[data-cs-rel-check]:checked')].map(cb=>cb.value);
        const specials=[...holder.querySelectorAll('#csCharSpecialPicker input[data-cs-rel-check]:checked')].map(cb=>cb.value);
        captured={jobs,specials};
      }
    }catch(_){ }
    const result=prevSaveCharacterV300.apply(this,arguments);
    if(captured){
      try{ applyCharacterJobSpecial(id,captured); }catch(_){ }
      try{ Promise.resolve(result).then(()=>{ try{ applyCharacterJobSpecial(id,captured); }catch(_){ } }); }catch(_){ }
    }
    return result;
  };

  /* ================================================================== *
   *  viewDoc 래핑: 설정 탭 연동 · 상세 섹션 · 복귀 버튼
   * ================================================================== */
  const prevViewDocV300=window.viewDoc;
  window.viewDoc=async function(kind,id){
    const result=await prevViewDocV300.apply(this,arguments);
    try{
      if(kind==='settings'){
        const doc=getDoc(KIND,id);
        if(doc){
          try{ if(window.csSettingsV300) window.csSettingsV300.focusTabForType(doc.type); }catch(_){ }
          try{ if(document.getElementById('settingsList')) renderSettings(); }catch(_){ }
        }
        const run=()=>{ try{ injectSettingRelationSectionsDetail(id); }catch(_){ } };
        run();
        [40,130,320,640].forEach(ms=>setTimeout(run,ms));
        scheduleInject(id,'settings');
      }else if(kind==='characters'){
        scheduleCharacterJobSections(id);
        scheduleInject(id,'characters');
      }else{
        relReturn=null;
      }
    }catch(_){ }
    return result;
  };
  const prevCloseModalV300=window.closeModal;
  if(typeof prevCloseModalV300==='function'){
    window.closeModal=function(){
      relReturn=null; pendingScroll=null;
      return prevCloseModalV300.apply(this,arguments);
    };
  }

  /* ================================================================== *
   *  PDF · TXT 내보내기
   * ================================================================== */
  function settingPdfMetaRows(doc){
    if(!doc) return '';
    let rows=`<tr class="pdfSettingCategoryRow" data-pdf-setting-category="${escAttr(tabOfType(doc.type))}"><th>설정 분류</th><td>${esc(categoryLabelOfType(doc.type))}</td></tr>`;
    if(doc.type==='문화'||doc.type==='법칙'){
      const regions=linkedRegionsOf(doc);
      if(regions.length) rows+=`<tr class="pdfSettingRelRow"><th>연동 지역</th><td>${esc(regions.map(docTitle).join(', '))}</td></tr>`;
    }else if(doc.type==='지역'){
      const cultures=linkedCulturesOfRegion(doc);
      if(cultures.length) rows+=`<tr class="pdfSettingRelRow"><th>연동 문화</th><td>${esc(cultures.map(docTitle).join(', '))}</td></tr>`;
      const laws=linkedLawsOfRegion(doc);
      if(laws.length) rows+=`<tr class="pdfSettingRelRow"><th>연동 법칙</th><td>${esc(laws.map(docTitle).join(', '))}</td></tr>`;
    }
    return rows;
  }
  const prevPdfMetaTableHtmlV300=pdfMetaTableHtml;
  pdfMetaTableHtml=function(kind,x){
    let html=prevPdfMetaTableHtmlV300.apply(this,arguments);
    try{
      if(kind==='settings'&&x&&html&&html.includes('</tbody>')){
        const rows=settingPdfMetaRows(x);
        if(rows) html=html.replace('</tbody>',rows+'</tbody>');
      }
    }catch(_){ }
    return html;
  };
  function settingRelPdfBlockHtml(doc){
    if(!doc) return '';
    const sections=settingRelationSections(doc);
    if(!sections.length) return '';
    return `<section class="csSettingRelPdfBlock" data-pdf-setting-rel="${escAttr(doc.id||'')}">`
      +sections.map(sec=>{
        const rows=sec.items.map(d=>`<tr data-pdf-rel-target="${escAttr(d.id)}"><th>${esc(docTitle(d))}</th><td>${esc(sec.label)}</td></tr>`).join('');
        return `<div class="csSettingRelPdfGroup" data-pdf-rel-group="${escAttr(sec.key)}"><h4>${esc(sec.label)}<span class="csSettingRelPdfCount">${sec.items.length}개</span></h4>`
          +`<table class="metaTable csSettingRelPdfTable"><tbody>${rows}</tbody></table></div>`;
      }).join('')+'</section>';
  }
  function insertBeforeCommentOrEnd(html,block,entryMode){
    if(!block) return html;
    const ci=html.indexOf('<section class="fix28PdfComments"');
    if(ci>=0){
      if(entryMode){ const closeIdx=html.lastIndexOf('</div>',ci); if(closeIdx>=0) return html.slice(0,closeIdx)+block+html.slice(closeIdx); return html.slice(0,ci)+block+html.slice(ci); }
      return html.slice(0,ci)+block+html.slice(ci);
    }
    if(entryMode){ const j=html.lastIndexOf('</div>'); return j>=0?html.slice(0,j)+block+html.slice(j):html+block; }
    const end=html.lastIndexOf('</article>'); return end>=0?html.slice(0,end)+block+html.slice(end):html+block;
  }
  function pdfJobBlockHtml(character){
    if(!character) return '';
    const jobs=characterJobDocs(character), specials=characterSpecialDocs(character);
    if(!jobs.length&&!specials.length) return '';
    const group=(label,key,docs)=>{
      if(!docs.length) return '';
      const rows=docs.map(d=>`<tr data-pdf-char-rel-target="${escAttr(d.id)}"><th><span class="pdfSkillName">${esc(docTitle(d))}</span></th><td>${esc(snippetOf(d)||'설명 없음')}</td></tr>`).join('');
      return `<div class="pdfCharRelGroup" data-pdf-char-rel-group="${key}"><div class="pdfSkillGroupTitle">${label}</div><table class="metaTable pdfCharRelTable"><tbody>${rows}</tbody></table></div>`;
    };
    return `<section class="pdfCharacterJobBlock" data-pdf-character-jobs="1"><h4>직업 · 특수</h4>${group('직업','job',jobs)}${group('특수','special',specials)}</section>`;
  }
  function insertCharBlock(html,block,marker){
    if(!block) return html;
    const i=html.indexOf(marker);
    if(i>=0) return html.slice(0,i)+block+html.slice(i);
    return html+block;
  }
  // 프로젝트 PDF: 설정 섹션 안에서 세계관 설정/기본 설정 경계에 구분선을 넣는다.
  let pdfSettingTabCtx=null;
  const prevProjectPdfHtmlV300=projectPdfHtml;
  projectPdfHtml=async function(pid){
    const prevCtx=pdfSettingTabCtx;
    pdfSettingTabCtx={pid,last:null};
    try{ return await prevProjectPdfHtmlV300.apply(this,arguments); }
    finally{ pdfSettingTabCtx=prevCtx; }
  };
  const prevProjectEntryHtmlV300=projectEntryHtml;
  projectEntryHtml=async function(kind,x){
    let html=await prevProjectEntryHtmlV300.apply(this,arguments);
    try{
      if(kind==='settings'&&x){
        html=insertBeforeCommentOrEnd(html,settingRelPdfBlockHtml(x),true);
        if(pdfSettingTabCtx&&pdfSettingTabCtx.pid===(x.project||currentProjectId)){
          const label=tabLabelOfType(x.type);
          if(pdfSettingTabCtx.last!==label){
            pdfSettingTabCtx.last=label;
            html=`<div class="settingsPdfTabDivider" data-pdf-setting-tab="${escAttr(tabOfType(x.type))}"><span>${esc(label)}</span></div>`+html;
          }
        }
      }else if(kind==='characters'&&x){
        html=insertCharBlock(html,pdfJobBlockHtml(x),'<section class="entryBody">');
      }
    }catch(_){ }
    return html;
  };
  const prevPdfDocumentHtmlV300=pdfDocumentHtml;
  pdfDocumentHtml=async function(kind,x){
    let html=await prevPdfDocumentHtmlV300.apply(this,arguments);
    try{
      if(kind==='settings'&&x) html=insertBeforeCommentOrEnd(html,settingRelPdfBlockHtml(x),false);
      else if(kind==='characters'&&x) html=insertCharBlock(html,pdfJobBlockHtml(x),'<section class="pdfBody">');
    }catch(_){ }
    return html;
  };
  const prevItemTextV300=itemText;
  itemText=function(kind,x){
    let out=prevItemTextV300.apply(this,arguments);
    try{
      if(kind==='settings'&&x&&typeof out==='string'){
        const catLine=`분류: ${x.type}`;
        if(out.includes(catLine)) out=out.replace(catLine,`${catLine} · ${tabLabelOfType(x.type)}`);
        const extra=[];
        if(x.type==='문화'||x.type==='법칙'){
          const regions=linkedRegionsOf(x);
          if(regions.length) extra.push(`연동 지역: ${regions.map(docTitle).join(', ')}`);
        }else if(x.type==='지역'){
          const cultures=linkedCulturesOfRegion(x);
          if(cultures.length) extra.push(`연동 문화: ${cultures.map(docTitle).join(', ')}`);
          const laws=linkedLawsOfRegion(x);
          if(laws.length) extra.push(`연동 법칙: ${laws.map(docTitle).join(', ')}`);
        }
        if(extra.length) out+=`\n${extra.join('\n')}`;
      }else if(kind==='characters'&&x&&typeof out==='string'){
        const jobs=characterJobDocs(x), specials=characterSpecialDocs(x);
        const lines=[];
        if(jobs.length) lines.push(`직업: ${jobs.map(docTitle).join(', ')}`);
        if(specials.length) lines.push(`특수: ${specials.map(docTitle).join(', ')}`);
        if(lines.length) out+=`\n\n${lines.join('\n')}`;
      }
    }catch(_){ }
    return out;
  };
  const prevPdfPrintCssV300=pdfPrintCss;
  pdfPrintCss=function(){
    let base='';
    try{ base=prevPdfPrintCssV300.apply(this,arguments)||''; }catch(_){ base=''; }
    return base+`
.csSettingRelPdfBlock{margin-top:14px;break-inside:avoid!important;page-break-inside:avoid!important}
.csSettingRelPdfGroup+.csSettingRelPdfGroup{margin-top:10px}
.csSettingRelPdfBlock h4{display:flex;align-items:baseline;gap:8px;font-size:10.4pt;margin:0 0 7px;padding-bottom:5px;border-bottom:1px solid #d8d6dc;font-weight:820;color:#202027}
.csSettingRelPdfCount{font-size:8.4pt;font-weight:680;color:#777582}
.csSettingRelPdfTable{margin:0!important;width:100%!important;font-size:9.2pt;table-layout:fixed!important;break-inside:avoid!important;page-break-inside:avoid!important}
.csSettingRelPdfTable th{width:34%!important;background:#f3f2f5;text-align:left;font-weight:780;color:#202027;overflow-wrap:anywhere;vertical-align:top}
.csSettingRelPdfTable td{width:66%!important;padding:5px 7px;vertical-align:top;background:#fff;color:#3f3d48;overflow-wrap:anywhere}
.pdfCharacterJobBlock{margin-top:14px;break-inside:avoid!important;page-break-inside:avoid!important}
.pdfCharacterJobBlock h4{font-size:10.4pt;margin:0 0 8px}
.pdfCharRelGroup{margin-top:8px;break-inside:avoid!important;page-break-inside:avoid!important}
.pdfCharRelTable{margin:0!important;width:100%!important;font-size:9.2pt;table-layout:fixed!important;break-inside:avoid!important;page-break-inside:avoid!important}
.pdfCharRelTable th{width:32%!important;background:#f3f2f5;text-align:left;font-weight:780;color:#202027;overflow-wrap:anywhere;vertical-align:top}
.pdfCharRelTable td{width:68%!important;padding:5px 7px;vertical-align:top;background:#fff;overflow-wrap:anywhere}
.settingsPdfTabDivider{margin:18px 0 8px;padding:7px 10px;border-left:4px solid #55535e;background:#f3f2f5;font-size:10.8pt;font-weight:820;page-break-after:avoid}
.settingsPdfTabDivider:first-child{margin-top:0}
`;
  };

  window.csSettingsV300Extra={
    ALL_TYPES,WORLD_TYPES,BASIC_TYPES,
    linkedRegionsOf,linkedCulturesOfRegion,linkedLawsOfRegion,settingRelationSections,
    characterJobDocs,characterSpecialDocs,characterJobSectionsHtml,characterJobSectionsInDetail:injectCharacterJobSections,
    pickerHtml,injectSettingRelationSections,injectSettingRelationSectionsDetail,applyRelationSync,
    injectCharacterEditorPickers,applyCharacterJobSpecial,
    settingPdfMetaRows,settingRelPdfBlockHtml,pdfJobBlockHtml,
    openSettingFromSettingRelation,openSettingFromCharacter,
    getRelReturn:()=>relReturn
  };
})();
