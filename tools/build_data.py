"""Build data/words.json for the app from the two exam-frequency word lists.

Inputs (JSON arrays extracted from the earlier study pages):
  srcdata/binchul_data.json  - frequent words (tier 1)
  srcdata/hardest_data.json  - hardest words (tier 2)
Output:
  app/data/words.json
"""
import json
import re
import sys
from pathlib import Path

import cmudict
from wordfreq import zipf_frequency

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "srcdata"
OUT = ROOT / "app" / "data" / "words.json"

POS_MAP = {"v.": "v", "n.": "n", "adj.": "a", "adv.": "d", "conj.": "c", "prep.": "p"}

VOWELS = {
    "AA": ("ɑː", "ɑː"),
    "AE": ("æ", "æ"),
    "AH": ("ʌ", "ə"),
    "AO": ("ɔː", "ɔː"),
    "AW": ("aʊ", "aʊ"),
    "AY": ("aɪ", "aɪ"),
    "EH": ("e", "ɪ"),
    "ER": ("ɜːr", "ər"),
    "EY": ("eɪ", "eɪ"),
    "IH": ("ɪ", "ɪ"),
    "IY": ("iː", "i"),
    "OW": ("oʊ", "oʊ"),
    "OY": ("ɔɪ", "ɔɪ"),
    "UH": ("ʊ", "ʊ"),
    "UW": ("uː", "u"),
}
CONS = {
    "B": "b", "CH": "tʃ", "D": "d", "DH": "ð", "F": "f", "G": "ɡ",
    "HH": "h", "JH": "dʒ", "K": "k", "L": "l", "M": "m", "N": "n",
    "NG": "ŋ", "P": "p", "R": "r", "S": "s", "SH": "ʃ", "T": "t",
    "TH": "θ", "V": "v", "W": "w", "Y": "j", "Z": "z", "ZH": "ʒ",
}
ONSETS = {
    ("P", "L"), ("P", "R"), ("B", "L"), ("B", "R"), ("T", "R"), ("D", "R"),
    ("K", "L"), ("K", "R"), ("G", "L"), ("G", "R"), ("F", "L"), ("F", "R"),
    ("TH", "R"), ("SH", "R"), ("S", "P"), ("S", "T"), ("S", "K"), ("S", "M"),
    ("S", "N"), ("S", "L"), ("S", "W"), ("T", "W"), ("K", "W"), ("D", "W"),
    ("P", "Y"), ("B", "Y"), ("F", "Y"), ("K", "Y"), ("M", "Y"), ("V", "Y"), ("HH", "Y"),
}
ONSETS3 = {("S", "T", "R"), ("S", "P", "R"), ("S", "K", "R"), ("S", "P", "L"), ("S", "K", "W")}

CMU = cmudict.dict()


def arpabet_to_ipa(phones):
    """Convert one CMU pronunciation to IPA with stress marks before the syllable onset."""
    units = []
    for ph in phones:
        m = re.match(r"([A-Z]+)(\d)?", ph)
        base, stress = m.group(1), m.group(2)
        units.append((base, stress))
    out = []
    i = 0
    vowel_idx = [k for k, (b, s) in enumerate(units) if s is not None]
    marks = {}
    prev_v = -1
    for vi in vowel_idx:
        base, stress = units[vi]
        if stress in ("1", "2") and len(vowel_idx) > 1:
            cons = list(range(prev_v + 1, vi))
            onset_len = 0
            if len(cons) >= 3 and tuple(units[c][0] for c in cons[-3:]) in ONSETS3:
                onset_len = 3
            elif len(cons) >= 2 and tuple(units[c][0] for c in cons[-2:]) in ONSETS:
                onset_len = 2
            elif len(cons) >= 1:
                onset_len = 1
            if prev_v == -1:
                onset_len = len(cons)
            pos = vi - onset_len
            marks[pos] = "ˈ" if stress == "1" else "ˌ"
        prev_v = vi
    primary = [k for k, v in marks.items() if v == "ˈ"]
    if primary:
        first_primary = min(primary)
        keep = {}
        for k, v in marks.items():
            if v == "ˈ":
                keep[k] = v
            elif k < first_primary:
                vowels_between = sum(1 for vi in vowel_idx if k < vi < first_primary)
                if vowels_between >= 1:
                    keep[k] = v
        marks = keep
    for k, (base, stress) in enumerate(units):
        if k in marks:
            out.append(marks[k])
        if stress is not None:
            v = VOWELS.get(base)
            out.append(v[0] if stress in ("1", "2") else v[1])
        else:
            out.append(CONS.get(base, ""))
    s = "".join(out)
    if len(vowel_idx) <= 1:
        s = s.replace("ˈ", "").replace("ˌ", "")
    return s


