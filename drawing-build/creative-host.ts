import { setPressureLevel, getPressureLevel } from "./common/pressure-level.ts";
import { preferences } from "./app-prefs.ts";
// Creative Studio adapter for pinned WeebPaint. The upstream renderer and ORA codec are retained.
import { session } from "./session-state.ts";
import { applyTheme } from "./theme.ts";
import { setMenuOpen } from "./settings-menu.ts";
import { keepLocalFileUnlocked } from "./edit-lock.ts";
import type { LocalFileHandle } from "./local-file-session.ts";
type Meta={id:string;name:string;w:number;h:number;dpi:number;updated:number;size:number;folder?:string;deleted?:number};
const native=()=> (window as any).DrawingStorage;
function call<T=any>(method:string,...args:any[]):T{const r=JSON.parse(native()[method](...args));if(!r.ok)throw Error(r.error||"그림 저장소 오류");return r.value as T;}
type Catalog={records:Meta[];folders:string[];migrated:boolean};
const catalog=()=>call<Catalog>("list");
async function list(){return catalog().records.filter(m=>!m.deleted).sort((a,b)=>b.updated-a.updated);}
async function read(id:string){const meta=call<Meta>("metadata",id);const r=await fetch("/studio-data/"+id+"/ora",{cache:"no-store"});if(!r.ok)throw Error("작품 원본이 없습니다.");return {meta,blob:await r.blob()};}
async function write(meta:Meta,blob:Blob){const token=call<string>("begin");try{for(let i=0;i<blob.size;i+=196608){const bytes=new Uint8Array(await blob.slice(i,i+196608).arrayBuffer());let str="";for(let k=0;k<bytes.length;k+=8192)str+=String.fromCharCode(...bytes.subarray(k,k+8192));call("append",token,btoa(str));}Object.assign(meta,call<Meta>("finish",token,JSON.stringify(meta)));}catch(e){call("cancel",token);throw e;}}
const req=<T>(r:IDBRequest<T>):Promise<T>=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
async function migrate(){if(catalog().migrated)return;const d=await new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open("creative-drawing-studio-v1",1);r.onupgradeneeded=()=>{r.result.createObjectStore("meta",{keyPath:"id"});r.result.createObjectStore("ora");};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
 try{const all=await req(d.transaction("meta").objectStore("meta").getAll()) as Meta[];const existing=new Set(catalog().records.map(m=>m.id));for(const m of all){if(existing.has(m.id))continue;const blob=await req(d.transaction("ora").objectStore("ora").get(m.id));if(!(blob instanceof Blob))throw Error("이전 그림 원본 누락: "+m.name);await write(m,blob);}call("migrated");}finally{d.close();}
 indexedDB.deleteDatabase("creative-drawing-studio-v1");
}
function handle(meta:Meta):LocalFileHandle{return {name:meta.name+".ora",kind:"file",getFile:async()=>{const r=await read(meta.id);return new File([r.blob],r.meta.name+".ora",{type:"image/openraster",lastModified:r.meta.updated});},createWritable:async()=>{let blob:Blob|null=null;return {write:async(b:Blob)=>{blob=b;},close:async()=>{if(!blob)throw Error("저장 데이터 없음");await write(meta,blob);}};}};}
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]??c));
let current:Meta|null=null,page="home",working=false,initialized=false,transferBusy=false,folderFilter="",query="",sort="recent";
const shell=$("creativeStudioShell"),content=$("creativeStudioContent"),status=$("creativeStudioStatus"),title=$("creativeStudioTitle");
function message(s:string){status.textContent=s;}
function dimensions(dpi:number,land:boolean){const w=Math.round(210/25.4*dpi),h=Math.round(297/25.4*dpi);return land?{w:h,h:w}:{w,h};}
function viewEditor(){page="editor";shell.hidden=true;document.documentElement.classList.add("creative-editing");}
function viewShell(){shell.hidden=false;document.documentElement.classList.remove("creative-editing");}
async function busy(fn:()=>Promise<void>){if(working||transferBusy||autoSaving||!initialized)return;working=true;shell.setAttribute("aria-busy","true");message("");try{await fn();}catch(e){const s="오류: "+String((e as Error)?.message??e);if(page==="editor")alert(s);else message(s);}finally{working=false;shell.removeAttribute("aria-busy");}}
async function saveActive(){if(!current)return true;if(!session.dirty)return true;await session.saveAndPush();if(session.dirty){const s="저장되지 않은 변경 사항이 있습니다. 다시 저장해 주세요.";if(page==="editor")alert(s);else message(s);return false;}return true;}
async function openWork(meta:Meta){if(!(await saveActive()))return;const h=handle(meta);const fallback=await session.openLocalFile(h);if(fallback||session.home?.kind!=="file"||session.home.handle!==h)throw Error("작품을 열지 못했습니다.");keepLocalFileUnlocked(h);current=meta;viewEditor();}
async function create(){const name=$<HTMLInputElement>("creativeName").value.trim()||"새 그림";const dpi=Number($<HTMLSelectElement>("creativeDpi").value),land=$<HTMLSelectElement>("creativeDirection").value==="landscape";if(![72,150,200,250].includes(dpi))throw Error("지원하지 않는 해상도");const {w,h}=dimensions(dpi,land);if(!(await saveActive()))return;
 if(!(await session.newTransientDoc({w,h})))return;current=null;
 const meta:Meta={id:crypto.randomUUID(),name,w,h,dpi,updated:Date.now(),size:0};await write(meta,await session.encodeCurrentOra());await openWork(meta);}
