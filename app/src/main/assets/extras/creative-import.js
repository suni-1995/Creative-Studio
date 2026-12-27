(function importer(){
const labels={settings:"설정",characters:"캐릭터",relations:"관계",organization:"조직",timeline:"타임라인",characterTimelines:"개별 타임라인",stories:"장문",serials:"연재본",foreshadows:"떡밥 노트",sentenceVault:"문장 보관함",sseol:"썰",characterRelations:"캐릭터 관계"};
const str=v=>typeof v==="string"?v:"";
const esc=v=>str(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const style=document.createElement("style");style.textContent=`#modalCard #creativeImportRows label{display:flex!important;align-items:center!important;gap:10px!important;margin:0!important;color:inherit!important;font-size:inherit!important} #modalCard #creativeImportRows input[type=checkbox]{appearance:auto!important;-webkit-appearance:checkbox!important;width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;max-width:18px!important;max-height:18px!important;flex:0 0 18px!important;margin:0!important;padding:0!important;box-shadow:none!important;accent-color:var(--accent,#7b61a8)!important} #modalCard #creativeImportRows details{margin:5px 0 0 28px;font-size:.9em} #modalCard #creativeImportApply{width:100%;margin-top:12px} #modalCard .creativeImportClassification{display:grid;gap:6px;margin:8px 0 4px 28px;padding:9px;border:1px solid var(--line);border-radius:10px;background:var(--card)} #modalCard .creativeImportClassification input,#modalCard .creativeImportClassification select{min-width:0;width:100%;box-sizing:border-box} #modalCard .creativeImportModes{display:grid;gap:6px;margin:8px 0 4px} #modalCard .creativeImportModes label{display:flex!important;align-items:center!important;gap:9px!important;margin:0!important;padding:9px 10px;border:1px solid var(--line,#8885);border-radius:10px;background:var(--card,transparent);color:inherit!important;font-size:inherit!important;cursor:pointer} #modalCard .creativeImportModes label.selected{border-color:var(--accent,#7b61a8);background:color-mix(in srgb,var(--accent,#7b61a8) 10%,var(--card,transparent))} #modalCard .creativeImportModes input[type=radio]{appearance:auto!important;-webkit-appearance:radio!important;width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;max-width:18px!important;max-height:18px!important;flex:0 0 18px!important;margin:0!important;padding:0!important;box-shadow:none!important;accent-color:var(--accent,#7b61a8)!important} #modalCard [data-import-badge]:empty{display:none}`;document.head.appendChild(style);
const arr=v=>Array.isArray(v)?v.filter(x=>typeof x==="string"):[];
const defs={settings:{field:"group",label:"그룹",store:"settingGroups"},characters:{field:"group",label:"그룹",store:"characterGroups"},stories:{field:"folder",label:"폴더",store:"storyFolders"},serials:{field:"folder",label:"파일",store:"serialFolders"},timeline:{field:"category",label:"사건 분류",store:"timelineCategories"}};
const statusSets={draft:["초안","완성"],idea:["아이디어","검토중","확정","보류","폐기"],serial:["초안","퇴고중","완성","보류"]};
const statusLabels={draft:"설정 / 장문 / 타임라인",idea:"캐릭터 / 관계도",serial:"연재본"};
const statusFamily=k=>["settings","timeline","characterTimelines","stories"].includes(k)?"draft":["characters","relations","organization"].includes(k)?"idea":k==="serials"?"serial":"";
const initialStatus=(k,v)=>{const f=statusFamily(k),a=statusSets[f]||[],value=str(v).trim();if(a.includes(value))return value;if(f==="draft")return ["확정","완료"].includes(value)?"완성":"초안";if(f==="idea")return value==="완성"?"확정":"아이디어";return value||"초안";};
const statusOptions=(f,v="")=>{const a=statusSets[f];return [...a,...(v&&!a.includes(v)?[v]:[])].map(x=>'<option value="'+esc(x)+'" '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join("");};
const statusHtml=r=>r.valid&&statusFamily(r.k)?'<div class="creativeImportClassification"><div class="meta">상태 지정</div><select data-import-status="'+r.i+'" aria-label="상태 지정">'+statusOptions(statusFamily(r.k),initialStatus(r.k,r.x.status))+'</select></div>':"";
const readStatus=r=>initialStatus(r.k,document.querySelector('[data-import-status="'+r.i+'"]')?.value||r.x.status);
const bulkStatusHtml=rows=>["draft","idea","serial"].filter(f=>rows.some(r=>r.valid&&statusFamily(r.k)===f)).map(f=>'<div class="creativeImportClassification" style="margin-left:0"><div class="meta">'+statusLabels[f]+' · 선택 항목 상태 변경</div><select data-import-bulk-status="'+f+'">'+statusOptions(f)+'</select><button type="button" data-import-bulk-apply="'+f+'">일괄 적용</button></div>').join("");
const settingTypes=["세계관","지역","종족","분류","문화","법칙","조직","아이템","스킬","직업","특수","기타"];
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
 return '<div class="creativeImportClassification"><div class="meta">'+def.label+' 지정</div><select aria-label="기존 '+def.label+' 선택" data-import-class-select="'+r.i+'"><option value="">직접 입력 / 미분류</option>'+choices.map(g=>'<option value="'+esc(g.name)+'">'+esc(g.name)+'</option>').join("")+'</select><input data-import-class-name="'+r.i+'" aria-label="'+def.label+' 이름" placeholder="비우면 미분류" value="'+esc(clean(r.x[def.field]))+'"><div class="meta" data-import-class-result="'+r.i+'"></div></div>';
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
 if(keyHits.length)r.ow=pick(keyHits,"key");
 else if(idKeyHits.length)r.ow=pick(idKeyHits,"key");
 else{const nameHits=cands.filter(y=>owNameOf(r.k,y)===clean(r.n));r.ow=nameHits.length?pick(nameHits,"name"):{status:"new",via:"",target:null};}
}
const creativeImportModeHtml='<div class="creativeImportModes" role="radiogroup" aria-label="가져오기 방식"><label class="creativeImportModeOpt selected"><input type="radio" name="creativeImportMode" value="add" data-import-mode="add" checked><span>새 항목으로 추가</span></label><label class="creativeImportModeOpt"><input type="radio" name="creativeImportMode" value="overwrite" data-import-mode="overwrite"><span>기존 항목 덮어쓰기 (PC 수정본 반영)</span></label></div>';
openModal('<h3>창작 데이터 가져오기</h3><p>'+esc(p.name||p.title)+' · <span id="creativeImportHint">기존 데이터는 변경하지 않습니다.</span></p>'+creativeImportModeHtml+bulkStatusHtml(rows)+'<div id="creativeImportRows" style="max-height:55vh;overflow:auto">'+rows.map(r=>'<div style="padding:8px 0;border-bottom:1px solid var(--line,#8885)"><label><input type="checkbox" data-import-index="'+r.i+'" '+(!r.valid?'disabled':r.dup?'':'checked')+'> '+esc(labels[r.k]||"지원하지 않는 항목")+' · '+esc(r.n)+'<span data-import-badge="'+r.i+'">'+(r.dup?' (중복 의심)':!r.valid?' (가져오기 불가)':'')+'</span></label>'+classificationHtml(r,project,p)+statusHtml(r)+'<details><summary>내용 보기</summary><div style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(r.body||JSON.stringify(r.x,null,2))+'</div></details></div>').join("")+'</div><button id="creativeImportApply">선택 항목 가져오기</button>');
const preview=()=>updateClassificationPreview(rows,project,p);
for(const b of document.querySelectorAll("[data-import-bulk-apply]"))b.onclick=()=>{const f=b.dataset.importBulkApply,v=document.querySelector('[data-import-bulk-status="'+f+'"]')?.value;for(const r of rows){if(!r.valid||statusFamily(r.k)!==f||!document.querySelector('[data-import-index="'+r.i+'"]')?.checked)continue;const sel=document.querySelector('[data-import-status="'+r.i+'"]');if(sel){sel.value=v;syncAppSelect(sel);}}};
for(const r of rows){const choice=document.querySelector('[data-import-class-select="'+r.i+'"]'),name=document.querySelector('[data-import-class-name="'+r.i+'"]');if(choice&&name){choice.addEventListener("change",()=>{name.value=choice.value;preview();});name.addEventListener("input",()=>{preview();});}document.querySelector('[data-import-index="'+r.i+'"]')?.addEventListener("change",preview);}
preview();
const modeOf=()=>document.querySelector('[data-import-mode]:checked')?.value==="overwrite"?"overwrite":"add";
const syncMode=()=>{
 const ow=modeOf()==="overwrite";
 for(const r of rows){
  const cb=document.querySelector('[data-import-index="'+r.i+'"]'),badge=document.querySelector('[data-import-badge="'+r.i+'"]');
  if(!r.valid){if(cb)cb.checked=false;if(badge)badge.textContent=" (가져오기 불가)";continue;}
  if(ow){const st=(r.ow&&r.ow.status)||"new";if(badge)badge.textContent=st==="update"?" (업데이트)":st==="ambiguous"?" (동명 다수 · 확인 필요)":" (신규)";if(cb)cb.checked=st==="update"||st==="new";}
  else{if(badge)badge.textContent=r.dup?" (중복 의심)":"";if(cb)cb.checked=!r.dup;}
 }
 const hint=document.getElementById("creativeImportHint");
 if(hint)hint.textContent=ow?"같은 연결 ID 또는 같은 이름의 기존 항목을 수정합니다. 이미지·첨부파일은 유지됩니다.":"기존 데이터는 변경하지 않습니다.";
 for(const el of document.querySelectorAll(".creativeImportModeOpt"))el.classList.toggle("selected",!!el.querySelector("[data-import-mode]:checked"));
 preview();
};
for(const el of document.querySelectorAll("[data-import-mode]"))el.addEventListener("change",syncMode);
syncMode();
document.getElementById("creativeImportApply").onclick=()=>{
try{
if(currentProjectId!==project)throw Error("프로젝트가 변경되었습니다.");
const overwrite=modeOf()==="overwrite";
const chosen=rows.filter(r=>r.valid&&document.querySelector('[data-import-index="'+r.i+'"]')?.checked);
if(!chosen.length)return;
const keys=new Map(),stage={},now=Date.now(),updates=[];
for(const r of chosen){const ow=r.ow||{};if(overwrite&&ow.status==="ambiguous")throw Error("'"+r.n+"' 항목은 같은 이름의 기존 항목이 여러 개라 덮어쓸 대상을 정할 수 없습니다. 선택을 해제하거나 '새 항목으로 추가' 모드를 사용해 주세요.");const target=overwrite&&ow.status==="update"?ow.target:null;r.owTarget=target||null;r.id=target?target.id:uid();if(r.x.key){if(keys.has(r.x.key))throw Error("중복 참조 키");keys.set(r.x.key,r);}}
const ref=(key,kind)=>{if(!key)return "";const r=keys.get(key);if(r){if(r.k!==kind)throw Error("선택되지 않았거나 잘못된 참조: "+key);return r.id;}const ex=(db[kind]||[]).find(y=>y&&y.project===project&&(y.id===key||(y.key&&y.key===key)));if(ex)return ex.id;throw Error("선택되지 않았거나 잘못된 참조: "+key);};
const resolveCharRef=(raw,ctx)=>{const key=clean(raw);if(!key)return "";if(keys.has(key)){const r=keys.get(key);if(r.k!=="characters")throw Error(ctx+": 잘못된 캐릭터 참조 "+key);return r.id;}const ex=(db.characters||[]).find(c=>c.project===project&&(c.id===key||(c.key&&c.key===key)));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="characters"&&q.n===key);if(byChosen)return byChosen.id;const byName=(db.characters||[]).find(c=>c.project===project&&(c.name||"")===key);if(byName)return byName.id;throw Error(ctx+": 선택되지 않았거나 잘못된 캐릭터 참조: "+key);};
const resolveSerialRef=(raw,ctx)=>{const ref=clean(typeof raw==="string"?raw:(raw&&(raw.key||raw.id)||""));if(!ref)return "";if(keys.has(ref)){const r=keys.get(ref);if(r.k!=="serials")throw Error(ctx+": 잘못된 연재본 참조 "+ref);return r.id;}const ex=(db.serials||[]).find(s=>s.project===project&&(s.id===ref||(s.key&&s.key===ref)));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="serials"&&(q.n===ref||str(q.x.episode)===ref));if(byChosen)return byChosen.id;const byTitle=(db.serials||[]).find(s=>s.project===project&&((s.title||"")===ref||(s.episode||"")===ref));if(byTitle)return byTitle.id;throw Error(ctx+": 선택되지 않았거나 잘못된 연재본 참조: "+ref);};
const resolveStoryRef=(raw,ctx)=>{const ref=clean(typeof raw==="string"?raw:(raw&&(raw.key||raw.id)||""));if(!ref)return "";if(keys.has(ref)){const r=keys.get(ref);if(r.k!=="stories")throw Error(ctx+": 잘못된 장문 참조 "+ref);return r.id;}const ex=(db.stories||[]).find(s=>s.project===project&&(s.id===ref||(s.key&&s.key===ref)));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="stories"&&q.n===ref);if(byChosen)return byChosen.id;const byTitle=(db.stories||[]).find(s=>s.project===project&&(s.title||"")===ref);if(byTitle)return byTitle.id;throw Error(ctx+": 선택되지 않았거나 잘못된 장문 참조: "+ref);};
const resolveSkillRef=(raw,ctx)=>{const ref=clean(typeof raw==="string"?raw:(raw&&(raw.key||raw.id)||""));if(!ref)return "";if(keys.has(ref)){const r=keys.get(ref);if(r.k!=="settings")throw Error(ctx+": 잘못된 스킬 참조 "+ref);return r.id;}const ex=(db.settings||[]).find(s=>s.project===project&&s.type==="스킬"&&(s.key===ref||s.id===ref));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="settings"&&q.n===ref);if(byChosen)return byChosen.id;const byTitle=(db.settings||[]).find(s=>s.project===project&&s.type==="스킬"&&(s.title||"")===ref);if(byTitle)return byTitle.id;throw Error(ctx+": 선택되지 않았거나 잘못된 스킬 참조: "+ref);};
const resolveTypedSettingRef=(raw,type,ctx)=>{const ref=clean(typeof raw==="string"?raw:(raw&&(raw.key||raw.id)||""));if(!ref)return "";if(keys.has(ref)){const r=keys.get(ref);if(r.k!=="settings")throw Error(ctx+": 잘못된 설정 참조 "+ref);return r.id;}const ex=(db.settings||[]).find(s=>s.project===project&&s.type===type&&(s.key===ref||s.id===ref));if(ex)return ex.id;const byChosen=chosen.find(q=>q.k==="settings"&&q.n===ref);if(byChosen)return byChosen.id;const byTitle=(db.settings||[]).find(s=>s.project===project&&s.type===type&&(s.title||"")===ref);if(byTitle)return byTitle.id;throw Error(ctx+": 선택되지 않았거나 잘못된 "+type+" 참조: "+ref);};
const resolveTimelineRef=(x)=>{const rawKey=clean(x&&(x.relatedEventKey||x.relatedEventId));const rawTitle=clean(x&&(x.relatedEventTitle||x.relatedEventName||x.relatedEvent));if(rawKey){if(keys.has(rawKey)){const r=keys.get(rawKey);if(r.k==="timeline")return r.id;}const ex=(db.timeline||[]).find(t=>t.project===project&&(t.id===rawKey||t.key===rawKey));if(ex)return ex.id;}const titleCand=rawTitle||(rawKey&&!keys.has(rawKey)?rawKey:"");if(titleCand){const byChosen=chosen.find(q=>q.k==="timeline"&&q.n===titleCand);if(byChosen)return byChosen.id;const byTitle=(db.timeline||[]).find(t=>t.project===project&&(t.title||"")===titleCand);if(byTitle)return byTitle.id;}return "";};
const normalizeStatGraph=(raw)=>{if(!raw)return null;const a=Array.isArray(raw)?raw:(Array.isArray(raw.items)?raw.items:null);if(!a||!a.length)return null;const items=[];for(let i=0;i<6;i++){const it=a[i]&&typeof a[i]==="object"?a[i]:{};const name=clean(it.name).slice(0,24)||("능력치 "+(i+1));let n=Number(String(it.value==null?"":it.value).replace(/,/g,"").trim());if(!Number.isFinite(n)||n<0)n=0;n=Math.min(99999,Math.round(n));items.push({name,value:n});}return{items};};
const skillKindSet=["버프","스킬","기타"];
const normSkillMeta=(raw)=>{const kindRaw=clean(raw&&raw.skillKind);const kind=skillKindSet.includes(kindRaw)?kindRaw:(kindRaw?"기타":"스킬");let custom=clean(raw&&raw.skillKindCustom).slice(0,40);if(kindRaw&&!skillKindSet.includes(kindRaw)&&!custom)custom=kindRaw.slice(0,40);return{skillKind:kind,skillKindCustom:kind==="기타"?custom:"",skillLevel:clean(raw&&raw.skillLevel).slice(0,40),skillGrade:clean(raw&&raw.skillGrade).slice(0,40)};};
const normalizeIndividualSkills=(raw)=>{if(!Array.isArray(raw))return [];const out=[];for(const s of raw){if(!s||typeof s!=="object")continue;const name=clean(s.name).slice(0,80);if(!name)continue;const meta=normSkillMeta(s);const descRaw=s.description!=null?s.description:(s.desc!=null?s.desc:(s.body!=null?s.body:""));out.push({id:uid(),name,...meta,description:str(descRaw)});}return out;};
const normalizeBranchProfiles=(raw,charName)=>{if(!Array.isArray(raw))return [];const out=[];for(const b of raw){if(!b||typeof b!=="object")continue;const title=clean(b.title).slice(0,80)||("분기 "+(out.length+1));const period=clean(b.period).slice(0,80);const ctx="캐릭터 '"+charName+"' 분기 '"+title+"'";const sg=normalizeStatGraph(b.statGraph);const commonSkills=[...new Set((Array.isArray(b.commonSkills)?b.commonSkills:[]).map(r=>resolveSkillRef(r,ctx+" 공통 스킬")).filter(Boolean))];const individualSkills=normalizeIndividualSkills(b.individualSkills);const body=str(b.body);let id=clean(b.id)||uid();if(out.some(z=>z.id===id))id=uid();out.push({id,title,period,statGraph:sg||null,commonSkills,individualSkills,body,bodyHtml:esc(body).replace(/\n/g,"<br>")});}return out;};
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
for(const r of chosen){
const put=(k,v)=>{if(r.owTarget)updates.push({t:r.owTarget,k,obj:v,x:r.x});else add(k,v);};
const {x,k,n,body,id}=r,classification=resolveClassification(r,readClassification(r),project,p,stage,now).fields,base={id,project,updated:now},common={...base,title:n,tags:Array.isArray(x.tags)?arr(x.tags).join(", "):str(x.tags),body,bodyHtml:esc(body).replace(/\n/g,"<br>"),status:readStatus(r),...(clean(x.key)?{key:clean(x.key)}:{}),favorite:false,linkedIds:linkedIdsOfImport(x)};
if(k==="settings"){const st=settingType(x);const skill=st==="스킬"?{...normSkillMeta(x),...(x.key?{key:clean(x.key)}:{})}:{};const relArr=(arr,type,label)=>[...new Set((Array.isArray(arr)?arr:[]).map(r=>resolveTypedSettingRef(r,type,"설정 '"+n+"' "+label)).filter(Boolean))];const linkedRegionIds=relArr(x.linkedRegionKeys,"지역","연동 지역");const linkedCultureIds=relArr(x.linkedCultureKeys,"문화","연동 문화");const linkedLawIds=relArr(x.linkedLawKeys,"법칙","연동 법칙");const normLawArticles=(raw)=>Array.isArray(raw)?raw.filter(a=>a&&typeof a==="object").map(a=>({title:clean(a.title).slice(0,120),detail:str(a.detail)})).filter(a=>a.title||a.detail.trim()):[];const normSpecialGrades=(raw)=>Array.isArray(raw)?raw.filter(g=>g&&typeof g==="object").map(g=>({grade:clean(g.grade).slice(0,60),label:clean(g.label).slice(0,120),detail:str(g.detail)})).filter(g=>g.grade||g.label||g.detail.trim()):[];const era=st==="문화"?clean(x.era).slice(0,80):"";const lawArticles=st==="법칙"?normLawArticles(x.lawArticles):[];const specialGrades=st==="특수"?normSpecialGrades(x.specialGrades):[];const baseStats=st==="직업"?normalizeStatGraph(x.baseStats):null;put(k,{...common,type:st,...classification,...skill,...(linkedRegionIds.length?{linkedRegionIds}:{}),...(linkedCultureIds.length?{linkedCultureIds}:{}),...(linkedLawIds.length?{linkedLawIds}:{}),...(era?{era}:{}),...(lawArticles.length?{lawArticles}:{}),...(specialGrades.length?{specialGrades}:{}),...(baseStats?{baseStats}:{}),...(()=>{const _notes=resolveLinkedCharNotes(x);return Object.keys(_notes).length?{linkedCharNotes:_notes}:{};})()});}
else if(k==="characters"){const sg=normalizeStatGraph(x.statGraph);const commonSkills=[...new Set((Array.isArray(x.commonSkills)?x.commonSkills:[]).map(r=>resolveSkillRef(r,"캐릭터 '"+n+"' 공통 스킬")).filter(Boolean))];const individualSkills=normalizeIndividualSkills(x.individualSkills);const branchProfiles=normalizeBranchProfiles(x.branchProfiles,n);const jobIds=[...new Set((Array.isArray(x.jobKeys)?x.jobKeys:[]).map(r=>resolveTypedSettingRef(r,"직업","캐릭터 '"+n+"' 직업")).filter(Boolean))];const specialIds=[...new Set((Array.isArray(x.specialKeys)?x.specialKeys:[]).map(r=>resolveTypedSettingRef(r,"특수","캐릭터 '"+n+"' 특수")).filter(Boolean))];const specialGradeMap=(()=>{const raw=x.specialGradeMap;if(!raw||typeof raw!=="object"||Array.isArray(raw))return {};const out={};for(const key of Object.keys(raw)){const val=typeof raw[key]==="string"?raw[key].trim().slice(0,200):"";if(!val)continue;const id=resolveTypedSettingRef(key,"특수","캐릭터 '"+n+"' 특수 등급");if(id)out[id]=val;}return out;})();put(k,{...common,...classification,name:n,alias:str(x.alias),age:str(x.age),role:str(x.role),raceId:ref(x.raceKey,"settings"),regionId:ref(x.regionKey,"settings"),classificationId:resolveClassificationSettingId(x),portraitId:"",musicTracks:[],relationIds:[],relationNotes:{},relationRanks:{},...(sg?{statGraph:sg}:{}),...(commonSkills.length?{commonSkills}:{}),...(individualSkills.length?{individualSkills}:{}),...(branchProfiles.length?{branchProfiles}:{}),...(jobIds.length?{jobIds}:{}),...(specialIds.length?{specialIds}:{}),...(Object.keys(specialGradeMap).length?{specialGradeMap}:{})});}
else if(k==="relations"||k==="organization"){const ranks=arr(x.ranks);const rawRankChars=k==="organization"&&Array.isArray(x.rankCharacterKeys)?x.rankCharacterKeys:[];const rankCharacterIds=ranks.map((_,i)=>{const list=Array.isArray(rawRankChars[i])?rawRankChars[i]:[];return [...new Set(list.map(rk=>clean(rk)?resolveCharRef(rk,"조직도 '"+n+"' 계급 캐릭터"):"").filter(Boolean))];});const relCharts=k==="organization"&&Object.prototype.hasOwnProperty.call(x,"relationCharts")?normalizeRelationCharts(x.relationCharts):null;put("relations",{...common,kind:k==="organization"?"소속":str(x.relationKind)||"관계",members:k==="organization"?"":arr(x.members).map(v=>{const mid=ref(v,"characters");const rr=keys.get(v);return rr?rr.n:((db.characters||[]).find(c=>c.id===mid)?.name||"");}).join(", "),ranks,rankNotes:arr(x.rankNotes),...(rankCharacterIds.some(a=>a.length)?{rankCharacterIds}:{}),...(relCharts?{relationCharts:relCharts}:{})});}
else if(k==="characterRelations")put(k,{...base,a:ref(x.a,"characters"),b:ref(x.b,"characters"),direction:x.direction==="out"?"out":"both",lineStyle:x.lineStyle==="dashed"?"dashed":"solid",label:n,note:body,visual:{},created:now,...(clean(x.key)?{key:clean(x.key)}:{})});
else if(k==="timeline"){const related=(Array.isArray(x.relatedCharacters)?x.relatedCharacters:[]).map(r=>{if(!r||typeof r!=="object")return null;const ck=r.characterKey||r.characterId||r.key||r.characterName||r.character;if(!clean(ck))return null;return {characterId:resolveCharRef(ck,"타임라인 '"+n+"' 관련 인물"),note:str(r.note)};}).filter(Boolean);put(k,{...common,...classification,dateLabel:str(x.dateLabel),order:Number.isFinite(x.order)?x.order:0,relatedCharacters:related});}
else if(k==="characterTimelines"){const rawChar=x.characterKey||x.characterId||x.characterName||x.character||"";const characterId=resolveCharRef(rawChar,"개별 타임라인 '"+n+"'");if(!characterId)throw Error("개별 타임라인 '"+n+"'의 캐릭터가 지정되지 않았습니다.");put(k,{...common,characterId,dateLabel:str(x.dateLabel),order:Number.isFinite(Number(x.order))?Number(x.order):0,relatedEventId:resolveTimelineRef(x),timelineImageId:"",subEvents:normalizeSubEvents(x.subEvents),created:now,updated:now});}
else if(k==="stories")put(k,{...common,...classification,imageIds:[],...(x.key?{key:clean(x.key)}:{})});
else if(k==="serials"){const siblings=[...(db.serials||[]),...(stage.serials||[])].filter(v=>v.project===project&&(v.folderId||"")===(classification.folderId||""));put(k,{...common,...classification,created:now,manualOrder:nextOrder(siblings,"manualOrder"),episode:str(x.episode),status:readStatus(r),favorite:false,...(x.key?{key:clean(x.key)}:{})});}
else if(k==="foreshadows"){const rawList=(v)=>Array.isArray(v)?v:[];const planted=[...new Set(rawList(x.plantedSerialKeys!=null?x.plantedSerialKeys:x.plantedSerialIds).map(ref=>resolveSerialRef(ref,"떡밥 '"+n+"' 뿌린 화")).filter(Boolean))];const resolved=[...new Set(rawList(x.resolvedSerialKeys!=null?x.resolvedSerialKeys:x.resolvedSerialIds).map(ref=>resolveSerialRef(ref,"떡밥 '"+n+"' 회수한 화")).filter(Boolean))];const related=[...new Set(rawList(x.relatedCharacterKeys!=null?x.relatedCharacterKeys:x.relatedCharacterIds).map(ref=>resolveCharRef(ref,"떡밥 '"+n+"' 관련 캐릭터")).filter(Boolean))];const statusSet=["open","progress","resolved","dropped"],impSet=["high","normal","low"];const status=statusSet.includes(x.status)?x.status:"open";const importance=impSet.includes(x.importance)?x.importance:"normal";const contentRaw=x.content!=null?x.content:body;const contentText=str(contentRaw);const tagsRaw=Array.isArray(x.tags)?arr(x.tags).join(", "):str(x.tags);const folderName=clean(x.folder);const siblings=[...(db.foreshadows||[]),...(stage.foreshadows||[])].filter(v=>v.project===project&&(v.folder||"")===folderName);put(k,{...base,title:n,content:contentText,bodyHtml:esc(contentText).replace(/\n/g,"<br>"),status,importance,folder:folderName,plantedSerialIds:planted,resolvedSerialIds:resolved,relatedCharacterIds:related,tags:tagsRaw,created:now,manualOrder:nextOrder(siblings,"manualOrder")});}
else if(k==="sentenceVault"){const catSet=["dialogue","description","monologue","deleted"];const category=catSet.includes(x.category)?x.category:"description";const text=str(x.text!=null?x.text:body);if(!clean(text))throw Error("문장 보관함 '"+clean(x.label||"")+"'의 문장이 비어 있습니다.");const srcRef=clean(x.sourceStoryKey||x.sourceStoryId||x.sourceStory||"");const sourceStoryId=srcRef?resolveStoryRef(srcRef,"문장 보관함 '"+n.slice(0,20)+"' 원본 장문"):"";const rawChars=Array.isArray(x.characterKeys)?x.characterKeys:(Array.isArray(x.characterIds)?x.characterIds:[]);const charIds=[...new Set(rawChars.map(r=>resolveCharRef(r,"문장 보관함 '"+n.slice(0,20)+"' 관련 캐릭터")).filter(Boolean))];const tagsRaw=Array.isArray(x.tags)?arr(x.tags).join(", "):str(x.tags);const wantId=clean(x.id||"");const idTaken=!!wantId&&((db.sentenceVault||[]).some(z=>z.id===wantId)||(stage.sentenceVault||[]).some(z=>z.id===wantId));const sib=[...(db.sentenceVault||[]),...(stage.sentenceVault||[])].filter(v=>v.project===project);put(k,{id:wantId&&!idTaken?wantId:uid(),project,projectId:project,category,text,label:clean(x.label).slice(0,80),sourceStoryId,sourceExcerpt:str(x.sourceExcerpt),characterIds:charIds,memo:str(x.memo),tags:tagsRaw,createdAt:now+ (stage.sentenceVault||[]).length,updatedAt:now+ (stage.sentenceVault||[]).length,manualOrder:nextOrder(sib,"manualOrder")});}
else if(k==="sseol"){const posts=arr(x.posts);if(!posts.length&&body)posts.push(body);if(!posts.length)throw Error("썰 내용이 없습니다.");if(r.owTarget){updates.push({t:r.owTarget,k:"socialThreads",obj:{...base,name:n},x,posts});}else{add("socialThreads",{...base,name:n,created:now});posts.forEach((v,i)=>add("socialPosts",{id:uid(),project,threadId:id,text:v,quote:null,threadLinkId:"",liked:false,created:now+i,updated:now+i,images:[]}));}}
}
/* v3.1.6: 덮어쓰기 — 기존 항목을 제자리에서 갱신하되 PC 포맷에 없는 앱 전용 필드(ID·이미지·첨부·생성일·즐겨찾기·순서 등)는 보존 */
const owKeep=new Set(["id","project","projectId","created","createdAt","favorite","manualOrder","imageId","coverImageId","images","imageIds","audioId","musicId","portraitId","musicTracks","relationIds","relationNotes","relationRanks","timelineImageId","visual","scope"]);
const owClearable=["linkedRegionIds","linkedCultureIds","linkedLawIds","era","lawArticles","specialGrades","baseStats","linkedCharNotes","statGraph","commonSkills","individualSkills","branchProfiles","jobIds","specialIds","specialGradeMap","rankCharacterIds"];
const owMergeSubEvents=(oldSubs,newSubs)=>{if(!Array.isArray(oldSubs)||!oldSubs.length)return newSubs;const pool=new Map(oldSubs.map(s=>[clean(s.title),s]));return newSubs.map(s=>{const o=pool.get(clean(s.title));if(!o)return s;pool.delete(clean(s.title));return {...o,title:s.title,body:s.body,displayOrder:s.displayOrder,updated:s.updated};});};
const applyOverwrite=(u)=>{
 const t=u.t,obj=u.obj,x=u.x||{};
 if(u.k==="socialThreads"&&Array.isArray(u.posts)){
  if(obj.name)t.name=obj.name;t.updated=now;
  const existing=(db.socialPosts||[]).filter(p=>p.threadId===t.id).sort((a,b)=>(a.created||0)-(b.created||0));
  u.posts.forEach((text,i)=>{const p=existing[i];if(p){p.text=text;p.updated=now;}else add("socialPosts",{id:uid(),project,threadId:t.id,text,quote:null,threadLinkId:"",liked:false,created:now+i,updated:now+i,images:[]});});
  const removable=existing.slice(u.posts.length).filter(p=>!(Array.isArray(p.images)&&p.images.length));
  if(removable.length){const rm=new Set(removable.map(p=>p.id));db.socialPosts=(db.socialPosts||[]).filter(p=>!rm.has(p.id));}
  return;
 }
 for(const f of owClearable){if(!Object.hasOwn(obj,f)&&Object.hasOwn(t,f))delete t[f];}
 for(const f of Object.keys(obj)){
  if(owKeep.has(f))continue;
  /* v3.1.7: PC 파일에 연결 문서(linkedIds)가 실려 오지 않았을 때는 기존 연결을 지우지 않는다 */
  if(f==="linkedIds"&&!Object.prototype.hasOwnProperty.call(x,"linkedIds"))continue;
  if(f==="order"){if(x.order==null||x.order==="")continue;t.order=obj.order;continue;}
  if(f==="subEvents"&&Array.isArray(obj.subEvents)){t.subEvents=owMergeSubEvents(t.subEvents,obj.subEvents);continue;}
  t[f]=obj[f];
 }
};
const snapshot=JSON.stringify(db),stored=localStorage.getItem(KEY),backup=localStorage.getItem(AUTO_KEY);
try{
 for(const u of updates)applyOverwrite(u);
 for(const k of Object.keys(stage)){if(k==="timelineCategories"){p.timelineCategories=[...(p.timelineCategories||[]),...stage[k]];p.updated=now;}else db[k]=[...(db[k]||[]),...stage[k]];}
 renderAll();persist();
}catch(e){
 db=JSON.parse(snapshot);
 try{renderAll();}catch(_){}
 db=JSON.parse(snapshot);
 try{if(stored===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,stored);if(backup===null)localStorage.removeItem(AUTO_KEY);else localStorage.setItem(AUTO_KEY,backup);}catch(_){}
 throw e;
}
closeModal();alert(overwrite?chosen.length+"개 항목을 가져왔습니다. (업데이트 "+updates.length+" · 신규 "+(chosen.length-updates.length)+")":chosen.length+"개 항목을 가져왔습니다.");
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
