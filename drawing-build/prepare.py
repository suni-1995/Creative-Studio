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
