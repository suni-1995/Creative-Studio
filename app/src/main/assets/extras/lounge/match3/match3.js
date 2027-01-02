(()=>{'use strict';
const api=window.StudioBreakroom;if(!api)return;
/* ============================================================
   Match-3 engine (also exposed as window.StudioMatch3Engine)
   7x7 board, flat array of {t:0..5, sp:null|'row'|'col'|'bomb'|'rainbow'} or null while clearing.
   - 4-in-a-row      -> line special ('row' | 'col')
   - 5-in-a-row      -> rainbow special ('rainbow')
   - 4-item + 4-item -> cross clear (entire row + column at the swap target)
   - rainbow + fruit -> clears every tile of that fruit type
   - rainbow + rainbow -> clears the whole board
   - rainbow + line  -> every tile of that fruit type turns into a line item and fires
   - rainbow + bomb  -> every tile of that fruit type turns into a bomb and fires
   v3.5.0 items:
   - 3:3 (horizontal 3 + vertical 3 crossing) -> 'blast4' item, detonates a 4x4 block
   - 2x2 same-fruit square                    -> 'lucky' item, removes 1 random tile of the same fruit
   v3.5.1 combos (fruit type ignored):
   - blast4 + blast4                          -> 6x6 blast (max 36 cells, kept inside the 7x7 grid)
   - lucky + any special item                 -> the other item's effect fires at a random board cell
   - lucky + lucky                            -> removes 2 random tiles on the board
   v3.5.2 combo & fixes:
   - line (row/col) + blast4                  -> cross (anchor row + column) + 3x3 blast at the swap target, clamped to 7x7
   - reshuffle(board) keeps every existing special item (no item is wiped by a reshuffle)
   - a new special never overwrites an existing special item that sits in the same run/square
   ============================================================ */
const R=7,C=7,TYPES=6,DURATION=60000;
const EMOJI=['🍓','🍋','🍇','🍏','🍊','🍬'];
const NAMES=['딸기','레몬','포도','청사과','귤','사탕'];
const randType=()=>Math.floor(Math.random()*TYPES);
function cloneBoard(b){return b.map(c=>c?{t:c.t,sp:c.sp}:null)}
function isLine(cell){return !!cell&&(cell.sp==='row'||cell.sp==='col')}
function isRainbow(cell){return !!cell&&cell.sp==='rainbow'}
function isBlast(cell){return !!cell&&cell.sp==='blast4'}
function isLucky(cell){return !!cell&&cell.sp==='lucky'}
function findRuns(b){
 const runs=[];
 for(let r=0;r<R;r++){
  let c=0;
  while(c<C){
   const cell=b[r*C+c];
   if(!cell){c++;continue}
   let e=c+1;while(e<C&&b[r*C+e]&&b[r*C+e].t===cell.t)e++;
   if(e-c>=3){const cells=[];for(let k=c;k<e;k++)cells.push(r*C+k);runs.push({cells,dir:'h',t:cell.t})}
   c=e;
  }
 }
 for(let c=0;c<C;c++){
  let r=0;
  while(r<R){
   const cell=b[r*C+c];
   if(!cell){r++;continue}
   let e=r+1;while(e<R&&b[e*C+c]&&b[e*C+c].t===cell.t)e++;
   if(e-r>=3){const cells=[];for(let k=r;k<e;k++)cells.push(k*C+c);runs.push({cells,dir:'v',t:cell.t})}
   r=e;
  }
 }
 return runs;
}
/* v3.5.0: 2x2 squares of the same fruit. Cells that belong to a 3+ line run are
   left to the normal run rules so a 3-line is never treated as a 2x2. */
function findSquares(b,runs){
 const runCells=new Set();(runs||[]).forEach(run=>run.cells.forEach(i=>runCells.add(i)));
 const out=[];
 for(let r=0;r<R-1;r++)for(let c=0;c<C-1;c++){
  const ids=[r*C+c,r*C+c+1,(r+1)*C+c,(r+1)*C+c+1];
  const cell=b[ids[0]];if(!cell)continue;
  if(!b[ids[1]]||!b[ids[2]]||!b[ids[3]])continue;
  if(b[ids[1]].t!==cell.t||b[ids[2]].t!==cell.t||b[ids[3]].t!==cell.t)continue;
  if(ids.some(i=>runCells.has(i)))continue;
  out.push({r,c,cells:ids,t:cell.t});
 }
 return out;
}
/* v3.5.0: 3:3 — a horizontal 3-run and a vertical 3-run crossing at one tile. */
function findBlast33(runs){
 const out=[];
 const hs=runs.filter(run=>run.dir==='h'&&run.cells.length===3);
 const vs=runs.filter(run=>run.dir==='v'&&run.cells.length===3);
 for(const h of hs)for(const v of vs){
  const hit=h.cells.find(i=>v.cells.includes(i));
  if(hit!=null&&h.t===v.t)out.push(hit);
 }
 return out;
}
function swapCells(b,a,c){
 const nb=cloneBoard(b);const t=nb[a];nb[a]=nb[c];nb[c]=t;return nb;
}
function createsRun(b,pos){
 const cell=b[pos];if(!cell)return false;
 const r=Math.floor(pos/C),c=pos%C,t=cell.t;
 let n=1;
 for(let k=c-1;k>=0&&b[r*C+k]&&b[r*C+k].t===t;k--)n++;
 for(let k=c+1;k<C&&b[r*C+k]&&b[r*C+k].t===t;k++)n++;
 if(n>=3)return true;
 n=1;
 for(let k=r-1;k>=0&&b[k*C+c]&&b[k*C+c].t===t;k--)n++;
 for(let k=r+1;k<R&&b[k*C+c]&&b[k*C+c].t===t;k++)n++;
 return n>=3;
}
function createsSquare(b,pos){
 const cell=b[pos];if(!cell)return false;
 const r=Math.floor(pos/C),c=pos%C,t=cell.t;
 for(let dr=-1;dr<=0;dr++)for(let dc=-1;dc<=0;dc++){
  const rr=r+dr,cc=c+dc;if(rr<0||cc<0||rr+1>=R||cc+1>=C)continue;
  if(b[rr*C+cc]&&b[rr*C+cc].t===t&&b[rr*C+cc+1]&&b[rr*C+cc+1].t===t&&b[(rr+1)*C+cc]&&b[(rr+1)*C+cc].t===t&&b[(rr+1)*C+cc+1]&&b[(rr+1)*C+cc+1].t===t)return true;
 }
 return false;
}
/* Any two line specials (row/col, any fruit) → cross. A rainbow special + any tile → its combo.
   v3.5.1: blast4 + blast4 (any fruit) → 6×6 blast; lucky (2×2) + any special item (any fruit)
   → that item's effect fires at a random board position (lucky + lucky removes 2 random tiles).
   v3.5.2: line (row/col) + blast4 (any fruit) → cross + 3×3 blast at the swap target. */
function specialSwapPair(x,y){
 if(!x||!y)return false;
 if(isLine(x)&&isLine(y))return true;
 if((isLine(x)&&isBlast(y))||(isBlast(x)&&isLine(y)))return true;
 if(isBlast(x)&&isBlast(y))return true;
 if(isLucky(x)&&isLucky(y))return true;
 if((isLucky(x)&&!!y.sp)||(isLucky(y)&&!!x.sp))return true;
 if(isRainbow(x)||isRainbow(y))return true;
 return false;
}
function wouldMatch(b,a,c){
 if(!b[a]||!b[c])return false;
 if(specialSwapPair(b[a],b[c]))return true;
 if(b[a].t===b[c].t)return false;
 const nb=swapCells(b,a,c),runs=findRuns(nb);
 return runs.length>0||findSquares(nb,runs).length>0;
}
function hasPossibleMove(b){
 for(let r=0;r<R;r++)for(let c=0;c<C;c++){
  const i=r*C+c;
  if(c+1<C&&wouldMatch(b,i,i+1))return true;
  if(r+1<R&&wouldMatch(b,i,i+C))return true;
 }
 return false;
}
/* v4.9.2: 5초 무동작 힌트 — 점수 내는 유효한 교체(또는 특수 아이템 조합) 한 쌍 */
function findHintMove(b){
 if(!Array.isArray(b))return null;
 for(let r=0;r<R;r++)for(let c=0;c<C;c++){
  const i=r*C+c;
  if(!b[i])continue;
  if(c+1<C&&b[i+1]&&wouldMatch(b,i,i+1))return {a:i,b:i+1};
  if(r+1<R&&b[i+C]&&wouldMatch(b,i,i+C))return {a:i,b:i+C};
 }
 return null;
}
function adjacent(a,c){
 const ar=Math.floor(a/C),ac=a%C,cr=Math.floor(c/C),cc=c%C;
 return Math.abs(ar-cr)+Math.abs(ac-cc)===1;
}
function randomBoard(){
 for(let tries=0;tries<500;tries++){
  const b=Array.from({length:R*C},()=>({t:randType(),sp:null}));
  for(let r=0;r<R;r++)for(let c=0;c<C;c++){
   let guard=0;
   while(guard++<40&&(createsRun(b,r*C+c)||createsSquare(b,r*C+c)))b[r*C+c].t=randType();
  }
  const rs=findRuns(b);if(!rs.length&&!findSquares(b,rs).length&&hasPossibleMove(b))return b;
 }
 /* deterministic fallback with a guaranteed swap at (0,1)<->(1,1) */
 const b=Array.from({length:R*C},(_,i)=>({t:(Math.floor(i/C)*2+i%C)%TYPES,sp:null}));
 b[0]={t:0,sp:null};b[1]={t:1,sp:null};b[2]={t:0,sp:null};b[C+1]={t:0,sp:null};
 let fix=0;while(fix++<200&&(findRuns(b).length||findSquares(b,[]).length)){for(let i=0;i<b.length;i++)if(createsRun(b,i)||createsSquare(b,i))b[i].t=randType()}
 return b;
}
/* Detects the special-item combo produced by swapping cells a and c (c = swap target).
   `b` is the board AFTER the swap (the two swapped tiles now sit at a and c). */
function detectSpecialSwap(b,a,c){
 const A=b[a],C2=b[c];
 if(!A||!C2)return null;
 /* v3.5.1: blast4 + blast4 (fruit type ignored) → 6×6 blast centered on the swap target */
 if(isBlast(A)&&isBlast(C2))return {kind:'blast6',center:c,a,c};
 /* v3.5.1: lucky (2×2) + any special item (fruit type ignored) → that item fires at a random position.
    Checked before the rainbow branch so lucky + rainbow also follows the lucky rule. */
 if(isLucky(A)||isLucky(C2)){
  const lucky=isLucky(A)?a:c,other=isLucky(A)?c:a,o=b[other];
  if(o&&o.sp)return {kind:'luckyCast',item:o.sp,lucky,other,fruit:o.t,center:c,a,c};
 }
 /* v3.5.2: line item (row/col) + 3:3 blast item (blast4), fruit type ignored → cross + 3×3 blast anchored on the swap target c */
 if((isLine(A)&&isBlast(C2))||(isBlast(A)&&isLine(C2)))return {kind:'crossBlast',center:c,a,c,line:isLine(A)?a:c,blast:isBlast(A)?a:c};
 if(isRainbow(A)&&isRainbow(C2))return {kind:'rainbowAll',center:c,rainbow:a,other:c,fruit:null,a,c};
 if(isRainbow(A)||isRainbow(C2)){
  const rainbow=isRainbow(A)?a:c,other=isRainbow(A)?c:a,o=b[other];
  if(isLine(o))return {kind:'rainbowLine',center:other,rainbow,other,fruit:o.t,a,c};
  if(o.sp==='bomb')return {kind:'rainbowBomb',center:other,rainbow,other,fruit:o.t,a,c};
  return {kind:'rainbow',center:other,rainbow,other,fruit:o.t,a,c};
 }
 if(isLine(A)&&isLine(C2))return {kind:'cross',center:c,lineA:a,lineC:c,a,c};
 return null;
}
/* Alternating row/col transform used by rainbow + line (deterministic so UI and engine agree). */
function transformedKind(i){
 const r=Math.floor(i/C),c=i%C;
 return ((r+c)%2===0)?'row':'col';
}
function comboTransform(b,effect){
 const map=new Map();
 if(!effect||(effect.kind!=='rainbowLine'&&effect.kind!=='rainbowBomb'))return map;
 for(let i=0;i<R*C;i++){
  const cell=b[i];
  if(!cell||isRainbow(cell))continue;
  if(cell.t!==effect.fruit)continue;
  map.set(i,effect.kind==='rainbowBomb'?'bomb':transformedKind(i));
 }
 return map;
}
/* One cascade step: find matches, decide special spawns, expand specials (including a swap combo effect), clear, score. */
function resolveStep(b,starCells=[],combo=1,effect=null){
 const runs=findRuns(b),squares=findSquares(b,runs);
 if(effect&&effect.kind!=='cross'&&effect.kind!=='crossBlast'&&effect.kind!=='rainbow'&&effect.kind!=='rainbowAll'&&effect.kind!=='rainbowLine'&&effect.kind!=='rainbowBomb'&&effect.kind!=='blast6'&&effect.kind!=='luckyCast')effect=null;
 if(!runs.length&&!squares.length&&!effect)return null;
 const toClear=new Set(),activated=new Set(),processed=new Set(),effects=[];
 let transformed=new Map();
 runs.forEach(run=>run.cells.forEach(i=>toClear.add(i)));
 const spawns=new Map();
 /* v3.5.2: a new special never sits on an existing special item — the old item must clear and fire.
    Hosts are picked from plain cells only (star cell first, then the middle of the run). */
 for(const run of runs){
  if(run.cells.length<4)continue;
  const kind=run.cells.length>=5?'rainbow':(run.dir==='h'?'row':'col');
  const plain=run.cells.filter(i=>b[i]&&!b[i].sp);
  if(!plain.length)continue;
  const starHost=plain.find(i=>starCells.includes(i));
  const host=starHost!=null?starHost:plain[Math.floor(plain.length/2)];
  if(!spawns.has(host))spawns.set(host,kind);
 }
 /* 3:3 crossing -> 4x4 blast item on the crossing tile (skipped when an existing special already sits there) */
 for(const host of findBlast33(runs)){if(!spawns.has(host)&&b[host]&&!b[host].sp)spawns.set(host,'blast4')}
 /* 2x2 same-fruit square -> lucky item (removes 1 random tile of the same fruit) */
 for(const sq of squares){
  sq.cells.forEach(i=>toClear.add(i));
  const plain=sq.cells.filter(i=>b[i]&&!b[i].sp);
  if(!plain.length)continue;
  let host=plain.find(i=>starCells.includes(i));
  if(host==null)host=plain.includes(sq.cells[3])?sq.cells[3]:plain[0];
  if(!spawns.has(host))spawns.set(host,'lucky');
 }
 for(const h of spawns.keys())toClear.delete(h);
 const wb=cloneBoard(b);
 const addTarget=t=>{
  if(t<0||t>=R*C||!wb[t])return;
  if(spawns.has(t))spawns.delete(t);
  toClear.add(t);
 };
 if(effect){
  const r=Math.floor(effect.center/C),c=effect.center%C;
  if(effect.kind==='cross'){
   const cells=[];
   for(let k=0;k<C;k++){cells.push(r*C+k);addTarget(r*C+k)}
   for(let k=0;k<R;k++){cells.push(k*C+c);addTarget(k*C+c)}
   for(const id of [effect.a,effect.c]){processed.add(id);if(b[id])activated.add(id)}
   effects.push({kind:'cross',r,c,center:effect.center,cells:[...new Set(cells)]});
  }else if(effect.kind==='crossBlast'){
   /* v3.5.2: line item + 3:3 blast item → full anchor row + column (cross) + 3×3 blast around the anchor,
      all clamped inside the 7×7 grid. Anchor = swap target (effect.center). */
   const cells=[];
   const addCell=i=>{cells.push(i);addTarget(i)};
   for(let k=0;k<C;k++)addCell(r*C+k);
   for(let k=0;k<R;k++)addCell(k*C+c);
   const r0=Math.max(0,r-1),r1=Math.min(R-1,r+1),c0=Math.max(0,c-1),c1=Math.min(C-1,c+1);
   const blastCells=[];
   for(let rr=r0;rr<=r1;rr++)for(let cc=c0;cc<=c1;cc++){blastCells.push(rr*C+cc);addCell(rr*C+cc)}
   for(const id of [effect.a,effect.c]){processed.add(id);if(b[id])activated.add(id)}
   effects.push({kind:'crossBlast',r,c,center:effect.center,r0,c0,w:c1-c0+1,h:r1-r0+1,blastCells,cells:[...new Set(cells)]});
  }else if(effect.kind==='blast6'){
   /* v3.5.1: 4×4 bomb + 4×4 bomb → 6×6 blast (max 36 cells, kept inside the 7×7 grid) */
   const r0=Math.max(0,Math.min(R-6,r-3)),c0=Math.max(0,Math.min(C-6,c-3));
   const cells=[];
   for(let rr=r0;rr<r0+6;rr++)for(let cc=c0;cc<c0+6;cc++){cells.push(rr*C+cc);addTarget(rr*C+cc)}
   for(const id of [effect.a,effect.c]){processed.add(id);if(wb[id])activated.add(id)}
   effects.push({kind:'blast6',r,c,r0,c0,center:effect.center,cells});
  }else if(effect.kind==='luckyCast'){
   /* v3.5.1: 🎲 + another special item → the other item's effect fires at a random board cell;
      the two swapped cells are already cleared, so they are never picked. */
   const cand=[];
   for(let i=0;i<R*C;i++)if(wb[i]&&i!==effect.a&&i!==effect.c&&!toClear.has(i))cand.push(i);
   if(!cand.length)for(let i=0;i<R*C;i++)if(wb[i]&&i!==effect.a&&i!==effect.c)cand.push(i);
   addTarget(effect.a);addTarget(effect.c);
   for(const id of [effect.lucky,effect.other]){processed.add(id);if(wb[id])activated.add(id)}
   const pickPos=arr=>arr.length?arr[Math.floor(Math.random()*arr.length)]:-1;
   if(effect.item==='lucky'){
    /* lucky + lucky → remove 2 random tiles on the board */
    const t1=pickPos(cand),t2=pickPos(cand.filter(i=>i!==t1));
    const targets=[t1,t2].filter(i=>i>=0);
    targets.forEach(addTarget);
    for(const t of targets)effects.push({kind:'lucky',r:Math.floor(t/C),c:t%C,fruit:wb[t]?wb[t].t:null,target:t,cells:[t],cast:true});
    effects.push({kind:'luckyLucky',targets,cells:targets.slice(),cast:true});
   }else{
    const p=pickPos(cand);
    if(p>=0){
     const pr=Math.floor(p/C),pc=p%C;
     effects.push({kind:'luckyCast',item:effect.item,target:p,cells:[p],cast:true});
     if(effect.item==='row'||effect.item==='col'){
      const cells=[];
      if(effect.item==='row')for(let k=0;k<C;k++)cells.push(pr*C+k);
      else for(let k=0;k<R;k++)cells.push(k*C+pc);
      cells.forEach(addTarget);
      effects.push({kind:effect.item,r:pr,c:pc,cast:true,cells});
     }else if(effect.item==='bomb'){
      const cells=[];
      for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=pr+dr,cc=pc+dc;if(rr>=0&&rr<R&&cc>=0&&cc<C){cells.push(rr*C+cc);addTarget(rr*C+cc)}}
      effects.push({kind:'bomb',r:pr,c:pc,cast:true,cells});
     }else if(effect.item==='blast4'){
      const r0=Math.max(0,Math.min(R-4,pr-1)),c0=Math.max(0,Math.min(C-4,pc-1));
      const cells=[];
      for(let rr=r0;rr<r0+4;rr++)for(let cc=c0;cc<c0+4;cc++){cells.push(rr*C+cc);addTarget(rr*C+cc)}
      effects.push({kind:'blast4',r:pr,c:pc,r0,c0,cast:true,cells});
     }else if(effect.item==='rainbow'){
      /* rainbow cast at the random cell → clears every tile of that cell's fruit type */
      const fruit=wb[p]?wb[p].t:0;
      const cells=[];
      for(let k=0;k<R*C;k++)if(wb[k]&&wb[k].t===fruit&&k!==p){cells.push(k);addTarget(k)}
      cells.push(p);addTarget(p);
      effects.push({kind:'rainbow',center:p,fruit,cast:true,cells});
     }
    }
   }
  }else if(effect.kind==='rainbowAll'){
   const cells=[];
   for(let i=0;i<R*C;i++)if(wb[i]){cells.push(i);addTarget(i)}
   activated.add(effect.rainbow);processed.add(effect.rainbow);
   effects.push({kind:'rainbowAll',center:effect.center,cells});
  }else if(effect.kind==='rainbow'){
   const cells=[];
   for(let i=0;i<R*C;i++)if(wb[i]&&wb[i].t===effect.fruit&&i!==effect.rainbow){cells.push(i);addTarget(i)}
   addTarget(effect.rainbow);
   activated.add(effect.rainbow);processed.add(effect.rainbow);
   cells.push(effect.rainbow);
   effects.push({kind:'rainbow',center:effect.center,fruit:effect.fruit,cells});
  }else{
   /* rainbow + line / rainbow + bomb: every tile of that fruit type becomes a line item/bomb and fires */
   transformed=comboTransform(wb,effect);
   for(const [i,sp] of transformed){
    if(wb[i])wb[i]={t:wb[i].t,sp};
    if(spawns.has(i))spawns.delete(i);
    toClear.add(i);
   }
   addTarget(effect.rainbow);
   activated.add(effect.rainbow);processed.add(effect.rainbow);
   effects.push({kind:effect.kind,center:effect.center,fruit:effect.fruit,cells:[...transformed.keys(),effect.rainbow]});
  }
 }
 const queue=[...toClear];
 while(queue.length){
  const i=queue.shift();
  if(processed.has(i))continue;processed.add(i);
  const cell=wb[i];if(!cell||!cell.sp)continue;
  if(cell.sp==='rainbow'){activated.add(i);continue}
  activated.add(i);
  const r=Math.floor(i/C),c=i%C,targets=[];
  if(cell.sp==='row'){for(let k=0;k<C;k++)targets.push(r*C+k);effects.push({kind:'row',r,c,cells:targets.slice()})}
  else if(cell.sp==='col'){for(let k=0;k<R;k++)targets.push(k*C+c);effects.push({kind:'col',r,c,cells:targets.slice()})}
  else if(cell.sp==='bomb'){
   const cs=[];
   for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<R&&cc>=0&&cc<C){cs.push(rr*C+cc);targets.push(rr*C+cc)}}
   effects.push({kind:'bomb',r,c,cells:cs});
  }
  else if(cell.sp==='blast4'){
   const r0=Math.max(0,Math.min(R-4,r-1)),c0=Math.max(0,Math.min(C-4,c-1));
   const cs=[];
   for(let rr=r0;rr<r0+4;rr++)for(let cc=c0;cc<c0+4;cc++){cs.push(rr*C+cc);targets.push(rr*C+cc)}
   effects.push({kind:'blast4',r,c,r0,c0,cells:cs});
  }
  else if(cell.sp==='lucky'){
   const same=[];
   for(let k=0;k<R*C;k++)if(k!==i&&wb[k]&&wb[k].t===cell.t&&!toClear.has(k))same.push(k);
   const pick=same.length?same[Math.floor(Math.random()*same.length)]:-1;
   if(pick>=0)targets.push(pick);
   effects.push({kind:'lucky',r,c,fruit:cell.t,target:pick,cells:pick>=0?[pick]:[]});
  }
  for(const t of targets){
   if(!wb[t])continue;
   if(spawns.has(t))spawns.delete(t);
   if(!toClear.has(t)){toClear.add(t);queue.push(t)}
  }
 }
 const cleared=new Set(toClear);
 for(const h of [...spawns.keys()]){if(!wb[h]||cleared.has(h))spawns.delete(h)}
 const nb=cloneBoard(wb);
 for(const h of spawns.keys()){nb[h]={t:nb[h].t,sp:spawns.get(h)}}
 for(const i of cleared)nb[i]=null;
 const base=cleared.size*10+activated.size*45+spawns.size*30;
 const gained=base*Math.max(1,combo);
 return {board:nb,cleared,spawns,activated,transformed,effects,gained,combo,runs};
}
function applyGravity(b){
 const nb=cloneBoard(b),newCells=[],drops=new Map();
 for(let c=0;c<C;c++){
  const col=[];
  for(let r=R-1;r>=0;r--){const cell=b[r*C+c];if(cell)col.push({cell,oldRow:r})}
  const emptyRows=R-col.length;
  for(let r=0;r<R;r++){
   if(r<emptyRows){
    nb[r*C+c]={t:randType(),sp:null};
    newCells.push(r*C+c);
    drops.set(r*C+c,r+1);
   }else{
    const src=col[col.length-1-(r-emptyRows)];
    nb[r*C+c]=cloneBoard([src.cell])[0];
    if(r!==src.oldRow)drops.set(r*C+c,r-src.oldRow);
   }
  }
 }
 return {board:nb,newCells,drops};
}
/* v3.5.2: reshuffle keeps every special item on the board (same cell, same kind, same fruit).
   Only the plain fruit tiles are re-rolled until the new layout has no runs/squares and a valid move. */
