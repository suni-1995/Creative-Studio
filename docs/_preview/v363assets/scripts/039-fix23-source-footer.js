
(function(){
  const __viewDocSourceFooterFix23=viewDoc;
  viewDoc=async function(kind,id){
    await __viewDocSourceFooterFix23(kind,id);
    if(kind!=='sources')return;
    const foot=document.querySelector('#modalCard .detailFooter');
    if(!foot)return;
    foot.classList.add('sourceDetailFooter');
    [...foot.children].forEach(el=>{
      if(el.tagName==='SPAN' && !el.textContent.trim())el.remove();
    });
  };

  const __pdfPrintCssCharacterFlowFix23=pdfPrintCss;
  pdfPrintCss=function(){return __pdfPrintCssCharacterFlowFix23()+`
    .projectEntry.isCharacter{border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;padding-left:0!important;padding-right:0!important;overflow:visible!important;break-before:auto!important;page-break-before:auto!important}
    .projectEntry.isCharacter + .projectEntry.isCharacter{break-before:page!important;page-break-before:always!important}
  `};
})();


// ===== fix23 hotfix: 빠른 메모/동영상 선택모드 + 선택 중 스크롤 =====
const __bulkLabelQuickVideoFix23=bulkLabel;
bulkLabel=function(kind){return {videos:'동영상',quickMemos:'빠른 메모'}[kind]||__bulkLabelQuickVideoFix23(kind)};
const __kindLabelQuickVideoFix23=kindLabel;
kindLabel=function(kind){return {videos:'동영상',quickMemos:'빠른 메모'}[kind]||__kindLabelQuickVideoFix23(kind)};

const __renderQuickMemosBulkFix23=renderQuickMemos;
renderQuickMemos=function(){
  const r=__renderQuickMemosBulkFix23();
  // 메모장 전용 화면은 기존 장식 로직을 사용하고, 일반 프로젝트의 빠른 메모 카드만 보강합니다.
  if(currentProjectType()!=='memo'){
    const arr=(db.quickMemos||[]).filter(x=>x.project===currentProjectId).sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));
    document.querySelectorAll('#projectQuickMemos .quickMemoCard').forEach((el,i)=>{const x=arr[i];if(!x)return;el.dataset.bulkKind='quickMemos';el.dataset.bulkId=x.id;el.classList.add('bulkSelectable')});
  }
  return r;
};

const __renderVideosBulkFix23=renderVideos;
renderVideos=async function(){
  const r=await __renderVideosBulkFix23();
  if(isAdvancedProject()){
    const arr=listData('videos',['title','tags','note','fileName']);
    document.querySelectorAll('#videosList .videoCard').forEach((el,i)=>{const x=arr[i];if(!x)return;el.dataset.bulkKind='videos';el.dataset.bulkId=x.id;el.classList.add('bulkSelectable')});
  }
  return r;
};

// selection mode must not disable page scrolling on mobile.
const bulkScrollStyle=document.createElement('style');
bulkScrollStyle.textContent=`
body.bulkSelecting{overflow-y:auto!important;touch-action:pan-y!important}
body.bulkSelecting .bulkSelectable{touch-action:pan-y!important}
body.bulkSelecting .subsec,body.bulkSelecting #projectView{touch-action:pan-y!important}
`;
document.head.appendChild(bulkScrollStyle);
