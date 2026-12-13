import sys,re,json,shutil
from pathlib import Path
s=Path(sys.argv[1]).resolve()
p=Path(__file__).resolve().parent
def change(file,old,new):
 f=s/file;t=f.read_text()
 if t.count(old)!=1: raise RuntimeError(f"Anchor mismatch: {file}: {old}")
 f.write_text(t.replace(old,new))
f=s/"src/deployment-policy.ts";t,n=re.subn(r'(site|itch|local):\s*Object\.freeze\(\{[^}]+\}\)',lambda m:m[1]+': Object.freeze({ cloud: false, folderGallery: false, rememberPassword: false, rememberPasswordSharedBucket: false, serviceWorker: false, siteHint: false })',f.read_text());assert n==3;f.write_text(t)
change("src/i18n/ucsur.ts",'import ucsurMapJson from "../../vendor/toki-pona/ucsur-map.json" with { type: "json" };','const ucsurMapJson: Record<string,string> = {};')
f=s/"src/sevenzip.ts";t=f.read_text();a=t.index("async function _defaultBrowserLoader()");b=t.index("async function _config()",a);f.write_text(t[:a]+'async function _defaultBrowserLoader(): Promise<SevenZipConfig> { throw new Error("7z unavailable in Creative Studio"); }\n\n'+t[b:])
change("src/app.ts","WeebPaintBackend.blank({ width: 1024, height: 1024 }","WeebPaintBackend.blank({ width: 1654, height: 2339 }")
change("src/app.ts",'void prefsReady\n  .then(() => gateHost.gate.run("boot", { before: localBoot }))','const creativeBoot = prefsReady\n  .then(() => gateHost.gate.run("boot", { before: localBoot }))')
f=s/"src/app.ts";f.write_text(f.read_text()+'\nimport { startCreativeHost } from "./creative-host.ts";\nvoid creativeBoot.then(()=>startCreativeHost(isMidOperation)).catch(e=>{const el=document.getElementById("creativeStudioStatus");if(el)el.textContent="그림 엔진 시작 실패: "+String(e);});\n')
change("src/doc-ops.ts","function _openCropMode() {","function _openCropMode() { return;")
change("src/doc-ops.ts","function _openResampleDialog() {","function _openResampleDialog() { return;")
change("src/gallery/gallery-shell.ts",'const DEFAULT_PRESET = "screen-1024sq";','const DEFAULT_PRESET = "a4-p-200";')
change("src/gallery/gallery-shell.ts",'items: () => templateItems(t("nd.custom")),','items: () => templateItems(t("nd.custom")).filter(x=>x.value!=="custom"),')
change("src/gallery/gallery-shell.ts",'w = Math.max(16, Math.min(8192, parseInt(els.newDocW.value, 10) || 2048));\n      h = Math.max(16, Math.min(8192, parseInt(els.newDocH.value, 10) || 2048));','w = 1654;\n      h = 2339;')
(s/"canvas-templates.json").write_text(json.dumps({"templates":[dict(id=f"a4-{o}-{d}",label=f"A4 {'세로' if o=='p' else '가로'} · {d} DPI",kind="print",w=210 if o=='p' else 297,h=297 if o=='p' else 210,unit="mm",dpi=d) for o in ('p','l') for d in (72,150,200,250)]},ensure_ascii=False))
shutil.copy(p/"creative-host.ts",s/"src/creative-host.ts")
shutil.copy(p/"creative-host.css",s/"creative-host.css")
f=s/"index.html";t=f.read_text();t=re.sub(r'^\s*<link rel="(?:manifest|canonical|icon|apple-touch-icon)"[^>]*>\s*$',"",t,flags=re.M)
t=t.replace("</head>",'<link rel="stylesheet" href="./creative-host.css">\n</head>',1)
marker='<script type="module" src="./dist/weebpaint-b0015938a668.mjs"></script>';assert t.count(marker)==1
t=t.replace(marker,(p/"shell.html").read_text()+'\n<script type="module" src="./dist/creative-drawing.mjs"></script>')
t=t.replace("connect-src 'self' https: blob: data: http://127.0.0.1:* http://localhost:*","connect-src 'self' blob: data:").replace("frame-src 'self' https://login.microsoftonline.com https://login.live.com","frame-src 'none'")
f.write_text(t)
f=s/"styles.css";f.write_text(re.sub(r'@font-face\s*\{[^{}]*nasin-nanpa[^{}]*\}',"",f.read_text()))