function reshuffle(b){
 const specials=[];
 if(Array.isArray(b))for(let i=0;i<R*C;i++){const cell=b[i];if(cell&&cell.sp)specials.push({i,t:cell.t,sp:cell.sp})}
 if(!specials.length)return randomBoard();
 for(let tries=0;tries<300;tries++){
  const nb=Array.from({length:R*C},()=>({t:randType(),sp:null}));
  for(const s of specials)nb[s.i]={t:s.t,sp:s.sp};
  let guard=0;
  while(guard++<300){
   const runs=findRuns(nb),squares=findSquares(nb,runs);
   if(!runs.length&&!squares.length)break;
   const bad=new Set();
   runs.forEach(run=>run.cells.forEach(i=>bad.add(i)));
   squares.forEach(sq=>sq.cells.forEach(i=>bad.add(i)));
   let changed=false;
   for(const i of bad)if(nb[i]&&!nb[i].sp){nb[i]={t:randType(),sp:null};changed=true}
   if(!changed){
    /* the offending run is made only of special items → change their fruit type (the item keeps its sp) */
    for(const i of bad)if(nb[i]&&nb[i].sp){const nt=randType();nb[i]={t:nt,sp:nb[i].sp};const s=specials.find(x=>x.i===i);if(s)s.t=nt;changed=true}
   }
   if(!changed)break;
  }
  const rs=findRuns(nb);if(rs.length||findSquares(nb,rs).length)continue;
  if(!hasPossibleMove(nb))continue;
  return nb;
 }
 /* fallback: a fresh board keeps its own fruit layout, with every special item grafted back in */
 const base=randomBoard();
 for(const s of specials)base[s.i]={t:base[s.i].t,sp:s.sp};
 return base;
}

