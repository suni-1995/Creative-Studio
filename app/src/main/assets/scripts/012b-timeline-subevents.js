/* v4.0.0 3차 분리 — 012-core-app.js 끝의 fix24 타임라인 세부 사건 IIFE를 그대로 옮긴 파일.
   로드 순서: scripts/012-core-app.js 직후 · scripts/014-timeline-manual-sort.js 앞 (원래 012 끝에서 실행되던 것과 100% 같은 시점).
   내용은 분리 전과 동일하며, 012 전역 함수(newTimeline · renderTimeline · viewDoc · itemText · pdfDocumentHtml ·
   projectEntryHtml · pdfPrintCss)를 감싸 세부 사건 표시·편집을 붙인다. */
// ===== fix24: 타임라인 세부 사건 =====
(function(){
  const timelineSubStyle=document.createElement('style');
  timelineSubStyle.id='fix24TimelineSubStyles';
  timelineSubStyle.textContent=`
.timelineSubWrap{margin-top:10px;padding:10px 12px 8px;border:1px solid color-mix(in srgb,var(--theme) 18%,var(--line));border-radius:13px;background:color-mix(in srgb,var(--card) 95%,var(--soft));display:grid;gap:8px}
.timelineSubWrap.listMode{margin-left:2px;padding-left:13px;border-left:3px solid color-mix(in srgb,var(--theme) 42%,var(--line))}
.timelineSubHead{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.timelineSubTitleSmall{font-size:12px;font-weight:760;color:var(--muted)}
.timelineSubList{display:grid;gap:8px}
.timelineSubItem{padding:10px 11px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
.timelineSubItem[role="button"]{cursor:pointer}
.timelineSubItem[role="button"]:focus-visible{outline:2px solid var(--theme);outline-offset:2px}
.timelineSubItemHead{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
.timelineSubItemTitle{font-weight:760;line-height:1.4;word-break:break-word}
.timelineSubItemActions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.timelineSubItemActions button{padding:6px 9px;min-height:34px;font-size:12px}
.timelineSubItemBody{margin-top:5px;font-size:12.5px;line-height:1.55;color:#68646e;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.timelineSubItem .chips{margin-top:5px}
.timelineSubItem .chips .linkChip{font-size:10px;padding:4px 8px}
.timelineSubToggle{width:100%;padding:8px 10px;margin-top:2px}
.timelineSubEmpty{font-size:12px;color:var(--muted)}
.timelineSubActionBar{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.timelineSubNote{margin-top:8px}
.timelineSubInlineEditor{display:grid;gap:8px;padding:12px;border:1px solid var(--line);border-radius:13px;background:var(--card)}
.timelineSubLinkedTree{max-height:230px;overflow:auto;padding-right:2px}
.timelineSubLinkedTree details{border:1px solid var(--line);border-radius:12px;background:var(--card)}
.timelineSubLinkedTree details+details{margin-top:8px}
.timelineSubLinkedTree summary{cursor:pointer;list-style:none;padding:10px 12px;display:flex;justify-content:space-between;gap:8px;align-items:center;font-weight:700}
.timelineSubLinkedTree summary::-webkit-details-marker{display:none}
.timelineSubLinkedTree .linkedCategoryBody,.timelineSubLinkedTree .linkedSubgroupRows{padding:0 8px 8px}
.timelineSubLinkedTree .linkedSubgroup summary{padding:9px 10px;font-weight:650;font-size:13px;background:color-mix(in srgb,var(--soft) 75%,var(--card))}
.timelineSubDetailSection .detailLabel{margin-bottom:0}
.timelineSubDetailSection .timelineSubWrap{margin-top:10px}
.timelineSubPreviewOnly .timelineSubItemActions{display:none}
@media(max-width:640px){.timelineSubItemHead{flex-direction:column;align-items:flex-start}.timelineSubItemActions{width:100%;justify-content:flex-start}}
`;
  document.head.appendChild(timelineSubStyle);

  function ensureTimelineSubevents(x){
    if(!x) return [];
    if(!Array.isArray(x.subEvents)) x.subEvents=[];
    x.subEvents=x.subEvents.map((s,i)=>({
      id:s?.id||uid(),
      title:String(s?.title||'').trim(),
      body:String(s?.body||'').trim(),
      linkedIds:Array.isArray(s?.linkedIds)?s.linkedIds.filter(Boolean):[],
      comments:Array.isArray(s?.comments)?s.comments.map(c=>({id:c.id||uid(),text:String(c.text||''),created:c.created||Date.now()})).filter(c=>c.text.trim()):[],
      created:s?.created||Date.now()+i,
      updated:s?.updated||s?.created||Date.now()+i
    })).filter(s=>s.title||s.body||s.linkedIds.length);
    return x.subEvents;
  }
  function timelineSubState(){
    if(!window.__timelineSubUiState) window.__timelineSubUiState={};
    return window.__timelineSubUiState;
  }
  function timelineSubExpanded(scope,parentId){return !!timelineSubState()[scope+':'+parentId]}
  window.toggleTimelineSubevents=function(scope,parentId){
    const st=timelineSubState(),key=scope+':'+parentId; st[key]=!st[key];
    if(scope==='list') renderTimeline(); else renderTimelineSubeventSection(parentId);
  };
  function timelineSubPreviewBody(text){
    text=String(text||'').trim();
    return text||'내용 없음';
  }
  function timelineSubLinksText(ids){
    return (ids||[]).map(s=>{const [k,id]=String(s).split(':'); const x=getDoc(k,id); return x?`${kindLabel(k)} · ${titleOf(k,x)}`:''}).filter(Boolean).join(' / ');
  }
  function timelineSubPdfHtml(parent){
    const arr=ensureTimelineSubevents(parent);
    if(!arr.length) return '';
    return `<section class="timelinePdfSubBlock"><h4>세부 사건</h4><div class="timelinePdfSubList">${arr.map(s=>`<div class="timelinePdfSubItem"><div class="timelinePdfSubTitle">${esc(s.title||'세부 사건')}</div><div class="timelinePdfSubBody">${esc(s.body||'내용 없음').replace(/\n/g,'<br>')}</div>${timelineSubLinksText(s.linkedIds)?`<div class="timelinePdfSubLinks">문서 링크 · ${esc(timelineSubLinksText(s.linkedIds))}</div>`:''}${(s.comments||[]).length?`<div class="timelinePdfSubComments"><div class="timelinePdfSubCommentsTitle">코멘트</div>${s.comments.map(c=>`<div class="timelinePdfSubComment">${esc(c.text).replace(/\n/g,'<br>')}<div class="timelinePdfSubCommentTime">${esc(fmt(c.created))}</div></div>`).join('')}</div>`:''}</div>`).join('')}</div></section>`;
  }
  function timelineSubItemHtml(parentId,s,opts={}){
    const showActions=!!opts.actions;
    return `<div class="timelineSubItem" role="button" tabindex="0" onclick="if(!event.target.closest('button,a,.chips'))openTimelineSubeventDetail('${parentId}','${s.id}')" onkeydown="if((event.key==='Enter'||event.key===' ')&&event.target===this){event.preventDefault();openTimelineSubeventDetail('${parentId}','${s.id}')}"><div class="timelineSubItemHead"><div class="timelineSubItemTitle">${esc(s.title||'세부 사건')}</div>${showActions?`<div class="timelineSubItemActions"><button type="button" onclick="openTimelineSubeventEditor('${parentId}','${s.id}')">수정</button><button type="button" class="danger" onclick="deleteTimelineSubevent('${parentId}','${s.id}')">삭제</button></div>`:''}</div><div class="timelineSubItemBody">${esc(timelineSubPreviewBody(s.body))}</div>${(s.linkedIds||[]).length?`<div class="chips">${linkedChips(s.linkedIds||[])}</div>`:''}</div>`;
  }
  function timelineSubWrapHtml(parentId,scope='list',opts={}){
    const parent=getDoc('timeline',parentId); if(!parent) return '';
    const arr=ensureTimelineSubevents(parent);
    const limit=3, expanded=timelineSubExpanded(scope,parentId), shown=expanded?arr:arr.slice(0,limit);
    const headExtra=opts.showAddButton?`<button type="button" onclick="openTimelineSubeventEditor('${parentId}')">세부 사건 추가</button>`:`<span class="meta">${arr.length}개</span>`;
    return `<div class="timelineSubWrap ${scope==='list'?'listMode timelineSubPreviewOnly':''}" onclick="event.stopPropagation()"><div class="timelineSubHead"><div class="timelineSubTitleSmall">세부 사건</div>${headExtra}</div>${arr.length?`<div class="timelineSubList">${shown.map(s=>timelineSubItemHtml(parentId,s,{actions:!!opts.actions})).join('')}</div>${arr.length>limit?`<button type="button" class="loadMore timelineSubToggle" onclick="event.stopPropagation();toggleTimelineSubevents('${scope}','${parentId}')">${expanded?'접기':`더보기 +${arr.length-limit}`}</button>`:''}`:`<div class="timelineSubEmpty">등록된 세부 사건이 없습니다.</div>`}</div>`;
  }

  function timelineSubLinkedPicker(cur=[]){
    const defs=[['settings','설정'],['characters','캐릭터'],['relations','관계도 / 소속'],['stories','썰 / 장문']];
    const cats=[];
    for(const [k,label] of defs){
      const arr=(db[k]||[]).filter(x=>x.project===currentProjectId);
      if(!arr.length) continue;
      const map=new Map();
      for(const x of arr){const sub=linkedSubgroupName(k,x); if(!map.has(sub)) map.set(sub,[]); map.get(sub).push(x)}
      const groups=[...map.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ko'));
      const checkedInCat=arr.some(x=>cur.includes(k+':'+x.id));
      cats.push(`<details class="linkedCategory" ${checkedInCat?'open':''}><summary><span>${esc(label)}</span><span class="meta">${arr.length}개</span></summary><div class="linkedCategoryBody">${groups.map(([sub,items])=>{const checked=items.some(x=>cur.includes(k+':'+x.id)); return `<details class="linkedSubgroup" ${checked?'open':''}><summary><span>${esc(sub)}</span><span class="meta">${items.length}개</span></summary><div class="linkedSubgroupRows">${items.map(x=>{const title=titleOf(k,x); const val=k+':'+x.id; const search=(label+' '+sub+' '+title+' '+String(x.tags||'')).toLowerCase(); return `<label class="checkRow linkedDocRow" data-search="${esc(search)}"><input type="checkbox" name="timelineSubLinkedDoc" value="${esc(val)}" ${cur.includes(val)?'checked':''}><span>${esc(title)}</span></label>`}).join('')}</div></details>`}).join('')}</div></details>`);
    }
    return `<div class="linkedBox"><b>문서 링크</b><div class="meta">관련 설정, 관계도, 캐릭터, 썰 / 장문을 연결할 수 있습니다.</div><input class="linkedPickerSearch" placeholder="관련 문서 검색..." oninput="linkedFilterTimelineSubDocs(this)"><div class="timelineSubLinkedTree">${cats.length?cats.join(''):'<div class="meta">연결할 수 있는 문서가 아직 없습니다.</div>'}</div></div>`;
  }
  window.linkedFilterTimelineSubDocs=function(input){
    const root=input?.closest('.linkedBox'); if(!root) return;
    const q=String(input.value||'').trim().toLowerCase();
    root.querySelectorAll('.linkedDocRow').forEach(row=>{row.style.display=!q||String(row.dataset.search||'').includes(q)?'flex':'none'});
    root.querySelectorAll('.linkedSubgroup').forEach(g=>{const visible=[...g.querySelectorAll('.linkedDocRow')].some(r=>r.style.display!=='none'); g.style.display=visible?'':'none'; if(q&&visible) g.open=true;});
    root.querySelectorAll('.linkedCategory').forEach(g=>{const visible=[...g.querySelectorAll('.linkedSubgroup')].some(r=>r.style.display!=='none'); g.style.display=visible?'':'none'; if(q&&visible) g.open=true;});
  };
  window.timelineSubLinkedValues=function(){return [...document.querySelectorAll('input[name=timelineSubLinkedDoc]:checked')].map(x=>x.value)};

  window.openTimelineSubeventEditor=function(parentId,subId=''){
    const parent=getDoc('timeline',parentId); if(!parent) return alert('타임라인 항목을 찾을 수 없습니다.');
    ensureTimelineSubevents(parent);
    const existing=parent.subEvents.find(s=>s.id===subId) || {id:uid(),title:'',body:'',linkedIds:[]};
    openModal(`<div class="stack"><h2>${subId?'세부 사건 수정':'세부 사건 추가'}</h2><div class="note">세부 사건은 상위 타임라인 항목 안에서만 관리됩니다.</div><input id="timelineSubTitle" placeholder="세부 사건 제목" value="${esc(existing.title||'')}"><textarea id="timelineSubBody" placeholder="세부 사건 내용을 입력해 주세요." style="min-height:150px">${esc(existing.body||'')}</textarea>${timelineSubLinkedPicker(existing.linkedIds||[])}<div class="right">${subId?`<button class="danger" onclick="deleteTimelineSubevent('${parentId}','${existing.id}')">삭제</button>`:''}<button onclick="viewDoc('timeline','${parentId}')">취소</button><button class="primary" onclick="saveTimelineSubevent('${parentId}','${existing.id}')">저장</button></div></div>`);
    const c=document.getElementById('modalCard'); if(c) c.scrollTop=0;
  };
  function timelineSubCommentsHtml(parentId,sub){const rows=sub.comments||[];return `<section class="fix28CommentSection timelineSubComments"><div><b>코멘트</b><div class="meta">${rows.length}개</div></div><div class="fix28CommentList">${rows.length?rows.map(c=>`<div class="fix28Comment isEditable"><button class="fix28CommentDelete danger" type="button" aria-label="코멘트 삭제" onclick="deleteTimelineSubComment('${parentId}','${sub.id}','${c.id}')">×</button>${esc(c.text).replace(/\n/g,'<br>')}<div class="meta">${fmt(c.created)}</div></div>`).join(''):'<div class="meta">아직 코멘트가 없습니다.</div>'}</div><div class="fix28CommentComposer"><textarea id="timelineSubCommentInput" placeholder="코멘트를 입력해 주세요."></textarea><button class="primary" type="button" onclick="addTimelineSubComment('${parentId}','${sub.id}')">추가</button></div></section>`}
  window.addTimelineSubComment=function(parentId,subId){const parent=getDoc('timeline',parentId),sub=parent&&ensureTimelineSubevents(parent).find(s=>s.id===subId),input=document.getElementById('timelineSubCommentInput'),value=String(input?.value||'').trim();if(!sub||!value)return;sub.comments.push({id:uid(),text:value,created:Date.now()});parent.updated=Date.now();persist();openTimelineSubeventDetail(parentId,subId)};
  window.deleteTimelineSubComment=function(parentId,subId,commentId){const parent=getDoc('timeline',parentId),sub=parent&&ensureTimelineSubevents(parent).find(s=>s.id===subId);if(!sub||!confirm('이 코멘트를 삭제할까요?'))return;sub.comments=sub.comments.filter(c=>c.id!==commentId);parent.updated=Date.now();persist();openTimelineSubeventDetail(parentId,subId)};
  window.openTimelineSubeventDetail=function(parentId,subId){
    const parent=getDoc('timeline',parentId);
    if(!parent)return alert('타임라인 항목을 찾을 수 없습니다.');
    const sub=ensureTimelineSubevents(parent).find(s=>s.id===subId);
    if(!sub)return alert('세부 사건을 찾을 수 없습니다.');
    openModal(`<div class="stack"><h2>${esc(sub.title||'세부 사건')}</h2><div class="note">세부 사건</div><div style="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.8;min-height:80px">${esc(sub.body||'내용 없음')}</div>${(sub.linkedIds||[]).length?`<div class="linkedBox"><b>연결 문서</b><div class="chips">${linkedChips(sub.linkedIds)}</div></div>`:''}${timelineSubCommentsHtml(parentId,sub)}<div class="right"><button onclick="viewDoc('timeline','${parentId}')">돌아가기</button><button class="primary" onclick="openTimelineSubeventEditor('${parentId}','${subId}')">수정</button></div></div>`);
  };
  window.saveTimelineSubevent=function(parentId,subId){
    const parent=getDoc('timeline',parentId); if(!parent) return alert('타임라인 항목을 찾을 수 없습니다.');
    const title=(document.getElementById('timelineSubTitle')?.value||'').trim();
    const body=(document.getElementById('timelineSubBody')?.value||'').trim();
    if(!title) return alert('세부 사건 제목을 입력해 주세요.');
    ensureTimelineSubevents(parent);
    const obj={id:subId||uid(),title,body,linkedIds:timelineSubLinkedValues(),comments:[],created:Date.now(),updated:Date.now()};
    const idx=parent.subEvents.findIndex(s=>s.id===obj.id);
    if(idx>=0) obj.created=parent.subEvents[idx].created||obj.created, obj.comments=parent.subEvents[idx].comments||[], parent.subEvents[idx]=obj;
    else parent.subEvents.push(obj);
    parent.updated=Date.now();
    persist();
    renderTimeline();
    viewDoc('timeline',parentId);
  };
  window.deleteTimelineSubevent=function(parentId,subId){
    const parent=getDoc('timeline',parentId); if(!parent) return alert('타임라인 항목을 찾을 수 없습니다.');
    ensureTimelineSubevents(parent);
    const sub=parent.subEvents.find(s=>s.id===subId); if(!sub) return;
    if(!confirm(`'${sub.title||'세부 사건'}'을 삭제할까요?`)) return;
    parent.subEvents=parent.subEvents.filter(s=>s.id!==subId);
    parent.updated=Date.now();
    persist();
    renderTimeline();
    viewDoc('timeline',parentId);
  };

  window.renderTimelineSubeventSection=function(parentId){
    const card=document.getElementById('modalCard'); if(!card) return;
    let host=card.querySelector('.timelineSubDetailSection');
    const foot=card.querySelector('.detailFooter');
    if(!host){
      host=document.createElement('div');
      host.className='detailSection timelineSubDetailSection';
      if(foot) foot.before(host); else card.appendChild(host);
    }
    host.innerHTML=`<div class="timelineSubHead"><div class="detailLabel">세부 사건</div><button type="button" onclick="openTimelineSubeventEditor('${parentId}')">세부 사건 추가</button></div>${timelineSubWrapHtml(parentId,'detail',{showAddButton:false,actions:true})}`;
  };

  const __newTimelineFix24=newTimeline;
  newTimeline=async function(t){
    await __newTimelineFix24(t);
    const obj=typeof t==='string'?decodeObj(t):(t||{});
    const id=obj.id || document.querySelector('#modalCard .primary[onclick^="saveTimeline"]')?.getAttribute('onclick')?.match(/'([^']+)'/)?.[1];
    if(!id) return;
    const card=document.getElementById('modalCard'); if(!card) return;
    if(!card.querySelector('.timelineSubNote')){
      const foot=card.querySelector('.stack>.right:last-child');
      if(foot){
        const note=document.createElement('div');
        note.className='note timelineSubNote';
        note.textContent='세부 사건은 타임라인 항목을 먼저 저장한 뒤 상세창에서 추가할 수 있습니다.';
        foot.before(note);
      }
    }
  };

  const __renderTimelineFix24=renderTimeline;
  renderTimeline=async function(){
    await __renderTimelineFix24();
    const list=document.getElementById('timelineList'); if(!list) return;
    list.querySelectorAll('.timelineItem').forEach((el)=>{
      const match=String(el.getAttribute('onclick')||'').match(/'timeline','([^']+)'/);
      const id=match?.[1];
      const t=id?getDoc('timeline',id):null; if(!t) return; ensureTimelineSubevents(t);
      el.querySelector('.timelineSubWrap')?.remove();
      if(t.subEvents.length) el.insertAdjacentHTML('beforeend', timelineSubWrapHtml(t.id,'list',{showAddButton:false,actions:false}));
    });
    setTimeout(()=>decorateBulkSelectable(list),0);
  };

  const __viewDocFix24=viewDoc;
  viewDoc=async function(kind,id){
    await __viewDocFix24(kind,id);
    if(kind!=='timeline') return;
    const x=getDoc('timeline',id); if(!x) return;
    ensureTimelineSubevents(x);
    renderTimelineSubeventSection(id);
  };

  const __itemTextFix24=itemText;
  itemText=function(kind,x){
    let out=__itemTextFix24(kind,x);
    if(kind==='timeline'){
      const arr=ensureTimelineSubevents(x);
      if(arr.length){
        out += `\n\n세부 사건\n` + arr.map((s,i)=>`${i+1}. ${s.title}\n${s.body||''}${timelineSubLinksText(s.linkedIds)?`\n문서 링크: ${timelineSubLinksText(s.linkedIds)}`:''}`).join('\n\n');
      }
    }
    return out;
  };

  const __pdfDocumentHtmlFix24=pdfDocumentHtml;
  pdfDocumentHtml=async function(kind,x){
    let html=await __pdfDocumentHtmlFix24(kind,x);
    if(kind==='timeline') html=html.replace('</article>', `${timelineSubPdfHtml(x)}</article>`);
    return html;
  };

  const __projectEntryHtmlFix24=projectEntryHtml;
  projectEntryHtml=async function(kind,x){
    let html=await __projectEntryHtmlFix24(kind,x);
    if(kind==='timeline'){
      const extra=timelineSubPdfHtml(x);
      if(extra){
        const idx=html.lastIndexOf('</div>');
        if(idx>=0) html=html.slice(0,idx)+extra+html.slice(idx);
      }
    }
    return html;
  };

  const __pdfPrintCssFix24=pdfPrintCss;
  pdfPrintCss=function(){
    return __pdfPrintCssFix24()+`\n.timelinePdfSubBlock{margin-top:14px}.timelinePdfSubBlock h4{font-size:10.4pt;margin:0 0 7px}.timelinePdfSubList{margin:0 0 0 8px;padding-left:12px;border-left:2px solid #d6d4db}.timelinePdfSubItem{margin:0 0 10px;font-size:9.6pt;line-height:1.55}.timelinePdfSubItem:last-child{margin-bottom:0}.timelinePdfSubTitle{font-size:10.3pt;font-weight:760;margin-bottom:3px}.timelinePdfSubBody{color:#3a3941} .timelinePdfSubLinks{margin-top:4px;color:#66626d;font-size:8.9pt}.timelinePdfSubComments{margin-top:8px;padding:7px 9px;border:1px solid #dedce3;border-radius:6px;background:#f7f6f8;break-inside:auto}.timelinePdfSubCommentsTitle{font-size:8.8pt;font-weight:700;margin-bottom:5px}.timelinePdfSubComment{padding:5px 0;border-top:1px solid #e5e3e9;font-size:8.6pt;line-height:1.5;overflow-wrap:anywhere;break-inside:avoid}.timelinePdfSubCommentTime{font-size:7.5pt;color:#777582;margin-top:3px}`;
  };
})();

