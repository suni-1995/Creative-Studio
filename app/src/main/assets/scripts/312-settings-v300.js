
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

  const WORLD_TYPES=['세계관','지역','종족','분류','문화','법칙','계급']; // v3.3.0: 계급 추가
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
   *  v3.0.1: 신규 설정 4종 전용 필드
   *   문화.era · 법칙.lawArticles[{title,detail}] · 직업.baseStats{items[]} · 특수.specialGrades[{grade,label,detail}]
   * ================================================================== */
  const BASE_STAT_COUNT=6, BASE_STAT_CAP=99999;
  function statNum(raw){
    const txt=String(raw==null?'':raw).replace(/,/g,'').trim();
    let n=Number(txt);
    if(!txt||!Number.isFinite(n)||n<0) n=0;
    n=Math.round(n);
    return n>BASE_STAT_CAP?BASE_STAT_CAP:n;
  }
  function normalizeLawArticles(raw){
    if(!Array.isArray(raw)) return [];
    const out=[];
    for(const a of raw){
      if(!a||typeof a!=='object') continue;
      const title=trim(a.title).slice(0,120);
      const detail=String(a.detail==null?'':a.detail);
      if(!title&&!detail.trim()) continue;
      out.push({title,detail});
    }
    return out;
  }
  function normalizeSpecialGrades(raw){
    if(!Array.isArray(raw)) return [];
    const out=[];
    for(const g of raw){
      if(!g||typeof g!=='object') continue;
      const grade=trim(g.grade).slice(0,60);
      const label=trim(g.label).slice(0,120);
      const detail=String(g.detail==null?'':g.detail);
      if(!grade&&!label&&!detail.trim()) continue;
      out.push({grade,label,detail});
    }
    return out;
  }
  function normalizeBaseStats(raw){
    if(!raw) return null;
    const rawItems=Array.isArray(raw)?raw:(Array.isArray(raw.items)?raw.items:null);
    if(!rawItems||!rawItems.length) return null;
    let items=null;
    try{ const g=window.csCharacterStatGraph; if(g&&typeof g.normalizeStatItems==='function') items=g.normalizeStatItems({items:rawItems}); }catch(_){ }
    if(!items||!items.length){
      items=[];
      for(let i=0;i<BASE_STAT_COUNT;i++){
        const it=rawItems[i]&&typeof rawItems[i]==='object'?rawItems[i]:{};
        items.push({name:trim(it.name).slice(0,24)||('능력치 '+(i+1)),value:statNum(it.value)});
      }
    }
    if(!items||!items.length) return null;
    return {items:items.map(it=>({name:trim(it.name).slice(0,24)||'능력치',value:statNum(it.value)}))};
  }
  function settingEraOf(doc){ return doc&&doc.type==='문화'?trim(doc.era).slice(0,80):''; }
  function lawArticlesOf(doc){ return doc&&doc.type==='법칙'?normalizeLawArticles(doc.lawArticles):[]; }
  function specialGradesOf(doc){ return doc&&doc.type==='특수'?normalizeSpecialGrades(doc.specialGrades):[]; }
  function baseStatsOf(doc){ return doc&&doc.type==='직업'?normalizeBaseStats(doc.baseStats):null; }
  /* v3.0.2: 특수 ↔ 캐릭터 등급 선택 매핑 — character.specialGradeMap[특수 설정 id] = 등급 문자열 */
  function specialGradeMapOf(character){
    const raw=character&&character.specialGradeMap;
    if(!raw||typeof raw!=='object'||Array.isArray(raw)) return {};
    const out={};
    for(const k of Object.keys(raw)){
      const key=trim(k), val=trim(raw[k]);
      if(key&&val) out[key]=val;
    }
    return out;
  }
  function specialGradeOfCharacter(character, specialId){
    return specialGradeMapOf(character)[trim(specialId)]||'';
  }
  function specialGradeValueOf(g){ return trim(g&&g.grade)||trim(g&&g.label); }
  /* v3.1.7: 등급명이 같은 항목(예: '진리안'이 여러 개)도 하나만 선택·저장되도록 고유 등급 키를 만든다.
     · 등급명이 목록 안에서 유일하면 기존과 같은 값(등급명)을 그대로 사용한다(기존 저장 데이터 호환).
     · 같은 등급명이 2개 이상이면 '등급명 · 요약' (같은 요약까지 겹치면 ' #2')을 붙여 고유 키로 구별한다. */
  function specialGradeEntries(doc){
    const list=specialGradesOf(doc).filter(g=>specialGradeValueOf(g));
    const counts={};
    list.forEach(g=>{ const v=specialGradeValueOf(g); counts[v]=(counts[v]||0)+1; });
    const used={};
    return list.map(g=>{
      const value=specialGradeValueOf(g), grade=trim(g.grade), label=trim(g.label);
      let key=value;
      if(counts[value]>1){
        key=label?`${value} · ${label}`:value;
        used[key]=(used[key]||0)+1;
        if(used[key]>1) key=`${key} #${used[key]}`;
      }
      return {key,value,grade,label};
    });
  }
  function resolveSpecialGradeKey(list,current){
    const cur=trim(current);
    if(!cur||!list||!list.length) return '';
    const byKey=list.find(e=>e.key===cur); if(byKey) return byKey.key;
    const byValue=list.find(e=>e.value===cur||e.grade===cur); if(byValue) return byValue.key;
    const byLabel=list.find(e=>e.label&&e.label===cur); if(byLabel) return byLabel.key;
    return '';
  }
  function specialGradeDisplayText(character, doc){
    const grade=specialGradeOfCharacter(character, doc&&doc.id);
    if(!grade) return '';
    const list=specialGradeEntries(doc);
    const key=resolveSpecialGradeKey(list,grade);
    const entry=key?list.find(g=>g.key===key):null;
    if(entry){
      const text=[entry.grade,entry.label].filter(Boolean).join(' · ');
      return text||grade;
    }
    return grade;
  }
  function specialGradeSelectHtml(doc, current){
    const list=specialGradeEntries(doc);
    if(!list.length) return '';
    const cur=trim(current);
    const picked=resolveSpecialGradeKey(list,cur);
    let opts=list.map(g=>{
      const sel=g.key===picked||g.key===cur;
      return `<option value="${escAttr(g.key)}" ${sel?'selected':''}>${esc(g.grade||g.label)}${g.label?` · ${esc(g.label)}`:''}</option>`;
    }).join('');
    if(cur&&!picked) opts+=`<option value="${escAttr(cur)}" selected>${esc(cur)}</option>`;
    return `<select class="csRelGradeSelect" data-cs-special-grade-select="${escAttr(doc.id)}" aria-label="${escAttr(docTitle(doc))} 등급 선택" onclick="event.preventDefault();event.stopPropagation()" onchange="event.stopPropagation()"><option value="">등급 미지정</option>${opts}</select>`;
  }
  function statTotalSafe(items){
    try{ const g=window.csCharacterStatGraph; if(g&&typeof g.statTotalOf==='function') return g.statTotalOf(items); }catch(_){ }
    return (items||[]).reduce((s,it)=>s+statNum(it&&it.value),0);
  }
  function statRankSafe(total){
    try{ const g=window.csCharacterStatGraph; if(g&&typeof g.statRankForTotal==='function') return g.statRankForTotal(total); }catch(_){ }
    const t=Number(total)||0;
    if(t>=600)return'S';if(t>=500)return'A';if(t>=400)return'B';if(t>=300)return'C';if(t>=200)return'D';if(t>=100)return'E';return'F';
  }
  function statRadarSafe(items){
    try{
      const g=window.csCharacterStatGraph;
      if(g&&typeof g.statRadarSvg==='function') return g.statRadarSvg(items);
    }catch(_){ }
    return '';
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
  function pickerRowHtml(doc, checked, badgeText, extraHtml){
    const extra=extraHtml?`<div class="csRelRowExtra${checked?'':' hidden'}" data-cs-rel-extra="${escAttr(doc.id)}">${extraHtml}</div>`:'';
    const inner=`<label class="csRelRow" data-cs-rel-row="${escAttr(doc.id)}">`
      +`<input type="checkbox" class="csRelCheck" data-cs-rel-check="${escAttr(doc.id)}" value="${escAttr(doc.id)}" ${checked?'checked':''} onchange="updateCsRelPickerCount(this)">`
      +`<span class="csRelRowMain"><span class="csRelRowName">${esc(docTitle(doc))}</span>`
      +(badgeText?`<span class="csRelRowBadge">${esc(badgeText)}</span>`:'')
      +`</span></label>`;
    if(!extra) return inner;
    return `<div class="csRelRowWrap" data-cs-rel-rowwrap="${escAttr(doc.id)}">${inner}${extra}</div>`;
  }
  function pickerHtml(opts){
    // opts: { id, field, type, label, note, docs, selectedIds, multiBadge }
    const docs=opts.docs||[];
    const selected=new Set(opts.selectedIds||[]);
    const selectedCount=docs.filter(d=>selected.has(d.id)).length;
    const groups=groupOfDocs(docs);
    const groupsHtml=groups.map(g=>{
      const rows=g.items.map(d=>pickerRowHtml(d,selected.has(d.id),opts.badgeOf?opts.badgeOf(d):'',opts.extraOf?opts.extraOf(d):'')).join('');
      const picked=g.items.filter(d=>selected.has(d.id)).length;
      return `<details class="csRelGroup" data-cs-rel-group="${escAttr(g.key)}" data-cs-rel-group-name="${escAttr(g.name)}">`
        +`<summary class="csRelGroupHead"><span class="csRelGroupName"><b>${esc(g.label)}</b></span>`
        +`<span class="csRelGroupMeta"><span class="csRelGroupPick${picked?' has-pick':''}" data-cs-rel-group-pick>${picked?picked+'개 선택':''}</span><span class="csRelGroupCount">${g.items.length}개</span></span></summary>`
        +`<div class="csRelGroupRows">${rows}</div></details>`;
    }).join('');
    const listHtml=docs.length
      ? '<div class="meta csRelEmpty hidden">검색 결과가 없습니다.</div>'+groupsHtml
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
  function refreshPickerExtras(picker){
    if(!picker) return;
    picker.querySelectorAll('.csRelRowWrap').forEach(wrap=>{
      const cb=wrap.querySelector('input[data-cs-rel-check]');
      const extra=wrap.querySelector('.csRelRowExtra');
      if(extra) extra.classList.toggle('hidden', !(cb&&cb.checked));
    });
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
    refreshPickerExtras(picker);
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
        const name=String(row.querySelector('.csRelRowName')?.textContent||row.textContent||'').toLowerCase();
        const show=!q||name.includes(q);
        row.classList.toggle('hidden',!show);
        const wrap=row.closest('.csRelRowWrap');
        const extra=wrap&&wrap.querySelector('.csRelRowExtra');
        if(extra) extra.classList.toggle('hidden', !show || !row.querySelector('input[data-cs-rel-check]')?.checked);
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
        try{ injectSettingTypeFields(); }catch(_){ }
        const card=document.getElementById('modalCard');
        const stype=card&&card.querySelector('#stype');
        if(stype&&!stype.dataset.csRelV300Bound){
          stype.dataset.csRelV300Bound='1';
          stype.addEventListener('change',()=>{ try{ injectSettingRelationSections(); }catch(_){ } try{ injectSettingTypeFields(); }catch(_){ } });
        }
      }
    }catch(_){ }
    return result;
  };

  /* ================================================================== *
   *  v3.0.1: 신규 4종 전용 필드 편집 창
   * ================================================================== */
  function subNumHtml(i){ return `<b class="csSubNum" data-cs-sub-num>${i+1}.</b>`; }
  function lawArticleRowHtml(a,i){
    return `<div class="csSubCard" data-cs-law-row="${i}">`
      +`<div class="csSubHead">${subNumHtml(i)}<button type="button" class="danger csSubDelBtn" onclick="csRemoveLawArticle(this)">삭제</button></div>`
      +`<input class="csLawTitle" maxlength="120" placeholder="법 / 조항명" value="${escAttr(a.title||'')}">`
      +`<textarea class="csLawDetail" placeholder="세부 설명">${esc(a.detail||'')}</textarea>`
      +`</div>`;
  }
  function specialGradeRowHtml(g,i){
    return `<div class="csSubCard" data-cs-grade-row="${i}">`
      +`<div class="csSubHead">${subNumHtml(i)}<button type="button" class="danger csSubDelBtn" onclick="csRemoveSpecialGrade(this)">삭제</button></div>`
      +`<input class="csGradeInput" maxlength="60" placeholder="등급 (예: 특상, 상위)" value="${escAttr(g.grade||'')}">`
      +`<input class="csGradeLabel" maxlength="120" placeholder="요약 / 능력 (예: 능력)" value="${escAttr(g.label||'')}">`
      +`<textarea class="csGradeDetail" placeholder="세부 설명 (예: AI와 같이 정확하다)">${esc(g.detail||'')}</textarea>`
      +`</div>`;
  }
  function baseStatRowHtml(it,i){
    const val=statNum(it&&it.value);
    const isMax=val>100;
    return `<div class="characterStatEditorRow csBaseStatRow" data-cs-stat-row="${i}">`
      +`<input type="text" class="characterStatNameInput csStatNameInput" maxlength="24" placeholder="능력치 ${i+1} 이름 (예: 힘, 마력)" value="${escAttr(it&&it.name?it.name:'')}" oninput="csUpdateBaseStatsPreview()" aria-label="기본 스탯 ${i+1} 이름">`
      +`<input type="number" class="characterStatValueInput csStatValueInput" inputmode="numeric" min="0" max="${BASE_STAT_CAP}" step="1" placeholder="100" value="${escAttr(String(val))}" oninput="csUpdateBaseStatsPreview()" aria-label="기본 스탯 ${i+1} 수치">`
      +`<span class="characterStatEditorBadge csStatBadge${isMax?' max':''}" aria-hidden="true">${isMax?'MAX':''}</span>`
      +`</div>`;
  }
  function baseStatsPreviewHtml(stats){
    if(!stats||!stats.items||!stats.items.length) return '<span class="meta">이름을 입력하면 미리보기와 그래프가 표시됩니다.</span>';
    const total=statTotalSafe(stats.items), rank=statRankSafe(total);
    return `<div class="characterStatTotal"><span>총합</span><b data-cs-preview-total>${esc(String(total))}</b></div><div class="characterStatRank"><span class="characterStatRankLabel">종합 랭크</span><span class="characterStatRankBadge" data-cs-preview-rank>${esc(rank)}</span></div>`;
  }
  function typeEditorHtml(type,doc){
    if(type==='문화'){
      const era=escAttr(settingEraOf({type:'문화',era:doc&&doc.era}));
      return `<div class="csTypeBlock" data-cs-type-block="era">`
        +`<div class="detailLabel">시대</div>`
        +`<input id="csEraInput" class="csTypeInput" maxlength="80" placeholder="예: 중세, 제국력 300년" value="${era}">`
        +`</div>`;
    }
    if(type==='법칙'){
      const list=normalizeLawArticles(doc&&doc.lawArticles);
      const rows=list.map(lawArticleRowHtml).join('');
      return `<div class="csTypeBlock" data-cs-type-block="law">`
        +`<div class="detailLabel">법칙 조항</div>`
        +`<div class="csSubList" id="csLawList" data-cs-law-list>${rows||'<div class="meta csSubEmpty">아직 조항이 없습니다. [조항 추가]로 법칙 조항을 적어 보세요.</div>'}</div>`
        +`<button type="button" class="csSubAddBtn" onclick="csAddLawArticle()">＋ 조항 추가</button>`
        +`</div>`;
    }
    if(type==='특수'){
      const list=normalizeSpecialGrades(doc&&doc.specialGrades);
      const rows=list.map(specialGradeRowHtml).join('');
      return `<div class="csTypeBlock" data-cs-type-block="grade">`
        +`<div class="detailLabel">특수 등급</div>`
        +`<div class="csSubList" id="csGradeList" data-cs-grade-list>${rows||'<div class="meta csSubEmpty">아직 등급이 없습니다. [등급 추가]로 등급을 적어 보세요.</div>'}</div>`
        +`<button type="button" class="csSubAddBtn" onclick="csAddSpecialGrade()">＋ 등급 추가</button>`
        +`</div>`;
    }
    if(type==='직업'){
      const stats=normalizeBaseStats(doc&&doc.baseStats);
      const items=(stats&&stats.items)?stats.items:Array.from({length:BASE_STAT_COUNT},()=>({name:'',value:50}));
      const rows=items.map(baseStatRowHtml).join('');
      return `<div class="csTypeBlock" data-cs-type-block="baseStats">`
        +`<div class="detailLabel">직업 기본 스탯 (육각형 능력치)</div>`
        +`<div class="meta csBaseStatsNote">100이 표준 기준입니다. 100을 넘으면 MAX로 고정 표시되고 총합 랭크는 실제 합으로 계산됩니다. 이름을 모두 비우면 그래프를 저장하지 않습니다.</div>`
        +`<div id="csBaseStatsPreview" class="characterStatEditorPreview" data-cs-base-stats-preview>${baseStatsPreviewHtml(stats)}</div>`
        +`<div id="csBaseStatsRows" class="characterStatEditorRows">${rows}</div>`
        +`<button type="button" class="csSubAddBtn" onclick="csClearBaseStats()">기본 스탯 비우기</button>`
        +`</div>`;
    }
    return '';
  }
  function insertTypeFieldsHolder(card,holder){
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
  function injectSettingTypeFields(){
    const info=settingEditorDoc();
    if(!info) return false;
    const {card,doc,type}=info;
    const html=typeEditorHtml(type,doc);
    let holder=card.querySelector('#csTypeFieldsV300');
    if(!html){ if(holder) holder.remove(); return false; }
    if(!holder){
      holder=document.createElement('div');
      holder.id='csTypeFieldsV300';
      holder.className='csTypeFields csTypeFieldsV300';
      holder.setAttribute('data-cs-type-fields',type);
      insertTypeFieldsHolder(card,holder);
    }
    holder.setAttribute('data-cs-type-fields',type);
    holder.innerHTML=html;
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
    return true;
  }
  function renumberSubList(list,attr){
    if(!list) return;
    [...list.querySelectorAll('['+attr+']')].forEach((row,i)=>{
      row.setAttribute(attr,String(i));
      const num=row.querySelector('[data-cs-sub-num]');
      if(num) num.textContent=(i+1)+'.';
    });
  }
  window.csAddLawArticle=function(){
    const list=document.getElementById('csLawList'); if(!list) return;
    const empty=list.querySelector('.csSubEmpty'); if(empty) empty.remove();
    const i=list.querySelectorAll('[data-cs-law-row]').length;
    list.insertAdjacentHTML('beforeend',lawArticleRowHtml({title:'',detail:''},i));
    renumberSubList(list,'data-cs-law-row');
    const last=list.querySelector('[data-cs-law-row]:last-child'); const inp=last&&last.querySelector('.csLawTitle');
    if(inp){ try{ inp.focus(); }catch(_){ } }
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
  };
  window.csRemoveLawArticle=function(btn){
    const row=btn&&btn.closest?btn.closest('[data-cs-law-row]'):null; if(!row) return;
    const list=row.parentElement; row.remove();
    if(list&&!list.querySelector('[data-cs-law-row]')) list.innerHTML='<div class="meta csSubEmpty">아직 조항이 없습니다. [조항 추가]로 법칙 조항을 적어 보세요.</div>';
    else renumberSubList(list,'data-cs-law-row');
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
  };
  window.csAddSpecialGrade=function(){
    const list=document.getElementById('csGradeList'); if(!list) return;
    const empty=list.querySelector('.csSubEmpty'); if(empty) empty.remove();
    const i=list.querySelectorAll('[data-cs-grade-row]').length;
    list.insertAdjacentHTML('beforeend',specialGradeRowHtml({grade:'',label:'',detail:''},i));
    renumberSubList(list,'data-cs-grade-row');
    const last=list.querySelector('[data-cs-grade-row]:last-child'); const inp=last&&last.querySelector('.csGradeInput');
    if(inp){ try{ inp.focus(); }catch(_){ } }
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
  };
  window.csRemoveSpecialGrade=function(btn){
    const row=btn&&btn.closest?btn.closest('[data-cs-grade-row]'):null; if(!row) return;
    const list=row.parentElement; row.remove();
    if(list&&!list.querySelector('[data-cs-grade-row]')) list.innerHTML='<div class="meta csSubEmpty">아직 등급이 없습니다. [등급 추가]로 등급을 적어 보세요.</div>';
    else renumberSubList(list,'data-cs-grade-row');
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
  };
  function readBaseStatsFromEditor(){
    const host=document.getElementById('csBaseStatsRows');
    if(!host) return null;
    const rows=[...host.querySelectorAll('.csBaseStatRow')];
    if(!rows.length) return null;
    const items=[]; let anyNamed=false;
    for(let i=0;i<BASE_STAT_COUNT;i++){
      const row=rows[i];
      const rawName=row?trim(row.querySelector('.csStatNameInput')?.value):'';
      if(rawName) anyNamed=true;
      const value=statNum(row?row.querySelector('.csStatValueInput')?.value:0);
      items.push({name:(rawName||('능력치 '+(i+1))).slice(0,24),value});
    }
    return anyNamed?{items}:null;
  }
  window.csUpdateBaseStatsPreview=function(){
    const host=document.getElementById('csBaseStatsRows'); if(!host) return;
    const items=[...host.querySelectorAll('.csBaseStatRow')].map((row,i)=>{
      const rawName=trim(row.querySelector('.csStatNameInput')?.value);
      const value=statNum(row.querySelector('.csStatValueInput')?.value);
      const badge=row.querySelector('.csStatBadge');
      if(badge){ const isMax=value>100; badge.classList.toggle('max',isMax); badge.textContent=isMax?'MAX':''; }
      return {name:rawName||('능력치 '+(i+1)),value};
    });
    const anyNamed=[...host.querySelectorAll('.csStatNameInput')].some(inp=>trim(inp.value));
    const preview=document.getElementById('csBaseStatsPreview');
    if(preview) preview.innerHTML=baseStatsPreviewHtml(anyNamed?{items}:null);
  };
  window.csClearBaseStats=function(){
    const host=document.getElementById('csBaseStatsRows'); if(!host) return;
    host.querySelectorAll('.csBaseStatRow').forEach((row,i)=>{
      const n=row.querySelector('.csStatNameInput'); if(n) n.value='';
      const v=row.querySelector('.csStatValueInput'); if(v) v.value='50';
      const b=row.querySelector('.csStatBadge'); if(b){ b.classList.remove('max'); b.textContent=''; }
    });
    window.csUpdateBaseStatsPreview();
  };
  function captureTypeFieldsFromCard(card){
    if(!card) return null;
    const stype=card.querySelector('#stype');
    const type=stype?trim(stype.value):'';
    const holder=card.querySelector('#csTypeFieldsV300');
    if(!holder) return null;
    const out={type,era:'',lawArticles:[],specialGrades:[],baseStats:null};
    if(type==='문화'){
      const inp=holder.querySelector('#csEraInput');
      out.era=inp?trim(inp.value).slice(0,80):'';
    }else if(type==='법칙'){
      out.lawArticles=[...holder.querySelectorAll('[data-cs-law-row]')].map(row=>({
        title:trim(row.querySelector('.csLawTitle')?.value).slice(0,120),
        detail:String(row.querySelector('.csLawDetail')?.value||'')
      })).filter(a=>a.title||a.detail.trim());
    }else if(type==='특수'){
      out.specialGrades=[...holder.querySelectorAll('[data-cs-grade-row]')].map(row=>({
        grade:trim(row.querySelector('.csGradeInput')?.value).slice(0,60),
        label:trim(row.querySelector('.csGradeLabel')?.value).slice(0,120),
        detail:String(row.querySelector('.csGradeDetail')?.value||'')
      })).filter(g=>g.grade||g.label||g.detail.trim());
    }else if(type==='직업'){
      out.baseStats=readBaseStatsFromEditor();
    }
    return out;
  }
  function applyTypeFields(doc,captured){
    if(!doc||!captured) return false;
    let changed=false;
    if(captured.type==='문화'){
      const v=captured.era||'';
      if(v){ if(doc.era!==v){ doc.era=v; changed=true; } }
      else if(doc.era!==undefined){ delete doc.era; changed=true; }
    }else if(captured.type==='법칙'){
      const arr=normalizeLawArticles(captured.lawArticles);
      if(JSON.stringify(normalizeLawArticles(doc.lawArticles))!==JSON.stringify(arr)){
        if(arr.length) doc.lawArticles=arr; else delete doc.lawArticles;
        changed=true;
      }
    }else if(captured.type==='특수'){
      const arr=normalizeSpecialGrades(captured.specialGrades);
      if(JSON.stringify(normalizeSpecialGrades(doc.specialGrades))!==JSON.stringify(arr)){
        if(arr.length) doc.specialGrades=arr; else delete doc.specialGrades;
        changed=true;
      }
    }else if(captured.type==='직업'){
      const stats=normalizeBaseStats(captured.baseStats);
      if(JSON.stringify(normalizeBaseStats(doc.baseStats))!==JSON.stringify(stats)){
        if(stats) doc.baseStats=stats; else delete doc.baseStats;
        changed=true;
      }
    }
    if(changed){
      try{ doc.updated=Date.now(); }catch(_){ }
      try{ persist(); }catch(_){ }
      try{ renderSettings(); }catch(_){ }
    }
    return changed;
  }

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
  /* v3.0.2: 설정 유형이 바뀌면(예: 특수 → 직업) 캐릭터의 이전 유형 필드(jobIds/specialIds)에 남은 참조를 정리한다.
     유형을 바꿔 저장했는데 캐릭터 편집·상세의 직업/특수 개수가 서로 다르게 보이던 문제 방지 */
  function cleanupStaleTypeLinks(doc, beforeType){
    if(!doc||!beforeType||beforeType===doc.type) return false;
    const pid=pidOf(doc);
    let changed=false;
    for(const c of (db.characters||[])){
      if(!c||typeof c!=='object'||(c.project||'')!==pid) continue;
      let touched=false;
      if(Array.isArray(c.jobIds)&&beforeType==='직업'&&doc.type!=='직업'&&c.jobIds.map(trim).includes(doc.id)){
        c.jobIds=c.jobIds.filter(v=>trim(v)!==doc.id); touched=true;
      }
      if(Array.isArray(c.specialIds)&&beforeType==='특수'&&doc.type!=='특수'&&c.specialIds.map(trim).includes(doc.id)){
        c.specialIds=c.specialIds.filter(v=>trim(v)!==doc.id); touched=true;
      }
      if(beforeType==='특수'&&doc.type!=='특수'&&c.specialGradeMap&&typeof c.specialGradeMap==='object'&&!Array.isArray(c.specialGradeMap)&&Object.prototype.hasOwnProperty.call(c.specialGradeMap,doc.id)){
        delete c.specialGradeMap[doc.id];
        if(!Object.keys(c.specialGradeMap).length) delete c.specialGradeMap;
        touched=true;
      }
      if(touched){ try{ c.updated=Date.now(); }catch(_){ } changed=true; }
    }
    if(changed){
      try{ persist(); }catch(_){ }
      try{ renderCharacters(); }catch(_){ }
    }
    return changed;
  }
  const prevSaveSettingV300=saveSetting;
  saveSetting=function(id){
    let captured=null, typeCaptured=null, beforeType='';
    try{
      const prevDoc=getDoc(KIND,id);
      beforeType=prevDoc?trim(prevDoc.type):'';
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
      typeCaptured=captureTypeFieldsFromCard(card);
    }catch(_){ }
    const result=prevSaveSettingV300.apply(this,arguments);
    try{
      const modal=document.getElementById('modal');
      const closed=!modal||modal.classList.contains('hidden')||modal.classList.contains('closing');
      const doc=typeCaptured&&closed?getDoc(KIND,id):null;
      if(doc&&typeCaptured) applyTypeFields(doc,typeCaptured);
      if(doc&&closed) cleanupStaleTypeLinks(doc,beforeType);
    }catch(_){ }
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
    /* v3.1.7: 지역 상세의 연동 문화/연동 법칙 카드 — 제목만 보여 주지 않고 내용 요약을 제목 아래에 붙인다.
       · 문화: 문화 본문(2줄 초과 … 잘림)  · 법칙: 각 법 항목의 제목(진한 글씨) + 설명(작게, 2줄 초과 … 잘림) */
    const bodyPlain=plainBodyTextOf;
    const rows=section.items.map(d=>{
      let extra='';
      if(section.key==='cultures'){
        const text=bodyPlain(d);
        if(text) extra=`<div class="csRelDetailDesc" data-cs-rel-desc="${escAttr(d.id)}">${esc(text)}</div>`;
      }else if(section.key==='laws'){
        const articles=lawArticlesOf(d);
        const lawItems=articles.length?articles:(bodyPlain(d)?[{title:'',detail:bodyPlain(d)}]:[]);
        if(lawItems.length){
          extra=`<div class="csRelLawList">${lawItems.map((a,i)=>{
            const title=trim(a.title)||('조항 '+(i+1));
            const detail=String(a.detail==null?'':a.detail).trim();
            return `<div class="csRelLawItem" data-cs-rel-law="${i}"><div class="csRelLawTitle">${esc(title)}</div>${detail?`<div class="csRelLawDetail">${esc(detail)}</div>`:''}</div>`;
          }).join('')}</div>`;
        }
      }
      return `<div class="csRelDetailRow${extra?' csRelDetailRowRich':''}" data-cs-rel-target="${escAttr(d.id)}">`
        +`<div class="csRelDetailMain"><span class="csRelDetailName">${esc(docTitle(d))}</span>${extra}</div>`
        +`<button type="button" class="csRelOpenBtn" data-cs-rel-open="${escAttr(d.id)}" onclick="openSettingFromSettingRelation('${escAttr(d.id)}','${sid}')">열기</button>`
        +`</div>`;
    }).join('');
    return `<div class="detailSection csSettingRelSection" data-cs-setting-rel="${escAttr(section.key)}" data-cs-rel-of="${sid}">`
      +`<div class="csRelSectionHead"><div class="detailLabel">${esc(section.label)}</div><span class="csRelSectionCount">${section.items.length}개</span></div>`
      +`<div class="csRelDetailList">${rows}</div></div>`;
  }
  function plainBodyTextOf(doc){
    if(!doc) return '';
    const plain=String(doc.body==null?'':doc.body).replace(/\r\n/g,'\n').trim();
    if(plain) return plain;
    const html=String(doc.bodyHtml==null?'':doc.bodyHtml);
    if(!html) return '';
    return html.replace(/<br\s*\/?>/gi,'\n').replace(/<\/(div|p|li)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\n{3,}/g,'\n\n').trim();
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
   *  v3.0.1: 신규 4종 전용 필드 상세 표시
   * ================================================================== */
  function settingTypeDetailHtml(doc){
    if(!doc) return '';
    let out='';
    if(doc.type==='법칙'){
      const list=lawArticlesOf(doc);
      if(list.length){
        const rows=list.map((a,i)=>`<div class="csLawCard" data-cs-law-article="${i}">`
          +`<div class="csLawCardHead"><span class="csLawNum">${i+1}.</span><b class="csLawName">${esc(a.title||'조항 '+(i+1))}</b></div>`
          +(a.detail.trim()?`<div class="csLawDetailText">${esc(a.detail)}</div>`:'')+`</div>`).join('');
        out+=`<div class="detailSection csSettingTypeSection csSettingLawSection" data-cs-setting-type="law">`
          +`<div class="csRelSectionHead"><div class="detailLabel">법칙 조항</div><span class="csRelSectionCount">${list.length}개</span></div>`
          +`<div class="csLawList">${rows}</div></div>`;
      }
    }else if(doc.type==='특수'){
      const list=specialGradesOf(doc);
      if(list.length){
        const title=docTitle(doc);
        const rows=list.map((g,i)=>{
          const head=[title,g.grade].filter(Boolean).join(' ');
          const line1=head+(g.label?` : ${g.label}`:'');
          return `<div class="csGradeCard" data-cs-special-grade="${i}">`
            +`<div class="csGradeMain">${esc(line1||(g.grade||''))}</div>`
            +(g.detail.trim()?`<div class="csGradeDetailText">: ${esc(g.detail)}</div>`:'')+`</div>`;
        }).join('');
        out+=`<div class="detailSection csSettingTypeSection csSettingGradeSection" data-cs-setting-type="grade">`
          +`<div class="csRelSectionHead"><div class="detailLabel">등급</div><span class="csRelSectionCount">${list.length}개</span></div>`
          +`<div class="csGradeList">${rows}</div></div>`;
      }
    }else if(doc.type==='직업'){
      const stats=baseStatsOf(doc);
      if(stats&&stats.items&&stats.items.length){
        const items=stats.items;
        const total=statTotalSafe(items), rank=statRankSafe(total);
        const radar=statRadarSafe(items);
        const legend=items.map((it,i)=>{
          const isMax=it.value>100;
          return `<div class="characterStatLegendRow" data-cs-stat-legend="${i}"><span class="characterStatLegendName" title="${escAttr(it.name)}">${esc(it.name)}</span><span class="characterStatLegendVal${isMax?' isMax':''}">${isMax?'<span class="characterStatMaxTag">MAX</span>':''}<span data-cs-stat-value="${it.value}">${esc(String(it.value))}</span></span></div>`;
        }).join('');
        out+=`<div class="detailSection csSettingTypeSection csSettingBaseStatsSection" data-cs-setting-type="baseStats" data-cs-stat-total="${total}" data-cs-stat-rank="${esc(rank)}">`
          +`<div class="characterStatHead"><div class="detailLabel">기본 스탯</div><div class="characterStatTotal"><span>총합</span><b data-cs-base-total>${esc(String(total))}</b></div><span class="characterStatRankBadge" data-cs-base-rank>${esc(rank)}</span></div>`
          +`<div class="characterStatCard">`
          +(radar?`<div class="characterStatChartWrap">${radar}</div>`:'')
          +`<div class="characterStatLegend">${legend}</div></div></div>`;
      }
    }
    return out;
  }
  function injectSettingTypeDetail(id){
    const card=document.getElementById('modalCard');
    if(!card||!isSettingDetailCard(card,id)) return false;
    card.querySelectorAll('[data-cs-setting-type], [data-cs-era-meta]').forEach(el=>el.remove());
    const doc=getDoc(KIND,id); if(!doc) return false;
    // 문화: 상단 메타에 시대 표시
    if(doc.type==='문화'){
      const era=settingEraOf(doc);
      const meta=card.querySelector('.detailMeta');
      if(era&&meta){
        const span=document.createElement('span');
        span.setAttribute('data-cs-era-meta','');
        span.textContent=' · 시대 '+era;
        meta.appendChild(span);
      }
    }
    const html=settingTypeDetailHtml(doc);
    if(!html) return true;
    const holder=document.createElement('div');
    holder.innerHTML=html;
    const nodes=[...holder.children];
    const anchor=card.querySelector('[data-cs-setting-rel]')||card.querySelector('[data-setting-linked-chars]')||card.querySelector('.fix28CommentSection')||card.querySelector('.detailFooter');
    if(anchor) nodes.forEach(n=>anchor.insertAdjacentElement('beforebegin',n));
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
      // v3.0.2: 특수 행은 선택한 등급(예: 특상 · 능력)을 부제로 보여 준다.
      const gradeText=kindLabel==='특수'?specialGradeDisplayText(character,doc):'';
      const meta=gradeText||snip||'—';
      return `<button type="button" class="characterSkillRow csCharRelRow" data-cs-char-rel="${kindLabel}" data-setting-id="${escAttr(doc.id)}" onclick="openSettingFromCharacter('${escAttr(character.id)}','${escAttr(doc.id)}')">`
        +`<span class="characterSkillBadge">${esc(kindLabel)}</span>`
        +`<span class="characterSkillName">${esc(docTitle(doc))}</span>`
        +`<span class="characterSkillMeta${gradeText?' csCharRelGrade':''}">${esc(meta)}</span></button>`;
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
      docs:specials, selectedIds:idsOf(character,'specialIds'),
      extraOf:d=>specialGradeSelectHtml(d, specialGradeOfCharacter(character,d.id))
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
    // v3.0.2: 특수별 등급 매핑 보존 — 체크된 특수만 유지, 드롭다운이 없는 특수는 기존 값을 그대로 보존
    const before=specialGradeMapOf(c);
    const selMap=captured.gradeSelects||{};
    const next={};
    for(const sid of specials){
      if(Object.prototype.hasOwnProperty.call(selMap,sid)){
        const g=trim(selMap[sid]);
        if(g) next[sid]=g;
      }else if(before[sid]) next[sid]=before[sid];
    }
    if(JSON.stringify(before)!==JSON.stringify(next)){
      if(Object.keys(next).length) c.specialGradeMap=next; else delete c.specialGradeMap;
      changed=true;
    }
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
        const gradeSelects={};
        holder.querySelectorAll('#csCharSpecialPicker [data-cs-special-grade-select]').forEach(sel=>{
          const sid=sel.getAttribute('data-cs-special-grade-select');
          if(sid) gradeSelects[sid]=trim(sel.value);
        });
        captured={jobs,specials,gradeSelects};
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
        const run=()=>{ try{ injectSettingRelationSectionsDetail(id); }catch(_){ } try{ injectSettingTypeDetail(id); }catch(_){ } };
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
    if(doc.type==='문화'){
      const era=settingEraOf(doc);
      if(era) rows+=`<tr class="pdfSettingEraRow"><th>시대</th><td data-pdf-setting-era>${esc(era)}</td></tr>`;
    }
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
  /* v3.0.1: 신규 4종 전용 필드 PDF 블록 (법칙 조항 · 특수 등급 · 직업 기본 스탯) */
  function settingTypePdfBlockHtml(doc){
    if(!doc) return '';
    let out='';
    if(doc.type==='법칙'){
      const list=lawArticlesOf(doc);
      if(list.length){
        const rows=list.map((a,i)=>`<tr data-pdf-law-article="${i}"><th>${i+1}. ${esc(a.title||'조항 '+(i+1))}</th><td>${esc(a.detail)}</td></tr>`).join('');
        out+=`<section class="csSettingTypePdfBlock" data-pdf-setting-type="law"><h4>법칙 조항<span class="csSettingRelPdfCount">${list.length}개</span></h4><table class="metaTable csSettingRelPdfTable"><tbody>${rows}</tbody></table></section>`;
      }
    }else if(doc.type==='특수'){
      const list=specialGradesOf(doc);
      if(list.length){
        const title=docTitle(doc);
        const rows=list.map((g,i)=>{
          const head=([title,g.grade].filter(Boolean).join(' ')+(g.label?` : ${g.label}`:''))||g.grade||'';
          return `<tr data-pdf-special-grade="${i}"><th>${esc(head)}</th><td>${g.detail.trim()?esc(': '+g.detail):''}</td></tr>`;
        }).join('');
        out+=`<section class="csSettingTypePdfBlock" data-pdf-setting-type="grade"><h4>등급<span class="csSettingRelPdfCount">${list.length}개</span></h4><table class="metaTable csSettingRelPdfTable"><tbody>${rows}</tbody></table></section>`;
      }
    }else if(doc.type==='직업'){
      const stats=baseStatsOf(doc);
      if(stats&&stats.items&&stats.items.length){
        const items=stats.items; const total=statTotalSafe(items), rank=statRankSafe(total);
        const rows=items.map((it,i)=>`<tr data-pdf-base-stat="${i}"><th>${esc(it.name)}</th><td>${esc(String(it.value))}${it.value>100?' MAX':''}</td></tr>`).join('');
        out+=`<section class="csSettingTypePdfBlock" data-pdf-setting-type="baseStats" data-pdf-stat-total="${total}" data-pdf-stat-rank="${escAttr(rank)}"><h4>기본 스탯<span class="csSettingRelPdfCount">총합 ${esc(String(total))} · 랭크 ${esc(rank)}</span></h4><table class="metaTable csSettingRelPdfTable"><tbody>${rows}</tbody></table></section>`;
      }
    }
    return out;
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
    const brText=v=>esc(String(v==null?'':v)).replace(/\n/g,'<br>');
    const richCell=(d,sec)=>{
      if(sec.key==='cultures'){
        const text=plainBodyTextOf(d);
        return `<div class="csRelPdfText" data-pdf-rel-content>${text?brText(text):'<span class="csRelPdfEmpty">내용 없음</span>'}</div>`;
      }
      const articles=lawArticlesOf(d);
      if(articles.length){
        return `<div class="csRelPdfLawList" data-pdf-rel-content>${articles.map((a,i)=>`<div class="csRelPdfLawItem"><div class="csRelPdfLawTitle">${esc(trim(a.title)||('조항 '+(i+1)))}</div>${String(a.detail==null?'':a.detail).trim()?`<div class="csRelPdfLawDetail">${brText(String(a.detail).trim())}</div>`:''}</div>`).join('')}</div>`;
      }
      const text=plainBodyTextOf(d);
      return `<div class="csRelPdfText" data-pdf-rel-content>${text?brText(text):'<span class="csRelPdfEmpty">내용 없음</span>'}</div>`;
    };
    return `<section class="csSettingRelPdfBlock" data-pdf-setting-rel="${escAttr(doc.id||'')}">`
      +sections.map(sec=>{
        const rich=sec.key==='cultures'||sec.key==='laws';
        const rows=sec.items.map(d=>rich
          ?`<tr data-pdf-rel-target="${escAttr(d.id)}"><th>${esc(docTitle(d))}</th><td>${richCell(d,sec)}</td></tr>`
          :`<tr data-pdf-rel-target="${escAttr(d.id)}"><th>${esc(docTitle(d))}</th><td>${esc(sec.label)}</td></tr>`).join('');
        return `<div class="csSettingRelPdfGroup" data-pdf-rel-group="${escAttr(sec.key)}"><h4>${esc(sec.label)}<span class="csSettingRelPdfCount">${sec.items.length}개</span></h4>`
          +`<table class="metaTable csSettingRelPdfTable${rich?' csSettingRelPdfRichTable':''}"><tbody>${rows}</tbody></table></div>`;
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
      const rows=docs.map(d=>{
        const grade=key==='special'?specialGradeDisplayText(character,d):'';
        const name=grade?`${docTitle(d)} (${grade})`:docTitle(d);
        return `<tr data-pdf-char-rel-target="${escAttr(d.id)}"><th><span class="pdfSkillName">${esc(name)}</span></th><td>${esc(snippetOf(d)||'설명 없음')}</td></tr>`;
      }).join('');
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
        html=insertBeforeCommentOrEnd(html,settingTypePdfBlockHtml(x),true);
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
      if(kind==='settings'&&x) html=insertBeforeCommentOrEnd(insertBeforeCommentOrEnd(html,settingRelPdfBlockHtml(x),false),settingTypePdfBlockHtml(x),false);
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
        // v3.0.1: 신규 4종 전용 필드 TXT
        if(x.type==='문화'){
          const era=settingEraOf(x);
          if(era) extra.push(`시대: ${era}`);
        }else if(x.type==='법칙'){
          const laws=lawArticlesOf(x);
          if(laws.length) extra.push('법칙 조항:\n'+laws.map((a,i)=>`${i+1}. ${a.title||'조항 '+(i+1)}${a.detail.trim()?' — '+a.detail.replace(/\s+/g,' ').trim():''}`).join('\n'));
        }else if(x.type==='특수'){
          const grades=specialGradesOf(x);
          if(grades.length){
            const title=docTitle(x);
            extra.push('등급:\n'+grades.map(g=>{
              const head=([title,g.grade].filter(Boolean).join(' ')+(g.label?` : ${g.label}`:''))||g.grade||'';
              return head+(g.detail.trim()?`\n: ${g.detail.replace(/\s+/g,' ').trim()}`:'');
            }).join('\n'));
          }
        }else if(x.type==='직업'){
          const stats=baseStatsOf(x);
          if(stats&&stats.items&&stats.items.length){
            const items=stats.items; const total=statTotalSafe(items), rank=statRankSafe(total);
            extra.push(`기본 스탯 (총합 ${total} · 랭크 ${rank}): `+items.map(it=>`${it.name} ${it.value}${it.value>100?'(MAX)':''}`).join(', '));
          }
        }
        if(extra.length) out+=`\n${extra.join('\n')}`;
      }else if(kind==='characters'&&x&&typeof out==='string'){
        const jobs=characterJobDocs(x), specials=characterSpecialDocs(x);
        const lines=[];
        if(jobs.length) lines.push(`직업: ${jobs.map(docTitle).join(', ')}`);
        if(specials.length) lines.push(`특수: ${specials.map(d=>{ const g=specialGradeDisplayText(x,d); return g?`${docTitle(d)} (${g})`:docTitle(d); }).join(', ')}`);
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
.csSettingRelPdfBlock,.csSettingTypePdfBlock{margin-top:14px;break-inside:avoid!important;page-break-inside:avoid!important}
/* v3.1.7: 연동 문화·연동 법칙 전문 출력 — 내용이 길어도 페이지 넘김을 막지 않는다(행만 나눠 두지 않음) */
.csSettingRelPdfBlock.csSettingRelPdfRichBlock,.csSettingRelPdfBlock{break-inside:auto!important;page-break-inside:auto!important}
.csSettingRelPdfGroup+.csSettingRelPdfGroup{margin-top:10px}
.csSettingRelPdfBlock h4,.csSettingTypePdfBlock h4{display:flex;align-items:baseline;gap:8px;font-size:10.4pt;margin:0 0 7px;padding-bottom:5px;border-bottom:1px solid #d8d6dc;font-weight:820;color:#202027}
.csSettingRelPdfCount{font-size:8.4pt;font-weight:680;color:#777582}
.csSettingRelPdfTable{margin:0!important;width:100%!important;font-size:9.2pt;table-layout:fixed!important;break-inside:avoid!important;page-break-inside:avoid!important}
.csSettingRelPdfTable.csSettingRelPdfRichTable{break-inside:auto!important;page-break-inside:auto!important}
.csSettingRelPdfRichTable tr{break-inside:avoid!important;page-break-inside:avoid!important}
.csSettingRelPdfTable th{width:34%!important;background:#f3f2f5;text-align:left;font-weight:780;color:#202027;overflow-wrap:anywhere;vertical-align:top}
.csSettingRelPdfTable td{width:66%!important;padding:5px 7px;vertical-align:top;background:#fff;color:#3f3d48;overflow-wrap:anywhere}
.csRelPdfText{white-space:normal;line-height:1.55;overflow-wrap:anywhere;color:#3f3d48}
.csRelPdfEmpty{color:#777582}
.csRelPdfLawList{display:block}
.csRelPdfLawItem+.csRelPdfLawItem{margin-top:6px}
.csRelPdfLawTitle{font-weight:800;color:#202027;line-height:1.4;overflow-wrap:anywhere}
.csRelPdfLawDetail{font-size:8.8pt;line-height:1.5;color:#55535e;overflow-wrap:anywhere;margin-top:1px}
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
    normalizeLawArticles,normalizeSpecialGrades,normalizeBaseStats,settingEraOf,lawArticlesOf,specialGradesOf,baseStatsOf,
    specialGradeMapOf,specialGradeOfCharacter,specialGradeEntries,resolveSpecialGradeKey,specialGradeDisplayText,specialGradeSelectHtml,cleanupStaleTypeLinks,
    injectSettingTypeFields,typeEditorHtml,injectSettingTypeDetail,settingTypeDetailHtml,captureTypeFieldsFromCard,applyTypeFields,
    settingTypePdfBlockHtml,
    openSettingFromSettingRelation,openSettingFromCharacter,
    getRelReturn:()=>relReturn
  };
})();
