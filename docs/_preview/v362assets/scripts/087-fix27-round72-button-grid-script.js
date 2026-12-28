
(()=>{
  function isCreativeModal(card){
    if(!card)return false;
    return !!(card.querySelector('.fix27CwExportBar') || card.querySelector('.fix27CwReaderFooter') ||
      card.querySelector('[onclick*="saveCreativeWorkText("]') || card.querySelector('[onclick*="saveCreativeWorkImage("]') ||
      card.querySelector('[onclick*="openCreativeWorkReader("]') || card.querySelector('[onclick*="openCreativeWorkPreview("]'));
  }
  function arrangeCreativeButtons(){
    const card=document.getElementById('modalCard');
    if(!isCreativeModal(card))return;
    let exportBar=card.querySelector('.fix27CwExportBar');
    let footer=card.querySelector('.fix27CwReaderFooter') || [...card.querySelectorAll('.right')].pop();
    if(!footer)return;

    let grid=footer.querySelector(':scope > .fix27CwActionGrid');
    if(!grid){grid=document.createElement('div');grid.className='fix27CwActionGrid';footer.insertBefore(grid,footer.firstChild)}

    const buttons=[];
    if(exportBar) buttons.push(...exportBar.querySelectorAll(':scope > button'));
    buttons.push(...[...footer.children].filter(el=>el.tagName==='BUTTON'));
    const unique=[...new Set(buttons)];
    if(!unique.length)return;
    unique.forEach(btn=>grid.appendChild(btn));
    if(exportBar){exportBar.classList.add('fix27CwActionMerged');exportBar.remove()}
    footer.classList.add('fix27CwFooterMerged');
    grid.className='fix27CwActionGrid';
    const n=unique.length;
    grid.classList.add(n<=2?'cwCount2':n===3?'cwCount3':n===4?'cwCount4':n===5?'cwCount5':'cwCount6');
  }
  function schedule(){setTimeout(arrangeCreativeButtons,80);setTimeout(arrangeCreativeButtons,220)}
  ['openCreativeWorkText','openCreativeWorkImage','openCreativeWorkPreview','openCreativeWorkReader'].forEach(name=>{
    const base=window[name];if(typeof base!=='function')return;
    window[name]=function(){const r=base.apply(this,arguments);if(r&&typeof r.then==='function')return r.then(v=>{schedule();return v});schedule();return r};
  });
})();
