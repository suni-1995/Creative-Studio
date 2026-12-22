
// ===== fix25 test-3.2: manual order export + grouped PDF selection + sort button alignment =====
(function(){
  const groupedKinds=new Set(['settings','characters','stories']);

  function projectOf(pid){return (db.projects||[]).find(p=>p.id===pid)}
  function groupStore(kind){return kind==='settings'?'settingGroups':kind==='characters'?'characterGroups':'storyFolders'}
  function groupKeyForItem(kind,x){
    if(kind==='stories')return x.folderId?'g:'+x.folderId:'__none';
    const name=String(x.group||'').trim();
    if(!name)return '__none';
    const g=(db[groupStore(kind)]||[]).find(z=>z.project===x.project&&z.name===name);
    return g?'g:'+g.id:'name:'+name;
  }
  function groupNameForKey(kind,pid,key){
    if(key==='__none')return kind==='stories'?'폴더 없음':'미분류';
    if(key.startsWith('g:')){
      const id=key.slice(2),g=(db[groupStore(kind)]||[]).find(z=>z.project===pid&&z.id===id);
      return g?.name||(kind==='stories'?'폴더 없음':'미분류');
    }
    return key.startsWith('name:')?key.slice(5):key;
  }
  function defaultGroupKeys(kind,pid,arr){
    const keys=[];
    for(const g of (db[groupStore(kind)]||[]).filter(z=>z.project===pid).sort((a,b)=>(a.created||0)-(b.created||0)))keys.push('g:'+g.id);
    for(const x of arr){const k=groupKeyForItem(kind,x);if(!keys.includes(k))keys.push(k)}
    return keys;
  }
  function orderedGroupKeys(kind,pid,arr){
    const p=projectOf(pid),valid=defaultGroupKeys(kind,pid,arr),saved=Array.isArray(p?.categoryGroupOrder?.[kind])?p.categoryGroupOrder[kind]:[];
    const out=saved.filter(k=>valid.includes(k));for(const k of valid)if(!out.includes(k))out.push(k);return out;
  }
  function manualOrdered(kind,pid){
    const arr=(db[kind]||[]).filter(x=>x.project===pid).slice();
    const itemSort=(a,b)=>Number(a.displayOrder??1e9)-Number(b.displayOrder??1e9)||(a.created||0)-(b.created||0);
    if(!groupedKinds.has(kind))return arr.sort(itemSort);
    const keys=orderedGroupKeys(kind,pid,arr),rank=new Map(keys.map((k,i)=>[k,i]));
    return arr.sort((a,b)=>(rank.get(groupKeyForItem(kind,a))??1e9)-(rank.get(groupKeyForItem(kind,b))??1e9)||itemSort(a,b));
  }

  function withTempManualDisplayOrder(pid,kinds,fn){
    const restore=[];
    for(const kind of kinds){
      const ordered=manualOrdered(kind,pid);
      ordered.forEach((x,i)=>{restore.push([x,Object.prototype.hasOwnProperty.call(x,'displayOrder'),x.displayOrder]);x.displayOrder=i});
    }
    const restoreNow=()=>{for(const [x,had,val] of restore){if(had)x.displayOrder=val;else delete x.displayOrder}};
    try{
      const r=fn();
      if(r&&typeof r.then==='function')return r.finally(restoreNow);
      restoreNow();return r;
    }catch(e){restoreNow();throw e}
  }

  // 프로젝트 전체 TXT/PDF도 그룹/폴더 순서 + 내부 항목 순서를 그대로 사용합니다.
  const prevBuildTxt=buildTxt;
  buildTxt=function(pid){return withTempManualDisplayOrder(pid,['settings','characters','relations','stories'],()=>prevBuildTxt(pid))};
  const prevProjectPdfHtml=projectPdfHtml;
  projectPdfHtml=async function(pid){return await withTempManualDisplayOrder(pid,['settings','characters','relations','stories'],()=>prevProjectPdfHtml(pid))};

  function orderedExportGroups(category,pid){
    const arr=manualOrdered(category,pid);
    if(!groupedKinds.has(category))return [[selectedExportDefs().find(([k])=>k===category)?.[1]||category,arr,'all']];
    const keys=orderedGroupKeys(category,pid,arr),map=new Map(keys.map(k=>[k,[]]));
    for(const x of arr){const k=groupKeyForItem(category,x);if(!map.has(k))map.set(k,[]);map.get(k).push(x)}
    return [...map.entries()].filter(([,items])=>items.length).map(([key,items])=>[groupNameForKey(category,pid,key),items,key]);
  }

  window.fix25ToggleExportGroup=function(el,on){
    const d=el.closest('details');if(!d)return;
    d.querySelectorAll('input[name="pdfPick"]').forEach(x=>x.checked=!!on);
  };
  window.fix25SyncExportGroup=function(el){
    const d=el.closest('details');if(!d)return;const g=d.querySelector('.fix25ExportGroupPick');if(!g)return;
    const rows=[...d.querySelectorAll('input[name="pdfPick"]')];g.checked=rows.length>0&&rows.every(x=>x.checked);g.indeterminate=rows.some(x=>x.checked)&&!g.checked;
  };

  renderSelectedExport=function(){
    const host=document.getElementById('selectExportGroups');if(!host)return;
    const pid=v('exportProject');if(!pid){host.innerHTML='<div class="empty">프로젝트를 선택해 주세요.</div>';return}
    refreshSelectedExportCategory();const category=v('selectExportCategory');if(!category){host.innerHTML='<div class="empty">내보낼 항목이 없습니다.</div>';return}
    const arr=(db[category]||[]).filter(x=>x.project===pid);if(!arr.length){host.innerHTML='<div class="empty">이 카테고리에 항목이 없습니다.</div>';return}
    const row=x=>`<label class="selectExportRow"><input type="checkbox" name="pdfPick" value="${category}:${x.id}" onchange="fix25SyncExportGroup(this)"><span><b>${esc(titleOf(category,x)||'제목 없음')}</b><div class="meta">${esc(x.status||x.episode||x.type||x.fileName||'')}</div></span></label>`;
    const groups=orderedExportGroups(category,pid);
    host.innerHTML=groups.map(([name,items,key])=>`<details class="selectExportSubgroup23"><summary><span class="fix25ExportGroupTitle"><input class="fix25ExportGroupPick" type="checkbox" onclick="event.stopPropagation()" onchange="fix25ToggleExportGroup(this,this.checked)"><span>${esc(name)}</span></span><span class="meta">${items.length}개</span></summary><div class="selectExportRows">${items.map(row).join('')}</div></details>`).join('');
  };

  // 선택 PDF도 현재 직접정렬 순서대로 출력합니다. 그룹 전체 체크는 그 안의 개별 항목 체크로 처리됩니다.
  const prevExportSelectedPdf=exportSelectedPdf;
  exportSelectedPdf=async function(){
    const pid=v('exportProject');
    return await withTempManualDisplayOrder(pid,['settings','characters','relations','stories'],()=>prevExportSelectedPdf());
  };

  const style=document.createElement('style');style.textContent=`
    #fix25Sort_settings,#fix25Sort_characters,#fix25Sort_relations,#fix25Sort_stories{margin-left:auto}
    .fix25ExportGroupTitle{display:inline-flex;align-items:center;gap:10px;min-width:0}
    .fix25ExportGroupTitle input{width:20px;height:20px;flex:0 0 auto}
    .selectExportSubgroup23>summary{align-items:center}
    @media(max-width:560px){#fix25Sort_settings,#fix25Sort_characters,#fix25Sort_relations,#fix25Sort_stories{margin-left:auto}}
  `;document.head.appendChild(style);

  // 이미 프로젝트가 열린 상태에서도 버튼 위치와 내보내기 화면을 즉시 갱신합니다.
  setTimeout(()=>{try{renderSelectedExport()}catch(_){ }},0);
})();
