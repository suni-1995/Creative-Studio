/* ===== v3.6.6 (332 script): ③ 휴지통 비우기 버튼 뒤 불투명 풀폭 선반 (앱·프로젝트 휴지통) =====
   - #trash .trashEmptyBottomBtn 은 position:fixed(좌우 16px 여백)라, 버튼 위·아래·양옆 틈으로
     스크롤된 휴지통 항목이 그대로 비쳐 보였다.
   - 버튼 바로 위 12px ~ 화면 맨 아래까지 100% 불투명한 `var(--bg)` 풀폭 선반(#trashEmptyShelf, z-index 204)을
     깔아 어느 틈으로도 항목이 1px도 비치지 않게 막는다. 버튼(205)은 선반 위, 하단 내비(210)는 그 위에 그대로.
   - 블로그 휴지통은 styles/333 CSS가 .blogTrashFooter 불투명 풀폭 배경 + 위/아래 확장으로 마감한다. */
(function(){
  'use strict';
  if(window.csV366TrashShelf) return;
  window.csV366TrashShelf = true;

  var shelf = null;
  function ensureShelf(){
    if(shelf && shelf.isConnected) return shelf;
    shelf = document.getElementById('trashEmptyShelf');
    if(!shelf){
      shelf = document.createElement('div');
      shelf.id = 'trashEmptyShelf';
      shelf.setAttribute('aria-hidden', 'true');
      document.body.appendChild(shelf);
    }
    return shelf;
  }

  function activeTrashButton(){
    var sec = document.getElementById('trash');
    if(!sec || sec.classList.contains('hidden')) return null;
    var backup = document.getElementById('backupTrash');
    if(backup && backup.classList.contains('hidden')) return null;
    var btn = sec.querySelector('#trashEmptyBtn, .trashEmptyBottomBtn');
    if(!btn) return null;
    return btn;
  }

  function hideShelf(){
    if(shelf) shelf.classList.remove('show');
  }

  function syncTrashShelf(){
    try{
      var btn = activeTrashButton();
      if(!btn){ hideShelf(); return; }
      var s = ensureShelf();
      var rect = btn.getBoundingClientRect ? btn.getBoundingClientRect() : null;
      var top = rect ? Number(rect.top) : 0;
      var h = rect ? Number(rect.height) : 0;
      if(!(h > 0) && btn.offsetHeight) h = Number(btn.offsetHeight) || 0;
      if(!(top > 0) && h > 0){
        // rect.top 이 0 으로 나오는 환경(비표시 등)에서는 bottom 오프셋으로 역산
        var cs = window.getComputedStyle ? window.getComputedStyle(btn) : null;
        var bottomPx = cs ? parseFloat(cs.bottom) : NaN;
        var vh = window.innerHeight || document.documentElement.clientHeight || 0;
        if(isFinite(bottomPx) && vh > 0) top = vh - bottomPx - h;
      }
      if(!(top > 0)){ hideShelf(); return; }
      s.style.top = Math.max(0, Math.round(top - 12)) + 'px';
      s.style.bottom = '0px';
      s.classList.add('show');
    }catch(_){ }
  }
  window.csV366SyncTrashShelf = syncTrashShelf;

  var queued = false;
  function queue(){
    if(queued) return;
    queued = true;
    var run = function(){ queued = false; syncTrashShelf(); };
    setTimeout(run, 0);
  }
  function queueBurst(){
    queue();
    [50, 160, 380].forEach(function(ms){ setTimeout(syncTrashShelf, ms); });
  }

  var prevRenderTrash = window.renderTrash;
  if(typeof prevRenderTrash === 'function'){
    window.renderTrash = function(){
      var r = prevRenderTrash.apply(this, arguments);
      queueBurst();
      return r;
    };
  }
  var prevPane = window.openBackupTrashPane;
  if(typeof prevPane === 'function'){
    window.openBackupTrashPane = function(){
      var r = prevPane.apply(this, arguments);
      queueBurst();
      return r;
    };
  }

  document.addEventListener('click', function(e){
    try{
      if(e.target && e.target.closest && e.target.closest('#studioBottomNav [data-studio-nav], #backupTrashTrashBtn, .studioWorkspaceTrash, #studioProjectTrashBack')) queueBurst();
    }catch(_){ }
  }, true);

  window.addEventListener('resize', queue);
  window.addEventListener('scroll', queue, true);
  try{ if(window.visualViewport) window.visualViewport.addEventListener('resize', queue); }catch(_){ }

  try{
    if(typeof MutationObserver !== 'undefined'){
      var obs = new MutationObserver(queue);
      var targets = [document.getElementById('trash'), document.getElementById('backupTrash'), document.body];
      targets.forEach(function(t){ if(t) obs.observe(t, { attributes: true, attributeFilter: ['class', 'style', 'hidden'], childList: true, subtree: t !== document.body }); });
    }
  }catch(_){ }
  queueBurst();
})();
