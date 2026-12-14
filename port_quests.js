// Port TeezTech's GregTech quest chapters (ATM9's GT questline) and the GregStar chapter into ATM10's quest book.
//
// - The 12 GT chapters keep their own chapter group, placed right after ATM10's Main Questline; GregStar joins that
//   group and hangs off ATM10's ATM Star quest.
// - Skyblock wording (sieving with meshes) is rewritten for normal GT ore veins.
// - Reward tables the chapters use are copied unless ATM10 already has one with the same id.
// - Aborts without writing anything if a ported id collides with one of ATM10's.
// Quest files are CRLF and are edited as text. Usage: node port_quests.js <teeztech quests dir> <atm10 quests dir>
'use strict'
const fs = require('fs')
const path = require('path')

const GT_GROUP = '1DA67E79B40AB130'
const MAIN_GROUP = '2084F3F6FB861C5B' // ATM10 "Main Questline"
const CHAPTERS = ['an_introduction', 'steam_age', 'low_voltage', 'medium_voltage', 'high_voltage', 'extreme_voltage',
  'insane_voltage', 'ludicrous_voltage', 'zero_point_module', 'ultimate_voltage', 'ultra_high_voltage',
  'circuits', 'gregstar']
const TEEZ_ATM_STAR_QUEST = '504DEB70D9DAA547'
const ATM10_ATM_STAR_QUEST = '05850541675B2493' // "Chapter 3: The ATM Star", last quest

const ORES_INTRO = 'GregTech ores generate in big &eveins&r. Look for small ore bits on the surface: they mark a vein below.'
const ORES_TAIL = 'Each &6Ores&r quest groups the ores that share a GT vein. ' +
  'They also tend to show up as each other\'s byproducts in ore processing.'

function oresDesc (where) {
  return `[\r\n\t\t"${ORES_INTRO}"\r\n\t\t""\r\n\t\t"The ores below come from GregTech's &f${where}&r veins."` +
    `\r\n\t\t""\r\n\t\t"${ORES_TAIL}"\r\n\t]`
}

// (chapter, old, new) applied to chapter lang files; a RegExp old gets a function new
const LANG_EDITS = [
  ['an_introduction', /(quest\.072FA02152FBC5B1\.quest_desc: )\[[\s\S]*?\r?\n\t\]/g, (m, g1) => g1 + oresDesc('Overworld')],
  ['an_introduction', /(quest\.0D20644407244A60\.quest_desc: )\[[\s\S]*?\r?\n\t\]/g, (m, g1) => g1 + oresDesc('Nether')],
  ['an_introduction', /(quest\.244220A5D9F4C702\.quest_desc: )\[[\s\S]*?\r?\n\t\]/g, (m, g1) => g1 + oresDesc('End')],
  ['an_introduction', '&6Allthemodium Mesh Ores', '&6Overworld Vein Ores'],
  ['an_introduction', '&3Vibranium Mesh Ores', '&3Nether Vein Ores'],
  ['an_introduction', '&5Unobtainium Mesh Ores', '&5End Vein Ores'],
  ['low_voltage', 'You can get Cobaltite by sieving gravel or sand with an &6Allthemodium Mesh&r.',
    'You can find Cobaltite in GregTech veins in the &fOverworld&r.'],
  ['medium_voltage', 'come from &dberyllium&r: sieve crushed netherrack with a &3Vibranium Mesh&r!',
    'come from &dberyllium&r veins in the &cNether&r!'],
  ['insane_voltage', 'The raw ores come from sieving &ecrushed end stone&r with an &5Unobtainium Mesh&r, alongside Lithium.',
    'The ores come from GregTech veins in &eThe End&r, alongside Lithium.']
]
// quest icons that showed the meshes
const CHAPTER_EDITS = [
  ['an_introduction', 'id: "kubejs:allthemodium_mesh"', 'id: "minecraft:stone"'],
  ['an_introduction', 'id: "kubejs:vibranium_mesh"', 'id: "minecraft:netherrack"'],
  ['an_introduction', 'id: "kubejs:unobtainium_mesh"', 'id: "minecraft:end_stone"'],
  ['gregstar', 'group: "029264819125415F"', `group: "${GT_GROUP}"`],
  ['gregstar', `"${TEEZ_ATM_STAR_QUEST}"`, `"${ATM10_ATM_STAR_QUEST}"`],
  // GregStar was chapter 5 of TeezTech's main questline; here it follows Ultra High Voltage (10), before Milestones
  ['gregstar', /^\torder_index: \d+/gm, '\torder_index: 11']
]
// lang values that differ from TeezTech's
const LANG_OVERRIDES = { 'chapter.3202C575456F57D2.title': '"The GregStar"' }

