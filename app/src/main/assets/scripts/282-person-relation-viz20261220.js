
/* v2.6.4: 인물관계 그래프를 중심 인물 중앙 카드 + 좌우 관계 카드 열(이름 | 관계라벨) + 직각(ㄱ자) 꺾임 연결선으로 개편하고,
   관계별 선 스타일(lineStyle: 'solid' | 'dashed')을 반영한다. */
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
      if(!g){g={id:otherId,name:String(other.name||'이름 없음'),labels:[],c2n:false,n2c:false,count:0,dashed:false};map.set(otherId,g)}
      const lab=String(r.label==null?'':r.label).trim()||'관계';
      if(!g.labels.includes(lab))g.labels.push(lab);
      if(r.direction==='both'){g.c2n=true;g.n2c=true}
      else if(r.a===centerId)g.c2n=true;
      else g.n2c=true;
      if(r.lineStyle==='dashed')g.dashed=true;
      g.count++;
    }
    const list=[...map.values()];
    for(const g of list){g.arrow=(g.c2n&&g.n2c)?'↔':(g.c2n?'→':'←');g.lineStyle=g.dashed?'dashed':'solid'}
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
    const th=compact?{
      nameFont:13,minNameFont:10.5,labelFont:10.2,minLabelFont:8.6,
      centerFont:14,minCenterFont:10.5,centerSubFont:8.8,
      nameMax:50,labelMax:30,centerNameMax:58,
      padX:5,divGap:4,minCardW:84,maxCardW:99,
      cardH:34,rowGap:7,centerMinW:64,centerH:44,
      colGap:16,elbowMin:8,elbowKeep:4,portStepMax:6,edgePad:2,
      marker:5.6,pad:6,rx:8
    }:{
      nameFont:14.5,minNameFont:11.5,labelFont:11.5,minLabelFont:9.6,
      centerFont:15.5,minCenterFont:11.5,centerSubFont:9.6,
      nameMax:58,labelMax:33,centerNameMax:66,
      padX:6,divGap:5,minCardW:96,maxCardW:114,
      cardH:44,rowGap:9,centerMinW:72,centerH:58,
      colGap:24,elbowMin:11,elbowKeep:5,portStepMax:9,edgePad:2.5,
      marker:7,pad:8,rx:10
    };
    const fitted=neighbors.map(g=>{
      const nameFit=prFitLabel(g.name,th.nameFont,th.minNameFont,th.nameMax,800);
      const labelText=g.labels.join(' · ')||'관계';
      const labelFit=prFitLabel(labelText,th.labelFont,th.minLabelFont,th.labelMax,650);
      return {g,nameFit,labelFit,labelText};
    });
    /* 좌우 균등 분배: 홀수면 왼쪽이 한 장 더 (안정 규칙) */
    const leftCount=Math.ceil(n/2);
    const sides=[
      {dir:-1,items:fitted.slice(0,leftCount)},
      {dir:1,items:fitted.slice(leftCount)}
    ];
    function sideMetrics(side){
      let nameW=0,labelW=0;
      for(const it of side.items){nameW=Math.max(nameW,it.nameFit.w);labelW=Math.max(labelW,it.labelFit.w)}
      const w=side.items.length?Math.max(th.minCardW,Math.min(th.maxCardW,th.padX*2+nameW+th.divGap*2+1+labelW)):0;
      return {nameW,labelW,w};
    }
    const leftM=sideMetrics(sides[0]),rightM=sideMetrics(sides[1]);
    const sideW=Math.max(leftM.w,rightM.w,th.minCardW);
    /* 중심 카드 */
    const cFit=prFitLabel(centerName,th.centerFont,th.minCenterFont,th.centerNameMax,850);
    const subText='중심 인물';
    const subW=prMeasureText(subText,th.centerSubFont,650);
    const cW=Math.min(compact?104:126,Math.max(th.centerMinW,Math.max(cFit.w,subW)+th.padX*2+8));
    const cH=th.centerH;
    const maxCount=Math.max(sides[0].items.length,sides[1].items.length);
    const rowsH=maxCount>0?maxCount*th.cardH+(maxCount-1)*th.rowGap:0;
    const H=Math.max(24,Math.ceil(Math.max(cH,rowsH)+th.pad*2));
    const W=Math.max(24,Math.ceil(th.pad*2+sideW*2+th.colGap*2+cW));
    const cx=W/2,cy=H/2;
    const leftCardX=th.pad;
    const rightCardX=W-th.pad-sideW;
    const centerLeftEdge=cx-cW/2,centerRightEdge=cx+cW/2;
    const marker=(suffix,reverse)=>`<marker id="${prefix}${suffix}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${th.marker}" markerHeight="${th.marker}" orient="${reverse?'auto-start-reverse':'auto'}"><path class="prMarkerPath" d="M0,0 L10,5 L0,10 Z"/></marker>`;
    const defs=`<defs>${marker('ArrowEnd',false)}${marker('ArrowStart',true)}</defs>`;
    const edges=[];
    const neighborNodes=[];
    for(const side of sides){
      const k=side.items.length;
      if(!k)continue;
      const dir=side.dir;
      const m=sideMetrics(side);
      const cardX=dir<0?leftCardX:rightCardX;
      const columnH=k*th.cardH+(k-1)*th.rowGap;
      const startY=cy-columnH/2;
      /* 같은 |t| 값(중심에서 먼 정도)은 같은 꺾임 위치를 쓴다: 바깥 카드일수록 중심 가까이에서 꺾임 */
      const absTs=[...new Set(side.items.map((_,i)=>Math.abs(i-(k-1)/2)))].sort((a,b)=>a-b);
      const levels=absTs.length;
      const gapSpan=Math.max(0,th.colGap-th.elbowMin-th.elbowKeep);
      const portStep=k<=1?0:Math.min(th.portStepMax,Math.max(3,(cH-18)/(k-1)));
      for(let i=0;i<k;i++){
        const it=side.items[i];
        const ny=startY+i*(th.cardH+th.rowGap)+th.cardH/2;
        const cardTop=ny-th.cardH/2;
        const t=i-(k-1)/2;
        const portY=Math.max(cy-cH/2+8,Math.min(cy+cH/2-8,cy+t*portStep));
        const rank=absTs.indexOf(Math.abs(t));
        const gap=levels<=1?th.elbowMin:th.elbowMin+(levels-1-rank)*gapSpan/(levels-1);
        const centerEdgeX=dir<0?centerLeftEdge:centerRightEdge;
        const innerEdge=dir<0?cardX+sideW:cardX;
        const neighborX=innerEdge-dir*th.edgePad;
        const centerX=centerEdgeX+dir*th.edgePad;
        const elbowX=centerEdgeX+dir*gap;
        let d;
        const dy=ny-portY,dx=elbowX-centerX;
        if(Math.abs(dy)<0.6||Math.abs(dx)<1){
          d=`M ${centerX.toFixed(1)} ${portY.toFixed(1)} L ${neighborX.toFixed(1)} ${ny.toFixed(1)}`;
        }else{
          const dirX=Math.sign(elbowX-centerX),dirY=Math.sign(dy);
          const r=Math.max(0,Math.min(7,Math.abs(dx)/2,Math.abs(elbowX-neighborX)/2,Math.abs(dy)/2));
          if(r<0.6){
            d=`M ${centerX.toFixed(1)} ${portY.toFixed(1)} L ${elbowX.toFixed(1)} ${portY.toFixed(1)} L ${elbowX.toFixed(1)} ${ny.toFixed(1)} L ${neighborX.toFixed(1)} ${ny.toFixed(1)}`;
          }else{
            d=`M ${centerX.toFixed(1)} ${portY.toFixed(1)} L ${(elbowX-dirX*r).toFixed(1)} ${portY.toFixed(1)} Q ${elbowX.toFixed(1)} ${portY.toFixed(1)} ${elbowX.toFixed(1)} ${(portY+dirY*r).toFixed(1)} L ${elbowX.toFixed(1)} ${(ny-dirY*r).toFixed(1)} Q ${elbowX.toFixed(1)} ${ny.toFixed(1)} ${(elbowX+dirX*r).toFixed(1)} ${ny.toFixed(1)} L ${neighborX.toFixed(1)} ${ny.toFixed(1)}`;
          }
        }
        const arrow=it.g.arrow,style=it.g.lineStyle==='dashed'?'dashed':'solid';
        const startAttr=arrow==='→'?'':` marker-start="url(#${prefix}ArrowStart)"`;
        const endAttr=arrow==='←'?'':` marker-end="url(#${prefix}ArrowEnd)"`;
        const fullLabel=it.g.labels.join(' · ');
        const a11y=`${centerName} ${arrow} ${it.g.name} · ${fullLabel}${style==='dashed'?' (점선)':''}`;
        edges.push(`<g class="prEdge" data-pr-neighbor="${esc(it.g.id)}" data-pr-arrow="${arrow}" data-pr-label="${esc(fullLabel)}" data-pr-line-style="${style}">
        <title>${esc(a11y)}</title>
        <path class="prEdgeLine${arrow==='↔'?' isBoth':''}${style==='dashed'?' isDashed':''}" d="${d}"${startAttr}${endAttr}/>
      </g>`);
        /* 이름 | 관계라벨 카드 */
        const dividerX=cardX+th.padX+m.nameW+th.divGap;
        const nameX=cardX+th.padX;
        const labelX=dividerX+th.divGap;
        const textY=ny;
        neighborNodes.push(`<g class="prNode prNeighborNode" data-pr-center="${esc(it.g.id)}" data-pr-arrow="${arrow}" data-pr-line-style="${style}" tabindex="0" role="button" aria-label="${esc(it.g.name)} 보기" ${prNodeActionAttr(it.g.id,action)}>
        <title>${esc(it.g.name)}${fullLabel?' · '+esc(fullLabel):''}</title>
        <rect class="prNodePill" x="${cardX.toFixed(1)}" y="${cardTop.toFixed(1)}" width="${sideW.toFixed(1)}" height="${th.cardH.toFixed(1)}" rx="${th.rx}" ry="${th.rx}"/>
        <line class="prLineDivider" x1="${dividerX.toFixed(1)}" y1="${(cardTop+th.cardH*0.22).toFixed(1)}" x2="${dividerX.toFixed(1)}" y2="${(cardTop+th.cardH*0.78).toFixed(1)}"/>
        <text class="prNodeName" x="${nameX.toFixed(1)}" y="${textY.toFixed(1)}" dy=".35em" text-anchor="start" font-size="${it.nameFit.font.toFixed(1)}">${esc(it.nameFit.text)}</text>
        <text class="prLabelText" x="${labelX.toFixed(1)}" y="${textY.toFixed(1)}" dy=".35em" text-anchor="start" font-size="${it.labelFit.font.toFixed(1)}">${esc(it.labelFit.text)}</text>
      </g>`);
      }
    }
    const centerNameY=cy-Math.round(cH*0.16);
    const centerSubY=cy+Math.round(cH*0.22);
    const centerNode=`<g class="prNode prCenterNode" data-pr-center="${esc(centerId)}">
      <title>${esc(centerName)} · 중심 인물</title>
      <rect class="prNodePill prCenterPill" x="${(cx-cW/2).toFixed(1)}" y="${(cy-cH/2).toFixed(1)}" width="${cW.toFixed(1)}" height="${cH.toFixed(1)}" rx="${th.rx}" ry="${th.rx}"/>
      <text class="prNodeName prCenterName" x="${cx.toFixed(1)}" y="${centerNameY.toFixed(1)}" dy=".35em" text-anchor="middle" font-size="${cFit.font.toFixed(1)}">${esc(cFit.text)}</text>
      <text class="prCenterSub" x="${cx.toFixed(1)}" y="${centerSubY.toFixed(1)}" dy=".35em" text-anchor="middle" font-size="${th.centerSubFont.toFixed(1)}">${esc(subText)}</text>
    </g>`;
    const aria=`${centerName} 기준 인물 관계 그래프`;
    return `<svg class="prGraphSvg${compact?' compact':''}" viewBox="0 0 ${W} ${H}" style="max-width:${W}px" role="img" aria-label="${esc(aria)}" data-pr-graph-center="${esc(centerId)}" data-pr-graph-width="${W}" data-pr-graph-height="${H}" data-pr-graph-layout="side-columns" preserveAspectRatio="xMidYMid meet">${defs}${edges.join('')}${centerNode}${neighborNodes.join('')}</svg>`;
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
      const graphWrapCls='prGraphWrap prGraphScroll';
      const relationBlock=rels.length
        ?`<div class="personRelationList prRelationRows">${rows}</div>`
        :`<div class="meta prNoCenterRel">${esc(centerName)}에게 등록된 인물 관계가 없습니다.</div>`;
      graphCardHtml=`<div class="prGraphCard" id="prGraphCard" data-pr-center-id="${esc(centerId)}">
        <div class="prGraphHead"><b class="prGraphTitle">${esc(centerName)} 기준 인물 관계 · ${rels.length}개</b></div>
        <div class="${graphWrapCls}">${graph}</div>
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
    block.innerHTML=`<div class="prGraphWrap prGraphScroll prGraphScrollCompact">${prGraphSvg(characterId,{compact:true,idPrefix:'prDetail',action:'open'})}</div><div class="prVizDetailHint meta">노드를 누르면 해당 캐릭터 프로필로 이동합니다.</div>`;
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
