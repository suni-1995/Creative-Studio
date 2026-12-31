# 창작소 v4.0.0 — 전체 코드 구조 분석 및 개선 대상 확정 (1차)

- 기준 커밋: `dad80d8` (v3.8.5, versionCode 118)
- 작업 브랜치: `refactor/v4-0-0`
- 분석 범위: Android 앱(`app/src/main/assets/{index.html,scripts,styles,extras,audio,fonts,img}`, `app/src/main/java/**`, `app/src/main/res/**`), PC 웹(`docs/{index.html,app.js,style.css,zip.js,theme.js}`), 루트 문서/설정.
- 원칙: 이번 회차는 **분석만** 수행했고 기능 코드·에셋은 한 바이트도 수정/삭제하지 않았다.

---

## 1. 자산 인벤토리 (실측 크기)

### Android 앱 (`app/src/main/assets`)

| 구분 | 개수 | 크기 (bytes) | 비고 |
|---|---:|---:|---|
| `index.html` | 1 | 166,812 | 1,269줄. 인라인 `<style>` 5블록 56,382 B + 인라인 `<script>` 1블록 49,879 B(휴게실 149) 포함 |
| `scripts/*.js` | 161 | 3,130,846 | 182개 `<script src>` 태그 중 161개 |
| `styles/*.css` | 183 | 570,973 | 192개 `<link>` 태그 중 183개 |
| `extras/**` (스크립트·CSS) | — | 546,798 (JS) + CSS 45,777 | 21개 `<script src>` (아래 extras 목록) |
| `audio/games/` | 10 | 15,975,347 | BGM 4곡(mp3) + 효과음 6종(wav) — v3.5.0 활성 |
| `extras/pastime/audio/custom/` | 7 | 19,167,924 | 힐링 사운드 mp3 — v3.5.x 활성 |
| `extras/pastime/audio/*.wav` | 11 | 9,360,484 | **미참조 레거시 후보** (아래 §6) |
| `extras/lounge/sfx/` | 6 | 14,152 | `wav()` 헬퍼용 — 6종은 블록 드롭·연결 퍼즐이 활성 사용, 0 참조 3종은 post-v4.0.0 정리에서 삭제(아래 §6) |
| `fonts/` | 3 | 11,066,332 | BMKkubulimTTF / Cafe24Oneprettynight / HangeulNuriR |
| `img/brand/` | 2 | ~195,755 | logo-dark-home.png / logo-light-home.png |
| `app/src/main/java/**` | 10 | 406,333 (6,793줄) | MainActivity.java 215,867 B / 3,601줄, DocumentLibraryActivity 56,248 B, VideoLibraryActivity 42,906 B, MusicPlaybackService 38,012 B 등 |
| `app/src/main/res/**` | 31 | — | 아이콘 mipmap/drawable, splash, xml 규칙 |

### PC 웹 (`docs/`)

| 파일 | 줄 수 | 크기 (bytes) |
|---|---:|---:|
| `docs/app.js` | 5,029 | 304,593 |
| `docs/style.css` | — | 58,261 |
| `docs/zip.js` | 432 | 16,865 (`extras/creative-zip.js`와 **바이트 동일** — 의도된 동기화 쌍, 유지) |
| `docs/index.html` | 118 | 5,390 |
| `docs/theme.js` | 21 | — |

### 로드 총량 (앱 시작 시)

- `<script>` 요청 **182개**(scripts 161 + extras 21) = **약 3.73 MB** (3,130,846 + 546,798 + 인라인 49,879)
- `<link rel=stylesheet>` **192개** = **약 627 KB** (570,973 + 인라인 스타일 56,382)
- 모든 `scripts/`·`styles/` 파일과 extras 21개가 `index.html`에 **1회씩** 정확히 연결됨(누락·미참조 0). 단, `scripts/123`, `125`, `181`은 주석만 있는 48~50 B 스텁.

---

## 2. 로드 순서와 의존 구조

`index.html`은 `001-boot-theme.js`(head) → 인라인 CSS(002/003) → `004`~`011` CSS → `012-core-app.js`(본체) → `013` 이후 원본 블록 순서대로 CSS/JS → `307` 선택모드 CSS → `314` 판타지 사전 데이터/UI → `316` 이름 생성기 데이터/UI → `318` 모션 → `320` 프로젝트 ZIP 내보내기 → `322` 조직도 관계도 → `324` 계급 → `325`~`339` 보드 수정 패치 → `340` 오타 점검(마지막).