/* v4.5.1: 60초 종료 시 보드에 남은 특수 아이템(줄 ↔/↕ · 무지개 ✦ · 4×4 폭발 💣 · 랜덤 🎲 · 기존 폭탄)을
   한 번의 배치로 모두 발동한다. 모든 칸은 processed 에 한 번만 들어가므로(최대 49칸) 무한 루프가 없다.
   발동에 휩쓸린 다른 특수 아이템도 연쇄로 함께 발동한다. */
function hasSpecial(b){
 if(!Array.isArray(b)) return false;
 for(let i=0;i<R*C;i++){ const c=b[i]; if(c&&c.sp) return true; }
 return false;
}
function resolveBurst(b, combo=1){
 if(!Array.isArray(b)) return null;
 const specials=[];
 for(let i=0;i<R*C;i++){ const c=b[i]; if(c&&c.sp) specials.push(i); }
 if(!specials.length) return null;
 const wb=cloneBoard(b);
 const toClear=new Set(specials), activated=new Set(), processed=new Set(), effects=[], spawns=new Map();
 const queue=specials.slice(), queued=new Set(specials);
 const addCell=t=>{
  if(t<0||t>=R*C||!wb[t]) return;
  if(!toClear.has(t)){
   toClear.add(t);
   if(wb[t].sp&&!processed.has(t)&&!queued.has(t)){ queued.add(t); queue.push(t); }
  }else if(wb[t].sp&&!processed.has(t)&&!queued.has(t)){ queued.add(t); queue.push(t); }
 };
 /* limit the batch regardless (safety guard; 49 cells make this unreachable) */
 let guard=0;
 while(queue.length&&guard++<200){
  const i=queue.shift();
  if(processed.has(i)) continue; processed.add(i);
  const cell=wb[i]; if(!cell||!cell.sp) continue;
  const r=Math.floor(i/C), c=i%C;
  activated.add(i);
  if(cell.sp==='row'){
   const cs=[]; for(let k=0;k<C;k++){ const t=r*C+k; cs.push(t); addCell(t); }
   effects.push({kind:'row',r,c,cells:cs,burst:true});
  }else if(cell.sp==='col'){
   const cs=[]; for(let k=0;k<R;k++){ const t=k*C+c; cs.push(t); addCell(t); }
   effects.push({kind:'col',r,c,cells:cs,burst:true});
  }else if(cell.sp==='bomb'){
   const cs=[]; for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){ const rr=r+dr,cc=c+dc; if(rr>=0&&rr<R&&cc>=0&&cc<C){ const t=rr*C+cc; cs.push(t); addCell(t); } }
   effects.push({kind:'bomb',r,c,cells:cs,burst:true});
  }else if(cell.sp==='blast4'){
   const r0=Math.max(0,Math.min(R-4,r-1)), c0=Math.max(0,Math.min(C-4,c-1)), cs=[];
   for(let rr=r0;rr<r0+4;rr++)for(let cc=c0;cc<c0+4;cc++){ const t=rr*C+cc; cs.push(t); addCell(t); }
   effects.push({kind:'blast4',r,c,r0,c0,cells:cs,burst:true});
  }else if(cell.sp==='lucky'){
   const same=[]; for(let k=0;k<R*C;k++) if(k!==i&&wb[k]&&wb[k].t===cell.t&&!toClear.has(k)) same.push(k);
   let pick=same.length?same[Math.floor(Math.random()*same.length)]:-1;
   if(pick<0){ const any=[]; for(let k=0;k<R*C;k++) if(k!==i&&wb[k]&&!toClear.has(k)) any.push(k); pick=any.length?any[Math.floor(Math.random()*any.length)]:-1; }
   if(pick>=0) addCell(pick);
   effects.push({kind:'lucky',r,c,fruit:cell.t,target:pick,cells:pick>=0?[pick]:[],burst:true});
  }else if(cell.sp==='rainbow'){
   const cs=[];
   for(let k=0;k<R*C;k++){ if(k===i||(wb[k]&&wb[k].t===cell.t)){ cs.push(k); addCell(k); } }
   addCell(i);
   effects.push({kind:'rainbow',center:i,fruit:cell.t,cells:cs,burst:true});
  }
 }
 const cleared=new Set(toClear);
 const nb=cloneBoard(wb);
 for(const i of cleared) nb[i]=null;
 const base=cleared.size*10+activated.size*45;
 const gained=base*Math.max(1,combo);
 return {board:nb,cleared,spawns,activated,transformed:new Map(),effects,gained,combo,runs:[]};
}

