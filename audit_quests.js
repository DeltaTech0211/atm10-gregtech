// Audit an FTB Quests book for broken references.
//
// Checks, over every chapter file:
//   - dependencies that point at no quest (missing, or a task id used by mistake)
//   - item tasks/rewards with an empty item (FTB shows them as Air and they can never complete)
//   - reward table ids with no reward table file
//   - chapter images / texture icons whose PNG exists in no mod jar, the vanilla jar, kubejs/assets or resource pack
//   - item, block, fluid and entity ids that aren't registered (needs kubejs/exported/registry_dump.json, written by
//     registry_dump.js when a world loads)
//   - quests with no en_us title and no task to borrow one from
// Usage: node audit_quests.js <instance minecraft dir> [report path]
'use strict'
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')
const { walk, tableHex } = require('./port_quests')

const HEX = '[0-9A-F]{16}'

function read (p) {
  return fs.readFileSync(p, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n')
}

function questsSection (t) {
  const m = t.match(/^\tquests: \[\n([\s\S]*?)^\t\]/m)
  return m ? m[1] : ''
}

// [quest id, block text] for each quest in a chapter
function questBlocks (t) {
  const out = []
  for (const blk of questsSection(t).split(/^\t\t\{\n/m).slice(1)) {
    const m = blk.match(new RegExp(`^\\t\\t\\tid: "(${HEX})"`, 'm'))
    if (m) out.push([m[1], blk])
  }
  return out
}

// Minimal zip reader: entry names from the central directory, and the bytes of one entry (stored or deflated).
function zipEntries (buf) {
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) return []
  const n = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const out = []
  for (let k = 0; k < n && buf.readUInt32LE(p) === 0x02014b50; k++) {
    const method = buf.readUInt16LE(p + 10)
    const size = buf.readUInt32LE(p + 20)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const local = buf.readUInt32LE(p + 42)
    out.push({ name: buf.toString('utf8', p + 46, p + 46 + nameLen), method, size, local })
    p += 46 + nameLen + extraLen + commentLen
  }
  return out
}

function zipRead (buf, e) {
  const start = e.local + 30 + buf.readUInt16LE(e.local + 26) + buf.readUInt16LE(e.local + 28)
  const data = buf.subarray(start, start + e.size)
  return e.method === 8 ? zlib.inflateRawSync(data) : data
}

// Every assets/<ns>/<path> available: vanilla, mod jars (and nested jars), kubejs/assets, resource packs.
function assetIndex (mc) {
  const have = new Set()
  const fromZip = buf => {
    for (const e of zipEntries(buf)) {
      if (e.name.startsWith('assets/')) have.add(e.name.slice('assets/'.length))
      else if (e.name.startsWith('META-INF/jarjar/') && e.name.endsWith('.jar')) {
        try { fromZip(zipRead(buf, e)) } catch (err) {}
      }
    }
  }
  const jars = [path.join(process.env.APPDATA || '', 'PrismLauncher', 'libraries', 'com', 'mojang', 'minecraft', '1.21.1',
    'minecraft-1.21.1-client.jar')].filter(f => fs.existsSync(f))
  jars.push(...walk(path.join(mc, 'mods'), /\.jar$/).filter(f => path.dirname(f) === path.join(mc, 'mods')))
  jars.push(...walk(path.join(mc, 'resourcepacks'), /\.zip$/).filter(f => path.dirname(f) === path.join(mc, 'resourcepacks')))
  for (const j of jars) {
    try { fromZip(fs.readFileSync(j)) } catch (err) {}
  }
  const bases = [path.join(mc, 'kubejs', 'assets')]
  const rp = path.join(mc, 'resourcepacks')
  if (fs.existsSync(rp)) {
    for (const d of fs.readdirSync(rp)) if (fs.existsSync(path.join(rp, d, 'assets'))) bases.push(path.join(rp, d, 'assets'))
  }
  for (const base of bases) {
    for (const f of walk(base, /./)) have.add(path.relative(base, f).split(path.sep).join('/'))
  }
  return have
}

function textureExists (ref, assets) {
  let [ns, p] = ref.includes(':') ? [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)] : ['minecraft', ref]
  if (!p.endsWith('.png')) p += '.png'
  const candidates = [`${ns}/${p}`]
  if (!p.startsWith('textures/')) candidates.push(`${ns}/textures/${p}`)
  return candidates.some(c => assets.has(c))
}

