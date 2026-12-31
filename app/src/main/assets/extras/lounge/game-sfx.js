(()=>{'use strict';
const SFX_KEY='suni.breakroom.audio.sfx',BGM_KEY='suni.breakroom.audio.bgm';
let ctx=null;
function C(){try{return ctx||(ctx=new (window.AudioContext||window.webkitAudioContext)())}catch(_){return null}}
function readFlag(k,d){try{const v=localStorage.getItem(k);return v===null?d:v!=='0'}catch(_){return d}}
function writeFlag(k,v){try{localStorage.setItem(k,v?'1':'0')}catch(_){}}
let sfxOn=readFlag(SFX_KEY,true),bgmOn=readFlag(BGM_KEY,true);
function tone(f,d=.08,v=.18,type='sine',delay=0){let c=C();if(!c)return;try{if(c.state==='suspended')c.resume();let t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.001,v),t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+d+.02)}catch(_){}}
function noise(d=.12,v=.16){let c=C();if(!c)return;try{let n=Math.floor(c.sampleRate*d),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);let s=c.createBufferSource(),g=c.createGain();s.buffer=b;g.gain.value=v;s.connect(g);g.connect(c.destination);s.start()}catch(_){}}
const map={
 move:()=>tone(280,.045,.12,'square'),
 merge:()=>{tone(430,.06,.2,'triangle');tone(650,.08,.18,'triangle',.045)},
 bigmerge:()=>{tone(520,.07,.22,'triangle');tone(780,.09,.22,'triangle',.05);tone(1040,.11,.2,'triangle',.11)},
 mine:()=>{noise(.22,.28);tone(90,.24,.2,'sawtooth')},
 clear:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.12,.2,'triangle',i*.07)),
 stone:()=>{noise(.035,.13);tone(190,.045,.12,'triangle')},
 select:()=>tone(360,.04,.1,'sine'),
 hit:()=>{noise(.08,.16);tone(120,.09,.18,'square')},
 enemy:()=>tone(540,.035,.09,'square'),
 item:()=>[660,880,1100].forEach((f,i)=>tone(f,.09,.17,'triangle',i*.045)),
 line:()=>[520,700,920].forEach((f,i)=>tone(f,.08,.18,'triangle',i*.04)),
 combo:()=>[620,820,1040,1320].forEach((f,i)=>tone(f,.1,.2,'triangle',i*.035)),
 pop:()=>tone(480,.055,.15,'triangle'),
 open:()=>[520,660].forEach((f,i)=>tone(f,.05,.13,'sine',i*.03)),
 flag:()=>tone(740,.05,.14,'triangle'),
 place:()=>tone(620,.05,.13,'triangle'),
 erase:()=>tone(260,.05,.1,'sine'),
 hint:()=>[784,988,1175].forEach((f,i)=>tone(f,.09,.16,'sine',i*.05)),
 deny:()=>{tone(180,.09,.14,'square');tone(140,.11,.12,'square',.07)},
 win:()=>[523,659,784,1047,1319].forEach((f,i)=>tone(f,.14,.2,'triangle',i*.08)),
 lose:()=>[440,392,330,262].forEach((f,i)=>tone(f,.16,.16,'sawtooth',i*.11)),
 gameover:()=>[392,330,262,196].forEach((f,i)=>tone(f,.18,.17,'triangle',i*.13)),
 shoot:()=>tone(880,.03,.045,'square'),
 explode:()=>{noise(.14,.2);tone(160,.12,.15,'sawtooth')},
 pause:()=>{tone(440,.06,.12,'sine');tone(330,.08,.12,'sine',.06)},
 resume:()=>{tone(330,.06,.12,'sine');tone(440,.08,.12,'sine',.06)},
 capture:()=>{noise(.07,.18);tone(210,.09,.17,'triangle');tone(320,.07,.14,'triangle',.04)},
 check:()=>[880,1040].forEach((f,i)=>tone(f,.12,.16,'square',i*.09)),
 promotion:()=>[523,659,784,1047,1319].forEach((f,i)=>tone(f,.12,.18,'triangle',i*.06)),
 castle:()=>{tone(300,.05,.12,'triangle');tone(420,.07,.13,'triangle',.05)},
 tick:()=>tone(660,.04,.1,'sine')
};
function play(n){if(!sfxOn)return;try{(map[n]||map.move)()}catch(_){}}
/* v3.5.1: user-set volume balance — BGM 30%, SFX files 60% (synth SFX keep their own balance). */
const BGM_VOL=.30,SFX_VOL=.60;
const wavPool=new Set();
function wav(name,rate=1,vol=SFX_VOL){if(!sfxOn)return;try{let a=new Audio('/extras/lounge/sfx/'+name+'.wav');wavPool.add(a);a.volume=vol;a.playbackRate=rate;a.onended=()=>wavPool.delete(a);const p=a.play();if(p&&p.catch)p.catch(()=>wavPool.delete(a))}catch(_){}}
function stopWavs(){wavPool.forEach(a=>{try{a.pause();a.currentTime=0}catch(_){}});wavPool.clear()}
/* v3.5.0: user-supplied sound files bundled in app/src/main/assets/audio/games/.
   These replace the old synth sounds only for the events the user chose. */
