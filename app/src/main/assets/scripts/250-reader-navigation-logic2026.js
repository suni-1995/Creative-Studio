
(function(){
 const card=document.getElementById('modalCard');
 if(!card)return;
 function arrange(){
  const reader=card.querySelector('.fix26P2Reader');
  if(!reader)return;
  const footer=reader.querySelector('.fix26P2Footer:not(.fix27CwReaderFooter)');
  if(!footer)return;
  let bar=reader.querySelector(':scope > .readerNavigation2026');
  if(!bar){bar=document.createElement('div');bar.className='readerNavigation2026';reader.appendChild(bar)}
  const nav=reader.querySelector('#fix28FolderReaderNav');
  if(nav){
   const buttons=[...nav.querySelectorAll('button')];
   if(buttons.length===2){buttons[0].dataset.readerNav='prev';buttons[1].dataset.readerNav='next';buttons.forEach(b=>bar.appendChild(b))}
   nav.remove();
  }
  for(const b of [...footer.querySelectorAll('button')]){
   if(b.textContent.trim()==='편집'){b.dataset.readerNav='edit';bar.appendChild(b)}
   if(b.textContent.trim()==='닫기'){b.dataset.readerNav='close';b.classList.add('readerClose2026');bar.appendChild(b)}
  }
  const find=k=>bar.querySelector('[data-reader-nav="'+k+'"]');
  for(const [kind,label] of [['prev','← 이전화'],['next','다음화 →']]){
   if(!find(kind)){const b=document.createElement('button');b.type='button';b.disabled=true;b.textContent=label;b.dataset.readerNav=kind;bar.appendChild(b)}
  }
  for(const kind of ['prev','edit','next','close']){const b=find(kind);if(b)bar.appendChild(b)}
 }
 let pending=false;
 const observer=new MutationObserver(()=>{
  if(pending)return;
  pending=true;
  requestAnimationFrame(()=>{pending=false;arrange()});
 });
 observer.observe(card,{childList:true,subtree:true});
 arrange();
})();