function read (p) {
  return fs.readFileSync(p, 'utf8')
}

function write (p, text) {
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, text, 'utf8')
}

// every match of a global regex's group 1
function all (re, text) {
  return [...text.matchAll(re)].map(m => m[1])
}

// literal replace-all (no "$" patterns in the replacement)
function replaceAll (text, old, neu) {
  return text.split(old).join(neu)
}

function count (text, sub) {
  return text.split(sub).length - 1
}

function lineCount (text) {
  return text ? text.replace(/(\r\n|\r|\n)$/, '').split(/\r\n|\r|\n/).length : 0
}

function hexIds (text) {
  return new Set(all(/\bid: "([0-9A-F]{16})"/g, text))
}

// files under dir (recursively) whose name matches re
function walk (dir, re) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { recursive: true })
    .map(f => path.join(dir, f))
    .filter(f => re.test(path.basename(f)) && fs.statSync(f).isFile())
}

// Top-level entries of an FTB lang .snbt: Map key -> full entry text including the trailing newline.
// A value is a multi-line list ("[" then a newline, closed by a "\t]" line) or the rest of the line.
function langEntries (text) {
  const out = new Map()
  for (const m of text.matchAll(/^\t([^\s:]+): (?:\[\r?\n[\s\S]*?\r?\n\t\]|[^\r\n]*)\r?\n/gm)) out.set(m[1], m[0])
  return out
}

// Add missing keys and apply LANG_OVERRIDES. FTB Quests Lang Splitter merges lang/<locale>/** into lang/<locale>.snbt
// on load (renaming the sources to *_merged), so once that file exists it is the live one.
function mergeLang (p, entries) {
  const live = path.join(path.dirname(path.dirname(p)), 'en_us.snbt')
  if (fs.existsSync(live)) p = live
  let text = fs.existsSync(p) ? read(p) : '{\r\n}\r\n'
  const nl = text.includes('\r\n') ? '\r\n' : '\n'
  const want = new Map()
  for (const [k, v] of entries) {
    const e = k in LANG_OVERRIDES ? `\t${k}: ${LANG_OVERRIDES[k]}\n` : v
    want.set(k, e.replace(/\r\n/g, '\n').replace(/\n/g, nl))
  }
  const have = langEntries(text)
  let changed = 0
  for (const k of Object.keys(LANG_OVERRIDES)) {
    if (have.has(k) && want.has(k) && have.get(k) !== want.get(k)) {
      text = replaceAll(text, have.get(k), want.get(k))
      changed++
    }
  }
  const add = [...want].filter(([k]) => !have.has(k)).map(([, v]) => v).join('')
  if (add || changed) {
    const i = text.lastIndexOf('}')
    text = text.slice(0, i) + add + text.slice(i)
    write(p, text)
  }
  return lineCount(add) + changed
}

function apply (text, old, neu, what) {
  let n, out
  if (old instanceof RegExp) {
    n = 0
    out = text.replace(old, (...a) => { n++; return typeof neu === 'function' ? neu(...a) : neu })
  } else {
    n = count(text, old)
    out = replaceAll(text, old, neu)
  }
  if (n === 0 && !(typeof neu === 'string' && text.includes(neu))) {
    console.log(`  WARNING: edit not applied in ${what}: ${old instanceof RegExp ? old.source.slice(0, 40) : old}`)
  }
  return out
}

function tableHex (decimal) {
  return BigInt.asUintN(64, BigInt(decimal)).toString(16).toUpperCase().padStart(16, '0')
}

