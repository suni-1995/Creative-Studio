
(function(){
 const types=new Set(['general','advanced','short']);
 function apply(kind){
  if(!types.has(currentProjectType())||!['stories','serials'].includes(kind))return;
  const card=document.getElementById('modalCard');
  if(!card||card.classList.contains('hidden')||card.classList.contains('fix26P2ReaderCard'))return;
  const foot=card.querySelector('.stack > .detailFooter');
  if(!foot||foot.classList.contains('studioLongPreviewActions'))return;
  const buttons=Array.from(foot.querySelectorAll(':scope > button'));
  const get=label=>buttons.find(b=>b.textContent.trim()===label);
  const read=get('읽기'),edit=get('수정'),pdf=get('PDF'),txt=get('TXT'),copy=get('복사');
  if(!read||!edit||!pdf||!txt||!copy)return;
  foot.replaceChildren(read,edit,pdf,txt,copy);
  foot.classList.add('studioLongPreviewActions');
  // Existing preview footer has a three-column inline grid rule; override it explicitly.
  foot.style.setProperty('display','grid','important');
  foot.style.setProperty('grid-template-columns','repeat(6,minmax(0,1fr))','important');
  foot.style.setProperty('grid-auto-flow','row','important');
  [read,edit,pdf,txt,copy].forEach((button,index)=>button.style.setProperty('grid-column',index<2?'span 3':'span 2','important'));
  card.appendChild(foot);
  const top=card.querySelector(':scope > .modalBottomScrollTop');
  if(top)card.appendChild(top);
 }
 const oldDoc=window.viewDoc;
 window.viewDoc=async function(kind){const result=await oldDoc.apply(this,arguments);if(kind==='stories')setTimeout(()=>apply(kind),90);return result};
 const oldSerial=window.viewSerial;
 window.viewSerial=function(){const result=oldSerial.apply(this,arguments);setTimeout(()=>apply('serials'),90);return result};
})();
