"""Run with Python 3.8+ and only the standard library. No network access."""
import base64
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
cfg = json.loads((ROOT / "recipe.json").read_text(encoding="utf-8"))
flag = sys.argv[1] if len(sys.argv) > 1 else ""
if flag not in ("", "--arms=2", "--arms=3", "--arms=4", "--custom"):
    raise SystemExit("Use --arms=2, --arms=3, --arms=4 or --custom")
n = int(flag[-1]) if flag.startswith("--arms=") else 3
custom = n != 3 or flag == "--custom"

def source(name):
    src = (ROOT / "src" / name).read_bytes().decode("utf-8").strip()
    if n != 3 and name in ("splat.vert", "soft.js"):
        if name == "splat.vert":
            old, new = "floor(r*3.)*(TAU/3.)", f"floor(r*{n}.)*(TAU/{n}.)"
        else:
            old, new = "floor(f0*3)*(TAU/3)", f"floor(f0*{n})*(TAU/{n})"
        if src.count(old) != 1:
            raise ValueError("No unique arm parameter in " + name)
        src = src.replace(old, new)
    return src

def data(key):
    return base64.b64encode((ROOT / cfg["art"][key]).read_bytes()).decode("ascii")

def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))

shaders = {s: source(s).replace("#include <projection>", source("project.glsl"), 1)
           for s in cfg["shaders"]}
assets = {key: data(key) for key in cfg["maps"]}
page = source("shell.html").replace("__ICON__", data("icon"))
page = page.replace("/*TYPES*/", "\n".join(map(source, cfg["styles"])), 1)
page = page.replace("/*APP*/", "\n".join(map(source, cfg["scripts"])), 1)
page = page.replace("__SHADERS__", compact(shaders), 1)
page = page.replace("__MAPS__", compact(assets), 1)
raw = page.replace("__POSTER__", "data:image/webp;base64," + data("poster"), 1).encode("utf-8")
digest = hashlib.sha256(raw).hexdigest()
if not custom and (digest != cfg["sha256"] or len(raw) != cfg["bytes"]):
    raise SystemExit("Reference mismatch: " + digest + ". For edits use --custom.")
dest = ROOT / ("custom.html" if flag == "--custom" else "index.html" if n == 3 else f"arms-{n}.html")
if dest.exists() and dest.read_bytes() != raw:
    raise SystemExit(dest.name + " already differs. Preserve your work in a separate folder.")
dest.write_bytes(raw)
print("CUSTOM" if custom else "MATCH", dest.name, len(raw), digest)
