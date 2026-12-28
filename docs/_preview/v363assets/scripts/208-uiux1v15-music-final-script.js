
(function(){
'use strict';
const n=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase();
const ae=v=>String(v??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
function openMusicPage(){
  try{ if(typeof switchTo==='function') switchTo('music'); else window.switchTo?.('music'); }catch(_){
    try{document.querySelector('#studioBottomNav [data-studio-nav="music"]')?.click()}catch(__){}
  }
  try{window.refreshMusicLibrary?.(false)}catch(_){}
}
function findMusicRow(sourceUri,title,artist){
  const uri=String(sourceUri||''), nt=n(title), na=n(artist);
  const rows=[...document.querySelectorAll('#musicList .musicTrack')];
  if(!rows.length)return null;
  if(uri){
    try{
      const tracks=window.getDeviceMusicSnapshot?.(false)||[];
      const idx=tracks.findIndex(t=>String(t?.uri||'')===uri);
      if(idx>=0&&rows[idx])return rows[idx];
    }catch(_){}
  }
  let row=rows.find(r=>n(r.querySelector('.musicTrackTitle')?.textContent)===nt && (!na||n(r.querySelector('.musicTrackMeta')?.textContent)===na));
  if(!row&&nt)row=rows.find(r=>n(r.querySelector('.musicTrackTitle')?.textContent)===nt);
  if(!row&&nt){
    const noExt=nt.replace(/\.(mp3|m4a|aac|ogg|wav|flac)$/i,'');
    row=rows.find(r=>n(r.querySelector('.musicTrackTitle')?.textContent).replace(/\.(mp3|m4a|aac|ogg|wav|flac)$/i,'')===noExt);
  }
  return row||null;
}
window.uiux1v15GoToMusic=function(sourceUri,title,artist){
  openMusicPage();
  let tries=0;
  const seek=()=>{
    tries++;
    const row=findMusicRow(sourceUri,title,artist);
    if(row){
      row.scrollIntoView({block:'center',behavior:tries>3?'auto':'smooth'});
      row.classList.add('uiux1v15Target');
      setTimeout(()=>row.classList.remove('uiux1v15Target'),1800);
      return;
    }
    if(tries===2)try{window.refreshMusicLibrary?.(true)}catch(_){}
    if(tries<20)setTimeout(seek,180);
  };
  setTimeout(seek,100);
};
window.uiux1v14GoToMusic=window.uiux1v15GoToMusic;
window.uiux1v05GoToMusic=window.uiux1v15GoToMusic;

/* Replace the actual global detail renderer, not only a window alias. */
try{
  detailMusicExp3=async function(tracks=[]){
    let rows='';
    for(const m of tracks){
      if(m?.internalMusicId){
        const st=projectMusicNativeStatus(m),fallback=!st.original&&st.internal;
        const payload=JSON.stringify(JSON.stringify(m));
        const uri=ae(m.sourceUri||''), title=ae(projectMusicDisplayName(m)), artist=ae(m.artist||'');
        rows+=`<div class="projectMusicDetailRow" data-uiux-music-jump="1" data-source-uri="${uri}" data-music-title="${title}" data-music-artist="${artist}" onclick="if(!event.target.closest('button'))uiux1v15GoToMusic(this.dataset.sourceUri,this.dataset.musicTitle,this.dataset.musicArtist)"><div class="uiux1v15SongText"><b>♪ ${esc(projectMusicDisplayName(m))}</b><div class="meta">${esc(formatProjectMusicMeta(m)||'음악')}</div>${fallback?'<div class="projectMusicFallbackNote">기기 원본이 없어 앱 보관본을 사용 중입니다.</div>':''}</div><div class="uiux1v15SongControls"><button type="button" aria-label="재생" onclick='event.stopPropagation();Android.playProjectMusic(${payload})'>▶</button><button type="button" aria-label="일시정지" onclick="event.stopPropagation();try{Android.pauseMusic()}catch(_){}">■</button>${st.internal?`<button class="projectMusicSaveDevice" type="button" onclick='event.stopPropagation();Android.exportProjectMusic(${JSON.stringify(m.internalMusicId)},${JSON.stringify(m.name||projectMusicDisplayName(m))},${JSON.stringify(m.mime||"audio/*")})'>기기에 저장</button>`:''}</div></div>`;
      }else{
        const d=m?.id?await getFile(m.id):'';
        rows+=`<div class="musicRow"><div><b>${esc(m?.name||'기존 음악')}</b>${d?`<audio controls preload="metadata" src="${d}"></audio>`:'<div class="meta">파일을 불러올 수 없습니다.</div>'}</div></div>`;
      }
    }
    return rows;
  };
  window.detailMusicExp3=detailMusicExp3;
}catch(_){}

/* Home player: bind directly after every render so routing does not depend on delegated selector order. */
function bindHomeMusic(){
  const mini=document.querySelector('#studioHome .studioMiniPlayer');
  if(!mini||mini.dataset.uiux15Bound==='1')return;
  mini.dataset.uiux15Bound='1';
  mini.addEventListener('click',function(e){
    if(e.target.closest('button'))return;
    const title=document.getElementById('studioMiniTitle')?.textContent||'';
    const artist=document.getElementById('studioMiniArtist')?.textContent||'';
    if(title&&title!=='재생 중인 곡 없음'){e.preventDefault();e.stopPropagation();uiux1v15GoToMusic('',title,artist)}
  },true);
}
new MutationObserver(bindHomeMusic).observe(document.getElementById('studioHome')||document.body,{childList:true,subtree:true});
bindHomeMusic();
})();
