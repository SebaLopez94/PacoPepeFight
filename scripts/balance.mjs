// Repeatable sparring benchmark. Each pair plays both seats with identical
// seeds, so the two fighters face the same mix of pressure, zoning and guard.
import { Match } from '../src/combat.ts'
import { defaults, input, rules } from '../src/content.ts'
import { roster } from '../src/roster.ts'
import { comboButtons } from '../src/styles.ts'

const seeds = Number(process.argv[2] ?? 24)
const offset = Number(process.argv[3] ?? 0)
const settings = defaults()
function bot(seed, style) {
  let wait = 0,
    held = input()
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
    if (m.freeze) return held
    const a = p.action
    if (a?.lastHit === 0 && a.age === p.moves[a.key].start && p.progress && random() < 0.83)
      return press(p.style.route[p.progress])
    if (wait-- > 0) return held
    wait = 5 + Math.floor(random() * 10)
    if (p.stun > 6 || p.guard > 6 || a) return (held = input())
    const r = random()
    if (p.height) return (held = distance < 108 ? press('heavy') : input())
    if (
      ((t.action && distance < 134) ||
        m.shots.some((s) => s.owner !== i && Math.abs(s.x - p.x) < 120)) &&
      random() < [0.25, 0.51, 0.78][style]
    )
      return (held = input([back]))
    if (p.energy === rules.maxEnergy && distance < p.moves.super.reach + 12 && r < 0.83)
      return (held = press('super'))
    if (distance > 114) {
      if (r < [0.09, 0.49, 0.21][style]) return (held = press('slipper'))
      if (r < 0.61 && distance < 217) return (held = press('ram'))
      if (r > 0.88) return (held = input([forward], ['up']))
      return (held = input([forward], [forward]))
    }
    if (distance < 61 && r < 0.12) return (held = press('grab'))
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
          game.step([l(game, 0), r(game, 1)])
          for (const e of game.events) {
            if (e.kind === 'signature') stats[order[e.player]].signatures++
            if (e.kind === 'super') stats[order[e.player]].supers++
          }
        }
        order.forEach((id, i) => {
          const s = stats[id]
          s.games++
          s.points += game.winner < 0 ? 0.5 : Number(game.winner === i)
          s.margin += game.players[i].hp - game.players[1 - i].hp
        })
      }
  }
console.table(
  stats.map((s) => ({
    fighter: s.fighter,
    rounds: s.games,
    scorePct: +((100 * s.points) / s.games).toFixed(1),
    avgHP: Math.round(s.margin / s.games),
    signatures: s.signatures,
    supers: s.supers,
  })),
)