- 번호 앞자리 = 원본 `index.html`에서의 블록 순서. 뒤에 로드되는 CSS가 앞 CSS를 덮어쓰는 **누적 패치(cascade / monkey-patch)** 구조.
- 182개 스크립트 대부분이 전역 `function` 선언과 `window.xxx =` 덮어쓰기로 이전 스크립트의 함수를 감싼다(예: `viewDoc`, `renderTimeline`, `renderProjects`, `handleNativeBack`, `renderAll`).
- 012-core-app.js 한 파일에 초기 데이터 모델(`emptyDB/normalize/load/persist`), 화면 렌더, 프로젝트 유형, 일기/캘린더, 동영상, 전체 ZIP 백업, 그룹, 메모, 일괄 선택, 가계부, 설정 분류, `fix24` 타임라인 세부 사건 IIFE까지 모두 들어 있다(359,849 B / 2,446줄).
- Java 쪽 `MainActivity.shouldInterceptRequest`가 `https://creative.local/{scripts,styles,extras,audio,fonts,img}/*`를 assets에서 직접 서빙. 새 폴더를 만들면 이 매핑이 필요하나 **이번 작업은 새 폴더를 만들지 않는다**.
- PC `docs/app.js`는 단일 IIFE(5,029줄) 안에 종류 정의·편집 UI·JSON 미리보기·PDF 인쇄·ZIP 입출력·`planImport`/`normalizeImportedData`가 모두 있다.

### 주요 의존 관계(요약)

```
001-boot-theme.js ──▶ html[data-mode] 초기화
012-core-app.js  ──▶ db/state/공통 UI/렌더 기반 전역
  ├─ 014~111 (초기 패치: 타임라인/장문/백업/내보내기/에디터)
  ├─ 119/121/127/128/184 (내비게이션·뒤로가기 소유권 체인)
  ├─ 139~218 (UIUX/음악/휴게실 라우팅)
  ├─ 233~311 (음악·설정·연재본·관계도·판타지/이름 생성기/설정 v3.0.0/백업/검색)
  ├─ 312~324 (v3.0.0~v3.3.0 설정·백업 안전·판타지 사전·이름 생성기·ZIP·관계도·계급)
  ├─ 325~339 (v3.4.2~v3.8.3 보드 수정, 스와이프/뷰페이저/뒤로가기)
  └─ 340 (v3.8.4~v3.8.5 연재본 오타 점검 — window.csSerialProofreader)
extras: creative-zip.js(앱+PC 공용) → creative-import.js → 320/340 이 사용
        blog/, lounge/, toolbox/, pastime/, character-timeline.js, diary-integration.js, ledger-extension.js, standalone-memos.js
```

---

## 3. 중복 함수·이벤트·누적 패치

### 3.1 같은 이름을 덮어쓰는 전역 (의도된 패치 체인)

| 이름 | 정의 위치 (로드 순) |
|---|---|
| `window.handleNativeBack` | 121 → 127 → 128 → 184 → **337(최종)** |
| `projectById` | 012 → 184 |
| `restoreProject` | 127 → 184 |
| `window.uiux1v05GoToMusic` | 139 → 143 → 208 |
| `window.uiux1v14GoToMusic` | 143 → 208 |

→ 뒤 파일이 앞 파일을 대체하는 **의도된 최종 소유자 패턴**이다. 앞 정의를 지우면 구버전 호출 경로가 끊길 수 있으므로 **통합하지 않고 보존**한다(테스트도 각 체인을 확인).

### 3.2 IIFE 내부 복사-붙여넣기 (실사용 중복)

- `336-v371-home-tab-swipe.js`(홈 4탭 뷰페이저)와 `339-v382-project-nav-swipe.js`(프로젝트 5탭 뷰페이저)는 각각 별도 IIFE지만 내부 헬퍼가 대량 복사됨:
  - 두 파일에 같은 이름의 내부 함수 31개, 그중 본문이 완전히 같은 것 13개(3,087 B), 나머지도 유사 변형.
  - 예: `byId`(337/339/340), `reducedMotion`(318/336/339), `modalOrOverlayOpen`, `blockedBody`, `computeSlideParts`, `setImportant`, `releaseDrag` 등.
  - 서로 다른 화면(홈 vs 프로젝트) 전용 로직이 섞여 있고 회귀 테스트(v371~v383)가 세밀해 **이번 회차에서는 통합하지 않고 유지**(문서화만).
