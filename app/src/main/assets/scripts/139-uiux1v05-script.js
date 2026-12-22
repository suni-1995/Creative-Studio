
(function(){
'use strict';
/* Keep linked documents closed on entry, including categories that already contain checked documents. */
const baseLinkedPicker=window.linkedPicker;
if(typeof baseLinkedPicker==='function'){
  window.linkedPicker=function(){
    let html=baseLinkedPicker.apply(this,arguments);
    html=String(html).replace(/<details class="linkedCategory"\s+open>/g,'<details class="linkedCategory">').replace(/<details class="linkedSubgroup"\s+open>/g,'<details class="linkedSubgroup">');
    const inner=html.replace(/^<div class="linkedBox">/,'').replace(/<\/div>$/,'');
    return `<details class="linkedBox uiux1v05LinkedBox"><summary><span><b>문서 링크</b><span class="meta" style="margin-left:8px">탭하여 열기</span></span></summary><div class="uiux1v05LinkedBody">${inner}</div></details>`;
  };
}

/* Explicit navigation destinations inside a project. Home remains the real dashboard; Projects always means project Overview. */
const nav=document.getElementById('studioBottomNav');
if(nav){
  nav.addEventListener('click',function(e){
    const b=e.target.closest('[data-studio-nav]');
    if(!b)return;
    if(b.dataset.studioNav==='home') setTimeout(()=>{try{window.switchTo?.('home')}catch(_){}},0);
  });
}

function escAttr(v){return String(v??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}
window.uiux1v05GoToMusic=function(sourceUri,title,artist){
  const targetUri=String(sourceUri||''),targetTitle=String(title||''),targetArtist=String(artist||'');
  const musicBtn=document.querySelector('#studioBottomNav [data-studio-nav="music"]');
  if(musicBtn)musicBtn.click();else try{window.switchTo?.('music')}catch(_){}
  try{window.refreshMusicLibrary?.(false)}catch(_){}
  const seek=function(tries){
    const tracks=typeof window.getDeviceMusicSnapshot==='function'?window.getDeviceMusicSnapshot(true):[];
    let idx=-1;
    if(targetUri)idx=tracks.findIndex(t=>String(t.uri||'')===targetUri);
    if(idx<0&&targetTitle)idx=tracks.findIndex(t=>String(t.title||'').trim()===targetTitle.trim()&&(!targetArtist||String(t.artist||'').trim()===targetArtist.trim()));
    if(idx<0&&targetTitle)idx=tracks.findIndex(t=>String(t.title||'').trim()===targetTitle.trim());
    const rows=document.querySelectorAll('#musicList .musicTrack');
    if(idx>=0&&rows[idx]){rows[idx].scrollIntoView({block:'center',behavior:'smooth'});rows[idx].classList.add('uiuxMusicJumpFlash');setTimeout(()=>rows[idx]?.classList.remove('uiuxMusicJumpFlash'),1200);return}
    if(tries>0)setTimeout(()=>seek(tries-1),220);
  };
  setTimeout(()=>seek(6),180);
};

/* Detail music rows (Home dashboard / character / setting details) become navigation targets, not autoplay triggers. */
if(typeof window.detailMusicExp3==='function'){
  window.detailMusicExp3=async function(tracks=[]){let rows='';for(const m of tracks){if(m?.internalMusicId){const st=projectMusicNativeStatus(m),fallback=!st.original&&st.internal;rows+=`<div class="projectMusicDetailRow" data-uiux-music-jump="1" data-source-uri="${escAttr(m.sourceUri||'')}" data-music-title="${escAttr(projectMusicDisplayName(m))}" data-music-artist="${escAttr(m.artist||'')}"><div><b>♪ ${esc(projectMusicDisplayName(m))}</b><div class="meta">${esc(formatProjectMusicMeta(m)||'음악')}</div>${fallback?'<div class="projectMusicFallbackNote">기기 원본이 없어 앱 보관본을 사용 중입니다.</div>':''}</div><div class="right"><button type="button" onclick='event.stopPropagation();Android.playProjectMusic(${JSON.stringify(JSON.stringify(m))})'>▶ 재생</button>${fallback?`<button type="button" onclick='event.stopPropagation();Android.exportProjectMusic(${JSON.stringify(m.internalMusicId)},${JSON.stringify(m.name||projectMusicDisplayName(m))},${JSON.stringify(m.mime||'audio/*')})'>기기에 저장</button>`:''}</div></div>`}else{const d=m?.id?await getFile(m.id):'';rows+=`<div class="musicRow"><div><b>${esc(m?.name||'기존 음악')}</b>${d?`<audio controls preload="metadata" src="${d}"></audio>`:'<div class="meta">파일을 불러올 수 없습니다.</div>'}</div></div>`}}return rows};
}
document.addEventListener('click',function(e){
  const detail=e.target.closest('.projectMusicDetailRow[data-uiux-music-jump]');
  if(detail&&!e.target.closest('button,a,audio,input')){uiux1v05GoToMusic(detail.dataset.sourceUri,detail.dataset.musicTitle,detail.dataset.musicArtist);return}
  const info=e.target.closest('.projectMusicLinkRow[data-internal-music-id] .projectMusicInfo');
  if(info){const row=info.closest('.projectMusicLinkRow'),id=row?.dataset.internalMusicId;let m=[...(window._editingMusic||[]),...(window._editingSettingMusic||[])].find(x=>String(x?.internalMusicId||'')===String(id||''));if(m)uiux1v05GoToMusic(m.sourceUri,projectMusicDisplayName(m),m.artist||'')}
});
})();
