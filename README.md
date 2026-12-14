# Delta's ATM10/GREG project

Adds GregTech CEu Modern to a regular **All the Mods 10** Prism instance, using the GregTech layer from
[TeezTech](https://github.com/DeltaTech0211/TeezTech) (ATM10 *To the Sky* + GregTech) without its skyblock parts.

> **Private.** The jars and most TeezTech/ATM scripts this pulls in are All Rights Reserved. Keep this repo private.

## Running it

`bash run.sh` launches the instance straight into **New World** (`bash run.sh "Other World"` for another one).
It closes a running game first.

## Console (singleplayer RCON stand-in)

`bash console.sh "time set day" "locate structure minecraft:village_plains"` runs commands in the open world as the
server and prints the game's replies. It goes through `overlay/kubejs/server_scripts/zz_console_bridge.js`, which
reads `kubejs/console/in.json` once a second and writes `out.json`. Files only, nothing listens on the network.

## How it's applied

`prelaunch.sh` is the instance's **Prism pre-launch command**, so every press of Play re-applies everything before
Minecraft starts (about 2 s). Updating the modpack in Prism can't undo the changes: the next launch puts them back.
Output goes to `prelaunch.log`; if it fails, Prism stops the launch.

Prism setting (Edit Instance → Settings → Custom commands):

```
"C:/Program Files/Git/bin/bash.exe" "C:/Users/Everett/Projects/atm10-gregtech/prelaunch.sh"
```

`install.sh` does the work, with helper scripts in JavaScript run by Node.js (`C:/Program Files/nodejs`, no npm packages). It reads TeezTech's scripts, configs and quests from a clone of the fork
(`REPO`, default `C:/Users/Everett/Projects/TeezTech`). Every step is idempotent.

## What it changes

- **Mods** (`jars/`): GTCEu 8 (TeezTech's build), GeOre, and TeezTech's `gregsky_compat` fix-up mod with its quest
  repair recompiled for ATM10's FTB Quests (`compat-patch/`). Duplicate CC: Tweaked jars: only the newest stays.
- **GregTech content:** ATM9's GT multiblocks and the Greg Star endgame, 17 budding GT ore geodes, GeOre budding
  ores, GT bees (self-breeding, tier-gated), Mekanism processing for GT ores.
- **Skyblock parts left out:** sieving, Ex Deorum, islands, SkyBlock Builder. The Allthemodium, Vibranium and
  Unobtainium sieve meshes become **Lattices** (same item IDs), made in a GT assembler at LV, HV and EV. They gate
  the geodes and bees like the meshes did.
- **Harder:** GregTech's hard vanilla recipes are on (iron, glass, paper, charcoal, flint and steel, redstone).
- **Quests:** the GregTech chapter group (Getting Started → UHV, The GregStar, Milestones), reworded for normal ore
  veins. The GregStar follows ATM10's ATM Star quest.
- **ATM Star (harder, mixed):** Extended Crafting (`jars/`) adds TTS's 19 singularities (25,000 of a material each in
  the Quantum Compressor). The ATM Star is TTS's 9x9 Ultimate Table recipe: 8 singularities and the Ultimate
  Singularity (all 19), with ATM10's heavier parts in place of plain metal blocks, plus the Patrick Star, creative
  essence and Dimensional Seed (`overlay/kubejs/server_scripts/gregsky/atm_star.js`). ATM10's plain Star Altar route is
  gone; its fragment route also needs the Ultimate Singularity. `port_star.js` adds TTS's singularity quests under the
  ATM Star quest, which now depends on them. The coal singularity uses `minecraft:coal` (`c:coal` is empty here).
- **Quest book order:** the GregTech group comes right after Main Questline.
- **ATM10 edits:** Greg Star recipes and JEI entry unhidden.

## Fixes for crashes and broken things

| Problem | Fix |
|---|---|
| BiblioWoods ships a GT-only `minecraft:empty` loot table that clashes with vanilla's: crash on world load | `overlay/kubejs/data/minecraft/loot_table/empty.json` disables it |
| AllTheLeaks' `ingredientDedupe` locks recipe items; GT battery recipes write to theirs: server crash | `ingredientDedupe: false` (TeezTech does the same) |
| `gregsky_compat` calls `Chapter.getFilename()`, private in FTB Quests 2101.1.40: server crash | mixin recompiled to use `getPath()` |
| With GT installed, FTB Quests loads ~120 item tasks as Air and saved that over the quest files | the compat mod's repair re-reads them from the files; quest definitions are never written to disk |
| ATM10 AE2 chapter: dependencies on task IDs instead of quests | `fix_quests.js` points them at the right quests |
| Eternal Starlight removed Swamp Silver and Starlight Mangrove; Farmer's Delight renamed `basket` | `fix_quests.js` uses Deepsilver, Lunar/Banyin and `wooden_basket` |
| ATM10's Modern Industrialization quest pictures sit in `ModernIndustrialization/` (resource paths must be lowercase) | folder renamed |

## Files

| File | What |
|---|---|
| `run.sh` | launches the game into a world |
| `console.sh` | runs commands in the open world through the console bridge |
| `prelaunch.sh` | Prism pre-launch hook: runs `install.sh`, logs to `prelaunch.log` |
| `install.sh` | applies everything |
| `ftb_essentials.js` | FTB Essentials: no /rtp or /back cooldown, /back any time, 50 homes |
| `merge_configs.js` | merges TeezTech's GT settings into ATM10's Almost Unified config |
| `copy_assets.js` | copies textures, models and names for the KubeJS items GT scripts register |
| `edit_atm10.js` | comments out ATM10's Greg Star removals |
| `port_quests.js` | ports the GT quest chapters and fixes their wording, order and titles |
| `port_star.js` | adds TTS's singularity quests to ATM10's ATM Star chapter |
| `fix_quests.js` | fixes ATM10's own broken quest references |
| `audit_quests.js` | checks the quest book for broken dependencies, items, textures, titles and reward tables |
| `registry_dump.js` | temporary KubeJS script for the audit: dumps registered IDs when a world loads |
| `overlay/` | files copied over the instance's `kubejs/` |
| `compat-patch/` | the recompiled `FTBQRepairQuestsMixin` and the jar builder |

## Auditing the quest book

1. Copy `registry_dump.js` into the instance's `kubejs/server_scripts/`, load a world once, then remove it.
2. `node audit_quests.js "<instance>/minecraft" audit_report.txt`

Known harmless findings: Iron's Spells spell IDs, Mekanism chemicals and Productive Bees bee types aren't items,
and three hidden optional Allthemodium weapon quests point at removed items.

## Undo

A copy of the instance from before any change: `C:/Users/Everett/Projects/ATM10-backup-2026-12-13`. Clear the
pre-launch command in Prism too, or the next launch re-applies everything.
