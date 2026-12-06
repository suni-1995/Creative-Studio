(function importer(){
const labels={settings:"설정",characters:"캐릭터",relations:"관계",organization:"조직",timeline:"타임라인",stories:"장문",serials:"연재본",sseol:"썰",characterRelations:"캐릭터 관계"};
const str=v=>typeof v==="string"?v:"";
const esc=v=>str(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const style=document.createElement("style");style.textContent=`#modalCard #creativeImportRows label{display:flex!important;align-items:center!important;gap:10px!important;margin:0!important;color:inherit!important;font-size:inherit!important} #modalCard #creativeImportRows input[type=checkbox]{appearance:auto!important;-webkit-appearance:checkbox!important;width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;max-width:18px!important;max-height:18px!important;flex:0 0 18px!important;margin:0!important;padding:0!important;box-shadow:none!important;accent-color:var(--accent,#7b61a8)!important} #modalCard #creativeImportRows details{margin:5px 0 0 28px;font-size:.9em} #modalCard #creativeImportApply{width:100%;margin-top:12px}`;document.head.appendChild(style);
const arr=v=>Array.isArray(v)?v.filter(x=>typeof x==="string"):[];
function repairImportedRelations(){let changed=false;for(const r of db.relations||[]){if(r.ranks&&!Array.isArray(r.ranks)){r.ranks=[];changed=true;}if(r.rankNotes&&!Array.isArray(r.rankNotes)){r.rankNotes=[];changed=true;}if(Array.isArray(r.members)){r.members=r.kind==="소속"?"":r.members.map(id=>(db.characters||[]).find(c=>c.id===id)?.name||id).join(", ");changed=true;}}if(changed)persist();}
repairImportedRelations();
window.studioCreativeImport=function(){
const project=currentProjectId, p=db.projects.find(x=>x.id===project),type=p?.projectType||"general";
if(!p||!["advanced","general","short","fanwork"].includes(type))return;
const allowed=k=>!(type==="short"&&["relations","organization","timeline","characterRelations"].includes(k))&&!(type==="fanwork"&&k==="stories");
const file=document.createElement("input");file.type="file";file.accept=".json,application/json";
file.onchange=async()=>{
try{
const data=JSON.parse(await file.files[0].text());
if(data.format!=="creative-studio-import"||data.version!==1||!Array.isArray(data.items)||!data.items.length)throw Error("창작 데이터 형식이 올바르지 않습니다.");
const rows=data.items.map((x,i)=>{
if(!x||typeof x!=="object")throw Error("잘못된 항목");
const k=x.kind,n=str(x.name||x.title||x.label),body=str(x.body),bucket=k==="organization"?"relations":k==="sseol"?"socialThreads":k;
const valid=Object.hasOwn(labels,k)&&allowed(k)&&!!n;
const dup=valid&&((db[bucket]||[]).some(y=>y.project===project&&(y.name||y.title||y.label)===n)||data.items.slice(0,i).some(y=>y.kind===k&&(y.name||y.title||y.label)===n));
return {x,k,n,body,valid,dup,i};
});
openModal('<h3>창작 데이터 가져오기</h3><p>'+esc(p.name||p.title)+' · 기존 데이터는 변경하지 않습니다.</p><div id="creativeImportRows" style="max-height:55vh;overflow:auto">'+rows.map(r=>'<div style="padding:8px 0;border-bottom:1px solid var(--line,#8885)"><label><input type="checkbox" data-import-index="'+r.i+'" '+(!r.valid?'disabled':r.dup?'':'checked')+'> '+esc(labels[r.k]||"지원하지 않는 항목")+' · '+esc(r.n)+(r.dup?' (중복 의심)':!r.valid?' (가져오기 불가)':'')+'</label><details><summary>내용 보기</summary><div style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(r.body||JSON.stringify(r.x,null,2))+'</div></details></div>').join("")+'</div><button id="creativeImportApply">선택 항목 가져오기</button>');
document.getElementById("creativeImportApply").onclick=()=>{
try{
if(currentProjectId!==project)throw Error("프로젝트가 변경되었습니다.");
const chosen=rows.filter(r=>r.valid&&document.querySelector('[data-import-index="'+r.i+'"]')?.checked);
if(!chosen.length)return;
const keys=new Map(),stage={},now=Date.now();
for(const r of chosen){r.id=uid();if(r.x.key){if(keys.has(r.x.key))throw Error("중복 참조 키");keys.set(r.x.key,r);}}
const ref=(key,kind)=>{if(!key)return "";const r=keys.get(key);if(!r||r.k!==kind)throw Error("선택되지 않았거나 잘못된 참조: "+key);return r.id;};
const add=(k,v)=>{(stage[k]||(stage[k]=[])).push(v);};
for(const r of chosen){
const {x,k,n,body,id}=r,base={id,project,updated:now},common={...base,title:n,tags:Array.isArray(x.tags)?arr(x.tags).join(", "):str(x.tags),body,bodyHtml:esc(body).replace(/\n/g,"<br>"),status:"아이디어",favorite:false,linkedIds:[]};
if(k==="settings")add(k,{...common,type:str(x.type)||"기타"});
else if(k==="characters")add(k,{...common,name:n,alias:str(x.alias),age:str(x.age),role:str(x.role),raceId:ref(x.raceKey,"settings"),regionId:ref(x.regionKey,"settings"),portraitId:"",musicTracks:[],relationIds:[],relationNotes:{},relationRanks:{}});
else if(k==="relations"||k==="organization")add("relations",{...common,kind:k==="organization"?"소속":str(x.relationKind)||"관계",members:k==="organization"?"":arr(x.members).map(v=>{ref(v,"characters");return keys.get(v).n;}).join(", "),ranks:arr(x.ranks),rankNotes:arr(x.rankNotes)});
else if(k==="characterRelations")add(k,{...base,a:ref(x.a,"characters"),b:ref(x.b,"characters"),direction:x.direction==="out"?"out":"both",label:n,note:body,visual:{},created:now});
else if(k==="timeline")add(k,{...common,dateLabel:str(x.dateLabel),order:Number.isFinite(x.order)?x.order:0});
else if(k==="stories")add(k,{...common,imageIds:[]});
else if(k==="serials")add(k,{...common,episode:str(x.episode),status:str(x.status)||"초안",favorite:false});
else if(k==="sseol"){const posts=arr(x.posts);if(!posts.length&&body)posts.push(body);if(!posts.length)throw Error("썰 내용이 없습니다.");add("socialThreads",{...base,name:n,created:now});posts.forEach((v,i)=>add("socialPosts",{id:uid(),project,threadId:id,text:v,quote:null,threadLinkId:"",liked:false,created:now+i,updated:now+i,images:[]}));}
}
const old={};for(const k of Object.keys(stage)){old[k]=db[k];db[k]=[...(db[k]||[]),...stage[k]];}
try{renderAll();persist();}catch(e){for(const k of Object.keys(old))db[k]=old[k];try{renderAll();}catch(_){}throw e;}
closeModal();alert(chosen.length+"개 항목을 가져왔습니다.");
}catch(e){alert("가져오기 실패: "+e.message);}
};
}catch(e){alert("파일 읽기 실패: "+e.message);}
};file.click();
};
})();
