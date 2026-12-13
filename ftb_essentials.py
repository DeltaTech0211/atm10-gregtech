"""Owner's FTB Essentials settings: no /rtp or /back cooldown, /back any time (not only after dying), 50 homes.
Usage: ftb_essentials.py <instance>/minecraft/config/ftbessentials.snbt"""
import re
import sys

# (section under "teleportation", key, value)
SETTINGS = [
    ("rtp", "cooldown", "0"),
    ("back", "cooldown", "0"),
    ("back", "only_on_death", "false"),
    ("back", "max", "100"),       # teleport history: how many /back steps you can take
    ("home", "max", "50"),
]


def main(path):
    text = open(path, encoding="utf-8", newline="").read()
    new = text
    for section, key, value in SETTINGS:
        # the section block: "\t\t<section>: {" up to its closing "\t\t}" line
        m = re.search(rf"(?m)^\t\t{section}: \{{.*?^\t\t\}}", new, re.S)
        if not m:
            sys.exit(f"ftbessentials: section {section} not found")
        block, n = re.subn(rf"(?m)^(\t\t\t{key}: )\S+", rf"\g<1>{value}", m.group(0))
        if n != 1:
            sys.exit(f"ftbessentials: {section}.{key} not found")
        new = new[:m.start()] + block + new[m.end():]
    if new != text:
        open(path, "w", encoding="utf-8", newline="").write(new)
    print(f"ftbessentials: {'updated' if new != text else 'already set'}")


if __name__ == "__main__":
    main(sys.argv[1])