- `docs/zip.js` ↔ `extras/creative-zip.js` — 동일 파일(16,865 B) 의도적 동기화. 유지.
- `123-studio-project-bottom-nav-round9-script.js` = `181-studio-round11-project-nav-script.js`(48 B, 내용 동일 스텁), `125-studio-round12-navigation.js`(50 B 스텁) — **기능 코드 없음**.

### 3.3 이벤트 등록

- 012 최상단에 `.tabs button`/`.subtabs button` 클릭 핸들러, `#modal` 클릭, `resize`, `scroll` 등록.
- 336/339는 `document`/`window`에 `touchstart/touchmove/touchend` 리스너를 각각 1회 등록(각 IIFE 시작 가드 있음).
- 337은 캡처 단계 `keydown`/`popstate`/뒤로가기 레이어 정리 담당(최종 소유자).
- 중복 등록으로 보이는 것은 `byId` 같은 순수 헬퍼 중복이 대부분이며, 이벤트 리스너 자체의 이중 등록은 발견되지 않음(각 파일 1회 등록 가드 확인).

---

## 4. CSS 분석

- 183개 파일, 570,973 B, 대략 11,800개 선언, `!important` **4,591회**.
- 같은 셀렉터가 2회 이상 선언된 경우 450개(전체 3,620개 셀렉터 중). 상위 반복:
  - `#musicSelectionDock:not(:empty)` 16회, `#musicPlayerCard.musicPlayerCard` 14회, `#charactersList`·`#storiesList` 11회, `#projectList.fix27ProjectViewCards…` 9회, `#music .musicPage` 8회, `#modalCard.fix26P2ReaderCard .fix26P2Article` 8회.
- 동일 `property:value` 선언이 여러 파일에 반복: 2,910개 중 1,187개(예: `min-width:0` 423회, `display:flex` 327회, `display:grid` 282회). 이는 공통 패턴이 파일마다 재선언된 것.
- 전역 토큰은 사실상 `styles/325-modal-design-polish-v340.css`와 각 시기별 패치 파일이 나눠 덮어쓴다.
- **판단**: 로드 순서 기반 cascade를 이번 회차에 재배치하면 회귀 위험이 매우 크다(디자인 0변경 원칙). Phase 2에서는 **동일 파일 내 중복 선언·검증된 미사용 규칙이 확인되는 경우만** 최소 정리하고, 대규모 CSS 병합은 하지 않는다.

---

## 5. 시작 시 로딩되는 무거운 비초기 모듈

| 모듈 | 파일 | bytes |
|---|---|---:|
| 판타지 사전 | 314 데이터 + 315 UI | 439,455 + 19,850 = **459,305** |
| 이름 및 명칭 생성기 | 316 데이터 + 317 UI | 136,542 + 21,076 = **157,618** |
| 휴게실(게임) | 인라인 149 + lounge js 6개 + css | **~161 KB JS** + 30 KB CSS |
| 블로그 | extras/blog/blog.js + blog-editor.js + blog.css | 78,365 + 30,038 |
| 멀티미디어/타임라인/일기/가계부 | character-timeline 82,673 · diary-integration 50,291 · ledger-extension 43,428 · standalone-memos 32,992 | **~209 KB** |
| 도구함 | toolbox.js 17,701 + toolbox-data.js 12,543 | 30,244 |
| 창작 ZIP/가져오기 | creative-import.js 79,142 + creative-zip.js 16,865 | 96,007 |
| 설정 v3.0.0 / 백업 안전 / 백업 권한 | 312 83,274 · 313 56,520 · 310 51,408 | 191,202 |
| 기타 대형 | 305 78,334 · 167 75,418 · 322 70,090 · 340 59,275 · 299 59,150 · 324 53,433 · 306 45,231 · 058 44,080 · 293 43,765 · 119 41,959 · 339 41,098 · 320 40,655 · 282 37,801 · 318 37,390 · 309 36,528 · 059 36,328 · 336 35,430 · 291 35,376 · 173 35,124 · 108 32,173 · 304 31,607 | — |

