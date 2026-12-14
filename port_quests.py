"""Port TeezTech's GregTech quest chapters (ATM9's GT questline) and the GregStar chapter into ATM10's quest book.

- The 12 GT chapters keep their own chapter group; GregStar joins that group and hangs off ATM10's ATM Star quest.
- Skyblock wording (sieving with meshes) is rewritten for normal GT ore veins.
- Reward tables the chapters use are copied unless ATM10 already has one with the same id.
- Aborts without writing anything if a ported id collides with one of ATM10's.
Quest files are CRLF and are edited as text. Usage: port_quests.py <teeztech quests dir> <atm10 quests dir>
"""
import glob
import os
import re
import sys

GT_GROUP = "1DA67E79B40AB130"
MAIN_GROUP = "2084F3F6FB861C5B"  # ATM10 "Main Questline"
CHAPTERS = ["an_introduction", "steam_age", "low_voltage", "medium_voltage", "high_voltage", "extreme_voltage",
            "insane_voltage", "ludicrous_voltage", "zero_point_module", "ultimate_voltage", "ultra_high_voltage",
            "circuits", "gregstar"]
TEEZ_ATM_STAR_QUEST = "504DEB70D9DAA547"
ATM10_ATM_STAR_QUEST = "05850541675B2493"  # "Chapter 3: The ATM Star", last quest

ORES_INTRO = "GregTech ores generate in big &eveins&r. Look for small ore bits on the surface: they mark a vein below."
ORES_TAIL = ("Each &6Ores&r quest groups the ores that share a GT vein. "
             "They also tend to show up as each other's byproducts in ore processing.")


def ores_desc(where):
    return (f'[\r\n\t\t"{ORES_INTRO}"\r\n\t\t""\r\n\t\t"The ores below come from GregTech\'s &f{where}&r veins."'
            f'\r\n\t\t""\r\n\t\t"{ORES_TAIL}"\r\n\t]')


# (chapter, old, new) applied to chapter lang files
LANG_EDITS = [
    ("an_introduction", re.compile(r'(quest\.072FA02152FBC5B1\.quest_desc: )\[.*?\r?\n\t\]', re.S), r"\g<1>" + ores_desc("Overworld").replace("\\", "\\\\")),
    ("an_introduction", re.compile(r'(quest\.0D20644407244A60\.quest_desc: )\[.*?\r?\n\t\]', re.S), r"\g<1>" + ores_desc("Nether").replace("\\", "\\\\")),
    ("an_introduction", re.compile(r'(quest\.244220A5D9F4C702\.quest_desc: )\[.*?\r?\n\t\]', re.S), r"\g<1>" + ores_desc("End").replace("\\", "\\\\")),
    ("an_introduction", "&6Allthemodium Mesh Ores", "&6Overworld Vein Ores"),
    ("an_introduction", "&3Vibranium Mesh Ores", "&3Nether Vein Ores"),
    ("an_introduction", "&5Unobtainium Mesh Ores", "&5End Vein Ores"),
    ("low_voltage", "You can get Cobaltite by sieving gravel or sand with an &6Allthemodium Mesh&r.",
     "You can find Cobaltite in GregTech veins in the &fOverworld&r."),
    ("medium_voltage", "come from &dberyllium&r: sieve crushed netherrack with a &3Vibranium Mesh&r!",
     "come from &dberyllium&r veins in the &cNether&r!"),
    ("insane_voltage", "The raw ores come from sieving &ecrushed end stone&r with an &5Unobtainium Mesh&r, alongside Lithium.",
     "The ores come from GregTech veins in &eThe End&r, alongside Lithium."),
]
# quest icons that showed the meshes
CHAPTER_EDITS = [
    ("an_introduction", 'id: "kubejs:allthemodium_mesh"', 'id: "minecraft:stone"'),
    ("an_introduction", 'id: "kubejs:vibranium_mesh"', 'id: "minecraft:netherrack"'),
    ("an_introduction", 'id: "kubejs:unobtainium_mesh"', 'id: "minecraft:end_stone"'),
    ("gregstar", 'group: "029264819125415F"', f'group: "{GT_GROUP}"'),
    ("gregstar", f'"{TEEZ_ATM_STAR_QUEST}"', f'"{ATM10_ATM_STAR_QUEST}"'),
    # GregStar was chapter 5 of TeezTech's main questline; here it follows Ultra High Voltage (10), before Milestones
    ("gregstar", re.compile(r"^\torder_index: \d+", re.M), "\torder_index: 11"),
]
# lang values that differ from TeezTech's
LANG_OVERRIDES = {"chapter.3202C575456F57D2.title": '"The GregStar"'}


def read(path):
    return open(path, encoding="utf-8", newline="").read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8", newline="").write(text)


def hex_ids(text):
    return set(re.findall(r'\bid: "([0-9A-F]{16})"', text))


def lang_entries(text):
    """Top-level entries of an FTB lang .snbt: {key: full entry text including the trailing newline}."""
    out = {}
    # a value is a multi-line list ("[" then a newline, closed by a "\t]" line) or the rest of the line
    for m in re.finditer(r'^\t([^\s:]+): (?:\[\r?\n.*?\r?\n\t\]|[^\r\n]*)\r?\n', text, re.S | re.M):
        out[m.group(1)] = m.group(0)
    return out


