/* ===== v3.8.4 (340 script): 연재본 1차 오타·표기 점검 (100% 오프라인) — v3.8.5 내장 오타 사전 대폭 확장 =====
   - 요청(사용자): 연재본 편집·보기 화면 안에서 쓰는 실용적인 오프라인 오타 점검.
     ① 내장 기본 규칙(전체 프로젝트 공통) ② 사용자 ‘내 교정 사전’(전체 공통 / 이 프로젝트만, 추가·수정·삭제·범위 전환·검색)
     ③ 현재 프로젝트의 캐릭터·설정 이름 자동 연동(한 글자 다른 이름 후보) + 프로젝트별 무시 목록(복원 가능).
   - 설계
     · 100% 로컬 계산(외부 호출 0). 텍스트는 contenteditable DOM 의 텍스트 노드 / 저장된 연재본 HTML 에서만 읽는다.
     · 점검 범위: Tier1 내장 맞춤법(1,018쌍 — v4.5.0 확장: 373 + 393쌍, v4.5.2 확장: +252쌍, 자주 틀리는 맞춤법 · -이/-히 부사 · 률/율 · -게/-께 · 됐/했 · 구어/웹소설 · 외래어/표준 표기 · -(으)려/-(으)려고) + 표기(연속 공백·,,·..·....(4개 이상 마침표)·말줄임표 혼용·따옴표 짝) · Tier2 내 사전(프로젝트 > 공통 > 내장 우선순위,
       겹치는 구간은 한 번만) · Tier3 캐릭터/설정 이름(2자 이상, 한 글자만 다르고 자모가 가까운 후보 · 2자 이름은 더 엄격 + 흔한 낱말 제외).
     · 절대 자동 수정하지 않는다. 사용자가 [적용]·[모두 적용]·[일괄 적용]을 누를 때만 텍스트를 바꾸고, 기존 저장 경로(upsert('serials', …))로
       즉시 저장한다. [방금 적용 되돌리기]는 직전 적용 1회의 스냅샷(저장 레코드 + 편집창 HTML)을 그대로 되돌린다.
     · 일괄 적용은 확실한 것(맞춤법·내 사전·표기)만. 이름 후보는 ‘이름 후보도 포함’을 사용자가 직접 체크했을 때만 포함한다.
   - 데이터(하위 호환: 없으면 빈 배열로 기본값)
     · db.proofreaderRules  = [{id, wrong, right, note, scope:'global'|'project', project(project 범위만), created, updated}]
     · db.proofreaderIgnore = [{id, word, ruleKey, cat, project, created}]
     · 전체 JSON/ZIP 백업은 db 를 통째로 쓰므로 자동 포함(공통 규칙 포함), 프로젝트 ZIP 내보내기(320)는 이 프로젝트 규칙+무시 목록만
       kind:'proofreader' 항목으로 싣고 creative-import.js 가 다시 복원한다.
   - UI: 연재본 편집창 도우미 바(#longHelper_serialBody — 읽기 전용·찾기/바꾸기 옆)와 보기창(.detailHead 아래)에 [오타 점검] 버튼 → #csProofLayer 시트(337 레이어 표에 등록:
     뒤로가기/Escape 1회로 이 시트만 닫히고 뒤의 연재본 창은 유지). 탭 [점검 결과] / [교정 사전].
   - v4.5.1: 블로그 글쓰기 오타·표기 점검 추가 — openProof({mode:'blog'}) / [오타 점검] 버튼은 348 이 주입.
     블로그는 프로젝트와 완전히 분리된 범위(projectId='__blog__')를 쓴다: 내 사전의 '이 블로그만' 규칙과
     무시 목록은 project:'__blog__' 로 저장되어 어떤 프로젝트와도 섞이지 않고, 내장 1,018쌍·전체 공통 규칙만 공유한다.
     적용/모두 적용/일괄 적용/방금 적용 되돌리기는 #blogBody(블로그 편집기 본문)의 텍스트 노드를 고치고
     input·blogchange 이벤트를 보내 블로그 편집기의 자동 저장이 그대로 이어진다.
   - v4.5.2: ① 내장 오타 사전 766 → 1,018쌍(+252쌍: 낱말 맞춤법 · -되/-돼 · -ㄹ게/-ㄹ께 · -ㄹ 거/-ㄹ꺼 · -(으)려 · -이/-히 · 률/율 · 외래어 · 사이시옷 · 동사 활용).
     ② 표기 규칙 보강 — 4개 이상 이어진 마침표(....·.....)를 말줄임표(…)로 잡는다(format:overdot).
        문서에 …를 이미 쓰면 …로, ...만 쓰는 문서면 ...로 맞춰 혼용을 만들지 않는다. 점 두 개(.., format:dupdot)도 같은 자리에서 잡되
        URL·파일 경로·확장자·버전 표기(영숫자/슬래시/콜론에 붙은 점)는 건드리지 않는다. */
