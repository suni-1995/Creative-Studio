
(function(){
  // 10차까지 Android WebView contenteditable의 Enter 스크롤 재배치가 남아 있어,
  // 실제 입력 전용 화면만 네이티브 textarea로 교체합니다.
  // 원 편집기의 선택/서식/주석/내부링크 영역은 기존 contenteditable을 그대로 유지합니다.
  const style=document.createElement('style');
  style.id='fix26ExpandedWritingTextareaFinalStyle';
  style.textContent=`
    .fix26WritingExpandTextarea{
      width:100%!important;height:100%!important;min-height:0!important;box-sizing:border-box!important;
      overflow-y:auto!important;overflow-x:hidden!important;resize:none!important;
      -webkit-overflow-scrolling:touch!important;overscroll-behavior:contain!important;
      padding:18px 16px!important;border:1px solid var(--line)!important;border-radius:17px!important;
      background:var(--card)!important;color:var(--ink)!important;font:inherit!important;
      font-size:16px!important;line-height:1.9!important;outline:none!important;
      white-space:pre-wrap!important;overflow-wrap:anywhere!important;word-break:break-word!important;
      caret-color:var(--ink)!important;
    }
    @media(min-width:760px){.fix26WritingExpandTextarea{padding:28px 30px!important;font-size:17px!important}}
  `;
  document.head.appendChild(style);

  function plainToHtml(text){
    return esc(String(text||'')).replace(/\r\n?/g,'\n').replace(/\n/g,'<br>');
  }
  function appendPlainKeepingOldHtml(src,suffix){
    if(!suffix)return;
    const frag=document.createDocumentFragment();
    const parts=String(suffix).replace(/\r\n?/g,'\n').split('\n');
    parts.forEach((part,i)=>{
      if(i)frag.appendChild(document.createElement('br'));
      if(part)frag.appendChild(document.createTextNode(part));
    });
    src.appendChild(frag);
  }

  function openTextareaWriting(editorId,kind){
    const src=document.getElementById(editorId);if(!src)return;
    document.getElementById('fix26WritingExpand')?.remove();

    const oldText=(src.innerText||'').replace(/\u00a0/g,' ').replace(/\r\n?/g,'\n');
    const ov=document.createElement('div');
    ov.id='fix26WritingExpand';ov.className='fix26WritingExpand';
    ov.innerHTML=`<div class="fix26WritingExpandHead"><b>내용 입력하기</b><span id="fix26WritingExpandCount"></span></div><textarea id="fix26WritingExpandTextarea" class="fix26WritingExpandTextarea" autocomplete="off" autocapitalize="sentences" spellcheck="false"></textarea><div class="fix26WritingExpandFoot"><button type="button" data-cancel>취소</button><button type="button" class="primary" data-save>저장</button></div>`;
    document.body.appendChild(ov);

    const ta=ov.querySelector('#fix26WritingExpandTextarea');
    const count=ov.querySelector('#fix26WritingExpandCount');
    ta.value=oldText;
    const upd=()=>count.textContent=`${ta.value.length.toLocaleString()}자`;
    upd();ta.addEventListener('input',upd);

    ov.querySelector('[data-cancel]').onclick=()=>ov.remove();
    ov.querySelector('[data-save]').onclick=()=>{
      const next=ta.value.replace(/\r\n?/g,'\n');
      if(next!==oldText){
        // 가장 흔한 장문 작성 패턴(기존 글 뒤에 이어쓰기)은 기존 서식을 보존합니다.
        if(next.startsWith(oldText)) appendPlainKeepingOldHtml(src,next.slice(oldText.length));
        else src.innerHTML=plainToHtml(next);
      }
      src.dispatchEvent(new Event('input',{bubbles:true}));
      if(kind==='serials'&&typeof updateSerialStats==='function')updateSerialStats();
      const cc=document.getElementById('charCount');
      if(kind==='stories'&&cc)cc.textContent=(src.innerText||'').length.toLocaleString();
      ov.remove();
      setTimeout(()=>src.scrollIntoView({block:'center'}),40);
    };

    setTimeout(()=>{
      ta.focus({preventScroll:true});
      const end=ta.value.length;ta.setSelectionRange(end,end);
      ta.scrollTop=ta.scrollHeight;
    },70);
  }

  // 기존 버튼의 closure onclick보다 먼저 가로채 새 textarea 입력 화면을 엽니다.
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button[id^="fix26ExpandBtn_"]');
    if(!btn)return;
    const editorId=btn.id.slice('fix26ExpandBtn_'.length);
    if(editorId!=='tbody'&&editorId!=='serialBody')return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    openTextareaWriting(editorId,editorId==='serialBody'?'serials':'stories');
  },true);

  window.fix26OpenExpandedWritingTextarea=openTextareaWriting;
})();