const SFX_DIR='/audio/games/';
const FILE_SFX={pop:'sfx_pop.wav',powerup:'sfx_powerup.wav',zap:'sfx_zap.wav',victory:'sfx_victory.wav',success:'sfx_success.wav',gameover:'sfx_gameover.wav'};
function file(name,rate=1,vol=SFX_VOL){
 if(!sfxOn)return;
 const f=FILE_SFX[name];if(!f)return;
 try{let a=new Audio(SFX_DIR+f);wavPool.add(a);a.volume=vol;a.playbackRate=rate;a.onended=()=>wavPool.delete(a);const p=a.play();if(p&&p.catch)p.catch(()=>wavPool.delete(a))}catch(_){}
}
/* v3.5.0: 4 offline BGM tracks from app/src/main/assets/audio/games/.
   First play is a random track; when a track ends, the next one is picked at
   random from the other 3 (never the track that just ended).
   v3.6.2: Android WebView에서 노래 한 곡 끝나고 멈추던 문제 방어
   - 한 개의 <audio> 요소를 계속 재사용한다 (ended 안에서 new Audio()로 만든 새 요소는
     사용자 제스처 밖이라 autoplay 정책에 막혀 다음 곡이 조용히 멈춘다).
   - ended 외에 error · timeupdate 끝 도달(duration-0.35) 폴백으로도 다음 곡으로 넘어간다.
   - play() Promise 거부 시 bgmRunning=false + 콘솔 경고 + 지연 재시도/다음 제스처에 재개. */
const BGM_DIR='/audio/games/';
const BGM_TRACKS=['bgm_small_moments.mp3','bgm_pixel_playground_2.mp3','bgm_pixel_playground_1.mp3','bgm_pixel_break.mp3'];
const TRACK_IDS=BGM_TRACKS;
let bgmAudio=null,bgmTrack=null,bgmSession=null,bgmPaused=false,bgmLast=null,bgmRunning=false;
let bgmLoadedId=null,bgmRetryTimer=0,bgmRetries=0,bgmErrorStreak=0,bgmGestureArmed=false;
/* v4.0.1: 사용자 음악(음악 탭·백그라운드 재생 서비스)이 재생 중이면 게임 BGM만 양보한다.
   - 사용자 음악 재생 중: 게임에 들어가도 BGM을 시작하지 않고 bgmYielded=true 로 기억한다(효과음 SFX는 그대로).
   - 사용자 음악이 멈추면(정지·일시정지·끝) 같은 게임 세션 안에서 게임 BGM을 이어서 시작한다.
   - 사용자 음악이 시작되면 게임 BGM을 즉시 멈춰 둘이 겹치지 않게 한다. */
