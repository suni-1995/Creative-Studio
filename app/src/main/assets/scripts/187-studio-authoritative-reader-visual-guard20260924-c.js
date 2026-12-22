
(function(){
  function enforceReader(){
    const reader=document.querySelector('#modal:not(.hidden) .fix26P2Reader');
    if(!reader)return;
    const paper=reader.querySelector('.fix26P2Paper'), article=reader.querySelector('.fix26P2Article');
    reader.style.setProperty('max-width','none','important');
    reader.style.setProperty('width','100%','important');
    reader.style.setProperty('padding-left','0','important');
    reader.style.setProperty('padding-right','0','important');
    if(paper){
      for(const [k,v] of [['width','100%'],['max-width','none'],['margin-left','0'],['margin-right','0'],['padding','0'],['border','0'],['border-radius','0'],['box-shadow','none'],['background','transparent'],['overflow','visible']]) paper.style.setProperty(k,v,'important');
    }
    if(article){
      for(const [k,v] of [['width','100%'],['max-width','none'],['margin','0'],['padding','8px 4px 28px'],['border','0'],['border-radius','0'],['box-shadow','none'],['background','transparent']]) article.style.setProperty(k,v,'important');
    }
  }
  new MutationObserver(()=>requestAnimationFrame(enforceReader)).observe(document.getElementById('modal')||document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  document.addEventListener('click',()=>requestAnimationFrame(enforceReader),true);
})();