def ipa_for(word):
    prons = CMU.get(word.lower())
    if not prons:
        return ""
    return arpabet_to_ipa(prons[0])


def split_affix(base, form):
    """Return (pre, stem, suf) so that the shared part with the base word is the stem."""
    b, f = base.lower(), form.lower()
    if f.endswith(b) and len(f) > len(b):
        return form[: len(f) - len(b)], form[len(f) - len(b):], ""
    k = 0
    while k < min(len(b), len(f)) and b[k] == f[k]:
        k += 1
    if k >= 3:
        return "", form[:k], form[k:]
    for size in range(min(len(b), len(f)), 2, -1):
        piece = b[:size]
        idx = f.find(piece)
        if idx > 0:
            return form[:idx], form[idx: idx + size], form[idx + size:]
    return "", form, ""


def meaning_terms(meaning):
    text = re.sub(r"\([^)]*\)", " ", meaning)
    parts = re.split(r"[,/;]", text)
    terms = set()
    for p in parts:
        t = re.sub(r"\s+", " ", p).strip()
        t = t.lstrip("~").strip()
        if len(t) >= 2:
            terms.add(t)
    return terms


def slug(word, used):
    s = re.sub(r"[^a-z0-9]+", "-", word.lower()).strip("-")
    base, n = s, 2
    while s in used:
        s = f"{base}-{n}"
        n += 1
    used.add(s)
    return s


def main():
    tiers = [(json.load(open(SRC / "binchul_data.json", encoding="utf-8")), 1),
             (json.load(open(SRC / "hardest_data.json", encoding="utf-8")), 2)]
    rows = []
    used = set()
    for data, tier in tiers:
        for d in data:
            w = d["w"].strip()
            zipf = zipf_frequency(w, "en")
            rows.append({
                "id": slug(w, used),
                "w": w,
                "pos": POS_MAP.get(d["pos"], d["pos"].rstrip(".")),
                "m": d["m"].strip(),
                "ipa": ipa_for(w),
                "p": d["p"],
                "pm": d["pm"],
                "pe": d["pe"],
                "ex": len(d.get("c", [])),
                "src": d["src"][:3],
                "t": tier,
                "z": round(zipf, 2),
                "fam": [
                    dict(zip(("pre", "stem", "suf"), split_affix(w, f["f"])),
                         w=f["f"], pos=POS_MAP.get(f["pos"], f["pos"].rstrip(".")), m=f["m"].strip(), p=f.get("p", 0))
                    for f in d.get("fam", [])
                ],
            })

    # Difficulty band: quintiles of a score that favours rarer words and the hardest list.
    scores = sorted(r["z"] - 0.35 * (r["t"] - 1) for r in rows)
    n = len(scores)
    cuts = [scores[int(n * q / 6)] for q in range(1, 6)]
    for r in rows:
        sc = r["z"] - 0.35 * (r["t"] - 1)
        band = 6
        for i, c in enumerate(reversed(cuts)):
            if sc >= c:
                band = i + 1
                break
        r["b"] = band

    # Similar words: same part of speech and at least one identical meaning term.
    terms = {r["id"]: meaning_terms(r["m"]) for r in rows}
    by_term = {}
    for r in rows:
        for t in terms[r["id"]]:
            by_term.setdefault((r["pos"], t), []).append(r["id"])
    for r in rows:
        sims = {}
        for t in terms[r["id"]]:
            for other in by_term.get((r["pos"], t), []):
                if other != r["id"]:
                    sims[other] = sims.get(other, 0) + 1
        ranked = sorted(sims.items(), key=lambda kv: (-kv[1], kv[0]))
        r["syn"] = [k for k, _ in ranked[:3]]

    # Master order: most frequent first (passages, then exams covered, then tier).
    rows.sort(key=lambda r: (-r["p"], -r["ex"], r["t"], r["w"]))
    for i, r in enumerate(rows):
        r["o"] = i

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(rows, fh, ensure_ascii=False, separators=(",", ":"))
    missing_ipa = [r["w"] for r in rows if not r["ipa"]]
    with_syn = sum(1 for r in rows if r["syn"])
    print(f"words={len(rows)} bytes={OUT.stat().st_size} no_ipa={len(missing_ipa)} with_syn={with_syn}")
    print("bands", {b: sum(1 for r in rows if r["b"] == b) for b in range(1, 7)})
    print("no ipa sample", missing_ipa[:25])


if __name__ == "__main__":
    sys.exit(main())
