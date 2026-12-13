"""Remove optional implementation modules from the pinned engine build, retaining only shared interfaces."""
from pathlib import Path
import re, sys
s=Path(sys.argv[1])
def edit(path, fn):
    f=s/path; f.write_text(fn(f.read_text()))
def stub(path, code):
    (s/path).write_text(code.strip()+"\n")
def app(t):
    for name in ("initFiltersAdjust","initPerspEdit","initShapeToolbar"):
        t,n=re.subn(r"(?m)^\s*"+name+r"\(ctx\);[^\n]*$","",t)
        assert n==1, name
    return t
edit("src/app.ts",app)
# Existing callers of setAdjustOpen only close the removed panel.
stub("src/filters-adjust.ts", """
export function setAdjustOpen(_open:boolean):void {}
export function initFiltersAdjust(_ctx:unknown):void {}
""")
stub("src/shape-toolbar.ts", """
export function updateShapeToolbar():void {}
export function initShapeToolbar(_ctx:unknown):void {}
""")
stub("src/persp-edit.ts", """
export function perspEditActive():boolean { return false; }
export function togglePerspEdit():void {}
export function enterPerspEdit():void {}
export function initPerspEdit(_ctx:unknown):void {}
""")
# Unsupported old editor modes cannot render; old layer pixels remain intact.
stub("src/shape-brush.ts", """
export type ShapeSubTool = "line"|"rect"|"circle"|"grid";
export interface GridConfig { nu:number; nv:number; border:boolean; }
export class ShapeBrushEngine {
  setViewportRotProvider(_f:unknown){}
  setPerspProvider(_f:unknown){}
  setConstrainInvert(_b:boolean){}
  setSubTool(_s:ShapeSubTool){}
  getSubTool():ShapeSubTool{return "line";}
  setConstrain(_b:boolean){}
  getConstrain(){return false;}
  setConstrainFor(_s:unknown,_b:boolean){}
  setGridConfig(_g:Partial<GridConfig>){}
  getGridConfig():GridConfig{return {nu:2,nv:6,border:false};}
  beginStroke(..._args:unknown[]):never{throw new Error("Shape tool removed");}
  extendStroke(..._args:unknown[]){}
  endStroke(){return null;}
  cancelStroke(){}
  collectStamps(){return null;}
  flushDirty(){return null;}
}
""")
stub("src/filter-brush.ts", """
export class FilterBrushEngine {
  beginStroke(..._args:unknown[]):never{throw new Error("Filter brush removed");}
  extendStroke(..._args:unknown[]){}
  endStroke(){}
  cancelStroke(){}
  flushDirty(){return null;}
  isActive(){return false;}
}
""")
# Preserve old optional document metadata, without shipping network client or video encoder.
stub("src/blender-sync.ts", """
let metadata:unknown;
export function getBlenderSyncState(){return metadata;}
export function applyBlenderSyncState(s?:unknown){metadata=s;}
export function initBlenderSync(_c:unknown){}
export function reconcileBlenderUrlFromPrefs(){}
""")
stub("src/timelapse-session.ts", """
type Footage={json:string;mp4:Uint8Array};
let preserved:Footage|null=null;
export function initTimelapse(..._args:unknown[]){}
export function timelapseDetach(){preserved=null;}
export function timelapseAdopt(v:{_timelapseJson?:string;_timelapseMp4?:Uint8Array}){
 preserved=typeof v._timelapseJson==="string"?{json:v._timelapseJson,mp4:v._timelapseMp4??new Uint8Array()}:null;
}
export async function timelapseForSave(..._args:unknown[]){return preserved;}
export function timelapseStatus(){return {supported:false,on:false,active:false,settings:null,bytes:0};}
export function timelapseStart(..._args:unknown[]){}
export function timelapsePause(){}
export function timelapseResume(){}
export function timelapseClear(){}
export function timelapseMp4(){return preserved?.mp4??null;}
export async function timelapseSnapshotMp4(){return timelapseMp4();}
""")
# Drop unreachable standalone modules completely. If a future upstream change imports
# one of them, fail the build instead of accidentally reintroducing the feature.
for path in ("src/plugins","src/timelapse-ui.ts","src/smooth-dev-panel.ts","src/diag-log-sheet.ts","src/dev-console.ts","src/readme-panel.ts"):
    target=s/path
    if target.is_dir():
        import shutil
        shutil.rmtree(target)
    else:
        # Remove imports of these now-unused boot modules from app.ts first.
        name=target.name
        edit("src/app.ts",lambda t:re.sub(r'(?m)^import[^\n]*"\./'+re.escape(name)+r'";[^\n]*$',"",t))
        target.write_text("// Removed from Creative Studio build.\n")
# Old user modes must fall back to brush even when restored via edit-mode directly.
edit("src/toolbar.ts",lambda t:t.replace('export function setVerb(verb: Verb, sub?: string): void {','export function setVerb(verb: Verb, sub?: string): void {\n  if (["shape","smudge","filter"].includes(verb)) { setTool("brush"); return; }',1))
