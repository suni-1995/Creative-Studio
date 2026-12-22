
(()=>{
  const FAN='fanwork', CW='creativeWorks';
  const SOURCE=new Set(['settings','characters','relations','timeline']);
  const srcName=v=>({original:'원작',fan:'2차 창작',mixed:'혼합'}[v]||'2차 창작');
  const fanProject=x=>projectById(x?.project)?.projectType===FAN;

  /* 1) 창작물 선택 PDF 지원 */
  const _selectedDefs=selectedExportDefs;
  selectedExportDefs=function(){
    const a=_selectedDefs();
    if(!a.some(x=>x[0]===CW))a.push([CW,'창작물']);
    return a;
  };
  const _selectedEntry=selectedEntryHtml;
  selectedEntryHtml=async function(kind,x){
    if(kind!==CW)return _selectedEntry(kind,x);
    const links=(x.externalLinks||[]).filter(a=>a?.url).map(a=>`<div>• ${esc(a.name||a.url)} — ${esc(a.url)}</div>`).join('');
    if(x.type==='image'){
      let imgs='';
      for(const fid of(x.imageIds||[])){try{const d=await getFile(fid);if(d)imgs+=`<div class="pdfImage"><img src="${d}"></div>`}catch(_){}}
      return `<div class="projectEntry"><div class="entryEyebrow">창작물 · 이미지</div><h3>${esc(x.title||'제목 없음')}</h3><table class="metaTable"><tbody><tr><th>태그</th><td>${esc(x.tags||'없음')}</td></tr><tr><th>이미지</th><td>${(x.imageIds||[]).length}장</td></tr></tbody></table>${x.note?`<section class="entryBody"><h4>메모</h4><div class="bodyText">${esc(x.note).replace(/\n/g,'<br>')}</div></section>`:''}${imgs?`<section class="pdfSubsection"><h4>이미지</h4>${imgs}</section>`:''}${links?`<section class="entryBody"><h4>외부 링크</h4><div class="bodyText">${links}</div></section>`:''}</div>`;
    }
    return `<div class="projectEntry storyEntry"><div class="entryEyebrow">창작물 · 글</div><h3>${esc(x.title||'제목 없음')}</h3><table class="metaTable"><tbody>${x.episode?`<tr><th>회차 / 부제</th><td>${esc(x.episode)}</td></tr>`:''}<tr><th>상태</th><td>${esc(x.status||'초안')}</td></tr><tr><th>태그</th><td>${esc(x.tags||'없음')}</td></tr></tbody></table><section class="entryBody"><h4>내용</h4><div class="bodyText">${esc(x.body||'').replace(/\n/g,'<br>')}</div></section>${links?`<section class="entryBody"><h4>외부 링크</h4><div class="bodyText">${links}</div></section>`:''}</div>`;
  };

  /* 2) 창작물 선택 삭제 후 현재 목록 즉시 다시 그리기 */
  const _deleteBulk=deleteBulkSelection;
  deleteBulkSelection=function(){
    const hadCW=[...bulkSelection.items.values()].some(x=>x.kind===CW);
    const r=_deleteBulk.apply(this,arguments);
    if(hadCW)setTimeout(()=>{try{renderCreativeWorks()}catch(_){}},30);
    return r;
  };

  /* 3) 창작물 임시저장: 정상 저장/정상 닫기 시 'new' 슬롯까지 확실히 제거 */
  const PREFIX='storyhand_creativework_draft_v1:';
  function clearCwDraftKeys(type,id){
    const pid=currentProjectId||'none';
    try{localStorage.removeItem(`${PREFIX}${pid}:${type}:${id}`)}catch(_){}
    try{localStorage.removeItem(`${PREFIX}${pid}:${type}:new-${type}`)}catch(_){}
  }
  const _saveCwText=window.saveCreativeWorkText;
  window.saveCreativeWorkText=function(id){const r=_saveCwText.apply(this,arguments);setTimeout(()=>clearCwDraftKeys('text',id),450);return r};
  const _saveCwImage=window.saveCreativeWorkImage;
  window.saveCreativeWorkImage=async function(id){const r=await _saveCwImage.apply(this,arguments);setTimeout(()=>clearCwDraftKeys('image',id),450);return r};

  /* 사용자가 닫기/뒤로가기로 정상 이탈한 경우 초안은 폐기. 앱 강제종료 때만 남음 */
  const _closeModal=window.closeModal||closeModal;
  closeModal=function(){
    const sig=document.getElementById('modalCard')?.dataset?.fix27CwDraft||'';
    if(sig){const i=sig.indexOf(':'),type=i>=0?sig.slice(0,i):'',id=i>=0?sig.slice(i+1):'';if(type)clearCwDraftKeys(type,id)}
    return _closeModal.apply(this,arguments);
  };
  window.closeModal=closeModal;

  /* 4) 개별 PDF에도 2차 창작 출처를 확실히 표시 */
  const _pdfDoc=pdfDocumentHtml;
  pdfDocumentHtml=async function(kind,x){
    let h=await _pdfDoc(kind,x);
    if(SOURCE.has(kind)&&fanProject(x)){
      const src=`<div class="fanworkPdfSource" style="margin:0 0 12px;padding:8px 10px;border:1px solid #e2e0e6;border-radius:8px;font-weight:700">출처: ${esc(srcName(x.fanSource||'fan'))}</div>`;
      const pos=h.indexOf('</header>');
      if(pos>=0)h=h.slice(0,pos+9)+src+h.slice(pos+9);else h=src+h;
    }
    return h;
  };

  /* 선택/프로젝트 PDF의 항목 출처도 중복 여부와 상관없이 보장 */
  const _projectEntry=projectEntryHtml;
  projectEntryHtml=async function(kind,x){
    let h=await _projectEntry(kind,x);
    if(SOURCE.has(kind)&&fanProject(x)&&!h.includes('fanworkPdfSourceRow')){
      const row=`<div class="entryEyebrow fanworkPdfSourceRow">출처: ${esc(srcName(x.fanSource||'fan'))}</div>`;
      const m=h.match(/<div class="projectEntry[^>]*>/);
      if(m){const p=h.indexOf(m[0])+m[0].length;h=h.slice(0,p)+row+h.slice(p)}else h=row+h;
    }
    return h;
  };

  /* 5) 2차 창작 프로젝트 전체 TXT: 원작 정보 + 창작물 포함 */
  const _buildTxt=buildTxt;
  buildTxt=function(pid){
    const p=projectById(pid);let out=_buildTxt(pid);
    if(p?.projectType!==FAN)return out;
    const info=`[원작 정보]\n원작명: ${p.originalTitle||'미기재'}\n원작 종류: ${p.originalKind||'미기재'}\n간단 메모: ${p.originalNote||'미기재'}\n\n`;
    const arr=(db.creativeWorks||[]).filter(x=>x.project===pid);
    let cw=`\n[창작물 ${arr.length}개]\n\n`;
    arr.forEach((x,i)=>{cw+=`${i+1}. ${x.title||'제목 없음'}\n유형: ${x.type==='image'?'이미지':'글'}\n`;if(x.type==='image'){cw+=`이미지: ${(x.imageIds||[]).length}장\n태그: ${x.tags||''}\n메모: ${x.note||''}\n`}else{cw+=`${x.episode?'회차 / 부제: '+x.episode+'\n':''}상태: ${x.status||'초안'}\n태그: ${x.tags||''}\n\n${x.body||''}\n`}const links=(x.externalLinks||[]).filter(a=>a?.url);if(links.length)cw+=`외부 링크:\n${links.map(a=>`- ${a.name||'링크'}: ${a.url}`).join('\n')}\n`;cw+='\n'});
    const firstBreak=out.indexOf('\n\n');
    return firstBreak>=0?out.slice(0,firstBreak+2)+info+out.slice(firstBreak+2)+cw:info+out+cw;
  };

  /* 6) 2차 창작 프로젝트 전체 PDF: 원작 정보 + 창작물 포함 */
  const _projectPdf=projectPdfHtml;
  projectPdfHtml=async function(pid){
    const p=projectById(pid);let h=await _projectPdf(pid);
    if(p?.projectType!==FAN)return h;
    const origin=`<section class="projectSection fanworkOriginPdf"><h2>원작 정보</h2><table class="metaTable"><tbody><tr><th>원작명</th><td>${esc(p.originalTitle||'미기재')}</td></tr><tr><th>원작 종류</th><td>${esc(p.originalKind||'미기재')}</td></tr><tr><th>간단 메모</th><td>${esc(p.originalNote||'미기재')}</td></tr></tbody></table></section>`;
    const arr=(db.creativeWorks||[]).filter(x=>x.project===pid);let cw='';
    if(arr.length){cw=`<section class="projectSection"><h2>창작물<span>${arr.length}</span></h2>`;for(const x of arr)cw+=await selectedEntryHtml(CW,x);cw+='</section>'}
    const headEnd=h.indexOf('</header>');if(headEnd>=0)h=h.slice(0,headEnd+9)+origin+h.slice(headEnd+9);else h=origin+h;
    const end=h.lastIndexOf('</article>');return end>=0?h.slice(0,end)+cw+h.slice(end):h+cw;
  };
})();
