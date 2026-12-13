#!/usr/bin/env bash
# Run commands in the running ATM10 world through the KubeJS console bridge (overlay/.../zz_console_bridge.js).
# Usage: console.sh "time set day" "say hi"      Prints each command's result and the game's feedback.
set -euo pipefail
A="${INST_MC_DIR:-$APPDATA/PrismLauncher/instances/All the Mods 10 - ATM10/minecraft}"
D="$A/kubejs/console"
LOG="$A/logs/latest.log"
mkdir -p "$D"

seq=$(python -I -c "import json,sys,time
try: print(max(int(json.load(open(sys.argv[1]))['seq']) + 1, int(time.time())))
except Exception: print(int(time.time()))" "$D/in.json")
lines=$(wc -l < "$LOG")
python -I -c "import json,sys; json.dump({'seq': int(sys.argv[1]), 'commands': sys.argv[3:]}, open(sys.argv[2], 'w'))" \
    "$seq" "$D/in.json" "$@"

for _ in $(seq 1 ${CONSOLE_TIMEOUT:-60}); do
    sleep 1
    if python -I -c "import json,sys; sys.exit(0 if json.load(open(sys.argv[1]))['seq'] == int(sys.argv[2]) else 1)" \
        "$D/out.json" "$seq" 2>/dev/null; then
        sleep 1
        tail -n +"$((lines + 1))" "$LOG" | grep -vE "^\s*$" | grep -E "\[console\] >|\[net\.minecraft\.server\.MinecraftServer/\]" \
            | sed -E -e 's/^\[[^]]*\] \[[^]]*\] \[[^]]*\]: //' -e 's/^server_scripts:[^ ]* //' -e 's/^\[console\] //'
        exit 0
    fi
done
echo "no answer from the game after ${CONSOLE_TIMEOUT:-60}s (is the world open?)" >&2
exit 1
