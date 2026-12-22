
// ===== FIX26 6차 개선: 본문 입력은 전체화면에서, 편집창 본문은 선택/서식 전용 =====
(function(){
  const style=document.createElement('style');style.id='fix26Test6WritingInputUXStyle';style.textContent=`
    .fix26ExpandBodyBtn.fix26ContentInputBtn{
      width:100%;min-height:48px;margin:10px 0 9px;padding:12px 14px;
      border:1px solid color-mix(in srgb,var(--theme) 48%,var(--line))!important;
      border-radius:14px!important;background:color-mix(in srgb,var(--theme) 12%,var(--card))!important;
      color:var(--theme)!important;font-size:15px!important;font-weight:900!important;
      box-shadow:0 5px 16px color-mix(in srgb,var(--theme) 10%,transparent);
    }
    .fix26SelectionOnlyEditor{cursor:text;caret-color:transparent!important;user-select:text;-webkit-user-select:text;touch-action:auto}
    .fix26SelectionOnlyEditor:focus{outline:1px solid color-mix(in srgb,var(--theme) 34%,var(--line));outline-offset:-1px}
  `;document.head.appendChild(style);

  function blockDirectEditing(ed){
    if(!ed)return;
    ed.classList.add('fix26SelectionOnlyEditor');
    ed.setAttribute('inputmode','none');
    ed.setAttribute('virtualkeyboardpolicy','manual');
    ed.setAttribute('autocomplete','off');
    ed.setAttribute('aria-label','본문 선택 영역. 내용 입력은 위의 내용 입력하기 버튼을 이용해 주세요.');
    if(ed.dataset.fix26SelectionOnly==='1')return;
    ed.dataset.fix26SelectionOnly='1';
    ed.addEventListener('beforeinput',e=>{
      const t=String(e.inputType||'');
      if(!t || t.startsWith('insert') || t.startsWith('delete') || t==='historyUndo' || t==='historyRedo') e.preventDefault();
    },true);
    ed.addEventListener('paste',e=>e.preventDefault(),true);
    ed.addEventListener('drop',e=>e.preventDefault(),true);
    ed.addEventListener('keydown',e=>{
      // 물리 키보드 입력도 막되, 선택/복사 단축키는 유지합니다.
      if(e.ctrlKey||e.metaKey){const k=String(e.key||'').toLowerCase();if(['a','c'].includes(k))return}
      if(!['Shift','Control','Meta','Alt','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))e.preventDefault();
    },true);
  }

  function polishEditor(editorId){
    const ed=document.getElementById(editorId);if(!ed)return;
    blockDirectEditing(ed);
    const btn=document.getElementById('fix26ExpandBtn_'+editorId);
    if(btn){
      btn.textContent='✍ 내용 입력하기';
      btn.classList.add('fix26ContentInputBtn');
      // 서식 도구 아래, 실제 본문 상자 바로 위에 배치합니다.
      ed.insertAdjacentElement('beforebegin',btn);
      if(btn.dataset.fix26HeadingHook!=='1'){
        btn.dataset.fix26HeadingHook='1';
        btn.addEventListener('click',()=>setTimeout(()=>{
          const h=document.querySelector('#fix26WritingExpand .fix26WritingExpandHead b');
          if(h)h.textContent='내용 입력하기';
        },0));
      }
    }
  }

  function latePolish(editorId){
    [190,320,520].forEach(ms=>setTimeout(()=>polishEditor(editorId),ms));
  }

  const storyBase=window.newStory;
  window.newStory=async function(...args){const r=await storyBase.apply(this,args);latePolish('tbody');return r};
  const serialBase=window.newSerial;
  window.newSerial=async function(...args){const r=await serialBase.apply(this,args);latePolish('serialBody');return r};
})();
