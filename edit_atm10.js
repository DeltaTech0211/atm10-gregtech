// One-off edits to ATM10's own scripts so the Greg Star endgame shows up. Safe to run twice.
//
// ATM10 (without GregTech) removes every Greg Star recipe and hides the item in JEI. With GregTech in, the Greg Star is
// made in the Star Forge, so both have to go. Usage: node edit_atm10.js <atm10 kubejs dir>
'use strict'
const fs = require('fs')
const path = require('path')

const MARK = '// ATM10+GT: '

// comment out every non-blank line of each match (the "^" anchors only the first alternative, as before)
function edit (p, pattern) {
  const text = fs.readFileSync(p, 'utf8')
  let n = 0
  const neu = text.replace(new RegExp('^' + pattern, 'gm'), m => {
    n++
    return m.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g)
      .map(line => line.trim() && !line.trimStart().startsWith(MARK) ? MARK + line : line).join('')
  })
  if (neu !== text) fs.writeFileSync(p, neu, 'utf8')
  console.log(`${path.basename(p)}: ${n} block(s) commented out`)
}

function main (k) {
  // the removals: the two greg_star lines and the compressed-block loop
  edit(path.join(k, 'server_scripts', 'mods', 'AllTheTweaks', 'Recipes.js'),
    String.raw`[ \t]*allthemods\.remove\(\{output: 'allthetweaks:greg_star(?:_block)?'\}\)\r?\n` +
    String.raw`|[ \t]*for\(let i=1; i < 10; i\+\+\)\{\r?\n[ \t]*allthemods\.remove\(\{output: ` + '`' +
    String.raw`allthecompressed:greg_star_block_\$\{i\}x` + '`' + String.raw`\}\)\}\r?\n`)
  edit(path.join(k, 'client_scripts', 'RecipeViewer.js'),
    String.raw`[ \t]*allthemods\.remove\('allthetweaks:greg_star(?:_block)?'\)\r?\n` +
    String.raw`|[ \t]*for \(let i = 1; i < 10; i\+\+\) \{\r?\n[ \t]*allthemods\.remove\(` + '`' +
    String.raw`allthecompressed:greg_star_block_\$\{i\}x` + '`' + String.raw`\)\r?\n[ \t]*\}\r?\n`)
}

if (require.main === module) main(process.argv[2])
