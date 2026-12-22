
(function(){
  // Android WebView의 contenteditable 기본 insertParagraph가 긴 본문에서
  // caret visibility를 맞추며 스크롤을 2~3줄 위로 재배치하는 현상을 피합니다.
  // 줄바꿈만 앱이 직접 삽입하고, 그 외 입력은 WebView 기본 동작을 유지합니다.
  const style=document.createElement('style');
  style.id='fix26ExpandedWritingAndroidEnterFinalStyle';
  style.textContent='.fix26WritingExpandEditor{overflow-anchor:none!important;}';
  document.head.appendChild(style);

  function placeAfter(node){
    const sel=window.getSelection();
    if(!sel)return;
    const r=document.createRange();
    r.setStartAfter(node);r.collapse(true);
    sel.removeAllRanges();sel.addRange(r);
  }

  function insertStableNewline(ed){
    const sel=window.getSelection();
    if(!sel||!sel.rangeCount)return false;
    const range=sel.getRangeAt(0);
    if(!ed.contains(range.startContainer))return false;

    const oldTop=ed.scrollTop;
    const oldLeft=ed.scrollLeft;
    range.deleteContents();

    // white-space:pre-wrap 이므로 실제 개행 문자를 넣으면 화면/저장 모두 줄바꿈으로 유지됩니다.
    const nl=document.createTextNode('\n');
    range.insertNode(nl);
    placeAfter(nl);

    // 기본 insertParagraph를 사용하지 않았으므로 WebView의 자동 스크롤 재배치를 피할 수 있습니다.
    ed.scrollTop=oldTop;ed.scrollLeft=oldLeft;
    requestAnimationFrame(()=>{ed.scrollTop=oldTop;ed.scrollLeft=oldLeft});

    try{
      ed.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertLineBreak',data:null}));
    }catch(_){ed.dispatchEvent(new Event('input',{bubbles:true}))}
    return true;
  }

  function install(ed){
    if(!ed||ed.dataset.fix26AndroidEnterFinal==='1')return;
    ed.dataset.fix26AndroidEnterFinal='1';

    // 모바일 소프트키보드는 keydown 없이 beforeinput만 보내는 경우가 많아
    // insertParagraph / insertLineBreak를 여기서 직접 처리합니다.
    ed.addEventListener('beforeinput',e=>{
      if(e.inputType!=='insertParagraph'&&e.inputType!=='insertLineBreak')return;
      e.preventDefault();
      insertStableNewline(ed);
    },true);

    // 물리 키보드/일부 WebView에서 beforeinput이 오지 않는 경우의 보조 경로.
    ed.addEventListener('keydown',e=>{
      if(e.key!=='Enter'||e.isComposing)return;
      // beforeinput을 정상 지원하는 환경에서는 그 이벤트가 처리하게 둡니다.
      if('onbeforeinput' in ed)return;
      e.preventDefault();
      insertStableNewline(ed);
    },true);
  }

  function scan(){install(document.getElementById('fix26WritingExpandEditor'))}
  const mo=new MutationObserver(scan);
  mo.observe(document.documentElement,{subtree:true,childList:true});
  setTimeout(scan,0);
})();
