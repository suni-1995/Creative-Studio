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
   random from the other 3 (never the track that just ended). */
const BGM_DIR='/audio/games/';
const BGM_TRACKS=['bgm_small_moments.mp3','bgm_pixel_playground_2.mp3','bgm_pixel_playground_1.mp3','bgm_pixel_break.mp3'];
const TRACK_IDS=BGM_TRACKS;
let bgmAudio=null,bgmTrack=null,bgmSession=null,bgmPaused=false,bgmLast=null,bgmRunning=false;
function bgmUrl(id){return BGM_DIR+id}
function releaseAudio(){
 const a=bgmAudio;bgmAudio=null;
 if(a){try{a.onended=null}catch(_){}try{a.pause()}catch(_){}try{a.src=''}catch(_){}}
}
function playAudio(){
 const a=bgmAudio;if(!a)return;
 try{const p=a.play();if(p&&p.catch)p.catch(()=>{})}catch(_){}
 bgmRunning=true;
}
function pickTrack(){
 const rand=a=>a[Math.floor(Math.random()*a.length)];
 let id=rand(TRACK_IDS);
 if(TRACK_IDS.length>1&&id===bgmLast)id=rand(TRACK_IDS.filter(x=>x!==bgmLast));
 bgmLast=id;return id;
}
function openTrack(id){
 releaseAudio();
 bgmTrack=id;
 let a=null;
 try{a=new Audio(bgmUrl(id))}catch(_){}
 if(!a){bgmRunning=false;return}
 bgmAudio=a;
 try{a.volume=BGM_VOL}catch(_){}
 try{a.loop=false}catch(_){}
 try{a.preload='auto'}catch(_){}
 a.onended=()=>{
  if(bgmAudio!==a||bgmPaused||!bgmSession)return;
  /* track finished: play a different random track next */
  openTrack(pickTrack());
 };
 if(bgmOn&&!document.hidden&&!bgmPaused)playAudio();else bgmRunning=false;
}
function startAudio(){
 if(!bgmTrack||!bgmOn||document.hidden||bgmPaused)return;
 if(!bgmAudio){openTrack(bgmTrack);return}
 playAudio();
}
/* silence stops the sound but keeps the track & position for resume */
function silence(){bgmRunning=false;if(bgmAudio){try{bgmAudio.pause()}catch(_){}}}
/* Entering a game: new random track from the 4-track pool.
   Calling bgmStart with the same session id while paused resumes the current track. */
function bgmStart(id){
 if(!id)return;
 if(bgmPaused&&bgmSession===id&&bgmTrack){resumeBgm();return}
 releaseAudio();bgmSession=id;bgmPaused=false;
 const t=pickTrack();bgmTrack=t;
 if(bgmOn&&!document.hidden)openTrack(t);
}
/* Pause keeps the session track & position; resume continues the same track. */
function pauseBgm(){if(!bgmTrack)return;bgmPaused=true;silence()}
function resumeBgm(){if(!bgmTrack)return;bgmPaused=false;if(!bgmRunning)startAudio()}
function bgmStop(){bgmTrack=null;bgmSession=null;bgmPaused=false;bgmRunning=false;releaseAudio()}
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
 bgmSession:()=>bgmSession,
 bgmTrack:()=>bgmTrack,
 bgmPaused:()=>bgmPaused,
 bgmIds:()=>TRACK_IDS.slice(),
 bgmVolume:()=>BGM_VOL,sfxVolume:()=>SFX_VOL,
 bgmPlaying:()=>!!bgmRunning,
 bgmAudioEl:()=>bgmAudio,
 unlock:()=>{const c=C();if(c&&c.state==='suspended')c.resume().catch(()=>{})}
};
})();
