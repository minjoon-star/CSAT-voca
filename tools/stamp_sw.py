"""Refresh the service worker's asset list and version.

The version is a short hash of every cached file, so any change to the app or
its data makes installed copies download the new files on their next launch.

Usage: python3 tools/stamp_sw.py
"""
import hashlib
import re
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
INCLUDE = ["index.html", "manifest.webmanifest", "css", "js", "data", "fonts", "icons"]


def collect():
    files = []
    for item in INCLUDE:
        p = APP / item
        if p.is_file():
            files.append(p)
        else:
            files += sorted(x for x in p.rglob("*") if x.is_file() and not x.name.startswith("."))
    return files


def main():
    files = collect()
    h = hashlib.sha256()
    for f in files:
        h.update(str(f.relative_to(APP)).encode())
        h.update(f.read_bytes())
    version = h.hexdigest()[:10]
    assets = ["./"] + [str(f.relative_to(APP)) for f in files]
    sw_path = APP / "sw.js"
    sw = sw_path.read_text(encoding="utf-8")
    listing = "const ASSETS = [\n" + "".join(f"  '{a}',\n" for a in assets) + "];"
    sw = re.sub(r"const ASSETS = \[.*?\];", listing, sw, flags=re.S)
    sw = re.sub(r"const VERSION = '[^']*';", f"const VERSION = '{version}';", sw)
    sw_path.write_text(sw, encoding="utf-8")
    size = sum(f.stat().st_size for f in files)
    print(f"version {version}, {len(assets)} assets, {size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
