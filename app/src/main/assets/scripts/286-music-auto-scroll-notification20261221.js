
/* ===== v3.8.2 (286 확장): 음악 '듣던 곳으로 자동 이동' 세션 1회 + 5분 쿨타임 =====
   - 사용자 요청: "음악, 듣던 곳으로 이동하는거 앱이 켜져있을때 1회, 만약 음악쪽으로 이동이 없을때 5분에 한번 이동시킬 수 있어?
     스와이프 할때마다 이동하니까 정신 없어서"
   - 자동 이동(진입 시 스크롤)은 앱 세션이 시작된 뒤 **최초 음악 탭 진입 1회**만 실행하고,
     마지막으로 음악 탭에 들어온 시각(lastMusicVisitAt)을 기록해 **그 뒤 5분(300,000ms) 이상 음악 탭으로 이동이 없었을 때만**
     다음 진입에서 1회 다시 실행한다. 5분 안에 다시 들어오면(스와이프·하단 버튼 모두) 스크롤을 건드리지 않고 현재 위치를 유지한다.
   - 여러 진입 트리거(switchTo 패치 · 하단 음악 버튼 클릭 · #music visibility MutationObserver)가 한 진입에서 겹쳐 불려도
     첫 호출이 lastMusicVisitAt 을 갱신하므로 한 번만 실행된다.
   - 스와이프 드래그 중 인접 탭 #music 이 임시 스테이지(.csTabPagerStage)로 옮겨져 잠시 hidden 이 풀릴 때는 '보임'으로 치지 않는다
     (드래그 중 스크롤이 소진되어 정작 진입 순간 호출이 쿨타임에 막히는 것 방지).
   - 수동/명시적 이동: 화면에 별도의 '현재 곡으로 이동' 버튼은 없고, window.csMusicScrollToCurrent(...) 직접 호출과
     알림 탭(openMusicPlayerFromNotification)은 쿨타임과 무관하게 항상 실행된다. */
(function(){
  'use strict';
  if(window.csMusicAutoScroll) return;

  const MUSIC_AUTO_SCROLL_COOLDOWN_MS = 300000; /* 5분 */
  let scrollGeneration = 0;
  let scrollTimer = 0;
  let lastMusicVisitAt = 0; /* 앱 세션(메모리) 기준 — 앱을 새로 켜면 0 = 최초 1회 허용 */

  function normMusicText(v){
    return String(v == null ? '' : v).trim().replace(/\.[a-z0-9]{2,5}$/i,'').replace(/\s+/g,' ').toLocaleLowerCase();
  }
  function musicSectionVisible(){
    const sec = document.getElementById('music');
    if(!sec || sec.classList.contains('hidden')) return false;
    /* v3.8.2: 스와이프 드래그 중 인접 탭으로 빌려 간 임시 스테이지 안에서는 '음악 화면이 보인다'고 치지 않는다 */
    try{ if(sec.closest && sec.closest('.csTabPagerStage')) return false; }catch(_){ }
    return true;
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

  /* v3.8.2: 음악 탭 진입 자동 이동 게이트 — 세션 최초 1회 + (마지막 음악 진입 후) 5분 이상 지났을 때만. */
  function shouldAutoScrollNow(){
    const now = Date.now();
    const prev = lastMusicVisitAt;
    lastMusicVisitAt = now; /* 들어온 마지막 시각은 허용 여부와 무관하게 매 진입마다 갱신 */
    return !prev || (now - prev) >= MUSIC_AUTO_SCROLL_COOLDOWN_MS;
  }
  function scheduleAutoScrollOnEntry(){
    if(!musicSectionVisible()) return false;
    if(!shouldAutoScrollNow()) return false;
    window.csMusicScrollToCurrent({ delay: 80, tries: 16 });
    return true;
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
    openMusicPlayerFromNotification: window.openMusicPlayerFromNotification,
    COOLDOWN_MS: MUSIC_AUTO_SCROLL_COOLDOWN_MS,
    get lastMusicVisitAt(){ return lastMusicVisitAt; },
    shouldAutoScrollNow: shouldAutoScrollNow,
    scheduleAutoScrollOnEntry: scheduleAutoScrollOnEntry,
    _resetSession: function(){ lastMusicVisitAt = 0; },
    _setLastMusicVisitAt: function(t){ lastMusicVisitAt = Number(t)||0; }
  };
})();
