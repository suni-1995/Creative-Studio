(function editorModule(){
 const allowed=new Set(['DIV','P','BR','B','STRONG','I','EM','U','SPAN','FONT','BLOCKQUOTE','HR','IMG','H2','H3','UL','OL','LI']);
 function clean(html){const t=document.createElement('template');t.innerHTML=html||'';function walk(n){for(const el of [...n.childNodes]){if(el.nodeType===3)continue;if(el.nodeType!==1){el.remove();continue}if(!allowed.has(el.tagName)){el.replaceWith(document.createTextNode(el.textContent||''));continue}const fid=el.dataset.blogFile||'',styles={color:el.style.color,fontSize:el.style.fontSize,textAlign:el.style.textAlign,fontWeight:el.style.fontWeight,fontStyle:el.style.fontStyle,textDecoration:el.style.textDecoration},sz=el.getAttribute('size'),co=el.getAttribute('color');for(const a of [...el.attributes])el.removeAttribute(a.name);if(el.tagName==='IMG'){if(!/^blog_[a-z0-9]+$/i.test(fid)){el.remove();continue}el.dataset.blogFile=fid;el.alt='첨부 이미지'}else{for(const [k,v] of Object.entries(styles))if(v)el.style[k]=v;if(el.tagName==='FONT'){if(/^[1-7]$/.test(sz||''))el.setAttribute('size',sz);if(co&&/^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(co))el.setAttribute('color',co)}}walk(el)}}walk(t.content);return t.innerHTML}
 function template(h){const t=document.createElement('template');t.innerHTML=clean(h);return t}
 function files(h){return [...new Set([...template(h).content.querySelectorAll('img[data-blog-file]')].map(i=>i.dataset.blogFile))]}
 function plain(h){return template(h).content.textContent||''}
 const validImage=d=>typeof d==='string'&&/^data:image\/(?:png|jpeg|jpg|gif|webp|bmp|avif);/i.test(d);
 async function hydrate(root){for(const i of root.querySelectorAll('img[data-blog-file]'))try{const d=await getFile(i.dataset.blogFile);if(i.isConnected&&validImage(d))i.src=d}catch(e){console.error(e)}}
 function icon(name){const paths={left:'M3 5h18M3 10h12M3 15h18M3 20h12',center:'M3 5h18M6 10h12M3 15h18M6 20h12',right:'M3 5h18M9 10h12M3 15h18M9 20h12',quote:'M4 12h6V5H4v7l-1 5M14 12h6V5h-6v7l-1 5',line:'M3 12h18',image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h.01',up:'M12 20V4M5 11l7-7 7 7',down:'M12 4v16M5 13l7 7 7-7',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'};return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'}
 function mount(host,p,opts){
 host.innerHTML=`<input id="blogTitle" placeholder="제목" value="${esc(p.title||'')}"><select id="blogCategory">${opts}</select><input id="blogTags" placeholder="태그 (쉼표 구분)" value="${esc(p.tags||'')}"><div class="blogTools"><button data-cmd="bold" title="굵게" aria-label="굵게"><b>B</b></button><button data-cmd="italic" title="기울임" aria-label="기울임"><i>I</i></button><button data-cmd="underline" title="밑줄" aria-label="밑줄"><u>U</u></button><select id="blogSize" aria-label="글자 크기"><option value="">Aa</option>${[2,3,4,5,6].map(n=>`<option value="${n}">${n}</option>`).join('')}</select><label class="blogColorDot" title="글자색" style="--ink:#222222"><input id="blogColor" type="color" value="#222222" aria-label="글자색"></label><button data-cmd="justifyLeft" title="왼쪽" aria-label="왼쪽">${icon('left')}</button><button data-cmd="justifyCenter" title="중앙" aria-label="중앙">${icon('center')}</button><button data-cmd="justifyRight" title="오른쪽" aria-label="오른쪽">${icon('right')}</button><button data-cmd="formatBlock" data-value="blockquote" title="인용" aria-label="인용">${icon('quote')}</button><button data-cmd="insertHorizontalRule" title="구분선" aria-label="구분선">${icon('line')}</button><button id="blogAddImage" title="이미지" aria-label="이미지">${icon('image')}</button><input id="blogImageFile" type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/bmp,image/avif" hidden><button id="blogImageUp" title="이미지 ↑" aria-label="이미지 ↑">${icon('up')}</button><button id="blogImageDown" title="이미지 ↓" aria-label="이미지 ↓">${icon('down')}</button><button id="blogImageRemove" title="이미지 삭제" aria-label="이미지 삭제">${icon('trash')}</button></div><div id="blogBody" class="blogBody" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="내용을 작성하세요">${clean(p.html)}</div><small id="blogSaveStatus"></small>`;
 const $=s=>host.querySelector(s),body=$('#blogBody');let range=null,selected=null,disposed=false;
 // The blog body grows with its text; #blogRoot is the actual scroll container.
 const scrollRoot=host.closest('#blogRoot'),viewport=window.visualViewport;
 let caretFrame=0,caretTimer=0;
 function revealCaret(){
 if(disposed||!scrollRoot||!body.isConnected||document.activeElement!==body||scrollRoot.hidden||scrollRoot.classList.contains('blogMusicAway'))return;
 const s=getSelection();if(!s?.rangeCount||!body.contains(s.focusNode))return;
 const r=document.createRange();r.setStart(s.focusNode,s.focusOffset);r.collapse(true);
 let rect=r.getBoundingClientRect();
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
 const read=()=>({title:$('#blogTitle').value,category:$('#blogCategory').value,tags:$('#blogTags').value,html:clean(body.innerHTML)});
 const changed=()=>{if(!disposed)host.dispatchEvent(new Event('blogchange'))};
 for(const el of [$('#blogTitle'),$('#blogCategory'),$('#blogTags'),body]){el.addEventListener('input',changed);el.addEventListener('change',changed)}
 body.addEventListener('keyup',remember);body.addEventListener('pointerup',remember);
 body.addEventListener('click',e=>{selected?.classList.remove('blogImageSelected');selected=e.target.tagName==='IMG'?e.target:null;selected?.classList.add('blogImageSelected');remember()});
 body.addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData?.getData('text/plain')||'');changed()});
 host.querySelectorAll('[data-cmd]').forEach(btn=>{btn.onmousedown=e=>e.preventDefault();btn.onclick=()=>{restore();document.execCommand(btn.dataset.cmd,false,btn.dataset.value||null);remember();changed()}});
 $('#blogSize').onchange=e=>{if(e.target.value){restore();document.execCommand('fontSize',false,e.target.value);remember();changed();e.target.value=''}};
 $('#blogColor').oninput=e=>e.target.parentElement.style.setProperty('--ink',e.target.value);$('#blogColor').onchange=e=>{e.target.parentElement.style.setProperty('--ink',e.target.value);restore();document.execCommand('foreColor',false,e.target.value);remember();changed()};
 const file=$('#blogImageFile');$('#blogAddImage').onclick=()=>{remember();file.click()};
 file.onchange=async()=>{const f=file.files?.[0];if(!f)return;try{const d=await fileToData(f);if(!validImage(d))throw Error('지원하지 않는 이미지 형식입니다.');const id='blog_'+uid();await putFile(id,d);if(disposed)return;restore();const s=getSelection(),r=s.getRangeAt(0);r.deleteContents();const im=document.createElement('img');im.dataset.blogFile=id;im.src=d;im.alt='첨부 이미지';r.insertNode(im);selected?.classList.remove('blogImageSelected');selected=im;im.classList.add('blogImageSelected');r.setStartAfter(im);r.collapse(true);s.removeAllRanges();s.addRange(r);remember();changed()}catch(e){alert(e.message)}finally{file.value=''}};
 function move(d){
 if(!selected||!body.contains(selected))return alert('본문 이미지를 먼저 선택해 주세요.');
 // Find the adjacent visible content across nested paragraph boundaries.
 const walker=document.createTreeWalker(body,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode(n){if(n.nodeType===3)return n.textContent.trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;return n.matches('img,hr,br')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP}});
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
 for(const id of ['blogImageUp','blogImageDown','blogImageRemove'])$('#'+id).onmousedown=e=>e.preventDefault();$('#blogImageUp').onclick=()=>move(-1);$('#blogImageDown').onclick=()=>move(1);$('#blogImageRemove').onclick=()=>{if(selected){selected.remove();selected=null;changed()}else alert('본문 이미지를 먼저 선택해 주세요.')};
 hydrate(body);return{read,dispose(){disposed=true;resetCaret();document.removeEventListener('selectionchange',scheduleCaret);viewport?.removeEventListener('resize',scheduleCaret);window.removeEventListener('resize',scheduleCaret)}};
 }
 window.BlogEditor={clean,files,plain,hydrate,mount,validImage,template};
})();
