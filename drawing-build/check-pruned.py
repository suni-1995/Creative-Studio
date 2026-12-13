import json,sys,re
from pathlib import Path
m=json.loads(Path(sys.argv[1]).read_text())
blocked=re.compile(r"(^|/)(src/plugins/|src/backend/timelapse/|vendor/btp/|src/(timelapse-ui|smooth-dev-panel|diag-log-sheet|dev-console|readme-panel)\.ts$)")
total=0
for name,out in m["outputs"].items():
    if not name.endswith(".mjs"):continue
    total+=out["bytes"]
    forbidden=[p for p,v in out.get("inputs",{}).items() if blocked.search(p.replace("\\","/")) and v.get("bytesInOutput",0)>0]
    if forbidden:raise RuntimeError("Optional code still bundled: "+str(forbidden))
print("Verified optional implementations excluded. Drawing JS bytes:",total)
assert total>0
