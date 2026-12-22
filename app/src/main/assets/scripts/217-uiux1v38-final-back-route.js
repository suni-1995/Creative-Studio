
(function(){
  'use strict';
  const previousBack=window.handleNativeBack;
  window.handleNativeBack=function(){
    const modal=document.getElementById('modal');
    if(modal&&!modal.classList.contains('hidden')){
      return typeof previousBack==='function'?previousBack():'handled';
    }
    const br=document.getElementById('studioBreakroom');
    if(br&&!br.classList.contains('hidden')){
      const back=br.querySelector('[data-br-back]');
      if(back){back.click();return 'handled';}
      return 'handled';
    }
    const more=document.getElementById('studioMore');
    if(more&&!more.classList.contains('hidden')){
      const homeBtn=document.querySelector('#studioBottomNav [data-studio-nav="home"]');
      if(homeBtn){homeBtn.click();return 'handled';}
    }
    return typeof previousBack==='function'?previousBack():'exit';
  };
})();
