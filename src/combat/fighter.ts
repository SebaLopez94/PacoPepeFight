import { ultimateBox } from '../ultimates/contact.ts'
import { Footwork } from '../animation/footwork.ts'
import { patience } from '../fighters/juan.ts'
import { pedometer } from '../fighters/aj.ts'
import { styles } from './styles.ts'
import type { Condition } from './styles.ts'
import { beach } from '../fighters/coca.ts'
import { rules as R, clamp, churumbel } from '../core/content.ts'
import type { Attack, Profile } from '../core/content.ts'
import type { Action, Box, Pending, ResponsePose } from './combat-types.ts'

const powerCap = (n: number) => clamp(n, 0, R.maxEnergy)

export class Fighter {
  id: number
  x: number
  face: number
  height = 0
  vy = 0
  vx = 0
  recoil = 0
  reaction?: {
    response: ResponsePose
    low: boolean
    force: number
    duration: number
    direction: number
    launch?: number
    attack?: Attack
    step?: number
    grounded?: number
    roll?: number
  }
  juggle = 0
  wallReady = false
  bounced = false
  recoverDir = 0
  hp = R.life
  energy = 0
  stun = 0
  guard = 0
  guardWear = 0
  guardDelay = 0
  guardBroken = false
  evade = 0
  evadeCooldown = 0
  feint = 0
  feintCooldown = 0
  down = false
  low = false
  backing = false
  dash = 0
  lastTap = -Infinity
  lastDir = 0
  action?: Action
  finishingAction?: Action
  pending?: Pending
  jumpUntil = -1
  dashUntil = -1
  combo = 0
  progress = 0
  condition?: Condition
  cloud?: { x: number; life: number }
  riposte = 0
  sniff = 0
  signatureTime = 0
  payoffTime = 0
  private taxRemainder = 0
  get style() {
    return this.profile.style ?? styles[this.profile.rig]
  }
  gain(n: number) {
    if (this.condition?.kind === 'timeout') return
    if (this.condition?.kind === 'fine') {
      const tenths = n * 7 + this.taxRemainder
      n = Math.floor(tenths / 10)
      this.taxRemainder = tenths % 10
    } else this.taxRemainder = 0
    this.energy = powerCap(this.energy + n)
  }
  label = ''
  labelTime = 0
  speechTime = 0
  speech = ''
  profile: Profile
  takeoffSide = 0
  // Visual timing runs on the match clock, so replay and hitstop preserve the pose.
  flight?: { start: number; landed?: number; force: number }
  trips = 0
  steps = 0
  readonly footwork = new Footwork()
  previousX: number
  previousY = R.ground
  // Drawing cues only. Match ticks keep them stable during hitstop and rollback.
  turnedAt = -Infinity
  guardReleasedAt = -Infinity
  techAt = -Infinity
  warnings = 0
  readonly inventions = new Set<string>()
  patienceHits = 0
  temper = 0
  get angry() {
    return this.temper > 0
  }
  losePatience(line: string) {
    this.patienceHits = 0
    this.temper = patience.duration
    this.say(this.profile.sprites ? this.profile.taunts[0] : line)
  }
  idleTicks = 0
  get resting() {
    return this.idleTicks >= beach.delay
  }
  constructor(id: number, profile: Profile = churumbel) {
    if (!profile) throw new Error('Choose a fighter from the active game')
    this.profile = profile
    this.id = id
    this.x = R.width * (id === 0 ? 0.29 : 0.71)
    this.previousX = this.x
    this.face = id === 0 ? 1 : -1
  }
  get moves() {
    return this.profile.moves
  }
  get boosted() {
    return this.steps >= pedometer.goal
  }
  say(line: string) {
    if (this.profile.ability === 'patience' && !this.angry) return
    this.speech = line
    this.speechTime = line.includes('\n') ? Math.round(R.hz * 2.7) : R.hz * 2
  }
  get rage() {
    return this.angry || (this.profile.ability === 'rage' && this.hp < R.life * R.rageThreshold)
  }
  get y() {
    return R.ground - this.height
  }
  get hurtbox(): Box {
    const seated = this.resting || (this.action?.key === 'taunt' && this.profile.ability === 'afk')
    const h = this.low
      ? 87
      : seated
        ? 110
        : this.profile.ability === 'travel'
          ? 156
          : this.profile.ability === 'discipline'
            ? 125
            : 139
    return { x: this.x - 23, y: this.y - h, w: 46, h }
  }
  get hitbox(): Box | undefined {
    const a = this.action
    if (!a) return
    const m = this.moves[a.key]
    const frame = a.age - m.start
    if (!m.reach || frame < 0 || frame >= m.active) return
    if (a.key === 'super') return ultimateBox(this, frame)
    const upper = a.key === 'upper'
    const h = upper ? 140 : a.key === 'grab' ? 80 : 46
    const top = upper
      ? 185
      : a.low
        ? 55
        : a.air
          ? 80
          : a.key === 'ram'
            ? 89
            : a.key === 'grab'
              ? 98
              : 120
    return { x: this.x + (this.face > 0 ? 0 : -m.reach), y: this.y - top, w: m.reach, h }
  }
  announce(label: string, ticks = 48) {
    this.label = label
    this.labelTime = ticks
  }
}
