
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
async function card(p,large){const secret=!!p.secretMode;const known=cachedCover(p);const src=known||(await cover(p));if(src&&!known){const ck=coverKey(p);if(ck)coverSrcCache.set(p.id,{key:ck,src});}const pic=`<div class="${large?'studioFavCover':'studioThumb'} ${secret?'secret':''}" style="--cover:${/^#[0-9a-fA-F]{3,8}$/.test(p.color||'')?p.color:'#405473'}">${src?`<img src="${src}" alt="">`:placeholder(p)}${large&&p.favorite?'<span class="studioFavBadge" aria-label="즐겨찾기" title="즐겨찾기"><svg class="studioFavBadgeIcon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.6l2.78 5.63 6.22.9-4.5 4.39 1.06 6.19L12 16.78 6.44 19.7l1.06-6.19L3 9.13l6.22-.9L12 2.6z" fill="currentColor"/></svg></span>':''}</div>`;const folder=(db.projectFolders||[]).find(f=>f.id===p.projectFolderId);const folderMark=folder?`<span class="homeFolderMark" style="--folderMark:${/^#[0-9a-fA-F]{3,8}$/.test(folder.color||'')?folder.color:'#6f6a7d'}" title="${safe(folder.name||'프로젝트 파일')}" aria-label="프로젝트 파일에 보관됨"></span>`:'';const title=`<div class="${large?'studioFavText':'studioCompactText'}"><b>${safe(secretTitle(p))}${folderMark}</b><small>${secret?'비공개 프로젝트':date(p.updated||p.created)}</small></div>`;const pcol=/^#[0-9a-fA-F]{3,8}$/.test(p.color||'')?p.color:'#7b61a8';return `<div class="${large?'studioFavCard':'studioCompactRow'}" data-studio-project="${safe(p.id)}" style="--pcolor:${pcol}">${pic}${title}</div>`}
let homeRenderGeneration=0;
const homeSigs={fav:'',recent:'',dots:''}; // v3.1.3: 마지막으로 그린 홈 목록 내용 — 같으면 DOM을 건드리지 않는다
// v3.1.3: 홈 깜박임 수정 — 예전에는 home.innerHTML로 목록을 비운 뒤 표지(IndexedDB getFile)를 await하고 다시 채워,
//   홈 진입·renderProjects 호출마다 "비움 → 툭 뜸"이 반복됐다. 이제 (1) 홈 껍데기가 있으면 다시 만들지 않고,
//   (2) 카드 HTML을 먼저 다 만든 뒤(캐시된 표지는 await 없음) 내용이 바뀔 때만 한 번에 교체한다. (반복 호출·관찰자 없음)
async function renderHome(){
  const stamp=++homeRenderGeneration;
  const projects=[...(db.projects||[])].sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));
  const fav=projects.filter(p=>p.favorite);const recent=projects.filter(p=>!p.favorite);
  const favBox0=document.getElementById('studioFavorites'),recentBox0=document.getElementById('studioRecentProjects'),dots0=document.getElementById('studioRecentPages');
  const hasShell=!!(home&&favBox0&&recentBox0&&dots0&&home.querySelector('.studioBrand'));
  if(!hasShell){
    home.innerHTML=`<div class="studioBrand"><div class="studioLogo" aria-label="창작소 로고"><img class="studioLogoImg studioLogoDark" src="img/brand/logo-dark-home.png" alt="" aria-hidden="true"><img class="studioLogoImg studioLogoLight" src="img/brand/logo-light-home.png" alt="" aria-hidden="true"></div><div><h1>창작소</h1><div class="studioSubtitle">당신의 이야기가 머무는 곳</div></div></div><div class="studioSection"><div class="studioSectionHead"><h2>즐겨찾는 프로젝트</h2><button data-studio-go="projects">전체보기 ›</button></div><div id="studioFavorites" class="studioFavScroll"></div></div><div class="studioBlogDivider"><button type="button" class="studioBlogEntrance" onclick="window.studioOpenBlog?.()"><span class="studioBlogEntranceStar" aria-hidden="true">✦</span><span class="studioBlogEntranceText"><strong>${safe(window.studioBlogEntranceName?.()||'나만의 블로그')}</strong><small>나의 일상과 이야기가 머무는 곳</small></span><span class="studioBlogEntranceArrow" aria-hidden="true">›</span></button></div><div class="studioSection"><div class="studioSectionHead"><h2>최근 프로젝트</h2><button data-studio-go="projects">전체보기 ›</button></div><div id="studioRecentProjects" class="studioRecentPager"></div><div id="studioRecentPages" class="studioPagerDots" aria-label="최근 프로젝트 페이지"></div></div>`;
    homeSigs.fav='';homeSigs.recent='';homeSigs.dots='';
  }else{
    const blogName=home.querySelector('.studioBlogEntranceText strong');
    const wantBlog=window.studioBlogEntranceName?.()||'나만의 블로그';
    if(blogName&&blogName.textContent!==wantBlog)blogName.textContent=wantBlog;
  }
  const [favHtml,recentHtml]=await Promise.all([Promise.all(fav.map(p=>card(p,true))),Promise.all(recent.map(p=>card(p,false)))]);
  if(active!=='home'||stamp!==homeRenderGeneration)return;
  const favBox=document.getElementById('studioFavorites'),recentBox=document.getElementById('studioRecentProjects'),dots=document.getElementById('studioRecentPages');
  if(!favBox||!recentBox||!dots)return;
  const favOut=fav.length?favHtml.join(''):'<div class="studioEmpty" style="width:100%">즐겨찾는 프로젝트가 없습니다.</div>';
  if(homeSigs.fav!==favOut){favBox.innerHTML=favOut;homeSigs.fav=favOut;}
  const pages=[];for(let i=0;i<recentHtml.length;i+=3)pages.push(`<div class="studioRecentPage">${recentHtml.slice(i,i+3).join('')}</div>`);
  const recentOut=recent.length?pages.join(''):'<div class="studioEmpty">최근 프로젝트가 없습니다.</div>';
  if(homeSigs.recent!==recentOut){recentBox.innerHTML=recentOut;homeSigs.recent=recentOut;}
  const dotsOut=pages.length>1?pages.map((_,i)=>`<button type="button" data-recent-page="${i}" aria-label="최근 프로젝트 ${i+1}페이지" aria-current="${i===0?'true':'false'}"></button>`).join(''):'';
  if(homeSigs.dots!==dotsOut){dots.innerHTML=dotsOut;homeSigs.dots=dotsOut;}
  if(pages.length>1&&!recentBox.dataset.recentPagerBound){ // 스크롤·페이지 점 리스너는 한 번만 (재렌더마다 중복 등록하지 않음)
    recentBox.dataset.recentPagerBound='1';
    const update=()=>{const count=dots.querySelectorAll('button').length;const index=Math.min(Math.max(0,count-1),Math.round(recentBox.scrollLeft/Math.max(1,recentBox.clientWidth)));dots.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-current',String(i===index)))};
    recentBox.addEventListener('scroll',update,{passive:true});
    dots.addEventListener('click',e=>{const b=e.target.closest('[data-recent-page]');if(b)recentBox.scrollTo({left:Number(b.dataset.recentPage)*recentBox.clientWidth,behavior:'smooth'})});
  }
}
function syncMini(){if(active!=='home')return;const title=document.getElementById('musicNowTitle'),artist=document.getElementById('musicNowArtist'),play=document.getElementById('musicPlayBtn');const a=document.getElementById('studioMiniTitle'),b=document.getElementById('studioMiniArtist'),c=document.getElementById('studioMiniPlay');if(a&&title)a.textContent=title.textContent||'재생 중인 곡 없음';if(b&&artist)b.textContent=artist.textContent||'음악 메뉴에서 재생할 수 있습니다.';if(c&&play)c.textContent=play.textContent||'▶'}
const studioGuideSections=[
  {
    "title": "창작 프로젝트",
    "hint": "작품 · 2차 창작",
    "desc": "이야기와 세계관, 등장인물과 창작 자료를 관리하는 공간입니다.",
    "groups": [
      [
        "작품",
        "독자적인 세계관과 이야기 창작",
        [
          "개요·작업 공간 탭, 대표 이미지와 프로젝트 색상",
          "설정 문서, 캐릭터, 관계도·조직도, 타임라인",
          "장문·문장 보관함, 연재본·떡밥 노트, 썰·채팅소설",
          "이미지·동영상·소스파일, 캐릭터·설정 음악 지정"
        ]
      ],
      [
        "2차 창작",
        "원작을 바탕으로 새로운 이야기를 구성하는 공간",
        [
          "원작 정보, 설정 문서, 캐릭터, 관계도·조직도, 타임라인",
          "썰, 연재본, 창작물(외부 작품) 및 외부 자료 관리",
          "다른 프로젝트의 자료 인용, 채팅소설, 캐릭터 음악 지정"
        ]
      ],
      [
        "작업 공간 공통",
        "",
        [
          "빠른 메모와 프로젝트 내 전체 검색",
          "프로젝트 알림(한 번만·매일·특정 요일) — 상단 알림을 누르면 프로젝트 개요로 이동",
          "창작 데이터 가져오기(ZIP/JSON), 프로젝트 PDF·TXT 내보내기",
          "프로젝트 잠금 번호·시크릿 모드, 프로젝트 휴지통과 타래 관리"
        ]
      ]
    ]
  },
  {
    "title": "설정 문서",
    "hint": "세계관 설정 | 기본 설정 · 문화·법칙·직업·특수",
    "desc": "설정 문서는 [세계관 설정]과 [기본 설정] 두 탭으로 나뉘어 있고, 고른 탭의 분류만 추가할 수 있습니다.",
    "features": [
      "세계관 설정 탭: 세계관·지역·종족·분류·문화(시대)·법칙(조항 목록)",
      "기본 설정 탭: 조직·아이템·스킬·직업(기본 능력치)·특수(등급)·기타",
      "연동 캐릭터·연동 지역 접기 목록에서 골라 양방향 연결, 연동 캐릭터 짧은 설명",
      "문화↔지역, 법칙↔지역, 직업(복수)·특수(등급)↔캐릭터 양방향 연동",
      "분류 칩 필터·검색·그룹 접기, 직접 정렬(↑↓), 상태·즐겨찾기·태그·코멘트"
    ],
    "note": "설정 분류와 연동 정보는 프로젝트 PDF·TXT와 ZIP 가져오기·내보내기에도 담깁니다."
  },
  {
    "title": "캐릭터",
    "hint": "능력치 육각 그래프 · 분기별 프로필 · 스킬",
    "desc": "캐릭터의 기본 정보와 관계, 능력치, 분기별 모습을 한곳에서 관리합니다.",
    "features": [
      "기본 정보·별칭·소속 그룹·태그·이미지·코멘트",
      "능력치 육각 그래프 — 6개 능력치, 100 초과는 MAX 고정, 총합 랭크(S~F)",
      "분기별 프로필(시기·본문·분기별 스킬·능력치 그래프)",
      "공통 스킬·개인 스킬(등급·숙련도), 분기별 스킬",
      "관계 관리(단방향·양방향, 관계명·설명, 실선/점선), 직업·특수 등급",
      "캐릭터 타임라인, 캐릭터·설정 음악 지정"
    ]
  },
  {
    "title": "관계도와 조직도",
    "hint": "인물관계 · 계급별 조직도",
    "desc": "관계/조직도와 인물관계 화면을 오가며 인물 사이의 관계를 살펴봅니다.",
    "features": [
      "관계/조직도: 관계·소속 문서를 상태·태그·검색으로 관리",
      "인물관계: 기준 인물 중심 카드와 좌우 관계 카드, 직각 꺾임 연결선·방향 화살표",
      "관계별 실선/점선 구분, 노드를 누르면 그 인물을 기준으로 전환",
      "조직도: 계급 구조를 만들고 계급마다 캐릭터 연결(프로필 버튼으로 이동)",
      "직접 정렬(↑↓), 그룹 접기, 선택모드"
    ]
  },
  {
    "title": "타임라인",
    "hint": "전체 타임라인 · 개별 타임라인 · 세부 사건",
    "desc": "사건의 흐름과 캐릭터별 시간선을 정리합니다.",
    "features": [
      "전체 타임라인 ↔ 개별 타임라인 탭 전환",
      "시기·순서·분류·관련 캐릭터·세부 사건",
      "세부 사건 펼침, 연결 문서·관련 사건 이동",
      "직접 정렬(↑↓), 타임라인 분류, 선택모드·PDF 내보내기"
    ]
  },
  {
    "title": "장문과 문장 보관함",
    "hint": "장문 보관함 ↔ 문장 보관함",
    "desc": "긴 글을 폴더로 정리하고, 글 속 문장을 모아 둘 수 있습니다.",
    "features": [
      "장문 보관함: 폴더·검색·정렬, 상태·즐겨찾기·태그·코멘트",
      "읽기 모드·북마크·이전 글/다음 글 이동",
      "문장 보관함: 대사·묘사·독백·삭제 원고 분류, 원본 장문·캐릭터 연결",
      "본문에서 문장을 선택해 [문장 보관함에 담기]로 저장",
      "선택모드 삭제(휴지통 경유)·PDF 내보내기"
    ]
  },
  {
    "title": "연재본과 떡밥 노트",
    "hint": "회차 목록 ↔ 떡밥 노트",
    "desc": "회차를 쓰고 복선·떡밥의 회수 계획을 관리합니다.",
    "features": [
      "연재본: 회차·폴더·상태·즐겨찾기·코멘트, 읽기·이전/다음 회차",
      "떡밥 노트: 미회수·진행중·회수완료·폐기, 중요도, 폴더, 태그",
      "뿌린 화 ↔ 회수한 화 연결과 관련 캐릭터",
      "회차 목록 ↔ 떡밥 노트 탭 전환, 직접 정렬",
      "선택모드 삭제(휴지통 경유)"
    ]
  },
  {
    "title": "썰과 채팅소설",
    "hint": "썰 · 다른 프로젝트 인용 · 채팅소설",
    "desc": "짧은 글과 대화를 타래 형식으로 쓰고 다른 프로젝트의 자료를 인용합니다.",
    "features": [
      "썰/기록 타래 작성, 타래 이동·새 타래",
      "다른 프로젝트의 설정·캐릭터·장문 등을 골라 인용",
      "연결한 프로젝트의 캐릭터로 채팅소설 작성(대사·나레이션·상황 설정)",
      "채팅소설 캡처 — 최종 화면을 이미지로 저장",
      "타래 관리에서 썰타래·SNS타래·채팅소설 개별 관리(휴지통)"
    ]
  },
  {
    "title": "이미지·동영상·소스파일",
    "hint": "프로젝트 자료 보관",
    "desc": "프로젝트에서 쓰는 이미지와 동영상, 원본 파일을 보관합니다.",
    "features": [
      "이미지: 확대 뷰어(핀치·더블탭 확대, 좌우 스와이프, 한 장 저장), 태그·메모",
      "동영상: 3분·180MB 이내 등록, 항목을 누르면 자동 재생, 초반 화면 썸네일",
      "소스파일: PDF·문서 등 원본 파일 보관과 다운로드",
      "선택모드 일괄 삭제·저장"
    ]
  },
  {
    "title": "프로젝트 내 전체 검색",
    "hint": "작업 공간 한 줄 검색",
    "desc": "현재 프로젝트 안의 내용을 분류별로 한 번에 찾습니다.",
    "features": [
      "작업 공간의 빠른 메모와 문서 작업 사이 한 줄 검색란",
      "설정·캐릭터·장문·썰·연재본·문장 보관함·떡밥 노트·관계/조직도·타임라인·개별 타임라인·빠른 메모·이미지·동영상·소스파일 14개 분류",
      "여러 단어 AND 검색과 문맥 하이라이트",
      "결과를 누르면 해당 상세 화면으로 이동(닫아도 검색어 유지)"
    ]
  },
  {
    "title": "나만의 블로그",
    "hint": "게시글 · 임시저장 · 2분 간격 자동 저장",
    "desc": "블로그 형식으로 글과 일상을 기록하는 개인 공간입니다.",
    "features": [
      "게시글 작성·미리보기·임시저장·게시, 작성 중 2분 간격 자동 저장",
      "대분류·중분류, 태그, 검색",
      "이미지·음악·동영상 첨부",
      "블로그 전용 휴지통과 블로그 백업&복원(블로그 내부에서 따로)"
    ]
  },
  {
    "title": "독립 메모",
    "hint": "빠른 기록 · 색상 지정 · 검색",
    "desc": "프로젝트와 관계없이 자유롭게 생각과 일상을 기록합니다.",
    "features": [
      "빠른 메모 작성·수정·검색·다중 선택",
      "메모 색상 지정 — 팔레트와 무지개 원 커스텀 색상",
      "라이트·다크 모드에 맞춰 글자색 자동 대비(밝은 배경엔 진한 글씨)",
      "메모 화면에서 캘린더로 이동"
    ]
  },
  {
    "title": "캘린더",
    "hint": "일기 · 타임라인 · 스케줄",
    "desc": "메모의 캘린더에서 날짜별 일상과 일정을 관리합니다.",
    "features": [
      "일기·그림일기 작성, 타임라인 기록",
      "스케줄 등록·분류·장소·링크, 한 번만 또는 매일 같은 시간 알림",
      "매일 반복 스케줄은 별도 목록에서 확인",
      "일정 알림을 누르면 해당 날짜 화면으로 이동"
    ]
  },
  {
    "title": "가계부",
    "hint": "수입 · 지출 · 금액 관리",
    "desc": "캘린더에서 가계부 모드로 전환하여 금액을 관리합니다.",
    "features": [
      "수입·지출·신용카드 내역 관리",
      "적금 및 기타 사용 비용 관리",
      "월별 내역과 잔액 확인",
      "계산기 및 계산 결과 기록"
    ]
  },
  {
    "title": "음악 및 플레이어",
    "hint": "음악 · 동영상 플레이어 · 문서뷰어",
    "desc": "기기에 저장된 미디어를 창작소에서 이용합니다.",
    "groups": [
      [
        "음악",
        "",
        [
          "기기 음악 재생 및 백그라운드 재생",
          "제목·아티스트·길이·추가순 정렬, 검색, 숨긴 음악 관리"
        ]
      ],
      [
        "동영상 플레이어",
        "",
        [
          "더보기에서 동영상 등록·폴더 생성/이동·전체 다운로드",
          "최신/오래된 등록순·이름 오름/내림차순 — 목록 순서가 재생 순서",
          "전체 화면 재생·10초 이동·처음부터·이어보기"
        ]
      ],
      [
        "문서뷰어",
        "",
        [
          "더보기에서 이미지 ZIP 등록 — ZIP 파일 이름만 항목 이름으로 표시",
          "최신/오래된 등록순·이름 오름/내림차순 순서 설정(선택 유지)",
          "일반 보기·분할 보기(좌→우/우→좌), 권 목록, 페이지 기억",
          "읽기 화면 좌우 슬라이드로 이전/다음 장"
        ]
      ]
    ]
  },
  {
    "title": "도구함과 휴게실",
    "hint": "사다리 · 신장 차이 · 타자 연습 · 사전 · 이름 생성기 · 힐링 사운드",
    "desc": "창작과 휴식에 쓰는 도구와 미니게임을 모았습니다.",
    "features": [
      "사다리타기 — 참가자와 결과 수를 같게 넣어 공정하게 추첨",
      "캐릭터 신장 차이 — 최대 7명의 실제 cm 비율 비교",
      "타자 연습 — 휴대폰 키보드로 문장 연습",
      "판타지 사전 1,350개 — 신·신화, 전승·전설, 몬스터·환수, 종족·민족, 아이템·유물, 마법·개념 6분류(각 225개) 검색·분류·랜덤·즐겨찾기·상호 연동",
      "이름 및 명칭 생성기 302,400조합 — 인물·국가·지역·조직·무기·스킬 6유형 × 4분위기(칸마다 105×120), 뜻·찜·다시 생성",
      "힐링 사운드 — 반복 재생 환경음·음악",
      "휴게실 — 2048, 지뢰찾기, 스도쿠, 오목, 미니 슈팅, 블록 드롭, 체스, 연결 퍼즐, 60초 팡팡"
    ]
  },
  {
    "title": "화면 설정",
    "hint": "테마 · 글꼴 · 프로젝트 표시",
    "desc": "창작소의 화면을 원하는 방식으로 설정합니다.",
    "features": [
      "라이트·다크 모드",
      "앱 글꼴 설정(기본·명조·손글씨 등)",
      "프로젝트 카드형·목록형 보기, 대표 이미지·색상"
    ]
  },
  {
    "title": "데이터 관리",
    "hint": "전체 백업 · 블로그 백업 · 휴지통",
    "desc": "작성한 창작물과 기록을 보관하고 관리합니다.",
    "features": [
      "전체 백업 — 표준 저장소(Documents/창작소/전체 백업/전체백업.zip) 파일 1개만 유지, 임시 파일 검증 후 교체",
      "모든 복원 경로에서 복원 전 안전 백업 자동 생성, ZIP 무결성 전수 검증·실패 시 롤백",
      "블로그는 전체 백업에서 제외 — 블로그 내부의 블로그 백업&복원 사용",
      "창작 프로젝트·블로그 PDF/TXT 내보내기",
      "휴지통에서 복원 가능한 항목 확인·복원, 영구 삭제"
    ],
    "note": "타래 관리에서 삭제한 타래와 채팅 소설은 복원할 수 없습니다. 중요한 자료는 정기적으로 백업해 주세요."
  },
  {
    "title": "첫 실행 권한 설정",
    "hint": "음악·알림·백업 폴더",
    "desc": "처음 설치하면 한 화면에서 필요한 권한을 안내합니다.",
    "features": [
      "음악·오디오 권한(기기 음악 재생)",
      "알림 권한과 정확한 알람(프로젝트 알림·일정)",
      "백업 폴더 지정(Documents/창작소)"
    ]
  }
];
function openStudioGuide(){
  const list=features=>`<ul>${features.map(f=>`<li>${safe(f)}</li>`).join('')}</ul>`;
  const group=([name,desc,features])=>`<section class="studioGuideSubItem"><h4>${safe(name)}</h4>${desc?`<p>${safe(desc)}</p>`:''}${list(features)}</section>`;
  const item=(section,i)=>`<details class="studioGuideItem"><summary><span class="studioGuideSummaryText"><span class="studioGuideTitle">${safe(section.title)}</span><span class="studioGuideHint">${safe(section.hint)}</span></span><span class="studioGuideChevron" aria-hidden="true"></span></summary><div class="studioGuideBody"><p>${safe(section.desc)}</p>${section.features?list(section.features):''}${section.groups?`<div class="studioGuideSubList">${section.groups.map(group).join('')}</div>`:''}${section.note?`<p class="studioGuideNote">${safe(section.note)}</p>`:''}</div></details>`;
  openModal(`<div class="studioGuide"><div class="studioGuideHead"><h2>창작소 앱 가이드</h2><p>내 손안에 이야기, 나만의 창작과 기록 공간</p></div><div class="studioGuideList">${studioGuideSections.map(item).join('')}</div><div class="right"><button type="button" onclick="closeModal()">닫기</button></div><p class="studioGuideVersion">창작소 · v4.8.3</p></div>`);
}
function renderMore(){const mode=document.documentElement.dataset.mode==='dark'?'dark':'light';const font=localStorage.getItem(APP_FONT_KEY)||'system';const mi=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;const mChev=mi('<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>');const mIco={theme:mi('<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5v15"/><path d="M12 4.5a7.5 7.5 0 0 1 0 15z" fill="currentColor" stroke="none"/>'),sun:mi('<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M18.5 5.5l-1.4 1.4M6.9 17.1l-1.4 1.4"/>'),moon:mi('<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1Z"/>'),font:mi('<path d="M5.5 18.5 10 5.5h1.7l4.5 13"/><path d="M7.5 13.5h7"/>'),backup:mi('<path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5z"/><path d="M4 7.5 12 11l8-3.5M12 11v9"/><path d="M8.5 13.2v2.4M15.5 13.2v2.4"/>'),trash:mi('<path d="M4.5 7h15"/><path d="M9.5 7V5.2a1.2 1.2 0 0 1 1.2-1.2h2.6a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="M6.5 7l.8 11a1.6 1.6 0 0 0 1.6 1.5h6.2a1.6 1.6 0 0 0 1.6-1.5l.8-11"/><path d="M10 11v4.6M14 11v4.6"/>'),video:mi('<rect x="3.5" y="5.5" width="17" height="13" rx="2.6"/><path d="M10.2 9.2 14.8 12l-4.6 2.8z"/>'),doc:mi('<path d="M7 3.8h7l4 4v12.4H7z"/><path d="M14 3.8v4h4"/><path d="M9.8 12h4.4M9.8 15h4.4"/>'),info:mi('<circle cx="12" cy="12" r="8.2"/><path d="M12 11v5.2"/><path d="M12 7.6v.9"/>')};const mLabel=(ico,label)=>'<span class="studioMoreLabel"><span class="studioMoreIco">'+ico+'</span><span>'+label+'</span></span>';const mChevSpan='<span class="studioMoreChev">'+mChev+'</span>';more.innerHTML=`<h2>더보기</h2><div class="studioMoreGroup studioSettingsGroup studioSettingsCompact"><h3>화면 설정</h3><div class="studioSettingsTitle"><span class="studioMoreIco">${mIco.theme}</span><span>테마 설정</span></div><div class="studioThemeInline"><button type="button" data-studio-mode="light" aria-pressed="${mode==='light'}" class="${mode==='light'?'selected':''}">${mIco.sun}<span>라이트</span></button><button type="button" data-studio-mode="dark" aria-pressed="${mode==='dark'}" class="${mode==='dark'?'selected':''}">${mIco.moon}<span>다크</span></button></div><button type="button" class="studioFontToggle" id="studioFontToggle" aria-haspopup="dialog">${mLabel(mIco.font,'글꼴 설정')}<span class="studioFontCurrent"><span>${safe(typeof studioFontShortName==='function'?studioFontShortName(font):font)}</span>${mChev}</span></button></div><div class="studioMoreGroup"><h3>데이터 관리</h3><button data-studio-action="backup">${mLabel(mIco.backup,'ZIP / JSON 백업 · 복원')}${mChevSpan}</button><button data-studio-action="trash">${mLabel(mIco.trash,'휴지통')}${mChevSpan}</button></div><div class="studioMoreGroup"><h3>플레이어</h3><button type="button" onclick="if(window.Android&&Android.openVideoLibrary)Android.openVideoLibrary();else alert('Android 앱에서 사용할 수 있습니다.')">${mLabel(mIco.video,'동영상 플레이어')}${mChevSpan}</button><button type="button" onclick="if(window.Android&&Android.openDocumentLibrary)Android.openDocumentLibrary();else alert('Android 앱에서 사용할 수 있습니다.')">${mLabel(mIco.doc,'문서뷰어')}${mChevSpan}</button></div><div class="studioMoreGroup"><h3>안내</h3><button data-studio-action="info">${mLabel(mIco.info,'앱 가이드')}${mChevSpan}</button></div><p class="studioMoreVersion">창작소 · v4.8.3</p>`;const ft=more.querySelector('#studioFontToggle');if(ft)ft.onclick=()=>openStudioFontSettings()}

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
function switchTo(page){if(page==='create'){openCreate();return}if(page==='projects'&&!currentProjectId)page='home';if(currentProjectId&&!['projects','memo','music','backup'].includes(page)&&typeof closeProject==='function')closeProject();active=page;for(const sec of document.querySelectorAll('.tabsec'))sec.classList.add('hidden');const target={home:home,memo:memo,projects:projectSection,music:document.getElementById('music'),more:more,backup:document.getElementById('backupTrash')}[page];target?.classList.remove('hidden');document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===(page==='backup'?'backupTrash':page)));nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.studioNav===(page==='backup'?'more':page)));document.body.classList.toggle('studioDetail',!!currentProjectId&&page==='projects');if(page==='home'){projectSection.classList.remove('hidden');document.getElementById('projectHome')?.classList.remove('hidden');document.getElementById('projectView')?.classList.add('hidden');renderProjects();}if(page==='memo')window.renderStandaloneMemos?.();if(page==='more')renderMore();if(page==='music'&&typeof refreshMusicLibrary==='function')refreshMusicLibrary(false);window.studioSyncProjectNav?.();nav.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.studioNav===(page==='backup'?(currentProjectId?'backup':'more'):page==='projects'&&currentProjectId?'projects':page)));window.scrollTo(0,0)}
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
let hubRenderGeneration=0;
const coverSrcCache=new Map(); // v3.1.2: 프로젝트별 표지 data URL 기억(같은 표지면 다음 진입부터 await 없이 즉시 표시)
function coverKey(p){return p&&!p.secretMode?(p.specialCoverImageId||p.coverImageId||''):'';}
function cachedCover(p){const key=coverKey(p);if(!key)return '';const hit=coverSrcCache.get(p.id);return hit&&hit.key===key?hit.src:'';}
function fillHubCover(p,box,generation){
 const key=coverKey(p);if(!key)return;
 cover(p).then(src=>{
   if(!src||generation!==hubRenderGeneration||currentProjectId!==p.id)return;
   coverSrcCache.set(p.id,{key,src});
   const hub=document.getElementById('studioHub');
   const coverEl=hub&&hub.querySelector('.studioHubCover');
   if(coverEl&&!coverEl.querySelector('img')){const img=document.createElement('img');img.alt='';img.src=src;coverEl.replaceChildren(img);}
 }).catch(()=>{});
}
function renderHub(){
 const p=proj(currentProjectId),box=document.getElementById('studioHub');if(!p||!box)return;
 // v3.1.2: 표지 이미지 await(getFile/IndexedDB) 뒤로 innerHTML 교체를 미루지 않는다.
 // 개요 전체를 같은 구조로 즉시 그려 첫 진입에서도 빈 화면·이전 내용이 먼저 보이는 이중 페인트를 없애고,
 // 표지 <img>만 비동기로 그 자리에 채운다(커버 영역은 고정 높이 170px이라 레이아웃 이동 없음).
 const generation=++hubRenderGeneration;
 restoreWorkspaceHost();
 const src=cachedCover(p);
 const pic=src?`<img src="${src}" alt="">`:placeholder(p);
 const buttons=[...document.querySelectorAll('#projectView .subtabs button:not(.hidden)')].filter(b=>b.dataset.subtab!=='recent'||['sns','ledger'].includes(p.projectType));
 const labels={quickMemos:'빠른 메모',diaries:'일기',pictureDiaries:'그림일기',calendar:'캘린더',settings:'설정 문서',characters:'캐릭터',relations:'관계도',images:'이미지',videos:'동영상',sources:'소스파일',sseol:'썰',stories:'장문',serials:'연재본',timeline:'타임라인',creativeWorks:'창작물',recent:'SNS 기록'};
 const icons={quickMemos:'▤',diaries:'✎',pictureDiaries:'▧',calendar:'▦',settings:'▤',characters:'♙',relations:'♧',images:'▧',videos:'▷',sources:'▣',sseol:'✎',stories:'✒',serials:'▥',timeline:'◷',creativeWorks:'✦',recent:'✎'};
 const direct=p.projectType==='memo'?'memo':p.projectType==='sns'?'sns':p.projectType==='diary'?'diary':null;
 const ledgerQuick=p.projectType==='ledger'&&buttons.some(b=>b.dataset.subtab==='quickMemos');
 const showQuick=['advanced','general','fanwork','long'].includes(p.projectType)&&buttons.some(b=>b.dataset.subtab==='quickMemos');
 const groups=p.projectType==='ledger'?[['가계부 작업',['recent','calendar','settings']]]:[['문서 작업',['quickMemos','diaries','pictureDiaries','calendar','settings','sseol','stories','serials',...(p.projectType==='fanwork'?['creativeWorks']:[])]],[p.projectType==='diary'?'계획 구성':'세계관 구성',['characters','relations','timeline']],['자료 관리',['images','videos','sources']]];
 const creativeProject=["advanced","general","short","fanwork"].includes(p.projectType||"general");
 /* v4.6.1: 개요·작업 공간 공용 상단 헤더(표지 → 이름+편집 → 생성일자 → 탭) — 두 탭에서 같은 위치·같은 순서 */
 const coverStyle=`--cover:${/^#[0-9a-fA-F]{3,8}$/.test(p.color||'')?p.color:'#293d5a'}`;
 const sharedHead=`<div class="studioHubSharedHead"><div class="studioHubCover" style="${coverStyle}">${pic}</div><div class="studioHubTitle"><div style="min-width:0"><h2>${safe(p.name)}</h2><small class="studioHubDate">${date(p.created||p.updated)}</small></div><button data-hub-edit="1">프로젝트 편집</button></div></div>`;
 /* v4.6.1: 알람 카드(#studioHubAlarmCard) — Android 는 extras/project-alarm.js 가 같은 클래스로 다시 채운다 */
 const alarm=p.alarm||{},alarmOn=!!alarm.enabled,alarmSub=alarmOn?(String(alarm.hour??9).padStart(2,'0')+':'+String(alarm.minute??0).padStart(2,'0')+' · '+({once:'한 번만',daily:'매일',weekly:'특정 요일'}[alarm.repeat]||'한 번만')):'알람 사용 안 함';
 const typeLabel=typeof projectTypeLabel==='function'?projectTypeLabel(p.projectType):'작품';
 const workBox=`<div class="studioHubWorkBox"><div class="studioHubWorkTop"><span class="typeBadge studioHubTypeBadge">${safe(typeLabel)}</span></div><div id="studioHubAlarmCard" class="studioHubAlarmCard"><div class="studioHubAlarmRow"><div class="studioHubAlarmText"><div class="studioHubAlarmTitle">🔔 알람</div><div class="meta studioHubAlarmSub">${safe(alarmSub)}</div></div><button type="button" class="studioHubAlarmBtn" onclick="window.openProjectAlarm&&window.openProjectAlarm()">${alarmOn?'수정':'설정'}</button></div></div></div>`;
 /* v4.6.1: 개요 본문 순서 — ① 작품(작품 배지+알람) ② 작은 알약 박스 ③ 최근 문서 ④ 프로젝트 내용 */
 const overview=workBox+`<div class="studioOverviewStats">${typeof projectStatsHtml==='function'?projectStatsHtml(p):''}</div>`+`<div class="studioHubGroup studioHubRecentGroup"><h3>최근 문서</h3>${creativeProject?'<div class="studioHubRecentActions" style="display:flex;gap:8px"><button type="button" style="flex:1;min-width:0" onclick="window.studioCreativeExport()">창작 데이터 내보내기</button><button type="button" style="flex:1;min-width:0" onclick="window.studioCreativeImport()">창작 데이터 가져오기</button></div>':""}<button type="button" class="studioHubWorkspaceBtn" style="width:100%" data-hub="workspace">작업 공간으로 이동 ›</button></div>`+`<div class="studioHubDescription">${safe(p.desc||'설명이 없습니다.')}</div>`;
 const categories=groups.map(([title,keys])=>{
   const snsEntry=title==='자료 관리'&&studioCreativeType(p.projectType)?'<button type="button" class="studioSnsEntrance" data-hub-open="sns"><span aria-hidden="true">▱</span><span>다른 프로젝트 인용</span><span aria-hidden="true">›</span></button>':'';
   const available=buttons.filter(b=>keys.includes(b.dataset.subtab)&&!(p.projectType==='short'&&b.dataset.subtab==='quickMemos')&&!(p.projectType==='fanwork'&&b.dataset.subtab==='stories')&&!((showQuick||ledgerQuick)&&b.dataset.subtab==='quickMemos'));
   return snsEntry+(available.length?`<div class="studioHubGroup"><h3>${title}</h3><div class="studioHubGrid ${available.length===3?'studioHubGridThree':''}">${available.map(b=>`<button data-hub-open="${safe(b.dataset.subtab)}"><span>${icons[b.dataset.subtab]||'▤'}</span><span class="studioHubButtonLabel">${safe(b.textContent||labels[b.dataset.subtab]||'작업')}</span></button>`).join('')}</div></div>`:'');
 }).join('');
 const embedded=direct||showQuick||ledgerQuick;
 const legacyAlarm=document.querySelector('#projectView>.hero>#projectAlarmCard');if(legacyAlarm)legacyAlarm.id='projectAlarmCardLegacy';
 box.innerHTML=sharedHead+`<div id="studioHubTabs"><button data-hub="overview" class="${hubTab==='overview'?'active':''}">개요</button><button data-hub="workspace" class="${hubTab==='workspace'?'active':''}">작업 공간</button></div>`+(hubTab==='overview'?overview:(embedded?`<div class="studioHubGroup studioHubDirect"><div id="studioHubEmbeddedSlot"></div>${(showQuick||ledgerQuick)?'<button id="studioQuickMore" type="button" data-studio-quick-toggle="1" hidden>더보기</button>':''}</div>`:'')+(direct?'':categories))+
 /* v4.5.1: 작업 공간 허브 맨 아래 [프로젝트 메모] 버튼(347 프로젝트 메모 시트 열기) — v4.5.2: 독립형 그라데이션 카드(.studioSnsEntrance)로 변경 */
 /* v4.5.2: [다른 프로젝트 인용](.studioSnsEntrance)과 같은 독립형 그라데이션 카드 — 바깥 감싸개(.studioHubGroup) 없음 · 왼쪽 단색 아이콘 · 오른쪽 › */
 (hubTab==='workspace'?'<button type="button" class="studioSnsEntrance studioHubPMemoBtn" data-project-memo-open="1" aria-haspopup="dialog"><span class="studioHubPMemoIco" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg></span><span class="studioHubPMemoLabel">프로젝트 메모</span><span class="studioHubPMemoChevron" aria-hidden="true">›</span></button>':'');
 if(hubTab==='workspace'&&embedded)embedWorkspaceHost(direct||(ledgerQuick?'ledger':'quickMemos'));
 if(!src)fillHubCover(p,box,generation);
 try{ if(typeof window.refreshProjectAlarmCard==='function') window.refreshProjectAlarmCard(); }catch(_){ }
}