async function render(next:string){page=next;viewShell();title.textContent=next==="home"?"그림 작업실":next==="saved"?"저장":next==="work"?"작업실":"백업 및 삭제";
 for(const b of shell.querySelectorAll<HTMLButtonElement>("[data-creative-tab]")){const active=b.dataset.creativeTab===next;b.classList.toggle("active",active);b.setAttribute("aria-current",active?"page":"false");}
 if(next==="work"){content.innerHTML='<section class="cs-card"><h2>새 캔버스</h2><p class="cs-muted">A4 · 210 × 297 mm (규격 고정)</p><label>그림 이름<input id="creativeName" maxlength="100" placeholder="새 그림"></label><label>방향<select id="creativeDirection"><option value="portrait">세로</option><option value="landscape">가로</option></select></label><label>해상도<select id="creativeDpi"><option value="72">72 DPI</option><option value="150">150 DPI</option><option value="200" selected>200 DPI</option><option value="250">250 DPI</option></select></label><p class="cs-muted" id="creativeSize"></p><button class="cs-primary" id="creativeCreate">그림 그리기</button></section>';
 const update=()=>{const d=dimensions(Number($<HTMLSelectElement>("creativeDpi").value),$<HTMLSelectElement>("creativeDirection").value==="landscape");$("creativeSize").textContent=d.w+" × "+d.h+" px";};
 $("creativeDirection").onchange=update;$("creativeDpi").onchange=update;update();$("creativeCreate").onclick=()=>void busy(create);return;}
 if(next==="backup"){
 const all=catalog().records,trash=all.filter(m=>m.deleted);
 content.innerHTML='<section class="cs-card"><h2>그림 전용 백업 · 복원</h2><p class="cs-muted">기존 창작소 데이터는 포함하지 않습니다. 복원은 기존 그림을 보존하며 병합합니다.</p><button id="csBackup">ZIP 백업</button> <button id="csRestore">ZIP 복원</button><p class="cs-muted">원본 사용량 '+(all.reduce((n,m)=>n+m.size,0)/1048576).toFixed(1)+' MB</p></section><section class="cs-card"><h2>휴지통 ('+trash.length+')</h2>'+trash.map(m=>'<div class="cs-row"><span><b>'+esc(m.name)+'</b></span><button data-restore="'+m.id+'">복원</button><button data-purge="'+m.id+'">영구 삭제</button></div>').join("")+'</section><section class="cs-card"><h2>오픈소스 라이선스</h2><button id="creativeLicenses">라이선스 확인</button><pre id="creativeLicenseText" hidden></pre></section>';
 $("csBackup").onclick=()=>void busy(async()=>{if(await saveActive())transfer("backup");});$("csRestore").onclick=()=>void busy(async()=>{if(await saveActive())transfer("restore");});
 for(const b of content.querySelectorAll<HTMLButtonElement>("[data-restore],[data-purge]"))b.onclick=()=>void busy(async()=>{const key=b.dataset.restore||b.dataset.purge!;if(b.dataset.purge&&!confirm("영구 삭제할까요?"))return;if(current?.id===key)current=null;call("change",key,b.dataset.restore?"restore":"purge","");await render("backup");});
 $("creativeLicenses").onclick=async()=>{try{const r=await fetch("./licenses/NOTICE.txt");if(!r.ok)throw Error("라이선스 파일 없음");const p=$("creativeLicenseText");p.textContent=await r.text();p.hidden=false;}catch(e){message(String(e));}};return;}
 const records=await list();if(page!==next)return;const folders=catalog().folders;
 const rows=next==="home"?records.slice(0,3):records.filter(m=>(!folderFilter||(m.folder||"")===folderFilter)&&m.name.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==="name"?a.name.localeCompare(b.name,"ko"):sort==="size"?b.size-a.size:b.updated-a.updated);
 content.innerHTML=(next==="home"?'<section class="cs-card"><h2>그림 작업실</h2><p class="cs-muted">당신의 그림이 머무는 곳</p><button class="cs-primary" id="creativeNew">새 그림</button></section><h2>최근 작업</h2>':'<h2>저장된 작품</h2><section class="cs-card"><button id="csFolder">+ 폴더 만들기</button><select id="csFolderFilter"><option value="">전체 폴더</option>'+folders.map(f=>'<option value="'+esc(f)+'">'+esc(f)+'</option>').join("")+'</select><input id="csSearch" placeholder="작품 검색" value="'+esc(query)+'"><select id="csSort"><option value="recent">최신순</option><option value="name">이름순</option><option value="size">용량순</option></select></section>')+(rows.length?rows.map(m=>'<div class="cs-art-row"><button class="cs-row" data-art="'+m.id+'"><img class="cs-thumb" src="/studio-data/'+m.id+'/thumb?v='+m.updated+'" alt=""><span><b>'+esc(m.name)+'</b><small>'+m.w+' × '+m.h+' · '+m.dpi+' DPI · '+(m.size/1048576).toFixed(2)+' MB'+(m.folder?' · '+esc(m.folder):'')+'</small></span><span>›</span></button>'+(next==="saved"?'<button class="cs-more" data-manage="'+m.id+'" aria-label="작품 관리">⋯</button>':'')+'</div>').join(""):'<div class="cs-empty">저장된 그림이 없습니다.</div>');
 const add=$("creativeNew");if(add)add.onclick=()=>void busy(()=>render("work"));
 if(next==="saved"){
 $("csFolder").onclick=()=>void busy(async()=>{const name=prompt("새 폴더 이름");if(name?.trim()){call("folder",name);await render("saved");}});
 const ff=$<HTMLSelectElement>("csFolderFilter");ff.value=folderFilter;ff.onchange=()=>{folderFilter=ff.value;void busy(()=>render("saved"));};
 const so=$<HTMLSelectElement>("csSort");so.value=sort;so.onchange=()=>{sort=so.value;void busy(()=>render("saved"));};
 $("csSearch").onchange=()=>{query=$<HTMLInputElement>("csSearch").value;void busy(()=>render("saved"));};
 }
 for(const b of content.querySelectorAll<HTMLButtonElement>("[data-art]"))b.onclick=()=>void busy(async()=>{const m=records.find(x=>x.id===b.dataset.art);if(m)await openWork(m);});
 for(const b of content.querySelectorAll<HTMLButtonElement>("[data-manage]"))b.onclick=()=>{const m=records.find(x=>x.id===b.dataset.manage);if(m)manage(m);};
}
function manage(m:Meta){
 const box=document.createElement("section");box.className="cs-card cs-manage";box.innerHTML='<h2>'+esc(m.name)+'</h2><button data-action="rename">이름 변경</button> <button data-action="duplicate">복제</button><label>폴더 이동<select id="csMove"><option value="">폴더 없음</option>'+catalog().folders.map(f=>'<option value="'+esc(f)+'">'+esc(f)+'</option>').join("")+'</select></label><button data-action="move">이동</button> <button data-action="png">PNG 저장</button> <button data-action="jpg">JPG 저장</button> <button data-action="trash">휴지통 이동</button> <button data-action="close">닫기</button>';
 content.querySelector(".cs-manage")?.remove();content.prepend(box);box.scrollIntoView({block:"start"});(box.querySelector("select") as HTMLSelectElement).value=m.folder||"";
 for(const b of box.querySelectorAll<HTMLButtonElement>("[data-action]"))b.onclick=()=>void busy(async()=>{const a=b.dataset.action!;if(a==="close"){box.remove();return;}if(!(await saveActive()))return;if(a==="png"||a==="jpg"){transfer("export",m.id,a,m.name);return;}if(a==="duplicate")call("duplicate",m.id);else if(a==="rename"){const n=prompt("작품 이름",m.name);if(!n?.trim())return;call("change",m.id,a,n);}else if(a==="move")call("change",m.id,a,(box.querySelector("select") as HTMLSelectElement).value);else if(a==="trash"){if(!confirm("휴지통으로 이동할까요?"))return;call("change",m.id,a,"");if(current?.id===m.id)current=null;}await render("saved");});
}
function transfer(kind:string,id="",format="",name=""){transferBusy=true;message("파일 작업 중…");(window as any).DrawingAndroid.transfer(kind,id,format,name);}
async function transferDone(ok:boolean,msg:string){transferBusy=false;if(ok&&page!=="editor")await render(page);message(msg);}

