
(function(){
  const __renderTimelineFix24DiaryBulk=renderTimeline;
  renderTimeline=async function(){
    const r=await __renderTimelineFix24DiaryBulk();
    if(currentProjectType()!=='diary')return r;
    const host=document.getElementById('timelineList');if(!host)return r;
    host.querySelectorAll('.diaryTimelineItem').forEach(el=>{
      const raw=el.getAttribute('onclick')||'';
      let m=raw.match(/viewDiaryTimelineEntry\('([^']+)'\)/);
      if(m){
        el.dataset.bulkKind='timeline';
        el.dataset.bulkId=m[1];
        el.classList.add('bulkSelectable');
        return;
      }
      m=raw.match(/newTimeline\('([^']+)'\)/);
      if(!m)return;
      try{
        const x=decodeObj(m[1]);
        if(!x?.id)return;
        el.dataset.bulkKind='timeline';
        el.dataset.bulkId=x.id;
        el.classList.add('bulkSelectable');
      }catch(_){ }
    });
    setTimeout(()=>decorateBulkSelectable(host),0);
    return r;
  };
})();