def merge_lang(path, entries):
    """Add missing keys and apply LANG_OVERRIDES. FTB Quests Lang Splitter merges lang/<locale>/** into
    lang/<locale>.snbt on load (renaming the sources to *_merged), so once that file exists it is the live one."""
    live = os.path.join(os.path.dirname(os.path.dirname(path)), "en_us.snbt")
    if os.path.exists(live):
        path = live
    text = read(path) if os.path.exists(path) else "{\r\n}\r\n"
    nl = "\r\n" if "\r\n" in text else "\n"
    entries = {k: (f"\t{k}: {LANG_OVERRIDES[k]}\n" if k in LANG_OVERRIDES else v) for k, v in entries.items()}
    entries = {k: v.replace("\r\n", "\n").replace("\n", nl) for k, v in entries.items()}
    have = lang_entries(text)
    changed = 0
    for k in LANG_OVERRIDES:
        if k in have and k in entries and have[k] != entries[k]:
            text = text.replace(have[k], entries[k])
            changed += 1
    add = "".join(v for k, v in entries.items() if k not in have)
    if add or changed:
        i = text.rindex("}")
        text = text[:i] + add + text[i:]
        write(path, text)
    return len(add.splitlines()) + changed


def apply(text, old, new, what):
    if isinstance(old, re.Pattern):
        new_text, n = old.subn(new, text)
    else:
        n = text.count(old)
        new_text = text.replace(old, new)
    if n == 0 and new not in text:
        print(f"  WARNING: edit not applied in {what}: {old if isinstance(old, str) else old.pattern[:40]}")
    return new_text


def main(src, dst):
    # ids already in ATM10
    atm_ids = set()
    for f in glob.glob(os.path.join(dst, "**", "*.snbt"), recursive=True):
        if os.sep + "lang" + os.sep not in f:
            atm_ids |= hex_ids(read(f))

    ported = {c: read(os.path.join(src, "chapters", c + ".snbt")) for c in CHAPTERS}
    already = [c for c in CHAPTERS if os.path.exists(os.path.join(dst, "chapters", c + ".snbt"))]
    own_ids = set()
    for c in CHAPTERS:
        if c not in already:
            own_ids |= hex_ids(ported[c])
    clash = own_ids & atm_ids
    if clash:
        sys.exit(f"quest id collision with ATM10, nothing written: {sorted(clash)[:20]}")

    # reward tables
    used = set()
    for t in ported.values():
        used |= {"%016X" % (int(d) & (2 ** 64 - 1)) for d in re.findall(r"table_id: (-?\d+)L", t)}
    tables = {}
    for f in glob.glob(os.path.join(src, "reward_tables", "*.snbt")):
        m = re.search(r'^\tid: "([0-9A-F]{16})"', read(f), re.M)
        if m and m.group(1) in used:
            tables[m.group(1)] = f
    copied_tables = []
    for tid, f in tables.items():
        if tid in atm_ids:
            continue  # ATM10 has this table already (common, epic, legendary)
        out = os.path.join(dst, "reward_tables", os.path.basename(f))
        if os.path.exists(out) and tid not in hex_ids(read(out)):
            out = out.replace(".snbt", "_gt.snbt")
        write(out, read(f))
        copied_tables.append(tid)

    # chapters
    for c, text in ported.items():
        for chap, old, new in CHAPTER_EDITS:
            if chap == c:
                text = apply(text, old, new, f"chapters/{c}")
        write(os.path.join(dst, "chapters", c + ".snbt"), text)

    # chapter group
    groups_path = os.path.join(dst, "chapter_groups.snbt")
    groups = read(groups_path)
    nl = "\r\n" if "\r\n" in groups else "\n"
    entry = f'\t\t{{ id: "{GT_GROUP}" }}' + nl
    # the GregTech group goes right after ATM10's Main Questline group
    new = groups.replace(entry, "")
    main = new.find(f'{{ id: "{MAIN_GROUP}" }}')
    if main < 0:
        i = new.rindex("]")
        j = new.rindex(nl, 0, i) + len(nl)
    else:
        j = new.index(nl, main) + len(nl)
    new = new[:j] + entry + new[j:]
    if new != groups:
        write(groups_path, new)

    # lang (en_us; other languages fall back to it)
    sl, dl = os.path.join(src, "lang", "en_us"), os.path.join(dst, "lang", "en_us")
    for c in CHAPTERS:
        text = read(os.path.join(sl, "chapters", c + ".snbt"))
        for chap, old, new in LANG_EDITS:
            if chap == c:
                text = apply(text, old, new, f"lang/{c}")
        write(os.path.join(dl, "chapters", c + ".snbt"), text)
    chapter_ids = [re.search(r'^\tid: "([0-9A-F]{16})"', ported[c], re.M).group(1) for c in CHAPTERS]
    src_chapter_lang = lang_entries(read(os.path.join(sl, "chapter.snbt")))
    n = merge_lang(os.path.join(dl, "chapter.snbt"),
                   {k: v for k, v in src_chapter_lang.items() if k.split(".")[1] in chapter_ids})
    n += merge_lang(os.path.join(dl, "chapter_group.snbt"),
                    {k: v for k, v in lang_entries(read(os.path.join(sl, "chapter_group.snbt"))).items() if GT_GROUP in k})
    rt_src = os.path.join(sl, "reward_table.snbt")
    if os.path.exists(rt_src):
        n += merge_lang(os.path.join(dl, "reward_table.snbt"),
                        {k: v for k, v in lang_entries(read(rt_src)).items() if k.split(".")[1] in copied_tables})
    print(f"quests: {len(CHAPTERS)} chapters, {len(copied_tables)} reward tables copied, {n} lang lines merged")


if __name__ == "__main__":
    main(*sys.argv[1:3])