async function backToList(){if(!(await saveActive()))return;setMenuOpen(false);await render("saved");}
async function back(){if(!initialized){(window as any).DrawingAndroid?.closeStudio();return;}await busy(async()=>{if(page==="editor"){await backToList();return;}if(page!=="home"){await render("home");return;}if(await saveActive())(window as any).DrawingAndroid?.closeStudio();});}
(window as any).CreativeDrawingHost={back,ready:false,transferDone,pauseSave:()=>void autoSave(true)};
let midOperation=()=>false;
let lastInput=performance.now(), autoSaving=false;
const activePointers=new Set<number>();
function autoStatus(msg:string){const el=document.getElementById("creativeAutoStatus");if(el)el.textContent=msg;}
async function autoSave(force=false){
 if(!initialized||working||transferBusy||autoSaving||page!=="editor"||!current||!session.dirty||midOperation()||activePointers.size||(!force&&performance.now()-lastInput<5000))return;
 autoSaving=true;
 try{autoStatus("저장 중");await session.saveAndPush();autoStatus(session.dirty?"저장 대기":"저장 완료");}
 catch(e){autoStatus("자동 저장 실패");console.warn(e);}
 finally{autoSaving=false;}
}
export async function startCreativeHost(isMidOperation:()=>boolean=()=>false){
 midOperation=isMidOperation;
 const q=new URLSearchParams(location.search),mode=q.get("mode")==="light"?"light":"dark";document.documentElement.dataset.creativeMode=mode;
 const font=q.get("font")||"system";document.documentElement.dataset.creativeFont=["serif","mono","light","condensed"].includes(font)?font:"system";applyTheme(mode==="dark"?"night":"day");
 const top=$("topBar"),exit=document.createElement("button");exit.id="creativeEditorExit";exit.className="tool";exit.textContent="‹";exit.title="저장 목록으로";exit.setAttribute("aria-label",exit.title);exit.onclick=()=>void busy(backToList);top.prepend(exit);
 const pressure=document.createElement("select");pressure.id="creativePressure";pressure.setAttribute("aria-label","필압 강도");pressure.title="필압 강도";
 for(const [value,label] of [["none","필압 없음"],["weak","필압 약"],["mid","필압 중"],["strong","필압 강"]]){const opt=document.createElement("option");opt.value=value;opt.textContent=label;pressure.append(opt);}
 pressure.value=getPressureLevel();pressure.onchange=()=>{setPressureLevel(pressure.value);preferences.set("pressure-level",pressure.value);const lbl=document.getElementById("menuPressureBtnLabel");if(lbl)lbl.textContent=pressure.options[pressure.selectedIndex].textContent||"";};top.insertBefore(pressure,exit.nextSibling);
 let lastPressure=0;const meter=document.createElement("span");meter.id="creativePressureMeter";meter.textContent="펜 —";meter.title="S펜 입력값 (0–100%)";top.insertBefore(meter,pressure.nextSibling);
 window.addEventListener("pointermove",e=>{if(e.pointerType!=="pen"||!e.buttons)return;const now=performance.now();if(now-lastPressure<100)return;lastPressure=now;meter.textContent="펜 "+Math.round(e.pressure*100)+"%";},{passive:true,capture:true});
 document.addEventListener("pointerdown",()=>{pressure.value=getPressureLevel();},{capture:true,passive:true});

 const blocked=["toolSmudge","toolShape","topAdjustBtn","menuGenAI","menuReadme","menuSmoothDev","menuFps","menuDiagLog","layerImportCloudBtn","brushRackExportFolder","menuGallery","menuConnectGallery","menuNewArtwork","menuCrop","menuRotate90","adjustResample","menuEncrypt","menuBlender","menuTimelapse","menuRename","menuExportImage","menuExportImageConfig","galleryAddBtn","menuLockEdit","menuThemeBtn","menuLanguageBtn"];
 for(const id of blocked){const el=$(id);if(el){el.dataset.creativeDisabled="1";el.addEventListener("click",e=>{e.preventDefault();e.stopImmediatePropagation();},true);}}
 for(const e of document.querySelectorAll('[data-menu-tab="plugins"],[data-menu-tab="dev"]'))(e as HTMLElement).dataset.creativeDisabled="1";
 for(const b of shell.querySelectorAll<HTMLButtonElement>("[data-creative-tab]"))b.onclick=()=>void busy(()=>render(b.dataset.creativeTab!));
 $("creativeProjectHome").onclick=()=>void busy(async()=>{if(await saveActive())(window as any).DrawingAndroid?.closeStudio();});
 await migrate();initialized=true;(window as any).CreativeDrawingHost.ready=true;await render("home");
 const saveLabel=document.createElement("span");saveLabel.id="creativeAutoStatus";saveLabel.style.cssText="position:fixed;bottom:8px;left:8px;z-index:90;font-size:11px;pointer-events:none;color:var(--cs-muted);";document.body.append(saveLabel);
 window.addEventListener("pointerdown",e=>{activePointers.add(e.pointerId);lastInput=performance.now();},{capture:true,passive:true});
 window.addEventListener("pointermove",e=>{if(activePointers.has(e.pointerId))lastInput=performance.now();},{capture:true,passive:true});
 for(const type of ["pointerup","pointercancel"])window.addEventListener(type,e=>{activePointers.delete((e as PointerEvent).pointerId);lastInput=performance.now();},{capture:true,passive:true});
 window.addEventListener("blur",()=>activePointers.clear());
 setInterval(()=>void autoSave(),5000);
 document.addEventListener("visibilitychange",()=>{if(document.hidden){activePointers.clear();void autoSave(true);}});
}
