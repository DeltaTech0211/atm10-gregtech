"""Copy the kubejs: assets for items and blocks the gregsky startup scripts register, and merge their lang keys.

Files ATM10 already has are never overwritten. Usage: copy_assets.py <gregsky startup dir> <src assets/kubejs> <dst>
"""
import json
import os
import re
import shutil
import sys

LATTICES = {
    "allthemodium_mesh": "Allthemodium Lattice",
    "vibranium_mesh": "Vibranium Lattice",
    "unobtainium_mesh": "Unobtainium Lattice",
}


def registered_ids(startup_dir):
    text = "".join(open(os.path.join(startup_dir, f), encoding="utf-8").read() for f in os.listdir(startup_dir))
    ids = set(re.findall(r"\.create(?:Custom)?\(\s*[\"'`]([a-z0-9_]+)[\"'`]", text))
    geores = re.findall(r'\[\s*"([a-z_]+)",\s*"(?:allthemodium|vibranium|unobtainium)"\s*\]', text)
    for m in geores:
        ids |= {f"budding_{m}", f"small_{m}_bud", f"medium_{m}_bud", f"large_{m}_bud", f"{m}_cluster", f"{m}_shard"}
    return ids | set(LATTICES)


def main(startup_dir, src, dst):
    ids = registered_ids(startup_dir)
    copied = 0
    for root, _, files in os.walk(src):
        rel_root = os.path.relpath(root, src)
        if rel_root.startswith("lang"):
            continue
        for f in files:
            stem = f.split(".")[0]
            # mesh textures live in textures/item/mesh/<id>.png
            if stem not in ids:
                continue
            out = os.path.join(dst, rel_root, f)
            if os.path.exists(out):
                continue
            os.makedirs(os.path.dirname(out), exist_ok=True)
            shutil.copy2(os.path.join(root, f), out)
            copied += 1

    lang_src = json.load(open(os.path.join(src, "lang", "en_us.json"), encoding="utf-8-sig"))
    lang_path = os.path.join(dst, "lang", "en_us.json")
    lang = json.load(open(lang_path, encoding="utf-8-sig")) if os.path.exists(lang_path) else {}
    added = 0
    for k, v in lang_src.items():
        parts = k.split(".")
        if len(parts) >= 3 and parts[1] == "kubejs" and parts[2] in ids and k not in lang:
            lang[k] = v
            added += 1
    for id_, name in LATTICES.items():
        lang[f"item.kubejs.{id_}"] = name
    os.makedirs(os.path.dirname(lang_path), exist_ok=True)
    with open(lang_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(lang, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print(f"assets: {len(ids)} ids, {copied} files copied, {added} lang keys added")


if __name__ == "__main__":
    main(*sys.argv[1:4])
