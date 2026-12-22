import assert from 'node:assert/strict'
import type { Rollback } from '../../src/online/rollback.ts'
import { Match } from '../../src/combat/combat.ts'
import { defaults, input } from '../../src/core/content.ts'
import type { Profile } from '../../src/core/content.ts'

type DuelSetup = {
  left: number
  gap: number
  fighters?: Profile[]
}

export function playingMatch(fighters?: Profile[]) {
  const match = new Match('versus', defaults(), fighters)
  match.phase = 'playing'
  return match
}

export function startDuel({ left, gap, fighters }: DuelSetup) {
  const match = playingMatch(fighters)
  match.players[0].x = left
  match.players[1].x = left + gap
  return match
}

export function frames(match: Match, count: number, first = input(), second = input()) {
  for (let tick = 0; tick < count; tick++) match.step([first, second])
}

export function finishHitstop(match: Match) {
  frames(match, match.freeze)
  assert.equal(match.freeze, 0)
}

export function deliverRemaining(net: Rollback, packets: readonly number[]) {
  for (let frame = net.received; frame < packets.length; frame++)
    assert.ok(net.receive(frame, packets[frame]), 'Rejected frame ' + frame)
  assert.equal(net.received, packets.length)
}
