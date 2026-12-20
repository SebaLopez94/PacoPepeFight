import { Match } from '../../src/combat.ts'
import { defaults, input } from '../../src/content.ts'
import type { Profile } from '../../src/content.ts'

type DuelSetup = {
  left: number
  gap: number
  fighters?: Profile[]
}

export function startDuel({ left, gap, fighters }: DuelSetup) {
  const match = new Match('versus', defaults(), fighters)
  match.phase = 'playing'
  match.players[0].x = left
  match.players[1].x = left + gap
  return match
}

export function frames(match: Match, count: number, first = input(), second = input()) {
  for (let tick = 0; tick < count; tick++) match.step([first, second])
}
