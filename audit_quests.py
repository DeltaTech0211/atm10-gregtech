"""Audit an FTB Quests book for broken references.

Checks, over every chapter file:
  - dependencies that point at no quest (missing, or a task id used by mistake)
  - item tasks/rewards with an empty item (FTB shows them as Air and they can never complete)
  - reward table ids with no reward table file
  - chapter images / texture icons whose PNG exists in no mod jar, the vanilla jar, kubejs/assets or resource pack
  - item, block, fluid and entity ids that aren't registered (needs kubejs/exported/registry_dump.json, written by
    the temporary zz_registry_dump.js when a world loads)
  - quests with no en_us title and no task to borrow one from
Usage: audit_quests.py <instance minecraft dir> [report path]
"""
import glob
import io
import json
import os
import re
import sys
import zipfile
from collections import defaultdict

HEX = r"[0-9A-F]{16}"
TAB = "\t"


def read(p):
    return open(p, encoding="utf-8-sig", errors="replace").read().replace("\r\n", "\n")


def quests_section(t):
    m = re.search(r"^\tquests: \[\n(.*?)^\t\]", t, re.M | re.S)
    return m.group(1) if m else ""


def quest_blocks(t):
    """(quest id, block text) for each quest in a chapter."""
    out = []
    for blk in re.split(r"^\t\t\{\n", quests_section(t), flags=re.M)[1:]:
        m = re.search(rf'^\t\t\tid: "({HEX})"', blk, re.M)
        if m:
            out.append((m.group(1), blk))
    return out


def asset_index(mc):
    """Every assets/<ns>/<path> available: vanilla, mod jars (and nested jars), kubejs/assets, resource packs."""
    have = set()

    def from_zip(z):
        for n in z.namelist():
            if n.startswith("assets/"):
                have.add(n[len("assets/"):])
            elif n.startswith("META-INF/jarjar/") and n.endswith(".jar"):
                try:
                    from_zip(zipfile.ZipFile(io.BytesIO(z.read(n))))
                except Exception:
                    pass

    jars = glob.glob(os.path.join(os.environ.get("APPDATA", ""), "PrismLauncher", "libraries", "com", "mojang",
                                  "minecraft", "1.21.1", "minecraft-1.21.1-client.jar"))
    jars += glob.glob(os.path.join(mc, "mods", "*.jar")) + glob.glob(os.path.join(mc, "resourcepacks", "*.zip"))
    for j in jars:
        try:
            from_zip(zipfile.ZipFile(j))
        except Exception:
            pass
    for base in [os.path.join(mc, "kubejs", "assets")] + glob.glob(os.path.join(mc, "resourcepacks", "*", "assets")):
        for root, _, files in os.walk(base):
            for f in files:
                have.add(os.path.relpath(os.path.join(root, f), base).replace(os.sep, "/"))
    return have


def texture_exists(ref, assets):
    ns, _, path = ref.partition(":")
    if not path:
        ns, path = "minecraft", ns
    path = path if path.endswith(".png") else path + ".png"
    candidates = [f"{ns}/{path}"]
    if not path.startswith("textures/"):
        candidates.append(f"{ns}/textures/{path}")
    return any(c in assets for c in candidates)


def main(mc, report=None):
    q = os.path.join(mc, "config", "ftbquests", "quests")
    chapters = {os.path.basename(f)[:-5]: read(f) for f in glob.glob(os.path.join(q, "chapters", "*.snbt"))}
    tables = {}
    for f in glob.glob(os.path.join(q, "reward_tables", "*.snbt")):
        m = re.search(rf'^\tid: "({HEX})"', read(f), re.M)
        if m:
            tables[m.group(1)] = os.path.basename(f)

    quest_ids = set()
    for t in chapters.values():
        quest_ids |= {qid for qid, _ in quest_blocks(t)}

    problems = defaultdict(list)  # category -> [(chapter, detail)]

    for name, t in sorted(chapters.items()):
        for blk in re.findall(r"dependencies: \[([^\]]*)\]", t):
            for d in re.findall(rf'"({HEX})"', blk):
                if d not in quest_ids:
                    where = [c for c, ct in chapters.items() if f'id: "{d}"' in ct]
                    what = f"a task or other object in {where[0]}" if where else "exists nowhere"
                    problems["dependency on something that isn't a quest"].append((name, f"{d} ({what})"))
        for m in re.finditer(rf'id: "({HEX})"\n\s*item: \{{ \}}', t):
            problems["item task/reward with an empty item (shows as Air)"].append((name, m.group(1)))
        for d in re.findall(r"table_id: (-?\d+)L", t):
            tid = "%016X" % (int(d) & (2 ** 64 - 1))
            if tid not in tables:
                problems["reward table that doesn't exist"].append((name, tid))

    assets = asset_index(mc)
    for name, t in sorted(chapters.items()):
        for ref in set(re.findall(r'image: "([^"]+)"', t)):
            if not texture_exists(ref, assets):
                problems["chapter image texture missing"].append((name, ref))
        for ref in set(re.findall(r'icon: "([^"]+)"', t)):
            if "textures/" in ref and not texture_exists(ref, assets):
                problems["icon texture missing"].append((name, ref))

    dump_path = os.path.join(mc, "kubejs", "exported", "registry_dump.json")
    if os.path.exists(dump_path):
        dump = json.load(open(dump_path, encoding="utf-8"))
        items, entities = set(dump["item"]), set(dump["entity_type"])
        known = items | set(dump["block"]) | set(dump["fluid"])
        for name, t in sorted(chapters.items()):
            for ref in set(re.findall(r'\bid: "([a-z0-9_.\-]+:[a-z0-9_/.\-]+)"', t)):
                if ref not in known and not ref.startswith("ftbquests:"):
                    problems["item/block/fluid that isn't registered"].append((name, ref))
            for ref in set(re.findall(r'\bentity: "([a-z0-9_.\-]+:[a-z0-9_/.\-]+)"', t)):
                if ref not in entities:
                    problems["entity that isn't registered"].append((name, ref))
            for ref in set(re.findall(r"item\(([a-z0-9_.\-]+:[a-z0-9_/.\-]+)\)", t)):
                if ref not in items:
                    problems["item in a smart filter that isn't registered"].append((name, ref))
    else:
        problems["(not checked yet) item ids: no registry dump"].append(("-", dump_path))

    lang = "".join(read(f) for f in glob.glob(os.path.join(q, "lang", "en_us", "**", "*.snbt*"), recursive=True) + glob.glob(os.path.join(q, "lang", "en_us.snbt")))
    titled = set(re.findall(rf"quest\.({HEX})\.title", lang))
    for name, t in sorted(chapters.items()):
        for qid, blk in quest_blocks(t):
            if qid not in titled and TAB * 3 + "tasks:" not in blk:
                problems["quest with no title and no task"].append((name, qid))

    lines = []
    for cat, entries in problems.items():
        lines.append(f"## {cat} ({len(set(entries))})")
        for chap, detail in sorted(set(entries)):
            lines.append(f"  {chap}: {detail}")
    out = "\n".join(lines) if lines else "no problems found"
    print(out)
    if report:
        open(report, "w", encoding="utf-8").write(out + "\n")


if __name__ == "__main__":
    main(*sys.argv[1:3])
