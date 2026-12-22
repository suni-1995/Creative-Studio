
(function(){
const wrap=document.querySelector('.wrap'),projectSection=document.getElementById('projects');if(!wrap||!projectSection)return;
const home=document.createElement('section');home.id='studioHome';home.className='tabsec';wrap.insertBefore(home,projectSection);
const memo=document.createElement('section');memo.id='studioStandaloneMemo';memo.className='tabsec hidden';wrap.insertBefore(memo,projectSection);
const more=document.createElement('section');more.id='studioMore';more.className='tabsec hidden';wrap.appendChild(more);
const nav=document.createElement('nav');nav.id='studioBottomNav';nav.setAttribute('aria-label','하단 메뉴');nav.innerHTML=[['home','⌂','홈'],['memo','▤','메모'],['create','+','새 프로젝트'],['music','♫','음악'],['more','•••','더보기']].map(([id,ico,label])=>`<button type="button" data-studio-nav="${id}" aria-label="${label||'새 항목 만들기'}"><span class="studioNavIcon ${id==='create'?'studioPlus':''}">${ico}</span>${label?`<span>${label}</span>`:''}</button>`).join('');document.body.appendChild(nav);
let active='home',hubTab='overview',navBusy=false;
const safe=s=>typeof esc==='function'?esc(String(s??'')):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=x=>typeof fmt==='function'?fmt(x||Date.now()):new Date(x||Date.now()).toLocaleDateString();
const proj=id=>(db.projects||[]).find(p=>p.id===id);
const placeholder=p=>({diary:'✎',memo:'▤',ledger:'▦',short:'✦',advanced:'☾',general:'✧'}[p?.projectType]||'✧');
async function cover(p){if(!p||p.secretMode)return '';const id=p.specialCoverImageId||p.coverImageId;try{return id&&typeof getFile==='function'?await getFile(id):''}catch(_){return ''}}
function secretTitle(p){return p.secretMode?'시크릿 모드 중':p.name||'제목 없음'}
async function card(p,large){const src=await cover(p),secret=!!p.secretMode;const pic=`<div class="${large?'studioFavCover':'studioThumb'} ${secret?'secret':''}" style="--cover:${/^#[0-9a-fA-F]{3,8}$/.test(p.color||'')?p.color:'#405473'}">${src?`<img src="${src}" alt="">`:placeholder(p)}${large&&p.favorite?'<span style="position:absolute;right:10px;top:7px;color:#e6bd6e">★</span>':''}</div>`;const folder=(db.projectFolders||[]).find(f=>f.id===p.projectFolderId);const folderMark=folder?`<span class="homeFolderMark" style="--folderMark:${/^#[0-9a-fA-F]{3,8}$/.test(folder.color||'')?folder.color:'#6f6a7d'}" title="${safe(folder.name||'프로젝트 파일')}" aria-label="프로젝트 파일에 보관됨">◎</span>`:'';const title=`<div class="${large?'studioFavText':'studioCompactText'}"><b>${safe(secretTitle(p))}${folderMark}</b><small>${secret?'비공개 프로젝트':date(p.updated||p.created)}</small></div>`;return `<div class="${large?'studioFavCard':'studioCompactRow'}" data-studio-project="${safe(p.id)}">${pic}${title}</div>`}
let homeRenderGeneration=0;
async function renderHome(){const stamp=++homeRenderGeneration;const projects=[...(db.projects||[])].sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));const fav=projects.filter(p=>p.favorite);const recent=projects.filter(p=>!p.favorite);home.innerHTML=`<div class="studioBrand"><div class="studioLogo" aria-label="창작소 로고" style="background:#000;overflow:hidden"><svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" style="display:block"><rect width="100" height="100" fill="#000"/><g transform="translate(50 50) scale(1.5) translate(-50 -50)"><path fill="#FFCC00" fill-rule="evenodd" d="M50,26.76 C48.9,41.5 42.1,47.8 29.36,49.67 C42.1,51.2 48.9,58.5 50,71.81 C51.1,58.5 57.9,51.2 70.57,49.67 C57.9,47.8 51.1,41.5 50,26.76 Z M49.93,42.19 Q52.3,47.4 57.49,49.67 Q52.3,52 50,57.16 Q47.6,52 42.38,49.67 Q47.6,47.4 49.93,42.19 Z"/></g></svg></div><div><h1>창작소</h1><div class="studioSubtitle">당신의 이야기가 머무는 곳</div></div></div><div class="studioSection"><div class="studioSectionHead"><h2>즐겨찾는 프로젝트</h2><button data-studio-go="projects">전체보기 ›</button></div><div id="studioFavorites" class="studioFavScroll">${fav.length?'':'<div class="studioEmpty" style="width:100%">즐겨찾는 프로젝트가 없습니다.</div>'}</div></div><div class="studioBlogDivider"><button type="button" class="studioBlogEntrance" onclick="window.studioOpenBlog?.()"><span class="studioBlogEntranceStar" aria-hidden="true">✦</span><span class="studioBlogEntranceText"><strong>${safe(window.studioBlogEntranceName?.()||'나만의 블로그')}</strong><small>나의 일상과 이야기가 머무는 곳</small></span><span class="studioBlogEntranceArrow" aria-hidden="true">›</span></button></div><div class="studioSection"><div class="studioSectionHead"><h2>최근 프로젝트</h2><button data-studio-go="projects">전체보기 ›</button></div><div id="studioRecentProjects" class="studioRecentPager">${recent.length?'':'<div class="studioEmpty">최근 프로젝트가 없습니다.</div>'}</div><div id="studioRecentPages" class="studioPagerDots" aria-label="최근 프로젝트 페이지"></div></div>`;
if(active!=='home'||stamp!==homeRenderGeneration)return;const [favHtml,recentHtml]=await Promise.all([Promise.all(fav.map(p=>card(p,true))),Promise.all(recent.map(p=>card(p,false)))]);if(active!=='home'||stamp!==homeRenderGeneration)return;if(fav.length)document.getElementById('studioFavorites').innerHTML=favHtml.join('');if(recent.length){const pager=document.getElementById('studioRecentProjects'),dots=document.getElementById('studioRecentPages');const pages=[];for(let i=0;i<recentHtml.length;i+=3)pages.push(`<div class="studioRecentPage">${recentHtml.slice(i,i+3).join('')}</div>`);pager.innerHTML=pages.join('');if(pages.length>1){dots.innerHTML=pages.map((_,i)=>`<button type="button" data-recent-page="${i}" aria-label="최근 프로젝트 ${i+1}페이지" aria-current="${i===0?'true':'false'}"></button>`).join('');const update=()=>{const index=Math.min(pages.length-1,Math.round(pager.scrollLeft/Math.max(1,pager.clientWidth)));dots.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-current',String(i===index)))};pager.addEventListener('scroll',update,{passive:true});dots.addEventListener('click',e=>{const b=e.target.closest('[data-recent-page]');if(b)pager.scrollTo({left:Number(b.dataset.recentPage)*pager.clientWidth,behavior:'smooth'})});}}}
function syncMini(){if(active!=='home')return;const title=document.getElementById('musicNowTitle'),artist=document.getElementById('musicNowArtist'),play=document.getElementById('musicPlayBtn');const a=document.getElementById('studioMiniTitle'),b=document.getElementById('studioMiniArtist'),c=document.getElementById('studioMiniPlay');if(a&&title)a.textContent=title.textContent||'재생 중인 곡 없음';if(b&&artist)b.textContent=artist.textContent||'음악 메뉴에서 재생할 수 있습니다.';if(c&&play)c.textContent=play.textContent||'▶'}
const studioGuideSections=[
  {
    "title": "창작 프로젝트",
    "hint": "작품 · 2차 창작",
    "desc": "이야기와 세계관, 등장인물 및 창작 자료를 관리하는 공간입니다.",
    "groups": [
      [
        "작품",
        "독자적인 세계관과 이야기 창작",
        [
          "설정 문서, 캐릭터, 관계도, 타임라인",
          "썰, 장문, 연재본 작성",
          "이미지, 동영상, 소스파일 관리",
          "캐릭터·설정 음악 지정 및 다운로드"
        ]
      ],
      [
        "2차 창작",
        "원작을 바탕으로 새로운 이야기를 구성하는 공간",
        [
          "원작 정보, 설정 문서, 캐릭터, 관계도, 타임라인",
          "썰, 연재본, 창작물 및 외부 자료 관리",
          "캐릭터 음악 지정 및 다운로드"
        ]
      ],
      [
        "공통 기능",
        "",
        [
          "다른 프로젝트 인용 및 채팅 소설",
          "창작 데이터 가져오기 및 프로젝트 알림",
          "비밀번호 잠금 및 비밀 모드"
        ]
      ]
    ]
  },
  {
    "title": "썰과 SNS형 기록",
    "hint": "썰 · 다른 프로젝트 인용 · 채팅 소설",
    "desc": "짧은 글과 대화를 타래 형식으로 작성하고 관리할 수 있습니다.",
    "features": [
      "썰타래 작성 및 다른 타래 연결",
      "다른 창작 프로젝트의 자료와 글 인용",
      "연결된 프로젝트의 캐릭터를 활용한 채팅 소설 작성 및 이미지 캡처",
      "프로젝트의 타래 관리에서 썰타래·SNS타래·채팅 소설을 개별 관리"
    ]
  },
  {
    "title": "나만의 블로그",
    "hint": "게시글 · 임시저장 · 분류",
    "desc": "블로그 형식으로 글과 일상을 기록하는 개인 공간입니다.",
    "features": [
      "게시글 작성, 미리보기, 임시저장 및 게시",
      "대분류·중분류, 태그 및 검색",
      "이미지·음악·동영상 첨부",
      "블로그 설정, 전용 휴지통 및 백업·복원"
    ]
  },
  {
    "title": "메모",
    "hint": "빠른 기록 · 검색",
    "desc": "프로젝트와 관계없이 자유롭게 생각과 일상을 기록할 수 있습니다.",
    "features": [
      "빠른 메모 작성, 검색 및 수정",
      "메모 색상 지정 및 다중 선택",
      "메모 화면에서 캘린더로 이동"
    ]
  },
  {
    "title": "캘린더",
    "hint": "일기 · 타임라인 · 스케줄",
    "desc": "메모의 캘린더에서 날짜별 일상과 일정을 관리할 수 있습니다.",
    "features": [
      "일기 작성 및 타임라인 기록",
      "스케줄 등록 및 분류",
      "한 번만 또는 매일 같은 시간에 알림 설정",
      "매일 반복 스케줄은 별도 목록에서 확인"
    ]
  },
  {
    "title": "가계부",
    "hint": "수입 · 지출 · 금액 관리",
    "desc": "캘린더에서 가계부 모드로 전환하여 금액을 관리할 수 있습니다.",
    "features": [
      "수입·지출·신용카드 내역 관리",
      "적금 및 기타 사용 비용 관리",
      "월별 내역과 잔액 확인",
      "계산기 및 계산 결과 기록"
    ]
  },
  {
    "title": "음악 및 플레이어",
    "hint": "음악 · 동영상 · 문서뷰어",
    "desc": "기기에 저장된 다양한 미디어를 창작소에서 이용할 수 있습니다.",
    "groups": [
      [
        "음악",
        "",
        [
          "기기 음악 재생 및 백그라운드 재생",
          "음악 정렬, 선택 및 관리"
        ]
      ],
      [
        "동영상 플레이어",
        "",
        [
          "더보기에서 동영상 등록, 폴더 관리 및 재생"
        ]
      ],
      [
        "문서뷰어",
        "",
        [
          "더보기에서 이미지 ZIP 문서 열람 및 분할 보기"
        ]
      ]
    ]
  },
  {
    "title": "화면 설정",
    "hint": "테마 · 글꼴 · 프로젝트 표시",
    "desc": "창작소의 화면을 원하는 방식으로 설정할 수 있습니다.",
    "features": [
      "라이트·다크 모드 및 앱 글꼴 변경",
      "프로젝트별 대표 이미지 및 색상 설정",
      "프로젝트 카드형·목록형 보기"
    ]
  },
  {
    "title": "데이터 관리",
    "hint": "백업 · 복원 · 휴지통",
    "desc": "작성한 창작물과 기록을 보관하고 관리할 수 있습니다.",
    "features": [
      "ZIP·JSON 백업 및 복원",
      "창작 프로젝트 TXT·PDF 내보내기",
      "휴지통에서 복원 가능한 항목 확인 및 복원",
      "블로그는 전체 앱 백업에서 제외되므로 블로그 관리에서 별도 ZIP 백업 및 복원"
    ],
    "note": "타래 관리에서 삭제한 타래와 채팅 소설은 복원할 수 없습니다. 중요한 자료는 정기적으로 백업해 주세요."
  }
];
function openStudioGuide(){
  const list=features=>`<ul>${features.map(f=>`<li>${safe(f)}</li>`).join('')}</ul>`;
  const group=([name,desc,features])=>`<section class="studioGuideSubItem"><h4>${safe(name)}</h4>${desc?`<p>${safe(desc)}</p>`:''}${list(features)}</section>`;
  const item=(section,i)=>`<details class="studioGuideItem"${i===0?' open':''}><summary><span class="studioGuideSummaryText"><span class="studioGuideTitle">${safe(section.title)}</span><span class="studioGuideHint">${safe(section.hint)}</span></span><span class="studioGuideChevron" aria-hidden="true"></span></summary><div class="studioGuideBody"><p>${safe(section.desc)}</p>${section.features?list(section.features):''}${section.groups?`<div class="studioGuideSubList">${section.groups.map(group).join('')}</div>`:''}${section.note?`<p class="studioGuideNote">${safe(section.note)}</p>`:''}</div></details>`;
  openModal(`<div class="studioGuide"><div class="studioGuideHead"><h2>창작소 앱 가이드</h2><p>내 손안에 이야기, 나만의 창작과 기록 공간</p></div><div class="studioGuideList">${studioGuideSections.map(item).join('')}</div><div class="right"><button type="button" onclick="closeModal()">닫기</button></div><p class="studioGuideVersion">창작소 · v2.0.0</p></div>`);
}
function renderMore(){const mode=document.documentElement.dataset.mode==='dark'?'dark':'light';const font=localStorage.getItem(APP_FONT_KEY)||'system';more.innerHTML=`<h2>더보기</h2><div class="studioMoreGroup studioSettingsGroup studioSettingsCompact"><h3>화면 설정</h3><div class="studioSettingsTitle">◐　테마 설정</div><div class="studioThemeInline"><button type="button" data-studio-mode="light" aria-pressed="${mode==='light'}" class="${mode==='light'?'selected':''}">☀　라이트</button><button type="button" data-studio-mode="dark" aria-pressed="${mode==='dark'}" class="${mode==='dark'?'selected':''}">☾　다크</button></div><button type="button" class="studioFontToggle" id="studioFontToggle" aria-expanded="false"><span>Aa　글꼴 설정</span><span>⌄</span></button><div class="studioFontInline studioFontCollapsed" id="studioFontInline">${Object.entries(APP_FONTS).map(([k,f])=>`<button type="button" data-studio-font="${safe(k)}" aria-pressed="${font===k}" class="${font===k?'selected':''}"><span class="fontSample ${f.previewClass||''}" style="font-family:${f.css}">${safe(f.name)} <small>가나다 ABC</small></span><span class="studioGreenCheck">${font===k?'✓':''}</span></button>`).join('')}</div></div><div class="studioMoreGroup"><h3>데이터 관리</h3><button data-studio-action="backup">▣　ZIP / JSON 백업 · 복원 <span>›</span></button><button data-studio-action="trash">♧　휴지통 <span>›</span></button></div><div class="studioMoreGroup"><h3>플레이어</h3><button type="button" onclick="if(window.Android&&Android.openVideoLibrary)Android.openVideoLibrary();else alert('Android 앱에서 사용할 수 있습니다.')">▷　동영상 플레이어 <span>›</span></button><button type="button" onclick="if(window.Android&&Android.openDocumentLibrary)Android.openDocumentLibrary();else alert('Android 앱에서 사용할 수 있습니다.')">▤　문서뷰어 <span>›</span></button></div><div class="studioMoreGroup"><h3>안내</h3><button data-studio-action="info">ⓘ　앱 가이드 <span>›</span></button></div><p class="studioMoreVersion">창작소 · v2.0.0</p>`;const ft=more.querySelector('#studioFontToggle'),fi=more.querySelector('#studioFontInline');if(ft&&fi)ft.onclick=()=>{const open=fi.classList.toggle('studioFontOpen');fi.classList.toggle('studioFontCollapsed',!open);ft.setAttribute('aria-expanded',open?'true':'false');ft.lastElementChild.textContent=open?'⌃':'⌄'}}

// Keep the original additional-features menu intact except for its duplicate video entry.
(function removeDuplicateVideoMoreEntry(){
  const clean=()=>{
    const host=document.getElementById('studioMore')||document.querySelector('.studioMoreGroup')?.parentElement;
    if(!host)return;
    host.querySelectorAll('.studioMoreGroup').forEach(group=>{
      if((group.querySelector('h3')?.textContent||'').trim()==='플레이어')return;
      group.querySelectorAll('button').forEach(button=>{
        if((button.textContent||'').includes('동영상 플레이어'))button.remove();
      });
    });
  };
  const moreHost=typeof more!=='undefined'?more:null;
  if(moreHost){new MutationObserver(clean).observe(moreHost,{childList:true,subtree:true});clean();}
})();
function switchTo(page){if(page==='create'){openCreate();return}if(page==='projects'&&!currentProjectId)page='home';if(currentProjectId&&!['projects','memo','music','backup'].includes(page)&&typeof closeProject==='function')closeProject();active=page;for(const sec of document.querySelectorAll('.tabsec'))sec.classList.add('hidden');const target={home:home,memo:memo,projects:projectSection,music:document.getElementById('music'),more:more,backup:document.getElementById('backupTrash')}[page];target?.classList.remove('hidden');document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===(page==='backup'?'backupTrash':page)));nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.studioNav===(page==='backup'?'more':page)));document.body.classList.toggle('studioDetail',!!currentProjectId&&page==='projects');if(page==='home'){projectSection.classList.remove('hidden');document.getElementById('projectHome')?.classList.remove('hidden');document.getElementById('projectView')?.classList.add('hidden');renderProjects();}if(page==='memo')window.renderStandaloneMemos?.();if(page==='more')renderMore();if(page==='music'&&typeof refreshMusicLibrary==='function')refreshMusicLibrary(false);window.studioSyncProjectNav?.();nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.studioNav===(page==='backup'?'more':page==='projects'&&currentProjectId?'home':page)));window.scrollTo(0,0)}
window.studioSwitchPage=switchTo;
function openCreate(){if(currentProjectId&&active==='projects'){const items=[...document.querySelectorAll('#projectView .subtabs button:not(.hidden)')].filter(b=>b.dataset.subtab!=='recent');if(items.length){openModal(`<div class="stack"><h2>새 항목 만들기</h2>${items.map(b=>`<button type="button" data-studio-create="${safe(b.dataset.subtab)}">${safe(b.textContent)}</button>`).join('')}<button onclick="closeModal()">취소</button></div>`);return}}newProject()}
// Workspace hosts are temporarily placed in the hub without cloning their live controls.
const workspaceHosts={quickMemos:'projectQuickMemos',ledger:'projectQuickMemos',memo:'projectQuickMemos',sns:'projectRecent',diary:'projectCalendar'};
let embeddedHost=null,embeddedAnchor=null,quickMemoExpanded=false;
function restoreWorkspaceHost(){
 if(!embeddedHost)return;
 if(embeddedAnchor?.parentNode)embeddedAnchor.parentNode.insertBefore(embeddedHost,embeddedAnchor);
 embeddedAnchor?.remove();embeddedHost.classList.remove('studioHubEmbedded');
 embeddedHost=null;embeddedAnchor=null;
}
function embedWorkspaceHost(type){
 const id=workspaceHosts[type];if(!id)return;
 const host=document.getElementById(id),target=document.getElementById('studioHubEmbeddedSlot');
 if(!host||!target)return;
 embeddedAnchor=document.createComment('workspace original position');host.parentNode.insertBefore(embeddedAnchor,host);
 embeddedHost=host;host.classList.add('studioHubEmbedded');target.appendChild(host);
 if(type==='quickMemos'){
   // Reuse the original composer, editing, deletion and persistence handlers.
   renderQuickMemos();updateQuickMemoExpansion();
 }else if(type==='ledger'){
   renderLedgerMemos();updateQuickMemoExpansion();
 }else if(type==='memo'){
   renderMemoProject();
 }else if(type==='sns'){
   renderSnsProject();
 }else if(type==='diary'){
   renderDiaryCalendar();
 }
}
function updateQuickMemoExpansion(){
 const slot=document.getElementById('studioHubEmbeddedSlot');if(!slot)return;
 slot.classList.toggle('studioQuickExpanded',quickMemoExpanded);
 const more=document.getElementById('studioQuickMore');
 if(more){more.hidden=!!slot.querySelector('.quickMemoList');if(!more.hidden){const count=slot.querySelectorAll('.ledgerMemoList>.item').length;more.hidden=count<=3;more.textContent=quickMemoExpanded?'접기':'더보기 ('+(count-3)+')';}}
}
async function renderHub(){
 const p=proj(currentProjectId),box=document.getElementById('studioHub');if(!p||!box)return;
 const src=await cover(p);if(currentProjectId!==p.id)return;
 restoreWorkspaceHost();
 const pic=src?`<img src="${src}" alt="">`:placeholder(p);
 const buttons=[...document.querySelectorAll('#projectView .subtabs button:not(.hidden)')].filter(b=>b.dataset.subtab!=='recent'||['sns','ledger'].includes(p.projectType));
 const labels={quickMemos:'빠른 메모',diaries:'일기',pictureDiaries:'그림일기',calendar:'캘린더',settings:'설정 문서',characters:'캐릭터',relations:'관계도',images:'이미지',videos:'동영상',sources:'소스파일',sseol:'썰',stories:'장문',serials:'연재본',timeline:'타임라인',creativeWorks:'창작물',recent:'SNS 기록'};
 const icons={quickMemos:'▤',diaries:'✎',pictureDiaries:'▧',calendar:'▦',settings:'▤',characters:'♙',relations:'♧',images:'▧',videos:'▷',sources:'▣',sseol:'✎',stories:'✒',serials:'▥',timeline:'◷',creativeWorks:'✦',recent:'✎'};
 const direct=p.projectType==='memo'?'memo':p.projectType==='sns'?'sns':p.projectType==='diary'?'diary':null;
 const ledgerQuick=p.projectType==='ledger'&&buttons.some(b=>b.dataset.subtab==='quickMemos');
 const showQuick=['advanced','general','fanwork','long'].includes(p.projectType)&&buttons.some(b=>b.dataset.subtab==='quickMemos');
 const groups=p.projectType==='ledger'?[['가계부 작업',['recent','calendar','settings']]]:[['문서 작업',['quickMemos','diaries','pictureDiaries','calendar','settings','sseol','stories','serials',...(p.projectType==='fanwork'?['creativeWorks']:[])]],[p.projectType==='diary'?'계획 구성':'세계관 구성',['characters','relations','timeline']],['자료 관리',['images','videos','sources']]];
 const overview=`<div class="studioHubCover" style="--cover:${/^#[0-9a-fA-F]{3,8}$/.test(p.color||'')?p.color:'#293d5a'}">${pic}</div><div class="studioHubTitle"><div style="min-width:0"><h2>${safe(p.name)}</h2><small>${date(p.updated||p.created)}</small></div><button data-hub-edit="1">프로젝트 편집</button></div><div class="studioOverviewStats">${typeof projectStatsHtml==='function'?projectStatsHtml(p):''}</div><div class="studioHubDescription">${safe(p.desc||'설명이 없습니다.')}</div><div class="studioHubGroup"><h3>최근 문서</h3><div style="display:flex;gap:8px"><button style="flex:1" data-hub="workspace">작업 공간으로 이동 ›</button>${["advanced","general","short","fanwork"].includes(p.projectType||"general")?'<button style="flex:1" onclick="window.studioCreativeImport()">창작 데이터 가져오기</button>':""}</div></div>`;
 const categories=groups.map(([title,keys])=>{
   const snsEntry=title==='자료 관리'&&studioCreativeType(p.projectType)?'<button type="button" class="studioSnsEntrance" data-hub-open="sns"><span aria-hidden="true">▱</span><span>다른 프로젝트 인용</span><span aria-hidden="true">›</span></button>':'';
   const available=buttons.filter(b=>keys.includes(b.dataset.subtab)&&!(p.projectType==='short'&&b.dataset.subtab==='quickMemos')&&!(p.projectType==='fanwork'&&b.dataset.subtab==='stories')&&!((showQuick||ledgerQuick)&&b.dataset.subtab==='quickMemos'));
   return snsEntry+(available.length?`<div class="studioHubGroup"><h3>${title}</h3><div class="studioHubGrid ${available.length===3?'studioHubGridThree':''}">${available.map(b=>`<button data-hub-open="${safe(b.dataset.subtab)}"><span>${icons[b.dataset.subtab]||'▤'}</span><span class="studioHubButtonLabel">${safe(b.textContent||labels[b.dataset.subtab]||'작업')}</span></button>`).join('')}</div></div>`:'');
 }).join('');
 const embedded=direct||showQuick||ledgerQuick;
 box.innerHTML=`<div id="studioHubTabs"><button data-hub="overview" class="${hubTab==='overview'?'active':''}">개요</button><button data-hub="workspace" class="${hubTab==='workspace'?'active':''}">작업 공간</button></div>${hubTab==='overview'?overview:(embedded?`<div class="studioHubGroup studioHubDirect"><div id="studioHubEmbeddedSlot"></div>${(showQuick||ledgerQuick)?'<button id="studioQuickMore" type="button" data-studio-quick-toggle="1" hidden>더보기</button>':''}</div>`:'')+(direct?'':categories)}`;
 if(hubTab==='workspace'&&embedded)embedWorkspaceHost(direct||(ledgerQuick?'ledger':'quickMemos'));
}

