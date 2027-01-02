# 창작소 app index.html 파일 분리 안내 (v2.4.5)

`app/src/main/assets/index.html`은 원래 인라인 `<style>` 153개 + 인라인 `<script>` 122개가 한 파일에 들어 있던 1.8MB 단일 문서였습니다.
v2.4.5에서 **내용·순서를 한 글자도 바꾸지 않고** 아래처럼 파일로 나눴습니다.

- `styles/` — CSS 148개
- `scripts/` — JS 121개
- `index.html` — 1,825,552 bytes / 20,579줄 → 135,916 bytes / 951줄
- 분리 후 `index.html`의 `<link href="styles/...">`·`<script src="scripts/...">`를 다시 원래 내용으로 펼쳐 넣으면 분리 전 원본(commit c961953)과 **바이트 단위 100% 동일**합니다.

## 꼭 지켜야 할 규칙

1. **파일명 앞 번호(001~295)와 로드 순서를 바꾸지 마세요.** 번호는 원본 `index.html`에서 블록이 나타난 순서이며, 뒤에 로드되는 CSS가 앞 CSS를 덮어쓰는(monkey-patch/cascade) 구조가 이 순서에 의존합니다.
2. 기존 파일을 수정할 때는 파일 내용만 고치면 됩니다. 새 스타일/스크립트는 원래 위치(연속된 번호)에 새 파일로 넣고 `index.html`의 해당 위치에 `<link>`/`<script>` 태그를 추가하세요.
3. 인라인으로 남긴 블록 6개는 이유가 있어서 남겼습니다(아래 표 참고). 특별한 이유 없이 옮기지 마세요.
4. Android 앱은 `MainActivity.shouldInterceptRequest`가 `https://creative.local/styles/*.css`, `https://creative.local/scripts/*.js`를 `assets`에서 직접 서빙합니다. 새 폴더를 추가하면 이곳에도 경로를 추가해야 합니다.

## 인라인으로 남긴 특수 블록 (6개)

| 번호 | 종류 | id | 크기 | 이유 |
|---|---|---|---|---|
| 002 | style | `(없음)` | 47,652자 | 상대경로 url('fonts/BMKkubulimTTF.ttf') 사용 — styles/로 옮기면 /styles/fonts/BMKkubulimTTF.ttf로 해석되어 깨짐 |
| 003 | style | `fix15Styles` | 4,351자 | 상대경로 url('fonts/BMKkubulimTTF.ttf') 사용 — styles/로 옮기면 /styles/fonts/BMKkubulimTTF.ttf로 해석되어 깨짐 |
| 149 | script | `studioBreakroomScript` | 31,561자 | 기존 휴게실 테스트 하네스가 index.html에서 <script id="studioBreakroomScript"> 원문을 직접 추출함 |
| 285 | style | `musicAutoScrollNotificationStyles20261221` | 61자 | 기존 테스트가 getElementById("musicAutoScrollNotificationStyles20261221").textContent로 CSS 내용을 직접 검사함 |
| 292 | style | `characterBranchProfilesStyles20261222` | 3,187자 | 기존 테스트가 getElementById("characterBranchProfilesStyles20261222").textContent로 CSS 내용을 직접 검사함 |
| 294 | style | `characterIdentityChipsStyle20261222` | 870자 | 기존 테스트가 getElementById("characterIdentityChipsStyle20261222").textContent로 CSS 내용을 직접 검사함 |

## 로드 순서 전체 목록 (001 → 295)

번호는 `styles/`와 `scripts/`를 합친 원본 블록 순서입니다. 인라인 유지 블록은 번호만 있고 파일이 없습니다.

