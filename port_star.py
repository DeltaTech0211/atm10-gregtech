"""Adds ATM10: To the Sky's (TeezTech's) singularity quests to ATM10's ATM Star chapter, below the ATM Star, and
makes the ATM Star quest need the Ultimate Singularity and the Ultimate Crafting Table (see overlay/.../atm_star.js).
Usage: port_star.py <TeezTech quests dir> <ATM10 quests dir>. Idempotent."""
import os
import re
import sys

SRC_CHAPTER = "chapter_4_atm_star.snbt"
DST_CHAPTER = "chapter_2_the_star.snbt"
ATM_STAR_QUEST = "05850541675B2493"
ULTIMATE_SINGULARITY = "0E614F2FEE037AEE"
ULTIMATE_TABLE = "1C4CB69B7CDC8D0E"
COMPRESSOR = "15CB91BB82C7AEC0"
Y_OFFSET = 19.0   # ATM10's chapter ends at y=17; TTS's tree starts at y=2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from port_quests import read, write, lang_entries, merge_lang  # noqa: E402


def quest_blocks(text):
    """{quest id: block text} for the top-level quests of a chapter (tab-indented FTB snbt)."""
    body = re.search(r"\n\tquests: \[\r?\n(.*?)\r?\n\t\]", text, re.S).group(1)
    out = {}
    for m in re.finditer(r"(?ms)^\t\t\{\r?\n.*?^\t\t\}", body):
        qid = re.search(r'^\t\t\tid: "([0-9A-F]{16})"', m.group(0), re.M)
        if qid:
            out[qid.group(1)] = m.group(0)
    return out


def main(src, dst):
    s = read(os.path.join(src, "chapters", SRC_CHAPTER))
    dpath = os.path.join(dst, "chapters", DST_CHAPTER)
    d = read(dpath)
    nl = "\r\n" if "\r\n" in d else "\n"

    blocks = quest_blocks(s)
    wanted = [q for q, b in blocks.items() if "extendedcrafting:" in b]
    assert {ULTIMATE_SINGULARITY, ULTIMATE_TABLE, COMPRESSOR} <= set(wanted), wanted

    added = 0
    if f'id: "{ULTIMATE_SINGULARITY}"' not in d:
        new = []
        for q in wanted:
            b = blocks[q].replace("\r\n", "\n")
            # TTS reward tables don't exist in ATM10
            b = re.sub(r"(?ms)^\t\t\trewards: \[.*?^\t\t\t\]\n|^\t\t\trewards: \[\{.*?^\t\t\t\}\]\n", "", b)
            b = re.sub(r"(?m)^(\t\t\ty: )([-\d.]+)d$", lambda m: f"{m.group(1)}{float(m.group(2)) + Y_OFFSET}d", b)
            new.append(b.replace("\n", nl))
        i = re.search(r"\n\tquests: \[\r?\n.*?(\r?\n\t\])", d, re.S).start(1)
        d = d[:i] + nl + nl.join(new) + d[i:]
        added = len(new)

    # the ATM Star quest needs the Ultimate Singularity and the Ultimate Table
    star = quest_blocks(d)[ATM_STAR_QUEST]
    new_star = star
    for dep in (ULTIMATE_SINGULARITY, ULTIMATE_TABLE):
        if f'"{dep}"' not in new_star:
            new_star = re.sub(r"(?m)^(\t\t\tdependencies: \[\r?\n)", rf'\g<1>\t\t\t\t"{dep}"{nl}', new_star, count=1)
    d = d.replace(star, new_star)
    write(dpath, d)

    # lang for the ported quests
    sl = read(os.path.join(src, "lang", "en_us", "chapters", SRC_CHAPTER))
    entries = {k: v for k, v in lang_entries(sl).items() if any(f"quest.{q}." in k for q in wanted)}
    n = merge_lang(os.path.join(dst, "lang", "en_us", "chapter.snbt"), entries)  # goes to the live lang/en_us.snbt
    print(f"atm star: {added} singularity quests added, {n} lang lines merged")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
