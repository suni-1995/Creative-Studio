
(function(){
 'use strict';
 const nav=document.getElementById('studioBottomNav');
 const br=document.getElementById('studioBreakroom');
 if(!nav||!br)return;
 function repairNav(){
   if(br.classList.contains('hidden')){document.body.classList.remove('studioBreakroomActive');nav.style.removeProperty('display')}
 }
 document.addEventListener('click',function(e){
   if(e.target.closest('#studioBottomNav [data-studio-nav]')) repairNav();
 },true);
 const oldBack=window.handleNativeBack;
 window.handleNativeBack=function(){
   if(!br.classList.contains('hidden')){
     const back=br.querySelector('[data-br-back]');
     if(back){back.click();return 'handled'}
   }
   repairNav();
   return typeof oldBack==='function'?oldBack():'exit';
 };
 new MutationObserver(repairNav).observe(br,{attributes:true,attributeFilter:['class']});
})();
