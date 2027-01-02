(()=>{'use strict';
const api=window.StudioBreakroom;if(!api)return;
/* ============================================================
   Pure chess engine (also exposed as window.StudioChessEngine)
   Board: 64 squares, index 0 = a8 ... 63 = h1.
   Pieces: white PNBRQK (uppercase), black pnbrqk (lowercase).
   ============================================================ */
const KN=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const KD=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const BD=[[-1,-1],[-1,1],[1,-1],[1,1]];
const RD=[[-1,0],[1,0],[0,-1],[0,1]];
const FILES='abcdefgh';
const GLYPH={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const NAMES={k:'킹',q:'퀸',r:'룩',b:'비숍',n:'나이트',p:'폰'};
function glyph(p){return GLYPH[p.toLowerCase()]||''}
function pieceName(p){return (p===p.toUpperCase()?'백 ':'흑 ')+(NAMES[p.toLowerCase()]||'')}
function colorOf(p){return p?(p===p.toUpperCase()?'w':'b'):null}
function findKing(b,color){return b.indexOf(color==='w'?'K':'k')}
function initialBoard(){
 return ['r','n','b','q','k','b','n','r',
         'p','p','p','p','p','p','p','p',
         '','','','','','','','','','','','','','','','',
         '','','','','','','','','','','','','','','','',
         'P','P','P','P','P','P','P','P',
         'R','N','B','Q','K','B','N','R'];
}
function initialState(){
 return {board:initialBoard(),turn:'w',castling:{wK:true,wQ:true,bK:true,bQ:true},ep:-1,half:0,full:1,capW:[],capB:[]};
}
function posKey(st){
 return st.board.map(p=>p||'.').join('')+'|'+st.turn+'|'+(st.castling.wK?'K':'')+(st.castling.wQ?'Q':'')+(st.castling.bK?'k':'')+(st.castling.bQ?'q':'')+'|'+st.ep;
}
function isAttacked(b,sq,by){
 const r=Math.floor(sq/8),c=sq%8;
 /* pawns */
 const pr=by==='w'?r+1:r-1, pawn=by==='w'?'P':'p';
 if(pr>=0&&pr<8){if(c>0&&b[pr*8+c-1]===pawn)return true;if(c<7&&b[pr*8+c+1]===pawn)return true}
 /* knights */
 const kn=by==='w'?'N':'n';
 for(const d of KN){const rr=r+d[0],cc=c+d[1];if(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===kn)return true}
 /* king */
 const kg=by==='w'?'K':'k';
 for(const d of KD){const rr=r+d[0],cc=c+d[1];if(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===kg)return true}
 /* sliders */
 const rq=by==='w'?'RQ':'rq', bq=by==='w'?'BQ':'bq';
 for(const d of RD){let rr=r+d[0],cc=c+d[1];while(rr>=0&&rr<8&&cc>=0&&cc<8){const p=b[rr*8+cc];if(p){if(rq.includes(p))return true;break}rr+=d[0];cc+=d[1]}}
 for(const d of BD){let rr=r+d[0],cc=c+d[1];while(rr>=0&&rr<8&&cc>=0&&cc<8){const p=b[rr*8+cc];if(p){if(bq.includes(p))return true;break}rr+=d[0];cc+=d[1]}}
 return false;
}
function inCheck(st,color){const k=findKing(st.board,color);return k>=0&&isAttacked(st.board,k,color==='w'?'b':'w')}
function generatePseudo(st,color){
 const b=st.board,out=[],opp=color==='w'?'b':'w';
 for(let sq=0;sq<64;sq++){
  const p=b[sq];if(!p||colorOf(p)!==color)continue;
  const type=p.toLowerCase(),r=Math.floor(sq/8),c=sq%8;
  if(type==='p'){
   const dir=color==='w'?-1:1, startRow=color==='w'?6:1, promoRow=color==='w'?0:7;
   const nr=r+dir;
   if(nr>=0&&nr<8){
    const fwd=nr*8+c;
    if(!b[fwd]){
     if(nr===promoRow)for(const pr of ['q','r','b','n'])out.push({from:sq,to:fwd,piece:p,cap:'',promo:pr});
     else{
      out.push({from:sq,to:fwd,piece:p,cap:''});
      const dbl=(r+dir*2)*8+c;
      if(r===startRow&&!b[dbl])out.push({from:sq,to:dbl,piece:p,cap:'',dbl:true});
     }
    }
    for(const dc of [-1,1]){
     const nc=c+dc;if(nc<0||nc>7)continue;
     const to=nr*8+nc,tp=b[to];
     if(tp&&colorOf(tp)===opp){
      if(nr===promoRow)for(const pr of ['q','r','b','n'])out.push({from:sq,to,piece:p,cap:tp,promo:pr});
      else out.push({from:sq,to,piece:p,cap:tp});
     }else if(!tp&&to===st.ep){
      const epCapSq=to-dir*8;
      out.push({from:sq,to,piece:p,cap:b[epCapSq],ep:true,epCapSq});
     }
    }
   }
  }else if(type==='n'){
   for(const d of KN){const rr=r+d[0],cc=c+d[1];if(rr<0||rr>7||cc<0||cc>7)continue;const to=rr*8+cc,tp=b[to];if(!tp||colorOf(tp)===opp)out.push({from:sq,to,piece:p,cap:tp||''})}
  }else if(type==='b'||type==='r'||type==='q'){
   const dirs=type==='b'?BD:type==='r'?RD:KD;
   for(const d of dirs){let rr=r+d[0],cc=c+d[1];while(rr>=0&&rr<8&&cc>=0&&cc<8){const to=rr*8+cc,tp=b[to];if(!tp){out.push({from:sq,to,piece:p,cap:''})}else{if(colorOf(tp)===opp)out.push({from:sq,to,piece:p,cap:tp});break}rr+=d[0];cc+=d[1]}}
  }else if(type==='k'){
   for(const d of KD){const rr=r+d[0],cc=c+d[1];if(rr<0||rr>7||cc<0||cc>7)continue;const to=rr*8+cc,tp=b[to];if(!tp||colorOf(tp)===opp)out.push({from:sq,to,piece:p,cap:tp||''})}
   const home=color==='w'?60:4,oppC=color==='w'?'b':'w';
   if(sq===home&&b[home]===(color==='w'?'K':'k')&&!isAttacked(b,home,oppC)){
    const kSide=color==='w'?'wK':'bK',qSide=color==='w'?'wQ':'bQ';
    const rk=color==='w'?'R':'r';
    if(st.castling[kSide]&&b[home+3]===rk&&!b[home+1]&&!b[home+2]&&!isAttacked(b,home+1,oppC)&&!isAttacked(b,home+2,oppC))out.push({from:home,to:home+2,piece:p,cap:'',castle:'K'});
    if(st.castling[qSide]&&b[home-4]===rk&&!b[home-1]&&!b[home-2]&&!b[home-3]&&!isAttacked(b,home-1,oppC)&&!isAttacked(b,home-2,oppC))out.push({from:home,to:home-2,piece:p,cap:'',castle:'Q'});
   }
  }
 }
 return out;
}
function simulateBoard(b,mv,color){
 const nb=b.slice();
 nb[mv.from]='';
 nb[mv.to]=mv.promo?(color==='w'?mv.promo.toUpperCase():mv.promo.toLowerCase()):mv.piece;
 if(mv.ep)nb[mv.epCapSq]='';
 if(mv.castle==='K'){if(color==='w'){nb[63]='';nb[61]='R'}else{nb[7]='';nb[5]='r'}}
 if(mv.castle==='Q'){if(color==='w'){nb[56]='';nb[59]='R'}else{nb[0]='';nb[3]='r'}}
 return nb;
}
function legalMoves(st,color=st.turn){
 const opp=color==='w'?'b':'w',out=[];
 for(const mv of generatePseudo(st,color)){
  const nb=simulateBoard(st.board,mv,color);
  const k=findKing(nb,color);
  if(k>=0&&!isAttacked(nb,k,opp))out.push(mv);
 }
 return out;
}
function applyMove(st,mv){
 const b=st.board.slice(),color=st.turn;
 const n={board:b,turn:color==='w'?'b':'w',castling:{...st.castling},ep:-1,half:st.half+1,full:st.full+(color==='b'?1:0),capW:st.capW.slice(),capB:st.capB.slice()};
 let captured=mv.cap||'';
 b[mv.from]='';
 if(mv.ep){if(b[mv.epCapSq])captured=b[mv.epCapSq];b[mv.epCapSq]=''}
 if(captured){
  if(color==='w')n.capW.push(captured);else n.capB.push(captured);
  n.half=0;
 }
 if(mv.promo)b[mv.to]=color==='w'?mv.promo.toUpperCase():mv.promo.toLowerCase();
 else b[mv.to]=mv.piece;
 if(mv.piece.toLowerCase()==='p'){
  n.half=0;
  if(Math.abs(mv.to-mv.from)===16)n.ep=(mv.from+mv.to)/2;
 }
 if(mv.castle==='K'){if(color==='w'){b[63]='';b[61]='R'}else{b[7]='';b[5]='r'}}
 if(mv.castle==='Q'){if(color==='w'){b[56]='';b[59]='R'}else{b[0]='';b[3]='r'}}
 if(mv.piece==='K'){n.castling.wK=false;n.castling.wQ=false}
 if(mv.piece==='k'){n.castling.bK=false;n.castling.bQ=false}
 if(mv.from===63||mv.to===63)n.castling.wK=false;
 if(mv.from===56||mv.to===56)n.castling.wQ=false;
 if(mv.from===7||mv.to===7)n.castling.bK=false;
 if(mv.from===0||mv.to===0)n.castling.bQ=false;
 return n;
}
function insufficient(b){
 const minors=[];let other=false;
 for(let i=0;i<64;i++){
  const p=b[i];if(!p)continue;const t=p.toLowerCase();if(t==='k')continue;
  if('qr'.includes(t))other=true;
  else if(t==='p')other=true;
  else minors.push({t,i});
 }
 if(other)return false;
 if(minors.length<=1)return true;
 if(minors.every(m=>m.t==='b')){
  const cols=new Set(minors.map(m=>(Math.floor(m.i/8)+m.i%8)%2));
  if(cols.size===1)return true;
 }
 return false;
}
function computeStatus(st,repetition=0){
 const moves=legalMoves(st,st.turn),chk=inCheck(st,st.turn);
 if(!moves.length)return chk?'CHECKMATE':'STALEMATE';
 if(st.half>=100)return 'DRAW_50';
 if(insufficient(st.board))return 'DRAW_INSUFFICIENT';
 if(repetition>=3)return 'DRAW_REPETITION';
 return chk?'CHECK':'PLAYING';
}
/* ---------------- AI ---------------- */
const VAL={p:100,n:320,b:335,r:500,q:900,k:0};
const PST={
 p:[[0,0,0,0,0,0,0,0],[50,50,50,50,50,50,50,50],[10,10,20,30,30,20,10,10],[5,5,10,25,25,10,5,5],[0,0,0,20,20,0,0,0],[5,-5,-10,0,0,-10,-5,5],[5,10,10,-20,-20,10,10,5],[0,0,0,0,0,0,0,0]],
 n:[[-50,-40,-30,-30,-30,-30,-40,-50],[-40,-20,0,0,0,0,-20,-40],[-30,0,10,15,15,10,0,-30],[-30,5,15,20,20,15,5,-30],[-30,0,15,20,20,15,0,-30],[-30,5,10,15,15,10,5,-30],[-40,-20,0,5,5,0,-20,-40],[-50,-40,-30,-30,-30,-30,-40,-50]],
 b:[[-20,-10,-10,-10,-10,-10,-10,-20],[-10,0,0,0,0,0,0,-10],[-10,0,5,10,10,5,0,-10],[-10,5,5,10,10,5,5,-10],[-10,0,10,10,10,10,0,-10],[-10,10,10,10,10,10,10,-10],[-10,5,0,0,0,0,5,-10],[-20,-10,-10,-10,-10,-10,-10,-20]],
 r:[[0,0,0,0,0,0,0,0],[5,10,10,10,10,10,10,5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[0,0,0,5,5,0,0,0]],
 q:[[-20,-10,-10,-5,-5,-10,-10,-20],[-10,0,0,0,0,0,0,-10],[-10,0,5,5,5,5,0,-10],[-5,0,5,5,5,5,0,-5],[0,0,5,5,5,5,0,-5],[-10,5,5,5,5,5,0,-10],[-10,0,5,0,0,0,0,-10],[-20,-10,-10,-5,-5,-10,-10,-20]],
 k:[[-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],[-20,-30,-30,-40,-40,-30,-30,-20],[-10,-20,-20,-20,-20,-20,-20,-10],[20,20,0,0,0,0,20,20],[20,30,10,0,0,10,30,20]]
};
function evaluate(st){
 let s=0;const b=st.board;
 for(let i=0;i<64;i++){
  const p=b[i];if(!p)continue;
  const t=p.toLowerCase(),r=Math.floor(i/8),c=i%8;
  const v=VAL[t]+(PST[t]?PST[t][r][c]:0);
  s+=p===p.toUpperCase()?v:-v;
 }
 return st.turn==='w'?s:-s;
}
function orderScore(m){return (m.cap?100:0)+(m.promo?80:0)}
function negamax(st,depth,alpha,beta){
 const moves=legalMoves(st,st.turn);
 if(!moves.length)return inCheck(st,st.turn)?-(90000+depth):0;
 if(depth<=0)return evaluate(st);
 moves.sort((a,b)=>orderScore(b)-orderScore(a));
 let best=-1e9;
 for(const mv of moves){
  const sc=-negamax(applyMove(st,mv),depth-1,-beta,-alpha);
  if(sc>best)best=sc;
  if(best>alpha)alpha=best;
  if(alpha>=beta)break;
 }
 return best;
}
function chooseAIMove(st,level='normal'){
 const moves=legalMoves(st,st.turn);
 if(!moves.length)return null;
 for(let i=moves.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=moves[i];moves[i]=moves[j];moves[j]=t}
 if(level==='easy'){
  const good=moves.filter(m=>m.cap||m.promo);
  if(good.length&&Math.random()<.35){good.sort((a,b)=>(orderScore(b)+(b.cap?VAL[b.cap.toLowerCase()]:0))-(orderScore(a)+(a.cap?VAL[a.cap.toLowerCase()]:0)));return good[0]}
  return moves[Math.floor(Math.random()*moves.length)];
 }
 let best=-1e9,picks=[];
 for(const mv of moves){
  const sc=-negamax(applyMove(st,mv),2,-1e9,1e9);
  if(sc>best){best=sc;picks=[mv]}else if(sc===best)picks.push(mv);
 }
 return picks[Math.floor(Math.random()*picks.length)];
}
/* v4.9.2: 10초 무동작 힌트 — 합법 수 중 상대의 최선 응수를 정적 평가하는 빠른 2수 탐색 */
function hintMove(st){
 const moves=legalMoves(st,st.turn);
 if(!moves.length)return null;
 let best=-Infinity,picks=[];
 for(const mv of moves){
  const ns=applyMove(st,mv);
  const opp=legalMoves(ns,ns.turn);
  let sc;
  if(!opp.length){
   if(inCheck(ns,ns.turn))return mv;
   sc=-50000;
  }else{
   let worst=Infinity;
   for(const r of opp){
    const v=evaluate(applyMove(ns,r));
    if(v<worst)worst=v;
    if(worst<best)break;
   }
   sc=worst;
  }
  if(sc>best){best=sc;picks=[mv]}else if(sc===best)picks.push(mv);
 }
 return picks[Math.floor(Math.random()*picks.length)]||null;
}
window.StudioChessEngine={initialState,initialBoard,legalMoves,generatePseudo,applyMove,isAttacked,inCheck,insufficient,computeStatus,posKey,findKing,colorOf,glyph,pieceName,chooseAIMove,hintMove,HINT_MS:10000,squareName:sq=>FILES[sq%8]+(8-Math.floor(sq/8)),glyphs:GLYPH,names:NAMES};

/* ============================================================
   UI
   ============================================================ */
api.registerGame({id:'chess',title:'체스',icon:'♞',summary:r=>`AI 승리 ${Number(r.chessWins||0)}회`,mount({root,head,records:r,saveRecords:save}){
 const E=window.StudioChessEngine;
 const S=()=>window.StudioGameSfx;
 const sfx=n=>{try{S()?.play(n)}catch(_){}};
 const file=(n,rate=1,vol=.6)=>{try{S()?.file(n,rate,vol)}catch(_){}};
 const AI_DELAY=240;
 let mode='normal',st=null,stStatus='PLAYING',paused=false,over=false,result=null,sel=null,targets=[],promo=null,lastMove=null,history=[],posCounts=new Map(),aiTimer=0,aiGen=0,rulesOpen=false,disposed=false,hintTimer=0,hint=null;
 /* v3.6.0: 자동 저장·이어하기 */
 let awaiting=false,unbindResume=null;
 const GR=()=>window.StudioGameResume;
 const isProgress=()=>!awaiting&&!over&&history.length>0;
 const modeText=()=>mode==='2p'?'2인 대전':mode==='easy'?'AI 쉬움':'AI 보통';
 const summary=()=>{try{return `${modeText()} · ${st.turn==='w'?'백 차례':'흑 차례'} · ${history.length}수`}catch(_){return modeText()}};
 const saveObj=()=>({mode,st,stStatus,lastMove,history:history.map(h=>({st:h.st,stStatus:h.stStatus,lastMove:h.lastMove,posCounts:[...h.posCounts]})),posCounts:[...posCounts]});
 const persist=()=>{if(!isProgress())return;try{GR()?.save('chess',saveObj(),summary())}catch(_){}};
 const clearSave=()=>{try{GR()?.clear('chess')}catch(_){}};
 function validSaved(sv){
  try{
   if(!sv||!sv.st||!Array.isArray(sv.st.board)||sv.st.board.length!==64)return false;
   if(!sv.st.board.every(p=>typeof p==='string'&&(p===''||'PNBRQKpnbrqk'.includes(p))))return false;
   if(sv.st.turn!=='w'&&sv.st.turn!=='b')return false;
   if(!['easy','normal','2p'].includes(sv.mode))return false;
   if(!sv.st.castling||typeof sv.st.castling!=='object')return false;
   if(!Array.isArray(sv.st.capW)||!Array.isArray(sv.st.capB))return false;
   if(typeof sv.st.half!=='number'||typeof sv.st.full!=='number')return false;
   if(sv.st.ep!==-1&&!Number.isInteger(sv.st.ep))return false;
   if(sv.stStatus!=='PLAYING'&&sv.stStatus!=='CHECK')return false;
   if(!Array.isArray(sv.history)||!Array.isArray(sv.posCounts))return false;
   return true;
  }catch(_){return false}
 }
 function applySaved(sv){
  mode=sv.mode;
  st={board:sv.st.board.slice(),turn:sv.st.turn,castling:{wK:!!sv.st.castling.wK,wQ:!!sv.st.castling.wQ,bK:!!sv.st.castling.bK,bQ:!!sv.st.castling.bQ},ep:typeof sv.st.ep==='number'?sv.st.ep:-1,half:sv.st.half||0,full:sv.st.full||1,capW:sv.st.capW.slice(),capB:sv.st.capB.slice()};
  stStatus=sv.stStatus||'PLAYING';lastMove=sv.lastMove||null;
  posCounts=new Map(sv.posCounts.length?sv.posCounts:[[E.posKey(st),1]]);
  history=(sv.history||[]).map(h=>({st:h.st,stStatus:h.stStatus,lastMove:h.lastMove||null,posCounts:new Map(Array.isArray(h.posCounts)?h.posCounts:[])}));
  paused=false;over=false;result=null;sel=null;targets=[];promo=null;rulesOpen=false;
 }
 function beginFromSaved(){paused=false;over=false;S()?.bgmStop?.();S()?.bgmStart?.('chess');buildShell();paint();if(mode!=='2p'&&st.turn==='b')scheduleAI()}
 const moveTimers=new Set();
 const onVis=()=>{if(document.hidden&&!paused&&!over&&!disposed)pause()};
 document.addEventListener('visibilitychange',onVis);
 /* v4.9.2: 10초 무동작 힌트 — 사람 차례에 추천 수의 from→to 칸을 은은하게 표시 */
 const HINT_MS=()=>{try{const v=Number(E.HINT_MS);return v>0?v:10000}catch(_){return 10000}};
 function clearHintTimer(){if(hintTimer){clearTimeout(hintTimer);hintTimer=0}}
 function applyHintUI(){
  const boardEl=root.querySelector('#chBoard');if(!boardEl)return;
  boardEl.querySelectorAll('.ch-sq').forEach(el=>{const sq=+el.dataset.sq;el.classList.toggle('ch-hintFrom',!!(hint&&sq===hint.from));el.classList.toggle('ch-hintTo',!!(hint&&sq===hint.to))});
 }
 function clearHint(){clearHintTimer();if(hint){hint=null;applyHintUI()}}
 function canHint(){return !disposed&&!awaiting&&!paused&&!over&&!promo&&!rulesOpen&&!document.hidden&&(stStatus==='PLAYING'||stStatus==='CHECK')&&(mode==='2p'||st.turn==='w')}
 function scheduleHint(){
  clearHint();
  if(!canHint())return;
  hintTimer=setTimeout(()=>{
   hintTimer=0;
   if(!canHint())return;
   let mv=null;
   try{mv=E.hintMove(st)}catch(_){mv=null}
   if(!mv)return;
   hint={from:mv.from,to:mv.to};
   applyHintUI();
  },HINT_MS());
 }

 function cancelAI(){if(aiTimer){clearTimeout(aiTimer);aiTimer=0}aiGen++}
 function clearMoveTimers(){moveTimers.forEach(t=>clearTimeout(t));moveTimers.clear()}
 /* FLIP-style slide: start the moved piece at its previous square's offset, then animate to translate(0,0). */
 function animateMove(anims){
  if(!anims||!anims.length||disposed)return;
  const boardEl=root.querySelector('#chBoard');if(!boardEl)return;
  for(const a of anims){
   const pieceEl=boardEl.querySelector(`[data-sq="${a.to}"] .ch-piece`);
   const fromEl=boardEl.querySelector(`[data-sq="${a.from}"]`);
   const toEl=boardEl.querySelector(`[data-sq="${a.to}"]`);
   if(!pieceEl||!fromEl||!toEl)continue;
   let dx=0,dy=0,ok=false;
   try{
    const fr=fromEl.getBoundingClientRect(),tr=toEl.getBoundingClientRect();
    if(fr.width&&tr.width){dx=fr.left-tr.left;dy=fr.top-tr.top;ok=true}
   }catch(_){}
   if(!ok){const dr=Math.floor(a.from/8)-Math.floor(a.to/8),dc=(a.from%8)-(a.to%8);dx=dc*44;dy=dr*44}
   pieceEl.style.transition='none';
   pieceEl.style.transform=`translate(${dx}px,${dy}px)`;
   void pieceEl.offsetWidth;
   pieceEl.classList.add('ch-moving');
   pieceEl.style.transition='transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
   pieceEl.style.transform='translate(0,0)';
   const done=()=>{
    if(t&&moveTimers.has(t)){clearTimeout(t);moveTimers.delete(t)}
    pieceEl.classList.remove('ch-moving');
    pieceEl.style.transition='';
    pieceEl.style.transform='';
   };
   let t=setTimeout(done,260);
   moveTimers.add(t);
   pieceEl.addEventListener('transitionend',done,{once:true});
  }
 }
 function stateLabel(s){
  return s==='CHECK'?'체크!':s==='CHECKMATE'?'체크메이트':s==='STALEMATE'?'스테일메이트':s==='DRAW_50'?'무승부 · 50수 규칙':s==='DRAW_INSUFFICIENT'?'무승부 · 기물 부족':s==='DRAW_REPETITION'?'무승부 · 3회 반복':s==='DRAW'?'무승부':'';
 }
 function newGame(m){
  clearSave();cancelAI();clearMoveTimers();
  if(m)mode=m;
  st=E.initialState();stStatus='PLAYING';paused=false;over=false;result=null;sel=null;targets=[];promo=null;lastMove=null;history=[];
  posCounts=new Map();posCounts.set(E.posKey(st),1);
  rulesOpen=false;
  S()?.bgmStop?.();
  S()?.bgmStart?.('chess');
  buildShell();
  paint();
 }
 function buildShell(){
  root.innerHTML=head('체스','AI 대전 · 2인 대전 · 말을 탭해 이동')+`<div class="brGame ch-shell">
   <div class="ch-toolbar">
    <div class="ch-modes" role="group" aria-label="대전 모드">
     <button type="button" data-ch-mode="easy" aria-pressed="false">AI 쉬움</button>
     <button type="button" data-ch-mode="normal" aria-pressed="false">AI 보통</button>
     <button type="button" data-ch-mode="2p" aria-pressed="false">2인 대전</button>
    </div>
    <div class="ch-actions">
     <button type="button" id="chRules">📖 체스 설명</button>
     <button type="button" id="chUndo">↶ 무르기</button>
     <button type="button" id="chNew">새 게임</button>
     <button type="button" class="brPauseBtn" id="chPause">⏸ 일시정지</button>
    </div>
   </div>
   <div class="brStats ch-stats">
    <span class="brPill ch-turn" id="chTurn"></span>
    <span class="brPill" id="chState"></span>
    <span class="brPill" id="chModeLabel"></span>
   </div>
   <div class="ch-boardWrap" id="chBoardWrap">
    <div class="ch-board" id="chBoard" role="grid" aria-label="체스판"></div>
    <div class="ch-overlay ch-hidden" id="chPauseOver"><div class="ch-overlayCard"><b>일시정지</b><small>잠시 멈췄어요</small><button type="button" class="primary" id="chResume">계속하기</button><button type="button" id="chRestart">다시 시작</button><button type="button" id="chExit">나가기</button></div></div>
    <div class="ch-overlay ch-hidden" id="chResultOver"><div class="ch-overlayCard"><b id="chResultTitle"></b><small id="chResultDetail"></small><button type="button" class="primary" id="chAgain">새 게임</button></div></div>
    <div class="ch-overlay ch-hidden" id="chPromoOver"><div class="ch-overlayCard"><b>승격할 기물을 고르세요</b><div class="ch-promoBtns">${[['q','♛','퀸'],['r','♜','룩'],['b','♝','비숍'],['n','♞','나이트']].map(x=>`<button type="button" data-ch-promo="${x[0]}" aria-label="${x[2]}으로 승격">${x[1]}<small>${x[2]}</small></button>`).join('')}</div></div></div>
   </div>
   <div class="ch-captured"><span id="chCapW"></span><span id="chCapB"></span></div>
   <div class="brHelp">내 말을 탭하면 이동할 수 있는 칸이 표시됩니다(빈 칸은 점, 잡을 수 있는 칸은 테두리).</div>
   <div class="ch-rulesOverlay ch-hidden" id="chRulesOver" role="dialog" aria-modal="true" aria-label="체스 설명">
    <div class="ch-rulesCard">
     <div class="ch-rulesHead"><h3>체스 설명</h3><button type="button" id="chRulesClose">닫기</button></div>
     <div class="ch-rulesBody">
      <p class="ch-rulesIntro">두 사람이 번갈아 말을 움직여 상대 킹을 잡을 수 없는 상태(체크메이트)로 만드는 게임입니다. 백(흰색)이 먼저 시작합니다.</p>
      <h4>기물 이동</h4>
      <ul>
       <li><b>♚ 킹</b> — 상하좌우·대각선으로 한 칸씩 이동합니다. 공격받는 칸(체크)으로는 갈 수 없습니다.</li>
       <li><b>♛ 퀸</b> — 상하좌우와 대각선으로 원하는 만큼 이동합니다. 가장 강한 기물입니다.</li>
       <li><b>♜ 룩</b> — 상하좌우 직선으로 원하는 만큼 이동합니다.</li>
       <li><b>♝ 비숍</b> — 대각선으로 원하는 만큼 이동합니다. 칸의 색은 바뀌지 않습니다.</li>
       <li><b>♞ 나이트</b> — 직선 한 칸 뒤 대각선 한 칸(ㄴ자)으로 이동하며, 다른 기물을 뛰어넘을 수 있습니다.</li>
       <li><b>♟ 폰</b> — 앞으로 한 칸 이동하고, 처음 움직일 때만 두 칸 갈 수 있습니다. 대각선 앞의 상대 기물을 잡습니다.</li>
      </ul>
      <h4>특수 규칙</h4>
      <ul>
       <li><b>캐슬링</b> — 킹과 룩이 모두 움직인 적이 없고 사이가 비어 있을 때, 킹을 룩 쪽으로 두 칸 옮기며 룩도 안쪽으로 옮깁니다. 체크이거나 통과·도착 칸이 공격받으면 할 수 없습니다. (킹을 e1에서 g1 또는 c1로 두 칸 옮기면 됩니다)</li>
       <li><b>앙파상</b> — 상대 폰이 처음 두 칸 이동한 바로 다음 차례에, 그 폰 옆을 지나가듯 대각선 앞 칸으로 잡을 수 있습니다.</li>
       <li><b>프로모션(승격)</b> — 폰이 상대 맨 끝 줄에 닿으면 퀸·룩·비숍·나이트 중 원하는 기물로 바뀝니다.</li>
      </ul>
      <h4>체크와 승패</h4>
      <ul>
       <li><b>체크</b> — 킹이 공격받는 상태입니다. 다음 수에서 반드시 벗어나야 합니다.</li>
       <li><b>체크메이트</b> — 체크를 피할 수 있는 수가 없으면 그 차례에 패배합니다.</li>
       <li><b>스테일메이트</b> — 체크는 아니지만 합법적인 수가 하나도 없으면 무승부입니다.</li>
       <li><b>무승부</b> — 기물 부족, 50수 동안 잡기·폰 이동이 없음, 같은 국면 3회 반복.</li>
      </ul>
      <h4>조작 방법</h4>
      <p>내 말을 탭하면 이동할 수 있는 칸이 표시되고, 이동할 칸을 탭하면 움직입니다. 모드에서 AI 난이도(쉬움/보통)나 2인 대전을 고를 수 있고, <b>↶ 무르기</b>로 직전 수를 되돌릴 수 있습니다.</p>
     </div>
    </div>
   </div>
  </div>`;
  root.querySelector('#chBoard').addEventListener('click',onBoardClick);
  root.querySelectorAll('[data-ch-mode]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.chMode===mode&&!over)return;sfx('select');newGame(b.dataset.chMode)}));
  root.querySelector('#chNew').addEventListener('click',()=>{sfx('select');newGame()});
  root.querySelector('#chUndo').addEventListener('click',undo);
  root.querySelector('#chRules').addEventListener('click',openRules);
  root.querySelector('#chRulesClose').addEventListener('click',closeRules);
  root.querySelector('#chRulesOver').addEventListener('click',e=>{if(e.target.id==='chRulesOver')closeRules()});
  root.querySelector('#chPause').addEventListener('click',()=>pause());
  root.querySelector('#chResume').addEventListener('click',resume);
  root.querySelector('#chRestart').addEventListener('click',()=>{sfx('select');newGame(mode)});
  root.querySelector('#chExit').addEventListener('click',exitGame);
  root.querySelector('#chAgain').addEventListener('click',()=>{sfx('select');newGame(mode)});
  root.querySelectorAll('[data-ch-promo]').forEach(b=>b.addEventListener('click',()=>choosePromo(b.dataset.chPromo)));
 }
 function onBoardClick(e){
  if(paused||over||promo||rulesOpen||disposed)return;
  const btn=e.target.closest('[data-sq]');if(!btn)return;
  const sq=+btn.dataset.sq;
  if(mode!=='2p'&&st.turn==='b')return;
  if(sel!=null){
   const mv=targets.find(m=>m.to===sq);
   if(mv){
    if(mv.promo){promo={from:mv.from,to:mv.to,color:st.turn};paint();return}
    doMove(mv);return;
   }
  }
  const p=st.board[sq];
  if(p&&E.colorOf(p)===st.turn){
   if(sel===sq){sel=null;targets=[]}
   else{sel=sq;targets=E.legalMoves(st,st.turn).filter(m=>m.from===sq);sfx('select')}
   paint();
  }else if(sel!=null){sel=null;targets=[];paint()}
 }
 function choosePromo(pr){
  if(!promo||paused)return;
  const pc=promo;promo=null;
  const mv=E.legalMoves(st,st.turn).find(m=>m.from===pc.from&&m.to===pc.to&&m.promo===pr);
  if(mv)doMove(mv);else paint();
 }
 function doMove(mv){
  const color=st.turn;
  history.push({st,stStatus,posCounts:new Map(posCounts),lastMove});
  st=E.applyMove(st,mv);
  lastMove={from:mv.from,to:mv.to};
  sel=null;targets=[];promo=null;
  const anims=[{from:mv.from,to:mv.to}];
  if(mv.castle==='K')anims.push(color==='w'?{from:63,to:61}:{from:7,to:5});
  if(mv.castle==='Q')anims.push(color==='w'?{from:56,to:59}:{from:0,to:3});
  const key=E.posKey(st);posCounts.set(key,(posCounts.get(key)||0)+1);
  stStatus=E.computeStatus(st,posCounts.get(key)||0);
  const captured=!!(mv.cap||mv.ep);
  if(mv.promo)sfx('promotion');else if(mv.castle)sfx('castle');else if(captured)sfx('capture');else sfx('move');
  if(stStatus==='CHECK'||stStatus==='CHECKMATE')sfx('check');
  if(stStatus==='CHECKMATE'||stStatus==='STALEMATE'||stStatus.indexOf('DRAW')===0){finishGame(stStatus);animateMove(anims);return}
  paint();
  animateMove(anims);
  if(mode!=='2p'&&st.turn==='b')scheduleAI();
  persist();
 }
 function finishGame(s){
  over=true;clearSave();cancelAI();S()?.bgmStop?.();
  const winner=st.turn==='w'?'흑':'백';
  let title='',detail='';
  if(s==='CHECKMATE'){
   if(mode!=='2p'){
    r.chessGames=(r.chessGames||0)+1;
    if(winner==='백'){title='승리!';detail='체크메이트 — 백 승리';r.chessWins=(r.chessWins||0)+1;file('victory')}
    else{title='패배…';detail='체크메이트 — 흑 승리';file('gameover')}
    save();
   }else{title='체크메이트';detail=winner+' 승리';file('victory')}
  }else if(s==='STALEMATE'){title='무승부';detail='스테일메이트';sfx('gameover')}
  else if(s==='DRAW_INSUFFICIENT'){title='무승부';detail='기물 부족';sfx('gameover')}
  else if(s==='DRAW_50'){title='무승부';detail='50수 규칙';sfx('gameover')}
  else if(s==='DRAW_REPETITION'){title='무승부';detail='3회 반복';sfx('gameover')}
  else{title='무승부';detail=s;sfx('gameover')}
  result={title,detail};
  paint();
 }
 function scheduleAI(){
  cancelAI();
  if(disposed||over||paused||rulesOpen||promo||mode==='2p'||st.turn!=='b')return;
  if(!(stStatus==='PLAYING'||stStatus==='CHECK'))return;
  const gen=aiGen;
  aiTimer=setTimeout(()=>{
   aiTimer=0;
   if(disposed||gen!==aiGen||paused||over||rulesOpen||promo||mode==='2p'||st.turn!=='b')return;
   let mv=null;
   try{mv=E.chooseAIMove(st,mode==='easy'?'easy':'normal')}catch(_){mv=null}
   if(!mv){finishGame(E.computeStatus(st,1));return}
   doMove(mv);
  },AI_DELAY);
 }
 function undo(){
  if(disposed||paused||promo||rulesOpen)return;
  if(!history.length)return;
  const wasOver=over;
  cancelAI();clearMoveTimers();
  let pops=1;
  if(mode!=='2p'&&st.turn==='w'&&history.length>=2)pops=2;
  for(let i=0;i<pops&&history.length;i++){
   const h=history.pop();
   st=h.st;stStatus=h.stStatus;posCounts=h.posCounts;lastMove=h.lastMove;
  }
  over=false;result=null;sel=null;targets=[];promo=null;
  if(wasOver)S()?.bgmStart?.('chess');
  sfx('erase');
  if(history.length===0)clearSave();else persist();
  paint();
  if(mode!=='2p'&&st.turn==='b')scheduleAI();
 }
 function pause(){
  if(disposed||paused||over)return;
  paused=true;cancelAI();rulesOpen=false;
  S()?.pauseBgm?.();sfx('pause');
  paint();
  persist();
 }
 function resume(){
  if(disposed||!paused)return;
  paused=false;
  S()?.resumeBgm?.();sfx('resume');
  paint();
  if(mode!=='2p'&&st.turn==='b')scheduleAI();
 }
 function openRules(){
  if(disposed)return;
  rulesOpen=true;cancelAI();
  sfx('select');paint();
  const rb=root.querySelector('.ch-rulesBody');if(rb)rb.scrollTop=0;
 }
 function closeRules(){
  if(!rulesOpen)return;
  rulesOpen=false;sfx('select');paint();
  if(mode!=='2p'&&st.turn==='b'&&!paused&&!over)scheduleAI();
 }
 function exitGame(){
  persist();cancelAI();clearMoveTimers();disposed=true;
  document.removeEventListener('visibilitychange',onVis);
  S()?.bgmStop?.();sfx('select');
  root.querySelector('[data-br-back]')?.click();
 }
 function toggle(el,show){if(!el)return;el.classList.toggle('ch-hidden',!show)}
 function paint(){
  const boardEl=root.querySelector('#chBoard');if(!boardEl)return;
  const inChk=E.inCheck(st,st.turn);
  const chkSq=inChk?E.findKing(st.board,st.turn):-1;
  let html='';
  for(let sq=0;sq<64;sq++){
   const r=Math.floor(sq/8),c=sq%8,light=(r+c)%2===0;
   const p=st.board[sq];
   let cls='ch-sq '+(light?'light':'dark');
   if(sel===sq)cls+=' sel';
   if(lastMove&&(lastMove.from===sq||lastMove.to===sq))cls+=' last';
   if(sq===chkSq)cls+=' check';
   if(targets.length){
    const mv=targets.find(m=>m.to===sq);
    if(mv)cls+=((p&&E.colorOf(p)!==E.colorOf(st.board[sel]))||mv.ep)?' capture':' target';
   }
   const label=E.squareName(sq)+(p?' '+E.pieceName(p):'');
   html+=`<button type="button" class="${cls}" data-sq="${sq}" aria-label="${label}">${p?`<span class="ch-piece ${E.colorOf(p)}">${E.glyph(p)}</span>`:''}</button>`;
  }
  boardEl.innerHTML=html;
  const turnEl=root.querySelector('#chTurn');
  if(turnEl){
   turnEl.textContent=(st.turn==='w'?'● 백 차례':'● 흑 차례')+(mode!=='2p'&&st.turn==='b'&&!over?' · AI 생각 중':'');
   turnEl.classList.toggle('b',st.turn==='b');
  }
  const stateEl=root.querySelector('#chState');
  if(stateEl){const lab=stateLabel(stStatus);stateEl.textContent=lab||'진행 중';stateEl.classList.toggle('ch-checkPill',inChk&&!over)}
  const modeEl=root.querySelector('#chModeLabel');
  if(modeEl)modeEl.textContent=mode==='2p'?'2인 대전':(mode==='easy'?'AI · 쉬움':'AI · 보통');
  root.querySelectorAll('[data-ch-mode]').forEach(b=>{const on=b.dataset.chMode===mode;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});
  const capW=root.querySelector('#chCapW'),capB=root.querySelector('#chCapB');
  if(capW)capW.innerHTML='백이 잡은 말 '+(st.capW.length?st.capW.map(p=>`<i class="ch-cap ${E.colorOf(p)}">${E.glyph(p)}</i>`).join(''):'<em>—</em>');
  if(capB)capB.innerHTML='흑이 잡은 말 '+(st.capB.length?st.capB.map(p=>`<i class="ch-cap ${E.colorOf(p)}">${E.glyph(p)}</i>`).join(''):'<em>—</em>');
  const u=root.querySelector('#chUndo');if(u)u.disabled=!history.length||paused;
  toggle(root.querySelector('#chPauseOver'),paused);
  toggle(root.querySelector('#chPromoOver'),!!promo&&!paused&&!over);
  toggle(root.querySelector('#chResultOver'),over&&!!result);
  toggle(root.querySelector('#chRulesOver'),rulesOpen);
  if(over&&result){
   const rt=root.querySelector('#chResultTitle'),rd=root.querySelector('#chResultDetail');
   if(rt)rt.textContent=result.title;if(rd)rd.textContent=result.detail;
  }
  const pb=root.querySelector('#chPause');if(pb)pb.classList.toggle('ch-hidden',paused||over);
  scheduleHint();
 }
 const saved=GR()?.load('chess');
 if(saved&&validSaved(saved.state)){
  awaiting=true;applySaved(saved.state);buildShell();paint();
  GR().prompt(root,{summary:saved.summary||summary(),onContinue:()=>{awaiting=false;beginFromSaved()},onNew:()=>{awaiting=false;clearSave();newGame(mode)}});
 }else{if(saved)clearSave();newGame('normal')}
 unbindResume=GR()?.attach('chess',{canSave:isProgress,onHide:()=>pause(),snapshot:()=>({summary:summary(),state:saveObj()})})||null;
 return()=>{persist();try{unbindResume&&unbindResume()}catch(_){}unbindResume=null;disposed=true;clearHint();cancelAI();clearMoveTimers();document.removeEventListener('visibilitychange',onVis);S()?.bgmStop?.();S()?.stopWavs?.()};
}});
})();
