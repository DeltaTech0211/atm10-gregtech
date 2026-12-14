// Adds ATM10: To the Sky's (TeezTech's) singularity quests to ATM10's ATM Star chapter, below the ATM Star, and
// makes the ATM Star quest need the Ultimate Singularity and the Ultimate Crafting Table (see overlay/.../atm_star.js).
// Usage: node port_star.js <TeezTech quests dir> <ATM10 quests dir>. Idempotent.
'use strict'
const path = require('path')
const { read, write, langEntries, mergeLang } = require('./port_quests')

const SRC_CHAPTER = 'chapter_4_atm_star.snbt'
const DST_CHAPTER = 'chapter_2_the_star.snbt'
const ATM_STAR_QUEST = '05850541675B2493'
const ULTIMATE_SINGULARITY = '0E614F2FEE037AEE'
const ULTIMATE_TABLE = '1C4CB69B7CDC8D0E'
const COMPRESSOR = '15CB91BB82C7AEC0'
const Y_OFFSET = 19.0 // ATM10's chapter ends at y=17; TTS's tree starts at y=2

// Map quest id -> block text for the top-level quests of a chapter (tab-indented FTB snbt)
function questBlocks (text) {
  const body = text.match(/\n\tquests: \[\r?\n([\s\S]*?)\r?\n\t\]/)[1]
  const out = new Map()
  for (const m of body.matchAll(/^\t\t\{\r?\n[\s\S]*?^\t\t\}/gm)) {
    const id = m[0].match(/^\t\t\tid: "([0-9A-F]{16})"/m)
    if (id) out.set(id[1], m[0])
  }
  return out
}

// Python-style float text (23 -> "23.0"), as FTB wrote the originals
function pyFloat (v) {
  return Number.isInteger(v) ? v.toFixed(1) : String(v)
}

function main (src, dst) {
  const s = read(path.join(src, 'chapters', SRC_CHAPTER))
  const dpath = path.join(dst, 'chapters', DST_CHAPTER)
  let d = read(dpath)
  const nl = d.includes('\r\n') ? '\r\n' : '\n'

  const blocks = questBlocks(s)
  const wanted = [...blocks].filter(([, b]) => b.includes('extendedcrafting:')).map(([q]) => q)
  for (const q of [ULTIMATE_SINGULARITY, ULTIMATE_TABLE, COMPRESSOR]) {
    if (!wanted.includes(q)) throw new Error(`singularity quest ${q} not found in ${SRC_CHAPTER}`)
  }

  let added = 0
  if (!d.includes(`id: "${ULTIMATE_SINGULARITY}"`)) {
    const neu = wanted.map(q => {
      let b = blocks.get(q).replace(/\r\n/g, '\n')
      // TTS reward tables don't exist in ATM10
      b = b.replace(/^\t\t\trewards: \[\n[\s\S]*?^\t\t\t\]\n|^\t\t\trewards: \[\{[\s\S]*?^\t\t\t\}\]\n/gm, '')
      b = b.replace(/^(\t\t\ty: )([-\d.]+)d$/gm, (m, k, v) => `${k}${pyFloat(parseFloat(v) + Y_OFFSET)}d`)
      return b.replace(/\n/g, nl)
    })
    const i = d.match(/\n\tquests: \[\r?\n[\s\S]*?(\r?\n\t\])/)
    const at = i.index + i[0].length - i[1].length
    d = d.slice(0, at) + nl + neu.join(nl) + d.slice(at)
    added = neu.length
  }

  // the ATM Star quest needs the Ultimate Singularity and the Ultimate Table
  const star = questBlocks(d).get(ATM_STAR_QUEST)
  let newStar = star
  for (const dep of [ULTIMATE_SINGULARITY, ULTIMATE_TABLE]) {
    if (!newStar.includes(`"${dep}"`)) {
      newStar = newStar.replace(/^(\t\t\tdependencies: \[\r?\n)/m, (m, g1) => `${g1}\t\t\t\t"${dep}"${nl}`)
    }
  }
  d = d.split(star).join(newStar)
  write(dpath, d)

  // lang for the ported quests
  const sl = read(path.join(src, 'lang', 'en_us', 'chapters', SRC_CHAPTER))
  const entries = new Map([...langEntries(sl)].filter(([k]) => wanted.some(q => k.includes(`quest.${q}.`))))
  const n = mergeLang(path.join(dst, 'lang', 'en_us', 'chapter.snbt'), entries) // goes to the live lang/en_us.snbt
  console.log(`atm star: ${added} singularity quests added, ${n} lang lines merged`)
}

if (require.main === module) main(process.argv[2], process.argv[3])
