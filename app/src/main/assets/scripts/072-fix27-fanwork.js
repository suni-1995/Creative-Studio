
(function(){
  const FAN='fanwork', SOURCE_KINDS=new Set(['settings','characters','timeline']);
  const srcLabel=s=>({original:'원작',fan:'2차 창작',mixed:'혼합'}[s]||'2차 창작');
  const isFan=()=>currentProjectType()===FAN;

  const _projectTypeLabel=projectTypeLabel;
  projectTypeLabel=t=>t===FAN?'2차 창작 프로젝트':_projectTypeLabel(t);
  const _visibleTabs=projectTypeVisibleTabs;
  projectTypeVisibleTabs=t=>t===FAN?['recent','quickMemos','settings','characters','relations','images','sources','stories','serials','timeline','creativeWorks']:_visibleTabs(t);

  const _newProject=newProject;
  newProject=async function(p){
    let obj=p;if(typeof obj==='string'){try{obj=decodeObj(obj)}catch(_){}}obj=obj||{};
    const existing=obj.id?(db.projects||[]).find(x=>x.id===obj.id):null;
    const r=await _newProject(p); const card=document.getElementById('modalCard'); if(!card)return r;
    let sel=document.getElementById('ptype');
    if(existing?.projectType===FAN&&sel){
      const locked=document.createElement('div');locked.className='projectTypeLocked';locked.textContent='2차 창작 프로젝트 (변경 불가)';
      const note=document.createElement('div');note.className='note projectTypeLockNote';note.textContent='2차 창작 프로젝트는 출처 데이터를 보호하기 위해 생성 후 유형을 변경할 수 없습니다.';
      sel.replaceWith(locked);locked.after(note);sel=null;
    }else if(!existing&&sel&&!sel.querySelector('option[value="fanwork"]')){
      const o=document.createElement('option');o.value=FAN;o.textContent='2차 창작 프로젝트';sel.appendChild(o);try{syncAppSelect(sel)}catch(_){ }
    }
    const desc=document.getElementById('pdesc');
    if(desc&&!document.getElementById('fanworkOriginBox')){
      const box=document.createElement('div');box.id='fanworkOriginBox';box.className='fanworkOriginBox';
      const k=existing?.originalKind||obj.originalKind||'';
      box.innerHTML=`<b>원작 정보 <span class="meta">(선택)</span></b><input id="pOriginalTitle" placeholder="원작명" value="${esc(existing?.originalTitle||obj.originalTitle||'')}"><div class="row"><select id="pOriginalKind"><option value="">원작 종류 선택</option>${['만화','애니','소설','게임','영화 / 드라마','기타'].map(x=>`<option ${k===x?'selected':''}>${x}</option>`).join('')}</select><input id="pOriginalNote" placeholder="간단 메모" value="${esc(existing?.originalNote||obj.originalNote||'')}"></div>`;
      desc.before(box);try{syncAppSelect(document.getElementById('pOriginalKind'))}catch(_){ }
    }
    const refresh=()=>document.getElementById('fanworkOriginBox')?.classList.toggle('hidden',(existing?.projectType===FAN?FAN:(document.getElementById('ptype')?.value||''))!==FAN);
    document.getElementById('ptype')?.addEventListener('change',refresh);refresh(); return r;
  };

  const _saveProject=saveProject;
  saveProject=async function(id){
    const old=(db.projects||[]).find(x=>x.id===id), requested=old?.projectType===FAN?FAN:(document.getElementById('ptype')?.value||'');
    const info={originalTitle:document.getElementById('pOriginalTitle')?.value||'',originalKind:document.getElementById('pOriginalKind')?.value||'',originalNote:document.getElementById('pOriginalNote')?.value||''};
    const r=await _saveProject(id); const d=(db.projects||[]).find(x=>x.id===id); if(!d)return r;
    if(requested===FAN||old?.projectType===FAN){Object.assign(d,info,{projectType:FAN,projectTypeVersion:Math.max(Number(d.projectTypeVersion)||0,6)});persist();await renderProjects();if(currentProjectId===id)await openProject(id)} return r;
  };

  const _openProject=openProject;
  openProject=async function(id){const r=await _openProject(id),p=(db.projects||[]).find(x=>x.id===id);if(currentProjectId===id&&p?.projectType===FAN){installFilters();decorateAll()}return r};

  function addSourceField(obj,anchorId){if(!isFan()||document.getElementById('fanworkSource'))return;const a=document.getElementById(anchorId);if(!a)return;const w=document.createElement('label');w.className='fanworkSourceField';const v=obj?.fanSource||'fan';w.innerHTML=`<span>출처</span><select id="fanworkSource"><option value="original" ${v==='original'?'selected':''}>원작</option><option value="fan" ${v==='fan'?'selected':''}>2차 창작</option><option value="mixed" ${v==='mixed'?'selected':''}>혼합</option></select>`;(a.closest('.row')||a).insertAdjacentElement('afterend',w);try{syncAppSelect(document.getElementById('fanworkSource'))}catch(_){ }}


  const _newSetting=newSetting; newSetting=async x=>{let o=typeof x==='string'?decodeObj(x):(x||{});const r=await _newSetting(x);addSourceField(o,'stitle');enhanceProjectMusicEditorExp3('settings');return r};
  const _newCharacter=newCharacter; newCharacter=async x=>{let o=typeof x==='string'?decodeObj(x):(x||{});const r=await _newCharacter(x);addSourceField(o,'cname');enhanceProjectMusicEditorExp3('characters');return r};
  const _newRelation=newRelation; newRelation=async x=>{let o=typeof x==='string'?decodeObj(x):(x||{});const r=await _newRelation(x);addSourceField(o,'rtitle');return r};
  const _newTimeline=newTimeline; newTimeline=async x=>{let o=typeof x==='string'?decodeObj(x):(x||{});const r=await _newTimeline(x);addSourceField(o,'lttitle');return r};

  function afterSave(kind,id,src,render){if(!src)return;const d=getDoc(kind,id);if(d){d.fanSource=src;persist();render?.()}}
  const _saveSetting=saveSetting; saveSetting=async id=>{const s=isFan()?document.getElementById('fanworkSource')?.value:'';const r=await _saveSetting(id);afterSave('settings',id,s,renderSettings);cleanupPendingProjectMusicExp3();return r};
  const _saveCharacter=saveCharacter; saveCharacter=async id=>{const s=isFan()?document.getElementById('fanworkSource')?.value:'';const r=await _saveCharacter(id);afterSave('characters',id,s,renderCharacters);cleanupPendingProjectMusicExp3();return r};
  const _saveRelation=saveRelation; saveRelation=async id=>{const s=isFan()?document.getElementById('fanworkSource')?.value:'';const r=await _saveRelation(id);afterSave('relations',id,s,renderRelations);return r};
  const _saveTimeline=saveTimeline; saveTimeline=async id=>{const s=isFan()?document.getElementById('fanworkSource')?.value:'';const r=await _saveTimeline(id);afterSave('timeline',id,s,renderTimeline);return r};

  if(typeof window.openTimelineSubeventEditor==='function'){
    const _openSub=window.openTimelineSubeventEditor;window.openTimelineSubeventEditor=function(pid,sid=''){const p=getDoc('timeline',pid),o=(p?.subEvents||[]).find(x=>x.id===sid)||{},r=_openSub(pid,sid);if(isFan()){const a=document.getElementById('timelineSubTitle');if(a&&!document.getElementById('fanworkSubSource')){const w=document.createElement('label');w.className='fanworkSourceField';const v=o.fanSource||'fan';w.innerHTML=`<span>출처</span><select id="fanworkSubSource"><option value="original" ${v==='original'?'selected':''}>원작</option><option value="fan" ${v==='fan'?'selected':''}>2차 창작</option><option value="mixed" ${v==='mixed'?'selected':''}>혼합</option></select>`;a.insertAdjacentElement('afterend',w)}}return r};
    const _saveSub=window.saveTimelineSubevent;window.saveTimelineSubevent=function(pid,sid){const s=isFan()?document.getElementById('fanworkSubSource')?.value:'',r=_saveSub(pid,sid);if(s){const o=(getDoc('timeline',pid)?.subEvents||[]).find(x=>x.id===sid);if(o){o.fanSource=s;persist()}}return r};
  }

  const filters={settings:'',characters:'',relations:'',timeline:''}, _listData=listData;
  listData=function(kind,fields){let a=_listData(kind,fields);return isFan()&&SOURCE_KINDS.has(kind)&&filters[kind]?a.filter(x=>(x.fanSource||'fan')===filters[kind]):a};
  window.fix27SetSourceFilter=(kind,val)=>{filters[kind]=val||'';({settings:renderSettings,characters:renderCharacters,relations:renderRelations,timeline:renderTimeline}[kind])?.()};
  function installFilter(kind){if(!isFan())return;const sec=document.getElementById('project'+kind[0].toUpperCase()+kind.slice(1));if(!sec||sec.querySelector('.fanworkSourceFilter'))return;const bar=sec.querySelectorAll('.toolbar')[1]||sec.querySelector('.toolbar');if(!bar)return;const host=bar.querySelector('.right')||bar,s=document.createElement('select');s.className='filterSel fanworkSourceFilter';s.innerHTML='<option value="">출처 전체</option><option value="original">원작</option><option value="fan">2차 창작</option><option value="mixed">혼합</option>';s.value=filters[kind];s.onchange=()=>fix27SetSourceFilter(kind,s.value);host.prepend(s);try{syncAppSelect(s)}catch(_){ }}
  function installFilters(){['settings','characters'].forEach(installFilter)}
  function findId(el,kind){const s=el.getAttribute('onclick')||'';return s.match(new RegExp("viewDoc\\('"+kind+"','([^']+)'\\)"))?.[1]||s.match(new RegExp("fix25MoveItemStable\\('"+kind+"','([^']+)'"))?.[1]||''}
  function decorate(kind){if(!isFan())return;const list=document.getElementById(kind+'List');if(!list)return;list.querySelectorAll('.item[onclick],.fix25OrderRow').forEach(el=>{if(el.querySelector('.fanSourceBadge'))return;const id=findId(el,kind),d=id&&getDoc(kind,id);if(!d)return;const b=document.createElement('span');b.className='fanSourceBadge';b.textContent=srcLabel(d.fanSource||'fan');const line=el.querySelector('.itemTitleLine,.timelineTitleLine');if(line)line.appendChild(b);else el.querySelector('b')?.insertAdjacentElement('afterend',b)})}
  function decorateAll(){['settings','characters','timeline'].forEach(decorate)}
  const obs=new MutationObserver(()=>{if(isFan())setTimeout(()=>{installFilters();decorateAll()},0)});const pv=document.getElementById('projectView');if(pv)obs.observe(pv,{childList:true,subtree:true});

  const _itemText=itemText; itemText=function(kind,x){let t=_itemText(kind,x);if(SOURCE_KINDS.has(kind)&&projectById(x?.project)?.projectType===FAN){const a=t.split('\n');a.splice(1,0,'출처: '+srcLabel(x.fanSource||'fan'));t=a.join('\n')}return t};
  if(typeof projectEntryHtml==='function'){const _entry=projectEntryHtml;projectEntryHtml=async function(kind,x){let h=await _entry(kind,x);if(SOURCE_KINDS.has(kind)&&projectById(x?.project)?.projectType===FAN)h=h.replace(/(<div class="projectEntry[^>]*>)/,`$1<div class="entryEyebrow">출처: ${esc(srcLabel(x.fanSource||'fan'))}</div>`);return h}};
})();
