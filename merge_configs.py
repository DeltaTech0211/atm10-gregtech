"""Merge TeezTech's GregTech-specific Almost Unified settings into ATM10's, key by key.

Only GT entries are taken: the aluminium/aluminum tag substitutions, gtceu ignored items and gtceu priority
overrides. ATM10's other settings are left as they are. Usage: merge_configs.py <teeztech au dir> <atm10 au dir>
"""
import json
import os
import re
import sys


def load(path):
    text = open(path, encoding="utf-8-sig").read()
    text = re.sub(r"^\s*//.*$", "", text, flags=re.M)
    return json.loads(text)


def save(path, data):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, indent=2)
        f.write("\n")


def main(src, dst):
    # tags.json: GT spells it aluminium
    s, d = load(os.path.join(src, "tags.json")), load(os.path.join(dst, "tags.json"))
    subs = d.setdefault("tag_substitutions", {})
    for k, v in s.get("tag_substitutions", {}).items():
        if "alumin" in k:
            subs[k] = v
    save(os.path.join(dst, "tags.json"), d)

    # unification/materials.json: GT items AU must leave alone, and GT as the preferred source for some tags
    p = os.path.join("unification", "materials.json")
    s, d = load(os.path.join(src, p)), load(os.path.join(dst, p))
    ignored = d.setdefault("ignored_items", [])
    for item in s.get("ignored_items", []):
        if item.startswith("gtceu:") and item not in ignored:
            ignored.append(item)
    overrides = d.setdefault("priority_overrides", {})
    for k, v in s.get("priority_overrides", {}).items():
        if v == "gtceu":
            overrides[k] = v
    save(os.path.join(dst, p), d)
    print(f"almostunified: {len(subs)} substitutions, {len(overrides)} priority overrides")


if __name__ == "__main__":
    main(*sys.argv[1:3])