- 001 `scripts/001-boot-theme.js`
- 002 **인라인 유지** `style` — 상대경로 url('fonts/BMKkubulimTTF.ttf') 사용 — styles/로 옮기면 /styles/fonts/BMKkubulimTTF.ttf로 해석되어 깨짐
- 003 **인라인 유지** `style` `#fix15Styles` — 상대경로 url('fonts/BMKkubulimTTF.ttf') 사용 — styles/로 옮기면 /styles/fonts/BMKkubulimTTF.ttf로 해석되어 깨짐
- 004 `styles/004-fix16-styles.css` (id: `fix16Styles`) — fix16: 메모 프로젝트 단순화 / 유형 고정 / 모바일 배치 보정
- 005 `styles/005-fix17-styles.css` (id: `fix17Styles`) — #scrollTopBtn.modalMode
- 006 `styles/006-fix22-styles.css` (id: `fix22Styles`) — FIX22: story editor uses the modal as the single vertical scroll conta
- 007 `styles/007-fix23-test-feedback-fonts.css` — FIX23 test feedback UI
- 008 `styles/008-fix24-styles.css` (id: `fix24Styles`) — FIX24: keep selection action buttons on one row on narrow mobile scree
- 009 `styles/009-fix24-no-ui-text-select.css` (id: `fix24NoUiTextSelect`) — 길게 눌러 선택모드에 들어갈 때 Android WebView의 텍스트 선택 핸들이 끼어들지 않도록 일반 UI 텍스트 선택을 막
- 010 `styles/010-fix28-round3-media-remove-styles.css` (id: `fix28Round3MediaRemoveStyles`) — .fix28MediaPreview
- 011 `styles/011-v25-compact-group-layout.css` (id: `v25CompactGroupLayout`) — 그룹형 작업 화면: 기능·이벤트는 유지하고 간격과 카드의 시각적 위계만 조정
- 012 `scripts/012-core-app.js`
- 012b `scripts/012b-timeline-subevents.js` (id: `coreTimelineSubeventsFix24Script`, v4.0.0 3차 분리 — 012 직후 · 014 앞) — 원래 012 끝의 fix24 타임라인 세부 사건 IIFE(약 20.9KB)를 그대로 옮긴 파일. 세부 사건 표시/추가/수정/삭제/댓글·연결·PDF 블록.
- 013 `styles/013-fix24-timeline-order-styles.css` (id: `fix24TimelineOrderStyles`) — .timelineSortNotice
- 014 `scripts/014-timeline-manual-sort.js`
- 015 `scripts/015-timeline-diary-bulk.js`
- 016 `styles/016-fix24-round3-selection-styles.css` (id: `fix24Round3SelectionStyles`) — #bulkSelectBar.memoBulkMode
- 017 `scripts/017-fix24-round3-selection-cancel.js`
- 018 `styles/018-fix25-hierarchy-sort-hotfix-style.css` (id: `fix25HierarchySortHotfixStyle`)
- 019 `scripts/019-fix25-hierarchy-sort-hotfix-script.js` (id: `fix25HierarchySortHotfixScript`) — --- 1) 잠금 번호를 4자리 고정으로 변경 ---
- 020 `scripts/020-fix25-project-list-restore.js` — fix25 hotfix: 3차 테스트 프로젝트 목록 복구
- 021 `scripts/021-fix25-manual-order-export-pdf.js` — fix25 test-3.2: manual order export + grouped PDF selection + sort but
- 022 `scripts/022-fix25-long-writing-bookmarks.js` — fix25 long writing polish + bookmarks
- 023 `scripts/023-fix25-reader-stabilization.js` — fix25 final stabilization: reader / bookmark removal / compact story i
- 024 `scripts/024-fix26-bookmark-phase1.js` (id: `fix26BookmarkPhase1`) — FIX26 phase 1: longform bookmarks rebuilt from scratch
- 025 `styles/025-fix26-writing-type-style.css` (id: `fix26WritingTypeStyle`) — .writingTypeEditor
- 026 `scripts/026-fix26-writing-type.js`
- 027 `scripts/027-fix26-story-folder-inner-sort-patch.js` (id: `fix26StoryFolderInnerSortPatch`) — FIX26: 썰/장문 폴더 내부 직접 정렬 안정화
- 028 `scripts/028-fix26-long-annotation-internal-links.js` (id: `fix26LongAnnotationInternalLinks`) — FIX26: 장문 본문 주석 + 내부 문서 링크
- 029 `styles/029-fix27-round2-styles.css` (id: `fix27Round2Styles`) — 메모장 개수 배지는 다른 프로젝트 통계 알약과 동일한 색상 유지
- 030 `scripts/030-fix27-round2-script.js` (id: `fix27Round2Script`) — 프로젝트 유형 선택 순서 고정
- 031 `styles/031-fix27-round2-feedback-styles.css` (id: `fix27Round2FeedbackStyles`) — .fanworkOriginHomeBox
- 032 `scripts/032-fix27-round2-feedback-script.js` (id: `fix27Round2FeedbackScript`)
- 033 `styles/033-fix27-project-view-mode-style.css` (id: `fix27ProjectViewModeStyle`) — #projectHome .fix27ProjectViewToggle
- 034 `scripts/034-fix27-project-view-mode-script.js` (id: `fix27ProjectViewModeScript`)
- 035 `styles/035-fix27-creative-work-large-paste-style.css` (id: `fix27CreativeWorkLargePasteStyle`) — .fix27CwPasteNotice
- 036 `scripts/036-fix27-creative-work-large-paste-final-script.js` (id: `fix27CreativeWorkLargePasteFinalScript`)
- 037 `scripts/037-fix23-source-download.js`
- 038 `styles/038-source-detail-footer-print-layout.css` — 비PDF 소스 상세: 빈 자리 없이 닫기/원본 저장/수정을 한 줄에 정렬
- 039 `scripts/039-fix23-source-footer.js`
- 040 `styles/040-fix24-diary-memo-polish-styles.css` (id: `fix24DiaryMemoPolishStyles`) — .memoQuickScratchWrap
- 041 `scripts/041-fix24-diary-memo-polish.js`
- 042 `styles/042-fix24-round1-feedback-styles.css` (id: `fix24Round1FeedbackStyles`) — 타임라인 상단 버튼: 직접 정렬 + 새 항목을 오른쪽에 붙여 배치
- 043 `scripts/043-fix24-timeline-toolbar.js`
- 044 `styles/044-fix24-round2-feedback-styles.css` (id: `fix24Round2FeedbackStyles`) — 메모 프로젝트는 항상 메모 -> 빠른 메모 순서
- 045 `scripts/045-fix24-special-tab-labels.js`
- 046 `styles/046-fix24-round4-nav-selection-styles.css` (id: `fix24Round4NavSelectionStyles`) — 이미지가 있는 카드는 선택 체크 때문에 제목을 추가로 밀지 않습니다.
- 047 `scripts/047-fix24-bulk-media-cards.js`
- 048 `styles/048-fix24-round5-feedback-styles.css` (id: `fix24Round5FeedbackStyles`) — 이미지 자료 카드는 선택 체크가 떠도 제목/날짜 위치를 전혀 밀지 않습니다.
- 049 `scripts/049-fix24-touch-tab-ghost.js`
- 050 `styles/050-fix24-round6-timeline-bulk-check-fix.css` (id: `fix24Round6TimelineBulkCheckFix`) — 고급/일반/단편 타임라인: 체크표시 높이와 겹치는 제목 주변 정보만 오른쪽으로 이동. 일기장 타임라인은 기존 배치가 정상이라 
- 051 `styles/051-fix24-round7-feature-styles.css` (id: `fix24Round7FeatureStyles`) — 일반 타임라인 선택 시 제목과 시기/순서를 한 묶음처럼 함께 이동
- 052 `scripts/052-creative-links.js`
- 053 `styles/053-fix24-final-diary-memo-fix.css` (id: `fix24FinalDiaryMemoFix`) — 일기장: 긴 파일명/URL/띄어쓰기 없는 문자열 때문에 화면 폭을 밀어내지 않도록 고정
- 054 `styles/054-fix24-memo-selected-whole-content.css` (id: `fix24MemoSelectedWholeContent`) — FIX24 마지막 보정: 메모 프로젝트 일반 메모는 선택 시 제목뿐 아니라 내용/태그/링크/작성일까지 함께 이동
- 055 `styles/055-fix24-modal-auto-center-styles.css` (id: `fix24ModalAutoCenterStyles`) — 화면을 넘는 긴 창은 위에서 시작하고, 창 자체만 스크롤합니다.
- 056 `scripts/056-fix24-modal-placement.js` — 내용 전체가 현재 화면 안에 실제로 들어오면 중앙, 조금이라도 넘치면 상단 배치.
- 057 `styles/057-fix25-privacy-scoped-trash-styles.css` (id: `fix25PrivacyScopedTrashStyles`) — .projectPrivacyBox
- 058 `scripts/058-fix25-privacy-scoped-trash-script.js` (id: `fix25PrivacyScopedTrashScript`)
- 059 `scripts/059-fix25-creative-manual-sort.js` — fix25 stable: 창작형 프로젝트 직접 정렬 (프로젝트 진입 이후에만 동작)
- 060 `scripts/060-fix25-reader-bookmark-polish.js` — fix25 reader/bookmark final polish
- 061 `scripts/061-fix25-reader-absolute-final.js` (id: `fix25ReaderAbsoluteFinal`) — fix25 ABSOLUTE FINAL: reader v3 + bookmark UI off
- 062 `scripts/062-fix26-backup-phase1.js` — FIX26 backup stabilization phase 1
- 063 `scripts/063-fix26-phase2-final-patch.js` (id: `fix26Phase2FinalPatch`) — FIX26 phase 2 final: bookmark reader / writing type flat filter / save
- 064 `scripts/064-fix26-phase2b-final-patch.js` (id: `fix26Phase2bFinalPatch`) — FIX26 phase 2b: folder-level writing type / modal padding restore / un
- 065 `scripts/065-fix26-global-draft-autosave-patch.js` (id: `fix26GlobalDraftAutosavePatch`) — FIX26: 앱 전체 편집 임시 자동저장 확장
- 066 `scripts/066-fix26-test5-corrections.js` (id: `fix26Test5Corrections`) — FIX26 5차 피드백: 읽기 주석/내부링크 레이어/본문 펼치기/새 문서 복구
- 067 `scripts/067-fix26-test6-writing-input-ux.js` (id: `fix26Test6WritingInputUX`) — FIX26 6차 개선: 본문 입력은 전체화면에서, 편집창 본문은 선택/서식 전용
- 068 `scripts/068-fix26-phase3-history-and-writing-scroll.js` (id: `fix26Phase3HistoryAndWritingScroll`) — 7차: 내용 입력하기 Enter 시 Android WebView 스크롤 점프 보정
- 069 `scripts/069-fix26-expanded-writing-android-enter-final.js` (id: `fix26ExpandedWritingAndroidEnterFinal`) — Android WebView의 contenteditable 기본 insertParagraph가 긴 본문에서
- 070 `scripts/070-fix26-expanded-writing-textarea-final.js` (id: `fix26ExpandedWritingTextareaFinal`) — 10차까지 Android WebView contenteditable의 Enter 스크롤 재배치가 남아 있어,
- 071 `styles/071-fix27-styles.css` (id: `fix27Styles`) — .memoProjectCard .projectActions .memoCountInline
- 072 `scripts/072-fix27-fanwork.js` (id: `fix27Fanwork`)
- 073 `scripts/073-mp3-exp3-global-music-handlers.js` (id: `mp3Exp3GlobalMusicHandlers`) — MP3 EXP3: 고급 프로젝트 캐릭터송 / 설정 음악 ↔ 공용 네이티브 플레이어
- 074 `styles/074-fix27-round4-hotfix-styles.css` (id: `fix27Round4HotfixStyles`) — #fix27CreativeWorksTab
- 075 `scripts/075-fix27-round4-hotfix-script.js` (id: `fix27Round4HotfixScript`)
- 076 `styles/076-creative-work-preview-styles.css` — .creativeWorkPreviewShell
- 077 `scripts/077-creative-work-preview-links.js`
- 078 `styles/078-fix27-creative-work-round5-styles.css` (id: `fix27CreativeWorkRound5Styles`) — 창작물 읽기 화면은 썰/장문·연재본 읽기 모드와 같은 틀을 사용합니다.
- 079 `scripts/079-fix27-creative-work-round5-script.js` (id: `fix27CreativeWorkRound5Script`)
- 080 `styles/080-fix27-round6-styles.css` (id: `fix27Round6Styles`) — 창작물 선택 체크표시와 제목/메타가 겹치지 않도록 텍스트 두 줄만 이동
- 081 `scripts/081-fix27-round6-script.js` (id: `fix27Round6Script`) — 1) 창작물 선택 PDF 지원
- 082 `styles/082-fix27-round7-styles.css` (id: `fix27Round7Styles`) — 선택 체크는 왼쪽에 두고 제목/날짜만 한 번 이동. 유형 배지는 제목 옆 위치 유지
- 083 `scripts/083-fix27-round7-script.js` (id: `fix27Round7Script`)
- 084 `styles/084-fix27-round71-styles.css` (id: `fix27Round71Styles`) — 제목+유형 배지를 하나의 행으로 묶어 선택 체크와 안정적으로 간격 확보
- 085 `scripts/085-fix27-round71-script.js` (id: `fix27Round71Script`) — 목록 DOM 후처리: 제목과 유형 배지를 한 줄 컨테이너로 묶는다.
- 086 `styles/086-fix27-round72-button-grid-styles.css` (id: `fix27Round72ButtonGridStyles`) — 창작물 편집/미리보기/읽기 버튼을 버튼 수에 따라 행이 깨지지 않게 고정 배치
- 087 `scripts/087-fix27-round72-button-grid-script.js` (id: `fix27Round72ButtonGridScript`)
- 088 `styles/088-fix27-round8-styles.css` (id: `fix27Round8Styles`) — 첫 이미지는 메타정보 뒤 남은 첫 페이지 공간에도 들어갈 수 있게 조금 낮게 제한
- 089 `scripts/089-fix27-round8-script.js` (id: `fix27Round8Script`)
- 090 `styles/090-fix27-round9-styles.css` (id: `fix27Round9Styles`) — 이미지 창작물 PDF는 첫 이미지가 문서 최상단에서 시작하도록 전용 레이아웃 사용
- 091 `scripts/091-fix27-round9-script.js` (id: `fix27Round9Script`)
- 092 `styles/092-fix27-late-polish-styles.css` (id: `fix27LatePolishStyles`) — #pLockPin,#pLockPinConfirm
- 093 `scripts/093-fix27-late-polish-script.js` (id: `fix27LatePolishScript`) — 잠금 설정 화면에서는 4자리 숫자를 그대로 보여 주고, 프로젝트 진입/수정 전 확인창(projectPinGateInput)은 
- 094 `styles/094-fix27-round10-final-styles.css` (id: `fix27Round10FinalStyles`) — 내부 링크 선택기의 각 소분류는 항목이 많아도 자체 세로 스크롤 가능
- 095 `scripts/095-fix27-round10-final-script.js` (id: `fix27Round10FinalScript`) — 1) 창작물 자동저장 완전 제외 - 글/이미지 창작물은 정상 저장 버튼으로만 저장 - 과거 테스트 중 남은 창작물 전용 초안도
- 096 `styles/096-fix27-project-card-favorite-style.css` (id: `fix27ProjectCardFavoriteStyle`) — 프로젝트별 즐겨찾기 / 잠금 표시는 목록형·카드형 공통
- 097 `scripts/097-fix27-project-card-favorite-script.js` (id: `fix27ProjectCardFavoriteScript`)
- 098 `styles/098-fix27-project-layout-stability121.css` (id: `fix27ProjectLayoutStability121`) — 목록형: 우측 즐겨찾기/잠금 전용 공간을 확보해서 유형 배지와 겹치지 않게
- 099 `styles/099-fix27-project-favorite-editor122.css` (id: `fix27ProjectFavoriteEditor122`) — 카드 위 즐겨찾기 버튼은 더 이상 사용하지 않음
- 100 `scripts/100-fix27-project-favorite-editor-script122.js` (id: `fix27ProjectFavoriteEditorScript122`) — 생성/수정 모달에 즐겨찾기 설정 추가
- 101 `styles/101-fix27-project-compact-layout123.css` (id: `fix27ProjectCompactLayout123`) — 즐겨찾기 영역과 일반 프로젝트가 겹치지 않도록 구분선 자체에 충분한 공간 확보
- 102 `styles/102-fix27-project-card-uniform124.css` (id: `fix27ProjectCardUniform124`) — 같은 행의 두 카드는 높이를 맞추되, 행 자체는 내용에 필요한 만큼만 사용
- 103 `styles/103-fix27-creative-work-stability-styles.css` (id: `fix27CreativeWorkStabilityStyles`) — #modalCard .fix27CwStableActions
- 104 `scripts/104-fix27-creative-work-stability-final-script.js` (id: `fix27CreativeWorkStabilityFinalScript`)
- 105 `styles/105-fix27-creative-work-unified-styles.css` (id: `fix27CreativeWorkUnifiedStyles`) — #modalCard .cwUnifiedTypeRow
- 106 `scripts/106-fix27-creative-work-unified-editor.js` (id: `fix27CreativeWorkUnifiedEditor`)
- 107 `styles/107-fix28-core-styles.css` (id: `fix28CoreStyles`) — #projectPinGateInput
- 108 `scripts/108-fix28-core-script.js` (id: `fix28CoreScript`)
- 109 `styles/109-fix30-round11-bulk-layout-fix.css` (id: `fix30Round11BulkLayoutFix`) — 일기장 타임라인 선택모드: 제목과 날짜만 체크 공간만큼 이동하고, 본문/태그/내용은 제자리에 유지합니다.
- 110 `scripts/110-fix28-bulk-serials-selectable.js`
- 111 `scripts/111-fix29-project-startup-render-stability.js` (id: `fix29ProjectStartupRenderStability`)
- 112 `styles/112-mp3-experiment-round1-style.css` (id: `mp3ExperimentRound1Style`) — .backupTrashNav
- 113 `scripts/113-mp3-experiment-round1-script.js` (id: `mp3ExperimentRound1Script`)
- 114 `styles/114-studio-main-redesign2026.css` (id: `studioMainRedesign2026`) — :root
- 115 `styles/115-music-search-and-scroll-fix.css` (id: `musicSearchAndScrollFix`) — #music .musicPage
- 116 `scripts/116-studio-music-filter.js`
- 117 `styles/117-studio-workspace-direct20260925.css` (id: `studioWorkspaceDirect20260925`) — #studioHub .studioHubGridThree
- 118 `styles/118-studio-more-inline-settings20260926.css` (id: `studioMoreInlineSettings20260926`) — #studioMore .studioSettingsGroup
- 119 `scripts/119-studio-main-redesign2026-script.js` (id: `studioMainRedesign2026Script`)
- 120 `styles/120-studio-main-followup.css` (id: `studioMainFollowup`) — Settings are available from More; remove duplicate global header.
- 121 `scripts/121-studio-main-followup-script.js` (id: `studioMainFollowupScript`)
- 122 `styles/122-studio-project-bottom-nav-round9.css` (id: `studioProjectBottomNavRound9`) — body.studioDetail #studioBottomNav
- 124 `styles/124-studio-round12-styles.css` (id: `studioRound12Styles`) — body.studioDetail #studioBottomNav
- 126 `styles/126-studio-final-project-context-styles.css` (id: `studioFinalProjectContextStyles`) — #studioBottomNav[data-project-context="yes"]
- 127 `scripts/127-studio-final-project-context-navigation.js` (id: `studioFinalProjectContextNavigation`)
- 128 `scripts/128-studio-final-back-path-repair.js` (id: `studioFinalBackPathRepair`)
- 129 `styles/129-studio-final-visual-correction20260924-b.css` (id: `studioFinalVisualCorrection20260924B`) — Keep actual player/list cards intact; only remove the large page-shape
- 130 `scripts/130-studio-final-reader-width-guard20260924-b.js` (id: `studioFinalReaderWidthGuard20260924B`)
- 131 `styles/131-studio-project-backup-and-trash-label20260925-safe.css` (id: `studioProjectBackupAndTrashLabel20260925Safe`)
- 132 `styles/132-fix19-story-folder-reader-style.css` (id: `fix19StoryFolderReaderStyle`) — 폴더명/문서 수/읽기모드를 한 헤더에 정돈하고 열기는 아래에 유지
- 133 `scripts/133-fix19-story-folder-reader.js` (id: `fix19StoryFolderReader`)
- 134 `styles/134-v29-project-card-alignment.css` (id: `v29ProjectCardAlignment`) — 프로젝트 목록의 카드형/목록형 정보 영역만 정렬. 렌더러와 이벤트는 변경하지 않음.
- 135 `styles/135-studio-v31-layout-fix.css` (id: `studioV31LayoutFix`) — v31: compact portrait preview and consistently spaced external-link ro
- 136 `styles/136-v64-corrections.css` (id: `v64Corrections`) — All content folders share the same tabbed outline, not a filled rectan
- 137 `styles/137-v66-card-only-layout.css` (id: `v66CardOnlyLayout`) — The original v61 two-column layout is intentionally untouched (fix27Pr
- 138 `styles/138-uiux1v05-styles.css` (id: `uiux1v05Styles`) — Folder/file glyphs: use the same stable SVG family as the bottom Proje
- 139 `scripts/139-uiux1v05-script.js` (id: `uiux1v05Script`) — Keep linked documents closed on entry, including categories that alrea
- 140 `styles/140-uiux1v05-flash.css` (id: `uiux1v05Flash`) — #musicList .musicTrack.uiuxMusicJumpFlash
- 141 `styles/141-uiux1v12-corrections.css` (id: `uiux1v12Corrections`) — #musicSelectionDock:not(:empty)
- 142 `styles/142-uiux1v14-styles.css` (id: `uiux1v14Styles`) — .projectMusicDetailRow[data-uiux-music-jump]
- 143 `scripts/143-uiux1v14-script.js` (id: `uiux1v14Script`)
- 144 `styles/144-uiux1v17-music-controller-final.css` (id: `uiux1v17MusicControllerFinal`) — Header: no redundant device-music heading; count sits beside refresh.
- 145 `styles/145-uiux1v22-correction.css` (id: `uiux1v22Correction`) — Keep the bottom navigation exactly at its original size/position. v21 
- 146 `styles/146-uiux1v26-story-direct-final.css` (id: `uiux1v26StoryDirectFinal`) — #modalCard .storyDirectImages .storyDirectGrid
- 147 `scripts/147-uiux1v26-story-backup-files.js` (id: `uiux1v26StoryBackupFiles`)
- 148 `styles/148-studio-breakroom-styles.css` (id: `studioBreakroomStyles`) — #studioBreakroom
- 149 **인라인 유지** `script` `#studioBreakroomScript` — 기존 휴게실 테스트 하네스가 index.html에서 <script id="studioBreakroomScript"> 원문을 직접 추출함
- 150 `styles/150-uiux1v34-breakroom-mobile-fix.css` (id: `uiux1v34BreakroomMobileFix`) — body.studioBreakroomActive #studioBottomNav
- 151 `scripts/151-uiux1v34-breakroom-routing-fix.js` (id: `uiux1v34BreakroomRoutingFix`)
- 152 `styles/152-uiux1v37-scoped-fix.css` (id: `uiux1v37ScopedFix`) — #studioBreakroom .brGame
- 153 `styles/153-creative-thread-management-styles.css` (id: `creativeThreadManagementStyles`) — Creative 썰: keyboard dismissed means project navigation must return.
- 154 `scripts/154-creative-thread-management-script.js` (id: `creativeThreadManagementScript`)
- 155 `styles/155-studio-long-preview-sticky-footer20261103.css` (id: `studioLongPreviewStickyFooter20261103`) — #modalCard>.studioLongPreviewActions
- 156 `scripts/156-studio-long-preview-sticky-footer-logic20261103.js` (id: `studioLongPreviewStickyFooterLogic20261103`)
- 157 `scripts/157-selected-export-sseol-sns-chatnovel.js`
- 158 `styles/158-sns-chat-trash-quote-polish.css` (id: `snsChatTrashQuotePolish`) — body.snsChatTrashProject #backupTrash .backupTrashNav
- 159 `scripts/159-sns-chat-trash-quote-polish-script.js` (id: `snsChatTrashQuotePolishScript`)
- 160 `styles/160-studio-creative-unification-styles.css` (id: `studioCreativeUnificationStyles`) — #studioHub .studioSnsEntrance
- 161 `scripts/161-studio-creative-unified-final.js` (id: `studioCreativeUnifiedFinal`) — Re-run the idempotent migration after all legacy data adapters have in
- 162 `styles/162-sns-overview-isolation-fix.css` (id: `snsOverviewIsolationFix`)
- 163 `styles/163-sns-chat-capture-style.css` (id: `snsChatCaptureStyle`) — .chatCaptureHeading
- 164 `styles/164-sns-chat-capture-preview-css.css` (id: `snsChatCapturePreviewCss`) — .snsChatCapturePreview
- 165 `styles/165-fix29-sns-styles.css` (id: `fix29SnsStyles`) — .snsProjectShell
- 166 `styles/166-sns-chat-novel-styles.css` (id: `snsChatNovelStyles`) — .chatModeSwitch
- 167 `scripts/167-fix29-sns-project.js` (id: `fix29SnsProject`)
- 168 `styles/168-fix29-round13-styles.css` (id: `fix29Round13Styles`) — .snsQuoteProjectGroup
- 169 `scripts/169-fix29-round13-script.js` (id: `fix29Round13Script`)
- 170 `styles/170-fix30-round14-secret-card-styles.css` (id: `fix30Round14SecretCardStyles`) — fix30 round18: 시크릿 카드 전용 내부 래퍼로 배치 고정
- 171 `scripts/171-fix30-round14-secret-card-script.js` (id: `fix30Round14SecretCardScript`)
- 172 `styles/172-fix30-round19-timeline-category-styles.css` (id: `fix30Round19TimelineCategoryStyles`) — #timelineCategoryBar
- 173 `scripts/173-fix30-round19-timeline-category-script.js` (id: `fix30Round19TimelineCategoryScript`)
- 174 `styles/174-mp3-exp3-project-music-styles.css` (id: `mp3Exp3ProjectMusicStyles`) — .projectMusicHeader
- 175 `scripts/175-studio-home-back-root2026.js` (id: `studioHomeBackRoot2026`) — The home dashboard is the only root at which Android may request exit.
- 176 `styles/176-studio-reader-width-and-theme-choices.css` (id: `studioReaderWidthAndThemeChoices`) — .studioThemeChoices
- 177 `styles/177-studio-round8-styles.css` (id: `studioRound8Styles`) — Card layout only: the memo badge is not an action button.
- 178 `scripts/178-studio-round8-script.js` (id: `studioRound8Script`)
- 179 `styles/179-studio-workspace-bottom-clearance-round10.css` (id: `studioWorkspaceBottomClearanceRound10`) — Keep the final workspace card (including its trash action) above the f
- 180 `styles/180-studio-round11-project-nav.css` (id: `studioRound11ProjectNav`) — body.studioDetail #studioBottomNav
- 182 `styles/182-studio-round14-nav-style.css` (id: `studioRound14NavStyle`) — #studioBottomNav[data-project-menu="yes"]
- 183 `styles/183-studio-round15-nav-visibility.css` (id: `studioRound15NavVisibility`) — body.studioDetail #studioBottomNav[data-project-menu="yes"]
- 184 `scripts/184-studio-authoritative-project-back-routing.js` (id: `studioAuthoritativeProjectBackRouting`)
- 185 `styles/185-studio-final-visual-polish20260924.css` (id: `studioFinalVisualPolish20260924`) — Project music: tint the page itself; do not frame the whole music scre
- 186 `styles/186-studio-authoritative-visual-fix20260924-c.css` (id: `studioAuthoritativeVisualFix20260924C`) — Project music: project colour belongs to the page, never to the #music
- 187 `scripts/187-studio-authoritative-reader-visual-guard20260924-c.js` (id: `studioAuthoritativeReaderVisualGuard20260924C`)
- 188 `styles/188-studio-selection-above-bottom-nav20260924.css` (id: `studioSelectionAboveBottomNav20260924`) — :root
- 189 `styles/189-group-external-links-v26.css` (id: `groupExternalLinksV26`) — v27: long group/folder and external-link labels never resize the card.
- 190 `scripts/190-studio-selection-above-bottom-nav20260924-script.js` (id: `studioSelectionAboveBottomNav20260924Script`)
- 191 `styles/191-v32-selected-export-layout.css` (id: `v32SelectedExportLayout`) — #selectedExportCard
- 192 `styles/192-project-folder-canonical-style.css` (id: `projectFolderCanonicalStyle`) — uiux1v02: isolated, compact one-column horizontal cards inside project
- 193 `scripts/193-v39-project-folders-and-pdf.js` (id: `v39ProjectFoldersAndPdf`)
- 194 `styles/194-v63-design.css` (id: `v63Design`) — Secret projects retain their geometry. Only the edit button is visible
- 195 `scripts/195-v63-color-picker.js` (id: `v63ColorPicker`)
- 196 `styles/196-v66-nav-icon-preserve.css` (id: `v66NavIconPreserve`)
- 197 `styles/197-v67-project-display-fix.css` (id: `v67ProjectDisplayFix`) — One-column card: the original projectHead image is the image source. A
- 198 `styles/198-v68-project-spacing-fix.css` (id: `v68ProjectSpacingFix`) — One-column card: three equal memo buttons in one row, no inherited spa
- 199 `styles/199-v70-memo-buttons-only.css` (id: `v70MemoButtonsOnly`)
- 200 `styles/200-v71-memo-date-secret-center.css` (id: `v71MemoDateSecretCenter`)
- 201 `styles/201-v72-secret-memo-card-only.css` (id: `v72SecretMemoCardOnly`) — Secret card: old v66 grid forced its content into column 2; occupy the
- 202 `styles/202-v75-memo-card-layout.css` (id: `v75MemoCardLayout`)
- 203 `styles/203-uiux1v09-corrections.css` (id: `uiux1v09Corrections`) — 1. Mini player: keep the visual width close to a music row, but make i
- 204 `styles/204-uiux1v10-corrections.css` (id: `uiux1v10Corrections`) — Match the music-row horizontal footprint while keeping the v09 vertica
- 205 `scripts/205-uiux1v10-runtime.js` (id: `uiux1v10Runtime`)
- 206 `styles/206-uiux1v13-music-dock-width-final.css` (id: `uiux1v13MusicDockWidthFinal`) — #musicPlayerCard.musicPlayerCard
- 207 `styles/207-uiux1v15-music-final.css` (id: `uiux1v15MusicFinal`) — Both floating music panels intentionally overlap the list-card footpri
- 208 `scripts/208-uiux1v15-music-final-script.js` (id: `uiux1v15MusicFinalScript`)
- 209 `styles/209-uiux1v16-music-dock-size-only.css` (id: `uiux1v16MusicDockSizeOnly`) — Size/placement only. Music routing and playback logic are intentionall
- 210 `styles/210-uiux1v18-music-controller-final-priority.css` (id: `uiux1v18MusicControllerFinalPriority`) — #musicPlayerCard.musicPlayerCard
- 211 `styles/211-uiux1v19-music-polish-final-priority.css` (id: `uiux1v19MusicPolishFinalPriority`) — floating panels: distinguish by a slightly brighter surface, not a hea
- 212 `scripts/212-uiux1v19-music-header-order.js` (id: `uiux1v19MusicHeaderOrder`)
- 213 `styles/213-uiux1v20-music-controls-center-fix.css` (id: `uiux1v20MusicControlsCenterFix`) — #musicPlayerCard.musicPlayerCard .musicControls
- 214 `styles/214-uiux1v21-layout-fix.css` (id: `uiux1v21LayoutFix`) — Story/longform editor: undo the old thumbnail-strip sizing and keep ea
- 215 `scripts/215-uiux1v36-breakroom-back-route.js` (id: `uiux1v36BreakroomBackRoute`)
- 216 `styles/216-uiux1v38-final-clearance.css` (id: `uiux1v38FinalClearance`) — Reserve only the actual fixed bottom-nav height plus a small breathing
- 217 `scripts/217-uiux1v38-final-back-route.js` (id: `uiux1v38FinalBackRoute`)
- 218 `styles/218-uiux1v40-breakroom-only-fix.css` (id: `uiux1v40BreakroomOnlyFix`) — v40: do not override html/body/.wrap/tabsec scrolling at all. Horizont
- 229 `styles/229-uiux1v51-more-gomoku.css` (id: `uiux1v51-more-gomoku`) — #studioMore .studioSettingsCompact .studioFontToggle
- 230 `styles/230-uiux1v53-breakroom-audio-pause.css` (id: `uiux1v53BreakroomAudioPause`) — #studioBreakroom .brHead
- 232 `styles/232-music-scroll-actual-final-fix.css` (id: `musicScrollActualFinalFix`) — Must be last: legacy styles below body previously overrode the earlier
- 233 `scripts/233-music-scroll-viewport-fix.js` (id: `musicScrollViewportFix`)
- 234 `styles/234-creative-sseol-styles.css` (id: `creativeSseolStyles`) — Match the working creative 썰 keyboard placement, without changing chat
- 235 `scripts/235-creative-sseol-integration.js` (id: `creativeSseolIntegration`)
- 236 `styles/236-fix-sseol-quote-and-top-button.css` (id: `fixSseolQuoteAndTopButton`) — Keep the global scroll-to-top control away from the SNS/썰 composer.
- 237 `styles/237-settings-category-ui-corrected.css` (id: `settingsCategoryUiCorrected`) — #projectSettings .settingsMainHeader
- 238 `scripts/238-settings-category-ui-corrected-logic.js` (id: `settingsCategoryUiCorrectedLogic`)
- 239 `styles/239-story-category-layout2026.css` (id: `storyCategoryLayout2026`)
- 240 `scripts/240-story-category-layout-logic2026.js` (id: `storyCategoryLayoutLogic2026`)
- 241 `styles/241-serial-unified-layout2026.css` (id: `serialUnifiedLayout2026`)
- 242 `scripts/242-serial-unified-layout-logic2026.js` (id: `serialUnifiedLayoutLogic2026`)
- 243 `styles/243-character-serial-refine2026.css` (id: `characterSerialRefine2026`) — #projectCharacters #characterGroupManageBar
- 244 `scripts/244-character-serial-refine-logic2026.js` (id: `characterSerialRefineLogic2026`)
- 245 `styles/245-unified-media-filters2026.css` (id: `unifiedMediaFilters2026`)
- 246 `scripts/246-unified-media-filters-logic2026.js` (id: `unifiedMediaFiltersLogic2026`)
- 247 `styles/247-settings-group-manager-button-sizing2026.css` (id: `settingsGroupManagerButtonSizing2026`) — .settingsManagedGroupRow
- 248 `styles/248-settings-group-rows-spacing2026.css` (id: `settingsGroupRowsSpacing2026`) — #settingsGroupRows
- 249 `styles/249-reader-navigation-layout2026.css` (id: `readerNavigationLayout2026`) — #modalCard .fix26P2Reader>.readerNavigation2026
- 250 `scripts/250-reader-navigation-logic2026.js` (id: `readerNavigationLogic2026`)
- 251 `styles/251-relations-filter-row2026.css` (id: `relationsFilterRow2026`) — #projectRelations .relationsFilterRow2026
- 252 `scripts/252-relations-filter-row-logic2026.js` (id: `relationsFilterRowLogic2026`)
- 253 `styles/253-creative-works-filter-row2026.css` (id: `creativeWorksFilterRow2026`) — #projectCreativeWorks .creativeWorksFilterRow2026
- 254 `scripts/254-creative-works-filter-row-logic2026.js` (id: `creativeWorksFilterRowLogic2026`)
- 255 `styles/255-fanwork-november-layout2026.css` (id: `fanworkNovemberLayout2026`) — Opaque fixed-height lower shield masks content that continues behind t
- 256 `scripts/256-fanwork-november-layout-logic2026.js` (id: `fanworkNovemberLayoutLogic2026`)
- 257 `styles/257-november-overview-and-footer-correction.css` (id: `novemberOverviewAndFooterCorrection`) — Fanwork preview: opaque sticky actions at the viewport bottom, in docu
- 258 `scripts/258-november-overview-and-footer-correction-script.js` (id: `novemberOverviewAndFooterCorrectionScript`) — Install after all historical project-type wrappers, which previously r
- 259 `styles/259-november-stats-horizontal-scroll2026.css` (id: `novemberStatsHorizontalScroll2026`) — Keep overview counters on one line and allow horizontal swiping on mob
- 263 `styles/263-studio-music-background-tint-removal.css` (id: `studioMusicBackgroundTintRemoval`) — Keep project accent on controls; never tint the page background.
- 266 `styles/266-project-create-type-choices.css` — #modalCard .projectTypeLockNote
- 267 `scripts/267-project-create-types.js`
- 268 `styles/268-project-create-layout-polish.css` (id: `projectCreateLayoutPolish`)
- 269 `styles/269-responsive-project-and-chat-capture20261210.css` (id: `responsiveProjectAndChatCapture20261210`) — Capture preview uses the entire available modal content width, not a f
- 273 `styles/273-studio-light-palette-v200.css` (id: `studioLightPaletteV200`) — :root:not([data-mode="dark"])
- 274 `styles/274-studio-social-polish20261216.css` (id: `studioSocialPolish20261216`) — #modalCard .studioSnsLinkChoice
- 275 `styles/275-studio-character-flags20261216.css` (id: `studioCharacterFlags20261216`) — #modalCard .studioCharacterFlags
- 276 `styles/276-studio-bulk-video-character-layout20261217.css` (id: `studioBulkVideoCharacterLayout20261217`)
- 277 `styles/277-studio-dark-date-time-indicators20261219.css` (id: `studioDarkDateTimeIndicators20261219`)
- 278 `scripts/278-studio-social-resume20261219.js` (id: `studioSocialResume20261219`)
- 279 `scripts/279-studio-resume-surface20261220.js` (id: `studioResumeSurface20261220`)
- 280 `scripts/280-character-stat-graph20261220.js` (id: `characterStatGraph20261220`)
- 281 `styles/281-person-relation-viz-style20261220.css` (id: `personRelationVizStyle20261220`) — 인물관계 시각화 (2026-12-20) — 캐릭터 그룹 폴더 + 이름 pill 그래프
- 282 `scripts/282-person-relation-viz20261220.js` (id: `personRelationViz20261220`)
- 283 `scripts/283-sort-prefs-persist20261220.js` (id: `sortPrefsPersist20261220`) — 정렬 셀렉트(#settingsSort, #charactersSort 등)의 선택값을 프로젝트(db의 project.sortPr
- 285 **인라인 유지** `style` `#musicAutoScrollNotificationStyles20261221` — 기존 테스트가 getElementById("musicAutoScrollNotificationStyles20261221").textContent로 CSS 내용을 직접 검사함
- 286 `scripts/286-music-auto-scroll-notification20261221.js` (id: `musicAutoScrollNotification20261221`)
- 287 `scripts/287-pdf-export-character-extras20261221.js` (id: `pdfExportCharacterExtras20261221`)
- 288 `scripts/288-db-storage-idb20261221.js` (id: `dbStorageIdb20261221`)
- 289 `scripts/289-pdf-first-page-fit20261221.js` (id: `pdfFirstPageFit20261221`)
- 290 `styles/290-character-skill-styles20261222.css` (id: `characterSkillStyles20261222`) — .characterSkillSection
- 291 `scripts/291-character-skill-system20261222.js` (id: `characterSkillSystem20261222`)
- 292 **인라인 유지** `style` `#characterBranchProfilesStyles20261222` — 기존 테스트가 getElementById("characterBranchProfilesStyles20261222").textContent로 CSS 내용을 직접 검사함
- 293 `scripts/293-character-branch-profiles20261222.js` (id: `characterBranchProfiles20261222`) — ---------- 데이터 정규화 / 공통 스킬 해석 ----------
- 294 **인라인 유지** `style` `#characterIdentityChipsStyle20261222` — 기존 테스트가 getElementById("characterIdentityChipsStyle20261222").textContent로 CSS 내용을 직접 검사함
- 295 `scripts/295-character-identity-chips-script20261222.js` (id: `characterIdentityChipsScript20261222`) — 그룹·태그 칩 줄(상세 스택의 직접 자식 .chips)을 초상화 왼쪽 글 칸 안 이름·나이 아래로 합친다.
- 296 `styles/296-late-night-polish-v246.css` (id: `lateNightPolish246Styles20261222`) — v2.4.6: 연재본 파일 카드 펼침/접힘 + 장문·연재본 상세 창 2×2 버튼
- 297 `scripts/297-late-night-polish-v246.js` (id: `lateNightPolish246Script20261222`) — v2.4.6: 장문·연재본 상세 창 하단 [PDF/수정]·[TXT/닫기] 4버튼 정리
- 298 `styles/298-serial-foreshadow-notes20261223.css` (id: `serialForeshadowNotesStyles20261223`) — v2.5.0: 연재본 떡밥 노트(모드 탭·카드·필터·피커·회차 상세 연동) / v2.5.6: 떡밥 편집 피커 접기(details)·폴더/그룹별 묶음·안쪽 스크롤 제거 / v2.5.7: 고정 높이 박스 안쪽 스크롤(.sfPickerScroll max-height:min(340px,50vh)·overscroll-behavior:contain) + sticky 머리(.sfPickerSticky) + 그룹 2차 접기(details.sfPickGroup·details.sfCharGroup, +/^ 토글·선택 배지)
- 299 `scripts/299-serial-foreshadow-notes20261223.js` (id: `serialForeshadowNotesScript20261223`) — v2.5.0: 연재본 떡밥 노트(db.foreshadows · [회차 목록]/[떡밥 노트] · 화/캐릭터 연결 · PDF/TXT) / v2.5.6: 뿌린 화·회수한 화(화 폴더별)·관련 캐릭터(캐릭터 그룹별) 접기 피커와 summary 선택 현황 / v2.5.7: 고정 박스 안쪽 스크롤·그룹 2차 접기(기본 접힘)·검색 시 일치 그룹 자동 펼침/해제 복원·그룹 선택 수 배지·캐릭터 그룹 펼침 상태 유지 (이후 새 블록은 300번부터)
- 300 `styles/300-serial-foreshadow-selection20261223.css` (id: `serialForeshadowSelectionStyles20261223`) — v2.5.1: 떡밥 노트 선택모드(선택 테두리 · 22px ✓ 좌상단 · 내용 고정)
- 301 `scripts/301-serial-foreshadow-selection20261223.js` (id: `serialForeshadowSelectionScript20261223`) — v2.5.1: 떡밥 노트 선택모드(길게 탭 선택 · 하단 바 PDF 내보내기/선택 삭제/상태 변경 · 탭 전환/뒤로가기 해제)
- 302 `styles/302-studio-workspace-resume20261223.css` (id: `studioWorkspaceResumeStyles20261223`) — v2.5.2: 앱 복귀 시 활성 작업공간 상세 화면 페인트 강제(.studioResumePaint)
- 302 `scripts/302-studio-workspace-resume20261223.js` (id: `studioWorkspaceResumeScript20261223`) — v2.5.2: 작업공간 상세 화면(개별 타임라인·인물관계·떡밥 노트 등) 복귀 빈 화면 복구 · 마지막 화면/모드 복원
- 303 `styles/303-setting-linked-characters20261223.css` (id: `settingLinkedCharactersStyles20261223`) — v2.5.3: 설정 상세 '연동 캐릭터' 섹션(이름·참조 맥락·작은 [프로필] 버튼 · 복귀 버튼)
- 303 `scripts/303-setting-linked-characters20261223.js` (id: `settingLinkedCharactersScript20261223`) — v2.5.3: 설정 상세 코멘트 위 연동 캐릭터 표시(raceId·regionId·classificationId·commonSkills·분기 공통 스킬·linkedIds) + [프로필] → 캐릭터 상세·설정 복귀 / v2.5.4: 같은 매칭으로 설정 PDF(단일·프로젝트·선택 항목)·TXT 내보내기에 '연동 캐릭터' 섹션(0명 숨김·코멘트 앞)
- 304 `styles/304-setting-character-sync20261224.css` (id: `settingCharacterSyncStyles20261224`) — v2.5.5: 설정 작성·수정 창 '연동 캐릭터' 선택 칸(체크 목록·검색·분기 스킬 배지) / v2.5.6: 문서 링크처럼 접힌 details·캐릭터 group별 묶음·안쪽 스크롤 제거 / v2.5.7: 고정 높이 박스 안쪽 스크롤(.settingCharSyncScroll max-height:min(340px,50vh)·overscroll-behavior:contain) + sticky 머리(.settingCharSyncSticky) + 그룹 2차 접기(details.settingCharSyncGroup, +/^ 토글·선택 배지)
- 304 `scripts/304-setting-character-sync20261224.js` (id: `settingCharacterSyncScript20261224`) — v2.5.5: 설정 ↔ 캐릭터 양방향 연동(종족·지역·분류·스킬 commonSkills·기타 linkedIds 양방향 · 체크 해제 시 기존 연결만 비움 · 분기 스킬 보존 · 캐릭터 상세 연결 설정 노출) / v2.5.6: '연동 캐릭터' 접기 피커·캐릭터 그룹(characterGroups 순서 → 이름순 → 그룹 없음) 묶음·summary 선택 현황 / v2.5.7: 고정 박스 안쪽 스크롤·그룹 2차 접기(기본 접힘)·검색 시 일치 그룹 자동 펼침/해제 복원·그룹 선택 수 배지
- 305 `styles/305-long-sentence-vault20261224.css` (id: `longSentenceVaultStyles20261224`) — v2.6.0: 장문 [장문 보관함] | [문장 보관함] 전환 탭 · 분류 필터 pill · 검색/정렬 · 구분선 카드 · 상세 · 원본 장문/캐릭터 2차 접기 피커(고정 박스 max-height:min(340px,50vh) 안쪽 스크롤 + sticky 검색) · 본문 선택 플로팅 [문장 보관함에 담기] · v2.6.3: 문장 보관함 길게 탭 선택모드(✓ 배지 없이 var(--theme) outline · 하단 바 문장 전용) · v2.7.1: 장문 상세(`.svSelectableBody`)·읽기(`.svSelectableArticle`) 본문과 하위 요소에만 `user-select:text` 허용, 버튼/안내문/다른 화면은 `none` 유지 · v2.7.2: 플로팅 버튼을 2×2 스티키 푸터 위로 띄우는 `.svFloatPick.svFloatAboveFooter`(--sv-footer-h,132px)
- 305 `scripts/305-long-sentence-vault20261224.js` (id: `longSentenceVaultScript20261224`) — v2.6.0: db.sentenceVault 데이터 규격/정규화 · 문장 보관함 CRUD(휴지통 경유) · 원본 장문(sourceStoryId) 이동/돌아가기 · 관련 캐릭터 [프로필] · 장문 상세/읽기 본문 선택 담기 · 목록/프로젝트/선택 항목 PDF·TXT · 302 복귀 보호 연동 · v2.6.3: 문장 보관함 길게 탭 선택모드(공용 bulkSelection kind sentenceVault · 휴지통 삭제 · 뒤로가기/필터/검색/정렬/탭 전환 시 해제) · v2.7.1: 장문 상세 본문에 `svSelectableBody` 클래스 부여 · 선택 감지(`svFindSelectionRoot`)를 선택 허용한 장문 상세/읽기 본문으로 한정 · v2.7.2: touchstart preventDefault 제거(touchend에서 담기 실행·합성 click 중복 가드) · 선택 해제/모달 닫힘/화면 이탈 시 즉시 숨김(MutationObserver·closeModal·hashchange·visibilitychange) · 푸터 높이만큼 버튼 위치 보정
- 306 `styles/306-media-and-story-select-v261.css` (id: `mediaStorySelectV261Styles20261224`) — v2.6.1: 장문 보관함 선택모드(outline만, ✓ 배지·밀림 없음) · 이미지 확대 뷰어(전체 화면·핀치/더블탭/+·-·초기화·드래그·이전/다음·한 장 저장) · 이미지·동영상 상세 하단 3버튼 한 줄 · 동영상 초반 프레임 썸네일 · 자동재생 안내 · v2.6.2: 확대 뷰어 다크(어두운 배경)/라이트(밝은 배경) 테마 토큰 · 줌 바 초기화 한 줄(nowrap) · v2.6.3: 좌우 스와이프 이미지 전환(따라오기 피드백·플릭·경계 저항·핀치 취소)
- 306 `scripts/306-media-and-story-select-v261.js` (id: `mediaStorySelectV261Script20261224`) — v2.6.1: 장문 보관함 길게 탭 선택모드(휴지통 삭제·뒤로가기/탭 전환 해제, 문장 보관함 비충돌) · 이미지 확대 뷰어/개별·전체 저장(Android MediaStore 브리지+폴백) · 동영상 3분·180MB 제한·상세 자동재생(거부 시 음소거 폴백+소리 켜기)·초반 프레임 썸네일 생성/기존 영상 목록 1회 보완 · 동영상 상세 3버튼 한 줄 · v2.6.2: 모달 닫기/전환(닫기·배경·뒤로가기·수정·다른 모달) 시 동영상 pause·muted·currentTime=0·src 제거·load 완전 정지 · v2.6.3: 확대 뷰어 좌우 스와이프(100%에서 좌→다음·우→이전, 세로/작은 스와이프 유지, 확대 시 팬 유지, 핀치 시 취소)
- 307 `styles/307-unified-select-mode20261225.css` (id: `unifiedSelectModeStyles20261225`) — v2.6.4: 창작소 전체 선택모드 통일(문장 보관함 디자인: ✓ 배지 없음 · var(--theme) 2px outline + 테마 7% 옅은 배경 + 안쪽 1px 테두리 · 선택해도 글자/내용 이동 없음)
- 308 `styles/308-org-rank-characters20261225.css` (id: `orgRankCharactersStyles20261225`) — v2.7.0: 조직도 계급별 캐릭터 연동 — 계급 편집 창 캐릭터 피커(접기 details · 그룹 2차 접기 · 고정 박스 안쪽 스크롤 `.orgRankCharScroll` max-height:min(340px,50vh)·overscroll-behavior:contain · sticky 머리 · 접힌 상태 선택 칩) · 조직도 상세 계급 카드 캐릭터 목록(`.orgRankCharRow` — 설정 상세 연동 캐릭터 303과 같은 이름 + [프로필] 디자인) · 복귀 버튼(`.orgProfileReturnBtn`)
- 308 `scripts/308-org-rank-characters20261225.js` (id: `orgRankCharactersScript20261225`) — v2.7.0: 조직도 계급별 캐릭터 연동(`db.relations.rankCharacterIds[i]` · 관계/조직도 입력·수정 창 계급마다 캐릭터 선택 피커 · 상세 '구조' 이름+[프로필] → '← 조직도로 돌아가기' 스크롤 위치 복귀 · PDF(pdfMetaRows)/TXT(itemText) 계급별 캐릭터 이름 0명 숨김 · 조직도 문서 linkedIds 유지)
- 309 `styles/309-project-global-search20261225.css` (id: `projectGlobalSearchStyles20261225`) — v2.8.0: 프로젝트 내 전체 검색 — 작업 공간 탭 '빠른 메모' 바로 아래·'문서 작업' 바로 위 한 줄 검색란 `.projSearchBar` · 분류별 결과 카드(`.pgsResultsCard` · `.pgsGroupHead` 아이콘+분류명+`· N개`+대표 제목+› · `.pgsItem` 제목+문맥 스니펫 · `.pgsMark` 하이라이트) · 테마 토큰만 사용(다크/라이트 자동)
- 309 `scripts/309-project-global-search20261225.js` (id: `projectGlobalSearchScript20261225`) — v2.8.0: 프로젝트 내 전체 검색(`window.csProjectGlobalSearch`) — 현재 프로젝트 소속만(다른 프로젝트·휴지통 제외) · 설정·캐릭터·장문·썰·연재본·문장 보관함·떡밥 노트·관계도·타임라인·개별 타임라인·빠른 메모·이미지·동영상·소스파일 · 다중 키워드 AND/대소문자 무시 · 분류 접기/펼치기(10건 이하 자동 펼침) · 항목 탭 → 기존 상세 함수 · 검색어 유지/프로젝트 전환 초기화 · index.html에서 308 뒤 · 307 스타일시트는 마지막 유지
- 310 `styles/310-backup-and-permissions20261225.css` (id: `backupAndPermissionsStyles20261225`) — v2.9.1: `.backupMainCard` 공용 스타일(더보기 백업 화면 `#studioBackupCard` + 블로그 내부 모달 `#blogBackupCard` 가 같은 디자인 · 백업 저장 위치/전체·블로그 백업 카드 · 폴더 아이콘·연결 체크·저장 폴더 변경·안내문 · 복원 파일 목록/최신 배지) · 인라인 진행/결과 박스(`.sbInlineStatus` active/done/error · 진행 막대 `.sbInlineBar`) · 첫 실행 권한 설정 화면(`.permOnboarding` · 3항목 상태 배지·액션 버튼·시작하기/나중에 하기) · 휴지통/프로젝트 휴지통 제목 아래 여백(`#trash .trashHeader{margin-bottom:13px}`) · 테마 토큰만 사용(다크/라이트 자동)
- 310 `scripts/310-backup-and-permissions20261225.js` (id: `backupAndPermissionsScript20261225`) — v2.9.1: 백업 및 복원 개편(`window.csBackupV290/V291`) — 더보기 백업 화면은 `백업 저장 위치`+`전체 백업`만(블로그 백업 카드 제거) · 블로그 내부 `블로그 백업 & 복원` 모달은 같은 카드 디자인 + `listBackupFiles('blog')` 최신 우선 복원·`파일에서 직접 선택`(v2.9.0 블로그 ZIP 형식)·기존 JSON 복원 · 전체/블로그 백업 완전 분리(`studioBlogBackupData/Snapshot` · 블로그만 덮어쓰고 일반 데이터 보존 · 일반 복원은 블로그 보존) · `백업하기` 진행/결과는 버튼 바로 아래 인라인, `복원하기` 진행/결과는 복원 창 목록 자리에 표시 · 폴더 미연결 시 안내+폴더 선택 · 첫 실행 권한 설정(음악/오디오 · 알림 · 백업 폴더, 첫 설치 1회만·다시 열기 버튼 없음) · index.html에서 309 뒤 · 307 스타일시트는 마지막 유지
- 311 `styles/311-branding-v293.css` (id: `brandingV293Styles`) — v2.9.3: 창작소 대표 이미지(유리 초승달 & 별빛) 홈 상단 `.studioLogo` 로고 — 다크 모드 `img/brand/logo-dark-home.png` · 라이트 모드 `img/brand/logo-light-home.png` 즉시 자동 전환(`:root[data-mode="dark"]` 분기) · 둥근 모서리 타일(`border-radius:12px`) · `object-fit:contain` · index.html에서 310 뒤 · 307 스타일시트는 마지막 유지
- 312 `styles/312-settings-v300.css` (id: `settingsV300Styles`) — v3.0.0: 설정 2탭([세계관 설정]|[기본 설정] · 탭별 분류 칩) · 공용 접기 피커(2차 접기·고정 박스 안쪽 스크롤·sticky 머리·선택 배지) · 설정 상세 연동 지역/연동 문화·연동 법칙 섹션 · 캐릭터 상세 직업·특수 섹션 · 전역 검색 분류 배지(pgsTypeBadge) · index.html에서 311 뒤(307 스타일시트는 마지막 유지)
- 312 `scripts/312-settings-v300.js` (id: `settingsV300Script`) — v3.0.0: 문화·법칙(`linkedRegionIds[]`)↔지역(`linkedCultureIds[]`/`linkedLawIds[]`) 양방향 연동 · 캐릭터 `jobIds[]`(직업 복수)·`specialIds[]`(특수: 가호·패시브·버프, commonSkills와 분리) ↔ 직업/특수 설정 양방향 · 설정 편집 연동 지역/문화/법칙 피커 · 캐릭터 편집 직업/특수 피커 · 상세 연동 섹션([열기]·돌아가기 복귀) · 캐릭터 상세 직업·특수 섹션 · PDF/TXT(설정 분류·연동 지역/문화/법칙·직업/특수·프로젝트 PDF 탭 구분선) · 설정 상세 열기 시 탭 자동 전환 · index.html에서 310 뒤
- 313 `scripts/313-backup-safety-v303.js` (id: `backupSafetyV303Script`) — v3.0.3→v3.0.4: 백업·복원·저장 안전성 보강(`window.csBackupV303`) — 첨부 파일 전수 수집·누락 시 백업 실패·참조만 남은 항목 구분 · 검증 매니페스트(`_backupManifest`) · 네이티브 ZIP 작성/완료 대기 · 복원 전 안전 백업(전체·블로그 상대 스코프 보호) · `csRestoreReady` 핸드셰이크 · 전체 ZIP 복원 롤백·저장 확인 · 기존 JSON 복원 보호 · 잔존 임시 백업 복구 호출 · index.html에서 312 뒤
- 314 `scripts/314-fantasy-dict-data20261226.js` (id: `fantasyDictData20261226`) — v3.0.13: 판타지 사전 1·2·3·4·5·6·7·8·9차 시드 데이터(`window.StudioFantasyDictData`, version 9 · seed `2026-12-26-v9`) — 6분류 × 120개 = 720개 항목(1차 48 + 2차 48 + 3차 48 + 4차 96 + 5차 96 + 6차 96 + 7차 96 + 8차 96 + 9차 96)(id·name·alias·category·origin·tags·summary·hook·relatedIds) · 다음 차수에는 이 배열에 항목만 추가하면 검색·필터·랜덤·양방향 연동 자동 · index.html 마지막 스크립트(313·307 뒤)
- 315 `scripts/315-fantasy-dict20261226.js` (id: `fantasyDictScript20261226`) — v3.0.7: 판타지 사전 UI/로직(`window.StudioFantasyDictionary`) — 도구함 카드에서만 열기(더보기 중복 메뉴 제거) · 랜덤 결과 상자 ✕ 닫기(#fdRandomClose) · 닫으면 도구함 복귀(`StudioToolbox.open`) · 통합 검색(이름·별칭·출처·태그·본문) · 분류 칩 · 랜덤 소재 뽑기 · 즐겨찾기(localStorage) · 정방향 relatedIds + 역방향 자동 연동 · 상세 히스토리/뒤로가기 · 302 복귀 보호용 `.wrap > .tabsec` · index.html 마지막(314 데이터 뒤)
- 315 `styles/315-fantasy-dict20261226.css` (id: `fantasyDictStyles20261226`) — v3.0.7: 판타지 사전 스타일 — 창작소 다크/라이트 토큰(--card·--line·--theme·--ink·--muted·--soft) · 분류 배지·검색/칩/랜덤 상자·카드 2열·상세/연결 소재/이동 경로 · index.html에서 311 뒤·307 앞(307 스타일시트는 마지막 <link> 유지)
- 316 `scripts/316-name-gen-data20261226.js` (id: `nameGenData20261226`) — v3.0.13: 이름 및 명칭 생성기 데이터(`window.StudioNameGenData`) — 6유형(person 인물·country 국가·region 지역·org 조직·weapon 무기·skill 스킬) × 4분위기(east 동양풍·west 서양풍·fantasy 판타지풍·scifi SF풍) = 24칸 · 칸마다 앞 65 × 뒤 65 = 4,225조합(기존 55+55 유지 + 앞 10·뒤 10 추가) · 총 101,400조합 · 각 항목 `{ t, m }`(표기·뜻) · 칸별 구분자(sep) · `combinationCount()` · index.html에서 315 뒤·317 앞
- 317 `styles/317-name-gen20261226.css` (id: `nameGenStyles20261226`) — v3.0.9: 이름 및 명칭 생성기 스타일 — 창작소 다크/라이트 토큰(--bg·--card·--soft·--line·--ink·--muted·--theme·--themeInk) · 패널·유형 칩 가로 스크롤·분위기 2×2 그리드·결과 4행(이름+뜻+복사/별)·상태 문구·하단 전체 너비 `이름 다시 생성` · 찜 목록/배지/빈 상태 · `position:fixed` 미사용(302 복귀·transform 충돌 방지) · index.html에서 315 뒤·307 앞(307 스타일시트는 마지막 <link> 유지)
- 317 `scripts/317-name-gen20261226.js` (id: `nameGenScript20261226`) — v3.0.10: 이름 및 명칭 생성기 UI/로직(`window.StudioNameGenerator`) — 도구함 카드(`namegen`, 단색 ✎)에서만 열기 · 유형 6×분위기 4 전환 · 4개 중복 없는 생성 · 중복 방지 강화(유형:분위기별 최근 전체 이름 최대 40개 롤링 이력 제외 · 한 회차 4개 안에서 앞/뒤 어근 중복 금지 · 직전 회차 앞/뒤 어근 회피 및 후보 부족 시 단계적 완화·오래된 이력부터 비움) · 이름+뜻(`앞.m · 뒤.m`) 표시 · 복사(navigator.clipboard → textarea 폴백 + 상태 문구) · 찜 토글(localStorage `creativeStudioNameGenFavorites_v1`) · 찜한 이름 보기(개별 복사/삭제/전체 비우기/빈 상태) · Android 뒤로가기(찜 보기→생성기→도구함) · 302 복귀 보호용 `.wrap > .tabsec` · `studioResumeRepair` 재그리기 · index.html에서 316 뒤(마지막 스크립트)
- 318 `styles/318-project-motion20261226.css` (id: `projectMotionStyles20261226`) — v3.1.0: 창작 프로젝트 전용 모션 스타일 — body.pm-scope(창작 프로젝트 내부 활성 시에만)와 #modal.pm-modal 범위로만 적용 · pm- 접두사 클래스/keyframes(진입·탭·카드 순차·모달·선택모드 바·즐겨찾기 팝·능력치 육각 그래프 확장·인물관계도 노드/연결선·새 글 등장) · opacity+미세 transform만(4~8px·0.985/0.99·0.98) · prefers-reduced-motion:reduce 즉시 종료 · body.pm-paused 중지 · fixed 컨테이너에 transform 없음
- 318 `scripts/318-project-motion20261226.js` (id: `projectMotionScript20261226`) — v3.1.0: 창작 프로젝트 전용 모션(`window.csProjectMotion`) — studioCreativeType(advanced/general/short/fanwork) && #projectView 표시 중에만 body.pm-scope/#modal.pm-modal · 다른 화면 이동 시 전용 클래스·타이머·pm-modal 즉시 해제 · safeTarget(고정 자손 없는 대상)로 302 복귀 보호와 충돌 방지 · 프로젝트 진입/개요↔작업공간/작업공간 진입·뒤로/내부 탭 패널 표시 감지(300ms 스코프 동기화) · 최초 1회만 카드 순차 등장(stagger) · 능력치 그래프·인물관계도·새 채팅/썰 메시지 모션 · 백그라운드 시 정리·복귀 후 1.2s 억제·채팅소설 캡처 중 일시 중지
- 319 `styles/319-music-search-field20261226.css` (id: `musicSearchFieldFix20261226`) — v3.1.0: 음악 검색창 핀셋 수정 — #music .musicSearchField(44px 단일 둥근 래퍼) 안 input[type=search]의 테두리·외곽선·그림자·배경·min-height(46px)·appearance 제거, height:100%로 래퍼와 일치, 포커스 표시는 래퍼 :focus-within에만 표시(다크·라이트 동일)
- 319 `scripts/319-project-notification-open20261226.js` (id: `projectNotificationOpenScript20261226`) — v3.1.0: 프로젝트 알림 탭 → 프로젝트 개요 이동(`window.csProjectNotificationOpen` / `window.openAlarmProjectFromNotification(id,{tab})`) — projectId로 프로젝트 찾아 openProject(잠금은 기존 번호 확인을 기다림) 후 개요 탭 활성화, 같은 프로젝트가 작업 공간에 열려 있으면 개요로 복귀, 삭제된 프로젝트는 모달·프로젝트 닫고 홈 폴백, diary-schedule·예전 메모/캘린더 소유 알림은 기존 처리로 위임
- 320 `scripts/320-creative-export20261226.js` (id: `creativeExportScript20261226`) — v3.1.5: 프로젝트별 창작 데이터 ZIP 내보내기(`window.studioCreativeExport` / `window.csCreativeExport`) — 현재 열린 창작 프로젝트(advanced/general/short/fanwork)의 지원 창작 데이터 전수(설정·캐릭터·관계도·조직도·캐릭터 관계·타임라인·개별 타임라인·장문·연재본·떡밥 노트·문장 보관함·썰)를 PC 웹(docs/app.js)과 같은 `creative-studio-import` v1 ZIP(`data.json`) 규격으로 직렬화 · 앱 내부 id 참조를 프로젝트 내 고유 key로 매핑(linkedIds·linkedCharNotes·raceKey/regionKey/classificationKey/jobKeys/specialKeys/specialGradeMap/commonSkills·branchProfiles·rankCharacterKeys·relatedCharacters·relatedEventKey·sourceStoryKey·plantedSerialKeys/resolvedSerialKeys/relatedCharacterKeys·members) · 프로젝트 개요 '최근 문서' 2줄 버튼(창작 데이터 내보내기 | 창작 데이터 가져오기 / 작업 공간으로 이동 ›) 스타일 주입 · 파일명 `<프로젝트>_창작데이터_<YYYYMMDD>.zip`을 `appSaveBlob`(Android `saveDataUrl`)으로 저장 · 0개 안내 · 완료 요약 alert · 전체 백업/블로그 백업/SAF 백업 로직과 완전 분리
- 321 `scripts/321-project-backup-export-v317.js` (id: `projectBackupExportScript20261227`) — v3.1.7: 프로젝트 내부 하단 '백업' 화면에서 프로젝트 내보내기(창작 데이터 내보내기/가져오기 · TXT/PDF · 선택 항목 PDF)와 백업 및 복원 카드를 한 화면에 함께 표시(`window.csProjectBackupExportV317`) · 프로젝트 밖에서는 기존처럼 백업 및 복원만 표시
- 322 `styles/322-org-relation-chart20261227.css` (id: `orgRelationChartStyles20261227`) — v3.1.14: 조직도 내부 관계도 스타일(307 선택모드 CSS는 마지막 링크 유지) — 개별 인물관계 그래프(281)와 같은 비율(선 1.3px · 점선 6 4 · 캡슐 테두리 1.2px·rx 8 · 이름 10px/800) · 다크/라이트 화살표 색(--rc-red/blue/green) · 360px 모바일 · 모션 없음
- 322 `scripts/322-org-relation-chart20261227.js` (id: `orgRelationChartScript20261227`) — v3.1.14: 조직도 상세 '구조' 아래·'코멘트' 위 '내부 관계도'(`window.csOrgRelationChart` / `rc*` 전역 함수) — r.relationCharts(복수 관계도 · 인물 최대 14명 · 8명 기준 원형 대칭 배치·viewBox 높이 동적 확장 · 관계 화살표 직선/점선·방향·빨강/파랑/초록·설명(표 위 미표시)·같은 쌍 quadratic Bézier 곡선 오프셋 · 하단 목록 수정/삭제) · 기존 조직도 호환 · persist/전체 백업 보존
- (추가) 322 `styles/322-org-relation-chart20261227.css` · `scripts/322-org-relation-chart20261227.js` — v3.1.14: 조직도 내부 관계도(최대 14명 · 15명 차단 · 14명 = 상2+좌5+우5+하2) · 개별 관계도(281·282) 비율 준수 · index.html 마지막 로드


- (추가) 318/319 — v3.1.0: 창작 프로젝트 전용 모션(318 CSS/JS) · 음악 검색창 단일 둥근 박스 수정(319 CSS) · 프로젝트 알림 탭 → 프로젝트 개요 이동(319 JS, Android ProjectAlarm/MainActivity 연동)
- (수정) 281/282 `person-relation-viz` — v2.6.4: 중심 인물 중앙 카드 + 좌우 관계 카드 열(`이름 | 관계라벨`) + 직각(ㄱ자) 꺾임 연결선 · 실선/점선(`lineStyle`) · 카드가 많으면 그래프 컨테이너 안쪽 세로 스크롤
- (추가) 320 `scripts/320-creative-export20261226.js` — v3.1.5: 프로젝트별 창작 데이터 ZIP 내보내기(PC 웹 ↔ 앱 왕복 편집, 전체 백업과 분리) · `extras/creative-import.js` 호환 필드 복원(linkedIds 키→id · linkedCharNotes · classificationKey)
- (수정) `extras/creative-import.js` — v3.1.6: 창작 데이터 가져오기에 '기존 항목 덮어쓰기 (PC 수정본 반영)' 모드 추가(같은 프로젝트·같은 종류 안 key 1순위 → 같은 이름 1개일 때 2순위 매칭 · 기존 id·이미지·첨부·created·favorite·order 등 앱 전용 필드 보존 · 참조 키를 기존 id로 연결 · 동명 다수는 모호함 표시 후 기본 체크 해제)
- (추가) 321 `scripts/321-project-backup-export-v317.js` — v3.1.7: 프로젝트 내부 '백업' 화면에서 프로젝트 내보내기 + 백업 및 복원 함께 표시(131 CSS의 프로젝트 전용 숨김 규칙 해제 · 창작 데이터 내보내기/가져오기 버튼을 내보내기 카드에 추가)
- (수정) v3.1.7 보드 6건: 312/304/291/293/193/320/extras/creative-import.js/docs/app.js — 특수 등급 고유 키 · 공통 스킬 그룹 아코디언 · 관계도/캐릭터 관계 왕복 보존 · 연동 문화/법칙 상세·PDF 전문 · 시크릿+잠금 수정 모달 가드

- (수정) v3.2.0 데이터 보존·PC 왕복·저장 안정성: `scripts/320-creative-export20261226.js`(프로젝트/내보내기 메타 · 영구 키 key/appId · baseUpdatedAt · 내용 해시 baseHash · `_appPreserve.fields` 앱 전용 필드/HTML/주석/북마크/첨부 ID/게시글·세부사건 메타 · 인덱스 Map 최적화) · `extras/creative-import.js`(key→appId→이름 매칭 · 동시 수정 충돌 선택 · 본문 미수정 시 HTML 유지 · `sanitizeImportedHtml` · 주석/링크 위치 재계산·unplaced 안내 · fieldPresence 빈 필드 구분 · ensurePersisted 저장 검증/롤백 검증 · 다른 프로젝트 차단) · `docs/app.js`(앱 메타 패스스루 · 분기 `_extra` · payload 메타) · `scripts/313-backup-safety-v303.js`·`scripts/310-backup-and-permissions20261225.js`·`MainActivity.java`(5-1 상태 미확인 구분 · 5-2 이번 안전 백업만 정리 `pruneSafetyBackupsNamed` · 5-3 롤백 저장 검증 · 5-4 `addZipDataUrlChunk` 스트리밍)
- (수정) v3.2.1 가져오기 모달 UX: `extras/creative-import.js` — 충돌 항목 최상단 빨간 경고 구역(⚠️ 충돌 항목 N건 · 선택 필요, #e5484d) · 헤더+스크롤 목록(#creativeImportRows)+하단 고정 액션 바([취소]/[선택 항목 가져오기], 선택 N개 · 충돌 M건 요약) · 일괄 상태 변경 기본 닫힘 `<details>` 아코디언 · 항목 카드 단일 컴팩트 카드(1줄 종류 배지·제목·상태 배지 / 2줄 충돌 선택 / 3줄 그룹·상태 2열 그리드 + 1줄 힌트) · 다크/라이트 대응 · PC 웹 `docs/app.js` 헤드 칩 설정·세계관|설정·기본 분리(docs/index.html app.js?v=26)
- (신규·수정) v3.2.2 가져오기 모달 가로 넘침·더보기 한 화면 맞춤: `styles/323-studio-more-compact20261227.css` 신규(#studioMore 전용 스코프 — 제목·카드·테마 버튼·메뉴 행 축소) · `index.html` `<link id="studioMoreCompactStyles20261227">` 추가 · `extras/creative-import.js`(가져오기 모달 셸·헤더·경고 배지·모드 라디오·목록·하단 바 `box-sizing:border-box;max-width:100%;min-width:0;overflow-x:hidden` 및 경고 배지 줄바꿈)
- (신규) 324 `styles/324-world-rank-system20261227.css` (id: `worldRankSystemStyles20261227`) — v3.3.0: 설정 · 세계관 [계급] 시스템 스타일 — 계급 편집 등급 목록(↑↓ 이동) · 캐릭터 계급 복수 선택 피커(그룹 2차 접기·짧은 설명 입력칸) · 계급 상세 등급 카드(구분선·관련 캐릭터·분기 배지·[프로필]) · 캐릭터 프로필 '내용' 위 계급 줄 · 다크/라이트 테마 규칙
- (신규) 324 `scripts/324-world-rank-system20261227.js` (id: `worldRankSystemScript20261227`) — v3.3.0: 설정 유형 '계급' — `rankName`(계급 명칭) · `rankTiers[{id,name,desc}]` 등급 목록(추가/수정/삭제/순서 이동) · 캐릭터 현재/분기 프로필 `linkedRanks[{rankId,tierId,tierName,note}]` 복수 선택(등급명 변경 자동 반영 · 캐릭터별 짧은 설명 note) · 계급 상세 등급별 관련 캐릭터 + [프로필](분기 탭 이동) · 캐릭터 상세 [현재/분기별] '내용' 위 `계급 : 등급  짧은 설명` · PDF/TXT(계급 설정·캐릭터 현재/분기)
- (수정) v3.3.0 계급 연결 패치: `scripts/238-settings-category-ui-corrected-logic.js`(세계관 설정 탭에 계급) · `scripts/312-settings-v300.js`(WORLD_TYPES 계급) · `scripts/320-creative-export20261226.js`·`extras/creative-import.js`(rankName·rankTiers·linkedRanks rankKey/note 왕복 + 가져오기 모달 깜박임 최소 수정) · `docs/app.js`·`docs/style.css`·`docs/index.html`(PC 계급 편집·미리보기·캐릭터/분기 계급 선택 + 짧은 설명 · app.js?v=27 · style.css?v=25)
- (수정) v3.3.1: `styles/324-world-rank-system20261227.css`·`scripts/324-world-rank-system20261227.js`(캐릭터 상세 계급 박스 2열 grid 정렬 · 캐릭터 PDF 계급 박스를 메타 표 아래/능력치 그래프 위로 이동 · 설정 계급 PDF 등급별 테두리 카드 · 캐릭터 편집 계급 선택을 분류 바로 위로) · `scripts/318-project-motion20261226.js`(복귀 억제 중 열린 모달에 pm-modal이 뒤늦게 붙어 입장 애니메이션이 재생되는 깜박임 수정)
- (수정) v3.3.2 공통 스킬 연결 스크롤 · 최근 피커 전수 점검 · 선택 항목 PDF: `styles/290-character-skill-styles20261222.css`(`.commonSkillPickList`에 `grid-auto-rows:max-content; align-content:start; min-height:0; overflow-y:auto; overflow-x:hidden; -webkit-overflow-scrolling:touch; touch-action:pan-y; overscroll-behavior:contain` — 그룹 아코디언 `overflow:hidden` 행 압축으로 잘려 스크롤되지 않던 문제 수정) · `styles/298`·`304`·`305`·`308`·`310`·`312`·`322`·`324` 피커 스크롤 상자 `touch-action:pan-y` 보강 · `extras/creative-import.js`(`#creativeImportRows` touch-action) · `styles/191-v32-selected-export-layout.css`·`scripts/321-project-backup-export-v317.js`(선택 항목 PDF 목록 `max-height:clamp(220px,38vh,360px)`/`clamp(260px,50vh,460px)` + 안쪽 스크롤 · 항목 행 슬림화)
- (신규) 325 `styles/325-modal-design-polish-v340.css` (id: `modalDesignPolishV340Styles`) — v3.4.0: 생성·수정 창 고급 디자인 통일(라이트/다크 토큰 · 모달 골격·헤더·라벨·입력 필드/셀렉트/텍스트영역/`.appSelectButton` 통일 · 체크박스·라디오 미변경 · 섹션 그룹핑 · 리치 에디터 · 버튼 위계) + 더보기(#studioMore) 한 화면 균형(flex space-between + clamp/dvh) + 도구함·휴게실 미세 스크롤 제거(동적 clearance/한 화면 flex) + 메모 작성 바 padding-bottom 30px. index.html 324 뒤·307(마지막 link) 앞 로드.
- (수정) v3.4.1 핫픽스(325 CSS만 최소 수정 · JS 로직 변경 0): `styles/325-modal-design-polish-v340.css` — ⑪-1 프로젝트 만들기/수정 '프로젝트 파일' 라벨 겹침/잘림 수정(`.stack:has(#pProjectFolder) > div > .meta:has(+.row)` margin-bottom 7px·line-height 1.5·overflow visible) · ⑪-2 잠금 설정 안 [힌트 설정] 버튼 콤팩트(30px/12px/8px/`flex:0 0 auto`) · ⑪-3 프로젝트 작업 공간 모달의 primary 버튼 그라데이션·테두리·글자색(`--themeInk`)·포커스 링·체크 accent를 프로젝트 테마 색 `--theme`에 연동(프로젝트 밖은 기존 라벤더 유지).
- (신규) 326 `styles/326-v342-board-ui.css` (id: `boardUiV342Styles`) — v3.4.2: 체크박스·라디오 넘침 수정(전역 18px·padding 0) · 캐릭터 프로필 탭(`.charProfileTabs`) 활성 표시 · 연재본 툴바 2줄 · 연재본 하단 2줄×3(`.csSerialSixFooter`/`.csSerialHead`) · PIN 4칸 박스(`.csPinWrap/.csPinBox`) · 블로그 별 중앙(`.studioBlogEntranceStar`) · 창작소 입력 창(`.cs342Ask*`). index.html: 325 뒤·307(마지막 link) 앞 로드.
- (신규) 325 `scripts/325-v342-board-ui.js` (id: `boardUiV342Script`) — v3.4.2: 설정 작성창 그룹 관리 보관/복귀(`#cs342EditorPark`) · 연재본 하단 버튼(`newSerial` 후처리 · `cs342DuplicateSerial`) · 캐릭터 하단 버튼 순서 · PIN 4칸 동기화 · 남은 네이티브 select 커스텀 셀렉트 승격 · `cs342Ask` 프롬프트 · 앱 글꼴 네이티브 동기화. `MainActivity.java`(onJsPrompt·다이얼로그 글꼴) · `ViewerFontActivity.java`(fontDialog 테마) 동반 수정.
- (신규) 327 `styles/327-v343-board-fix.css` (id: `boardFixV343Styles`) — v3.4.3: 잠금 설정 PIN 4+4 두 그룹 소라벨(잠금 번호 / 번호 확인)·42px 정사각 박스 · 시크릿 프로젝트 잠금 해제 창 콤팩트 4칸(44px) 가운데 정렬·안내/힌트/취소 타이트 정돈(빈 오류 칸 18px·간격 14px 제거) · 그룹/파일 카드 1줄화(`그룹 이름  갯수 [열기]` — .groupPanel flex-wrap, 헤드 flex:1·이름 ellipsis·토글 32px 콤팩트 버튼). index.html: 326 뒤·307(마지막 link) 앞 로드.
- (신규) 326 `scripts/326-v343-board-fix.js` (id: `boardFixV343Script`) — v3.4.3: 325 PIN 4칸 박스에 소라벨 `잠금 번호`(#pLockPin)·`번호 확인`(#pLockPinConfirm) 추가(MutationObserver + openModal 훅 + 240ms 보정). `MainActivity.java`(굵은 제목·버튼에도 앱 글꼴 유지 — setTypeface(tf, style) → plain Typeface+FAKE_BOLD · 버튼 바 5:5/8dp/44dp 헬퍼) · `ViewerFontActivity.java`(글꼴 유지 + 버튼 바 5:5 + EditText 11dp 라운드·13/11 패딩).

- (신규) 328 `styles/328-v345-secret-and-manage-ui.css` (id: `secretAndManageUiV345Styles`) — v3.4.5: 프로젝트 파일 안 시크릿 카드 통일(`#projectFolderArea .secretProjectCard` — 파일 밖과 같은 문구·넓은 수정 버튼·블러 썸네일 없음) · 그룹/폴더 관리 1줄 콤팩트(`.groupManagerRow`) · 홈 프로젝트 파일 관리 1줄(`#projectFolderEditList .projectFolderEditRow`) · 연재본 파일 관리 1줄+슬림 액션(`.fix28FolderManageItem`) · 이미지 자료 필터 2줄·2열 카드(`#projectImages .gallery`) · 글꼴 설정 모달(`.studioFontDialog`) · 휴지통 [휴지통 비우기] 하단 고정(`#trash .trashEmptyBottomBtn` · 블로그 `.blogTrashFooter`). index.html: 327 뒤·307(마지막 link) 앞 로드.
- (수정) v3.4.5: `scripts/193-v39-project-folders-and-pdf.js`(폴더 안 시크릿 카드 마크업을 파일 밖과 동일한 `secretProjectCard`·`secretProjectInner`·`secretProjectMessage`·`secretProjectActions`로 통일) · `scripts/058-fix25-privacy-scoped-trash-script.js`(그룹/폴더 관리 메타 `명 · 링크 N개`) · `scripts/108-fix28-core-script.js`(연재본 파일 관리 카드 1줄: 색상+이름 / N화+↑↓, 2줄 삭제·저장) · `scripts/119-studio-main-redesign2026-script.js`(더보기 글꼴 설정 인라인 아코디언 제거 → `openStudioFontSettings` 모달 · '창작소 · v3.4.5' 2곳)

- (수정) v3.4.6: `styles/328-v345-secret-and-manage-ui.css`(파일 안 시크릿 카드 높이를 일반 폴더 카드와 동일하게 — grid `clamp(88px,25%,118px)` 정사각 ::before 자리 · 같은 테두리/padding · 390px 이하 88px/8px · 설정 '그룹 관리' 행 `#settingsGroupRows>.managedGroupRow.settingsManagedGroupRow` 1행 콤팩트 · 이미지 자료 즐겨찾기 별(원형 배지 제거, ON=`var(--theme)` OFF=빈 별) · 휴지통 버튼 프로젝트 83px/홈 108px + 목록 여백 · 블로그 휴지통 `전체 삭제` 색상 통일) · `scripts/238-settings-category-ui-corrected-logic.js`(설정 그룹 관리 행을 `.groupManagerRow` 이름+메타 `N개 · 링크 N개`+[수정][삭제] 구조로, 목록 `groupManagerList`) · `scripts/119-studio-main-redesign2026-script.js`(버전 표기 v3.4.6 2곳)

- (신규) v3.5.0: `app/src/main/assets/audio/games/` — 게임 BGM 4곡(`bgm_small_moments.mp3` · `bgm_pixel_playground_2.mp3` · `bgm_pixel_playground_1.mp3` · `bgm_pixel_break.mp3`) · 효과음 6종(`sfx_pop.wav` · `sfx_powerup.wav` · `sfx_zap.wav` · `sfx_victory.wav` · `sfx_success.wav` · `sfx_gameover.wav`)
- (수정) v3.5.0: `extras/lounge/game-sfx.js`(합성 BGM → mp3 4곡 랜덤 연속 재생 · 곡 종료 시 직전 곡 제외 랜덤 · `file()` 효과음 재생) · `extras/lounge/match3/match3.js` · `extras/lounge/match3/match3.css`(3:3 → 4×4 폭발 `blast4` · 2×2 → 같은 과일 랜덤 1개 `lucky` · 이동`pop`/블록 제거`success` 효과음) · `index.html`(2048·지뢰찾기·스도쿠·오목·미니 슈팅 효과음 교체) · `extras/lounge/blockdrop/blockdrop.js`(3줄 이상 `zap` · 게임 오버 `gameover`) · `extras/lounge/linkblast/linkblast.js`(5개 이상 `zap` · 게임 오버 `gameover`) · `extras/lounge/chess/chess.js`(승리 `victory` · 패배 `gameover`) · `MainActivity.java`(`/audio/` mp3·wav Range 서빙) · `app/build.gradle` 96/3.5.0 · `scripts/119-…js` '창작소 · v3.5.0'
- (수정) v3.5.1: `extras/lounge/game-sfx.js`(게임 BGM `<audio>` 볼륨 0.30 · 효과음 파일 `wav()`/`file()` 볼륨 0.60 · 합성 효과음은 기존 밸런스 유지 · `bgmVolume()`/`sfxVolume()`) · `extras/lounge/match3/match3.js` · `extras/lounge/match3/match3.css`(4×4 폭탄 `blast4` 두 개 스왑 → 과일 종류 무관 6×6 폭발 `blast6`+이펙트 · `lucky`(🎲) + 다른 특수 아이템 스왑 → 두 스왑 칸 제외 랜덤 위치에서 상대 아이템 효과 발동 · 🎲+🎲 랜덤 2칸 제거 · 도움말 콤보 안내)
- (수정) v3.5.1: `extras/lounge/blockdrop/blockdrop.js` · `extras/lounge/linkblast/linkblast.js` · `extras/lounge/chess/chess.js`(효과음 기본 볼륨 0.6) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.5.1' 2곳)
- (수정) v3.5.2: `extras/lounge/match3/match3.js` · `extras/lounge/match3/match3.css`(재배치 `reshuffle(board)` 시 기존 특수 아이템 보존 — 아이템 증발 0 · 새 특수는 일반 과일 칸에만 생성해 기존 특수 덮어쓰기 방지 · `specialSwapPair`에 줄 특수+`blast4` 추가 · 신규 콤보 `crossBlast` = 줄 특수(↔/↕)+3:3 폭탄(💣) 스왑 → 도착 칸 기준 십자줄+3×3 폭발(7×7 클램핑) · `m3-blast3` 이펙트 · 도움말 문구) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.5.2' 2곳) · `app/build.gradle` 98/3.5.2

- (신규) v3.6.0: `extras/lounge/game-resume.js` · `extras/lounge/game-resume.css`(휴게실 공통 자동 저장·이어하기 헬퍼/모달 — `cs_lounge_save_<gameId>` v1 · `visibilitychange`/`pagehide`/`beforeunload` 저장·일시정지 · 손상/버전 불일치 JSON 방어) · `index.html`(game-resume.js/css 로드 · 2048·지뢰찾기·스도쿠·오목·미니 슈팅 자동 저장/이어하기 · 오목 난이도 쉬움/보통/어려움·2인 대전·`StudioGomokuEngine`) · `styles/229-uiux1v51-more-gomoku.css`(오목 모드/난이도 칩 `.gControls`/`.gModes`/`.gDiffs` · `.gTurnPill`) · `extras/lounge/blockdrop/blockdrop.js` · `extras/lounge/linkblast/linkblast.js` · `extras/lounge/chess/chess.js` · `extras/lounge/match3/match3.js`(게임별 저장 스냅샷·복원 · 종료/새 게임·다시 시작 시 저장 삭제) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.6.0' 2곳) · `app/build.gradle` 99/3.6.0

- (신규) v3.6.1: `scripts/327-v361-schedule-alarm-home.js` (id: `scheduleAlarmHomeV361Script`) — 스케줄(`diary-schedule:…`) 알림 탭 → 앱 첫 화면(홈) 진입(`window.openStudioHomeFromNotification` / `window.csScheduleAlarmHome`) — 열린 일정 미리보기·편집 모달 닫기 · 메모 달력 오버레이 닫기 · `studioSwitchPage('home')` · 이미 깔끔한 홈이면 재렌더 생략 · 직전 openModal rAF 뒤늦은 표시 1회 더 닫기 · `scripts/319-project-notification-open20261226.js`(diary-schedule 알림은 위임 대신 홈) · `extras/diary-integration.js`(스케줄 알림 분기에서 달력·일정 미리보기 제거 → 홈) · `ProjectAlarm.java`(`fire()` 스케줄 알림 실행 intent는 `open_studio_home=true`·`notification_type=schedule`만 — 일정 id·수정 트리거 없음 · 프로젝트 알림/알림 표시 로직 유지) · `MainActivity.java`(`captureStudioHomeIntent` · `openPendingStudioHome` — onCreate/onNewIntent/onPageFinished/onResume) · `index.html`(`scheduleAlarmHomeV361Script`) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.6.1' 2곳) · `app/build.gradle` 100/3.6.1

- (신규) v3.6.2: `styles/329-v362-opaque-sticky-footers.css` (id: `opaqueStickyFootersV362Styles`) — 앱 전체 하단 고정 버튼 바 불투명 마감(버튼 위/아래 내용 비침 0): 불투명 단색 토큰 `--v362-surface-solid`(라이트 #fbfafd / 다크 #1c1b21 = 325 모달 표면) · `.fix26StickyEditFooter` · `.detailFooter.longDetailQuadActions` · `.studioLongPreviewActions` · `.fanworkPreviewActions2026` · `.cwUnifiedActions` · `.standaloneMemoDialogActions` · 모바일 `.stack>.right:last-child` · `.readerNavigation2026`/`.longReaderFooter` · 휴지통 `[휴지통 비우기]`/`#bulkSelectBar` 불투명 보강 — `bottom:0` · `z-index:30` · `padding-bottom:10px` · 아래 64px box-shadow 확장. index.html: 328 뒤·307(마지막 link) 앞 로드. · `extras/lounge/game-sfx.js`(BGM 한 곡 재사용 `<audio>` src 교체+load+play · ended/timeupdate/error 폴백 · play() 거부 재시도/제스처 재개) · `MainActivity.java`(`assetAudioResponse` Range 정규식·416 Content-Length 0·잘못된 범위 방어) · 캐릭터 상세 계급 박스 7항(325 범용 button min-height 44·padding 9/14를 덮어 `.wrProfileRanks` padding 8/gap 6 · `.wrProfileRankRow` flex 수직 중앙 · padding 9px 12px · line-height 1.45) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.6.2' 2곳) · `app/build.gradle` 101/3.6.2

- (신규) v3.6.3: `styles/330-v363-relation-picker-org-layout.css` (id: `relationPickerOrgLayoutV363Styles`) — ① 인물 관계 상대 캐릭터 그룹형 피커 보강(322 `.rcPickLayer/.rcPickDialog/.rcPickGroup/.rcPickRow` 패턴 재사용 · `.prPickRow.is-current` 현재 선택 강조 · `.prPickCurrentBadge` '✓ 선택 중' 그룹 배지 · `.prPickDialogNoSearch` 3행 그리드 · `--prPickAccent` · 레이어 전용 라이트/다크 토큰 `--prPick*` — 런타임 인라인 `--soft`(밝은 값)와 무관하게 닫기 버튼·스크롤 영역·열린 그룹 헤더 대비 보장) ② 캐릭터 수정 `소속 / 조직` 체크 행 3단 풀폭 카드(`.relationPickerRows .relationLinkRow` grid areas "check title" "fields fields" · 18px 체크박스 수직 중앙 · `>div{display:contents}` · `>div>b` title · `>div>.stack` fields 100% · input/select/`.appSelectButton` 100% · 42px 컴팩트 패딩) ③ 하단 고정 바 ::after 불투명 확장(모든 고정 푸터 + 모바일 `.stack>.right:last-child` · static 메모 미리보기 제외 · 버튼 아래 1~2px 틈 완전 마감) ④ 오목 한 화면(`#studioBreakroom:has(.gomokuWrap)` 높이 고정 · `.brGame` 5행 grid · `.gomokuWrap` 남은 높이 + 내부 `overflow:auto` 팬 유지 · 229의 560px 바둑판 그대로). index.html: 329 뒤·307(마지막 link) 앞 로드.
- (신규) v3.6.3: `scripts/328-v363-relation-picker-org-layout.js` (id: `relationPickerOrgLayoutV363Script`) — `personRelationEditRow()` 오버라이드: 평면 `<select class="prTarget">` → 숨은 `<input type="hidden" class="prTarget">` + `.prTargetPickBtn` 트리거(상대 캐릭터명 + 그룹명, 미선택 시 `상대 캐릭터 선택`). `#prTargetPickerLayer` 그룹 아코디언 피커(`prOpenRelationTargetPicker` · `prCloseTargetPicker` · `prFilterTargetPicker` · `prToggleTargetPickerGroup` · `prSelectRelationTarget`): 그룹별 섹션+인원 수(미분류 마지막) · 기본 접힘(현재 선택 그룹 자동 펼침 + 배지) · 검색(4명 이상 · 일치 그룹 자동 펼침 · 지우면 토글 복원) · 현재 행 `✓ 선택 됨` · 탭 즉시 선택·닫힘 · Esc 닫기. 기존 `saveCharacterRelations()`/`collectInlinePersonRelations()` 저장·삭제 로직 100% 보존.
  · `scripts/324-world-rank-system20261227.js`(분기 프로필 계급 저장 수정 — `saveBranchProfile` 래퍼의 `modalClosed()` 타이밍 의존 제거: 초상화·음악이 있어 `viewDoc` 이 `getFile` 을 await 하는 동안 모달이 열려 있어 저장이 건너뛰어지던 문제 · 저장 후 `injectCharacterRankBlocks` 재주입) · `index.html`(330 CSS · 328 JS) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.6.3' 2곳) · `app/build.gradle` 102/3.6.3

- (신규) v3.6.4: `styles/331-v364-relation-btn-profile-backstack.css` (id: `relationBtnProfileBackstackV364Styles`) — ① 인물 관계 상대 캐릭터 버튼 `.prTargetPickBtn` 분리 레이아웃(`display:flex; align-items:center; justify-content:space-between; gap:10px; width:100%; padding:10px 12px` · 왼쪽 `.prTargetPickLeft` 이름 `.prTargetPickName` 본문색 `font-weight:600` + 그룹 배지 `.prTargetPickGroup` 둥근 칩 테두리/배경 · 오른쪽 끝 `.prTargetPickCaret` ▾ `flex-shrink:0` · 미선택 `상대 캐릭터 선택` · 라이트/다크 325 토큰 대비) ② 캐릭터 프로필 헤더 `.csCharNavBack` ← 버튼(스택이 있을 때만 표시 · 34px)
- (신규) v3.6.4: `scripts/329-v364-relation-btn-profile-backstack.js` (id: `relationBtnProfileBackstackV364Script`) — 캐릭터 프로필 이동 히스토리 스택 `window.__csCharNavStack`(최대 20): `viewDoc('characters', id)` 래핑으로 프로필 A 위에서 B 를 열면 A 의 `{charId, tab('current'|'branch'), scrollTop}` 를 push · `handleNativeBack`/Escape/헤더 `←`(`window.csCharacterProfileBack`)로 한 단계 pop 복귀(스택이 비면 기존처럼 모달 완전 종료) · 하위 레이어(`#prTargetPickerLayer` · `#rcCharPickerLayer` → 먼저 닫음 · `.appSelectOverlay`/`#csImageViewer` → 기존 체인) · 프로필 위 하위 모달(관계 편집·수정 등 `openModal` 래핑)은 뒤로가기 시 프로필로 복귀하고 스택 유지 · `closeModal` 래핑으로 `[닫기]`/완전 종료 시 스택 초기화 · 목록 등 직접 열기 시 스택 초기화 · 293 분기 탭/스크롤 복원(`captureContext`) 연동 · 328 버튼 구조를 `.prTargetPickLeft` + `.prTargetPickCaret` 로 분리
  · `scripts/328-v363-relation-picker-org-layout.js`(`targetButtonInner` — `.prTargetPickLeft`/`.prTargetPickCaret` 분리 마크업) · `index.html`(331 CSS · 329 JS) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.6.4' 2곳) · `app/build.gradle` 103/3.6.4

- (신규) v3.6.5: `styles/332-v365-compact-ui.css` (id: `compactUiV365Styles`, 로드 순서 331 뒤 · 307 마지막 link 앞) — ① 조직도 편집 `계급 구조 → 캐릭터 추가` 펼침 영역 정돈(내부 패딩·gap 10px · 안내글 12px/1.45/margin 0 · sticky 헤더 배경 통일 · 검색창 38px · 선택 칩·그룹 헤더 38px) ② 조직도 상세 `구조` 슬림 캐릭터 행(36px · padding 5px 6px 5px 10px · gap 5px · [프로필] 28px/12px/3px 10px · 계급 카드 헤더·간격 컴팩트) ③ `연결 문서` 컴팩트 칩(`.detailSection .chips .linkChip` min-height 0 · padding 5px 10px · radius 8px · 12px · gap 6px · line-height 1.3). CSS 전용.
  · `scripts/322-org-relation-chart20261227.js`: v3.6.5 위·아래 행 ↔ 좌우 열 곡선 규칙 — 가까운 쪽(같은 side) 바깥 괄호형 3차 Bézier(`kind='rowcol'`) · 먼 쪽 안쪽 직선 · 같은 쪽 차선/기준선/viewBox 확장 공유 · 극점 기울기 보정(`cubicExtent` minXt/maxXt) · `data-rc-bypass-kind`
  · `scripts/308-org-rank-characters20261225.js`: `relationViz` 계급 카드에 `orgRankBlock` · 래퍼에 `orgRankStack` 클래스 추가(표시 구조·데이터 그대로)
  · `scripts/238-settings-category-ui-corrected-logic.js`: v3.6.5 설정 직접 정렬 탭별 그룹 분리 — `groupInView` 항목 분류(탭) 우선·빈 그룹만 저장 분류(없으면 현재 탭) · `renderSettings` manual 일 때 `categoryGroupOrder.settings` 상대 순서 유지 · `saveGroupLinksModal` 항목 있는 그룹은 실제 항목 분류 우선
  · `docs/app.js`(PC 미리보기 동일 규칙) · `docs/index.html`(`app.js?v=28`) · `index.html`(332 CSS) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.6.5' 2곳) · `app/build.gradle` 104/3.6.5

- (신규) v3.6.6: `styles/333-v366-board-fixes.css` (id: `boardFixesV366Styles`, 로드 순서 332 뒤 · 307 마지막 link 앞) — ② 선택모드 하단 바 6열 그리드(1줄 `[취소][모두 선택하기][선택 삭제]` 2칸씩 · 2줄 `[PDF 내보내기][상태 변경]` 3칸씩 5:5 · 한쪽 숨김 시 풀폭 · `#bulkSelectAllBtn[data-cs-all-on="1"]` 강조) ③ 앱·프로젝트 휴지통 `#trashEmptyShelf`(fixed 풀폭 `var(--bg)` 불투명 선반 z-index 204 · `#trashList` 하단 여백 200/240px) · 블로그 휴지통 `.blogTrashFooter` 불투명 배경+위/아래 box-shadow 확장+`.blogTrashMain` 하단 여백.
- (신규) v3.6.6: `scripts/330-v366-detail-footer-order.js` (id: `detailFooterOrderV366Script`) — 앱 전체 6버튼 상세 푸터(`#modalCard .detailFooter`, PDF·TXT·수정·닫기 포함 6개 이상)를 DOM 순서만 바꿔 1줄 `PDF / 복제 / 수정(primary)` · 2줄 `TXT / 복사 / 닫기` 로 통일(조직도·타임라인 교정, 뒤로가기 보조 버튼은 닫기 뒤, 4버튼 장문/연재본·문장 보관함은 제외). `viewDoc`/`viewSerial`/`openModal` 래핑 + `#modalCard` MutationObserver.
- (신규) v3.6.6: `scripts/331-v366-selection-fix-allselect.js` (id: `selectionFixAllSelectV366Script`) — 선택모드 두 번 탭 버그 수정(`enterBulkSelection` 래핑으로 잔여 `bulkLongTriggered`·`bulkSuppressClickUntil` 리셋 · 길게 누른 카드 유령 click만 touchend 후 350ms 1회 무시 · touchend에서 `fix18TouchTriggered` 정리 · 설정/캐릭터/관계도 렌더 후 `decorateBulkSelectable` 보강) + 하단 선택 바 가운데 `[모두 선택하기]`/`[전체 해제]`(`#bulkSelectAllBtn`, 보이는 `[data-bulk-kind]` 카드 전체 토글, PDF는 2줄 상태 변경 옆 보존).
- (신규) v3.6.6: `scripts/332-v366-trash-shelf.js` (id: `trashShelfV366Script`) — 앱·프로젝트 휴지통 고정 [휴지통 비우기] 버튼 뒤 `#trashEmptyShelf` 불투명 풀폭 선반을 버튼 rect 기준으로 동기화(renderTrash·openBackupTrashPane 래핑 · 클릭/리사이즈/스크롤/MutationObserver).
- (신규) v3.6.6: `scripts/333-v366-project-nav-history.js` (id: `projectNavHistoryV366Script`) — 휴지통 들어가기 직전 프로젝트 화면(개요·작업 공간 허브·작업 공간 상세 subtab·하위 탭)을 스냅샷해 휴지통 뒤로가기/`[← 작업 공간]`에서 그대로 복원 후 184의 `__studioTrashReturned` 단축 플래그 정리 → 이후 `상세 → 작업 공간 → 개요 → 홈` 정상 체인.
- (신규) v3.6.6: `scripts/334-v366-doc-backstack.js` (id: `docBackstackV366Script`) — 상세 문서 연결 뒤로가기 스택 `window.__csDocNavStack`(최대 30): `viewDoc`·`viewSerial`·`svOpenDetail`·`sfOpenNoteDetail`·`ctViewEntry` 래핑 · 이전 문서 `{kind,id,scrollTop(·characters tab)}` push · `handleNativeBack`/Escape/헤더 `←`(`.csDocNavBack`) 역순 복귀 · 하위 레이어 먼저 닫기(다른 문서 위 openModal 하위 모달은 원래 문서 복귀) · `closeModal` 스택 초기화 · 캐릭터 A→B→C는 329 유지, 캐릭터→다른 종류 전환 시 329 스택을 통합 스택으로 인계.
  · `scripts/238-settings-category-ui-corrected-logic.js`: v3.6.6 직접 정렬 종료 순간 `renderSettings` 조기 반환이 058의 탭 무시 렌더로 빠지던 실제 원인 수정 — `baseRender()` 후 `.fix25OrderList`/`.categorySortNotice`가 실제로 그려졌을 때만 유지하고 아니면 탭 필터 렌더로 진행
  · `index.html`(333 CSS · 330~334 JS) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.6.6' 2곳) · `app/build.gradle` 105/3.6.6

- (신규) v3.6.9: `styles/334-v369-chat-capture-buttons.css` (id: `chatCaptureButtonsV369Styles`, 로드 순서 333 뒤 · 307 마지막 link 앞) — 채팅소설 캡쳐 미리보기 2장 이상일 때 `.snsCaptureActions.snsCaptureActionsMulti` 2열 5:5 `[해당 장면 저장] [전체 N장 저장]` + 맨 아래 풀폭 `[취소]`(grid-column:1/-1) · 360px에서도 버튼 글자 한 줄 유지(nowrap·word-break:keep-all·좌우 패딩 6px·13px) · 1장일 때는 기존 164·269 2열 `[취소] [이미지 1장 저장]` 그대로.
- (신규) v3.6.9: `scripts/335-v369-scroll-restore-and-chat-capture.js` (id: `scrollRestoreChatCaptureV369Script`, 334 스크립트 뒤) — ① 앱 전체 그룹/파일 내부 스크롤 위치 복원 `window.csV369ScrollRestore`: 항목·패널 클릭과 상세 모달 열림 시 `.groupPanelItemsScroll` 내부 `scrollTop`(키 `data-cs-scroll-key`, 예 `settings::그룹id`·`characters::그룹명`·`stories::폴더id`·`serials::파일id`) + 창 `scrollY` 스냅샷 → 모달이 열린 동안의 모든 `render*`/`svRender`/`sfRenderNotes` 재렌더와 `closeModal`(닫기·헤더 ←·뒤로가기·Escape·오버레이) 뒤에 같은 키의 새 스크롤러에 즉시 복원 · 새 항목 저장(`upsert` 새 id)·복제는 맨 위 표시 유지 위해 복원 안 함 · 화면 이동·하위 탭·설정 탭/분류 칩·그룹 접기/펼치기·검색/정렬/태그 변경·스케줄 알림 홈 진입(327)에서는 스냅샷 해제 · 329·334 뒤로가기 스택과 연동 · ② `window.showSnsChatCapturePreview` 대체: 1장 기존 버튼 유지, 2장 이상 `해당 장면 저장`(현재 인덱스 1장만 · 기존 파일명 `채팅소설_<채팅방>_NN.png` 규칙) / `전체 N장 저장`(전체) 분리.
  · `scripts/058-fix25-privacy-scoped-trash-script.js` (`groupPanelHtml` 에 `data-cs-scroll-key="${esc(section+'::'+key)}"` 추가) · `scripts/108-fix28-core-script.js` (연재본 `serialFolderPanel` 에 `data-cs-scroll-key="serials::<id>"` 추가) · `index.html`(334 CSS · 335 JS) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.6.9' 2곳) · `app/build.gradle` 108/3.6.9

- (신규) v3.7.0: `styles/335-v370-org-picker-tabs.css` (id: `orgPickerTabsV370Styles`, 로드 순서 334 뒤 · 307 마지막 link 앞) — 조직도 '내부 관계도' 탭 칩(`.rcSection .rcChartTab`) · `[+ 관계도 추가](.rcChartAddBtn)`을 325 모달 공통 버튼 규칙(44px·padding 9px 14px·13.5px·radius 11px) 위에 `#modal #modalCard` 2중 id + `!important` 로 덮어 슬림 칩으로 축소(min-height 30px · padding 0 10px · font-size 12px · radius 999px · gap 6px · 활성 탭 --theme/--themeInk · 추가 버튼 점선 테마 55%·투명 배경 · 긴 이름 `.rcChartTabLabel` 한 줄 말줄임 · 360px 이하 gap 5px·padding 0 9px).
  · `scripts/322-org-relation-chart20261227.js`: ① `captureCharPickerScroll`/`restoreCharPickerScroll` 신규 — `refreshCharPickerModal`(· 동일 상태 재열기 `openCharPicker`)의 `layer.innerHTML` 전체 교체 직전 안쪽 `.rcPickScroll` `scrollTop` + 검색창 포커스/커서를 잡아 두고 필터 반영 후 즉시·rAF 1회 더 되돌림(펼친 그룹 `charPickerState.openGroups`·검색어 `charPickerState.query` 는 기존 상태 복원 유지) · ② 탭 제목을 `<span class="rcChartTabLabel">` 로 감싸 말줄임 지원 · `csOrgRelationChart.refreshCharPickerModal` 노출.
  · `index.html`(335 CSS) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.7.0' 2곳) · `app/build.gradle` 109/3.7.0

- (신규) v3.7.1: `styles/336-v371-tap-highlight-and-swipe.css` (id: `tapHighlightSwipeV371Styles`, 로드 순서 335 뒤 · 307 마지막 link 앞) — ① `*, *::before, *::after{-webkit-tap-highlight-color:transparent!important}` 로 Android WebView 기본 파란 네모(터치 하이라이트) 전역 제거 · ② `button:not(:disabled):active` · `a:active` · `[role="button"]:active` · `.btn:active` · `summary:active` · 클릭 카드(`.projectCard` `.item` `.studioFavCard` `.studioCompactRow` `.studioBlogEntrance` `.musicTrack` `.calendarEntry` `.studioMiniPlayer`)에 은은한 눌림 피드백 — `transform` 없이 `filter:brightness(.93)` + `opacity:.88` · 다크 `brightness(1.12)` · `:active` 에서만 `transition:filter 90ms ease,opacity 90ms ease!important` · `prefers-reduced-motion:reduce` 는 전환 없음.
- (신규) v3.7.1: `scripts/336-v371-home-tab-swipe.js` (id: `homeTabSwipeV371Script`, 335 스크립트 뒤) — 홈 메인 4탭(`#studioBottomNav [data-studio-nav="home|memo|music|more"]`) 좌우 스와이프 전환 `window.csHomeTabSwipe`: 왼쪽 스와이프(`dx<0`) → 다음 탭 · 오른쪽(`dx>0`) → 이전 탭 · 양 끝 정지 · 전환은 기존 하단 탭 버튼 `.click()`(119 `switchTo`) 그대로 · 임계치 `|dx|>=60` && `|dx|>|dy|*1.4` && 터치 `<=800ms` · 모달/선택 오버레이·`input/textarea/select/contenteditable`·가로 스크롤 영역(`scrollWidth>clientWidth+2` && `overflow-x:auto|scroll`)·드래그 정렬(`.is-dragging` `[data-sort-mode]`)·멀티터치·가장자리 18px·프로젝트 열림/서브뷰(일기 캘린더·가계부·음악 선택모드·백업·휴지통)·휴게실/도구함/선택모드에서는 무시 · 모든 리스너 `passive:true`.
  · `index.html`(336 CSS · 336 JS) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.7.1' 2곳) · `app/build.gradle` 110/3.7.1

- (확장) v3.7.2: `scripts/336-v371-home-tab-swipe.js` (같은 파일 확장, `homeTabSwipeV371Script`) — 홈 4탭 스와이프 **중간 타협점**: ① `touchmove` 가로 의도 확정(`|dx|>10 && |dx|>|dy|*1.3`) 후 현재 탭 본문 컨테이너(`tabContainers`: home→`#studioHome`+`#projects` · memo→`#studioStandaloneMemo` · music→`#music` · more→`#studioMore`)만 인라인 `translateX` + `opacity` 로 실시간 이동 — 중간 탭 감쇠 저항(`dx*0.45`, 최대 ±90px, opacity 1→0.85) · 양 끝(홈 오른쪽/더보기 왼쪽) 고무줄 저항(`dx*0.16`, 최대 ±28px, opacity 1→0.94) · 세로 스크롤은 건드리지 않음. ② `touchend`/`touchcancel` — 임계치 미달·양 끝이면 `200ms cubic-bezier(.22,.61,.36,1)` 탄성 복귀 → 인라인 스타일 원복. ③ 임계치(`|dx|>=60 && |dx|>|dy|*1.4 && <=800ms`) 통과 시 기존 하단 탭 버튼 `.click()`(119 switchTo) 후 새 탭 컨테이너가 반대쪽 `±38px·opacity .25` → `0·1` 로 `230ms` 슬라이드 입장. ④ 하단 탭 버튼 직접 클릭(window capture click — 서브뷰를 먼저 닫는 document capture 리스너보다 앞서 판정)도 이전→대상 인덱스 방향으로 `±28px·opacity .4` → `0·1` `200ms` 입장(첫 로드·프로젝트/서브뷰 진입복귀는 생략). ⑤ 종료는 `transitionend` + `setTimeout(ms+60)` 폴백 후 인라인 transform/opacity/transition/will-change 를 원래 값대로 100% 복원 · 연속 스와이프/연타 시 `cancelActiveTransition()` 으로 이전 타이머·리스너·`body.csTabSliding` · 드래그 중 `body.csTabDragging` 정리 · `prefers-reduced-motion:reduce` 면 드래그·슬라이드 없이 즉시 전환. 336 안전장치(모달/입력/range/가로 스크롤/드래그 정렬/가장자리 18px/멀티터치/프로젝트·서브뷰) 그대로 유지.
- (신규) v3.7.2: `styles/337-v372-home-tab-slide.css` (id: `homeTabSlideV372Styles`, 로드 순서 336 뒤 · 307 마지막 link 앞) — `html, body{overflow-x:hidden; overflow-x:clip}` 로 슬라이드 중 가로 스크롤바·화면 흔들림 0 · `@media (prefers-reduced-motion:reduce)` 에서 탭 본문 컨테이너 transition·scroll-behavior 끔.
  · `index.html`(337 CSS · 336 JS 주석) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.7.2' 2곳) · `app/build.gradle` 111/3.7.2

- (수정) v3.7.3: `scripts/336-v371-home-tab-swipe.js` (같은 파일 확장, `homeTabSwipeV371Script`) — 홈 4탭 슬라이드 중 메모 작성 바 · 음악 미니 플레이어 위아래 들썩임/깜박임 수정: `transform`/`will-change` 가 걸린 조상은 `position:fixed` 자손의 containing block 이 되는 CSS 규격 때문에 v3.7.2 가 탭 컨테이너 자체를 움직이자 `.standaloneMemoComposer` · `#musicPlayerCard` · `.musicSelectionDock` 이 컨테이너 기준으로 옮겨졌다가 인라인 스타일 제거 순간 뷰포트로 스냅됐다. → `isFixedPosition` · `computeSlideLayers` · `slideLayers`(1회 순회 + 구조 시그니처 캐시 `layersCache`·`layersSignature`) 로 "고정 자손이 없는 최대 블록 레이어"만 슬라이드 대상(`tabContainers`)으로 고른다(메모: `.standaloneMemoHeader` + `#standaloneMemoList`, 음악: `.musicHeaderBar` · `#musicPermissionBox` · `.musicListTools` · `#musicList` · `.musicSelectionDock`, 홈 `#studioHome`+`#projects` · 더보기 `#studioMore` 는 이전과 동일하게 컨테이너 자체). 고정 하단 바는 뷰포트 제자리에 그대로 두어 Y좌표 흔들림 0 · 저항·입장 수치·안전장치·reduced-motion 그대로.
  · `index.html`(v3.7.3 주석) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.7.3' 2곳) · `app/build.gradle` 112/3.7.3
- (보강) v3.7.3: `styles/337-v372-home-tab-slide.css` — `@media (prefers-reduced-motion:reduce)` 차단 선택자에 슬라이드 레이어 자손(`#studioStandaloneMemo > *`, `#music .musicPage > *`) 추가 · 헤더 주석 갱신(새 CSS 파일 없음 · 로드 순서 그대로 336 뒤 · 307 마지막 link 앞).
- (확장) v3.8.0: `scripts/336-v371-home-tab-swipe.js` (같은 파일 확장, `homeTabSwipeV371Script`) — 홈 4탭 **실시간 2D 뷰페이저**: 드래그 중 현재 탭 본문이 손가락 dx 와 1:1(`translate3d(dx,0,0)`)로 움직이고 동시에 이동 방향 인접 탭의 실제 DOM 섹션(`tabSections`: home→`#studioHome`+`#projects`, memo→`#studioStandaloneMemo`, music→`#music`, more→`#studioMore`)이 임시 고정 스테이지 `#csTabPagerStage > #csTabPagerSheet > #csTabPagerInner`(뷰포트 전체 크기 · `pointer-events:none` · `inert` · 불투명 배경)로 옮겨져 `100%+dx`(오른쪽) 또는 `-100%+dx`(왼쪽)에서 함께 들어온다(cloneNode 없음 · 원래 부모/다음 형제/숨김 여부 기록 후 100% 원복). 양 끝은 고무줄 저항 `EDGE_RESIST=0.16` 최대 `EDGE_MAX=28`. 손 뗐을 때 임계치 `VP={FLIP_RATIO:0.23, FLICK_V:0.35, FLICK_DX:60, DURATION:240, EASE}` — 거리 `>=화면폭 23%` 또는 플릭(`>=60px && >=0.35px/ms`)이면 현재 탭 ±100% · 인접 탭 0px 로 `240ms cubic-bezier(.22,.61,.36,1)` 정착, 아니면 `200ms` 탄성 복귀. 종료(`transitionend`+타이머 폴백) 후 인접 탭 원복 → 기존 하단 탭 버튼 `.click()`(119 `switchTo`)으로 실제 전환 → 이전 탭 인라인 복원. 고정 하단 바(`.standaloneMemoComposer` · `#musicPlayerCard`)는 `computeSlideParts`/`slideParts`/`tabMoveParts` 로 모아 **자기 자신에만** `translate3d(dx,0,0)`(인라인 `!important` · z-index 180 잠시) → containing block 은 뷰포트 그대로 · Y좌표 변화 0px. 하단 탭 버튼 직접 클릭은 기존 `enterTab`(28px/0.4/200ms) 유지 · `prefers-reduced-motion` 즉시 전환 · 기존 336 안전장치 그대로.
  · `index.html`(v3.8.0 주석) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.8.0' 2곳) · `app/build.gradle` 113/3.8.0
- (보강) v3.8.0: `styles/337-v372-home-tab-slide.css` — 실시간 2D 뷰페이저 스테이지 `.csTabPagerStage`(z-index 250 · pointer-events:none) · `.csTabPagerSheet` · `.csTabPagerInner` · `body.csTabPagerActive #studioBottomNav{z-index:400!important}`(내비 항상 위) · reduced-motion 차단 선택자에 `.csTabPagerSheet`, `.csTabPagerInner > *` 추가(새 CSS 파일 없음 · 로드 순서 그대로 336 뒤 · 307 마지막 link 앞).
- (신규) v3.8.2: `scripts/339-v382-project-nav-swipe.js` (id: `projectNavSwipeV382Script`, 338 뒤 로드 · 로드 순서상 마지막 스크립트) — 프로젝트 컨텍스트 하단 메뉴 실시간 2D 뷰페이저 스와이프: `ORDER=['home','memo','music','backup']` (홈=허브 착지 개요/작업 공간 · 메모 · 음악 · 백업 · '내보내기/휴지통' trashed 액션 제외). 인접 하단 메뉴의 실제 DOM 섹션(`#projects` / `#studioStandaloneMemo` / `#music` / `#backupTrash`)을 뷰포트 전체 고정 스테이지(`#csProjNavStage` > `#csProjNavSheet` > `#csProjNavInner`, 기존 `.csTabPagerStage` 클래스 재사용)로 옮겨 반대쪽에서 함께 들여온다(복제 없음 · 문서 폭 증가 0). 확정 시 실제 하단 메뉴 버튼 `.click()`(119/127 기존 경로 · 메모→홈은 '프로젝트' 버튼 127 returnFromMemo). 드래그 락 동안 touchmove preventDefault · 하위 메뉴(studioWorkspaceDetail) · 팝업/모달/입력/가로 스크롤/선택모드/멀티터치/가장자리 18px/휴지통/일기 캘린더/임베디드 편집 중 비활성.
  · `scripts/338-v381-project-tab-swipe.js` — v3.8.2 에서 **비활성 스텁**으로 교체(개요↔작업 공간 상단 탭 스와이프 제거 · 상단 탭은 직접 클릭 전환만 · `window.csProjectTabSwipe.disabled=true`).
  · `scripts/286-music-auto-scroll-notification20261221.js` — 같은 파일 확장: 음악 '듣던 곳으로 자동 이동' 세션 최초 1회 + 5분(300,000ms) 쿨타임(`lastMusicVisitAt` · `MUSIC_AUTO_SCROLL_COOLDOWN_MS=300000` · `scheduleAutoScrollOnEntry` 게이트 · `.csTabPagerStage` 안에서는 보임 아님 · 수동 `csMusicScrollToCurrent`/알림 진입은 무제한).
  · `index.html`(v3.8.2 주석 · 339 스크립트) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.8.2' 2곳) · `app/build.gradle` 115/3.8.2 · 새 CSS 없음.
- (확장) v3.8.3: `scripts/339-v382-project-nav-swipe.js` (같은 파일 확장, `projectNavSwipeV382Script`) — 프로젝트 하단 메뉴 **5탭 전체** 스와이프 `ORDER=['home','memo','music','backup','trash']` · 백업↔휴지통은 같은 `#backupTrash` 섹션의 두 패널(`#export`↔`#trash`)을 스테이지 안에서 실제 DOM 그대로 맞바꿔 슬라이드(`openPaneIncoming` · `.backupTrashNav` 제자리 · 들어오는 패널 `position:absolute` same top · `paneEls`/`computeSlideParts` · 드래그 중 백업/휴지통 버튼 active 미리 표시 후 취소 시 원복) · 휴지통에서 왼쪽 스와이프는 끝 고무줄 저항 · 메모→홈 미리보기는 `window.studioMemoReturnState`(127) 저장 스크롤 위치만큼 `translate3d(0,-y,0)` 위로 올려 착지와 일치(복귀 세로 들썩임 0px) · 드래그 방향 락 고정.
  · `scripts/127-studio-final-project-context-navigation.js` — v3.8.3 보강: `inPagerStage()` 로 스테이지 안 인접 화면을 visible/active 판정에서 제외 · `activeProjectTab()`/`setNavActive()` 로 홈·메모·음악·백업·내보내기/휴지통 5개 active 를 현재 화면에 맞게 표시(백업·휴지통 화면에서 직전 탭 active 잔존 수정 · 백업/휴지통/음악 class 변화 MutationObserver 관찰) · `window.studioMemoReturnState()` 공개.
  · `index.html`(v3.8.3 주석) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.8.3' 2곳) · `app/build.gradle` 116/3.8.3 · 새 CSS·새 파일 없음.
- (신규) v3.8.4: `scripts/340-v384-serial-proofreader.js` (id: `serialProofreaderV384Script`, 339 뒤 로드 · 로드 순서상 마지막 스크립트) — 연재본 1차 오타·표기 점검(100% 오프라인): Tier1 내장 맞춤법 (~80쌍, 명백히 틀린 형태만) + 표기(연속 공백·`,` 중복·`.` 두 번·`...`/`…` 혼용 통일·따옴표 개수) · Tier2 내 교정 사전 `db.proofreaderRules`(전체 공통/이 프로젝트만 · 추가·인라인 수정·삭제·범위 전환·필터·검색) · Tier3 프로젝트 캐릭터 이름·별칭·설정 제목에서 한 글자 다른 후보(2자 이름은 더 엄격 · 흔한 2자 낱말 제외) · `db.proofreaderIgnore` 무시 목록(복원) · `#csProofLayer` 바텀시트 탭 [점검 결과]/[교정 사전] · [적용]/[모두 적용]/[일괄 적용]/[방금 적용 되돌리기] — 적용은 `upsert('serials', …)` 저장 경로로 즉시 저장(편집창 `#serialBody` · 보기창 `.detailBody` 갱신) · 편집창 도우미 바 `#longHelper_serialBody`·보기창 `.detailHead` 아래 [오타 점검] 버튼 주입(newSerial/viewSerial 래핑).
  · `scripts/337-v381-overlay-dismiss.js` — v3.8.4 레이어 표에 `#csProofLayer`(연재본 오타·표기 점검, 닫기=`csProofClose`) 등록(뒤로가기/Escape 1회로 시트만 닫힘).
  · `scripts/320-creative-export20261226.js` — v3.8.4 프로젝트 ZIP 내보내기에 `kind:'proofreader'`(`오타 교정 사전`: 이 프로젝트 규칙+무시 목록만) 항목 추가 · `KIND_ORDER`/`KIND_LABELS` 에 `proofreader`.
  · `extras/creative-import.js` — v3.8.4 `proofreader` 항목 복원(프로젝트 규칙·무시 목록을 겹침 없이 `db.proofreaderRules`·`db.proofreaderIgnore` 에 추가 · 구버전 ZIP 처럼 항목이 없으면 그대로 둠).
  · `index.html`(v3.8.4 주석 · 338 CSS 는 307 마지막 link 앞 · 340 스크립트) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.8.4' 2곳) · `app/build.gradle` 117/3.8.4 · `CHANGELOG_KO.txt` v3.8.4.
- (신규) v3.8.4: `styles/338-v384-serial-proofreader.css` (id: `serialProofreaderV384Styles`, 로드 순서 337 CSS 뒤 · 307 선택모드 마지막 link 앞) — [오타 점검] 버튼(.csProofOpenBtn/.csProofTriggerRow) · 바텀시트 `.csProofLayer/.csProofSheet`(325 토큰 + 프로젝트 --theme, 라이트/다크 대칭, 360×840 가로 스크롤 0, reduced-motion).
- (확장) v3.8.5: `scripts/340-v384-serial-proofreader.js` (같은 파일 확장, `serialProofreaderV384Script`) — 내장 오타 사전 `BUILTIN_PAIRS` **79 → 373쌍**(중복 0 · 자기 매핑 0 · 정상 낱말에 쓰이지 않는 명백히 틀린 형태만) 대폭 확장: 자주 틀리는 낱말/표준어 69 · `-이/-히` 부사 50 · `률/율` 64 · `-게/-께 · -ㄹ꺼` 30 · `됐/했 · -었/-였 · 어미` 37 · 구어/웹소설·자모/받침 19 · 외래어/표준 표기 25 (+ v3.8.4 기본 79쌍). 매칭 엔진·STOP2 2자 낱말 목록·Tier3 캐릭터/설정 이름 후보는 v3.8.4 그대로(이름 오탐은 사용자가 [무시]로 처리).
  · `index.html`(v3.8.5 주석 · 새 파일·새 CSS 없음 · 340 스크립트만 확장) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v3.8.5' 2곳) · `app/build.gradle` 118/3.8.5 · `CHANGELOG_KO.txt` v3.8.5 · 공개 API `version:'3.8.5'`.

### v4.1.0 (versionCode 121) — 시크릿 메모 (바텀시트 · 메모별 4자리 PIN · 힌트)

- (신규) v4.1.0: `scripts/341-v410-secret-memo.js` (id: `secretMemoV410Script`, 340 뒤 로드 · 로드 순서상 마지막 스크립트) — 메모 탭 작성 바 색상 팔레트(무지개 버튼) 바로 위 [시크릿 메모] 버튼 · `#csSecretLayer` 바텀시트(아래→위 슬라이드 업 / 닫힘 슬라이드 다운 · 338 오타·표기 점검 시트 디자인 언어) · 탭 `[시크릿 메모]`/`[메모 관리]`(카운트 배지) · `db.secretMemos`(일반 메모·캘린더·빠른 메모와 완전 분리) · 메모별 4자리 PIN(`pinSalt` + 순수 JS SHA-256 `pinHash`, 평문 저장 금지) · 힌트 · 잠긴 메모는 제목+🔒 배지+수정 시각만(내용 DOM 미포함) · PIN 입력 창 `#csSecretPromptLayer`(z-index 1300) · 닫으면 열려 있던 메모 재잠금 · 관리 탭에서만 삭제(확인) · PIN 변경/제거는 현재 PIN 확인 · `window.csSecretMemos`/`csSecretOpen`/`csSecretClose`/`csSecretPromptClose` · `window.normalize`·`window.emptyDB`·`window.persist` 래퍼(전체 백업/복원 정규화, 프로젝트 ZIP 320 은 화이트리스트라 미포함).
  · `scripts/337-v381-overlay-dismiss.js` — 레이어 표에 `#csSecretLayer`(시크릿 메모, 닫기=`csSecretClose`) · `#csSecretPromptLayer`(시크릿 메모 PIN 입력, 닫기=`csSecretPromptClose`, z-index 1300) 등록 → 뒤로가기/Escape 1회 = 입력 창 먼저, 다음 1회 = 시트 닫기(메모 탭 유지).
  · `index.html`(v4.1.0 주석 · 339 CSS 는 338 뒤 · 307 마지막 link 앞 · 341 스크립트는 340 뒤) · `scripts/119-studio-main-redesign2026-script.js`('창작소 · v4.1.0' 2곳) · `app/build.gradle` 121/4.1.0 · `CHANGELOG_KO.txt` v4.1.0 · 신규 테스트 `tests/v410-secret-memo.test.cjs`.
- (신규) v4.1.0: `styles/339-v410-secret-memo.css` (id: `secretMemoV410Styles`, 로드 순서 338 CSS 뒤 · 307 선택모드 마지막 `<link>` 앞) — 작성 바 [시크릿 메모] 버튼(.csSecretEntryRow/.csSecretOpenBtn) · 바텀시트 `.csSecretLayer/.csSecretSheet`(`@keyframes csSecretRise`/`csSecretFall`, prefers-reduced-motion 해제) · 탭 `.csSecretTab/.csSecretTabCount` · 카드·배지·입력칸·버튼 · PIN 입력 창 `.csSecretPromptLayer/.csSecretPromptCard` · 325 토큰 + `--theme` 라이트/다크 대칭 · 360px 조정.
- (신규) v4.2.0: `extras/bg-dict/bg-dict-packs.js` (id: `bgDictPacksV420Data`, 342 앞 로드) — `window.StudioBgDictPacks` 팩 객체 배열(21팩 630개 · `{ id, genre, pack, name, desc, synonyms[], tip }`) · 새 팩은 객체 하나만 추가 · 완전 오프라인.
- (신규) v4.2.0: `scripts/342-v420-bg-dict.js` (id: `bgDictV420Script`, 341 뒤 로드) — `#csBgDictLayer`/`#csBgDictFormLayer` · 장르/팩/검색/즐겨찾기/내 명칭 CRUD · `window.StudioBgDict` · normalize/emptyDB/persist 래퍼 · 337 등록 · toolbox 카드.
- (신규) v4.2.0: `styles/340-v420-bg-dict.css` (id: `bgDictV420Styles`, 로드 순서 339 CSS 뒤 · 307 선택모드 마지막 `<link>` 앞) — 배경 명칭 사전 오버레이/입력 창/토스트 · 325 토큰 라이트·다크 대칭.
- (신규) v4.2.0: `scripts/343-v420-music-scroll-restore.js` (id: `musicScrollRestoreV420Script`, 342 뒤 로드 · 로드 순서상 마지막 스크립트) — `window.csMusicScrollRestore` · 음악 탭 `#musicList.scrollTop`/`window.scrollY` 복원 · 286 자동 이동/5분 쿨타임 유지 · 336/339 스테이지 미리보기 스크롤 일치(`applyPreview`).
- (확장) v4.2.0: `scripts/341-v410-secret-memo.js` · `styles/339-v410-secret-memo.css` — 작성 바 구분선 위 프로스트 [시크릿 메모] 버튼(절대 배치 · 고정 바 흔들림 0px) · 잠긴 카드 좌우 대칭 줄 · PIN 입력칸 자동 포커스 + `autocomplete="one-time-code"`.




### v4.0.0 (versionCode 119) — 구조 개선 패치 (1~5차)

- **1차(1bb8219)**: `docs/architecture-audit-v4.md` 전체 구조 분석 문서 추가(코드·에셋 변경 없음).
- **2차**:
  - `scripts/320-creative-export20261226.js` — PC 왕복용 프로젝트 ZIP 내보내기에서 `kind:'proofreader'` 항목 제거(`KIND_ORDER`/`KIND_LABELS` 정리). 오타 교정 사전(`db.proofreaderRules`·`db.proofreaderIgnore`)은 Android 내부 데이터로만 두며 전체 백업(`db` 전체)에는 예전처럼 포함된다.
  - `extras/creative-import.js` — 구버전 ZIP의 `proofreader` 항목 호환 병합 유지(추가만, 기존 규칙·무시 목록 절대 삭제/덮어쓰기 없음). `proofreader` 항목이 없는 PC 수정본을 가져오면 기존 교정 사전·무시 목록 그대로 유지.
  - `docs/app.js` — PC 가져오기 `planImport`가 과거 ZIP의 `proofreader` 항목을 조용히 건너뜀(전체 가져오기 실패 방지 · PC에는 교정 사전 편집 UI 없음).
  - 미사용 스텁 스크립트 3개 삭제: `scripts/123-…`(48B), `scripts/125-…`(50B), `scripts/181-…`(48B) + `index.html`의 해당 `<script>` 태그. 루트 구본 `app/src/main/assets/ledger-extension.js`(14,919B, 미참조) 삭제.
  - 스크립트 태그 182 → 179개(scripts 161 → 158). 로드 순서·전역 계약 변화 없음.
- **3차**: `scripts/012-core-app.js`(359,849B) 끝의 `// ===== fix24: 타임라인 세부 사건 =====` IIFE(2203행~끝, 20,878B)를 `scripts/012b-timeline-subevents.js`로 무손실 분리 → 012(339,464B) · 012b(20,878B). `index.html`의 012 바로 뒤·014 앞에 `<script id="coreTimelineSubeventsFix24Script">` 추가. 실행 시점·전역 계약·감싸는 함수(newTimeline · renderTimeline · viewDoc · itemText · pdfDocumentHtml · projectEntryHtml · pdfPrintCss) 100% 동일. SPLIT_INDEX에 기능별 위치 갱신.

- **4차**: 성능·리소스 최적화(실측: `docs/performance-v4.md`) — `scripts/012-core-app.js` 장문 이미지 추가 미리보기의 누수 Object URL을 `window._storyPendingUrls`로 추적해 재렌더 시 `revokeObjectURL`(해제 없는 생성 지점 1→0), `extras/diary-integration.js` 일기 이미지 재선택 시 기존 blob URL 해제. 루트 미사용 프로토타입 스냅샷 `all.js`(319,945B)·`check.js`(55,435B) 삭제. 시작 로딩 바이트/요청 수는 3차와 동일(외부 스크립트 180개 · 시작 총량 4,446,685B, +496B는 주석·가드). 지연 로딩은 동기 전역 계약 때문에 미적용, 오디오는 삭제·재인코딩 없음(옵션 수치는 문서에만 기록).

- **5차**: 버전 `versionCode 119` / `versionName 4.0.0` — `app/build.gradle` 119/4.0.0 · `scripts/119-studio-main-redesign2026-script.js` '창작소 · v4.0.0'(2곳) · `index.html` v4.0.0 주석 · `CHANGELOG_KO.txt` v4.0.0 항목 · 이 문서. 신규 테스트 `tests/v400-stability-and-proofreader-pc.test.cjs` + 핵심 회귀 스위트(v385·v384·v383·v382·v381·v380·v373·v370·v369·v366·v364) 통과, Chromium 360×840 다크/라이트 확인. 전체 백업/복원은 `db.proofreaderRules`·`db.proofreaderIgnore` 포함 그대로(구버전 백업은 `normalize`가 빈 배열 기본값).
### v4.0.1 (versionCode 120) — 음악 재생 중 휴게실 미니게임 BGM 양보

- **요청(사용자)**: "음악을 듣고 있을 때 미니게임에 들어갈 때 음악이 꺼지거나 브금으로 넘어가는데, 음악을 듣고 있으면 음악이 들리고 음악을 안 듣고 있을 때 미니게임에 들어가면 브금이 재생될 수 있게." — 원인: 미니게임 BGM/효과음(WebView `<audio>`)이 Android 오디오 포커스(`AUDIOFOCUS_GAIN`)를 가져가 `MusicPlaybackService`가 `AUDIOFOCUS_LOSS_TRANSIENT`를 받아 `pausePlayback()`으로 사용자 음악을 멈춤.
- **`extras/lounge/game-sfx.js`**: `userMusicPlaying()`(Android `isMusicPlaying()`/`getMusicState()`, 없으면 `csMusicGetCurrentTrack()`) 추가 · `bgmStart()`는 사용자 음악 재생 중이면 BGM을 시작하지 않고 `bgmYielded`로 기억 · `startAudio()`/`playAudio()`/`resumeBgm()`도 가드 · 사용자 음악이 시작되면 `yieldToMusic()`으로 게임 BGM 즉시 `silence()` · 사용자 음악이 멈추면(끝·일시정지·정지) 같은 게임 세션 안에서 게임 BGM 재개 · 500ms 감시(`startMusicWatch`) + `noteUserMusicState(playing)` 공개(즉시 반응) · 효과음(`play`/`wav`/`file`)은 그대로 · BGM/효과음 ON/OFF 토글·볼륨(30%/60%)·이어하기(`pauseBgm`/`resumeBgm`) 유지.
- **`scripts/113-mp3-experiment-round1-script.js`**: `notifyGameAudioMusicState()` 추가 — `playMusicAt`/`stopMusicAt`/`toggleMusicPlayback`/`next`/`previous`/`onNativeMusicState`/`applyNativeMusicState`에서 `StudioGameSfx.noteUserMusicState(musicPlaying)` 호출.
- **`MusicPlaybackService.java`**: `appInForeground` 플래그 + `setAppInForeground()` · `onAppBackgrounded()` · `onAudioFocusChange()` — 앱 화면이 앞에 있을 때의 `AUDIOFOCUS_LOSS_TRANSIENT`(같은 앱 WebView 게임 효과음)는 사용자 음악을 멈추지 않음 · `AUDIOFOCUS_LOSS`/백그라운드에서의 일시 상실은 기존처럼 일시정지 · 포커스 재요청 시 `setAcceptsDelayedFocusGain(true)` + 결과 추적(`focusHeldByUs`), 앱이 뒤로 가면(`onAppBackgrounded`) 포커스를 되찾고 지연 응답(다른 앱·전화)이면 일시정지.
- **`MainActivity.java`**: `onResume()`에서 `MusicPlaybackService.setAppInForeground(true)`, `onPause()`에서 `setAppInForeground(false)` + `onAppBackgrounded()`.
- **버전 표기**: `app/build.gradle` 120/4.0.1 · `scripts/119-…js` '창작소 · v4.0.1'(2곳) · `index.html` v4.0.1 주석 · `CHANGELOG_KO.txt` v4.0.1 · 이 문서. 새 파일/새 CSS 없음. 신규 테스트 `tests/v401-music-vs-game-bgm.test.cjs`.

### v4.1.0 (versionCode 121) — 시크릿 메모 (바텀시트 · 메모별 4자리 PIN · 힌트)

- **요청(사용자)**: 메모 탭 작성 바의 색상 팔레트(무지개 버튼) 바로 위에 작은 `시크릿 메모` 버튼 → 338 `오타·표기 점검` 시트와 같은 둥근 바텀시트(슬라이드 업/다운) · 탭 `시크릿 메모`(보기·작성·수정) / `메모 관리`(삭제·PIN 설정/변경/제거·힌트) · 메모별 4자리 PIN(솔트 SHA-256, 평문 금지) · 일반 메모와 완전 분리 · 전체 백업/복원 정규화(프로젝트 ZIP 제외).
- **`scripts/341-v410-secret-memo.js`**: `db.secretMemos` 항목 `{ id, title, content, createdAt, updatedAt, pinEnabled, pinSalt, pinHash, pinHint }` · 잠긴 메모는 내용을 렌더하지 않음 · PIN 입력 창(`#csSecretPromptLayer`) · 닫으면 재잠금 · 관리 탭에서만 삭제(확인, 휴지통 미경유) · PIN 변경/제거 시 현재 PIN 검증 · `normalize`/`emptyDB`/`persist` 래퍼.
- **`styles/339-v410-secret-memo.css`**: 작성 바 버튼 · 바텀시트(라운드 상단 모서리, 헤더+닫기, 카운트 배지 탭, 325 토큰, 라이트/다크 대칭, reduced-motion) · PIN 입력 창 · 360px 대응.
- **`scripts/337-v381-overlay-dismiss.js`**: `#csSecretLayer` · `#csSecretPromptLayer` 등록(입력 창 → 시트 순서로 뒤로가기 닫기).
- **버전 표기**: `app/build.gradle` 121/4.1.0 · `scripts/119-…js` '창작소 · v4.1.0'(2곳) · `index.html` v4.1.0 주석 · `CHANGELOG_KO.txt` v4.1.0 · 이 문서. 신규 테스트 `tests/v410-secret-memo.test.cjs`.

### v4.2.0 (versionCode 122) — 배경 명칭 사전 + 음악 탭 스크롤 복원 + 시크릿 메모 다듬기

- **요청(사용자)**: ① 더보기 → 도구함 → `배경 명칭 사전`(완전 오프라인 · 모듈형 팩 · 3장르 21팩 630개 명칭 · 장르/팩 필터 · 검색 · 원터치 복사 · 즐겨찾기 · 내 명칭 추가/수정/삭제) ② "음악, 내가 듣던 음악으로 이동한 뒤 스와이프 후 돌아오면 다시 맨위로" 수정 ③ v4.1.0 시크릿 메모 실기기 다듬기 3건.
- **`extras/bg-dict/bg-dict-packs.js`**(id: `bgDictPacksV420Data`, 342 앞 로드): `window.StudioBgDictPacks` 팩 객체 배열 — `{ id, genre, label, summary, entries:[ { id, genre, pack, name, desc, synonyms[], tip } ] }`. 새 팩은 객체 하나만 덧붙이면 된다. 현대 9팩 270 · 판타지 9팩 270 · 동양·사극 3팩 90 = 630개(중복 0 · 빈 값 0).
- **`scripts/342-v420-bg-dict.js`**(id: `bgDictV420Script`, 341 뒤 로드): `#csBgDictLayer` 오버레이 · `#csBgDictFormLayer` 입력 창(z-index 1300) · 탭(전체/현대/판타지/동양·사극/내 명칭/즐겨찾기) · 팩 칩 · 검색(명칭·설명·동의어·묘사 팁·팩 이름) · 카드 복사+토스트 · 즐겨찾기(`db.bgDictFavorites`) · 내 명칭 CRUD(`db.bgDictCustom` · 기존 팩/새 팩 이름) · normalize/emptyDB/persist 래퍼 · `window.StudioBgDict` API · 100% 오프라인.
- **`styles/340-v420-bg-dict.css`**(id: `bgDictV420Styles`, 339 뒤 · 307 마지막 link 앞): 325 토큰 라이트/다크 대칭 · 패널/검색/탭/팩 칩/카드/입력 창/토스트 · 360px 가로 스크롤 0.
- **`scripts/337-v381-overlay-dismiss.js`**: `#csBgDictLayer`(닫기=`csBgDictClose`) · `#csBgDictFormLayer`(닫기=`csBgDictFormClose`) 등록(입력 창 → 사전 순서로 뒤로가기 닫기). **`extras/toolbox/toolbox.js`**: 도구함 카드 `배경 명칭 사전`(📚). **`336`**: `csBgDictActive` 스와이프 가드.
- **`scripts/343-v420-music-scroll-restore.js`**(id: `musicScrollRestoreV420Script`, 342 뒤 마지막 스크립트): `#musicList.scrollTop`·`window.scrollY` 기록 · `switchTo`/`studioSwitchPage` 래퍼로 떠나기 직전 저장 · 5분 쿨타임 안(286 자동 이동이 건너뛰어질 때) 복원 · 5분 경과/세션 최초는 기존 자동 이동 유지 · 알림 진입 즉시 이동 유지 · `applyPreview()` 로 스테이지 미리보기 스크롤 일치(336/339 `openIncoming('music')` 호출 · `inc.musicScrollTop`/`inc.offsetY`).
- **시크릿 메모 다듬기**: `scripts/341-v410-secret-memo.js` — 잠긴 카드 한 줄 좌우 대칭(`csSecretLockedRow` · 힌트 왼쪽 ↔ PIN 오른쪽 · 힌트 없으면 `margin-left:auto`) · `focusFirstPromptInput()`(클릭 핸들러 안 동기 포커스 + rAF/30ms 재시도) · PIN 입력칸 `inputmode="numeric"` `autocomplete="one-time-code"`. `styles/339-v410-secret-memo.css` — 작성 바 구분선을 색상 팔레트 바로 위로 복원(콤팩트 높이) · `.csSecretEntryRow` 절대 배치(`bottom:calc(100% + 6px)`) + 프로스트 알약(`rgba` + `backdrop-filter: blur(10px)` · 다크 보정) · 선택모드 `pointer-events:none`.
- **버전 표기**: `app/build.gradle` 122/4.2.0 · `scripts/119-…js` '창작소 · v4.2.0'(2곳) · `index.html` v4.2.0 주석 · `CHANGELOG_KO.txt` v4.2.0 · 이 문서. 신규 테스트 `tests/v420-bg-dict-and-music-scroll.test.cjs`.

- **배경 명칭 사전(v4.2.0 · versionCode 122 · 122/4.2.0 · 21팩 630개 · 100% 오프라인)**: `extras/bg-dict/bg-dict-packs.js`, `scripts/342-v420-bg-dict.js`, `styles/340-v420-bg-dict.css`, `extras/toolbox/toolbox.js`, `scripts/337-v381-overlay-dismiss.js`(레이어 등록), `db.bgDictFavorites`, `db.bgDictCustom`
- **음악 탭 스크롤 위치 복원(v4.2.0 · versionCode 122 · 122/4.2.0)**: `scripts/343-v420-music-scroll-restore.js`, `scripts/336-v371-home-tab-swipe.js`(미리보기 스크롤 · 가드), `scripts/339-v382-project-nav-swipe.js`(미리보기 스크롤)
- **시크릿 메모 실기기 다듬기(v4.2.0 · versionCode 122 · 122/4.2.0)**: `scripts/341-v410-secret-memo.js`, `styles/339-v410-secret-memo.css`(구분선 위 프로스트 버튼 · 잠긴 카드 좌우 대칭 · PIN 자동 포커스)
### v4.3.0 (versionCode 123) — 배경 명칭 사전 대개편(단색 아이콘 · 헤더 정리 · 33팩 990개 · 팩별 대표 일러스트 33장)

- **요청(사용자 · 실기기 스크린샷)**: ① 도구함 `배경 명칭 사전` 카드의 컬러 이모지(📚)를 다른 도구 아이콘과 같은 단색 외곽선 책 SVG로 교체 ② 360px 화면 상단 헤더 밀집·잘림 수정 ③ 배경 팩 21팩 630개 → 33팩 990개(+12팩 360개) ④ 팩별 대표 일러스트 33장(WebP) + 팩 배너 · 전체 팩 도감 · 미리보기 라이트박스.
- **`extras/bg-dict/bg-dict-packs.js`**(id: `bgDictPacksV420Data`, 342 앞 로드): 33팩 990개 — 현대 15팩 450(기존 9 + `broadcast` 방송국·촬영장 · `stage` 공연장·무대 · `gym` 체육관·수영장 · `hotel` 호텔·리조트 · `transit` 지하철·버스 · `mart` 편의점·마트) · 판타지 13팩 390(기존 9 + `academy` 아카데미·교실 · `prison` 감옥·지하감옥 · `camp` 숲·야영지 · `observatory` 천문대·성소) · 동양·사극 5팩 150(기존 3 + `gwanah` 관아·형장 · `seodang` 서당·서원). 팩마다 30개 · 전 항목 id/이름 중복 0 · 빈 명칭/설명/동의어/묘사 팁 0 · 항목 스키마 `{ id, genre, pack, name, desc, synonyms[], tip }` 그대로. 팩 객체에 `image:'images/<팩 id>.webp'` 선택 필드 추가.
- **`extras/bg-dict/images/*.webp`**(신규 33장): 720×405(16:9) · 품질 90 · 장당 39~93KB · 합계 약 2.19MB · 글자/워터마크 없는 문학 일러스트 · 33팩 같은 팔레트·화풍.
- **`scripts/342-v420-bg-dict.js`**(id: `bgDictV420Script`): 헤더 2줄 스택(제목 / 부제 · N개 명칭 — `#csBgDictCount`는 부제 안) · 팩 선택 배너(`.csBgDictBanner` · `data-bg-banner` · 일러스트+장르 알약+팩 이름+요약·개수) · `전체` 탭 가로 스크롤 팩 도감(`.csBgDictPeek` · `data-bg-gopack` · 작은 WebP 썸네일+이름+개수) · 미리보기 라이트박스(`#csBgDictLightbox` · z-index 1400 · `openLightbox`/`closeLightbox`/`isLightboxOpen` · `window.csBgDictLightboxClose`) · 모든 이미지 `loading="lazy"` `decoding="async"` · 팩 전환 시 목록 맨 위로 · 검색어 있으면 도감 스킵 · 공개 API `packImage` · `packEntryCount` · `version:'4.3.0'`.
- **`styles/340-v420-bg-dict.css`**(id: `bgDictV420Styles`): 헤더 `padding-top:max(18px, env(safe-area-inset-top)+14px)` · h2 22px / 부제 12px · 탭·팩 칩 좌우 여백 보정 · `.csBgDictBanner*` · `.csBgDictPeek*` · `.csBgDictLightbox*`(z-index 1400) · 380px 이하 보정 · reduced-motion.
- **`scripts/337-v381-overlay-dismiss.js`**: `#csBgDictLightbox`(닫기=`csBgDictLightboxClose`, z-index 1400) 등록 → 뒤로가기 1회 = 라이트박스 먼저 → 사전 → 도구함.
- **`extras/toolbox/toolbox.js` · `toolbox.css`**: `BG_DICT_SVG` 인라인 외곽선 책 SVG(`.stxIconSvg` · `stroke="currentColor"` · 24px) — 📚 제거.
- **버전 표기**: `app/build.gradle` 123/4.3.0 · `scripts/119-…js` '창작소 · v4.3.0'(2곳) · `index.html` v4.3.0 주석 · `CHANGELOG_KO.txt` v4.3.0 · 이 문서. 새 스크립트/CSS 없음. 신규 테스트 `tests/v430-bg-dict-images.test.cjs`.

- **배경 명칭 사전(v4.3.0 · versionCode 123 · 123/4.3.0 · 33팩 990개 · 대표 일러스트 33장)**: `extras/bg-dict/bg-dict-packs.js`, `extras/bg-dict/images/*.webp`, `scripts/342-v420-bg-dict.js`, `styles/340-v420-bg-dict.css`, `extras/toolbox/toolbox.js`, `extras/toolbox/toolbox.css`, `scripts/337-v381-overlay-dismiss.js`(레이어 등록), `db.bgDictFavorites`, `db.bgDictCustom`
### v4.3.1 (versionCode 124) — 배경 명칭 사전 이미지 경로 핫픽스(실기기 대표 일러스트 33장 빈 검은 상자 수정)

- **증상(사용자 실기기 스크린샷)**: `배경 명칭 사전` 레이아웃·2줄 헤더는 정상인데 대표 일러스트 WebP 33장(팩 도감 가로 스트립 · 팩 선택 배너 · 라이트박스)이 모두 빈 검은 상자.
- **원인**: 앱 WebView 는 `loadDataWithBaseURL("https://creative.local/", …)` 가상 오리진으로 index.html 을 열고 자산 요청을 `MainActivity.shouldInterceptRequest` 가 APK assets 에서 서빙한다. v4.3.0까지 이 서빙기는 `/extras/*.css|js|svg|wav` 만 처리하고 **`/extras/` 이미지는 서빙하지 않았고**, `342-v420-bg-dict.js` 는 앞 슬래시 절대 경로 `IMG_BASE = '/extras/bg-dict/'` 를 썼다 → `https://creative.local/extras/bg-dict/images/<id>.webp` 가 가상 오리진 서빙을 못 받아 `super.shouldInterceptRequest` → 존재하지 않는 호스트 네트워크 요청으로 실패(배경색 `#14121d` 만 남은 빈 상자). 앞 슬래시 경로는 `file:///android_asset/index.html`(→ `file:///extras/…`)·GitHub Pages 하위 경로(`/Creative-Studio/` → 루트 `/extras/…`)에서도 깨진다. `loading="lazy"`/`decoding="async"` 는 원인이 아님.
- **`MainActivity.java`**(`shouldInterceptRequest`): `lowerPath` 를 경로 파싱 직후로 올리고 `creative.local` 가상 오리진에서 `/extras/` 아래 `.webp`·`.png`·`.jpg`·`.jpeg`·`.gif` 를 assets 에서 올바른 MIME(`image/webp` 등)으로 서빙하는 분기 추가(기존 `..` 차단 · `/img/` 분기 유지).
- **`scripts/342-v420-bg-dict.js`**(id: `bgDictV420Script`): `IMG_BASE` `'/extras/bg-dict/'` → `'extras/bg-dict/'` (문서 기준 상대 경로) · 배너 `.csBgDictBannerImg` `loading="eager"` `decoding="async"` · 도감 썸네일 `.csBgDictPeekImg` `loading="lazy"` `decoding="async"` 유지 · 라이트박스 즉시 로드 유지 · `window.StudioBgDict.version` `'4.3.1'`. 이미지 33장 · `bg-dict-packs.js` · `styles/340-v420-bg-dict.css`(레이아웃·2줄 헤더·단색 아이콘) 변경 없음.
- **해석되는 img.src**: 앱 `https://creative.local/extras/bg-dict/images/<id>.webp` · `file:///android_asset/extras/bg-dict/images/<id>.webp` · GitHub Pages `https://suni-1995.github.io/Creative-Studio/extras/bg-dict/images/<id>.webp`.
- **버전 표기**: `app/build.gradle` 124/4.3.1 · `scripts/119-…js` '창작소 · v4.3.1'(2곳) · `index.html` v4.3.1 주석 · `CHANGELOG_KO.txt` v4.3.1 · 이 문서. 새 스크립트/CSS/이미지 없음. 신규 테스트 `tests/v431-bg-dict-image-path-hotfix.test.cjs`.

- **배경 명칭 사전 이미지 경로 핫픽스(v4.3.1 · versionCode 124 · 124/4.3.1)**: `MainActivity.java`(`/extras/` 이미지 서빙 분기), `scripts/342-v420-bg-dict.js`(상대 `IMG_BASE` · 배너 eager)

### v4.4.0 (versionCode 125) — 소재 보관함 4탭 통합(보관함 · 프로젝트로 보내기 · 창작 룰렛 · 창작 미션 · 묘사 사전 + 내 대사/묘사 기록)

- **요청(사용자)**: 도구함 → `소재 보관함` 4탭 통합. 떠오른 소재를 모아 두고 프로젝트로 바로 보내 쓰기 · 100% 오프라인 · 모든 아이콘 단색 외곽선 SVG(currentColor · stroke-width 1.65 · 컬러 이모지 0).
- **`extras/idea-vault/idea-vault-data.js`**(id: `ideaVaultDataV440`, 344 앞 로드 · 문서 기준 상대 경로): `window.StudioIdeaVaultData` — 룰렛 6풀 × 50 = 285개(인물·장소·사건·감정·관계·장르) · 미션 4분류 × 16 = 64개(대사 넣기·상황 묘사·과거 만들기·반전 챌린지) · 14감정 × 10 = 140개(표정 3 · 행동/몸짓 3 · 말투 2 · 묘사 예문 2). 스키마: 룰렛 `{ id, label, items[] }` · 미션 `{ id, label, items[{ id, text }] }` · 감정 `{ id, label, entries[{ id, kind, text }] }`.
- **`scripts/344-v440-idea-vault.js`**(id: `ideaVaultV440Script`, 343 뒤 로드): `#csIdeaVaultLayer`(z-index 1200 · 2줄 헤더 · 알약 탭 보관함/룰렛/미션/묘사 사전) · `#csIdeaVaultFormLayer` 소재 등록·수정 · `#csIdeaVaultSendLayer` 프로젝트로 보내기 바텀시트 · `#csIdeaVaultLineFormLayer` 내 대사/묘사 기록(z-index 1300) · `window.StudioIdeaVault` · `csIdeaVaultOpen/Close` · `csIdeaVaultFormClose/SendClose/LineFormClose` · normalize/emptyDB/persist 래퍼 · `db.ideaVault` / `db.ideaMissions` / `db.emotionUserLines` / `db.emotionFavorites`.
- **`styles/341-v440-idea-vault.css`**(id: `ideaVaultV440Styles`, 로드 순서 340 CSS 뒤 · 307 선택모드 마지막 `<link>` 앞): 325 토큰 라이트/다크 대칭 · 2×3 분류 그리드 · 룰렛 2열 슬롯 · 미션 카드 · 묘사 사전 카드 · 폼/바텀시트 · 토스트 · prefers-reduced-motion · 360px 가로 스크롤 0.
- **`scripts/337-v381-overlay-dismiss.js`**: `#csIdeaVaultLayer`(닫기=`csIdeaVaultClose`) · `#csIdeaVaultFormLayer` · `#csIdeaVaultSendLayer` · `#csIdeaVaultLineFormLayer`(닫기 함수 · z-index 1300) 등록 → 뒤로가기 1회 = 위 창/시트 → 소재 보관함 → 도구함.
- **`extras/toolbox/toolbox.js`**: 도구함 카드 `소재 보관함`(`IDEA_VAULT_SVG` 인라인 외곽선 보관 상자 SVG · `stroke="currentColor"` · `stroke-width="1.65"`) → `StudioIdeaVault.open()`.
- **버전 표기**: `app/build.gradle` 125/4.4.0 · `scripts/119-…js` '창작소 · v4.4.0'(2곳) · `index.html` v4.4.0 주석 · `CHANGELOG_KO.txt` v4.4.0 · 이 문서. 신규 테스트 `tests/v440-idea-vault.test.cjs`.

- **소재 보관함(v4.4.0 · versionCode 125 · 125/4.4.0 · 4탭)**: `extras/idea-vault/idea-vault-data.js`, `scripts/344-v440-idea-vault.js`, `styles/341-v440-idea-vault.css`, `extras/toolbox/toolbox.js`, `scripts/337-v381-overlay-dismiss.js`(레이어 4개), `index.html`

### v4.4.1 (versionCode 126) — 스와이프 먹통 복구 · 음악 탭 + 새 프로젝트 모달 최상단/탭 유지 · '↑ 위로 올라가기' 실제 스크롤일 때만

- **요청(사용자 실기기)**: "하나는 사전 오래보고 나오니 스와이프 자체가 안먹었고, 하나는 다른앱 보다가 넘어가니 안됬어" · "음악에서 +를 누르면 이렇게 뜨는데, + 버튼을 누르면 프로젝트 화면이 제일 위로 끄고, 뒤로가기나 닫으면 해당 있는 화면이 유지되게." · "글꼴 바꾸는 창인데 위로 올라가기 없어도 되는데 있음" → "스크롤이 없는데 위로올라가기 버튼 있는 곳은 모두 빼줄래".
- **원인**: ① 다른 앱 전환·화면 꺼짐·시스템 제스처 중 `touchend`/`touchcancel` 누락으로 336/339 스와이프의 `start(locked)`·`activeFinish`·`#csTabPagerStage`/`#csProjNavStage`·`csTabDragging`/`csTabPagerActive`·인라인 `transform`/`will-change`/`z-index` 가 남음 ② 사전·도구함·보관함을 닫은 뒤 body 에 남은 active 클래스가 `currentTab()` 을 null 로 막음(336 은 `csOverlayDismiss.anyOpen()` 미확인) ③ `#modal` z-index 30 이 `#musicPlayerCard`(320)·`#musicSelectionDock`(325) 아래 ④ 041 `refreshModalBottomTopButton()` 이 `scrollHeight - clientHeight > 4` 라 내용이 거의 다 들어오는 짧은 모달(글꼴 설정 등)에도 `↑ 위로 올라가기` 를 붙임.
- **`scripts/336-v371-home-tab-swipe.js` · `scripts/339-v382-project-nav-swipe.js`**: `resetSwipeState(reason)` (드래그·애니메이션·스테이지·`livePane` 패널 스타일·인라인 스타일 6종+`pointer-events`·body 클래스·고아 스테이지 회수) · `window blur/focus/pageshow` · `document visibilitychange` · `touchcancel(capture)` 에서 호출 · `touchstart` 스테일 가드 `STALE_MS=1200` · `modalOrOverlayOpen()` 에 `csOverlayDismiss.anyOpen()` · `blockedBody()` 에 `csIdeaVaultActive`/`csBgDictActive` · `sanitizeOpenGuards()` · `btn.click()` try/catch · 공개 `resetSwipeState`/`sanitizeOpenGuards`/`isOverlayOpen`/`lastReset`.
- **`scripts/345-v441-swipe-recovery-and-project-modal.js`**(id: `swipeRecoveryV441Script`, 마지막 스크립트): `window.csSwipeRecovery`(reset/isOverlayOpen/pendingReturnTab) · `openModal` 래퍼 — `#pname` 양식이면 body `csProjectFormModalOpen` + 열기 직전 홈 4탭 기억 · `closeModal` 래퍼(260ms) + `#modal` class MutationObserver(320ms) — hidden 이 되면 body 클래스 제거(미니 플레이어 복원) + 열기 직전 탭과 다르면 해당 하단 내비 클릭으로 복원(프로젝트 진입 시 제외).
- **`styles/342-v441-swipe-recovery-and-project-modal.css`**(id: `swipeRecoveryV441Styles`, 341 뒤 · 307 마지막 `<link>` 앞): `body.csProjectFormModalOpen #musicPlayerCard, #musicSelectionDock{visibility:hidden!important;opacity:0!important;pointer-events:none!important}` · `#studioBottomNav{z-index:20!important}` · `#modalCard:has(.studioFontDialog) > .modalBottomScrollTop{display:none!important}`. 모달 자체 z-index 는 올리지 않음(셀렉트 드롭다운 z 260 이 위에 뜨는 구조 유지).
- **`scripts/041-fix24-diary-memo-polish.js`**: `refreshModalBottomTopButton()` — `MODAL_TOP_MIN_OVERFLOW=24`(`scrollHeight - clientHeight > 24` 일 때만 `.modalBottomScrollTop` 생성) · 기존 버튼은 `display:none` 으로 잰 뒤 되살리는 방식(재진입 루프 제거) · 열림·ResizeObserver·MutationObserver·resize 재판정 · `closing` 중 생성 안 함.
- **버전 표기**: `app/build.gradle` 126/4.4.1 · `scripts/119-…js` '창작소 · v4.4.1'(2곳) · `index.html` v4.4.1 주석/링크 · `CHANGELOG_KO.txt` v4.4.1 · 이 문서. 신규 테스트 `tests/v441-swipe-recovery-and-project-modal.test.cjs`.

- **스와이프 복구(v4.4.1 · versionCode 126 · 126/4.4.1)**: `scripts/336-v371-home-tab-swipe.js`, `scripts/339-v382-project-nav-swipe.js`, `scripts/345-v441-swipe-recovery-and-project-modal.js`, `styles/342-v441-swipe-recovery-and-project-modal.css`
- **'↑ 위로 올라가기' 스크롤 조건(v4.4.1 · versionCode 126 · 126/4.4.1)**: `scripts/041-fix24-diary-memo-polish.js`, `styles/342-v441-swipe-recovery-and-project-modal.css`

### v4.4.2 (versionCode 127) — 프로젝트 5탭 컨텍스트 유지 · 뒤로가기 순서(작업 공간 → 개요 → 홈) · '↑ 위로 올라가기' 의미 있는 스크롤 기준 · 일기 모달 한 화면 압축

- **요청(사용자 실기기)**: "프로젝트에서 스와이프하면 메모까지는 프로젝트가 유지되는데 음악과 백업, 휴지통으로 넘어가면 프로젝트 이모티콘이 홈으로 바뀌어. 그래서 휴지통에서 프로젝트로 넘어가면 프로젝트가 아니라 홈으로 이동됨..." · "프로젝트에 들어가면 스와이프나 메뉴 이동시 프로젝트를 유지하게 해줘. 프로젝트 개요에서 뒤로가기하면 홈으로 나오게. (작업공간에서 뒤로가기 할 경우 1개요 2홈 순으로 나가게)" · "스케줄인데 위로가기 그대로인데?" · "이왕 일기는 아래 공간이 많이 남아서 조금 축소해서 한창에 모두 들어가게해줘"
- **원인**: 127 `renderProjectNav()` 가 첫 하단 탭을 메모에서만 '▱ 프로젝트'(data-studio-nav="projects") 로 바꾸고 개요·음악·백업·휴지통에서는 '⌂ 홈'(data-studio-nav="home") 으로 되돌림 → 탭하면 core `switchTo('home')` 이 프로젝트를 닫고, 339 스와이프 복귀(`navButton('home')`)도 같은 버튼을 눌러 홈으로 감. 127 의 `projects` 클릭 처리는 항상 개요 탭을 눌러 작업 공간·스크롤을 잃었고, 184 의 음악/백업 뒤로가기(`restoreProject` → `openProject`)도 다시 열어 작업 공간/스크롤을 잃고 백업은 항상 개요로 되돌렸다.
- **`scripts/127-studio-final-project-context-navigation.js`**: renderProjectNav() 첫 탭을 프로젝트 안 5개 탭 모두에서 `▱ 프로젝트`(data-studio-nav="projects") 로 고정 · `activeProjectTab()` 허브 = `'projects'` · `hubReturn` 스냅샷(`captureHubState()` — 개요/작업 공간 · 작업 공간 하위 메뉴 · scrollY)을 메모·음악·백업·휴지통으로 나가는 순간 저장하고 메모 진입 시 `memoReturn.scrollY` 를 이 값으로 맞춤 · `restoreHubState()` — DOM 은 그대로 두고 보이기만 되돌린 뒤 저장한 스크롤로 내림(첫 탭 '프로젝트' 클릭 · 음악/백업/휴지통 뒤로가기 공용) · `window.csV442ProjectNav` 공개 · `openProject`/`closeProject` 래퍼로 스냅샷 초기화 · `returnFromMemo()` 정리.
- **`scripts/346-v442-project-nav-context-and-back.js`**(id: `projectNavV442Script`, 마지막 스크립트): Android 뒤로가기 — 모달 · 떠 있는 팝업/시트(337 `csOverlayDismiss.anyOpen()`) · 선택모드 · 문서/프로필 스택이 열려 있으면 기존 체인에 먼저 넘기고, 프로젝트 안 메모/음악/백업/휴지통에서는 127 스냅샷으로 마지막 프로젝트 화면(개요/작업 공간 + 스크롤)을 그대로 복원(`window.csV442ProjectNavBack` · `csV442ProjectNavBackInfo`). 프로젝트 허브는 기존 184 라우터 그대로: 작업 공간(최상위) → 1st 개요 → 2nd 홈(프로젝트 목록 · 프로젝트 컨텍스트 해제 · 홈 4탭 내비 복원), 개요 → 1st 홈, 작업 공간 하위 메뉴 → `← 작업 공간`.
- **`scripts/119-studio-main-redesign2026-script.js`**: `switchTo()` 하단 active 토글에서 프로젝트 안 `projects` · `backup` 을 프로젝트 내비 버튼에 맞춤 · '창작소 · v4.4.2'(2곳).
- **`scripts/041-fix24-diary-memo-polish.js`**: `MODAL_TOP_MIN_OVERFLOW=220` · `MODAL_TOP_MIN_OVERFLOW_RATIO=0.35` · `modalTopMinOverflow(card)=Math.max(220, Math.round(clientHeight*0.35))` — 한 화면에 거의 다 들어오는 모달(일기·타임라인·스케줄·글꼴 설정)에는 `.modalBottomScrollTop` 없음, 진짜 긴 스크롤 모달(400px 이상)에만 표시.
- **`styles/343-v442-project-nav-and-diary-modal.css`**(id: `projectNavV442Styles`, 342 뒤 · 307 마지막 `<link>` 앞): `#modal #modalCard:has(> .stack > #pdBody)` 일기 모달 하나만 카드 padding 14/14/12 · gap 9 · h2 아래 여백 8 · 날짜/제목 입력칸 42 · 본문 textarea min-height 150(220→150) · 사진(선택) 상자 padding/gap · 빈 사진 미리보기 상자 min-height 64(130→64) · 하단 [취소/저장] 바 여백 압축(360×840 한 화면). `scripts/012-core-app.js` newPictureDiary() 본문 textarea 인라인 기본 높이 220→150px. 이미지 선택(`#pdFile`) · 선택한 사진 미리보기(`.pictureDiaryPreview img`) · 저장/취소 동작 유지.
- **버전 표기**: `app/build.gradle` 127/4.4.2 · `scripts/119-…js` '창작소 · v4.4.2'(2곳) · `index.html` v4.4.2 주석/링크 · `CHANGELOG_KO.txt` v4.4.2 · 이 문서. 신규 테스트 `tests/v442-project-nav-context-and-back.test.cjs`.

- **프로젝트 5탭 컨텍스트 유지 · 뒤로가기 순서(v4.4.2 · versionCode 127 · 127/4.4.2)**: `scripts/127-studio-final-project-context-navigation.js`, `scripts/346-v442-project-nav-context-and-back.js`, `scripts/119-studio-main-redesign2026-script.js`, `scripts/339-v382-project-nav-swipe.js`
- **'↑ 위로 올라가기' 의미 있는 스크롤 기준 · 일기 모달 한 화면 압축(v4.4.2 · versionCode 127 · 127/4.4.2)**: `scripts/041-fix24-diary-memo-polish.js`, `styles/343-v442-project-nav-and-diary-modal.css`

### v4.5.0 (versionCode 128) — 오프라인 데이터 4종 대확장 + 배경 팩 12개 WebP 일러스트

- **판타지 사전 720 → 1,350개**: `scripts/314-fantasy-dict-data20261226.js` — 10차 시드 630개 추가(6분류 × 225개), `relatedIds` 전부 실존 id 검증, id/이름 중복 0 · 빈 필드 0, `version:10, seed:'2027-01-01-v10'`.
- **연재본 오타 점검 내장 규칙 373 → 766쌍**: `scripts/340-v384-serial-proofreader.js` — Tier1 맞춤법 +393쌍. `STOP2`·Tier3 이름 매칭·엔진 로직 변경 없음. 깨끗한 문장 385개 + 저장소 5.5MB 스캔 오탐 0.
- **이름 및 명칭 생성기 101,400 → 302,400조합**: `scripts/316-name-gen-data20261226.js` — 24칸 모두 앞 105 × 뒤 120 = 12,600조합/칸, 어근 +2,280개, 풀 내 중복 0.
- **배경 명칭 사전 33팩 990 → 45팩 1,620개**: `extras/bg-dict/bg-dict-packs.js` (+198 기존 팩 · 신규 12팩 432) · 새 WebP 12장 `extras/bg-dict/images/`(720×405 · 합계 0.94MB). 장르 현대 19팩 684 · 판타지 18팩 648 · 동양·사극 8팩 288.
- **`scripts/119-studio-main-redesign2026-script.js`**: 앱 가이드 문구(판타지 사전 1,350개 · 이름 생성기 302,400조합) · '창작소 · v4.5.0'(2곳).
- **`scripts/342-v420-bg-dict.js`**: 헤더 주석 45팩 1,620개로 갱신(동작 변경 없음).
- **버전 표기**: `app/build.gradle` 128/4.5.0 · `scripts/119-…js` '창작소 · v4.5.0'(2곳) · `index.html` v4.5.0 주석 · `CHANGELOG_KO.txt` v4.5.0 · 이 문서. 신규 테스트 `tests/v450-data-expansion.test.cjs`. 새 스크립트/스타일 파일 없음(스크립트 188 · 스타일 197 참조 유지).

- **오프라인 데이터 대확장(v4.5.0 · versionCode 128 · 128/4.5.0)**: `scripts/314-fantasy-dict-data20261226.js`(판타지 사전 1,350개), `scripts/340-v384-serial-proofreader.js`(맞춤법 766쌍), `scripts/316-name-gen-data20261226.js`(302,400조합), `extras/bg-dict/bg-dict-packs.js`(45팩 1,620개), `extras/bg-dict/images/`(WebP 45장)

### v4.5.1 (versionCode 129) — 보드 3건: 프로젝트 메모 · 블로그 오타 점검/비밀글 · 60초 팡팡 남은 아이템 일괄 발동/게임 방법

- **프로젝트 메모**: `scripts/347-v451-project-memo.js`, `styles/344-v451-project-memo.css`, `scripts/337-v381-overlay-dismiss.js`(레이어 등록), `scripts/119-studio-main-redesign2026-script.js`(작업 공간 허브 [프로젝트 메모] 버튼) — `db.projectMemos`(프로젝트별 `project`), 메뉴/목록 화면 하단 100% 불투명 한 줄 바(`#csProjectMemoBar`, 편집창·모달에서는 숨김), 썰/다른 프로젝트 인용 입력칸(`.snsComposer`) 아래 인라인 띠(`.csPMemoInline`), 바텀시트 `#csProjectMemoLayer`([프로젝트 메모]/[메모 관리]), 개별 4자리 PIN(솔트+SHA-256 · 평문 없음 · 힌트 · 닫으면 재잠금), 전체 백업 포함 · 프로젝트 ZIP(320)/PC 웹 제외.
- **블로그 오타·표기 점검**: `scripts/340-v384-serial-proofreader.js`(블로그 모드 `openProof({mode:'blog'})` · `BLOG_PID='__blog__'`), `scripts/348-v451-blog-tools.js`, `styles/345-v451-blog-tools.css` — 글쓰기 도구줄 아래 [오타 점검] 버튼, 블로그 전용 규칙/무시 목록(`project:'__blog__'`)으로 프로젝트와 완전 분리, 내장 766쌍·전체 공통만 공유, 적용/모두 적용/일괄 적용/무시/방금 적용 되돌리기 → `#blogBody` 텍스트 노드 수정 + input·blogchange 이벤트로 자동 저장 연동.
- **블로그 비밀글(글 잠금)**: `scripts/348-v451-blog-tools.js`, `extras/blog/blog.js`, `styles/345-v451-blog-tools.css` — 글 필드 `lockEnabled·lockSalt·lockHash·lockHint`(솔트+SHA-256 · 평문 PIN 없음), 글쓰기 [잠금(비밀글)] 설정 시트 `#csBlogLockLayer`(켜기·끄기·PIN 변경·힌트 수정 · 현재 PIN 확인), 목록/읽기 잠김 배지 + 본문·썸네일 숨김 + 검색 제외, `#csBlogPostPromptLayer`(힌트 보기 ↔ PIN으로 열기), 목록/다른 화면으로 떠나면 자동 재잠금, 전체·블로그 ZIP 백업/복원 보존.
- **60초 팡팡**: `extras/lounge/match3/match3.js`(엔진 `hasSpecial`·`resolveBurst`, `finishGame`·`runBurstFinish` 유한 라운드/캐스케이드, `m3BurstBanner`, `m3HelpLayer`·게임 방법 버튼), `extras/lounge/match3/match3.css` — 60초 종료 시 남은 특수 아이템(줄 ↔/↕ · 무지개 ✦ · 💣 · 🎲 · 폭탄) 일괄 발동 → 최종 점수·신기록 반영, 남은 아이템 없으면 지연 0, 보드 아래 긴 설명 제거 → 상단 [게임 방법] 버튼(효과음/브금 버튼과 같은 스타일) + 도움말 모달(열면 타이머 일시정지·닫으면 재개), `scripts/337-v381-overlay-dismiss.js` 등록.
- **`scripts/337-v381-overlay-dismiss.js`**: `#csProjectMemoLayer` · `#csProjectMemoPromptLayer` · `#csBlogLockLayer` · `#csBlogPostPromptLayer` · `#m3HelpLayer` 레이어 등록.
- **`scripts/119-studio-main-redesign2026-script.js`**: 작업 공간 허브 맨 아래 [프로젝트 메모] 버튼(`data-project-memo-open`) · '창작소 · v4.5.1'(2곳).
- **버전 표기**: `app/build.gradle` 129/4.5.1 · `scripts/119-…js` '창작소 · v4.5.1'(2곳) · `index.html` v4.5.1 주석/링크(스크립트 190 · 스타일 199 참조) · `CHANGELOG_KO.txt` v4.5.1 · 이 문서. 신규 테스트 `tests/v451-board-3cards.test.cjs`.

- **프로젝트 메모(v4.5.1 · versionCode 129 · 129/4.5.1 · 4자리 PIN)**: `scripts/347-v451-project-memo.js`, `styles/344-v451-project-memo.css`, `scripts/119-studio-main-redesign2026-script.js`, `scripts/337-v381-overlay-dismiss.js`, `db.projectMemos`
- **블로그 오타 점검 · 비밀글(v4.5.1 · versionCode 129 · 129/4.5.1)**: `scripts/340-v384-serial-proofreader.js`, `scripts/348-v451-blog-tools.js`, `styles/345-v451-blog-tools.css`, `extras/blog/blog.js`
- **60초 팡팡 남은 아이템 일괄 발동 · 게임 방법(v4.5.1 · versionCode 129 · 129/4.5.1)**: `extras/lounge/match3/match3.js`, `extras/lounge/match3/match3.css`, `scripts/337-v381-overlay-dismiss.js`

### v4.5.2 (versionCode 130) — 블로그 오타 검수 표기 보강 · 내장 오타 사전 1,018쌍 · 프로젝트 메모 허브 버튼 그라데이션 카드

- **원인**: 블로그 글쓰기 [오타 점검]으로 `너는 나를 많이 힘게 하더라....`(점 4개)를 넣었을 때 0건이 나왔다. 340 엔진은 점이 2개(`..`)일 때만 `format:dupdot` 으로 잡고, 3개 이상은 `…` 가 섞인 문서의 `...` 만 `format:ellipsis` 로 잡았으며 4개 이상(`....`)은 어떤 규칙도 없었다. 블로그 편집기 본문 읽기(`#blogBody` innerHTML → 텍스트 노드)와 적용(`innerHTML` 교체 + `input`/`blogchange`) 경로 자체는 정상(화면의 ’테스트’ · 15자 = 공백 제외 글자 수가 실제 본문과 일치).
- **`scripts/340-v384-serial-proofreader.js`**
  - 표기: 점 4개 이상 연속 마침표를 `format:overdot` 으로 추가 — 제안은 문서가 `…` 를 쓰거나 다른 말줄임표가 없으면 `…`, `...` 만 쓰는 문서면 `...`. 점 2개(`format:dupdot`)·`...`/`…` 혼용(`format:ellipsis`)은 유지. `isPunctDotRun()` 으로 영숫자·`/`·`\`·`:`·`_`·`-`·`?`·`&`·`=`·`@`·`#`·`%` 에 붙은 점(URL·경로·확장자·버전)은 건드리지 않는다.
  - Tier 1 내장 오타 사전 766 → **1,018쌍**(+252쌍). 기존 766쌍 원문 그대로 · `STOP2` · Tier3 이름 규칙 변경 없음. 0 중복 · 0 자기 매핑 · 오른쪽 표기 0오탐 · 깨끗한 문장 0오탐.
  - 헤더 주석 갱신, `window.csSerialProofreader.version` → `4.5.2`.
- **`scripts/119-studio-main-redesign2026-script.js`**: 작업 공간 허브 [프로젝트 메모] 버튼을 바깥 `.studioHubGroup` 감싸개 없이 `.studioSnsEntrance.studioHubPMemoBtn` 독립형 카드로 변경 — [다른 프로젝트 인용]과 같은 둥근 그라데이션·왼쪽 단색 SVG 아이콘·오른쪽 `›` · `'창작소 · v4.5.2'`(2곳).
- **`styles/344-v451-project-memo.css`**: `.studioHubPMemoBtn` 하단 여백(하단 내비 가림 방지) · 아이콘 20px · 라벨 말줄임 · 누름 효과. 그라데이션·테두리·모서리는 160 스타일 공유.
- **`scripts/348-v451-blog-tools.js`**: 헤더 주석 내장 사전 수 766 → 1,018.
- **버전 표기**: `app/build.gradle` 130/4.5.2 · `scripts/119-…js` '창작소 · v4.5.2'(2곳) · `index.html` v4.5.2 주석 · `CHANGELOG_KO.txt` v4.5.2 · 이 문서. 신규 테스트 `tests/v452-blog-proof-and-pmemo-ui.test.cjs`. 새 스크립트/스타일 파일 없음(스크립트 190 · 스타일 199 참조 유지).

- **블로그 오타 검수 표기 보강 · 내장 오타 사전 1,018쌍(v4.5.2 · versionCode 130 · 130/4.5.2)**: `scripts/340-v384-serial-proofreader.js`
- **프로젝트 메모 허브 버튼 그라데이션 카드(v4.5.2 · versionCode 130 · 130/4.5.2)**: `scripts/119-studio-main-redesign2026-script.js`, `styles/344-v451-project-memo.css`

### v4.6.0 (versionCode 131) — 오프라인 자판오타·희귀음절 대확장 ('자판 의심' 감지 · 내장 오타 사전 1,425쌍)

- **`scripts/340-v384-serial-proofreader.js`**
  - 새 감지 층 `자판 의심`(cat:`typo`, 전용 칩 `자판 의심 N`) — 연재본·블로그 공통.
    - 희귀 음절: KS X 1001 상용 2,350음절 + `렜` 밖의 음절(싥·갂·뷁 …). 캐릭터·별칭·설정·프로젝트 이름에 쓰인 음절 제외, 겹받침 보정 제안(싥→실).
    - 낱자 자모: `ㅎㅐㅆ`→했 · `ㄴㅏ`→나처럼 합쳐지지 않은 자모. `ㅋㅋㅋ`·`ㅎㅎ`·`ㅠㅠ`·`ㅜㅜ`·`ㅇㅇ`·`ㄴㄴ`·`ㄱㄱ`·`ㄷㄷ`·`ㅊㅋ`·`ㅇㅋ` 등 웃음·울음·초성 슬랭 제외.
    - 단어 경계 보호 두벌식 자판 오타 114개(`SLIP_RULES`): `랬다→했다`(`그랬다`/`바랬다`/`이랬다`/`저랬다`/`어땠다` 0오탐) · `힘게→힘들게` · `할수잇→할 수 있` 등.
    - 자판 의심은 `batchSafe:false` — 일괄 적용에서 기본 제외(`csProofIncludeTypos` 체크박스 opt-in) · [무시]는 프로젝트/블로그별 `proofreaderIgnore`(`typo:rare:<음절>` / `typo:jamo:<자모>` / `typo:slip:<단어>`).
  - Tier 1 내장 오타 사전 1,018 → **1,425쌍**(+407쌍: 받침 slip · 낱말·부사·외래어·사이시옷). 기존 1,018쌍·`STOP2`·Tier3 그대로.
  - 헤더 주석 갱신, `window.csSerialProofreader.version` → `4.6.0` · `SLIP_RULES`·`COMMON_SYLLABLE_COUNT`·`rareSyllableHint`·`combineJamoRun` 공개.
- **`styles/338-v384-serial-proofreader.css`**: `.csProofBadge-typo`(라이트/다크) · `.csProofCard-typo` 테두리 · `.csProofTypoOpt` 체크박스 행.
- **`scripts/348-v451-blog-tools.js`**: 헤더 주석 내장 사전 1,425쌍.
- **버전 표기**: `app/build.gradle` 131/4.6.0 · `scripts/119-…js` '창작소 · v4.6.0'(2곳) · `index.html` v4.6.0 주석 · `CHANGELOG_KO.txt` v4.6.0 · 이 문서. 신규 테스트 `tests/v460-keyboard-typo-expansion.test.cjs`. 새 스크립트/스타일 파일 없음(스크립트 190 · 스타일 199 참조 유지).

- **자판 의심 · 희귀음절 · 자판 오타 대확장(v4.6.0 · versionCode 131 · 131/4.6.0)**: `scripts/340-v384-serial-proofreader.js`, `styles/338-v384-serial-proofreader.css`, `scripts/119-studio-main-redesign2026-script.js`

## 기능별 파일 찾기 (파일명 키워드)

- **소재 보관함(v4.4.0 · versionCode 125 · 125/4.4.0 · 4탭: 보관함·룰렛·미션·묘사 사전 · 프로젝트로 보내기 · 내 대사/묘사 기록)**: `extras/idea-vault/idea-vault-data.js`, `scripts/344-v440-idea-vault.js`, `styles/341-v440-idea-vault.css`, `extras/toolbox/toolbox.js`, `scripts/337-v381-overlay-dismiss.js`(레이어 4개)
- **스와이프 먹통 복구 · 새 프로젝트 모달 최상단/탭 유지 · '↑ 위로 올라가기' 스크롤 조건(v4.4.1 · versionCode 126 · 126/4.4.1)**: `scripts/336-v371-home-tab-swipe.js`, `scripts/339-v382-project-nav-swipe.js`, `scripts/345-v441-swipe-recovery-and-project-modal.js`, `styles/342-v441-swipe-recovery-and-project-modal.css`, `scripts/041-fix24-diary-memo-polish.js`
- **프로젝트 5탭 컨텍스트 유지 · 뒤로가기 순서 · 일기 모달 한 화면 압축(v4.4.2 · versionCode 127 · 127/4.4.2)**: `scripts/127-studio-final-project-context-navigation.js`, `scripts/346-v442-project-nav-context-and-back.js`, `styles/343-v442-project-nav-and-diary-modal.css`, `scripts/041-fix24-diary-memo-polish.js`

- **배경 명칭 사전(v4.3.0 · versionCode 123 · 123/4.3.0 · 33팩 990개 · 팩별 대표 일러스트 WebP 33장)**: `extras/bg-dict/bg-dict-packs.js`, `extras/bg-dict/images/`, `scripts/342-v420-bg-dict.js`, `styles/340-v420-bg-dict.css`, `extras/toolbox/toolbox.js`(단색 책 SVG), `scripts/337-v381-overlay-dismiss.js`(`#csBgDictLightbox`)
- **배경 명칭 사전 이미지 경로(v4.3.1 · versionCode 124 · 124/4.3.1)**: `MainActivity.java`(`shouldInterceptRequest` 의 `/extras/` 이미지 서빙), `scripts/342-v420-bg-dict.js`(`IMG_BASE = 'extras/bg-dict/'` 상대 경로)
- **시크릿 메모(v4.1.0 · versionCode 121 · 121/4.1.0 · 바텀시트·메모별 4자리 PIN·힌트)**: `scripts/341-v410-secret-memo.js`, `styles/339-v410-secret-memo.css`, `scripts/337-v381-overlay-dismiss.js`(레이어 등록), `db.secretMemos`
- **음악 재생 중 휴게실 미니게임 BGM 양보(v4.0.1 · versionCode 120 · 120/4.0.1)**: `extras/lounge/game-sfx.js`(userMusicPlaying·bgmYielded·noteUserMusicState), `scripts/113-mp3-experiment-round1-script.js`(notifyGameAudioMusicState), `java/.../MusicPlaybackService.java`·`MainActivity.java`(오디오 포커스 보호)
- **v4.0.0 구조 개선(119/4.0.0 · 1~5차)**: `docs/architecture-audit-v4.md`(분석), `docs/performance-v4.md`(성능 측정), `scripts/012b-timeline-subevents.js`(012 분리), `scripts/320-creative-export20261226.js`(proofreader 제외), `extras/creative-import.js`·`docs/app.js`(구 ZIP 호환)
- **타임라인 세부 사건(추가/수정/삭제/댓글/PDF, fix24)**: `scripts/012b-timeline-subevents.js` (v4.0.0 3차에서 012-core-app.js 끝에서 분리), 기본 타임라인: `scripts/012-core-app.js`, 직접 정렬: `scripts/014-timeline-manual-sort.js`
- **홈 4탭 실시간 2D 뷰페이저(v3.8.0)**: `scripts/336-v371-home-tab-swipe.js`, `styles/337-v372-home-tab-slide.css`
- **홈 4탭 드래그 저항 · 방향별 슬라이드 전환(v3.7.2)**: `styles/337-v372-home-tab-slide.css`, `scripts/336-v371-home-tab-swipe.js`
- **홈 4탭 슬라이드 시 메모 · 음악 하단 고정 바 들썩임 수정(v3.7.3)**: `scripts/336-v371-home-tab-swipe.js`, `styles/337-v372-home-tab-slide.css`, `extras/standalone-memos.css`(고정 바 `.standaloneMemoComposer`), `styles/210-uiux1v18-music-controller-final-priority.css`(고정 바 `#musicPlayerCard`)
- **앱 전체 떠 있는 팝업·드롭다운 뒤로가기 정리 + 유령 팝업 차단(v3.8.1 · versionCode 114 · 114/3.8.1)**: `scripts/337-v381-overlay-dismiss.js`
- **프로젝트 안 [개요 ↔ 작업 공간] 실시간 2D 뷰페이저 스와이프(v3.8.1 · versionCode 114 · 114/3.8.1)**: `scripts/338-v381-project-tab-swipe.js`
- **프로젝트 내부 하단 메뉴 스와이프(개요/작업 공간→메모→음악→백업) + 빈 화면 수정(v3.8.2 · versionCode 115 · 115/3.8.2)**: `scripts/339-v382-project-nav-swipe.js`, `scripts/338-v381-project-tab-swipe.js`(비활성 스텁), `styles/337-v372-home-tab-slide.css`(스테이지 스타일 재사용)
- **음악 '듣던 곳으로 자동 이동' 5분 쿨타임(v3.8.2 · versionCode 115)**: `scripts/286-music-auto-scroll-notification20261221.js`
- **프로젝트 하단 메뉴 5탭 전체 스와이프(내보내기/휴지통 포함) + 메모→홈 복귀 세로 들썩임 0px + 하단 active 5탭 정리(v3.8.3 · versionCode 116 · 116/3.8.3)**: `scripts/339-v382-project-nav-swipe.js`, `scripts/127-studio-final-project-context-navigation.js`
- **연재본 1차 오타·표기 점검 내장 오타 사전 대폭 확장(79→373쌍 · v3.8.5 · versionCode 118 · 118/3.8.5)**: `scripts/340-v384-serial-proofreader.js`
- **연재본 1차 오타·표기 점검(내장 맞춤법 · 내 교정 사전 전체 공통/이 프로젝트만 · 캐릭터·설정 이름 후보 · 무시 목록 · 적용/되돌리기 · v3.8.4 · versionCode 117 · 117/3.8.4)**: `scripts/340-v384-serial-proofreader.js`, `styles/338-v384-serial-proofreader.css`, `scripts/337-v381-overlay-dismiss.js`, `scripts/320-creative-export20261226.js`, `extras/creative-import.js`
- **터치 파란 하이라이트 제거 · 은은한 눌림 효과 · 홈 4탭 스와이프(v3.7.1)**: `styles/336-v371-tap-highlight-and-swipe.css`, `scripts/336-v371-home-tab-swipe.js`
- **조직도 피커 스크롤 유지 · 내부 관계도 탭 칩 축소(v3.7.0)**: `styles/335-v370-org-picker-tabs.css`, `scripts/322-org-relation-chart20261227.js`
- **그룹·파일 내부 스크롤 복원 · 채팅소설 캡쳐 저장 버튼(v3.6.9)**: `styles/334-v369-chat-capture-buttons.css`, `scripts/335-v369-scroll-restore-and-chat-capture.js`
- **프로젝트 내 전체 검색**: `styles/309-project-global-search20261225.css`, `scripts/309-project-global-search20261225.js`
- **백업·복원·권한 설정**: `styles/310-backup-and-permissions20261225.css`, `scripts/310-backup-and-permissions20261225.js`, `scripts/313-backup-safety-v303.js`
- **설정 · 세계관 [계급] (v3.3.0)**: `styles/324-world-rank-system20261227.css`, `scripts/324-world-rank-system20261227.js`
- **v3.4.2 보드 4건 UI(체크박스·프로필 탭·그룹 관리 작성창 유지·연재본 버튼·PIN 4칸·블로그 별)**: `styles/326-v342-board-ui.css`, `scripts/325-v342-board-ui.js`
- **v3.4.3 보드 4건(PIN 4+4 소라벨·아담한 박스 · 잠금 해제 창 정돈 · 네이티브 창 5:5/글꼴 · 그룹/파일 1줄화)**: `styles/327-v343-board-fix.css`, `scripts/326-v343-board-fix.js`
- **v3.4.5(파일 안 시크릿 카드 통일 · 그룹/폴더/파일 관리 콤팩트 · 이미지 자료 2열 정리 · 글꼴 설정 모달)**: `styles/328-v345-secret-and-manage-ui.css`
- **설정 2탭·문화·법칙·직업·특수 연동 (v3.0.0)**: `styles/312-settings-v300.css`, `scripts/312-settings-v300.js`, `scripts/238-settings-category-ui-corrected-logic.js`, `scripts/303-setting-linked-characters20261223.js`, `scripts/304-setting-character-sync20261224.js`, `scripts/309-project-global-search20261225.js`
파일명과 원본 id에 아래 키워드가 들어간 파일을 찾으면 됩니다. 전체 순서는 위 로드 순서 목록을 보세요.

- **타임라인**: `styles/013-fix24-timeline-order-styles.css`, `scripts/014-timeline-manual-sort.js`, `scripts/015-timeline-diary-bulk.js`, `scripts/043-fix24-timeline-toolbar.js`, `styles/050-fix24-round6-timeline-bulk-check-fix.css`, `styles/172-fix30-round19-timeline-category-styles.css`, `scripts/173-fix30-round19-timeline-category-script.js`
- **관계도·인물관계**: `styles/251-relations-filter-row2026.css`, `scripts/252-relations-filter-row-logic2026.js`, `styles/281-person-relation-viz-style20261220.css`, `scripts/282-person-relation-viz20261220.js`
- **선택모드(공용)**: `styles/005-fix17-styles.css`, `styles/044-fix24-round2-feedback-styles.css`, `styles/300-serial-foreshadow-selection20261223.css`, `styles/305-long-sentence-vault20261224.css`, `styles/306-media-and-story-select-v261.css`, `styles/307-unified-select-mode20261225.css`, `scripts/301-serial-foreshadow-selection20261223.js`, `scripts/305-long-sentence-vault20261224.js`, `scripts/306-media-and-story-select-v261.js`, `extras/character-timeline.js`
- **캐릭터·능력치·스킬·분기**: `styles/243-character-serial-refine2026.css`, `scripts/244-character-serial-refine-logic2026.js`, `styles/259-november-stats-horizontal-scroll2026.css`, `styles/275-studio-character-flags20261216.css`, `styles/276-studio-bulk-video-character-layout20261217.css`, `scripts/280-character-stat-graph20261220.js`, `scripts/287-pdf-export-character-extras20261221.js`, `styles/290-character-skill-styles20261222.css`, `scripts/291-character-skill-system20261222.js`, `scripts/293-character-branch-profiles20261222.js`, `scripts/295-character-identity-chips-script20261222.js`
- **설정·분류·카테고리**: `styles/118-studio-more-inline-settings20260926.css`, `styles/172-fix30-round19-timeline-category-styles.css`, `scripts/173-fix30-round19-timeline-category-script.js`, `styles/237-settings-category-ui-corrected.css`, `scripts/238-settings-category-ui-corrected-logic.js`, `styles/239-story-category-layout2026.css`, `scripts/240-story-category-layout-logic2026.js`, `styles/247-settings-group-manager-button-sizing2026.css`, `styles/248-settings-group-rows-spacing2026.css`
- **창작물·작품·썰·연재·SNS·채팅소설**: `scripts/022-fix25-long-writing-bookmarks.js`, `scripts/023-fix25-reader-stabilization.js`, `styles/025-fix26-writing-type-style.css`, `scripts/026-fix26-writing-type.js`, `scripts/027-fix26-story-folder-inner-sort-patch.js`, `scripts/028-fix26-long-annotation-internal-links.js`, `styles/035-fix27-creative-work-large-paste-style.css`, `scripts/036-fix27-creative-work-large-paste-final-script.js`, `scripts/052-creative-links.js`, `scripts/059-fix25-creative-manual-sort.js`, `scripts/060-fix25-reader-bookmark-polish.js`, `scripts/061-fix25-reader-absolute-final.js`, `scripts/067-fix26-test6-writing-input-ux.js`, `scripts/068-fix26-phase3-history-and-writing-scroll.js`, `scripts/069-fix26-expanded-writing-android-enter-final.js`, `scripts/070-fix26-expanded-writing-textarea-final.js`, `scripts/072-fix27-fanwork.js`, `styles/076-creative-work-preview-styles.css`, `scripts/077-creative-work-preview-links.js`, `styles/078-fix27-creative-work-round5-styles.css`, `scripts/079-fix27-creative-work-round5-script.js`, `styles/103-fix27-creative-work-stability-styles.css`, `scripts/104-fix27-creative-work-stability-final-script.js`, `styles/105-fix27-creative-work-unified-styles.css`, `scripts/106-fix27-creative-work-unified-editor.js`, `scripts/110-fix28-bulk-serials-selectable.js`, `scripts/130-studio-final-reader-width-guard20260924-b.js`, `styles/132-fix19-story-folder-reader-style.css`, `scripts/133-fix19-story-folder-reader.js`, `styles/146-uiux1v26-story-direct-final.css` … 외 33개
- **PDF·인쇄·내보내기**: `scripts/021-fix25-manual-order-export-pdf.js`, `styles/038-source-detail-footer-print-layout.css`, `scripts/157-selected-export-sseol-sns-chatnovel.js`, `styles/191-v32-selected-export-layout.css`, `scripts/193-v39-project-folders-and-pdf.js`, `scripts/287-pdf-export-character-extras20261221.js`, `scripts/289-pdf-first-page-fit20261221.js`
- **음악**: `scripts/073-mp3-exp3-global-music-handlers.js`, `styles/112-mp3-experiment-round1-style.css`, `scripts/113-mp3-experiment-round1-script.js`, `styles/115-music-search-and-scroll-fix.css`, `scripts/116-studio-music-filter.js`, `styles/144-uiux1v17-music-controller-final.css`, `styles/174-mp3-exp3-project-music-styles.css`, `styles/206-uiux1v13-music-dock-width-final.css`, `styles/207-uiux1v15-music-final.css`, `scripts/208-uiux1v15-music-final-script.js`, `styles/209-uiux1v16-music-dock-size-only.css`, `styles/210-uiux1v18-music-controller-final-priority.css`, `styles/211-uiux1v19-music-polish-final-priority.css`, `scripts/212-uiux1v19-music-header-order.js`, `styles/213-uiux1v20-music-controls-center-fix.css`, `styles/232-music-scroll-actual-final-fix.css`, `scripts/233-music-scroll-viewport-fix.js`, `styles/263-studio-music-background-tint-removal.css`, `scripts/286-music-auto-scroll-notification20261221.js`
- **백업·ZIP·복원·저장소**: `scripts/062-fix26-backup-phase1.js`, `scripts/065-fix26-global-draft-autosave-patch.js`, `styles/131-studio-project-backup-and-trash-label20260925-safe.css`, `scripts/147-uiux1v26-story-backup-files.js`, `scripts/288-db-storage-idb20261221.js`
- **휴게실·미니게임**: `styles/148-studio-breakroom-styles.css`, `styles/150-uiux1v34-breakroom-mobile-fix.css`, `scripts/151-uiux1v34-breakroom-routing-fix.js`, `scripts/215-uiux1v36-breakroom-back-route.js`, `styles/218-uiux1v40-breakroom-only-fix.css`, `styles/229-uiux1v51-more-gomoku.css`, `styles/230-uiux1v53-breakroom-audio-pause.css`, `extras/lounge/game-resume.js`, `extras/lounge/game-resume.css`, `extras/lounge/game-sfx.js`, `extras/lounge/match3/*`, `extras/lounge/chess/*`, `extras/lounge/blockdrop/*`, `extras/lounge/linkblast/*`
- **테마·레이아웃·UI**: `scripts/001-boot-theme.js`, `styles/011-v25-compact-group-layout.css`, `styles/038-source-detail-footer-print-layout.css`, `styles/076-creative-work-preview-styles.css`, `styles/112-mp3-experiment-round1-style.css`, `scripts/113-mp3-experiment-round1-script.js`, `styles/114-studio-main-redesign2026.css`, `styles/117-studio-workspace-direct20260925.css`, `styles/118-studio-more-inline-settings20260926.css`, `scripts/119-studio-main-redesign2026-script.js`, `styles/120-studio-main-followup.css`, `styles/122-studio-project-bottom-nav-round9.css`, `styles/124-studio-round12-styles.css`, `styles/126-studio-final-project-context-styles.css`, `scripts/127-studio-final-project-context-navigation.js`, `styles/129-studio-final-visual-correction20260924-b.css`, `styles/131-studio-project-backup-and-trash-label20260925-safe.css`, `styles/134-v29-project-card-alignment.css`, `styles/136-v64-corrections.css`, `styles/137-v66-card-only-layout.css`, `styles/138-uiux1v05-styles.css`, `scripts/139-uiux1v05-script.js`, `styles/140-uiux1v05-flash.css`, `styles/141-uiux1v12-corrections.css`, `styles/142-uiux1v14-styles.css`, `scripts/143-uiux1v14-script.js`, `styles/144-uiux1v17-music-controller-final.css`, `styles/145-uiux1v22-correction.css` … 외 77개

## 원본 분리 기준과 검증

- 분리 도구/검증 스크립트: `/workspace/tmp_work/index-split/split.py`, `verify_roundtrip.py` (작업 기록용, 저장소에는 포함하지 않음)
- 원본 커밋: `c961953` (v2.4.4) `app/src/main/assets/index.html` — SHA-256 `b41bf44d7b9b06d488f72985753c0938bb26fd1e4512a6d390006ba46d6ceb9a`
- 분리 파일 전체 목록: 148 CSS + 121 JS = 269개, 모두 원본 블록 내용을 공백·주석까지 그대로 보존
- `scripts/*.js` 121개 전부 `node --check` 통과


### v4.6.1 (versionCode 132) — 프로젝트 개요·작업 공간 공용 헤더·본문 순서 개편 · 컴팩트 빠른 메모 · 프로젝트 메모 3탭 양방향 연동 · 하단 여백 축소 · 프로젝트 목록 정리
- **공용 상단 헤더 + 개요 본문 순서**: `scripts/119-studio-main-redesign2026-script.js` — `#studioHub` 첫머리에 `.studioHubSharedHead`(표지 → 이름+[프로젝트 편집] → 생성일자) → `#studioHubTabs` 순으로 두 탭 공통 렌더(탭 전환 제로 점프). 개요 본문은 `.studioHubWorkBox`(작품 배지 + `#studioHubAlarmCard` 알람) → `.studioOverviewStats` → `.studioHubRecentGroup` → `.studioHubDescription` 순서. `extras/project-alarm.js` 는 공용 클래스로 알람 카드를 채우고 `window.refreshProjectAlarmCard` 를 노출.
- **작업 공간 빠른 메모 컴팩트 · 프로젝트 메모 3탭**: `scripts/347-v451-project-memo.js`, `styles/344-v451-project-memo.css`, `styles/346-v461-hub-redesign.css` — [프로젝트 메모] | [빠른 메모] | [메모 관리] 3탭. [빠른 메모] 탭은 작업 공간 상단 빠른 메모와 같은 `db.quickMemos` 원본을 읽고 써서 추가·삭제가 양쪽에 즉시 반영된다(`quickListFor/quickAdd/quickDelete`, 열린 시트는 `renderQuickMemos` 래핑으로 즉시 재렌더).
- **하단 여백 축소**: `styles/344-v451-project-memo.css` `.studioHubPMemoBtn{margin-bottom:0}` · `styles/346-v461-hub-redesign.css` 프로젝트 홈 패딩 = 하단 내비 높이 + 14px.
- **프로젝트 목록 정리**: `styles/346-v461-hub-redesign.css` — 목록형 카드 그리드(표지 88px · 제목/날짜/종류 배지 · 설명 · 요약 알약 · 수정/삭제 버튼) · 라이트/다크 대칭 · 360px 넘침 0.
- **버전 표기**: `app/build.gradle` 132/4.6.1 · `scripts/119-…js` '창작소 · v4.6.1'(2곳) · `index.html` v4.6.1 주석/링크(스크립트 190 · 스타일 200 참조) · `CHANGELOG_KO.txt` v4.6.1 · 이 문서. 신규 테스트 `tests/v461-project-redesign-and-quickmemo.test.cjs`.
- **프로젝트 개요·작업 공간 개편 · 빠른 메모 3탭(v4.6.1 · versionCode 132 · 132/4.6.1)**: `scripts/119-studio-main-redesign2026-script.js`, `scripts/347-v451-project-memo.js`, `styles/344-v451-project-memo.css`, `styles/346-v461-hub-redesign.css`, `extras/project-alarm.js`

### v4.6.2 (versionCode 133) — 프로젝트 카드 지정색·배지 정렬 · 개요 알약 가로 스크롤 복구 · 빠른 메모 높이 통일
- **프로젝트 카드 지정색·배지 정렬**: `styles/346-v461-hub-redesign.css` — 목록형 카드 상단 3.5px `--pcolor` 띠(::before) + 38px 색 워시(라이트/다크). `grid-template-rows:auto auto auto auto!important` + `.projectTitleWrap{flex:0 0 auto!important}` 로 옛 137 의 110px 행 높이를 덮어 [작품] 배지를 제목·날짜 바로 아래(표지 오른쪽 열)에 붙임.
- **개요 알약 가로 스크롤 복구**: `styles/346-v461-hub-redesign.css` — `.studioOverviewStats` 가 overflow-x:auto 스크롤러(터치 pan 허용 · overscroll-behavior-x:contain), `.projectStats` 는 flex:0 0 auto + width:max-content + overflow:visible. 339/336 스와이프의 hasHorizontalScroller 가 이 상자를 찾아 가로 드래그를 탭 전환으로 가로채지 않음.
- **빠른 메모 높이 통일**: `styles/346-v461-hub-redesign.css` `.quickMemoComposer` align-items:start · textarea 44px(min-height 44) · button 44px, `scripts/119-studio-main-redesign2026-script.js` 자동 확장 `Math.min(140,Math.max(44,t.scrollHeight||44))`.
- **버전 표기**: `app/build.gradle` 133/4.6.2 · `scripts/119-…js` '창작소 · v4.6.2'(2곳) · `index.html` v4.6.2 주석(스크립트 190 · 스타일 200 그대로) · `CHANGELOG_KO.txt` v4.6.2 · 이 문서. 신규 테스트 `tests/v462-project-polish.test.cjs`.
- **프로젝트 카드·알약 스크롤·빠른 메모(v4.6.2 · versionCode 133 · 133/4.6.2)**: `styles/346-v461-hub-redesign.css`, `scripts/119-studio-main-redesign2026-script.js`

### v4.6.3 (versionCode 134) — 프로젝트 파일 영역 · 시크릿 카드 · 2열 격자 디자인 통일
- **프로젝트 파일 영역**: `styles/346-v461-hub-redesign.css` — `.projectFolderManageBar` 헤어라인 헤더 줄 + 36px·라운드 12px [파일 관리] 버튼. `.projectFolderBlock` 상단 3.5px `--folderColor` 페이드 띠 + 44px 색 워시 + 라운드 표시 점 + 알약 개수 배지. `.folderNativeCard` 와 폴더 안 카드 3.5px `--pcolor` 페이드 띠 + 색 워시(라이트 14% · 다크 22%) · 32px 라운드 10px [수정]/[삭제] 버튼 통일.
- **시크릿 카드**: `styles/346-v461-hub-redesign.css` — 목록 위 `.secretProjectCard` min-height 168px + `--pcolor` 페이드 띠/색 워시, 폴더 안 시크릿 카드는 ::after 띠 + 색 워시. 문구 옆 단색 자물쇠 아이콘(SVG mask) · 잠금 배지 단색화 · [수정] 버튼 일반 카드와 동일. 제목/설명 숨김 규칙 유지.
- **2열 격자**: `styles/346-v461-hub-redesign.css` — `.fix27ProjectViewCards` 구조 유지, 카드 상단 `--pcolor` 3.5px 페이드 띠 + 38px 색 워시, [수정]/[삭제] 버튼 32px·라운드 10px 로 통일.
- **버전 표기**: `app/build.gradle` 134/4.6.3 · `scripts/119-…js` '창작소 · v4.6.3'(2곳) · `index.html` v4.6.3 주석(스크립트 190 · 스타일 200 그대로) · `CHANGELOG_KO.txt` v4.6.3 · 이 문서. 신규 테스트 `tests/v463-project-home-unify.test.cjs`.
- **프로젝트 홈 디자인 통일(v4.6.3 · versionCode 134 · 134/4.6.3)**: `styles/346-v461-hub-redesign.css`

### v4.6.4 (versionCode 135) — 홈 상단 브랜드 헤더 · 즐겨찾는 프로젝트 · 블로그 · 최근 프로젝트 마감 통일
- **브랜드 헤더**: `styles/346-v461-hub-redesign.css` — 유리 초승달 로고 이미지 그대로, 로고 뒤 테마별 라디얼 글로우 + 제목/부제 위계 정리.
- **즐겨찾는 프로젝트**: `scripts/119-studio-main-redesign2026-script.js` · `styles/346-v461-hub-redesign.css` — 노란 ★ 이모지 → 프로스티드 글래스 알약 배지 + SVG 별, 프로젝트 색 `--pcolor` 로 70%-soft 3.5px 페이드 띠/색 워시 · 16px 라운드.
- **SUNI,E 블로그 배너**: 클릭 동작·보라 별가루 그대로, 테두리·안쪽 대비·글로우·간격 정돈.
- **최근 프로젝트 행**: 은은한 `--pcolor` 3px 띠 + 색 워시 · 12px 썸네일, ◎ → 폴더 색 소프트 도트 배지, 시크릿 행 비공개 유지.
- **섹션 헤더 · 전체보기 › · 리듬**: 즐겨찾는 프로젝트 · 최근 프로젝트 · 프로젝트 헤더 활자/간격 통일 · 가로 넘침 0.
- **하단 메뉴 중앙 + 버튼**: `styles/346-v461-hub-redesign.css` — 앱 기본색 은은한 그라데이션 + 헤어라인 림 하이라이트 + 부드러운 그림자(라이트/다크 대칭).
- **버전 표기**: `app/build.gradle` 135/4.6.4 · `scripts/119-…js` '창작소 · v4.6.4'(2곳) · `index.html` v4.6.4 주석(스크립트 190 · 스타일 200 그대로) · `CHANGELOG_KO.txt` v4.6.4 · 이 문서. 신규 테스트 `tests/v464-home-top-polish.test.cjs`.
- **홈 상단 디자인 통일(v4.6.4 · versionCode 135 · 135/4.6.4)**: `styles/346-v461-hub-redesign.css`, `scripts/119-studio-main-redesign2026-script.js`

### v4.7.0 (versionCode 136) — 메모 · 음악 · 더보기 3탭 전체 디자인 통일
- **공통 언어**: `styles/347-v470-memo-music-more-unify.css`(신규 · 346 뒤 · 307 앞) — 16px 라운드 카드 · 1px 헤어라인(라이트/다크 대칭) · 앱 기본 보랏빛 `--v470-accent(#7b61a8)` 70%-soft 상단 3.5px 페이드 띠(::before) + 은은한 상단 색 워시(라이트 10% · 다크 15%) · 단색 외곽선 SVG 아이콘 · 32~40px/10~11px 라운드/700 버튼 · 360px 가로 넘침 0.
- **메모 탭**: `extras/standalone-memos.js` · `styles/347` — 헤더 20px/800 · 헤어라인 검색칸(돋보기 SVG) · [캘린더 가기] 34px·라운드 10px·달력 SVG. 메모 카드 16px/헤어라인/보랏빛 페이드 띠+색 워시, 색 메모는 색 채움 유지 + 톤온톤 띠, 날짜는 월·일·시:분으로 짧게, 연필 SVG [수정] 28px 버튼. 작성 바 유리 패널(반투명+블러), 팔레트 24px 스와치 + 보랏빛 선택 링, [저장] 보랏빛 그라데이션, [시크릿 메모]·잠긴 메모 🔒 → 단색 자물쇠 SVG.
- **음악 탭**: `scripts/113-mp3-experiment-round1-script.js` · `index.html` · `styles/347` — 헤더 20px/800 · 곡 수 알약 · [새로고침] SVG. 재생 카드 16px/헤어라인/보랏빛 띠·워시 · 라벨 도트 · ⏮ ▶ ⏭ → 단색 SVG(재생↔일시정지 두 갱신 지점 모두) · 메인 재생 보랏빛 그라데이션 · 셔플/반복 켜짐 은은한 강조. 정렬·[숨긴 음악 관리]·검색칸 40px 통일. 곡 행 14px 카드/3px 띠·워시 · 재생 중 보랏빛 그라데이션 · ▶ ■ → 단색 SVG 34px 버튼. 위치·숨김(342)·스크롤 복원(343)·5분 쿨타임·BGM 양보(v4.0.1) 그대로.
- **더보기 탭**: `scripts/119-studio-main-redesign2026-script.js` · `extras/toolbox/toolbox.js` · `styles/347` — 한 화면 5카드 배치 유지, 카드 16px/헤어라인/보랏빛 띠·워시, h3 800 + 보랏빛 막대, 행은 단색 SVG 아이콘 칩(24px) + 라벨 + 쉐브론 SVG. ◐ ☀ ☾ ▣ ♧ ▷ ▤ ⓘ · 🧰 🎮 → 전부 단색 외곽선 SVG. 앱 가이드 모달 카드 16px. 도구함(#studioToolbox) 카드 16px/띠·워시·44px 아이콘 칩 + 8개 도구 아이콘 모두 1.65 선 굵기 SVG · 뒤로가기 SVG.
- **버전 표기**: `app/build.gradle` 136/4.7.0 · `scripts/119-…js` '창작소 · v4.7.0'(2곳) · `index.html` v4.7.0 주석/링크(스크립트 190 · 스타일 201) · `CHANGELOG_KO.txt` v4.7.0 · 이 문서. 신규 테스트 `tests/v470-memo-music-more-unify.test.cjs`.
- **3탭 디자인 통일(v4.7.0 · versionCode 136 · 136/4.7.0)**: `styles/347-v470-memo-music-more-unify.css`, `extras/standalone-memos.js`, `scripts/113-mp3-experiment-round1-script.js`, `scripts/119-studio-main-redesign2026-script.js`, `extras/toolbox/toolbox.js`, `index.html`

### v4.7.1 (versionCode 137) — 스킬 속성(빠른 선택 칩 + 직접 입력 · 직접 입력 값은 칩으로 저장) · PC/PDF 반영
- **스킬 속성**: `scripts/291-character-skill-system20261222.js` · `scripts/293-character-branch-profiles20261222.js` · `styles/290-character-skill-styles20261222.css` — 설정 '스킬' 문서·개별 스킬 편집창에 `속성` 빠른 선택 칩(불·물·빛·어둠·바람·대지·번개·얼음·정신·무속성) + 직접 입력(최대 30자, 한 개). 직접 입력해 저장한 값은 `db.skillAttrCustom` 에 쌓여 다음부터 점선 커스텀 칩(× 로 목록 정리)으로 재선택. 캐릭터 상세 스킬 행은 세부 분류 배지 아래 속성 배지, 상세 모달 그리드·설정 상세 칩·PDF 스킬 행/메타·TXT 에 반영.
- **PC 웹·ZIP**: `scripts/320-creative-export20261226.js` · `extras/creative-import.js` · `docs/app.js` · `docs/style.css` — `skillAttr` 왕복(구버전 호환) · `payload.skillAttrCustom` 로 커스텀 칩 목록 왕복 · PC 웹 편집 칩/배지/목록 메타 반영(커스텀 목록은 localStorage `cs_skill_attr_custom_v1`).
- **버전 표기**: `app/build.gradle` 137/4.7.1 · `scripts/119-…js` '창작소 · v4.7.1'(2곳) · `index.html` v4.7.1 주석(스크립트 190 · 스타일 201 그대로) · `CHANGELOG_KO.txt` v4.7.1 · 이 문서. 신규 테스트 `tests/v471-skill-attribute.test.cjs`.
- **스킬 속성 · PC/PDF 반영(v4.7.1 · versionCode 137 · 137/4.7.1)**: `scripts/291-character-skill-system20261222.js`, `scripts/293-character-branch-profiles20261222.js`, `styles/290-character-skill-styles20261222.css`, `scripts/320-creative-export20261226.js`, `extras/creative-import.js`, `docs/app.js`, `docs/style.css`, `index.html`



### v4.8.0 (versionCode 138) — 음악·더보기 수정 + 캘린더·가계부 개편 + 라이트 모드 3건 + 스킬 속성 칩 정리
- **스타일 추가**: `styles/348-v480-calendar-ledger-light.css` (347 뒤 · 307 앞 · 스타일 202 · 스크립트 190)
- **음악 목록 페이드**: `#music .musicPage` 여백 예약 제거 · `#music #musicList` 가로 페이드 마스크(카드 위 146~186px 구간) · `padding-bottom:166px`(선택 모드 312px)
- **더보기 클립**: `#studioMore .studioMoreGroup{overflow:hidden}` — 상단 3.5px 띠/워시를 16px 라운드 안에 가둠
- **홈 폴더 점**: `.projectFolderName::before` 18px 방사형 그라데이션 점+할로(overflow:hidden 클립 해소 · padding-left 24px)
- **즐겨찾기 ☆ 배지**: 라이트(`:root:not([data-mode="dark"])`) 흰 프로스티드 유리 + 딥골드 #8a6413 + 헤어라인
- **라이트 버튼 헤어라인**: `:where(html[data-mode="light"]) button, .btn{border-color:color-mix(line 68%, muted)}` + 하단 내비 예외
- **캘린더 모드**: `#studioStandaloneCalendar` — 헤더 20px/800·[가계부 모드][메모 가기] 34px · 월 이동 ‹오늘› · 범례 · 7×6 격자(오늘/선택일 강조) · 선택일 상세 카드(페이드 띠/워시) · +일기/+타임라인/+스케줄 36px · 필터 칩 · 빈 상태 점선 박스 · 기록 카드
- **가계부 모드**: 요약 카드 5장(16px·의미별 --lg-* 색조) · 월 이동 ‹ › · 범례 · 격자(도트) · 선택일 상세/하루내역/계산기 카드 · 계산기 둥근 키 48px · 모달 · `extras/standalone-memos.js` 뒤로가기 문구 정리
- **스킬 속성 칩(v4.7.1 보완)**: `scripts/291-character-skill-system20261222.js` 기본 카드(SKILL_ATTRS) 제거 · `db.skillAttrCustom` 만 칩 · 기존 스킬 skillAttr 자동 수집 `collectExistingSkillAttrs()` · `styles/290` 컴팩트 편집 필드(라벨 · 한 줄 가로 스크롤 28px 칩 · 38px 입력) · `scripts/293` 분기 편집 공유 · `extras/creative-import.js` 기본 속성 제외 필터 제거 · `docs/app.js`·`docs/style.css` PC 동일(cs_skill_attr_custom_v1 · `pcCollectExistingSkillAttrs`)
- **버전 표기**: `app/build.gradle` 138/4.8.0 · `scripts/119-…js` '창작소 · v4.8.0'(2곳) · `index.html` v4.8.0 주석/348 링크 · `CHANGELOG_KO.txt` v4.8.0 · 이 문서.

---

### v4.8.1 (versionCode 139) — 음악 선택모드·라이트 ☆·홈 폴더 띠 + 프로젝트 안 색 버튼 공통 그라데이션
- **스타일 추가**: `styles/349-v481-music-select-star-folder-gradient.css` (348 뒤 · 307 앞 · 스타일 203 · 스크립트 190)
- **음악 선택모드**: `#music #musicList .musicSelectionMark{display:none}` · 선택 행 왼쪽 강조선(inset 3px)+테두리+옅은 색 워시 · padding-left 12px 유지
- **라이트 ☆ 배지**: 별 `#d9a520` · 아이콘 `#e0b03a` + 웜 글로우(다크 그대로)
- **홈 카드 상단 띠 · 워시**: 즐겨찾기·최근 행·목록/격자 카드·시크릿·폴더 카드·폴더 안 카드의 `::before`/`::after` 양끝 페이드(라운드 모서리 클립 해소) · 띠 70/41/8%→60/35/7% · 워시 라이트 8%·다크 13%(폴더 카드 7%·12%)
- **폴더 점 할로**: `.projectFolderName::before` 원형 18px · 9px 반지름 방사형 페이드
- **프로젝트 색 버튼 그라데이션**: `body.studioDetail, body:has(#studioBottomNav[data-project-context="yes"])` 토큰 `--v481-grad`(88%+흰 → 84%+검, 모달 primary 와 같은 공식) · primary 버튼·색 활성 탭/칩/세그먼트·기존 그라데이션 버튼(메모 저장·음악 재생·가계부 기록)에 적용 · danger/중립/프로젝트 밖 제외
- **버전 표기**: `app/build.gradle` 139/4.8.1 · `scripts/119-…js` '창작소 · v4.8.1'(2곳) · `index.html` v4.8.1 주석/349 링크 · `CHANGELOG_KO.txt` v4.8.1 · 이 문서. 신규 테스트 `tests/v481-music-select-star-folder-gradient.test.cjs`.

---

---

### v4.8.2 (versionCode 140) — 휴게실 테마 통일 · 음악 선택모드 여백 · 더보기 하위 메뉴 그라데이션 · 달력 점 원형
- **스타일 추가**: `styles/350-v482-lounge-theme-music-selection-more-gradient.css` (349 뒤 · 307 앞 · 스타일 204 · 스크립트 190)
- **휴게실 테마 통일**: `#studioBreakroom .brCard` 16px·헤어라인·3.5px 페이드 띠·색 워시(라이트 9%/다크 15%) · `.brIcon` 44px 소프트 타일 · `.brHead` 34px 라운드 뒤로 버튼 — `index.html` 인라인 스크립트의 `BR_GAME_ICONS`(외곽선 SVG 9종) · `BR_BACK_SVG` · `BR_CHEV_SVG` 로 글리프 아이콘 교체(게임 로직 무변경)
- **음악 선택모드 여백**: `#music .musicPage.musicSelectionOpen #musicList{margin-bottom:calc(146px + var(--musicSelDockH,94px));padding-bottom:44px;mask …calc(100% - 48px)→calc(100% - 6px)}` · `scripts/113` 이 독 높이를 `--musicSelDockH` 로 실측
- **더보기 하위 메뉴 그라데이션**: `--v482-grad`(88%+흰 → 84%+검) 토큰 · 도구함 primary/잠금 · 판타지 사전 · 이름 생성기 · 배경 명칭 사전 · 소재 보관함 · 백업/휴지통 활성 탭·primary · 네이티브 `VideoLibraryActivity`/`DocumentLibraryActivity` `gradient()` 헬퍼(TOP_BOTTOM 두 톤)
- **프로젝트 개요 5버튼**: `[data-hub-edit]` · `.studioHubAlarmBtn` · `.studioHubRecentActions>button` · `.studioHubWorkspaceBtn` 에 `--v481-grad` 그라데이션
- **타임라인 모드 탭**: `#projectTimeline .ctModeTabs .ctModeTab.active` 그라데이션
- **가계부 달력 점**: `#studioStandaloneCalendar .studioLedgerDot`/`.calendarMark` 6px 정원 고정(`flex:0 0 6px`·`aspect-ratio:1/1`·`min-width`) · `.studioLedgerDots`/`.calendarMarks` `flex-wrap:wrap` — 4개 점도 타원으로 눌리지 않음
- **버전 표기**: `app/build.gradle` 140/4.8.2 · `scripts/119-…js` '창작소 · v4.8.2'(2곳) · `index.html` v4.8.2 주석/350 링크 · `CHANGELOG_KO.txt` v4.8.2 · 이 문서.

---

### v4.8.3 (versionCode 141) — 휴게실(미니게임 목록) 하단 메뉴 표시·레이어 정리
- **스타일 추가**: `styles/351-v483-lounge-bottom-nav.css` (350 뒤 · 307 앞 · 스타일 205 · 스크립트 191)
- **스크립트 추가**: `scripts/349-v483-lounge-bottom-nav.js` (마지막 스크립트) — `#studioBreakroom`/`#studioBottomNav` MutationObserver 로 목록 화면에만 `body.studioBreakroomList`, 게임 화면에 `body.studioBreakroomInGame` 토글 · 목록 화면에서 '더보기' 탭 활성 유지 · 하단 메뉴 클릭/뒤로가기 뒤 상태 동기화(유령 레이어 없음)
- **하단 메뉴 표시**: `body.studioBreakroomActive.studioBreakroomList #studioBottomNav{display:grid!important;z-index:330!important}` · `+` 버튼 z 345 · `.studioPlus` z 350 — 게임 진행 중(`body.studioBreakroomInGame`)은 150 스타일대로 숨김(전체 화면 유지)
- **목록 스크롤 여백**: `body.studioBreakroomActive.studioBreakroomList .wrap{padding-bottom:calc(var(--studio-bottom-nav-clearance,75px) + 44px + env(safe-area-inset-bottom,0px))!important}` — 9번째 카드(60초 팡팡)까지 하단 메뉴·중앙 + 버튼 위로 온전히 스크롤 · 헤더·카드 여백은 도구함과 동일
- **버전 표기**: `app/build.gradle` 141/4.8.3 · `scripts/119-…js` '창작소 · v4.8.3'(2곳) · `index.html` v4.8.3 주석 + `styles/351` 링크 + `scripts/349` 링크 · `CHANGELOG_KO.txt` v4.8.3 · 이 문서. 신규 테스트 `tests/v483-lounge-bottom-nav.test.cjs`.

---

### v4.8.4 (versionCode 142) — 홈 최근 프로젝트 3열 컴팩트 스트립
- **스타일 추가**: `styles/352-v484-home-recent-chips.css` (351 뒤 · 307 앞 · 스타일 206 · 스크립트 191)
- **한 줄 가로 스트립**: `#studioHome #studioRecentProjects` — `display:flex; flex-wrap:nowrap; overflow-x:auto; gap:8px; padding:2px 2px 4px; -webkit-overflow-scrolling:touch; scrollbar-width:none; touch-action:pan-x pan-y` · 페이지 묶음(`.studioRecentPage`)·페이지 점(`#studioRecentPages`, `.studioPagerDots`) 제거
- **3.1열 칩**: `> .studioCompactRow` — 폭 `calc((100% - 24px) / 3.1)` (360px 기기 약 99~101px · 3개 + 4개째 ~10px) · 높이 약 75px · 14px 라운드 · `var(--card)` + 옅은 프로젝트 색 1px 헤어라인 · 상단 3px 띠 제거
- **칩 내용**: 36×36 썸네일 위 · 제목 한 줄(11.5px/600 · 말줄임) 아래 · `small`(날짜/비공개 부제) 숨김 · 폴더 점 `.homeFolderMark` 6px 유지 · 시크릿은 '시크릿 모드 중' + 프로젝트 색 썸네일
- **스크립트 보강**: `scripts/119-…js` renderHome — 페이지 배열·점 렌더·스크롤 점 리스너 제거, 최근 항목을 스트립에 바로 나열 · `scripts/336-v371-home-tab-swipe.js` — onStart 에서 `#studioRecentProjects,.studioRecentStrip` 제외
- **버전 표기**: `app/build.gradle` 142/4.8.4 · `scripts/119-…js` '창작소 · v4.8.4'(2곳) · `index.html` v4.8.4 주석 + `styles/352` 링크 · `CHANGELOG_KO.txt` v4.8.4 · 이 문서. 신규 테스트 `tests/v484-home-recent-chips.test.cjs`.

---

### v4.8.5 (versionCode 143) — 홈 프로젝트 툴바 한 줄 압축
- **스타일 추가**: `styles/353-v485-home-project-toolbar.css` (352 뒤 · 307 앞 · 스타일 207 · 스크립트 192)
- **스크립트 추가**: `scripts/350-v485-home-project-toolbar.js` (349 뒤 · 마지막 스크립트)
- **한 줄 구성**: `#projectHome .fix27ProjectControls` — `flex-wrap:nowrap` · `align-items:center` · `column-gap:7px` · 높이 40px (346 의 `@media(max-width:420px)` 2줄 규칙 덮어씀)
- **정렬**: `> .appSelectButton` — `flex:0 0 90px` · 높이 40px · 12px 라운드 · 13px/650 · chevron `::after` 12px
- **검색**: `> #projectSearch` — `order:1` · `flex:1 1 0` · `width:0` · `min-width:0` · 높이 40px · 12px 라운드 · placeholder `프로젝트 검색...` 유지
- **보기 전환**: `> .fix27ProjectViewToggle > .projectViewToggleBtn` — 40×40px · 12px 라운드 · 현재 모드 SVG 아이콘(목록/2×2 격자) · `aria-label`/`title` `보기 전환 (현재: 목록형|카드형)` · 클릭 시 기존 `setProjectViewMode` 로 `list`↔`cards` 토글(localStorage `storyhand_project_view_mode_v1` 그대로)
- **버전 표기**: `app/build.gradle` 143/4.8.5 · `scripts/119-…js` '창작소 · v4.8.5'(2곳) · `index.html` v4.8.5 주석 + `styles/353` 링크 + `scripts/350` 링크 · `CHANGELOG_KO.txt` v4.8.5 · 이 문서. 신규 테스트 `tests/v485-home-project-toolbar.test.cjs`.


---

### v4.9.0 (versionCode 144) — 도구함 9번째 커스텀 계산기 신설
- **스타일 추가**: `styles/354-v490-custom-calculator.css` (353 뒤 · 307 앞 · 스타일 208 · 스크립트 193)
- **스크립트 추가**: `scripts/351-v490-custom-calculator.js` (마지막 스크립트)
- **도구함 카드**: `extras/toolbox/toolbox.js` — `CALC_SVG`(단색 외곽선 계산기 · currentColor · stroke-width 1.65 · 24px) · 9번째 카드 `['calc','커스텀 계산기',CALC_SVG,'나만의 단위와 환산 기준을 설정해 계산하기']` · `openTool('calc')` → `window.StudioCustomCalc.open(root)` · 뒤로가기 체인은 도구함 안에서 유지
- **화면 구성**: 목록(`.ccPage` · `.ccCreateBtn` [+ 계산기 만들기] · `.ccFilterRow` 전체/즐겨찾기 · `.ccCard` 색 띠 3.5px(60/35/7% 페이드)+색 워시(라이트 8%·다크 13%) · `단위 N개`/`나머지 병기` 알약 · 별/수정/복제/삭제) → 계산 화면(`#ccInput` inputmode=decimal · `#ccUnitBtn` + `#ccPicker` 인라인 피커 · `#ccResults` 실시간 환산 행 + 개별 복사 · `#ccCopyAll` 전체 복사 · `#ccRemainder` 나머지 병기 · `#ccHistoryCard` 최근 기록 15개)
- **기본 5종**: 판타지 화폐(동화 1 · 은화 100 · 금화 10,000 · 백금화 1,000,000 · 접미사 '개') · 세계관 연대(년 1 · 주기 6 · 나머지 병기 ON → 334년 = 55주기 4년) · 마력 환산(MP 1 · 하급 마석 100 · 중급 500 · 상급 2,500 · 최상급 10,000) · 거리 및 길이(mm 1 · cm 10 · m 1,000 · km 1,000,000) · 무게(mg 1 · g 1,000 · kg 1,000,000 · t 1,000,000,000) — `db.customCalcSeeded`로 1회만 시드
- **저장 데이터**: `db.customCalculators[]` `{ id, name, desc, color, baseUnit, units[{name,ratio}], suffix, decimals, remainder, favorite, history[{id,input,unit,at}], createdAt, updatedAt }` + `db.customCalcSeeded` — `normalize`/`emptyDB`/`persist` 래퍼 · 전체 백업 자동 포함 · 구버전 백업 호환
- **모달·레이어**: `#csCalcFormLayer`(z 1300) 만들기·수정(이름·설명·색상 스와치+hex·기준 단위·자릿수 0~6·나머지 병기·값 뒤 표기·환산 단위 편집·인라인 검증) · `#csCalcConfirmLayer`(z 1320) 삭제/기록 전체 삭제 확인 · 337 레이어 표 등록(`csCalcFormClose`/`csCalcConfirmClose`) · `#ccToast` 복사/저장/삭제 알림
- **버전 표기**: `app/build.gradle` 144/4.9.0 · `scripts/119-…js` '창작소 · v4.9.0'(2곳) + 앱 가이드 도구함 문구 · `index.html` v4.9.0 주석 + `styles/354` 링크 + `scripts/351` 링크 · `CHANGELOG_KO.txt` v4.9.0 · 이 문서. 신규 테스트 `tests/v490-custom-calculator.test.cjs`.


---

### v4.9.1 (versionCode 145) — 커스텀 계산기 직관적 체인 입력 개편
- **파일 변경 없음(기존 351 스크립트 · 354 스타일 개편)**: `scripts/351-v490-custom-calculator.js` · `styles/354-v490-custom-calculator.css` · `index.html` v4.9.1 주석 · `scripts/119-…js` '창작소 · v4.9.1'(2곳) · `CHANGELOG_KO.txt` v4.9.1 · 이 문서. 신규 테스트 `tests/v491-custom-calc-chain.test.cjs`.
- **체인 환산 모델**: 단위 `{name, ratio, refUnit, refFactor}` — `refUnit`(기준 단위 이름) · `refFactor`(1단위 = 숫자 × refUnit)로 연결하고 `ratio` 는 `resolveUnitGraph()` 가 사슬을 따라 자동 계산(12자리 정규화 · 순환 참조/없는 단위 감지). v4.9.0 데이터·옛 백업(`refUnit`/`refFactor` 없음)은 `refUnit=baseUnit · refFactor=ratio` 로 자동 이어 받음.
- **기본 5종 체인 메타**: 판타지 화폐(은화=100 동화 · 금화=100 은화 · 백금화=100 금화) · 세계관 연대(주기=6 년) · 마력 환산(하급=100 MP · 중급=5 하급 · 상급=5 중급 · 최상급=4 상급) · 거리 및 길이(cm=10 mm · m=100 cm · km=1000 m) · 무게(g=1000 mg · kg=1000 g · t=1000 kg) — ratio 값은 기존과 동일.
- **만들기·수정 창**: `가장 작은 단위 (기준)` + 안내 문구 `제일 작은 단위 하나만 적어 주세요. (예: 동화, 년, mm)` · 각 행 `.ccUnitRow` = `.ccUnitEq`(`1` `[단위명]` `=` `[숫자]` `[기준 단위 select ▾]` `[삭제]`) + `.ccUnitHint` 실시간 미리보기(`→ 동화 120`, 순환 참조는 `.bad` `→ 잘못된 연결(순환 참조)`) · `+ 단위 추가`는 바로 앞 단위를 자동 선택 · 이름/기준/숫자 변경 시 연결 행 자동 갱신 · 인라인 검증(빈 이름 · 중복 · 0 이하/NaN · 순환 참조).
- **계산 화면 공식 요약**: 입력 카드 안 `.ccFormula`(`#ccFormula`) — `1 은화 = 12 동화 · 1 금화 = 10 은화 (= 동화 120)` 형태 한 줄 요약.
- **버전 표기**: `app/build.gradle` 145/4.9.1 · `scripts/119-…js` '창작소 · v4.9.1'(2곳) · `index.html` v4.9.1 주석 · `CHANGELOG_KO.txt` v4.9.1 · 이 문서. PC 웹(docs/app.js·docs/style.css) 무변경.

---

### v4.9.2 (versionCode 146) — 휴게실 미니게임 4종 무동작 힌트 + 연결 퍼즐 무제한 섞기
- **파일 변경 없음(기존 휴게실 파일 개편)**: `extras/lounge/linkblast/linkblast.js`(`StudioLinkBlastEngine` · `hasPlayable` · `findHintGroup` · `HINT_MS:5000`) · `linkblast.css`(`.lb-orb.hint` · `.lb-hintCue` · `.lb-shuffle.hintPulse`) · `extras/lounge/match3/match3.js`(`findHintMove` · `HINT_MS:5000` · `#m3Shuffle`) · `match3.css`(`.m3-cell.m3-hint` · `.m3-hintRow` · `.m3-shuffle.m3-attn`) · `index.html` `GomokuEngine.hintMove`(`HINT_MS:10000`) · gomoku UI `#gHintMark` · `styles/229-uiux1v51-more-gomoku.css`(`.gHintMark`) · `extras/lounge/chess/chess.js`(`hintMove` · `HINT_MS:10000`) · `chess.css`(`.ch-sq.ch-hintFrom`/`.ch-hintTo`) · `scripts/119-…js` '창작소 · v4.9.2'(2곳) · `CHANGELOG_KO.txt` v4.9.2 · 이 문서. 신규 테스트 `tests/v492-minigame-hints.test.cjs`.
- **연결 퍼즐**: 섞기 3회 제한 제거(무제한 · `🔀 섞기`) · 5초 무동작 → 연결 가능한 구슬(3개 이상) 반짝임 · 짝이 없으면 섞기 버튼 강조 + `가능한 짝이 없어요 · 섞기를 눌러 주세요`.
- **60초 팡팡**: 5초 무동작 → 바꿀 수 있는 두 과일 반짝임(`findHintMove`) · 이동 불가 → `#m3Shuffle` + `가능한 이동이 없어요 · 섞기를 눌러 주세요`(reshuffle 특수 아이템 보존).
- **오목**: 10초 무동작 → 사람 차례에만 추천 수 링(`#gHintMark`) — 이기는 수 → 막기 → 기존 AI 점수(`chooseMove`), 흑 금수 제외.
- **체스**: 10초 무동작 → 사람 차례에만 합법 추천 수 from→to(`.ch-hintFrom`/`.ch-hintTo`) — `hintMove` 빠른 2수 탐색.
- **수명주기**: 게임 종료·나가기·일시정지·도움말·탭 숨김에서 모든 힌트 타이머 해제. PC 웹(docs/app.js·docs/style.css) 무변경.
- **버전 표기**: `app/build.gradle` 146/4.9.2 · `scripts/119-…js` '창작소 · v4.9.2'(2곳) · `index.html` v4.9.2 주석 · `CHANGELOG_KO.txt` v4.9.2 · 이 문서. PC 웹(docs/app.js·docs/style.css) 무변경.


---

### v4.9.3 (versionCode 147) — 연결 퍼즐·60초 팡팡 힌트 글자 흔들림 제거
- **파일 변경 없음(기존 휴게실 파일 개편)**: `extras/lounge/linkblast/linkblast.css`(`.lb-hintCue` 22px 고정 높이 · `opacity`/`visibility` + `.on` · `:empty{display:none}` 제거 · `.lb-tools .lb-shuffle`/`.brPauseBtn` 같은 32px 높이) · `extras/lounge/match3/match3.js`(#m3HintRow 항상 유지 · #m3HintCue `.on` 토글 · row display:none 토글 제거) · `match3.css`(`.m3-hintRow` 36px 고정 · nowrap · `.m3-hintCue` 22px 고정 + `.on`) · `index.html` v4.9.3 주석 · `scripts/119-…js` '창작소 · v4.9.3'(2곳) · `CHANGELOG_KO.txt` v4.9.3 · 이 문서. `tests/v492-minigame-hints.test.cjs` 버전·레이아웃 단언 갱신.
- **연결 퍼즐**: 힌트 자리 항상 22px 예약(표시/해제/섞기 안내 모두 opacity·visibility 전환) → 보드 top 변화 0px. [🔀 섞기]·[⏸ 정지] 같은 32px 높이.
- **60초 팡팡**: 힌트 줄 항상 36px 예약(display:none 토글 제거) → 힌트·[🔀 섞기] 표시/해제 시 보드 top 변화 0px.
- **프로젝트 메모 바 ↔ 선택모드 바**: `styles/344-v451-project-memo.css` `body.csProjectMemoBarOn #bulkSelectBar.show{bottom:calc(var(--csMemoNavH,68px) + var(--csProjectMemoH,46px) + 8px)!important;z-index:340!important}` · `scripts/347-v451-project-memo.js` body에 `--csMemoNavH`·`--csProjectMemoH` 실측 반영 · 모든 작업 공간 공용 선택모드 바가 메모 바 위로 올라감(겹침 0px, 메모 바 없으면 기존 위치). `docs/_preview/v493-check.html` 검증 미리보기.
- **버전 표기**: `app/build.gradle` 147/4.9.3 · `scripts/119-…js` '창작소 · v4.9.3'(2곳) · `index.html` v4.9.3 주석 · `CHANGELOG_KO.txt` v4.9.3 · 이 문서. PC 웹(docs/app.js·docs/style.css) 무변경.
