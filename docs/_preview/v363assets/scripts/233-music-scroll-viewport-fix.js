
(function(){
 function fitMusic(){
  var page=document.querySelector('#music:not(.hidden) .musicPage');
  if(!page)return;
  var nav=document.querySelector('.bottomNav, #bottomNav, .studioBottomNav, .appBottomNav');
  var bottom=nav&&nav.getBoundingClientRect().top>0?nav.getBoundingClientRect().top:window.innerHeight-88;
  var top=page.getBoundingClientRect().top;
  page.style.setProperty('height',Math.max(260,bottom-top-8)+'px','important');
 }
 window.addEventListener('resize',fitMusic);
 document.addEventListener('click',function(){requestAnimationFrame(fitMusic)},true);
 document.addEventListener('visibilitychange',fitMusic);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fitMusic);
 else fitMusic();
})();