function main (src, dst) {
  // ids already in ATM10
  const atmIds = new Set()
  for (const f of walk(dst, /\.snbt$/)) {
    if (!f.includes(path.sep + 'lang' + path.sep)) for (const id of hexIds(read(f))) atmIds.add(id)
  }

  const ported = new Map(CHAPTERS.map(c => [c, read(path.join(src, 'chapters', c + '.snbt'))]))
  const already = CHAPTERS.filter(c => fs.existsSync(path.join(dst, 'chapters', c + '.snbt')))
  const ownIds = new Set()
  for (const c of CHAPTERS) if (!already.includes(c)) for (const id of hexIds(ported.get(c))) ownIds.add(id)
  const clash = [...ownIds].filter(id => atmIds.has(id)).sort()
  if (clash.length) {
    console.error(`quest id collision with ATM10, nothing written: ${clash.slice(0, 20)}`)
    process.exit(1)
  }

  // reward tables
  const used = new Set()
  for (const t of ported.values()) for (const d of all(/table_id: (-?\d+)L/g, t)) used.add(tableHex(d))
  const tables = new Map()
  for (const f of walk(path.join(src, 'reward_tables'), /\.snbt$/)) {
    const m = read(f).match(/^\tid: "([0-9A-F]{16})"/m)
    if (m && used.has(m[1])) tables.set(m[1], f)
  }
  const copiedTables = []
  for (const [tid, f] of tables) {
    if (atmIds.has(tid)) continue // ATM10 has this table already (common, epic, legendary)
    let out = path.join(dst, 'reward_tables', path.basename(f))
    if (fs.existsSync(out) && !hexIds(read(out)).has(tid)) out = out.replace('.snbt', '_gt.snbt')
    write(out, read(f))
    copiedTables.push(tid)
  }

  // chapters
  for (let [c, text] of ported) {
    for (const [chap, old, neu] of CHAPTER_EDITS) if (chap === c) text = apply(text, old, neu, `chapters/${c}`)
    write(path.join(dst, 'chapters', c + '.snbt'), text)
  }

  // chapter group: the GregTech group goes right after ATM10's Main Questline group
  const groupsPath = path.join(dst, 'chapter_groups.snbt')
  const groups = read(groupsPath)
  const nl = groups.includes('\r\n') ? '\r\n' : '\n'
  const entry = `\t\t{ id: "${GT_GROUP}" }` + nl
  let neu = replaceAll(groups, entry, '')
  const main = neu.indexOf(`{ id: "${MAIN_GROUP}" }`)
  let j
  if (main < 0) {
    const i = neu.lastIndexOf(']')
    j = neu.lastIndexOf(nl, i) + nl.length
  } else {
    j = neu.indexOf(nl, main) + nl.length
  }
  neu = neu.slice(0, j) + entry + neu.slice(j)
  if (neu !== groups) write(groupsPath, neu)

  // lang (en_us; other languages fall back to it)
  const sl = path.join(src, 'lang', 'en_us')
  const dl = path.join(dst, 'lang', 'en_us')
  for (const c of CHAPTERS) {
    let text = read(path.join(sl, 'chapters', c + '.snbt'))
    for (const [chap, old, neu2] of LANG_EDITS) if (chap === c) text = apply(text, old, neu2, `lang/${c}`)
    write(path.join(dl, 'chapters', c + '.snbt'), text)
  }
  const chapterIds = CHAPTERS.map(c => ported.get(c).match(/^\tid: "([0-9A-F]{16})"/m)[1])
  const pick = (file, keep) => new Map([...langEntries(read(path.join(sl, file)))].filter(([k]) => keep(k)))
  let n = mergeLang(path.join(dl, 'chapter.snbt'), pick('chapter.snbt', k => chapterIds.includes(k.split('.')[1])))
  n += mergeLang(path.join(dl, 'chapter_group.snbt'), pick('chapter_group.snbt', k => k.includes(GT_GROUP)))
  if (fs.existsSync(path.join(sl, 'reward_table.snbt'))) {
    n += mergeLang(path.join(dl, 'reward_table.snbt'), pick('reward_table.snbt', k => copiedTables.includes(k.split('.')[1])))
  }
  console.log(`quests: ${CHAPTERS.length} chapters, ${copiedTables.length} reward tables copied, ${n} lang lines merged`)
}

module.exports = { read, write, all, replaceAll, count, walk, langEntries, mergeLang, tableHex }

if (require.main === module) main(process.argv[2], process.argv[3])
