
(()=>{
  'use strict';
  let musicTracks=[];
  let musicCurrentIndex=-1;
  let musicLoaded=false;
  let musicPlaying=false;
  let musicShuffle=false;
  let musicRepeat='off'; // off | all | one
  let musicSeeking=false;
  let musicRestoredUri='';
  let musicRestoredPosition=0;
  let musicExternalTrack=null; // 캐릭터송/설정 음악 등 공용 서비스에서 재생 중인 비-라이브러리 곡
  let musicSort=localStorage.getItem('studio_music_sort')||'titleAsc';
  let hiddenMusicUris=new Set();
  try{hiddenMusicUris=new Set(JSON.parse(localStorage.getItem('studio_hidden_music_uris')||'[]'))}catch(_){hiddenMusicUris=new Set()}
  const selectedMusicUris=new Set();
  let musicSelectionBusy=false;
  let musicSelectionAnchorUri='';
  let musicLongPressTimer=null;
  let musicLongPressHandled=false;
  let musicLongPressPoint=null;
  window.isMusicHidden=t=>hiddenMusicUris.has(String(t?.uri||''));
  const musicSortCollator=new Intl.Collator('ko',{numeric:true,sensitivity:'base'});
  function sortedMusic(rows){
    return rows.filter(t=>!hiddenMusicUris.has(String(t.uri||''))).sort((a,b)=>{
      let result=0;
      if(musicSort==='titleAsc'||musicSort==='titleDesc')result=musicSortCollator.compare(a.title||'',b.title||'')*(musicSort==='titleDesc'?-1:1);
      else if(musicSort==='artistAsc')result=musicSortCollator.compare(a.artist||'',b.artist||'');
      else if(musicSort==='durationAsc'||musicSort==='durationDesc')result=((Number(a.duration)||0)-(Number(b.duration)||0))*(musicSort==='durationDesc'?-1:1);
      else if(musicSort==='dateAsc'||musicSort==='dateDesc')result=((Number(a.dateAdded)||0)-(Number(b.dateAdded)||0))*(musicSort==='dateDesc'?-1:1);
      return result||musicSortCollator.compare(a.title||'',b.title||'');
    });
  }
  function updateMusicPlaylist(){
    try{if(typeof Android.setMusicLibraryPlaylist==='function')Android.setMusicLibraryPlaylist(JSON.stringify(musicTracks))}catch(_){ }
  }
  function assignMusicTracks(rows){
    const oldUri=currentTrack()?.uri||musicRestoredUri||'';
    musicTracks=sortedMusic(Array.isArray(rows)?rows:[]);
    selectedMusicUris.forEach(uri=>{if(!musicTracks.some(t=>t.uri===uri))selectedMusicUris.delete(uri)});
    musicCurrentIndex=oldUri?musicTracks.findIndex(t=>t.uri===oldUri):-1;
    updateMusicPlaylist();
  }
  window.changeMusicSort=function(sort){
    musicSort=['titleAsc','titleDesc','artistAsc','durationAsc','durationDesc','dateAsc','dateDesc'].includes(sort)?sort:'titleAsc';
    localStorage.setItem('studio_music_sort',musicSort);
    const uri=currentTrack()?.uri||'';
    musicTracks=sortedMusic(musicTracks);
    musicCurrentIndex=uri?musicTracks.findIndex(t=>t.uri===uri):-1;
    updateMusicPlaylist();renderMusicList();
  };
  function syncMusicSelectionAnchor(){
    if(!selectedMusicUris.size){musicSelectionAnchorUri='';return;}
    if(musicSelectionAnchorUri&&selectedMusicUris.has(musicSelectionAnchorUri)&&musicTracks.some(t=>String(t.uri||'')===musicSelectionAnchorUri))return;
    const fallback=musicTracks.find(t=>selectedMusicUris.has(String(t.uri||'')));
    musicSelectionAnchorUri=fallback?String(fallback.uri||''):'';
  }
  function getMusicEventPoint(event){
    const touch=event?.touches?.[0]||event?.changedTouches?.[0];
    return touch?{x:Number(touch.clientX)||0,y:Number(touch.clientY)||0}:{x:Number(event?.clientX)||0,y:Number(event?.clientY)||0};
  }
  function clearMusicLongPress(resetHandled=false){
    if(musicLongPressTimer){clearTimeout(musicLongPressTimer);musicLongPressTimer=null;}
    musicLongPressPoint=null;
    if(resetHandled)musicLongPressHandled=false;
  }
  window.toggleMusicSelection=function(i,anchor=false){
    if(musicSelectionBusy)return;
    const uri=String(musicTracks[Number(i)]?.uri||'');if(!uri)return;
    if(selectedMusicUris.has(uri))selectedMusicUris.delete(uri);else selectedMusicUris.add(uri);
    if(anchor&&selectedMusicUris.has(uri))musicSelectionAnchorUri=uri;
    syncMusicSelectionAnchor();
    renderMusicList();
  };
  window.musicTrackPressStart=function(event,i){
    if(musicSelectionBusy)return;
    clearMusicLongPress(true);
    musicLongPressPoint=getMusicEventPoint(event);
    musicLongPressTimer=setTimeout(()=>{
      musicLongPressTimer=null;
      musicLongPressHandled=true;
      window.toggleMusicSelection(i,true);
    },420);
  };
  window.musicTrackPressMove=function(event){
    if(!musicLongPressTimer||!musicLongPressPoint)return;
    const p=getMusicEventPoint(event);
    if(Math.abs(p.x-musicLongPressPoint.x)>12||Math.abs(p.y-musicLongPressPoint.y)>12)clearMusicLongPress();
  };
  window.musicTrackPressEnd=function(){
    if(musicLongPressTimer)clearMusicLongPress();
    setTimeout(()=>{musicLongPressHandled=false;},0);
  };
  window.musicTrackPressCancel=function(){clearMusicLongPress(true)};
  window.musicTrackClick=function(i,event){
    if(musicLongPressHandled){
      if(event){event.preventDefault();event.stopPropagation();}
      musicLongPressHandled=false;
      return false;
    }
    if(selectedMusicUris.size){
      if(event){event.preventDefault();event.stopPropagation();}
      window.toggleMusicSelection(i,false);
      return false;
    }
    return false;
  };
  window.selectAllMusic=function(){musicTracks.forEach(t=>selectedMusicUris.add(String(t.uri||'')));syncMusicSelectionAnchor();renderMusicList()};
  window.clearMusicSelection=function(){selectedMusicUris.clear();musicSelectionAnchorUri='';renderMusicList()};
  // Selection ends on a tap outside tracks and the selection actions.
  // Only one delegated listener is registered; no new observer or polling.
  document.addEventListener('click',event=>{
    if(!selectedMusicUris.size||musicSelectionBusy)return;
    const target=event.target;
    if(!(target instanceof Element))return;
    if(target.closest('#music .musicTrack, #musicSelectionDock, #musicDeleteConfirmDialog'))return;
    window.clearMusicSelection();
  });

  function persistHiddenMusic(){localStorage.setItem('studio_hidden_music_uris',JSON.stringify([...hiddenMusicUris]))}
  window.deleteSelectedMusicFromApp=function(){
    if(!selectedMusicUris.size)return;
    const n=selectedMusicUris.size;
    if(!confirm(`${n}곡을 이 앱 음악 목록에서만 숨길까요?\n휴대폰 원본 파일은 삭제되지 않습니다.`))return;
    selectedMusicUris.forEach(uri=>hiddenMusicUris.add(uri));selectedMusicUris.clear();musicSelectionAnchorUri='';persistHiddenMusic();
    assignMusicTracks(musicTracks);renderMusicPlayer();
  };
  function closeMusicDeleteConfirm(){document.getElementById('musicDeleteConfirmDialog')?.remove()}
  function openMusicDeleteConfirm(count,onConfirm){
    closeMusicDeleteConfirm();
    const layer=document.createElement('div');
    layer.id='musicDeleteConfirmDialog';
    layer.className='musicDeleteConfirmLayer';
    layer.innerHTML=`<div class="musicDeleteConfirmCard" role="dialog" aria-modal="true" aria-labelledby="musicDeleteConfirmTitle"><h3 id="musicDeleteConfirmTitle">삭제 확인</h3><div class="musicDeleteConfirmMessage">폰 안에의 음악 파일을 삭제합니다. 진행할까요?</div><div class="musicDeleteConfirmMeta">선택한 ${count}곡이 휴대폰에서도 삭제되며, 다른 음악 앱에서도 사라질 수 있습니다. 프로젝트에 이미 별도 보관된 복사본은 삭제하지 않습니다.</div><div class="musicDeleteConfirmActions"><button type="button">취소</button><button type="button" class="danger">삭제</button></div></div>`;
    document.body.appendChild(layer);
    const [cancelBtn,deleteBtn]=layer.querySelectorAll('.musicDeleteConfirmActions button');
    cancelBtn.onclick=()=>closeMusicDeleteConfirm();
    deleteBtn.onclick=()=>{closeMusicDeleteConfirm();onConfirm?.()};
    layer.addEventListener('click',e=>{if(e.target===layer)closeMusicDeleteConfirm()});
  }
  window.showHiddenMusic=function(){
    if(!hiddenMusicUris.size)return alert('앱에서 숨긴 음악이 없습니다.');
    if(!confirm(`앱에서 숨긴 ${hiddenMusicUris.size}곡을 모두 다시 표시할까요?`))return;
    hiddenMusicUris.clear();persistHiddenMusic();refreshMusicLibrary(true);
  };
  window.deleteSelectedMusicFromPhone=function(){
    if(musicSelectionBusy||!selectedMusicUris.size)return;
    if(!window.Android||typeof Android.deleteDeviceMusic!=='function')return alert('이 APK는 휴대폰 파일 삭제를 지원하지 않습니다.');
    const selected=musicTracks.filter(t=>selectedMusicUris.has(t.uri));
    if(selected.length>100)return alert('휴대폰 파일 삭제는 한 번에 최대 100곡까지 선택해 주세요.');
    openMusicDeleteConfirm(selected.length,()=>{
      musicSelectionBusy=true;renderMusicList();
      try{Android.deleteDeviceMusic(JSON.stringify(selected.map(t=>t.uri)))}catch(_){musicSelectionBusy=false;renderMusicList();alert('휴대폰 파일 삭제를 시작하지 못했습니다.')}
    });
  };
  window.onDeviceMusicDeleted=function(ok,message){
    musicSelectionBusy=false;
    if(ok){selectedMusicUris.clear();musicSelectionAnchorUri='';refreshMusicLibrary(true)}else renderMusicList();
    if(message)alert(message);
  };


  function nativeMusicAvailable(){return !!(window.Android&&typeof Android.getMusicLibrary==='function')}
const MUSIC_ICON_PLAY='<svg class="musicIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8.5 5.5 18.5 12l-10 6.5z"/></svg>',MUSIC_ICON_PAUSE='<svg class="musicIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9.2 5.5v13M14.8 5.5v13"/></svg>',MUSIC_ICON_STOP='<svg class="musicIco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="7" y="7" width="10" height="10" rx="1.8"/></svg>';
  function fmtMusicTime(ms){
    ms=Math.max(0,Number(ms)||0);const s=Math.floor(ms/1000),m=Math.floor(s/60),r=s%60;
    return `${m}:${String(r).padStart(2,'0')}`;
  }
  function currentTrack(){return musicExternalTrack||(musicCurrentIndex>=0?musicTracks[musicCurrentIndex]:null)}
  function hasMusicPermission(){
    try{return nativeMusicAvailable()&&Android.hasMusicPermission()}catch(_){return false}
  }
  function renderMusicPermission(){
    const box=document.getElementById('musicPermissionBox');if(!box)return;
    if(!nativeMusicAvailable()){
      box.classList.remove('hidden');box.innerHTML='<b>기기 음악을 불러올 수 없습니다.</b><div class="meta" style="margin-top:6px">Android 앱에서 실행해 주세요.</div>';return;
    }
    if(hasMusicPermission()){box.classList.add('hidden');box.innerHTML='';return;}
    box.classList.remove('hidden');
    box.innerHTML='<b>음악 접근 권한이 필요합니다.</b><div class="meta" style="margin-top:6px">기기에 있는 음악 목록을 읽고 재생하는 데만 사용하며, 음악 파일을 앱 내부로 복사하지 않습니다.</div><div class="right"><button class="primary" type="button" onclick="requestMusicPermission()">음악 접근 허용</button></div>';
  }
  window.requestMusicPermission=function(){try{Android.requestMusicPermission()}catch(_){alert('음악 접근 권한을 요청할 수 없습니다.')}};
  window.onMusicPermissionResult=function(granted){renderMusicPermission();if(granted){refreshMusicLibrary(true);requestMusicNotificationPermissionIfNeeded()}};
  function requestMusicNotificationPermissionIfNeeded(){
    try{
      if(!nativeMusicAvailable()||typeof Android.hasMusicNotificationPermission!=='function'||typeof Android.requestMusicNotificationPermission!=='function')return;
      if(!Android.hasMusicNotificationPermission())Android.requestMusicNotificationPermission();
    }catch(_){ }
  }
  window.onMusicNotificationPermissionResult=function(){ };

  window.refreshMusicLibrary=function(force=false){
    renderMusicPermission();
    const list=document.getElementById('musicList');
    if(!nativeMusicAvailable()||!hasMusicPermission()){
      if(list)list.innerHTML='<div class="empty">음악 접근 권한을 허용하면 기기의 음악 목록이 표시됩니다.</div>';
      document.getElementById('musicCount')&&(document.getElementById('musicCount').textContent='0곡');
      return;
    }
    requestMusicNotificationPermissionIfNeeded();
    if(musicLoaded&&!force){renderMusicList();return;}
    try{
      const oldUri=currentTrack()?.uri||musicRestoredUri||'';
      const raw=Android.getMusicLibrary();
      assignMusicTracks(JSON.parse(raw||'[]'));
      musicLoaded=true;
      renderMusicList();renderMusicPlayer();
      syncNativeMusicState();
    }catch(_){
      musicTracks=[];musicLoaded=false;
      if(list)list.innerHTML='<div class="empty">음악 목록을 불러오지 못했습니다.</div>';
    }
  };

  // EXP3: 캐릭터송/설정 음악 선택창은 공용 음악 탭과 동일한 목록을 공유한다.
  window.getDeviceMusicSnapshot=function(force=false){
    if((force||!musicLoaded)&&nativeMusicAvailable()&&hasMusicPermission()){
      try{
        const raw=Android.getMusicLibrary();
        const rows=JSON.parse(raw||'[]');
        if(Array.isArray(rows)){assignMusicTracks(rows);musicLoaded=true;}
      }catch(_){ }
    }
    return Array.isArray(musicTracks)?musicTracks.filter(t=>!hiddenMusicUris.has(String(t.uri||''))).slice():[];
  };

  function renderMusicSelectionPanel(){
    if(!selectedMusicUris.size)return '';
    const disabled=musicSelectionBusy?' disabled':'';
    return `<div class="musicSelectionPanel" role="region" aria-label="곡 선택"><div class="musicSelectionPanelHead"><div class="musicSelectionPanelTitle">곡 선택</div><div class="musicSelectionPanelCount">${selectedMusicUris.size}곡 선택</div></div><div class="musicSelectionDivider"></div><div class="musicSelectionActions"><button type="button" onclick="selectAllMusic()"${disabled}>전체 선택</button><button type="button" onclick="clearMusicSelection()"${disabled}>선택 해제</button><button type="button" onclick="deleteSelectedMusicFromApp()"${disabled}>숨기기</button><button class="danger" type="button" onclick="deleteSelectedMusicFromPhone()"${disabled}>삭제</button></div></div>`;
  }
  function renderMusicList(){
    const host=document.getElementById('musicList'),count=document.getElementById('musicCount'),dock=document.getElementById('musicSelectionDock');if(!host)return;
    const sortControl=document.getElementById('musicSort');if(sortControl&&sortControl.value!==musicSort)sortControl.value=musicSort;
    if(count)count.textContent=`${musicTracks.length}곡`;
    if(dock)dock.innerHTML='';
    document.querySelector('#music .musicPage')?.classList.remove('musicSelectionOpen');
    syncMusicSelectionAnchor();
    if(!musicTracks.length){host.innerHTML='<div class="empty">표시할 음악이 없습니다. 숨긴 음악이 있다면 「숨긴 음악 관리」에서 복원할 수 있습니다.</div>';return;}
    const selectionMode=selectedMusicUris.size>0;
    const panelHtml=renderMusicSelectionPanel();
    const rows=[];
    musicTracks.forEach((t,i)=>{
      const uri=String(t.uri||'');
      const selected=selectedMusicUris.has(uri);
      const keyAction=selectionMode?`toggleMusicSelection(${i},false)`:`playMusicAt(${i})`;
      rows.push(`<div class="musicTrack ${i===musicCurrentIndex?'playing':''} ${selected?'musicSelected':''} ${selectionMode?'musicSelectionActive':''}" onclick="return musicTrackClick(${i},event)" onpointerdown="musicTrackPressStart(event,${i})" onpointermove="musicTrackPressMove(event)" onpointerup="musicTrackPressEnd()" onpointercancel="musicTrackPressCancel()" onpointerleave="musicTrackPressCancel()" role="${selectionMode?'checkbox':'button'}" tabindex="0" aria-checked="${selectionMode?String(selected):'false'}" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${keyAction}}"><span class="musicSelectionMark" aria-hidden="true">${selected?'✓':''}</span><div class="musicTrackInfo"><div class="musicTrackTitle ${selected||(i===musicCurrentIndex&&musicPlaying&&!musicExternalTrack)?'musicTitleActive':''}" title="${esc(t.title||'제목 없음')}">${selected||(i===musicCurrentIndex&&musicPlaying&&!musicExternalTrack)?`<span class="musicTrackTitleInner">${esc(t.title||'제목 없음')}</span>`:esc(t.title||'제목 없음')}</div><div class="musicTrackMeta">${esc(t.artist||'아티스트 정보 없음')}</div></div><div class="musicTrackTail"><div class="musicTrackDuration">${fmtMusicTime(t.duration)}</div><button type="button" class="musicRowPlay" aria-label="${esc(t.title||'음악')} 재생" onclick="event.stopPropagation();playMusicAt(${i})">${MUSIC_ICON_PLAY}</button><button type="button" class="musicRowStop" aria-label="${esc(t.title||'음악')} 정지" ${(i===musicCurrentIndex&&!musicExternalTrack&&musicPlaying)?'':'disabled'} onclick="event.stopPropagation();stopMusicAt(${i})">${MUSIC_ICON_STOP}</button></div></div>`);
    });
    host.innerHTML=rows.join('');
    if(dock&&selectionMode&&panelHtml){
      dock.innerHTML=panelHtml;const page=document.querySelector('#music .musicPage');page?.classList.add('musicSelectionOpen');
      /* v4.8.2: 목록 페이드/여백이 곡 선택 독 바로 위에서 끝나도록 독 실제 높이를 CSS 로 넘긴다(측정 0이면 기본값 사용). */
      try{ if(page){ const dh=Math.round(dock.getBoundingClientRect().height||0); if(dh>0) page.style.setProperty('--musicSelDockH',dh+'px'); else page.style.removeProperty('--musicSelDockH'); } }catch(_){}
    }
    // Measure only active titles. No periodic DOM rebuild while playback advances.
    host.querySelectorAll('.musicTrackTitle.musicTitleActive').forEach(title=>{
      const inner=title.querySelector('.musicTrackTitleInner');
      if(!inner)return;
      const overflow=Math.ceil(inner.scrollWidth-title.clientWidth);
      if(overflow>2){
        title.style.setProperty('--musicTitleTravel',overflow+'px');
        title.style.setProperty('--musicTitleDuration',Math.min(22,Math.max(7,overflow/24+5))+'s');
        title.classList.add('isTraveling');
      }
    });
  }
  function renderMusicPlayer(){
    const t=currentTrack();
    const title=document.getElementById('musicNowTitle'),artist=document.getElementById('musicNowArtist'),total=document.getElementById('musicTotalTime'),play=document.getElementById('musicPlayBtn');
    if(title)title.textContent=t?.title||'재생 중인 곡 없음';
    if(artist)artist.textContent=t?.artist||'';
    if(total)total.textContent=fmtMusicTime(t?.duration||0);
    const cur=document.getElementById('musicCurrentTime');
    if(cur&&!musicPlaying&&musicRestoredPosition>0)cur.textContent=fmtMusicTime(musicRestoredPosition);
    if(play){play.innerHTML=musicPlaying?MUSIC_ICON_PAUSE:MUSIC_ICON_PLAY;play.setAttribute('aria-label',musicPlaying?'일시정지':'재생')}
    const sh=document.getElementById('musicShuffleBtn');if(sh){sh.textContent=musicShuffle?'셔플 켜짐':'셔플 꺼짐';sh.classList.toggle('primary',musicShuffle)}
    const rp=document.getElementById('musicRepeatBtn');if(rp){rp.textContent=musicRepeat==='all'?'전체 반복':musicRepeat==='one'?'한 곡 반복':'반복 꺼짐';rp.classList.toggle('primary',musicRepeat!=='off')}
    renderMusicList();
  }

  /* v4.0.1: 사용자 음악 재생 상태가 바뀌면 휴게실 게임 BGM이 즉시 양보/복귀하도록 알린다. */
  function notifyGameAudioMusicState(){try{if(window.StudioGameSfx&&typeof window.StudioGameSfx.noteUserMusicState==='function')window.StudioGameSfx.noteUserMusicState(!!musicPlaying)}catch(_){ }}
  window.playMusicAt=function(index){
    index=Number(index);if(index<0||index>=musicTracks.length)return;
    musicExternalTrack=null;musicCurrentIndex=index;musicRestoredUri=musicTracks[index].uri||'';musicRestoredPosition=0;musicPlaying=true;renderMusicPlayer();notifyGameAudioMusicState();
    try{Android.playMusic(musicTracks[index].uri)}catch(_){musicPlaying=false;renderMusicPlayer();alert('이 음악을 재생하지 못했습니다.')}
  };
  window.stopMusicAt=function(index){
    index=Number(index);
    if(musicExternalTrack||index!==musicCurrentIndex||!musicPlaying)return;
    try{
      if(typeof Android.stopMusic==='function')Android.stopMusic();
      else{Android.pauseMusic();if(typeof Android.seekMusic==='function')Android.seekMusic(0)}
      musicPlaying=false;musicRestoredPosition=0;musicRestoredUri='';
      notifyGameAudioMusicState();
      const seek=document.getElementById('musicSeek');if(seek)seek.value='0';
      const cur=document.getElementById('musicCurrentTime');if(cur)cur.textContent='0:00';
      renderMusicPlayer();
    }catch(_){alert('음악을 정지하지 못했습니다.')}
  };
  window.toggleMusicPlayback=function(){
    const t=currentTrack();
    if(!t){if(musicTracks.length)playMusicAt(0);return;}
    try{
      if(musicPlaying){Android.pauseMusic();musicPlaying=false;}
      else{
        const running=typeof Android.isMusicServiceRunning==='function'&&Android.isMusicServiceRunning();
        if(running||t.uri===musicRestoredUri)Android.resumeMusic();
        else Android.playMusic(t.uri);
        musicPlaying=true;
      }
      renderMusicPlayer();
      notifyGameAudioMusicState();
    }catch(_){ }
  };
  window.playNextMusic=function(){
    if(!musicTracks.length)return;
    try{
      if(typeof Android.nextMusic==='function'){Android.nextMusic();musicPlaying=true;notifyGameAudioMusicState();}
      else if(musicCurrentIndex+1<musicTracks.length)playMusicAt(musicCurrentIndex+1);
    }catch(_){ }
  };
  window.playPreviousMusic=function(){
    if(!musicTracks.length)return;
    try{
      if(typeof Android.previousMusic==='function'){Android.previousMusic();musicPlaying=true;notifyGameAudioMusicState();}
      else playMusicAt(musicCurrentIndex>0?musicCurrentIndex-1:musicTracks.length-1);
    }catch(_){ }
  };
  function syncNativeMusicMode(){try{if(nativeMusicAvailable()&&typeof Android.setMusicMode==='function')Android.setMusicMode(!!musicShuffle,musicRepeat)}catch(_){ }}
  function syncNativeMusicAppearance(){
    try{
      if(!nativeMusicAvailable()||typeof Android.setMusicAppearance!=='function')return;
      const projectColor=currentProjectId?(projectById(currentProjectId)?.color||''):'', cssColor=getComputedStyle(document.documentElement).getPropertyValue('--theme').trim()||'#5d5870';
      Android.setMusicAppearance(projectColor||cssColor,document.documentElement.dataset.mode==='dark');
    }catch(_){ }
  }
  window.syncNativeMusicAppearance=syncNativeMusicAppearance;
  window.toggleMusicShuffle=function(){musicShuffle=!musicShuffle;syncNativeMusicMode();renderMusicPlayer()};
  window.cycleMusicRepeat=function(){musicRepeat=musicRepeat==='off'?'all':musicRepeat==='all'?'one':'off';syncNativeMusicMode();renderMusicPlayer()};
  window.onNativeMusicState=function(playing){musicPlaying=!!playing;renderMusicPlayer();notifyGameAudioMusicState()};
  /* Background service owns completion/next-track behavior. Kept for compatibility with older APK callbacks. */
  window.onNativeMusicEnded=function(){playNextMusic(true)};
  window.onNativeMusicError=function(){musicPlaying=false;renderMusicPlayer();alert('음악 파일을 재생하지 못했습니다.')};

  window.previewMusicSeek=function(value){
    musicSeeking=true;const t=currentTrack();if(!t){musicSeeking=false;return;}
    const nativeState=readNativeMusicState();
    const duration=Math.max(0,Number(nativeState?.duration)||Number(t.duration)||0);
    const ms=(Number(value)||0)/1000*duration;
    const el=document.getElementById('musicCurrentTime');if(el)el.textContent=fmtMusicTime(ms);
  };
  window.commitMusicSeek=function(value){
    const t=currentTrack();if(!t){musicSeeking=false;return;}
    const nativeState=readNativeMusicState();
    const duration=Math.max(0,Number(nativeState?.duration)||Number(t.duration)||0);
    const ms=Math.round((Number(value)||0)/1000*duration);
    musicRestoredPosition=ms;
    const cur=document.getElementById('musicCurrentTime');if(cur)cur.textContent=fmtMusicTime(ms);
    try{Android.seekMusic(ms)}catch(_){ }
    musicSeeking=false;
  };
  function readNativeMusicState(){
    try{
      if(!nativeMusicAvailable()||typeof Android.getMusicState!=='function')return null;
      return JSON.parse(Android.getMusicState()||'{}');
    }catch(_){return null}
  }
  function applyNativeMusicState(st){
    if(!st)return;
    const uri=String(st.uri||'');
    musicRestoredUri=uri||musicRestoredUri;
    musicRestoredPosition=Math.max(0,Number(st.position)||0);
    musicShuffle=!!st.shuffle;
    musicRepeat=['all','one'].includes(st.repeat)?st.repeat:'off';
    musicPlaying=!!st.playing;
    if(uri){
      const i=musicTracks.length?musicTracks.findIndex(x=>x.uri===uri):-1;
      if(i>=0){musicCurrentIndex=i;musicExternalTrack=null;}
      else if(st.title||st.duration){musicCurrentIndex=-1;musicExternalTrack={uri,title:st.title||'프로젝트 음악',artist:st.artist||'',duration:Number(st.duration)||0};}
    }
    notifyGameAudioMusicState();
  }
  window.syncNativeMusicState=function(){
    if(!nativeMusicAvailable())return;
    try{
      const st=readNativeMusicState();
      if(st)applyNativeMusicState(st);
      else{
        const uri=typeof Android.getMusicCurrentUri==='function'?String(Android.getMusicCurrentUri()||''):'';
        if(uri&&musicTracks.length){const i=musicTracks.findIndex(x=>x.uri===uri);if(i>=0)musicCurrentIndex=i}
        musicPlaying=!!Android.isMusicPlaying();
      }
      renderMusicPlayer();
      syncNativeMusicAppearance();
    }catch(_){ }
  };
  setInterval(()=>{
    if(!nativeMusicAvailable())return;
    try{
      const beforeUri=currentTrack()?.uri||'';
      const beforeIndex=musicCurrentIndex;
      const beforePlaying=musicPlaying;
      const st=readNativeMusicState();
      if(st)applyNativeMusicState(st);
      const afterUri=currentTrack()?.uri||'';
      const trackChanged=beforeIndex!==musicCurrentIndex||beforeUri!==afterUri;
      if(trackChanged||beforePlaying!==musicPlaying)renderMusicPlayer();
      const t=currentTrack();if(!t||musicSeeking)return;
      const pos=Math.max(0,Number(st?.position ?? Android.getMusicPosition())||0),dur=Math.max(1,Number(st?.duration ?? Android.getMusicDuration())||Number(t.duration)||1);
      musicRestoredPosition=pos;
      const seek=document.getElementById('musicSeek'),cur=document.getElementById('musicCurrentTime'),tot=document.getElementById('musicTotalTime');
      if(seek)seek.value=String(Math.min(1000,Math.round(pos/dur*1000)));if(cur)cur.textContent=fmtMusicTime(pos);if(tot)tot.textContent=fmtMusicTime(dur);
      const b=document.getElementById('musicPlayBtn');if(b){b.innerHTML=musicPlaying?MUSIC_ICON_PAUSE:MUSIC_ICON_PLAY;b.setAttribute('aria-label',musicPlaying?'일시정지':'재생')}
      // 500ms 상태 갱신에서는 전체 목록 DOM을 다시 그리지 않는다. 선택 상태와 스크롤을 보존한다.
    }catch(_){ }
  },500);

  window.openBackupTrashPane=function(which){
    const exp=document.getElementById('export'),trash=document.getElementById('trash'),eb=document.getElementById('backupTrashExportBtn'),tb=document.getElementById('backupTrashTrashBtn');
    document.getElementById('backupTrash')?.classList.toggle('studioGlobalDataPane',!currentProjectId);
    const showTrash=which==='trash';exp?.classList.toggle('hidden',showTrash);trash?.classList.toggle('hidden',!showTrash);eb?.classList.toggle('active',!showTrash);tb?.classList.toggle('active',showTrash);
    if(showTrash){try{renderTrash()}catch(_){ }}else{try{renderExportProjects();renderLastBackup();if(typeof updateTopExportBackupMode==='function')updateTopExportBackupMode()}catch(_){ }}
    if(typeof updateSnsTrashLabels==='function'){try{updateSnsTrashLabels()}catch(_){ }}
    syncNativeMusicAppearance();
  };

  applyNativeMusicState(readNativeMusicState());
  renderMusicPermission();renderMusicPlayer();syncNativeMusicAppearance();syncNativeMusicMode();
  /* 외부(음악 창 자동 스크롤·알림 진입)에서 현재/마지막 듣던 곡을 확인할 수 있게 공개한다. */
  window.csMusicGetCurrentTrack=function(){
    const t=currentTrack();
    if(!t)return null;
    return {uri:String(t.uri||''),title:String(t.title||''),artist:String(t.artist||''),duration:Number(t.duration)||0,external:!!musicExternalTrack,index:musicExternalTrack?-1:musicCurrentIndex,playing:!!musicPlaying};
  };
})();
