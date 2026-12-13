// Creative Studio adapter for pinned WeebPaint. The upstream renderer and ORA codec are retained.
import { session } from "./session-state.ts";
import { applyTheme } from "./theme.ts";
import { setMenuOpen } from "./settings-menu.ts";
import { keepLocalFileUnlocked } from "./edit-lock.ts";
import type { LocalFileHandle } from "./local-file-session.ts";
type Meta={id:string;name:string;w:number;h:number;dpi:number;updated:number;size:number};
const req=<T>(r:IDBRequest<T>):Promise<T>=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
let opening:Promise<IDBDatabase>|null=null;
function database(){return opening??=new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open("creative-drawing-studio-v1",1);r.onupgradeneeded=()=>{r.result.createObjectStore("meta",{keyPath:"id"});r.result.createObjectStore("ora");};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
async function list():Promise<Meta[]>{const d=await database();return (await req(d.transaction("meta").objectStore("meta").getAll()) as Meta[]).sort((a,b)=>b.updated-a.updated);}
async function read(id:string){const d=await database(),tx=d.transaction(["meta","ora"]);const [meta,blob]=await Promise.all([req(tx.objectStore("meta").get(id)),req(tx.objectStore("ora").get(id))]);if(!meta||!(blob instanceof Blob))throw Error("작품 원본이 없습니다.");return {meta:meta as Meta,blob};}
async function write(meta:Meta,blob:Blob){const d=await database(),next={...meta,updated:Date.now(),size:blob.size};await new Promise<void>((ok,no)=>{const tx=d.transaction(["meta","ora"],"readwrite");tx.oncomplete=()=>ok();tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error??Error("저장 취소"));tx.objectStore("meta").put(next);tx.objectStore("ora").put(blob,meta.id);});Object.assign(meta,next);}
function handle(meta:Meta):LocalFileHandle{return {name:meta.name+".ora",kind:"file",getFile:async()=>{const r=await read(meta.id);return new File([r.blob],r.meta.name+".ora",{type:"image/openraster",lastModified:r.meta.updated});},createWritable:async()=>{let blob:Blob|null=null;return {write:async(b:Blob)=>{blob=b;},close:async()=>{if(!blob)throw Error("저장 데이터 없음");await write(meta,blob);}};}};}
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]??c));
let current:Meta|null=null,page="home",working=false,initialized=false;
const shell=$("creativeStudioShell"),content=$("creativeStudioContent"),status=$("creativeStudioStatus"),title=$("creativeStudioTitle");
function message(s:string){status.textContent=s;}
function dimensions(dpi:number,land:boolean){const w=Math.round(210/25.4*dpi),h=Math.round(297/25.4*dpi);return land?{w:h,h:w}:{w,h};}
function viewEditor(){page="editor";shell.hidden=true;document.documentElement.classList.add("creative-editing");}
function viewShell(){shell.hidden=false;document.documentElement.classList.remove("creative-editing");}
async function busy(fn:()=>Promise<void>){if(working||!initialized)return;working=true;shell.setAttribute("aria-busy","true");message("");try{await fn();}catch(e){const s="오류: "+String((e as Error)?.message??e);if(page==="editor")alert(s);else message(s);}finally{working=false;shell.removeAttribute("aria-busy");}}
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
 if(next==="backup"){content.innerHTML='<section class="cs-card"><h2>백업 및 삭제</h2><p class="cs-muted">그림 전용 ZIP 백업, 복원 및 휴지통은 2차 개발 범위입니다. 기존 창작소 백업과는 분리됩니다.</p></section><section class="cs-card"><h2>오픈소스 라이선스</h2><button id="creativeLicenses">라이선스 확인</button><pre id="creativeLicenseText" hidden></pre></section>';
 $("creativeLicenses").onclick=async()=>{try{const r=await fetch("./licenses/NOTICE.txt");if(!r.ok)throw Error("라이선스 파일 없음");const p=$("creativeLicenseText");p.textContent=await r.text();p.hidden=false;}catch(e){message(String(e));}};return;}
 const records=await list();if(page!==next)return;const rows=next==="home"?records.slice(0,3):records;
 content.innerHTML=(next==="home"?'<section class="cs-card"><h2>그림 작업실</h2><p class="cs-muted">당신의 그림이 머무는 곳</p><button class="cs-primary" id="creativeNew">새 그림</button></section><h2>최근 작업</h2>':'<h2>저장된 작품</h2>')+(rows.length?rows.map(m=>'<button class="cs-row" data-art="'+esc(m.id)+'"><span class="cs-art-icon">▧</span><span><b>'+esc(m.name)+'</b><small>'+m.w+' × '+m.h+' · '+m.dpi+' DPI · '+(m.size/1048576).toFixed(2)+' MB</small></span><span>›</span></button>').join(""):'<div class="cs-empty">저장된 그림이 없습니다.</div>');
 const add=$("creativeNew");if(add)add.onclick=()=>void busy(()=>render("work"));for(const b of content.querySelectorAll<HTMLButtonElement>("[data-art]"))b.onclick=()=>void busy(async()=>{const m=records.find(x=>x.id===b.dataset.art);if(m)await openWork(m);});}
async function backToList(){if(!(await saveActive()))return;setMenuOpen(false);await render("saved");}
async function back(){if(!initialized){(window as any).DrawingAndroid?.closeStudio();return;}await busy(async()=>{if(page==="editor"){await backToList();return;}if(page!=="home"){await render("home");return;}if(await saveActive())(window as any).DrawingAndroid?.closeStudio();});}
(window as any).CreativeDrawingHost={back,ready:false};
export async function startCreativeHost(){
 const q=new URLSearchParams(location.search),mode=q.get("mode")==="light"?"light":"dark";document.documentElement.dataset.creativeMode=mode;
 const font=q.get("font")||"system";document.documentElement.dataset.creativeFont=["serif","mono","light","condensed"].includes(font)?font:"system";applyTheme(mode==="dark"?"night":"day");
 const top=$("topBar"),exit=document.createElement("button");exit.id="creativeEditorExit";exit.className="tool";exit.textContent="‹";exit.title="저장 목록으로";exit.setAttribute("aria-label",exit.title);exit.onclick=()=>void busy(backToList);top.prepend(exit);
 const blocked=["menuGallery","menuConnectGallery","menuNewArtwork","menuCrop","menuRotate90","adjustResample","menuEncrypt","menuBlender","menuTimelapse","menuRename","menuExportImage","menuExportImageConfig","galleryAddBtn","menuLockEdit","menuThemeBtn","menuLanguageBtn"];
 for(const id of blocked){const el=$(id);if(el){el.dataset.creativeDisabled="1";el.addEventListener("click",e=>{e.preventDefault();e.stopImmediatePropagation();},true);}}
 for(const e of document.querySelectorAll('[data-menu-tab="plugins"],[data-menu-tab="dev"]'))(e as HTMLElement).dataset.creativeDisabled="1";
 for(const b of shell.querySelectorAll<HTMLButtonElement>("[data-creative-tab]"))b.onclick=()=>void busy(()=>render(b.dataset.creativeTab!));
 $("creativeProjectHome").onclick=()=>void busy(async()=>{if(await saveActive())(window as any).DrawingAndroid?.closeStudio();});
 await database();initialized=true;(window as any).CreativeDrawingHost.ready=true;await render("home");
}