let bgmYielded=false,bgmMusicWatch=0;
function userMusicPlaying(){
 try{
  if(window.Android){
   if(typeof Android.isMusicPlaying==='function')return !!Android.isMusicPlaying();
   if(typeof Android.getMusicState==='function'){const st=JSON.parse(Android.getMusicState()||'{}');return !!(st&&st.playing)}
  }
 }catch(_){}
 try{if(typeof window.csMusicGetCurrentTrack==='function'){const t=window.csMusicGetCurrentTrack();if(t)return !!t.playing}}catch(_){}
 return false;
}
function yieldToMusic(){bgmYielded=true;silence()}
function startMusicWatch(){
 if(bgmMusicWatch)return;
 try{bgmMusicWatch=setInterval(()=>{if(bgmSession)syncUserMusic();else stopMusicWatch()},500)}catch(_){bgmMusicWatch=0}
}
function stopMusicWatch(){if(bgmMusicWatch){try{clearInterval(bgmMusicWatch)}catch(_){}bgmMusicWatch=0}}
/* 사용자 음악 재생 여부가 바뀔 때마다(500ms 감시 + 음악 스크립트의 즉시 알림) 호출된다. */
function syncUserMusic(playing){
 const musicOn=typeof playing==='boolean'?playing:userMusicPlaying();
 if(musicOn){
  if(bgmSession&&bgmTrack&&!bgmPaused&&!bgmYielded)yieldToMusic();
  return true;
 }
 if(bgmYielded){
  bgmYielded=false;
  if(bgmSession&&bgmTrack&&!bgmPaused&&bgmOn&&!document.hidden&&!bgmRunning)startAudio();
 }
 return false;
}
function bgmUrl(id){return BGM_DIR+id}
function bgmWarn(msg,err){try{console.warn('[StudioGameSfx] '+msg,err||'')}catch(_){}}
function ensureAudio(){
 if(bgmAudio)return bgmAudio;
 let a=null;
 try{a=new Audio()}catch(_){}
 if(!a){bgmRunning=false;return null}
 try{a.volume=BGM_VOL}catch(_){}
 try{a.loop=false}catch(_){}
 try{a.preload='auto'}catch(_){}
 a.onended=()=>{
  if(bgmAudio!==a||bgmPaused||!bgmSession||!bgmOn||document.hidden||bgmLoadedId!==bgmTrack)return;
  advanceTrack('ended');
 };
 a.ontimeupdate=()=>{
  if(bgmAudio!==a||bgmPaused||!bgmSession||!bgmOn||document.hidden||bgmLoadedId!==bgmTrack)return;
  const d=Number(a.duration);
  if(d>0&&isFinite(d)&&Number(a.currentTime)>0&&Number(a.currentTime)>=d-0.35)advanceTrack('timeupdate');
 };
 a.onerror=()=>{
  if(bgmAudio!==a||bgmPaused||!bgmSession||!bgmOn||document.hidden||bgmLoadedId!==bgmTrack)return;
  bgmErrorStreak++;
  bgmWarn('BGM 파일 오류 — 다음 곡으로 넘어갑니다 ('+bgmErrorStreak+')',a.src);
  if(bgmErrorStreak>=TRACK_IDS.length+1){bgmRunning=false;return}
  advanceTrack('error');
 };
 a.onplaying=()=>{if(bgmAudio===a){bgmRunning=true;bgmErrorStreak=0;bgmRetries=0}};
 bgmAudio=a;return a;
}
function clearRetryTimer(){if(bgmRetryTimer){clearTimeout(bgmRetryTimer);bgmRetryTimer=0}}
function unloadAudio(){
 clearRetryTimer();bgmLoadedId=null;
 const a=bgmAudio;if(!a)return;
 try{a.pause()}catch(_){}
 try{a.removeAttribute('src')}catch(_){}
 try{a.src=''}catch(_){}
 try{a.load()}catch(_){}
}
function releaseAudio(){
 unloadAudio();
 const a=bgmAudio;bgmAudio=null;
 if(a){try{a.onended=null}catch(_){}try{a.ontimeupdate=null}catch(_){}try{a.onerror=null}catch(_){}try{a.onplaying=null}catch(_){}}
}
function playAudio(){
 if(userMusicPlaying()){yieldToMusic();return}
 const a=bgmAudio;if(!a)return;
 try{
  const p=a.play();
  bgmRunning=true;
  if(p&&typeof p.then==='function'){
   p.then(()=>{if(bgmAudio===a)bgmRunning=true}).catch(err=>{
    if(bgmAudio!==a||!bgmSession||bgmPaused||!bgmOn||document.hidden)return;
    bgmRunning=false;
    bgmWarn('BGM play() 거부/실패 — 재시도합니다',err&&err.name||err);
    scheduleRetry();armGestureRetry();
   });
  }
 }catch(err){bgmRunning=false;bgmWarn('BGM play() 예외 — 재시도합니다',err);scheduleRetry();armGestureRetry()}
}
function scheduleRetry(){
 if(bgmRetryTimer)return;
 if(bgmRetries>=2){bgmRetries=0;return}
 bgmRetries++;
 bgmRetryTimer=setTimeout(()=>{
  bgmRetryTimer=0;
  if(bgmAudio&&bgmSession&&bgmTrack&&bgmOn&&!bgmPaused&&!bgmRunning&&!document.hidden)playAudio();
 },800);
}
function armGestureRetry(){
 if(bgmGestureArmed)return;bgmGestureArmed=true;
 const kick=()=>{
  ['pointerdown','touchstart','click'].forEach(n=>{try{document.removeEventListener(n,kick,true)}catch(_){}});
  bgmGestureArmed=false;
  if(bgmAudio&&bgmSession&&bgmTrack&&bgmOn&&!bgmPaused&&!bgmRunning&&!document.hidden)playAudio();
 };
 ['pointerdown','touchstart','click'].forEach(n=>{try{document.addEventListener(n,kick,true)}catch(_){}});
}
function pickTrack(){
 const rand=a=>a[Math.floor(Math.random()*a.length)];
 let id=rand(TRACK_IDS);
 if(TRACK_IDS.length>1&&id===bgmLast)id=rand(TRACK_IDS.filter(x=>x!==bgmLast));
 bgmLast=id;return id;
}
function advanceTrack(reason){
 if(!bgmSession||bgmPaused||!bgmOn||document.hidden)return;
 const next=pickTrack();
 bgmTrack=next;
 startAudio();
}
function audioHasTrack(a,id){try{return String(a.src||'').endsWith(bgmUrl(id))}catch(_){return false}}
function startAudio(){
 if(!bgmTrack||!bgmOn||document.hidden||bgmPaused)return;
 if(userMusicPlaying()){yieldToMusic();return}
 bgmYielded=false;
 const a=ensureAudio();if(!a){bgmRunning=false;return}
 if(bgmLoadedId!==bgmTrack||!audioHasTrack(a,bgmTrack)){
  bgmLoadedId=bgmTrack;
  try{a.src=bgmUrl(bgmTrack)}catch(_){}
  try{a.load()}catch(_){}
 }
 playAudio();
}
/* silence stops the sound but keeps the track & position for resume */
function silence(){bgmRunning=false;clearRetryTimer();if(bgmAudio){try{bgmAudio.pause()}catch(_){}}}
/* Entering a game: new random track from the 4-track pool.
   Calling bgmStart with the same session id while paused resumes the current track. */
