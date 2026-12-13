import sys,shutil,tarfile,re,json
from pathlib import Path
s=Path(sys.argv[1]).resolve();o=Path(sys.argv[2]).resolve()
if o.exists():shutil.rmtree(o)
o.mkdir(parents=True)
for rel in ("index.html","styles.css","creative-host.css","theme-guard.js","builtin-brushes.json","canvas-templates.json","color-words.json","dist/creative-drawing.mjs","vendor/internal-css/gallery.css","vendor/internal-css/workbench-elements.css","vendor/zip-js/zip-full.min.js"):
 d=o/rel;d.parent.mkdir(parents=True,exist_ok=True);shutil.copy(s/rel,d)
l=o/"licenses";l.mkdir();texts=[]
def include(name,t):
 (l/(name+".txt")).write_text(t);texts.append("=== "+name+" ===\n"+t)
include("WeebPaint",(s/"LICENSE").read_text())
for lib in ("vue","fflate","upng","jpeg-js","zip-js","mp4-muxer"):include(lib,(s/"vendor"/lib/"LICENSE").read_text())
for p in sorted((s/"vendor-pkgs").glob("*.tgz")):
 with tarfile.open(p) as t:
  files=[m for m in t.getmembers() if m.isfile() and re.search(r'(^|/)(LICENSE|LICENCE|COPYING)(\.[^/]+)?$',m.name,re.I)]
  if not files:
   manifest=json.load(t.extractfile("package/package.json"))
   lock=json.loads((s/"package-lock.json").read_text())["packages"]["node_modules/"+manifest["name"]]
   if manifest.get("license")!="MIT" or lock.get("license")!="MIT":raise RuntimeError("Unverified license: "+p.name)
   include(p.stem,"Upstream package: "+manifest["name"]+" "+manifest["version"]+"\nDeclared license: MIT (package.json and lockfile). No separate license file in upstream archive.\nAuthor metadata: "+json.dumps(manifest.get("author","Not specified"),ensure_ascii=False)+"\nUpstream distribution: fangzhangmnm/weebpaint, pinned revision 75dad27780b5b140d45660d89111047dfe9af317.\nThe following is the parent repository's MIT notice; separate package copyright provenance remains to be checked before commercial distribution.\n\n"+(s/"LICENSE").read_text())
   print("License notice: upstream MIT declaration, no separate license file:",p.name)
  for i,m in enumerate(files):include(p.stem+"-"+str(i),t.extractfile(m).read().decode())
for name,owner in [("Bootstrap-Icons","2019-2024 The Bootstrap Authors"),("Feather-Icons","2013-2023 Cole Bemis")]:
 text=(s/"LICENSE").read_text()
 text=re.sub(r'Copyright \(c\)[^\n]+',"Copyright (c) "+owner,text,count=1);include(name,text)
include("Lucide","ISC License\nCopyright (c) 2020 Lucide Contributors\nPermission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.\nTHE SOFTWARE IS PROVIDED \"AS IS\" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.")
(l/"NOTICE.txt").write_text("\n\n".join(texts))
assert not any(re.search(r'7zz|msal|ucsur-map|nasin-nanpa',str(p.relative_to(o)),re.I) for p in o.rglob("*") if p.is_file())
