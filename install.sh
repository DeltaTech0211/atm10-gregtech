#!/usr/bin/env bash
# Adds TeezTech's GregTech layer (from the DeltaTech0211/TeezTech fork) to the regular ATM10 Prism instance,
# without TeezTech's skyblock parts (sieving, meshes as sieves, islands, Ex Deorum, SkyBlock Builder).
# Kept: GT geodes (budding GT ores), GeOre budding ores, GT bees (self-breeding + tier gating), Greg Star endgame,
# ATM9's GT multiblocks. Meshes become "lattices" (overlay/). GT's harder vanilla recipes are switched on.
#
# It runs as the instance's Prism pre-launch command (prelaunch.sh), so every launch re-applies everything and a
# modpack update in Prism can't wipe the fixes. Every step is idempotent. Every fix goes in here, never only into
# the instance.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${REPO:-/c/Users/Everett/Projects/TeezTech}"   # clone of the TeezTech fork: kubejs, configs, quests
A="${INST_MC_DIR:-$APPDATA/PrismLauncher/instances/All the Mods 10 - ATM10/minecraft}"
R="$REPO/kubejs"
K="$A/kubejs"
# Node.js runs the helper scripts; full path because Prism may have started before Node was on PATH
NODE="${NODE:-$(command -v node || echo "/c/Program Files/nodejs/node.exe")}"

echo "== mods"
# GTCEu 8 (TeezTech's build), GeOre, and gregsky_compat recompiled for ATM10's FTB Quests (compat-patch/)
for j in "$HERE"/jars/*.jar; do
    cmp -s "$j" "$A/mods/$(basename "$j")" || cp "$j" "$A/mods/"
done
rm -f "$A/mods/gregsky_compat-1.0.0.jar"
# two CC: Tweaked jars crash the game: keep only the newest (TeezTech's Greg Star chain needs CC's computers)
mapfile -t cc < <(ls "$A/mods" | grep -E '^cc-tweaked-.*\.jar$' | sort -V)
for ((i = 0; i < ${#cc[@]} - 1; i++)); do
    mv "$A/mods/${cc[$i]}" "$A/mods/${cc[$i]}.disabled"
    echo "disabled duplicate ${cc[$i]}"
done

echo "== configs"
cp "$REPO/config/gtceu.yaml" "$A/config/gtceu.yaml"
# "a little more difficult": GT's own defaults for vanilla recipes (TeezTech turned them all off), plus hard redstone
for k in hardIronRecipes hardGlassRecipes nerfPaperCrafting hardAdvancedIronRecipes harderCharcoalRecipe \
         flintAndSteelRequireSteel hardRedstoneRecipes; do
    sed -i -E "s/^(  $k:) false/\1 true/" "$A/config/gtceu.yaml"
done
cp "$REPO/config/geore-common.toml" "$REPO/config/geore-client.toml" "$A/config/"
# Extended Crafting (jars/): TTS's 19 singularities for the harder ATM Star (overlay/.../gregsky/atm_star.js)
cp "$REPO/config/extendedcrafting-common.toml" "$A/config/"
mkdir -p "$A/config/extendedcrafting/singularities"
cp "$REPO"/config/extendedcrafting/singularities/*.json "$A/config/extendedcrafting/singularities/"
# c:coal is empty in ATM10, which would make the coal singularity (and so the Ultimate Singularity) uncraftable
sed -i 's|"tag": "c:coal"|"item": "minecraft:coal"|' "$A/config/extendedcrafting/singularities/coal.json"
# AllTheLeaks locks recipe ItemStacks; GT electric items write to theirs and crash the server on world load
sed -i 's/"ingredientDedupe": true/"ingredientDedupe": false/' "$A/config/alltheleaks.json"
"$NODE" "$HERE/merge_configs.js" "$REPO/config/almostunified" "$A/config/almostunified"
"$NODE" "$HERE/ftb_essentials.js" "$A/config/ftbessentials.snbt"

echo "== kubejs scripts"
mkdir -p "$K/startup_scripts/gregsky" "$K/server_scripts/gregsky" "$K/server_scripts/mods/geore"
for f in "$R"/startup_scripts/gregsky/*.js; do
    case "$(basename "$f")" in meshes.js|botanypots_warmup.js) continue ;; esac
    cp "$f" "$K/startup_scripts/gregsky/"
done
for f in aluminium_tags geores pipe_molds recipe_conflicts recipe_copies; do
    cp "$R/server_scripts/gregsky/$f.js" "$K/server_scripts/gregsky/"
done
cp -r "$R/server_scripts/gregsky/atm9" "$K/server_scripts/gregsky/"
# GeOre budding ores (casting recipes, storage block -> shards, drops); georesecondaries.js needs LootJS, not in ATM10
for f in geore geore_shapeless_convert georedrop; do
    cp "$R/server_scripts/mods/geore/$f.js" "$K/server_scripts/mods/geore/"
done
# lattices, and the BiblioWoods loot table that clashes with minecraft:empty once GT is installed
cp -r "$HERE/overlay/kubejs/." "$K/"

echo "== kubejs data"
copy_dir() { mkdir -p "$K/data/$1"; cp -r "$R/data/$1/." "$K/data/$1/"; }
copy_dir gtceu                                    # bee recipes (lattice-gated) and bedrock fluid veins
copy_dir productivebees/productivebees/gtceu       # GT bees self-breed
copy_dir productivebees/recipe/centrifuge/gtceu    # GT comb centrifuging
copy_dir productivebees/recipe/bee_breeding/raw_materials  # platinum/iridium/titanium/tungsten: mixer only
copy_dir kubejs/loot_table/blocks                  # geode loot tables
mi="$K/data/modern_industrialization/recipe/materials"
mkdir -p "$mi/centrifuge" "$mi/electrolyzer"
cp "$R/data/modern_industrialization/recipe/materials/centrifuge/chromium_bee.json" "$mi/centrifuge/"
cp "$R/data/modern_industrialization/recipe/materials/electrolyzer/beryllium_bee.json" "$mi/electrolyzer/"

echo "== kubejs assets"
mkdir -p "$K/assets/gtceu" "$K/assets/teeztech"
cp -r "$R/assets/gtceu/." "$K/assets/gtceu/"
cp -r "$R/assets/teeztech/." "$K/assets/teeztech/"
"$NODE" "$HERE/copy_assets.js" "$R/startup_scripts/gregsky" "$R/assets/kubejs" "$K/assets/kubejs"
# ATM10 ships the MI quest pictures in "ModernIndustrialization"; resource paths must be lowercase, so they never load
D="$K/assets/atm/textures/questpics"
if ls "$D" 2>/dev/null | grep -qx ModernIndustrialization; then
    mv "$D/ModernIndustrialization" "$D/mi_tmp" && mv "$D/mi_tmp" "$D/modernindustrialization"
fi

echo "== ATM10 script edits"
"$NODE" "$HERE/edit_atm10.js" "$K"

echo "== quests"
"$NODE" "$HERE/port_quests.js" "$REPO/config/ftbquests/quests" "$A/config/ftbquests/quests"
"$NODE" "$HERE/fix_quests.js" "$A/config/ftbquests/quests"
"$NODE" "$HERE/port_star.js" "$REPO/config/ftbquests/quests" "$A/config/ftbquests/quests"

echo "done"
