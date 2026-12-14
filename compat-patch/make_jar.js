// Build gregsky_compat-1.0.0-atm10.jar: TeezTech's gregsky_compat with FTBQRepairQuestsMixin recompiled for
// FTB Quests 2101.1.40 (compat-patch/src). Copies the original jar and updates the recompiled classes in it with the
// JDK's jar tool (Prism's Java has one).
// Usage: node make_jar.js <original jar> <compiled classes dir> <output jar> (jars/gregsky_compat-1.0.0-atm10.jar)
'use strict'
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const JAR = process.env.JAR || path.join(process.env.APPDATA || '', 'PrismLauncher', 'java', 'java-runtime-delta', 'bin', 'jar.exe')

function main (src, classes, out) {
  const inJar = new Set(execFileSync(JAR, ['tf', src], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean))
  const replaced = fs.readdirSync(classes, { recursive: true })
    .filter(f => fs.statSync(path.join(classes, f)).isFile())
    .map(f => f.split(path.sep).join('/'))
  const stray = replaced.filter(f => !inJar.has(f))
  if (stray.length) {
    console.error(`classes not in the original jar: ${stray}`)
    process.exit(1)
  }
  fs.copyFileSync(src, out)
  execFileSync(JAR, ['uf', out, '-C', classes, ...replaced], { stdio: 'inherit' })
  console.log('built', out)
}

if (require.main === module) main(process.argv[2], process.argv[3], process.argv[4])
