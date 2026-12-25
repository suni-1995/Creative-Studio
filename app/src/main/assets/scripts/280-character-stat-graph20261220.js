
(function(){
  if(window.csCharacterStatGraph)return;
  const STAT_COUNT=6;
  const STAT_BASE=100;
  const STAT_POINT_CAP=99999;
  const FALLBACK_RANK='F';
  const RANK_ROWS=[[600,'S'],[500,'A'],[400,'B'],[300,'C'],[200,'D'],[100,'E']];

  function statNumber(raw){
    const txt=String(raw==null?'':raw).replace(/,/g,'').trim();
    let n=Number(txt);
    if(!txt||!Number.isFinite(n)||n<0)n=0;
    n=Math.round(n);
    if(n>STAT_POINT_CAP)n=STAT_POINT_CAP;
    return n;
  }
  function statRankForTotal(total){
    const t=Number(total)||0;
    for(const [min,rank] of RANK_ROWS)if(t>=min)return rank;
    return FALLBACK_RANK;
  }
  function statTotalOf(items){
    return (items||[]).reduce((sum,it)=>sum+statNumber(it&&it.value),0);
  }
  function normalizeStatItems(graph){
    if(!graph)return null;
    const raw=Array.isArray(graph)?graph:(Array.isArray(graph.items)?graph.items:null);
    if(!raw||!raw.length)return null;
    const out=[];
    for(let i=0;i<STAT_COUNT;i++){
      const it=raw[i]&&typeof raw[i]==='object'?raw[i]:{};
      let name=String(it.name==null?'':it.name).trim().slice(0,24);
      if(!name)name='능력치 '+(i+1);
      out.push({name,value:statNumber(it.value)});
    }
    return out;
  }
  function statItemsOf(character){
    if(!character||!character.statGraph)return null;
    return normalizeStatItems(character.statGraph);
  }
  function shortStatName(name){
    const chars=Array.from(String(name||''));
    return chars.length>5?chars.slice(0,4).join('')+'…':chars.join('');
  }
  function statRadarSvg(items){
    const list=normalizeStatItems({items})||[];
    const W=300,H=272,cx=150,cy=134,R=82;
    const pointAt=(i,r)=>{const a=(-90+i*60)*Math.PI/180;return [cx+r*Math.cos(a),cy+r*Math.sin(a)]};
    const polygonAt=r=>[0,1,2,3,4,5].map(i=>pointAt(i,r).map(n=>n.toFixed(2)).join(',')).join(' ');
    const rings=[0.25,0.5,0.75].map(l=>`<polygon class="characterStatGridLine" points="${polygonAt(R*l)}"/>`).join('')
      +`<polygon class="characterStatGridLine outer" points="${polygonAt(R)}"/>`;
    const axes=[0,1,2,3,4,5].map(i=>{const [x,y]=pointAt(i,R);return `<line class="characterStatAxis" x1="${cx}" y1="${cy}" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}"/>`}).join('');
    const clamped=list.map(it=>Math.max(0,Math.min(STAT_BASE,it.value)));
    const vertex=list.map((it,i)=>pointAt(i,R*clamped[i]/STAT_BASE));
    const area=`<polygon class="characterStatArea" points="${vertex.map(p=>p.map(n=>n.toFixed(2)).join(',')).join(' ')}"/>`;
    const dots=list.map((it,i)=>{
      const [x,y]=vertex[i];
      return `<circle class="characterStatDot${it.value>STAT_BASE?' max':''}" data-stat-index="${i}" data-stat-value="${it.value}" data-stat-clamped="${clamped[i]}" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${it.value>STAT_BASE?4.2:3.4}"/>`;
    }).join('');
    const labels=list.map((it,i)=>{
      const [x,y]=pointAt(i,R+17);
      const anchor=Math.abs(x-cx)<6?'middle':(x>cx?'start':'end');
      const ty=y+(i===0?-2:(i===3?8:3));
      return `<text class="characterStatAxisLabel${it.value>STAT_BASE?' max':''}" data-stat-index="${i}" x="${x.toFixed(2)}" y="${ty.toFixed(2)}" text-anchor="${anchor}">${esc(shortStatName(it.name))}</text>`;
    }).join('');
    return `<svg class="characterStatChart" viewBox="0 0 ${W} ${H}" role="img" aria-label="능력치 육각형 그래프"><title>능력치 육각형 그래프</title>${rings}${axes}${area}${dots}${labels}</svg>`;
  }
  function statRankBadgeHtml(rank,extraClass){
    const cls='characterStatRankBadge'+(rank===FALLBACK_RANK?' rank-low':'')+(extraClass?' '+extraClass:'');
    return `<span class="${cls}" data-stat-rank-badge>${esc(rank)}</span>`;
  }
  function statSectionHtml(character){
    const items=statItemsOf(character);
    const id=esc(character&&character.id||'');
    if(!items){
      return `<div class="detailSection characterStatSection" data-character-stat-section="empty">
        <div class="characterStatHead"><div class="detailLabel">능력치 그래프</div></div>
        <button type="button" class="characterStatAddBtn" data-stat-add-button onclick="openStatGraphEditor('${id}')">능력치 그래프 추가</button>
      </div>`;
    }
    const total=statTotalOf(items);
    const rank=statRankForTotal(total);
    const legend=items.map((it,i)=>{
      const isMax=it.value>STAT_BASE;
      return `<div class="characterStatLegendRow" data-stat-row-index="${i}">
        <span class="characterStatLegendName" title="${esc(it.name)}">${esc(it.name)}</span>
        <span class="characterStatLegendVal${isMax?' isMax':''}">${isMax?'<span class="characterStatMaxTag">MAX</span>':''}<span data-stat-legend-value="${it.value}">${esc(String(it.value))}</span></span>
      </div>`;
    }).join('');
    return `<div class="detailSection characterStatSection" data-character-stat-section="graph" data-stat-total="${total}" data-stat-rank="${rank}">
      <div class="characterStatHead">
        <div class="detailLabel">능력치 그래프</div>
        <div class="characterStatActions">
          <button type="button" data-stat-edit onclick="openStatGraphEditor('${id}')">수정</button>
          <button type="button" data-stat-remove onclick="removeStatGraph('${id}')">그래프 제거</button>
        </div>
      </div>
      <div class="characterStatCard">
        <div class="characterStatTop">
          <div class="characterStatTotal"><span>총합</span><b data-stat-total-value>${esc(String(total))}</b></div>
          <div class="characterStatRank"><span class="characterStatRankLabel">종합 랭크</span>${statRankBadgeHtml(rank)}</div>
        </div>
        <div class="characterStatChartWrap">${statRadarSvg(items)}</div>
        <div class="characterStatLegend">${legend}</div>
      </div>
    </div>`;
  }
  function injectCharacterStatSection(characterId){
    const card=document.getElementById('modalCard');if(!card)return;
    const character=getDoc('characters',characterId);if(!character)return;
    const sections=[...card.querySelectorAll('.detailSection')];
    const basic=sections.find(el=>el.querySelector('.detailLabel')?.textContent.trim()==='기본 정보');
    if(!basic)return;
    card.querySelectorAll('[data-character-stat-section]').forEach(el=>el.remove());
    const host=document.createElement('div');
    host.innerHTML=statSectionHtml(character).trim();
    const section=host.firstElementChild;
    if(section)basic.insertAdjacentElement('afterend',section);
  }
  function defaultEditorItems(character){
    const existing=statItemsOf(character);
    if(existing)return existing;
    return Array.from({length:STAT_COUNT},(_,i)=>({name:'',value:50}));
  }
  function statEditorPreviewHtml(items){
    const total=statTotalOf(items);
    const rank=statRankForTotal(total);
    return `<div class="characterStatTotal"><span>총합</span><b data-stat-preview-total>${esc(String(total))}</b></div>
      <div class="characterStatRank"><span class="characterStatRankLabel">종합 랭크</span>${statRankBadgeHtml(rank)}</div>`;
  }
  window.updateStatEditorPreview=function(){
    const host=document.getElementById('characterStatEditorRows');if(!host)return;
    const rows=[...host.querySelectorAll('.characterStatEditorRow')];
    const items=rows.map((row,i)=>{
      const name=row.querySelector('.characterStatNameInput')?.value.trim()||'능력치 '+(i+1);
      const value=statNumber(row.querySelector('.characterStatValueInput')?.value);
      const badge=row.querySelector('.characterStatEditorBadge');
      if(badge){const isMax=value>STAT_BASE;badge.classList.toggle('max',isMax);badge.textContent=isMax?'MAX':''}
      return {name,value};
    });
    const preview=document.getElementById('characterStatEditorPreview');
    if(preview)preview.innerHTML=statEditorPreviewHtml(items);
  };
  window.openStatGraphEditor=function(characterId){
    const character=getDoc('characters',characterId);
    if(!character){alert('캐릭터를 찾을 수 없습니다.');return}
    const hasGraph=!!statItemsOf(character);
    const items=defaultEditorItems(character);
    const rows=items.map((it,i)=>`<div class="characterStatEditorRow" data-stat-editor-row="${i}">
      <input type="text" class="characterStatNameInput" maxlength="24" placeholder="능력치 ${i+1} 이름 (예: 힘, 마력)" value="${esc(it.name)}" oninput="updateStatEditorPreview()" aria-label="능력치 ${i+1} 이름">
      <input type="number" class="characterStatValueInput" inputmode="numeric" min="0" max="${STAT_POINT_CAP}" step="1" placeholder="100" value="${esc(String(it.value))}" oninput="updateStatEditorPreview()" aria-label="능력치 ${i+1} 수치">
      <span class="characterStatEditorBadge${it.value>STAT_BASE?' max':''}" aria-hidden="true">${it.value>STAT_BASE?'MAX':''}</span>
    </div>`).join('');
    openModal(`<div class="stack characterStatEditor" data-stat-editor="${esc(characterId)}">
      <div><h2>능력치 그래프</h2><div class="meta">${esc(character.name||'캐릭터')} · 6개 능력치의 이름과 수치를 자유롭게 정하세요.</div></div>
      <div class="note characterStatEditorNote">100이 표준 기준입니다. 100을 넘으면 그래프 꼭짓점은 100 위치(MAX)에 고정되고, 총합 랭크는 실제 입력 수치의 합으로 계산됩니다.</div>
      <div class="characterStatEditorPreview" id="characterStatEditorPreview">${statEditorPreviewHtml(items)}</div>
      <div class="characterStatEditorRows" id="characterStatEditorRows">${rows}</div>
      <div class="characterStatEditorLegendNote">총합 랭크 기준 · 600 S / 500 A / 400 B / 300 C / 200 D / 100 E (100 미만 F)</div>
      <div class="right">
        ${hasGraph?`<button type="button" class="danger" onclick="removeStatGraph('${esc(characterId)}')">그래프 제거</button>`:''}
        <button type="button" onclick="viewDoc('characters','${esc(characterId)}')">취소</button>
        <button type="button" class="primary" onclick="saveStatGraph('${esc(characterId)}')">저장</button>
      </div>
    </div>`);
    const card=document.getElementById('modalCard');if(card)card.scrollTop=0;
    window.updateStatEditorPreview();
  };
  function readStatEditorItems(){
    const rows=[...document.querySelectorAll('#characterStatEditorRows .characterStatEditorRow')];
    if(!rows.length)return null;
    const items=[];
    for(let i=0;i<STAT_COUNT;i++){
      const row=rows[i];
      let name=row?row.querySelector('.characterStatNameInput')?.value.trim():'';
      if(!name)name='능력치 '+(i+1);
      const value=statNumber(row?row.querySelector('.characterStatValueInput')?.value:0);
      items.push({name:name.slice(0,24),value});
    }
    return items;
  }
  window.saveStatGraph=function(characterId){
    const character=getDoc('characters',characterId);
    if(!character){alert('캐릭터를 찾을 수 없습니다.');return}
    const items=readStatEditorItems();
    if(!items||items.length!==STAT_COUNT){alert('능력치 6개를 입력해 주세요.');return}
    character.statGraph={items:items.map(it=>({name:it.name,value:it.value}))};
    character.updated=Date.now();
    persist();
    try{if(typeof renderCharacters==='function')renderCharacters()}catch(_){ }
    viewDoc('characters',characterId);
  };
  window.removeStatGraph=function(characterId){
    const character=getDoc('characters',characterId);
    if(!character||!character.statGraph)return;
    if(typeof confirm==='function'&&!confirm('능력치 그래프를 제거할까요?\n\n캐릭터의 다른 내용은 그대로 유지됩니다.'))return;
    delete character.statGraph;
    character.updated=Date.now();
    persist();
    try{if(typeof renderCharacters==='function')renderCharacters()}catch(_){ }
    viewDoc('characters',characterId);
  };

  const style=document.createElement('style');
  style.id='characterStatGraphStyles20261220';
  style.textContent=`
    .characterStatSection{--statStroke:color-mix(in srgb,var(--theme) 68%,var(--ink));--statFill:color-mix(in srgb,var(--theme) 26%,transparent);padding-top:13px}
    .characterStatHead{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px}
    .characterStatHead .detailLabel{margin-bottom:0}
    .characterStatActions{display:flex;gap:6px;flex-wrap:wrap}
    .characterStatActions button{min-height:36px;padding:5px 11px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--muted);font-size:12px;font-weight:750}
    .characterStatActions button:active{background:var(--soft);color:var(--ink)}
    .characterStatAddBtn{width:100%;min-height:46px;border:1px dashed color-mix(in srgb,var(--theme) 55%,var(--line));border-radius:13px;background:color-mix(in srgb,var(--theme) 7%,var(--card));color:var(--ink);font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 12px}
    .characterStatAddBtn:before{content:'＋';font-size:17px;color:var(--theme);font-weight:900}
    .characterStatAddBtn:active{background:color-mix(in srgb,var(--theme) 14%,var(--card))}
    .characterStatCard{--statStroke:color-mix(in srgb,var(--theme) 68%,var(--ink));--statFill:color-mix(in srgb,var(--theme) 26%,transparent);border:1px solid var(--line);border-radius:16px;background:color-mix(in srgb,var(--card) 88%,var(--soft));padding:12px 12px 14px;display:grid;gap:10px;min-width:0}
    .characterStatTop{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
    .characterStatTotal{display:flex;align-items:baseline;gap:6px;color:var(--muted);font-size:12px;font-weight:750}
    .characterStatTotal b{color:var(--ink);font-size:20px;font-weight:900;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
    .characterStatRank{display:inline-flex;align-items:center;gap:7px}
    .characterStatRankBadge{min-width:42px;height:42px;padding:0 10px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;font-weight:950;font-size:20px;letter-spacing:-.02em;color:var(--themeInk);background:var(--theme);border:1px solid color-mix(in srgb,var(--theme) 70%,var(--ink));box-shadow:0 3px 12px color-mix(in srgb,var(--theme) 26%,transparent)}
    .characterStatRankBadge.rank-low{background:var(--soft);color:var(--muted);border-color:var(--line);box-shadow:none}
    .characterStatRankLabel{font-size:10.5px;font-weight:750;color:var(--muted);line-height:1.2}
    .characterStatChartWrap{display:flex;justify-content:center;padding:0}
    .characterStatChart{width:min(100%,300px);height:auto;display:block;overflow:visible}
    .characterStatGridLine{fill:none;stroke:var(--line);stroke-width:1}
    .characterStatGridLine.outer{stroke:color-mix(in srgb,var(--muted) 58%,var(--line));stroke-width:1.4}
    .characterStatAxis{stroke:var(--line);stroke-width:1}
    .characterStatArea{fill:var(--statFill);stroke:var(--statStroke);stroke-width:2.2;stroke-linejoin:round}
    .characterStatDot{fill:var(--statStroke);stroke:var(--card);stroke-width:1.6}
    .characterStatAxisLabel{fill:var(--muted);font-size:10.5px;font-weight:750;font-family:inherit}
    .characterStatAxisLabel.max{fill:var(--statStroke);font-weight:850}
    .characterStatLegend{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;min-width:0}
    .characterStatLegendRow{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;padding:7px 9px;border:1px solid var(--line);border-radius:10px;background:var(--card)}
    .characterStatLegendName{font-size:12px;font-weight:750;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
    .characterStatLegendVal{font-size:12px;font-weight:800;color:var(--muted);white-space:nowrap;flex:0 0 auto;display:inline-flex;align-items:center;gap:4px;font-variant-numeric:tabular-nums}
    .characterStatLegendVal.isMax{color:var(--statStroke)}
    .characterStatMaxTag{display:inline-block;padding:1px 5px;border-radius:6px;background:var(--theme);color:var(--themeInk);font-size:9.5px;font-weight:900;letter-spacing:.02em;line-height:1.45}
    .characterStatEditor{display:grid;gap:12px}
    .characterStatEditorNote{font-size:12px}
    .characterStatEditorPreview{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
    .characterStatEditorRows{display:grid;gap:8px}
    .characterStatEditorRow{display:grid;grid-template-columns:minmax(0,1fr) 92px 44px;gap:7px;align-items:center}
    .characterStatEditorRow input{margin:0;min-width:0}
    .characterStatEditorRow .characterStatValueInput{text-align:right;font-variant-numeric:tabular-nums}
    .characterStatEditorBadge{width:44px;text-align:center;font-size:10.5px;font-weight:900;color:var(--muted);letter-spacing:.02em}
    .characterStatEditorBadge.max{color:var(--statStroke)}
    .characterStatEditorLegendNote{font-size:11.5px;line-height:1.55;color:var(--muted);font-weight:650}
    @media(max-width:360px){.characterStatEditorRow{grid-template-columns:minmax(0,1fr) 74px 38px;gap:5px}.characterStatEditorBadge{width:38px;font-size:9.5px}.characterStatLegend{grid-template-columns:1fr}}
  `;
  document.head.appendChild(style);

  const baseViewDoc=window.viewDoc;
  window.viewDoc=async function(kind,characterId){
    const result=await baseViewDoc.apply(this,arguments);
    if(kind!=='characters')return result;
    try{injectCharacterStatSection(characterId)}catch(_){ }
    return result;
  };

  window.csCharacterStatGraph={
    STAT_COUNT,STAT_BASE,
    statNumber,statRankForTotal,statTotalOf,normalizeStatItems,statItemsOf,statRadarSvg,statSectionHtml,
    injectCharacterStatSection,updateStatEditorPreview,openStatGraphEditor,saveStatGraph,removeStatGraph,readStatEditorItems
  };
})();
