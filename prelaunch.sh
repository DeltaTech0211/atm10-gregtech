#!/usr/bin/env bash
# Prism pre-launch command for the ATM10 instance: re-applies the GregTech layer and every fix before each launch,
# so updating the modpack in Prism can't undo them. Output goes to prelaunch.log next to this script.
# A non-zero exit makes Prism stop the launch, so a half-applied install never starts.
HERE="$(cd "$(dirname "$0")" && pwd)"
{
    echo "=== $(date '+%Y-%m-%d %H:%M:%S') ${INST_MC_DIR:-default instance}"
    bash "$HERE/install.sh"
} >"$HERE/prelaunch.log" 2>&1
status=$?
[ $status -eq 0 ] || { echo "ATM10 GregTech pre-launch failed, see $HERE/prelaunch.log"; tail -20 "$HERE/prelaunch.log"; }
exit $status
