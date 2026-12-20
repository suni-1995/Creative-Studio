(()=>{'use strict';
const api=window.StudioBreakroom;if(!api)return;
/* ============================================================
   Match-3 engine (also exposed as window.StudioMatch3Engine)
   7x7 board, flat array of {t:0..5, sp:null|'row'|'col'|'bomb'} or null while clearing.
   ============================================================ */
const R=7,C=7,TYPES=6,DURATION=60000;
const EMOJI=['🍓','🍋','🍇','🍏','🍊','🍬'];
const NAMES=['딸기','레몬','포도','청사과','귤','사탕'];
const randType=()=>Math.floor(Math.random()*TYPES);
function cloneBoard(b){return b.map(c=>c?{t:c.t,sp:c.sp}:null)}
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
function wouldMatch(b,a,c){
 if(!b[a]||!b[c]||b[a].t===b[c].t)return false;
 return findRuns(swapCells(b,a,c)).length>0;
}
function hasPossibleMove(b){
 for(let r=0;r<R;r++)for(let c=0;c<C;c++){
  const i=r*C+c;
  if(c+1<C&&wouldMatch(b,i,i+1))return true;
  if(r+1<R&&wouldMatch(b,i,i+C))return true;
 }
 return false;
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
   while(guard++<40&&createsRun(b,r*C+c))b[r*C+c].t=randType();
  }
  if(!findRuns(b).length&&hasPossibleMove(b))return b;
 }
 /* deterministic fallback with a guaranteed swap at (0,1)<->(1,1) */
 const b=Array.from({length:R*C},(_,i)=>({t:(Math.floor(i/C)*2+i%C)%TYPES,sp:null}));
 b[0]={t:0,sp:null};b[1]={t:1,sp:null};b[2]={t:0,sp:null};b[C+1]={t:0,sp:null};
 while(findRuns(b).length){for(let i=0;i<b.length;i++)if(createsRun(b,i))b[i].t=randType()}
 return b;
}
/* One cascade step: find matches, decide special spawns, expand specials, clear, score. */
function resolveStep(b,starCells=[],combo=1){
 const runs=findRuns(b);if(!runs.length)return null;
 const toClear=new Set();
 runs.forEach(run=>run.cells.forEach(i=>toClear.add(i)));
 const spawns=new Map();
 for(const run of runs){
  if(run.cells.length<4)continue;
  const kind=run.cells.length>=5?'bomb':(run.dir==='h'?'row':'col');
  let host=run.cells.find(i=>starCells.includes(i));
  if(host==null)host=run.cells[Math.floor(run.cells.length/2)];
  if(!spawns.has(host))spawns.set(host,kind);
 }
 for(const h of spawns.keys())toClear.delete(h);
 const activated=new Set(),processed=new Set(),queue=[...toClear];
 while(queue.length){
  const i=queue.shift();
  if(processed.has(i))continue;processed.add(i);
  const cell=b[i];if(!cell||!cell.sp)continue;
  activated.add(i);
  const r=Math.floor(i/C),c=i%C,targets=[];
  if(cell.sp==='row')for(let k=0;k<C;k++)targets.push(r*C+k);
  else if(cell.sp==='col')for(let k=0;k<R;k++)targets.push(k*C+c);
  else if(cell.sp==='bomb'){for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<R&&cc>=0&&cc<C)targets.push(rr*C+cc)}}
  for(const t of targets){
   if(!b[t])continue;
   if(spawns.has(t))spawns.delete(t);
   if(!toClear.has(t)){toClear.add(t);queue.push(t)}
  }
 }
 const cleared=new Set(toClear);
 const nb=cloneBoard(b);
 for(const h of spawns.keys()){if(!nb[h]||cleared.has(h)){spawns.delete(h);continue}nb[h]={t:nb[h].t,sp:spawns.get(h)}}
 for(const i of cleared)nb[i]=null;
 const base=cleared.size*10+activated.size*45+spawns.size*30;
 const gained=base*Math.max(1,combo);
 return {board:nb,cleared,spawns,activated,gained,combo,runs};
}
function applyGravity(b){
 const nb=cloneBoard(b),newCells=[];
 for(let c=0;c<C;c++){
  const col=[];
  for(let r=R-1;r>=0;r--){const cell=nb[r*C+c];if(cell)col.push(cell)}
  const emptyRows=R-col.length;
  for(let r=0;r<R;r++){
   if(r<emptyRows){nb[r*C+c]={t:randType(),sp:null};newCells.push(r*C+c)}
   else nb[r*C+c]=col[R-1-r];
  }
 }
 return {board:nb,newCells};
}
function reshuffle(){return randomBoard()}
window.StudioMatch3Engine={R,C,TYPES,DURATION,EMOJI,NAMES,findRuns,swapCells,wouldMatch,hasPossibleMove,adjacent,randomBoard,resolveStep,applyGravity,reshuffle};

