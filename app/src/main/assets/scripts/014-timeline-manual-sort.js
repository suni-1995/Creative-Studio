
(function(){
  window.timelineManualSortMode=false;

  function timelineLegacySorted(pid){
    return (db.timeline||[]).filter(x=>x.project===pid).slice().sort((x,y)=>{
      const ax=x.order===''||x.order==null?999999:Number(x.order), ay=y.order===''||y.order==null?999999:Number(y.order);
      return ax-ay || (x.updated||x.created||0)-(y.updated||y.created||0);
    });
  }
  function ensureSubDisplayOrder(parent){
    if(!parent||!Array.isArray(parent.subEvents)) return false;
    let changed=false;
    parent.subEvents.forEach((s,i)=>{if(!Number.isFinite(Number(s.displayOrder))){s.displayOrder=i;changed=true}});
    parent.subEvents.sort((a,b)=>Number(a.displayOrder)-Number(b.displayOrder)||(a.created||0)-(b.created||0));
    parent.subEvents.forEach((s,i)=>{if(Number(s.displayOrder)!==i){s.displayOrder=i;changed=true}});
    return changed;
  }
  function ensureTimelineDisplayOrder(pid=currentProjectId){
    if(!pid) return false;
    const arr=(db.timeline||[]).filter(x=>x.project===pid);
    if(!arr.length) return false;
    let changed=false;
    const legacy=timelineLegacySorted(pid);
    let max=-1;
    for(const x of arr) if((x.displayOrder!==null&&x.displayOrder!==undefined&&x.displayOrder!==''&&Number.isFinite(Number(x.displayOrder)))) max=Math.max(max,Number(x.displayOrder));
    if(arr.every(x=>!(x.displayOrder!==null&&x.displayOrder!==undefined&&x.displayOrder!==''&&Number.isFinite(Number(x.displayOrder))))){
      legacy.forEach((x,i)=>{x.displayOrder=i;changed=true});
    }else{
      for(const x of legacy) if(!(x.displayOrder!==null&&x.displayOrder!==undefined&&x.displayOrder!==''&&Number.isFinite(Number(x.displayOrder)))){x.displayOrder=++max;changed=true}
    }
    const sorted=arr.slice().sort((a,b)=>Number(a.displayOrder)-Number(b.displayOrder)||(a.created||0)-(b.created||0));
    sorted.forEach((x,i)=>{if(Number(x.displayOrder)!==i){x.displayOrder=i;changed=true}; if(ensureSubDisplayOrder(x))changed=true});
    return changed;
  }
  function orderedTimeline(pid=currentProjectId){
    ensureTimelineDisplayOrder(pid);
    return (db.timeline||[]).filter(x=>x.project===pid).slice().sort((a,b)=>Number(a.displayOrder)-Number(b.displayOrder)||(a.created||0)-(b.created||0));
  }
  function syncTimelineArrayOrder(pid=currentProjectId){
    const indices=[];
    (db.timeline||[]).forEach((x,i)=>{if(x.project===pid)indices.push(i)});
    const ordered=orderedTimeline(pid);
    indices.forEach((idx,i)=>{if(ordered[i])db.timeline[idx]=ordered[i]});
  }
  function renumberTimeline(pid=currentProjectId){
    orderedTimeline(pid).forEach((x,i)=>x.displayOrder=i);
    syncTimelineArrayOrder(pid);
  }
  function renumberSubs(parent){
    if(!parent||!Array.isArray(parent.subEvents)) return;
    parent.subEvents.sort((a,b)=>Number(a.displayOrder)-Number(b.displayOrder)||(a.created||0)-(b.created||0));
    parent.subEvents.forEach((s,i)=>s.displayOrder=i);
  }
  function timelineIdFromCard(el){
    const s=String(el?.getAttribute('onclick')||'');
    return s.match(/['\"]timeline['\"]\s*,\s*['\"]([^'\"]+)['\"]/)?.[1] || el?.dataset?.bulkId || '';
  }
  function insertOptionsHtml(excludeId=''){
    const arr=orderedTimeline().filter(x=>x.id!==excludeId);
    return `<option value="">맨 뒤에 추가</option>`+arr.map(x=>`<option value="${esc(x.id)}">${esc(x.title||'제목 없음')} 바로 뒤</option>`).join('');
  }
  function subInsertOptionsHtml(parent,excludeId=''){
    ensureSubDisplayOrder(parent);
    const arr=(parent.subEvents||[]).filter(x=>x.id!==excludeId);
    return `<option value="">맨 뒤에 추가</option>`+arr.map(x=>`<option value="${esc(x.id)}">${esc(x.title||'세부 사건')} 바로 뒤</option>`).join('');
  }
  function applyMainInsert(id,afterId){
    const item=getDoc('timeline',id); if(!item)return;
    const arr=orderedTimeline(item.project).filter(x=>x.id!==id);
    let at=arr.length;
    if(afterId){const i=arr.findIndex(x=>x.id===afterId); if(i>=0)at=i+1}
    arr.splice(at,0,item);
    arr.forEach((x,i)=>x.displayOrder=i);
    syncTimelineArrayOrder(item.project);
  }
  function applySubInsert(parent,subId,afterId){
    if(!parent)return;
    ensureSubDisplayOrder(parent);
    const sub=(parent.subEvents||[]).find(x=>x.id===subId); if(!sub)return;
    const arr=parent.subEvents.filter(x=>x.id!==subId);
    let at=arr.length;
    if(afterId){const i=arr.findIndex(x=>x.id===afterId); if(i>=0)at=i+1}
    arr.splice(at,0,sub); parent.subEvents=arr; renumberSubs(parent);
  }

  window.moveTimelineManual=function(id,dir){
    const item=getDoc('timeline',id); if(!item)return;
    const arr=orderedTimeline(item.project),i=arr.findIndex(x=>x.id===id),j=i+Number(dir);
    if(i<0||j<0||j>=arr.length)return;
    [arr[i],arr[j]]=[arr[j],arr[i]]; arr.forEach((x,n)=>x.displayOrder=n); syncTimelineArrayOrder(item.project); persist(); renderTimeline();
  };
  window.moveTimelineSubManual=function(parentId,subId,dir){
    const parent=getDoc('timeline',parentId); if(!parent)return;
    ensureSubDisplayOrder(parent); const arr=parent.subEvents||[],i=arr.findIndex(x=>x.id===subId),j=i+Number(dir);
    if(i<0||j<0||j>=arr.length)return;
    [arr[i],arr[j]]=[arr[j],arr[i]]; arr.forEach((x,n)=>x.displayOrder=n); parent.updated=Date.now(); persist(); renderTimeline();
  };
  window.toggleTimelineManualSort=function(){
    timelineManualSortMode=!timelineManualSortMode;
    renderTimeline();
  };

  function ensureSortButton(){
    const host=document.getElementById('projectTimeline'); if(!host)return;
    const toolbar=host.querySelector(':scope > .toolbar'); if(!toolbar)return;
    let btn=document.getElementById('timelineManualSortBtn');
    if(!btn){btn=document.createElement('button');btn.id='timelineManualSortBtn';btn.type='button';btn.onclick=toggleTimelineManualSort;toolbar.appendChild(btn)}
    btn.textContent=timelineManualSortMode?'정렬 완료':'직접 정렬';
    btn.classList.toggle('primary',timelineManualSortMode);
  }
  function decorateManualSort(){
    const list=document.getElementById('timelineList'); if(!list)return;
    ensureSortButton();
    list.classList.toggle('timelineSortMode',timelineManualSortMode);
    list.parentElement?.querySelector('.timelineSortNotice')?.remove();
    if(timelineManualSortMode){
      const n=document.createElement('div');n.className='timelineSortNotice';n.textContent='↑ ↓ 버튼으로 표시 순서만 바꿉니다. 날짜와 내용은 변경되지 않습니다.';list.before(n);
    }
    const arr=orderedTimeline();
    const map=new Map(arr.map((x,i)=>[x.id,i]));
    const line=list.querySelector('.timelineLine');
    if(line){
      const cards=[...line.querySelectorAll(':scope > .timelineItem')];
      cards.sort((a,b)=>(map.get(timelineIdFromCard(a))??999999)-(map.get(timelineIdFromCard(b))??999999)).forEach(c=>line.appendChild(c));
    }
    list.querySelectorAll('.timelineItem').forEach(card=>{
      card.querySelector('.timelineOrderControls')?.remove(); card.querySelector('.timelineSubSortBox')?.remove();
      if(!timelineManualSortMode)return;
      const id=timelineIdFromCard(card),idx=map.get(id),item=getDoc('timeline',id); if(!item||idx==null)return;
      card.removeAttribute('onclick');
      const c=document.createElement('div');c.className='timelineOrderControls';c.innerHTML=`<span class="meta">상위 타임라인 ${idx+1} / ${arr.length}</span><div class="orderButtons"><button type="button" ${idx===0?'disabled':''} onclick="event.stopPropagation();moveTimelineManual('${id}',-1)">↑</button><button type="button" ${idx===arr.length-1?'disabled':''} onclick="event.stopPropagation();moveTimelineManual('${id}',1)">↓</button></div>`;card.prepend(c);
      ensureSubDisplayOrder(item);
      if((item.subEvents||[]).length){
        const box=document.createElement('div');box.className='timelineSubSortBox';
        box.innerHTML=`<div class="timelineSubSortHead">세부 타임라인 순서</div>`+(item.subEvents||[]).map((s,si)=>`<div class="timelineSubSortRow"><div class="timelineSubSortRowTitle">${esc(s.title||'세부 사건')}</div><div class="timelineSubSortButtons"><button type="button" ${si===0?'disabled':''} onclick="event.stopPropagation();moveTimelineSubManual('${id}','${s.id}',-1)">↑</button><button type="button" ${si===item.subEvents.length-1?'disabled':''} onclick="event.stopPropagation();moveTimelineSubManual('${id}','${s.id}',1)">↓</button></div></div>`).join('');
        card.appendChild(box);
      }
    });
  }

  const __renderTimelineOrderFix24=renderTimeline;
  renderTimeline=async function(){
    const changed=ensureTimelineDisplayOrder(currentProjectId); if(changed){syncTimelineArrayOrder(currentProjectId);persist()}
    await __renderTimelineOrderFix24(); decorateManualSort();
  };

  const __viewDocOrderFix24=viewDoc;
  viewDoc=async function(kind,id){
    if(kind==='timeline'){const x=getDoc('timeline',id);if(x){if(ensureSubDisplayOrder(x))persist()}}
    return await __viewDocOrderFix24(kind,id);
  };

  const __newTimelineOrderFix24=newTimeline;
  newTimeline=async function(t){
    await __newTimelineOrderFix24(t);
    if(['diary','memo','ledger'].includes(currentProjectType()))return;
    const card=document.getElementById('modalCard'); if(!card)return;
    const save=[...card.querySelectorAll('button')].find(b=>String(b.getAttribute('onclick')||'').startsWith('saveTimeline('));
    const id=String(save?.getAttribute('onclick')||'').match(/'([^']+)'/)?.[1]; if(!id)return;
    const exists=!!getDoc('timeline',id); if(exists||document.getElementById('timelineInsertAfter'))return;
    ensureTimelineDisplayOrder(currentProjectId);
    const box=document.createElement('div');box.className='timelineInsertBox';box.innerHTML=`<label for="timelineInsertAfter">추가 위치</label><select id="timelineInsertAfter">${insertOptionsHtml(id)}</select><div class="meta">필요하면 기존 타임라인 바로 뒤에 새 항목을 넣을 수 있습니다.</div>`;
    const note=card.querySelector('.timelineSubNote'),foot=card.querySelector('.stack>.right:last-child');
    (note||foot)?.before(box); try{syncAppSelect(document.getElementById('timelineInsertAfter'))}catch(_){ }
  };

  const __saveTimelineOrderFix24=saveTimeline;
  saveTimeline=async function(id){
    const wasNew=!getDoc('timeline',id),after=document.getElementById('timelineInsertAfter')?.value||'';
    await __saveTimelineOrderFix24(id);
    const item=getDoc('timeline',id); if(!item)return;
    ensureTimelineDisplayOrder(item.project);
    if(wasNew)applyMainInsert(id,after); else renumberTimeline(item.project);
    persist(); renderTimeline();
  };

  if(window.openTimelineSubeventEditor){
    const __openTimelineSubOrderFix24=openTimelineSubeventEditor;
    window.openTimelineSubeventEditor=function(parentId,subId=''){
      const parent=getDoc('timeline',parentId); if(parent)ensureSubDisplayOrder(parent);
      __openTimelineSubOrderFix24(parentId,subId);
      if(subId)return;
      const card=document.getElementById('modalCard'); if(!card||document.getElementById('timelineSubInsertAfter'))return;
      const box=document.createElement('div');box.className='timelineInsertBox';box.innerHTML=`<label for="timelineSubInsertAfter">추가 위치</label><select id="timelineSubInsertAfter">${subInsertOptionsHtml(parent,'')}</select><div class="meta">필요하면 기존 세부 사건 바로 뒤에 넣을 수 있습니다.</div>`;
      const foot=card.querySelector('.stack>.right:last-child'); foot?.before(box); try{syncAppSelect(document.getElementById('timelineSubInsertAfter'))}catch(_){ }
    };
    const __saveTimelineSubOrderFix24=saveTimelineSubevent;
    window.saveTimelineSubevent=function(parentId,subId){
      const parent=getDoc('timeline',parentId),wasNew=!!parent&&!((parent.subEvents||[]).some(s=>s.id===subId)),after=document.getElementById('timelineSubInsertAfter')?.value||'';
      __saveTimelineSubOrderFix24(parentId,subId);
      const p=getDoc('timeline',parentId); if(!p)return;
      ensureSubDisplayOrder(p); if(wasNew)applySubInsert(p,subId,after); else renumberSubs(p); persist(); renderTimeline(); viewDoc('timeline',parentId);
    };
  }

  ensureTimelineDisplayOrder(currentProjectId);
})();