- 지연 로딩 후보: 판타지 사전(459 KB), 이름 생성기(158 KB), 블로그(108 KB), 휴게실(191 KB), 멀티미디어(209 KB).
- 다만 이 앱은 오프라인 APK(assets 동기 `<script>`) 구조이고, 테스트 하네스(`jsdom-probe.cjs`)가 로드 직후 전역 심볼을 동기 호출한다. **동기 호출자를 깨지 않으면서** 지연 로딩하려면 호출 시 로드 보장 래퍼가 필요한데, 기존 테스트가 즉시 `window.csFantasyDict`/`window.csNameGen`/`window.StudioGameSfx` 존재를 확인하는지 여부를 Phase 4에서 먼저 검증한 뒤 **안전한 파일(예: 클릭 시점에만 쓰이는 무거운 데이터)만** `<script defer>`/온디맨드 로더로 전환한다. 확신이 없으면 코드 이동 없이 **측정·문서화**만 하고 되돌린다.

---

## 6. 미사용·중복 후보 (검증 결과)

| 후보 | 위치 | bytes | 검증 | 처리 방향 |
|---|---|---:|---|---|
| 123 스텁 | `scripts/123-studio-project-bottom-nav-round9-script.js` | 48 | 주석만 존재, 참조 테스트 0 | Phase 2에서 `index.html` 태그·파일 제거 |
| 125 스텁 | `scripts/125-studio-round12-navigation.js` | 50 | 주석만 존재 | Phase 2 제거 |
| 181 스텁 | `scripts/181-studio-round11-project-nav-script.js` | 48 | 주석만 존재 | Phase 2 제거 |
| 루트 구본 | `assets/ledger-extension.js` | 14,919 | `index.html`은 `extras/ledger-extension.js`(43,428 B)만 로드. 어느 테스트/코드도 루트 파일을 참조하지 않음(grep 확인) | Phase 2 제거 |
| 레거시 힐링 wav 11곡 | `extras/pastime/audio/{bach_prelude,dawn_drift,fire,forest,gymnopedie,moonlight,nocturne,rain,starlight_box,velvet_cloud,waves}.wav` | 9,360,484 | `healing-sound.js`·`MainActivity.java`·`MusicPlaybackService.java` 모두 `custom/*.mp3`만 사용. wav 이름 참조 0 | **삭제 보류** — 사용자 결정용 제안으로 보고(음원 임의 삭제 금지 원칙) |
| 레거시 lounge sfx 9종 | `extras/lounge/sfx/*.wav` | 34,570 → 14,152 | **정정**: `wav()` 헬퍼는 호출부가 있다. 6종(`boom`·`clear`·`land`·`lock`·`rotate`·`select.wav`)은 `blockdrop.js`의 `wav('rotate'/'land'/'lock'/'clear')`(rot·hardDrop·lock/clear)와 `linkblast.js`의 `snd('land'/'select'/'boom')`가 `StudioGameSfx.wav()`로 재생하는 **활성 효과음** → 유지. 참조 0이던 3종 `four.wav`(7,100 B)·`gameover.wav`(9,746 B)·`long.wav`(3,572 B)만 삭제(20,418 B) | **부분 삭제 완료** — 활성 6종 유지, 미사용 3종만 post-v4.0.0 정리 |
| 아이콘 중복 | `res/drawable-xxxhdpi/ic_launcher_foreground.png` = `res/drawable/ic_launcher_foreground.png` | 130,105 | 둘 다 리소스 해상도별 정상 배치(안드로이드 리소스 구조) | 유지 |
| 루트 프로토타입 스냅샷 | `all.js`(319,945 B) · `check.js`(55,435 B) | 375,380 | v1 시절 코드 사본. index·Java·Gradle·워크플로·테스트 참조 0(개발 당시 CHANGELOG 문구 1건) | Phase 4에서 삭제 |
| zip.js 쌍 | `docs/zip.js` = `extras/creative-zip.js` | 16,865 | PC/Android 각자 오프라인 번들용 의도적 사본 | 유지 |

- 오래된 코드라는 이유만으로 삭제하지 않는다. `normalize`/`emptyDB`/구버전 필드 마이그레이션·백업 호환 코드는 모두 유지한다.

---

## 7. 오디오/에셋 용량 분해 및 압축 옵션(사용자 결정용)