function prepareHub(){const view=document.getElementById('projectView');if(!view||!currentProjectId)return;let box=document.getElementById('studioHub');if(!box){box=document.createElement('div');box.id='studioHub';view.querySelector('.hero')?.insertAdjacentElement('afterend',box)}hubTab='overview';view.classList.add('studioHubLanding');document.body.classList.add('studioDetail');renderHub()}
const origOpen=window.openProject,origClose=window.closeProject;if(typeof origOpen==='function')window.openProject=async function(...args){const requestedId=args[0];const result=await origOpen.apply(this,args);if(!requestedId||currentProjectId!==requestedId)return result;restoreWorkspaceHost();quickMemoExpanded=false;switchTo('projects');prepareHub();return result};if(typeof origClose==='function')window.closeProject=function(...args){restoreWorkspaceHost();const result=origClose.apply(this,args);document.getElementById('projectView')?.classList.remove('studioHubLanding');document.body.classList.remove('studioDetail');if(active==='projects'||active==='memo')switchTo('home');return result};
/* v4.6.1: 작업 공간 컴팩트 빠른 메모 입력칸 — 입력한 만큼만 부드럽게 늘어난다(44~140px, v4.6.2 저장 버튼과 높이 44px 통일) */
wrap.addEventListener('input',e=>{const t=e.target;if(!t||t.id!=='quickMemoInput')return;try{t.style.height='44px';t.style.height=Math.min(140,Math.max(44,t.scrollHeight||44))+'px'}catch(_){}});
nav.addEventListener('click',e=>{const b=e.target.closest('[data-studio-nav]');if(b)switchTo(b.dataset.studioNav)});
wrap.addEventListener('click',e=>{const modeButton=e.target.closest('[data-studio-mode]');if(modeButton){setMode(modeButton.dataset.studioMode);renderMore();return}const fontButton=e.target.closest('[data-studio-font]');if(fontButton){applyAppFont(fontButton.dataset.studioFont);renderMore();return}const quickToggle=e.target.closest('[data-studio-quick-toggle]');if(quickToggle){quickMemoExpanded=!quickMemoExpanded;updateQuickMemoExpansion();return}const go=e.target.closest('[data-studio-go]');if(go){if(go.dataset.studioGo==='projects'&&!currentProjectId){document.getElementById('projectHome')?.scrollIntoView({behavior:'smooth',block:'start'});}else switchTo(go.dataset.studioGo);return}const project=e.target.closest('[data-studio-project]');if(project){openProject(project.dataset.studioProject);return}const doc=e.target.closest('[data-studio-doc]');if(doc){const id=doc.dataset.studioDoc,kind=doc.dataset.studioKind,pid=doc.dataset.studioOwner;if(!proj(pid))return;openProject(pid);const tab=document.querySelector(`#projectView .subtabs button[data-subtab="${kind}"]`);if(tab){tab.click()}if(typeof viewDoc==='function'&&kind!=='serials')viewDoc(kind,id);else if(kind==='serials'&&typeof viewSerial==='function')viewSerial(id);return}const hub=e.target.closest('[data-hub]');if(hub){hubTab=hub.dataset.hub;renderHub();return}const edit=e.target.closest('[data-hub-edit]');if(edit){const p=proj(currentProjectId);if(p)newProject(p);return}const item=e.target.closest('[data-hub-open]');if(item){const key=item.dataset.hubOpen;const tab=document.querySelector(`#projectView .subtabs button[data-subtab="${key}"]`);if(tab){const pv=document.getElementById('projectView');if(typeof window.studioOpenWorkspaceSub==='function'&&!pv.classList.contains('studioWorkspaceDetail')){window.studioOpenWorkspaceSub(key)}else if(!pv.classList.contains('studioWorkspaceDetail')){pv.classList.remove('studioHubLanding')}tab.click()}return}const action=e.target.closest('[data-studio-action]');if(action){switch(action.dataset.studioAction){case 'theme':openModal('<div class="stack"><h2>테마 설정</h2><p class="meta">사용할 화면 모드를 선택하세요.</p><div class="studioThemeChoices"><button type="button" onclick="setMode(\'light\');closeModal()">☀　라이트 모드</button><button type="button" onclick="setMode(\'dark\');closeModal()">☾　다크 모드</button></div><div class="right"><button type="button" onclick="closeModal()">닫기</button></div></div>');break;case 'font':openFontPicker();break;case 'backup':window.__studioReturnToProject=null;switchTo('backup');openBackupTrashPane('export');break;case 'trash':window.__studioReturnToProject=null;switchTo('backup');openBackupTrashPane('trash');break;case 'info':openStudioGuide();break}}});
document.addEventListener('click',e=>{const create=e.target.closest('[data-studio-create]');if(create){const kind=create.dataset.studioCreate;closeModal();const b=document.querySelector(`#projectView .subtabs button[data-subtab="${kind}"]`);if(b){document.getElementById('projectView').classList.remove('studioHubLanding');b.click()}return}if(e.target.id==='studioMiniPlay'){if(typeof toggleMusicPlayback==='function')toggleMusicPlayback();setTimeout(syncMini,150)}if(e.target.id==='studioMiniNext'){if(typeof playNextMusic==='function')playNextMusic();setTimeout(syncMini,150)}});
const origRender=window.renderProjects;if(typeof origRender==='function')window.renderProjects=async function(...args){const r=await origRender.apply(this,args);if(active==='home')renderHome();return r};
(function(){
  const LABELS={system:'기본 고딕',serif:'명조',mono:'꾸불림',light:'One Pretty Night',condensed:'한글누리'};
  function shortName(key){const k=APP_FONTS[key]?key:'system';return LABELS[k]||k}
  function html(){
    const cur=localStorage.getItem(APP_FONT_KEY)||'system';
    const rows=Object.entries(APP_FONTS).map(([k,f])=>`<button type="button" class="studioFontChoice${cur===k?' selected':''}" data-studio-font-choice="${safe(k)}" aria-pressed="${cur===k}"><span class="fontSample ${f.previewClass||''}" style="font-family:${f.css}">${safe(LABELS[k]||f.name||k)} <small>가나다 ABC</small></span><span class="studioGreenCheck">${cur===k?'✓':''}</span></button>`).join('');
    return `<div class="stack studioFontDialog"><h2>글꼴 설정</h2><div class="studioFontChoices" role="radiogroup" aria-label="글꼴 선택">${rows}</div><div class="right studioFontDialogClose"><button type="button" onclick="closeModal()">닫기</button></div></div>`;
  }
  window.openStudioFontSettings=function(){if(typeof openModal!=='function')return;openModal(html())};
  window.studioFontShortName=shortName;
  document.addEventListener('click',e=>{
    const pick=e.target.closest&&e.target.closest('[data-studio-font-choice]');if(!pick)return;
    const key=pick.dataset.studioFontChoice;if(typeof applyAppFont==='function')applyAppFont(key);
    const box=pick.closest('.studioFontChoices');
    if(box)box.querySelectorAll('[data-studio-font-choice]').forEach(x=>{const on=x===pick;x.classList.toggle('selected',on);x.setAttribute('aria-pressed',on?'true':'false');const c=x.querySelector('.studioGreenCheck');if(c)c.textContent=on?'✓':''});
    if(typeof renderMore==='function')renderMore();
  });
})();
setInterval(syncMini,1300);switchTo('home');
})();
