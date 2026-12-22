
(function(){
  'use strict';
  if(window.csMusicAutoScroll) return;

  let scrollGeneration = 0;
  let scrollTimer = 0;

  function normMusicText(v){
    return String(v == null ? '' : v).trim().replace(/\.[a-z0-9]{2,5}$/i,'').replace(/\s+/g,' ').toLocaleLowerCase();
  }
  function musicSectionVisible(){
    const sec = document.getElementById('music');
    return !!(sec && !sec.classList.contains('hidden'));
  }
  function currentTrackInfo(){
    try{ if(typeof window.csMusicGetCurrentTrack === 'function') return window.csMusicGetCurrentTrack(); }catch(_){ }
    return null;
  }
  function rowTitle(row){ return row && row.querySelector('.musicTrackTitle') ? row.querySelector('.musicTrackTitle').textContent || '' : ''; }
  function rowArtist(row){ return row && row.querySelector('.musicTrackMeta') ? row.querySelector('.musicTrackMeta').textContent || '' : ''; }

  function findMusicRowForTrack(info, fallback){
    const rows = [...document.querySelectorAll('#musicList .musicTrack')];
    if(!rows.length) return null;
    const f = fallback || {};
    const uri = String(f.uri || (info && info.uri) || '');
    const nt = normMusicText(f.title || (info && info.title) || '');
    const na = normMusicText(f.artist || (info && info.artist) || '');
    if(uri){
      try{
        const tracks = (typeof window.getDeviceMusicSnapshot === 'function' ? window.getDeviceMusicSnapshot(false) : null) || [];
        const idx = tracks.findIndex(t => String(t && t.uri || '') === uri);
        if(idx >= 0 && rows[idx]) return rows[idx];
      }catch(_){ }
    }
    // 현재 목록에서 재생 중(또는 마지막으로 듣던) 곡 행
    const playing = rows.find(r => r.classList.contains('playing'));
    if(playing) return playing;
    if(info && Number.isInteger(info.index) && info.index >= 0 && rows[info.index]) return rows[info.index];
    if(nt){
      let idx = rows.findIndex(r => normMusicText(rowTitle(r)) === nt && (!na || normMusicText(rowArtist(r)) === na));
      if(idx < 0) idx = rows.findIndex(r => normMusicText(rowTitle(r)) === nt);
      if(idx >= 0) return rows[idx];
    }
    // 마지막 보완: 현재 재생 카드 제목과 같은 행
    const nowTitle = normMusicText(document.getElementById('musicNowTitle') ? document.getElementById('musicNowTitle').textContent : '');
    if(nowTitle && nowTitle !== normMusicText('재생 중인 곡 없음')){
      const idx = rows.findIndex(r => normMusicText(rowTitle(r)) === nowTitle);
      if(idx >= 0) return rows[idx];
    }
    return null;
  }

  function scrollRowToCenter(row, smooth){
    if(!row) return false;
    const opts = { block:'center', behavior: smooth === false ? 'auto' : 'smooth' };
    try{
      if(typeof row.scrollIntoView === 'function') row.scrollIntoView(opts);
      else return false;
    }catch(_){
      try{ row.scrollIntoView(); }catch(__){ return false; }
    }
    // 순간 하이라이트용 outline 클래스를 추가하지 않습니다. (재생 중 표시는 .playing 테두리 하나로만 처리)
    return true;
  }

  /* 음악 화면을 열 때 현재 재생 중이거나 마지막으로 듣던(일시정지 포함) 곡으로 자동 스크롤한다.
   * scrollIntoView({block:'center'})는 목록 컨테이너 기준으로 위쪽 곡은 상단, 아래쪽 곡은 하단에 자연스럽게 붙는다. */
  window.csMusicScrollToCurrent = function(options){
    const opts = options || {};
    const generation = ++scrollGeneration;
    const maxTries = Math.max(1, Number(opts.tries) || 14);
    let info = currentTrackInfo();
    const fallback = { uri: String(opts.uri || ''), title: String(opts.title || ''), artist: String(opts.artist || '') };
    if(!info && !fallback.uri && !fallback.title){
      // 네이티브 서비스에 기억된 마지막 곡(일시정지 포함)을 확인한다.
      try{
        if(typeof Android !== 'undefined' && Android && typeof Android.getMusicState === 'function'){
          const st = JSON.parse(Android.getMusicState() || '{}');
          if(st){
            fallback.uri = String(st.uri || ''); fallback.title = String(st.title || ''); fallback.artist = String(st.artist || '');
          }
        }
      }catch(_){ }
    }
    const hasTarget = !!(info || fallback.uri || fallback.title);
    if(!hasTarget) return false;
    const run = function(attempt){
      if(generation !== scrollGeneration) return;
      if(!musicSectionVisible()){
        if(attempt < maxTries) scrollTimer = setTimeout(() => run(attempt + 1), 140);
        return;
      }
      if(!info) info = currentTrackInfo();
      const row = findMusicRowForTrack(info, fallback);
      if(row){ scrollRowToCenter(row, opts.smooth); return; }
      if(attempt === 1 && opts.refreshOnRetry !== false){
        try{
          if(typeof window.refreshMusicLibrary === 'function') window.refreshMusicLibrary(true);
          else goMusicPage();
        }catch(_){ }
      }
      if(attempt < maxTries) scrollTimer = setTimeout(() => run(attempt + 1), 160);
    };
    if(opts.immediate) run(0);
    else scrollTimer = setTimeout(() => run(0), Math.max(0, Number(opts.delay) || 60));
    return true;
  };

  function goMusicPage(){
    try{ if(typeof window.studioSwitchPage === 'function'){ window.studioSwitchPage('music'); return; } }catch(_){ }
    try{
      const btn = document.querySelector('#studioBottomNav [data-studio-nav="music"]');
      if(btn){ btn.click(); return; }
    }catch(_){ }
    try{ if(typeof window.switchTo === 'function') window.switchTo('music'); }catch(_){ }
  }

  function scheduleAutoScrollOnEntry(){
    if(!musicSectionVisible()) return;
    window.csMusicScrollToCurrent({ delay: 80, tries: 16 });
  }

  /* 페이지 전환(switchTo)으로 음악 화면에 들어올 때 자동 스크롤.
   * 메인 스크립트의 switchTo는 클로저 안에 있고 window.studioSwitchPage로 공개된다. */
  ['switchTo','studioSwitchPage'].forEach(function(name){
    const base = window[name];
    if(typeof base !== 'function' || base.__csMusicAutoScrollPatched) return;
    const wrapped = function(page){
      const result = base.apply(this, arguments);
      if(page === 'music') scheduleAutoScrollOnEntry();
      return result;
    };
    wrapped.__csMusicAutoScrollPatched = true;
    try{ window[name] = wrapped; }catch(_){ }
  });

  /* 하단 음악 버튼을 누를 때(이미 음악 화면이어도) 현재 곡으로 이동 */
  document.addEventListener('click', function(e){
    const btn = e.target && e.target.closest ? e.target.closest('#studioBottomNav [data-studio-nav="music"]') : null;
    if(!btn) return;
    setTimeout(function(){ if(musicSectionVisible()) scheduleAutoScrollOnEntry(); }, 0);
  }, true);

  /* 다른 경로로 #music 이 보이게 된 경우도 보완 */
  (function observeMusicVisibility(){
    const sec = document.getElementById('music');
    if(!sec || typeof MutationObserver !== 'function') return;
    let wasVisible = musicSectionVisible();
    new MutationObserver(() => {
      const now = musicSectionVisible();
      if(now && !wasVisible) scheduleAutoScrollOnEntry();
      wasVisible = now;
    }).observe(sec, { attributes: true, attributeFilter: ['class'] });
  })();

  /* 폰 상단 음악 알림 탭 → MainActivity가 open_music_player / music_uri·title·artist 를 전달하며 호출 */
  window.openMusicPlayerFromNotification = function(uriOrInfo, title, artist){
    let info = { uri:'', title:'', artist:'' };
    if(uriOrInfo && typeof uriOrInfo === 'object'){
      info = {
        uri: String(uriOrInfo.uri || uriOrInfo.music_uri || ''),
        title: String(uriOrInfo.title || uriOrInfo.music_title || ''),
        artist: String(uriOrInfo.artist || uriOrInfo.music_artist || '')
      };
    }else{
      info = { uri: String(uriOrInfo || ''), title: String(title || ''), artist: String(artist || '') };
    }
    // 모달이 열려 있어도 알림 탭 즉시 음악 화면이 보이도록 닫는다.
    try{
      const modal = document.getElementById('modal');
      if(modal && !modal.classList.contains('hidden') && typeof window.closeModal === 'function') window.closeModal();
    }catch(_){ }
    try{ if(typeof window.syncNativeMusicState === 'function') window.syncNativeMusicState(); }catch(_){ }
    goMusicPage();
    try{ document.querySelector('#studioBottomNav [data-studio-nav="music"]') && document.querySelector('#studioBottomNav [data-studio-nav="music"]').classList.add('active'); }catch(_){ }
    // 네이티브 서비스의 현재 곡이 우선이며, 없으면 인텐트로 받은 곡 정보를 사용한다.
    // 화면 전환 직후 MutationObserver가 예약하는 자동 스크롤보다 이 알림 진입 스크롤이 최신이 되도록 한 틱 뒤에 시작한다.
    setTimeout(function(){
      window.csMusicScrollToCurrent({ uri: info.uri, title: info.title, artist: info.artist, delay: 120, tries: 18, refreshOnRetry: true });
    }, 0);
    return true;
  };

  window.csMusicAutoScroll = {
    scrollToCurrent: window.csMusicScrollToCurrent,
    findMusicRowForTrack,
    goMusicPage,
    openMusicPlayerFromNotification: window.openMusicPlayerFromNotification
  };
})();
