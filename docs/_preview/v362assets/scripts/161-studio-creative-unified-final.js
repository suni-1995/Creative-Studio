
(function(){
  // Re-run the idempotent migration after all legacy data adapters have initialized.
  studioUnifyCreativeData(db);
  try{persist()}catch(e){console.error('Creative type migration was not persisted',e);}
  const originalQuote=window.openSnsQuote;
  window.openSnsQuote=function(kind,id){
    const row=(db[kind]||[]).find(x=>x.id===id);
    if(row&&!studioCanReferenceProject(row.project))return alert('잠긴 프로젝트의 자료는 해당 프로젝트에서 확인해 주세요.');
    return originalQuote?.apply(this,arguments);
  };
  const priorText=buildTxt;
  buildTxt=function(pid){
    let result=priorText.apply(this,arguments);
    if(!studioCreativeType((db.projects||[]).find(p=>p.id===pid)?.projectType))return result;
    for(const [kind,label] of [['sseol','썰'],['sns','SNS']]){
      const threads=(db.socialThreads||[]).filter(t=>t.project===pid&&studioSocialScope(t)===kind);
      if(!threads.length)continue;
      result+='\n\n['+label+' '+threads.length+'개 타래]\n';
      for(const t of threads){
        result+='\n# '+(t.name||'타래')+'\n';
        for(const p of (db.socialPosts||[]).filter(x=>x.project===pid&&x.threadId===t.id).sort((a,b)=>(a.created||0)-(b.created||0)))result+=(p.text||'')+'\n'+(p.quote?'[인용 자료]\n':'');
      }
    }
    const rooms=(db.snsChatRooms||[]).filter(t=>t.project===pid);
    if(rooms.length)result+='\n\n[채팅 소설 '+rooms.length+'개]\n'+rooms.map(t=>'\n# '+(t.name||'채팅 소설')+'\n'+(db.snsChatMessages||[]).filter(m=>m.project===pid&&m.roomId===t.id).sort((a,b)=>(a.created||0)-(b.created||0)).map(m=>(m.side==='narration'?'설명':m.characterName||'캐릭터')+': '+(m.text||'')).join('\n')).join('\n');
    return result;
  };
  renderAll();
})();
