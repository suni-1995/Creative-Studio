// ===== v3.1.18: 조직도 내부 관계도 PDF 내보내기 (컴팩트 카드 · 글씨와 화살표만 · 관계 목록 1·2·3열 균등 배치) =====
// v3.1.18: 하단 관계 목록을 개수 기준 1·2·3열 균등 배치로 바꿨다(표 테두리/구분선 없이 미니멀 텍스트 열 그대로).
//   - 1~10개: 1열 · 11~20개: 2열(균등 분할) · 21~30개: 3열(최대 10개씩 균등) · 30개 초과: 앞 30개만 표시 + 바로 아래 '외 N개는 앱에서 확인' 작은 회색 안내(SVG 그림은 전체 그대로 표시).
//   - CSS 다단 대신 grid(repeat(N, minmax(0,1fr))) + Math.ceil(n/cols) 기준 좌→우 균등 열 채움(열 감싸개 .rcPdfArrowCol).
// - 조직도(kind==='소속')의 relationCharts를 모든 PDF 내보내기 경로에 인쇄용 흰 배경 카드로 출력한다.
//   경로: 프로젝트 전체 PDF(projectPdfHtml→projectEntryHtml) · 선택 항목 모음(selectedEntryHtml→projectEntryHtml) ·
//         항목 선택 모드 일괄 PDF(selectedEntryHtml→projectEntryHtml) · 프로젝트 전체 내보내기 exportFullPdfV37(selectedEntryHtml→projectEntryHtml) ·
//         개별 항목 PDF(exportItem→pdfDocumentHtml).
// - 322의 공용 SVG 빌더(svgForChart)와 normalizedCharts·memberName·DIR_SYMBOL을 재사용해 앱 화면과 100% 같은 모양(수식 복제 없음).
//   markerPrefix 옵션으로 카드마다 고유한 <marker> id(rcPdf<seq>_rcArrowRedEnd …)를 써서 문서 안 여러 관계도·여러 조직도에서도 id가 겹치지 않는다.
// - 컴팩트 카드: 능력치 그래프(287)처럼 아담한 크기(max-width 320px·max-height 260px) · 카드 중간 분할 금지(break-inside:avoid).
//   강제 페이지 나눔 없음 — 같은 조직도 내용(내용·계급 구조·코멘트) 아래에 자연스럽게 이어 붙는다.
// - 미니멀: 외곽 카드 틀·배경 박스 없이 흰 배경 위 글씨(관계도 제목·인물 이름·관계 목록)와 선명한 화살표만.
//   인물 캡슐은 흰 배경 + 얇은 연회색 테두리, 인쇄용 팔레트 빨강 #d63649 / 파랑 #2563eb / 초록 #16a34a · 이름 #15151b.
// - 기존 호환: relationCharts가 없거나 인물이 0명인 관계도뿐이면 HTML을 한 글자도 바꾸지 않는다. 기존 조직도 PDF 내용도 그대로.
(function(){
  'use strict';
  if(window.csOrgRelationPdf) return;

  const KIND='relations';
  const SVG_MAX_WIDTH=320;
  const SVG_MAX_HEIGHT=260;
  const ARROW_MAX=30;        /* PDF 관계 목록에 표시하는 최대 화살표 수 */
  const ARROW_2COL_OVER=10;  /* 10개 초과 → 2열 */
  const ARROW_3COL_OVER=20;  /* 20개 초과 → 3열 */
  const PALETTE={ red:'#d63649', blue:'#2563eb', green:'#16a34a' };
  let markerSeq=0;

  function trim(v){ return String(v==null?'':v).trim(); }
  function escAttr(v){ return esc(String(v==null?'':v)); }
  function isOrg(r){ return !!r && trim(r.kind)==='소속'; }
  function chartApi(){ return window.csOrgRelationChart||null; }

  /* ------------------------------------------------------------------ *
   *  관계 목록 한 줄 — '● 인물1 ← 인물2 : 설명' (앱 하단 목록과 같은 순서·기호)
   * ------------------------------------------------------------------ */
  function arrowItemHtml(a, chart, r, api){
    const sym=(api.DIR_SYMBOL&&api.DIR_SYMBOL[a.dir])||'→';
    const fromM=chart.members.find(m=>String(m.id)===String(a.from));
    const toM=chart.members.find(m=>String(m.id)===String(a.to));
    const fromName=api.memberName(fromM||{name:''}, r);
    const toName=api.memberName(toM||{name:''}, r);
    const label=trim(a.label);
    const color=PALETTE[a.color]?a.color:'red';
    return `<div class="rcPdfArrowItem is-${color}" data-rc-pdf-arrow="${escAttr(a.id)}" data-rc-color="${color}" data-rc-dir="${escAttr(a.dir)}" data-rc-style="${escAttr(a.style)}">`
      +`<span class="rcPdfArrowDot is-${color}" aria-hidden="true"></span><span class="rcPdfArrowText">${esc(fromName)} <b class="rcPdfArrowDir">${sym}</b> ${esc(toName)}${label?` <span class="rcPdfArrowColon">:</span> <span class="rcPdfArrowLabel">${esc(label)}</span>`:''}</span>`
      +`</div>`;
  }

  /* ------------------------------------------------------------------ *
   *  관계 목록 — 1~10개 1열 · 11~20개 2열 · 21~30개 3열(균등) · 30개 초과는 앞 30개 + 안내
   * ------------------------------------------------------------------ */
  function arrowColsFor(count){
    return count>ARROW_3COL_OVER?3:(count>ARROW_2COL_OVER?2:1);
  }
  function arrowListHtml(arrows, chart, r, api){
    const total=arrows.length;
    if(!total) return '<div class="rcPdfArrowEmpty">관계 화살표 없음</div>';
    const shown=arrows.slice(0, ARROW_MAX);
    const shownCount=shown.length;
    const cols=arrowColsFor(shownCount);
    const density=shownCount>14?' is-dense':'';
    let list;
    if(cols===1){
      list=`<div class="rcPdfArrowList rcPdfCols1${density}" data-rc-pdf-arrow-list data-rc-pdf-arrow-cols="1" data-rc-pdf-arrow-shown="${shownCount}">${shown.map(a=>arrowItemHtml(a, chart, r, api)).join('')}</div>`;
    }else{
      /* 좌→우 균등 분할: 한 열에 Math.ceil(n/cols)개씩 (11개→6/5 · 21개→7/7/7 · 30개→10/10/10) */
      const perCol=Math.ceil(shownCount/cols);
      const colHtml=[];
      for(let i=0;i<cols;i++){
        const part=shown.slice(i*perCol, (i+1)*perCol);
        if(!part.length) continue;
        colHtml.push(`<div class="rcPdfArrowCol" data-rc-pdf-arrow-col="${i+1}">${part.map(a=>arrowItemHtml(a, chart, r, api)).join('')}</div>`);
      }
      list=`<div class="rcPdfArrowList rcPdfCols${cols}${density}" data-rc-pdf-arrow-list data-rc-pdf-arrow-cols="${cols}" data-rc-pdf-arrow-shown="${shownCount}">${colHtml.join('')}</div>`;
    }
    const hiddenCount=total-ARROW_MAX;
    const more=hiddenCount>0?`<div class="rcPdfArrowMore" data-rc-pdf-arrow-more data-rc-pdf-arrow-hidden="${hiddenCount}">외 ${hiddenCount}개는 앱에서 확인</div>`:'';
    return list+more;
  }

  /* ------------------------------------------------------------------ *
   *  관계도 1개 = 컴팩트 카드 1개 (제목·요약 + 인라인 SVG + 관계 목록)
   * ------------------------------------------------------------------ */
  function chartCardHtml(chart, r, api){
    if(!chart||!Array.isArray(chart.members)||!chart.members.length) return '';
    const memberCount=chart.members.length;
    const arrows=Array.isArray(chart.arrows)?chart.arrows:[];
    const arrowCount=arrows.length;
    const markerPrefix='rcPdf'+(++markerSeq)+'_';
    let svg=api.svgForChart(chart, r, { markerPrefix });
    if(!svg) return '';
    svg=svg.replace('class="rcGraphSvg"', 'class="rcGraphSvg rcPdfSvg"').replace(/\sstyle="max-width:[^"]*"/, '');
    const list=arrowListHtml(arrows, chart, r, api);
    return `<section class="rcPdfCard" data-rc-pdf-chart="${escAttr(chart.id)}" data-rc-pdf-relation="${escAttr(r.id)}" data-rc-pdf-members="${memberCount}" data-rc-pdf-arrows="${arrowCount}" data-rc-pdf-arrow-cols="${arrowCount?arrowColsFor(Math.min(arrowCount, ARROW_MAX)):0}" data-rc-marker-prefix="${escAttr(markerPrefix)}">`
      +`<div class="rcPdfCardHead"><h4 class="rcPdfCardTitle">${esc(chart.title)}</h4><span class="rcPdfCardSummary">인물 ${memberCount}명 · 화살표 ${arrowCount}개</span></div>`
      +`<div class="rcPdfGraph">${svg}</div>`
      +list
      +`</section>`;
  }

  /* ------------------------------------------------------------------ *
   *  조직도 1개의 내부 관계도 섹션 HTML (인물이 있는 관계도만 · 없으면 '' 그대로)
   * ------------------------------------------------------------------ */
  function sectionHtmlFor(r){
    if(!isOrg(r)) return '';
    const api=chartApi();
    if(!api||typeof api.svgForChart!=='function'||typeof api.normalizedCharts!=='function'||typeof api.memberName!=='function') return '';
    let charts=[];
    try{ charts=api.normalizedCharts(r); }catch(_){ charts=[]; }
    if(!charts.length) return '';
    const cards=[];
    for(const chart of charts){
      try{ const card=chartCardHtml(chart, r, api); if(card) cards.push(card); }catch(e){ try{ console.warn('org relation PDF chart failed', e); }catch(_){ } }
    }
    if(!cards.length) return '';
    return `<div class="rcPdfSection" data-rc-pdf-section="${escAttr(r.id)}" data-rc-pdf-chart-count="${cards.length}">`
      +`<div class="rcPdfSectionHead">내부 관계도<span>${cards.length}개</span></div>`
      +cards.join('')
      +`</div>`;
  }

  /* projectEntry 루트 div가 끝나는 바로 뒤에 삽입 — 뒤에 붙는 코멘트 섹션(fix28PdfComments) 앞에 위치해 앱 순서(내부 관계도 → 코멘트)와 같다 */
  function entryRootEnd(html){
    const start=html.indexOf('<div class="projectEntry');
    if(start<0) return -1;
    const re=/<div\b|<\/div>/g;
    re.lastIndex=start;
    let depth=0, m;
    while((m=re.exec(html))){
      if(m[0]==='</div>'){ depth--; if(depth===0) return m.index+6; }
      else depth++;
    }
    return -1;
  }
  function insertAfterEntryRoot(html, section){
    const end=entryRootEnd(html);
    if(end<0){
      const idx=html.lastIndexOf('</div>');
      return idx<0?html+section:html.slice(0,idx)+section+html.slice(idx);
    }
    return html.slice(0,end)+section+html.slice(end);
  }
  function insertBeforeCommentsOrArticleEnd(html, section){
    const commentIdx=html.indexOf('<section class="fix28PdfComments"');
    if(commentIdx>=0) return html.slice(0,commentIdx)+section+html.slice(commentIdx);
    const endIdx=html.lastIndexOf('</article>');
    if(endIdx<0) return html+section;
    return html.slice(0,endIdx)+section+html.slice(endIdx);
  }

  /* ------------------------------------------------------------------ *
   *  PDF 진입점 래핑 — projectEntryHtml(전체·선택·일괄·exportFullPdfV37) · pdfDocumentHtml(개별 항목)
   * ------------------------------------------------------------------ */
  const prevProjectEntryHtml=window.projectEntryHtml;
  if(typeof prevProjectEntryHtml==='function'){
    window.projectEntryHtml=async function(kind, x){
      const html=await prevProjectEntryHtml.apply(this, arguments);
      try{
        if(kind!==KIND) return html;
        const section=sectionHtmlFor(x);
        if(!section) return html;
        return insertAfterEntryRoot(html, section);
      }catch(_){ return html; }
    };
  }
  const prevPdfDocumentHtml=window.pdfDocumentHtml;
  if(typeof prevPdfDocumentHtml==='function'){
    window.pdfDocumentHtml=async function(kind, x){
      const html=await prevPdfDocumentHtml.apply(this, arguments);
      try{
        if(kind!==KIND) return html;
        const section=sectionHtmlFor(x);
        if(!section) return html;
        return insertBeforeCommentsOrArticleEnd(html, section);
      }catch(_){ return html; }
    };
  }

  /* ------------------------------------------------------------------ *
   *  PDF 전용 인쇄 CSS (흰 배경 · 미니멀 · 컴팩트 · break-inside:avoid)
   * ------------------------------------------------------------------ */
  const PDF_CSS=`
/* ===== v3.1.18: 조직도 내부 관계도 PDF (컴팩트 카드 · 글씨와 화살표만 · 강제 페이지 나눔 없음 · 관계 목록 1·2·3열) ===== */
.rcPdfSection{display:block;margin:12px 0 2px;break-inside:auto;page-break-inside:auto}
.rcPdfSectionHead{font-size:11pt;font-weight:800;color:#202027;margin:0 0 6px;padding:0 0 5px;border-bottom:1px solid #d8d6dc;break-after:avoid;page-break-after:avoid}
.rcPdfSectionHead span{font-size:8.4pt;font-weight:600;color:#777582;margin-left:6px}
.rcPdfCard{display:block;margin:10px 0 2px;padding:0;background:#fff;border:0;border-radius:0;box-shadow:none;break-inside:avoid!important;page-break-inside:avoid!important}
.rcPdfCardHead{display:flex;align-items:baseline;gap:7px;margin:0 0 2px;break-after:avoid;page-break-after:avoid}
.rcPdfCardTitle{font-size:10.2pt;line-height:1.3;font-weight:800;letter-spacing:-.01em;color:#15151b;margin:0;padding:0;border:0}
.rcPdfCardSummary{font-size:8pt;font-weight:600;color:#6b6875;white-space:nowrap}
.rcPdfGraph{display:block;margin:2px auto 4px;text-align:center;break-inside:avoid!important;page-break-inside:avoid!important}
.rcPdfCard svg.rcPdfSvg{display:block;width:100%!important;max-width:${SVG_MAX_WIDTH}px!important;max-height:${SVG_MAX_HEIGHT}px!important;height:auto!important;margin:0 auto;overflow:visible;font-family:inherit;break-inside:avoid!important;page-break-inside:avoid!important}
.rcPdfCard .rcNodePill{fill:#fff;stroke:#c5c3cd;stroke-width:1.1}
.rcPdfCard .rcNodeName{fill:#15151b;font-weight:800;font-family:inherit;pointer-events:none}
.rcPdfCard .rcEdgeLine{fill:none;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round;opacity:1}
.rcPdfCard .rcEdgeLine.is-dashed{stroke-dasharray:6 4;stroke-linecap:butt}
.rcPdfCard .rcEdgeLine.is-red{stroke:${PALETTE.red}}
.rcPdfCard .rcEdgeLine.is-blue{stroke:${PALETTE.blue}}
.rcPdfCard .rcEdgeLine.is-green{stroke:${PALETTE.green}}
.rcPdfCard .rcArrowHead{stroke:none}
.rcPdfCard .rcArrowHead.is-red{fill:${PALETTE.red}}
.rcPdfCard .rcArrowHead.is-blue{fill:${PALETTE.blue}}
.rcPdfCard .rcArrowHead.is-green{fill:${PALETTE.green}}
.rcPdfArrowList{display:grid;grid-template-columns:minmax(0,1fr);row-gap:0;margin:2px 0 0;padding:0;font-size:8.4pt;line-height:1.42;color:#202027;break-inside:avoid!important;page-break-inside:avoid!important}
/* v3.1.18: 표 테두리/구분선 없이 grid 균등 열(1~10개 1열 · 11~20개 2열 · 21~30개 3열) */
.rcPdfArrowList.rcPdfCols2{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:14px}
.rcPdfArrowList.rcPdfCols3{grid-template-columns:repeat(3,minmax(0,1fr));column-gap:10px}
.rcPdfArrowCol{display:block;min-width:0}
.rcPdfArrowList.is-dense{font-size:7.8pt;line-height:1.38}
.rcPdfArrowMore{margin:3px 0 0;padding:0;font-size:7.4pt;font-weight:600;line-height:1.35;color:#777582}
.rcPdfArrowItem{display:flex;align-items:flex-start;gap:4px;margin:0 0 2px;break-inside:avoid;page-break-inside:avoid}
.rcPdfArrowDot{flex:0 0 auto;width:1.7mm;height:1.7mm;line-height:0;margin-top:1.25mm;border-radius:50%;background:#d63649}
.rcPdfArrowDot.is-red{background:${PALETTE.red}}
.rcPdfArrowDot.is-blue{background:${PALETTE.blue}}
.rcPdfArrowDot.is-green{background:${PALETTE.green}}
.rcPdfArrowText{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
.rcPdfArrowDir{font-weight:800;color:#15151b}
.rcPdfArrowColon{color:#6b6875}
.rcPdfArrowLabel{color:#3b3944}
.rcPdfArrowEmpty{font-size:8pt;color:#777582;margin:2px 0 0}
/* 카드가 페이지 중간에서 쪼개지지 않게(기존 첫 항목/항목별 규칙보다 우선) */
.projectEntry .rcPdfCard,.projectEntry .rcPdfGraph,.projectEntry .rcPdfArrowList,.projectSection .rcPdfCard,.fullPdfDoc .rcPdfCard{break-inside:avoid!important;page-break-inside:avoid!important}
/* 강제 페이지 나눔 금지 — 같은 조직도 내용 아래에 자연스럽게 이어 붙인다 */
.rcPdfSection,.rcPdfCard,.rcPdfGraph,.rcPdfArrowList{break-before:auto!important;page-break-before:auto!important}
`;

  const prevPdfPrintCss=window.pdfPrintCss;
  if(typeof prevPdfPrintCss==='function'){
    window.pdfPrintCss=function(){
      let base='';
      try{ base=prevPdfPrintCss.apply(this, arguments)||''; }catch(_){ base=''; }
      return base+PDF_CSS;
    };
  }

  window.csOrgRelationPdf={
    KIND, PALETTE, SVG_MAX_WIDTH, SVG_MAX_HEIGHT, ARROW_MAX, ARROW_2COL_OVER, ARROW_3COL_OVER,
    sectionHtmlFor, chartCardHtml, arrowItemHtml, arrowListHtml, arrowColsFor, PDF_CSS,
    nextMarkerSeq:()=>markerSeq
  };
})();
