// Owner's FTB Essentials settings: no /rtp or /back cooldown, /back any time (not only after dying), 50 homes.
// Usage: node ftb_essentials.js <instance>/minecraft/config/ftbessentials.snbt
'use strict'
const fs = require('fs')

// [section under "teleportation", key, value]
const SETTINGS = [
  ['rtp', 'cooldown', '0'],
  ['back', 'cooldown', '0'],
  ['back', 'only_on_death', 'false'],
  ['back', 'max', '100'], // teleport history: how many /back steps you can take
  ['home', 'max', '50']
]

function main (p) {
  // FTB Essentials writes its config on the first launch; the settings go in on the launch after that
  if (!fs.existsSync(p)) {
    console.log('ftbessentials: no config yet (the game creates it), skipped')
    return
  }
  const text = fs.readFileSync(p, 'utf8')
  let neu = text
  for (const [section, key, value] of SETTINGS) {
    // the section block: "\t\t<section>: {" up to its closing "\t\t}" line
    const m = neu.match(new RegExp(`^\\t\\t${section}: \\{[\\s\\S]*?^\\t\\t\\}`, 'm'))
    if (!m) throw new Error(`ftbessentials: section ${section} not found`)
    let n = 0
    const block = m[0].replace(new RegExp(`^(\\t\\t\\t${key}: )\\S+`, 'gm'), (all, k) => { n++; return k + value })
    if (n !== 1) throw new Error(`ftbessentials: ${section}.${key} not found`)
    neu = neu.slice(0, m.index) + block + neu.slice(m.index + m[0].length)
  }
  if (neu !== text) fs.writeFileSync(p, neu, 'utf8')
  console.log(`ftbessentials: ${neu !== text ? 'updated' : 'already set'}`)
}

if (require.main === module) main(process.argv[2])