f=s/"src/i18n/index.ts";t=f.read_text()
t='import { creativeKo } from "./creative-ko.ts";\n'+t
for mode in ("false","true"):
 old=f'return _interp(_resolve(key, /*latin*/ {mode}), params);'
 assert old in t
 t=t.replace(old,f'return _interp(creativeKo[key] ?? _resolve(key, /*latin*/ {mode}), params);')
t=t.replace('document.documentElement.lang = htmlLangFor(lang());','document.documentElement.lang = "ko";')
f.write_text(t)
shutil.copy(p/"creative-ko.ts",s/"src/i18n/creative-ko.ts")

f=s/"builtin-brushes.json";brushes=json.loads(f.read_text())
names=["연필","펜","고정 펜","채색 브러시","에어브러시","소형 에어브러시","단단한 지우개","부드러운 지우개","대형 필터","소형 필터","부드러운 문지르기","단단한 문지르기","픽셀 펜","픽셀 지우개","붓","원형 선택 펜","잉크 선택 펜","픽셀 선택 펜"]
assert len(brushes)==len(names)
for b,n in zip(brushes,names):
 b["name"]=n
 for lang in ("zh","en","ja"): b["names"][lang]=n
pencil=json.loads(json.dumps(brushes[0]));pencil["id"]="creative-mechanical-pencil";pencil["name"]="샤프";pencil["names"]={k:"샤프" for k in ("zh","en","ja")};pencil["args"].update(size=3,sizeBaseMax=30,hardness=0.9,sizeCoeff=0.35,opaCoeff=0.2)
brushes.insert(1,pencil);f.write_text(json.dumps(brushes,ensure_ascii=False))

f=s/"src/session-state.ts";t=f.read_text();a=t.index("async function saveLocalFileNow()");b=t.index("\n}",a);part=t[a:b]
assert "const { bytes, peek } = await _encodeCurrentOraWithPeek();" in part
part=part.replace("const { bytes, peek } = await _encodeCurrentOraWithPeek();","const creativeSerial = _editSerial;\n    const { bytes, peek } = await _encodeCurrentOraWithPeek();",1)
part=part.replace("_homeAuth.clearFileDirty();","if (_editSerial === creativeSerial) _homeAuth.clearFileDirty();",1)
part=part.replace("if (_luggageTag) { crashStore.dropOnCleanClose","if (_editSerial === creativeSerial && _luggageTag) { crashStore.dropOnCleanClose",1)
f.write_text(t[:a]+part+t[b:])

# Mobile drawing input: retain actual historical pen samples and permit equal-clock distinct samples.
shutil.copy(p/"creative-pen.ts",s/"src/creative-pen.ts")
f=s/"src/input.ts";t=f.read_text()
t='import { beginCreativePen, creativePenEvents } from "./creative-pen.ts";\n'+t
t=t.replace('_down(e: PointerEvent) {','_down(e: PointerEvent) {\n    beginCreativePen(e);',1)
old='const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : null;\n      let list = (events && events.length) ? events : [e];'
assert old in t
t=t.replace(old,'let list = creativePenEvents(e);',1)
old='if (ev.timeStamp <= rec.lastEventTs!) continue;\n        rec.lastEventTs = ev.timeStamp;'
assert old in t
t=t.replace(old,'if (ev.timeStamp < rec.lastEventTs!) continue;\n        if (ev.timeStamp === rec.lastEventTs! && ev.clientX === rec.lastRawX && ev.clientY === rec.lastRawY) continue;\n        rec.lastEventTs = ev.timeStamp;',1)
t=t.replace('if (drx * drx + dry * dry < SMOOTH.rawStaticSq) continue;','if (ev.pointerType !== "pen" && drx * drx + dry * dry < SMOOTH.rawStaticSq) continue;',1)
t=t.replace('tau:      clamp01(settings.streamline) * SMOOTH.tauMaxMs,','tau:      clamp01(settings.streamline) * Math.min(60, SMOOTH.tauMaxMs),')
t=t.replace('deadzone: clamp01(settings.stabilization) * SMOOTH.stabMaxPx / sc,','deadzone: clamp01(settings.stabilization) * Math.min(1.5, SMOOTH.stabMaxPx) / sc,')
t=t.replace('fallback, SMOOTH.pressureAlpha)','fallback, ev.pointerType === "pen" ? 0.8 : SMOOTH.pressureAlpha)')
f.write_text(t)
f=s/"src/common/effective-pressure.ts";t=f.read_text().replace('Math.max(0.05, Math.min(1, r))','Math.max(0.001, Math.min(1, r))').replace('rec.lastP : 0.2','rec.lastP : 0.03');f.write_text(t)

