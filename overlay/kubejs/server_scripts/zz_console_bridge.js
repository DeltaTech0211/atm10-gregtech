// Local console bridge (ATM10+GT): singleplayer has no RCON, so this stands in for it.
// Once a second the server reads kubejs/console/in.json: {"seq": <number>, "commands": ["time set day", ...]}.
// When seq is higher than the last one it ran, it runs each command as the server (op level 4) and writes
// kubejs/console/out.json: {"seq": ..., "results": [{"command": ..., "result": <return value or error>}]}.
// Command feedback also goes to logs/latest.log, prefixed "[console]". Files only: nothing listens on the network.
// console.sh in the atm10-gregtech repo writes in.json and waits for out.json. seq is a Unix timestamp, so
// requests written before this server started are never replayed.
// (Rhino: no const/let declarations inside loops, it reports them as redeclarations.)
const CONSOLE_IN = 'kubejs/console/in.json'
const CONSOLE_OUT = 'kubejs/console/out.json'
let consoleLastSeq = Math.floor(Date.now() / 1000)
let consoleTicks = 0

function consoleRun(server, commands) {
  let results = []
  commands.forEach(c => {
    let cmd = String(c).replace(/^\//, '')
    let result
    console.info(`[console] > ${cmd}`)
    try {
      // the game's dispatcher with the server as source: replies are logged by MinecraftServer (KubeJS's runCommand drops them)
      server.getCommands().performPrefixedCommand(server.createCommandSourceStack(), cmd)
      result = 'ok'
    } catch (e) {
      result = 'error: ' + e
    }
    console.info(`[console] < ${cmd} = ${result}`)
    results.push({ command: cmd, result: String(result) })
  })
  return results
}

ServerEvents.tick(event => {
  if (++consoleTicks % 20 !== 0) return
  let req = null
  try {
    req = JsonIO.read(CONSOLE_IN)
  } catch (e) {
    return
  }
  if (req == null || req.seq == null) return
  let seq = Number(req.seq)
  if (!(seq > consoleLastSeq)) return
  consoleLastSeq = seq
  let results
  try {
    results = consoleRun(event.server, req.commands || [])
  } catch (e) {
    results = [{ command: '*', result: 'error: ' + e }]
  }
  JsonIO.write(CONSOLE_OUT, { seq: seq, results: results })
})
