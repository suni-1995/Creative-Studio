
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
  // 연재본 폴더(#fix28FolderReaderNav)와 장문 폴더(.fix19StoryReaderNav) 모두 같은 하단 이동 바에 붙인다.
  const nav=reader.querySelector('#fix28FolderReaderNav, .fix19StoryReaderNav');
  if(nav){
   const buttons=[...nav.querySelectorAll('button')];
   if(buttons.length===2){
    // 자리표시자(비활성) 버튼이 먼저 만들어져 있으면 실제 이동 버튼으로 교체한다.
    for(const k of ['prev','next'])bar.querySelectorAll('[data-reader-nav="'+k+'"]').forEach(b=>b.remove());
    buttons[0].dataset.readerNav='prev';buttons[1].dataset.readerNav='next';
    buttons[0].textContent='← 이전화';buttons[1].textContent='다음화 →';
    buttons.forEach(b=>bar.appendChild(b));
   }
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
