// ===== v2.6.1: 장문 보관함 선택모드 · 이미지 확대/저장 · 동영상 3분·자동재생·초반 프레임 썸네일 =====
// - 장문 보관함 카드 길게 탭 → 공용 bulkSelection 선택모드(✓ 배지 없이 outline 강조, 뒤로가기/탭 전환 시 해제, 삭제는 휴지통 경유)
// - 이미지 상세 하단 [닫기 | 이미지 전체 저장 | 수정] 한 줄 + 이미지 탭 확대 뷰어(핀치·더블탭·+/-/초기화·드래그·좌우 스와이프 전환·이전/다음·한장 저장/닫기)
// - 동영상 최대 3분(180초)·180MB, 상세 열 때 자동 재생(거부 시 음소거 폴백+소리 켜기 안내), 초반 프레임 썸네일(기존 영상은 목록에서 1회 시도)
// - 동영상 상세 하단 [닫기 | 원본 저장 | 수정] 한 줄
(function(){
  'use strict';
  if(window.csMediaStoryV261) return;

  const STORY_KIND='stories';
  const VIDEO_KIND='videos';
  const IMAGE_KIND='images';
  const MAX_VIDEO_SECONDS=180.15;
  const MAX_VIDEO_BYTES=180*1024*1024;
  const MIN_ZOOM=1;
  const MAX_ZOOM=5;
  const ZOOM_STEP=0.25;
  const SWIPE_MIN_DX=48;
  const SWIPE_FLICK_MIN=18;
  const SWIPE_FLICK_SPEED=0.4;
  const SWIPE_EDGE_RESIST=0.28;
  const SWIPE_FOLLOW=0.85;
  const THUMB_ATTEMPT_LIMIT=2500;
  const api={};

  function docEl(id){ return document.getElementById(id); }
  function bulkActive(){ return typeof bulkSelection!=='undefined' && bulkSelection && bulkSelection.active; }
  function bulkHas(kind,id){
    if(!bulkActive()) return false;
    try{ return bulkSelection.items.has(bulkKey(kind,id)); }catch(_){ return false; }
  }
  function selectedBulkItems(){
    if(!bulkActive()) return [];
    try{ return [...bulkSelection.items.values()]; }catch(_){ return []; }
  }
  function hasStorySelection(){
    return selectedBulkItems().some(t=>t && t.kind===STORY_KIND);
  }
  function onlyStorySelection(){
    const arr=selectedBulkItems();
    return arr.length>0 && arr.every(t=>t && t.kind===STORY_KIND);
  }
  function selectedStoryIds(){
    const out=[];
    for(const t of selectedBulkItems()) if(t && t.kind===STORY_KIND && t.id) out.push(t.id);
    return out;
  }
  function cancelStorySelection(){
    if(!hasStorySelection()) return false;
    try{ cancelBulkSelection(); }catch(_){ }
    return true;
  }
  function cssAttr(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'); }

  /* ================================================================== *
   *  1) 장문 보관함 선택모드
   * ================================================================== */
  function storyIdFromStoryCard(el){
    if(!el || !el.getAttribute) return '';
    const code=el.getAttribute('onclick')||'';
    const m=code.match(/viewDoc\('stories'\s*,\s*'([^']+)'\)/);
    if(!m) return '';
    const id=m[1];
    return (db.stories||[]).some(x=>x && x.id===id)?id:'';
  }

  function decorateStoryCards(root){
    const scope=(root && typeof root.querySelectorAll==='function')?root:document;
    const cards=[];
    if(scope.nodeType===1 && scope.matches && scope.matches('#storiesList .item')) cards.push(scope);
    scope.querySelectorAll?.('#storiesList .item').forEach(el=>{ if(!cards.includes(el)) cards.push(el); });
    for(const el of cards){
      const id=storyIdFromStoryCard(el);
      if(!id) continue;
      el.dataset.bulkKind=STORY_KIND;
      el.dataset.bulkId=id;
      el.classList.add('bulkSelectable');
      el.classList.toggle('bulkSelected',bulkHas(STORY_KIND,id));
    }
  }

  const prevParseBulkTarget=window.parseBulkTarget;
  if(typeof prevParseBulkTarget==='function'){
    window.parseBulkTarget=function(el){
      const card=el?.closest?.('#storiesList .item');
      if(card){
        const id=storyIdFromStoryCard(card);
        if(id) return {kind:STORY_KIND,id};
      }
      return prevParseBulkTarget.apply(this,arguments);
    };
  }

  const prevDecorateBulkSelectable=window.decorateBulkSelectable;
  if(typeof prevDecorateBulkSelectable==='function'){
    window.decorateBulkSelectable=function(root){
      const r=prevDecorateBulkSelectable.apply(this,arguments);
      try{ decorateStoryCards(root||document); }catch(_){ }
      return r;
    };
  }

  const prevRenderStories=window.renderStories;
  if(typeof prevRenderStories==='function'){
    window.renderStories=async function(){
      const r=await prevRenderStories.apply(this,arguments);
      setTimeout(()=>{
        try{
          decorateStoryCards(docEl('storiesList')||document);
          if(bulkActive()) updateBulkUI();
        }catch(_){ }
      },0);
      return r;
    };
  }

  const prevUpdateBulkUI=window.updateBulkUI;
  if(typeof prevUpdateBulkUI==='function'){
    window.updateBulkUI=function(){
      const r=prevUpdateBulkUI.apply(this,arguments);
      try{
        const bar=docEl('bulkSelectBar');
        if(!bar) return r;
        const storyMode=hasStorySelection();
        const foreshadowMode=(typeof window.sfHasNoteSelection==='function') && !!window.sfHasNoteSelection();
        const statusBtn=bar.querySelector('#studioBulkStatusBtn');
        if(statusBtn){
          if(storyMode){
            statusBtn.hidden=true;
            statusBtn.style.setProperty('display','none','important');
            statusBtn.setAttribute('aria-hidden','true');
            statusBtn.dataset.csStoryHidden='1';
          }else if(statusBtn.dataset.csStoryHidden==='1'){
            // 장문 선택모드에서만 숨겼던 버튼은 다른 선택모드(개별 타임라인 등)에서 원래대로 복원한다.
            statusBtn.hidden=false;
            statusBtn.style.removeProperty('display');
            statusBtn.removeAttribute('aria-hidden');
            delete statusBtn.dataset.csStoryHidden;
          }
        }
        bar.classList.toggle('csStoryBulkBar',storyMode);
        if(storyMode){
          const meta=bar.querySelector('.meta');
          if(meta) meta.textContent='장문을 눌러 추가 선택할 수 있습니다.';
          const pdf=[...bar.querySelectorAll('.right button')].find(b=>(b.textContent||'').trim()==='PDF 내보내기');
          if(pdf) pdf.style.removeProperty('display');
          // 길게 누르기 직후의 click 억제는 bulkSuppressClickUntil이 담당하므로,
          // 그 뒤 첫 짧은 탭이 길게 누르기 잔여 플래그 때문에 한 번 무시되지 않게 한다.
          setTimeout(()=>{ try{ bulkLongTriggered=false; }catch(_){ } },0);
        }
        if(storyMode){
          decorateStoryCards(docEl('storiesList')||document);
          document.querySelectorAll('#storiesList .item[data-bulk-kind="stories"]').forEach(el=>{
            el.classList.toggle('bulkSelected',bulkHas(STORY_KIND,el.dataset.bulkId));
          });
        }
      }catch(_){ }
      return r;
    };
  }

  const prevDeleteBulkSelection=window.deleteBulkSelection;
  if(typeof prevDeleteBulkSelection==='function'){
    window.deleteBulkSelection=function(){
      if(!onlyStorySelection()) return prevDeleteBulkSelection.apply(this,arguments);
      const ids=new Set(selectedStoryIds());
      const arr=(db.stories||[]).filter(x=>ids.has(x.id));
      if(!arr.length){
        try{ cancelBulkSelection(); }catch(_){ }
        return;
      }
      if(!confirm(`${arr.length}개 항목을 휴지통으로 이동하시겠습니까?`)) return;
      if(!Array.isArray(db.trash)) db.trash=[];
      for(const item of arr){
        db.trash.unshift({id:uid(),kind:STORY_KIND,data:item,deletedAt:Date.now()});
      }
      db.stories=(db.stories||[]).filter(x=>!ids.has(x.id));
      persist();
      try{ cancelBulkSelection(); }catch(_){ }
      try{ decorateStoryCards(docEl('storiesList')||document); }catch(_){ }
      try{ if(typeof renderStories==='function') renderStories(); }catch(_){ }
      try{ if(typeof renderTrash==='function') renderTrash(); }catch(_){ }
      try{ if(typeof renderProjects==='function') renderProjects(); }catch(_){ }
    };
  }

  const prevSvSetMode=window.svSetMode;
  if(typeof prevSvSetMode==='function'){
    window.svSetMode=function(mode){
      if(String(mode)==='vault') cancelStorySelection();
      return prevSvSetMode.apply(this,arguments);
    };
  }

  // 필터/검색/정렬/글 유형 변경 시 장문 선택모드 해제
  document.addEventListener('input',function(e){
    if(!hasStorySelection()) return;
    if(e.target?.closest?.('#storiesSearch')) cancelStorySelection();
  },true);
  document.addEventListener('change',function(e){
    if(!hasStorySelection()) return;
    if(e.target?.closest?.('#storiesTag,#storiesSort,#storiesWritingTypeFilter,#storiesFolderFilter')) cancelStorySelection();
  },true);
  document.addEventListener('click',function(e){
    if(!hasStorySelection()) return;
    if(e.target?.closest?.('.storyCategoryStrip button')) cancelStorySelection();
  },true);

  /* ================================================================== *
   *  2) 이미지 상세 확대 뷰어 · 저장
   * ================================================================== */
  function imageExt(dataUrl){
    const m=/^data:([^;,]+)/i.exec(String(dataUrl||''));
    const mime=m?m[1].toLowerCase():'image/png';
    if(mime==='image/jpeg'||mime==='image/jpg') return 'jpg';
    if(mime==='image/webp') return 'webp';
    if(mime==='image/gif') return 'gif';
    if(mime==='image/bmp') return 'bmp';
    return 'png';
  }
  function imageBaseName(title){
    return String(title||'이미지').replace(/[\\/:*?"<>|]+/g,'_').replace(/\s+/g,' ').trim()||'이미지';
  }
  async function collectImageEntries(item){
    if(!item) return [];
    const ids=(typeof window.imageFileIds==='function')?window.imageFileIds(item):(item.id?[item.id]:[]);
    const raw=[];
    for(const id of ids){
      let data='';
      try{ data=await getFile(id); }catch(_){ }
      if(data && /^data:image\//i.test(String(data))) raw.push({id,data:String(data)});
    }
    const base=imageBaseName(item.title);
    return raw.map((entry,i)=>{
      const ext=imageExt(entry.data);
      const name=raw.length===1?`${base}.${ext}`:`${base}_${i+1}.${ext}`;
      return {id:entry.id,data:entry.data,name};
    });
  }

  api.saveImageDataUrl=async function(fileName,dataUrl){
    if(!dataUrl) return false;
    const name=String(fileName||'image').replace(/[\\/:*?"<>|]+/g,'_');
    if(window.Android && typeof window.Android.saveImageToGallery==='function'){
      try{
        if(window.Android.saveImageToGallery(name,dataUrl)) return true;
      }catch(_){ }
    }
    try{
      if(typeof appSaveDataUrl==='function'){
        appSaveDataUrl(dataUrl,name);
        return true;
      }
    }catch(_){ }
    try{
      const a=document.createElement('a');
      a.href=dataUrl;
      a.download=name;
      a.style.display='none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return true;
    }catch(_){ return false; }
  };

  api.saveAllImages=async function(itemId){
    const x=getDoc(IMAGE_KIND,itemId);
    if(!x) return alert('이미지를 찾을 수 없습니다.');
    const entries=await collectImageEntries(x);
    if(!entries.length) return alert('저장할 이미지가 없습니다.');
    let saved=0;
    for(const entry of entries){
      if(await api.saveImageDataUrl(entry.name,entry.data)) saved++;
    }
    if(saved===entries.length) alert(`${saved}장의 이미지를 저장했습니다.`);
    else if(saved) alert(`${entries.length}장 중 ${saved}장의 이미지를 저장했습니다.`);
    else alert('이미지를 저장하지 못했습니다.');
    return saved;
  };
  window.csSaveAllImages=api.saveAllImages;

  let detailImageContext=null;
  let viewer=null;

  function viewerOpen(){ return !!viewer && !!docEl('csImageViewer'); }

  function viewerApplyTransform(animate){
    if(!viewer) return;
    const img=docEl('csViewerImg');
    if(img){
      const offX=(viewer.tx||0)+(viewer.swipeDx||0);
      img.style.transition=animate?'transform .16s ease':'none';
      img.style.transform=`translate3d(${offX}px, ${viewer.ty}px, 0) scale(${viewer.scale})`;
    }
    const label=docEl('csViewerZoomLabel');
    if(label) label.textContent=`${Math.round(viewer.scale*100)}%`;
    const layer=docEl('csImageViewer');
    if(layer){
      layer.dataset.scale=String(viewer.scale);
      layer.dataset.index=String(viewer.index);
      layer.dataset.zoom=viewer.scale.toFixed(2);
      layer.dataset.swipe=viewer.swipeAxis||'';
    }
  }

  function clampViewerPan(){
    if(!viewer) return;
    if(viewer.scale<=1.001){
      viewer.scale=1; viewer.tx=0; viewer.ty=0;
      return;
    }
    const stage=docEl('csViewerStage');
    const w=Math.max(0,Number(stage?.clientWidth)||0);
    const h=Math.max(0,Number(stage?.clientHeight)||0);
    const maxX=Math.max(0,(viewer.scale-1)*w/2);
    const maxY=Math.max(0,(viewer.scale-1)*h/2);
    viewer.tx=Math.max(-maxX,Math.min(maxX,viewer.tx));
    viewer.ty=Math.max(-maxY,Math.min(maxY,viewer.ty));
  }

  function setViewerZoom(next){
    if(!viewer) return;
    const scaled=Math.min(MAX_ZOOM,Math.max(MIN_ZOOM,Number(next)||1));
    viewer.scale=Math.round(scaled*100)/100;
    clampViewerPan();
    viewerApplyTransform(true);
  }

  function canSwipeViewer(){
    return !!viewer && viewer.entries.length>=2 && viewer.scale<=1.05;
  }
  function viewerAtSwipeEdge(rawDx){
    if(!viewer) return false;
    return (rawDx>0 && viewer.index<=0) || (rawDx<0 && viewer.index>=viewer.entries.length-1);
  }
  function resetViewerSwipe(){
    if(!viewer) return;
    viewer.swipeStart=null; viewer.swipeAxis=null;
    viewer.swipeRawDx=0; viewer.swipeRawDy=0; viewer.swipeDx=0;
  }

  function showViewerImage(index,animate){
    if(!viewer) return;
    const len=viewer.entries.length;
    if(!len) return;
    viewer.index=((Number(index)||0)%len+len)%len;
    viewer.scale=1; viewer.tx=0; viewer.ty=0;
    viewer.pointers=new Map(); viewer.panStart=null; viewer.pinchStart=null; viewer.lastTap=0;
    viewer.swipeStart=null; viewer.swipeAxis=null; viewer.swipeRawDx=0; viewer.swipeRawDy=0; viewer.swipeDx=0;
    const img=docEl('csViewerImg');
    const entry=viewer.entries[viewer.index];
    if(img){
      img.src=entry.data;
      img.alt=`${viewer.title||'이미지'} ${viewer.index+1}`;
    }
    const count=docEl('csViewerCount');
    if(count) count.textContent=`${viewer.index+1} / ${len}`;
    const layer=docEl('csImageViewer');
    layer?.querySelectorAll('.csViewerNav').forEach(b=>{ b.style.display=len>1?'':'none'; });
    viewerApplyTransform(!!animate);
  }

  function moveViewerImage(delta){
    if(!viewer || viewer.entries.length<2) return;
    showViewerImage(viewer.index+delta,false);
  }

  function closeImageViewer(){
    const layer=docEl('csImageViewer');
    if(layer) layer.remove();
    document.body.classList.remove('csViewerOpen');
    viewer=null;
    return true;
  }
  window.csCloseImageViewer=closeImageViewer;

  async function saveViewerCurrentImage(){
    if(!viewer) return false;
    const entry=viewer.entries[viewer.index];
    if(!entry) return false;
    const ok=await api.saveImageDataUrl(entry.name,entry.data);
    if(ok) alert('이미지를 저장했습니다.');
    else alert('이미지를 저장하지 못했습니다.');
    return ok;
  }
  window.csSaveViewerImage=saveViewerCurrentImage;

  function bindViewerGestures(layer){
    const stage=layer.querySelector('#csViewerStage');
    if(!stage) return;
    const pid=e=>e.pointerId==null?1:e.pointerId;
    const pair=()=>[...viewer.pointers.values()].slice(0,2);
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    stage.addEventListener('pointerdown',function(e){
      if(!viewer || e.target?.closest?.('button')) return;
      e.preventDefault();
      try{ stage.setPointerCapture?.(e.pointerId); }catch(_){ }
      viewer.pointers.set(pid(e),{x:e.clientX,y:e.clientY});
      if(viewer.pointers.size===1){
        viewer.panStart={x:e.clientX,y:e.clientY,tx:viewer.tx,ty:viewer.ty};
        viewer.tapStart=Date.now(); viewer.moved=false;
        viewer.swipeStart={x:e.clientX,y:e.clientY,t:Date.now()};
        viewer.swipeAxis=null; viewer.swipeRawDx=0; viewer.swipeRawDy=0; viewer.swipeDx=0;
      }else if(viewer.pointers.size===2){
        const [a,b]=pair();
        viewer.pinchStart={dist:Math.max(1,distance(a,b)),scale:viewer.scale,tx:viewer.tx,ty:viewer.ty,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};
        viewer.moved=true;
        // 두 손가락 핀치가 시작되면 진행 중인 스와이프는 즉시 취소
        resetViewerSwipe();
        viewerApplyTransform(false);
      }
    });
    stage.addEventListener('pointermove',function(e){
      if(!viewer || !viewer.pointers.has(pid(e))) return;
      const prev=viewer.pointers.get(pid(e));
      if(prev && Math.hypot(e.clientX-prev.x,e.clientY-prev.y)>2) viewer.moved=true;
      viewer.pointers.set(pid(e),{x:e.clientX,y:e.clientY});
      if(viewer.pointers.size>=2 && viewer.pinchStart){
        const [a,b]=pair();
        const d=Math.max(1,distance(a,b));
        const next=Math.min(MAX_ZOOM,Math.max(MIN_ZOOM,viewer.pinchStart.scale*d/viewer.pinchStart.dist));
        viewer.scale=Math.round(next*100)/100;
        if(viewer.scale>1.001){
          const cx=(a.x+b.x)/2, cy=(a.y+b.y)/2;
          viewer.tx=viewer.pinchStart.tx+(cx-viewer.pinchStart.cx);
          viewer.ty=viewer.pinchStart.ty+(cy-viewer.pinchStart.cy);
        }else{
          viewer.tx=0; viewer.ty=0;
        }
        clampViewerPan();
        viewerApplyTransform(false);
      }else if(viewer.pointers.size===1 && viewer.panStart && viewer.scale>1.001){
        viewer.tx=viewer.panStart.tx+(e.clientX-viewer.panStart.x);
        viewer.ty=viewer.panStart.ty+(e.clientY-viewer.panStart.y);
        clampViewerPan();
        viewerApplyTransform(false);
      }else if(viewer.pointers.size===1 && viewer.swipeStart && canSwipeViewer()){
        const rawDx=e.clientX-viewer.swipeStart.x;
        const rawDy=e.clientY-viewer.swipeStart.y;
        viewer.swipeRawDx=rawDx; viewer.swipeRawDy=rawDy;
        if(!viewer.swipeAxis && (Math.abs(rawDx)>6 || Math.abs(rawDy)>6)){
          viewer.swipeAxis=Math.abs(rawDx)>=Math.abs(rawDy)*1.2; viewer.swipeAxis=viewer.swipeAxis?'x':'y';
        }
        if(viewer.swipeAxis==='x'){
          viewer.swipeDx=rawDx*(viewerAtSwipeEdge(rawDx)?SWIPE_EDGE_RESIST:SWIPE_FOLLOW);
          viewerApplyTransform(false);
        }
      }
    });
    const end=e=>{
      if(!viewer || !viewer.pointers.has(pid(e))) return;
      const wasSingle=viewer.pointers.size===1;
      viewer.pointers.delete(pid(e));
      if(viewer.pointers.size===1){
        const rest=[...viewer.pointers.values()][0];
        viewer.panStart={x:rest.x,y:rest.y,tx:viewer.tx,ty:viewer.ty};
        viewer.pinchStart=null;
        resetViewerSwipe();
        viewerApplyTransform(false);
      }
      if(viewer.pointers.size===0){
        viewer.pinchStart=null; viewer.panStart=null;
        let swiped=false;
        if(wasSingle && viewer.swipeAxis==='x' && canSwipeViewer()){
          const rawDx=viewer.swipeRawDx||0, rawDy=viewer.swipeRawDy||0;
          const elapsed=Math.max(1,Date.now()-(viewer.swipeStart?.t||Date.now()));
          const speed=Math.abs(rawDx)/elapsed;
          const horizontal=Math.abs(rawDx)>=Math.abs(rawDy)*1.2;
          const passed=horizontal && (Math.abs(rawDx)>=SWIPE_MIN_DX || (Math.abs(rawDx)>=SWIPE_FLICK_MIN && speed>=SWIPE_FLICK_SPEED));
          if(passed){
            const delta=rawDx<0?1:-1;
            const edge=(delta<0 && viewer.index<=0)||(delta>0 && viewer.index>=viewer.entries.length-1);
            if(!edge){
              showViewerImage(viewer.index+delta,false);
              swiped=true;
            }
          }
        }
        if(!swiped && viewer.swipeDx){
          viewer.swipeDx=0;
          viewerApplyTransform(true);
        }
        viewer.swipeStart=null; viewer.swipeAxis=null; viewer.swipeRawDx=0; viewer.swipeRawDy=0;
        const swipeLayer=docEl('csImageViewer');
        if(swipeLayer && swipeLayer.dataset) swipeLayer.dataset.swipe='';
        if(swiped){
          viewer.lastTap=0;
        }else if(wasSingle && !viewer.moved && Date.now()-viewer.tapStart<320){
          const now=Date.now();
          if(now-viewer.lastTap<320){
            viewer.lastTap=0;
            setViewerZoom(viewer.scale>1.02?1:2.4);
          }else{
            viewer.lastTap=now;
          }
        }else{
          viewer.lastTap=0;
        }
      }
    };
    stage.addEventListener('pointerup',end);
    stage.addEventListener('pointercancel',end);
    stage.addEventListener('wheel',function(e){
      if(!viewer) return;
      e.preventDefault();
      setViewerZoom(viewer.scale+(e.deltaY<0?ZOOM_STEP:-ZOOM_STEP));
    },{passive:false});
  }

  api.openImageViewer=async function(itemId,index,entriesOverride){
    const x=getDoc(IMAGE_KIND,itemId);
    if(!x) return alert('이미지를 찾을 수 없습니다.');
    const entries=(Array.isArray(entriesOverride)&&entriesOverride.length)?entriesOverride:await collectImageEntries(x);
    if(!entries.length) return alert('볼 이미지가 없습니다.');
    closeImageViewer();
    const layer=document.createElement('div');
    layer.id='csImageViewer';
    layer.className='csImageViewer';
    layer.setAttribute('role','dialog');
    layer.setAttribute('aria-modal','true');
    layer.setAttribute('aria-label','이미지 확대 보기');
    layer.innerHTML=`<div class="csViewerTop">
        <div class="csViewerTitle">${esc(x.title||'이미지')}</div>
        <div class="csViewerCount" id="csViewerCount"></div>
      </div>
      <div class="csViewerStage" id="csViewerStage">
        <img id="csViewerImg" class="csViewerImg" alt="" draggable="false">
        <div class="csViewerZoomBar" role="group" aria-label="확대 축소">
          <button type="button" class="csViewerZoomOut" aria-label="축소">-</button>
          <span class="csViewerZoomLabel" id="csViewerZoomLabel">100%</span>
          <button type="button" class="csViewerZoomIn" aria-label="확대">+</button>
          <button type="button" class="csViewerZoomReset">초기화</button>
        </div>
        <button type="button" class="csViewerNav csViewerPrev" aria-label="이전 이미지">‹</button>
        <button type="button" class="csViewerNav csViewerNext" aria-label="다음 이미지">›</button>
      </div>
      <div class="csImageViewerFooter">
        <button type="button" class="csViewerSaveOne" id="csImageViewerSaveOne">이미지 한장만 저장</button>
        <button type="button" class="csViewerClose" id="csImageViewerClose">닫기</button>
      </div>`;
    document.body.appendChild(layer);
    document.body.classList.add('csViewerOpen');
    viewer={
      itemId,
      title:String(x.title||'이미지'),
      entries,
      index:Math.min(entries.length-1,Math.max(0,Number(index)||0)),
      scale:1,tx:0,ty:0,
      pointers:new Map(),panStart:null,pinchStart:null,tapStart:0,moved:false,lastTap:0,
      swipeStart:null,swipeAxis:null,swipeRawDx:0,swipeRawDy:0,swipeDx:0
    };
    bindViewerGestures(layer);
    layer.querySelector('.csViewerZoomIn')?.addEventListener('click',()=>setViewerZoom(viewer.scale+ZOOM_STEP));
    layer.querySelector('.csViewerZoomOut')?.addEventListener('click',()=>setViewerZoom(viewer.scale-ZOOM_STEP));
    layer.querySelector('.csViewerZoomReset')?.addEventListener('click',()=>setViewerZoom(1));
    layer.querySelector('.csViewerPrev')?.addEventListener('click',()=>moveViewerImage(-1));
    layer.querySelector('.csViewerNext')?.addEventListener('click',()=>moveViewerImage(1));
    layer.querySelector('#csImageViewerSaveOne')?.addEventListener('click',()=>{ saveViewerCurrentImage(); });
    layer.querySelector('#csImageViewerClose')?.addEventListener('click',()=>closeImageViewer());
    showViewerImage(viewer.index,false);
    return true;
  };

  document.addEventListener('keydown',function(e){
    if(viewerOpen()){
      if(e.key==='Escape'){ e.preventDefault(); closeImageViewer(); return; }
      if(e.key==='+'||e.key==='='){ e.preventDefault(); setViewerZoom(viewer.scale+ZOOM_STEP); return; }
      if(e.key==='-'||e.key==='_'){ e.preventDefault(); setViewerZoom(viewer.scale-ZOOM_STEP); return; }
      if(e.key==='ArrowLeft'){ e.preventDefault(); moveViewerImage(-1); return; }
      if(e.key==='ArrowRight'){ e.preventDefault(); moveViewerImage(1); return; }
    }
    const img=e.target?.closest?.('img.csZoomableImage');
    if(img && (e.key==='Enter'||e.key===' ')){
      e.preventDefault();
      const idx=Number(img.dataset.csImageIndex)||0;
      if(detailImageContext) api.openImageViewer(detailImageContext.itemId,idx,detailImageContext.entries);
    }
  },true);

  document.addEventListener('click',function(e){
    const img=e.target?.closest?.('#modalCard img.csZoomableImage');
    if(!img || viewerOpen()) return;
    e.preventDefault();
    e.stopPropagation();
    const idx=Number(img.dataset.csImageIndex)||0;
    if(detailImageContext) api.openImageViewer(detailImageContext.itemId,idx,detailImageContext.entries);
  },true);

  async function enhanceImageDetail(itemId){
    const x=getDoc(IMAGE_KIND,itemId);
    const card=docEl('modalCard');
    if(!x || !card) return;
    const entries=await collectImageEntries(x);
    detailImageContext={itemId,entries};
    let imgs=[...card.querySelectorAll('.detailImages.singleImage img, .multiDetailImages img')];
    if(!imgs.length && entries.length){
      const body=[...card.querySelectorAll('.detailSection')].find(s=>s.querySelector('.detailLabel')?.textContent.trim()==='내용');
      const sec=document.createElement('div');
      sec.className='detailSection';
      const label=entries.length>1?`이미지 · ${entries.length}장`:'이미지';
      const boxClass=entries.length>1?'multiDetailImages':'detailImages singleImage';
      sec.innerHTML=`<div class="detailLabel">${label}</div><div class="${boxClass}">${entries.map(e=>`<img src="${cssAttr(e.data)}" alt="">`).join('')}</div>`;
      if(body) body.insertAdjacentElement('afterend',sec);
      else card.querySelector(':scope > .stack')?.appendChild(sec);
      imgs=[...card.querySelectorAll('.detailImages.singleImage img, .multiDetailImages img')];
    }
    imgs.forEach((img,idx)=>{
      const entry=entries[idx];
      img.classList.add('csZoomableImage');
      img.dataset.csImageIndex=String(idx);
      if(entry) img.dataset.csImageFileId=entry.id;
      img.setAttribute('role','button');
      img.setAttribute('tabindex','0');
      img.setAttribute('aria-label',`${x.title||'이미지'} ${idx+1} 확대 보기`);
    });
    const foot=card.querySelector('.detailFooter');
    if(foot){
      foot.className='detailFooter csMediaDetailFooter csImageDetailFooter csFullRow3';
      foot.innerHTML='';
      const closeBtn=document.createElement('button');
      closeBtn.type='button'; closeBtn.className='csImageCloseBtn'; closeBtn.textContent='닫기';
      closeBtn.onclick=()=>{ try{ closeModal(); }catch(_){ } };
      const saveAllBtn=document.createElement('button');
      saveAllBtn.type='button'; saveAllBtn.className='csImageSaveAllBtn'; saveAllBtn.textContent='이미지 전체 저장';
      saveAllBtn.onclick=()=>{ api.saveAllImages(itemId); };
      const editBtn=document.createElement('button');
      editBtn.type='button'; editBtn.className='primary csImageEditBtn'; editBtn.textContent='수정';
      editBtn.onclick=()=>{ try{ editDoc(IMAGE_KIND,itemId); }catch(_){ } };
      foot.append(closeBtn,saveAllBtn,editBtn);
    }
  }

  const prevViewDoc=window.viewDoc;
  if(typeof prevViewDoc==='function'){
    window.viewDoc=function(kind,id){
      const base=prevViewDoc.apply(this,arguments);
      if(kind!==IMAGE_KIND){
        detailImageContext=null;
        return base;
      }
      return Promise.resolve(base).then(async r=>{
        try{ await enhanceImageDetail(id); }catch(_){ }
        return r;
      });
    };
  }

  /* ================================================================== *
   *  3) 동영상 3분 · 자동재생 · 초반 프레임 썸네일
   * ================================================================== */
  window.validateVideoFile=async function(file){
    if(!file) return null;
    if((Number(file.size)||0) > MAX_VIDEO_BYTES){
      alert('동영상은 최대 180MB까지 넣을 수 있습니다.');
      return null;
    }
    let duration=0;
    try{ duration=await readVideoDuration(file); }
    catch(_){
      alert('이 동영상의 재생 시간을 확인할 수 없습니다. MP4 등 일반적인 형식을 사용해 주세요.');
      return null;
    }
    if(duration>MAX_VIDEO_SECONDS){
      alert(`동영상은 3분 이내만 사용할 수 있습니다.\n선택한 영상: ${duration.toFixed(1)}초`);
      return null;
    }
    return duration;
  };

  function videoLimitNoteText(){
    return '최대 3분 · 최대 180MB. 고급 프로젝트에서만 저장됩니다. MP4 형식을 권장합니다.';
  }

  function patchVideoHeading(){
    const host=docEl('projectVideos');
    if(!host) return;
    const h3=host.querySelector('h3');
    if(h3 && String(h3.textContent||'').trim()==='짧은 동영상') h3.textContent='동영상';
  }
  patchVideoHeading();
  const prevSetupSections=window.setupSections;
  if(typeof prevSetupSections==='function'){
    window.setupSections=function(){
      const r=prevSetupSections.apply(this,arguments);
      try{ patchVideoHeading(); }catch(_){ }
      return r;
    };
  }

  const prevNewVideo=window.newVideo;
  if(typeof prevNewVideo==='function'){
    window.newVideo=async function(){
      const r=await prevNewVideo.apply(this,arguments);
      try{
        const card=docEl('modalCard');
        if(card){
          const note=card.querySelector('.videoLimitNote');
          if(note) note.textContent=videoLimitNoteText();
          const label=card.querySelector('.videoPreviewBox b');
          if(label && String(label.textContent||'').trim()==='짧은 동영상') label.textContent='동영상';
        }
      }catch(_){ }
      return r;
    };
  }

  api.captureVideoThumb=function(source,durationHint){
    return new Promise(resolve=>{
      if(!source || typeof document==='undefined'){ resolve(''); return; }
      let v=null, settled=false, timer=0;
      const finish=value=>{
        if(settled) return;
        settled=true;
        clearTimeout(timer);
        try{ v && v.pause && v.pause(); }catch(_){ }
        try{
          if(v){
            v.removeAttribute && v.removeAttribute('src');
            if(v.load) v.load();
            if(v.parentNode) v.parentNode.removeChild(v);
          }
        }catch(_){ }
        resolve(value||'');
      };
      const draw=()=>{
        try{
          const vw=Number(v.videoWidth)||0, vh=Number(v.videoHeight)||0;
          if(!vw || !vh) throw new Error('no dimensions');
          const scale=Math.min(1,240/Math.max(vw,vh));
          const w=Math.max(1,Math.round(vw*scale));
          const h=Math.max(1,Math.round(vh*scale));
          const canvas=document.createElement('canvas');
          canvas.width=w; canvas.height=h;
          const ctx=canvas.getContext&&canvas.getContext('2d');
          if(!ctx) throw new Error('no canvas');
          ctx.drawImage(v,0,0,w,h);
          const url=canvas.toDataURL('image/jpeg',0.72);
          if(!url || !/^data:image\//i.test(url) || url.length>220000) throw new Error('bad thumbnail');
          finish(url);
        }catch(_){ finish(''); }
      };
      try{
        v=document.createElement('video');
        v.muted=true;
        v.playsInline=true;
        v.preload='auto';
        v.setAttribute('playsinline','');
        v.style.cssText='position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none';
        if(document.body) document.body.appendChild(v);
        v.onloadedmetadata=()=>{
          try{
            const dur=Number.isFinite(Number(v.duration))?Number(v.duration):Number(durationHint)||0;
            const target=dur>0?Math.min(0.5,Math.max(0.1,dur*0.1)):0.1;
            const safe=Math.max(0,Math.min(target,Math.max(0,dur-0.03)));
            v.currentTime=safe;
            if(!dur) setTimeout(()=>{ try{ draw(); }catch(_){ } },80);
          }catch(_){ setTimeout(()=>{ try{ draw(); }catch(_){ } },60); }
        };
        v.onseeked=draw;
        v.onloadeddata=()=>{
          if(!(Number(v.currentTime)>0)) draw();
          else setTimeout(()=>{ if(!settled) draw(); },600);
        };
        v.onerror=()=>finish('');
        timer=setTimeout(()=>finish(''),THUMB_ATTEMPT_LIMIT);
        v.src=source;
        try{ v.load(); }catch(_){ }
      }catch(_){ finish(''); }
    });
  };

  const thumbAttempted=new Set();
  function applyVideoThumbToCard(card,thumb){
    if(!card) return;
    const icon=card.querySelector('.videoIcon');
    if(!icon) return;
    if(thumb && /^data:image\//i.test(String(thumb))){
      icon.classList.add('hasThumb');
      icon.innerHTML=`<img class="videoThumbImg" src="${cssAttr(thumb)}" alt="">`;
    }else{
      icon.classList.remove('hasThumb');
      icon.innerHTML='<span class="videoIconFallback">🎬</span>';
    }
  }

  api.hydrateVideoThumbs=async function(items){
    if(!Array.isArray(items) || !items.length) return;
    for(const x of items){
      if(!x || x.thumb) continue;
      const key=`${x.id}:${Number(x.updated)||0}`;
      if(thumbAttempted.has(key)) continue;
      thumbAttempted.add(key);
      let source='';
      try{ source=await getFile(x.id); }catch(_){ }
      if(!source) continue;
      let thumb='';
      try{ thumb=await api.captureVideoThumb(source,x.duration); }catch(_){ thumb=''; }
      if(!thumb) continue;
      const live=(db.videos||[]).find(z=>z&&z.id===x.id);
      if(!live) continue;
      live.thumb=thumb;
      try{ persist(); }catch(_){ }
      const card=[...document.querySelectorAll('#videosList .videoCard')].find(c=>c.dataset.videoId===x.id);
      applyVideoThumbToCard(card,thumb);
    }
  };

  const prevRenderVideos=window.renderVideos;
  if(typeof prevRenderVideos==='function'){
    window.renderVideos=async function(){
      const r=await prevRenderVideos.apply(this,arguments);
      try{
        const host=docEl('videosList');
        if(!host) return r;
        let advanced=false;
        try{ advanced=!!isAdvancedProject(); }catch(_){ advanced=false; }
        if(!advanced) return r;
        const arr=listData('videos',['title','tags','note','fileName']);
        const cards=[...host.querySelectorAll('.videoCard')];
        cards.forEach((card,i)=>{
          const x=arr[i];
          if(!x) return;
          card.dataset.videoId=x.id;
          if(x.thumb && /^data:image\//i.test(String(x.thumb))) applyVideoThumbToCard(card,x.thumb);
          else applyVideoThumbToCard(card,'');
        });
        setTimeout(()=>{ api.hydrateVideoThumbs(arr).catch(()=>{}); },0);
      }catch(_){ }
      return r;
    };
  }

  const prevSaveVideo=window.saveVideo;
  if(typeof prevSaveVideo==='function'){
    window.saveVideo=async function(id){
      const ed=window._editingVideo||{};
      const replacing=!!(ed.file && ed.data);
      const before=(db.videos||[]).find(x=>x&&x.id===id);
      const beforeSnapshot=before?JSON.stringify(before):'';
      let captured='';
      // 기존 저장/미리보기/이력 래퍼 체인을 유지한 채, 교체 영상의 초반 프레임만 먼저 캡처한다.
      if(replacing && isAdvancedProject() && String(v('vtitle')||'').trim()){
        try{ captured=await api.captureVideoThumb(ed.data,ed.duration); }catch(_){ captured=''; }
      }
      const r=await prevSaveVideo.apply(this,arguments);
      if(replacing){
        try{
          const live=(db.videos||[]).find(x=>x&&x.id===id);
          // 저장이 실제로 반영됐을 때만(신규 생성 또는 기존 문서 변경) 썸네일을 덮어쓴다.
          const changed=!!live && (!before || JSON.stringify(live)!==beforeSnapshot);
          if(changed){
            live.thumb=captured||'';
            persist();
            const card=[...document.querySelectorAll('#videosList .videoCard')].find(c=>c.dataset.videoId===id);
            if(card) applyVideoThumbToCard(card,live.thumb);
          }
        }catch(_){ }
      }
      return r;
    };
  }

  function showAutoplayNote(mode,video){
    const note=docEl('csVideoAutoplayNote');
    if(!note) return;
    note.classList.remove('hidden');
    if(mode==='muted' && video){
      note.innerHTML='<span>브라우저가 소리 자동 재생을 막아 음소거로 재생했습니다. 소리를 들으려면 소리 켜기를 눌러 주세요.</span><button type="button" class="csVideoUnmuteBtn">소리 켜기</button>';
      const btn=note.querySelector('.csVideoUnmuteBtn');
      if(btn) btn.addEventListener('click',function(){
        try{
          video.muted=false;
          const p=video.play();
          if(p && typeof p.catch==='function') p.catch(()=>{ });
        }catch(_){ }
        note.classList.add('hidden');
      });
    }else{
      note.innerHTML='<span>자동 재생을 시작하지 못했습니다. 영상의 재생 버튼을 눌러 주세요.</span>';
    }
  }

  api.tryVideoAutoplay=function(video){
    if(!video) return Promise.resolve({state:'unavailable'});
    const attemptUnmuted=()=>{
      try{
        video.muted=false;
        return Promise.resolve(video.play());
      }catch(err){ return Promise.reject(err); }
    };
    return attemptUnmuted().then(()=>({state:'played'})).catch(()=>{
      try{
        video.muted=true;
        return Promise.resolve(video.play()).then(()=>{
          showAutoplayNote('muted',video);
          return {state:'muted'};
        }).catch(()=>{
          showAutoplayNote('blocked',video);
          return {state:'blocked'};
        });
      }catch(_){
        showAutoplayNote('blocked',video);
        return {state:'blocked'};
      }
    });
  };

  /* v2.6.2: 동영상 모달이 어떤 경로로 닫히든(닫기 버튼·배경 탭·뒤로가기·Esc·수정 진입·다른 모달/화면 전환)
     재생과 오디오 세션을 완전히 정지한다. */
  const trackedVideoEls=new Set();

  function trackVideoEl(video){
    if(video && typeof video==='object') trackedVideoEls.add(video);
    return video;
  }

  api.stopVideoPlayback=function(video){
    if(!video) return false;
    try{ if(typeof video.pause==='function') video.pause(); }catch(_){ }
    try{ video.muted=true; }catch(_){ }
    try{ video.autoplay=false; }catch(_){ }
    try{ video.removeAttribute && video.removeAttribute('autoplay'); }catch(_){ }
    try{ video.currentTime=0; }catch(_){ }
    try{ video.querySelectorAll && video.querySelectorAll('source').forEach(s=>s.remove()); }catch(_){ }
    try{ video.removeAttribute && video.removeAttribute('src'); }catch(_){ }
    try{ if(typeof video.load==='function') video.load(); }catch(_){ }
    return true;
  };

  api.stopPlayingVideos=function(){
    const seen=new Set();
    let count=0;
    const stop=video=>{
      if(!video || seen.has(video)) return;
      seen.add(video);
      api.stopVideoPlayback(video);
      count++;
    };
    // innerHTML 교체로 DOM에서 떨어져 나간 추적 참조까지 포함해 정지
    try{ [...trackedVideoEls].forEach(stop); trackedVideoEls.clear(); }catch(_){ }
    try{ document.querySelectorAll('video').forEach(stop); }catch(_){ }
    return count;
  };

  window.viewVideo=async function(id){
    const x=(db.videos||[]).find(z=>z&&z.id===id);
    if(!x) return alert('동영상을 찾을 수 없습니다.');
    let fileData='';
    try{ fileData=await getFile(x.id); }catch(_){ fileData=''; }
    openModal(`<div class="stack csVideoDetail">
      <div class="detailHead"><div style="min-width:0"><div class="detailTitle">${esc(x.title||'동영상')}</div><div class="detailMeta">${formatDuration(x.duration)} · ${formatBytes(x.size)}</div></div></div>
      ${x.tags?`<div class="chips">${tags(x.tags)}</div>`:''}
      <div class="detailSection csVideoPlayerSection">${fileData?`<video class="videoPlayer csVideoAutoplay" controls playsinline preload="metadata" autoplay src="${fileData}"></video><div id="csVideoAutoplayNote" class="csVideoAutoplayNote hidden"></div>`:'<div class="empty">동영상 파일을 불러올 수 없습니다.</div>'}</div>
      <div class="detailSection"><div class="detailLabel">메모</div><div class="detailBody">${x.note?esc(x.note).replace(/\n/g,'<br>'):'메모가 없습니다.'}</div></div>
      <div class="detailFooter csMediaDetailFooter csVideoDetailFooter csFullRow3">
        <button type="button" class="csVideoCloseBtn">닫기</button>
        <button type="button" class="csVideoSaveBtn">원본 저장</button>
        <button type="button" class="primary csVideoEditBtn">수정</button>
      </div>
    </div>`);
    const card=docEl('modalCard');
    if(!card) return;
    const closeBtn=card.querySelector('.csVideoCloseBtn');
    if(closeBtn) closeBtn.onclick=()=>{ try{ closeModal(); }catch(_){ } };
    const saveBtn=card.querySelector('.csVideoSaveBtn');
    if(saveBtn) saveBtn.onclick=()=>downloadStoredFile(x.id,x.fileName||((x.title||'동영상')+'.mp4'));
    const editBtn=card.querySelector('.csVideoEditBtn');
    if(editBtn) editBtn.onclick=()=>{ try{ closeModal(); }catch(_){ } try{ newVideo({...x}); }catch(_){ } };
    const video=card.querySelector('video.csVideoAutoplay');
    if(video){
      trackVideoEl(video);
      video.addEventListener('volumechange',()=>{
        if(!video.muted){
          const note=docEl('csVideoAutoplayNote');
          if(note) note.classList.add('hidden');
        }
      });
      api.tryVideoAutoplay(video);
    }
  };

  /* ================================================================== *
   *  3-b) 모달 닫기/전환 시 동영상 완전 정지 (v2.6.2)
   * ================================================================== */
  const prevOpenModalV262=window.openModal;
  if(typeof prevOpenModalV262==='function'){
    window.openModal=function(){
      try{ api.stopPlayingVideos(); }catch(_){ }
      return prevOpenModalV262.apply(this,arguments);
    };
  }
  const prevCloseModalV262=window.closeModal;
  if(typeof prevCloseModalV262==='function'){
    window.closeModal=function(){
      try{ api.stopPlayingVideos(); }catch(_){ }
      return prevCloseModalV262.apply(this,arguments);
    };
  }
  // closeModal을 거치지 않고 closing 클래스가 붙는 경우까지 안전망
  try{
    const modalEl=docEl('modal');
    if(modalEl && typeof MutationObserver==='function'){
      new MutationObserver(function(){
        if(modalEl.classList.contains('closing') && trackedVideoEls.size){
          try{ api.stopPlayingVideos(); }catch(_){ }
        }
      }).observe(modalEl,{attributes:true,attributeFilter:['class']});
    }
  }catch(_){ }
  // openModal을 우회해 innerHTML이 교체돼 동영상이 DOM에서 떨어져 나가는 경우까지 안전망
  try{
    const cardEl=docEl('modalCard');
    if(cardEl && typeof MutationObserver==='function'){
      new MutationObserver(function(){
        if(!trackedVideoEls.size) return;
        for(const v of [...trackedVideoEls]){
          if(v && v.isConnected === false){ try{ api.stopPlayingVideos(); }catch(_){ } break; }
        }
      }).observe(cardEl,{childList:true,subtree:true});
    }
  }catch(_){ }
  window.addEventListener('pagehide',function(){ try{ api.stopPlayingVideos(); }catch(_){ } });

  /* ================================================================== *
   *  4) 뒤로가기 — 확대 뷰어 → 장문 선택모드 → 기존 체인
   * ================================================================== */
  const prevHandleNativeBack=window.handleNativeBack;
  window.handleNativeBack=function(){
    if(viewerOpen()){
      closeImageViewer();
      return 'handled';
    }
    if(cancelStorySelection()) return 'handled';
    return typeof prevHandleNativeBack==='function'?prevHandleNativeBack.apply(this,arguments):'exit';
  };

  document.addEventListener('click',function(e){
    if(!hasStorySelection()) return;
    const back=e.target?.closest?.('#studioWorkspaceBack');
    if(back){
      e.preventDefault();
      e.stopImmediatePropagation();
      cancelStorySelection();
    }
  },true);

  api.decorateStoryCards=decorateStoryCards;
  api.hasStorySelection=hasStorySelection;
  api.cancelStorySelection=cancelStorySelection;
  api.collectImageEntries=collectImageEntries;
  api.saveViewerCurrentImage=saveViewerCurrentImage;
  api.closeImageViewer=closeImageViewer;
  api.viewerState=()=>viewer?{itemId:viewer.itemId,index:viewer.index,scale:viewer.scale,tx:viewer.tx,ty:viewer.ty,count:viewer.entries.length,swipeDx:viewer.swipeDx||0,swipeAxis:viewer.swipeAxis||null}:null;
  api.tryAutoplay=api.tryVideoAutoplay;
  api.MAX_VIDEO_SECONDS=MAX_VIDEO_SECONDS;
  api.MAX_VIDEO_BYTES=MAX_VIDEO_BYTES;
  api.videoLimitNoteText=videoLimitNoteText;

  window.csMediaStoryV261=api;

  try{
    decorateStoryCards(docEl('storiesList')||document);
    patchVideoHeading();
  }catch(_){ }
})();
