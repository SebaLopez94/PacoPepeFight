// Match every candidate against the same opponents on both sides.
// A seed is a paired observation, including its mirror and all three controls.
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { Match } from '../src/combat/combat.ts'
import { defaults, rules } from '../src/core/content.ts'
import { compilePack, parsePack } from '../src/packs/packs.ts'
import schema from '../contracts/game.schema.json' with { type: 'json' }
import { mechanics } from '../src/ultimates/catalog.ts'
import { readGameFile } from './manifest.mjs'
import { bot } from './sparring.mjs'

const kinds = Object.keys(mechanics)
const controls = ['rush', 'wave', 'barrage']
const styles = ['pressure', 'zoning', 'guard']
const combinations = styles.length ** 2
const settings = defaults()
const args = process.argv.slice(2).filter((s) => !s.startsWith('--'))
const seeds = Number(args[0] ?? 270)
const offset = Number(args[1] ?? 0)
const charged = process.argv.includes('--charged')
const aware = !process.argv.includes('--blind')
const all = process.argv.includes('--all')
const version = Number(
  process.argv.find((arg) => arg.startsWith('--balance='))?.slice(10) ??
    schema.properties.balanceVersion.default,
)
if (![2, 3].includes(version)) throw Error('Expected --balance=2 or --balance=3')
if (
  !Number.isSafeInteger(seeds) ||
  seeds < 1 ||
  !Number.isSafeInteger(offset) ||
  offset < 0 ||
  !Number.isSafeInteger(offset + seeds)
)
  throw Error('Expected seeds > 0 and offset >= 0')

function play(candidate, opponent, n, seat) {
  const match = new Match('versus', settings, seat ? [opponent, candidate] : [candidate, opponent])
  match.phase = 'playing'
  const actor = match.players[seat],
    target = match.players[1 - seat]
  if (charged) actor.energy = rules.maxEnergy
  const player = bot(8753 * n + 231, n % styles.length, false, aware)
  const rival = bot(7727 * n + 1367, Math.floor(n / styles.length) % styles.length, false, aware)
  let casts = 0,
    hits = 0,
    guards = 0,
    damage = 0,
    connected = false,
    blocked = false
  while (match.phase === 'playing') {
    const a = player(match, seat),
      b = rival(match, 1 - seat)
    const hp = target.hp
    match.step(seat ? [b, a] : [a, b])
    for (const e of match.events) {
      if (e.kind === 'super' && e.player === seat) {
        casts++
        connected = blocked = false
      }
      if (e.attack !== 'super' || e.player === seat) continue
      if (e.kind === 'hit' || e.kind === 'block') damage += Math.max(0, hp - target.hp)
      if (e.kind === 'hit' && !connected) {
        hits++
        connected = true
      }
      if (e.kind === 'block' && !blocked) {
        guards++
        blocked = true
      }
    }
  }
  return {
    score: match.winner < 0 ? 0.5 : Number(match.winner === seat),
    margin: actor.hp - target.hp,
    casts,
    hits,
    guards,
    damage,
  }
}
function blank() {
  return {
    score: 0,
    margin: 0,
    casts: 0,
    hits: 0,
    guards: 0,
    damage: 0,
    sum: 0,
    squares: 0,
    pressure: 0,
    zoning: 0,
    guard: 0,
  }
}
function simulate({ start, end }) {
  const pack = readGameFile('content/liga/game.json')
  pack.balanceVersion = version
  const pool = all ? kinds : controls
  // Use one representative per ability even if the demo roster changes order.
  const kits = [...new Set(pack.fighters.map((f) => f.combat.ability))]
  const profiles = {}
  for (const kind of kinds) {
    for (const f of pack.fighters) f.combat.ultimate = kind
    const { fighters } = compilePack(parsePack(pack))
    profiles[kind] = kits.map((ability) => fighters.find((f) => f.ability === ability))
  }
  const stats = Object.fromEntries(kinds.map((kind) => [kind, blank()]))
  for (let n = start; n < end; n++) {
    // Break the alignment between the even number of kits and the 12-move rotation.
    const cycle = Math.floor(n / (combinations * pool.length))
    const i = (n + (all ? cycle : 0)) % kits.length,
      j = (3 * i + 1 + Math.floor(n / kits.length)) % kits.length
    const opponent = profiles[pool[Math.floor(n / combinations) % pool.length]][j]
    const scores = {}
    for (const kind of kinds) {
      const row = stats[kind]
      scores[kind] = 0
      for (const seat of [0, 1]) {
        const result = play(profiles[kind][i], opponent, n, seat)
        scores[kind] += result.score / 2
        for (const key in result) row[key] += result[key]
      }
    }
    const reference = controls.reduce((sum, k) => sum + scores[k], 0) / controls.length
    for (const kind of kinds) {
      const diff = scores[kind] - reference
      stats[kind].sum += diff
      stats[kind].squares += diff * diff
      stats[kind][styles[Math.floor(n / styles.length) % styles.length]] += diff
    }
  }
  return stats
}
if (!isMainThread) parentPort.postMessage(simulate(workerData))
else {
  const threads = Math.min(6, availableParallelism(), seeds)
  const parts = await Promise.all(
    Array.from(
      { length: threads },
      (_, i) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            argv: process.argv.slice(2),
            workerData: {
              start: offset + Math.floor((seeds * i) / threads),
              end: offset + Math.floor((seeds * (i + 1)) / threads),
            },
          })
          worker.on('message', resolve)
          worker.on('error', reject)
        }),
    ),
  )
  const round = (x) => Number(x.toFixed(2))
  const rows = kinds.map((kind) => {
    const row = blank()
    for (const part of parts) for (const key in row) row[key] += part[kind][key]
    const mean = row.sum / seeds
    const perCast = (value) => (row.casts ? round(value / row.casts) : null)
    const split = styles.map((key, i) => {
      const count = (t) =>
        Math.floor(t / combinations) * styles.length +
        Math.max(0, Math.min(styles.length, (t % combinations) - styles.length * i))
      const divisor = count(offset + seeds) - count(offset)
      return [key, divisor ? round((100 * row[key]) / divisor) : null]
    })
    return {
      kind,
      score: round((50 * row.score) / seeds),
      delta: round(100 * mean),
      ci95:
        seeds > 1
          ? round(196 * Math.sqrt(Math.max(0, row.squares / seeds - mean * mean) / (seeds - 1)))
          : null,
      hp: round(row.margin / (2 * seeds)),
      casts: row.casts,
      hitPct: perCast(100 * row.hits),
      blockPct: perCast(100 * row.guards),
      dmg: perCast(row.damage),
      ...Object.fromEntries(split),
    }
  })
  const info = { version, seeds, offset, charged, aware, all, rounds: 2 * seeds * kinds.length }
  if (process.argv.includes('--json')) console.log(JSON.stringify({ ...info, rows }))
  else {
    console.log(info)
    console.table(rows)
  }
}
