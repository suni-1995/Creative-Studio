
(function(){
  if(window.csPersonRelationViz)return;
  const MODE_DOCS='docs',MODE_PERSON='person';
  let relationViewMode=MODE_DOCS;
  let selectedCenterId=null;
  let lastPanelProjectId=null;
  let folderInitProjectId=null;
  let collapsedFolders=new Set();
  let searchCollapsed=new Set();
  let lastFolderQuery='';
  let prMutating=false;
  let syncScheduled=false;
  let retryCount=0;
  let prMeasureCtx=undefined;

  function charsInProject(){
    return ((db&&Array.isArray(db.characters))?db.characters:[]).filter(c=>c&&c.project===currentProjectId);
  }
  function projectRelationEntries(){
    return ((db&&Array.isArray(db.characterRelations))?db.characterRelations:[]).filter(r=>r&&r.project===currentProjectId);
  }
  function otherCharId(cid,r){return r.a===cid?r.b:r.a}
  function validTargetCharacter(cid,r){
    const oid=otherCharId(cid,r);
    if(!oid||oid===cid)return null;
    const other=getDoc('characters',oid);
    if(!other||other.project!==r.project)return null;
    return other;
  }
  function validRelationsOf(cid){
    if(!cid)return [];
    return projectRelationEntries().filter(r=>(r.a===cid||r.b===cid)&&validTargetCharacter(cid,r));
  }
  function validProjectRelations(){
    const chars=charsInProject(),ids=new Set(chars.map(c=>c.id));
    return projectRelationEntries().filter(r=>r.a!==r.b&&ids.has(r.a)&&ids.has(r.b)&&getDoc('characters',r.a)&&getDoc('characters',r.b));
  }
  function groupedNeighbors(centerId){
    const map=new Map();
    for(const r of validRelationsOf(centerId)){
      const otherId=otherCharId(centerId,r),other=getDoc('characters',otherId);
      if(!other)continue;
      let g=map.get(otherId);
      if(!g){g={id:otherId,name:String(other.name||'이름 없음'),labels:[],c2n:false,n2c:false,count:0};map.set(otherId,g)}
      const lab=String(r.label==null?'':r.label).trim()||'관계';
      if(!g.labels.includes(lab))g.labels.push(lab);
      if(r.direction==='both'){g.c2n=true;g.n2c=true}
      else if(r.a===centerId)g.c2n=true;
      else g.n2c=true;
      g.count++;
    }
    const list=[...map.values()];
    for(const g of list)g.arrow=(g.c2n&&g.n2c)?'↔':(g.c2n?'→':'←');
    return list;
  }
  function prShort(text,max){
    const chars=Array.from(String(text==null?'':text).trim());
    const limit=Math.max(1,Number(max)||6);
    if(chars.length<=limit)return chars.join('');
    return chars.slice(0,limit-1).join('')+'…';
  }

  /* ===== 캐릭터 그룹(폴더): 캐릭터 탭(fix25) 정렬 규칙 재현 ===== */
  function charGroupName(c){return String((c&&c.group)||'').trim()}
  function rawCharGroups(){
    return ((db&&Array.isArray(db.characterGroups))?db.characterGroups:[])
      .filter(g=>g&&g.project===currentProjectId&&String(g.name||'').trim())
      .slice().sort((a,b)=>(a.created||0)-(b.created||0));
  }
  function charFolders(){
    const groups=rawCharGroups();
    const chars=charsInProject();
    const out=[];
    const known=new Set();
    for(const g of groups){
      const name=String(g.name||'');
      const trimmed=name.trim();
      if(!trimmed||known.has(trimmed))continue;
      known.add(trimmed);
      out.push({key:'g:'+g.id,label:name,group:g,name:name,matchName:name});
    }
    const orphanNames=[];
    const seenOrphan=new Set();
    for(const c of chars){
      const nm=charGroupName(c);
      if(!nm||known.has(nm)||seenOrphan.has(nm))continue;
      seenOrphan.add(nm);
      orphanNames.push(nm);
    }
    orphanNames.sort((a,b)=>a.localeCompare(b,'ko'));
    for(const nm of orphanNames)out.push({key:'name:'+nm,label:nm,group:null,name:nm,matchName:nm,orphan:true});
    if(chars.some(c=>!charGroupName(c)))out.push({key:'__none',label:'미분류',group:null,name:'',matchName:'',none:true});
    return out;
  }
  function charsForFolder(folder){
    const chars=charsInProject();
    if(folder.key==='__none')return chars.filter(c=>!charGroupName(c));
    const target=String(folder.matchName||'');
    return chars.filter(c=>String(c.group||'').trim()===target);
  }
  function charOrderNumber(c){
    const raw=c?c.displayOrder:null;
    if(raw===null||raw===undefined||raw==='')return Infinity;
    const n=Number(raw);
    return Number.isFinite(n)?n:Infinity;
  }
  function sortCharsInFolder(items){
    return items.map((c,i)=>({c,i})).sort((A,B)=>{
      const da=charOrderNumber(A.c),dbn=charOrderNumber(B.c);
      if(da!==dbn)return da<dbn?-1:1;
      const ca=Number(A.c.created||0),cb=Number(B.c.created||0);
      if(ca!==cb)return ca-cb;
      return A.i-B.i;
    }).map(x=>x.c);
  }
  function orderedCharFolders(){
    const defs=charFolders();
    if(!defs.length)return defs;
    const mode=(typeof v==='function'?v('charactersSort'):'')||'latest';
    const byName=(a,b)=>String(a.label||'').localeCompare(String(b.label||''),'ko');
    if(mode==='manual'){
      const p=((db&&Array.isArray(db.projects))?db.projects:[]).find(x=>x.id===currentProjectId);
      const saved=(p&&p.categoryGroupOrder&&Array.isArray(p.categoryGroupOrder.characters))?p.categoryGroupOrder.characters:[];
      const m=new Map(defs.map(d=>[d.key,d]));
      const out=[];
      const used=new Set();
      for(const k of saved){if(k==='__none')continue;const d=m.get(k);if(d&&!used.has(d.key)){out.push(d);used.add(d.key)}}
      for(const d of defs){if(!used.has(d.key)&&d.key!=='__none'){out.push(d);used.add(d.key)}}
      const none=defs.find(d=>d.key==='__none'&&!used.has(d.key));
      if(none)out.push(none);
      return out;
    }
    const stamp=d=>{
      if(d.group)return Number(d.group.updated||d.group.created||0);
      const items=charsForFolder(d);
      if(!items.length)return 0;
      const times=items.map(x=>Number(x.updated||x.created||0));
      return mode==='oldest'?Math.min(...times):Math.max(...times);
    };
    return defs.slice().sort((a,b)=>{
      if(a.key==='__none'&&b.key!=='__none')return 1;
      if(b.key==='__none'&&a.key!=='__none')return -1;
      if(mode==='name')return byName(a,b);
      const av=stamp(a),bv=stamp(b);
      return mode==='oldest'?(av-bv||byName(a,b)):(bv-av||byName(a,b));
    });
  }
  function folderKeyOfChar(c,folders){
    const list=folders||charFolders();
    const nm=charGroupName(c);
    if(!nm){const f=list.find(x=>x.key==='__none');return f?f.key:''}
    const raw=String((c&&c.group)||'');
    const exact=list.find(x=>x.key!=='__none'&&x.matchName===raw);
    if(exact)return exact.key;
    const f=list.find(x=>x.key!=='__none'&&x.matchName===nm);
    return f?f.key:'';
  }
  function prNodeActionAttr(id,action){
    const sid=String(id).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
    const js=action==='open'?`viewDoc('characters','${sid}')`:`prSelectCenter('${sid}')`;
    return `onclick="${esc(js)}" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${esc(js)}}"`;
  }

  /* ===== 그래프: 이름 pill + 화살표, 관계명 글자 없음 ===== */
  function prMeasureText(text,fontPx,weight){
    const s=String(text==null?'':text);
    if(!s)return 0;
    try{
      if(prMeasureCtx===undefined)prMeasureCtx=null;
      if(!prMeasureCtx&&typeof document!=='undefined'&&typeof document.createElement==='function'){
        const cv=document.createElement('canvas');
        if(cv&&typeof cv.getContext==='function'){
          const ctx=cv.getContext('2d');
          if(ctx&&typeof ctx.measureText==='function')prMeasureCtx=ctx;
        }
      }
      if(prMeasureCtx){
        prMeasureCtx.font=`${weight||800} ${fontPx}px Inter, ui-sans-serif, system-ui, sans-serif`;
        const w=prMeasureCtx.measureText(s).width;
        if(Number.isFinite(w)&&w>0)return w;
      }
    }catch(_){ }
    let w=0;
    for(const ch of Array.from(s)){
      const code=ch.codePointAt(0);
      if(ch===' ')w+=fontPx*0.3;
      else if(code>=0x2e80||(code>=0x1100&&code<=0x11ff)||(code>=0x3130&&code<=0x318f)||(code>=0xac00&&code<=0xd7a3)||(code>=0xff00&&code<=0xff60))w+=fontPx*1.0;
      else if(/[A-Z]/.test(ch))w+=fontPx*0.66;
      else if(/[0-9]/.test(ch))w+=fontPx*0.58;
      else w+=fontPx*0.56;
    }
    return w;
  }
  function prFitLabel(name,baseFont,minFont,maxWidth,weight){
    const full=String(name==null?'':name).trim()||'이름 없음';
    let font=baseFont;
    let w=prMeasureText(full,font,weight);
    if(w>maxWidth){
      font=Math.max(minFont,Math.round(baseFont*(maxWidth/w)*10)/10);
      w=prMeasureText(full,font,weight);
    }
    if(w<=maxWidth)return {text:full,font,w,full,truncated:false};
    const chars=Array.from(full);
    let lo=1,hi=chars.length-1,best=0;
    while(lo<=hi){
      const mid=(lo+hi)>>1;
      const cand=chars.slice(0,mid).join('')+'…';
      if(prMeasureText(cand,font,weight)<=maxWidth){best=mid;lo=mid+1}else hi=mid-1;
    }
    const text=best>0?chars.slice(0,best).join('')+'…':'…';
    return {text,font,w:prMeasureText(text,font,weight),full,truncated:true};
  }
  function prGraphSvg(centerId,opts){
    const o=opts||{};
    const compact=!!o.compact;
    const action=o.action==='open'?'open':'select';
    const prefix=(String(o.idPrefix||'prGraph').replace(/[^A-Za-z0-9_-]/g,'')||'prGraph');
    const center=getDoc('characters',centerId);
    if(!center)return '';
    const centerName=String(center.name||'').trim()||'이름 없음';
    const neighbors=groupedNeighbors(centerId);
    const n=neighbors.length;
    const theme={
      centerFont:compact?10.8:12,neighborFont:compact?10.4:11.4,
      centerMinFont:compact?8.6:9.2,neighborMinFont:compact?8.5:9.2,
      nameMax:compact?104:136,
      padX:compact?9:11,minPillW:compact?46:52,
      centerH:compact?28:34,neighborH:compact?26:30,
      gap:compact?20:26,edgePad:compact?2.5:3,
      marker:compact?7.5:8.5,vgapMul:1.5,pad:compact?10:13
    };
    const cFit=prFitLabel(centerName,theme.centerFont,theme.centerMinFont,theme.nameMax,850);
    const cW=Math.max(theme.minPillW,cFit.w+theme.padX*2),cH=theme.centerH;
    const items=neighbors.map(g=>{
      const fit=prFitLabel(g.name,theme.neighborFont,theme.neighborMinFont,theme.nameMax,800);
      const w=Math.max(theme.minPillW,fit.w+theme.padX*2);
      return {g,fit,w,h:theme.neighborH,hw:w/2,hh:theme.neighborH/2,arrow:g.arrow};
    });
    function anglesFor(count){
      if(count<=0)return [];
      if(count===1)return [90];
      if(count===2)return [-90,90];
      return Array.from({length:count},(_,i)=>-90+i*360/count);
    }
    const angles=anglesFor(n);
    const maxHW=items.reduce((m,it)=>Math.max(m,it.hw),0);
    let rx=0,ry=0;
    if(n>0){
      if(n<=2){
        rx=0;
        ry=cH/2+theme.neighborH/2+theme.gap*theme.vgapMul;
      }else if(n<=6){
        rx=Math.max(cW/2+maxHW+theme.gap+6,compact?92:124);
        ry=Math.max(cH/2+theme.neighborH/2+theme.gap+4,compact?56:76);
      }else{
        rx=Math.max(cW/2+maxHW+theme.gap+16,compact?112:144);
        ry=Math.max(cH/2+theme.neighborH/2+theme.gap+6,compact?68:92);
      }
    }
    const place=(rxv,ryv)=>items.map((it,i)=>{
      const deg=angles[i],rad=deg*Math.PI/180;
      return {...it,x:rxv*Math.cos(rad),y:ryv*Math.sin(rad),deg};
    });
    const rectsOverlap=(a,b,gx,gy)=>!(a.x+a.hw+gx<=b.x-b.hw||b.x+b.hw+gx<=a.x-a.hw||a.y+a.hh+gy<=b.y-b.hh||b.y+b.hh+gy<=a.y-a.hh);
    let placed=[];
    if(n>0){
      let attempt=0;
      while(attempt<24){
        placed=place(rx,ry);
        let bad=false;
        const cRect={x:0,y:0,hw:cW/2,hh:cH/2};
        for(const p of placed){if(rectsOverlap(p,cRect,theme.gap,theme.gap)){bad=true;break}}
        if(!bad){
          for(let i=0;i<placed.length&&!bad;i++){
            for(let j=i+1;j<placed.length;j++){
              if(rectsOverlap(placed[i],placed[j],theme.gap,theme.gap+2)){bad=true;break}
            }
          }
        }
        if(!bad)break;
        if(n<=2){ry*=1.14}
        else{rx*=1.12;ry*=1.09}
        attempt++;
      }
    }
    let minX=-cW/2,maxX=cW/2,minY=-cH/2,maxY=cH/2;
    for(const p of placed){
      minX=Math.min(minX,p.x-p.hw);maxX=Math.max(maxX,p.x+p.hw);
      minY=Math.min(minY,p.y-p.hh);maxY=Math.max(maxY,p.y+p.hh);
    }
    const pad=theme.pad;
    const W=Math.max(24,Math.ceil(maxX-minX+pad*2));
    const H=Math.max(24,Math.ceil(maxY-minY+pad*2));
    const tx=pad-minX,ty=pad-minY;
    const marker=(suffix,reverse)=>`<marker id="${prefix}${suffix}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${theme.marker}" markerHeight="${theme.marker}" orient="${reverse?'auto-start-reverse':'auto'}"><path class="prMarkerPath" d="M0,0 L10,5 L0,10 Z"/></marker>`;
    const defs=`<defs>${marker('ArrowEnd',false)}${marker('ArrowStart',true)}</defs>`;
    const edges=placed.map(p=>{
      const dx=p.x,dy=p.y,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
      const cEdge=Math.min((cW/2)/Math.max(Math.abs(ux),1e-6),(cH/2)/Math.max(Math.abs(uy),1e-6));
      const nEdge=Math.min(p.hw/Math.max(Math.abs(ux),1e-6),p.hh/Math.max(Math.abs(uy),1e-6));
      const ep=theme.edgePad;
      let t1=cEdge+ep,t2=len-nEdge-ep;
      if(t2<t1+2){const mid=len/2;t1=Math.max(0,mid-1);t2=Math.min(len,mid+1)}
      const x1=tx+ux*t1,y1=ty+uy*t1,x2=tx+ux*t2,y2=ty+uy*t2;
      const arrow=p.arrow;
      const startAttr=arrow==='→'?'':` marker-start="url(#${prefix}ArrowStart)"`;
      const endAttr=arrow==='←'?'':` marker-end="url(#${prefix}ArrowEnd)"`;
      const fullLabel=p.g.labels.join(' · ');
      const a11y=`${centerName} ${arrow} ${p.g.name} · ${fullLabel}`;
      return `<g class="prEdge" data-pr-neighbor="${esc(p.g.id)}" data-pr-arrow="${arrow}" data-pr-label="${esc(fullLabel)}">
        <title>${esc(a11y)}</title>
        <line class="prEdgeLine${arrow==='↔'?' isBoth':''}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"${startAttr}${endAttr}/>
      </g>`;
    }).join('');
    const neighborNodes=placed.map(p=>{
      const px=tx+p.x,py=ty+p.y;
      return `<g class="prNode prNeighborNode" data-pr-center="${esc(p.g.id)}" tabindex="0" role="button" aria-label="${esc(p.g.name)} 보기" ${prNodeActionAttr(p.g.id,action)}>
        <title>${esc(p.g.name)}</title>
        <rect class="prNodePill" x="${(px-p.hw).toFixed(1)}" y="${(py-p.hh).toFixed(1)}" width="${p.w.toFixed(1)}" height="${p.h.toFixed(1)}" rx="${(p.h/2).toFixed(1)}" ry="${(p.h/2).toFixed(1)}"/>
        <text class="prNodeName" x="${px.toFixed(1)}" y="${py.toFixed(1)}" dy=".35em" text-anchor="middle" font-size="${p.fit.font.toFixed(1)}">${esc(p.fit.text)}</text>
      </g>`;
    }).join('');
    const centerNode=`<g class="prNode prCenterNode" data-pr-center="${esc(centerId)}">
      <title>${esc(centerName)}</title>
      <rect class="prNodePill prCenterPill" x="${(tx-cW/2).toFixed(1)}" y="${(ty-cH/2).toFixed(1)}" width="${cW.toFixed(1)}" height="${cH.toFixed(1)}" rx="${(cH/2).toFixed(1)}" ry="${(cH/2).toFixed(1)}"/>
      <text class="prNodeName prCenterName" x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" dy=".35em" text-anchor="middle" font-size="${cFit.font.toFixed(1)}">${esc(cFit.text)}</text>
    </g>`;
    const aria=`${centerName} 기준 인물 관계 그래프`;
    return `<svg class="prGraphSvg${compact?' compact':''}" viewBox="0 0 ${W} ${H}" style="max-width:${W}px" role="img" aria-label="${esc(aria)}" data-pr-graph-center="${esc(centerId)}" data-pr-graph-width="${W}" data-pr-graph-height="${H}" preserveAspectRatio="xMidYMid meet">${defs}${edges}${centerNode}${neighborNodes}</svg>`;
  }
  /* legacy: 관계 수 내림차순 정렬(새 폴더 목록에서는 캐릭터 탭 정렬 기준을 씀) */
  function sortedCharacters(chars){
    const countMap=new Map();
    for(const c of chars)countMap.set(c.id,validRelationsOf(c.id).length);
    return chars.slice().sort((a,b)=>{
      const ca=countMap.get(a.id)||0,cb=countMap.get(b.id)||0;
      if((ca>0)!==(cb>0))return ca>0?-1:1;
      if(ca!==cb)return cb-ca;
      return String(a.name||'').localeCompare(String(b.name||''),'ko');
    });
  }
  function personCountText(){
    const rels=validProjectRelations();
    const involved=new Set();
    for(const r of rels){involved.add(r.a);involved.add(r.b)}
    return `인물관계 등록 캐릭터 ${involved.size}명 · 관계 ${rels.length}개`;
  }
  function revealGraphCard(){
    if(typeof requestAnimationFrame!=='function')return;
    requestAnimationFrame(()=>{
      const card=document.getElementById('prGraphCard');
      if(!card||typeof card.getBoundingClientRect!=='function')return;
      const r=card.getBoundingClientRect();
      const vh=window.innerHeight||document.documentElement.clientHeight||0;
      if(!vh||!r.height)return;
      if(r.top<0||r.top>vh*0.72||r.bottom<80){
        try{card.scrollIntoView({behavior:'smooth',block:'start'})}catch(_){try{card.scrollIntoView()}catch(__){}}
      }
    });
  }
  function panelHtml(){
    if(lastPanelProjectId!==currentProjectId){
      lastPanelProjectId=currentProjectId;
      selectedCenterId=null;
      folderInitProjectId=null;
      collapsedFolders=new Set();
      searchCollapsed=new Set();
      lastFolderQuery='';
    }
    const chars=charsInProject();
    if(!chars.length)return `<div class="empty prEmptyState">이 프로젝트에 등록된 캐릭터가 없습니다.</div>`;
    const relsAll=validProjectRelations();
    const rawQ=typeof v==='function'?String(v('relationsSearch')||''):'';
    const q=rawQ.trim().toLowerCase();
    const searching=!!q;
    const folders=orderedCharFolders().map(def=>{
      const all=charsForFolder(def);
      const matched=q?all.filter(c=>String(c.name||'').toLowerCase().includes(q)):all;
      return {def,all,items:sortCharsInFolder(matched)};
    });
    const visible=folders.filter(f=>searching?f.items.length>0:true);
    const flat=[];
    for(const f of visible)for(const c of f.items)flat.push({c,folder:f.def});
    if(!flat.length){
      return `<div class="prFolderList prFolderListEmpty" id="prFolderList" role="tablist" aria-label="기준 인물 선택"><span class="prChipEmpty meta">검색 결과가 없습니다.</span></div>`;
    }
    let centerEntry=flat.find(e=>e.c.id===selectedCenterId)||null;
    if(!centerEntry){centerEntry=flat[0];selectedCenterId=centerEntry.c.id}
    const centerId=centerEntry.c.id;
    const centerFolderKey=centerEntry.folder.key;
    if(folderInitProjectId!==currentProjectId){
      folderInitProjectId=currentProjectId;
      collapsedFolders=new Set();
      for(const f of folders){if(f.def.key!==centerFolderKey)collapsedFolders.add(f.def.key)}
      collapsedFolders.delete(centerFolderKey);
    }
    if(q!==lastFolderQuery){lastFolderQuery=q;searchCollapsed=new Set()}
    const centerName=String(centerEntry.c.name||'이름 없음');
    let graphCardHtml='';
    if(!relsAll.length){
      graphCardHtml=`<div class="prEmptyCard" id="prGraphCard"><div class="meta"><b>이 프로젝트에 등록된 인물 관계가 없습니다.</b></div><div class="meta">캐릭터 상세 화면의 '인물 관계 관리'에서 관계를 추가할 수 있어요.</div></div>`;
    }else{
      const rels=validRelationsOf(centerId);
      const rows=rels.map(r=>personRelationDisplay(centerId,r)).filter(Boolean).join('');
      const graph=prGraphSvg(centerId,{compact:false,idPrefix:'prPanel',action:'select'});
      const relationBlock=rels.length
        ?`<div class="personRelationList prRelationRows">${rows}</div>`
        :`<div class="meta prNoCenterRel">${esc(centerName)}에게 등록된 인물 관계가 없습니다.</div>`;
      graphCardHtml=`<div class="prGraphCard" id="prGraphCard" data-pr-center-id="${esc(centerId)}">
        <div class="prGraphHead"><b class="prGraphTitle">${esc(centerName)} 기준 인물 관계 · ${rels.length}개</b></div>
        <div class="prGraphWrap">${graph}</div>
        ${rels.length?'<div class="prGraphHint meta">노드를 누르면 그 인물을 기준으로 관계를 볼 수 있어요.</div>':''}
        ${relationBlock}
      </div>`;
    }
    const folderHtml=visible.map(f=>{
      const def=f.def;
      const isOpen=searching?!searchCollapsed.has(def.key):!collapsedFolders.has(def.key);
      const hasActive=f.items.some(c=>c.id===centerId);
      const keyEnc=encodeURIComponent(def.key);
      const chips=f.items.map(c=>{
        const active=c.id===centerId;
        return `<button type="button" class="prChip${active?' active':''}" data-pr-center="${esc(c.id)}" data-pr-folder-key="${esc(def.key)}" role="tab" aria-selected="${active?'true':'false'}" onclick="prSelectCenter('${esc(c.id)}',1)">${esc(c.name||'이름 없음')}</button>`;
      }).join('');
      const folderBlock=`<div class="prFolder${isOpen?' open':''}${hasActive?' has-active':''}" data-pr-folder="${esc(def.key)}">
        <button type="button" class="prFolderHead" data-pr-folder-toggle="${esc(def.key)}" aria-expanded="${isOpen?'true':'false'}" onclick="prToggleFolder('${keyEnc}')">
          <span class="prFolderChevron" aria-hidden="true">▾</span> <span class="prFolderName">${esc(def.label)}</span> <span class="prFolderCount">· ${f.items.length}명</span>
        </button>
        ${isOpen?`<div class="prFolderBody" role="none">${chips||'<span class="prFolderEmpty meta">캐릭터 없음</span>'}</div>`:''}
      </div>`;
      return def.key===centerFolderKey?`${folderBlock}\n${graphCardHtml}`:folderBlock;
    }).join('');
    return `<div class="prFolderList" id="prFolderList" role="tablist" aria-label="기준 인물 선택">${folderHtml}</div>`;
  }
  function applyChrome(){
    const host=document.getElementById('projectRelations');
    if(!host)return;
    const person=relationViewMode===MODE_PERSON;
    host.classList.toggle('prPersonMode',person);
    const bar=host.querySelector(':scope > .prModeTabs');
    if(bar){
      bar.querySelectorAll('.prModeTab').forEach(btn=>{
        const on=(btn.getAttribute('data-pr-mode')===MODE_PERSON)===person;
        btn.classList.toggle('active',on);
        btn.setAttribute('aria-selected',on?'true':'false');
      });
    }
    const toolbar=host.querySelector(':scope > .toolbar');
    if(toolbar){
      const h3=toolbar.querySelector('h3');
      if(h3){
        if(!toolbar.dataset.prOrigH3)toolbar.dataset.prOrigH3=h3.textContent;
        const wanted=person?'인물관계':(toolbar.dataset.prOrigH3||'관계도 / 조직도');
        if(h3.textContent!==wanted)h3.textContent=wanted;
      }
      const newBtn=toolbar.querySelector('button.primary');
      if(newBtn){
        const disp=person?'none':'';
        if(newBtn.style.display!==disp)newBtn.style.display=disp;
      }
    }
    const countEl=document.getElementById('relationsCount');
    if(person&&countEl){
      const t=personCountText();
      if(countEl.textContent!==t)countEl.textContent=t;
    }
    const search=document.getElementById('relationsSearch');
    if(search){
      if(!search.dataset.prOrigPh)search.dataset.prOrigPh=search.getAttribute('placeholder')||'관계 검색...';
      const ph=person?'인물 이름 검색…':search.dataset.prOrigPh;
      if(search.getAttribute('placeholder')!==ph)search.setAttribute('placeholder',ph);
    }
    const list=host.querySelector('#relationsList');
    if(list){const disp=person?'none':'';if(list.style.display!==disp)list.style.display=disp}
    const more=host.querySelector('#relationsMore');
    if(more){const disp=person?'none':'';if(more.style.display!==disp)more.style.display=disp}
    const panel=host.querySelector('#personRelationVizPanel');
    if(panel){const disp=person?'grid':'none';if(panel.style.display!==disp)panel.style.display=disp}
  }
  function withInternalMutation(fn){
    prMutating=true;
    try{return fn()}
    finally{setTimeout(()=>{prMutating=false},0)}
  }
  function ensurePanel(host){
    let panel=host.querySelector('#personRelationVizPanel');
    if(!panel){
      panel=document.createElement('div');
      panel.id='personRelationVizPanel';
      panel.className='prPanel';
      host.appendChild(panel);
    }
    return panel;
  }
  function renderPersonPanelSafe(){
    const host=document.getElementById('projectRelations');
    if(!host)return;
    withInternalMutation(()=>{
      ensurePanel(host);
      const panel=host.querySelector('#personRelationVizPanel');
      if(panel)panel.innerHTML=panelHtml();
      applyChrome();
    });
  }
  function syncChrome(){
    const host=document.getElementById('projectRelations');
    if(!host)return;
    const row=host.querySelector('.relationsFilterRow2026');
    if(!row){
      if((document.getElementById('relationsSearch')||host.querySelector('.toolbar'))&&retryCount<40){
        retryCount++;
        setTimeout(()=>{retryCount=0;scheduleSync()},40);
      }
      return;
    }
    retryCount=0;
    withInternalMutation(()=>{
      let bar=host.querySelector(':scope > .prModeTabs');
      if(!bar){
        bar=document.createElement('div');
        bar.className='prModeTabs';
        bar.setAttribute('role','tablist');
        bar.setAttribute('aria-label','관계도 화면 전환');
        bar.innerHTML=`<button type="button" class="prModeTab" role="tab" data-pr-mode="docs" onclick="prSetRelationMode('docs')">관계/조직도</button><button type="button" class="prModeTab" role="tab" data-pr-mode="person" onclick="prSetRelationMode('person')">인물관계</button>`;
      }
      if(bar.parentElement!==host||bar.previousElementSibling!==row)row.insertAdjacentElement('afterend',bar);
      const panel=ensurePanel(host);
      applyChrome();
      if(relationViewMode===MODE_PERSON){
        panel.innerHTML=panelHtml();
        const countEl=document.getElementById('relationsCount');
        if(countEl){
          const t=personCountText();
          if(countEl.textContent!==t)countEl.textContent=t;
        }
      }
    });
  }
  function scheduleSync(){
    if(syncScheduled)return;
    syncScheduled=true;
    const run=()=>{syncScheduled=false;try{syncChrome()}catch(_){}};
    if(typeof queueMicrotask==='function')queueMicrotask(run);
    else Promise.resolve().then(run);
    setTimeout(run,0);
  }

  window.prToggleFolder=function(keyEnc){
    let key='';
    try{key=decodeURIComponent(String(keyEnc==null?'':keyEnc))}catch(_){key=String(keyEnc==null?'':keyEnc)}
    if(!key)return;
    const rawQ=typeof v==='function'?String(v('relationsSearch')||''):'';
    const searching=!!rawQ.trim();
    const set=searching?searchCollapsed:collapsedFolders;
    if(set.has(key))set.delete(key);else set.add(key);
    renderPersonPanelSafe();
  };
  window.prSetRelationMode=function(mode){
    const next=mode===MODE_PERSON?MODE_PERSON:MODE_DOCS;
    relationViewMode=next;
    const search=document.getElementById('relationsSearch');
    if(search)search.value='';
    try{resetLimit('relations')}catch(_){}
    if(next===MODE_PERSON){
      renderPersonPanelSafe();
      const c=document.getElementById('relationsCount');
      if(c)c.textContent=personCountText();
    }else{
      withInternalMutation(()=>{applyChrome()});
      try{window.renderRelations()}catch(_){}
    }
  };
  window.prSelectCenter=function(id,reveal){
    if(!id)return;
    const c=getDoc('characters',id);
    if(!c)return;
    selectedCenterId=id;
    lastPanelProjectId=currentProjectId;
    try{
      const key=folderKeyOfChar(c);
      if(key){collapsedFolders.delete(key);searchCollapsed.delete(key)}
    }catch(_){}
    const host=document.getElementById('projectRelations');
    if(!host)return;
    withInternalMutation(()=>{
      const panel=ensurePanel(host);
      panel.innerHTML=panelHtml();
      applyChrome();
    });
    if(reveal)revealGraphCard();
  };

  const prevRenderRelations=window.renderRelations;
  window.renderRelations=function(){
    if(relationViewMode===MODE_PERSON){
      const host=document.getElementById('projectRelations');
      if(host&&host.querySelector('.relationsFilterRow2026'))syncChrome();
      else renderPersonPanelSafe();
      return;
    }
    withInternalMutation(()=>{applyChrome()});
    return typeof prevRenderRelations==='function'?prevRenderRelations.apply(this,arguments):undefined;
  };

  function injectDetailViz(characterId){
    const card=document.getElementById('modalCard');
    if(!card)return;
    const sections=[...card.querySelectorAll('.detailSection')];
    const target=sections.find(sec=>{
      const lbl=sec.querySelector('.detailLabel');
      return lbl&&lbl.textContent.trim()==='인물 관계';
    });
    if(!target)return;
    card.querySelectorAll('.prVizDetail').forEach(el=>el.remove());
    const rels=validRelationsOf(characterId);
    if(!rels.length)return;
    const label=target.querySelector('.detailLabel');
    if(!label)return;
    const block=document.createElement('div');
    block.className='prVizDetail';
    block.setAttribute('data-pr-detail-character',String(characterId));
    block.innerHTML=`<div class="prGraphWrap">${prGraphSvg(characterId,{compact:true,idPrefix:'prDetail',action:'open'})}</div><div class="prVizDetailHint meta">노드를 누르면 해당 캐릭터 프로필로 이동합니다.</div>`;
    label.insertAdjacentElement('afterend',block);
  }
  const prevViewDoc=window.viewDoc;
  window.viewDoc=async function(kind,id){
    const result=await (typeof prevViewDoc==='function'?prevViewDoc.apply(this,arguments):undefined);
    if(kind==='characters'){
      try{injectDetailViz(id)}catch(_){}
    }
    return result;
  };

  const host=document.getElementById('projectRelations');
  if(host&&typeof MutationObserver==='function'){
    const observer=new MutationObserver(()=>{
      if(prMutating)return;
      scheduleSync();
    });
    observer.observe(host,{childList:true,subtree:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scheduleSync);
  scheduleSync();

  window.csPersonRelationViz={
    MODE_DOCS,MODE_PERSON,
    getMode:()=>relationViewMode,
    getSelectedCenter:()=>selectedCenterId,
    getCollapsedFolders:()=>new Set(collapsedFolders),
    charsInProject,validRelationsOf,validProjectRelations,groupedNeighbors,sortedCharacters,
    charFolders,orderedCharFolders,charsForFolder,sortCharsInFolder,folderKeyOfChar,
    prShort,prMeasureText,prFitLabel,prGraphSvg,panelHtml,personCountText,applyChrome,syncChrome,injectDetailViz,
    _setSelectedCenter:(id)=>{selectedCenterId=id||null},
    _resetFolders:()=>{folderInitProjectId=null;collapsedFolders=new Set();searchCollapsed=new Set();lastFolderQuery=''}
  };
})();
