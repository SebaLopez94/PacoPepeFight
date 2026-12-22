import { rewardMovement, updateRest } from './passives.ts'
import { rules as R, input, churumbel } from '../core/content.ts'
import type { Input, Mode, Settings, Profile } from '../core/content.ts'
import type { Box, Effect, Projectile } from './combat-types.ts'
import { Fighter } from './fighter.ts'
import { emit } from './combat-events.ts'
import { cpuInput } from './cpu.ts'
import { advanceAction } from './combat-actions.ts'
import { readCommands } from './combat-input.ts'
import { moveFighter, separate, updateFootwork } from './movement.ts'
import { contacts } from './contacts.ts'
import { applyHit } from './hit-resolution.ts'
import { intercept, gripStep, clashStep } from './exchanges.ts'
import type { Grip, Clash } from './exchanges.ts'

// Public entry point used by the game and by rollback when restoring prototypes.
export { Fighter }
export type { Box, Effect }

export class Match {
  players: Fighter[]
  score = [0, 0]
  round = 1
  phase: 'intro' | 'playing' | 'outro' | 'finished' = 'intro'
  winner = -1
  age = 0
  clock: number
  freeze = 0
  slow = 0
  halfStep = false
  // Timed in display ticks, outside the round clock. A KO uses the outro instead.
  finale?: { owner: number; ko: boolean; age: number; length: number }
  tick = 0
  shots: Projectile[] = []
  grip?: Grip
  clash?: Clash
  events: Effect[] = []
  mode: Mode
  settings: Settings
  private seed = 7351
  private ai = input()
  private tauntCounts = [0, 0]
  private comeback?: { speaker: number; line: string; at: number }
  fighters: Profile[]
  private spawn() {
    return this.fighters.map((profile, i) => new Fighter(i, profile))
  }
  constructor(mode: Mode, settings: Settings, fighters = [churumbel, churumbel]) {
    this.fighters = fighters
    this.players = this.spawn()
    this.mode = mode
    this.settings = settings
    this.clock = settings.seconds * R.hz
    if (mode === 'training') {
      this.phase = 'playing'
      for (const p of this.players) p.energy = R.maxEnergy
    }
  }
  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  provoke(p: Fighter) {
    if (p.profile.ability === 'patience' && !p.angry) return
    const pending = this.comeback
    this.comeback = undefined
    // A second human can deliver the punchline early with their own taunt.
    if (pending?.speaker === p.id) {
      p.say(pending.line)
      return
    }
    const rival = this.players[1 - p.id]
    const pair = p.profile.rivals?.[rival.profile.id]
    const lines = p.profile.taunts
    const turn = this.tauntCounts[p.id]++ % (lines.length + (pair ? 1 : 0))
    if (pair && turn === 0) {
      p.say(pair.opening)
      this.comeback = { speaker: rival.id, line: pair.reply, at: this.tick + Math.round(1.35 * R.hz) }
      return
    }
    const offset = p.profile.id === rival.profile.id && p.id === 1 ? Math.floor(lines.length / 2) : 0
    p.say(lines[(turn - (pair ? 1 : 0) + offset) % lines.length])
  }
  private endRound() {
    this.comeback = undefined
    this.slow = 0
    this.halfStep = false
    const [a, b] = this.players
    this.winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1
    if (!this.finale?.ko || this.finale.owner !== this.winner) this.finale = undefined
    if (this.winner >= 0) this.score[this.winner]++
    this.phase = 'outro'
    this.age = 0
    this.shots = []
    this.players.forEach((p) => {
      if (p.id === this.winner && !this.players[1 - p.id].hp) p.finishingAction = p.action
      p.action = undefined
      p.vx = 0
      p.pending = undefined
    })
    if (a.hp && b.hp) this.freeze = 0
    if (!this.finale) emit(this, 'finish', a)
  }
  step(keys: Input[]) {
    this.events.length = 0
    this.halfStep = false
    const skip = this.slow > 0 && !this.freeze && this.slow % 2 === 1
    if (!skip)
      for (const p of this.players) {
        p.previousX = p.x
        p.previousY = p.y
      }
    if (this.phase === 'finished') return
    // Let the hit read before the wipe. KO hitstop is part of the existing
    // outro budget, so a finishing blow doesn't postpone the next round.
    if (this.freeze && (this.finale || this.phase === 'outro')) {
      if (this.phase === 'outro') this.age++
      this.freeze--
      return
    }
    if (this.finale) {
      const scene = this.finale
      if (++scene.age === 15) emit(this, 'climax', this.players[scene.owner])
      if (scene.ko && scene.age === 36) emit(this, 'finish', this.players[scene.owner])
      if (scene.age >= scene.length) this.finale = undefined
      else if (!scene.ko) return
    }
    if (this.phase === 'intro') {
      for (const p of this.players) if (this.age === 24 + p.id * 19) emit(this, 'arrival', p)
      if (++this.age === R.intro) {
        this.phase = 'playing'
        this.age = 0
        emit(this, 'start', this.players[0])
      }
      return
    }
    if (this.phase === 'outro') {
      // Slow the launch, then accelerate into the landing. Never delay a timeout.
      const slow = this.players.some((p) => !p.hp) && this.age < 32
      for (const p of this.players) moveFighter(this, p, slow ? 0.24 + 0.48 * (this.age / 32) ** 3 : 1)
      if (++this.age >= R.outro) {
        if (Math.max(...this.score) >= this.settings.wins) this.phase = 'finished'
        else {
          this.players = this.spawn()
          this.ai = input()
          this.clock = this.settings.seconds * R.hz
          this.phase = 'intro'
          this.age = 0
          this.round++
          this.freeze = 0
        }
      }
      return
    }
    if (this.grip || this.clash) {
      if (this.grip) gripStep(this, keys, () => this.random())
      else clashStep(this, keys)
      if (this.mode !== 'training' && this.players.some((p) => !p.hp)) this.endRound()
      return
    }
    const inputs = this.mode === 'cpu' ? [keys[0], cpuInput(this, this.ai, () => this.random())] : keys
    readCommands(this, inputs)
    if (this.freeze) {
      this.freeze--
      return
    }
    // Keep sampling button edges at 60 Hz during the six half-speed steps.
    if (this.slow) {
      this.slow--
      if (skip) {
        this.halfStep = true
        return
      }
    }
    this.tick++
    for (const p of this.players) advanceAction(this, p, this.players[1 - p.id], inputs[p.id])
    // Dialogue only. Never lock the other fighter into a move or alter their inputs.
    if (this.comeback && this.tick >= this.comeback.at) {
      this.players[this.comeback.speaker].say(this.comeback.line)
      this.comeback = undefined
    }
    for (const p of this.players) moveFighter(this, p)
    separate(this.players)
    for (const p of this.players) rewardMovement(this, p)
    const hits = contacts(this)
    if (
      (hits[0]?.key === 'grab' ||
        (this.players[0].action?.key === 'super' && this.players[1].action?.key === 'super')) &&
      intercept(this, hits, () => this.random())
    )
      return
    // A simultaneous strike interrupts the hold. A grab can only do
    // damage from gripStep, never as an ordinary instantaneous hit.
    for (const hit of hits) if (hit.key !== 'grab') applyHit(this, hit)
    for (const p of this.players) {
      updateFootwork(p)
      updateRest(p, inputs[p.id])
    }
    if (this.mode === 'training') {
      for (const p of this.players) {
        p.energy = R.maxEnergy
        if (!p.stun && p.hp === 0) p.hp = R.life
        if (!p.stun && p.hp < R.life) p.hp = Math.min(R.life, p.hp + 3)
      }
    } else if (--this.clock <= 0 || this.players.some((p) => !p.hp)) this.endRound()
  }
}