function main (mc, report) {
  const q = path.join(mc, 'config', 'ftbquests', 'quests')
  const chapters = new Map(walk(path.join(q, 'chapters'), /\.snbt$/).map(f => [path.basename(f).slice(0, -5), read(f)]))
  const names = [...chapters.keys()].sort()
  const tables = new Map()
  for (const f of walk(path.join(q, 'reward_tables'), /\.snbt$/)) {
    const m = read(f).match(new RegExp(`^\\tid: "(${HEX})"`, 'm'))
    if (m) tables.set(m[1], path.basename(f))
  }

  const questIds = new Set()
  for (const t of chapters.values()) for (const [qid] of questBlocks(t)) questIds.add(qid)

  const problems = new Map() // category -> Set of "chapter: detail"
  const add = (cat, chap, detail) => {
    if (!problems.has(cat)) problems.set(cat, new Set())
    problems.get(cat).add(`${chap}: ${detail}`)
  }

  for (const name of names) {
    const t = chapters.get(name)
    for (const blk of t.matchAll(/dependencies: \[([^\]]*)\]/g)) {
      for (const dm of blk[1].matchAll(new RegExp(`"(${HEX})"`, 'g'))) {
        const d = dm[1]
        if (questIds.has(d)) continue
        const where = [...chapters].filter(([, ct]) => ct.includes(`id: "${d}"`)).map(([c]) => c)
        add("dependency on something that isn't a quest", name, `${d} (${where.length ? 'a task or other object in ' + where[0] : 'exists nowhere'})`)
      }
    }
    for (const m of t.matchAll(new RegExp(`id: "(${HEX})"\\n\\s*item: \\{ \\}`, 'g'))) {
      add('item task/reward with an empty item (shows as Air)', name, m[1])
    }
    for (const m of t.matchAll(/table_id: (-?\d+)L/g)) {
      const tid = tableHex(m[1])
      if (!tables.has(tid)) add("reward table that doesn't exist", name, tid)
    }
  }

  const assets = assetIndex(mc)
  for (const name of names) {
    const t = chapters.get(name)
    for (const ref of new Set([...t.matchAll(/image: "([^"]+)"/g)].map(m => m[1]))) {
      if (!textureExists(ref, assets)) add('chapter image texture missing', name, ref)
    }
    for (const ref of new Set([...t.matchAll(/icon: "([^"]+)"/g)].map(m => m[1]))) {
      if (ref.includes('textures/') && !textureExists(ref, assets)) add('icon texture missing', name, ref)
    }
  }

  const dumpPath = path.join(mc, 'kubejs', 'exported', 'registry_dump.json')
  if (fs.existsSync(dumpPath)) {
    const dump = JSON.parse(fs.readFileSync(dumpPath, 'utf8'))
    const items = new Set(dump.item)
    const entities = new Set(dump.entity_type)
    const known = new Set([...dump.item, ...dump.block, ...dump.fluid])
    const ID = '([a-z0-9_.\\-]+:[a-z0-9_/.\\-]+)'
    for (const name of names) {
      const t = chapters.get(name)
      for (const ref of new Set([...t.matchAll(new RegExp(`\\bid: "${ID}"`, 'g'))].map(m => m[1]))) {
        if (!known.has(ref) && !ref.startsWith('ftbquests:')) add("item/block/fluid that isn't registered", name, ref)
      }
      for (const ref of new Set([...t.matchAll(new RegExp(`\\bentity: "${ID}"`, 'g'))].map(m => m[1]))) {
        if (!entities.has(ref)) add("entity that isn't registered", name, ref)
      }
      for (const ref of new Set([...t.matchAll(new RegExp(`item\\(${ID}\\)`, 'g'))].map(m => m[1]))) {
        if (!items.has(ref)) add("item in a smart filter that isn't registered", name, ref)
      }
    }
  } else {
    add('(not checked yet) item ids: no registry dump', '-', dumpPath)
  }

  const langFiles = walk(path.join(q, 'lang', 'en_us'), /\.snbt/)
  if (fs.existsSync(path.join(q, 'lang', 'en_us.snbt'))) langFiles.push(path.join(q, 'lang', 'en_us.snbt'))
  const lang = langFiles.map(read).join('')
  const titled = new Set([...lang.matchAll(new RegExp(`quest\\.(${HEX})\\.title`, 'g'))].map(m => m[1]))
  for (const name of names) {
    for (const [qid, blk] of questBlocks(chapters.get(name))) {
      if (!titled.has(qid) && !blk.includes('\t\t\ttasks:')) add('quest with no title and no task', name, qid)
    }
  }

  const lines = []
  for (const [cat, entries] of problems) {
    lines.push(`## ${cat} (${entries.size})`)
    for (const e of [...entries].sort()) lines.push(`  ${e}`)
  }
  const out = lines.length ? lines.join('\n') : 'no problems found'
  console.log(out)
  if (report) fs.writeFileSync(report, out + '\n', 'utf8')
}

if (require.main === module) main(process.argv[2], process.argv[3])
