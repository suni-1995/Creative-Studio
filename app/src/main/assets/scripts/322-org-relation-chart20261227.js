// ===== v3.6.5: 조직도 내부 관계도 (인물 배치 + 관계 화살표) =====
// v3.7.0: ① '프로젝트 캐릭터 선택' 모달 — 캐릭터를 추가할 때마다 피커 DOM을 통째로 다시 그리면서
//            안쪽 스크롤(.rcPickScroll)이 맨 위(0)로 튀던 문제 수정.
//            refreshCharPickerModal(· openCharPicker 재렌더)이 교체 직전 scrollTop·검색창 포커스/커서를
//            captureCharPickerScroll 로 잡아 두고, 필터 반영 뒤 restoreCharPickerScroll 로 그대로 되돌린다(rAF 재확인).
//            펼친 그룹(charPickerState.openGroups)과 검색어(charPickerState.query)는 기존처럼 상태에서 복원된다.
//          ② '내부 관계도' 탭 칩 제목을 <span class="rcChartTabLabel"> 로 감싸 긴 이름도 max-width 안에서 말줄임
//            (컴팩트 칩 스타일은 styles/335-v370-org-picker-tabs.css).
// v3.6.5: 위·아래 행(2명씩 배치되는 자리) ↔ 좌우 열 화살표 곡선 규칙 —
//          가까운 쪽(왼쪽 자리↔왼쪽 열 · 오른쪽 자리↔오른쪽 열)은 바깥쪽 둥근 괄호형 3차 Bézier 우회 곡선,
//          먼 쪽(왼쪽 자리↔오른쪽 열 · 오른쪽 자리↔왼쪽 열)은 안쪽 직선. 기존 같은 열 우회의 차선(계단식)·viewBox 확장 규칙을 그대로 공유한다.
// v3.1.18: '내부 관계도' 섹션 맨 하단(코멘트 바로 위)에 작고 은은한 안내 문구 한 줄 추가 —
//          '최대 14명 · PDF 시 관계 화살표 최대 30개(3열) 표시' (다크/라이트 모두 --muted 11px 보조 글씨).
// v3.1.16: ① 같은 열 비인접 우회 곡선을 타이트한 괄호형 C 곡선으로 고정 — 노드 바깥 변에서 1차선 14px·차선당 +10px·최대 +44px,
//             보정 루프 반복 상한(6회)·최대 돌출 상한으로 제어점이 과하게 밀려나 viewBox가 폭주하던 문제 수정
//          ② 프로젝트 캐릭터 선택 모달(rcCharPickerLayer) 그룹 아코디언 기본 닫힘 · 헤더 탭으로 열기 · 검색 시 일치 그룹 자동 펼침 · 검색어 지우면 닫힘(사용자 토글 상태) 복원
// v3.1.15: ① 프로젝트 캐릭터 선택을 그룹형·검색형 커스텀 피커 모달로 교체(연동 캐릭터 접기 피커와 같은 그룹 묶음·디자인)
//          ② 인물 목록 기본 닫힘(인원 0명만 펼침) · 관계도별 접힘 상태 유지 · 화살표 조작 리렌더에도 유지
//          ③ 화살표 색상 선택을 네이티브 radio 대신 3열 스와치 버튼(aria-pressed)으로 교체
//          ④ 같은 열 비인접 화살표는 바깥쪽 여백(왼쪽 열=왼쪽, 오른쪽 열=오른쪽)으로 크게 우회하는 3차 Bézier ·
//             스팬/다중 화살표마다 계단식 깊이 분리 · 바깥쪽 옆 변 출입 · viewBox 좌우 동적 확장
// - 조직도 상세 화면 '구조' 아래(코멘트 위)에 '내부 관계도' 영역을 렌더한다(kind === '소속'만).
// - 복수 관계도 지원: r.relationCharts = [{ id, title, members:[{id,name,charId?}], arrows:[{id,from,to,style,dir,color,label}] }]
//   추가 · 이름 수정 · 순서(↑↓) · 삭제. relationCharts가 없는 기존 조직도는 빈 배열로 안전하게 동작하며 보기만 해서는 필드를 만들지 않는다.
// - 인물 최대 14명(MAX_MEMBERS): 프로젝트 캐릭터 선택 또는 직접 이름 입력 · 순서 변경 · 삭제.
// - 배치: 8명 기준(상2 / 좌3·5 / 우4·6 / 하2)에서 인원이 늘면 좌·우 중간 행에 대칭으로 추가(14명 = 상2 + 좌5 + 우5 + 하2).
//   인원이 늘면 SVG viewBox 높이를 자연스럽게 늘려 캡슐이 겹치거나 잘리지 않게 한다. (360px 모바일 폭 기준)
// - 화살표: 직선/점선(solid|dashed) · 방향(forward from→to, backward from←to, both ↔) · 색(red|blue|green) · 짧은 설명.
//   설명은 SVG 위에 글자로 그리지 않고 하단 목록에만 표시한다. 같은 두 인물 사이에 여러 화살표가 있으면
//   quadratic Bézier 곡선 오프셋으로 서로 겹치지 않게 휘어 그린다. 화살촉/선/노드/이름 크기는 개별 인물관계 그래프(281·282)와 같은 비율.
// - 앱 저장(persist) · 수정(saveRelation의 {...old}) · 전체 백업(JSON.stringify(db)) · 현황판 복원에 자동 보존.
(function(){
  'use strict';
  if(window.csOrgRelationChart) return;

  const KIND='relations';
  const MAX_MEMBERS=14;
  const PDF_ARROW_MAX=30; /* v3.1.18: PDF 관계 화살표 목록 최대 표시 수(안내 문구와 323 표시 상한이 같다) */
  const COLORS=['red','blue','green'];
  const COLOR_NAMES={red:'빨간색', blue:'파란색', green:'초록색'};
  const DIR_SYMBOL={forward:'→', backward:'←', both:'↔'};
  const DIR_OPTIONS=[['forward','A → B (한쪽)'],['backward','A ← B (한쪽)'],['both','A ↔ B (양쪽)']];
  const STYLE_OPTIONS=[['solid','직선'],['dashed','점선']];

  /* 개별 인물관계 그래프(281·282)와 같은 비율 */
  const W=360;
  const PAD_X=8, PAD_Y=10;
  const CAP_H1=27, CAP_H2=35, CAP_HMAX=CAP_H2;
  const CAP_PAD_X=5, CAP_MIN_W=46, CAP_RX=8;
  const NAME_FONT=10, NAME_MIN_FONT=8.5;
  const MARKER_SIZE=6;
  const EDGE_GAP=2.5;
  const CURVE_SPACING=14;
  /* v3.1.16: 같은 열 비인접 우회 곡선 — 타이트한 괄호형 C 곡선 */
  const BYPASS_CLEARANCE=14;   // 노드 바깥 변에서 첫 우회 곡선(1차선)까지의 여유
  const BYPASS_LANE_STEP=10;   // 같은 쪽 바깥 여백에 우회 곡선이 여러 개일 때 차선 간격
  const BYPASS_MAX_OUT=44;     // 노드 바깥 변에서 우회 곡선 최대 돌출 상한(px)
  const BYPASS_VIEW_PAD=4;     // 우회 곡선이 viewBox 가장자리에서 잘리지 않게 남기는 여유
  const BYPASS_ADJUST_PASSES=6; // 보정 루프 반복 상한(과도 확장 방지)
  const COLUMN_EPS=0.75;

  /* 화면 상태(저장되지 않음) */
  const activeChartByRelation=new Map(); // relationId → chartId
  let arrowFormState=null;                // { rid, chartId, arrowId }  (arrowId '' = 추가)
  let noticeState={ key:'', text:'' };
  const memberOpenByChart=new Map();      // rid|chartId → boolean (true = 인물 목록 펼침)
  let charPickerState=null;               // { rid, cid, query, openGroups } — 프로젝트 캐릭터 피커 모달(v3.1.16: 그룹 기본 닫힘)

  /* ------------------------------------------------------------------ *
   *  공통 유틸
   * ------------------------------------------------------------------ */
  function trim(v){ return String(v==null?'':v).trim(); }
  function normName(v){ return trim(v).replace(/\s+/g,' '); }
  function escAttr(v){ return esc(String(v==null?'':v)); }
  function jsAttr(v){ return esc("'"+String(v==null?'':v).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'"); }
  function rId(prefix){
    try{ if(typeof uid==='function') return prefix+uid(); }catch(_){ }
    return prefix+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  }
  function cap(s){ return String(s||'').charAt(0).toUpperCase()+String(s||'').slice(1); }
  function f1(n){ return (Math.round(Number(n)*10)/10).toFixed(1); }
  function isOrg(r){ return !!r && trim(r.kind)==='소속'; }
  function getRel(rid){ try{ const r=getDoc(KIND, rid); return isOrg(r)?r:null; }catch(_){ return null; } }
  function projectIdOfRel(r){ return (r&&r.project)||currentProjectId||''; }
  function projectCharacters(r){
    const pid=projectIdOfRel(r);
    return ((db&&Array.isArray(db.characters))?db.characters:[]).filter(c=>c&&typeof c==='object'&&(c.project||'')===pid);
  }
  function memberName(m, r){
    if(!m) return '이름 없음';
    const cid=trim(m.charId);
    if(cid){
      try{
        const c=getDoc('characters', cid);
        if(c && (!r || (c.project||'')===projectIdOfRel(r))){
          const n=normName(c.name);
          if(n) return n;
        }
      }catch(_){ }
    }
    return normName(m.name)||'이름 없음';
  }

  /* ------------------------------------------------------------------ *
   *  v3.1.15: 프로젝트 캐릭터 그룹 묶음(설정 '연동 캐릭터'·조직도 계급 피커와 같은 규칙)
   * ------------------------------------------------------------------ */
  function charGroupName(c){ return trim(c&&c.group); }
  function managedCharGroupNames(pid){
    return (Array.isArray(db&&db.characterGroups)?db.characterGroups:[])
      .filter(g=>g&&g.project===pid&&trim(g.name))
      .slice()
      .sort((a,b)=>(Number(a.created)||0)-(Number(b.created)||0)||trim(a.name).localeCompare(trim(b.name),'ko'))
      .map(g=>trim(g.name));
  }
  function charGroupsFor(characters, pid){
    const map=new Map();
    for(const c of (characters||[])){
      const name=charGroupName(c);
      const key=name?'g:'+name:'__none__';
      if(!map.has(key)) map.set(key,{ key, name, label:name||'그룹 없음', items:[] });
      map.get(key).items.push(c);
    }
    const order=new Map(managedCharGroupNames(pid).map((n,i)=>[n,i]));
    const groups=[...map.values()];
    groups.sort((a,b)=>{
      if(a.key==='__none__'&&b.key!=='__none__') return 1;
      if(b.key==='__none__'&&a.key!=='__none__') return -1;
      if(a.key==='__none__') return 0;
      const ai=order.has(a.name)?order.get(a.name):99999;
      const bi=order.has(b.name)?order.get(b.name):99999;
      if(ai!==bi) return ai-bi;
      return a.name.localeCompare(b.name,'ko');
    });
    return groups;
  }

  /* ------------------------------------------------------------------ *
   *  데이터 정규화 (읽기 전용) · 변경 시 필드 생성
   * ------------------------------------------------------------------ */
  function normalizedCharts(r){
    const raw=r&&Array.isArray(r.relationCharts)?r.relationCharts:[];
    const out=[];
    raw.forEach((rc,ci)=>{
      if(!rc||typeof rc!=='object') return;
      const chartId=trim(rc.id)||('rcc_'+ci);
      const members=[];
      const seenMember=new Set();
      (Array.isArray(rc.members)?rc.members:[]).forEach((m,mi)=>{
        if(!m) return;
        const o=(typeof m==='string')?{name:m}:m;
        let id=trim(o.id)||('rcm_'+ci+'_'+mi);
        if(seenMember.has(id)) id=id+'_'+mi;
        const name=normName(o.name);
        const charId=trim(o.charId);
        if(!name&&!charId) return;
        seenMember.add(id);
        const item={ id, name: name||'이름 없음' };
        if(charId) item.charId=charId;
        members.push(item);
      });
      const memberIds=new Set(members.map(m=>m.id));
      const arrows=[];
      const seenArrow=new Set();
      (Array.isArray(rc.arrows)?rc.arrows:[]).forEach((a,ai)=>{
        if(!a||typeof a!=='object') return;
        const from=trim(a.from), to=trim(a.to);
        if(!memberIds.has(from)||!memberIds.has(to)||from===to) return;
        let aid=trim(a.id)||('rca_'+ci+'_'+ai);
        if(seenArrow.has(aid)) aid=aid+'_'+ai;
        seenArrow.add(aid);
        arrows.push({
          id:aid, from, to,
          style:a.style==='dashed'?'dashed':'solid',
          dir:(a.dir==='backward'||a.dir==='both')?a.dir:'forward',
          color:COLORS.includes(a.color)?a.color:'red',
          label:trim(a.label).slice(0,60)
        });
      });
      out.push({ id:chartId, title:normName(rc.title)||('관계도 '+(ci+1)), members, arrows });
    });
    return out;
  }
  function ensureCharts(r){
    if(!r) return [];
    if(!Array.isArray(r.relationCharts)) r.relationCharts=[];
    const arr=[];
    r.relationCharts.forEach((c,ci)=>{
      if(!c||typeof c!=='object') return;
      if(!trim(c.id)) c.id='rcc_'+ci;
      if(!Array.isArray(c.members)) c.members=[];
      if(!Array.isArray(c.arrows)) c.arrows=[];
      c.members.forEach((m,mi)=>{ if(m&&typeof m==='object'&&!trim(m.id)) m.id='rcm_'+ci+'_'+mi; });
      c.arrows.forEach((a,ai)=>{ if(a&&typeof a==='object'&&!trim(a.id)) a.id='rca_'+ci+'_'+ai; });
      arr.push(c);
    });
    r.relationCharts=arr;
    return arr;
  }
  function chartForMutation(r, chartId){
    const charts=ensureCharts(r);
    return charts.find(c=>String(c.id)===String(chartId))||null;
  }
  function nextChartTitle(charts){
    const used=new Set(charts.map(c=>normName(c.title)));
    let n=charts.length+1;
    while(used.has('관계도 '+n)) n++;
    return '관계도 '+n;
  }
  function activeChartFor(r, charts){
    if(!charts.length) return null;
    const wanted=activeChartByRelation.get(String(r.id));
    let c=charts.find(x=>x.id===wanted);
    if(!c){ c=charts[0]; activeChartByRelation.set(String(r.id), c.id); }
    return c;
  }
  function fbKey(rid, cid){ return String(rid)+'|'+String(cid||''); }
  function clearFeedback(){ arrowFormState=null; noticeState={key:'',text:''}; }

  /* ------------------------------------------------------------------ *
   *  배치 계산 — 360px viewBox 안 원형/타원 대칭 배치 (최대 14명)
   * ------------------------------------------------------------------ */
  function textMaxFor(n){ return n<=6?100 : n<=8?92 : n<=10?84 : n<=12?76 : 68; }
  function layoutForCount(n){
    n=Math.max(0, Math.min(MAX_MEMBERS, Number(n)||0));
    const textMax=textMaxFor(n);
    const capWMax=textMax+CAP_PAD_X*2+2;
    const halfW=capWMax/2;
    const cx=W/2;
    const xL=PAD_X+halfW, xR=W-PAD_X-halfW;
    const topDx=halfW+6;
    if(n===0) return { count:0, W, H:0, textMax, capWMax, gap:0, rows:0, slots:[] };
    if(n<=2){
      const H=140, cy=H/2;
      const slots=n===1?[{x:cx,y:cy}]:[{x:xL,y:cy},{x:xR,y:cy}];
      return { count:n, W, H, textMax, capWMax, gap:0, rows:1, slots };
    }
    const rows=Math.ceil(n/2);
    const gapTable={2:80,3:72,4:62,5:56,6:52};
    const gap=gapTable[rows]||48;
    const H=PAD_Y*2+CAP_HMAX+(rows-1)*gap;
    const yOf=row=>PAD_Y+CAP_HMAX/2+row*gap;
    const slots=[];
    if(n%2===0){
      /* 상단 2 · 좌/우 (n-4)/2행 · 하단 2 */
      const m=(n-4)/2;
      slots.push({x:cx-topDx,y:yOf(0)},{x:cx+topDx,y:yOf(0)});
      for(let i=1;i<=m;i++) slots.push({x:xL,y:yOf(i)},{x:xR,y:yOf(i)});
      slots.push({x:cx-topDx,y:yOf(m+1)},{x:cx+topDx,y:yOf(m+1)});
    }else{
      /* 홀수: 상단 중앙 1 · 좌/우 (n-3)/2행 · 하단 2 */
      const k=(n-1)/2;
      slots.push({x:cx,y:yOf(0)});
      for(let i=1;i<=k-1;i++) slots.push({x:xL,y:yOf(i)},{x:xR,y:yOf(i)});
      slots.push({x:cx-topDx,y:yOf(k)},{x:cx+topDx,y:yOf(k)});
    }
    return { count:n, W, H, textMax, capWMax, gap, rows, slots };
  }

  /* ------------------------------------------------------------------ *
   *  이름 맞춤 (개별 인물관계 그래프 282와 같은 측정·줄바꿈 규칙)
   * ------------------------------------------------------------------ */
  let measureCtx=undefined;
  function measureText(text, fontPx, weight){
    const s=String(text==null?'':text);
    if(!s) return 0;
    try{
      if(measureCtx===undefined) measureCtx=null;
      if(!measureCtx&&typeof document!=='undefined'&&typeof document.createElement==='function'){
        const cv=document.createElement('canvas');
        if(cv&&typeof cv.getContext==='function'){
          const ctx=cv.getContext('2d');
          if(ctx&&typeof ctx.measureText==='function') measureCtx=ctx;
        }
      }
      if(measureCtx){
        measureCtx.font=`${weight||800} ${fontPx}px Inter, ui-sans-serif, system-ui, sans-serif`;
        const w=measureCtx.measureText(s).width;
        if(Number.isFinite(w)&&w>0) return w;
      }
    }catch(_){ }
    let w=0;
    for(const ch of Array.from(s)){
      const code=ch.codePointAt(0);
      if(ch===' ') w+=fontPx*0.3;
      else if(code>=0x2e80||(code>=0x1100&&code<=0x11ff)||(code>=0x3130&&code<=0x318f)||(code>=0xac00&&code<=0xd7a3)||(code>=0xff00&&code<=0xff60)) w+=fontPx*1.0;
      else if(/[A-Z]/.test(ch)) w+=fontPx*0.66;
      else if(/[0-9]/.test(ch)) w+=fontPx*0.58;
      else w+=fontPx*0.56;
    }
    return w;
  }
  function truncateLine(text, font, maxWidth, weight){
    const chars=Array.from(String(text==null?'':text));
    if(measureText(chars.join(''), font, weight)<=maxWidth+0.01) return chars.join('');
    let lo=1, hi=chars.length-1, best=0;
    while(lo<=hi){
      const mid=(lo+hi)>>1;
      const cand=chars.slice(0,mid).join('')+'…';
      if(measureText(cand, font, weight)<=maxWidth+0.01){ best=mid; lo=mid+1; } else hi=mid-1;
    }
    return best>0?chars.slice(0,best).join('')+'…':'…';
  }
  function fitLabel(name, baseFont, minFont, maxWidth, weight){
    const full=normName(name)||'이름 없음';
    const w0=measureText(full, baseFont, weight);
    if(w0<=maxWidth+0.01) return { lines:[full], text:full, font:baseFont, w:w0, full, truncated:false };
    const words=full.split(' ');
    if(words.length>1){
      const bestSplit=font=>{
        let best=null;
        for(let i=1;i<words.length;i++){
          const a=words.slice(0,i).join(' '), b=words.slice(i).join(' ');
          const wa=measureText(a, font, weight), wb=measureText(b, font, weight);
          const mw=Math.max(wa,wb);
          if(mw<=maxWidth+0.01){
            if(!best||mw<best.mw-0.01||(Math.abs(mw-best.mw)<=0.01&&Math.abs(wa-wb)<Math.abs(best.wa-best.wb))) best={a,b,wa,wb,mw};
          }
        }
        return best;
      };
      let sp=bestSplit(baseFont), font=baseFont;
      if(!sp){
        for(let step=1;step<=20;step++){
          const f=Math.round((baseFont-step*0.5)*10)/10;
          if(f<minFont-1e-6) break;
          sp=bestSplit(f);
          if(sp){ font=f; break; }
        }
      }
      if(sp) return { lines:[sp.a,sp.b], text:sp.a+' '+sp.b, font, w:sp.mw, full, truncated:false, twoLine:true };
      let fb=null;
      for(let i=1;i<words.length;i++){
        const a=words.slice(0,i).join(' '), b=words.slice(i).join(' ');
        const mw=Math.max(measureText(a,minFont,weight), measureText(b,minFont,weight));
        if(!fb||mw<fb.mw) fb={a,b,mw};
      }
      if(fb){
        const a2=truncateLine(fb.a,minFont,maxWidth,weight), b2=truncateLine(fb.b,minFont,maxWidth,weight);
        return { lines:[a2,b2], text:a2+' '+b2, font:minFont, w:Math.max(measureText(a2,minFont,weight),measureText(b2,minFont,weight)), full, truncated:true, twoLine:true };
      }
    }
    let font=Math.max(minFont, Math.floor(baseFont*(maxWidth/w0)*10)/10);
    let w=measureText(full, font, weight);
    if(w<=maxWidth+0.01) return { lines:[full], text:full, font, w, full, truncated:false };
    font=minFont;
    const text=truncateLine(full, font, maxWidth, weight);
    return { lines:[text], text, font, w:measureText(text,font,weight), full, truncated:true };
  }

  /* ------------------------------------------------------------------ *
   *  노드 배치 · 화살표 기하 계산
   * ------------------------------------------------------------------ */
  function buildNodesFor(chart, r){
    const members=chart&&Array.isArray(chart.members)?chart.members:[];
    const layout=layoutForCount(members.length);
    const nodes=members.map((m,i)=>{
      const slot=layout.slots[i]||{x:layout.W/2,y:layout.H/2};
      const name=memberName(m, r);
      const fit=fitLabel(name, NAME_FONT, NAME_MIN_FONT, layout.textMax, 800);
      const w=Math.min(layout.capWMax, Math.max(CAP_MIN_W, Math.ceil(fit.w+CAP_PAD_X*2+2)));
      const h=fit.lines.length>1?CAP_H2:CAP_H1;
      return { index:i, memberId:m.id, name, cx:slot.x, cy:slot.y, w, h, halfW:w/2, halfH:h/2, fit };
    });
    return { layout, nodes };
  }
  function edgePoint(node, tx, ty, gap){
    const dx=tx-node.cx, dy=ty-node.cy;
    const len=Math.hypot(dx,dy)||1;
    const ux=dx/len, uy=dy/len;
    const hw=node.halfW+gap, hh=node.halfH+gap;
    const sx=Math.abs(ux)>1e-6?hw/Math.abs(ux):Infinity;
    const sy=Math.abs(uy)>1e-6?hh/Math.abs(uy):Infinity;
    const t=Math.min(sx,sy);
    return { x:node.cx+ux*t, y:node.cy+uy*t };
  }
  function cubicAt(p0, c1, c2, p3, t){
    const u=1-t;
    const a=u*u*u, b=3*u*u*t, c=3*u*t*t, d=t*t*t;
    return { x:a*p0.x+b*c1.x+c*c2.x+d*p3.x, y:a*p0.y+b*c1.y+c*c2.y+d*p3.y };
  }
  function cubicExtent(p0, c1, c2, p3){
    const out={ minX:Math.min(p0.x,p3.x), maxX:Math.max(p0.x,p3.x), minY:Math.min(p0.y,p3.y), maxY:Math.max(p0.y,p3.y), minXt:0, maxXt:0 };
    for(let i=1;i<32;i++){
      const t=i/32, pt=cubicAt(p0,c1,c2,p3,t);
      if(pt.x<out.minX){ out.minX=pt.x; out.minXt=t; }
      if(pt.x>out.maxX){ out.maxX=pt.x; out.maxXt=t; }
      if(pt.y<out.minY) out.minY=pt.y;
      if(pt.y>out.maxY) out.maxY=pt.y;
    }
    return out;
  }
  /* arrows: [{id,from,to,dir,color,style,label}] — 같은 두 인물(무순 쌍) 사이 여러 화살표는 quadratic Bézier로 오프셋
     v3.1.15: 같은 열(좌끼리·우끼리) 비인접 화살표는 바깥쪽 여백으로 우회하는 3차 Bézier(계단식 깊이) */
  function computeArrowGeometry(arrows, nodes){
    if(!nodes||!nodes.length) return new Map();
    const nodeById=new Map(nodes.map(n=>[String(n.memberId), n]));
    const indexById=new Map(nodes.map(n=>[String(n.memberId), n.index]));
    const valid=(arrows||[]).filter(a=>nodeById.has(String(a.from))&&nodeById.has(String(a.to))&&String(a.from)!==String(a.to));
    /* v3.6.5: 위·아래 행 자리(가장 위 행 · 가장 아래 행)와 좌우 열 구분.
       위·아래 행 사이 중간 y의 노드가 좌우 열 노드다. */
    const minCy=Math.min(...nodes.map(n=>n.cy)), maxCy=Math.max(...nodes.map(n=>n.cy));
    const isRowNode=n=>n.cy<=minCy+0.5||n.cy>=maxCy-0.5;
    const columnSideOf=n=>isRowNode(n)?'':(n.cx<W/2?'left':'right');
    const rowSideOf=n=>isRowNode(n)?(n.cx<W/2-0.5?'left':(n.cx>W/2+0.5?'right':'')):'';
    const entries=valid.map((a,order)=>{
      const A=nodeById.get(String(a.from)), B=nodeById.get(String(a.to));
      const e={ arrow:a, A, B, ai:indexById.get(String(a.from)), bi:indexById.get(String(a.to)), order, kind:'', bypass:false, side:'', skipped:[], span:0, lane:-1, clearance:0 };
      if(Math.abs(A.cx-B.cx)<COLUMN_EPS && Math.abs(A.cy-B.cy)>0.5){
        const lo=Math.min(A.cy,B.cy), hi=Math.max(A.cy,B.cy);
        e.skipped=nodes.filter(n=>n!==A && n!==B && Math.abs(n.cx-A.cx)<COLUMN_EPS && n.cy>lo+0.5 && n.cy<hi-0.5);
        if(e.skipped.length){
          e.bypass=true;
          e.kind='column';
          e.span=e.skipped.length;
          e.side=(A.cx<=W/2)?'left':'right';
        }
      }else if(isRowNode(A)!==isRowNode(B)){
        /* v3.6.5: 위·아래 행 자리 ↔ 좌우 열 — 가까운 쪽(같은 side)은 바깥 괄호 곡선, 먼 쪽은 직선(일반 그룹) */
        const R=isRowNode(A)?A:B, C=isRowNode(A)?B:A;
        const rs=rowSideOf(R), cs=columnSideOf(C);
        if(rs && cs && rs===cs){
          const lo=Math.min(R.cy,C.cy), hi=Math.max(R.cy,C.cy);
          e.bypass=true;
          e.kind='rowcol';
          e.side=rs;
          e.skipped=nodes.filter(n=>n!==R && n!==C && !isRowNode(n) && columnSideOf(n)===rs && n.cy>lo+0.5 && n.cy<hi-0.5);
          e.span=e.skipped.length;
        }
      }
      return e;
    });
    /* 같은 쪽 바깥 여백: 스팬 큰 곡선일수록 바깥 차선, 모든 우회 화살표에 서로 다른 차선을 배정(계단식) */
    ['left','right'].forEach(side=>{
      const list=entries.filter(e=>e.bypass&&e.side===side);
      list.sort((x,y)=>(y.span-x.span)
        ||(Math.min(x.ai,x.bi)-Math.min(y.ai,y.bi))
        ||(Math.max(x.ai,x.bi)-Math.max(y.ai,y.bi))
        ||(x.order-y.order));
      /* 스팬이 큰 곡선일수록 더 바깥 차선(큰 lane) — 안쪽 곡선과 겹치지 않는 계단식 깊이.
         차선이 아무리 많아도 최대 돌출은 BYPASS_MAX_OUT을 넘지 않게 간격을 자동 축소 */
      const laneCount=list.length;
      const laneStep=laneCount>1?Math.max(2, Math.min(BYPASS_LANE_STEP, (BYPASS_MAX_OUT-BYPASS_CLEARANCE)/(laneCount-1))):BYPASS_LANE_STEP;
      list.forEach((e,i)=>{
        e.lane=laneCount-1-i;
        e.clearance=Math.min(BYPASS_MAX_OUT, BYPASS_CLEARANCE+e.lane*laneStep);
      });
    });
    /* 같은 쌍 다중 화살표(우회 제외) 오프셋 그룹 */
    const groups=new Map();
    entries.filter(e=>!e.bypass).forEach(e=>{
      const key=[String(e.arrow.from),String(e.arrow.to)].sort().join('|');
      if(!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    });
    const geo=new Map();
    for(const list of groups.values()){
      const k=list.length;
      list.forEach((e,j)=>{
        const a=e.arrow, A=e.A, B=e.B;
        let offset=0, curved=false, ctrlX=0, ctrlY=0, p1=null, p2=null, d='';
        if(k>1){
          offset=(j-(k-1)/2)*CURVE_SPACING;
          if(Math.abs(offset)>0.01){
            curved=true;
            const ai=e.ai, bi=e.bi;
            const C=ai<bi?A:B, D=ai<bi?B:A;
            let dx=D.cx-C.cx, dy=D.cy-C.cy;
            const len=Math.hypot(dx,dy)||1;
            const nx=-dy/len, ny=dx/len;
            ctrlX=(A.cx+B.cx)/2+nx*offset*2;
            ctrlY=(A.cy+B.cy)/2+ny*offset*2;
          }
        }
        if(curved){
          p1=edgePoint(A, ctrlX, ctrlY, EDGE_GAP);
          p2=edgePoint(B, ctrlX, ctrlY, EDGE_GAP);
          d=`M ${f1(p1.x)} ${f1(p1.y)} Q ${f1(ctrlX)} ${f1(ctrlY)} ${f1(p2.x)} ${f1(p2.y)}`;
        }else{
          p1=edgePoint(A, B.cx, B.cy, EDGE_GAP);
          p2=edgePoint(B, A.cx, A.cy, EDGE_GAP);
          d=`M ${f1(p1.x)} ${f1(p1.y)} L ${f1(p2.x)} ${f1(p2.y)}`;
        }
        geo.set(String(a.id), { arrow:a, d, curved, offset, ctrlX, ctrlY, start:p1, end:p2, kind:'', bypass:false, side:'', lane:-1, span:0 });
      });
    }
    /* 같은 열 비인접: 바깥쪽 여백으로 완만하게 우회하는 3차 Bézier — 바깥쪽 옆 변에서 출발·도착
       v3.1.16: 제어점 y를 출발·도착 y와 같게 두어 y(t)는 단조 증가, x(t)는 한 번만 꺾이는 괄호형 C 곡선.
       t=0.5에서 x=(p1.x+p2.x)/8+0.75*curveX 이므로 최대 돌출은 (노드 바깥 변 → curveX)의 3/4 지점으로 예측 가능하고,
       보정(반복 상한 6회)으로 극값을 [바깥 변+clearance, 바깥 변+BYPASS_MAX_OUT] 안에 가둔다 */
    for(const e of entries.filter(x=>x.bypass)){
      const a=e.arrow, A=e.A, B=e.B;
      const dir=e.side==='left'?-1:1;
      const p1={ x:A.cx+dir*(A.w/2+EDGE_GAP), y:A.cy };
      const p2={ x:B.cx+dir*(B.w/2+EDGE_GAP), y:B.cy };
      /* 기준선: 같은 쪽(왼쪽/오른쪽) 열 전체 노드의 바깥 변 중 가장 바깥쪽 — 같은 쪽 곡선들이 서로 겹치지 않는 동심 괄호가 된다
         (v3.6.5: 위·아래 행 ↔ 열 곡선도 같은 열 기준선·차선을 공유한다) */
      const sideColumnNodes=nodes.filter(n=>!isRowNode(n)&&columnSideOf(n)===e.side);
      const columnNodes=sideColumnNodes.length?sideColumnNodes:nodes.filter(n=>Math.abs(n.cx-A.cx)<COLUMN_EPS);
      const baseX=e.side==='left'
        ? Math.min(...columnNodes.map(n=>n.cx-n.w/2))
        : Math.max(...columnNodes.map(n=>n.cx+n.w/2));
      const clearance=Math.min(BYPASS_MAX_OUT, e.clearance||BYPASS_CLEARANCE);
      const targetX=baseX+dir*clearance;
      let curveX=(targetX-(p1.x+p2.x)/8)/0.75;
      const out=x=>x*dir; // 바깥쪽일수록 큰 값
      const outMin=out(baseX)+clearance, outMax=out(baseX)+BYPASS_MAX_OUT;
      for(let pass=0;pass<BYPASS_ADJUST_PASSES;pass++){
        const c1={ x:curveX, y:p1.y }, c2={ x:curveX, y:p2.y };
        const ext=cubicExtent(p1,c1,c2,p2);
        const left=e.side==='left';
        const extX=left?ext.minX:ext.maxX;
        const tE=left?ext.minXt:ext.maxXt;
        const outExt=out(extX);
        const want=Math.max(outMin, Math.min(targetX*dir, outMax));
        const diff=want-outExt;
        if(Math.abs(diff)<=0.1) break;
        /* v3.6.5: 괄호형 C 곡선의 x(t)=u³p1x+3ut·curveX+t³p2x — 극점 t에서 ∂x/∂curveX=3u·t(≤0.75).
           위·아래 행에서 오는 비대칭 끝점에서도 차선 clearance에 맞도록 극점 기울기로 보정한다. */
        const slope=dir*3*(1-tE)*tE;
        if(Math.abs(slope)<0.05) break;
        let step=diff/slope;
        if(step>120) step=120; else if(step<-120) step=-120;
        curveX+=step;
      }
      const c1={ x:curveX, y:p1.y }, c2={ x:curveX, y:p2.y };
      const d=`M ${f1(p1.x)} ${f1(p1.y)} C ${f1(c1.x)} ${f1(c1.y)} ${f1(c2.x)} ${f1(c2.y)} ${f1(p2.x)} ${f1(p2.y)}`;
      const ext=cubicExtent(p1,c1,c2,p2);
      geo.set(String(a.id), { arrow:a, d, curved:true, offset:0, ctrlX:curveX, ctrlY:(p1.y+p2.y)/2, start:p1, end:p2, kind:e.kind, bypass:true, side:e.side, lane:e.lane, span:e.span, clearance, ext });
    }
    return geo;
  }

  /* ------------------------------------------------------------------ *
   *  SVG 렌더 (281·282 개별 인물관계 그래프와 같은 선·화살촉·노드·글꼴 비율)
   * ------------------------------------------------------------------ */
  /* v3.1.17: markerPrefix를 넘기면(예: PDF 문서 안 여러 관계도) 화살촉 <marker> id가 문서 안에서 겹치지 않는다. 화면은 기본값 '' 그대로. */
  function arrowDefs(markerPrefix){
    const p=markerPrefix||'';
    return `<defs>${COLORS.map(c=>{
      const id=cap(c);
      return `<marker id="${p}rcArrow${id}End" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="${MARKER_SIZE}" markerHeight="${MARKER_SIZE}" orient="auto"><path class="rcArrowHead is-${c}" d="M0,1.2 L10,5 L0,8.8 Z"/></marker>`
        +`<marker id="${p}rcArrow${id}Start" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="${MARKER_SIZE}" markerHeight="${MARKER_SIZE}" orient="auto-start-reverse"><path class="rcArrowHead is-${c}" d="M0,1.2 L10,5 L0,8.8 Z"/></marker>`;
    }).join('')}</defs>`;
  }
  function labelSvg(fit, x, y){
    const lines=(fit&&Array.isArray(fit.lines)&&fit.lines.length)?fit.lines:[String((fit&&fit.text)||'')];
    const fs=(fit&&fit.font?fit.font:NAME_FONT).toFixed(1);
    if(lines.length<=1){
      return `<text class="rcNodeName" x="${f1(x)}" y="${f1(y)}" dy=".35em" text-anchor="middle" font-size="${fs}" font-weight="800" data-rc-lines="1">${esc(lines[0]||'')}</text>`;
    }
    const lineH=Math.round((fit.font||NAME_FONT)*1.15*10)/10;
    const firstY=y-lineH*(lines.length-1)/2;
    const spans=lines.map((ln,i)=>`<tspan x="${f1(x)}" dy="${i===0?'.35em':lineH.toFixed(1)}">${esc(ln)}</tspan>`).join('');
    return `<text class="rcNodeName rcTwoLine" x="${f1(x)}" y="${f1(firstY)}" text-anchor="middle" font-size="${fs}" font-weight="800" data-rc-lines="${lines.length}">${spans}</text>`;
  }
  function svgForChart(chart, r, opts){
    const markerPrefix=(opts&&opts.markerPrefix)||'';
    const { layout, nodes }=buildNodesFor(chart, r);
    if(!nodes.length) return '';
    const arrows=(chart.arrows||[]).map(a=>({
      id:a.id, from:a.from, to:a.to,
      style:a.style==='dashed'?'dashed':'solid',
      dir:(a.dir==='backward'||a.dir==='both')?a.dir:'forward',
      color:COLORS.includes(a.color)?a.color:'red',
      label:trim(a.label)
    }));
    const geo=computeArrowGeometry(arrows, nodes);
    const nameById=new Map(nodes.map(n=>[String(n.memberId), n.name]));
    const edges=arrows.map(a=>{
      const g=geo.get(String(a.id));
      if(!g) return '';
      const c=cap(a.color);
      const startM=(a.dir==='backward'||a.dir==='both')?` marker-start="url(#${markerPrefix}rcArrow${c}Start)"`:'';
      const endM=(a.dir==='forward'||a.dir==='both')?` marker-end="url(#${markerPrefix}rcArrow${c}End)"`:'';
      const fromName=nameById.get(String(a.from))||'';
      const toName=nameById.get(String(a.to))||'';
      const title=`${fromName} ${DIR_SYMBOL[a.dir]} ${toName}${a.label?' · '+a.label:''}`;
      return `<g class="rcEdge" data-rc-arrow="${escAttr(a.id)}" data-rc-from="${escAttr(a.from)}" data-rc-to="${escAttr(a.to)}" data-rc-dir="${a.dir}" data-rc-style="${a.style}" data-rc-color="${a.color}" data-rc-label="${escAttr(a.label)}" data-rc-curved="${g.curved?1:0}" data-rc-curve-offset="${g.offset}" data-rc-bypass="${g.bypass?1:0}" data-rc-bypass-side="${g.side||''}" data-rc-bypass-lane="${g.lane>=0?g.lane:''}" data-rc-bypass-span="${g.span||0}" data-rc-bypass-kind="${g.kind||''}">`
        +`<title>${esc(title)}</title>`
        +`<path class="rcEdgeLine is-${a.color}${a.style==='dashed'?' is-dashed':''}" d="${g.d}"${startM}${endM}/>`
        +`</g>`;
    }).join('');
    /* v3.1.15: 우회 곡선이 바깥으로 나가는 만큼 viewBox 좌우를 동적으로 넓힌다(노드 좌표는 그대로) */
    let pathMinX=0, pathMaxX=layout.W;
    for(const g of geo.values()){
      if(!g.bypass||!g.ext) continue;
      if(g.ext.minX<pathMinX) pathMinX=g.ext.minX;
      if(g.ext.maxX>pathMaxX) pathMaxX=g.ext.maxX;
    }
    const padLeft=pathMinX<0?Math.ceil(-pathMinX+BYPASS_VIEW_PAD):0;
    const padRight=pathMaxX>layout.W?Math.ceil(pathMaxX-layout.W+BYPASS_VIEW_PAD):0;
    const vbX=-padLeft;
    const vbW=layout.W+padLeft+padRight;
    const nodeSvg=nodes.map(n=>`<g class="rcNode" data-rc-node="${escAttr(n.memberId)}" data-rc-node-index="${n.index}" data-rc-lines="${n.fit.lines.length}">`
      +`<rect class="rcNodePill" x="${f1(n.cx-n.w/2)}" y="${f1(n.cy-n.h/2)}" width="${f1(n.w)}" height="${f1(n.h)}" rx="${CAP_RX}" ry="${CAP_RX}"/>`
      +labelSvg(n.fit, n.cx, n.cy)
      +`</g>`).join('');
    const aria=`${normName(r&&r.title)||'조직도'} 내부 관계도: ${chart.title||'관계도'} · 인물 ${nodes.length}명`;
    return `<svg class="rcGraphSvg" viewBox="${vbX} 0 ${vbW} ${layout.H}" style="max-width:${vbW}px" role="img" aria-label="${escAttr(aria)}" data-rc-graph-count="${nodes.length}" data-rc-graph-width="${layout.W}" data-rc-graph-height="${layout.H}" data-rc-viewbox-x="${vbX}" data-rc-viewbox-width="${vbW}" preserveAspectRatio="xMidYMid meet">${arrowDefs(markerPrefix)}${edges}${nodeSvg}</svg>`;
  }

  /* ------------------------------------------------------------------ *
   *  상세 모달 HTML
   * ------------------------------------------------------------------ */
  function directionSelectHtml(sel){
    return DIR_OPTIONS.map(([val,label])=>`<option value="${val}" ${sel===val?'selected':''}>${esc(label)}</option>`).join('');
  }
  function styleSelectHtml(sel){
    return STYLE_OPTIONS.map(([val,label])=>`<option value="${val}" ${sel===val?'selected':''}>${esc(label)}</option>`).join('');
  }
  function arrowFormHtml(r, chart, form){
    const members=chart.members;
    const editing=form&&form.arrowId?chart.arrows.find(a=>String(a.id)===String(form.arrowId)):null;
    const cur=editing||{ from:members[0]?members[0].id:'', to:members[1]?members[1].id:'', style:'solid', dir:'forward', color:'red', label:'' };
    let curTo=cur.to;
    if(!editing && cur.from&&curTo&&cur.from===curTo) curTo=members[1]?members[1].id:'';
    const opts=sel=>members.map(m=>`<option value="${escAttr(m.id)}" ${String(m.id)===String(sel)?'selected':''}>${esc(memberName(m, r))}</option>`).join('');
    const colorOpts=COLORS.map(c=>`<button type="button" class="rcColorOpt is-${c}" data-rc-arrow-color="${c}" aria-pressed="${cur.color===c?'true':'false'}" onclick="rcPickArrowColor(this)"><span class="rcColorDot is-${c}" aria-hidden="true"></span><span class="rcColorName">${esc(COLOR_NAMES[c])}</span></button>`).join('');
    return `<div class="rcArrowForm" data-rc-arrow-form data-rc-arrow-edit-id="${escAttr(editing?editing.id:'')}">`
      +`<div class="rcArrowFormTitle"><b>${editing?'관계 화살표 수정':'관계 화살표 추가'}</b></div>`
      +`<div class="rcFormRow">`
      +`<label class="rcFormField"><span>인물 A</span><select data-rc-arrow-from>${opts(cur.from)}</select></label>`
      +`<label class="rcFormField"><span>인물 B</span><select data-rc-arrow-to>${opts(curTo)}</select></label>`
      +`</div>`
      +`<div class="rcFormRow">`
      +`<label class="rcFormField"><span>선 종류</span><select data-rc-arrow-style>${styleSelectHtml(cur.style)}</select></label>`
      +`<label class="rcFormField"><span>방향</span><select data-rc-arrow-dir>${directionSelectHtml(cur.dir)}</select></label>`
      +`</div>`
      +`<div class="rcFormField"><span>화살표 색상</span><div class="rcColorOpts" data-rc-arrow-colors role="group" aria-label="화살표 색상">${colorOpts}</div></div>`
      +`<label class="rcFormField"><span>관계 설명 (선택 · 표 위에는 표시되지 않아요)</span><input type="text" data-rc-arrow-label maxlength="60" value="${escAttr(cur.label||'')}" placeholder="예: 질투대상"></label>`
      +`<div class="rcFormActions">`
      +`<button type="button" class="rcRowBtn" data-rc-arrow-cancel onclick="rcCancelArrowForm()">취소</button>`
      +`<button type="button" class="rcPrimaryBtn" data-rc-arrow-save onclick="rcSaveArrow(${jsAttr(r.id)},${jsAttr(chart.id)})">${editing?'수정 완료':'추가'}</button>`
      +`</div>`
      +`</div>`;
  }
  function arrowRowHtml(a, chart, r){
    const fromName=memberName(chart.members.find(m=>String(m.id)===String(a.from)), r);
    const toName=memberName(chart.members.find(m=>String(m.id)===String(a.to)), r);
    const sym=DIR_SYMBOL[a.dir]||'→';
    const label=trim(a.label);
    const text=`${fromName} ${sym} ${toName}${label?' : '+label:''}`;
    return `<div class="rcArrowRow" data-rc-arrow-row="${escAttr(a.id)}" data-rc-color="${a.color}" data-rc-style="${a.style}" data-rc-dir="${a.dir}">`
      +`<div class="rcArrowMain"><span class="rcArrowDot is-${a.color}" aria-hidden="true"></span>`
      +`<span class="rcArrowText">${esc(fromName)} <b class="rcArrowDir">${sym}</b> ${esc(toName)}${label?` <span class="rcArrowColon">:</span> <span class="rcArrowLabel">${esc(label)}</span>`:''}</span></div>`
      +`<button type="button" class="rcRowBtn" data-rc-arrow-edit onclick="rcOpenArrowForm(${jsAttr(r.id)},${jsAttr(chart.id)},${jsAttr(a.id)})">수정</button>`
      +`<button type="button" class="rcRowBtn danger" data-rc-arrow-delete onclick="rcDeleteArrow(${jsAttr(r.id)},${jsAttr(chart.id)},${jsAttr(a.id)})">삭제</button>`
      +`</div>`;
  }
  function isMemberListOpen(rid, cid, count){
    const key=fbKey(rid, cid);
    if(!memberOpenByChart.has(key)) memberOpenByChart.set(key, Number(count)===0);
    return !!memberOpenByChart.get(key);
  }
  function chartPanelHtml(r, chart){
    const rid=r.id, cid=chart.id;
    const members=chart.members;
    const full=members.length>=MAX_MEMBERS;
    const memberOpen=isMemberListOpen(rid, cid, members.length);
    const memberRows=members.map((m,i)=>`<div class="rcMemberRow" data-rc-member="${escAttr(m.id)}">`
      +`<span class="rcMemberIdx">${i+1}</span>`
      +`<span class="rcMemberName">${esc(memberName(m, r))}</span>`
      +(trim(m.charId)?'<span class="rcMemberTag">캐릭터</span>':'')
      +`<button type="button" class="rcRowBtn" data-rc-member-up aria-label="위로" onclick="rcMoveMember(${jsAttr(rid)},${jsAttr(cid)},${jsAttr(m.id)},-1)" ${i===0?'disabled':''}>↑</button>`
      +`<button type="button" class="rcRowBtn" data-rc-member-down aria-label="아래로" onclick="rcMoveMember(${jsAttr(rid)},${jsAttr(cid)},${jsAttr(m.id)},1)" ${i===members.length-1?'disabled':''}>↓</button>`
      +`<button type="button" class="rcRowBtn danger" data-rc-member-delete aria-label="삭제" onclick="rcRemoveMember(${jsAttr(rid)},${jsAttr(cid)},${jsAttr(m.id)})">✕</button>`
      +`</div>`).join('');
    const allChars=projectCharacters(r);
    const used=new Set(members.map(m=>trim(m.charId)).filter(Boolean));
    const avail=allChars.filter(c=>!used.has(c.id));
    const charPickDisabled=full||!allChars.length||!avail.length;
    const charPickLabel=!allChars.length?'프로젝트 캐릭터가 없습니다':(full?'최대 인원에 도달했어요':(!avail.length?'모든 캐릭터를 추가했어요':'프로젝트 캐릭터 선택'));
    const charPickMeta=allChars.length?`${avail.length}명 선택 가능`:'캐릭터 먼저 만들기';
    const notice=noticeState.key===fbKey(rid,cid)?noticeState.text:'';
    const form=arrowFormState&&String(arrowFormState.rid)===String(rid)&&String(arrowFormState.chartId)===String(cid)?arrowFormState:null;
    const svg=svgForChart(chart, r);
    const arrowRows=chart.arrows.map(a=>arrowRowHtml(a, chart, r)).join('');
    return `<div class="rcChartPanel" data-rc-chart-id="${escAttr(cid)}">`
      +`<div class="rcChartTitleRow">`
      +`<input class="rcChartTitleInput" type="text" data-rc-chart-title value="${escAttr(chart.title)}" placeholder="관계도 이름" aria-label="관계도 이름" onchange="rcRenameChart(${jsAttr(rid)},${jsAttr(cid)},this.value)">`
      +`<button type="button" class="rcIconBtn" data-rc-chart-up aria-label="관계도 위로" onclick="rcMoveChart(${jsAttr(rid)},${jsAttr(cid)},-1)" ${chart.__index===0?'disabled':''}>↑</button>`
      +`<button type="button" class="rcIconBtn" data-rc-chart-down aria-label="관계도 아래로" onclick="rcMoveChart(${jsAttr(rid)},${jsAttr(cid)},1)" ${chart.__index===chart.__count-1?'disabled':''}>↓</button>`
      +`<button type="button" class="rcIconBtn danger" data-rc-chart-delete onclick="rcDeleteChart(${jsAttr(rid)},${jsAttr(cid)})">삭제</button>`
      +`</div>`
      +`<div class="rcBlock rcMemberBlock" data-rc-member-block data-rc-member-open="${memberOpen?1:0}">`
      +`<button type="button" class="rcBlockHead rcMemberToggle" data-rc-member-toggle aria-expanded="${memberOpen?'true':'false'}" onclick="rcToggleMembers(${jsAttr(rid)},${jsAttr(cid)})">`
      +`<span class="rcMemberToggleTitle"><b>인물</b><span class="rcBlockMeta" data-rc-member-count>${members.length} / ${MAX_MEMBERS}명</span></span>`
      +`<span class="rcMemberToggleState" data-rc-member-toggle-label>${memberOpen?'▴ 접기':'▾ 펼치기'}</span>`
      +`</button>`
      +`<div class="rcMemberBody${memberOpen?'':' hidden'}" data-rc-member-body>`
      +`<div class="rcMemberList" data-rc-member-list>${memberRows||'<div class="rcMemberEmpty meta">아직 배치된 인물이 없습니다.</div>'}</div>`
      +`<div class="rcMemberAdd">`
      +`<button type="button" class="rcCharPickBtn" data-rc-char-picker-open aria-haspopup="dialog" aria-label="프로젝트 캐릭터 선택" onclick="rcOpenCharPicker(${jsAttr(rid)},${jsAttr(cid)})" ${charPickDisabled?'disabled':''}>`
      +`<span class="rcCharPickBtnLabel">＋ ${esc(charPickLabel)}</span><span class="rcCharPickBtnMeta">${esc(charPickMeta)}</span>`
      +`</button>`
      +`<div class="rcDirectAdd">`
      +`<input class="rcMemberNameInput" type="text" data-rc-member-input maxlength="40" placeholder="이름 직접 입력" aria-label="인물 이름 직접 입력" ${full?'disabled':''} onkeydown="if(event.key==='Enter'){event.preventDefault();rcAddMemberDirect(${jsAttr(rid)},${jsAttr(cid)});}">`
      +`<button type="button" class="rcAddBtn" data-rc-add-member onclick="rcAddMemberDirect(${jsAttr(rid)},${jsAttr(cid)})" ${full?'disabled':''}>추가</button>`
      +`</div>`
      +`<div class="rcNotice${notice?'':' hidden'}" data-rc-notice role="status">${esc(notice)}</div>`
      +`</div>`
      +`</div>`
      +`<div class="rcGraphCard" data-rc-graph>`
      +(svg?`<div class="rcGraphWrap">${svg}</div>`:'<div class="rcGraphEmpty meta">인물을 추가하면 관계도가 그려집니다.</div>')
      +`</div>`
      +`<div class="rcBlock rcArrowBlock">`
      +`<div class="rcBlockHead"><b>관계</b><span class="rcBlockMeta" data-rc-arrow-count>${chart.arrows.length}개</span></div>`
      +`<div class="rcArrowList" data-rc-arrow-list>${arrowRows||'<div class="rcArrowEmpty meta">아직 관계 화살표가 없습니다.</div>'}</div>`
      +`<button type="button" class="rcAddArrowBtn" data-rc-add-arrow onclick="rcOpenArrowForm(${jsAttr(rid)},${jsAttr(cid)},'')">관계 화살표 추가</button>`
      +(form?arrowFormHtml(r, chart, form):'')
      +`</div>`
      +`</div>`
      +`</div>`;
  }
  function sectionHtml(r){
    if(!isOrg(r)) return '';
    const charts=normalizedCharts(r);
    charts.forEach((c,i)=>{ c.__index=i; c.__count=charts.length; });
    const active=activeChartFor(r, charts);
    const rid=r.id;
    const tabs=charts.map(c=>`<button type="button" class="rcChartTab${active&&active.id===c.id?' active':''}" role="tab" aria-selected="${active&&active.id===c.id?'true':'false'}" data-rc-chart-tab="${escAttr(c.id)}" onclick="rcSelectChart(${jsAttr(rid)},${jsAttr(c.id)})"><span class="rcChartTabLabel">${esc(c.title)}</span></button>`).join('');
    return `<section class="detailSection rcSection" data-org-relation-charts data-rc-relation-id="${escAttr(rid)}">`
      +`<div class="rcHead"><div class="detailLabel">내부 관계도</div><span class="rcCount" data-rc-chart-count>관계도 ${charts.length}개</span></div>`
      +`<div class="rcChartTabs" role="tablist" aria-label="내부 관계도 선택">${tabs}`
      +`<button type="button" class="rcChartAddBtn" data-rc-add-chart onclick="rcAddChart(${jsAttr(rid)})">+ 관계도 추가</button></div>`
      +(active
        ? chartPanelHtml(r, active)
        : `<div class="rcEmpty" data-rc-empty>아직 내부 관계도가 없습니다. [+ 관계도 추가]로 팀·그룹별 관계도를 만들어 보세요.</div>`)
      +`<div class="rcHint" data-rc-hint>최대 ${MAX_MEMBERS}명 · PDF 시 관계 화살표 최대 ${PDF_ARROW_MAX}개(3열) 표시</div>`
      +`</section>`;
  }

  /* ------------------------------------------------------------------ *
   *  v3.1.15: 프로젝트 캐릭터 선택 피커 모달 (그룹 묶음 · 검색 · 추가됨 표시)
   * ------------------------------------------------------------------ */
  function charPickerGroupHtml(g, used, full, rid, cid){
    const openGroups=(charPickerState&&charPickerState.openGroups)||{};
    const userOpen=!!openGroups[g.key];
    const rows=g.items.map(c=>{
      const added=used.has(c.id);
      const name=normName(c.name)||'이름 없음';
      const role=trim(c.role);
      return `<button type="button" class="rcPickRow${added?' is-added':''}" data-rc-pick-char-row="${escAttr(c.id)}" data-rc-pick-char-id="${escAttr(c.id)}" data-rc-pick-search="${escAttr((name+' '+(role||'')+' '+g.label).toLowerCase())}" ${added||full?'disabled':''} aria-pressed="${added?'true':'false'}" onclick="rcPickCharFromModal(${jsAttr(rid)},${jsAttr(cid)},${jsAttr(c.id)})">`
        +`<span class="rcPickRowMain"><span class="rcPickRowName">${esc(name)}</span>${role?`<span class="rcPickRowRole">${esc(role)}</span>`:''}</span>`
        +(added?'<span class="rcPickRowState is-added" data-rc-pick-added>✓ 추가됨</span>':'<span class="rcPickRowState" data-rc-pick-add>＋ 추가</span>')
        +`</button>`;
    }).join('');
    const addedCount=g.items.filter(c=>used.has(c.id)).length;
    return `<details class="rcPickGroup" data-rc-pick-group="${escAttr(g.key)}" data-rc-pick-group-name="${escAttr(g.name)}"${userOpen?' open':''}>`
      +`<summary class="rcPickGroupHead" onclick="rcToggleCharPickerGroup(event,this)"><span class="rcPickGroupName"><b>${esc(g.label)}</b></span>`
      +`<span class="rcPickGroupMeta">${addedCount?`<span class="rcPickGroupAdded">${addedCount}명 추가됨</span>`:''}<span class="rcPickGroupCount" data-rc-pick-group-count>${g.items.length}명</span></span></summary>`
      +`<div class="rcPickGroupRows">${rows}</div></details>`;
  }
  function charPickerDialogHtml(r, chart){
    const rid=r.id, cid=chart.id;
    const all=projectCharacters(r);
    const used=new Set(chart.members.map(m=>trim(m.charId)).filter(Boolean));
    const full=chart.members.length>=MAX_MEMBERS;
    const groups=charGroupsFor(all, projectIdOfRel(r));
    const groupsHtml=groups.map(g=>charPickerGroupHtml(g, used, full, rid, cid)).join('');
    const listHtml=all.length
      ? groupsHtml+'<div class="rcPickEmpty meta hidden" data-rc-pick-empty>검색 결과가 없습니다.</div>'
      : '<div class="rcPickEmpty meta">이 프로젝트에 캐릭터가 없습니다. 캐릭터를 먼저 만들어 주세요.</div>';
    const query=charPickerState?trim(charPickerState.query):'';
    const search=all.length>3?`<input class="search rcPickSearch" type="text" data-rc-char-picker-search placeholder="캐릭터 이름 검색" aria-label="캐릭터 검색" value="${escAttr(query)}" oninput="rcFilterCharPicker(this.value)">`:'';
    const note=full?`인물이 최대 ${MAX_MEMBERS}명이라 더 추가할 수 없어요.`:'캐릭터를 누르면 이 관계도의 인물로 추가돼요. 여러 명을 이어서 고를 수 있어요.';
    return `<div class="rcPickDialog" data-rc-char-picker-dialog role="dialog" aria-modal="true" aria-label="프로젝트 캐릭터 선택">`
      +`<div class="rcPickHead"><div class="rcPickTitleWrap"><b>프로젝트 캐릭터 선택</b><span class="rcPickSub" data-rc-char-picker-count>${used.size}명 추가됨 · 전체 ${all.length}명</span></div>`
      +`<button type="button" class="rcPickClose" data-rc-char-picker-close aria-label="닫기" onclick="rcCloseCharPicker()">✕</button></div>`
      +`<div class="rcPickNote meta">${esc(note)}</div>`
      +search
      +`<div class="rcPickScroll" data-rc-char-picker-scroll><div class="rcPickList" data-rc-char-picker-list>${listHtml}</div></div>`
      +`</div>`;
  }
  function applyCharPickerFilter(){
    const layer=document.getElementById('rcCharPickerLayer');
    if(!layer) return;
    const q=trim(charPickerState&&charPickerState.query).toLowerCase();
    const openGroups=(charPickerState&&charPickerState.openGroups)||{};
    let visibleTotal=0;
    layer.querySelectorAll('[data-rc-pick-group]').forEach(group=>{
      const key=group.getAttribute('data-rc-pick-group')||'';
      let visible=0;
      group.querySelectorAll('[data-rc-pick-char-row]').forEach(row=>{
        const show=!q||String(row.getAttribute('data-rc-pick-search')||'').includes(q);
        row.classList.toggle('hidden', !show);
        if(show) visible++;
      });
      group.classList.toggle('hidden', visible===0);
      /* v3.1.16: 기본 닫힘 — 검색어가 있으면 일치 그룹만 자동으로 펼치고, 지우면 사용자 토글 상태(기본 닫힘)로 복원 */
      if(q) group.toggleAttribute('open', visible>0);
      else group.toggleAttribute('open', !!openGroups[key]);
      visibleTotal+=visible;
    });
    const empty=layer.querySelector('[data-rc-pick-empty]');
    if(empty) empty.classList.toggle('hidden', !q||visibleTotal>0);
  }
  /* v3.7.0: 피커 재렌더(innerHTML 전체 교체) 때 스크롤이 맨 위로 튀지 않도록
     교체 직전의 안쪽 스크롤 위치와 검색창 포커스·커서를 잡아 두고 필터 반영 뒤 되돌린다. */
  function captureCharPickerScroll(layer){
    const scroller=layer?layer.querySelector('[data-rc-char-picker-scroll]'):null;
    const active=(typeof document!=='undefined')?document.activeElement:null;
    const searchFocused=!!(active&&layer&&active.matches&&layer.contains(active)&&active.matches('[data-rc-char-picker-search]'));
    return {
      top: scroller?Math.max(0, Number(scroller.scrollTop)||0):0,
      searchFocused,
      selStart: searchFocused&&typeof active.selectionStart==='number'?active.selectionStart:null,
      selEnd: searchFocused&&typeof active.selectionEnd==='number'?active.selectionEnd:null
    };
  }
  function restoreCharPickerScroll(layer, snap){
    if(!layer||!snap) return;
    const applyScroll=()=>{
      const scroller=layer.querySelector('[data-rc-char-picker-scroll]');
      if(!scroller||!(snap.top>0)) return;
      const max=Math.max(0,(Number(scroller.scrollHeight)||0)-(Number(scroller.clientHeight)||0));
      const want=max>0?Math.min(snap.top,max):snap.top;
      try{ scroller.scrollTop=want; }catch(_){ }
    };
    applyScroll();
    if(snap.searchFocused){
      const input=layer.querySelector('[data-rc-char-picker-search]');
      if(input&&typeof input.focus==='function'){
        try{ input.focus({preventScroll:true}); }catch(_){ try{ input.focus(); }catch(__){ } }
        try{ if(snap.selStart!=null&&typeof input.setSelectionRange==='function') input.setSelectionRange(snap.selStart, snap.selEnd==null?snap.selStart:snap.selEnd); }catch(_){ }
      }
    }
    /* Android WebView 는 innerHTML 직후 첫 scrollTop 대입이 레이아웃 계산 전에 무시될 수 있어 다음 프레임에 한 번 더 확인한다. */
    if(typeof requestAnimationFrame==='function'){
      try{ requestAnimationFrame(()=>{ try{ applyScroll(); }catch(_){ } }); }catch(_){ }
    }else if(typeof setTimeout==='function'){
      try{ setTimeout(()=>{ try{ applyScroll(); }catch(_){ } },0); }catch(_){ }
    }
  }
  function openCharPicker(rid, cid){
    const r=getRel(rid); if(!r) return false;
    const chart=normalizedCharts(r).find(c=>String(c.id)===String(cid));
    if(!chart) return false;
    const keepState=!!(charPickerState&&charPickerState.rid===String(rid)&&charPickerState.cid===String(cid));
    if(!keepState) charPickerState={ rid:String(rid), cid:String(cid), query:'', openGroups:{} };
    let layer=document.getElementById('rcCharPickerLayer');
    const hadLayer=!!layer;
    if(!layer){ layer=document.createElement('div'); layer.id='rcCharPickerLayer'; layer.className='rcPickLayer'; document.body.appendChild(layer); }
    const snap=(hadLayer&&keepState)?captureCharPickerScroll(layer):null;
    layer.innerHTML=charPickerDialogHtml(r, chart);
    layer.onclick=function(ev){ if(ev&&ev.target===layer) closeCharPicker(); };
    applyCharPickerFilter();
    if(snap) restoreCharPickerScroll(layer, snap);
    return true;
  }
  function closeCharPicker(){
    const layer=document.getElementById('rcCharPickerLayer');
    if(layer) layer.remove();
    charPickerState=null;
  }
  function refreshCharPickerModal(rid, cid){
    if(!charPickerState||charPickerState.rid!==String(rid)||charPickerState.cid!==String(cid)) return;
    const layer=document.getElementById('rcCharPickerLayer');
    if(!layer){ charPickerState=null; return; }
    const r=getRel(rid);
    const chart=r?normalizedCharts(r).find(c=>String(c.id)===String(cid)):null;
    if(!chart){ closeCharPicker(); return; }
    /* v3.7.0: innerHTML 전체 교체로 .rcPickScroll 의 scrollTop 이 0 으로 초기화되던 문제 —
       교체 직전 위치를 잡아 두고(펼친 그룹·검색어는 charPickerState 가 그대로 유지) 필터 반영 뒤 되돌린다. */
    const snap=captureCharPickerScroll(layer);
    layer.innerHTML=charPickerDialogHtml(r, chart);
    applyCharPickerFilter();
    restoreCharPickerScroll(layer, snap);
  }
  window.rcOpenCharPicker=function(rid, cid){ return openCharPicker(rid, cid); };
  window.rcCloseCharPicker=function(){ closeCharPicker(); };
  window.rcFilterCharPicker=function(value){
    if(!charPickerState) return;
    charPickerState.query=String(value==null?'':value);
    applyCharPickerFilter();
  };
  window.rcToggleCharPickerGroup=function(ev, summary){
    if(ev&&typeof ev.preventDefault==='function') ev.preventDefault();
    const group=summary&&summary.parentElement;
    if(!group||!charPickerState) return;
    const key=group.getAttribute('data-rc-pick-group')||'';
    const next=!group.hasAttribute('open');
    group.toggleAttribute('open', next);
    if(!charPickerState.openGroups) charPickerState.openGroups={};
    charPickerState.openGroups[key]=next;
  };
  window.rcPickCharFromModal=function(rid, cid, charId){
    const r=getRel(rid); if(!r) return;
    const chart=chartForMutation(r, cid); if(!chart) return;
    const id=trim(charId);
    const c=id?getDoc('characters', id):null;
    if(!c||(c.project||'')!==projectIdOfRel(r)){ refreshCharPickerModal(rid, cid); return; }
    if(chart.members.length>=MAX_MEMBERS){
      setNotice(rid, cid, `인물은 최대 ${MAX_MEMBERS}명까지 배치할 수 있어요.`);
      refreshSection(rid);
      refreshCharPickerModal(rid, cid);
      return;
    }
    if(chart.members.some(m=>trim(m.charId)===id)) return;
    chart.members.push({ id:rId('rcm_'), name:normName(c.name)||'이름 없음', charId:id });
    clearFeedback();
    commit(r);
    refreshSection(rid);
    refreshCharPickerModal(rid, cid);
  };
  window.rcToggleMembers=function(rid, cid){
    const r=getRel(rid); if(!r) return;
    const chart=normalizedCharts(r).find(c=>String(c.id)===String(cid));
    const key=fbKey(rid, cid);
    const cur=memberOpenByChart.has(key)?!!memberOpenByChart.get(key):(chart?chart.members.length===0:false);
    memberOpenByChart.set(key, !cur);
    refreshSection(rid);
  };
  window.rcPickArrowColor=function(btn){
    const box=btn&&btn.closest?btn.closest('[data-rc-arrow-colors]'):null;
    if(!box) return;
    box.querySelectorAll('[data-rc-arrow-color]').forEach(b=>b.setAttribute('aria-pressed', b===btn?'true':'false'));
  };

  /* ------------------------------------------------------------------ *
   *  DOM 주입 · 부분 새로고침
   * ------------------------------------------------------------------ */
  function findSection(rid){
    const card=document.getElementById('modalCard');
    if(!card) return null;
    const list=[...card.querySelectorAll('[data-org-relation-charts]')];
    if(rid==null) return list[0]||null;
    return list.find(el=>el.getAttribute('data-rc-relation-id')===String(rid))||null;
  }
  function refreshSection(rid){
    const sec=findSection(rid);
    if(!sec) return false;
    const card=document.getElementById('modalCard');
    const keep=card?(Number(card.scrollTop)||0):0;
    const r=getDoc(KIND, rid);
    if(!isOrg(r)){ sec.remove(); return false; }
    const holder=document.createElement('div');
    holder.innerHTML=sectionHtml(r).trim();
    const next=holder.firstElementChild;
    if(!next) return false;
    sec.replaceWith(next);
    if(card) card.scrollTop=keep;
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
    return true;
  }
  function isRelationDetailCard(card, id){
    if(!card) return false;
    const wanted=String(id);
    return [...card.querySelectorAll('.detailFooter button')].some(b=>String(b.getAttribute('onclick')||'').includes("'relations','"+wanted+"'"));
  }
  function findStructureSection(card){
    if(!card) return null;
    const secs=[...card.querySelectorAll('.detailSection')];
    return secs.find(sec=>{
      const lbl=sec.querySelector('.detailLabel');
      return lbl&&trim(lbl.textContent)==='구조';
    })||null;
  }
  function injectIntoDetail(rid){
    const card=document.getElementById('modalCard');
    if(!card) return false;
    card.querySelectorAll('[data-org-relation-charts]').forEach(el=>el.remove());
    const r=getDoc(KIND, rid);
    if(!isOrg(r)) return false;
    if(!isRelationDetailCard(card, rid)) return false;
    const struct=findStructureSection(card);
    if(!struct) return false;
    const holder=document.createElement('div');
    holder.innerHTML=sectionHtml(r).trim();
    const sec=holder.firstElementChild;
    if(!sec) return false;
    struct.insertAdjacentElement('afterend', sec);
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
    return true;
  }

  /* ------------------------------------------------------------------ *
   *  저장 · 피드백
   * ------------------------------------------------------------------ */
  function commit(r){
    try{ r.updated=Date.now(); }catch(_){ }
    try{ persist(); }catch(_){ }
    try{ if(typeof renderRelations==='function') renderRelations(); }catch(_){ }
  }
  function setNotice(rid, cid, text){
    noticeState={ key:fbKey(rid, cid), text:String(text||'') };
  }
  function showNoticeInPlace(rid, cid, text){
    setNotice(rid, cid, text);
    const sec=findSection(rid);
    const el=sec&&sec.querySelector('[data-rc-notice]');
    if(el){ el.textContent=String(text||''); el.classList.remove('hidden'); }
  }

  /* ------------------------------------------------------------------ *
   *  사용자 동작 (전역 함수)
   * ------------------------------------------------------------------ */
  window.rcAddChart=function(rid){
    const r=getRel(rid); if(!r) return '';
    const charts=ensureCharts(r);
    const chart={ id:rId('rcc_'), title:nextChartTitle(charts), members:[], arrows:[] };
    charts.push(chart);
    activeChartByRelation.set(String(rid), chart.id);
    clearFeedback();
    commit(r);
    refreshSection(rid);
    return chart.id;
  };
  window.rcSelectChart=function(rid, cid){
    const r=getRel(rid); if(!r) return;
    const charts=ensureCharts(r);
    if(!charts.some(c=>String(c.id)===String(cid))) return;
    activeChartByRelation.set(String(rid), String(cid));
    clearFeedback();
    refreshSection(rid);
  };
  window.rcRenameChart=function(rid, cid, value){
    const r=getRel(rid); if(!r) return;
    const charts=ensureCharts(r);
    const i=charts.findIndex(c=>String(c.id)===String(cid));
    if(i<0) return;
    const title=normName(value)||('관계도 '+(i+1));
    if(normName(charts[i].title)===title){ refreshSection(rid); return; }
    charts[i].title=title;
    commit(r);
    refreshSection(rid);
  };
  window.rcMoveChart=function(rid, cid, delta){
    const r=getRel(rid); if(!r) return;
    const charts=ensureCharts(r);
    const i=charts.findIndex(c=>String(c.id)===String(cid));
    if(i<0) return;
    const j=i+Number(delta);
    if(j<0||j>=charts.length) return;
    const tmp=charts[i]; charts[i]=charts[j]; charts[j]=tmp;
    commit(r);
    refreshSection(rid);
  };
  window.rcDeleteChart=function(rid, cid){
    const r=getRel(rid); if(!r) return;
    const charts=ensureCharts(r);
    const i=charts.findIndex(c=>String(c.id)===String(cid));
    if(i<0) return;
    const c=charts[i];
    const hasData=(Array.isArray(c.members)&&c.members.length)||(Array.isArray(c.arrows)&&c.arrows.length);
    if(hasData&&typeof confirm==='function'&&!confirm('이 관계도를 삭제할까요?')) return;
    charts.splice(i,1);
    if(String(activeChartByRelation.get(String(rid))||'')===String(cid)){
      activeChartByRelation.set(String(rid), charts.length?charts[0].id:'');
    }
    clearFeedback();
    commit(r);
    refreshSection(rid);
  };

  function addMemberTo(r, chart, member){
    if(chart.members.length>=MAX_MEMBERS){
      setNotice(r.id, chart.id, `인물은 최대 ${MAX_MEMBERS}명까지 배치할 수 있어요.`);
      refreshSection(r.id);
      return false;
    }
    chart.members.push(member);
    clearFeedback();
    commit(r);
    refreshSection(r.id);
    return true;
  }
  window.rcAddMemberFromSelect=function(rid, cid, charId){
    const r=getRel(rid); if(!r) return;
    const chart=chartForMutation(r, cid); if(!chart) return;
    const id=trim(charId);
    const c=id?getDoc('characters', id):null;
    if(!c||(c.project||'')!==projectIdOfRel(r)){
      setNotice(rid, cid, '캐릭터를 찾을 수 없어요.');
      refreshSection(rid);
      return;
    }
    if(chart.members.length>=MAX_MEMBERS){
      setNotice(rid, cid, `인물은 최대 ${MAX_MEMBERS}명까지 배치할 수 있어요.`);
      refreshSection(rid);
      return;
    }
    if(chart.members.some(m=>trim(m.charId)===id)){
      setNotice(rid, cid, '이미 추가된 캐릭터예요.');
      refreshSection(rid);
      return;
    }
    addMemberTo(r, chart, { id:rId('rcm_'), name:normName(c.name)||'이름 없음', charId:id });
  };
  window.rcAddMemberDirect=function(rid, cid){
    const r=getRel(rid); if(!r) return;
    const chart=chartForMutation(r, cid); if(!chart) return;
    const sec=findSection(rid);
    const input=sec?sec.querySelector('[data-rc-member-input]'):null;
    const name=normName(input?input.value:'');
    if(!name){
      showNoticeInPlace(rid, cid, '이름을 입력해 주세요.');
      return;
    }
    if(chart.members.length>=MAX_MEMBERS){
      setNotice(rid, cid, `인물은 최대 ${MAX_MEMBERS}명까지 배치할 수 있어요.`);
      refreshSection(rid);
      return;
    }
    if(chart.members.some(m=>memberName(m, r)===name||normName(m.name)===name)){
      showNoticeInPlace(rid, cid, '이미 같은 이름의 인물이 있어요.');
      return;
    }
    addMemberTo(r, chart, { id:rId('rcm_'), name });
  };
  window.rcMoveMember=function(rid, cid, mid, delta){
    const r=getRel(rid); if(!r) return;
    const chart=chartForMutation(r, cid); if(!chart) return;
    const i=chart.members.findIndex(m=>String(m.id)===String(mid));
    if(i<0) return;
    const j=i+Number(delta);
    if(j<0||j>=chart.members.length) return;
    const tmp=chart.members[i]; chart.members[i]=chart.members[j]; chart.members[j]=tmp;
    commit(r);
    refreshSection(rid);
  };
  window.rcRemoveMember=function(rid, cid, mid){
    const r=getRel(rid); if(!r) return;
    const chart=chartForMutation(r, cid); if(!chart) return;
    const i=chart.members.findIndex(m=>String(m.id)===String(mid));
    if(i<0) return;
    const linked=chart.arrows.filter(a=>String(a.from)===String(mid)||String(a.to)===String(mid)).length;
    if(linked&&typeof confirm==='function'&&!confirm(`연결된 관계 화살표 ${linked}개도 함께 삭제됩니다. 이 인물을 삭제할까요?`)) return;
    chart.members.splice(i,1);
    chart.arrows=chart.arrows.filter(a=>String(a.from)!==String(mid)&&String(a.to)!==String(mid));
    if(arrowFormState&&String(arrowFormState.rid)===String(rid)&&String(arrowFormState.chartId)===String(cid)) arrowFormState=null;
    clearFeedback();
    commit(r);
    refreshSection(rid);
  };

  window.rcOpenArrowForm=function(rid, cid, aid){
    const r=getRel(rid); if(!r) return;
    const chart=chartForMutation(r, cid); if(!chart) return;
    if(chart.members.length<2){
      setNotice(rid, cid, '관계 화살표를 추가하려면 인물을 2명 이상 배치해 주세요.');
      refreshSection(rid);
      return;
    }
    if(aid&&!chart.arrows.some(a=>String(a.id)===String(aid))) return;
    arrowFormState={ rid:String(rid), chartId:String(cid), arrowId:aid?String(aid):'' };
    noticeState={ key:'', text:'' };
    refreshSection(rid);
  };
  window.rcCancelArrowForm=function(){
    const rid=arrowFormState?arrowFormState.rid:null;
    arrowFormState=null;
    noticeState={ key:'', text:'' };
    if(rid) refreshSection(rid);
  };
  window.rcSaveArrow=function(rid, cid){
    const r=getRel(rid); if(!r) return;
    const chart=chartForMutation(r, cid); if(!chart) return;
    const sec=findSection(rid);
    if(!sec) return;
    const q=sel=>sec.querySelector(sel);
    const fromEl=q('[data-rc-arrow-from]'), toEl=q('[data-rc-arrow-to]');
    const styleEl=q('[data-rc-arrow-style]'), dirEl=q('[data-rc-arrow-dir]');
    const colorEl=q('[data-rc-arrow-color][aria-pressed="true"]');
    const labelEl=q('[data-rc-arrow-label]');
    const from=trim(fromEl&&fromEl.value), to=trim(toEl&&toEl.value);
    const validId=id=>chart.members.some(m=>String(m.id)===String(id));
    if(!arrowFormState||String(arrowFormState.rid)!==String(rid)||String(arrowFormState.chartId)!==String(cid)){
      arrowFormState={ rid:String(rid), chartId:String(cid), arrowId:'' };
    }
    if(!validId(from)||!validId(to)||from===to){
      showNoticeInPlace(rid, cid, '서로 다른 두 인물을 선택해 주세요.');
      return;
    }
    const style=styleEl&&styleEl.value==='dashed'?'dashed':'solid';
    const dir=dirEl&&(dirEl.value==='backward'||dirEl.value==='both')?dirEl.value:'forward';
    const colorVal=colorEl?colorEl.getAttribute('data-rc-arrow-color'):'';
    const color=COLORS.includes(colorVal)?colorVal:'red';
    const label=trim(labelEl&&labelEl.value).slice(0,60);
    const editingId=arrowFormState.arrowId;
    if(editingId){
      const a=chart.arrows.find(x=>String(x.id)===String(editingId));
      if(a){ a.from=from; a.to=to; a.style=style; a.dir=dir; a.color=color; a.label=label; }
    }else{
      chart.arrows.push({ id:rId('rca_'), from, to, style, dir, color, label });
    }
    arrowFormState=null;
    noticeState={ key:'', text:'' };
    commit(r);
    refreshSection(rid);
  };
  window.rcDeleteArrow=function(rid, cid, aid){
    const r=getRel(rid); if(!r) return;
    const chart=chartForMutation(r, cid); if(!chart) return;
    const i=chart.arrows.findIndex(a=>String(a.id)===String(aid));
    if(i<0) return;
    if(typeof confirm==='function'&&!confirm('이 관계 화살표를 삭제할까요?')) return;
    chart.arrows.splice(i,1);
    if(arrowFormState&&String(arrowFormState.arrowId||'')===String(aid)) arrowFormState=null;
    clearFeedback();
    commit(r);
    refreshSection(rid);
  };

  /* ------------------------------------------------------------------ *
   *  상세 모달 열기 훅 — viewDoc('relations', id) 뒤 '구조' 아래에 삽입
   * ------------------------------------------------------------------ */
  const prevViewDoc=window.viewDoc;
  if(typeof prevViewDoc==='function'){
    window.viewDoc=async function(kind, id){
      try{ closeCharPicker(); }catch(_){ }
      const result=await prevViewDoc.apply(this, arguments);
      try{
        if(kind===KIND){
          arrowFormState=null;
          noticeState={ key:'', text:'' };
          memberOpenByChart.clear();
          injectIntoDetail(id);
        }
      }catch(_){ }
      return result;
    };
  }
  const prevCloseModal=window.closeModal;
  if(typeof prevCloseModal==='function'){
    window.closeModal=function(){
      try{ closeCharPicker(); }catch(_){ }
      return prevCloseModal.apply(this, arguments);
    };
  }

  window.csOrgRelationChart={
    KIND, MAX_MEMBERS, PDF_ARROW_MAX, COLORS, DIR_SYMBOL, COLOR_NAMES,
    layoutForCount, fitLabel, measureText,
    normalizedCharts, ensureCharts, memberName, projectCharacters,
    buildNodesFor, computeArrowGeometry, svgForChart, sectionHtml, arrowRowHtml, chartPanelHtml,
    activeChartFor, injectIntoDetail, refreshSection, findSection,
    charGroupsFor, charPickerDialogHtml, openCharPicker, closeCharPicker, refreshCharPickerModal, pickArrowColor:window.rcPickArrowColor,
    isMemberListOpen,
    getArrowForm:()=>arrowFormState,
    getNotice:()=>noticeState
  };
})();
