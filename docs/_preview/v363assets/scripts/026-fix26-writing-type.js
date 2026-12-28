
(function(){
  const TYPES=['본편','외전','IF','잡썰','기타'];
  function wt(x){const t=String(x?.writingType||'').trim();return TYPES.includes(t)?t:'본편'}
  function typeOptions(selected){selected=TYPES.includes(selected)?selected:'본편';return TYPES.map(t=>`<option value="${t}" ${t===selected?'selected':''}>${t}</option>`).join('')}
  function typeBadge(x){return `<span class="writingTypeBadge">${esc(wt(x))}</span>`}
  window.fix26WritingType=wt;

  function ensureTypeFilter(kind){
    const host=document.getElementById(kind==='stories'?'projectStories':'projectSerials');if(!host)return;
    const id=kind+'WritingTypeFilter';if(document.getElementById(id))return;
    const list=document.getElementById(kind+'List');if(!list)return;
    const bar=document.createElement('div');bar.className='writingTypeFilterBar';
    bar.innerHTML=`<span class="writingTypeFilterLabel">글 유형</span><select id="${id}" onchange="${kind==='stories'?'renderStories()':'renderSerials()'}"><option value="">전체</option>${TYPES.map(t=>`<option value="${t}">${t}</option>`).join('')}</select>`;
    list.before(bar);syncAppSelect(document.getElementById(id));
  }
  function currentTypeFilter(kind){return document.getElementById(kind+'WritingTypeFilter')?.value||''}

  const baseSetup=setupSections;
  setupSections=function(){const r=baseSetup();setTimeout(()=>{ensureTypeFilter('stories');ensureTypeFilter('serials')},0);return r};

  const baseNewStory26=newStory;
  newStory=async function(x){
    const obj=typeof x==='string'?decodeObj(x):(x||{});const r=await baseNewStory26(x);
    setTimeout(()=>{
      if(document.getElementById('storyWritingType'))return;
      const title=document.getElementById('ttitle');if(!title)return;
      const box=document.createElement('div');box.className='writingTypeEditor';box.innerHTML=`<div class="meta">글 유형</div><select id="storyWritingType">${typeOptions(wt(obj))}</select>`;
      title.insertAdjacentElement('afterend',box);syncAppSelect(document.getElementById('storyWritingType'));
    },0);return r
  };
  const baseSaveStory26=saveStory;
  saveStory=async function(id){const t=document.getElementById('storyWritingType')?.value||'본편';const r=await baseSaveStory26(id);const d=getDoc('stories',id);if(d){d.writingType=TYPES.includes(t)?t:'본편';persist();await renderStories()}return r};

  const baseNewSerial26=newSerial;
  newSerial=function(x){
    const obj=typeof x==='string'?decodeObj(x):(x||{});const r=baseNewSerial26(x);
    setTimeout(()=>{
      if(document.getElementById('serialWritingType'))return;
      const anchor=document.getElementById('serialEpisode')||document.getElementById('serialTitle');if(!anchor)return;
      const box=document.createElement('div');box.className='writingTypeEditor';box.innerHTML=`<div class="meta">글 유형</div><select id="serialWritingType">${typeOptions(wt(obj))}</select>`;
      anchor.insertAdjacentElement('afterend',box);syncAppSelect(document.getElementById('serialWritingType'));
    },0);return r
  };
  const baseSaveSerial26=saveSerial;
  saveSerial=function(id){const t=document.getElementById('serialWritingType')?.value||'본편';const r=baseSaveSerial26(id);const d=getDoc('serials',id);if(d){d.writingType=TYPES.includes(t)?t:'본편';persist();renderSerials()}return r};

  function cardDocId(card,kind){
    const s=card.getAttribute('onclick')||'';
    const re=kind==='stories'?/viewDoc\(['\"]stories['\"],['\"]([^'\"]+)/:/viewSerial\(['\"]([^'\"]+)/;
    return s.match(re)?.[1]||'';
  }
  function postRender(kind){
    ensureTypeFilter(kind);const filter=currentTypeFilter(kind),list=document.getElementById(kind+'List');if(!list)return;
    const cards=[...list.querySelectorAll('.item')];let visible=0;
    for(const card of cards){
      const id=cardDocId(card,kind),x=getDoc(kind,id);if(!x)continue;
      const show=!filter||wt(x)===filter;card.style.display=show?'':'none';if(show)visible++;
      if(!card.querySelector('.writingTypeBadge')){
        const line=card.querySelector('.itemTitleLine');
        if(line){const badge=document.createElement('span');badge.className='writingTypeBadge';badge.textContent=wt(x);line.appendChild(badge)}
        else{const body=card.querySelector('.itemBody')||card;const holder=document.createElement('div');holder.className='chips';holder.innerHTML=typeBadge(x);body.insertAdjacentElement('afterbegin',holder)}
      }
    }
    if(kind==='stories'){
      for(const panel of list.querySelectorAll('.groupPanel')){
        const any=[...panel.querySelectorAll('.item')].some(c=>c.style.display!=='none');panel.style.display=(!filter||any)?'':'none';
      }
    }
    const count=document.getElementById(kind+'Count');if(count&&filter)count.textContent=`${filter} ${visible}개`;
    let empty=list.querySelector(':scope > .fix26TypeEmpty');
    if(filter&&visible===0){if(!empty){empty=document.createElement('div');empty.className='empty fix26TypeEmpty';empty.textContent='해당 글 유형의 항목이 없습니다.';list.appendChild(empty)}}else empty?.remove();
  }

  const baseRenderStories26=renderStories;
  renderStories=async function(){ensureTypeFilter('stories');const r=await baseRenderStories26();postRender('stories');return r};
  const baseRenderSerials26=renderSerials;
  renderSerials=function(){ensureTypeFilter('serials');const r=baseRenderSerials26();postRender('serials');return r};

  // 개별/프로젝트 TXT와 PDF에 글 유형을 가볍게 포함합니다.
  const baseItemText26=itemText;
  itemText=function(kind,x){let out=baseItemText26(kind,x);if((kind==='stories'||kind==='serials')&&out){const lines=out.split('\n');lines.splice(1,0,'유형: '+wt(x));out=lines.join('\n')}return out};
  const basePdfMeta26=pdfMetaTableHtml;
  pdfMetaTableHtml=function(kind,x){let html=basePdfMeta26(kind,x);if(kind!=='stories'&&kind!=='serials')return html;return html.replace('<tbody>',`<tbody><tr><th>글 유형</th><td>${esc(wt(x))}</td></tr>`)};
  const baseSerialMeta26=serialPdfMetaTable;
  serialPdfMetaTable=function(x){return baseSerialMeta26(x).replace('<tbody>',`<tbody><tr><th>글 유형</th><td>${esc(wt(x))}</td></tr>`)};
  const baseExportSerial26=exportSerialObject;
  exportSerialObject=function(x,format){if(format==='txt'){const title=x.title+(x.episode?'_'+x.episode:'');const txt=`${x.title}${x.episode?'\n'+x.episode:''}\n유형: ${wt(x)}\n\n${x.body||''}`;return appSaveBlob(new Blob(['\ufeff'+txt],{type:'text/plain;charset=utf-8'}),title+'.txt')}return baseExportSerial26(x,format)};

  // 기존 데이터는 저장값이 없어도 항상 본편으로 취급합니다. 실제 데이터 강제 변환은 하지 않아 구형 백업 호환을 유지합니다.
  setTimeout(()=>{ensureTypeFilter('stories');ensureTypeFilter('serials')},0);
})();
