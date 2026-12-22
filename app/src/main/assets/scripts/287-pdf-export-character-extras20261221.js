
(function(){
  if(window.csPdfCharacterExtras) return;

  const CT_KIND='characterTimelines';

  function pdfCharName(c){ return c ? (String(c.name||'').trim()||'이름 없음') : '삭제된 캐릭터'; }
  function pdfCharDefaultDesc(c){
    const parts=[String(c&&c.alias||'').trim(),String(c&&c.role||'').trim()].filter(Boolean);
    return parts.length?parts.join(' · '):'별칭·역할 없음';
  }
  function pdfInsertBefore(html, marker, block){
    if(!block) return html;
    const i=String(html||'').indexOf(marker);
    if(i>=0) return html.slice(0,i)+block+html.slice(i);
    const j=String(html||'').lastIndexOf('</div>');
    return j>=0?html.slice(0,j)+block+html.slice(j):html+block;
  }

  /* ------------------------------------------------------------------ *
   *  캐릭터 능력치 그래프 (statGraph) — PDF 인쇄용
   * ------------------------------------------------------------------ */
  function pdfStatNumber(raw){
    const api=window.csCharacterStatGraph;
    if(api&&typeof api.statNumber==='function'){ try{ return api.statNumber(raw); }catch(_){ } }
    const txt=String(raw==null?'':raw).replace(/,/g,'').trim();
    let n=Number(txt);
    if(!txt||!Number.isFinite(n)||n<0)n=0;
    n=Math.round(n);
    if(n>99999)n=99999;
    return n;
  }
  function pdfStatItems(character){
    const api=window.csCharacterStatGraph;
    if(api&&typeof api.statItemsOf==='function'){ try{ return api.statItemsOf(character); }catch(_){ } }
    if(!character||!character.statGraph) return null;
    const raw=Array.isArray(character.statGraph)?character.statGraph:(Array.isArray(character.statGraph.items)?character.statGraph.items:null);
    if(!raw||!raw.length) return null;
    const items=[];
    for(let i=0;i<6;i++){
      const it=raw[i]&&typeof raw[i]==='object'?raw[i]:{};
      let name=String(it.name==null?'':it.name).trim().slice(0,24);
      if(!name) name='능력치 '+(i+1);
      items.push({name,value:pdfStatNumber(it.value)});
    }
    return items;
  }
  function pdfStatTotal(items){ return (items||[]).reduce((s,it)=>s+Number(it.value||0),0); }
  function pdfStatRank(total){
    const api=window.csCharacterStatGraph;
    if(api&&typeof api.statRankForTotal==='function'){ try{ return api.statRankForTotal(total); }catch(_){ } }
    if(total>=600)return 'S'; if(total>=500)return 'A'; if(total>=400)return 'B';
    if(total>=300)return 'C'; if(total>=200)return 'D'; if(total>=100)return 'E';
    return 'F';
  }
  function pdfStatShortName(name){
    const chars=Array.from(String(name||''));
    return chars.length>5?chars.slice(0,4).join('')+'…':chars.join('');
  }
  function pdfStatRadarSvg(items){
    const W=460,H=380,cx=230,cy=196,R=112,BASE=100;
    const pt=(i,r)=>{const a=(-90+i*60)*Math.PI/180;return [cx+r*Math.cos(a),cy+r*Math.sin(a)]};
    const poly=r=>[0,1,2,3,4,5].map(i=>pt(i,r).map(n=>n.toFixed(2)).join(',')).join(' ');
    const rings=[0.25,0.5,0.75].map(l=>`<polygon class="pdfStatGrid" points="${poly(R*l)}"/>`).join('')
      +`<polygon class="pdfStatGrid pdfStatGridOuter" points="${poly(R)}"/>`;
    const axes=[0,1,2,3,4,5].map(i=>{const p=pt(i,R);return `<line class="pdfStatAxis" x1="${cx}" y1="${cy}" x2="${p[0].toFixed(2)}" y2="${p[1].toFixed(2)}"/>`}).join('');
    const clamped=items.map(it=>Math.max(0,Math.min(BASE,Number(it.value)||0)));
    const verts=items.map((it,i)=>pt(i,R*clamped[i]/BASE));
    const area=`<polygon class="pdfStatArea" points="${verts.map(p=>p.map(n=>n.toFixed(2)).join(',')).join(' ')}"/>`;
    const dots=items.map((it,i)=>`<circle class="pdfStatDot${it.value>BASE?' isMax':''}" data-stat-index="${i}" data-stat-value="${it.value}" cx="${verts[i][0].toFixed(2)}" cy="${verts[i][1].toFixed(2)}" r="${it.value>BASE?4.6:4}"/>`).join('');
    const labels=items.map((it,i)=>{
      const p=pt(i,R+30);
      const anchor=Math.abs(p[0]-cx)<8?'middle':(p[0]>cx?'start':'end');
      const ty=p[1]+(i===0?-4:(i===3?10:4));
      return `<text class="pdfStatAxisLabel${it.value>BASE?' isMax':''}" data-stat-index="${i}" x="${p[0].toFixed(2)}" y="${ty.toFixed(2)}" text-anchor="${anchor}">${esc(pdfStatShortName(it.name))}</text>`;
    }).join('');
    return `<svg class="pdfStatChartSvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="능력치 육각형 그래프" preserveAspectRatio="xMidYMid meet"><title>능력치 그래프</title>${rings}${axes}${area}${dots}${labels}</svg>`;
  }
  function pdfStatGraphHtml(character){
    const items=pdfStatItems(character);
    if(!items||!items.length) return '';
    const total=pdfStatTotal(items),rank=pdfStatRank(total);
    const rows=items.map((it,i)=>{
      const isMax=it.value>100;
      return `<tr data-stat-row-index="${i}" data-stat-name="${esc(it.name)}" data-stat-value="${it.value}"><th>${esc(it.name)}</th><td><span class="pdfStatValue">${esc(String(it.value))}</span>${isMax?'<span class="pdfStatMaxTag">MAX</span>':''}</td></tr>`;
    }).join('');
    return `<section class="pdfStatGraphBlock" data-pdf-stat-graph="graph" data-stat-total="${total}" data-stat-rank="${rank}"><h4>능력치 그래프</h4><div class="pdfStatGraphLayout"><div class="pdfStatGraphChart">${pdfStatRadarSvg(items)}</div><div class="pdfStatGraphTableCell"><table class="metaTable pdfStatGraphTable"><tbody>${rows}<tr class="pdfStatSummaryRow"><th>총합 · 랭크</th><td><span data-stat-total-value>${esc(String(total))}</span><span class="pdfStatRankTag" data-stat-rank-badge>${esc(rank)}</span></td></tr></tbody></table></div></div></section>`;
  }

  /* ------------------------------------------------------------------ *
   *  전체 타임라인 사건 PDF — 관련 인물 + 개별 타임라인 연동
   * ------------------------------------------------------------------ */
  function pdfTimelineRelatedHtml(x){
    const list=Array.isArray(x&&x.relatedCharacters)?x.relatedCharacters:[];
    const rows=[];
    for(const r of list){
      if(!r||!r.characterId) continue;
      const c=getDoc('characters',r.characterId);
      if(!c) continue;
      const note=String(r.note||'').trim();
      rows.push(`<tr data-char-id="${esc(r.characterId)}"><th>${esc(pdfCharName(c))}</th><td>${esc(note||pdfCharDefaultDesc(c))}</td></tr>`);
    }
    if(!rows.length) return '';
    return `<section class="timelinePdfRelatedBlock" data-pdf-timeline-people="1"><h4>관련 인물</h4><table class="metaTable timelinePdfRelatedTable"><tbody>${rows.join('')}</tbody></table></section>`;
  }
  function pdfCtOrderNumber(v){ if(v===''||v==null)return 999999; const n=Number(v); return Number.isFinite(n)?n:999999; }
  function pdfCtSortedEntries(entries){
    return (entries||[]).slice().sort((a,b)=>{
      const ao=pdfCtOrderNumber(a.order),bo=pdfCtOrderNumber(b.order);
      if(ao!==bo)return ao-bo;
      const ad=Number.isFinite(Number(a.displayOrder))?Number(a.displayOrder):999999;
      const bd=Number.isFinite(Number(b.displayOrder))?Number(b.displayOrder):999999;
      if(ad!==bd)return ad-bd;
      return (a.created||0)-(b.created||0);
    });
  }
  function pdfCtLinkedGroups(x){
    const arr=(db.characterTimelines||[]).filter(e=>e&&e.project===x.project&&e.relatedEventId===x.id&&getDoc('characters',e.characterId));
    if(!arr.length) return [];
    const byChar=new Map();
    for(const e of pdfCtSortedEntries(arr)){
      if(!byChar.has(e.characterId))byChar.set(e.characterId,[]);
      byChar.get(e.characterId).push(e);
    }
    return [...byChar.entries()].map(([cid,items])=>({characterId:cid,character:getDoc('characters',cid),items}));
  }
  function pdfTimelineLinkedHtml(x){
    if(!x) return '';
    const groups=pdfCtLinkedGroups(x);
    if(!groups.length) return '';
    const rows=groups.map(g=>`<tr data-char-id="${esc(g.characterId)}"><th>${esc(pdfCharName(g.character))}</th><td>${g.items.map(e=>esc(e.title||'제목 없음')).join(', ')}</td></tr>`).join('');
    return `<section class="timelinePdfLinkedBlock" data-pdf-timeline-linked="1"><h4>개별 타임라인 연동</h4><table class="metaTable timelinePdfLinkedTable"><tbody>${rows}</tbody></table></section>`;
  }
  function pdfTimelineExtrasHtml(x){ return pdfTimelineRelatedHtml(x)+pdfTimelineLinkedHtml(x); }

  /* ------------------------------------------------------------------ *
   *  개별 타임라인 (db.characterTimelines) — PDF
   * ------------------------------------------------------------------ */
  function pdfCtSortedSubs(e){
    const arr=Array.isArray(e&&e.subEvents)?e.subEvents.filter(Boolean).slice():[];
    return arr.sort((a,b)=>{
      const ad=Number.isFinite(Number(a.displayOrder))?Number(a.displayOrder):999999;
      const bd=Number.isFinite(Number(b.displayOrder))?Number(b.displayOrder):999999;
      if(ad!==bd)return ad-bd;
      return (a.created||0)-(b.created||0);
    });
  }
  function pdfCtLinksText(ids){
    return (ids||[]).map(s=>{
      const str=String(s||''); const i=str.indexOf(':');
      const k=i>=0?str.slice(0,i):'',id=i>=0?str.slice(i+1):str;
      const x=getDoc(k,id);
      return x?(kindLabel(k)+' · '+titleOf(k,x)):'';
    }).filter(Boolean).join(' / ');
  }
  function pdfCtSubeventsHtml(e){
    const subs=pdfCtSortedSubs(e);
    if(!subs.length) return '';
    const items=subs.map(s=>{
      const links=pdfCtLinksText(s.linkedIds);
      const comments=Array.isArray(s.comments)?s.comments.filter(c=>c&&String(c.text||'').trim()):[];
      return `<div class="timelinePdfSubItem ctPdfSubItem" data-sub-id="${esc(s.id||'')}"><div class="timelinePdfSubTitle">${esc(s.title||'세부 사건')}</div><div class="timelinePdfSubBody">${esc(s.body||'내용 없음').replace(/\n/g,'<br>')}</div>${links?`<div class="timelinePdfSubLinks">문서 링크 · ${esc(links)}</div>`:''}${comments.length?`<div class="timelinePdfSubComments"><div class="timelinePdfSubCommentsTitle">코멘트</div>${comments.map(c=>`<div class="timelinePdfSubComment">${esc(c.text).replace(/\n/g,'<br>')}<div class="timelinePdfSubCommentTime">${esc(fmt(c.created))}</div></div>`).join('')}</div>`:''}</div>`;
    }).join('');
    return `<section class="timelinePdfSubBlock ctPdfSubBlock" data-pdf-ct-subevents="1"><h4>세부 사건</h4><div class="timelinePdfSubList">${items}</div></section>`;
  }
  async function pdfCtEntryHtml(e, opts){
    opts=opts||{}; e=e||{};
    const c=getDoc('characters',e.characterId);
    const ev=e.relatedEventId?getDoc('timeline',e.relatedEventId):null;
    let img='';
    if(e.timelineImageId){ try{ img=await getFile(e.timelineImageId); }catch(_){ img=''; } }
    const body=e.bodyHtml?sanitizeRich(e.bodyHtml):esc(e.body||'').replace(/\n/g,'<br>');
    const plain=String(body).replace(/<br\s*\/?>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').trim();
    const bodyOut=plain?body:'<span class="emptyText">작성된 내용이 없습니다.</span>';
    const rows=[];
    if(opts.showCharacter!==false) rows.push(`<tr><th>캐릭터</th><td>${esc(pdfCharName(c))}</td></tr>`);
    rows.push(`<tr><th>시기</th><td>${esc(e.dateLabel||'시기 미정')}</td></tr>`);
    if(e.order!==''&&e.order!=null) rows.push(`<tr><th>순서</th><td>${esc(String(e.order))}</td></tr>`);
    rows.push(`<tr><th>상태</th><td>${esc(e.status||'초안')}</td></tr>`);
    rows.push(`<tr><th>태그</th><td>${esc(e.tags||'없음')}</td></tr>`);
    if(ev) rows.push(`<tr><th>관련 사건</th><td>${esc(ev.title||'제목 없는 사건')}</td></tr>`);
    const eyebrow=opts.showCharacter!==false?`개별 타임라인 · ${esc(pdfCharName(c))}`:'개별 타임라인';
    return `<div class="projectEntry ctPdfEntry" data-pdf-ct-entry="${esc(e.id||'')}"><div class="entryEyebrow">${eyebrow}</div><h3>${esc(e.title||'제목 없음')}</h3><table class="metaTable ctPdfMetaTable"><tbody>${rows.join('')}</tbody></table>${img?`<div class="pdfImage ctPdfImage"><img src="${img}" alt="${esc(e.title||'개별 타임라인 이미지')}"></div>`:''}<section class="entryBody"><h4>내용</h4><div class="bodyText">${bodyOut}</div></section>${pdfCtSubeventsHtml(e)}</div>`;
  }
  function pdfCtCharactersWithEntries(pid){
    const entries=(db.characterTimelines||[]).filter(x=>x&&x.project===pid);
    if(!entries.length) return [];
    const chars=(db.characters||[]).filter(c=>c&&c.project===pid);
    const order=new Map(chars.map((c,i)=>[c.id,i]));
    const byChar=new Map();
    for(const e of entries){
      const cid=e.characterId||'';
      if(!byChar.has(cid))byChar.set(cid,[]);
      byChar.get(cid).push(e);
    }
    const list=[...byChar.entries()].map(([cid,items])=>{
      const c=getDoc('characters',cid);
      return {cid,character:c&&c.project===pid?c:null,entries:pdfCtSortedEntries(items)};
    });
    list.sort((a,b)=>{
      const ao=a.character&&order.has(a.cid)?order.get(a.cid):999999;
      const bo=b.character&&order.has(b.cid)?order.get(b.cid):999999;
      if(ao!==bo)return ao-bo;
      return pdfCharName(a.character).localeCompare(pdfCharName(b.character),'ko');
    });
    return list;
  }
  async function pdfCtProjectSectionHtml(pid){
    const groups=pdfCtCharactersWithEntries(pid);
    if(!groups.length) return '';
    const total=groups.reduce((s,g)=>s+g.entries.length,0);
    let inner='';
    for(const g of groups){
      const c=g.character;
      const meta=c?[String(c.alias||'').trim(),String(c.role||'').trim(),'그룹 '+(String(c.group||'').trim()||'미분류')].filter(Boolean).join(' · '):'';
      let entriesHtml='';
      for(const e of g.entries) entriesHtml+=await pdfCtEntryHtml(e,{showCharacter:false});
      inner+=`<div class="ctPdfCharacterGroup" data-pdf-ct-character="${esc(g.cid)}"><h3 class="ctPdfCharacterHead">${esc(pdfCharName(c))}${meta?`<span class="ctPdfCharacterMeta">${esc(meta)}</span>`:''}<span class="ctPdfCharacterCount">${g.entries.length}개</span></h3>${entriesHtml}</div>`;
    }
    return `<section class="projectSection ctPdfSection" data-pdf-section="characterTimelines"><h2>캐릭터별 타임라인<span>${total}</span></h2>${inner}</section>`;
  }

  /* ------------------------------------------------------------------ *
   *  PDF 함수 래핑
   * ------------------------------------------------------------------ */
  const prevProjectEntryHtml=projectEntryHtml;
  projectEntryHtml=async function(kind,x){
    let html=await prevProjectEntryHtml.apply(this,arguments);
    if(kind==='characters'){
      const graph=pdfStatGraphHtml(x);
      if(graph) html=pdfInsertBefore(html,'<section class="entryBody">',graph);
    }else if(kind==='timeline'){
      const extra=pdfTimelineExtrasHtml(x);
      if(extra) html=pdfInsertBefore(html,'<section class="entryBody">',extra);
    }
    return html;
  };

  const prevPdfDocumentHtml=pdfDocumentHtml;
  pdfDocumentHtml=async function(kind,x){
    let html=await prevPdfDocumentHtml.apply(this,arguments);
    if(kind==='characters'){
      const graph=pdfStatGraphHtml(x);
      if(graph) html=pdfInsertBefore(html,'<section class="pdfBody">',graph);
    }else if(kind==='timeline'){
      const extra=pdfTimelineExtrasHtml(x);
      if(extra){
        const pos=html.lastIndexOf('</article>');
        html=pos>=0?html.slice(0,pos)+`<div class="pdfDocExtras">${extra}</div>`+html.slice(pos):html+extra;
      }
    }
    return html;
  };

  const prevSelectedEntryHtml=selectedEntryHtml;
  selectedEntryHtml=async function(kind,x){
    if(kind===CT_KIND) return await pdfCtEntryHtml(x,{showCharacter:true});
    return await prevSelectedEntryHtml.apply(this,arguments);
  };

  const prevProjectPdfHtml=projectPdfHtml;
  projectPdfHtml=async function(pid){
    const html=await prevProjectPdfHtml.apply(this,arguments);
    try{
      const section=await pdfCtProjectSectionHtml(pid);
      if(!section) return html;
      const marker='<section class="projectSection"><h2>이미지';
      const idx=html.indexOf(marker);
      if(idx>=0) return html.slice(0,idx)+section+html.slice(idx);
      const end=html.lastIndexOf('</article>');
      return end>=0?html.slice(0,end)+section+html.slice(end):html+section;
    }catch(_){ return html; }
  };

  /* ------------------------------------------------------------------ *
   *  선택 항목 PDF — 카테고리 추가 및 캐릭터/그룹별 선택 목록
   * ------------------------------------------------------------------ */
  const prevSelectedExportDefs=selectedExportDefs;
  selectedExportDefs=function(){
    const defs=prevSelectedExportDefs().map(d=>d.slice());
    if(!defs.some(d=>d[0]===CT_KIND)){
      const item=[CT_KIND,'개별 타임라인'];
      const i=defs.findIndex(d=>d[0]==='images');
      if(i>=0) defs.splice(i,0,item); else defs.push(item);
    }
    return defs;
  };

  function pdfCtSelectionGroupsHtml(pid,entries){
    const chars=(db.characters||[]).filter(c=>c&&c.project===pid);
    const order=new Map(chars.map((c,i)=>[c.id,i]));
    const byChar=new Map();
    for(const e of entries){
      const cid=e.characterId||'';
      if(!byChar.has(cid))byChar.set(cid,[]);
      byChar.get(cid).push(e);
    }
    const rows=[...byChar.entries()].map(([cid,items])=>{
      const c=getDoc('characters',cid);
      return {cid,character:c&&c.project===pid?c:null,items:pdfCtSortedEntries(items)};
    });
    rows.sort((a,b)=>{
      const ao=a.character&&order.has(a.cid)?order.get(a.cid):999999;
      const bo=b.character&&order.has(b.cid)?order.get(b.cid):999999;
      if(ao!==bo)return ao-bo;
      return pdfCharName(a.character).localeCompare(pdfCharName(b.character),'ko');
    });
    const groupMap=new Map();
    for(const row of rows){
      const g=row.character?(String(row.character.group||'').trim()||'미분류'):'미분류';
      if(!groupMap.has(g))groupMap.set(g,[]);
      groupMap.get(g).push(row);
    }
    const groups=[...groupMap.entries()].sort((a,b)=>(a[0]==='미분류'?1:0)-(b[0]==='미분류'?1:0)||a[0].localeCompare(b[0],'ko'));
    return groups.map(([g,groupRows])=>{
      const total=groupRows.reduce((s,r)=>s+r.items.length,0);
      const bodies=groupRows.map(row=>{
        const c=row.character,name=pdfCharName(c);
        const meta=c?[String(c.alias||'').trim(),String(c.role||'').trim()].filter(Boolean).join(' · '):'';
        const itemRows=row.items.map(e=>`<label class="selectExportRow"><input type="checkbox" name="pdfPick" value="${CT_KIND}:${esc(e.id)}" onchange="fix25SyncExportGroup(this)"><span><b>${esc(e.title||'제목 없음')}</b><div class="meta">${esc([e.dateLabel||'시기 미정',e.status||'초안',meta].filter(Boolean).join(' · '))}</div></span></label>`).join('');
        return `<details class="selectExportSubgroup ctSelectCharGroup" open data-ct-character="${esc(row.cid)}"><summary><span>${esc(name)}</span><span class="meta">${row.items.length}개</span></summary><div class="selectExportRows">${itemRows}</div></details>`;
      }).join('');
      return `<details class="selectExportSubgroup23" open data-ct-group="${esc(g)}"><summary><span class="fix25ExportGroupTitle"><input class="fix25ExportGroupPick" type="checkbox" onclick="event.stopPropagation()" onchange="fix25ToggleExportGroup(this,this.checked)"><span>${esc(g)}</span></span><span class="meta">${total}개</span></summary><div class="selectExportRows">${bodies}</div></details>`;
    }).join('');
  }

  const prevRenderSelectedExport=renderSelectedExport;
  renderSelectedExport=function(){
    const r=prevRenderSelectedExport.apply(this,arguments);
    try{
      const pid=v('exportProject'),category=v('selectExportCategory'),host=document.getElementById('selectExportGroups');
      if(!host||!pid||category!==CT_KIND) return r;
      const entries=(db.characterTimelines||[]).filter(x=>x&&x.project===pid);
      if(!entries.length) return r;
      host.innerHTML=pdfCtSelectionGroupsHtml(pid,entries);
    }catch(_){ }
    return r;
  };

  /* ------------------------------------------------------------------ *
   *  TXT 내보내기 — 관련 인물 · 캐릭터별 타임라인
   * ------------------------------------------------------------------ */
  function pdfCtPlainBody(e){
    if(e&&e.body) return String(e.body);
    return String(e&&e.bodyHtml||'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ');
  }
  function pdfCtEntryTxt(e){
    e=e||{};
    const c=getDoc('characters',e.characterId);
    const ev=e.relatedEventId?getDoc('timeline',e.relatedEventId):null;
    const subs=pdfCtSortedSubs(e);
    let out=`${e.title||'제목 없음'}\n캐릭터: ${pdfCharName(c)}\n시기: ${e.dateLabel||'시기 미정'}\n`;
    if(e.order!==''&&e.order!=null) out+=`순서: ${e.order}\n`;
    out+=`상태: ${e.status||'초안'}\n태그: ${e.tags||'없음'}\n관련 사건: ${ev?(ev.title||'제목 없는 사건'):'없음'}\n\n${pdfCtPlainBody(e)}\n`;
    if(subs.length){
      out+='\n세부 사건:\n';
      subs.forEach((s,i)=>{out+=`${i+1}. ${s.title||'세부 사건'}${s.body?' — '+String(s.body).replace(/\n/g,' / '):''}\n`});
    }
    return out;
  }
  const prevItemText=itemText;
  itemText=function(kind,x){
    if(kind===CT_KIND) return pdfCtEntryTxt(x||{});
    let out=prevItemText.apply(this,arguments);
    if(kind==='timeline'&&x){
      const people=(Array.isArray(x.relatedCharacters)?x.relatedCharacters:[]).filter(r=>r&&r.characterId&&getDoc('characters',r.characterId)).map(r=>{
        const c=getDoc('characters',r.characterId);
        return `- ${pdfCharName(c)}: ${String(r.note||'').trim()||pdfCharDefaultDesc(c)}`;
      });
      if(people.length) out+=`\n관련 인물:\n${people.join('\n')}`;
      const groups=pdfCtLinkedGroups(x);
      if(groups.length) out+=`\n개별 타임라인 연동:\n${groups.map(g=>`- ${pdfCharName(g.character)}: ${g.items.map(e=>e.title||'제목 없음').join(', ')}`).join('\n')}`;
    }
    return out;
  };
  const prevBuildTxt=buildTxt;
  buildTxt=function(pid){
    let out=prevBuildTxt.apply(this,arguments);
    try{
      const groups=pdfCtCharactersWithEntries(pid);
      if(!groups.length) return out;
      const total=groups.reduce((s,g)=>s+g.entries.length,0);
      out+=`\n\n[캐릭터별 타임라인 ${total}개]\n`;
      for(const g of groups){
        out+=`\n## ${pdfCharName(g.character)}\n`;
        g.entries.forEach((e,i)=>{out+=`\n${i+1}. ${pdfCtEntryTxt(e)}\n`});
      }
    }catch(_){ }
    return out;
  };

  /* ------------------------------------------------------------------ *
   *  PDF 인쇄 CSS (흰 종이 · #202027 인쇄 디자인 맞춤)
   * ------------------------------------------------------------------ */
  const prevPdfPrintCss=pdfPrintCss;
  pdfPrintCss=function(){
    let base='';
    try{ base=prevPdfPrintCss.apply(this,arguments)||''; }catch(_){ base=''; }
    return base+`
.pdfStatGraphBlock{margin-top:14px;break-inside:avoid!important;page-break-inside:avoid!important}
.pdfStatGraphBlock h4{font-size:10.4pt;margin:0 0 8px}
.pdfStatGraphLayout{display:table;width:100%;table-layout:fixed;border:1px solid #e0dee4;border-radius:8px;background:#fff;padding:8px 10px;break-inside:avoid!important;page-break-inside:avoid!important}
.pdfStatGraphChart,.pdfStatGraphTableCell{display:table-cell;vertical-align:middle}
.pdfStatGraphChart{width:56%;padding-right:10px;text-align:center}
.pdfStatChartSvg{display:block;width:100%;max-width:430px;height:auto;margin:0 auto;overflow:visible}
.pdfStatGraphTableCell{width:44%}
.pdfStatGraphTable{margin:0!important;font-size:9.2pt;table-layout:fixed}
.pdfStatGraphTable th,.pdfStatGraphTable td{padding:5px 7px}
.pdfStatGraphTable th{width:58%;background:#f3f2f5;text-align:left;font-weight:700;color:#3f3d48;overflow-wrap:anywhere}
.pdfStatGraphTable td{text-align:right;font-weight:760;font-variant-numeric:tabular-nums;white-space:nowrap;background:#fff}
.pdfStatGraphTable tr.pdfStatSummaryRow th,.pdfStatGraphTable tr.pdfStatSummaryRow td{background:#eceaf1;border-top:2px solid #b9b6c4;font-weight:820}
.pdfStatMaxTag{display:inline-block;margin-left:5px;padding:0 4px;border:1px solid #282735;border-radius:4px;font-size:7.2pt;font-weight:800;letter-spacing:.04em;vertical-align:1px;color:#202027}
.pdfStatRankTag{display:inline-block;min-width:20px;margin-left:7px;padding:0 6px;border:1px solid #282735;border-radius:5px;text-align:center;font-weight:850;color:#202027}
.pdfStatGrid{fill:none;stroke:#cdcad6;stroke-width:1.1}
.pdfStatGridOuter{stroke:#8c8898;stroke-width:1.6}
.pdfStatAxis{stroke:#d6d3df;stroke-width:1}
.pdfStatArea{fill:#26315c;fill-opacity:.20;stroke:#26315c;stroke-width:2.4;stroke-linejoin:round}
.pdfStatDot{fill:#1f2a52;stroke:#fff;stroke-width:1.4}
.pdfStatAxisLabel{fill:#2c2b31;font-size:13.5px;font-weight:700;font-family:inherit}
.pdfStatAxisLabel.isMax{fill:#1f2a52;font-weight:800}
.timelinePdfRelatedBlock,.timelinePdfLinkedBlock{margin:12px 0 0;break-inside:avoid!important;page-break-inside:avoid!important}
.timelinePdfRelatedBlock h4,.timelinePdfLinkedBlock h4{font-size:9.8pt;margin:0 0 6px;padding-bottom:4px;border-bottom:1px solid #d8d6dc}
.timelinePdfRelatedTable,.timelinePdfLinkedTable{margin:0!important;font-size:9.2pt}
.timelinePdfRelatedTable th,.timelinePdfLinkedTable th{width:26%;background:#f3f2f5;text-align:left;overflow-wrap:anywhere}
.pdfDocExtras{margin-top:16px}
.ctPdfSection>.ctPdfCharacterGroup{margin:0 0 18px}
.ctPdfCharacterHead{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;font-size:12pt;font-weight:820;line-height:1.35;margin:14px 0 8px;padding:6px 10px;border-left:4px solid #282735;background:#f3f2f5;break-after:avoid!important;page-break-after:avoid!important}
.ctPdfCharacterHead .ctPdfCharacterMeta{font-size:8.8pt;font-weight:600;color:#55535e}
.ctPdfCharacterHead .ctPdfCharacterCount{margin-left:auto;font-size:8.8pt;font-weight:600;color:#777582}
.ctPdfEntry>.metaTable,.ctPdfEntry>.pdfImage{break-inside:avoid!important;page-break-inside:avoid!important}
.ctPdfEntry .pdfImage img{max-height:440px}
.ctPdfSubBlock{break-inside:auto!important;page-break-inside:auto!important}
`;
  };

  window.csPdfCharacterExtras={
    STAT_KIND:CT_KIND,
    pdfCharName,pdfCharDefaultDesc,
    pdfStatItems,pdfStatTotal,pdfStatRank,pdfStatRadarSvg,pdfStatGraphHtml,
    pdfTimelineRelatedHtml,pdfTimelineLinkedHtml,pdfTimelineExtrasHtml,
    pdfCtEntryHtml,pdfCtSubeventsHtml,pdfCtCharactersWithEntries,pdfCtProjectSectionHtml,
    pdfCtSelectionGroupsHtml,pdfCtEntryTxt
  };
})();