| 항목 | 파일 수 | bytes | 비고 |
|---|---:|---:|---|
| `audio/games/bgm_*.mp3` | 4 | 15,823,210 | 활성 BGM (곡당 3.65~4.30 MB) |
| `audio/games/sfx_*.wav` | 6 | 152,137 | 활성 효과음 |
| `extras/pastime/audio/custom/*.mp3` | 7 | 19,167,924 | 활성 힐링 사운드 (0.96~4.54 MB) |
| `extras/pastime/audio/*.wav` | 11 | 9,360,484 | 미참조 레거시 후보 |
| `extras/lounge/sfx/*.wav` | 6 | 14,152 | 활성 6종 유지(미사용 3종 20,418 B는 post-v4.0.0 정리에서 삭제) |
| `fonts/*.ttf` | 3 | 11,066,332 | 활성 글꼴 |
| **합계(오디오)** | — | **44,517,907** | APK 자산 중 최대 비중 (post-v4.0.0 정리 반영) |

압축/변환 시 예상 절감(실제 인코딩은 로컬 ffmpeg 필요 — 미실행, 계산 근거만):
- 활성 BGM 4곡(15.82 MB, mp3)을 128 kbps 스테레오로 재인코딩하면 곡당 약 1.0~1.2 MB → 약 **11 MB 절감** 가능하나 **음질 저하 동반** → 사용자 승인 없이는 하지 않음.
- 활성 힐링 mp3 7곡(19.17 MB)을 128 kbps로 재인코딩하면 약 **13 MB 절감** 가능(음질 저하 동반).
- 미참조 레거시 wav 11곡(9.36 MB) 삭제 시 **9.36 MB 절감**(기능 영향 0으로 검증됨).
- 레거시 lounge sfx 중 참조 0인 3종(`four`·`gameover`·`long.wav`, 20,418 B)은 post-v4.0.0 정리에서 삭제 완료. 활성 6종(14,152 B)은 유지.
- **v4.0.0 회차에서는 어떤 오디오도 삭제·재인코딩하지 않았다.** (미사용 lounge sfx 3종 삭제는 post-v4.0.0 정리 커밋)

---

## 8. 2~4차 안전 개선 대상 확정

### Phase 2 (누적 패치 통합·정리 + `proofreader` PC 호환성)

1. **[필수 · Section 8] `proofreader` PC 왕복 호환**
   - `scripts/320-creative-export20261226.js`: 프로젝트 ZIP 내보내기에서 `kind:'proofreader'` 항목 생성 제거(및 목록 상수 정리). 전체 백업(`db`)은 그대로.
   - `docs/app.js`: `planImport`에서 과거 ZIP의 `proofreader` 항목을 조용히 건너뛰어 전체 가져오기 실패 방지(PC에는 편집 UI 추가 안 함).
   - `extras/creative-import.js`: 구버전 `proofreader` 항목은 기존처럼 병합하되 프로젝트 규칙·무시 목록을 절대 지우지 않음(가드/주석 명확화). PC에서 수정한 원고를 Android로 가져올 때 기존 규칙·무시 목록 보존 확인.
   - 전체 백업/복원 `normalize`(340)·`emptyDB`·`studioGeneralBackupData` 포함 여부 재검증.
2. 스텁 스크립트 3개(`123`, `125`, `181`)와 루트 구본 `assets/ledger-extension.js` 제거(검증된 미사용).
3. `012-core-app.js`의 마지막 `fix24` 타임라인 세부 사건 IIFE(약 240줄)는 012 로드 직후 실행되는 독립 블록 — Phase 3 분리 후보로 보류(2차에서는 코드 이동 없음).
4. 중복 헬퍼(`byId` 등)는 IIFE 내부/전역 충돌 무해 확인 → 동작 변경 없는 주석·문서 정리에 한정.
5. 회귀: `v385`, `v384`, `v383`, `v381`, `v369`, `v366` + 신규 `v400`(5차).

### Phase 3 (핵심 파일 기능별 분리)

- `012-core-app.js` 끝의 `fix24` 타임라인 세부 사건 IIFE(2204~2446행)를 `scripts/012b-timeline-subevents.js`로 추출하고 012 바로 뒤에 로드(전역 계약·실행 순서 100% 유지). 012에는 나머지 코어(모델·렌더·백업·가계부 등)를 유지해 과도한 분할을 피한다.
- `docs/app.js`·`MainActivity.java`는 각각 PC 테스트/Java 정적 검사가 파일 단위 grep을 하므로 **분할하지 않는다**(문서에 위치 표기).
- `SPLIT_INDEX.md`에 분리 파일과 기능별 위치를 기록.

