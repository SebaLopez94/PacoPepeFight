import { compilePack } from '../src/packs/packs.ts'
import { parsePack } from '../src/packs/pack-schema.ts'
import { cpuInput } from '../src/combat/cpu.ts'
import { Match } from '../src/combat/combat.ts'
import { defaults, input, rules } from '../src/core/content.ts'

export type FightResult = {
  finished: boolean
  // Position in the pair, or -1 while there is no winner.
  winner: number
  score: number[]
  seconds: number
  hits: number[]
  specials: number[]
  ultimates: number[]
}

// Two CPUs play a whole match. The same pack, pair and seed always give the same result.
export function simulateFight(
  data: unknown,
  { pair = [0, 1], seed = 1, seconds = 600 }: { pair?: number[]; seed?: number; seconds?: number } = {},
): FightResult {
  const { fighters } = compilePack(parsePack(data))
  if (pair.length !== 2 || pair.some((i) => !fighters[i])) throw Error('Unknown fighters')
  if (!Number.isSafeInteger(seed) || !(seconds > 0 && seconds <= 3600)) throw Error('Invalid simulation')
  const match = new Match(
    'versus',
    defaults(),
    pair.map((i) => fighters[i]),
  )
  let state = seed >>> 0
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const held = [input(), input()]
  const count = () => [0, 0]
  const hits = count(),
    specials = count(),
    ultimates = count()
  let ticks = 0
  while (match.phase !== 'finished' && ticks < seconds * rules.hz) {
    // The CPU always plays the second seat, so the first one sees the match mirrored.
    const { players, shots, settings, tick, slow, freeze } = match
    const mirrored = {
      settings,
      tick,
      slow,
      freeze,
      players: [players[1], players[0]] as typeof players,
      shots: shots.map((s) => ({ ...s, owner: 1 - s.owner })),
    }
    const before = players.map((p) => p.action)
    match.step([cpuInput(mirrored, held[0], random), cpuInput(match, held[1], random)])
    ticks++
    for (const [i, p] of match.players.entries()) {
      if (!p.action || p.action === before[i]) continue
      if (p.action.key === 'slipper') specials[i]++
      if (p.action.key === 'super') ultimates[i]++
    }
    for (const event of match.events) if (event.kind === 'hit') hits[1 - event.player]++
  }
  const finished = match.phase === 'finished'
  return {
    finished,
    winner: finished ? match.winner : -1,
    score: [...match.score],
    seconds: Math.round(ticks / rules.hz),
    hits,
    specials,
    ultimates,
  }
}
