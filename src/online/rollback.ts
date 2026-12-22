import { actions, input } from '../core/content.ts'
import type { Input } from '../core/content.ts'
import { Match, Fighter } from '../combat/combat.ts'
import type { Effect } from '../combat/combat.ts'
import { Footwork } from '../animation/footwork.ts'

const bits = actions.length
const heldMask = (1 << bits) - 1
export const predictionLimit = 10

// Two masks retain short taps, even when a press and release share a frame.
export function encode(keys: Input) {
  let mask = 0
  for (let i = 0; i < bits; i++) {
    if (keys.held.has(actions[i])) mask |= 1 << i
    if (keys.pressed.has(actions[i])) mask |= 1 << (i + bits)
  }
  return mask
}
function decode(mask: number, keys: Input) {
  keys.held.clear()
  keys.pressed.clear()
  for (let i = 0; i < bits; i++) {
    if (mask & (1 << i)) keys.held.add(actions[i])
    if (mask & (1 << (i + bits))) keys.pressed.add(actions[i])
  }
}

// Profiles and rules are immutable during play. Preserve Set, Infinity, nested
// state and aliases in the remaining data without serialising the entire roster.
function snapshot(m: Match): Match {
  const state = structuredClone({
    ...m,
    fighters: undefined,
    settings: undefined,
    events: [],
    players: m.players.map((p) => ({ ...p, profile: undefined })),
  })
  for (const p of state.players) {
    Object.setPrototypeOf(p, Fighter.prototype)
    Object.setPrototypeOf(p.footwork, Footwork.prototype)
    Object.assign(p, { profile: m.fighters[p.id] })
  }
  return Object.assign(Object.create(Match.prototype), state, {
    settings: m.settings,
    fighters: m.fighters,
  })
}

type PendingFrame = { before: Match; local: number; remote: number; events: Effect[] }

export class Rollback {
  match: Match
  readonly seat: number
  frame = 0
  received = 0
  private lastRemote = 0
  private pending = new Map<number, PendingFrame>()
  private future = new Map<number, number>()
  private confirmed: Effect[] = []
  private keys = [input(), input()]

  constructor(match: Match, seat: number) {
    this.match = match
    this.seat = seat
  }

  get stalled() {
    return this.pending.size >= predictionLimit || this.match.phase === 'finished'
  }
  get finished() {
    return this.match.phase === 'finished' && !this.pending.size
  }
  private simulate(local: number, remote: number) {
    decode(local, this.keys[this.seat])
    decode(remote, this.keys[1 - this.seat])
    this.match.step(this.keys)
    return this.match.events
  }
  // The relay restores packet order after reconnecting. Only a contiguous prefix is
  // authoritative. Predict held directions/buttons, never a new button edge.
  receive(frame: number, mask: number) {
    if (
      frame !== this.received ||
      frame > this.frame + predictionLimit ||
      !Number.isInteger(mask) ||
      mask < 0 ||
      mask >= 1 << (bits * 2)
    )
      return false
    this.received++
    const first = this.pending.get(frame)
    if (!first) {
      this.future.set(frame, mask)
      return true
    }
    this.lastRemote = mask & heldMask
    if (first.remote !== mask) {
      this.match = first.before
      for (const [i, entry] of this.pending) {
        if (i !== frame) entry.before = snapshot(this.match)
        entry.remote = i === frame ? mask : this.lastRemote
        const events = this.simulate(entry.local, entry.remote)
        entry.events.length = 0
        if (events.length) entry.events.push(...events)
      }
    }
    this.confirmed.push(...first.events)
    this.pending.delete(frame)
    return true
  }
  advance(local: number) {
    if (this.stalled) return false
    const frame = this.frame++
    const remote = this.future.get(frame)
    if (remote === undefined) {
      const before = snapshot(this.match)
      const events = this.simulate(local, this.lastRemote).slice()
      this.pending.set(frame, { before, local, remote: this.lastRemote, events })
    } else {
      this.future.delete(frame)
      this.lastRemote = remote & heldMask
      this.confirmed.push(...this.simulate(local, remote))
    }
    return true
  }
  // Never replay speculative sound, particles or camera shake.
  drain(recycle: Effect[] = []) {
    const events = this.confirmed
    recycle.length = 0
    this.confirmed = recycle
    return events
  }
}
