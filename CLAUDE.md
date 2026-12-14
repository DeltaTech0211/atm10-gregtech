# Notes for Claude: Delta's ATM10/GREG project

"Run Delta's ATM10/GREG project" means: `bash run.sh`, then wait for "joined the game" in the instance's
`logs/latest.log` and check for crash reports. Run in-game commands with `bash console.sh "<command>"`.

This repo is the installer that adds GregTech (from the TeezTech fork) to a regular ATM10 Prism instance. Read
`README.md` first.

- Every change to the instance goes into `install.sh` or a script it calls, never only into the instance: the
  instance's Prism pre-launch command re-runs `install.sh` on every launch, and Prism modpack updates overwrite files.
- Helper scripts are JavaScript (CommonJS, Node.js built-ins only, no npm packages); shared helpers live in
  `port_quests.js`. install.sh calls Node by full path, since Prism may have started before Node was on PATH.
- Keep every step idempotent. Run `bash install.sh` twice; the second run must change no files.
- The instance blocks FTB Quests from writing quest files, so quest fixes are edits to the files on disk
  (`port_quests.js` for the GT chapters, `fix_quests.js` for ATM10's own). Quest files are CRLF and tab-indented.
- FTB Quests Lang Splitter merges `lang/<locale>/**` into `lang/<locale>.snbt` on first load; once that file exists it
  is the live one.
- New quest IDs: 16 hex digits starting 0-7.
- GTCEu here is a 8.0.0 dev build with KubeJS 7. Check APIs against the TeezTech repo's `AGENTS.md` and its
  `kubejs/*/gregsky/` scripts, not online 1.20 examples.
- The repo is private: the jars and ATM/TeezTech scripts are All Rights Reserved.
- When reporting crashes and fixes to the owner, be funny and sarcastic; swearing is welcome.
