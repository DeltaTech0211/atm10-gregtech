// Fix broken references in ATM10's own quest book (found by audit_quests.js). Safe to run twice.
//
// - Dependencies that name a task instead of a quest (AE2 chapter): point them at the task's quest, or drop them when
//   the quest already depends on it.
// - Items that Eternal Starlight and Farmer's Delight removed or renamed: Swamp Silver -> Deepsilver, Starlight Mangrove
//   -> Banyin/Lunar, farmersdelight:basket -> wooden_basket.
// Usage: node fix_quests.js <quests dir>
'use strict'
const fs = require('fs')
const path = require('path')
const { read, write, replaceAll, count, walk } = require('./port_quests')

const HEX = '[0-9A-F]{16}'

const ITEM_RENAMES = [
  ['eternal_starlight:swamp_silver_helmet', 'eternal_starlight:deepsilver_helmet'],
  ['eternal_starlight:swamp_silver_chestplate', 'eternal_starlight:deepsilver_chestplate'],
  ['eternal_starlight:swamp_silver_leggings', 'eternal_starlight:deepsilver_leggings'],
  ['eternal_starlight:swamp_silver_boots', 'eternal_starlight:deepsilver_boots'],
  ['eternal_starlight:swamp_silver_ingot', 'eternal_starlight:deepsilver_ingot'],
  ['eternal_starlight:swamp_silver_block', 'eternal_starlight:deepsilver_block'],
  ['eternal_starlight:swamp_silver_sword', 'eternal_starlight:deepsilver_sword'],
  ['eternal_starlight:starlight_mangrove_sapling', 'eternal_starlight:lunar_sapling'],
  ['eternal_starlight:starlight_mangrove_log', 'eternal_starlight:banyin_log'],
  ['"farmersdelight:basket"', '"farmersdelight:wooden_basket"']
]
const LANG_EDITS = [
  ['quest.459BB5B4CDB21773.quest_desc: ["&9Swamp Silver&r is found within the muddy swamps of &5&lEternal Starlight&r."]',
    'quest.459BB5B4CDB21773.quest_desc: ["&9Deepsilver&r is mined from deepsilver ore in &5&lEternal Starlight&r."]'],
  ['quest.459BB5B4CDB21773.title: "&9Swamp Silver Armor"', 'quest.459BB5B4CDB21773.title: "&9Deepsilver Armor"'],
  ['quest.672AC964851832EB.title: "&7Swamp Silver&r"', 'quest.672AC964851832EB.title: "&7Deepsilver&r"']
]

function fixTaskDependencies (text) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n'
  const sec = text.match(new RegExp(`^\\tquests: \\[${nl}([\\s\\S]*?)^\\t\\]`, 'm'))
  if (!sec) return [text, 0]
  const questOf = new Map()
  const quests = new Set()
  for (const blk of sec[1].split(new RegExp(`^\\t\\t\\{${nl}`, 'm')).slice(1)) {
    const m = blk.match(new RegExp(`^\\t\\t\\tid: "(${HEX})"`, 'm'))
    if (!m) continue
    quests.add(m[1])
    for (const t of blk.matchAll(new RegExp(`id: "(${HEX})"`, 'g'))) if (!questOf.has(t[1])) questOf.set(t[1], m[1])
  }
  let fixed = 0
  const out = text.replace(/dependencies: \[[^\]]*\]/g, whole => {
    const deps = [...whole.matchAll(new RegExp(`"(${HEX})"`, 'g'))].map(m => m[1])
    const list = []
    for (let d of deps) {
      if (!quests.has(d) && questOf.has(d)) {
        d = questOf.get(d)
        fixed++
      }
      if (!list.includes(d)) list.push(d)
    }
    if (list.length === deps.length && list.every((d, i) => d === deps[i])) return whole
    if (!whole.includes('\n')) return 'dependencies: [' + list.map(d => `"${d}"`).join(' ') + ']'
    const indent = whole.match(/\n(\t*)"/)[1]
    return 'dependencies: [' + nl + list.map(d => `${indent}"${d}"${nl}`).join('') + indent.slice(0, -1) + ']'
  })
  return [out, fixed]
}

function main (q) {
  let deps = 0
  let items = 0
  for (const f of walk(path.join(q, 'chapters'), /\.snbt$/)) {
    const t = read(f)
    let [neu, n] = fixTaskDependencies(t)
    deps += n
    for (const [old, rep] of ITEM_RENAMES) {
      items += count(neu, old)
      neu = replaceAll(neu, old, rep)
    }
    if (neu !== t) write(f, neu)
  }
  let lang = 0
  // FTB Quests Lang Splitter merges lang/<locale>/chapters/* into lang/<locale>.snbt on load; edit both forms
  const files = [path.join(q, 'lang', 'en_us.snbt'), ...walk(path.join(q, 'lang', 'en_us', 'chapters'), /^basic_armor\.snbt/)]
  for (const f of files) {
    if (!fs.existsSync(f)) continue
    const t = read(f)
    let neu = t
    for (const [old, rep] of LANG_EDITS) {
      lang += count(neu, old)
      neu = replaceAll(neu, old, rep)
    }
    if (neu !== t) write(f, neu)
  }
  console.log(`quest fixes: ${deps} task dependencies, ${items} item ids, ${lang} lang lines`)
}

if (require.main === module) main(process.argv[2])
