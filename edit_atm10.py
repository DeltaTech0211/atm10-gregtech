"""One-off edits to ATM10's own scripts so the Greg Star endgame shows up. Safe to run twice.

ATM10 (without GregTech) removes every Greg Star recipe and hides the item in JEI. With GregTech in, the Greg Star is
made in the Star Forge, so both have to go. Usage: edit_atm10.py <atm10 kubejs dir>
"""
import os
import re
import sys

MARK = "// ATM10+GT: "


def edit(path, pattern, flags=0):
    text = open(path, encoding="utf-8", newline="").read()
    new, n = re.subn("(?m)^" + pattern, lambda m: "".join(MARK + line if line.strip() and not line.lstrip().startswith(MARK) else line
                                               for line in m.group(0).splitlines(True)), text, flags=flags)
    if new != text:
        open(path, "w", encoding="utf-8", newline="").write(new)
    print(f"{os.path.basename(path)}: {n} block(s) commented out")


def main(k):
    # the removals: the two greg_star lines and the compressed-block loop
    edit(os.path.join(k, "server_scripts", "mods", "AllTheTweaks", "Recipes.js"),
         r"[ \t]*allthemods\.remove\(\{output: 'allthetweaks:greg_star(?:_block)?'\}\)\r?\n"
         r"|[ \t]*for\(let i=1; i < 10; i\+\+\)\{\r?\n[ \t]*allthemods\.remove\(\{output: `allthecompressed:greg_star_block_\$\{i\}x`\}\)\}\r?\n")
    edit(os.path.join(k, "client_scripts", "RecipeViewer.js"),
         r"[ \t]*allthemods\.remove\('allthetweaks:greg_star(?:_block)?'\)\r?\n"
         r"|[ \t]*for \(let i = 1; i < 10; i\+\+\) \{\r?\n[ \t]*allthemods\.remove\(`allthecompressed:greg_star_block_\$\{i\}x`\)\r?\n[ \t]*\}\r?\n")


if __name__ == "__main__":
    main(sys.argv[1])