window.StudioMatch3Engine={R,C,TYPES,DURATION,EMOJI,NAMES,findRuns,findSquares,findBlast33,swapCells,wouldMatch,specialSwapPair,hasPossibleMove,findHintMove,HINT_MS:5000,adjacent,randomBoard,detectSpecialSwap,comboTransform,resolveStep,applyGravity,reshuffle,hasSpecial,resolveBurst};

/* ============================================================
   UI
   ============================================================ */
const gameDef={id:'match3',title:'60초 팡팡',icon:'◈',summary:r=>`최고 점수 ${Number(r.match3Best||0).toLocaleString()}`,mount({root,head,records:r,saveRecords:save}){
 const M=window.StudioMatch3Engine;
 const S=()=>window.StudioGameSfx;
 const sfx=n=>{try{S()?.play(n)}catch(_){}};
 const file=(n,rate=1,vol=.6)=>{try{S()?.file(n,rate,vol)}catch(_){}};
 let board=[],score=0,combo=0,sel=-1,busy=false,paused=false,state='PLAYING',remaining=DURATION,endAt=0,tickTimer=0,runGen=0,lastTickSec=-1,newRecord=false,disposed=false,drag=null,dragHandledAt=-9999;
 /* v4.9.2: 5초 무동작 힌트 · 이동 불가 시 섞기 버튼 */
 let idleTimer=0,hint=null;
 /* v4.5.1: 종료 시 남은 특수 아이템 일괄 발동(ending) · 게임 방법 도움말 일시정지(helpAutoPaused) */
 let ending=false,helpAutoPaused=false;
 /* v3.6.0: 자동 저장·이어하기 */
 let moves=0,awaiting=false,unbindResume=null,stableBoard=null,stableScore=0,pendingRemaining=0;
 const GR=()=>window.StudioGameResume;
 const SP_OK=['row','col','bomb','rainbow','blast4','lucky'];
 const validCell=c=>!!c&&typeof c==='object'&&Number.isInteger(c.t)&&c.t>=0&&c.t<TYPES&&(!c.sp||SP_OK.includes(c.sp));
 const validBoard=b=>Array.isArray(b)&&b.length===R*C&&b.every(validCell);
 const isProgress=()=>!awaiting&&!disposed&&state==='PLAYING'&&moves>0;
 const remainMs=()=>paused?Math.max(0,remaining):Math.max(0,endAt-Date.now());
 const summary=()=>`점수 ${score.toLocaleString()} · 남은 시간 ${Math.ceil(remainMs()/1000)}초`;
 const persist=()=>{if(!isProgress())return;try{const curOk=validBoard(board);if(!curOk&&!validBoard(stableBoard))return;const b=cloneBoard(curOk?board:stableBoard);const sc=curOk?score:stableScore;GR()?.save('match3',{board:b,score:sc,remaining:remainMs(),moves},`점수 ${sc.toLocaleString()} · 남은 시간 ${Math.ceil(remainMs()/1000)}초`)}catch(_){}};
 const snapshot=()=>{const curOk=validBoard(board);if(!curOk&&!validBoard(stableBoard))return null;const b=cloneBoard(curOk?board:stableBoard);const sc=curOk?score:stableScore;return {summary:`점수 ${sc.toLocaleString()} · 남은 시간 ${Math.ceil(remainMs()/1000)}초`,state:{board:b,score:sc,remaining:remainMs(),moves}}};
 const clearSave=()=>{try{GR()?.clear('match3')}catch(_){}};
 function validSaved(st){
  try{return !!st&&validBoard(st.board)&&typeof st.score==='number'&&typeof st.remaining==='number'&&st.remaining>0&&st.remaining<=DURATION+1500&&typeof st.moves==='number'}catch(_){return false}
 }
 function applySaved(st){
  if(tickTimer){clearInterval(tickTimer);tickTimer=0}
  board=cloneBoard(st.board);score=st.score||0;moves=st.moves||1;pendingRemaining=Math.max(0,Math.min(DURATION,st.remaining));remaining=pendingRemaining;endAt=Date.now()+pendingRemaining;
  combo=0;sel=-1;busy=false;paused=false;state='PLAYING';disposed=false;newRecord=false;drag=null;lastTickSec=-1;stableBoard=cloneBoard(board);stableScore=score;
 }
 function beginFromSaved(){
  state='PLAYING';paused=false;remaining=pendingRemaining;endAt=Date.now()+remaining;newRecord=false;combo=0;sel=-1;busy=false;drag=null;
  S()?.bgmStop?.();S()?.bgmStart?.('match3');updateOverlays();renderBoard({});renderHud();startClock();touchIdle();
 }
 const timers=new Set(),deferred=[];
 const onVis=()=>{if(document.hidden&&state==='PLAYING'&&!paused&&!disposed&&!ending)pause()};
 document.addEventListener('visibilitychange',onVis);

 function clearTimers(){timers.forEach(t=>clearTimeout(t));timers.clear()}
 /* v4.9.2: 5초 무동작 힌트 — 바꿀 수 있는 두 과일 반짝임, 이동 불가면 섞기 버튼 강조 */
 const HINT_MS=()=>{try{const v=Number(M.HINT_MS);return v>0?v:5000}catch(_){return 5000}};
 function clearIdle(){if(idleTimer){clearTimeout(idleTimer);idleTimer=0}}
 function applyHintUI(){
  const grid=root.querySelector('#m3Board');
  if(grid)grid.querySelectorAll('.m3-cell').forEach(el=>{const i=+el.dataset.i;el.classList.toggle('m3-hint',!!(hint&&hint.kind==='pair'&&(i===hint.a||i===hint.b)))});
  const row=root.querySelector('#m3HintRow'),cue=root.querySelector('#m3HintCue'),sh=root.querySelector('#m3Shuffle');
  if(cue)cue.textContent=hint?(hint.kind==='shuffle'?'가능한 이동이 없어요 · 섞기를 눌러 주세요':'힌트 · 반짝이는 두 과일을 바꿔 보세요'):'';
  if(sh)sh.classList.toggle('m3-hidden',!(hint&&hint.kind==='shuffle'));
  if(row)row.classList.toggle('m3-hidden',!hint);
  if(sh)sh.classList.toggle('m3-attn',!!(hint&&hint.kind==='shuffle'));
 }
 function clearHint(){clearIdle();if(hint){hint=null;applyHintUI()}}
 function canIdle(){return !disposed&&!awaiting&&state==='PLAYING'&&!paused&&!busy&&!ending&&!document.hidden}
 function touchIdle(){
  clearHint();
  if(!canIdle())return;
  idleTimer=setTimeout(()=>{
   idleTimer=0;
   if(!canIdle())return;
   const mv=M.findHintMove(board);
   hint=mv?{a:mv.a,b:mv.b,kind:'pair'}:{kind:'shuffle'};
   applyHintUI();
  },HINT_MS());
 }
 function doHintShuffle(){
  if(disposed||awaiting||state!=='PLAYING'||paused||busy||ending)return;
  clearHint();
  board=M.reshuffle(board);
  if(validBoard(board)){stableBoard=cloneBoard(board);stableScore=score}
  moves++;sfx('land');renderBoard({});renderHud();persist();touchIdle();
 }
 function wait(ms,gen){
  return new Promise(resolve=>{
   const done=()=>{if(gen!==runGen){resolve();return}if(paused){deferred.push(done);return}resolve()};
   const t=setTimeout(()=>{timers.delete(t);done()},ms);
   timers.add(t);
  });
 }
 function buildShell(){
  root.innerHTML=head('60초 팡팡','같은 과일 3개를 맞춰 60초 동안 최고 점수에 도전!')+`<div class="brGame m3-shell">
   <div class="m3-top">
    <div class="brStats m3-stats">
     <span class="brPill" id="m3Score"></span>
     <span class="brPill" id="m3Best"></span>
     <span class="brPill m3-timePill" id="m3Time">60초</span>
     <span class="brPill m3-comboPill m3-hidden" id="m3Combo"></span>
    </div>
    <button type="button" class="brPauseBtn" id="m3Pause">⏸ 일시정지</button>
   </div>
   <div class="m3-timeBar"><i id="m3TimeBar"></i></div>
   <div class="m3-boardWrap" id="m3BoardWrap">
    <div class="m3-board" id="m3Board" role="grid" aria-label="퍼즐 판"></div>
    <div class="m3-fxLayer" id="m3Fx" aria-hidden="true"></div>
    <div class="m3-burstBanner m3-hidden" id="m3BurstBanner" role="status"></div>
    <div class="m3-overlay m3-hidden" id="m3PauseOver"><div class="m3-overlayCard"><b>일시정지</b><small>잠시 멈췄어요 · 타이머가 멈춥니다</small><button type="button" class="primary" id="m3Resume">계속하기</button><button type="button" id="m3Restart">다시 시작</button><button type="button" id="m3Exit">나가기</button></div></div>
    <div class="m3-overlay m3-hidden" id="m3Over"><div class="m3-overlayCard"><b>시간 종료!</b><small id="m3Final"></small><button type="button" class="primary" id="m3Again">다시 하기</button></div></div>
   </div>
   <div class="m3-hintRow m3-hidden" id="m3HintRow" role="status"><span class="m3-hintCue" id="m3HintCue"></span><button type="button" class="m3-shuffle m3-hidden" id="m3Shuffle">🔀 섞기</button></div>
  </div>`;
  const grid=root.querySelector('#m3Board');
  grid.addEventListener('pointerdown',onPointerDown);
  grid.addEventListener('pointerup',onPointerUp);
  grid.addEventListener('pointercancel',()=>{drag=null});
  grid.addEventListener('click',onGridClick);
  root.querySelector('#m3Pause').addEventListener('click',()=>pause());
  root.querySelector('#m3Resume').addEventListener('click',resume);
  root.querySelector('#m3Restart').addEventListener('click',()=>{sfx('select');reset()});
  root.querySelector('#m3Exit').addEventListener('click',exitGame);
  root.querySelector('#m3Again').addEventListener('click',()=>{sfx('select');reset()});
  root.querySelector('#m3Shuffle').addEventListener('click',doHintShuffle);
  installHelpButton();
 }
 /* v4.5.1: 게임 설명은 보드 아래 긴 문단 대신 [게임 방법] 버튼 + 도움말 창으로 뺀다. */
 const HELP_SECTIONS=[
  {title:'기본 규칙',items:[
   '같은 과일을 가로세로 3개 이상 맞추면 사라지고 점수를 얻어요.',
   '제한 시간은 60초예요. 남은 시간이 0초가 되면 게임이 끝나요.',
   '인접한 두 과일을 탭하거나 드래그해서 자리를 바꿔요(맞지 않는 교체는 취소돼요).'
  ]},
  {title:'특수 아이템 만들기',items:[
   '4개 줄 맞추기 → 줄 특수(↔ 가로줄 · ↕ 세로줄)',
   '5개 이상 줄 맞추기 → 무지개(✦)',
   '가로 3 × 세로 3 교차 → 4×4 폭발(💣)',
   '2×2 같은 과일 사각형 → 같은 과일 하나를 더 없애 주는 랜덤 아이템(🎲)'
  ]},
  {title:'특수 아이템 조합',items:[
   '줄 특수끼리 바꾸면 십자로 전체 가로줄·세로줄을 지워요.',
   '줄 특수와 💣을 바꾸면 십자줄 + 3×3 폭발이 터져요.',
   '💣 두 개를 바꾸면 6×6 폭발이 터져요.',
   '🎲을 다른 특수 아이템과 바꾸면 그 아이템 효과가 랜덤 위치에서 터져요.',
   '무지개와 과일을 바꾸면 그 과일이 모두 사라져요.',
   '무지개와 무지개를 바꾸면 보드 전체가 사라져요.',
   '무지개와 줄 특수를 바꾸면 그 과일이 줄 특수로 변해 발동해요.',
   '무지개와 💣을 바꾸면 그 과일이 💣으로 변해 발동해요.'
  ]},
  {title:'60초 종료 시',items:[
   '시간이 끝날 때 보드에 남아 있는 특수 아이템(줄 특수·무지개·💣·🎲)은 자동으로 한꺼번에 발동해요.',
   '발동으로 지운 칸 점수와 연쇄 점수가 모두 최종 점수에 더해진 뒤 결과가 표시돼요.'
  ]}
 ];
 function helpHtml(){
  const secs=HELP_SECTIONS.map(sec=>'<section class="m3HelpSec"><h3>'+sec.title+'</h3><ul>'+sec.items.map(t=>'<li>'+t+'</li>').join('')+'</ul></section>').join('');
  return '<div class="m3HelpCard" role="document">'+
   '<div class="m3HelpHead"><div><div class="m3HelpEyebrow">60초 퍼즐</div><h2 class="m3HelpTitle" id="m3HelpTitle">게임 방법</h2></div>'+
   '<button type="button" class="m3HelpClose" data-m3-help-close aria-label="닫기">닫기</button></div>'+
   '<div class="m3HelpBody">'+secs+'</div>'+
   '<div class="m3HelpFoot"><button type="button" class="primary m3HelpCloseBig" data-m3-help-close>확인</button></div>'+
  '</div>';
 }
 function installHelpButton(){
  const audio=root.querySelector('.brHead .brAudio');
  if(!audio||audio.querySelector('#m3HelpBtn')) return;
  const b=document.createElement('button');
  b.type='button'; b.id='m3HelpBtn'; b.className='brAudioBtn m3HelpBtn'; b.textContent='게임 방법'; b.setAttribute('aria-haspopup','dialog');
  b.addEventListener('click',ev=>{ if(ev){ev.preventDefault();ev.stopPropagation();} openHelp(); });
  audio.insertBefore(b,audio.firstChild);
 }
 function openHelp(){
  if(disposed||state==='OVER') return null;
  if(document.getElementById('m3HelpLayer')) return document.getElementById('m3HelpLayer');
  helpAutoPaused=false;
  if(state==='PLAYING'&&!paused&&!ending){
   helpAutoPaused=true; paused=true; drag=null; clearHint();
   if(tickTimer){clearInterval(tickTimer);tickTimer=0}
   remaining=Math.max(0,endAt-Date.now());
   S()?.pauseBgm?.(); sfx('pause');
   renderTime();
  }
  const layer=document.createElement('div');
  layer.id='m3HelpLayer'; layer.className='m3HelpLayer';
  layer.setAttribute('role','dialog'); layer.setAttribute('aria-modal','true'); layer.setAttribute('aria-label','60초 팡팡 게임 방법');
  layer.innerHTML=helpHtml();
  layer.addEventListener('click',ev=>{ if(ev.target===layer||(ev.target&&ev.target.closest&&ev.target.closest('[data-m3-help-close]'))){ if(ev){ev.preventDefault();} closeHelp(); } });
  layer.addEventListener('keydown',ev=>{ if(ev&&ev.key==='Escape'&&!ev.defaultPrevented){ ev.preventDefault(); ev.stopPropagation(); closeHelp(); } },true);
  document.body.appendChild(layer);
  return layer;
 }
 function closeHelp(){
  const layer=document.getElementById('m3HelpLayer'); if(!layer) return false;
  try{ layer.remove(); }catch(_){ }
  if(helpAutoPaused){
   helpAutoPaused=false;
   if(state==='PLAYING'&&paused&&!disposed&&!ending){
    paused=false; endAt=Date.now()+remaining;
    S()?.resumeBgm?.(); sfx('resume');
    updateOverlays(); startClock();
    const q=deferred.splice(0); q.forEach(f=>{try{f()}catch(_){ }});
    touchIdle();
   }
  }
  return true;
 }
 window.m3HelpOpen=openHelp;
 window.m3HelpClose=closeHelp;
 function startClock(){
  if(tickTimer)clearInterval(tickTimer);
  tickTimer=setInterval(tick,100);
  tick();
 }
 function tick(){
  if(disposed||state!=='PLAYING'||paused)return;
  remaining=Math.max(0,endAt-Date.now());
  renderTime();
  if(remaining<=0){finishGame();return}
  const sec=Math.ceil(remaining/1000);
  if(sec<=5&&sec>0&&sec!==lastTickSec){lastTickSec=sec;sfx('tick')}
 }
 function reset(){
  clearSave();clearHint();
  runGen++;
  const q=deferred.splice(0);q.forEach(f=>{try{f()}catch(_){}});
  clearTimers();
  if(tickTimer){clearInterval(tickTimer);tickTimer=0}
  ending=false;helpAutoPaused=false;
  const hp=document.getElementById('m3HelpLayer'); if(hp){try{hp.remove()}catch(_){ }}
  const bb0=root.querySelector('#m3BurstBanner'); if(bb0){bb0.classList.add('m3-hidden');bb0.textContent='';}
  board=M.randomBoard();score=0;combo=0;sel=-1;busy=false;paused=false;state='PLAYING';remaining=DURATION;endAt=Date.now()+DURATION;lastTickSec=-1;newRecord=false;drag=null;moves=0;stableBoard=cloneBoard(board);stableScore=0;
  S()?.bgmStop?.();
  S()?.bgmStart?.('match3');
  updateOverlays();
  renderBoard({});
  renderHud();
  startClock();
  touchIdle();
 }
 function pause(){
  if(disposed||state!=='PLAYING'||paused||ending)return;
  paused=true;drag=null;clearHint();
  if(tickTimer){clearInterval(tickTimer);tickTimer=0}
  remaining=Math.max(0,endAt-Date.now());
  S()?.pauseBgm?.();sfx('pause');
  renderTime();updateOverlays();
  persist();
 }
 function resume(){
  if(disposed||!paused||state!=='PLAYING')return;
  paused=false;
  endAt=Date.now()+remaining;
  S()?.resumeBgm?.();sfx('resume');
  updateOverlays();
  startClock();
  const q=deferred.splice(0);q.forEach(f=>{try{f()}catch(_){}});
  touchIdle();
 }
 function exitGame(){
  runGen++;helpAutoPaused=false;clearHint();ending=false;
  const hp=document.getElementById('m3HelpLayer'); if(hp){try{hp.remove()}catch(_){ }}
  const q=deferred.splice(0);q.forEach(f=>{try{f()}catch(_){}});
  disposed=true;state='STOPPED';busy=false;
  document.removeEventListener('visibilitychange',onVis);
  clearTimers();if(tickTimer){clearInterval(tickTimer);tickTimer=0}
  S()?.bgmStop?.();sfx('select');
  root.querySelector('[data-br-back]')?.click();
 }
 /* v4.5.1: 60초가 0이 되면 남은 특수 아이템을 먼저 일괄 발동(유한 라운드)하고 최종 점수에 더한 뒤 결과를 띄운다.
    남은 특수 아이템이 없으면 기다림 없이 곧바로 endGame() 으로 끝난다. */
 async function finishGame(){
  if(disposed||state==='OVER'||ending)return;
  ending=true;paused=false;busy=true;sel=-1;drag=null;clearHint();
  if(tickTimer){clearInterval(tickTimer);tickTimer=0}
  remaining=0;renderTime();updateOverlays();
  const gen=runGen;
  if(M.hasSpecial(board)){
   try{ await runBurstFinish(gen); }catch(_){ }
   if(disposed||gen!==runGen)return;
  }
  ending=false;
  endGame();
 }
 async function runBurstFinish(gen){
  const banner=root.querySelector('#m3BurstBanner');
  let total=0,rounds=0;
  const MAX_ROUNDS=14,MAX_CASCADE=10;
  while(rounds<MAX_ROUNDS&&gen===runGen&&state==='PLAYING'&&!disposed&&M.hasSpecial(board)){
   rounds++;
   const res=M.resolveBurst(board,rounds);
   if(!res)break;
   const prevBoard=board;
   board=res.board;score+=res.gained;total+=res.gained;
   file('success');
   renderBoard({pop:res.cleared,preview:prevBoard,spawns:res.spawns,fx:res.effects});
   renderHud();
   if(banner){banner.textContent='남은 아이템 발동! +'+total.toLocaleString();banner.classList.remove('m3-hidden')}
   await wait(190,gen);
   if(gen!==runGen||disposed||state!=='PLAYING')return;
   const g=M.applyGravity(board);board=g.board;
   renderBoard({drop:g.drops});
   await wait(250,gen);
   if(gen!==runGen||disposed||state!=='PLAYING')return;
   let casc=0;
   while(casc<MAX_CASCADE&&gen===runGen&&state==='PLAYING'&&!disposed){
    const step=M.resolveStep(board,[],casc+1,null);
    if(!step)break;
    casc++;
    const pb=board;board=step.board;score+=step.gained;total+=step.gained;
    file('success');
    renderBoard({pop:step.cleared,preview:pb,spawns:step.spawns,fx:step.effects});
    renderHud();
    if(banner)banner.textContent='남은 아이템 발동! +'+total.toLocaleString();
    await wait(190,gen);
    if(gen!==runGen||disposed||state!=='PLAYING')return;
    const g2=M.applyGravity(board);board=g2.board;
    renderBoard({drop:g2.drops});
    await wait(250,gen);
    if(gen!==runGen||disposed||state!=='PLAYING')return;
   }
  }
  renderBoard({});renderHud();
  if(total>0&&banner){
   banner.textContent='남은 아이템 보너스 +'+total.toLocaleString()+'점';
   banner.classList.remove('m3-hidden');
   await wait(650,gen);
  }
  if(banner){banner.classList.add('m3-hidden');banner.textContent='';}
 }
 function endGame(){
  if(disposed||state==='OVER')return;
  ending=false;clearHint();
  clearSave();
  state='OVER';paused=false;busy=false;sel=-1;drag=null;
  runGen++;
  if(tickTimer){clearInterval(tickTimer);tickTimer=0}
  const q=deferred.splice(0);q.forEach(f=>{try{f()}catch(_){}});
  clearTimers();
  remaining=0;combo=0;
  const prevBest=Number(r.match3Best||0);
  newRecord=score>prevBest&&score>0;
  if(newRecord)r.match3Best=score;
  r.match3Games=(r.match3Games||0)+1;
  save();
  S()?.bgmStop?.();sfx('gameover');
  renderBoard({});renderHud();renderTime();updateOverlays();
 }
 function cellFromEvent(e){
  const el=e.target&&e.target.closest?e.target.closest('[data-i]'):null;
  if(el&&el.classList.contains('m3-empty'))return -1;
  if(el)return +el.dataset.i;
  try{const el2=document.elementFromPoint?.(e.clientX,e.clientY);const b=el2?.closest?.('[data-i]');if(b&&!b.classList.contains('m3-empty'))return +b.dataset.i}catch(_){}
  return -1;
 }
 function onPointerDown(e){
  if(!e.target.closest?.('[data-i]'))return;
  if(state!=='PLAYING'||paused||busy||disposed)return;
  const i=cellFromEvent(e);if(i<0)return;
  touchIdle();
  drag={i,x:e.clientX||0,y:e.clientY||0};
  try{e.currentTarget.setPointerCapture?.(e.pointerId)}catch(_){}
 }
 function onPointerUp(e){
  if(!drag)return;
  const d=drag;drag=null;
  if(state!=='PLAYING'||paused||busy||disposed)return;
  const dx=(e.clientX||0)-d.x,dy=(e.clientY||0)-d.y;
  dragHandledAt=performance.now();
  if(Math.hypot(dx,dy)>=18){
   let dr=0,dc=0;
   if(Math.abs(dx)>Math.abs(dy))dc=dx>0?1:-1;else dr=dy>0?1:-1;
   const r=Math.floor(d.i/C)+dr,c=d.i%C+dc;
   if(r>=0&&r<R&&c>=0&&c<C){const target=r*C+c;attemptSwap(d.i,target);return}
   return;
  }
  handleTap(d.i);
 }
 function onGridClick(e){
  if(performance.now()-dragHandledAt<500)return;
  if(state!=='PLAYING'||paused||busy||disposed)return;
  const i=cellFromEvent(e);if(i>=0)handleTap(i);
 }
 function handleTap(i){
  if(state!=='PLAYING'||paused||busy||disposed)return;
  touchIdle();
  if(i<0||i>=R*C||!board[i])return;
  if(sel===i){sel=-1;sfx('select');renderBoard({});return}
  if(sel<0){sel=i;sfx('select');renderBoard({});return}
  if(M.adjacent(sel,i)){const a=sel;sel=-1;attemptSwap(a,i);return}
  sel=i;sfx('select');renderBoard({});
 }
 function attemptSwap(a,b){
  if(state!=='PLAYING'||paused||busy||disposed)return;
  if(!M.adjacent(a,b)||!board[a]||!board[b])return;
  const gen=runGen;touchIdle();
  if(!M.wouldMatch(board,a,b)){
   sfx('deny');
   sel=-1;
   renderBoard({shake:[a,b]});
   const t=setTimeout(()=>{timers.delete(t);if(gen===runGen&&state==='PLAYING'){renderBoard({});touchIdle()}},230);
   timers.add(t);
   return;
  }
  board=M.swapCells(board,a,b);
  moves++;persist();
  sel=-1;busy=true;combo=0;
  /* v3.5.0: moving (swapping) an item plays the new pop sound only */
  file('pop');
  renderBoard({});
  resolveCascade(gen,[a,b],{a,b});
 }
 async function resolveCascade(gen,starCells,swap){
  let c=0;
  while(gen===runGen&&state==='PLAYING'){
   let effect=null;
   if(swap){
    effect=M.detectSpecialSwap(board,swap.a,swap.b);
    swap=null;
    if(effect&&(effect.kind==='rainbowLine'||effect.kind==='rainbowBomb')){
     const tm=M.comboTransform(board,effect);
     for(const [i,sp] of tm)if(board[i])board[i]={t:board[i].t,sp};
     sfx(effect.kind==='rainbowBomb'?'explode':'item');
     renderBoard({transform:[...tm.keys()]});
     await wait(240,gen);
     if(gen!==runGen||state!=='PLAYING')return;
    }
    /* v3.5.2: line + 3:3 bomb combo → cross + 3×3 blast (success chime follows with the clear) */
    if(effect&&effect.kind==='crossBlast')sfx('explode');
   }
   const res=M.resolveStep(board,starCells,c+1,effect);
   if(!res)break;
   c++;combo=c;
   const prevBoard=board;
   board=res.board;
   score+=res.gained;
   /* v3.5.0: whenever blocks are cleared (any count) the success chime plays instead */
   file('success');
   renderBoard({pop:res.cleared,preview:prevBoard,spawns:res.spawns,fx:res.effects});
   renderHud();
   await wait(210,gen);
   if(gen!==runGen||state!=='PLAYING')return;
   const g=M.applyGravity(board);
   board=g.board;starCells=[];
   if(validBoard(board)){stableBoard=cloneBoard(board);stableScore=score}
   renderBoard({drop:g.drops});
   await wait(400,gen);
   if(gen!==runGen||state!=='PLAYING')return;
  }
  if(gen!==runGen||state!=='PLAYING')return;
  let guard=0;
  while(gen===runGen&&state==='PLAYING'&&!M.hasPossibleMove(board)&&guard++<10){
   board=M.reshuffle(board);
   sfx('land');
   renderBoard({});
   await wait(200,gen);
   if(gen!==runGen||state!=='PLAYING')return;
  }
  if(gen!==runGen||state!=='PLAYING')return;
  busy=false;combo=0;
  if(validBoard(board)){stableBoard=cloneBoard(board);stableScore=score}
  renderBoard({});renderHud();
  persist();touchIdle();
 }
 function spBadge(sp){return sp==='rainbow'?'<i class="m3-sp">✦</i>':sp==='row'?'<i class="m3-sp">↔</i>':sp==='col'?'<i class="m3-sp">↕</i>':sp==='bomb'?'<i class="m3-sp">💥</i>':sp==='blast4'?'<i class="m3-sp">💣</i>':sp==='lucky'?'<i class="m3-sp">🎲</i>':''}
 function fxHtml(effects){
  if(!effects||!effects.length)return '';
  let h='';
  const cellPos=n=>`calc(6px + (100% - 12px) * ${n/7})`;
  const cellMid=n=>`calc(6px + (100% - 12px) * ${(n+0.5)/7})`;
  const cellSize='calc((100% - 12px) / 7)';
  for(const e of effects){
   if(e.kind==='row')h+=`<i class="m3-beam m3-beamRow" style="top:${cellPos(e.r)};height:${cellSize}"></i>`;
   else if(e.kind==='col')h+=`<i class="m3-beam m3-beamCol" style="left:${cellPos(e.c)};width:${cellSize}"></i>`;
   else if(e.kind==='cross'){
    h+=`<i class="m3-beam m3-beamRow" style="top:${cellPos(e.r)};height:${cellSize}"></i><i class="m3-beam m3-beamCol" style="left:${cellPos(e.c)};width:${cellSize}"></i><i class="m3-burst" style="left:${cellMid(e.c)};top:${cellMid(e.r)}"></i>`;
   }else if(e.kind==='crossBlast'){
    h+=`<i class="m3-beam m3-beamRow" style="top:${cellPos(e.r)};height:${cellSize}"></i><i class="m3-beam m3-beamCol" style="left:${cellPos(e.c)};width:${cellSize}"></i><i class="m3-blast3" style="left:${cellPos(e.c0)};top:${cellPos(e.r0)};width:calc((100% - 12px) * ${e.w} / 7);height:calc((100% - 12px) * ${e.h} / 7)"></i>`;
   }else if(e.kind==='bomb'){
    h+=`<i class="m3-burst" style="left:${cellMid(e.c)};top:${cellMid(e.r)}"></i>`;
   }else if(e.kind==='blast4'){
    h+=`<i class="m3-blast4" style="left:${cellPos(e.c0)};top:${cellPos(e.r0)};width:calc((100% - 12px) * 4 / 7);height:calc((100% - 12px) * 4 / 7)"></i>`;
   }else if(e.kind==='blast6'){
    h+=`<i class="m3-blast6" style="left:${cellPos(e.c0)};top:${cellPos(e.r0)};width:calc((100% - 12px) * 6 / 7);height:calc((100% - 12px) * 6 / 7)"></i>`;
   }else if(e.kind==='luckyCast'){
    if(e.target>=0)h+=`<i class="m3-luckyPick" style="left:${cellMid(e.target%C)};top:${cellMid(Math.floor(e.target/C))}"></i>`;
   }else if(e.kind==='luckyLucky'){
    for(const t of (e.targets||[]))if(t>=0)h+=`<i class="m3-luckyPick" style="left:${cellMid(t%C)};top:${cellMid(Math.floor(t/C))}"></i>`;
   }else if(e.kind==='lucky'){
    if(e.target>=0)h+=`<i class="m3-luckyPick" style="left:${cellMid(e.target%C)};top:${cellMid(Math.floor(e.target/C))}"></i>`;
   }else if(e.kind==='rainbow'||e.kind==='rainbowLine'||e.kind==='rainbowBomb'){
    const cr=Math.floor(e.center/C),cc=e.center%C;
    h+=`<i class="m3-flash" style="--fx:${cellMid(cc)};--fy:${cellMid(cr)}"></i>`;
   }else if(e.kind==='rainbowAll'){
    h+=`<i class="m3-flash m3-flashAll"></i>`;
   }
  }
  return h;
 }
 function renderBoard(opts={}){
  const grid=root.querySelector('#m3Board');if(!grid)return;
  const fx=root.querySelector('#m3Fx');
  grid.classList.toggle('m3-busy',!!busy);
  let html='';
  for(let i=0;i<R*C;i++){
   const clearing=!!(opts.pop&&opts.pop.has(i));
   if(clearing){
    const pc=opts.preview?opts.preview[i]:null;
    if(pc){
     const sp=pc.sp;
     const cls='m3-cell m3-t'+pc.t+' pop'+(sp==='rainbow'?' m3-spRainbow':'');
     html+=`<div class="${cls}" aria-hidden="true" style="--rd:${Math.floor(i/C)}"><span class="m3-ico">${sp==='rainbow'?'✦':EMOJI[pc.t]}</span>${spBadge(sp)}</div>`;
     continue;
    }
   }
   const cell=board[i];
   if(!cell){html+=`<div class="m3-cell m3-empty" data-i="${i}" style="--rd:${Math.floor(i/C)}"></div>`;continue}
   let cls='m3-cell m3-t'+cell.t;
   if(sel===i)cls+=' sel';
   const sp=cell.sp;
   if(sp==='rainbow')cls+=' m3-spRainbow';
   if(opts.pop&&opts.pop.has(i))cls+=' pop';
   if(opts.shake&&opts.shake.includes(i))cls+=' shake';
   if(opts.spawns&&opts.spawns.has(i))cls+=' born';
   if(opts.transform&&opts.transform.includes(i))cls+=' m3-transformed';
   let dy='';
   if(opts.drop&&opts.drop.has&&opts.drop.has(i)){const rows=opts.drop.get(i);if(rows>0){cls+=' drop';dy=`--drop:${rows};`}}
   else if(opts.drop&&opts.drop.includes&&opts.drop.includes(i)){cls+=' drop';dy='--drop:1;'}
   const label=NAMES[cell.t]+(sp==='row'?' 가로줄 특수':sp==='col'?' 세로줄 특수':sp==='bomb'?' 폭탄 특수':sp==='rainbow'?' 무지개 특수':sp==='blast4'?' 4×4 폭발 특수':sp==='lucky'?' 같은 과일 랜덤 특수':'');
   html+=`<button type="button" class="${cls}" data-i="${i}" data-t="${cell.t}"${sp?` data-sp="${sp}"`:''} aria-label="${label}" style="--rd:${Math.floor(i/C)};${dy}"><span class="m3-ico">${sp==='rainbow'?'✦':EMOJI[cell.t]}</span>${spBadge(sp)}</button>`;
  }
  grid.innerHTML=html;
  if(fx)fx.innerHTML=fxHtml(opts.fx);
  applyHintUI();
 }
 function renderTime(){
  const tEl=root.querySelector('#m3Time'),bar=root.querySelector('#m3TimeBar');
  const sec=Math.max(0,Math.ceil(remaining/1000));
  if(tEl)tEl.textContent=sec+'초';
  if(bar)bar.style.width=Math.max(0,Math.min(100,remaining/DURATION*100))+'%';
  const low=remaining<=10000&&state==='PLAYING';
  if(tEl)tEl.classList.toggle('low',low);
  if(bar)bar.classList.toggle('low',low);
 }
 function renderHud(){
  const sEl=root.querySelector('#m3Score'),bEl=root.querySelector('#m3Best'),cEl=root.querySelector('#m3Combo');
  if(sEl)sEl.textContent='점수 '+score.toLocaleString();
  if(bEl)bEl.textContent='최고 '+Number(r.match3Best||0).toLocaleString();
  if(cEl){cEl.textContent='콤보 ×'+combo;cEl.classList.toggle('m3-hidden',combo<2)}
  renderTime();
 }
 function updateOverlays(){
  const po=root.querySelector('#m3PauseOver'),oo=root.querySelector('#m3Over'),pb=root.querySelector('#m3Pause');
  if(po)po.classList.toggle('m3-hidden',!paused||state!=='PLAYING');
  if(oo)oo.classList.toggle('m3-hidden',state!=='OVER');
  if(pb)pb.classList.toggle('m3-hidden',state!=='PLAYING'||paused);
  if(state==='OVER'){
   const f=root.querySelector('#m3Final');
   if(f)f.innerHTML=`점수 <b>${score.toLocaleString()}</b> · 최고 <b>${Number(r.match3Best||0).toLocaleString()}</b>${newRecord?'<br><span class="m3-record">🎉 신기록!</span>':''}`;
  }
 }
 buildShell();
 const saved=GR()?.load('match3');
 if(saved&&validSaved(saved.state)){
  awaiting=true;applySaved(saved.state);updateOverlays();renderBoard({});renderHud();
  GR().prompt(root,{summary:saved.summary||summary(),onContinue:()=>{awaiting=false;beginFromSaved()},onNew:()=>{awaiting=false;clearSave();reset()}});
 }else{if(saved)clearSave();reset()}
 unbindResume=GR()?.attach('match3',{canSave:isProgress,onHide:()=>pause(),snapshot})||null;
 M.__ui={getBoard:()=>cloneBoard(board),getScore:()=>score,setBoard:(b)=>{ending=false;board=cloneBoard(b);sel=-1;busy=false;combo=0;stableBoard=cloneBoard(b);stableScore=score;renderBoard({});renderHud();touchIdle();}};
 return()=>{persist();clearHint();clearIdle();try{unbindResume&&unbindResume()}catch(_){}unbindResume=null;disposed=true;ending=false;helpAutoPaused=false;state='STOPPED';runGen++;const hl=document.getElementById('m3HelpLayer');if(hl){try{hl.remove()}catch(_){ }}document.removeEventListener('visibilitychange',onVis);clearTimers();if(tickTimer){clearInterval(tickTimer);tickTimer=0}deferred.splice(0);if(M.__ui)delete M.__ui;S()?.bgmStop?.();S()?.stopWavs?.()};
}};
api.registerGame(gameDef);
})();
