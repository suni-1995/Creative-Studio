(function importer(){
const labels={settings:"설정",characters:"캐릭터",relations:"관계",organization:"조직",timeline:"타임라인",characterTimelines:"개별 타임라인",stories:"장문",serials:"연재본",foreshadows:"떡밥 노트",sentenceVault:"문장 보관함",proofreader:"오타 교정 사전",sseol:"썰",characterRelations:"캐릭터 관계"};
const str=v=>typeof v==="string"?v:"";
/* ===== v3.2.0: PC 왕복 데이터 보존·충돌 감지·저장 검증 헬퍼 ===== */
const SYNC_META_KEYS=["appId","baseUpdatedAt","baseHash","_appPreserve","presentFields"];
const IMP_SYNC_META_SET=new Set(SYNC_META_KEYS);
/* 앱(320)의 contentHash 와 완전히 같은 정규화·해시(키 정렬, 뒤 쉼표 없음) */
function impCanonPush(v,d,out){
 if(d>24){out.push('"~"');return;}
 if(Array.isArray(v)){out.push('[');for(let i=0;i<v.length;i++){if(i)out.push(',');impCanonPush(v[i]===undefined?null:v[i],d+1,out);}out.push(']');return;}
 if(v&&typeof v==="object"){const keys=Object.keys(v).filter(k=>v[k]!==undefined).sort();out.push('{');for(let i=0;i<keys.length;i++){const k=keys[i];if(i)out.push(',');out.push(JSON.stringify(k));out.push(':');impCanonPush(v[k],d+1,out);}out.push('}');return;}
 out.push(JSON.stringify(v===undefined?null:v));
}
function impContentHash(item){
 try{
  const parts=[];const src=item||{};
  const keys=Object.keys(src).filter(k=>!IMP_SYNC_META_SET.has(k)).sort();
  parts.push('{');
  for(let i=0;i<keys.length;i++){const k=keys[i];if(i)parts.push(',');parts.push(JSON.stringify(k));parts.push(':');impCanonPush(src[k],1,parts);}
  parts.push('}');
  const s=parts.join('');const imul=Math.imul;const len=s.length;
  let h=2166136261>>>0,h2=5381>>>0;
  for(let i=0;i<len;i++){const ch=s.charCodeAt(i);h=(h^ch);h=imul(h,16777619);h2=(imul(h2,33)^ch);}
  return ("00000000"+(h>>>0).toString(16)).slice(-8)+("0000000"+(h2>>>0).toString(16)).slice(-8)+":"+len;
 }catch(_){return "";}
}
/* 가져온 HTML 안전 정리 — 허용 서식만 남기고 스크립트·이벤트 핸들러·위험 태그는 제거 */
const IMP_ALLOWED_TAGS=new Set(["B","STRONG","I","EM","U","S","STRIKE","BR","DIV","P","SPAN","FONT","H1","H2","H3","H4","BLOCKQUOTE","UL","OL","LI","SUB","SUP"]);
const IMP_DROP_TAGS=new Set(["SCRIPT","STYLE","IFRAME","OBJECT","EMBED","SVG","MATH","LINK","META","BASE","FORM","INPUT","BUTTON","TEXTAREA","SELECT","TEMPLATE","NOSCRIPT","AUDIO","VIDEO","SOURCE","CANVAS"]);
function impSafeStyleText(style){
 const keep=[];const s=String(style||"");
 const m=s.match(/text-align\s*:\s*(left|center|right|justify)/i);if(m)keep.push("text-align:"+m[1].toLowerCase());
 const col=s.match(/(?:^|;)\s*color\s*:\s*([#a-zA-Z0-9(),.%\s-]{1,40})/i);if(col&&!/url|expression|script/i.test(col[1]))keep.push("color:"+col[1].trim());
 const bg=s.match(/(?:^|;)\s*background-color\s*:\s*([#a-zA-Z0-9(),.%\s-]{1,40})/i);if(bg&&!/url|expression|script/i.test(bg[1]))keep.push("background-color:"+bg[1].trim());
 return keep.join(";");
}
function sanitizeImportedHtml(html){
 const raw=str(html);if(!raw)return "";
 if(typeof document==="undefined")return esc(raw).replace(/\n/g,"<br>");
 let t;try{t=document.createElement("template");t.innerHTML=raw;}catch(_){return esc(raw).replace(/\n/g,"<br>");}
 function clean(node){
  for(const c of [...node.childNodes]){
   if(c.nodeType===3)continue;
   if(c.nodeType!==1){c.remove();continue;}
   const tag=String(c.tagName||"").toUpperCase();
   if(IMP_DROP_TAGS.has(tag)){c.remove();continue;}
   if(!IMP_ALLOWED_TAGS.has(tag)){
    // 허용하지 않는 태그(예: A·IMG)는 글자만 남기고 중립 span 으로 바꾸는 대신 자식을 올린다
    const frag=document.createDocumentFragment();while(c.firstChild)frag.appendChild(c.firstChild);c.replaceWith(frag);continue;
   }
   for(const a of [...c.attributes]){
    const name=String(a.name||"").toLowerCase();
    if(tag==="FONT"&&name==="size"){const z=parseInt(a.value,10);if(z>=1&&z<=7)continue;}
    if(name==="style"){const safe=impSafeStyleText(a.value);if(safe)c.setAttribute("style",safe);else c.removeAttribute("style");continue;}
    c.removeAttribute(a.name);
   }
   if(tag==="A"){/* A 는 허용 목록에 없으므로 여기 도달하지 않는다 */}
   clean(c);
  }
 }
 clean(t.content);
 return t.innerHTML;
}
function impTextToHtml(text){return esc(str(text)).replace(/\n/g,"<br>")}
/* 본문이 바뀐 뒤 주석·내부 링크 위치를 가능한 범위에서 재계산. 위치를 정할 수 없으면 임의 배치하지 않고 unplaced 로 표시 */
function impRelocateMeta(t,oldBody,newBody,stat){
 const findUnique=(text)=>{const q=str(text);if(!q)return -1;let idx=newBody.indexOf(q);if(idx<0)return -1;const second=newBody.indexOf(q,idx+1);return second<0?idx:-1;};
 for(const field of ["textAnnotations","inlineDocLinks"]){
  const arr=Array.isArray(t[field])?t[field]:null;if(!arr||!arr.length)continue;
  const next=[];
  for(const it of arr){
   if(!it||typeof it!=="object")continue;
   const idx=findUnique(it.text);
   if(idx>=0&&idx+str(it.text).length<=newBody.length){
    next.push({...it,start:idx,end:idx+str(it.text).length});if(typeof it.unplaced==="boolean")delete next[next.length-1].unplaced;
   }else{
    const oldStart=Number(it.start)||0,oldEnd=Number(it.end)||0;
    const wasInside=oldStart>=0&&oldEnd<=newBody.length&&oldEnd>=oldStart;
    if(!wasInside||oldBody!==newBody){
     next.push({...it,start:-1,end:-1,unplaced:true});stat.unplaced=(stat.unplaced||0)+1;
    }else{next.push(it);}
   }
  }
  t[field]=next;
 }
 if(Array.isArray(t.longBookmarks)&&t.longBookmarks.length&&oldBody!==newBody){
  const maxLen=newBody.length;
  t.longBookmarks=t.longBookmarks.map(b=>{
   if(!b||typeof b!=="object")return b;
   const off=Math.max(0,Math.min(Number(b.offset)||0,maxLen));
   if(off!==Number(b.offset)||true){stat.bookmarks=(stat.bookmarks||0)+1;return {...b,offset:off,needsCheck:true};}
  });
 }
}
const IMP_BODY_KINDS={settings:1,characters:1,relations:1,organization:1,timeline:1,characterTimelines:1,stories:1,serials:1,foreshadows:1};
/* v3.2.0: 새 형식(fieldPresence)에서 생산자(앱/PC)가 지원하는 필드 목록 — 미포함(구버전)과 의도적 비움을 구분 */
const IMP_PRESENT_FIELDS={
 settings:['baseStats','body','era','group','key','kind','lawArticles','linkedCharNotes','linkedCultureKeys','linkedIds','linkedLawKeys','linkedRegionKeys','rankName','rankTiers','skillAttr','skillGrade','skillKind','skillKindCustom','skillLevel','specialGrades','status','tags','title','type'],
 characters:['alias','age','body','branchProfiles','classificationKey','commonSkills','group','individualSkills','jobKeys','key','kind','linkedIds','linkedRanks','name','raceKey','regionKey','specialGradeMap','specialKeys','statGraph','status','tags'],
 relations:['body','key','kind','linkedIds','members','relationKind','status','tags','title'],
 organization:['body','key','kind','linkedIds','rankCharacterKeys','rankNotes','ranks','relationCharts','status','tags','title'],
 characterRelations:['a','b','body','direction','key','kind','label','lineStyle'],
 timeline:['body','category','dateLabel','key','kind','order','relatedCharacters','status','tags','title'],
 characterTimelines:['body','characterKey','dateLabel','key','kind','order','relatedEventKey','status','subEvents','tags','title'],
 stories:['body','folder','key','kind','status','tags','title'],
 serials:['body','episode','folder','key','kind','status','tags','title'],
 foreshadows:['content','folder','importance','key','kind','plantedSerialKeys','relatedCharacterKeys','resolvedSerialKeys','status','tags','title'],
 sentenceVault:['category','characterKeys','key','kind','label','memo','sourceExcerpt','sourceStoryKey','tags','text'],
 proofreader:['ignore','kind','key','rules','title'],
 sseol:['key','kind','posts','title']
};
const IMP_CLEAR_ON_EMPTY=new Set(["tags","group","linkedIds","linkedCharNotes","linkedRegionKeys","linkedCultureKeys","linkedLawKeys","era","lawArticles","specialGrades","baseStats","rankName","rankTiers","skillAttr","statGraph","commonSkills","individualSkills","branchProfiles","jobKeys","specialKeys","specialGradeMap","linkedRanks","rankCharacterKeys","relationKind","members","dateLabel","episode","folder","category","relationCharts","linkedRegionIds","linkedCultureIds","linkedLawIds","visual","note"]);
function impPreserveFields(x){const p=x&&x._appPreserve;if(!p||typeof p!=="object")return null;const f=p.fields;return f&&typeof f==="object"&&!Array.isArray(f)?f:null;}
const esc=v=>str(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const style=document.createElement("style");style.textContent=`#modalCard:has(.creativeImportShell){display:flex!important;flex-direction:column!important;overflow:hidden!important;padding:0!important;height:min(720px,calc(var(--visual-viewport-height,100vh) - 32px))} #modalCard .creativeImportShell{display:flex;flex-direction:column;min-height:0;height:100%;font-size:13px;line-height:1.4;box-sizing:border-box;width:100%;max-width:100%;min-width:0;overflow-x:hidden} #modalCard .creativeImportShell>*{box-sizing:border-box;max-width:100%;min-width:0} #modalCard .creativeImportHead{flex:0 0 auto;display:grid;gap:7px;padding:12px 14px 9px;border-bottom:1px solid var(--line);grid-template-columns:minmax(0,1fr);min-width:0;max-width:100%;box-sizing:border-box;overflow-x:hidden} #modalCard .creativeImportHead h3{margin:0;font-size:17px;letter-spacing:-.02em;min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere} #modalCard .creativeImportMetaLine{margin:0;font-size:12px;color:var(--muted);line-height:1.4;overflow-wrap:anywhere;min-width:0;max-width:100%;white-space:normal;word-break:keep-all;box-sizing:border-box} #modalCard .creativeImportMismatch{justify-self:start;width:auto;max-width:100%;min-width:0;box-sizing:border-box;padding:3px 9px;border:1px solid color-mix(in srgb,#e0902a 55%,var(--line));border-radius:10px;background:color-mix(in srgb,#e8a020 13%,var(--card));color:color-mix(in srgb,#8a5200 85%,var(--ink));font-size:11px;font-weight:700;line-height:1.4;white-space:normal;word-break:keep-all;overflow-wrap:break-word;text-align:left} :root[data-mode="dark"] #modalCard .creativeImportMismatch{color:#ffd596} #modalCard .creativeImportModes{display:grid;grid-template-columns:minmax(0,1fr);gap:4px;margin:0;min-width:0;max-width:100%;width:100%;box-sizing:border-box;overflow-x:hidden} @media(min-width:560px){#modalCard .creativeImportModes{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}} #modalCard .creativeImportModes label{display:flex!important;align-items:center!important;gap:7px!important;margin:0!important;padding:6px 9px;border:1px solid var(--line,#8885);border-radius:9px;background:var(--card,transparent);color:inherit!important;font-size:12.5px!important;line-height:1.3;cursor:pointer;min-width:0;box-sizing:border-box;max-width:100%;white-space:normal;overflow-wrap:anywhere;word-break:keep-all} #modalCard .creativeImportModes label>span{min-width:0;flex:1 1 auto;white-space:normal;overflow-wrap:anywhere;word-break:keep-all} #modalCard .creativeImportModes label.selected{border-color:var(--accent,var(--theme,#7b61a8));background:color-mix(in srgb,var(--accent,var(--theme,#7b61a8)) 11%,var(--card,transparent))} #modalCard .creativeImportModes input[type=radio]{appearance:auto!important;-webkit-appearance:radio!important;width:16px!important;height:16px!important;min-width:16px!important;min-height:16px!important;max-width:16px!important;max-height:16px!important;flex:0 0 16px!important;margin:0!important;padding:0!important;box-shadow:none!important;accent-color:var(--accent,var(--theme,#7b61a8))!important} #modalCard .creativeImportHeadTools{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;min-width:0;max-width:100%;box-sizing:border-box;overflow-x:hidden} #modalCard #creativeImportSummary{font-size:11.5px;font-weight:700;color:var(--muted);line-height:1.35} #modalCard .creativeImportBulk{margin:0;font-size:11.5px;min-width:0;max-width:100%;box-sizing:border-box} #modalCard .creativeImportBulk>summary{display:inline-flex;align-items:center;gap:4px;width:max-content;max-width:100%;padding:3px 9px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--muted);font-weight:700;line-height:1.4;cursor:pointer;list-style:none;user-select:none;-webkit-user-select:none} #modalCard .creativeImportBulk>summary::-webkit-details-marker{display:none} #modalCard .creativeImportBulk[open]>summary{border-color:color-mix(in srgb,var(--theme) 45%,var(--line));color:var(--ink)} #modalCard .creativeImportBulkBody{display:grid;gap:5px;margin-top:5px;padding:7px;border:1px solid var(--line);border-radius:10px;background:var(--card);grid-template-columns:minmax(0,1fr);min-width:0;max-width:100%;box-sizing:border-box} #modalCard .creativeImportBulkCard{display:grid;gap:3px;min-width:0} #modalCard .creativeImportBulkLabel{font-size:10.5px;font-weight:700;color:var(--muted);line-height:1.3} #modalCard .creativeImportBulkCtrl{display:flex;align-items:center;gap:5px;min-width:0} #modalCard .creativeImportBulkCtrl select{min-width:0;width:100%;box-sizing:border-box} #modalCard .creativeImportBulkCtrl .appSelectButton{flex:1 1 auto;min-width:0;width:auto;min-height:32px;padding:4px 8px;border-radius:9px;font-size:12px;font-weight:600;gap:6px} #modalCard .creativeImportBulkCtrl .appSelectButton:after{font-size:12px} #modalCard .creativeImportBulkCtrl button[data-import-bulk-apply]{flex:0 0 auto;min-height:32px;padding:4px 10px;border-radius:9px;font-size:12px;white-space:nowrap} #modalCard #creativeImportRows{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;display:flex;flex-direction:column;gap:6px;padding:9px 12px 10px;min-width:0;max-width:100%;width:100%;box-sizing:border-box;overflow-x:hidden} #modalCard .creativeImportConflictZone{flex:0 0 auto;display:flex;flex-direction:column;gap:6px;padding:7px 7px 8px;border:1px solid #e5484d;border-radius:12px;background:color-mix(in srgb,#e5484d 8%,var(--card));min-width:0;max-width:100%;box-sizing:border-box} #modalCard .creativeImportConflictZone[hidden]{display:none!important} #modalCard .creativeImportConflictHead{display:flex;align-items:center;gap:4px;padding:0 2px;font-size:12.5px;font-weight:800;letter-spacing:-.01em;color:#c62828} :root[data-mode="dark"] #modalCard .creativeImportConflictHead{color:#ff9a9e} #modalCard .creativeImportConflictList,#modalCard .creativeImportNormalList{display:flex;flex-direction:column;gap:6px;min-width:0;max-width:100%;box-sizing:border-box} #modalCard .creativeImportRow{display:flex;flex-direction:column;gap:5px;min-width:0;padding:7px 8px 8px;border:1px solid var(--line);border-radius:10px;background:color-mix(in srgb,var(--ink) 3.5%,var(--card));max-width:100%;box-sizing:border-box} #modalCard .creativeImportRow.is-conflict{border-color:#e5484d;background:color-mix(in srgb,#e5484d 9%,var(--card));box-shadow:inset 3px 0 0 #e5484d} #modalCard #creativeImportRows label.creativeImportRowHead{display:flex!important;align-items:center!important;gap:7px!important;margin:0!important;color:inherit!important;font-size:inherit!important;min-width:0;max-width:100%;box-sizing:border-box;cursor:pointer} #modalCard #creativeImportRows input[type=checkbox]{appearance:auto!important;-webkit-appearance:checkbox!important;width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;max-width:18px!important;max-height:18px!important;flex:0 0 18px!important;margin:0!important;padding:0!important;box-shadow:none!important;accent-color:var(--accent,var(--theme,#7b61a8))!important} #modalCard .creativeImportKind{flex:0 0 auto;padding:1px 6px;border-radius:999px;background:var(--soft);color:var(--muted);font-size:10px;font-weight:800;line-height:1.55;white-space:nowrap} #modalCard .creativeImportName{flex:1 1 auto;min-width:0;font-size:13.5px;font-weight:650;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} #modalCard [data-import-badge]{flex:0 0 auto;padding:1px 7px 1px 5px;border-radius:999px;font-size:10px;font-weight:800;line-height:1.55;color:var(--muted);white-space:nowrap} #modalCard [data-import-badge]:empty{display:none} #modalCard .creativeImportRow.is-update [data-import-badge]{background:color-mix(in srgb,var(--theme) 14%,var(--card));color:color-mix(in srgb,var(--theme) 78%,var(--ink))} #modalCard .creativeImportRow.is-new [data-import-badge]{background:color-mix(in srgb,#2f9e6b 15%,var(--card));color:color-mix(in srgb,#1f7a52 85%,var(--ink))} :root[data-mode="dark"] #modalCard .creativeImportRow.is-new [data-import-badge]{color:#7fe0b0} #modalCard .creativeImportRow.is-conflict [data-import-badge]{background:#e5484d;color:#fff} #modalCard .creativeImportRow.is-appNewer [data-import-badge]{background:var(--soft)} #modalCard .creativeImportRow.is-ambiguous [data-import-badge],#modalCard .creativeImportRow.is-dup [data-import-badge]{background:color-mix(in srgb,#e0902a 16%,var(--card));color:color-mix(in srgb,#8a5200 85%,var(--ink))} :root[data-mode="dark"] #modalCard .creativeImportRow.is-ambiguous [data-import-badge],:root[data-mode="dark"] #modalCard .creativeImportRow.is-dup [data-import-badge]{color:#ffcf85} #modalCard .creativeImportRow.is-invalid{opacity:.62} #modalCard .creativeImportRow.is-conflict>.appSelectButton{border-color:#e5484d!important;background:var(--card)!important;color:#b3261e!important;font-weight:750} :root[data-mode="dark"] #modalCard .creativeImportRow.is-conflict>.appSelectButton{color:#ff9da1!important;background:color-mix(in srgb,#e5484d 14%,var(--card))!important} #modalCard .creativeImportConflictSelect+.appSelectButton{width:100%;min-width:0;min-height:34px;padding:5px 9px;border-radius:9px;font-size:12.5px;gap:8px} #modalCard .creativeImportConflictSelect+.appSelectButton:after{font-size:12px} #modalCard .creativeImportFields{display:grid;grid-template-columns:repeat(auto-fit,minmax(122px,1fr));gap:6px;align-items:start;min-width:0;max-width:100%;box-sizing:border-box} #modalCard .creativeImportCell{display:grid;gap:3px;min-width:0;max-width:100%;box-sizing:border-box;align-content:start} #modalCard .creativeImportCellLabel{font-size:10.5px;font-weight:700;color:var(--muted);line-height:1.3} #modalCard .creativeImportCell select,#modalCard .creativeImportCell input{min-width:0;width:100%;box-sizing:border-box} #modalCard .creativeImportCell .appSelectButton{width:100%;min-width:0;min-height:32px;padding:4px 8px;border-radius:9px;font-size:12px;font-weight:600;gap:6px} #modalCard .creativeImportCell .appSelectButton:after{font-size:12px} #modalCard .creativeImportCell input{min-height:32px;padding:5px 8px;border-radius:9px;font-size:12.5px} #modalCard .creativeImportCellHint{font-size:10px;color:var(--muted);line-height:1.35} #modalCard .creativeImportCellHint:empty{display:none} #modalCard .creativeImportRow details{margin:0;font-size:11px} #modalCard .creativeImportRow details>summary{color:var(--muted);cursor:pointer;width:max-content;line-height:1.4} #modalCard .creativeImportRow details>div{margin-top:4px;padding:6px 8px;border-radius:8px;background:color-mix(in srgb,var(--ink) 4%,var(--card));max-height:150px;overflow:auto;max-width:100%;box-sizing:border-box;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;line-height:1.5;color:var(--ink)} #modalCard .creativeImportFooter{flex:0 0 auto;display:grid;gap:5px;padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--line);background:var(--card);grid-template-columns:minmax(0,1fr);min-width:0;max-width:100%;width:100%;box-sizing:border-box;overflow-x:hidden} #modalCard #creativeImportFootSummary{min-width:0;font-size:11.5px;font-weight:700;color:var(--muted);line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} #modalCard .creativeImportFootBtns{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px} #modalCard .creativeImportFootBtns{min-width:0;max-width:100%;box-sizing:border-box} #modalCard #creativeImportCancel{min-height:42px;padding:7px 14px;border-radius:11px;font-size:13px;white-space:nowrap} #modalCard #creativeImportApply{width:auto;min-height:42px;margin:0;padding:7px 14px;border-radius:11px;font-size:13.5px;white-space:nowrap} `;document.head.appendChild(style);
const arr=v=>Array.isArray(v)?v.filter(x=>typeof x==="string"):[];
const defs={settings:{field:"group",label:"그룹",store:"settingGroups"},characters:{field:"group",label:"그룹",store:"characterGroups"},stories:{field:"folder",label:"폴더",store:"storyFolders"},serials:{field:"folder",label:"파일",store:"serialFolders"},timeline:{field:"category",label:"사건 분류",store:"timelineCategories"}};
const statusSets={draft:["초안","완성"],idea:["아이디어","검토중","확정","보류","폐기"],serial:["초안","퇴고중","완성","보류"]};
const statusLabels={draft:"설정 / 장문 / 타임라인",idea:"캐릭터 / 관계도",serial:"연재본"};
const statusFamily=k=>["settings","timeline","characterTimelines","stories"].includes(k)?"draft":["characters","relations","organization"].includes(k)?"idea":k==="serials"?"serial":"";
const initialStatus=(k,v)=>{const f=statusFamily(k),a=statusSets[f]||[],value=str(v).trim();if(a.includes(value))return value;if(f==="draft")return ["확정","완료"].includes(value)?"완성":"초안";if(f==="idea")return value==="완성"?"확정":"아이디어";return value||"초안";};
const statusOptions=(f,v="")=>{const a=statusSets[f];return [...a,...(v&&!a.includes(v)?[v]:[])].map(x=>'<option value="'+esc(x)+'" '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join("");};
const statusHtml=r=>r.valid&&statusFamily(r.k)?'<div class="creativeImportCell"><div class="creativeImportCellLabel">상태</div><select data-import-status="'+r.i+'" aria-label="상태 지정">'+statusOptions(statusFamily(r.k),initialStatus(r.k,r.x.status))+'</select></div>':"";
const readStatus=r=>initialStatus(r.k,document.querySelector('[data-import-status="'+r.i+'"]')?.value||r.x.status);
const bulkStatusHtml=rows=>{const cards=["draft","idea","serial"].filter(f=>rows.some(r=>r.valid&&statusFamily(r.k)===f)).map(f=>'<div class="creativeImportBulkCard"><div class="creativeImportBulkLabel">'+statusLabels[f]+'</div><div class="creativeImportBulkCtrl"><select data-import-bulk-status="'+f+'" aria-label="'+statusLabels[f]+' 일괄 상태">'+statusOptions(f)+'</select><button type="button" data-import-bulk-apply="'+f+'">일괄 적용</button></div></div>').join("");return cards?'<details class="creativeImportBulk"><summary>일괄 상태 변경 (선택 항목) ▾</summary><div class="creativeImportBulkBody"><div class="meta">체크된 항목의 상태만 한 번에 바꿉니다.</div>'+cards+'</div></details>':"";};
const settingTypes=["세계관","지역","종족","분류","문화","법칙","계급","조직","아이템","스킬","직업","특수","기타"];
const settingType=x=>settingTypes.includes(x.type)?x.type:"기타";
const clean=v=>str(v).trim();
const sameName=(a,b)=>clean(a).toLocaleLowerCase("ko-KR")===clean(b).toLocaleLowerCase("ko-KR");
function classificationPool(project,p,def){return (def.store==="timelineCategories"?(p.timelineCategories||[]):(db[def.store]||[]).filter(g=>g.project===project)).filter(g=>g&&g.id&&clean(g.name));}
function settingCompatible(g,type,project){const used=(db.settings||[]).filter(x=>x.project===project&&sameName(x.group,g.name));return g.category?g.category===type:used.length>0&&used.every(x=>settingType(x)===type);}
function resolveClassification(r,requested,project,p,stage,now,preview=false){
 const def=defs[r.k];if(!def||!clean(requested))return {name:"",fields:def?{[r.k==="timeline"?"categoryId":r.k==="stories"||r.k==="serials"?"folderId":"group"]:""}:{}};
 let name=clean(requested),store=def.store,type=settingType(r.x);
 const pool=[...classificationPool(project,p,def),...(stage[store]||[])];
 const compatible=g=>r.k!=="settings"||settingCompatible(g,type,project);
 let found=pool.find(g=>sameName(g.name,name)&&compatible(g)),collision=false;
 if(!found&&r.k==="settings"&&pool.some(g=>sameName(g.name,name))){
   collision=true;const base=name+" ("+type+")";name=base;let suffix=2;
   while(pool.some(g=>sameName(g.name,name))&&!pool.some(g=>sameName(g.name,name)&&compatible(g)))name=base+" "+suffix++;
   found=pool.find(g=>sameName(g.name,name)&&compatible(g));
 }
 if(!found){
   found={id:preview?"preview:"+store+":"+name:uid(),name,created:now};
   if(store!=="timelineCategories")found.project=project;
   if(r.k==="settings")Object.assign(found,{category:type,linkedIds:[]});
   if(r.k==="characters")found.linkedIds=[];
   if(r.k==="stories")Object.assign(found,{color:"yellow",writingType:"본편",linkedIds:[],externalLinks:[],updated:now});
   if(r.k==="serials"){const color=typeof currentTheme==="function"?currentTheme():"";Object.assign(found,{color:/^#[0-9a-f]{6}$/i.test(color)?color:"#7b61a8",order:nextOrder(pool,"order")});}
   if(r.k==="timeline")found.updated=now;
   (stage[store]||(stage[store]=[])).push(found);
 }
 const fields=r.k==="settings"||r.k==="characters"?{group:found.name}:r.k==="timeline"?{categoryId:found.id}:r.k==="stories"?{folderId:found.id,writingType:found.writingType||"본편"}:{folderId:found.id};
 return {name:found.name,fields,collision,existing:classificationPool(project,p,def).some(g=>g.id===found.id)};
}
function nextOrder(items,field){return items.length?Math.max(...items.map(x=>x[field]==null||x[field]===""?999999:Number.isFinite(Number(x[field]))?Number(x[field]):999999))+1:0;}
function classificationHtml(r,project,p){
 const def=defs[r.k];if(!r.valid||!def)return "";
 const choices=classificationPool(project,p,def).filter(g=>r.k!=="settings"||settingCompatible(g,settingType(r.x),project));
 return '<div class="creativeImportCell"><div class="creativeImportCellLabel">'+def.label+'</div><select aria-label="기존 '+def.label+' 선택" data-import-class-select="'+r.i+'"><option value="">직접 입력 / 미분류</option>'+choices.map(g=>'<option value="'+esc(g.name)+'">'+esc(g.name)+'</option>').join("")+'</select><input data-import-class-name="'+r.i+'" aria-label="'+def.label+' 이름" placeholder="비우면 미분류" value="'+esc(clean(r.x[def.field]))+'"><div class="creativeImportCellHint" data-import-class-result="'+r.i+'"></div></div>';
}
function readClassification(r){return clean(document.querySelector('[data-import-class-name="'+r.i+'"]')?.value);}
function updateClassificationPreview(rows,project,p){
 const stage={};
 for(const r of rows){const target=document.querySelector('[data-import-class-result="'+r.i+'"]');if(!target)continue;
 const selected=document.querySelector('[data-import-index="'+r.i+'"]')?.checked;
 if(!selected){target.textContent="선택 해제 · 생성하지 않음";continue;}
 const result=resolveClassification(r,readClassification(r),project,p,stage,0,true);
 target.textContent=result.name?(result.existing?"기존 분류: ":"등록 분류: ")+result.name+(result.collision?" · 다른 설정 유형과 이름 충돌 방지":""):"미분류";
 }
}
function repairImportedRelations(){let changed=false;for(const r of db.relations||[]){if(r.ranks&&!Array.isArray(r.ranks)){r.ranks=[];changed=true;}if(r.rankNotes&&!Array.isArray(r.rankNotes)){r.rankNotes=[];changed=true;}if(r.rankCharacterIds!==undefined){const ranks=Array.isArray(r.ranks)?r.ranks:[];const src=Array.isArray(r.rankCharacterIds)?r.rankCharacterIds:[];const next=ranks.map((_,i)=>{const raw=Array.isArray(src[i])?src[i]:[];return [...new Set(raw.map(v=>String(v==null?"":v).trim()).filter(id=>id&&(db.characters||[]).some(c=>c.id===id&&(c.project||"")===(r.project||""))))];});if(JSON.stringify(next)!==JSON.stringify(src)){r.rankCharacterIds=next;changed=true;}}if(Array.isArray(r.members)){r.members=r.kind==="소속"?"":r.members.map(id=>(db.characters||[]).find(c=>c.id===id)?.name||id).join(", ");changed=true;}}if(changed)persist();}
repairImportedRelations();
async function readCreativeFileBytes(f){if(f&&typeof f.arrayBuffer==="function")return new Uint8Array(await f.arrayBuffer());return await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(new Uint8Array(r.result));r.onerror=()=>rej(r.error||new Error("파일을 읽을 수 없습니다."));r.readAsArrayBuffer(f);});}
window.studioCreativeImport=function(){
const project=currentProjectId, p=db.projects.find(x=>x.id===project),type=p?.projectType||"general";
if(!p||!["advanced","general","short","fanwork"].includes(type))return;
const allowed=k=>!(type==="short"&&["relations","organization","timeline","characterTimelines","characterRelations"].includes(k))&&!(type==="fanwork"&&k==="stories");
const file=document.createElement("input");file.type="file";file.accept=".json,.zip,application/json,application/zip";
file.onchange=async()=>{
try{
const CZ=window.CreativeZip,bytes=await readCreativeFileBytes(file.files[0]);
let data;if(CZ)data=await CZ.parseCreativeFile(bytes);else if(bytes.length>1&&bytes[0]===0x50&&bytes[1]===0x4b)throw Error("ZIP 읽기 기능을 불러오지 못했습니다.");else data=JSON.parse(new TextDecoder().decode(bytes).replace(/^\uFEFF/,""));
if(data.format!=="creative-studio-import"||data.version!==1||!Array.isArray(data.items)||!data.items.length)throw Error("창작 데이터 형식이 올바르지 않습니다.");
const payloadProjectId=str(typeof data.projectId==="string"?data.projectId:"").trim();
const hasFieldPresence=data.fieldPresence===true;
const projectMismatch=!!payloadProjectId&&payloadProjectId!==project;
/* ZIP/JSON 구조 사전 검증 — 중복 참조 키·누락 항목을 가져오기 전에 확인 */
const preKeySeen=new Map();const preDupKeys=[];const preMissing=[];
for(let i=0;i<data.items.length;i++){const it=data.items[i];if(!it||typeof it!=="object"){preMissing.push(i+1);continue;}const k=clean(it.key);if(k){if(preKeySeen.has(k))preDupKeys.push(k);else preKeySeen.set(k,i);}}
if(preDupKeys.length)throw Error("ZIP 안에 중복된 참조 키가 있습니다: "+preDupKeys.slice(0,3).join(", "));
const rows=data.items.map((x,i)=>{
if(!x||typeof x!=="object")throw Error("잘못된 항목");
const k=x.kind,n=str(k==="sentenceVault"?(x.text||x.label||x.memo):(x.name||x.title||x.label)),body=str(k==="sentenceVault"?(x.text||x.body):x.body),bucket=k==="organization"?"relations":k==="sseol"?"socialThreads":k;
const valid=Object.hasOwn(labels,k)&&allowed(k)&&!!n;
const dup=valid&&((db[bucket]||[]).some(y=>y.project===project&&(y.name||y.title||y.label)===n)||data.items.slice(0,i).some(y=>y.kind===k&&(y.name||y.title||y.label)===n));
return {x,k,n,body,valid,dup,i,bucket};
});
/* v3.1.6: 덮어쓰기 모드 매칭 — 같은 프로젝트·같은 항목 종류 안에서 1순위 key, 2순위 같은 이름(기존 항목이 정확히 1개일 때만) */
const owKindOk=(k,y)=>k==="organization"?clean(y.kind)==="소속":k==="relations"?clean(y.kind)!=="소속":k==="sseol"?(typeof studioSocialScope==="function"?studioSocialScope(y)==="sseol":(y.scope||"sseol")!=="sns"):true;
const owNameOf=(k,y)=>clean(k==="sentenceVault"?(y.text||y.label||y.memo):(y.name||y.title||y.label));
const owClaimed=new Set();
for(const r of rows){
 r.ow={status:"invalid",target:null};r.owTarget=null;
 if(!r.valid)continue;
 const cands=(db[r.bucket]||[]).filter(y=>y&&y.project===project&&owKindOk(r.k,y));
 const pick=(hits,via)=>{if(hits.length!==1)return {status:"ambiguous",via,target:null};const t=hits[0];if(owClaimed.has(t.id))return {status:"ambiguous",via:"dup",target:null};owClaimed.add(t.id);return {status:"update",via,target:t};};
 const key=clean(r.x.key);
 const keyHits=key?cands.filter(y=>clean(y.key)===key):[];
 /* v3.1.7: 캐릭터 관계는 'crel_'+기존 id 키도 연결 ID로 인식(라벨이 같거나 바뀌어도 정확히 덮어쓰기) */
 const idKeyHits=(key&&!keyHits.length&&(r.k==="characterRelations"||r.k==="relations"||r.k==="organization"))?cands.filter(y=>r.k==="characterRelations"?("crel_"+clean(y.id))===key:((clean(y.kind)==="소속"?"org":"rel")+"_"+clean(y.id))===key):[];
 /* v3.2.0: 영구 식별자(appId) 우선 매칭 — PC에서 이름·제목을 바꿔도 같은 항목을 찾는다 */
 const appIdWant=clean(r.x.appId);
 const appIdHits=(appIdWant&&!keyHits.length)?cands.filter(y=>clean(y.id)===appIdWant):[];
 if(keyHits.length)r.ow=pick(keyHits,"key");
 else if(appIdHits.length)r.ow=pick(appIdHits,"appId");
 else if(idKeyHits.length)r.ow=pick(idKeyHits,"key");
 /* v3.2.0: 새 키/새 appId 가 있는 항목은 제목이 같아도 기존 항목을 덮어쓰지 않는다. 구버전 파일(키 없음)만 이름 비교 */
 else if(key||appIdWant)r.ow={status:"new",via:"",target:null};
 else{const nameHits=cands.filter(y=>owNameOf(r.k,y)===clean(r.n));r.ow=nameHits.length?pick(nameHits,"name"):{status:"new",via:"",target:null};}
 /* v3.2.0: 동시 수정 충돌 — 내보내기 기준(baseHash/baseUpdatedAt) 이후 앱·PC 양쪽이 모두 바뀐 항목 */
 if(r.ow.status==="update"&&r.ow.target){
  const t=r.ow.target;const base=clean(r.x.baseHash);
  if(base){
   const pcChanged=impContentHash(r.x)!==base;
   const appChanged=r.x.baseUpdatedAt!=null&&Number.isFinite(Number(r.x.baseUpdatedAt))&&(Number(t.updated!=null?t.updated:(t.updatedAt!=null?t.updatedAt:(t.created!=null?t.created:t.createdAt)))||0)!==Number(r.x.baseUpdatedAt);
   r.pcChanged=pcChanged;r.appChanged=appChanged;
   if(pcChanged&&appChanged)r.ow={status:"conflict",via:r.ow.via,target:t};
   else if(!pcChanged&&appChanged)r.ow={status:"appNewer",via:r.ow.via,target:t};
  }
 }
}
const importCounts=()=>{const c={update:0,new:0,conflict:0,appNewer:0,ambiguous:0};for(const r of rows){if(!r.valid)continue;const s=(r.ow&&r.ow.status)||"new";if(s in c)c[s]++;}return c;};
const creativeImportModeHtml='<div class="creativeImportModes" role="radiogroup" aria-label="가져오기 방식"><label class="creativeImportModeOpt selected"><input type="radio" name="creativeImportMode" value="add" data-import-mode="add" checked><span>새 항목으로 추가</span></label><label class="creativeImportModeOpt'+(projectMismatch?' mismatched':'')+'"><input type="radio" name="creativeImportMode" value="overwrite" data-import-mode="overwrite"'+(projectMismatch?' disabled':'')+'><span>기존 항목 덮어쓰기 (PC 수정본 반영)</span></label></div>';
const creativeImportRowHtml=r=>{const fields=classificationHtml(r,project,p)+statusHtml(r);return '<div class="creativeImportRow" data-import-row="'+r.i+'"><label class="creativeImportRowHead"><input type="checkbox" data-import-index="'+r.i+'" '+(!r.valid?'disabled':r.dup?'':'checked')+'><span class="creativeImportKind">'+esc(labels[r.k]||"지원하지 않는 항목")+'</span><span class="creativeImportName">'+esc(r.n)+'</span><span class="creativeImportBadge" data-import-badge="'+r.i+'">'+(r.dup?' (중복 의심)':!r.valid?' (가져오기 불가)':'')+'</span></label>'+(r.valid?'<select data-import-conflict="'+r.i+'" aria-label="충돌 처리" class="creativeImportConflictSelect" style="display:none"><option value="keep">앱 내용 유지 (건너뜀)</option><option value="pc">PC 내용 반영</option></select>':'')+(fields?'<div class="creativeImportFields">'+fields+'</div>':'')+'<details class="creativeImportDetail"><summary>내용 보기</summary><div>'+esc(r.body||JSON.stringify(r.x,null,2))+'</div></details></div>';};
openModal('<div class="creativeImportShell"><div class="creativeImportHead"><h3>창작 데이터 가져오기</h3><p class="creativeImportMetaLine">'+esc(p.name||p.title)+' · <span id="creativeImportHint">기존 데이터는 변경하지 않습니다.</span></p>'+(projectMismatch?'<div class="creativeImportMismatch" id="creativeImportMismatch">⚠ 다른 프로젝트에서 내보낸 파일입니다. 이 프로젝트에는 <b>새 항목으로 추가</b>만 할 수 있습니다.</div>':'')+creativeImportModeHtml+'<div class="creativeImportHeadTools"><div class="meta" id="creativeImportSummary"></div>'+bulkStatusHtml(rows)+'</div></div><div id="creativeImportRows"><div class="creativeImportConflictZone" id="creativeImportConflictZone" hidden><div class="creativeImportConflictHead">⚠️ 충돌 항목 <span id="creativeImportConflictCount">0</span>건 · 선택 필요</div><div class="creativeImportConflictList" id="creativeImportConflictList"></div></div><div class="creativeImportNormalList" id="creativeImportNormalList">'+rows.map(creativeImportRowHtml).join("")+'</div></div><div class="creativeImportFooter"><div class="creativeImportFootSummary" id="creativeImportFootSummary"></div><div class="creativeImportFootBtns"><button type="button" id="creativeImportCancel">취소</button><button type="button" id="creativeImportApply" class="primary">선택 항목 가져오기</button></div></div></div>');
/* v3.3.0: 모달이 첫 프레임에 그려지기 전에 커스텀 셀렉트(.appSelectButton)를 미리 만들어 — 열 때 한 번 깜박이는 현상 방지 */
try{const __ciShell=document.querySelector('#modalCard .creativeImportShell');if(__ciShell&&typeof enhanceAllSelects==='function')enhanceAllSelects(__ciShell);}catch(_){ }
const rowEls={};for(const r of rows)rowEls[r.i]=document.querySelector('[data-import-row="'+r.i+'"]');
const conflictZone=document.getElementById("creativeImportConflictZone"),conflictList=document.getElementById("creativeImportConflictList"),normalList=document.getElementById("creativeImportNormalList"),conflictCountEl=document.getElementById("creativeImportConflictCount");
document.getElementById("creativeImportCancel").onclick=()=>closeModal();
const preview=()=>updateClassificationPreview(rows,project,p);
for(const b of document.querySelectorAll("[data-import-bulk-apply]"))b.onclick=()=>{const f=b.dataset.importBulkApply,v=document.querySelector('[data-import-bulk-status="'+f+'"]')?.value;for(const r of rows){if(!r.valid||statusFamily(r.k)!==f||!document.querySelector('[data-import-index="'+r.i+'"]')?.checked)continue;const sel=document.querySelector('[data-import-status="'+r.i+'"]');if(sel){sel.value=v;syncAppSelect(sel);}}};
for(const r of rows){const choice=document.querySelector('[data-import-class-select="'+r.i+'"]'),name=document.querySelector('[data-import-class-name="'+r.i+'"]');if(choice&&name){choice.addEventListener("change",()=>{name.value=choice.value;preview();});name.addEventListener("input",()=>{preview();});}document.querySelector('[data-import-index="'+r.i+'"]')?.addEventListener("change",()=>{preview();updateFoot();});}
preview();
const modeOf=()=>document.querySelector('[data-import-mode]:checked')?.value==="overwrite"?"overwrite":"add";
const updateFoot=()=>{
 const foot=document.getElementById("creativeImportFootSummary");if(!foot)return;
 const owReserved=modeOf()==="overwrite"&&!projectMismatch;
 let sel=0,conf=0,confPc=0;
 for(const r of rows){
  if(!r.valid)continue;
  const checked=!!document.querySelector('[data-import-index="'+r.i+'"]')?.checked;
  if(checked)sel++;
  if(owReserved&&r.ow&&r.ow.status==="conflict"){conf++;if(document.querySelector('[data-import-conflict="'+r.i+'"]')?.value==="pc")confPc++;}
 }
 foot.textContent="선택 "+sel+"개"+(conf?" · 충돌 "+conf+"건 · PC 반영 "+confPc:"");
};
const syncMode=()=>{
 const ow=modeOf()==="overwrite"&&!projectMismatch;
 let conflicts=0;
 for(const r of rows){
  const cb=document.querySelector('[data-import-index="'+r.i+'"]'),badge=document.querySelector('[data-import-badge="'+r.i+'"]'),cs=document.querySelector('[data-import-conflict="'+r.i+'"]'),el=rowEls[r.i];
  let state="";
  if(!r.valid){if(cb)cb.checked=false;if(badge)badge.textContent=" (가져오기 불가)";state="invalid";}
  else{
   if(cs)cs.style.display="none";
   if(ow){const st=(r.ow&&r.ow.status)||"new";
    if(cs&&(st==="conflict"||st==="appNewer"))cs.style.display="";
    if(badge)badge.textContent=st==="update"?" (업데이트)":st==="conflict"?" (충돌 · 선택 필요)":st==="appNewer"?" (앱 최신 · 유지)":st==="ambiguous"?" (동명 다수 · 확인 필요)":" (신규)";
    if(cb){if(st==="conflict")cb.checked=!!(cs&&cs.value==="pc");else cb.checked=st==="update"||st==="new";}
    state=st;if(st==="conflict")conflicts++;
   }
   else{if(badge)badge.textContent=r.dup?" (중복 의심)":"";if(cb)cb.checked=!r.dup;state=r.dup?"dup":"new";}
   if(cs)syncAppSelect(cs);
  }
  if(el){el.classList.remove("is-update","is-new","is-conflict","is-appNewer","is-ambiguous","is-dup","is-invalid");el.classList.add("is-"+state);}
 }
 /* v3.2.1: 충돌 항목은 목록 맨 위 빨간 경고 구역으로, 나머지는 일반 목록으로 — 원래 순서 유지 */
 let ci=0,ni=0;
 for(const r of rows){
  const el=rowEls[r.i];if(!el)continue;
  const isC=ow&&r.valid&&r.ow&&r.ow.status==="conflict";
  const zone=isC?conflictList:normalList,idx=isC?ci++:ni++;
  if(zone.children[idx]!==el)zone.insertBefore(el,zone.children[idx]||null);
 }
 if(conflictZone)conflictZone.hidden=!conflicts;
 if(conflictCountEl)conflictCountEl.textContent=String(conflicts);
 const hint=document.getElementById("creativeImportHint");
 if(hint)hint.textContent=(modeOf()==="overwrite"&&projectMismatch)?"다른 프로젝트 파일이라 덮어쓸 수 없습니다. 새 항목으로 추가해 주세요.":ow?"같은 연결 ID 또는 같은 이름의 기존 항목을 수정합니다. 이미지·첨부파일은 유지됩니다.":"기존 데이터는 변경하지 않습니다.";
 const sum=document.getElementById("creativeImportSummary");
 if(sum){const c=importCounts();sum.textContent=ow?"업데이트 "+c.update+" · 신규 "+c.new+(c.conflict?" · 충돌 "+c.conflict:"")+(c.appNewer?" · 앱 최신 유지 "+c.appNewer:""):"항목 "+rows.filter(r=>r.valid).length+"개";}
 for(const el of document.querySelectorAll(".creativeImportModeOpt"))el.classList.toggle("selected",!!el.querySelector("[data-import-mode]:checked"));
 updateFoot();
 preview();
};
for(const cs of document.querySelectorAll('[data-import-conflict]'))cs.addEventListener("change",syncMode);
for(const el of document.querySelectorAll("[data-import-mode]"))el.addEventListener("change",syncMode);
syncMode();
document.getElementById("creativeImportApply").onclick=async()=>{
try{
if(currentProjectId!==project)throw Error("프로젝트가 변경되었습니다.");
const overwrite=modeOf()==="overwrite"&&!projectMismatch;
if(modeOf()==="overwrite"&&projectMismatch)throw Error("다른 프로젝트에서 내보낸 파일은 덮어쓸 수 없습니다. '새 항목으로 추가'를 선택해 주세요.");
const chosen=rows.filter(r=>r.valid&&document.querySelector('[data-import-index="'+r.i+'"]')?.checked);
if(!chosen.length)return;
const keys=new Map(),stage={},now=Date.now(),updates=[];
const importStat={unplaced:0,bookmarks:0,relocated:0,conflictsKept:0};
for(const r of chosen){const ow=r.ow||{};if(overwrite&&ow.status==="ambiguous")throw Error("'"+r.n+"' 항목은 같은 이름의 기존 항목이 여러 개라 덮어쓸 대상을 정할 수 없습니다. 선택을 해제하거나 '새 항목으로 추가' 모드를 사용해 주세요.");if(overwrite&&ow.status==="appNewer"){importStat.conflictsKept++;continue;}const target=overwrite&&(ow.status==="update"||ow.status==="conflict")?ow.target:null;r.owTarget=target||null;r.id=target?target.id:uid();if(r.x.key){if(keys.has(r.x.key))throw Error("중복 참조 키");keys.set(r.x.key,r);}}
const ref=(key,kind)=>{if(!key)return "";const r=keys.get(key);if(r){if(r.k!==kind)throw Error("선택되지 않았거나 잘못된 참조: "+key);return r.id;}const ex=(db[kind]||[]).find(y=>y&&y.project===project&&(y.id===key||(y.key&&y.key===key)));if(ex)return ex.id;throw Error("선택되지 않았거나 잘못된 참조: "+key);};
const resolveCharRef=(raw,ctx)=>{const key=clean(raw);if(!key)return "";if(keys.has(key)){const r=keys.get(key);if(r.k!=="characters")throw Error(ctx+": 잘못된 캐릭터 참조 "+key);return r.id;}const ex=(db.characters||[]).find(c=>c.project===project&&(c.id===key||(c.key&&c.key===key)));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="characters"&&q.n===key);if(byChosen)return byChosen.id;const byName=(db.characters||[]).find(c=>c.project===project&&(c.name||"")===key);if(byName)return byName.id;throw Error(ctx+": 선택되지 않았거나 잘못된 캐릭터 참조: "+key);};
const resolveSerialRef=(raw,ctx)=>{const ref=clean(typeof raw==="string"?raw:(raw&&(raw.key||raw.id)||""));if(!ref)return "";if(keys.has(ref)){const r=keys.get(ref);if(r.k!=="serials")throw Error(ctx+": 잘못된 연재본 참조 "+ref);return r.id;}const ex=(db.serials||[]).find(s=>s.project===project&&(s.id===ref||(s.key&&s.key===ref)));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="serials"&&(q.n===ref||str(q.x.episode)===ref));if(byChosen)return byChosen.id;const byTitle=(db.serials||[]).find(s=>s.project===project&&((s.title||"")===ref||(s.episode||"")===ref));if(byTitle)return byTitle.id;throw Error(ctx+": 선택되지 않았거나 잘못된 연재본 참조: "+ref);};
const resolveStoryRef=(raw,ctx)=>{const ref=clean(typeof raw==="string"?raw:(raw&&(raw.key||raw.id)||""));if(!ref)return "";if(keys.has(ref)){const r=keys.get(ref);if(r.k!=="stories")throw Error(ctx+": 잘못된 장문 참조 "+ref);return r.id;}const ex=(db.stories||[]).find(s=>s.project===project&&(s.id===ref||(s.key&&s.key===ref)));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="stories"&&q.n===ref);if(byChosen)return byChosen.id;const byTitle=(db.stories||[]).find(s=>s.project===project&&(s.title||"")===ref);if(byTitle)return byTitle.id;throw Error(ctx+": 선택되지 않았거나 잘못된 장문 참조: "+ref);};
const resolveSkillRef=(raw,ctx)=>{const ref=clean(typeof raw==="string"?raw:(raw&&(raw.key||raw.id)||""));if(!ref)return "";if(keys.has(ref)){const r=keys.get(ref);if(r.k!=="settings")throw Error(ctx+": 잘못된 스킬 참조 "+ref);return r.id;}const ex=(db.settings||[]).find(s=>s.project===project&&s.type==="스킬"&&(s.key===ref||s.id===ref));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="settings"&&q.n===ref);if(byChosen)return byChosen.id;const byTitle=(db.settings||[]).find(s=>s.project===project&&s.type==="스킬"&&(s.title||"")===ref);if(byTitle)return byTitle.id;throw Error(ctx+": 선택되지 않았거나 잘못된 스킬 참조: "+ref);};
const resolveTypedSettingRef=(raw,type,ctx)=>{const ref=clean(typeof raw==="string"?raw:(raw&&(raw.key||raw.id)||""));if(!ref)return "";if(keys.has(ref)){const r=keys.get(ref);if(r.k!=="settings")throw Error(ctx+": 잘못된 설정 참조 "+ref);return r.id;}const ex=(db.settings||[]).find(s=>s.project===project&&s.type===type&&(s.key===ref||s.id===ref));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="settings"&&q.n===ref);if(byChosen)return byChosen.id;const byTitle=(db.settings||[]).find(s=>s.project===project&&s.type===type&&(s.title||"")===ref);if(byTitle)return byTitle.id;throw Error(ctx+": 선택되지 않았거나 잘못된 "+type+" 참조: "+ref);};
/* v3.3.0: 계급 참조 [{rankKey,tierId,tierName}] → [{rankId,tierId,tierName}] */
const normLinkedRanksImport=(raw,ctx)=>{const out=[];const seen=new Set();if(!Array.isArray(raw))return out;for(const r of raw){if(!r||typeof r!=="object")continue;const rankKey=clean(r.rankKey);const tierId=clean(r.tierId).slice(0,80);if(!rankKey||!tierId)continue;const rankId=resolveTypedSettingRef(rankKey,"계급",ctx+" 계급");const key=rankId+"::"+tierId;if(seen.has(key))continue;seen.add(key);const tierName=clean(r.tierName).slice(0,60);const note=str(r.note).trim().slice(0,120);out.push({rankId,tierId,...(tierName?{tierName}:{}),...(note?{note}:{})});}return out;};
const resolveTimelineRef=(x)=>{const rawKey=clean(x&&(x.relatedEventKey||x.relatedEventId));const rawTitle=clean(x&&(x.relatedEventTitle||x.relatedEventName||x.relatedEvent));if(rawKey){if(keys.has(rawKey)){const r=keys.get(rawKey);if(r.k==="timeline")return r.id;}const ex=(db.timeline||[]).find(t=>t.project===project&&(t.id===rawKey||t.key===rawKey));if(ex)return ex.id;}const titleCand=rawTitle||(rawKey&&!keys.has(rawKey)?rawKey:"");if(titleCand){const byChosen=chosen.find(q=>q.k==="timeline"&&q.n===titleCand);if(byChosen)return byChosen.id;const byTitle=(db.timeline||[]).find(t=>t.project===project&&(t.title||"")===titleCand);if(byTitle)return byTitle.id;}return "";};
const normalizeStatGraph=(raw)=>{if(!raw)return null;const a=Array.isArray(raw)?raw:(Array.isArray(raw.items)?raw.items:null);if(!a||!a.length)return null;const items=[];for(let i=0;i<6;i++){const it=a[i]&&typeof a[i]==="object"?a[i]:{};const name=clean(it.name).slice(0,24)||("능력치 "+(i+1));let n=Number(String(it.value==null?"":it.value).replace(/,/g,"").trim());if(!Number.isFinite(n)||n<0)n=0;n=Math.min(99999,Math.round(n));items.push({name,value:n});}return{items};};
const skillKindSet=["버프","스킬","기타"];
const normSkillMeta=(raw)=>{const kindRaw=clean(raw&&raw.skillKind);const kind=skillKindSet.includes(kindRaw)?kindRaw:(kindRaw?"기타":"스킬");let custom=clean(raw&&raw.skillKindCustom).slice(0,40);if(kindRaw&&!skillKindSet.includes(kindRaw)&&!custom)custom=kindRaw.slice(0,40);return{skillKind:kind,skillKindCustom:kind==="기타"?custom:"",skillLevel:clean(raw&&raw.skillLevel).slice(0,40),skillGrade:clean(raw&&raw.skillGrade).slice(0,40),skillAttr:clean(raw&&raw.skillAttr).slice(0,30)};};
const normalizeIndividualSkills=(raw)=>{if(!Array.isArray(raw))return [];const out=[];for(const s of raw){if(!s||typeof s!=="object")continue;const name=clean(s.name).slice(0,80);if(!name)continue;const meta=normSkillMeta(s);const descRaw=s.description!=null?s.description:(s.desc!=null?s.desc:(s.body!=null?s.body:""));out.push({id:uid(),name,...meta,description:str(descRaw)});}return out;};
const normalizeBranchProfiles=(raw,charName)=>{if(!Array.isArray(raw))return [];const out=[];for(const b of raw){if(!b||typeof b!=="object")continue;const title=clean(b.title).slice(0,80)||("분기 "+(out.length+1));const period=clean(b.period).slice(0,80);const ctx="캐릭터 '"+charName+"' 분기 '"+title+"'";const sg=normalizeStatGraph(b.statGraph);const commonSkills=[...new Set((Array.isArray(b.commonSkills)?b.commonSkills:[]).map(r=>resolveSkillRef(r,ctx+" 공통 스킬")).filter(Boolean))];const individualSkills=normalizeIndividualSkills(b.individualSkills);const linkedRanks=normLinkedRanksImport(b.linkedRanks,ctx);const body=str(b.body);let id=clean(b.id)||uid();if(out.some(z=>z.id===id))id=uid();const extra=(b._extra&&typeof b._extra==="object"&&!Array.isArray(b._extra))?b._extra:null;out.push({id,title,period,statGraph:sg||null,commonSkills,individualSkills,...(linkedRanks.length?{linkedRanks}:{}),body,bodyHtml:(extra&&typeof extra.bodyHtml==="string"&&extra.bodyHtml)?sanitizeImportedHtml(extra.bodyHtml):esc(body).replace(/\n/g,"<br>"),...(extra?{_extra:JSON.parse(JSON.stringify(extra))}:{})});}return out;};
const normalizeSubEvents=(raw)=>{if(!Array.isArray(raw))return [];const out=[];for(const s of raw){if(!s||typeof s!=="object")continue;const title=clean(s.title);const sb=str(s.body);if(!title&&!sb)continue;out.push({id:uid(),title:title||"세부 사건",body:sb,linkedIds:[],comments:[],displayOrder:out.length,created:now+out.length,updated:now+out.length});}return out;};
/* v3.1.5: PC 웹(ZIP) 호환 필드 복원 — 문서 링크(linkedIds) · 연동 캐릭터 짧은 설명(linkedCharNotes) · 캐릭터 분류(classificationKey) */
const linkedDocKinds=["settings","characters","relations","stories","timeline"];
const resolveLinkedDocKey=(raw)=>{const s=clean(raw);if(!s)return "";const i=s.indexOf(":");if(i<=0)return "";const kind=s.slice(0,i),key=clean(s.slice(i+1));if(!linkedDocKinds.includes(kind)||!key)return "";if(keys.has(key)){const r=keys.get(key);if(r.k!==kind&&!(kind==="relations"&&r.k==="organization"))return "";return kind+":"+r.id;}const ex=(db[kind]||[]).find(y=>y&&y.project===project&&(y.id===key||(y.key&&y.key===key)));if(ex)return kind+":"+ex.id;const byChosen=chosen.find(q=>q.k===kind&&q.n===key);if(byChosen)return kind+":"+byChosen.id;return "";};
const linkedIdsOfImport=(x)=>[...new Set((Array.isArray(x.linkedIds)?x.linkedIds:[]).map(resolveLinkedDocKey).filter(Boolean))];
const resolveCharIdQuiet=(raw)=>{const key=clean(raw);if(!key)return "";if(keys.has(key)){const r=keys.get(key);return r.k==="characters"?r.id:"";}const ex=(db.characters||[]).find(c=>c.project===project&&(c.id===key||(c.key&&c.key===key)));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="characters"&&q.n===key);if(byChosen)return byChosen.id;const byName=(db.characters||[]).find(c=>c.project===project&&(c.name||"")===key);if(byName)return byName.id;return "";};
const resolveLinkedCharNotes=(x)=>{const raw=x&&x.linkedCharNotes;if(!raw||typeof raw!=="object"||Array.isArray(raw))return {};const out={};for(const key of Object.keys(raw)){const note=str(raw[key]).trim();if(!note)continue;const id=resolveCharIdQuiet(key);if(id)out[id]=note;}return out;};
const resolveClassificationSettingId=(x)=>{const key=clean(x&&x.classificationKey);if(!key)return "";if(keys.has(key)){const r=keys.get(key);return r.k==="settings"&&settingType(r.x)==="분류"?r.id:"";}const ex=(db.settings||[]).find(s=>s.project===project&&settingType(s)==="분류"&&(s.key===key||s.id===key));return ex?ex.id:"";};
/* v3.1.15: 조직도 내부 관계도(relationCharts) 가져오기 — characterKey → 같은 프로젝트 캐릭터 id 복원, 필드가 없으면 null(기존 값 보존) */
const normalizeRelationCharts=(raw)=>{
 if(!Array.isArray(raw)) return null;
 const out=[];
 for(const rc of raw){
  if(!rc||typeof rc!=="object") continue;
  const ci=out.length;
  const members=[],seen=new Set();
  for(const m of (Array.isArray(rc.members)?rc.members:[])){
   const o=typeof m==="string"?{name:m}:m;
   if(!o||typeof o!=="object") continue;
   const charKey=clean(o.characterKey),rawCharId=clean(o.charId);
   let charId="";
   if(charKey) charId=resolveCharIdQuiet(charKey)||"";
   if(!charId&&rawCharId&&(db.characters||[]).some(c=>c.id===rawCharId&&(c.project||"")===project)) charId=rawCharId;
   const name=str(o.name).trim()||(charId?((db.characters||[]).find(c=>c.id===charId)?.name||""):"");
   if(!name&&!charId) continue;
   let id=clean(o.id);if(!id||seen.has(id)) id="rcm_"+ci+"_"+members.length;
   seen.add(id);
   const item={id,name};
   if(charId) item.charId=charId;
   members.push(item);
  }
  const mids=new Set(members.map(m=>m.id));
  const arrows=[],seenA=new Set();
  for(const a of (Array.isArray(rc.arrows)?rc.arrows:[])){
   if(!a||typeof a!=="object") continue;
   const from=clean(a.from),to=clean(a.to);
   if(!mids.has(from)||!mids.has(to)||from===to) continue;
   let id=clean(a.id);if(!id||seenA.has(id)) id="rca_"+ci+"_"+arrows.length;
   seenA.add(id);
   arrows.push({id,from,to,style:a.style==="dashed"?"dashed":"solid",dir:(a.dir==="backward"||a.dir==="both")?a.dir:"forward",color:["red","blue","green"].includes(a.color)?a.color:"red",label:str(a.label).slice(0,60)});
  }
  out.push({id:clean(rc.id)||("rcc_"+ci),title:clean(rc.title)||("관계도 "+(ci+1)),members,arrows});
 }
 return out;
};
const add=(k,v)=>{(stage[k]||(stage[k]=[])).push(v);};
/* v3.2.0: 신규 항목에도 앱 전용 필드(HTML 본문·주석·미디어 참조 등 _appPreserve)를 복원. 새 항목의 정체성/순서 관련 필드는 제외 */
const IMPORT_FRESH_EXCLUDE=["id","project","projectId","created","createdAt","favorite","manualOrder","order","updated","updatedAt"];
for(const r of chosen){
const put=(k,v)=>{if(r.owTarget){updates.push({t:r.owTarget,k,obj:v,x:r.x});return;} const pf=impPreserveFields(r.x); if(pf&&k!=="socialThreads"&&k!=="socialPosts"){for(const f of Object.keys(pf)){if(v[f]!==undefined||IMPORT_FRESH_EXCLUDE.includes(f))continue;try{v[f]=JSON.parse(JSON.stringify(pf[f]));}catch(_){v[f]=pf[f];}}} add(k,v);};
const {x,k,n,body,id}=r,classification=resolveClassification(r,readClassification(r),project,p,stage,now).fields,base={id,project,updated:now},common={...base,title:n,tags:Array.isArray(x.tags)?arr(x.tags).join(", "):str(x.tags),body,bodyHtml:sanitizeImportedHtml(typeof x.bodyHtml==="string"&&x.bodyHtml?x.bodyHtml:impTextToHtml(body)),status:readStatus(r),...(clean(x.key)?{key:clean(x.key)}:{}),favorite:false,linkedIds:linkedIdsOfImport(x)};
if(k==="settings"){const st=settingType(x);const skill=st==="스킬"?{...normSkillMeta(x),...(x.key?{key:clean(x.key)}:{})}:{};const relArr=(arr,type,label)=>[...new Set((Array.isArray(arr)?arr:[]).map(r=>resolveTypedSettingRef(r,type,"설정 '"+n+"' "+label)).filter(Boolean))];const linkedRegionIds=relArr(x.linkedRegionKeys,"지역","연동 지역");const linkedCultureIds=relArr(x.linkedCultureKeys,"문화","연동 문화");const linkedLawIds=relArr(x.linkedLawKeys,"법칙","연동 법칙");const normLawArticles=(raw)=>Array.isArray(raw)?raw.filter(a=>a&&typeof a==="object").map(a=>({title:clean(a.title).slice(0,120),detail:str(a.detail)})).filter(a=>a.title||a.detail.trim()):[];const normSpecialGrades=(raw)=>Array.isArray(raw)?raw.filter(g=>g&&typeof g==="object").map(g=>({grade:clean(g.grade).slice(0,60),label:clean(g.label).slice(0,120),detail:str(g.detail)})).filter(g=>g.grade||g.label||g.detail.trim()):[];const era=st==="문화"?clean(x.era).slice(0,80):"";const lawArticles=st==="법칙"?normLawArticles(x.lawArticles):[];const specialGrades=st==="특수"?normSpecialGrades(x.specialGrades):[];const baseStats=st==="직업"?normalizeStatGraph(x.baseStats):null;const normRankTiers=(raw)=>{if(!Array.isArray(raw))return [];const out=[];const seen=new Set();raw.forEach((t,i)=>{if(!t||typeof t!=="object")return;const name=clean(t.name).slice(0,60);const desc=str(t.desc).slice(0,300);if(!name&&!desc.trim())return;let id=clean(t.id).slice(0,80)||("rt_"+(i+1));while(seen.has(id))id=id+"_"+(out.length+1);seen.add(id);out.push({id,name,desc});});return out;};const rankName=st==="계급"?clean(x.rankName).slice(0,40):"";const rankTiers=st==="계급"?normRankTiers(x.rankTiers):[];put(k,{...common,type:st,...classification,...skill,...(linkedRegionIds.length?{linkedRegionIds}:{}),...(linkedCultureIds.length?{linkedCultureIds}:{}),...(linkedLawIds.length?{linkedLawIds}:{}),...(era?{era}:{}),...(lawArticles.length?{lawArticles}:{}),...(specialGrades.length?{specialGrades}:{}),...(baseStats?{baseStats}:{}),...(rankName?{rankName}:{}),...(rankTiers.length?{rankTiers}:{}),...(()=>{const _notes=resolveLinkedCharNotes(x);return Object.keys(_notes).length?{linkedCharNotes:_notes}:{};})()});}
else if(k==="characters"){const sg=normalizeStatGraph(x.statGraph);const commonSkills=[...new Set((Array.isArray(x.commonSkills)?x.commonSkills:[]).map(r=>resolveSkillRef(r,"캐릭터 '"+n+"' 공통 스킬")).filter(Boolean))];const individualSkills=normalizeIndividualSkills(x.individualSkills);const branchProfiles=normalizeBranchProfiles(x.branchProfiles,n);const jobIds=[...new Set((Array.isArray(x.jobKeys)?x.jobKeys:[]).map(r=>resolveTypedSettingRef(r,"직업","캐릭터 '"+n+"' 직업")).filter(Boolean))];const specialIds=[...new Set((Array.isArray(x.specialKeys)?x.specialKeys:[]).map(r=>resolveTypedSettingRef(r,"특수","캐릭터 '"+n+"' 특수")).filter(Boolean))];const specialGradeMap=(()=>{const raw=x.specialGradeMap;if(!raw||typeof raw!=="object"||Array.isArray(raw))return {};const out={};for(const key of Object.keys(raw)){const val=typeof raw[key]==="string"?raw[key].trim().slice(0,200):"";if(!val)continue;const id=resolveTypedSettingRef(key,"특수","캐릭터 '"+n+"' 특수 등급");if(id)out[id]=val;}return out;})();const linkedRanks=normLinkedRanksImport(x.linkedRanks,"캐릭터 '"+n+"'");put(k,{...common,...classification,name:n,alias:str(x.alias),age:str(x.age),role:str(x.role),raceId:ref(x.raceKey,"settings"),regionId:ref(x.regionKey,"settings"),classificationId:resolveClassificationSettingId(x),portraitId:"",musicTracks:[],relationIds:[],relationNotes:{},relationRanks:{},...(sg?{statGraph:sg}:{}),...(commonSkills.length?{commonSkills}:{}),...(individualSkills.length?{individualSkills}:{}),...(branchProfiles.length?{branchProfiles}:{}),...(jobIds.length?{jobIds}:{}),...(specialIds.length?{specialIds}:{}),...(Object.keys(specialGradeMap).length?{specialGradeMap}:{}),...(linkedRanks.length?{linkedRanks}:{})});}
else if(k==="relations"||k==="organization"){const ranks=arr(x.ranks);const rawRankChars=k==="organization"&&Array.isArray(x.rankCharacterKeys)?x.rankCharacterKeys:[];const rankCharacterIds=ranks.map((_,i)=>{const list=Array.isArray(rawRankChars[i])?rawRankChars[i]:[];return [...new Set(list.map(rk=>clean(rk)?resolveCharRef(rk,"조직도 '"+n+"' 계급 캐릭터"):"").filter(Boolean))];});const relCharts=k==="organization"&&Object.prototype.hasOwnProperty.call(x,"relationCharts")?normalizeRelationCharts(x.relationCharts):null;put("relations",{...common,kind:k==="organization"?"소속":str(x.relationKind)||"관계",members:k==="organization"?"":arr(x.members).map(v=>{const mid=ref(v,"characters");const rr=keys.get(v);return rr?rr.n:((db.characters||[]).find(c=>c.id===mid)?.name||"");}).join(", "),ranks,rankNotes:arr(x.rankNotes),...(rankCharacterIds.some(a=>a.length)?{rankCharacterIds}:{}),...(relCharts?{relationCharts:relCharts}:{})});}
else if(k==="characterRelations")put(k,{...base,a:ref(x.a,"characters"),b:ref(x.b,"characters"),direction:x.direction==="out"?"out":"both",lineStyle:x.lineStyle==="dashed"?"dashed":"solid",label:n,note:body,visual:{},created:now,...(clean(x.key)?{key:clean(x.key)}:{})});
else if(k==="timeline"){const related=(Array.isArray(x.relatedCharacters)?x.relatedCharacters:[]).map(r=>{if(!r||typeof r!=="object")return null;const ck=r.characterKey||r.characterId||r.key||r.characterName||r.character;if(!clean(ck))return null;return {characterId:resolveCharRef(ck,"타임라인 '"+n+"' 관련 인물"),note:str(r.note)};}).filter(Boolean);put(k,{...common,...classification,dateLabel:str(x.dateLabel),order:Number.isFinite(x.order)?x.order:0,relatedCharacters:related});}
else if(k==="characterTimelines"){const rawChar=x.characterKey||x.characterId||x.characterName||x.character||"";const characterId=resolveCharRef(rawChar,"개별 타임라인 '"+n+"'");if(!characterId)throw Error("개별 타임라인 '"+n+"'의 캐릭터가 지정되지 않았습니다.");put(k,{...common,characterId,dateLabel:str(x.dateLabel),order:Number.isFinite(Number(x.order))?Number(x.order):0,relatedEventId:resolveTimelineRef(x),timelineImageId:"",subEvents:normalizeSubEvents(x.subEvents),created:now,updated:now});}
else if(k==="stories")put(k,{...common,...classification,imageIds:[],...(x.key?{key:clean(x.key)}:{})});
else if(k==="serials"){const siblings=[...(db.serials||[]),...(stage.serials||[])].filter(v=>v.project===project&&(v.folderId||"")===(classification.folderId||""));put(k,{...common,...classification,created:now,manualOrder:nextOrder(siblings,"manualOrder"),episode:str(x.episode),status:readStatus(r),favorite:false,...(x.key?{key:clean(x.key)}:{})});}
else if(k==="foreshadows"){const rawList=(v)=>Array.isArray(v)?v:[];const planted=[...new Set(rawList(x.plantedSerialKeys!=null?x.plantedSerialKeys:x.plantedSerialIds).map(ref=>resolveSerialRef(ref,"떡밥 '"+n+"' 뿌린 화")).filter(Boolean))];const resolved=[...new Set(rawList(x.resolvedSerialKeys!=null?x.resolvedSerialKeys:x.resolvedSerialIds).map(ref=>resolveSerialRef(ref,"떡밥 '"+n+"' 회수한 화")).filter(Boolean))];const related=[...new Set(rawList(x.relatedCharacterKeys!=null?x.relatedCharacterKeys:x.relatedCharacterIds).map(ref=>resolveCharRef(ref,"떡밥 '"+n+"' 관련 캐릭터")).filter(Boolean))];const statusSet=["open","progress","resolved","dropped"],impSet=["high","normal","low"];const status=statusSet.includes(x.status)?x.status:"open";const importance=impSet.includes(x.importance)?x.importance:"normal";const contentRaw=x.content!=null?x.content:body;const contentText=str(contentRaw);const tagsRaw=Array.isArray(x.tags)?arr(x.tags).join(", "):str(x.tags);const folderName=clean(x.folder);const fsBodyHtml=sanitizeImportedHtml(typeof x.bodyHtml==="string"&&x.bodyHtml?x.bodyHtml:impTextToHtml(contentText));const siblings=[...(db.foreshadows||[]),...(stage.foreshadows||[])].filter(v=>v.project===project&&(v.folder||"")===folderName);put(k,{...base,title:n,content:contentText,bodyHtml:fsBodyHtml,status,importance,folder:folderName,plantedSerialIds:planted,resolvedSerialIds:resolved,relatedCharacterIds:related,tags:tagsRaw,created:now,manualOrder:nextOrder(siblings,"manualOrder"),...(clean(x.key)?{key:clean(x.key)}:{})});}
else if(k==="sentenceVault"){const catSet=["dialogue","description","monologue","deleted"];const category=catSet.includes(x.category)?x.category:"description";const text=str(x.text!=null?x.text:body);if(!clean(text))throw Error("문장 보관함 '"+clean(x.label||"")+"'의 문장이 비어 있습니다.");const srcRef=clean(x.sourceStoryKey||x.sourceStoryId||x.sourceStory||"");const sourceStoryId=srcRef?resolveStoryRef(srcRef,"문장 보관함 '"+n.slice(0,20)+"' 원본 장문"):"";const rawChars=Array.isArray(x.characterKeys)?x.characterKeys:(Array.isArray(x.characterIds)?x.characterIds:[]);const charIds=[...new Set(rawChars.map(r=>resolveCharRef(r,"문장 보관함 '"+n.slice(0,20)+"' 관련 캐릭터")).filter(Boolean))];const tagsRaw=Array.isArray(x.tags)?arr(x.tags).join(", "):str(x.tags);const wantId=clean(x.id||"");const idTaken=!!wantId&&((db.sentenceVault||[]).some(z=>z.id===wantId)||(stage.sentenceVault||[]).some(z=>z.id===wantId));const sib=[...(db.sentenceVault||[]),...(stage.sentenceVault||[])].filter(v=>v.project===project);put(k,{id:wantId&&!idTaken?wantId:uid(),project,projectId:project,category,text,label:clean(x.label).slice(0,80),sourceStoryId,sourceExcerpt:str(x.sourceExcerpt),characterIds:charIds,memo:str(x.memo),tags:tagsRaw,createdAt:now+ (stage.sentenceVault||[]).length,updatedAt:now+ (stage.sentenceVault||[]).length,manualOrder:nextOrder(sib,"manualOrder"),...(clean(x.key)?{key:clean(x.key)}:{})});}
else if(k==="proofreader"){/* v4.0.0 (Section 8): 구버전 프로젝트 ZIP 호환 전용 — 새 ZIP에는 proofreader 항목이 없다.
  과거 ZIP에 proofreader 항목이 있으면 여기서 이 프로젝트 규칙·무시 목록을 "추가"만 한다(겹침 제외).
  기존 db.proofreaderRules·db.proofreaderIgnore(전체 공통 포함)는 절대 지우거나 덮어쓰지 않으며,
  proofreader 항목이 없는 PC 왕복 ZIP을 가져올 때는 이 블록이 실행되지 않아 기존 규칙·무시 목록이 그대로 남는다. */
  const rulesIn=Array.isArray(x.rules)?x.rules:[];const ignIn=Array.isArray(x.ignore)?x.ignore:[];const seenR=new Set((db.proofreaderRules||[]).filter(r=>r&&r.scope==="project"&&r.project===project).map(r=>clean(r.wrong)+"→"+clean(r.right)));for(const rr of rulesIn){if(!rr||typeof rr!=="object")continue;const w=clean(rr.wrong).slice(0,30),t=clean(rr.right).slice(0,30);if(!w||!t||w===t)continue;const sig=w+"→"+t;if(seenR.has(sig))continue;seenR.add(sig);add("proofreaderRules",{id:uid(),wrong:w,right:t,note:str(rr.note).trim().slice(0,60),scope:"project",project:project,created:now,updated:now});}const seenI=new Set((db.proofreaderIgnore||[]).filter(r=>r&&r.project===project).map(r=>clean(r.word)+"|"+clean(r.ruleKey)));for(const ig of ignIn){if(!ig||typeof ig!=="object")continue;const w=clean(ig.word).slice(0,60);if(!w)continue;const rk=clean(ig.ruleKey).slice(0,120);const sig=w+"|"+rk;if(seenI.has(sig))continue;seenI.add(sig);add("proofreaderIgnore",{id:uid(),word:w,ruleKey:rk,cat:rk.indexOf("builtin:")===0?"spelling":rk.indexOf("custom:")===0?"custom":rk.indexOf("name:")===0?"name":rk.indexOf("format:")===0?"format":"spelling",project:project,created:now});}}
else if(k==="sseol"){const posts=arr(x.posts);if(!posts.length&&body)posts.push(body);if(!posts.length)throw Error("썰 내용이 없습니다.");if(r.owTarget){updates.push({t:r.owTarget,k:"socialThreads",obj:{...base,name:n},x,posts});}else{add("socialThreads",{...base,name:n,created:now,...(clean(x.key)?{key:clean(x.key)}:{})});posts.forEach((v,i)=>add("socialPosts",{id:uid(),project,threadId:id,text:v,quote:null,threadLinkId:"",liked:false,created:now+i,updated:now+i,images:[]}));}}
}
/* v3.1.6: 덮어쓰기 — 기존 항목을 제자리에서 갱신하되 PC 포맷에 없는 앱 전용 필드(ID·이미지·첨부·생성일·즐겨찾기·순서 등)는 보존 */
const owKeep=new Set(["id","project","projectId","created","createdAt","favorite","manualOrder","imageId","coverImageId","images","imageIds","audioId","musicId","portraitId","musicTracks","relationIds","relationNotes","relationRanks","timelineImageId","visual","scope"]);
const owClearable=["linkedRegionIds","linkedCultureIds","linkedLawIds","era","lawArticles","specialGrades","baseStats","rankName","rankTiers","linkedCharNotes","statGraph","commonSkills","individualSkills","branchProfiles","jobIds","specialIds","specialGradeMap","linkedRanks","rankCharacterIds"];
const owMergeSubEvents=(oldSubs,newSubs)=>{const x=owMergeSubEvents.__cur||{};const pf=impPreserveFields(x)||{};const ids=Array.isArray(pf.subEventIds)?pf.subEventIds:[];const metas=(pf.subEventMeta&&typeof pf.subEventMeta==="object")?pf.subEventMeta:{};
 const build=(s,i,o)=>{const wantId=clean(ids[i]);const id=o?o.id:(wantId||uid());const m=(metas[id]&&typeof metas[id]==="object"&&!Array.isArray(metas[id]))?metas[id]:{};if(o)return {...o,...m,id:o.id,title:s.title,body:s.body,displayOrder:o.displayOrder!=null?o.displayOrder:i,created:o.created!=null?o.created:m.created,updated:now};return {id,title:s.title,body:s.body,linkedIds:Array.isArray(m.linkedIds)?m.linkedIds:[],comments:Array.isArray(m.comments)?m.comments:[],displayOrder:i,created:m.created||now+i,updated:now+i};};
 if(!Array.isArray(oldSubs)||!oldSubs.length)return newSubs.map((s,i)=>build(s,i,null));
 const byId=new Map(oldSubs.filter(s=>s&&s.id).map(s=>[s.id,s]));
 const byTitle=new Map();for(const s of oldSubs){const k=clean(s.title);if(k)byTitle.set(k,byTitle.has(k)?null:s);}
 const used=new Set();
 return newSubs.map((s,i)=>{const wantId=clean(ids[i]);let o=null;if(wantId&&byId.has(wantId)&&!used.has(wantId))o=byId.get(wantId);if(!o&&!wantId){const cand=byTitle.get(clean(s.title));if(cand&&!used.has(cand.id))o=cand;}const built=build(s,i,o);used.add(built.id);return built;});
};
const applyOverwrite=(u)=>{
 const t=u.t,obj=u.obj,x=u.x||{};
 const pfList=hasFieldPresence?(IMP_PRESENT_FIELDS[clean(x.kind)]||IMP_PRESENT_FIELDS[u.k]||null):null;
 const pfFields=pfList?new Set(pfList):null;
 if(u.k==="socialThreads"&&Array.isArray(u.posts)){
  if(obj.name)t.name=obj.name;if(clean(x.key))t.key=clean(x.key);t.updated=now;
  const existing=(db.socialPosts||[]).filter(p=>p.threadId===t.id).sort((a,b)=>(a.created||0)-(b.created||0));
  /* v3.2.0: 게시글을 배열 순서가 아닌 고유 id 로 매칭. id 가 없으면 수정되지 않은 같은 글로만 매칭 */
  const preserve=impPreserveFields(x)||{};const postMetas=Array.isArray(preserve.postMetas)?preserve.postMetas:[];
  const byId=new Map(existing.map(p=>[clean(p.id),p]));const used=new Set();
  u.posts.forEach((text,i)=>{const meta=postMetas[i]&&typeof postMetas[i]==="object"?postMetas[i]:null;const wantId=clean(meta&&meta.id);let p=null;
   if(wantId&&byId.has(wantId)&&!used.has(wantId))p=byId.get(wantId);
   if(!p&&!postMetas.length&&existing[i])p=existing[i];
   if(!p){const same=existing.find(q=>!used.has(clean(q.id))&&clean(q.text)===clean(text));if(same&&(wantId||postMetas.length===0))p=same;}
   if(p){used.add(clean(p.id));p.text=text;p.updated=now;}
   else{const np={id:uid(),project,threadId:t.id,text,quote:(meta&&meta.quote)||null,threadLinkId:clean(meta&&meta.threadLinkId)||"",liked:!!(meta&&meta.liked),created:(meta&&Number(meta.created))||now+i,updated:now+i,images:(meta&&Array.isArray(meta.images))?meta.images:[]};add("socialPosts",np);used.add(np.id);}
  });
  const removable=existing.filter(p=>!used.has(clean(p.id))).filter(p=>!(Array.isArray(p.images)&&p.images.length));
  if(removable.length){const rm=new Set(removable.map(p=>p.id));db.socialPosts=(db.socialPosts||[]).filter(p=>!rm.has(p.id));}
  return;
 }
 /* v3.2.0: 필드 미포함 구분 — 새 형식(presentFields)은 PC가 지원하는 필드만 비우고, 구버전 ZIP 은 기존 규칙 유지 */
 for(const f of owClearable){if(pfFields&&!pfFields.has(f))continue;if(!Object.hasOwn(obj,f)&&Object.hasOwn(t,f))delete t[f];}
 if(pfFields){for(const f of pfFields){if(!IMP_CLEAR_ON_EMPTY.has(f))continue;if(Object.hasOwn(obj,f))continue;if(Object.hasOwn(t,f)&&!(Array.isArray(t[f])&&t[f].length===0&&false))delete t[f];}}
 const isBodyKind=!!IMP_BODY_KINDS[u.k];
 const oldBody=str(u.k==="foreshadows"?t.content:t.body),newBody=str(u.k==="foreshadows"?obj.content:obj.body);
 const bodyChanged=isBodyKind&&oldBody!==newBody;
 owMergeSubEvents.__cur=x;
 for(const f of Object.keys(obj)){
  if(owKeep.has(f))continue;
  /* v3.1.7: PC 파일에 연결 문서(linkedIds)가 실려 오지 않았을 때는 기존 연결을 지우지 않는다.
     v3.2.0: 새 형식에서는 그 항목 종류가 linkedIds 를 지원할 때만 반영(미지원 종류는 _appPreserve 로 유지) */
  if(f==="linkedIds"){
   const kindHasLinked=pfList?pfList.includes("linkedIds"):Object.prototype.hasOwnProperty.call(x,"linkedIds");
   if(!kindHasLinked)continue;
  }
  if(f==="order"){if(x.order==null||x.order==="")continue;t.order=obj.order;continue;}
  if(f==="subEvents"&&Array.isArray(obj.subEvents)){t.subEvents=owMergeSubEvents(t.subEvents,obj.subEvents);continue;}
  /* v3.2.0: 본문 글자가 바뀌지 않았다면 기존 HTML 서식(bodyHtml)을 그대로 보존한다(텍스트→HTML 재생성으로 서식이 날아가지 않게) */
  if(f==="bodyHtml"&&isBodyKind&&!bodyChanged)continue;
  t[f]=obj[f];
 }
 if(bodyChanged){
  t.bodyHtml=(f=>f)(sanitizeImportedHtml(obj.bodyHtml||impTextToHtml(newBody)));
  impRelocateMeta(t,oldBody,newBody,importStat);
 }
};
/* v4.7.1: 직접 입력해 칩으로 저장해 둔 스킬 속성 목록(스킬 속성 · PC 왕복 payload.skillAttrCustom + 항목의 skillAttr)을 가져온다 */
const customAttrCandidates=[];const pushCustomAttr=(v)=>{const a=clean(v).slice(0,30);if(a)customAttrCandidates.push(a);};
if(Array.isArray(data.skillAttrCustom))data.skillAttrCustom.forEach(pushCustomAttr);
for(const it of data.items){if(!it||typeof it!=="object")continue;const k=clean(it.kind);if(k==="settings"&&clean(it.type)==="스킬")pushCustomAttr(it.skillAttr);else if(k==="characters"){for(const grp of [it.individualSkills,it.branchProfiles]){if(!Array.isArray(grp))continue;for(const sub of grp){if(!sub||typeof sub!=="object")continue;const list=Array.isArray(sub.individualSkills)?sub.individualSkills:[sub];for(const sk of list){if(sk&&typeof sk==="object")pushCustomAttr(sk.skillAttr);}}}}}
const snapshot=JSON.stringify(db),stored=localStorage.getItem(KEY),backup=localStorage.getItem(AUTO_KEY);
/* v3.2.0: persist() 뒤 실제 내부 저장(로컬+IndexedDB) 성공까지 확인한다 */
const verifySaved=async()=>{let ok=true;try{persist();}catch(e){ok=false;}if(window.csDbStorage&&typeof window.csDbStorage.ensurePersisted==="function"){try{const r=await window.csDbStorage.ensurePersisted();if(r===false)ok=false;}catch(_){ok=false;}}return ok;};
try{
 /* v4.7.1: 직접 입력 스킬 속성을 db.skillAttrCustom 칩 목록에 합친다(중복·기본 속성 제외) */
 if(customAttrCandidates.length){if(!Array.isArray(db.skillAttrCustom))db.skillAttrCustom=[];const presetAttrSet=["불","물","빛","어둠","바람","대지","번개","얼음","정신","무속성"];
  for(const a of customAttrCandidates){const l=a.toLowerCase();if(presetAttrSet.some(p=>p.toLowerCase()===l))continue;if(db.skillAttrCustom.some(x=>clean(x).toLowerCase()===l))continue;db.skillAttrCustom.push(a);}
 }
 for(const u of updates)applyOverwrite(u);
 for(const k of Object.keys(stage)){if(k==="timelineCategories"){p.timelineCategories=[...(p.timelineCategories||[]),...stage[k]];p.updated=now;}else db[k]=[...(db[k]||[]),...stage[k]];}
 const saved=await verifySaved();
 if(!saved)throw Error("내부 저장소에 저장하지 못했습니다. 저장 공간을 확인한 뒤 다시 시도해 주세요.");
 /* v3.3.0: 저장 확인 뒤에 목록을 다시 그려 — 모달이 닫히는 동안 배경이 한 번 깜박이지 않게 한다 */
 renderAll();
}catch(e){
 db=JSON.parse(snapshot);
 try{renderAll();}catch(_){}
 try{if(stored===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,stored);if(backup===null)localStorage.removeItem(AUTO_KEY);else localStorage.setItem(AUTO_KEY,backup);}catch(_){}
 /* v3.2.0: 롤백 뒤 실제 저장까지 확인 — 롤백 저장 실패를 복구 성공으로 안내하지 않는다 */
 let rollbackSaved=false;
 try{rollbackSaved=await verifySaved();}catch(_){rollbackSaved=false;}
 const err=Error(String(e&&e.message||e)+"\n\n"+(rollbackSaved?"기존 데이터를 이전 상태로 되돌렸습니다.":"기존 데이터를 되돌렸지만 되돌린 데이터도 저장하지 못했습니다. 앱을 닫지 말고 저장 공간을 확인해 주세요."));
 throw err;
}
const doneExtra=[];
if(importStat.unplaced>0)doneExtra.push("본문에서 위치를 찾지 못한 주석·내부 링크 "+importStat.unplaced+"개는 삭제하지 않고 '위치 확인 필요'로 보관했습니다. 문서에서 확인해 주세요.");
if(importStat.bookmarks>0)doneExtra.push("본문이 바뀌어 북마크 "+importStat.bookmarks+"개의 위치를 다시 맞췄습니다. 확인해 주세요.");
const conflictTotal=rows.filter(r=>r.valid&&r.ow&&r.ow.status==="conflict").length;
if(overwrite&&conflictTotal>0)doneExtra.push("동시 수정 충돌 "+conflictTotal+"개는 선택에 따라 처리했습니다(PC 반영 "+chosen.filter(r=>r.ow&&r.ow.status==="conflict").length+" · 앱 유지 "+(conflictTotal-chosen.filter(r=>r.ow&&r.ow.status==="conflict").length)+").");
closeModal();alert(overwrite?chosen.length+"개 항목을 가져왔습니다. (업데이트 "+updates.length+" · 신규 "+(chosen.length-updates.length)+")":chosen.length+"개 항목을 가져왔습니다.");
if(doneExtra.length)setTimeout(()=>alert("확인이 필요한 항목이 있습니다.\n\n"+doneExtra.join("\n")),80);
}catch(e){alert("가져오기 실패: "+e.message);}
};
}catch(e){alert("파일 읽기 실패: "+e.message);}
};file.click();
};
function bulkStatusTargets(){
 if(!currentProjectId||!["advanced","general","short","fanwork"].includes(currentProjectType()))return [];
 return [...bulkSelection.items.values()].filter(t=>statusFamily(t.kind)&&getDoc(t.kind,t.id)?.project===currentProjectId);
}
function openBulkStatus(){
 const pid=currentProjectId,targets=bulkStatusTargets();if(!targets.length)return;
 const families=["draft","idea","serial"].filter(f=>targets.some(t=>statusFamily(t.kind)===f));
 openModal('<div class="stack"><h2>상태 일괄 변경</h2><div class="meta">'+targets.length+'개 항목 · 내용과 분류는 유지됩니다.</div>'+families.map(f=>'<div class="stack"><div class="meta">'+statusLabels[f]+' · '+targets.filter(t=>statusFamily(t.kind)===f).length+'개</div><select id="studioBulkStatus_'+f+'"><option value="">변경하지 않음</option>'+statusOptions(f)+'</select></div>').join("")+'<div class="right"><button type="button" onclick="closeModal()">취소</button><button type="button" class="primary" id="studioBulkStatusSave">변경</button></div></div>');
 document.getElementById("studioBulkStatusSave").onclick=()=>{
  if(currentProjectId!==pid)return alert("프로젝트가 변경되었습니다.");
  const values={};for(const f of families){const val=document.getElementById("studioBulkStatus_"+f)?.value;if(statusSets[f].includes(val))values[f]=val;}
  const edits=targets.map(t=>({x:getDoc(t.kind,t.id),value:values[statusFamily(t.kind)]})).filter(t=>t.x?.project===pid&&t.value&&t.x.status!==t.value);
  if(!edits.length){closeModal();return;}
  const before=edits.map(t=>({x:t.x,status:t.x.status,had:Object.hasOwn(t.x,"status")}));
  try{for(const t of edits)t.x.status=t.value;persist();}
  catch(e){for(const t of before){if(t.had)t.x.status=t.status;else delete t.x.status;}alert("상태 변경 실패: "+e.message);return;}
  closeModal();cancelBulkSelection();renderAll();alert(edits.length+"개 항목의 상태를 변경했습니다.");
 };
}
const previousBulkUI=updateBulkUI;
updateBulkUI=function(){
 const result=previousBulkUI.apply(this,arguments),bar=document.getElementById("bulkSelectBar");if(!bar)return result;
 let btn=bar.querySelector("#studioBulkStatusBtn");
 if(!btn){btn=document.createElement("button");btn.type="button";btn.id="studioBulkStatusBtn";btn.textContent="상태 변경";btn.onclick=openBulkStatus;btn.style.gridColumn="1 / -1";bar.querySelector(".right")?.appendChild(btn);}
 btn.hidden=!bulkSelection.active||!bulkStatusTargets().length;
 btn.style.setProperty("display",btn.hidden?"none":"","important");
 return result;
};
})();