(function(){
'use strict';
if(window.csSerialProofreader) return;

const CAT_LABELS={spelling:'맞춤법', custom:'내 사전', name:'이름', format:'표기'};
const CATS=['all','spelling','custom','name','format'];
const SCOPE_LABELS={global:'전체 공통', project:'이 프로젝트만'};
/* v4.5.1: 블로그 전용 범위 키 — 실제 프로젝트 id(uid)와 절대 겹치지 않는 예약값 */
const BLOG_PID='__blog__';
function isBlogCtx(){ return state.ctx==='blog'; }
function scopeLabel(scope){ return isBlogCtx()?(scope==='global'?'전체 공통':'이 블로그만'):(SCOPE_LABELS[scope]||scope); }
function projectScopeLabel(){ return isBlogCtx()?'이 블로그만':'이 프로젝트만'; }
function projectNoun(){ return isBlogCtx()?'이 블로그':'이 프로젝트'; }

/* ------------------------------------------------------------------ *
 *  Tier 1 — 내장 기본 규칙 (전체 프로젝트 공통)
 *  명백히 틀린 형태만 넣는다(정상 낱말의 일부로 쓰이는 형태는 제외).
 *  예: 대게/대개 · 바램(색이 바램)/바람 · 꼼꼼히(바름) · 예기(豫期) · 갈려(갈리다) · 올려(올리다) 제외.
 * ------------------------------------------------------------------ */
const BUILTIN_PAIRS=[
  /* 1. 자주 틀리는 맞춤법 — v3.8.4 기본 79쌍 (기존 그대로) */
  ['몇일','며칠'],
  ['되요','돼요'],
  ['안되요','안 돼요'],
  ['않되요','안 돼요'],
  ['않돼요','안 돼요'],
  ['않되','안 되'],
  ['않돼','안 돼'],
  ['않했','안 했'],
  ['않하','안 하'],
  ['않해','안 해'],
  ['어떻해','어떡해'],
  ['어떡게','어떻게'],
  ['됬','됐'],
  ['돼다','되다'],
  ['설겆이','설거지'],
  ['희안하','희한하'],
  ['금새','금세'],
  ['웬지','왠지'],
  ['왠만','웬만'],
  ['왠일','웬일'],
  ['왠걸','웬걸'],
  ['엔간하','웬만하'],
  ['일일히','일일이'],
  ['일찌기','일찍이'],
  ['오랫만','오랜만'],
  ['오랬','오랫'],
  ['역활','역할'],
  ['곰곰히','곰곰이'],
  ['깨끗히','깨끗이'],
  ['틈틈히','틈틈이'],
  ['번번히','번번이'],
  ['통채로','통째로'],
  ['떡볶기','떡볶이'],
  ['뒤치닥거리','뒤치다꺼리'],
  ['어의없','어이없'],
  ['설레임','설렘'],
  ['담궈','담가'],
  ['담궜','담갔'],
  ['할께','할게'],
  ['갈께','갈게'],
  ['올께','올게'],
  ['볼께','볼게'],
  ['줄께','줄게'],
  ['먹을께','먹을게'],
  ['드릴께','드릴게'],
  ['보낼께','보낼게'],
  ['할꺼','할 거'],
  ['갈꺼','갈 거'],
  ['올꺼','올 거'],
  ['볼꺼','볼 거'],
  ['줄꺼','줄 거'],
  ['먹을꺼','먹을 거'],
  ['했드라','했더라'],
  ['하드라','하더라'],
  ['있드라','있더라'],
  ['없드라','없더라'],
  ['가드라','가더라'],
  ['오드라','오더라'],
  ['알맞는','알맞은'],
  ['뵈요','봬요'],
  ['할려','하려'],
  ['먹을려','먹으려'],
  ['볼려','보려'],
  ['올려고','오려고'],
  ['이예요','이에요'],
  ['아니예요','아니에요'],
  ['이였','이었'],
  ['같에','같이'],
  ['깨닫음','깨달음'],
  ['댓가','대가'],
  ['촛점','초점'],
  ['무릎쓰','무릅쓰'],
  ['베게','베개'],
  ['찌게','찌개'],
  ['하마트면','하마터면'],
  ['치루다','치르다'],
  ['왠종일','온종일'],
  ['안되서','안 돼서'],
  ['못되요','못돼요'],
  /* 2. 자주 틀리는 맞춤법 — 낱말 — v3.8.5 추가 69쌍 */
  ['궂이','굳이'],
  ['어짜피','어차피'],
  ['옜날','옛날'],
  ['더우기','더욱이'],
  ['내노라하','내로라하'],
  ['함부러','함부로'],
  ['꺼꾸로','거꾸로'],
  ['가믐','가뭄'],
  ['쌍동이','쌍둥이'],
  ['쌍거풀','쌍꺼풀'],
  ['오랜동안','오랫동안'],
  ['일찍감치','일찌감치'],
  ['왠수','웬수'],
  ['겉잡','걷잡'],
  ['꽃봉우리','꽃봉오리'],
  ['두째','둘째'],
  ['세째','셋째'],
  ['네째','넷째'],
  ['하루밤','하룻밤'],
  ['위사람','윗사람'],
  ['위옷','윗옷'],
  ['위도리','윗도리'],
  ['위마을','윗마을'],
  ['아래사람','아랫사람'],
  ['아래니','아랫니'],
  ['아래도리','아랫도리'],
  ['아래마을','아랫마을'],
  ['아래목','아랫목'],
  ['아래옷','아랫옷'],
  ['뒤맛','뒷맛'],
  ['뒤면','뒷면'],
  ['뒤모습','뒷모습'],
  ['뒤이야기','뒷이야기'],
  ['뒤자리','뒷자리'],
  ['뒤덜미','뒷덜미'],
  ['뒤머리','뒷머리'],
  ['뒤목','뒷목'],
  ['뒤짐','뒷짐'],
  ['뒤부분','뒷부분'],
  ['메꾸','메우'],
  ['메꿔','메워'],
  ['메꿨','메웠'],
  ['가르키','가리키'],
  ['가르켜','가리켜'],
  ['부딛','부딪'],
  ['비로서','비로소'],
  ['한갖','한갓'],
  ['넉두리','넋두리'],
  ['기여코','기어코'],
  ['마직막','마지막'],
  ['짜집기','짜깁기'],
  ['개구장이','개구쟁이'],
  ['눈쌀','눈살'],
  ['눈섭','눈썹'],
  ['관자노리','관자놀이'],
  ['엉뎅이','엉덩이'],
  ['혼자말','혼잣말'],
  ['기지게','기지개'],
  ['괜시리','괜스레'],
  ['잠꼬데','잠꼬대'],
  ['덤탱이','덤터기'],
  ['승락','승낙'],
  ['제데로','제대로'],
  ['그데로','그대로'],
  ['이데로','이대로'],
  ['반데로','반대로'],
  ['어쨋든','어쨌든'],
  ['그러께','그러게'],
  ['걸맞는','걸맞은'],
  /* 3. -이/-히 부사 — v3.8.5 추가 50쌍 */
  ['꼼꼼이','꼼꼼히'],
  ['샅샅히','샅샅이'],
  ['낱낱히','낱낱이'],
  ['집집히','집집이'],
  ['곳곳히','곳곳이'],
  ['나날히','나날이'],
  ['버젓히','버젓이'],
  ['번듯히','번듯이'],
  ['반듯히','반듯이'],
  ['오뚝히','오뚝이'],
  ['꿋꿋히','꿋꿋이'],
  ['꼿꼿히','꼿꼿이'],
  ['해죽히','해죽이'],
  ['똑같히','똑같이'],
  ['가까히','가까이'],
  ['높히','높이'],
  ['깊히','깊이'],
  ['가만이','가만히'],
  ['조용이','조용히'],
  ['나란이','나란히'],
  ['어렴풋히','어렴풋이'],
  ['당연이','당연히'],
  ['분명이','분명히'],
  ['확실이','확실히'],
  ['정확이','정확히'],
  ['명확이','명확히'],
  ['솔직이','솔직히'],
  ['충분이','충분히'],
  ['간단이','간단히'],
  ['단순이','단순히'],
  ['특별이','특별히'],
  ['과감이','과감히'],
  ['열렬이','열렬히'],
  ['간절이','간절히'],
  ['절실이','절실히'],
  ['처절이','처절히'],
  ['묵묵이','묵묵히'],
  ['은근이','은근히'],
  ['상당이','상당히'],
  ['대단이','대단히'],
  ['굉장이','굉장히'],
  ['훌륭이','훌륭히'],
  ['깔끔이','깔끔히'],
  ['말끔이','말끔히'],
  ['유쾌이','유쾌히'],
  ['가득이','가득히'],
  ['엄격이','엄격히'],
  ['원활이','원활히'],
  ['충실이','충실히'],
  ['멀쩡이','멀쩡히'],
  /* 4. 률/율 — v3.8.5 추가 64쌍 */
  ['비률','비율'],
  ['확율','확률'],
  ['능율','능률'],
  ['규률','규율'],
  ['법율','법률'],
  ['세률','세율'],
  ['이률','이율'],
  ['환률','환율'],
  ['백분률','백분율'],
  ['할인률','할인율'],
  ['생산률','생산율'],
  ['소비률','소비율'],
  ['방문률','방문율'],
  ['구매률','구매율'],
  ['판매률','판매율'],
  ['성장율','성장률'],
  ['증가률','증가율'],
  ['감소률','감소율'],
  ['출석율','출석률'],
  ['합격율','합격률'],
  ['승율','승률'],
  ['타률','타율'],
  ['패률','패율'],
  ['방어률','방어율'],
  ['구독율','구독률'],
  ['시청율','시청률'],
  ['조회률','조회율'],
  ['참여률','참여율'],
  ['점유률','점유율'],
  ['적중율','적중률'],
  ['명중율','명중률'],
  ['생존률','생존율'],
  ['사망율','사망률'],
  ['발병율','발병률'],
  ['사용율','사용률'],
  ['회전률','회전율'],
  ['이익율','이익률'],
  ['수익율','수익률'],
  ['경쟁율','경쟁률'],
  ['취업율','취업률'],
  ['실업율','실업률'],
  ['고용율','고용률'],
  ['상승율','상승률'],
  ['하락율','하락률'],
  ['저축율','저축률'],
  ['투자률','투자율'],
  ['이자률','이자율'],
  ['배당율','배당률'],
  ['성공율','성공률'],
  ['실패률','실패율'],
  ['정답율','정답률'],
  ['오답율','오답률'],
  ['진행율','진행률'],
  ['달성율','달성률'],
  ['변동율','변동률'],
  ['변화률','변화율'],
  ['활용율','활용률'],
  ['완료률','완료율'],
  ['도달율','도달률'],
  ['전달율','전달률'],
  ['배출율','배출률'],
  ['흡수률','흡수율'],
  ['참석율','참석률'],
  ['출근률','출근율'],
  /* 5. -게/-께 · ㄹ꺼 — v3.8.5 추가 30쌍 */
  ['될께','될게'],
  ['있을께','있을게'],
  ['없을께','없을게'],
  ['가질께','가질게'],
  ['만날께','만날게'],
  ['사갈께','사갈게'],
  ['사올께','사올게'],
  ['그럴께','그럴게'],
  ['이럴께','이럴게'],
  ['저럴께','저럴게'],
  ['마실께','마실게'],
  ['하실께','하실게'],
  ['가실께','가실게'],
  ['오실께','오실게'],
  ['보실께','보실게'],
  ['주실께','주실게'],
  ['드실께','드실게'],
  ['받을께','받을게'],
  ['놔둘께','놔둘게'],
  ['했을께','했을게'],
  ['될꺼','될 거'],
  ['있을꺼','있을 거'],
  ['없을꺼','없을 거'],
  ['했을꺼','했을 거'],
  ['그럴꺼','그럴 거'],
  ['이럴꺼','이럴 거'],
  ['저럴꺼','저럴 거'],
  ['갔을꺼','갔을 거'],
  ['왔을꺼','왔을 거'],
  ['봤을꺼','봤을 거'],
  /* 6. 됐/했 · -었/-였 · 어미 — v3.8.5 추가 37쌍 */
  ['됀','된'],
  ['돼고','되고'],
  ['되서','돼서'],
  ['돼어','되어'],
  ['돼었','되었'],
  ['되여','되어'],
  ['되였','되었'],
  ['읍니다','습니다'],
  ['슴니다','습니다'],
  ['슴다','습니다'],
  ['함니다','합니다'],
  ['림니다','립니다'],
  ['갔엇','갔었'],
  ['먹엇','먹었'],
  ['봤엇','봤었'],
  ['왔엇','왔었'],
  ['했엇','했었'],
  ['있엇','있었'],
  ['없엇','없었'],
  ['갔앗','갔았'],
  ['먹앗','먹았'],
  ['봤앗','봤았'],
  ['왔앗','왔았'],
  ['그랫','그랬'],
  ['이랫','이랬'],
  ['저랫','저랬'],
  ['어땟','어땠'],
  ['슬펏','슬펐'],
  ['기뻣','기뻤'],
  ['아팟','아팠'],
  ['바빳','바빴'],
  ['예뻣','예뻤'],
  ['었드라','었더라'],
  ['았드라','았더라'],
  ['갔드라','갔더라'],
  ['왔드라','왔더라'],
  ['봤드라','봤더라'],
  /* 7. 구어/웹소설 · 자모/받침 오타 — v3.8.5 추가 19쌍 */
  ['맛잇','맛있'],
  ['멋잇','멋있'],
  ['재미잇','재미있'],
  ['재밋','재밌'],
  ['갠찮','괜찮'],
  ['맞쳐','맞춰'],
  ['맞쳤','맞췄'],
  ['귀찮어','귀찮아'],
  ['놀랬','놀랐'],
  ['놀래요','놀라요'],
  ['놀래서','놀라서'],
  ['붙혀','붙여'],
  ['붙히','붙이'],
  ['설레이','설레'],
  ['설레인','설렌'],
  ['희안해','희한해'],
  ['희안했','희한했'],
  ['잇어','있어'],
  ['잇었','있었'],
  /* 8. 외래어/표준 표기 — v3.8.5 추가 25쌍 */
  ['알콜','알코올'],
  ['쥬스','주스'],
  ['케잌','케이크'],
  ['케익','케이크'],
  ['초코렛','초콜릿'],
  ['초콜렛','초콜릿'],
  ['도너츠','도넛'],
  ['바베큐','바비큐'],
  ['케찹','케첩'],
  ['오랜지','오렌지'],
  ['리모콘','리모컨'],
  ['메세지','메시지'],
  ['베터리','배터리'],
  ['밧데리','배터리'],
  ['컨텐츠','콘텐츠'],
  ['타블렛','태블릿'],
  ['클라이막스','클라이맥스'],
  ['액세사리','액세서리'],
  ['샌달','샌들'],
  ['까페','카페'],
  ['비스켓','비스킷'],
  ['메니저','매니저'],
  ['데뷰','데뷔'],
  ['스탭','스태프'],
  ['엘레베이터','엘리베이터'],
  /* 9. v4.5.0 대확장 추가 394쌍 — 자주 틀리는 맞춤법 · 어미 · -이/-히 · 률/율 · 외래어 · 웹소설 빈출 · 뒤/윗/아래 합성어 */
  /* 9-1. -ㄹ께 → -ㄹ게 (구어 어미) (46쌍) */
  ['읽을께','읽을게'], ['쓸께','쓸게'], ['걸을께','걸을게'], ['뛸께','뛸게'],
  ['살께','살게'], ['앉을께','앉을게'], ['일어날께','일어날게'], ['일할께','일할게'],
  ['씻을께','씻을게'], ['찾을께','찾을게'], ['물어볼께','물어볼게'], ['도와줄께','도와줄게'],
  ['기다릴께','기다릴게'], ['알려줄께','알려줄게'], ['데려갈께','데려갈게'], ['맡길께','맡길게'],
  ['돌려줄께','돌려줄게'], ['시작할께','시작할게'], ['확인할께','확인할게'], ['연락할께','연락할게'],
  ['생각할께','생각할게'], ['결정할께','결정할게'], ['준비할께','준비할게'], ['말할께','말할게'],
  ['물을께','물을게'], ['내릴께','내릴게'], ['올라갈께','올라갈게'], ['내려올께','내려올게'],
  ['들어갈께','들어갈게'], ['나갈께','나갈게'], ['들어올께','들어올게'], ['데리고갈께','데리고갈게'],
  ['챙길께','챙길게'], ['넣을께','넣을게'], ['뽑을께','뽑을게'], ['고를께','고를게'],
  ['지킬께','지킬게'], ['이길께','이길게'], ['부를께','부를게'], ['고칠께','고칠게'],
  ['바꿀께','바꿀게'], ['사용할께','사용할게'], ['질문할께','질문할게'], ['부탁할께','부탁할게'],
  ['설명할께','설명할게'], ['정리할께','정리할게'],
  /* 9-2. -ㄹ꺼 → -ㄹ 거 · 과거 -을께/-을꺼 (50쌍) */
  ['읽을꺼','읽을 거'], ['쓸꺼','쓸 거'], ['걸을꺼','걸을 거'], ['뛸꺼','뛸 거'],
  ['살꺼','살 거'], ['앉을꺼','앉을 거'], ['일할꺼','일할 거'], ['씻을꺼','씻을 거'],
  ['찾을꺼','찾을 거'], ['물어볼꺼','물어볼 거'], ['도와줄꺼','도와줄 거'], ['기다릴꺼','기다릴 거'],
  ['알려줄꺼','알려줄 거'], ['데려갈꺼','데려갈 거'], ['맡길꺼','맡길 거'], ['돌려줄꺼','돌려줄 거'],
  ['시작할꺼','시작할 거'], ['확인할꺼','확인할 거'], ['연락할꺼','연락할 거'], ['생각할꺼','생각할 거'],
  ['결정할꺼','결정할 거'], ['준비할꺼','준비할 거'], ['말할꺼','말할 거'], ['물을꺼','물을 거'],
  ['내릴꺼','내릴 거'], ['올라갈꺼','올라갈 거'], ['내려올꺼','내려올 거'], ['들어갈꺼','들어갈 거'],
  ['나갈꺼','나갈 거'], ['들어올꺼','들어올 거'], ['챙길꺼','챙길 거'], ['넣을꺼','넣을 거'],
  ['뽑을꺼','뽑을 거'], ['고를꺼','고를 거'], ['지킬꺼','지킬 거'], ['부를꺼','부를 거'],
  ['갔을께','갔을게'], ['왔을께','왔을게'], ['봤을께','봤을게'], ['먹었을께','먹었을게'],
  ['먹었을꺼','먹었을 거'], ['줬을께','줬을게'], ['샀을께','샀을게'], ['고칠꺼','고칠 거'],
  ['바꿀꺼','바꿀 거'], ['사용할꺼','사용할 거'], ['질문할꺼','질문할 거'], ['부탁할꺼','부탁할 거'],
  ['설명할꺼','설명할 거'], ['정리할꺼','정리할 거'],
  /* 9-3. -던지 → -든지 (무조건의 -든지) (5쌍) */
  ['누구던지','누구든지'], ['어디던지','어디든지'], ['언제던지','언제든지'], ['얼마던지','얼마든지'],
  ['무엇이던지','무엇이든지'],
  /* 9-4. -히 부사 오타 (-이로 씀) (56쌍) */
  ['완전이','완전히'], ['정중이','정중히'], ['성실이','성실히'], ['친절이','친절히'],
  ['냉정이','냉정히'], ['명백이','명백히'], ['간결이','간결히'], ['간곡이','간곡히'],
  ['상냥이','상냥히'], ['다정이','다정히'], ['원만이','원만히'], ['은밀이','은밀히'],
  ['다급이','다급히'], ['소홀이','소홀히'], ['철저이','철저히'], ['완벽이','완벽히'],
  ['치밀이','치밀히'], ['정밀이','정밀히'], ['세밀이','세밀히'], ['신속이','신속히'],
  ['엄중이','엄중히'], ['엄숙이','엄숙히'], ['담담이','담담히'], ['막연이','막연히'],
  ['분연이','분연히'], ['아련이','아련히'], ['선명이','선명히'], ['잔잔이','잔잔히'],
  ['고요이','고요히'], ['쓸쓸이','쓸쓸히'], ['허전이','허전히'], ['온전이','온전히'],
  ['넉넉이','넉넉히'], ['후련이','후련히'], ['고스란이','고스란히'], ['견고이','견고히'],
  ['경건이','경건히'], ['공고이','공고히'], ['공평이','공평히'], ['극진이','극진히'],
  ['긴밀이','긴밀히'], ['냉철이','냉철히'], ['단호이','단호히'], ['당당이','당당히'],
  ['대담이','대담히'], ['독실이','독실히'], ['분주이','분주히'], ['빈번이','빈번히'],
  ['상쾌이','상쾌히'], ['생생이','생생히'], ['신중이','신중히'], ['엄정이','엄정히'],
  ['역력이','역력히'], ['확고이','확고히'], ['단단이','단단히'], ['튼튼이','튼튼히'],
  /* 9-5. -이 부사 오타 (-히로 씀) (11쌍) */
  ['뚜렷히','뚜렷이'], ['느긋히','느긋이'], ['생긋히','생긋이'], ['방긋히','방긋이'],
  ['누누히','누누이'], ['깊숙히','깊숙이'], ['하나같히','하나같이'], ['겹겹히','겹겹이'],
  ['켜켜히','켜켜이'], ['층층히','층층이'], ['줄줄히','줄줄이'],
  /* 9-6. -없이 → -없히 오타 (20쌍) */
  ['한없히','한없이'], ['더없히','더없이'], ['틀림없히','틀림없이'], ['어김없히','어김없이'],
  ['변함없히','변함없이'], ['다름없히','다름없이'], ['거침없히','거침없이'], ['아낌없히','아낌없이'],
  ['말없히','말없이'], ['소리없히','소리없이'], ['끊임없히','끊임없이'], ['쉼없히','쉼없이'],
  ['거리낌없히','거리낌없이'], ['대책없히','대책없이'], ['미련없히','미련없이'], ['서슴없히','서슴없이'],
  ['스스럼없히','스스럼없이'], ['느닷없히','느닷없이'], ['덧없히','덧없이'], ['부끄럼없히','부끄럼없이'],
  /* 9-7. 률/율 표준 표기 (66쌍) */
  ['발전률','발전율'], ['견인률','견인율'], ['반환률','반환율'], ['전환률','전환율'],
  ['평가률','평가율'], ['통과률','통과율'], ['동의률','동의율'], ['제공율','제공률'],
  ['보유률','보유율'], ['유지률','유지율'], ['증식율','증식률'], ['감염율','감염률'],
  ['치유률','치유율'], ['재발율','재발률'], ['보급율','보급률'], ['보상율','보상률'],
  ['인상율','인상률'], ['상환률','상환율'], ['회수률','회수율'], ['매출율','매출률'],
  ['원가률','원가율'], ['마진률','마진율'], ['학습율','학습률'], ['정착율','정착률'],
  ['침투률','침투율'], ['응답율','응답률'], ['열람율','열람률'], ['개방율','개방률'],
  ['폐기률','폐기율'], ['재생율','재생률'], ['순환률','순환율'], ['증발율','증발률'],
  ['용해률','용해율'], ['공급율','공급률'], ['수요률','수요율'], ['거래률','거래율'],
  ['반품율','반품률'], ['교환률','교환율'], ['환전률','환전율'], ['예약율','예약률'],
  ['취소률','취소율'], ['재고률','재고율'], ['매칭율','매칭률'], ['접속율','접속률'],
  ['이탈율','이탈률'], ['공유률','공유율'], ['검색율','검색률'], ['노출율','노출률'],
  ['유입율','유입률'], ['유출율','유출률'], ['반송율','반송률'], ['완주률','완주율'],
  ['이수률','이수율'], ['졸업율','졸업률'], ['진학율','진학률'], ['창업율','창업률'],
  ['폐업율','폐업률'], ['개업율','개업률'], ['이직율','이직률'], ['은퇴률','은퇴율'],
  ['퇴사률','퇴사율'], ['입사률','입사율'], ['지원률','지원율'], ['불합격율','불합격률'],
  ['결석율','결석률'], ['수료률','수료율'],
  /* 9-8. 외래어/표준 표기 (42쌍) */
  ['레포트','리포트'], ['팜플렛','팸플릿'], ['비지니스','비즈니스'], ['케릭터','캐릭터'],
  ['캡춰','캡처'], ['커텐','커튼'], ['에어콘','에어컨'], ['프리젠테이션','프레젠테이션'],
  ['쥬니어','주니어'], ['브라우스','블라우스'], ['엘범','앨범'], ['와이샤쓰','와이셔츠'],
  ['프로그람','프로그램'], ['테블','테이블'], ['데이타','데이터'], ['라이타','라이터'],
  ['수퍼','슈퍼'], ['쉐프','셰프'], ['쉐이크','셰이크'], ['쥬얼리','주얼리'],
  ['삐에로','피에로'], ['후라이팬','프라이팬'], ['소세지','소시지'], ['메니큐어','매니큐어'],
  ['카달로그','카탈로그'], ['발란스','밸런스'], ['페스티발','페스티벌'], ['브로셔','브로슈어'],
  ['리플렛','리플릿'], ['카페트','카펫'], ['메트리스','매트리스'], ['샹페인','샴페인'],
  ['마아가린','마가린'], ['브로컬리','브로콜리'], ['마요네스','마요네즈'], ['머스타드','머스터드'],
  ['앙케트','앙케이트'], ['치솔','칫솔'], ['캅셀','캡슐'], ['알미늄','알루미늄'],
  ['스텐레스','스테인리스'], ['임프란트','임플란트'],
  /* 9-9. 구어·웹소설·생활 빈출 오타 (25쌍) */
  ['해깔리','헷갈리'], ['해깔렸','헷갈렸'], ['헛갈리','헷갈리'], ['갯수','개수'],
  ['통털어','통틀어'], ['해아리','헤아리'], ['숫가락','숟가락'], ['젖가락','젓가락'],
  ['뒷꿈치','뒤꿈치'], ['해엄','헤엄'], ['으례','으레'], ['언듯','언뜻'],
  ['몰랬','몰랐'], ['햇다','했다'], ['막무가네','막무가내'], ['깡총깡총','깡충깡충'],
  ['각두기','깍두기'], ['어떻케','어떻게'], ['어떡케','어떻게'], ['제작년','재작년'],
  ['뒤쳐지','뒤처지'], ['눈꼽','눈곱'], ['귀불','귓불'], ['이마살','이맛살'],
  ['그재서야','그제서야'],
  /* 9-10. 뒷-/윗-/아랫- 받침 표기 (42쌍) */
  ['뒤줄','뒷줄'], ['뒤산','뒷산'], ['뒤문','뒷문'], ['뒤담','뒷담'],
  ['뒤골목','뒷골목'], ['뒤동산','뒷동산'], ['뒤정리','뒷정리'], 
  ['뒤전','뒷전'], ['뒤사람','뒷사람'], ['뒤발','뒷발'], ['뒤걸음','뒷걸음'],
  ['뒤다리','뒷다리'], ['뒤주머니','뒷주머니'], ['뒤마당','뒷마당'], ['뒤마을','뒷마을'],
  ['뒤조사','뒷조사'], ['뒤거래','뒷거래'], ['뒤소문','뒷소문'], ['뒤바라지','뒷바라지'],
  ['뒤수습','뒷수습'], ['뒤처리','뒷처리'], ['뒤북','뒷북'], ['뒤심','뒷심'],
  ['위글','윗글'], ['위입술','윗입술'], ['위목','윗목'], ['위동네','윗동네'],
  ['아래글','아랫글'], ['아래방','아랫방'], ['아래입술','아랫입술'], ['아래집','아랫집'],
  ['위집','윗집'], ['아래동네','아랫동네'], ['아래배','아랫배'], ['위부분','윗부분'],
  ['아래부분','아랫부분'], ['뒤간','뒷간'], ['뒤날','뒷날'], ['뒤일','뒷일'],
  ['뒤바퀴','뒷바퀴'], ['뒤길','뒷길'],
  /* 9-11. -되어/-되었 · -않- 어미 (11쌍) */
  ['되있','되어 있'], ['돼있','되어 있'], ['돼셨','되셨'], ['돼겠','되겠'],
  ['않면','않으면'], ['않가','안 가'], ['않갔','안 갔'], ['않왔','안 왔'],
  ['씁슬하','씁쓸하'], ['구렁팅이','구렁텅이'], ['눈거풀','눈꺼풀'],
  /* 9-12. 기타 표준어 표기 (20쌍) */
  ['초불','촛불'], ['해빛','햇빛'], ['턱없히','턱없이'], ['나무가지','나뭇가지'],
  ['나무잎','나뭇잎'], ['나무결','나뭇결'], ['고기집','고깃집'], ['고기국','고깃국'],
  ['고기값','고깃값'], ['담배값','담뱃값'], ['담배불','담뱃불'], ['담배대','담뱃대'],
  ['담배재','담뱃재'], ['담배갑','담뱃갑'], ['코구멍','콧구멍'], ['코날','콧날'],
  ['코소리','콧소리'], ['코방울','콧방울'], ['코수염','콧수염'], ['속눈섭','속눈썹'],
  /* 10. v4.5.2 추가 확장 252쌍 — 낱말 맞춤법 · -되/-돼 · -ㄹ게/-ㄹ께 · -ㄹ 거/-ㄹ꺼 · -(으)려 · -이/-히 · 률/율 · 외래어 · 사이시옷 · 동사 활용 */
  /* 10-1. 맞춤법·표준어 낱말 (21쌍) */
  ['억지러','억지로'], ['부억','부엌'], ['고추가루','고춧가루'], ['머리결','머릿결'], ['문뜩','문득'], ['훨신','훨씬'], ['슬머시','슬며시'], ['살머시','살며시'], ['오지랍','오지랖'], ['옳바르','올바르'],
  ['배풀','베풀'], ['처다보','쳐다보'], ['재체기','재채기'], ['미끌어지','미끄러지'], ['널부러지','널브러지'], ['어줍잖','어줍짢'], ['마땅이','마땅히'], ['길레','길래'], ['이였다','이었다'],
  ['서슴치','서슴지'], ['무우','무'],
  /* 10-2. -되/-돼 · -ㄹ 거예요 (13쌍) */
  ['되야','돼야'], ['돼는','되는'], ['돼면','되면'], ['돼었다','되었다'], ['안돼요','안 돼요'], ['안돼','안 돼'], ['안되서요','안 돼서요'], ['할꺼에요','할 거예요'], ['할꺼예요','할 거예요'],
  ['갈꺼에요','갈 거예요'], ['볼꺼에요','볼 거예요'], ['먹을꺼에요','먹을 거예요'], ['있을꺼에요','있을 거예요'],
  /* 10-3. -ㄹ게 → -ㄹ께 (추가 어간) (26쌍) */
  ['입을께','입을게'], ['신을께','신을게'], ['벗을께','벗을게'], ['덮을께','덮을게'], ['접을께','접을게'], ['심을께','심을게'], ['잠글께','잠글게'], ['만들께','만들게'], ['가꿀께','가꿀게'],
  ['모실께','모실게'], ['들를께','들를게'], ['이룰께','이룰게'], ['지울께','지울게'], ['키울께','키울게'], ['채울께','채울게'], ['비울께','비울게'], ['바칠께','바칠게'], ['갚을께','갚을게'],
  ['맡을께','맡을게'], ['씹을께','씹을게'], ['나눌께','나눌게'], ['세울께','세울게'], ['일어설께','일어설게'], ['만질께','만질게'], ['살릴께','살릴게'], ['깨울께','깨울게'],
  /* 10-4. -ㄹ 거 → -ㄹ꺼 (추가 어간) (22쌍) */
  ['입을꺼','입을 거'], ['신을꺼','신을 거'], ['덮을꺼','덮을 거'], ['접을꺼','접을 거'], ['심을꺼','심을 거'], ['만들꺼','만들 거'], ['잠글꺼','잠글 거'], ['가꿀꺼','가꿀 거'], ['모실꺼','모실 거'],
  ['지울꺼','지울 거'], ['키울꺼','키울 거'], ['채울꺼','채울 거'], ['바칠꺼','바칠 거'], ['갚을꺼','갚을 거'], ['맡을꺼','맡을 거'], ['나눌꺼','나눌 거'], ['세울꺼','세울 거'], ['이룰꺼','이룰 거'],
  ['들를꺼','들를 거'], ['씹을꺼','씹을 거'], ['일어설꺼','일어설 거'], ['만질꺼','만질 거'],
  /* 10-5. -(으)려 → -을려/-ㄹ려 (52쌍) */
  ['만날려','만나려'], ['갈려고','가려고'], ['읽을려','읽으려'], ['잡을려','잡으려'], ['씻을려','씻으려'], ['찾을려','찾으려'], ['입을려','입으려'], ['신을려','신으려'], ['벗을려','벗으려'], ['줄려','주려'],
  ['돌릴려','돌리려'], ['보낼려','보내려'], ['받을려','받으려'], ['챙길려','챙기려'], ['맡길려','맡기려'], ['지킬려','지키려'], ['이길려','이기려'], ['바꿀려','바꾸려'], ['고칠려','고치려'],
  ['부를려','부르려'], ['물을려','물으려'], ['심을려','심으려'], ['접을려','접으려'], ['덮을려','덮으려'], ['웃을려','웃으려'], ['맞힐려','맞히려'], ['맞출려','맞추려'], ['씹을려','씹으려'],
  ['잊을려','잊으려'], ['지울려','지우려'], ['나눌려','나누려'], ['세울려','세우려'], ['키울려','키우려'], ['채울려','채우려'], ['비울려','비우려'], ['이룰려','이루려'], ['모실려','모시려'],
  ['가꿀려','가꾸려'], ['잠글려','잠그려'], ['들를려','들르려'], ['살릴려','살리려'], ['만질려','만지려'], ['깨울려','깨우려'], ['태울려','태우려'], ['피울려','피우려'], ['꺼낼려','꺼내려'],
  ['해낼려','해내려'], ['앉을려','앉으려'], ['내릴려','내리려'], ['올라갈려','올라가려'], ['들어갈려','들어가려'], ['나갈려','나가려'],
  /* 10-6. -히 부사 (-이로 씀) (25쌍) */
  ['꾸준이','꾸준히'], ['거뜬이','거뜬히'], ['아득이','아득히'], ['태연이','태연히'], ['담대이','담대히'], ['대범이','대범히'], ['절박이','절박히'], ['교묘이','교묘히'], ['기묘이','기묘히'],
  ['정연이','정연히'], ['결연이','결연히'], ['냉혹이','냉혹히'], ['가혹이','가혹히'], ['준엄이','준엄히'], ['엄연이','엄연히'], ['팽팽이','팽팽히'], ['빳빳이','빳빳히'], ['뻣뻣이','뻣뻣히'],
  ['굳건이','굳건히'], ['건실이','건실히'], ['격렬이','격렬히'], ['맹렬이','맹렬히'], ['찬란이','찬란히'], ['측은이','측은히'], ['처참이','처참히'],
  /* 10-7. -이 부사 (-히로 씀) (8쌍) */
  ['너그러히','너그러이'], ['의젓히','의젓이'], ['떳떳히','떳떳이'], ['오롯히','오롯이'], ['철철히','철철이'], ['헛되히','헛되이'], ['쓸데없히','쓸데없이'], ['빠짐없히','빠짐없이'],
  /* 10-8. 률/율 표준 표기 (40쌍) */
  ['지지률','지지율'], ['투표률','투표율'], ['관람율','관람률'], ['가동율','가동률'], ['공실율','공실률'], ['납부률','납부율'], ['환급율','환급률'], ['연체률','연체율'], ['등락율','등락률'],
  ['참가률','참가율'], ['입학율','입학률'], ['퇴직율','퇴직률'], ['출생율','출생률'], ['결혼률','결혼율'], ['이혼률','이혼율'], ['출산률','출산율'], ['접종율','접종률'], ['완치률','완치율'],
  ['치명율','치명률'], ['양성율','양성률'], ['손실율','손실률'], ['소득율','소득률'], ['이득율','이득률'], ['영업율','영업률'], ['증감율','증감률'], ['회복율','회복률'], ['예매률','예매율'],
  ['탈락율','탈락률'], ['당첨율','당첨률'], ['득점율','득점률'], ['출루률','출루율'], ['장타률','장타율'], ['청취률','청취율'], ['가입율','가입률'], ['해지률','해지율'], ['등록율','등록률'],
  ['소화률','소화율'], ['수거률','수거율'], ['반납율','반납률'], ['공격율','공격률'],
  /* 10-9. 외래어/표준 표기 (13쌍) */
  ['스케쥴','스케줄'], ['메뉴얼','매뉴얼'], ['알러지','알레르기'], ['레파토리','레퍼토리'], ['엔콜','앵콜'], ['플렛폼','플랫폼'], ['빠자마','파자마'], ['디져트','디저트'], ['오도바이','오토바이'],
  ['아답터','어댑터'], ['아답타','어댑터'], ['어플리케이션','애플리케이션'], ['포토샾','포토샵'],
  /* 10-10. 사이시옷 합성어 (10쌍) */
  ['전세집','전셋집'], ['월세집','월셋집'], ['하교길','하굣길'], ['등교길','등굣길'], ['고개길','고갯길'], ['배머리','뱃머리'], ['위니','윗니'], ['차잔','찻잔'], ['장마비','장맛비'], ['고기배','고깃배'],
  /* 10-11. 동사 활용·받아쓰기 (22쌍) */
  ['받아드리','받아들이'], ['받아드렸','받아들였'], ['받아드려','받아들여'], ['잠구다','잠그다'], ['잠궈','잠가'], ['잠궜','잠갔'], ['갖히다','갖추다'], ['갖혔','갖췄'], ['갖혀','갖춰'], ['닫쳐','닫혀'],
  ['닫쳤','닫혔'], ['건들이다','건드리다'], ['건들였','건드렸'], ['건들여','건드려'], ['할려고','하려고'], ['설레여','설레'], ['설레였','설렜'], ['뭐던지','뭐든지'], ['어쨋','어쨌'], ['어쨋거나','어쨌거나'],
  ['했어여','했어요'], ['오랫만에','오랜만에'],
];
const BUILTIN=[];
(function(){
  const seen=new Set();
  for(const p of BUILTIN_PAIRS){
    if(!p||!p[0]||!p[1]||p[0]===p[1]||seen.has(p[0])) continue;
    seen.add(p[0]);
    BUILTIN.push({word:p[0], right:p[1], reason:'바른 표기는 ‘'+p[1]+'’이에요'});
  }
})();

/* ------------------------------------------------------------------ *
 *  Tier 3 — 이름 후보 감지 도우미
 * ------------------------------------------------------------------ */
const STOP2=new Set(('가량 가령 가운 각각 간간 감히 개개 거의 결코 겨우 고루 과연 그냥 근처 기껏 까닭 꼬박 나름 너무 노상 늘상 다만 대개 더욱 도리 따로 때론 마냥 마치 막상 만약 매양 무려 문득 물론 미처 벌써 별로 비록 빨리 서로 설령 설마 세상 소리 순간 아예 아주 아직 안팎 어느 어떤 어찌 얼른 여러 여전 오직 오늘 외려 요즘 우선 이내 이따 이제 일찍 일부 자꾸 잠깐 저녁 조금 조차 주로 즐겨 지금 지난 진작 차마 참말 천천 차츰 커녕 토막 하마 한때 한참 함께 해서 향해 허나 혹여 훨씬 흔히 현재 과거 미래 기억 마음 목소리 사람 친구 눈물 미소 시간 공간 세계 이름 존재 숨결 시선 손길 대답 질문 생각 느낌 표정 얼굴 눈빛 어둠 이제 그때 이번 저번 다음 먼저 나중 드디어 결국 마침 벌컥 소리 소문 가장 매우 조금 잠시 잠깐 우연 필연 당연 분명 과연 설마 혹시 어쩌면').split(' '));
const PARTICLE_RE=/^(은|는|이|가|을|를|의|에|도|과|와|랑|야|아|만|로|으로|께|부터|까지|처럼|보다|이나|나|라|다|요|네|님|들|이랑|에게|한테|에서|에도|로는|만큼|조차|마저|밖에|대로|뿐|쯤|과는|와는|이는|가는|에서는|에게는|한테는)/;

function isHangulSyllable(ch){ return !!ch && ch>='가' && ch<='힣'; }
function isPureHangul(s){ if(!s) return false; for(let i=0;i<s.length;i++) if(!isHangulSyllable(s[i])) return false; return true; }
function decomposeHangul(ch){
  const code=ch.charCodeAt(0)-0xAC00;
  if(code<0||code>11171) return null;
  return [Math.floor(code/588), Math.floor((code%588)/28), code%28];
}
function jamoDist(a,b){
  if(a===b) return 0;
  const x=decomposeHangul(a), y=decomposeHangul(b);
  if(!x||!y) return 99;
  let d=0;
  if(x[0]!==y[0]) d+=1;
  if(x[1]!==y[1]) d+=2;
  if(x[2]!==y[2]) d+=1;
  return d;
}
function cleanNameToken(raw){
  return String(raw==null?'':raw).replace(/[\s"'“”‘’()\[\]{}<>,.·・:;!?~`\-_\/\\]/g,'').trim();
}
function knownNames(pid){
  const out=[]; const seen=new Set();
  function push(raw, kind, ref, isAlias){
    const name=cleanNameToken(raw);
    if(name.length<2||name.length>10) return;
    if(!isPureHangul(name)) return;
    if(seen.has(name)) return;
    seen.add(name);
    out.push({name:name, kind:kind, ref:ref||name, isAlias:!!isAlias});
  }
  for(const c of (db.characters||[])){
    if(!c||c.project!==pid) continue;
    const cname=String(c.name||'').trim();
    if(cname) push(cname,'character',cname,false);
    const alias=String(c.alias||'').split(/[,\/·|]+/).map(s=>String(s||'').trim()).filter(Boolean);
    for(const a of alias) if(a!==cname) push(a,'character',cname,true);
  }
  for(const s of (db.settings||[])){
    if(!s||s.project!==pid) continue;
    if(String(s.lockedByPin||'')==='1') continue;
    if(s.title) push(s.title,'setting',String(s.title||'').trim(),false);
  }
  return out;
}

/* ------------------------------------------------------------------ *
 *  데이터 정규화 (하위 호환)
 * ------------------------------------------------------------------ */
function normalizeProofreaderStorage(d){
  if(!d||typeof d!=='object') return d;
  if(!Array.isArray(d.proofreaderRules)) d.proofreaderRules=[];
  if(!Array.isArray(d.proofreaderIgnore)) d.proofreaderIgnore=[];
  d.proofreaderRules=d.proofreaderRules.filter(r=>r&&typeof r==='object').map(r=>{
    const scope=r.scope==='project'?'project':'global';
    return {
      id:String(r.id||uid()),
      wrong:String(r.wrong==null?'':r.wrong).trim(),
      right:String(r.right==null?'':r.right).trim(),
      note:String(r.note==null?'':r.note).trim(),
      scope:scope,
      project:scope==='project'?String(r.project||''):'',
      created:Number(r.created)||Date.now(),
      updated:Number(r.updated)||Number(r.created)||Date.now()
    };
  }).filter(r=>r.wrong&&r.right&&r.wrong!==r.right);
  d.proofreaderIgnore=d.proofreaderIgnore.filter(x=>x&&typeof x==='object').map(x=>({
    id:String(x.id||uid()),
    word:String(x.word==null?'':x.word),
    ruleKey:String(x.ruleKey==null?'':x.ruleKey),
    cat:CAT_LABELS[x.cat]?x.cat:'spelling',
    project:String(x.project||''),
    created:Number(x.created)||Date.now()
  })).filter(x=>x.word&&x.project);
  return d;
}
(function patchStorage(){
  try{
    const baseEmpty=window.emptyDB;
    if(typeof baseEmpty==='function'&&!baseEmpty.__proofPatched){
      window.emptyDB=function(){ const d=baseEmpty.apply(this,arguments); if(d&&typeof d==='object'){ d.proofreaderRules=[]; d.proofreaderIgnore=[]; } return d; };
      window.emptyDB.__proofPatched=true;
    }
    const baseNormalize=window.normalize;
    if(typeof baseNormalize==='function'&&!baseNormalize.__proofPatched){
      window.normalize=function(d){ const out=baseNormalize.apply(this,arguments); return normalizeProofreaderStorage(out); };
      window.normalize.__proofPatched=true;
    }
  }catch(_){ }
  normalizeProofreaderStorage(db);
})();

/* ------------------------------------------------------------------ *
 *  점검 엔진
 * ------------------------------------------------------------------ */
function activeRules(pid){
  const list=[];
  const all=Array.isArray(db.proofreaderRules)?db.proofreaderRules:[];
  for(const r of all){
    if(!r||!r.wrong||!r.right||r.wrong===r.right) continue;
    if(r.scope==='project'&&r.project!==pid) continue;
    if(r.scope!=='project'&&r.scope!=='global') continue;
    list.push({
      prio:r.scope==='project'?3:2,
      ruleKey:'custom:'+r.id,
      word:r.wrong, right:r.right,
      cat:'custom', sub:r.scope==='project'?'project':'global',
      reason:(r.scope==='project'?'내 사전(이 프로젝트) 규칙':'내 사전(전체 공통) 규칙')+(r.note?' · '+r.note:'')
    });
  }
  for(const b of BUILTIN) list.push({prio:1, ruleKey:'builtin:'+b.word, word:b.word, right:b.right, cat:'spelling', sub:'builtin', reason:b.reason});
  return list;
}
function contentFromContainer(container){
  const segments=[]; let full='';
  (function walk(n){
    for(const c of n.childNodes){
      if(c.nodeType===3){
        const text=c.nodeValue==null?'':String(c.nodeValue);
        segments.push({node:c, text:text, gStart:full.length});
        full+=text;
        if(segments.length && text!==undefined) full+='\n';
      } else if(c.nodeType===1){
        walk(c);
      }
    }
  })(container);
  // 마지막 텍스트 뒤 구분 줄바꿈 제거
  if(full.endsWith('\n')) full=full.slice(0,-1);
  // gStart 재계산(조인 규칙과 정확히 맞추기)
  let off=0;
  for(let i=0;i<segments.length;i++){ segments[i].gStart=off; off+=segments[i].text.length+1; }
  return {container:container, segments:segments, fullText:full};
}
function countChar(s,ch){ let n=0; for(let i=0;i<s.length;i++) if(s[i]===ch) n++; return n; }
function analyzeContent(content, pid){
  const segments=content.segments, full=content.fullText;
  const pending=[];
  const accepted=[]; // {si,s,e} 겹침 판정용
  function overlaps(si,s,e){ return accepted.some(x=>x.si===si && s < x.e && e > x.s); }
  function addPos(f, si, s, e){
    if(si<0||s>=e) return false;
    if(overlaps(si,s,e)) return false;
    accepted.push({si:si,s:s,e:e});
    f.seg=si; f.sStart=s; f.sEnd=e; f.gStart=segments[si].gStart+s; f.gEnd=segments[si].gStart+e;
    pending.push(f);
    return true;
  }

  /* Tier 1 + Tier 2: 낱말 규칙(프로젝트 사전 > 공통 사전 > 내장) */
  const rules=activeRules(pid);
  const cands=[];
  for(let si=0; si<segments.length; si++){
    const T=segments[si].text; if(!T) continue;
    for(const r of rules){
      const w=r.word; if(!w) continue;
      let from=0;
      while(from<=T.length-w.length){
        const idx=T.indexOf(w, from);
        if(idx<0) break;
        cands.push({si:si, s:idx, e:idx+w.length, len:w.length, prio:r.prio, rule:r});
        from=idx+Math.max(1,w.length);
      }
    }
  }
  cands.sort((a,b)=> (b.prio-a.prio) || (b.len-a.len) || (a.si-b.si) || (a.s-b.s));
  for(const c of cands){
    if(overlaps(c.si,c.s,c.e)) continue;
    addPos({cat:c.rule.cat, ruleKey:c.rule.ruleKey, word:c.rule.word, suggestion:c.rule.right, reason:c.rule.reason, sub:c.rule.sub, canApply:true, batchSafe:true}, c.si, c.s, c.e);
  }

  /* 표기: 같은 텍스트 노드 안의 연속 공백·중복 문장부호 · 전체 말줄임표 혼용
     v4.5.2: 점이 4개 이상 이어진 것(....)도 말줄임표 오타로 잡는다(format:overdot).
     URL·파일 경로·확장자·버전 표기처럼 영숫자/슬래시/콜론에 붙은 점은 건드리지 않는다. */
  const ellipsisRuns=[];
  const isPunctDotRun=function(T, i, j){
    const before=i>0?T.charAt(i-1):'', after=j<T.length?T.charAt(j):'';
    if(/[A-Za-z0-9]/.test(before) || /[A-Za-z0-9]/.test(after)) return false; // 파일명·버전·영문 약어
    if(before==='/'||before==='\\'||before===':'||before==='_'||before==='-'||before==='?'||before==='&'||before==='='||before==='@'||before==='#') return false; // URL·경로·쿼리
    if(after==='/'||after==='\\'||after===':'||after==='_'||after==='-'||after==='?'||after==='&'||after==='='||after==='#'||after==='%') return false;
    return true;
  };
  for(let si=0; si<segments.length; si++){
    const T=segments[si].text; if(!T) continue;
    let m;
    const reSpace=/[ \u00a0]{2,}/g;
    while((m=reSpace.exec(T))){
      const at=m.index;
      if(at===0) continue;                       // 줄/노드 첫머리 들여쓰기는 의도로 본다
      if(T.charAt(at-1)==='\n') continue;
      addPos({cat:'format', ruleKey:'format:multispace', word:m[0], suggestion:' ', reason:'공백이 연속으로 들어 있어요 — 한 칸으로 정리', canApply:true, batchSafe:true}, si, at, at+m[0].length);
    }
    const reComma=/,{2,}/g;
    while((m=reComma.exec(T))){
      addPos({cat:'format', ruleKey:'format:dupcomma', word:m[0], suggestion:',', reason:'쉼표가 두 번 이어졌어요', canApply:true, batchSafe:true}, si, m.index, m.index+m[0].length);
    }
    for(let i=0;i<T.length;i++){
      if(T[i]!=='.') continue;
      let j=i; while(j<T.length && T[j]==='.') j++;
      const run=j-i;
      if(isPunctDotRun(T,i,j)){
        if(run===2) addPos({cat:'format', ruleKey:'format:dupdot', word:'..', suggestion:'.', reason:'마침표가 두 번 이어졌어요 — 말줄임표(…)라면 점 세 개로 써요', canApply:true, batchSafe:true}, si, i, j);
        else if(run>=3) ellipsisRuns.push({si:si, s:i, e:j, len:run});
      }
      i=j-1;
    }
  }
  const hasUnicodeEllipsis=full.indexOf('…')>=0;
  const hasThreeDotRun=ellipsisRuns.some(x=>x.len===3);
  /* 문서가 … 를 이미 쓰거나 다른 말줄임표가 없으면 …, ... 만 쓰는 문서면 ... 로 맞춘다 */
  const longDotSuggestion=(hasUnicodeEllipsis||!hasThreeDotRun)?'…':'...';
  for(const run of ellipsisRuns){
    if(run.len===3){
      if(hasUnicodeEllipsis) addPos({cat:'format', ruleKey:'format:ellipsis', word:'...', suggestion:'…', reason:'말줄임표가 ...와 …로 섞여 있어요 — …로 통일', canApply:true, batchSafe:true}, run.si, run.s, run.e);
    } else if(run.len>=4){
      addPos({cat:'format', ruleKey:'format:overdot', word:'.'.repeat(run.len), suggestion:longDotSuggestion, reason:'마침표가 '+run.len+'개 이어졌어요 — 말줄임표는 '+(longDotSuggestion==='…'?'…(점 세 개)':'점 세 개(...)')+'로 써요', canApply:true, batchSafe:true}, run.si, run.s, run.e);
    }
  }
  /* 표기: 따옴표 짝(위치 없는 항목 — 직접 확인, 자동 적용 불가) */
  const quotePairs=[['“','”','큰따옴표'],['‘','’','작은따옴표']];
  for(const q of quotePairs){
    const open=countChar(full,q[0]), close=countChar(full,q[1]);
    if(open!==close){
      pending.push({cat:'format', ruleKey:'format:quotes', word:q[0], suggestion:'', reason:q[2]+'의 여는/닫는 개수가 맞지 않아요 (여는 '+open+' · 닫는 '+close+') — 직접 확인해 주세요', seg:-1, sStart:-1, sEnd:-1, gStart:Number.MAX_SAFE_INTEGER, gEnd:Number.MAX_SAFE_INTEGER, canApply:false, batchSafe:false});
    }
  }

  /* Tier 3: 프로젝트 캐릭터·설정 이름과 한 글자 다른 후보 */
  const known=knownNames(pid);
  if(known.length){
    const knownSet=new Set(known.map(k=>k.name));
    for(let si=0; si<segments.length; si++){
      const T=segments[si].text; if(!T) continue;
      for(const kn of known){
        const L=kn.name.length;
        if(L<2||T.length<L) continue;
        for(let i=0;i+L<=T.length;i++){
          const w=T.slice(i,i+L);
          if(w===kn.name) continue;
          if(!isPureHangul(w)) continue;
          if(knownSet.has(w)) continue;
          if(i>0 && isHangulSyllable(T.charAt(i-1))) continue;
          const rest=T.slice(i+L);
          if(rest && isHangulSyllable(rest.charAt(0)) && !PARTICLE_RE.test(rest)) continue;
          if(L===2 && STOP2.has(w)) continue;
          let diff=0, jd=0, ok=true;
          for(let k=0;k<L;k++){
            if(w[k]!==kn.name[k]){ diff++; jd+=jamoDist(w[k],kn.name[k]); }
            if(jd>3){ ok=false; break; }
          }
          if(!ok||diff!==1) continue;
          if(L===2 && jd>2) continue;
          if(L>=3 && jd>3) continue;
          if(overlaps(si,i,i+L)) continue;
          const reason=kn.kind==='character'
            ? (kn.isAlias?('캐릭터 ‘'+kn.ref+'’의 별칭 ‘'+kn.name+'’과(와) 한 글자가 달라요'):('캐릭터 이름 ‘'+kn.name+'’과(와) 한 글자가 달라요'))
            : ('설정 이름 ‘'+kn.name+'’과(와) 한 글자가 달라요');
          addPos({cat:'name', ruleKey:'name:'+kn.name, word:w, suggestion:kn.name, reason:reason, sub:kn.kind==='character'?'character':'setting', canApply:true, batchSafe:false}, si, i, i+L);
        }
      }
    }
  }

  /* 정렬 + 무시 목록 제외 + 인덱스 부여 */
  pending.sort((a,b)=> a.gStart-b.gStart || (a.cat<b.cat?-1:a.cat>b.cat?1:0));
  const ignore=(db.proofreaderIgnore||[]).filter(x=>x&&x.project===pid);
  const out=[];
  for(const f of pending){
    if(ignore.some(x=>x.word===f.word && x.ruleKey===f.ruleKey)) continue;
    f.idx=out.length;
    out.push(f);
  }
  return out;
}
function analyzeRawText(text, pid){
  const c=document.createElement('div');
  c.innerHTML=esc(String(text==null?'':text)).replace(/\n/g,'<br>');
  return analyzeContent(contentFromContainer(c), pid==null?currentProjectId:pid);
}

/* ------------------------------------------------------------------ *
 *  상태 · DOM
 * ------------------------------------------------------------------ */
const state={
  open:false, mode:'viewer', ctx:'serial', serialId:'', projectId:'',
  tab:'results', filter:'all',
  dictFilter:'all', dictQuery:'', dictScope:'project', dictEditId:null, dictMsg:'', dictMsgType:'',
  dictDraftWrong:'', dictDraftRight:'', dictDraftNote:'',
  includeNames:false, ignoreOpen:false,
  findings:[], fullText:'', lastSnapshot:null, applyMsg:''
};
function byId(id){ return document.getElementById(id); }
function displayWord(w){ const s=String(w==null?'':w); if(!s) return ''; if(/^\s+$/.test(s)) return '␣'.repeat(Math.min(s.length,3)); return s; }
function metaLine(){
  let title='', episode='';
  if(state.mode==='blog'){
    const t=byId('blogTitle');
    title=t?String(t.value||'').trim():'';
    const parts=[]; if(title) parts.push('‘'+title+'’'); parts.push(String(state.fullText||'').replace(/\s+/g,'').length.toLocaleString()+'자');
    return parts.join(' · ');
  }
  if(state.mode==='editor'){
    title=(typeof v==='function'?v('serialTitle'):'').trim();
    episode=(typeof v==='function'?v('serialEpisode'):'').trim();
  }
  const rec=state.serialId?getDoc('serials',state.serialId):null;
  if(!title&&rec) title=String(rec.title||'').trim();
  if(!episode&&rec) episode=String(rec.episode||'').trim();
  const parts=[];
  if(title) parts.push('‘'+title+'’');
  if(episode) parts.push(episode);
  parts.push(state.fullText.replace(/\s+/g,'').length.toLocaleString()+'자');
  return parts.join(' · ');
}
function catCounts(){
  const c={all:0, spelling:0, custom:0, name:0, format:0};
  for(const f of state.findings){ c.all++; if(c[f.cat]!=null) c[f.cat]++; }
  return c;
}
function dictRuleCount(){
  const pid=state.projectId;
  return (db.proofreaderRules||[]).filter(r=>r&&(r.scope==='global'||(r.scope==='project'&&r.project===pid))).length;
}

/* ------------------------------------------------------------------ *
 *  현재 연재본 내용 읽기 / 적용 / 저장
 * ------------------------------------------------------------------ */
function notifyBlogChanged(bodyEl){
  try{ bodyEl.dispatchEvent(new Event('input',{bubbles:true})); }catch(_){ }
  try{ const host=byId('blogEditorHost'); if(host) host.dispatchEvent(new Event('blogchange',{bubbles:true})); }catch(_){ }
}
function buildContent(){
  if(state.mode==='blog'){
    const el=byId('blogBody');
    if(!el) return null;
    const c=document.createElement('div');
    c.innerHTML=el.innerHTML||'';
    return contentFromContainer(c);
  }
  if(state.mode==='editor'){
    const el=byId('serialBody');
    if(!el) return null;
    const c=document.createElement('div');
    c.innerHTML=el.innerHTML||'';
    return contentFromContainer(c);
  }
  const rec=getDoc('serials', state.serialId);
  if(!rec) return null;
  const html=rec.bodyHtml?sanitizeSerialHtml(rec.bodyHtml):esc(rec.body||'').replace(/\n/g,'<br>');
  const c=document.createElement('div');
  c.innerHTML=html;
  return contentFromContainer(c);
}
function recompute(){
  const content=buildContent();
  if(!content){ state.findings=[]; state.fullText=''; return; }
  state.fullText=content.fullText;
  state.findings=analyzeContent(content, state.projectId);
}
function htmlToText(root){
  let out='';
  (function walk(n){
    for(const c of n.childNodes){
      if(c.nodeType===3){ out+=c.nodeValue||''; }
      else if(c.nodeType===1){
        const tag=String(c.tagName||'').toUpperCase();
        if(tag==='BR'){ out+='\n'; continue; }
        const block=/^(DIV|P|H1|H2|H3|LI|BLOCKQUOTE)$/.test(tag);
        if(tag==='LI') out+='• ';
        walk(c);
        if(block) out+='\n';
      }
    }
  })(root);
  return out.replace(/\u00a0/g,' ').replace(/\n{3,}/g,'\n\n').replace(/^\n+|\n+$/g,'');
}
function buildSnapshot(){
  if(state.mode==='blog'){
    const el=byId('blogBody');
    return {serialId:'', projectId:BLOG_PID, mode:'blog', ctx:'blog', oldRec:null, editorHtml:el?el.innerHTML:null};
  }
  const rec=state.serialId?getDoc('serials', state.serialId):null;
  const oldRec=rec?JSON.parse(JSON.stringify(rec)):null;
  const editorEl=state.mode==='editor'?byId('serialBody'):null;
  return {serialId:state.serialId, projectId:state.projectId, mode:state.mode, oldRec:oldRec, editorHtml:editorEl?editorEl.innerHTML:null};
}
function updateViewerDom(record, html){
  const card=byId('modalCard'); if(!card) return;
  const body=card.querySelector('.detailSection .detailBody')||card.querySelector('.detailBody');
  if(body) body.innerHTML=html;
  const meta=card.querySelector('.detailHead .detailMeta')||card.querySelector('.detailMeta');
  if(meta) meta.textContent=(record.episode||'회차 미지정')+' · '+(record.status||'초안')+' · '+String(record.body||'').length.toLocaleString()+'자';
}
function commitContent(content, snap){
  if(state.mode==='blog'){
    const bodyEl=byId('blogBody');
    if(bodyEl){ bodyEl.innerHTML=content.container.innerHTML; notifyBlogChanged(bodyEl); }
    return;
  }
  const old=snap.oldRec?{...snap.oldRec}:{};
  const html=sanitizeSerialHtml(content.container.innerHTML);
  if(state.mode==='editor'){
    const bodyEl=byId('serialBody');
    if(bodyEl) bodyEl.innerHTML=html;
    const title=((typeof v==='function'?v('serialTitle'):'')||'').trim()||old.title||'제목 없음';
    const record={
      ...old, id:state.serialId, title:title,
      episode:(typeof v==='function'?v('serialEpisode'):'')||old.episode||'',
      status:(typeof v==='function'?v('serialStatus'):'')||old.status||'초안',
      tags:(typeof v==='function'?v('serialTags'):'')||old.tags||'',
      body:String(bodyEl&&bodyEl.innerText!=null?bodyEl.innerText:htmlToText(content.container)).replace(/\u00a0/g,' '),
      bodyHtml:sanitizeSerialHtml(bodyEl?bodyEl.innerHTML:html),
      project:old.project||state.projectId, updated:Date.now(), favorite:old.favorite||false
    };
    upsert('serials', record);
    try{ if(typeof updateSerialStats==='function') updateSerialStats(); }catch(_){ }
  } else {
    const record={...old, id:state.serialId, body:htmlToText(content.container), bodyHtml:html, updated:Date.now()};
    upsert('serials', record);
    updateViewerDom(record, html);
  }
}
function applyList(indices){
  const content=buildContent();
  if(!content) return 0;
  const fresh=analyzeContent(content, state.projectId);
  const targets=[];
  for(const i of indices){
    const f=state.findings[i];
    if(!f||f.canApply===false) continue;
    const match=fresh.find(g=>g.ruleKey===f.ruleKey&&g.seg===f.seg&&g.sStart===f.sStart&&g.word===f.word);
    if(match) targets.push(match);
  }
  if(!targets.length) return 0;
  const snap=buildSnapshot();
  const segs=content.segments;
  const bySeg=new Map();
  for(const t of targets){
    if(!bySeg.has(t.seg)) bySeg.set(t.seg,[]);
    bySeg.get(t.seg).push(t);
  }
  let applied=0;
  for(const list of bySeg.values()){
    const si=list[0].seg, seg=segs[si];
    if(!seg) continue;
    let text=String(seg.node.nodeValue||'');
    list.sort((a,b)=> b.sStart-a.sStart);
    for(const t of list){
      if(text.slice(t.sStart,t.sEnd)!==t.word) continue;
      text=text.slice(0,t.sStart)+String(t.suggestion||'')+text.slice(t.sEnd);
      applied++;
    }
    seg.node.nodeValue=text;
  }
  if(!applied) return 0;
  commitContent(content, snap);
  state.lastSnapshot=snap;
  state.applyMsg=applied+'건을 적용했어요.';
  recompute();
  renderAllProof();
  return applied;
}

/* ------------------------------------------------------------------ *
 *  렌더
 * ------------------------------------------------------------------ */
function chipsHtml(items, current, handlerName){
  return items.map(it=>`<button type="button" class="csProofChip ${current===it[0]?'active':''}" data-proof-chip="${it[0]}" onclick="${handlerName}('${it[0]}')">${esc(it[1])}${it[2]!=null?`<span class="csProofChipCount">${it[2]}</span>`:''}</button>`).join('');
}
function findingContextHtml(f, disp){
  if(f.gStart==null||f.gStart>state.fullText.length||f.seg<0) return '';
  const from=Math.max(0, f.gStart-16), to=Math.min(state.fullText.length, f.gEnd+16);
  const pre=state.fullText.slice(from, f.gStart).replace(/\n/g,' ');
  const post=state.fullText.slice(f.gEnd, to).replace(/\n/g,' ');
  return (from>0?'…':'')+esc(pre)+'<mark class="csProofMark">'+esc(disp)+'</mark>'+esc(post)+(to<state.fullText.length?'…':'');
}
function findingCardHtml(f, i){
  const disp=displayWord(f.word);
  const canApply=f.canApply!==false;
  const extra=f.cat==='custom'?`<span class="csProofMini">${f.sub==='project'?'이 프로젝트':'전체 공통'}</span>`:(f.cat==='name'?`<span class="csProofMini">${f.sub==='character'?'캐릭터':'설정'}</span>`:'');
  const btns=[];
  if(canApply){
    btns.push(`<button type="button" class="csProofBtn primary" onclick="csProofApply(${i})">적용</button>`);
    btns.push(`<button type="button" class="csProofBtn" onclick="csProofApplySame(${i})">모두 적용</button>`);
  }
  btns.push(`<button type="button" class="csProofBtn ghost" onclick="csProofIgnore(${i})">무시</button>`);
  const sugg=canApply?`<div class="csProofSugg"><span class="csProofFrom">${esc(disp)}</span><span class="csProofArrow">→</span><span class="csProofTo">${esc(f.suggestion||'')}</span></div>`:'';
  const ctx=findingContextHtml(f, disp);
  return `<div class="csProofCard csProofCard-${f.cat}${canApply?'':' csProofCardManual'}" data-proof-cat="${f.cat}" data-proof-idx="${i}">
    <div class="csProofCardTop"><span class="csProofBadge csProofBadge-${f.cat}">${CAT_LABELS[f.cat]||f.cat}</span>${extra}<span class="csProofReason">${esc(f.reason||'')}</span></div>
    ${sugg}
    ${ctx?`<div class="csProofContext">${ctx}</div>`:''}
    <div class="csProofCardActions">${btns.join('')}${canApply?'':'<span class="csProofManualNote">자동 적용 대신 직접 확인해 주세요</span>'}</div>
  </div>`;
}
function resultsHtml(){
  const c=catCounts();
  const chipItems=[['all','전체',c.all],['spelling','맞춤법',c.spelling],['custom','내 사전',c.custom],['name','이름',c.name],['format','표기',c.format]];
  let head=`<div class="csProofSummary"><div class="csProofSummaryMain">${c.all?`발견 <b>${c.all}건</b>`:'이상 없음'}</div><div class="csProofSummarySub">맞춤법 ${c.spelling} · 내 사전 ${c.custom} · 이름 ${c.name} · 표기 ${c.format}</div></div>
    <div class="csProofChips" role="tablist" aria-label="분류 필터">${chipsHtml(chipItems, state.filter, 'csProofSetFilter')}</div>`;
  if(state.applyMsg) head+=`<div class="csProofApplyMsg" id="csProofApplyMsg">${esc(state.applyMsg)}</div>`;
  if(!state.findings.length){
    return head+`<div class="csProofEmpty"><div class="csProofEmptyIcon">✓</div><b>발견된 오타·표기 이슈가 없어요!</b><div class="csProofEmptySub">맞춤법 · 내 교정 사전 · 이름 · 표기를 모두 통과했어요.</div></div>`;
  }
  const list=state.findings.map((f,i)=>({f,i})).filter(o=>state.filter==='all'||o.f.cat===state.filter);
  if(!list.length) return head+`<div class="csProofEmpty"><b>이 분류에는 이슈가 없어요.</b></div>`;
  return head+`<div class="csProofList" id="csProofList">${list.map(o=>findingCardHtml(o.f,o.i)).join('')}</div>`;
}
function resultsFootHtml(){
  const safe=state.findings.filter(f=>f.canApply!==false&&f.batchSafe).length;
  const names=state.findings.filter(f=>f.canApply!==false&&f.cat==='name').length;
  const total=safe+(state.includeNames?names:0);
  return `<div class="csProofFoot" id="csProofFoot">
    <label class="csProofNameOpt${names?'':' disabled'}"><input type="checkbox" id="csProofIncludeNames" ${state.includeNames?'checked':''} ${names?'':'disabled'} onchange="csProofToggleNames(this.checked)"><span>이름 후보도 일괄 적용에 포함 <b>${names}</b></span></label>
    <div class="csProofFootBtns">
      <button type="button" class="csProofBtn primary csProofBatchBtn" ${total?'':'disabled'} onclick="csProofBatchApply()">일괄 적용${total?'('+total+')':''}</button>
      <button type="button" class="csProofBtn csProofUndoBtn" ${state.lastSnapshot?'':'disabled'} onclick="csProofUndo()">방금 적용 되돌리기</button>
    </div>
  </div>`;
}
function captureDictDraft(){
  const w=byId('csProofInputWrong'), r=byId('csProofInputRight'), n=byId('csProofInputNote');
  if(w) state.dictDraftWrong=w.value;
  if(r) state.dictDraftRight=r.value;
  if(n) state.dictDraftNote=n.value;
}
function setDictMsg(msg, type){
  state.dictMsg=msg||''; state.dictMsgType=type||'';
  const el=byId('csProofFormMsg');
  if(el){ el.textContent=msg||''; el.className='csProofFormMsg '+(type||''); }
}
function dictListHtml(){
  const pid=state.projectId;
  let rules=(db.proofreaderRules||[]).filter(r=>r&&(r.scope==='global'||(r.scope==='project'&&r.project===pid)));
  const total=rules.length, ng=rules.filter(r=>r.scope==='global').length, np=rules.filter(r=>r.scope==='project').length;
  if(state.dictFilter==='global') rules=rules.filter(r=>r.scope==='global');
  else if(state.dictFilter==='project') rules=rules.filter(r=>r.scope==='project');
  const q=state.dictQuery.trim().toLowerCase();
  if(q) rules=rules.filter(r=>((r.wrong||'')+' '+(r.right||'')+' '+(r.note||'')).toLowerCase().includes(q));
  rules=[...rules].sort((a,b)=>{ if(a.scope!==b.scope) return a.scope==='project'?-1:1; return (b.updated||0)-(a.updated||0); });
  let html=`<div class="csProofDictCounts">공통 <b>${ng}</b> · ${projectNoun()} <b>${np}</b>${total?'':''}</div>`;
  if(!rules.length){
    html+=`<div class="csProofEmpty small">${total?'조건에 맞는 규칙이 없어요.':'아직 추가한 교정 규칙이 없어요.<div class="csProofEmptySub">위 칸에 틀린 말과 고칠 말을 적고 범위를 골라 추가해 보세요.</div>'}</div>`;
    return html;
  }
  html+=rules.map(r=>{
    const id=esc(r.id);
    if(state.dictEditId===r.id){
      return `<div class="csProofRuleRow editing" data-rule-id="${id}">
        <div class="csProofEditGrid"><input id="csProofEditWrong" class="csProofInput" type="text" maxlength="30" autocomplete="off" placeholder="틀린 말" value="${esc(r.wrong)}"><input id="csProofEditRight" class="csProofInput" type="text" maxlength="30" autocomplete="off" placeholder="고칠 말" value="${esc(r.right)}"></div>
        <input id="csProofEditNote" class="csProofInput" type="text" maxlength="60" autocomplete="off" placeholder="메모 (선택)" value="${esc(r.note||'')}">
        <div class="csProofRuleActions"><button type="button" class="csProofBtn primary" onclick="csProofSaveEdit('${id}')">저장</button><button type="button" class="csProofBtn" onclick="csProofEditRule('')">취소</button></div>
      </div>`;
    }
    return `<div class="csProofRuleRow" data-rule-id="${id}">
      <div class="csProofRuleMain">
        <div class="csProofRulePair"><span class="csProofWrong">${esc(r.wrong)}</span><span class="csProofArrow">→</span><span class="csProofRight">${esc(r.right)}</span></div>
        ${r.note?`<div class="csProofRuleNote">${esc(r.note)}</div>`:''}
      </div>
      <div class="csProofRuleMeta">
        <span class="csProofScopeBadge ${r.scope}">${scopeLabel(r.scope)}</span>
        <div class="csProofRuleActions">
          <button type="button" class="csProofBtn xs" onclick="csProofToggleRuleScope('${id}')">${r.scope==='global'?projectScopeLabel().replace('만','으로'):'공통으로'}</button>
          <button type="button" class="csProofBtn xs" onclick="csProofEditRule('${id}')">수정</button>
          <button type="button" class="csProofBtn xs ghost" onclick="csProofDeleteRule('${id}')">삭제</button>
        </div>
      </div>
    </div>`;
  }).join('');
  return html;
}
function ignoreLabel(entry){
  const cat=CAT_LABELS[entry.cat]||'규칙';
  return cat;
}
function ignoreBoxHtml(){
  const pid=state.projectId;
  const list=(db.proofreaderIgnore||[]).filter(x=>x&&x.project===pid);
  if(!list.length) return '';
  return `<details class="csProofIgnoreBox" ${state.ignoreOpen?'open':''} ontoggle="csProofSetIgnoreOpen(this.open)">
    <summary><span>무시 목록</span><span class="csProofCount">${list.length}</span></summary>
    <div class="csProofIgnoreList">${list.map(it=>`<div class="csProofIgnoreRow" data-ignore-id="${esc(it.id)}"><span class="csProofIgnoreWord">${esc(displayWord(it.word))}</span><span class="csProofIgnoreRule">${esc(ignoreLabel(it))}</span><button type="button" class="csProofBtn xs" onclick="csProofRestoreIgnore('${esc(it.id)}')">복원</button></div>`).join('')}</div>
  </details>`;
}
function dictHtml(){
  const pid=state.projectId;
  const count=dictRuleCount();
  const scope=state.dictScope;
  return `<div class="csProofDict">
    <div class="csProofAddCard">
      <div class="csProofAddTitle">새 교정 규칙</div>
      <div class="csProofFormGrid">
        <input id="csProofInputWrong" class="csProofInput" type="text" placeholder="틀린 말 (예: 몇일)" maxlength="30" autocomplete="off" value="${esc(state.dictDraftWrong||'')}" oninput="csProofDraftChanged()">
        <input id="csProofInputRight" class="csProofInput" type="text" placeholder="고칠 말 (예: 며칠)" maxlength="30" autocomplete="off" value="${esc(state.dictDraftRight||'')}" oninput="csProofDraftChanged()">
      </div>
      <input id="csProofInputNote" class="csProofInput" type="text" placeholder="메모 (선택)" maxlength="60" autocomplete="off" value="${esc(state.dictDraftNote||'')}" oninput="csProofDraftChanged()">
      <div class="csProofScopeRow">
        <div class="csProofScopeSeg" role="radiogroup" aria-label="적용 범위">
          <button type="button" class="csProofSegBtn ${scope==='global'?'active':''}" data-proof-scope="global" onclick="csProofSetScope('global')">전체 공통</button>
          <button type="button" class="csProofSegBtn ${scope==='project'?'active':''}" data-proof-scope="project" onclick="csProofSetScope('project')">${projectScopeLabel()}</button>
        </div>
        <button type="button" class="csProofBtn primary csProofAddBtn" onclick="csProofAddRule()">추가</button>
      </div>
      <div class="csProofFormMsg ${state.dictMsgType||''}" id="csProofFormMsg">${esc(state.dictMsg||'')}</div>
    </div>
    <div class="csProofDictFilterRow">
      <div class="csProofChips" role="tablist" aria-label="사전 범위 필터">${chipsHtml([['all','전체',count],['global','공통'],['project',projectNoun()]], state.dictFilter, 'csProofSetDictFilter')}</div>
      <input id="csProofDictSearch" class="csProofInput csProofDictSearch" type="search" placeholder="사전 검색" autocomplete="off" value="${esc(state.dictQuery)}" oninput="csProofDictSearch(this.value)">
    </div>
    <div id="csProofDictList" class="csProofDictList">${dictListHtml()}</div>
    ${ignoreBoxHtml()}
  </div>`;
}
function sheetHtml(){
  return `<div class="csProofSheet" id="csProofSheet" role="document">
    <div class="csProofHead">
      <div class="csProofHeadText"><div class="csProofEyebrow">${isBlogCtx()?'블로그 1차 점검':'연재본 1차 점검'}</div><h2 class="csProofTitle">오타·표기 점검</h2><div class="csProofMeta" id="csProofMeta">${esc(metaLine())}</div></div>
      <button type="button" class="csProofBtn csProofClose" onclick="csProofClose()">닫기</button>
    </div>
    <div class="csProofTabs" role="tablist" aria-label="오타 점검 탭">
      <button type="button" role="tab" class="csProofTab ${state.tab==='results'?'active':''}" aria-selected="${state.tab==='results'?'true':'false'}" data-proof-tab="results" onclick="csProofSetTab('results')">점검 결과<span class="csProofTabCount" id="csProofResultCount">${state.findings.length}</span></button>
      <button type="button" role="tab" class="csProofTab ${state.tab==='dict'?'active':''}" aria-selected="${state.tab==='dict'?'true':'false'}" data-proof-tab="dict" onclick="csProofSetTab('dict')">교정 사전<span class="csProofTabCount">${dictRuleCount()}</span></button>
    </div>
    <div class="csProofBody" id="csProofBody">${state.tab==='results'?resultsHtml():dictHtml()}</div>
    ${state.tab==='results'?resultsFootHtml():''}
  </div>`;
}
function renderAllProof(){
  const layer=byId('csProofLayer'); if(!layer) return;
  const body=byId('csProofBody');
  const scroll=body?body.scrollTop:0;
  layer.innerHTML=sheetHtml();
  const nextBody=byId('csProofBody');
  if(nextBody&&scroll) nextBody.scrollTop=scroll;
  layer.dataset.tab=state.tab;
}

/* ------------------------------------------------------------------ *
 *  시트 열기 / 닫기
 * ------------------------------------------------------------------ */
function openProof(opts){
  opts=opts||{};
  const old=byId('csProofLayer'); if(old) old.remove();
  const rec=opts.serialId?getDoc('serials',opts.serialId):null;
  state.open=true;
  state.ctx=opts.mode==='blog'?'blog':'serial';
  state.mode=opts.mode==='blog'?'blog':(opts.mode==='editor'?'editor':'viewer');
  state.serialId=state.ctx==='blog'?'':String(opts.serialId||'');
  state.projectId=state.ctx==='blog'?BLOG_PID:String(opts.projectId|| (rec&&rec.project) || currentProjectId || '');
  state.tab='results'; state.filter='all';
  state.dictFilter='all'; state.dictQuery=''; state.dictScope='project'; state.dictEditId=null;
  state.dictMsg=''; state.dictMsgType=''; state.dictDraftWrong=''; state.dictDraftRight=''; state.dictDraftNote='';
  state.includeNames=false; state.ignoreOpen=false; state.lastSnapshot=null; state.applyMsg='';
  normalizeProofreaderStorage(db);
  recompute();
  const layer=document.createElement('div');
  layer.id='csProofLayer'; layer.className='csProofLayer';
  layer.setAttribute('role','dialog'); layer.setAttribute('aria-modal','true'); layer.setAttribute('aria-label',state.ctx==='blog'?'블로그 오타·표기 점검':'연재본 오타·표기 점검');
  layer.innerHTML=sheetHtml();
  layer.addEventListener('click',function(ev){ if(ev.target===layer) try{ window.csProofClose(); }catch(_){ } });
  layer.addEventListener('keydown',function(ev){ if(ev&&ev.key==='Escape'&&!ev.defaultPrevented){ ev.preventDefault(); ev.stopPropagation(); try{ window.csProofClose(); }catch(_){ } } },true);
  document.body.appendChild(layer);
  return layer;
}
window.csProofOpen=openProof;
window.csProofClose=function(){
  const layer=byId('csProofLayer'); if(!layer) return false;
  layer.remove(); state.open=false;
  return true;
};

/* ------------------------------------------------------------------ *
 *  UI 동작 (시트 내부)
 * ------------------------------------------------------------------ */
window.csProofSetTab=function(tab){ captureDictDraft(); state.tab=tab==='dict'?'dict':'results'; if(tab==='dict'){ state.dictMsg=''; state.dictMsgType=''; } renderAllProof(); };
window.csProofSetFilter=function(cat){ state.filter=CATS.includes(cat)?cat:'all'; renderAllProof(); };
window.csProofSetDictFilter=function(f){ captureDictDraft(); state.dictFilter=['all','global','project'].includes(f)?f:'all'; renderAllProof(); };
window.csProofDictSearch=function(q){
  state.dictQuery=String(q==null?'':q);
  const host=byId('csProofDictList');
  if(host){ host.innerHTML=dictListHtml(); }
  else renderAllProof();
};
window.csProofSetIgnoreOpen=function(open){ state.ignoreOpen=!!open; };
window.csProofToggleNames=function(checked){ state.includeNames=!!checked; const body=byId('csProofBody'); const sc=body?body.scrollTop:0; renderAllProof(); const b2=byId('csProofBody'); if(b2) b2.scrollTop=sc; };
window.csProofDraftChanged=function(){ captureDictDraft(); if(state.dictMsg){ setDictMsg('',''); } };
window.csProofSetScope=function(scope){ captureDictDraft(); state.dictScope=scope==='global'?'global':'project'; renderAllProof(); };

window.csProofAddRule=function(){
  captureDictDraft();
  const wrong=String(state.dictDraftWrong||'').replace(/\s+/g,' ').trim();
  const right=String(state.dictDraftRight||'').replace(/\s+/g,' ').trim();
  const note=String(state.dictDraftNote||'').trim();
  if(!wrong||!right) return setDictMsg('틀린 말과 고칠 말을 모두 입력해 주세요.','error');
  if(wrong.length>30||right.length>30) return setDictMsg('30자 이내로 입력해 주세요.','error');
  if(wrong===right) return setDictMsg('틀린 말과 고칠 말이 같아요.','error');
  const pid=state.projectId, scope=state.dictScope;
  const dup=(db.proofreaderRules||[]).find(r=>r&&r.wrong===wrong&&(scope==='global'?r.scope==='global':(r.scope==='project'&&r.project===pid)));
  if(dup) return setDictMsg('이미 같은 규칙이 있어요 — 수정에서 고칠 말을 바꿔 주세요.','error');
  db.proofreaderRules.unshift({id:uid(), wrong:wrong, right:right, note:note, scope:scope, project:scope==='project'?pid:'', created:Date.now(), updated:Date.now()});
  persist();
  state.dictDraftWrong=''; state.dictDraftRight=''; state.dictDraftNote='';
  state.dictMsg='‘'+wrong+' → '+right+'’ 규칙을 '+(scope==='global'?'전체 공통':projectScopeLabel())+'으로 추가했어요.';
  state.dictMsgType='ok';
  recompute(); renderAllProof();
  return true;
};
window.csProofEditRule=function(id){ captureDictDraft(); state.dictEditId=id||null; setDictMsg('',''); renderAllProof(); };
window.csProofSaveEdit=function(id){
  const rule=(db.proofreaderRules||[]).find(r=>r&&r.id===id);
  if(!rule) return;
  const wrong=String(byId('csProofEditWrong')?.value||'').replace(/\s+/g,' ').trim();
  const right=String(byId('csProofEditRight')?.value||'').replace(/\s+/g,' ').trim();
  const note=String(byId('csProofEditNote')?.value||'').trim();
  if(!wrong||!right) return setDictMsg('틀린 말과 고칠 말을 모두 입력해 주세요.','error');
  if(wrong===right) return setDictMsg('틀린 말과 고칠 말이 같아요.','error');
  const dup=(db.proofreaderRules||[]).find(r=>r&&r.id!==id&&r.wrong===wrong&&(rule.scope==='global'?r.scope==='global':(r.scope==='project'&&r.project===rule.project)));
  if(dup) return setDictMsg('같은 범위에 이미 같은 틀린 말의 규칙이 있어요.','error');
  rule.wrong=wrong; rule.right=right; rule.note=note; rule.updated=Date.now();
  state.dictEditId=null; persist(); recompute();
  state.dictMsg='규칙을 수정했어요.'; state.dictMsgType='ok';
  renderAllProof();
};
window.csProofDeleteRule=function(id){
  const before=(db.proofreaderRules||[]).length;
  db.proofreaderRules=(db.proofreaderRules||[]).filter(r=>!(r&&r.id===id));
  if(db.proofreaderRules.length===before) return;
  if(state.dictEditId===id) state.dictEditId=null;
  persist(); recompute();
  state.dictMsg='규칙을 삭제했어요.'; state.dictMsgType='ok';
  renderAllProof();
};
window.csProofToggleRuleScope=function(id){
  const rule=(db.proofreaderRules||[]).find(r=>r&&r.id===id);
  if(!rule) return;
  if(rule.scope==='global'){ rule.scope='project'; rule.project=state.projectId; state.dictMsg='‘'+projectScopeLabel()+'’으로 바꿨어요.'; }
  else { rule.scope='global'; rule.project=''; state.dictMsg='‘전체 공통’으로 바꿨어요.'; }
  rule.updated=Date.now(); state.dictMsgType='ok';
  persist(); recompute(); renderAllProof();
};
window.csProofRestoreIgnore=function(id){
  db.proofreaderIgnore=(db.proofreaderIgnore||[]).filter(x=>!(x&&x.id===id));
  persist(); recompute(); renderAllProof();
};
window.csProofIgnore=function(i){
  const f=state.findings[i]; if(!f) return;
  const pid=state.projectId;
  if(!Array.isArray(db.proofreaderIgnore)) db.proofreaderIgnore=[];
  if(!db.proofreaderIgnore.some(x=>x&&x.project===pid&&x.ruleKey===f.ruleKey&&x.word===f.word)){
    db.proofreaderIgnore.unshift({id:uid(), word:f.word, ruleKey:f.ruleKey, cat:f.cat, project:pid, created:Date.now()});
    persist();
  }
  state.applyMsg=''; recompute(); renderAllProof();
};
window.csProofApply=function(i){ applyList([i]); };
window.csProofApplySame=function(i){
  const f=state.findings[i]; if(!f||f.canApply===false) return;
  const idx=[];
  state.findings.forEach((g,j)=>{ if(g.canApply!==false&&g.ruleKey===f.ruleKey&&g.word===f.word&&g.suggestion===f.suggestion) idx.push(j); });
  applyList(idx.length?idx:[i]);
};
window.csProofBatchApply=function(){
  const idx=[];
  state.findings.forEach((g,j)=>{ if(g.canApply===false) return; if(g.batchSafe||(state.includeNames&&g.cat==='name')) idx.push(j); });
  if(!idx.length){ state.applyMsg='일괄 적용할 수 있는 항목이 없어요.'; renderAllProof(); return 0; }
  return applyList(idx);
};
window.csProofUndo=function(){
  const snap=state.lastSnapshot; if(!snap||snap.serialId!==state.serialId) return;
  if(snap.oldRec) upsert('serials', JSON.parse(JSON.stringify(snap.oldRec)));
  if(snap.mode==='blog'){
    const el=byId('blogBody');
    if(el&&snap.editorHtml!=null){ el.innerHTML=snap.editorHtml; notifyBlogChanged(el); }
  } else if(snap.mode==='editor'){
    const el=byId('serialBody');
    if(el&&snap.editorHtml!=null) el.innerHTML=snap.editorHtml;
    try{ if(typeof updateSerialStats==='function') updateSerialStats(); }catch(_){ }
  } else if(snap.oldRec){
    const html=snap.oldRec.bodyHtml?sanitizeSerialHtml(snap.oldRec.bodyHtml):esc(snap.oldRec.body||'').replace(/\n/g,'<br>');
    updateViewerDom(snap.oldRec, html);
  }
  state.lastSnapshot=null;
  state.applyMsg='방금 적용을 되돌렸어요.';
  recompute(); renderAllProof();
};

/* ------------------------------------------------------------------ *
 *  연재본 편집·보기 화면에 [오타 점검] 버튼
 * ------------------------------------------------------------------ */
function editorSerialId(){
  try{
    const b=document.querySelector('#modalCard .right .primary');
    if(b){ const m=String(b.getAttribute('onclick')||'').match(/saveSerial\('([^']+)'\)/); if(m) return m[1]; }
  }catch(_){ }
  return '';
}
function injectEditorTrigger(serialId){
  const card=byId('modalCard'); if(!card) return;
  const helper=card.querySelector('#longHelper_serialBody')||byId('longHelper_serialBody');
  let host=helper;
  if(!host) host=card.querySelector('.serialActions');
  if(!host) return;
  if(host.querySelector('.csProofOpenBtn')) return;
  const b=document.createElement('button');
  b.type='button'; b.className='csProofOpenBtn'; b.textContent='오타 점검';
  b.onclick=function(ev){ if(ev){ ev.preventDefault(); ev.stopPropagation(); } openProof({mode:'editor', serialId:serialId||editorSerialId()}); };
  host.appendChild(b);
  if(host===helper) host.classList.add('csProofHelperHasBtn');
}
function injectViewerTrigger(id){
  const card=byId('modalCard'); if(!card||card.__csProofViewId!==id) return;
  const stack=card.querySelector(':scope > .stack')||card.querySelector('.stack'); if(!stack) return;
  let row=stack.querySelector(':scope > .csProofTriggerRow');
  if(row&&row.__proofForId===id) return;
  if(row) row.remove();
  row=document.createElement('div'); row.className='csProofTriggerRow'; row.__proofForId=id;
  const b=document.createElement('button');
  b.type='button'; b.className='csProofOpenBtn'; b.textContent='오타 점검';
  b.onclick=function(ev){ if(ev){ ev.preventDefault(); ev.stopPropagation(); } openProof({mode:'viewer', serialId:id}); };
  row.appendChild(b);
  const head=stack.querySelector(':scope > .detailHead');
  if(head&&head.parentElement===stack) stack.insertBefore(row, head.nextSibling);
  else stack.insertBefore(row, stack.firstChild);
  try{ if(typeof adjustModalPlacement==='function') adjustModalPlacement(); }catch(_){ }
}
const prevNewSerial=window.newSerial;
window.newSerial=function(){
  const r=prevNewSerial.apply(this,arguments);
  try{ injectEditorTrigger(); }catch(_){ }
  [0,40,160,300].forEach(ms=>setTimeout(()=>{ try{ injectEditorTrigger(); }catch(_){ } }, ms));
  return r;
};
const prevViewSerial=window.viewSerial;
window.viewSerial=function(id){
  const r=prevViewSerial.apply(this,arguments);
  try{ const card=byId('modalCard'); if(card) card.__csProofViewId=id; }catch(_){ }
  [0,80,300,420].forEach(ms=>setTimeout(()=>{
    try{
      const m=byId('modal'); if(m&&m.classList.contains('hidden')) return;
      injectViewerTrigger(id);
    }catch(_){ }
  }, ms));
  return r;
};

/* ------------------------------------------------------------------ *
 *  공개 API (테스트 · 내보내기/가져오기 연동)
 * ------------------------------------------------------------------ */
window.csSerialProofreader={
  version:'4.5.2',
  BLOG_PID:BLOG_PID,
  BUILTIN:BUILTIN,
  CAT_LABELS:CAT_LABELS,
  knownNames:knownNames,
  analyzeText:analyzeRawText,
  jamoDist:jamoDist,
  state:state,
  open:openProof,
  openBlog:function(){ return openProof({mode:'blog'}); },
  close:window.csProofClose,
  normalize:normalizeProofreaderStorage,
  recompute:recompute,
  applyList:applyList,
  buildContent:buildContent,
  projectRuleCount:function(pid){
    return (db.proofreaderRules||[]).filter(r=>r&&r.scope==='project'&&r.project===pid).length;
  },
  blogRuleCount:function(){
    return (db.proofreaderRules||[]).filter(r=>r&&r.scope==='project'&&r.project===BLOG_PID).length;
  },
  projectIgnore:function(pid){
    return (db.proofreaderIgnore||[]).filter(x=>x&&x.project===pid);
  }
};
})();
