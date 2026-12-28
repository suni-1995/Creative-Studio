
/* v2.8.1: 인물관계 카드 박스 폭을 넓혀(1줄 한글 약 10자) 이름이 잘리지 않게 하고,
   공백이 있는 긴 이름은 띄어쓰기 경계에서 2줄(<tspan>)로 줄바꿈하며(최대 약 20자), 글씨를 더 작게(일반 10px·컴팩트 9.5px),
   2줄 카드만 높이를 키워 포트 y좌표를 카드 중심에 맞춘다.
   (v2.6.6: 글씨 11px·긴 이름 9.5px, 카드·화살표(6px)·선(1.3) 슬림 / v2.6.5 이름만 카드·간격·좌우 배치·실선/점선 유지) */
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
  function prTruncateLine(text,font,maxWidth,weight){
    const chars=Array.from(String(text==null?'':text));
    if(prMeasureText(chars.join(''),font,weight)<=maxWidth+0.01)return chars.join('');
    let lo=1,hi=chars.length-1,best=0;
    while(lo<=hi){
      const mid=(lo+hi)>>1;
      const cand=chars.slice(0,mid).join('')+'…';
      if(prMeasureText(cand,font,weight)<=maxWidth+0.01){best=mid;lo=mid+1}else hi=mid-1;
    }
    return best>0?chars.slice(0,best).join('')+'…':'…';
  }
  /* v2.8.1: 한 줄에 10자 정도 들어가는 폭(maxWidth) 기준으로
     - 한 줄에 들어가면 그대로,
     - 공백이 있고 한 줄을 넘으면 띄어쓰기 경계에서 2줄("lines" 배열, maxWidth 안에서 두 줄이 가장 고르게),
     - 공백 없는 긴 이름은 한 줄 폰트를 minFont까지 줄이고 그래도 넘치면 말줄임. */
  function prFitLabel(name,baseFont,minFont,maxWidth,weight){
    const full=String(name==null?'':name).trim().replace(/\s+/g,' ')||'이름 없음';
    const w0=prMeasureText(full,baseFont,weight);
    if(w0<=maxWidth+0.01)return {lines:[full],text:full,font:baseFont,w:w0,full,truncated:false};
    const words=full.split(' ');
    if(words.length>1){
      const bestSplit=font=>{
        let best=null;
        for(let i=1;i<words.length;i++){
          const a=words.slice(0,i).join(' '),b=words.slice(i).join(' ');
          const wa=prMeasureText(a,font,weight),wb=prMeasureText(b,font,weight);
          const mw=Math.max(wa,wb);
          if(mw<=maxWidth+0.01){
            if(!best||mw<best.mw-0.01||(Math.abs(mw-best.mw)<=0.01&&Math.abs(wa-wb)<Math.abs(best.wa-best.wb)))best={a,b,wa,wb,mw};
          }
        }
        return best;
      };
      let sp=bestSplit(baseFont),font=baseFont;
      if(!sp){
        for(let step=1;step<=20;step++){
          const f=Math.round((baseFont-step*0.5)*10)/10;
          if(f<minFont-1e-6)break;
          sp=bestSplit(f);
          if(sp){font=f;break;}
        }
      }
      if(sp)return {lines:[sp.a,sp.b],text:sp.a+' '+sp.b,font,w:sp.mw,full,truncated:false,twoLine:true};
      /* 2줄로도 안 들어가는 아주 긴 이름: 가장 고른 경계에서 각 줄을 말줄임 */
      let fb=null;
      for(let i=1;i<words.length;i++){
        const a=words.slice(0,i).join(' '),b=words.slice(i).join(' ');
        const mw=Math.max(prMeasureText(a,minFont,weight),prMeasureText(b,minFont,weight));
        if(!fb||mw<fb.mw)fb={a,b,mw};
      }
      if(fb){
        const a2=prTruncateLine(fb.a,minFont,maxWidth,weight),b2=prTruncateLine(fb.b,minFont,maxWidth,weight);
        const w=Math.max(prMeasureText(a2,minFont,weight),prMeasureText(b2,minFont,weight));
        return {lines:[a2,b2],text:a2+' '+b2,font:minFont,w,full,truncated:true,twoLine:true};
      }
    }
    /* 공백 없는 긴 이름(또는 2줄 불가): 한 줄 폰트를 minFont까지 줄이고 넘치면 말줄임 */
    let font=Math.max(minFont,Math.floor(baseFont*(maxWidth/w0)*10)/10);
    let w=prMeasureText(full,font,weight);
    if(w<=maxWidth+0.01)return {lines:[full],text:full,font,w,full,truncated:false};
    font=minFont;
    const text=prTruncateLine(full,font,maxWidth,weight);
    return {lines:[text],text,font,w:prMeasureText(text,font,weight),full,truncated:true};
  }
  /* 이름 라벨 SVG: 1줄은 기존과 같은 <text>, 2줄은 카드 중심(ny) 기준으로 수직 중앙 정렬된 <tspan> 2줄 */
  function prLabelSvg(fit,x,y,cls){
    const lines=(fit&&Array.isArray(fit.lines)&&fit.lines.length)?fit.lines:[String((fit&&fit.text)||'')];
    const fs=(fit&&fit.font?fit.font:10).toFixed(1);
    if(lines.length<=1){
      return `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" dy=".35em" text-anchor="middle" font-size="${fs}" data-pr-lines="1">${esc(lines[0]||'')}</text>`;
    }
    const lineH=Math.round(fit.font*1.15*10)/10;
    const firstY=y-lineH*(lines.length-1)/2;
    const spans=lines.map((ln,i)=>`<tspan x="${x.toFixed(1)}" dy="${i===0?'.35em':lineH.toFixed(1)}">${esc(ln)}</tspan>`).join('');
    return `<text class="${cls} prTwoLine" x="${x.toFixed(1)}" y="${firstY.toFixed(1)}" text-anchor="middle" font-size="${fs}" data-pr-lines="${lines.length}">${spans}</text>`;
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
    /* v2.8.1: 카드에는 이름만. 한 줄에 한글 10자 정도 들어가는 폭(일반 100px·컴팩트 95px)을 확보하고
       글씨는 일반 10px·컴팩트 9.5px(긴 이름 자동 축소 최소 8.5px)로 아담하게.
       공백이 있는 이름은 띄어쓰기 경계에서 2줄(tspan)로 나누고, 2줄 카드만 높이를 키운다(1줄 27/25, 2줄 37/35).
       화살표 삼각형(6/5px)·선 두께·카드 간격(colGap)은 v2.6.6 균형 유지 */
    const th=compact?{
      nameFont:9.5,minNameFont:8.5,
      centerFont:10.5,minCenterFont:9,
      nameMax:95,centerNameMax:95,
      padX:4,minCardW:46,maxCardW:103,
      cardH:25,cardH2:35,rowGap:5,centerMinW:44,centerMaxW:100,centerH:28,centerH2:36,
      colGap:24,elbowMin:10,elbowKeep:10,portStepMax:6,edgePad:2.5,
      marker:5,pad:4,rx:7
    }:{
      nameFont:10,minNameFont:8.5,
      centerFont:11,minCenterFont:9,
      nameMax:100,centerNameMax:110,
      padX:5,minCardW:52,maxCardW:110,
      cardH:27,cardH2:37,rowGap:6,centerMinW:50,centerMaxW:118,centerH:32,centerH2:40,
      colGap:32,elbowMin:12,elbowKeep:11,portStepMax:7,edgePad:3,
      marker:6,pad:5,rx:8
    };
    const fitted=neighbors.map(g=>{
      const nameFit=prFitLabel(g.name,th.nameFont,th.minNameFont,th.nameMax,800);
      return {g,nameFit};
    });
    /* 좌우 균등 분배: 홀수면 왼쪽이 한 장 더 (안정 규칙) */
    const leftCount=Math.ceil(n/2);
    const sides=[
      {dir:-1,items:fitted.slice(0,leftCount)},
      {dir:1,items:fitted.slice(leftCount)}
    ];
    function sideMetrics(side){
      let nameW=0;
      for(const it of side.items){nameW=Math.max(nameW,it.nameFit.w);}
      const w=side.items.length?Math.max(th.minCardW,Math.min(th.maxCardW,th.padX*2+nameW)):0;
      return {nameW,w};
    }
    function sideHeight(side){
      if(!side.items.length)return 0;
      let h=0;
      for(const it of side.items)h+=it.nameFit.lines.length>1?th.cardH2:th.cardH;
      return h+(side.items.length-1)*th.rowGap;
    }
    const leftM=sideMetrics(sides[0]),rightM=sideMetrics(sides[1]);
    const sideW=Math.max(leftM.w,rightM.w,th.minCardW);
    /* 중심 카드: 테마색 배경 + 이름만 (보조 라벨 없음) — 긴 이름·2줄 동일 지원 */
    const cFit=prFitLabel(centerName,th.centerFont,th.minCenterFont,th.centerNameMax,850);
    const cW=Math.min(th.centerMaxW,Math.max(th.centerMinW,Math.ceil(cFit.w)+th.padX*2+4));
    const cH=cFit.lines.length>1?th.centerH2:th.centerH;
    const rowsH=Math.max(sideHeight(sides[0]),sideHeight(sides[1]));
    const H=Math.max(24,Math.ceil(Math.max(cH,rowsH)+th.pad*2));
    const W=Math.max(24,Math.ceil(th.pad*2+sideW*2+th.colGap*2+cW));
    const cx=W/2,cy=H/2;
    const leftCardX=th.pad;
    const rightCardX=W-th.pad-sideW;
    const centerLeftEdge=cx-cW/2,centerRightEdge=cx+cW/2;
    const marker=(suffix,reverse)=>`<marker id="${prefix}${suffix}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="${th.marker}" markerHeight="${th.marker}" orient="${reverse?'auto-start-reverse':'auto'}"><path class="prMarkerPath" d="M0,1.2 L10,5 L0,8.8 Z"/></marker>`;
    const defs=`<defs>${marker('ArrowEnd',false)}${marker('ArrowStart',true)}</defs>`;
    const edges=[];
    const neighborNodes=[];
    for(const side of sides){
      const k=side.items.length;
      if(!k)continue;
      const dir=side.dir;
      const m=sideMetrics(side);
      const cardX=dir<0?leftCardX:rightCardX;
      const heights=side.items.map(it=>it.nameFit.lines.length>1?th.cardH2:th.cardH);
      const columnH=heights.reduce((a,b)=>a+b,0)+(k-1)*th.rowGap;
      const startY=cy-columnH/2;
      /* 같은 |t| 값(중심에서 먼 정도)은 같은 꺾임 위치를 쓴다: 바깥 카드일수록 중심 가까이에서 꺾임 */
      const absTs=[...new Set(side.items.map((_,i)=>Math.abs(i-(k-1)/2)))].sort((a,b)=>a-b);
      const levels=absTs.length;
      const gapSpan=Math.max(0,th.colGap-th.elbowMin-th.elbowKeep);
      const portStep=k<=1?0:Math.min(th.portStepMax,Math.max(3,(cH-18)/(k-1)));
      let cursorY=startY;
      for(let i=0;i<k;i++){
        const it=side.items[i];
        const cardHHere=heights[i];
        const cardTop=cursorY;
        const ny=cardTop+cardHHere/2;
        cursorY+=cardHHere+th.rowGap;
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
        /* 이름만 표시하는 카드 (관계 라벨은 그래프 아래 관계 목록에 표시) */
        const nameX=cardX+sideW/2;
        neighborNodes.push(`<g class="prNode prNeighborNode" data-pr-center="${esc(it.g.id)}" data-pr-lines="${it.nameFit.lines.length}" data-pr-arrow="${arrow}" data-pr-line-style="${style}" tabindex="0" role="button" aria-label="${esc(it.g.name)} 보기" ${prNodeActionAttr(it.g.id,action)}>
        <title>${esc(it.g.name)}${fullLabel?' · '+esc(fullLabel):''}</title>
        <rect class="prNodePill" x="${cardX.toFixed(1)}" y="${cardTop.toFixed(1)}" width="${sideW.toFixed(1)}" height="${cardHHere.toFixed(1)}" rx="${th.rx}" ry="${th.rx}"/>
        ${prLabelSvg(it.nameFit,nameX,ny,'prNodeName')}
      </g>`);
      }
    }
    const centerNode=`<g class="prNode prCenterNode" data-pr-center="${esc(centerId)}" data-pr-lines="${cFit.lines.length}">
      <title>${esc(centerName)} · 중심 인물</title>
      <rect class="prNodePill prCenterPill" x="${(cx-cW/2).toFixed(1)}" y="${(cy-cH/2).toFixed(1)}" width="${cW.toFixed(1)}" height="${cH.toFixed(1)}" rx="${th.rx}" ry="${th.rx}"/>
      ${prLabelSvg(cFit,cx,cy,'prNodeName prCenterName')}
    </g>`;
    const aria=`${centerName} 기준 인물 관계 그래프`;
    return `<svg class="prGraphSvg${compact?' compact':''}" viewBox="0 0 ${W} ${H}" style="max-width:${W}px" role="img" aria-label="${esc(aria)}" data-pr-graph-center="${esc(centerId)}" data-pr-graph-width="${W}" data-pr-graph-height="${H}" data-pr-graph-layout="side-columns" data-pr-graph-colgap="${th.colGap}" preserveAspectRatio="xMidYMid meet">${defs}${edges.join('')}${centerNode}${neighborNodes.join('')}</svg>`;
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
    // v3.0.2: 인물관계 탭에서는 관계도 전용 「직접 정렬」 버튼을 숨기고, 남아 있는 정렬 편집 상태를 정리한다.
    if(person){
      const sortBtn=document.getElementById('fix25Sort_relations');
      if(sortBtn&&(sortBtn.textContent||'').trim()==='정렬 완료'){try{window.fix25ResetTopSort&&window.fix25ResetTopSort()}catch(_){}}
      const sb=document.getElementById('fix25Sort_relations');
      if(sb&&sb.style.display!=='none')sb.style.display='none';
      const rl=document.getElementById('relationsList');
      if(rl&&rl.querySelector('.categorySortNotice'))rl.innerHTML='';
    }else{
      const sb=document.getElementById('fix25Sort_relations');
      if(sb&&sb.style.display==='none')sb.style.display='';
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
      // 인물관계 탭으로 전환하면 관계도 직접 정렬 편집 상태를 정리한다.
      try{const sb=document.getElementById('fix25Sort_relations');if(sb&&(sb.textContent||'').trim()==='정렬 완료'&&typeof window.fix25ResetTopSort==='function')window.fix25ResetTopSort()}catch(_){}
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
