
(function(){
  function collapseCharacterRelationPicker(){
    const card=document.getElementById('modalCard');
    if(!card||card.querySelector('details.uiux1v10RelationBox'))return;
    const box=[...card.querySelectorAll('.linkedBox')].find(el=>el.tagName!=='DETAILS'&&el.querySelector(':scope > b')?.textContent.trim()==='관계도 / 소속');
    if(!box)return;
    const details=document.createElement('details');
    details.className='linkedBox uiux1v10RelationBox';
    const summary=document.createElement('summary');
    summary.innerHTML='<span><b>관계도 / 소속</b><span class="meta" style="margin-left:8px">탭하여 열기</span></span>';
    const body=document.createElement('div');
    body.className='uiux1v10RelationBody';
    [...box.childNodes].forEach(node=>{
      if(node.nodeType===1&&node.matches?.(':scope > b'))return;
      body.appendChild(node);
    });
    details.append(summary,body);
    box.replaceWith(details);
  }
  const prev=window.newCharacter;
  if(typeof prev==='function'){
    window.newCharacter=async function(){
      const r=await prev.apply(this,arguments);
      collapseCharacterRelationPicker();
      return r;
    };
  }
})();
