
(function(){
'use strict';
function ea(v){return String(v??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}
function norm(v){return String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase()}
window.uiux1v14GoToMusic=function(sourceUri,title,artist){
  const uri=String(sourceUri||''),nt=norm(title),na=norm(artist);
  try{window.switchTo?.('music')}catch(_){}
  try{window.refreshMusicLibrary?.(false)}catch(_){}
  let attempt=0;
  const locate=()=>{
    attempt++;
    let tracks=[];try{tracks=window.getDeviceMusicSnapshot?.(attempt===1)||[]}catch(_){}
    let idx=-1;
    if(uri)idx=tracks.findIndex(t=>String(t?.uri||'')===uri);
    if(idx<0&&nt&&na)idx=tracks.findIndex(t=>norm(t?.title)===nt&&norm(t?.artist)===na);
    if(idx<0&&nt)idx=tracks.findIndex(t=>norm(t?.title)===nt);
    const rows=[...document.querySelectorAll('#musicList .musicTrack')];
    if(idx>=0&&rows[idx]){const row=rows[idx];row.scrollIntoView({block:'center',behavior:attempt>2?'auto':'smooth'});row.classList.add('uiux1v14MusicJumpFlash');setTimeout(()=>row.classList.remove('uiux1v14MusicJumpFlash'),1600);return}
    if(attempt<14)setTimeout(locate,180);
  };
  setTimeout(locate,120);
};
window.uiux1v05GoToMusic=window.uiux1v14GoToMusic;
if(typeof window.detailMusicExp3==='function'){
 window.detailMusicExp3=async function(tracks=[]){let rows='';for(const m of tracks){if(m?.internalMusicId){const st=projectMusicNativeStatus(m),fallback=!st.original&&st.internal;const meta=JSON.stringify(JSON.stringify(m));rows+=`<div class="projectMusicDetailRow" data-uiux-music-jump="1" data-source-uri="${ea(m.sourceUri||'')}" data-music-title="${ea(projectMusicDisplayName(m))}" data-music-artist="${ea(m.artist||'')}"><div class="uiux1v14MusicText"><b>♪ ${esc(projectMusicDisplayName(m))}</b><div class="meta">${esc(formatProjectMusicMeta(m)||'음악')}</div>${fallback?'<div class="projectMusicFallbackNote">기기 원본이 없어 앱 보관본을 사용 중입니다.</div>':''}</div><div class="uiux1v14MusicControls"><button type="button" onclick='event.stopPropagation();Android.playProjectMusic(${meta})'>▶ 재생</button></div></div>`}else{const d=m?.id?await getFile(m.id):'';rows+=`<div class="musicRow"><div><b>${esc(m?.name||'기존 음악')}</b>${d?`<audio controls preload="metadata" src="${d}"></audio>`:'<div class="meta">파일을 불러올 수 없습니다.</div>'}</div></div>`}}return rows};
}
document.addEventListener('click',function(e){
 const row=e.target.closest('.projectMusicDetailRow[data-uiux-music-jump]');
 if(row&&!e.target.closest('button,a,audio,input')){e.preventDefault();e.stopImmediatePropagation();window.uiux1v14GoToMusic(row.dataset.sourceUri,row.dataset.musicTitle,row.dataset.musicArtist);return}
 const mini=e.target.closest('#studioHome .studioMiniPlayer');
 if(mini&&!e.target.closest('button')){e.preventDefault();e.stopImmediatePropagation();const title=document.getElementById('studioMiniTitle')?.textContent||'';const artist=document.getElementById('studioMiniArtist')?.textContent||'';if(title&&title!=='재생 중인 곡 없음')window.uiux1v14GoToMusic('',title,artist)}
},true);
})();
