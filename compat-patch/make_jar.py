"""Build gregsky_compat-1.0.0-atm10.jar: TeezTech's gregsky_compat with FTBQRepairQuestsMixin recompiled for
FTB Quests 2101.1.40 (compat-patch/src). Usage: make_jar.py <original jar> <compiled classes dir> <output jar> (jars/gregsky_compat-1.0.0-atm10.jar)"""
import os
import sys
import zipfile

src, classes, out = sys.argv[1:4]
replaced = {}
for root, _, files in os.walk(classes):
    for f in files:
        p = os.path.join(root, f)
        replaced[os.path.relpath(p, classes).replace(os.sep, "/")] = open(p, "rb").read()
zi = zipfile.ZipFile(src)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zo:
    for it in zi.infolist():
        zo.writestr(it, replaced.pop(it.filename, None) or zi.read(it.filename))
if replaced:
    sys.exit(f"classes not in the original jar: {list(replaced)}")
print("built", out)