### Phase 4 (성능·리소스 최적화)

- 측정: 스크립트/CSS 총 바이트, 시작 시 요청 수, jsdom 부팅 시간(전/후), 무거운 모듈 크기.
- 안전 최적화 후보(검증 후 적용):
  - 스텁 제거로 `<script>` 요청 3개·182→179개 감소(Phase 2 효과 포함).
  - 미디어/뷰어 코드의 `Object URL` 해제 누락 확인·보완(동작 동일, 누수 방지).
  - 화면 전환 시 중복 DOM 조회가 확인되는 핫스팟만 캐시(테스트 통과 시).
  - 지연 로딩은 기존 동기 호출·테스트 계약을 깨지 않는 범위에서만, 아니면 측정·문서화만.

### Phase 5 (검증·마감)

- 버전 `versionCode 119` / `versionName 4.0.0` 일괄 반영(`app/build.gradle`, `scripts/119-*.js` 라벨 2곳, `index.html` 주석, `CHANGELOG_KO.txt`, `SPLIT_INDEX.md`).
- 신규 `tests/v400-stability-and-proofreader-pc.test.cjs` + 핵심 회귀 스위트(`v385`, `v384`, `v383`, `v382`, `v381`, `v380`, `v373`, `v370`, `v369`, `v366`, `v364`).
- 오래된 테스트의 하드코딩 버전 기대값(118/3.8.5 등)은 119/4.0.0으로 갱신하되, v384의 "프로젝트 ZIP proofreader 포함" 단언은 Section 8에 맞게 "미포함 + 구 ZIP 호환"으로 갱신.
- Chromium 360×840 다크/라이트 시각 확인(홈·프로젝트 작업 공간·오타 점검 시트), `docs/_preview/` 임시물 제거.
- GitHub Actions APK 빌드 성공 확인 → APK 다운로드·manifest 검증 → 보드 카드 `54236f7040da` 완료 처리.

---

## 9. 회귀 테스트 기준선

- 테스트 위치: `/workspace/tests/*.test.cjs` (76개 .cjs (테스트·벤치마크)) — 각 스위트가 `/workspace/repos/Creative-Studio`를 대상으로 `loadApp()`(jsdom) + 정적 검사 + `node --check` 수행.
- 실행 예: `/workspace/tools/node/bin/node /workspace/tests/v385-proofreader-dict-expand.test.cjs` (v385 기준 baseline **5/5 PASS**, 약 10초).
- 핵심 기준선 스위트: `v385-proofreader-dict-expand`, `v384-serial-proofreader`, `v383-project-nav-5tabs-and-bounce`, `v382-project-nav-swipe-and-music-cooldown`, `v381-overlay-back-dismiss`, `v380-home-tab-viewpager`, `v373-home-tab-slide-fixed-bar`, `v370-org-picker-scroll-tabs`, `v369-scroll-restore-chat-capture`, `v366-six-board-items`, `v364-relation-btn-and-profile-backstack`, `v320-data-safety-roundtrip`, `creative-export-v315`, `creative-import-overwrite-v316`.
- 주요 불변 조건(모든 회차에서 유지): 버전 문자열, `index.html` 스크립트 로드 순서, `db` 스키마/`normalize` 기본값, 백업 ZIP 형식 `creative-studio-import` v1 및 전체 백업 `db`, 영구 ID/key·첨부·연결 관계, 오프라인(네트워크 호출 없음).
- 3.8.x 시점 테스트 다수는 버전 리터럴(118/3.8.5, 119 라벨 2곳)을 직접 단언하므로 Phase 5 버전 범프 시 **기대값만** 119/4.0.0으로 갱신한다(동작 단언은 변경 금지, v384 proofreader ZIP 단언만 Section 8에 맞게 조정).

---

## 10. 이번 회차 결론

- 코드/에셋 수정·삭제: **없음** (문서 1개 추가).
- 확정된 안전 작업: Section 8 `proofreader` PC 호환 수정, 스텁 3개·루트 구본 1개 제거, 012 끝 타임라인 IIFE 분리, 버전 범프·테스트·APK 빌드.
- 보류(사용자 결정/승인 필요): 레거시 wav 11곡(9.36 MB) 삭제 여부, 활성 mp3 재인코딩(음질 저하), 336/339 뷰페이저 엔진 통합, `docs/app.js`·`MainActivity.java` 대분할.
