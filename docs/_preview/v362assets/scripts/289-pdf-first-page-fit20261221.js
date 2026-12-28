
(function(){
  'use strict';
  if(window.csPdfFirstPageFit) return;

  function markFirstPage(html){
    let out=String(html==null?'':html);
    if(!out) return out;
    out=out.replace(/class="pdfHead(?=[ "])/, 'class="pdfHead pdfFirstHead');
    out=out.replace(/<section class="projectSection(?=[ "])/, '<section class="projectSection pdfFirstSection');
    out=out.replace(/class="projectEntry(?=[ "])/, 'class="projectEntry pdfFirstEntry');
    out=out.replace(/class="pdfHero(?=[ "])/, 'class="pdfHero pdfFirstHero');
    return out;
  }

  const prevAppPrintDocument=appPrintDocument;
  appPrintDocument=function(title,html){
    return prevAppPrintDocument(title,markFirstPage(html));
  };

  const prevPdfPrintCss=pdfPrintCss;
  pdfPrintCss=function(){
    let base='';
    try{ base=prevPdfPrintCss.apply(this,arguments)||''; }catch(_){ base=''; }
    return base+`
/* ===== 첫 장에 첫 항목 핵심 내용이 바로 시작되도록 크기·여백·분할 규칙 조정 ===== */
.pdfHead.pdfFirstHead,.pdfDoc>.pdfHead:first-child{padding:0 0 9px;margin-bottom:9px}
.pdfHead.pdfFirstHead h1,.pdfDoc>.pdfHead:first-child h1{font-size:18.5pt;line-height:1.2}
.pdfHead.pdfFirstHead .pdfEyebrow,.pdfDoc>.pdfHead:first-child .pdfEyebrow{margin-bottom:2px;font-size:8pt}
.pdfHead.pdfFirstHead .lead,.pdfDoc>.pdfHead:first-child .lead{margin-top:4px;font-size:9.8pt}
.projectSection.pdfFirstSection,.pdfDoc>.projectSection:first-of-type{margin-top:9px;break-before:avoid!important;page-break-before:avoid!important}
.projectSection.pdfFirstSection>h2,.pdfDoc>.projectSection:first-of-type>h2{break-after:avoid!important;page-break-after:avoid!important;margin-bottom:6px;padding-bottom:4px;font-size:11.5pt}
/* 첫 항목은 카드 전체를 다음 장으로 밀지 않고 첫 장부터 내용이 이어지게 한다. */
.projectEntry.pdfFirstEntry,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type{break-inside:auto!important;page-break-inside:auto!important;margin-bottom:10px;padding:10px 11px}
.projectEntry.pdfFirstEntry>.entryEyebrow,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type>.entryEyebrow{margin-bottom:2px;font-size:8pt}
.projectEntry.pdfFirstEntry h3,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type h3{font-size:12.8pt;line-height:1.25;margin:0 0 6px}
.projectEntry.pdfFirstEntry>.metaTable,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type>.metaTable{margin-bottom:8px;break-inside:avoid!important;page-break-inside:avoid!important}
.projectEntry.pdfFirstEntry>.metaTable th,.projectEntry.pdfFirstEntry>.metaTable td{padding:5px 7px;font-size:9.4pt;line-height:1.45}
.projectEntry.pdfFirstEntry>.entryBody,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type>.entryBody{margin-top:6px}
.projectEntry.pdfFirstEntry>.entryBody h4,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type>.entryBody h4{font-size:10pt;margin-bottom:5px;padding-bottom:4px}
.projectEntry.pdfFirstEntry .bodyText,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .bodyText{font-size:10pt;line-height:1.56}
/* 첫 항목 안의 핵심 블록(초상·메타·그래프·요약)은 한 덩어리로 유지 */
.projectEntry.pdfFirstEntry>.pdfHeroEntry,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type>.pdfHeroEntry{break-inside:avoid!important;page-break-inside:avoid!important;padding-bottom:8px;margin-bottom:8px}
/* 캐릭터 카드는 기존에 항상 새 장에서 시작했는데, 첫 항목만은 첫 장에 이어서 배치한다. */
.projectEntry.isCharacter.pdfFirstEntry,.pdfDoc>.projectSection:first-of-type>.projectEntry.isCharacter:first-of-type{break-before:auto!important;page-break-before:auto!important;padding-top:6px!important}
.projectEntry.pdfFirstEntry .pdfCharacterResumeHead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:0 0 8px;margin:0 0 8px;border-bottom:1.5px solid #282735;break-inside:avoid!important;page-break-inside:avoid!important}
.projectEntry.pdfFirstEntry .pdfCharacterTitleBlock{padding-top:0}
.projectEntry.pdfFirstEntry .pdfCharacterTitleBlock h3{font-size:14pt;line-height:1.2;margin:0;font-weight:850;letter-spacing:-.02em}
.projectEntry.pdfFirstEntry .pdfCharacterTitleBlock h1{font-size:19pt;line-height:1.18;margin:0}
.projectEntry.pdfFirstEntry .pdfCharacterPortrait{width:76px;height:92px;flex:0 0 76px;border:1px solid #d7d5dd;border-radius:4px;overflow:hidden;background:#f7f6f8;display:flex;align-items:center;justify-content:center}
.projectEntry.pdfFirstEntry .pdfCharacterPortrait .portraitPlaceholder{font-size:7.8pt;padding:6px}
.projectEntry.pdfFirstEntry .pdfCharacterMeta{margin:0 0 8px;break-inside:avoid!important;page-break-inside:avoid!important}
.projectEntry.pdfFirstEntry .pdfCharacterMeta .characterMetaTable th,.projectEntry.pdfFirstEntry .pdfCharacterMeta .metaTable th,.projectEntry.pdfFirstEntry .pdfCharacterMeta .characterMetaTable td,.projectEntry.pdfFirstEntry .pdfCharacterMeta .metaTable td{padding:4px 6px;font-size:8.7pt;line-height:1.45}
.pdfHero.pdfFirstHero{break-inside:avoid!important;page-break-inside:avoid!important;margin-bottom:10px;padding-bottom:10px}
.pdfHero.pdfFirstHero .pdfHeroMedia{width:100px;padding-right:12px}
.pdfHero.pdfFirstHero .portraitBox{width:84px;height:84px;border-radius:9px}
.pdfHero.pdfFirstHero .pdfHeroMain h1{font-size:18.5pt}
.pdfHero.pdfFirstHero.pdfHeroEntry .pdfHeroMedia{width:92px;padding-right:10px}
.pdfHero.pdfFirstHero.pdfHeroEntry .portraitBox{width:76px;height:76px}
.pdfHero.pdfFirstHero.pdfHeroEntry h3{font-size:13.4pt}
.pdfHero.pdfFirstHero .heroAlias{margin-top:2px;font-size:10pt}
.pdfHero.pdfFirstHero .characterMetaTable{margin-top:6px}
.pdfHero.pdfFirstHero .characterMetaTable th,.pdfHero.pdfFirstHero .characterMetaTable td{padding:4px 6px;font-size:8.7pt;line-height:1.45}
.projectEntry.pdfFirstEntry .pdfStatGraphBlock,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfStatGraphBlock{margin-top:8px;break-inside:avoid!important;page-break-inside:avoid!important}
.projectEntry.pdfFirstEntry .pdfStatGraphBlock h4,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfStatGraphBlock h4{font-size:9.8pt;margin:0 0 5px}
.projectEntry.pdfFirstEntry .pdfStatGraphLayout,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfStatGraphLayout{padding:6px 8px}
.projectEntry.pdfFirstEntry .pdfStatGraphChart,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfStatGraphChart{width:46%;padding-right:8px}
.projectEntry.pdfFirstEntry .pdfStatChartSvg,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfStatChartSvg{max-width:280px;max-height:232px;width:auto}
.projectEntry.pdfFirstEntry .pdfStatGraphTableCell,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfStatGraphTableCell{width:54%}
.projectEntry.pdfFirstEntry .pdfStatGraphTable,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .pdfStatGraphTable{font-size:8.6pt}
.projectEntry.pdfFirstEntry .pdfStatGraphTable th,.projectEntry.pdfFirstEntry .pdfStatGraphTable td{padding:3px 6px}
.projectEntry.pdfFirstEntry .timelinePdfRelatedBlock,.projectEntry.pdfFirstEntry .timelinePdfLinkedBlock,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .timelinePdfRelatedBlock,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .timelinePdfLinkedBlock{margin-top:8px;break-inside:avoid!important;page-break-inside:avoid!important}
.projectEntry.pdfFirstEntry .timelinePdfRelatedTable,.projectEntry.pdfFirstEntry .timelinePdfLinkedTable,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .timelinePdfRelatedTable,.pdfDoc>.projectSection:first-of-type>.projectEntry:first-of-type .timelinePdfLinkedTable{font-size:8.6pt}
.projectEntry.pdfFirstEntry .timelinePdfRelatedTable th,.projectEntry.pdfFirstEntry .timelinePdfLinkedTable th,.projectEntry.pdfFirstEntry .timelinePdfRelatedTable td,.projectEntry.pdfFirstEntry .timelinePdfLinkedTable td{padding:4px 6px}
/* 둘째 이후 항목은 기존처럼 카드 단위 유지 */
.projectSection>.projectEntry:not(.pdfFirstEntry){break-inside:avoid;page-break-inside:avoid}
`;
  };

  window.csPdfFirstPageFit={
    markFirstPage,
    firstPageCssCheck:function(){ return /max-width:280px/.test(pdfPrintCss()); }
  };
})();
