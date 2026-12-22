// Repeatable sparring benchmark. Each pair plays both seats with identical
// seeds, so the two fighters face the same mix of pressure, zoning and guard.
import { Match } from '../src/combat/combat.ts'
import { defaults, input, rules } from '../src/core/content.ts'
import { readGameFile } from './manifest.mjs'
import { compilePack } from '../src/packs/packs.ts'
import { roster as original } from '../src/ui/roster.ts'
import { comboButtons } from '../src/combat/styles.ts'
import { breakCost, cancelCost, chargeReady } from '../src/combat/techniques.ts'

const path = process.argv.find((arg) => arg.startsWith('--game='))?.slice(7)
const roster = path ? compilePack(readGameFile(path)).fighters : original
const args = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const seeds = Number(args[0] ?? 36)
const offset = Number(args[1] ?? 0)
if (
  !Number.isSafeInteger(seeds) ||
  seeds <= 0 ||
  !Number.isSafeInteger(offset) ||
  offset < 0 ||
  !Number.isSafeInteger(offset + seeds)
)
  throw new Error('Expected a positive number of seeds and a non-negative offset')
const settings = defaults()
const classic = process.argv.includes('--classic')
const events = {}
function bot(seed, style) {
  let wait = 0,
    clashTap = -1,
    held = input(),
    charging = false,
    retreat = false
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  return (m, i) => {
    const p = m.players[i],
      t = m.players[1 - i]
    const distance = Math.abs(p.x - t.x)
    const forward = p.face === 1 ? 'right' : 'left',
      back = p.face === 1 ? 'left' : 'right'
    const press = (key) => {
      const keys = (comboButtons[key] ?? [key]).map((k) => (k === 'right' ? forward : k))
      return input(keys, keys)
    }
    held.pressed.clear()
    if (!classic && m.clash) {
      if (!m.clash.age) clashTap = -1
      if (m.clash.age === 38 && random() < 0.9) clashTap = 39 + Math.floor(random() * 15)
      return m.clash.age === clashTap ? input([], ['super']) : input()
    }
    if (!classic && m.grip) {
      if (m.grip.owner !== i && m.grip.age === 6 && random() < [0.18, 0.3, 0.42][style])
        return press('grab')
      return input()
    }
    if (m.freeze || m.finale || m.slow % 2) return held
    const a = p.action
    if (!classic && retreat) {
      retreat = false
      return (held = input([back], [back]))
    }
    if (p.stun) {
      charging = false
      if (
        t.combo === 2 &&
        p.stun === p.reaction?.duration &&
        p.energy >= breakCost &&
        random() < [0.18, 0.35, 0.62][style]
      )
        return input([], ['heavy', 'punch'])
      if (p.down && p.vy < 0) return input([distance < 110 ? back : forward])
      return (held = input())
    }
    if (a) {
      if (!classic && !charging && a.key === 'heavy' && a.age === 4 && t.backing && random() < 0.24)
        return (held = press('taunt'))
      if (charging && (a.charge ?? 0) < chargeReady && a.age < p.moves[a.key].start) return held
      charging = false
      const connected = a.lastHit === 0 && t.stun && !p.pending
      if (connected && t.juggle && t.stun === t.reaction?.duration && random() < 0.8)
        return (held = press(t.juggle === 2 ? 'jab' : 'punch'))
      if (connected && p.progress && a.age === p.moves[a.key].start && random() < 0.83)
        return (held = press(p.style.route[p.progress]))
      if (
        a.key === 'ram' &&
        a.lastHit === 0 &&
        t.guard === 9 &&
        p.energy >= cancelCost &&
        random() < 0.5
      )
        return (held = press('taunt'))
      return (held = input())
    }
    charging = false
    if (wait-- > 0) return held
    wait = 5 + Math.floor(random() * 10)
    if (p.guard > 6) return (held = input(!classic && p.low ? [back, 'down'] : [back]))
    const r = random()
    if (p.height) return (held = distance < 108 ? press('heavy') : input())
    if (
      ((t.action && distance < 134) ||
        m.shots.some((s) => s.owner !== i && Math.abs(s.x - p.x) < 120)) &&
      random() < [0.25, 0.51, 0.78][style]
    ) {
      if (!classic && !p.guard && !p.evadeCooldown && random() < 0.12) {
        retreat = true
        return (held = input([back], [back]))
      }
      const low =
        !classic &&
        (t.low || m.shots.some((s) => s.owner !== i && s.diveAge !== undefined)) &&
        random() < 0.65
      return (held = input(low ? [back, 'down'] : [back]))
    }
    const ultimate = p.moves.super
    if (
      p.energy === rules.maxEnergy &&
      distance < ultimate.reach + ultimate.advance * ultimate.beat + 12 &&
      r < 0.83
    )
      return (held = press('super'))
    if (distance > 114) {
      const s = p.moves.slipper,
        ram = p.moves.ram
      if ((!s.reach || distance < s.reach + s.active * s.advance + 18) && r < [0.09, 0.49, 0.21][style])
        return (held = press('slipper'))
      if (r < 0.61 && distance < ram.reach + ram.active * ram.advance + 18) return (held = press('ram'))
      if (r > 0.88) return (held = input([forward], ['up']))
      return (held = input([forward], [forward]))
    }
    if (distance <= p.moves.grab.reach + 22 && r < (!classic && t.backing ? 0.48 : 0.12))
      return (held = press('grab'))
    if (!classic && !t.height && !t.down && random() < (t.backing && !t.low ? 0.56 : 0.19))
      return (held = input(['down'], [random() < 0.52 ? 'kick' : 'heavy']))
    if (t.down && r < 0.33) {
      charging = true
      return (held = press('heavy'))
    }
    if (distance <= p.moves[p.style.route[0]].reach + 18 && r < 0.42)
      return (held = press(p.style.route[0]))
    if (r > 0.93) return (held = input([back]))
    if (r > 0.87) return (held = input([forward], ['up']))
    const keys = ['kick', 'heavy', 'punch', 'upper', 'ram', 'jab', 'slipper', 'heavy']
    return (held = press(keys[Math.floor(random() * keys.length)]))
  }
}
const stats = roster.map((f) => ({
  fighter: f.id,
  games: 0,
  points: 0,
  margin: 0,
  signatures: 0,
  supers: 0,
  breaks: 0,
  followups: 0,
  pointsAgainst: roster.map(() => 0),
  stylePoints: [0, 0, 0],
  styleGames: [0, 0, 0],
}))
for (let a = 0; a < roster.length; a++)
  for (let b = 0; b < a; b++) {
    for (let n = offset; n < offset + seeds; n++)
      for (const order of [
        [a, b],
        [b, a],
      ]) {
        const game = new Match(
          'versus',
          settings,
          order.map((i) => roster[i]),
        )
        game.phase = 'playing'
        const l = bot(n * 8753 + 231, n % 3),
          r = bot(n * 7727 + 1367, Math.floor(n / 3) % 3)
        while (game.phase === 'playing') {
          const leftOpen = game.players[0].juggle,
            rightOpen = game.players[1].juggle
          game.step([l(game, 0), r(game, 1)])
          for (const e of game.events) {
            events[e.kind] = (events[e.kind] ?? 0) + 1
            if (e.kind === 'signature') stats[order[e.player]].signatures++
            if (e.kind === 'super') stats[order[e.player]].supers++
            if (e.kind === 'break') stats[order[e.player]].breaks++
            if (e.kind === 'hit' && (e.player ? rightOpen : leftOpen))
              stats[order[1 - e.player]].followups++
          }
        }
        order.forEach((id, i) => {
          const s = stats[id]
          s.games++
          const points = game.winner < 0 ? 0.5 : Number(game.winner === i)
          const style = i ? Math.floor(n / 3) % 3 : n % 3
          s.points += points
          s.pointsAgainst[order[1 - i]] += points
          s.stylePoints[style] += points
          s.styleGames[style]++
          s.margin += game.players[i].hp - game.players[1 - i].hp
        })
      }
  }
