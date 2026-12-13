#!/usr/bin/env bash
# Delta's ATM10/GREG project: launch the ATM10 instance straight into a world (default "New World").
# Prism's pre-launch command re-applies install.sh first. Usage: run.sh ["World Name"]
set -euo pipefail
WORLD="${1:-New World}"
PRISM="${PRISM:-$LOCALAPPDATA/Programs/PrismLauncher/prismlauncher.exe}"
taskkill //F //IM javaw.exe >/dev/null 2>&1 || true
taskkill //F //IM prismlauncher.exe >/dev/null 2>&1 || true
sleep 3
"$PRISM" --launch "All the Mods 10 - ATM10" --world "$WORLD" >/dev/null 2>&1 &
disown
echo "launching ATM10 into \"$WORLD\""
