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
const wavPool=new Set();
function wav(name,rate=1,vol=.36){if(!sfxOn)return;try{let a=new Audio('/extras/lounge/sfx/'+name+'.wav');wavPool.add(a);a.volume=vol;a.playbackRate=rate;a.onended=()=>wavPool.delete(a);const p=a.play();if(p&&p.catch)p.catch(()=>wavPool.delete(a))}catch(_){}}
function stopWavs(){wavPool.forEach(a=>{try{a.pause();a.currentTime=0}catch(_){}});wavPool.clear()}
/* Offline loop synth BGM tracks — 4 moods, every game entry picks one at random.
   (MIDI note numbers, 0 = rest; melody/bass are 32-step loops of eighth notes) */
const TRACKS={
 bloom:{bpm:98,wave:'triangle',melVol:.052,bassWave:'sine',bassVol:.048,
  melody:[72,0,76,79,76,0,72,0,74,0,77,81,79,0,76,0,72,0,76,79,84,0,79,76,74,0,71,74,72,0,0,0],
  bass:[48,0,0,0,48,0,0,0,50,0,0,0,50,0,0,0,48,0,0,0,45,0,0,0,41,0,0,0,43,0,43,0]},
 cloud:{bpm:80,wave:'triangle',melVol:.05,bassWave:'sine',bassVol:.046,
  melody:[69,0,72,76,74,0,72,0,69,0,67,64,65,0,69,0,72,0,74,76,79,0,76,74,72,0,69,67,69,0,0,0],
  bass:[45,0,0,0,45,0,0,0,41,0,0,0,41,0,0,0,48,0,0,0,48,0,0,0,43,0,0,0,45,0,0,0]},
 spark:{bpm:126,wave:'triangle',melVol:.05,bassWave:'triangle',bassVol:.05,
  hat:[1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0],hatVol:.01,
  melody:[72,76,79,76,72,0,79,0,74,77,81,77,74,0,79,0,72,76,79,84,79,76,72,0,69,72,76,72,67,71,74,0],
  bass:[48,0,48,0,48,0,48,0,50,0,50,0,50,0,50,0,48,0,48,0,45,0,45,0,41,0,41,0,43,0,43,0]},
 dusk:{bpm:90,wave:'triangle',melVol:.052,bassWave:'sine',bassVol:.048,
  melody:[67,0,72,0,76,0,72,0,69,0,74,0,77,0,74,0,67,0,72,0,79,0,76,0,74,0,71,0,67,0,0,0],
  bass:[43,0,43,0,48,0,48,0,45,0,45,0,50,0,50,0,43,0,43,0,40,0,40,0,43,0,43,0,43,0,43,0]}
};
const TRACK_IDS=Object.keys(TRACKS);
let bgmTrack=null,bgmTimer=0,bgmNext=0,bgmStep=0,bgmGain=null,bgmSession=null,bgmPaused=false,bgmLast=null;
const bgmNodes=new Set();
function bgmNote(c,midi,t,dur,wave,vol,dest){try{const o=c.createOscillator(),g=c.createGain();o.type=wave||'triangle';o.frequency.setValueAtTime(440*Math.pow(2,(midi-69)/12),t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.001,vol),t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(dest);o.start(t);o.stop(t+dur+.04);bgmNodes.add(o);o.onended=()=>bgmNodes.delete(o)}catch(_){}}
function bgmHat(c,t,vol,dest){try{const n=Math.max(1,Math.floor(c.sampleRate*.025)),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);const s=c.createBufferSource(),g=c.createGain();s.buffer=b;g.gain.value=vol;s.connect(g);g.connect(dest);s.start(t);bgmNodes.add(s);s.onended=()=>bgmNodes.delete(s)}catch(_){}}
function pump(){
 const c=ctx;if(!c||!bgmTimer||!bgmTrack)return;
 const tr=TRACKS[bgmTrack];if(!tr){silence();return}
 try{if(c.state==='suspended')c.resume()}catch(_){}
 const stepDur=30/tr.bpm;let guard=0;
 while(bgmNext<c.currentTime+.4&&guard++<24){
  const i=bgmStep,t=bgmNext,m=tr.melody[i%tr.melody.length];
  if(m)bgmNote(c,m,t,stepDur*(tr.melLen||1.7),tr.wave,tr.melVol,bgmGain);
  const b=tr.bass[i%tr.bass.length];
  if(b)bgmNote(c,b,t,stepDur*1.85,tr.bassWave||'sine',tr.bassVol,bgmGain);
  if(tr.hat&&tr.hat[i%tr.hat.length])bgmHat(c,t,tr.hatVol||.012,bgmGain);
  bgmStep++;bgmNext+=stepDur;
 }
}
function startTimer(){
 if(bgmTimer||!bgmTrack||!bgmOn||document.hidden||bgmPaused)return;
 const c=C();if(!c)return;
 try{if(c.state==='suspended')c.resume()}catch(_){}
 try{bgmGain=c.createGain();bgmGain.gain.value=.9;bgmGain.connect(c.destination)}catch(_){return}
 bgmNext=c.currentTime+.06;bgmTimer=setInterval(pump,110);pump();
}
function silence(){
 if(bgmTimer){clearInterval(bgmTimer);bgmTimer=0}
 bgmNodes.forEach(n=>{try{n.stop()}catch(_){}try{n.disconnect()}catch(_){}});bgmNodes.clear();
 if(bgmGain){const g=bgmGain;bgmGain=null;try{g.disconnect()}catch(_){}}
}
function pickTrack(){
 const rand=a=>a[Math.floor(Math.random()*a.length)];
 let id=rand(TRACK_IDS);
 if(TRACK_IDS.length>1&&id===bgmLast)id=rand(TRACK_IDS.filter(x=>x!==bgmLast));
 bgmLast=id;return id;
}
/* Entering a game: new random track from the 4-track pool.
   Calling bgmStart with the same session id while paused resumes the current track. */
