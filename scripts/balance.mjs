// Repeatable sparring benchmark. Each pair plays both seats with identical
// seeds, so the two fighters face the same mix of pressure, zoning and guard.
import { Match } from '../src/combat/combat.ts'
import { defaults } from '../src/core/content.ts'
import { readGameFile } from './manifest.mjs'
import { compilePack } from '../src/packs/packs.ts'
import { roster as original } from '../src/ui/roster.ts'
import { bot } from './sparring.mjs'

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
        const l = bot(n * 8753 + 231, n % 3, classic),
          r = bot(n * 7727 + 1367, Math.floor(n / 3) % 3, classic)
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
