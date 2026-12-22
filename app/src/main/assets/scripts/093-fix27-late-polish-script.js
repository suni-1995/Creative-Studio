
(function(){
  /* 잠금 설정 화면에서는 4자리 숫자를 그대로 보여 주고,
     프로젝트 진입/수정 전 확인창(projectPinGateInput)은 기존 password 표시를 유지합니다. */
  function patchVisiblePinSetup(){
    for(const id of ['pLockPin','pLockPinConfirm']){
      const el=document.getElementById(id);if(!el)continue;
      if(el.type!=='text')el.type='text';
      el.inputMode='numeric';el.maxLength=4;
      el.setAttribute('pattern','[0-9]*');
      el.style.webkitTextSecurity='none';
    }
  }
  const pinSetupObserver=new MutationObserver(()=>patchVisiblePinSetup());
  pinSetupObserver.observe(document.getElementById('modal')||document.body,{childList:true,subtree:true});
  patchVisiblePinSetup();

  function dismissAndroidTextSelection(){
    try{window.getSelection()?.removeAllRanges()}catch(_){ }
    try{document.activeElement?.blur?.()}catch(_){ }
    setTimeout(()=>{try{window.getSelection()?.removeAllRanges()}catch(_){ }},0);
    setTimeout(()=>{try{window.getSelection()?.removeAllRanges()}catch(_){ }},120);
  }

  const oldAnnotation=window.fix26AddAnnotation;
  if(typeof oldAnnotation==='function'){
    window.fix26AddAnnotation=function(){
      const r=oldAnnotation.apply(this,arguments);
      dismissAndroidTextSelection();
      return r;
    };
  }

  function inlineSubgroupName(kind,x){
    try{if(typeof linkedSubgroupName==='function')return linkedSubgroupName(kind,x)}catch(_){ }
    if(kind==='settings'||kind==='characters'){
      try{return typeof groupName==='function'?(groupName(x)||'미분류'):'미분류'}catch(_){return '미분류'}
    }
    if(kind==='stories'){
      const f=(db.storyFolders||[]).find(z=>z.id===x.folderId&&z.project===currentProjectId);return f?.name||'미분류';
    }
    if(kind==='relations')return String(x.kind||'미분류').trim()||'미분류';
    if(kind==='timeline'){
      const d=String(x.dateLabel||'').trim();return d?(d.length>18?d.slice(0,18)+'…':d):'시기 미정';
    }
    return '미분류';
  }
  function inlinePickerHtml(selfKind,selfId){
    const defs=[['settings','설정'],['characters','캐릭터'],['relations','관계도 / 소속'],['stories','썰 / 장문'],['timeline','타임라인']];
    const cats=[];
    for(const [k,label] of defs){
      const arr=(db[k]||[]).filter(x=>x.project===currentProjectId&&!(k===selfKind&&x.id===selfId));
      if(!arr.length)continue;
      const map=new Map();
      for(const x of arr){const sub=inlineSubgroupName(k,x);if(!map.has(sub))map.set(sub,[]);map.get(sub).push(x)}
      const groups=[...map.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ko'));
      cats.push(`<details class="linkedCategory"><summary><span>${esc(label)}</span><span class="meta">${arr.length}개</span></summary><div class="linkedCategoryBody">${groups.map(([sub,items])=>`<details class="linkedSubgroup"><summary><span>${esc(sub)}</span><span class="meta">${items.length}개</span></summary><div class="linkedSubgroupRows">${items.map(x=>{const val=k+':'+x.id,title=titleOf(k,x),search=(label+' '+sub+' '+title+' '+String(x.tags||'')).toLowerCase();return `<label class="fix27InlineChoice linkedDocRow" data-search="${esc(search)}"><input type="radio" name="fix27InlineDoc" value="${esc(val)}"><span>${esc(title)}</span></label>`}).join('')}</div></details>`).join('')}</div></details>`);
    }
    return `<div class="fix27InlinePicker"><input class="linkedPickerSearch" placeholder="연결할 문서 검색..." oninput="fix27FilterInlineDocs(this)"><div class="linkedTree">${cats.length?cats.join(''):'<div class="meta">연결할 수 있는 문서가 아직 없습니다.</div>'}</div></div>`;
  }
  window.fix27FilterInlineDocs=function(input){
    const root=input?.closest('.fix27InlinePicker');if(!root)return;
    const q=String(input.value||'').trim().toLowerCase();
    root.querySelectorAll('.linkedDocRow').forEach(row=>{row.style.display=!q||String(row.dataset.search||'').includes(q)?'flex':'none'});
    root.querySelectorAll('.linkedSubgroup').forEach(g=>{const visible=[...g.querySelectorAll('.linkedDocRow')].some(r=>r.style.display!=='none');g.style.display=visible?'':'none';if(q&&visible)g.open=true});
    root.querySelectorAll('.linkedCategory').forEach(g=>{const visible=[...g.querySelectorAll('.linkedSubgroup')].some(r=>r.style.display!=='none');g.style.display=visible?'':'none';if(q&&visible)g.open=true});
  };
  function upgradeInlinePicker(kind,id){
    const layer=document.getElementById('fix26LongMetaOverlay');
    const sel=layer?.querySelector('#fix26InlineTarget');if(!layer||!sel)return;
    const appBtn=sel.nextElementSibling;if(appBtn?.classList?.contains('appSelectButton'))appBtn.remove();
    layer.querySelector('.fix27InlinePicker')?.remove();
    const holder=document.createElement('div');holder.innerHTML=inlinePickerHtml(kind,id);const picker=holder.firstElementChild;
    sel.insertAdjacentElement('afterend',picker);
    picker.addEventListener('change',e=>{
      const radio=e.target.closest('input[name="fix27InlineDoc"]');if(!radio)return;
      sel.value=radio.value;
      picker.querySelectorAll('.fix27InlineChoice').forEach(x=>x.classList.toggle('isSelected',!!x.querySelector('input')?.checked));
    });
  }
  const oldInline=window.fix26AddInlineLink;
  if(typeof oldInline==='function'){
    window.fix26AddInlineLink=function(editorId,kind,id){
      const r=oldInline.apply(this,arguments);
      dismissAndroidTextSelection();
      upgradeInlinePicker(kind,id);
      return r;
    };
  }

  function closeAppSelectOverlay(){
    const ov=document.querySelector('.appSelectOverlay');if(!ov)return false;
    ov.classList.remove('motion-open');setTimeout(()=>ov.remove(),80);return true;
  }
  window.fix27CloseAppSelectOverlay=closeAppSelectOverlay;

  const oldBack=window.handleNativeBack;
  window.handleNativeBack=function(){
    if(closeAppSelectOverlay())return 'handled';
    return typeof oldBack==='function'?oldBack.apply(this,arguments):'exit';
  };

  const oldClose=window.closeModal;
  if(typeof oldClose==='function'){
    window.closeModal=function(){
      document.querySelectorAll('.appSelectOverlay').forEach(x=>x.remove());
      return oldClose.apply(this,arguments);
    };
  }
})();