function bgmStart(id){
 if(!id)return;
 if(bgmPaused&&bgmSession===id&&bgmTrack){resumeBgm();return}
 bgmSession=id;bgmPaused=false;bgmRetries=0;bgmErrorStreak=0;
 const t=pickTrack();bgmTrack=t;
 startMusicWatch();
 if(userMusicPlaying()){bgmYielded=true;silence();bgmRunning=false;return}
 bgmYielded=false;
 if(bgmOn&&!document.hidden)startAudio();else bgmRunning=false;
}
/* Pause keeps the session track & position; resume continues the same track. */
function pauseBgm(){if(!bgmTrack)return;bgmPaused=true;silence()}
function resumeBgm(){if(!bgmTrack)return;bgmPaused=false;if(userMusicPlaying()){yieldToMusic();return}bgmYielded=false;if(!bgmRunning)startAudio()}
function bgmStop(){bgmTrack=null;bgmSession=null;bgmPaused=false;bgmRunning=false;bgmYielded=false;stopMusicWatch();releaseAudio()}
function setSfxOn(v){sfxOn=!!v;writeFlag(SFX_KEY,sfxOn);if(!sfxOn)stopWavs()}
function setBgmOn(v){bgmOn=!!v;writeFlag(BGM_KEY,bgmOn);if(bgmOn){if(bgmTrack&&!bgmPaused&&!bgmRunning&&!document.hidden)startAudio()}else silence()}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)silence();
 else if(bgmTrack&&bgmOn&&!bgmRunning&&!bgmPaused)startAudio();
});
window.StudioGameSfx={
 play,wav,file,stopWavs,
 sfxOn:()=>sfxOn,bgmOn:()=>bgmOn,
 setSfxOn,setBgmOn,
 toggleSfx:()=>{setSfxOn(!sfxOn);return sfxOn},
 toggleBgm:()=>{setBgmOn(!bgmOn);return bgmOn},
 bgmStart,bgmStop,pauseBgm,resumeBgm,
 userMusicPlaying,noteUserMusicState:syncUserMusic,syncUserMusic,
 bgmSession:()=>bgmSession,
 bgmTrack:()=>bgmTrack,
 bgmPaused:()=>bgmPaused,
 bgmYielded:()=>bgmYielded,
 bgmIds:()=>TRACK_IDS.slice(),
 bgmVolume:()=>BGM_VOL,sfxVolume:()=>SFX_VOL,
 bgmPlaying:()=>!!bgmRunning,
 bgmAudioEl:()=>bgmAudio,
 unlock:()=>{const c=C();if(c&&c.state==='suspended')c.resume().catch(()=>{})}
};
})();
