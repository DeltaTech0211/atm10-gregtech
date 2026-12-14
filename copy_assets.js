// Copy the kubejs: assets for items and blocks the gregsky startup scripts register, and merge their lang keys.
// Files ATM10 already has are never overwritten.
// Usage: node copy_assets.js <gregsky startup dir> <src assets/kubejs> <dst assets/kubejs>
'use strict'
const fs = require('fs')
const path = require('path')

const LATTICES = {
  allthemodium_mesh: 'Allthemodium Lattice',
  vibranium_mesh: 'Vibranium Lattice',
  unobtainium_mesh: 'Unobtainium Lattice'
}

function registeredIds (startupDir) {
  const text = fs.readdirSync(startupDir).map(f => fs.readFileSync(path.join(startupDir, f), 'utf8')).join('')
  const ids = new Set([...text.matchAll(/\.create(?:Custom)?\(\s*["'`]([a-z0-9_]+)["'`]/g)].map(m => m[1]))
  for (const m of text.matchAll(/\[\s*"([a-z_]+)",\s*"(?:allthemodium|vibranium|unobtainium)"\s*\]/g)) {
    const g = m[1]
    for (const id of [`budding_${g}`, `small_${g}_bud`, `medium_${g}_bud`, `large_${g}_bud`, `${g}_cluster`, `${g}_shard`]) ids.add(id)
  }
  for (const id of Object.keys(LATTICES)) ids.add(id)
  return ids
}

function readJson (p) {
  return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''))
}

function main (startupDir, src, dst) {
  const ids = registeredIds(startupDir)
  let copied = 0
  for (const rel of fs.readdirSync(src, { recursive: true })) {
    const from = path.join(src, rel)
    if (rel.startsWith('lang') || !fs.statSync(from).isFile()) continue
    // mesh textures live in textures/item/mesh/<id>.png
    if (!ids.has(path.basename(rel).split('.')[0])) continue
    const out = path.join(dst, rel)
    if (fs.existsSync(out)) continue
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.copyFileSync(from, out)
    copied++
  }

  const langSrc = readJson(path.join(src, 'lang', 'en_us.json'))
  const langPath = path.join(dst, 'lang', 'en_us.json')
  const lang = fs.existsSync(langPath) ? readJson(langPath) : {}
  let added = 0
  for (const [k, v] of Object.entries(langSrc)) {
    const parts = k.split('.')
    if (parts.length >= 3 && parts[1] === 'kubejs' && ids.has(parts[2]) && !(k in lang)) {
      lang[k] = v
      added++
    }
  }
  for (const [id, name] of Object.entries(LATTICES)) lang[`item.kubejs.${id}`] = name
  fs.mkdirSync(path.dirname(langPath), { recursive: true })
  fs.writeFileSync(langPath, JSON.stringify(lang, null, 2) + '\n', 'utf8')
  console.log(`assets: ${ids.size} ids, ${copied} files copied, ${added} lang keys added`)
}

if (require.main === module) main(process.argv[2], process.argv[3], process.argv[4])
