
(function(){
  const LARGE_PASTE=20000;
  const SAFE_PREVIEW=8000;
  let largeMode=false;
  let largeText='';

  function blockLegacyDraftEvents(el){
    if(!el)return;
    for(const ev of ['input','change']) el.addEventListener(ev,e=>e.stopPropagation(),false);
  }
  function setNotice(text){
    const n=document.getElementById('cwLargePasteNotice');if(!n)return;
    n.textContent=text||'';n.classList.toggle('show',!!text);
  }
  function enterLargeMode(fullText,message){
    largeMode=true;largeText=String(fullText||'');window.__fix27CwTextBuffer=largeText;
    const ta=document.getElementById('cwWritingArea');if(!ta)return;
    ta.value=largeText.slice(0,SAFE_PREVIEW);ta.readOnly=true;ta.classList.add('fix27LargePastePreview');
    setNotice(message||`대용량 본문 ${largeText.length.toLocaleString()}자를 보관했습니다. 앱 안정성을 위해 앞 ${SAFE_PREVIEW.toLocaleString()}자만 표시합니다. ‘적용’을 누르면 전체 내용이 저장 대상으로 넘어갑니다.`);
  }

  window.openCreativeWorkWriting=function(){
    document.getElementById('creativeWorkFullscreen')?.remove();
    largeMode=false;largeText='';
    const current=String(window.__fix27CwTextBuffer||'');
    const layer=document.createElement('div');layer.className='creativeWorkFullscreen';layer.id='creativeWorkFullscreen';
    layer.innerHTML=`<div class="toolbar"><b>내용 입력하기</b><span class="meta">긴 글 입력용 · 자동저장 없음</span></div><div id="cwLargePasteNotice" class="fix27CwPasteNotice"></div><textarea id="cwWritingArea" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea><div class="right"><button type="button" onclick="document.getElementById('creativeWorkFullscreen')?.remove()">취소</button><button class="primary" type="button" onclick="applyCreativeWorkWriting()">적용</button></div>`;
    document.body.appendChild(layer);
    const ta=document.getElementById('cwWritingArea');blockLegacyDraftEvents(ta);
    if(current.length>=LARGE_PASTE){
      enterLargeMode(current,`기존 대용량 본문 ${current.length.toLocaleString()}자를 불러왔습니다. 안정성을 위해 앞 ${SAFE_PREVIEW.toLocaleString()}자만 표시합니다. 전체 본문은 그대로 보관 중입니다.`);
    }else ta.value=current;

    ta.addEventListener('paste',function(e){
      let clip='';try{clip=e.clipboardData?.getData('text/plain')||''}catch(_){clip=''}
      if(!clip || clip.length<LARGE_PASTE)return;
      e.preventDefault();e.stopImmediatePropagation();
      const base=largeMode?largeText:String(ta.value||'');
      let start=base.length,end=base.length;
      if(!largeMode){try{start=ta.selectionStart??base.length;end=ta.selectionEnd??start}catch(_){}}
      const merged=base.slice(0,start)+clip+base.slice(end);
      enterLargeMode(merged,`대용량 붙여넣기 ${clip.length.toLocaleString()}자를 안전하게 받았습니다. 전체 본문은 ${merged.length.toLocaleString()}자이며, 화면에는 앞 ${SAFE_PREVIEW.toLocaleString()}자만 표시합니다.`);
    },true);

    requestAnimationFrame(()=>{try{if(!largeMode){ta.focus({preventScroll:true});if(ta.value.length<20000)ta.setSelectionRange(ta.value.length,ta.value.length)}}catch(_){}});
  };

  window.applyCreativeWorkWriting=function(){
    const ta=document.getElementById('cwWritingArea');if(!ta)return;
    window.__fix27CwTextBuffer=largeMode?String(largeText||''):String(ta.value||'');
    const body=document.getElementById('cwBody');
    if(body){const s=window.__fix27CwTextBuffer;body.textContent=s.length>4000?s.slice(0,4000)+`\n\n… 본문 ${s.length.toLocaleString()}자 · 전체 내용은 ‘내용 입력하기’에서 확인`:s;}
    const c=document.getElementById('cwBodyCount');if(c)c.textContent=window.__fix27CwTextBuffer.length.toLocaleString();
    const n=document.getElementById('cwLargeNotice');if(n)n.textContent=window.__fix27CwTextBuffer.length>4000?'대용량 본문은 편집창에서 일부만 미리 표시합니다. 저장되는 내용은 전체 본문입니다.':'';
    document.getElementById('creativeWorkFullscreen')?.remove();
  };
})();
