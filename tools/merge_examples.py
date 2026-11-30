"""Validate example sentences and merge them into data/examples.json.

Each entry maps a word id to [english, translation]. Both sentences carry one
[...] marker: the English marker holds the word in its base form, and the
translation marker holds the matching meaning.

Usage: python3 tools/merge_examples.py BATCH_JSON [BATCH_JSON ...]
       python3 tools/merge_examples.py --check
"""
import json
import re
import sys
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
MARK = re.compile(r"\[([^\]]+)\]")
ARTICLE = re.compile(r"\b(a|an)\s+\[", re.IGNORECASE)


def problems_for(wid, pair, words):
    out = []
    if wid not in words:
        return [f"{wid}: unknown word id"]
    if not isinstance(pair, list) or len(pair) != 2:
        return [f"{wid}: entry must be [english, translation]"]
    en, ko = pair
    m_en = MARK.findall(en)
    m_ko = MARK.findall(ko)
    if len(m_en) != 1:
        out.append(f"{wid}: english needs exactly one marker, found {len(m_en)}")
    elif m_en[0].lower() != words[wid]["w"].lower():
        out.append(f"{wid}: marker '{m_en[0]}' is not the base form '{words[wid]['w']}'")
    if len(m_ko) != 1:
        out.append(f"{wid}: translation needs exactly one marker, found {len(m_ko)}")
    if ARTICLE.search(en):
        out.append(f"{wid}: article right before the blank gives the answer away")
    n = len(MARK.sub(lambda m: m.group(1), en).split())
    if n < 5 or n > 22:
        out.append(f"{wid}: english has {n} words")
    return out


def main(args):
    words = {w["id"]: w for w in json.loads((APP / "data" / "words.json").read_text(encoding="utf-8"))}
    dest = APP / "data" / "examples.json"
    current = json.loads(dest.read_text(encoding="utf-8"))
    batches = [] if args == ["--check"] else args
    merged = dict(current)
    problems = []
    for path in batches:
        batch = json.loads(Path(path).read_text(encoding="utf-8"))
        for wid, pair in batch.items():
            if wid in current:
                print(f"note: {wid} replaced")
            merged[wid] = pair
    for wid, pair in merged.items():
        problems += problems_for(wid, pair, words)
    if problems:
        print("\n".join(problems))
        sys.exit(1)
    order = sorted(merged, key=lambda k: words[k]["o"])
    body = ",\n".join(f"{json.dumps(k)}: {json.dumps(merged[k], ensure_ascii=False)}" for k in order)
    if batches:
        dest.write_text("{\n" + body + "\n}\n", encoding="utf-8")
    print(f"{len(merged)} examples ({len(merged) - len(current)} new), {len(words) - len(merged)} words still without one")


if __name__ == "__main__":
    main(sys.argv[1:])
