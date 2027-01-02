(()=>{'use strict';
const api=window.StudioBreakroom;if(!api)return;
/* v4.9.2: 5초 무동작 힌트(연결 가능한 구슬 찾기) · 이동 불가 시 섞기 강조 · 섞기 무제한 */
const R=9,C=7;
function hasPlayable(bd){let seen=new Set;for(let y=0;y<R;y++)for(let x=0;x<C;x++){let i=y*C+x,v=bd[y][x];if(v===null||seen.has(i))continue;let stack=[i],count=0;seen.add(i);while(stack.length){let cur=stack.pop(),cy=Math.floor(cur/C),cx=cur%C;count++;for(let yy=Math.max(0,cy-1);yy<=Math.min(R-1,cy+1);yy++)for(let xx=Math.max(0,cx-1);xx<=Math.min(C-1,cx+1);xx++){let ni=yy*C+xx;if(ni===cur||seen.has(ni)||bd[yy][xx]!==v)continue;seen.add(ni);stack.push(ni)}}if(count>=3)return true}return false}
function findHintGroup(bd){let seen=new Set,best=null;for(let y=0;y<R;y++)for(let x=0;x<C;x++){let i=y*C+x,v=bd[y][x];if(v===null||seen.has(i))continue;let stack=[i],group=[];seen.add(i);while(stack.length){let cur=stack.pop(),cy=Math.floor(cur/C),cx=cur%C;group.push(cur);for(let yy=Math.max(0,cy-1);yy<=Math.min(R-1,cy+1);yy++)for(let xx=Math.max(0,cx-1);xx<=Math.min(C-1,cx+1);xx++){let ni=yy*C+xx;if(ni===cur||seen.has(ni)||bd[yy][xx]!==v)continue;seen.add(ni);stack.push(ni)}}if(group.length>=3&&(!best||group.length>best.length))best=group}return best}
window.StudioLinkBlastEngine={R,C,HINT_MS:5000,hasPlayable,findHintGroup};
api.registerGame({id:'linkblast',title:'연결 퍼즐',icon:'✦',summary:r=>`최고 점수 ${Number(r.linkBlastScore||0).toLocaleString()}`,mount({root,head,records:r,saveRecords:save,fmt}){
 let board=[],state='READY',busy=false,path=[],score=0,bestLink=0,start=0,timer=0,pressure=0,pendingRaise=false,pauseAt=0,deferred=[];let timers=new Set(),newCells=new Set();let idleTimer=0,hint=null;
 /* v3.6.0: 자동 저장·이어하기 */
 let moves=0,awaiting=false,unbindResume=null,pendingElapsed=0;
 const GR=()=>window.StudioGameResume;
 const isProgress=()=>!awaiting&&moves>0&&(state==='PLAYING'||state==='PAUSED');
 const elapsedMs=()=>state==='PAUSED'?Math.max(0,pauseAt-start):Math.max(0,Date.now()-start);
 const summary=()=>`점수 ${score.toLocaleString()} · ${fmt(elapsedMs()/1000)}`;
 const snapshot=()=>({summary:summary(),state:{board:board.map(row=>row.slice()),score,bestLink,elapsed:elapsedMs(),pressure,moves}});
 const persist=()=>{if(!isProgress())return;try{GR()?.save('linkblast',snapshot().state,summary())}catch(_){}};
 const clearSave=()=>{try{GR()?.clear('linkblast')}catch(_){}};
 const validSaved=st=>!!st&&Array.isArray(st.board)&&st.board.length===R&&st.board.every(row=>Array.isArray(row)&&row.length===C&&row.every(v=>v===null||(Number.isInteger(v)&&v>=0&&v<5)))&&typeof st.score==='number'&&typeof st.elapsed==='number'&&st.elapsed>=0&&typeof st.moves==='number';
 const applySaved=st=>{board=st.board.map(row=>row.slice());score=st.score||0;bestLink=st.bestLink||0;pendingElapsed=st.elapsed||0;start=Date.now()-pendingElapsed;pressure=st.pressure||0;moves=st.moves||1;state='PLAYING';busy=false;path=[];pendingRaise=false;newCells=new Set();pauseAt=0;};
 const beginPlay=()=>{state='PLAYING';start=Date.now()-pendingElapsed;S()?.bgmStart('linkblast');paint();timer=setInterval(tick,250);touchIdle()};
 const S=()=>window.StudioGameSfx;
 const sfx=n=>{try{S()?.play(n)}catch(_){}};
 const onVis=()=>{if(document.hidden&&state==='PLAYING')pause()};
 document.addEventListener('visibilitychange',onVis);
 /* v4.9.2: 5초 무동작 힌트 — 연결 가능한 구슬(3개 이상) 반짝임, 없으면 섞기 버튼 강조 */
 const HINT_MS=()=>{try{const v=Number(window.StudioLinkBlastEngine&&window.StudioLinkBlastEngine.HINT_MS);return v>0?v:5000}catch(_){return 5000}};
 function clearIdle(){if(idleTimer){clearTimeout(idleTimer);idleTimer=0}}
 function applyHintUI(){
  const g=root.querySelector('#lbGrid');
  if(g)g.querySelectorAll('.lb-orb').forEach(el=>{const i=+el.dataset.i;el.classList.toggle('hint',!!(hint&&hint.kind==='pair'&&hint.cells.includes(i)))});
  const sh=root.querySelector('#lbShuffle');if(sh)sh.classList.toggle('hintPulse',!!(hint&&hint.kind==='shuffle'));
  const cue=root.querySelector('#lbHintCue');
  if(cue){cue.textContent=hint?(hint.kind==='pair'?'힌트 · 반짝이는 구슬을 이어 보세요':'가능한 짝이 없어요 · 섞기를 눌러 주세요'):'';cue.classList.toggle('on',!!hint);cue.classList.toggle('warn',!!(hint&&hint.kind==='shuffle'))}
 }
 function clearHint(){clearIdle();if(hint){hint=null;applyHintUI()}}
 function touchIdle(){
  clearHint();
  if(state!=='PLAYING'||busy||path.length||awaiting||document.hidden)return;
  idleTimer=setTimeout(()=>{
   idleTimer=0;
   if(state!=='PLAYING'||busy||path.length||awaiting||document.hidden)return;
   const grp=findHintGroup(board);
   hint=grp?{kind:'pair',cells:grp}:{kind:'shuffle'};
   applyHintUI();
  },HINT_MS());
 }
 const later=(f,n)=>{let t=setTimeout(()=>{timers.delete(t);if(state==='PAUSED'){deferred.push(f);return}f()},n);timers.add(t)};
 const rnd=()=>Math.floor(Math.random()*5);
 const snd=(name,rate=1)=>{try{S()?.wav(name,rate,.6)}catch(_){}};
 const file=(n,rate=1,vol=.6)=>{try{S()?.file(n,rate,vol)}catch(_){}};
 function reset(){clearSave();clearHint();clearAll();deferred=[];pauseAt=0;board=Array.from({length:R},(_,y)=>Array.from({length:C},()=>y<3?null:rnd()));state='PLAYING';busy=false;path=[];score=0;bestLink=0;moves=0;start=Date.now();pressure=0;pendingRaise=false;ensurePlayableBoard();timer=setInterval(tick,250);S()?.bgmStart('linkblast');draw();touchIdle()}
 function tick(){if(state!=='PLAYING')return;let sec=(Date.now()-start)/1000;let el=root.querySelector('#lbTime');if(el)el.textContent=fmt(sec);pressure+=.25;let limit=Math.max(8,13-Math.floor(sec/75));if(pressure>=limit){pressure=0;if(path.length||busy)pendingRaise=true;else raiseRow()}}
 function raiseRow(){if(state!=='PLAYING')return;if(path.length||busy){pendingRaise=true;return}pendingRaise=false;if(board[0].some(v=>v!==null)){end();return}busy=true;board.shift();board.push(makePlayableRow());newCells=new Set(Array.from({length:C},(_,x)=>(R-1)*C+x));moves++;persist();paint();snd('land');later(()=>{newCells.clear();busy=false;paint();flushPendingRaise();touchIdle()},230)}
 function makePlayableRow(){let row=Array.from({length:C},rnd),ok=false;for(let x=0;x<C-2;x++)if(row[x]===row[x+1]&&row[x]===row[x+2]){ok=true;break}if(!ok){let color=rnd(),at=Math.floor(Math.random()*(C-2));row[at]=row[at+1]=row[at+2]=color}return row}
 function clearAll(){clearInterval(timer);timer=0;timers.forEach(clearTimeout);timers.clear();try{S()?.stopWavs()}catch(_){}}
 function draw(){root.innerHTML=head('연결 퍼즐','같은 색을 3개 이상 이어 폭발시키세요')+`<div class="brGame lb-shell"><div class="lb-controls"><div class="brStats"><span class="brPill" id="lbScore"></span><span class="brPill">시간 <b id="lbTime">00:00</b></span><span class="brPill" id="lbBest"></span></div><div class="lb-tools"><button class="lb-shuffle" id="lbShuffle"></button><button class="brPauseBtn" id="lbPause" type="button">⏸ 정지</button></div></div><div class="lb-stage" id="lbStage"><div class="lb-danger"></div><svg class="lb-lines" id="lbLines"></svg><div class="lb-grid" id="lbGrid"></div><div id="lbOver"></div></div><div class="lb-hintCue" id="lbHintCue" role="status"></div><button class="lb-addrow" id="lbAddRow">＋ 한 줄 추가</button></div>`;
  let st=root.querySelector('#lbStage');st.addEventListener('pointerdown',startDrag);st.addEventListener('pointermove',drag);st.addEventListener('pointerup',finishDrag);st.addEventListener('pointercancel',cancelDrag);
  root.querySelector('#lbPause')?.addEventListener('click',pause);
  root.querySelector('#lbShuffle').onclick=shuffleBoard;
  root.querySelector('#lbAddRow').onclick=()=>{if(state!=='PLAYING')return;clearHint();pressure=0;if(path.length||busy)pendingRaise=true;else raiseRow()};paint()}
 function pause(){if(state!=='PLAYING')return;state='PAUSED';pauseAt=Date.now();clearInterval(timer);timer=0;path=[];clearHint();S()?.pauseBgm?.();sfx('pause');paint();persist()}
 function resume(){if(state!=='PAUSED')return;const d=Date.now()-pauseAt;start+=d;state='PLAYING';S()?.play('resume');S()?.resumeBgm?.();paint();timer=setInterval(tick,250);const q=deferred.splice(0);q.forEach(f=>{try{f()}catch(_){}});touchIdle()}
 function exitGame(){clearHint();clearAll();deferred=[];S()?.bgmStop();sfx('select');root.querySelector('[data-br-back]')?.click()}
 function idxFromPoint(x,y){let stage=root.querySelector('#lbStage');if(!stage)return-1;let b=stage.getBoundingClientRect(),gx=x-b.left,gy=y-b.top;if(gx<0||gy<0||gx>b.width||gy>b.height)return-1;let cw=b.width/C,ch=b.height/R,cx=Math.max(0,Math.min(C-1,Math.floor(gx/cw))),cy=Math.max(0,Math.min(R-1,Math.floor(gy/ch))),best=-1,bestD=Infinity;for(let yy=Math.max(0,cy-1);yy<=Math.min(R-1,cy+1);yy++)for(let xx=Math.max(0,cx-1);xx<=Math.min(C-1,cx+1);xx++){if(board[yy][xx]===null)continue;let dx=gx-(xx+.5)*cw,dy=gy-(yy+.5)*ch,d=Math.hypot(dx,dy),limit=Math.min(cw,ch)*.72;if(d<=limit&&d<bestD){bestD=d;best=yy*C+xx}}return best}
 function adjacent(a,b){let ar=Math.floor(a/C),ac=a%C,br=Math.floor(b/C),bc=b%C;return Math.abs(ar-br)<=1&&Math.abs(ac-bc)<=1&&(ar!==br||ac!==bc)}
 function startDrag(e){if(state!=='PLAYING'||busy)return;let i=idxFromPoint(e.clientX,e.clientY);if(i<0||board[Math.floor(i/C)][i%C]===null){touchIdle();return}clearHint();e.currentTarget.setPointerCapture?.(e.pointerId);path=[i];snd('select');paint()}
 function drag(e){if(!path.length||busy||state!=='PLAYING')return;let i=idxFromPoint(e.clientX,e.clientY),last=path.at(-1);if(i<0||i===last)return;if(path.length>1&&i===path.at(-2)){path.pop();paint();return}if(path.includes(i)||!adjacent(last,i))return;let a=board[Math.floor(last/C)][last%C],b=board[Math.floor(i/C)][i%C];if(a!==b||b===null)return;path.push(i);snd('select',Math.min(1.3,1+path.length*.025));paint()}
 function cancelDrag(){path=[];paint();flushPendingRaise();touchIdle()}
 function finishDrag(){if(!path.length){flushPendingRaise();touchIdle();return}if(path.length<3){path=[];paint();flushPendingRaise();touchIdle();return}explode(path.slice())}
 function explode(ids){busy=true;path=[];moves++;bestLink=Math.max(bestLink,ids.length);/* v3.5.0: 5개 이상 연결은 전기 지지직 파일 사운드만, 4개 이하는 기존 소리 유지 */const zap=ids.length>=5;if(zap)file('zap');else{snd('boom',.92);sfx('pop')}ids.forEach((id,k)=>later(()=>{let e=root.querySelector(`.lb-orb[data-i="${id}"]`);e?.classList.add('boom');if(!zap)snd('boom',Math.min(1.35,1+k*.025));if(k===ids.length-1)later(()=>remove(ids),170)},k*55))}
 function remove(ids){ids.forEach(i=>{board[Math.floor(i/C)][i%C]=null});score+=ids.length*ids.length*10;persist();paint();later(gravity,70)}
 function gravity(){newCells.clear();for(let x=0;x<C;x++){let vals=[];for(let y=R-1;y>=0;y--)if(board[y][x]!==null)vals.push(board[y][x]);for(let y=R-1,k=0;y>=0;y--)board[y][x]=k<vals.length?vals[k++]:null}paint();snd('land');later(()=>{busy=false;paint();flushPendingRaise();touchIdle()},240)}
 function flushPendingRaise(){if(pendingRaise&&state==='PLAYING'&&!busy&&!path.length){pendingRaise=false;later(()=>raiseRow(),80)}}
 function ensurePlayableBoard(){if(hasPlayable(board))return;let y=R-1,color=rnd(),at=Math.floor(Math.random()*(C-2));board[y][at]=board[y][at+1]=board[y][at+2]=color}
 function shuffleBoard(){if(state!=='PLAYING'||busy||path.length)return;clearHint();let cells=[];for(let y=0;y<R;y++)for(let x=0;x<C;x++)if(board[y][x]!==null)cells.push([y,x]);if(cells.length<3)return;busy=true;let values=cells.map(([y,x])=>board[y][x]),ok=false;for(let tries=0;tries<120&&!ok;tries++){for(let i=values.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[values[i],values[j]]=[values[j],values[i]]}cells.forEach(([y,x],i)=>board[y][x]=values[i]);ok=hasPlayable(board)}
  if(!ok){let color=rnd(),chain=findOpenChain(cells);chain.forEach(([y,x])=>board[y][x]=color)}moves++;pressure=0;persist();snd('land',1.08);paint();later(()=>{busy=false;paint();flushPendingRaise();touchIdle()},220)}
 function findOpenChain(cells){let set=new Set(cells.map(([y,x])=>y*C+x));for(const [y,x] of cells){for(const [dy1,dx1] of [[0,1],[1,0],[1,1],[1,-1]]){let a=[y+dy1,x+dx1],b=[y+dy1*2,x+dx1*2];if(a[0]>=0&&a[0]<R&&a[1]>=0&&a[1]<C&&b[0]>=0&&b[0]<R&&b[1]>=0&&b[1]<C&&set.has(a[0]*C+a[1])&&set.has(b[0]*C+b[1]))return[[y,x],a,b]}}return cells.slice(0,3)}
 function end(){if(state==='GAME_OVER')return;state='GAME_OVER';clearSave();clearHint();busy=true;clearAll();S()?.bgmStop();let sec=(Date.now()-start)/1000;r.linkBlastScore=Math.max(r.linkBlastScore||0,score);r.linkBlastBestLink=Math.max(r.linkBlastBestLink||0,bestLink);r.linkBlastTime=Math.max(r.linkBlastTime||0,sec);save();/* v3.5.0: 게임 오버 파일 사운드 */file('gameover');paint()}
 function paint(){let g=root.querySelector('#lbGrid');if(!g)return;g.innerHTML=board.flatMap((row,y)=>row.map((v,x)=>{let i=y*C+x;return v===null?'<i></i>':`<i class="lb-orb ${path.includes(i)?'sel':''} ${newCells.has(i)?'new':''}" data-i="${i}" data-v="${v}"></i>`})).join('');root.querySelector('#lbScore').textContent='점수 '+score.toLocaleString();root.querySelector('#lbBest').textContent='최고 '+Number(r.linkBlastScore||0).toLocaleString();let sh=root.querySelector('#lbShuffle');if(sh){sh.textContent='🔀 섞기';sh.disabled=state!=='PLAYING'||busy||!!path.length}applyHintUI();let pb=root.querySelector('#lbPause');if(pb)pb.classList.toggle('brHidden',state!=='PLAYING');drawLines();let ov=root.querySelector('#lbOver');if(!ov)return;if(state==='GAME_OVER'){ov.innerHTML=`<div class="lb-overlay"><div>GAME OVER<small style="display:block;font-size:12px;margin:8px 0">점수 ${score.toLocaleString()} · 최대 연결 ${bestLink}<br>최고 ${Number(r.linkBlastScore||0).toLocaleString()}</small><button class="primary" id="lbNew">새 게임</button></div></div>`;root.querySelector('#lbNew')?.addEventListener('click',reset)}else if(state==='PAUSED'){ov.innerHTML=`<div class="lb-overlay"><div>일시정지<small style="display:block;font-size:12px;font-weight:500;margin:8px 0 2px">잠시 멈췄어요</small><button class="primary" id="lbResume">계속하기</button><button id="lbRestart">다시 시작</button><button id="lbExit">나가기</button></div></div>`;root.querySelector('#lbResume')?.addEventListener('click',resume);root.querySelector('#lbRestart')?.addEventListener('click',()=>{sfx('select');reset()});root.querySelector('#lbExit')?.addEventListener('click',exitGame)}else ov.innerHTML=''}
 function drawLines(){let svg=root.querySelector('#lbLines'),stage=root.querySelector('#lbStage');if(!svg||!stage)return;let q=stage.getBoundingClientRect();svg.setAttribute('viewBox',`0 0 ${q.width} ${q.height}`);let pts=path.map(i=>{let e=root.querySelector(`.lb-orb[data-i="${i}"]`),b=e?.getBoundingClientRect();return b?`${b.left-q.left+b.width/2},${b.top-q.top+b.height/2}`:null}).filter(Boolean);svg.innerHTML=pts.length>1?`<polyline points="${pts.join(' ')}" fill="none" stroke="rgba(255,255,255,.82)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`:''}
 const saved=GR()?.load('linkblast');
 if(saved&&validSaved(saved.state)){
  awaiting=true;applySaved(saved.state);draw();paint();
  GR().prompt(root,{summary:saved.summary||summary(),onContinue:()=>{awaiting=false;beginPlay()},onNew:()=>{awaiting=false;clearSave();reset()}});
 }else{if(saved)clearSave();reset()}
 unbindResume=GR()?.attach('linkblast',{canSave:isProgress,onHide:()=>pause(),snapshot})||null;
 return()=>{persist();clearHint();clearIdle();try{unbindResume&&unbindResume()}catch(_){}unbindResume=null;state='STOPPED';busy=true;document.removeEventListener('visibilitychange',onVis);clearAll();deferred=[];S()?.bgmStop();S()?.stopWavs()}
}});})();
