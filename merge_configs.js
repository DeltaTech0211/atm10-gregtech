// Merge TeezTech's GregTech-specific Almost Unified settings into ATM10's, key by key.
//
// Only GT entries are taken: the aluminium/aluminum tag substitutions, gtceu ignored items and gtceu priority
// overrides. ATM10's other settings are left as they are. Usage: node merge_configs.js <teeztech au dir> <atm10 au dir>
'use strict'
const fs = require('fs')
const path = require('path')

function load (p) {
  const text = fs.readFileSync(p, 'utf8').replace(/^﻿/, '').replace(/^\s*\/\/.*$/gm, '')
  return JSON.parse(text)
}

// 2-space JSON with non-ASCII escaped as \uXXXX, like the files AU and the old installer wrote
function save (p, data) {
  const text = JSON.stringify(data, null, 2).replace(/[\u0080-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
  fs.writeFileSync(p, text + '\n', 'utf8')
}

function main (src, dst) {
  // tags.json: GT spells it aluminium
  let s = load(path.join(src, 'tags.json'))
  let d = load(path.join(dst, 'tags.json'))
  const subs = d.tag_substitutions = d.tag_substitutions || {}
  for (const [k, v] of Object.entries(s.tag_substitutions || {})) if (k.includes('alumin')) subs[k] = v
  save(path.join(dst, 'tags.json'), d)

  // unification/materials.json: GT items AU must leave alone, and GT as the preferred source for some tags
  const p = path.join('unification', 'materials.json')
  s = load(path.join(src, p))
  d = load(path.join(dst, p))
  const ignored = d.ignored_items = d.ignored_items || []
  for (const item of s.ignored_items || []) if (item.startsWith('gtceu:') && !ignored.includes(item)) ignored.push(item)
  const overrides = d.priority_overrides = d.priority_overrides || {}
  for (const [k, v] of Object.entries(s.priority_overrides || {})) if (v === 'gtceu') overrides[k] = v
  save(path.join(dst, p), d)
  console.log(`almostunified: ${Object.keys(subs).length} substitutions, ${Object.keys(overrides).length} priority overrides`)
}

if (require.main === module) main(process.argv[2], process.argv[3])
