
window.filterStudioMusic=function(query){
 const q=String(query||'').trim().toLocaleLowerCase();
 document.querySelectorAll('#musicList .musicTrack').forEach(row=>{
   const title=row.querySelector('.musicTrackTitle')?.textContent||'';
   const artist=row.querySelector('.musicTrackMeta')?.textContent||'';
   row.style.display=(!q||(title+' '+artist).toLocaleLowerCase().includes(q))?'':'none';
 });
};
new MutationObserver(()=>{const input=document.getElementById('musicSearch');if(input?.value)window.filterStudioMusic(input.value)}).observe(document.getElementById('musicList'),{childList:true});
