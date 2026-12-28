
(()=>{

  function ensureProjectFolders(){if(!Array.isArray(db.projectFolders))db.projectFolders=[];}
  function folderById(id){ensureProjectFolders();return db.projectFolders.find(f=>f.id===id)||null}
  window.openProjectFolderManager=function(){
    ensureProjectFolders();
    openModal(`<div class="stack"><h2>프로젝트 파일 관리</h2><div class="note">프로젝트가 많을 때 관련 프로젝트를 하나의 파일처럼 묶어 관리합니다. 파일 색상은 홈의 ◎ 표시에도 적용됩니다.</div><div id="projectFolderEditList" class="projectFolderEditList">${db.projectFolders.map(f=>`<div class="projectFolderEditRow" data-id="${esc(f.id)}"><input class="pfName" value="${esc(f.name||'')}" placeholder="파일 이름"><input class="pfColor" type="color" value="${esc(f.color||'#6f6a7d')}"><button type="button" class="danger" onclick="this.closest('.projectFolderEditRow').remove()">삭제</button></div>`).join('')}</div><button type="button" onclick="addProjectFolderEditRow()">+ 파일 추가</button><div class="right"><button onclick="closeModal()">취소</button><button class="primary" onclick="saveProjectFolders()">저장</button></div></div>`);
  };
  window.addProjectFolderEditRow=function(){const h=document.getElementById('projectFolderEditList');if(!h)return;h.insertAdjacentHTML('beforeend',`<div class="projectFolderEditRow" data-id=""><input class="pfName" placeholder="파일 이름"><input class="pfColor" type="color" value="#6f6a7d"><button type="button" class="danger" onclick="this.closest('.projectFolderEditRow').remove()">삭제</button></div>`)};
  window.saveProjectFolders=function(){
    ensureProjectFolders();const oldIds=new Set(db.projectFolders.map(f=>f.id));const next=[];
    document.querySelectorAll('#projectFolderEditList .projectFolderEditRow').forEach(r=>{const name=r.querySelector('.pfName')?.value.trim();if(!name)return;const id=r.dataset.id||uid();next.push({id,name,color:r.querySelector('.pfColor')?.value||'#6f6a7d'})});
    const keep=new Set(next.map(f=>f.id));for(const p of db.projects||[])if(p.projectFolderId&&!keep.has(p.projectFolderId))p.projectFolderId='';db.projectFolders=next;persist();closeModal();renderProjects();if(typeof renderHome==='function'&&typeof active!=='undefined'&&active==='home')renderHome();
  };
  const oldNewProject=window.newProject;
  /* v3.1.7: 잠금/시크릿 프로젝트 수정 모달에서는 잠금 번호 확인 창(#projectPinGateInput)에
     '프로젝트 파일' 선택이 붙지 않도록, 실제 프로젝트 편집 창(#pname)이 뜰 때까지 기다렸다가 붙인다. */
  let projectFolderAttachTimer=0;
  let projectFolderAttachSeq=0;
  function attachProjectFolderPicker(obj, seq){
    const folderId=obj&&obj.projectFolderId?String(obj.projectFolderId):'';
    const stop=()=>{ if(projectFolderAttachTimer){ clearInterval(projectFolderAttachTimer); projectFolderAttachTimer=0; } };
    if(projectFolderAttachTimer) stop();
    let elapsed=0, hiddenMs=0;
    const tryAttach=()=>{
      if(seq!==projectFolderAttachSeq){ stop(); return; } // 새 newProject 호출이 오면 이전 대기는 즉시 종료
      elapsed+=50;
      const modal=document.getElementById('modal');
      const card=document.getElementById('modalCard');
      const open=!!(modal&&!modal.classList.contains('hidden')&&card);
      if(!open){ hiddenMs+=50; if(hiddenMs>=10000||elapsed>300000) stop(); return; }
      hiddenMs=0;
      if(!card.querySelector('#pname')) return; // 잠금 번호 확인 창 등 프로젝트 편집 창이 아니면 절대 붙이지 않는다
      if(document.getElementById('pProjectFolder')){ stop(); return; }
      const footer=[...card.querySelectorAll('.right')].pop(); if(!footer) return;
      const wrap=document.createElement('div');wrap.className='stack';
      wrap.innerHTML=`<div><div class="meta" style="margin-bottom:6px">프로젝트 파일</div><div class="row" style="grid-template-columns:minmax(0,1fr) auto"><select id="pProjectFolder"><option value="">파일에 넣지 않음</option>${db.projectFolders.map(f=>`<option value="${esc(f.id)}" ${folderId===f.id?'selected':''}>${esc(f.name)}</option>`).join('')}</select><button type="button" onclick="openProjectFolderManager()">파일 관리</button></div></div>`;
      footer.before(wrap);
      try{ if(typeof syncAppSelect==='function')syncAppSelect(document.getElementById('pProjectFolder')); }catch(_){ }
      stop();
    };
    projectFolderAttachTimer=setInterval(tryAttach,50);
    tryAttach();
  }
  window.newProject=function(p){
    const obj=typeof p==='string'?decodeObj(p):p;const r=oldNewProject.apply(this,arguments);ensureProjectFolders();
    try{ attachProjectFolderPicker(obj, ++projectFolderAttachSeq); }catch(_){ }
    return r;
  };
  const oldSaveProject=window.saveProject;
  window.saveProject=function(id){const sel=document.getElementById('pProjectFolder');const folderId=sel?sel.value:null;const r=oldSaveProject.apply(this,arguments);if(folderId!==null){const p=(db.projects||[]).find(x=>x.id===id);if(p){p.projectFolderId=folderId;persist();if(typeof renderProjects==='function')renderProjects();}}return r};
  function projectIdFromCard(card){const s=card.getAttribute('onclick')||'';return (s.match(/openProject\('([^']+)'\)/)||[])[1]||''}
  window.v39ApplyProjectFolders=async function(){
    ensureProjectFolders();
    const host=document.getElementById('projectList');
    if(!host||host.dataset.folderDecorating==='1')return;
    host.dataset.folderDecorating='1';
    try{
      document.getElementById('projectFolderArea')?.remove();
      const grouped=(db.projects||[]).filter(p=>p.projectFolderId&&folderById(p.projectFolderId));
      // Hide assigned projects from the normal grid, but render folder contents from the database,
      // never from the limited or list-mode DOM.
      const originalCards=new Map();
      [...host.querySelectorAll('.projectCard')].forEach(c=>{
        const id=c.dataset.projectId||projectIdFromCard(c);
        if(grouped.some(p=>String(p.id)===String(id))){originalCards.set(String(id),c.cloneNode(true));c.remove();}
      });
      const area=document.createElement('section');area.id='projectFolderArea';
      const bar=document.createElement('div');bar.className='projectFolderManageBar';
      bar.innerHTML='<span class="projectFolderSummary">파일 '+db.projectFolders.length+'개 · 보관 프로젝트 '+grouped.length+'개</span><button type="button" onclick="openProjectFolderManager()">파일 관리</button>';
      area.appendChild(bar);
      const folders=document.createElement('div');folders.className='projectFolderCollection';
      for(const f of db.projectFolders){
        const arr=grouped.filter(p=>p.projectFolderId===f.id);
        const d=document.createElement('details');d.className='projectFolderBlock';
        // In-memory only: preserve expanded folders while the app stays alive.
        d.open=!!window.__projectFolderSessionOpen?.[f.id];
        d.addEventListener('toggle',()=>{
          if(!d.isConnected)return;
          (window.__projectFolderSessionOpen ||= Object.create(null))[f.id]=d.open;
        });
        d.style.setProperty('--folderColor',f.color||'var(--theme)');
        d.innerHTML='<summary><span class="projectFolderName"></span><span class="projectFolderCount">'+arr.length+'개</span></summary><div class="projectFolderItems"></div>';
        d.querySelector('.projectFolderName').textContent=f.name;
        const items=d.querySelector('.projectFolderItems');
        for(const project of arr){
          // Reuse the normal project-card DOM when rendered; otherwise build the same
          // projectHead/projectStats/projectActions structure directly from the database.
          const card=document.createElement('article');
          card.className='card projectCard folderNativeCard';card.dataset.projectId=project.id;
          card.style.setProperty('--pcolor',project.color||'#7b61a8');
          const secret=!!project.secretMode || (typeof isSecretMode==='function'&&isSecretMode()) || (typeof secretMode!=='undefined'&&secretMode);
          if(secret){
            /* v3.4.5: 파일 밖 시크릿 카드와 100% 같은 마크업(secretProjectCard · secretProjectInner · 문구 · 넓은 수정 버튼)을 그대로 쓴다. --pcolor 상단 라인도 유지된다. */
            card.className=`card projectCard secretProjectCard${project.favorite?' isProjectFavorite':''}${project.lockEnabled?' hasProjectLock':''}`;
            card.setAttribute('aria-label','시크릿 프로젝트 열기');
            card.innerHTML=`${project.lockEnabled?'<span class="fix27ProjectLockBadge" aria-label="잠금 설정됨">🔒</span>':''}<div class="secretProjectInner"><div class="secretProjectMessage">시크릿 모드 중입니다</div><div class="projectActions secretProjectActions"><button onclick="event.stopPropagation();newProject(${encodeObj(project)})">수정</button></div></div>`;
            card.onclick=()=>openProject(project.id);
          }else{
            const cover=document.createElement(project.coverImageId?'img':'div');
            cover.className='folderCardCover'+(project.coverImageId?'':' folderCoverFallback');
            if(project.coverImageId){cover.alt='';getFile(project.coverImageId).then(src=>{if(src&&card.isConnected)cover.src=src;else{const fallback=document.createElement('div');fallback.className='folderCardCover folderCoverFallback';fallback.textContent='✧';cover.replaceWith(fallback)}}).catch(()=>{const fallback=document.createElement('div');fallback.className='folderCardCover folderCoverFallback';fallback.textContent='✧';cover.replaceWith(fallback)})}
            else cover.textContent='✧';
            const info=document.createElement('div');info.className='folderCardInfo';
            const title=document.createElement('h3');title.className='folderCardTitle';title.textContent=project.name||'제목 없음';title.title=project.name||'';
            const date=document.createElement('div');date.className='folderCardDate';date.textContent='생성 '+fmt(project.created)+' · 수정 '+fmt(project.updated||project.created);
            const desc=document.createElement('div');desc.className='folderCardDesc';desc.textContent=project.desc||'';
            const actions=document.createElement('div');actions.className='folderCardActions';
            const edit=document.createElement('button');edit.textContent='수정';edit.onclick=e=>{e.stopPropagation();newProject(project)};
            const del=document.createElement('button');del.textContent='삭제';del.className='danger';del.onclick=e=>{e.stopPropagation();trashProject(project.id)};
            actions.append(edit,del);info.append(title,date,desc,actions);card.append(cover,info);
            card.onclick=()=>openProject(project.id);
          }
          items.appendChild(card);
        }
        folders.appendChild(d);
      }
      area.appendChild(folders);
      // The divider and management row must be above every folder, never beside a project card.
      (document.getElementById('projectMore')||host).after(area);
    }finally{delete host.dataset.folderDecorating}
  };
  const oldRenderProjects=window.renderProjects;if(typeof oldRenderProjects==='function')window.renderProjects=async function(){const r=await oldRenderProjects.apply(this,arguments);await v39ApplyProjectFolders();return r};
  // Home folder badges are rendered directly by the home card() template.


  /* v41: one full PDF entry point, with explicit project selection and non-empty content. */
  async function optimizeFullPdfImages(html){
    if(!html.includes('data:image/'))return html;
    const root=document.createElement('div');root.innerHTML=html;
    const images=[...root.querySelectorAll('img')];
    for(let i=0;i<images.length;i++){
      const img=images[i],src=img.getAttribute('src')||'';
      if(src.startsWith('data:image/')&&src.length>40000){
        const result=await new Promise(resolve=>{
          const source=new Image();
          source.onload=()=>{try{
            const scale=Math.min(1,480/Math.max(source.naturalWidth,source.naturalHeight));
            const c=document.createElement('canvas');c.width=Math.max(1,Math.round(source.naturalWidth*scale));c.height=Math.max(1,Math.round(source.naturalHeight*scale));
            const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,0,0,c.width,c.height);
            resolve(c.toDataURL('image/jpeg',.48));c.width=0;c.height=0;
          }catch(_){resolve('')}};
          source.onerror=()=>resolve('');source.src=src;
        });
        if(result)img.setAttribute('src',result);
        else img.replaceWith(document.createTextNode('[이미지를 불러올 수 없음]'));
      }
      if(i%2===0)await new Promise(r=>setTimeout(r,12));
    }
    return root.innerHTML;
  }
  let fullPdfBusy=false;
  window.exportFullPdfV37=async function(){
    if(fullPdfBusy)return;fullPdfBusy=true;
    const selector=document.getElementById('exportProject');
    const pid=(selector&&selector.value)||currentProjectId||'';
    const p=(db.projects||[]).find(x=>String(x.id)===String(pid));
    if(!p){fullPdfBusy=false;return alert('내보낼 프로젝트를 찾을 수 없습니다. 프로젝트를 선택해 주세요.');}
    const defs=[['settings','설정'],['relations','관계도'],['characters','캐릭터'],['stories','장문'],['sseol','썰'],['sns','SNS'],['chatnovel','채팅 소설'],['serials','연재본'],['timeline','타임라인'],['characterTimelines','개별 타임라인'],['images','이미지']];
    let count=0;const sections=[];
    try{
      if(typeof SNS!=='undefined'&&p.projectType===SNS){
        const sns=snsProjectPdfHtml(pid);
        if(!sns||!sns.trim())throw Error('SNS 프로젝트 내용이 비어 있습니다.');
        sections.push(sns);count=1;
      }else{
        for(const [kind,label] of defs){
          if(['sseol','sns','chatnovel'].includes(kind)){
            const threads=(kind==='chatnovel'?(db.snsChatRooms||[]).filter(t=>String(t.project)===String(pid)):(db.socialThreads||[]).filter(t=>String(t.project)===String(pid)&&studioSocialScope(t)===kind)).sort((a,b)=>(a.created||0)-(b.created||0));
            if(threads.length){
              if(typeof window.studioSseolThreadPdf!=='function')throw Error('썰 PDF 변환기를 찾을 수 없습니다.');
              const entries=[];
              for(const t of threads){entries.push(await (kind==='chatnovel'?window.studioChatRoomPdf(t,pid):window.studioSseolThreadPdf(t,pid)));count++;}
              sections.push('<div class="fullPdfGroup fullSseolGroup"><h2 class="fullPdfCategory">'+esc(label)+'</h2>'+entries.join('')+'</div>');
            }
            continue;
          }
          const arr=(db[kind]||[]).filter(x=>String(x.project)===String(pid));
          if(!arr.length)continue;
          const entries=[];
          for(const x of arr){
            let entry=await selectedEntryHtml(kind,x);
            // Compress each entry immediately; do not retain all original base64 images.
            entry=await optimizeFullPdfImages(entry);
            if(!entry||!entry.trim())throw Error(label+' 항목 변환 실패: '+(x.title||x.name||x.id));
            entries.push(entry);count++;await new Promise(r=>setTimeout(r,0));
          }
          sections.push('<div class="fullPdfGroup"><h2 class="fullPdfCategory">'+esc(label)+'</h2>'+entries.join('')+'</div>');
        }
      }
      if(!count)return alert('선택한 프로젝트에 PDF로 내보낼 내용이 없습니다.');
      // Match the working selected-item PDF's DOM and stylesheet exactly.
      const body='<article class="pdfDoc fullPdfDoc"><header class="pdfHead"><div class="pdfEyebrow">프로젝트 전체 내보내기</div><h1>'+esc(p.name||'프로젝트')+'</h1></header><section class="projectSection">'+sections.join('')+'</section></article>';
      const extraCss=`
        @page{size:A4}
        /* Full export shares selected-export typography, tables and entry markup. */
        .fullPdfDoc .projectSection{margin:0!important}
        .fullPdfDoc .fullPdfGroup{display:block;break-inside:auto;page-break-inside:auto}
        .fullPdfDoc .fullPdfCategory{font-size:15pt;margin:0 0 12px;padding:0 0 6px;border-bottom:1px solid #d9d7df;break-after:avoid;page-break-after:avoid}
        .fullPdfDoc .projectEntry{break-inside:auto!important;page-break-inside:auto!important;overflow:visible!important;overflow-wrap:anywhere}
        .fullPdfDoc .projectEntry.storyEntry,.fullPdfDoc .projectEntry .entryBody,.fullPdfDoc .projectEntry .bodyText{break-inside:auto!important;page-break-inside:auto!important}
        .fullPdfDoc .fullPdfGroup:not(:first-child){break-before:page!important;page-break-before:always!important}
        .fullPdfDoc .fullPdfGroup>.projectEntry:not(:nth-child(2)){break-before:page!important;page-break-before:always!important}
        .fullPdfDoc .fullPdfGroup>.projectEntry:nth-child(2){break-before:auto!important;page-break-before:auto!important}
        .fullPdfDoc .fullSseolGroup{break-before:auto!important;page-break-before:auto!important}
        .fullPdfDoc .fullSseolGroup .sseolPdfThread{break-before:auto!important;page-break-before:auto!important}
        .fullPdfDoc .fullSseolGroup .sseolPdfImage{break-inside:avoid!important;page-break-inside:avoid!important}
        .fullPdfDoc .fullSseolGroup .sseolPdfImage img{max-height:300px!important;height:auto!important;width:auto!important;max-width:100%!important;object-fit:contain!important}
        .fullPdfDoc .metaTable tr,.fullPdfDoc .pdfImage,.fullPdfDoc .pdfHero{break-inside:avoid;page-break-inside:avoid}
        .fullPdfDoc img{max-width:100%;max-height:230mm;object-fit:contain}`;
      const standalone=appPrintDocument(p.name+'_전체',body).replace('</style>',extraCss+'</style>');
      if(!await appPrintFull(p.name+'_전체',standalone))
        alert('PDF 인쇄 기능을 사용할 수 없습니다.');
    }catch(e){console.error('Full PDF export failed',e);alert('전체 PDF 생성 실패: '+(e&&e.message||e));}finally{fullPdfBusy=false}
  };
  setTimeout(()=>{if(typeof renderProjects==='function')v39ApplyProjectFolders();if(typeof active!=='undefined'&&active==='home')v39DecorateHomeFolders()},0);
})();
