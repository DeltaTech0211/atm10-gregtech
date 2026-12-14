#!/usr/bin/env bash
# Run commands in the running ATM10 world through the KubeJS console bridge (overlay/.../zz_console_bridge.js).
# Usage: console.sh "time set day" "say hi"      Prints each command's result and the game's feedback.
set -euo pipefail
A="${INST_MC_DIR:-$APPDATA/PrismLauncher/instances/All the Mods 10 - ATM10/minecraft}"
D="$A/kubejs/console"
LOG="$A/logs/latest.log"
NODE="${NODE:-$(command -v node || echo "/c/Program Files/nodejs/node.exe")}"
mkdir -p "$D"

# seq: a Unix timestamp, above the last request's (the bridge never replays requests older than its start)
seq=$("$NODE" -e '
const fs = require("fs"); const now = Math.floor(Date.now() / 1000)
let last = 0; try { last = Number(JSON.parse(fs.readFileSync(process.argv[1], "utf8")).seq) + 1 } catch (e) {}
console.log(Math.max(last || 0, now))' "$D/in.json")
lines=$(wc -l < "$LOG")
"$NODE" -e '
const [file, seq, ...commands] = process.argv.slice(1)
require("fs").writeFileSync(file, JSON.stringify({ seq: Number(seq), commands }))' "$D/in.json" "$seq" "$@"

for _ in $(seq 1 ${CONSOLE_TIMEOUT:-60}); do
    sleep 1
    if "$NODE" -e '
try { process.exit(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).seq === Number(process.argv[2]) ? 0 : 1) }
catch (e) { process.exit(1) }' "$D/out.json" "$seq"; then
        sleep 1
        tail -n +"$((lines + 1))" "$LOG" | grep -vE "^\s*$" | grep -E "\[console\] >|\[net\.minecraft\.server\.MinecraftServer/\]" \
            | sed -E -e 's/^\[[^]]*\] \[[^]]*\] \[[^]]*\]: //' -e 's/^server_scripts:[^ ]* //' -e 's/^\[console\] //'
        exit 0
    fi
done
echo "no answer from the game after ${CONSOLE_TIMEOUT:-60}s (is the world open?)" >&2
exit 1