const percentage = (points, games) => (games ? Math.round((100 * points) / games) : '-')
console.log(classic ? 'Classic inputs' : 'Mixed inputs', seeds, offset)
console.table(
  ['pressure', 'zoning', 'guard'].map((style, i) => {
    const games = stats.reduce((sum, s) => sum + s.styleGames[i], 0)
    const points = stats.reduce((sum, s) => sum + s.stylePoints[i], 0)
    return { style, games, points, scorePct: games ? +((100 * points) / games).toFixed(2) : '-' }
  }),
)
if (process.argv.includes('--events')) console.log(events)
console.table(
  stats.map((s) => ({
    fighter: s.fighter,
    rounds: s.games,
    scorePct: +((100 * s.points) / s.games).toFixed(1),
    avgHP: Math.round(s.margin / s.games),
    pressure: percentage(s.stylePoints[0], s.styleGames[0]),
    zoning: percentage(s.stylePoints[1], s.styleGames[1]),
    guard: percentage(s.stylePoints[2], s.styleGames[2]),
    signatures: s.signatures,
    supers: s.supers,
    breaks: s.breaks,
    followups: s.followups,
  })),
)
if (process.argv.includes('--pairs'))
  console.table(
    stats.map((s, i) => ({
      fighter: s.fighter,
      ...Object.fromEntries(
        roster.map((f, j) => [f.id, i === j ? '-' : percentage(s.pointsAgainst[j], 2 * seeds)]),
      ),
    })),
  )
