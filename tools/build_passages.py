"""Build data/passages.json from a source file of passages.

Each source passage has an id, an English text with target tokens, and a
translation. A token is written as [surface] when the surface is the word id
itself (case-insensitive), or [surface|id] when the surface is an inflected
form. The list of target ids is derived from the tokens.

Usage: python3 tools/build_passages.py SOURCE_JSON
"""
import json
import re
import sys
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
TOKEN = re.compile(r"\[([^\]|]+)(?:\|([^\]]+))?\]")


def main(src_path):
    words = json.loads((APP / "data" / "words.json").read_text(encoding="utf-8"))
    known = {w["id"] for w in words}
    src = json.loads(Path(src_path).read_text(encoding="utf-8"))
    out = []
    problems = []
    seen_ids = set()
    for p in src:
        pid = p["id"]
        if pid in seen_ids:
            problems.append(f"{pid}: duplicate passage id")
        seen_ids.add(pid)
        ids = []
        for m in TOKEN.finditer(p["en"]):
            surface, wid = m.group(1), m.group(2)
            wid = (wid or surface).lower()
            if wid not in known:
                problems.append(f"{pid}: unknown word id '{wid}' (surface '{surface}')")
                continue
            if wid not in ids:
                ids.append(wid)
        if "[" in TOKEN.sub("", p["en"]) or "]" in TOKEN.sub("", p["en"]):
            problems.append(f"{pid}: stray bracket")
        words_n = len(TOKEN.sub(lambda m: m.group(1), p["en"]).split())
        out.append({"id": pid, "ids": ids, "en": p["en"], "ko": p["ko"]})
        print(f"{pid}: {len(ids)} targets, {words_n} words")
    if problems:
        print("\n".join(problems))
        sys.exit(1)
    dest = APP / "data" / "passages.json"
    dest.write_text(json.dumps(out, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    print(f"wrote {len(out)} passages to {dest}")


if __name__ == "__main__":
    main(sys.argv[1])