/* ============================================================
   UI
   ============================================================ */
api.registerGame({id:'match3',title:'60초 팡팡',icon:'🍬',summary:r=>`최고 점수 ${Number(r.match3Best||0).toLocaleString()}`,mount({root,head,records:r,saveRecords:save}){
 const M=window.StudioMatch3Engine;
 const S=()=>window.StudioGameSfx;
 const sfx=n=>{try{S()?.play(n)}catch(_){}};
 let board=[],score=0,combo=0,sel=-1,busy=false,paused=false,state='PLAYING',remaining=DURATION,endAt=0,tickTimer=0,runGen=0,lastTickSec=-1,newRecord=false,disposed=false,drag=null,dragHandledAt=-9999;
 const timers=new Set(),deferred=[];
 const onVis=()=>{if(document.hidden&&state==='PLAYING'&&!paused&&!disposed)pause()};
 document.addEventListener('visibilitychange',onVis);

 function clearTimers(){timers.forEach(t=>clearTimeout(t));timers.clear()}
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
    <div class="m3-overlay m3-hidden" id="m3PauseOver"><div class="m3-overlayCard"><b>일시정지</b><small>잠시 멈췄어요 · 타이머가 멈춥니다</small><button type="button" class="primary" id="m3Resume">계속하기</button><button type="button" id="m3Restart">다시 시작</button><button type="button" id="m3Exit">나가기</button></div></div>
    <div class="m3-overlay m3-hidden" id="m3Over"><div class="m3-overlayCard"><b>시간 종료!</b><small id="m3Final"></small><button type="button" class="primary" id="m3Again">다시 하기</button></div></div>
   </div>
   <div class="brHelp">같은 과일을 가로세로 3개 이상 맞추세요. 칸을 탭해서 두 칸을 바꾸거나, 옆으로 스와이프해도 됩니다. 4개 이상을 맞추면 특수 타일이 생겨요!</div>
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
 }
 function startClock(){
  if(tickTimer)clearInterval(tickTimer);
  tickTimer=setInterval(tick,100);
  tick();
 }
 function tick(){
  if(disposed||state!=='PLAYING'||paused)return;
  remaining=Math.max(0,endAt-Date.now());
  renderTime();
  if(remaining<=0){endGame();return}
  const sec=Math.ceil(remaining/1000);
  if(sec<=5&&sec>0&&sec!==lastTickSec){lastTickSec=sec;sfx('tick')}
 }
 function reset(){
  runGen++;
  const q=deferred.splice(0);q.forEach(f=>{try{f()}catch(_){}});
  clearTimers();
  if(tickTimer){clearInterval(tickTimer);tickTimer=0}
  board=M.randomBoard();score=0;combo=0;sel=-1;busy=false;paused=false;state='PLAYING';remaining=DURATION;endAt=Date.now()+DURATION;lastTickSec=-1;newRecord=false;drag=null;
  S()?.bgmStop?.();
  S()?.bgmStart?.('match3');
  updateOverlays();
  renderBoard({});
  renderHud();
  startClock();
 }
 function pause(){
  if(disposed||state!=='PLAYING'||paused)return;
  paused=true;drag=null;
  if(tickTimer){clearInterval(tickTimer);tickTimer=0}
  remaining=Math.max(0,endAt-Date.now());
  S()?.pauseBgm?.();sfx('pause');
  renderTime();updateOverlays();
 }
 function resume(){
  if(disposed||!paused||state!=='PLAYING')return;
  paused=false;
  endAt=Date.now()+remaining;
  S()?.resumeBgm?.();sfx('resume');
  updateOverlays();
  startClock();
  const q=deferred.splice(0);q.forEach(f=>{try{f()}catch(_){}});
 }
 function exitGame(){
  runGen++;
  const q=deferred.splice(0);q.forEach(f=>{try{f()}catch(_){}});
  disposed=true;state='STOPPED';
  document.removeEventListener('visibilitychange',onVis);
  clearTimers();if(tickTimer){clearInterval(tickTimer);tickTimer=0}
  S()?.bgmStop?.();sfx('select');
  root.querySelector('[data-br-back]')?.click();
 }
 function endGame(){
  if(disposed||state==='OVER')return;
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
  if(el)return +el.dataset.i;
  try{const el2=document.elementFromPoint?.(e.clientX,e.clientY);const b=el2?.closest?.('[data-i]');if(b)return +b.dataset.i}catch(_){}
  return -1;
 }
 function onPointerDown(e){
  if(!e.target.closest?.('[data-i]'))return;
  if(state!=='PLAYING'||paused||busy||disposed)return;
  const i=cellFromEvent(e);if(i<0)return;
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
  if(i<0||i>=R*C||!board[i])return;
  if(sel===i){sel=-1;sfx('select');renderBoard({});return}
  if(sel<0){sel=i;sfx('select');renderBoard({});return}
  if(M.adjacent(sel,i)){const a=sel;sel=-1;attemptSwap(a,i);return}
  sel=i;sfx('select');renderBoard({});
 }
 function attemptSwap(a,b){
  if(state!=='PLAYING'||paused||busy||disposed)return;
  if(!M.adjacent(a,b)||!board[a]||!board[b])return;
  const gen=runGen;
  if(!M.wouldMatch(board,a,b)){
   sfx('deny');
   sel=-1;
   renderBoard({shake:[a,b]});
   const t=setTimeout(()=>{timers.delete(t);if(gen===runGen&&state==='PLAYING')renderBoard({})},230);
   timers.add(t);
   return;
  }
  board=M.swapCells(board,a,b);
  sel=-1;busy=true;combo=0;
  sfx('select');
  renderBoard({});
  resolveCascade(gen,[a,b]);
 }
 async function resolveCascade(gen,starCells){
  let c=0;
  while(gen===runGen&&state==='PLAYING'){
   const res=M.resolveStep(board,starCells,c+1);
   if(!res)break;
   c++;combo=c;
   board=res.board;
   score+=res.gained;
   if(res.activated.size)sfx('boom');
   else if(res.spawns.size)sfx('line');
   else if(c>=2)sfx('combo');
   else if(res.cleared.size>=5)sfx('clear');
   else sfx('pop');
   renderBoard({pop:res.cleared,spawns:res.spawns});
   renderHud();
   await wait(170,gen);
   if(gen!==runGen||state!=='PLAYING')return;
   const g=M.applyGravity(board);
   board=g.board;starCells=[];
   renderBoard({drop:g.newCells});
   await wait(115,gen);
   if(gen!==runGen||state!=='PLAYING')return;
  }
  if(gen!==runGen||state!=='PLAYING')return;
  let guard=0;
  while(gen===runGen&&state==='PLAYING'&&!M.hasPossibleMove(board)&&guard++<10){
   board=M.reshuffle();
   sfx('land');
   renderBoard({});
   await wait(200,gen);
   if(gen!==runGen||state!=='PLAYING')return;
  }
  if(gen!==runGen||state!=='PLAYING')return;
  busy=false;combo=0;
  renderBoard({});renderHud();
 }
 function renderBoard(opts={}){
  const grid=root.querySelector('#m3Board');if(!grid)return;
  let html='';
  for(let i=0;i<R*C;i++){
   const cell=board[i];
   if(!cell){html+=`<div class="m3-cell m3-empty" data-i="${i}" style="--rd:${Math.floor(i/C)}"></div>`;continue}
   let cls='m3-cell m3-t'+cell.t;
   if(sel===i)cls+=' sel';
   if(opts.pop&&opts.pop.has(i))cls+=' pop';
   if(opts.drop&&opts.drop.includes(i))cls+=' drop';
   if(opts.shake&&opts.shake.includes(i))cls+=' shake';
   if(opts.spawns&&opts.spawns.has(i))cls+=' born';
   const sp=cell.sp;
   const label=NAMES[cell.t]+(sp==='row'?' 가로줄 특수':sp==='col'?' 세로줄 특수':sp==='bomb'?' 폭탄 특수':'');
   html+=`<button type="button" class="${cls}" data-i="${i}" data-t="${cell.t}"${sp?` data-sp="${sp}"`:''} aria-label="${label}" style="--rd:${Math.floor(i/C)}"><span class="m3-ico">${EMOJI[cell.t]}</span>${sp?`<i class="m3-sp">${sp==='row'?'↔':sp==='col'?'↕':'💥'}</i>`:''}</button>`;
  }
  grid.innerHTML=html;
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
 reset();
 return()=>{disposed=true;state='STOPPED';runGen++;document.removeEventListener('visibilitychange',onVis);clearTimers();if(tickTimer){clearInterval(tickTimer);tickTimer=0}deferred.splice(0);S()?.bgmStop?.();S()?.stopWavs?.()};
}});
})();