# Slim boot: no optional plugin registrations, recorder, help renderer or developer panels.
f=s/"src/app.ts";t=f.read_text()
for name in ("initReadmePanel","initDiagLogSheet","initSmoothDevPanel","initTimelapse","initTimelapseUi","initDevConsole","initBlenderSync","reconcileBlenderUrlFromPrefs"):
 t,n=re.subn(r'(?m)^\s*'+name+r'\(.*\);[^\n]*$',"",t)
 assert n==1,(name,n)
t=re.sub(r'(?m)^import "\./plugins/index\.ts";[^\n]*$',"",t)
f.write_text(t)
f=s/"src/toolbar.ts";t=f.read_text()
t=t.replace('export function setTool(tool: string) {','export function setTool(tool: string) {\n  if (["shapeBrush","smudge","filterBrush","liquify"].includes(tool)) tool="brush";',1)
f.write_text(t)
f=s/"builtin-brushes.json";brushes=json.loads(f.read_text())
keep={"default-brush-pencil","creative-mechanical-pencil","default-brush-ink","default-brush-ink-fixed","default-brush-fill","default-airbrush-big","default-airbrush-small","default-eraser-hard","default-eraser-soft","default-brush-bristle"}
for b in brushes:
 if b["id"] not in keep:continue
 a=b["args"];a["streamline"]=min(a.get("streamline",0),0.2);a["stabilization"]=min(a.get("stabilization",0),0.12);a["pressureLPF"]=8
 if b["id"]=="default-brush-ink":a.update(sizeCoeff=1,pressureGamma=1,taperIn=0,taperOut=0)
f.write_text(json.dumps([b for b in brushes if b["id"] in keep],ensure_ascii=False))

# Remove optional implementation modules before bundling.
import subprocess
subprocess.run([sys.executable,str(p/"prune.py"),str(s)],check=True)

# Interpolate committed stroke segments with bounded Hermite tangents.
f=s/"src/backend/stroke-smoother.ts";t=f.read_text()
old="this.cx.push(this._ox); this.cy.push(this._oy); this.cp.push(p);"
assert t.count(old)==1
t=t.replace(old,"""const n = this._committed, ax = this.cx[n-1], ay = this.cy[n-1], ap = this.cp[n-1];
    const dx = this._ox-ax, dy = this._oy-ay, len = Math.hypot(dx,dy);
    if (len > 0.25) {
      const px = this._curvePrevX ?? ax-dx, py = this._curvePrevY ?? ay-dy;
      const ux = ax-px, uy = ay-py, ul = Math.hypot(ux,uy);
      const align = ul>0 ? (ux*dx+uy*dy)/(ul*len) : 1;
      const k = align>0 ? Math.min(len,ul)/Math.max(ul,0.001)*0.7 : 0;
      const mx = align>0 ? ux*k+dx*0.3 : dx;
      const my = align>0 ? uy*k+dy*0.3 : dy;
      const steps = Math.min(24,Math.max(2,Math.ceil(len/2)));
      for(let i=1;i<steps;i++){
        const u=i/steps, v=u*u, w=v*u;
        this.cx.push(ax+(3*v-2*w)*dx+(w-2*v+u)*mx+(w-v)*dx);
        this.cy.push(ay+(3*v-2*w)*dy+(w-2*v+u)*my+(w-v)*dy);
        this.cp.push(ap+(p-ap)*u);
      }
      this._curvePrevX=ax; this._curvePrevY=ay;
    }
    this.cx.push(this._ox); this.cy.push(this._oy); this.cp.push(p);""")
t=t.replace("_moved = false;","_curvePrevX?:number;\n  _curvePrevY?:number;\n  _moved = false;",1)
f.write_text(t)
