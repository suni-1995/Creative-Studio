
// ===== v2.5.3: 설정 상세 창 '연동 캐릭터' (연결된 캐릭터 · [프로필] 버튼) =====
// - 설정 문서(세계관·지역·조직·종족·아이템·분류·스킬·기타) 상세 창의 코멘트 섹션 바로 위에,
//   그 설정을 참조하는 같은 프로젝트의 캐릭터가 1명 이상일 때만 '연동 캐릭터' 섹션을 표시한다.
// - 실제 참조 필드: raceId(종족) · regionId(지역) · classificationId(분류)
//   · commonSkills(공통 스킬) · branchProfiles[].commonSkills(분기 공통 스킬)
//   · linkedIds 문서 링크('settings:<id>' / 'characters:<id>')
// - 캐릭터 줄은 왼쪽에 이름(참조 맥락은 이름 아래 작은 글씨), 오른쪽에 작은 [프로필] 버튼.
//   [프로필] → 기존 캐릭터 프로필 상세(viewDoc('characters', id)) + '← 설정으로 돌아가기' 버튼.
// - 연동 캐릭터가 0명이면 빈 영역을 만들지 않는다.
// - v2.5.4: 같은 매칭 규칙으로 설정 PDF(단일/프로젝트/선택 항목)와 TXT 내보내기에도
//   '연동 캐릭터' 섹션(이름 + 연결 맥락 표)을 본문/내용 아래·코멘트 앞에 표시한다.
(function(){
  'use strict';
  if(window.csSettingLinkedCharacters) return;

  const KIND='settings';
  const RETURN_LABEL='← 설정으로 돌아가기';
  let returnContext=null;          // { charId, settingId, settingScroll }
  let lastSettingDetail={ id:'', at:0 };
  let pendingSettingScroll=null;   // { id, y }

  function trim(v){ return String(v==null?'':v).trim(); }
  function escAttr(v){ return esc(String(v==null?'':v)); }

  /* ------------------------------------------------------------------ *
   *  설정 ↔ 캐릭터 실제 참조 탐색
   * ------------------------------------------------------------------ */
  function projectIdOfSetting(doc){ return (doc&&doc.project)||currentProjectId||''; }
  function skillRefValue(item){
    if(typeof item==='string') return item;
    if(item&&typeof item==='object') return item.id||item.key||item.settingId||'';
    return '';
  }
  // 291/293의 공통 스킬 참조 해석과 같은 규칙(id 또는 스킬 key, 같은 프로젝트의 '스킬' 문서만).
  function resolveSkillDocId(ref, projectId){
    ref=trim(ref); if(!ref) return '';
    const settings=(db.settings||[]);
    let doc=settings.find(s=>s&&s.id===ref);
    if(!doc) doc=settings.find(s=>s&&s.type==='스킬'&&s.key===ref);
    if(!doc) return '';
    if((doc.project||'')!==(projectId||'')) return '';
    if(doc.type!=='스킬') return '';
    return doc.id;
  }
  function skillListLinksDoc(rawList, doc, projectId){
    if(!Array.isArray(rawList)) return false;
    for(const item of rawList){
      if(resolveSkillDocId(skillRefValue(item), projectId)===doc.id) return true;
    }
    return false;
  }
  function branchLabelOf(bp, index){
    const title=trim(bp&&bp.title);
    return '분기 · '+(title||('분기 '+(index+1)));
  }
  function contextsForCharacter(c, doc, projectId){
    if(!c||!doc) return [];
    const out=[];
    const add=label=>{ if(label&&!out.includes(label)) out.push(label); };
    if(trim(c.raceId)&&trim(c.raceId)===doc.id) add('종족');
    if(trim(c.regionId)&&trim(c.regionId)===doc.id) add('지역');
    if(trim(c.classificationId)&&trim(c.classificationId)===doc.id) add('분류');
    if(doc.type==='직업'&&Array.isArray(c.jobIds)&&c.jobIds.map(trim).includes(doc.id)) add('직업');
    if(doc.type==='특수'&&Array.isArray(c.specialIds)&&c.specialIds.map(trim).includes(doc.id)){
      // v3.0.2: 캐릭터에 선택된 특수 등급이 있으면 '특수 · 특상'처럼 함께 표시
      const grade=(c.specialGradeMap&&typeof c.specialGradeMap==='object'&&!Array.isArray(c.specialGradeMap))?trim(c.specialGradeMap[doc.id]):'';
      add(grade?`특수 · ${grade}`:'특수');
    }
    if(doc.type==='스킬'){
      if(skillListLinksDoc(c.commonSkills, doc, projectId)) add('공통 스킬');
      const branches=Array.isArray(c.branchProfiles)?c.branchProfiles:[];
      branches.forEach((bp,i)=>{
        if(!bp||typeof bp!=='object') return;
        if(skillListLinksDoc(bp.commonSkills, doc, projectId)) add(branchLabelOf(bp,i));
      });
    }
    const linked=Array.isArray(c.linkedIds)?c.linkedIds:[];
    if(linked.some(v=>trim(v)==='settings:'+doc.id)) add('연결 문서');
    const docLinked=Array.isArray(doc.linkedIds)?doc.linkedIds:[];
    if(docLinked.some(v=>trim(v)==='characters:'+c.id)) add('연결 문서');
    return out;
  }
  // v3.0.5: 연동 캐릭터별 짧은 설명(역할/메모) — 설정의 linkedCharNotes[charId]
  function linkedCharNote(doc, c){
    const map=doc&&doc.linkedCharNotes;
    if(!map||typeof map!=='object'||Array.isArray(map)) return '';
    return trim(map[c&&c.id]);
  }
  // 연결 문서 자리에 입력한 설명을 대신 표시(비어 있으면 기존 연결 문서 유지).
  function applyLinkedCharNote(contexts, note){
    const list=Array.isArray(contexts)?contexts.slice():[];
    const text=trim(note);
    if(!text) return list;
    let replaced=false;
    const out=list.map(ctx=>{
      if(!replaced&&trim(ctx)==='연결 문서'){ replaced=true; return text; }
      return ctx;
    });
    if(!replaced) out.push(text);
    return out;
  }
  function linkedCharactersForSetting(doc){
    if(!doc||typeof doc!=='object') return [];
    const projectId=projectIdOfSetting(doc);
    const out=[];
    for(const c of (db.characters||[])){
      if(!c||typeof c!=='object') continue;
      if((c.project||'')!==projectId) continue;
      const contexts=contextsForCharacter(c, doc, projectId);
      if(contexts.length){
        const note=linkedCharNote(doc,c);
        out.push({ character:c, contexts, note, displayContexts:applyLinkedCharNote(contexts,note) });
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------ *
   *  '연동 캐릭터' 섹션 HTML
   * ------------------------------------------------------------------ */
  function linkedCharactersSectionHtml(doc, list){
    const sid=escAttr(doc.id);
    const rows=(list||[]).map(({character:c, contexts, note, displayContexts})=>{
      const cid=escAttr(c.id);
      const name=trim(c.name)||'이름 없음';
      const ctx=(displayContexts||applyLinkedCharNote(contexts,note)).join(' · ');
      return `<div class="settingLinkedCharRow" data-setting-linked-char="${cid}">
        <div class="settingLinkedCharMain">
          <span class="settingLinkedCharName">${esc(name)}</span>
          ${ctx?`<span class="settingLinkedCharMeta">${esc(ctx)}</span>`:''}
        </div>
        <button type="button" class="settingLinkedCharProfileBtn" data-setting-profile-btn="${cid}" data-setting-id="${sid}" aria-label="${escAttr(name)} 프로필 보기" onclick="openCharacterProfileFromSetting('${cid}','${sid}')">프로필</button>
      </div>`;
    }).join('');
    return `<section class="detailSection settingLinkedCharsSection" data-setting-linked-chars="${sid}">
      <div class="settingLinkedCharsHead">
        <div class="detailLabel">연동 캐릭터</div>
        <span class="settingLinkedCharsCount">${(list||[]).length}명</span>
      </div>
      <div class="settingLinkedCharsList">${rows}</div>
    </section>`;
  }

  /* ------------------------------------------------------------------ *
   *  설정 상세 모달에 삽입 (코멘트 섹션 바로 위)
   * ------------------------------------------------------------------ */
  function findLinkedSection(card, id){
    if(!card) return null;
    const target=String(id);
    return [...card.querySelectorAll('[data-setting-linked-chars]')].find(el=>el.getAttribute('data-setting-linked-chars')===target)||null;
  }
  function isSettingDetailCard(card, id){
    if(!card) return false;
    const modal=document.getElementById('modal');
    if(modal&&modal.classList.contains('hidden')) return false;
    const wanted=String(id);
    const footBtn=[...card.querySelectorAll('.detailFooter button')].some(b=>{
      const h=String(b.getAttribute('onclick')||'');
      return h.includes("'settings','"+wanted+"'");
    });
    if(!footBtn) return false;
    const doc=getDoc(KIND,id);
    const title=card.querySelector('.detailTitle');
    if(doc&&title){
      const shown=trim(title.textContent);
      const want=trim(titleOf(KIND,doc));
      if(shown!==want) return false;
    }
    return true;
  }
  function placeBeforeComment(card, section){
    const comment=card.querySelector('.fix28CommentSection');
    if(comment&&comment.parentElement===section.parentElement){
      if(section.nextElementSibling!==comment) comment.insertAdjacentElement('beforebegin',section);
      return true;
    }
    return false;
  }
  function injectLinkedCharactersSection(id){
    const card=document.getElementById('modalCard');
    const doc=getDoc(KIND,id);
    if(!card||!doc||!isSettingDetailCard(card,id)) return false;
    card.querySelectorAll('[data-setting-linked-chars]').forEach(el=>el.remove());
    lastSettingDetail={ id:String(id), at:Date.now() };
    const list=linkedCharactersForSetting(doc);
    if(!list.length) return true; // 연동 캐릭터 0명 → 빈 영역을 만들지 않는다.
    const holder=document.createElement('div');
    holder.innerHTML=linkedCharactersSectionHtml(doc,list).trim();
    const section=holder.firstElementChild;
    if(!section) return false;
    if(!placeBeforeComment(card,section)){
      const foot=card.querySelector('.detailFooter');
      if(foot) foot.insertAdjacentElement('beforebegin',section);
      else { const stack=card.querySelector('.stack')||card; stack.appendChild(section); }
    }
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
    return true;
  }
  function ensureLinkedSection(id){
    const card=document.getElementById('modalCard');
    if(!card||!isSettingDetailCard(card,id)) return false;
    const existing=findLinkedSection(card,id);
    if(!existing) return injectLinkedCharactersSection(id);
    placeBeforeComment(card,existing);
    return true;
  }
  function scheduleLinkedSection(id){
    try{ injectLinkedCharactersSection(id); }catch(_){ }
    [40,120,300,600].forEach(ms=>setTimeout(()=>{ try{ ensureLinkedSection(id); }catch(_){ } },ms));
  }

  /* ------------------------------------------------------------------ *
   *  [프로필] 버튼 → 캐릭터 프로필 + '← 설정으로 돌아가기'
   * ------------------------------------------------------------------ */
  function injectProfileReturnButton(charId){
    if(!returnContext||returnContext.charId!==String(charId)) return;
    const card=document.getElementById('modalCard');
    if(!card) return;
    // openModal 직후 아주 짧은 순간 'hidden'이 붙어 있을 수 있으므로 hidden 클래스로 막지 않는다.
    // 모달을 실제로 닫으면 closeModal 래퍼가 returnContext를 비우므로 안전하다.
    const tabs=card.querySelector('[data-character-profile-tabs]');
    if(!tabs||String(tabs.dataset.characterId)!==String(charId)) return; // 캐릭터 상세가 아니면 건드리지 않는다.
    const foot=card.querySelector('.detailFooter');
    if(!foot) return;
    foot.querySelectorAll('.settingProfileReturnBtn').forEach(b=>b.remove());
    const sid=String(returnContext.settingId||'');
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='settingProfileReturnBtn';
    btn.setAttribute('data-setting-return',sid);
    btn.textContent=RETURN_LABEL;
    btn.onclick=function(){ window.returnToSettingFromProfile(sid); };
    foot.appendChild(btn);
    try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
  }
  function scheduleCharacterReturnButton(charId){
    try{ injectProfileReturnButton(charId); }catch(_){ }
    [60,180,400,800].forEach(ms=>setTimeout(()=>{ try{ injectProfileReturnButton(charId); }catch(_){ } },ms));
  }
  window.openCharacterProfileFromSetting=function(charId, settingId){
    const c=getDoc('characters',charId);
    if(!c){ alert('연동된 캐릭터를 찾을 수 없습니다.'); return; }
    const card=document.getElementById('modalCard');
    const scroll=card?(Number(card.scrollTop)||0):0;
    returnContext={ charId:String(charId), settingId:String(settingId||''), settingScroll:scroll };
    pendingSettingScroll=null;
    try{ return window.viewDoc('characters',charId); }catch(_){ }
  };
  window.returnToSettingFromProfile=function(settingId){
    const sid=String(settingId||(returnContext&&returnContext.settingId)||'');
    const ctx=returnContext;
    returnContext=null;
    const doc=getDoc(KIND,sid);
    if(!doc){ alert('설정 문서를 찾을 수 없습니다.'); return; }
    const y=(ctx&&ctx.settingId===sid)?(Number(ctx.settingScroll)||0):0;
    pendingSettingScroll=y>0?{ id:sid, y }:null;
    try{ return window.viewDoc(KIND,sid); }catch(_){ }
  };
  function scheduleScrollRestore(id){
    if(!pendingSettingScroll||pendingSettingScroll.id!==String(id)) return;
    const target=pendingSettingScroll; pendingSettingScroll=null;
    const apply=()=>{
      const card=document.getElementById('modalCard'); if(!card) return;
      const modal=document.getElementById('modal'); if(modal&&modal.classList.contains('hidden')) return;
      if(String(lastSettingDetail.id)!==String(id)) return;
      if(!isSettingDetailCard(card,id)) return;
      card.scrollTop=target.y;
    };
    // openModal 계열이 스크롤을 맨 위로 되돌리는 타이머(0/50ms) 뒤에 복원한다.
    [90,240,420].forEach(ms=>setTimeout(apply,ms));
  }

  /* ------------------------------------------------------------------ *
   *  viewDoc / closeModal 래핑
   * ------------------------------------------------------------------ */
  const prevViewDoc=window.viewDoc;
  window.viewDoc=async function(kind,id){
    const result=await prevViewDoc.apply(this,arguments);
    try{
      if(kind==='settings'){
        returnContext=null;
        scheduleLinkedSection(id);
        scheduleScrollRestore(id);
      }else if(kind==='characters'){
        if(returnContext&&returnContext.charId===String(id)) scheduleCharacterReturnButton(id);
        else returnContext=null;
      }else{
        returnContext=null;
      }
    }catch(_){ }
    return result;
  };
  const prevCloseModal=window.closeModal;
  if(typeof prevCloseModal==='function'){
    window.closeModal=function(){
      returnContext=null;
      pendingSettingScroll=null;
      return prevCloseModal.apply(this,arguments);
    };
  }

  /* ------------------------------------------------------------------ *
   *  PDF / TXT 내보내기 — 설정 문서 '연동 캐릭터'
   * ------------------------------------------------------------------ */
  const PDF_COMMENT_MARKER='<section class="fix28PdfComments"';
  function pdfLinkedCharBlockHtml(doc, list){
    if(!doc||!list||!list.length) return '';
    const rows=list.map(({character:c, contexts, note, displayContexts})=>{
      const name=esc(trim(c.name)||'이름 없음');
      const ctx=esc((displayContexts||applyLinkedCharNote(contexts,note)).join(' · ')||'연결');
      const noteAttr=note?` data-pdf-linked-note="1"`:'';
      return `<tr data-pdf-linked-char="${esc(c.id||'')}"${noteAttr}><th>${name}</th><td>${ctx}</td></tr>`;
    }).join('');
    return `<section class="settingLinkedPdfBlock" data-pdf-setting-linked="${esc(doc.id||'')}">`
      +`<h4>연동 캐릭터<span class="settingLinkedPdfCount">${list.length}명</span></h4>`
      +`<table class="metaTable settingLinkedPdfTable"><tbody>${rows}</tbody></table>`
      +`</section>`;
  }
  function pdfSettingLinkedBlock(doc){
    const list=linkedCharactersForSetting(doc);
    if(!list.length) return '';
    return pdfLinkedCharBlockHtml(doc,list);
  }
  // 단일 설정 PDF: <article class="pdfDoc"> ... 본문(pdfBody) → 연동 캐릭터 → 코멘트(fix28PdfComments) → </article>
  function insertSettingPdfBlock(html, doc){
    html=String(html||'');
    const block=pdfSettingLinkedBlock(doc);
    if(!block) return html;
    const ci=html.indexOf(PDF_COMMENT_MARKER);
    if(ci>=0) return html.slice(0,ci)+block+html.slice(ci);
    const end=html.lastIndexOf('</article>');
    if(end>=0) return html.slice(0,end)+block+html.slice(end);
    return html+block;
  }
  // 프로젝트/선택 항목 PDF: projectEntry 카드 안쪽(내용 아래·카드 닫힘 전)에 넣는다.
  function insertSettingEntryBlock(html, doc){
    html=String(html||'');
    const block=pdfSettingLinkedBlock(doc);
    if(!block) return html;
    const ci=html.indexOf(PDF_COMMENT_MARKER);
    if(ci>=0){
      const closeIdx=html.lastIndexOf('</div>',ci);
      if(closeIdx>=0) return html.slice(0,closeIdx)+block+html.slice(closeIdx);
      return html.slice(0,ci)+block+html.slice(ci);
    }
    const j=html.lastIndexOf('</div>');
    if(j>=0) return html.slice(0,j)+block+html.slice(j);
    return html+block;
  }
  const prevPdfDocumentHtmlLink=window.pdfDocumentHtml;
  if(typeof prevPdfDocumentHtmlLink==='function'){
    window.pdfDocumentHtml=async function(kind,x){
      const html=await prevPdfDocumentHtmlLink.apply(this,arguments);
      try{
        if(kind==='settings'&&x&&typeof x==='object') return insertSettingPdfBlock(html,x);
      }catch(_){ }
      return html;
    };
  }
  const prevProjectEntryHtmlLink=window.projectEntryHtml;
  if(typeof prevProjectEntryHtmlLink==='function'){
    window.projectEntryHtml=async function(kind,x){
      const html=await prevProjectEntryHtmlLink.apply(this,arguments);
      try{
        if(kind==='settings'&&x&&typeof x==='object') return insertSettingEntryBlock(html,x);
      }catch(_){ }
      return html;
    };
  }
  const prevItemTextLink=window.itemText;
  if(typeof prevItemTextLink==='function'){
    window.itemText=function(kind,x){
      let out=prevItemTextLink.apply(this,arguments);
      try{
        if(kind==='settings'&&x&&typeof x==='object'&&typeof out==='string'){
          const list=linkedCharactersForSetting(x);
          if(list.length){
            const lines=list.map(({character:c, contexts, note, displayContexts})=>{const shown=displayContexts||applyLinkedCharNote(contexts,note);return `- ${trim(c.name)||'이름 없음'}${shown.length?(' ('+shown.join(' · ')+')'):''}`});
            out+=`\n\n연동 캐릭터 (${list.length}명):\n`+lines.join('\n');
          }
        }
      }catch(_){ }
      return out;
    };
  }
  const prevPdfPrintCssLink=window.pdfPrintCss;
  if(typeof prevPdfPrintCssLink==='function'){
    window.pdfPrintCss=function(){
      let base='';
      try{ base=prevPdfPrintCssLink.apply(this,arguments)||''; }catch(_){ base=''; }
      return base+`
.settingLinkedPdfBlock{margin-top:14px;break-inside:avoid!important;page-break-inside:avoid!important}
.settingLinkedPdfBlock h4{display:flex;align-items:baseline;gap:8px;font-size:10.4pt;margin:0 0 7px;padding-bottom:5px;border-bottom:1px solid #d8d6dc;font-weight:820;color:#202027}
.settingLinkedPdfCount{font-size:8.4pt;font-weight:680;color:#777582}
.settingLinkedPdfTable{margin:0!important;width:100%!important;font-size:9.2pt;table-layout:fixed!important;break-inside:avoid!important;page-break-inside:avoid!important}
.settingLinkedPdfTable th{width:28%!important;background:#f3f2f5;text-align:left;font-weight:780;color:#202027;overflow-wrap:anywhere;word-break:break-word;vertical-align:top}
.settingLinkedPdfTable td{width:72%!important;padding:5px 7px;vertical-align:top;background:#fff;color:#3f3d48;overflow-wrap:anywhere;word-break:break-word;white-space:pre-wrap}
`;
    };
  }

  window.csSettingLinkedCharacters={
    KIND, linkedCharactersForSetting, contextsForCharacter, linkedCharactersSectionHtml,
    injectLinkedCharactersSection, ensureLinkedSection, isSettingDetailCard, findLinkedSection,
    openCharacterProfileFromSetting, returnToSettingFromProfile,
    pdfLinkedCharBlockHtml, insertSettingPdfBlock, insertSettingEntryBlock,
    linkedCharNote, applyLinkedCharNote,
    getReturnContext:()=>returnContext
  };
})();
