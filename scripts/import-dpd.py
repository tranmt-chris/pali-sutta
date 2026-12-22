#!/usr/bin/env python3
"""Extract a reader-specific CC BY-NC-SA subset of DPD's mobile SQLite release.
Usage: python scripts/import-dpd.py /path/to/dpd-mobile.db
The original DPD database is not committed. Contextual notes are independent.
"""
import argparse
import json
import re
import sqlite3
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "content/word-guide"
EDITORIAL = re.compile(r"^\s*(?:\(repeat three times\)|Meditation of Loving Kindness|May all beings be well and happy\.)\s*$", re.I)
TOKEN = re.compile(r"[^\W\d_]+(?:[’'-]+[^\W\d_]*)*", re.UNICODE)
VERSION = "v0.4.20261124"

def normalize(value):
    return unicodedata.normalize("NFC", value.lower()).replace("ṁ", "ṃ")

def words():
    found = set()
    for category in ("chanting", "dhammapada", "suttas"):
        for path in (ROOT / "content" / category).glob("*.json"):
            data = json.loads(path.read_text())
            for section in data.get("sections", []):
                for line in section.get("pali", "").splitlines():
                    if not EDITORIAL.fullmatch(line):
                        found.update(normalize(m.group()) for m in TOKEN.finditer(line))
    return found

def variants(word):
    w = word.replace("’", "'")
    return list(dict.fromkeys([w, w.strip("'"), w.replace("-", ""), w.replace("-", "").replace("'", "")]))

def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database", type=Path)
    args = parser.parse_args()
    c = sqlite3.connect(f"{args.database.resolve().as_uri()}?mode=ro", uri=True)
    c.row_factory = sqlite3.Row
    contexts = {}
    for line in (DEST / "contextual.tsv").read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        w, meaning, grammar = line.split("\t")
        contexts[normalize(w)] = {"meaning": meaning, "grammar": grammar, "contextual": True}
    output = {}
    entries = {}
    def query(word):
        return c.execute("SELECT headwords, grammar, deconstructor FROM lookup WHERE lookup_key=?", (word,)).fetchone()
    def headword(id):
        id = str(id)
        if id in entries:
            return entries[id]
        r = c.execute("SELECT lemma_1, pos, grammar, meaning_1, meaning_2, meaning_lit, construction, compound_construction FROM dpd_headwords WHERE id=?", (int(id),)).fetchone()
        if not r:
            return None
        meaning = r["meaning_1"] or r["meaning_2"] or r["meaning_lit"]
        if not meaning:
            return None
        e = {"lemma": r["lemma_1"], "pos": r["pos"], "meaning": meaning, "grammar": r["grammar"]}
        if r["construction"] and ("comp" in r["grammar"] or r["pos"] == "sandhi"):
            e["construction"] = r["construction"]
        if r["compound_construction"]:
            e["compound"] = r["compound_construction"]
        entries[id] = e
        return e
    def rank(id, form):
        e = headword(id)
        base = re.sub(r" \d+(?:\.\d+)?$", "", e["lemma"])
        num = re.search(r" (\d+)(?:\.(\d+))?$", e["lemma"])
        return (e["meaning"].startswith("(gram)"), base != form, int(num[1]) if num else 0, int(num[2] or 0) if num else 0)
    unresolved = []
    for w in sorted(words()):
        look = [(v, query(v)) for v in variants(w)]
        direct = next(((v, r) for v, r in look if r and r["headwords"]), None)
        data = dict(contexts.get(w, {}))
        if direct:
            v, r = direct
            ids = [str(id) for id in json.loads(r["headwords"]) if headword(id)]
            # Keep distinct senses, including relevant grammatical and homonymous meanings.
            ids.sort(key=lambda id: rank(id, v))
            seen = set()
            unique = []
            for id in ids:
                entry = entries[id]
                k = (entry["lemma"], entry["meaning"])
                if k not in seen:
                    seen.add(k); unique.append(id)
            if unique:
                data["ids"] = unique
                if v != w.replace("’", "'"):
                    data["matched"] = v
                if r["grammar"]:
                    # Deduplicate form analyses, leaving the lemma-specific POS and grammar with each sense.
                    forms = []
                    for lemma, pos, grammar in json.loads(r["grammar"]):
                        if grammar not in forms:
                            forms.append(grammar)
                    if forms:
                        data["forms"] = forms
        if not data:
            unresolved.append(w)
            continue
        output[w] = data
    if unresolved:
        raise SystemExit(f"{len(unresolved)} forms lack a definition: {unresolved}")
    # A fixed number of small shards permits quick parallel fetching and easily
    # fits GitHub's edit payload limits. Each includes only its referenced records.
    for path in DEST.glob("dpd-*.json"):
        path.unlink()
    forms = list(output)
    paths = []
    size = 300
    for i in range(0, len(forms), size):
        subset = {word: output[word] for word in forms[i:i+size]}
        ids = sorted({id for record in subset.values() for id in record.get("ids", [])})
        path = f"dpd-{i//size+1:02d}.json"
        dump(DEST / path, {"forms": subset, "entries": {id: entries[id] for id in ids}})
        paths.append(path)
    counts = {"total":len(output),"dpd":sum(bool(v.get("ids")) for v in output.values()),"contextual":sum(bool(v.get("contextual")) for v in output.values())}
    dump(DEST / "dpd-index.json", {"version": VERSION, "shards": paths, "counts": counts})
    print(counts, len(entries), "headwords;", len(paths), "shards")

if __name__ == "__main__":
    main()
