
(function(){
 const base=window.openLongReader;if(typeof base!=='function')return;
 window.openLongReader=async function(){
   const r=await base.apply(this,arguments);
   requestAnimationFrame(()=>{
     const card=document.getElementById('modalCard');
     if(!card?.classList.contains('fix26P2ReaderCard'))return;
     const reader=card.querySelector('.fix26P2Reader'),paper=card.querySelector('.fix26P2Paper'),article=card.querySelector('.fix26P2Article');
     if(reader){reader.style.maxWidth='none';reader.style.width='100%';reader.style.paddingLeft='0';reader.style.paddingRight='0'}
     if(paper){paper.style.maxWidth='none';paper.style.width='100%';paper.style.marginLeft='0';paper.style.marginRight='0';paper.style.border='0';paper.style.borderRadius='0';paper.style.background='transparent';paper.style.boxShadow='none'}
     if(article){article.style.width='100%';article.style.maxWidth='none';article.style.paddingLeft='10px';article.style.paddingRight='10px'}
   });
   return r;
 };
})();
