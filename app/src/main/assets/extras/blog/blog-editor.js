(function editorModule(){
 const allowed=new Set(['DIV','P','BR','B','STRONG','I','EM','U','SPAN','FONT','BLOCKQUOTE','HR','IMG','H2','H3','UL','OL','LI']);
 function cleanMoreTitle(v){return String(v==null?'':v).replace(/\s+/g,' ').trim().slice(0,60)}
 function morePart(parent,cls){for(const c of parent.children)if(c.classList&&c.classList.contains(cls))return c;return null}
 function clean(html){const t=document.createElement('template');t.innerHTML=html||'';function walk(n){for(const el of [...n.childNodes]){if(el.nodeType===3)continue;if(el.nodeType!==1){el.remove();continue}if(el.tagName==='DIV'&&(el.dataset.blogMore!==undefined||el.classList.contains('blogMoreBlock'))){const widget=el.classList.contains('blogMoreBlock');let src=widget?morePart(el,'blogMoreBody'):el;const head=widget?morePart(el,'blogMoreHead'):null,titleEl=head?morePart(head,'blogMoreTitle'):null,title=cleanMoreTitle(titleEl?titleEl.textContent:el.dataset.blogTitle);if(!src){if(head)head.remove();src=el}walk(src);const out=document.createElement('div');out.dataset.blogMore='1';out.dataset.blogTitle=title||'더보기';for(const k of [...src.childNodes])out.appendChild(k);el.replaceWith(out);continue}if(!allowed.has(el.tagName)){el.replaceWith(document.createTextNode(el.textContent||''));continue}const mid=el.dataset.blogMedia||'',fid=el.dataset.blogFile||'',styles={color:el.style.color,fontSize:el.style.fontSize,textAlign:el.style.textAlign,fontWeight:el.style.fontWeight,fontStyle:el.style.fontStyle,textDecoration:el.style.textDecoration},sz=el.getAttribute('size'),co=el.getAttribute('color');for(const a of [...el.attributes])el.removeAttribute(a.name);if(el.tagName==='SPAN'&&mid){if(!/^bm_[a-z0-9]+$/i.test(mid)){el.remove();continue}el.dataset.blogMedia=mid;el.textContent='';continue}if(el.tagName==='IMG'){if(!/^blog_[a-z0-9]+$/i.test(fid)){el.remove();continue}el.dataset.blogFile=fid;el.alt='첨부 이미지'}else{for(const [k,v] of Object.entries(styles))if(v)el.style[k]=v;if(el.tagName==='FONT'){if(/^[1-7]$/.test(sz||''))el.setAttribute('size',sz);if(co&&/^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(co))el.setAttribute('color',co)}}walk(el)}}walk(t.content);return t.innerHTML}
 function template(h){const t=document.createElement('template');t.innerHTML=clean(h);return t}
 function files(h){return [...new Set([...template(h).content.querySelectorAll('img[data-blog-file]')].map(i=>i.dataset.blogFile))]}
 function normalizeMedia(h,rows){const refs=new Set([...template(h).content.querySelectorAll('[data-blog-media]')].map(i=>i.dataset.blogMedia));return (Array.isArray(rows)?rows:[]).filter(m=>m&&refs.has(m.id)&&/^bm_[a-z0-9]+$/i.test(m.id)&&((m.blogMediaKind==='audio'&&/^[a-f0-9]{64}$/i.test(m.internalMusicId||''))||(m.blogMediaKind==='video'&&/^[a-f0-9]{64}$/i.test(m.internalVideoId||'')))).map(m=>({...m,sourceUri:''}))}
 function plain(h,skipMore){const t=template(h);if(skipMore)for(const m of [...t.content.querySelectorAll('div[data-blog-more]')])m.remove();return t.content.textContent||''}
 const validImage=d=>typeof d==='string'&&/^data:image\/(?:png|jpeg|jpg|gif|webp|bmp|avif);/i.test(d);
 async function hydrate(root){for(const i of root.querySelectorAll('img[data-blog-file]'))try{const d=await getFile(i.dataset.blogFile);if(i.isConnected&&validImage(d))i.src=d}catch(e){console.error(e)}}
 function mediaLabel(m){const d=Math.floor((Number(m.duration)||0)/1000);return (m.title||m.name||'첨부 파일')+' · '+Math.floor(d/60)+':'+String(d%60).padStart(2,'0')}
 function mediaCard(el,m,editing=false){el.className='blogMediaCard';el.contentEditable='false';el.replaceChildren();const label=document.createElement('span');label.className='blogMediaLabel';label.textContent=m?(m.blogMediaKind==='video'?'🎬 ':'♪ ')+mediaLabel(m):'첨부 파일 정보 없음';el.append(label);if(!m||editing)return;const play=document.createElement('button');play.type='button';play.textContent='▶ 재생';el.append(play);play.onclick=()=>{try{if(m.blogMediaKind==='audio'){const j=JSON.stringify(m);if(Android.isProjectMusicPlaying(j)){Android.pauseMusic();play.textContent='▶ 재생'}else{if(!Android.hasInternalProjectMusic(m.internalMusicId))throw Error('음악 보관본이 없습니다.');Android.playProjectMusic(j);play.textContent='Ⅱ 일시정지'}}else{if(!Android.hasInternalProjectMusic(m.internalVideoId))throw Error('영상 보관본이 없습니다.');if(el.querySelector('video'))return;Android.pauseMusic?.();const v=document.createElement('video');v.controls=true;v.playsInline=true;v.preload='none';const url=Android.getBlogVideoUrl(m.internalVideoId,m.mime||'video/mp4');if(!url)throw Error('영상 재생을 준비하지 못했습니다.');v.src=url;v.setAttribute('controlslist','nofullscreen nodownload');v.onerror=()=>{v.remove();play.hidden=false;play.textContent='▶ 다시 재생';};el.append(v);play.hidden=true;v.play().catch(()=>{})}}catch(e){alert(e.message||'재생할 수 없습니다.')}};if(m.blogMediaKind==='video'){const full=document.createElement('button');full.type='button';full.textContent='⛶ 전체 화면';full.onclick=()=>{el.querySelector('video')?.pause();Android.openBlogVideo(m.internalVideoId,m.title||m.name||'동영상')};el.append(full)}}
 function hydrateMedia(root,rows,editing=false){const map=new Map((rows||[]).map(m=>[m.id,m]));for(const el of root.querySelectorAll('[data-blog-media]'))mediaCard(el,map.get(el.dataset.blogMedia),editing)}
 const requests=new Map();window.onBlogMediaPicked=(token,raw)=>{const cb=requests.get(token);requests.delete(token);try{const m=JSON.parse(raw);if(cb)cb(m);else if(m?.internalMusicId||m?.internalVideoId)window.cleanupBlogMedia?.([m.internalMusicId||m.internalVideoId])}catch(e){if(cb)cb(null,e.message)}};window.onBlogMediaFailed=(token,message)=>{const cb=requests.get(token);requests.delete(token);if(cb)cb(null,message)};
 function icon(name){const paths={left:'M3 5h18M3 10h12M3 15h18M3 20h12',center:'M3 5h18M6 10h12M3 15h18M6 20h12',right:'M3 5h18M9 10h12M3 15h18M9 20h12',quote:'M4 12h6V5H4v7l-1 5M14 12h6V5h-6v7l-1 5',line:'M3 12h18',image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h.01',audio:'M9 18V5l12-2v13M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0M21 16a3 2 0 1 1-6 0 3 2 0 1 1 6 0',video:'M3 5h18v14H3zM10 9l6 3-6 3z',more:'M4 5h16M4 10h16M8 14l4 4 4-4',toc:'M4 6h.01M9 6h11M4 12h.01M9 12h11M4 18h.01M9 18h11',up:'M12 20V4M5 11l7-7 7 7',down:'M12 4v16M5 13l7 7 7-7',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'};return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'}
 function mount(host,p,opts){
 host.innerHTML=`<input id="blogTitle" placeholder="제목" value="${esc(p.title||'')}"><div class="blogCategoryRow"><select id="blogCategory">${opts}</select><button type="button" id="blogFavoriteToggle" class="blogFavoriteToggle" aria-pressed="${p.favorite?'true':'false'}">${p.favorite?'★ 즐겨찾기':'☆ 즐겨찾기'}</button></div><input id="blogTags" placeholder="태그 (쉼표 구분)" value="${esc(p.tags||'')}"><div class="blogTools"><button data-cmd="bold" title="굵게" aria-label="굵게"><b>B</b></button><button data-cmd="italic" title="기울임" aria-label="기울임"><i>I</i></button><button data-cmd="underline" title="밑줄" aria-label="밑줄"><u>U</u></button><select id="blogSize" aria-label="글자 크기"><option value="">Aa</option>${[2,3,4,5,6].map(n=>`<option value="${n}">${n}</option>`).join('')}</select><label class="blogColorDot" title="글자색" style="--ink:#222222"><input id="blogColor" type="color" value="#222222" aria-label="글자색"></label><button data-cmd="justifyLeft" title="왼쪽" aria-label="왼쪽">${icon('left')}</button><button data-cmd="justifyCenter" title="중앙" aria-label="중앙">${icon('center')}</button><button data-cmd="justifyRight" title="오른쪽" aria-label="오른쪽">${icon('right')}</button><button data-cmd="formatBlock" data-value="blockquote" title="인용" aria-label="인용">${icon('quote')}</button><button data-cmd="insertHorizontalRule" title="구분선" aria-label="구분선">${icon('line')}</button><button id="blogAddImage" title="이미지" aria-label="이미지">${icon('image')}</button><input id="blogImageFile" type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/bmp,image/avif" multiple hidden><button id="blogAddAudio" title="음악 첨부" aria-label="음악 첨부">${icon('audio')}</button><button id="blogAddVideo" title="영상 첨부 (최대 30분)" aria-label="영상 첨부">${icon('video')}</button><button id="blogImageUp" title="첨부 ↑" aria-label="첨부 ↑">${icon('up')}</button><button id="blogImageDown" title="첨부 ↓" aria-label="첨부 ↓">${icon('down')}</button><button id="blogImageRemove" title="첨부 삭제" aria-label="첨부 삭제">${icon('trash')}</button><button id="blogAddMore" title="더보기 블록 (접기/펼치기)" aria-label="더보기 블록">${icon('more')}</button><button id="blogAddHeading" title="소제목 (목차)" aria-label="소제목 (목차)">${icon('toc')}</button></div><small id="blogMediaCounts" class="blogMediaCounts"></small><div id="blogBody" class="blogBody" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="내용을 작성하세요">${clean(p.html)}</div><small id="blogSaveStatus"></small>`;
 const $=s=>host.querySelector(s),body=$('#blogBody');let range=null,selected=null,disposed=false,media=normalizeMedia(p.html,p.media),pending=false,picker=null,favorite=!!p.favorite;
 const favBtn=$('#blogFavoriteToggle');
 const paintFavorite=()=>{if(!favBtn)return;favBtn.textContent=favorite?'★ 즐겨찾기':'☆ 즐겨찾기';favBtn.setAttribute('aria-pressed',String(favorite));favBtn.classList.toggle('on',favorite)};
 paintFavorite();
 if(favBtn)favBtn.onclick=()=>{favorite=!favorite;paintFavorite();changed()};
 // The blog body grows with its text; #blogRoot is the actual scroll container.
 const scrollRoot=host.closest('#blogRoot'),viewport=window.visualViewport;
 let caretFrame=0,caretTimer=0;
 function revealCaret(){
 if(disposed||!scrollRoot||!body.isConnected||document.activeElement!==body||scrollRoot.hidden||scrollRoot.classList.contains('blogMusicAway'))return;
 const s=getSelection();if(!s?.rangeCount||!body.contains(s.focusNode))return;
 const r=document.createRange();r.setStart(s.focusNode,s.focusOffset);r.collapse(true);
 if(typeof r.getBoundingClientRect!=='function')return;let rect=r.getBoundingClientRect();
 if(!rect.height&&s.focusNode.nodeType===1){
 const node=s.focusNode.childNodes[s.focusOffset]||s.focusNode.childNodes[s.focusOffset-1];
 if(node?.nodeType===1)rect=node.getBoundingClientRect();
 }
 if(!rect.height)return;
 const bounds=scrollRoot.getBoundingClientRect(),top=viewport?.offsetTop||0,bottom=top+(viewport?.height||window.innerHeight);
 const nav=scrollRoot.querySelector('.blogNav')?.getBoundingClientRect(),header=scrollRoot.querySelector('.blogHeader')?.getBoundingClientRect();
 const overlap=Math.max(0,bounds.bottom-bottom);
 scrollRoot.style.setProperty('padding-bottom','calc(88px + env(safe-area-inset-bottom,0px) + '+Math.ceil(overlap)+'px)');
 const lower=Math.min(bottom,bounds.bottom,nav&&nav.top>=top&&nav.top<bottom?nav.top:bottom)-16;
 const upper=Math.max(top,bounds.top,header?.bottom||0)+8;
 if(lower<=upper)return;
 if(rect.bottom>lower)scrollRoot.scrollTop+=rect.bottom-lower;
 else if(rect.top<upper)scrollRoot.scrollTop+=rect.top-upper;
 }
 function scheduleCaret(){if(disposed)return;cancelAnimationFrame(caretFrame);caretFrame=requestAnimationFrame(revealCaret);clearTimeout(caretTimer);caretTimer=setTimeout(revealCaret,180)}
 function resetCaret(){cancelAnimationFrame(caretFrame);clearTimeout(caretTimer);scrollRoot?.style.removeProperty('padding-bottom')}
 for(const event of ['input','keyup','focus','compositionend','pointerup'])body.addEventListener(event,scheduleCaret);
 body.addEventListener('blur',resetCaret);
 document.addEventListener('selectionchange',scheduleCaret);
 viewport?.addEventListener('resize',scheduleCaret);
 window.addEventListener('resize',scheduleCaret);
 const remember=()=>{const s=getSelection();if(s?.rangeCount&&body.contains(s.getRangeAt(0).commonAncestorContainer))range=s.getRangeAt(0).cloneRange()};
 const restore=()=>{body.focus();const s=getSelection();if(range&&body.contains(range.commonAncestorContainer)){s.removeAllRanges();s.addRange(range)}else{s.selectAllChildren(body);s.collapseToEnd()}};
 const read=()=>({title:$('#blogTitle').value,category:$('#blogCategory').value,tags:$('#blogTags').value,favorite,html:clean(body.innerHTML),media:normalizeMedia(body.innerHTML,media)});
 const changed=()=>{if(disposed)return;try{updateMediaCounts()}catch(_){}host.dispatchEvent(new Event('blogchange'))};
 for(const el of [$('#blogTitle'),$('#blogCategory'),$('#blogTags'),body]){el.addEventListener('input',changed);el.addEventListener('change',changed)}
 body.addEventListener('keyup',remember);body.addEventListener('pointerup',remember);
 body.addEventListener('click',e=>{if(Date.now()<moreClickUntil){e.preventDefault();return}const tg=e.target.closest('.blogMoreToggle');if(tg&&body.contains(tg)){e.preventDefault();const wrap=tg.closest('.blogMoreBlock');if(wrap)foldMore(wrap,!wrap.classList.contains('blogMoreFolded'));return}selected?.classList.remove('blogImageSelected');selected=e.target.closest('img,[data-blog-media]');if(selected&&!body.contains(selected))selected=null;selected?.classList.add('blogImageSelected');remember()});
 body.addEventListener('input',e=>{if(e.target&&e.target.classList&&e.target.classList.contains('blogMoreTitle')){const wrap=e.target.closest('.blogMoreBlock');if(wrap)wrap.dataset.blogTitle=cleanMoreTitle(e.target.textContent||'')||'더보기'}});
 body.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.classList&&e.target.classList.contains('blogMoreTitle'))e.preventDefault()});
 body.addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData?.getData('text/plain')||'');changed()});
 host.querySelectorAll('[data-cmd]').forEach(btn=>{btn.onmousedown=e=>e.preventDefault();btn.onclick=()=>{restore();document.execCommand(btn.dataset.cmd,false,btn.dataset.value||null);remember();changed()}});
 $('#blogSize').onchange=e=>{if(e.target.value){restore();document.execCommand('fontSize',false,e.target.value);remember();changed();e.target.value=''}};
 $('#blogColor').oninput=e=>e.target.parentElement.style.setProperty('--ink',e.target.value);$('#blogColor').onchange=e=>{e.target.parentElement.style.setProperty('--ink',e.target.value);restore();document.execCommand('foreColor',false,e.target.value);remember();changed()};
 function closePicker(){picker?.remove();picker=null}
 function requestMedia(kind,libraryId){if(pending||disposed)return;if(kind==='video'&&mediaCounts().video>=LIMIT_VIDEO){alert('영상은 한 글에 최대 3개까지 넣을 수 있어요.');return}const token='bm_'+uid();pending=true;closePicker();$('#blogSaveStatus').textContent='첨부 파일 준비 중…';requests.set(token,(m,error)=>{pending=false;if(disposed){if(m)window.cleanupBlogMedia?.([m.internalMusicId||m.internalVideoId]);return}$('#blogSaveStatus').textContent='';if(error){alert(error);return}if(!m)return;if(kind==='video'&&mediaCounts().video>=LIMIT_VIDEO){alert('영상은 한 글에 최대 3개까지 넣을 수 있어요.');window.cleanupBlogMedia?.([m.internalMusicId||m.internalVideoId]);return}try{m.id=token;m.blogMediaKind=kind;m.sourceUri='';media.push(m);restore();const selection=getSelection(),r=selection.getRangeAt(0);r.deleteContents();const el=document.createElement('span');el.dataset.blogMedia=token;mediaCard(el,m,true);r.insertNode(el);const br=document.createElement('br');el.after(br);r.setStartAfter(br);r.collapse(true);selection.removeAllRanges();selection.addRange(r);remember();changed()}catch(e){alert(e.message);window.cleanupBlogMedia?.([m.internalMusicId||m.internalVideoId])}});try{if(libraryId!=null)Android.importBlogMusic(String(libraryId),token);else Android.chooseBlogMedia(kind,token)}catch(e){requests.delete(token);pending=false;$('#blogSaveStatus').textContent='';alert(e.message)}}
 function musicPicker(){if(pending)return;remember();if(!window.Android?.importBlogMusic)return alert('Android 앱에서 사용할 수 있습니다.');if(!Android.hasMusicPermission()){Android.requestMusicPermission();return alert('음악 접근 권한을 허용한 뒤 다시 선택해 주세요.')}closePicker();picker=document.createElement('div');picker.className='blogMediaPicker';picker.innerHTML='<section><header><h3>음악 라이브러리</h3><button data-close>닫기</button></header><input data-search placeholder="곡 제목 / 아티스트 검색"><div data-songs></div></section>';host.append(picker);picker.querySelector('[data-close]').onclick=closePicker;const rows=readDeviceMusicForProjectExp3(),q=picker.querySelector('[data-search]'),songs=picker.querySelector('[data-songs]');const draw=()=>{songs.replaceChildren();const search=q.value.trim().toLowerCase();for(const t of rows.filter(t=>String((t.title||'')+' '+(t.artist||'')).toLowerCase().includes(search))){if(t.id==null)continue;const b=document.createElement('button');b.type='button';const title=t.title||'제목 없음',artist=t.artist||'';const name=document.createElement('span');name.className='blogSongTitle';name.textContent=title;b.append(name);if(artist&&artist!==title&&artist!=='<unknown>'){const sub=document.createElement('span');sub.className='blogSongArtist';sub.textContent=artist;b.append(sub)}b.title=title;b.onclick=()=>requestMedia('audio',t.id);songs.append(b)}if(!songs.childElementCount)songs.textContent='음악이 없습니다.'};q.oninput=draw;draw()}
 $('#blogAddAudio').onclick=musicPicker;$('#blogAddVideo').onclick=()=>{remember();if(!window.Android?.chooseBlogMedia)return alert('Android 앱에서 사용할 수 있습니다.');requestMedia('video')};
 const file=$('#blogImageFile');$('#blogAddImage').onclick=()=>{remember();if(mediaCounts().image>=LIMIT_IMAGE){alert('이미지는 한 글에 최대 30개까지 넣을 수 있어요.');return}file.click()};
 file.onchange=async()=>{const picked=[...(file.files||[])];if(!picked.length)return;try{const room=Math.max(0,LIMIT_IMAGE-mediaCounts().image);if(!room){alert('이미지는 한 글에 최대 30개까지 넣을 수 있어요.');return}const usable=picked.slice(0,room);for(const f of usable){if(mediaCounts().image>=LIMIT_IMAGE)break;const d=await fileToData(f);if(!validImage(d))throw Error('지원하지 않는 이미지 형식입니다.');if(disposed)return;if(mediaCounts().image>=LIMIT_IMAGE)break;const id='blog_'+uid();await putFile(id,d);if(disposed)return;restore();const s=getSelection(),r=s.getRangeAt(0);r.deleteContents();const im=document.createElement('img');im.dataset.blogFile=id;im.src=d;im.alt='첨부 이미지';r.insertNode(im);selected?.classList.remove('blogImageSelected');selected=im;im.classList.add('blogImageSelected');r.setStartAfter(im);r.collapse(true);s.removeAllRanges();s.addRange(r);remember();changed()}if(usable.length<picked.length)alert('이미지는 한 글에 최대 30개까지 넣을 수 있어요.'+(usable.length?' ('+usable.length+'개만 추가했어요)':''))}catch(e){alert(e.message)}finally{file.value=''}};
 function move(d){
 if(!selected||!body.contains(selected))return alert('본문 첨부 파일을 먼저 선택해 주세요.');
 // Find the adjacent visible content across nested paragraph boundaries.
 const walker=document.createTreeWalker(body,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode(n){if(n.nodeType===3)return n.parentElement?.closest('[data-blog-media]')?NodeFilter.FILTER_REJECT:n.textContent.trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;if(n.parentElement?.closest('[data-blog-media]'))return NodeFilter.FILTER_REJECT;return n.matches('img,hr,br,[data-blog-media]')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP}});
 const units=[];while(walker.nextNode())units.push(walker.currentNode);
 const i=units.indexOf(selected),neighbor=units[i+d];if(!neighbor)return;
 let target=neighbor;
 // Move across a whole paragraph if it contains no selected image.
 while(target.parentNode!==body&&!target.parentNode.contains(selected))target=target.parentNode;
 const r=document.createRange();if(d<0)r.setStartBefore(target);else r.setStartAfter(target);r.collapse(true);
 r.insertNode(selected);body.normalize();selected.classList.add('blogImageSelected');
 const caret=document.createRange();caret.setStartAfter(selected);caret.collapse(true);range=caret.cloneRange();
 selected.scrollIntoView({block:'nearest'});changed();
 }
 for(const id of ['blogImageUp','blogImageDown','blogImageRemove'])$('#'+id).onmousedown=e=>e.preventDefault();$('#blogImageUp').onclick=()=>move(-1);$('#blogImageDown').onclick=()=>move(1);$('#blogImageRemove').onclick=()=>{if(selected){selected.remove();selected=null;changed()}else alert('본문 첨부 파일을 먼저 선택해 주세요.')};
  const LIMIT_IMAGE=30,LIMIT_VIDEO=3;
 function createMoreBlock(title){
   const wrap=document.createElement('div');wrap.className='blogMoreBlock';wrap.dataset.blogMore='1';wrap.dataset.blogTitle=title||'더보기';wrap.contentEditable='false';
   const head=document.createElement('div');head.className='blogMoreHead';
   const btn=document.createElement('button');btn.type='button';btn.className='blogMoreToggle';btn.textContent='▾';btn.setAttribute('aria-label','더보기 접기');btn.setAttribute('aria-expanded','true');
   const t=document.createElement('span');t.className='blogMoreTitle';t.contentEditable='true';t.dataset.placeholder='제목';t.textContent=title||'더보기';
   const handle=document.createElement('span');handle.className='blogMoreHandle';handle.textContent='⋮⋮';handle.title='길게 눌러 위치 이동';handle.setAttribute('role','img');handle.setAttribute('aria-label','길게 눌러 더보기 블록 이동');
   head.append(btn,t,handle);
   const bd=document.createElement('div');bd.className='blogMoreBody';bd.contentEditable='true';
   wrap.append(head,bd);return wrap;
 }
 function foldMore(wrap,fold){if(!wrap)return;wrap.classList.toggle('blogMoreFolded',!!fold);const head=morePart(wrap,'blogMoreHead'),btn=head?morePart(head,'blogMoreToggle'):null;if(btn){btn.textContent=fold?'▸':'▾';btn.setAttribute('aria-label',fold?'더보기 펼치기':'더보기 접기');btn.setAttribute('aria-expanded',String(!fold))}}
 // v3.1.9: 작성 화면에서 더보기 블록 헤더(⋮⋮ 손잡이)를 길게 탭하면 다른 블록 사이로 이동.
 const MORE_PRESS_MS=420,MORE_PRESS_SLOP=8;
 let morePress=null,moreMove=null,moreClickUntil=0;
 function cancelMorePress(){if(morePress){clearTimeout(morePress.timer);morePress=null}}
 function moreToast(text){if(!scrollRoot)return null;const el=document.createElement('div');el.className='blogMoveToast';el.setAttribute('role','status');el.textContent=text;scrollRoot.appendChild(el);return el}
 function placeMoreIndicator(y){
   const m=moreMove;if(!m||!m.indicator)return;
   const sibs=[...m.parent.children].filter(c=>c!==m.wrap&&c!==m.indicator);
   let before=null,measured=false;
   for(const s of sibs){const r=s.getBoundingClientRect?s.getBoundingClientRect():null;if(!r||(!r.height&&!r.top&&!r.bottom))continue;measured=true;if(y<r.top+r.height/2){before=s;break}}
   if(!measured&&sibs.length)before=null;
   if(before)m.parent.insertBefore(m.indicator,before);else m.parent.appendChild(m.indicator);
 }
 function autoScrollMore(y){if(!scrollRoot)return;const r=scrollRoot.getBoundingClientRect?.();if(!r||!r.height)return;const edge=56;if(y<r.top+edge)scrollRoot.scrollTop-=16;else if(y>r.bottom-edge)scrollRoot.scrollTop+=16}
 function onMorePointerMove(e){
   if(!moreMove)return;if(moreMove.pointerId!=null&&e.pointerId!=null&&e.pointerId!==moreMove.pointerId)return;
   moreMove.y=Number(e.clientY)||0;autoScrollMore(moreMove.y);placeMoreIndicator(moreMove.y);
 }
 function endMoreMove(commit){
   const m=moreMove;if(!m)return;moreMove=null;
   window.removeEventListener('pointermove',onMorePointerMove);window.removeEventListener('pointerup',onMorePointerUp);window.removeEventListener('pointercancel',onMorePointerCancel);
   m.wrap.classList.remove('blogMoreMoving');body.classList.remove('blogMoreDragActive');
   m.hint?.remove();
   if(commit&&m.indicator.parentElement===m.parent){
     const same=m.indicator.nextSibling===m.wrap;
     m.parent.insertBefore(m.wrap,m.indicator);m.indicator.remove();
     moreClickUntil=Date.now()+400;
     if(!same)changed();
   }else m.indicator.remove();
 }
 function onMorePointerUp(e){if(!moreMove)return;if(moreMove.pointerId!=null&&e.pointerId!=null&&e.pointerId!==moreMove.pointerId)return;endMoreMove(true)}
 function onMorePointerCancel(e){if(!moreMove)return;if(moreMove.pointerId!=null&&e.pointerId!=null&&e.pointerId!==moreMove.pointerId)return;endMoreMove(false)}
 function beginMoreMove(wrap,pointerId,y){
   morePress=null;const parent=wrap.parentElement;if(!parent||!body.contains(wrap))return;
   const indicator=document.createElement('div');indicator.className='blogMoveIndicator';indicator.setAttribute('aria-hidden','true');
   moreMove={wrap,parent,pointerId,indicator,hint:moreToast('이동 중 · 손을 떼면 표시된 위치로 옮겨요'),y:Number(y)||0};
   wrap.classList.add('blogMoreMoving');body.classList.add('blogMoreDragActive');
   try{navigator.vibrate?.(15)}catch(_){}
   placeMoreIndicator(moreMove.y);
   window.addEventListener('pointermove',onMorePointerMove);window.addEventListener('pointerup',onMorePointerUp);window.addEventListener('pointercancel',onMorePointerCancel);
 }
 function onMorePressMove(e){
   if(!morePress)return;
   if(Math.hypot((Number(e.clientX)||0)-morePress.x,(Number(e.clientY)||0)-morePress.y)>MORE_PRESS_SLOP)cancelMorePress();
 }
 body.addEventListener('pointerdown',e=>{
   if(disposed||moreMove||(e.button!=null&&e.button!==0))return;
   const head=e.target?.closest?.('.blogMoreHead');if(!head||!body.contains(head))return;
   if(e.target.closest('.blogMoreToggle')||e.target.closest('.blogMoreTitle'))return;
   const wrap=head.closest('.blogMoreBlock');if(!wrap)return;
   if(e.target.closest('.blogMoreHandle'))e.preventDefault();
   cancelMorePress();
   const x=Number(e.clientX)||0,y=Number(e.clientY)||0,pointerId=e.pointerId;
   morePress={x,y,pointerId,wrap,timer:setTimeout(()=>{if(!morePress||disposed)return;const w=morePress.wrap,id=morePress.pointerId,py=morePress.y;morePress=null;beginMoreMove(w,id,py)},MORE_PRESS_MS)};
 });
 window.addEventListener('pointermove',onMorePressMove);
 window.addEventListener('pointerup',cancelMorePress);
 window.addEventListener('pointercancel',cancelMorePress);
 body.addEventListener('contextmenu',e=>{if(moreMove||e.target?.closest?.('.blogMoreHandle'))e.preventDefault()});
 function enhanceEditorMore(){for(const div of [...body.querySelectorAll('div[data-blog-more]')]){if(!div.isConnected||!body.contains(div)||div.classList.contains('blogMoreBlock'))continue;const wrap=createMoreBlock(div.dataset.blogTitle||'더보기');const bd=morePart(wrap,'blogMoreBody');for(const k of [...div.childNodes])bd.appendChild(k);div.replaceWith(wrap)}}
 function mediaCounts(){const image=body.querySelectorAll('img[data-blog-file]').length;const map=new Map(media.map(m=>[m.id,m]));let video=0;for(const el of body.querySelectorAll('[data-blog-media]')){const m=map.get(el.dataset.blogMedia);if(m&&m.blogMediaKind==='video')video++}return{image,video}}
 function updateMediaCounts(){const el=$('#blogMediaCounts');if(!el)return;const c=mediaCounts();el.textContent='이미지 '+c.image+'/'+LIMIT_IMAGE+' · 영상 '+c.video+'/'+LIMIT_VIDEO}
 function insertionPoint(){
   if(!range||!body.contains(range.commonAncestorContainer))return {root:body,ref:null};
   let node=range.startContainer.nodeType===1?range.startContainer:range.startContainer.parentElement;
   if(!node||node===body||!body.contains(node))return {root:body,ref:null};
   const head=node.closest('.blogMoreHead');
   if(head){const blk=head.closest('.blogMoreBlock');return afterTopLevel(blk)}
   const blk=node.closest('.blogMoreBlock');
   if(blk){
     const bd=morePart(blk,'blogMoreBody');
     if(bd&&bd.contains(node)){
       if(node===bd||!bd.childNodes.length)return {root:bd,ref:null};
       let top=node;while(top.parentElement&&top.parentElement!==bd)top=top.parentElement;
       return top.parentElement===bd?{root:bd,ref:top}:{root:bd,ref:null};
     }
     return afterTopLevel(blk);
   }
   return afterTopLevel(node);
 }
 function afterTopLevel(node){
   if(!node||!body.contains(node))return {root:body,ref:null};
   let top=node;while(top.parentElement&&top.parentElement!==body)top=top.parentElement;
   return top.parentElement===body?{root:body,ref:top}:{root:body,ref:null};
 }
 function insertMoreBlock(){
   remember();
   const at=insertionPoint();
   const wrap=createMoreBlock('더보기'),bd=morePart(wrap,'blogMoreBody');
   if(at.ref&&at.ref.parentElement)at.ref.after(wrap);else at.root.appendChild(wrap);
   try{body.focus();const r=document.createRange();r.setStart(bd,0);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);range=r.cloneRange()}catch(_){}
   try{wrap.scrollIntoView({block:'nearest'})}catch(_){}
   changed();
 }
 function insertHeading(){
   remember();restore();
   const sel=getSelection();if(!sel||!sel.rangeCount)return;
   if(!body.contains(sel.getRangeAt(0).commonAncestorContainer)){range=null}
   const at=insertionPoint();
   const h=document.createElement('h2');h.textContent='소제목';
   const p=document.createElement('p');p.appendChild(document.createElement('br'));
   if(at.ref&&at.ref.parentElement)at.ref.after(h);else at.root.appendChild(h);
   h.after(p);
   const sr=document.createRange();sr.selectNodeContents(h);sel.removeAllRanges();sel.addRange(sr);
   range=sr.cloneRange();remember();
   try{h.scrollIntoView({block:'nearest'})}catch(_){}
   changed();
 }
 for(const id of ['blogAddMore','blogAddHeading'])$('#'+id).onmousedown=e=>e.preventDefault();
 $('#blogAddMore').onclick=insertMoreBlock;$('#blogAddHeading').onclick=insertHeading;
 enhanceEditorMore();updateMediaCounts();
 hydrate(body);hydrateMedia(body,media,true);return{read,dispose(){disposed=true;cancelMorePress();endMoreMove(false);window.removeEventListener('pointermove',onMorePressMove);window.removeEventListener('pointerup',cancelMorePress);window.removeEventListener('pointercancel',cancelMorePress);closePicker();resetCaret();document.removeEventListener('selectionchange',scheduleCaret);viewport?.removeEventListener('resize',scheduleCaret);window.removeEventListener('resize',scheduleCaret)}};
 }
 function openMoreAncestors(el){let node=el.parentElement,opened=false;while(node&&node!==document.body){if(node.classList&&node.classList.contains('blogMore')&&!node.classList.contains('open')){node.classList.add('open');const sum=morePart(node,'blogMoreSummary');if(sum){sum.setAttribute('aria-expanded','true');const ar=sum.firstElementChild;if(ar&&ar.classList.contains('blogMoreArrow'))ar.textContent='▾'}}node=node.parentElement}return opened}
 function jumpToHeading(h){if(!h||!h.isConnected)return;openMoreAncestors(h);const go=()=>{try{h.scrollIntoView({behavior:'smooth',block:'start'})}catch(_){ }};go();setTimeout(go,320)}
 function enhanceArticle(root){
   const bodyEl=root.querySelector('.blogArticleBody');if(!bodyEl)return;
   for(const div of [...bodyEl.querySelectorAll('div[data-blog-more]')]){
     if(div.classList.contains('blogMore'))continue;
     const title=cleanMoreTitle(div.dataset.blogTitle)||'더보기';
     div.classList.add('blogMore');div.dataset.blogTitle=title;
     const content=document.createElement('div');content.className='blogMoreContent';
     const inner=document.createElement('div');inner.className='blogMoreInner';
     const pad=document.createElement('div');pad.className='blogMorePad';
     for(const k of [...div.childNodes])pad.appendChild(k);
     inner.appendChild(pad);content.appendChild(inner);
     const sum=document.createElement('button');sum.type='button';sum.className='blogMoreSummary';sum.setAttribute('aria-expanded','false');
     const arrow=document.createElement('span');arrow.className='blogMoreArrow';arrow.textContent='▸';
     const label=document.createElement('span');label.className='blogMoreLabel';label.textContent=title;
     sum.append(arrow,label);
     sum.addEventListener('click',()=>{const open=div.classList.toggle('open');sum.setAttribute('aria-expanded',String(open));arrow.textContent=open?'▾':'▸'});
     div.prepend(sum);div.append(content);
   }
   const heads=[...bodyEl.querySelectorAll('h2,h3')],items=[];let n2=0,n3=0;
   for(const h of heads){const label=String(h.textContent||'').trim();if(!label)continue;if(h.tagName==='H2'){n2++;n3=0;items.push({h,text:n2+'. '+label,sub:false})}else{n3++;items.push({h,text:(n2?n2+'-'+n3+' ':'· ')+label,sub:true})}}
   if(!items.length)return;
   const nav=document.createElement('nav');nav.className='blogToc';nav.setAttribute('aria-label','목차');
   const t=document.createElement('b');t.className='blogTocTitle';t.textContent='목차';nav.append(t);
   const ol=document.createElement('ol');ol.className='blogTocList';
   for(const it of items){const li=document.createElement('li');li.className=it.sub?'blogTocSub':'';const b=document.createElement('button');b.type='button';b.className='blogTocLink';b.textContent=it.text;b.addEventListener('click',()=>jumpToHeading(it.h));li.append(b);ol.append(li)}
   nav.append(ol);bodyEl.parentNode.insertBefore(nav,bodyEl);
 }
 window.BlogEditor={clean,files,plain,hydrate,hydrateMedia,normalizeMedia,mount,validImage,template,enhanceArticle};
})();