function bgmStart(id){
 if(!id)return;
 if(bgmPaused&&bgmSession===id&&bgmTrack){resumeBgm();return}
 silence();bgmStep=0;bgmSession=id;bgmPaused=false;bgmTrack=pickTrack();startTimer();
}
/* Pause keeps the session track & step; resume continues the same track. */
function pauseBgm(){if(!bgmTrack)return;bgmPaused=true;silence()}
function resumeBgm(){if(!bgmTrack)return;bgmPaused=false;if(!bgmTimer)startTimer()}
function bgmStop(){bgmTrack=null;bgmSession=null;bgmPaused=false;bgmStep=0;silence()}
function setSfxOn(v){sfxOn=!!v;writeFlag(SFX_KEY,sfxOn);if(!sfxOn)stopWavs()}
function setBgmOn(v){bgmOn=!!v;writeFlag(BGM_KEY,bgmOn);if(bgmOn){if(bgmTrack&&!bgmTimer&&!bgmPaused)startTimer()}else silence()}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)silence();
 else if(bgmTrack&&bgmOn&&!bgmTimer&&!bgmPaused)startTimer();
});
window.StudioGameSfx={
 play,wav,stopWavs,
 sfxOn:()=>sfxOn,bgmOn:()=>bgmOn,
 setSfxOn,setBgmOn,
 toggleSfx:()=>{setSfxOn(!sfxOn);return sfxOn},
 toggleBgm:()=>{setBgmOn(!bgmOn);return bgmOn},
 bgmStart,bgmStop,pauseBgm,resumeBgm,
 bgmSession:()=>bgmSession,
 bgmTrack:()=>bgmTrack,
 bgmPaused:()=>bgmPaused,
 bgmIds:()=>TRACK_IDS.slice(),
 bgmPlaying:()=>!!bgmTimer,
 unlock:()=>{const c=C();if(c&&c.state==='suspended')c.resume().catch(()=>{})}
};
})();
