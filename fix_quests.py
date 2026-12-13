"""Fix broken references in ATM10's own quest book (found by audit_quests.py). Safe to run twice.

- Dependencies that name a task instead of a quest (AE2 chapter): point them at the task's quest, or drop them when
  the quest already depends on it.
- Items that Eternal Starlight and Farmer's Delight removed or renamed: Swamp Silver -> Deepsilver, Starlight Mangrove
  -> Banyin/Lunar, farmersdelight:basket -> wooden_basket.
- The Modern Industrialization chapter images ATM10 forgot to ship are copied by install.sh.
Usage: fix_quests.py <quests dir>
"""
import glob
import os
import re
import sys

HEX = r"[0-9A-F]{16}"

ITEM_RENAMES = [
    ("eternal_starlight:swamp_silver_helmet", "eternal_starlight:deepsilver_helmet"),
    ("eternal_starlight:swamp_silver_chestplate", "eternal_starlight:deepsilver_chestplate"),
    ("eternal_starlight:swamp_silver_leggings", "eternal_starlight:deepsilver_leggings"),
    ("eternal_starlight:swamp_silver_boots", "eternal_starlight:deepsilver_boots"),
    ("eternal_starlight:swamp_silver_ingot", "eternal_starlight:deepsilver_ingot"),
    ("eternal_starlight:swamp_silver_block", "eternal_starlight:deepsilver_block"),
    ("eternal_starlight:swamp_silver_sword", "eternal_starlight:deepsilver_sword"),
    ("eternal_starlight:starlight_mangrove_sapling", "eternal_starlight:lunar_sapling"),
    ("eternal_starlight:starlight_mangrove_log", "eternal_starlight:banyin_log"),
    ('"farmersdelight:basket"', '"farmersdelight:wooden_basket"'),
]
LANG_EDITS = [
    ('quest.459BB5B4CDB21773.quest_desc: ["&9Swamp Silver&r is found within the muddy swamps of &5&lEternal Starlight&r."]',
     'quest.459BB5B4CDB21773.quest_desc: ["&9Deepsilver&r is mined from deepsilver ore in &5&lEternal Starlight&r."]'),
    ('quest.459BB5B4CDB21773.title: "&9Swamp Silver Armor"', 'quest.459BB5B4CDB21773.title: "&9Deepsilver Armor"'),
    ('quest.672AC964851832EB.title: "&7Swamp Silver&r"', 'quest.672AC964851832EB.title: "&7Deepsilver&r"'),
]


def read(p):
    return open(p, encoding="utf-8", newline="").read()


def write(p, t):
    open(p, "w", encoding="utf-8", newline="").write(t)


def fix_task_dependencies(text):
    nl = "\r\n" if "\r\n" in text else "\n"
    sec = re.search(rf"^\tquests: \[{nl}(.*?)^\t\]", text, re.M | re.S)
    if not sec:
        return text, 0
    quest_of, quests = {}, set()
    for blk in re.split(rf"^\t\t\{{{nl}", sec.group(1), flags=re.M)[1:]:
        m = re.search(rf'^\t\t\tid: "({HEX})"', blk, re.M)
        if not m:
            continue
        quests.add(m.group(1))
        for tid in re.findall(rf'id: "({HEX})"', blk):
            quest_of.setdefault(tid, m.group(1))
    fixed = 0

    def repl(m):
        nonlocal fixed
        deps = re.findall(rf'"({HEX})"', m.group(0))
        out = []
        for d in deps:
            if d not in quests and d in quest_of:
                d = quest_of[d]
                fixed += 1
            if d not in out:
                out.append(d)
        if out == deps:
            return m.group(0)
        if "\n" not in m.group(0):
            return "dependencies: [" + " ".join(f'"{d}"' for d in out) + "]"
        indent = re.search(r"\n(\t*)\"", m.group(0)).group(1)
        return "dependencies: [" + nl + "".join(f'{indent}"{d}"{nl}' for d in out) + indent[:-1] + "]"

    return re.sub(r"dependencies: \[[^\]]*\]", repl, text), fixed


def main(q):
    deps = items = 0
    for f in glob.glob(os.path.join(q, "chapters", "*.snbt")):
        t = read(f)
        new, n = fix_task_dependencies(t)
        deps += n
        for old, rep in ITEM_RENAMES:
            items += new.count(old)
            new = new.replace(old, rep)
        if new != t:
            write(f, new)
    lang = 0
    # FTB Quests Lang Splitter merges lang/<locale>/chapters/* into lang/<locale>.snbt on load; edit both forms
    for f in [os.path.join(q, "lang", "en_us.snbt")] + glob.glob(os.path.join(q, "lang", "en_us", "chapters", "basic_armor.snbt*")):
        if not os.path.exists(f):
            continue
        t = read(f)
        new = t
        for old, rep in LANG_EDITS:
            lang += new.count(old)
            new = new.replace(old, rep)
        if new != t:
            write(f, new)
    print(f"quest fixes: {deps} task dependencies, {items} item ids, {lang} lang lines")


if __name__ == "__main__":
    main(sys.argv[1])