function prepareHub(){const view=document.getElementById('projectView');if(!view||!currentProjectId)return;let box=document.getElementById('studioHub');if(!box){box=document.createElement('div');box.id='studioHub';view.querySelector('.hero')?.insertAdjacentElement('afterend',box)}hubTab='overview';view.classList.add('studioHubLanding');document.body.classList.add('studioDetail');renderHub()}
const origOpen=window.openProject,origClose=window.closeProject;if(typeof origOpen==='function')window.openProject=async function(...args){const requestedId=args[0];const result=await origOpen.apply(this,args);if(!requestedId||currentProjectId!==requestedId)return result;restoreWorkspaceHost();quickMemoExpanded=false;switchTo('projects');prepareHub();return result};if(typeof origClose==='function')window.closeProject=function(...args){restoreWorkspaceHost();const result=origClose.apply(this,args);document.getElementById('projectView')?.classList.remove('studioHubLanding');document.body.classList.remove('studioDetail');if(active==='projects'||active==='memo')switchTo('home');return result};
nav.addEventListener('click',e=>{const b=e.target.closest('[data-studio-nav]');if(b)switchTo(b.dataset.studioNav)});
wrap.addEventListener('click',e=>{const modeButton=e.target.closest('[data-studio-mode]');if(modeButton){setMode(modeButton.dataset.studioMode);renderMore();return}const fontButton=e.target.closest('[data-studio-font]');if(fontButton){applyAppFont(fontButton.dataset.studioFont);renderMore();return}const quickToggle=e.target.closest('[data-studio-quick-toggle]');if(quickToggle){quickMemoExpanded=!quickMemoExpanded;updateQuickMemoExpansion();return}const go=e.target.closest('[data-studio-go]');if(go){if(go.dataset.studioGo==='projects'&&!currentProjectId){document.getElementById('projectHome')?.scrollIntoView({behavior:'smooth',block:'start'});}else switchTo(go.dataset.studioGo);return}const project=e.target.closest('[data-studio-project]');if(project){openProject(project.dataset.studioProject);return}const doc=e.target.closest('[data-studio-doc]');if(doc){const id=doc.dataset.studioDoc,kind=doc.dataset.studioKind,pid=doc.dataset.studioOwner;if(!proj(pid))return;openProject(pid);const tab=document.querySelector(`#projectView .subtabs button[data-subtab="${kind}"]`);if(tab){tab.click()}if(typeof viewDoc==='function'&&kind!=='serials')viewDoc(kind,id);else if(kind==='serials'&&typeof viewSerial==='function')viewSerial(id);return}const hub=e.target.closest('[data-hub]');if(hub){hubTab=hub.dataset.hub;renderHub();return}const edit=e.target.closest('[data-hub-edit]');if(edit){const p=proj(currentProjectId);if(p)newProject(p);return}const item=e.target.closest('[data-hub-open]');if(item){const tab=document.querySelector(`#projectView .subtabs button[data-subtab="${item.dataset.hubOpen}"]`);if(tab){document.getElementById('projectView').classList.remove('studioHubLanding');tab.click()}return}const action=e.target.closest('[data-studio-action]');if(action){switch(action.dataset.studioAction){case 'theme':openModal('<div class="stack"><h2>테마 설정</h2><p class="meta">사용할 화면 모드를 선택하세요.</p><div class="studioThemeChoices"><button type="button" onclick="setMode(\'light\');closeModal()">☀　라이트 모드</button><button type="button" onclick="setMode(\'dark\');closeModal()">☾　다크 모드</button></div><div class="right"><button type="button" onclick="closeModal()">닫기</button></div></div>');break;case 'font':openFontPicker();break;case 'backup':window.__studioReturnToProject=null;switchTo('backup');openBackupTrashPane('export');break;case 'trash':window.__studioReturnToProject=null;switchTo('backup');openBackupTrashPane('trash');break;case 'info':openStudioGuide();break}}});
document.addEventListener('click',e=>{const create=e.target.closest('[data-studio-create]');if(create){const kind=create.dataset.studioCreate;closeModal();const b=document.querySelector(`#projectView .subtabs button[data-subtab="${kind}"]`);if(b){document.getElementById('projectView').classList.remove('studioHubLanding');b.click()}return}if(e.target.id==='studioMiniPlay'){if(typeof toggleMusicPlayback==='function')toggleMusicPlayback();setTimeout(syncMini,150)}if(e.target.id==='studioMiniNext'){if(typeof playNextMusic==='function')playNextMusic();setTimeout(syncMini,150)}});
const origRender=window.renderProjects;if(typeof origRender==='function')window.renderProjects=async function(...args){const r=await origRender.apply(this,args);if(active==='home')renderHome();return r};
setInterval(syncMini,1300);switchTo('home');
})();
