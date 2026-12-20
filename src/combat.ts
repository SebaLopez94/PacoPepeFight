import {
  cancelCost,
  breakCost,
  chargeReady,
  normal,
  wantsBreak,
  canCancel,
  windUp,
  launchFollow,
  clearFall,
  wall,
  escape,
} from './techniques.ts'
import { chamuyo } from './fede.ts'
import { prototypes, patentBonus } from './paco.ts'
import { Footwork } from './footwork.ts'
import { gaits, riseTicks } from './gaits.ts'
import { hydraulicBonus } from './emilio.ts'
import { patience, outbursts } from './juan.ts'
import { pedometer } from './aj.ts'
import { styles, comboButtons, inflict, pace } from './styles.ts'
import { blockLine } from './ringside.ts'
import type { Condition } from './styles.ts'
import { beach } from './coca.ts'
import { interest, sideB } from './seba.ts'
import { travelBonus, lowFlight, droneAltitude } from './lazaro.ts'
import { report } from './pilar.ts'
import { rules as R, clamp, input, churumbel } from './content.ts'
import type { Attack, Button, Input, Mode, Settings, Profile, Pose } from './content.ts'

type Command = { key: Attack; low: boolean; limited?: boolean; diving?: boolean }
type Pending = Command & { expires: number; link: boolean; next?: Command }
type Action = {
  key: Attack
  fromStep?: boolean
  limited?: boolean
  diving?: boolean
  age: number
  lastHit: number
  low: boolean
  air: boolean
  charge?: number
  blocked?: boolean
  superScale?: number
  kickback?: { at: number; strength: number }
}
export type Box = { x: number; y: number; w: number; h: number }
export type Effect = {
  kind:
    | 'hit'
    | 'block'
    | 'throw'
    | 'swing'
    | 'takeoff'
    | 'land'
    | 'super'
    | 'finish'
    | 'start'
    | 'sneeze'
    | 'guitar'
    | 'goal'
    | 'smoke'
    | 'trip'
    | 'signature'
    | 'sniff'
    | 'arrival'
    | 'level'
    | 'coin'
    | 'profit'
    | 'bell'
    | 'chalk'
    | 'climax'
    | 'drone'
    | 'boarding'
    | 'cabaret'
    | 'break'
    | 'cancel'
    | 'perfect'
    | 'wall'
    | 'charged'
    | 'boom'
    | 'snap'
    | 'kickDrum'
    | 'hydraulic'
    | 'pour'
    | 'voiceNote'
    | 'brew'
    | 'record'
    | 'groove'
    | 'sip'
  force?: number
  direction?: number
  low?: boolean
  counter?: boolean
  attack?: Attack
  x: number
  y: number
  player: number
}
type Projectile = {
  owner: number
  x: number
  y: number
  dx: number
  life: number
  sideBAge?: number
  diveAge?: number
}
type ResponsePose = 'face' | 'body' | 'leg' | 'upper' | 'stagger' | 'guard'
type Impact = {
  response: ResponsePose
  x: number
  y: number
  direction: number
  air: boolean
  charged: boolean
  superScale?: number
  perfect: boolean
  projectile: boolean
  owner: number
  key: Attack
  last: boolean
  blocked: boolean
  counter: boolean
  low: boolean
  rage: boolean
}
const overlaps = (a: Box, b: Box) =>
  a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h
const specialKeys: Attack[] = ['ram', 'upper', 'slipper', 'super']
// Horizontal release point relative to the fighter, in stage pixels.
const releaseX: Partial<Record<Pose, number>> = {
  toss: 61,
  mate: 59,
  toaster: 58,
  finger: 68,
  paperPlane: 66,
}
const projectileSound: Partial<Record<Pose, Effect['kind']>> = {
  mate: 'pour',
  toaster: 'bell',
  launch: 'drone',
  finger: 'boom',
  sneeze: 'sneeze',
  puff: 'smoke',
  smokeRing: 'smoke',
  toss: 'record',
}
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
function selectAttack(p: Fighter, keys: Input): Attack | undefined {
  const { held, pressed } = keys
  if (pressed.has('super') && p.energy >= R.maxEnergy && !p.height) return 'super'
  if (pressed.has('special') && !p.height) {
    if (held.has('down')) return 'upper'
    return held.has(p.face > 0 ? 'right' : 'left') ? 'ram' : 'slipper'
  }
  // During an attack the previous light button may still be held. Only
  // two fresh edges (including the pad trigger) are an intentional grab.
  if (
    !p.height &&
    ((pressed.has('jab') && pressed.has('kick')) ||
      (!p.action &&
        !p.pending &&
        ((pressed.has('jab') && held.has('kick')) || (pressed.has('kick') && held.has('jab')))))
  )
    return 'grab'
  for (const key of ['punch', 'heavy', 'jab', 'kick', 'taunt'] as const)
    if (pressed.has(key) && !(key === 'punch' && p.condition?.kind === 'detention')) return key
}

function progressAfter(route: Attack[], progress: number, key: Attack) {
  // A missed branch must end the route. Restarting it on the very same
  // hit lets AJ loop kick → jab → kick forever against the wall.
  return route[progress] === key ? progress + 1 : 0
}

function canLink(p: Fighter, from: Attack, to: Attack, progress: number) {
  return !!p.moves[from].chain?.includes(to) || (progress > 0 && p.style.route[progress] === to)
}

// A link belongs to a particular strike. Even an early press can wait for
// its final active frame, but cannot leak out as a new attack after a miss.
function queueAttack(p: Fighter, command: Command, tick: number) {
  const a = p.action
  const route = p.style.route
  const progress = a && a.lastHit < 0 ? progressAfter(route, p.progress, a.key) : p.progress
  const first = p.pending
  if (first && (first.link || !a) && first.expires > tick) {
    if (first.next) return
    const after = progressAfter(route, progress, first.key)
    if (canLink(p, first.key, command.key, after)) {
      first.next = command
      return
    }
  }
  const remaining = a ? p.moves[a.key].start + p.moves[a.key].active - a.age : 0
  const link = !!a && (a.lastHit >= 0 || remaining > 0) && canLink(p, a.key, command.key, progress)
  p.pending = { ...command, link, expires: tick + (link ? Math.max(R.buffer, remaining) : R.buffer) }
}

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
  private cpu() {
    const [target, p] = this.players
    const level = this.settings.difficulty
    const distance = Math.abs(target.x - p.x)
    const forward = p.face === 1 ? 'right' : 'left',
      back = p.face === 1 ? 'left' : 'right'
    // Decide once at each opening, with no extra rolls during hitstop.
    if (!this.freeze && level && !(this.slow % 2)) {
      if (
        p.stun &&
        target.combo === 2 &&
        p.stun === p.reaction?.duration &&
        p.energy >= breakCost &&
        this.random() < (level === 2 ? 0.55 : 0.18)
      )
        return input([], ['heavy', 'punch'])
      if (p.down && p.vy < 0) return input([distance < 105 ? back : forward])
      const a = p.action
      if (
        a &&
        a.lastHit >= 0 &&
        target.juggle &&
        (target.bounced ? target.stun === target.reaction?.duration : a.age === p.moves[a.key].start) &&
        !p.pending &&
        this.random() < (level === 2 ? 0.86 : 0.5)
      ) {
        return input([], [target.juggle === 2 ? 'jab' : 'punch'])
      }
    }
    if (
      !this.freeze &&
      p.progress &&
      p.action?.lastHit === 0 &&
      p.action.age === p.moves[p.action.key].start &&
      this.random() < [0.25, 0.62, 0.9][level]
    ) {
      const buttons = comboButtons[p.style.route[p.progress]]!.map((k) => (k === 'right' ? forward : k))
      return input(buttons, buttons)
    }
    if (this.freeze || this.tick % [27, 16, 9][level] !== 1) {
      this.ai.pressed.clear()
      return this.ai
    }
    const held: Button[] = [],
      pressed: Button[] = []
    const follow = p.style.follow
    const finisher = p.moves[follow]
    const range = finisher.reach ? finisher.reach + finisher.advance * finisher.active + 21 : R.width
    const canSpend =
      target.condition?.kind === p.style.kind &&
      target.condition.left > finisher.start &&
      !target.down &&
      !p.stun &&
      !p.action &&
      !p.guard &&
      !p.height &&
      distance <= range &&
      !(follow === 'punch' && p.condition?.kind === 'detention')
    const danger =
      (!!target.action && distance < 115) ||
      this.shots.some((s) => s.owner === 0 && Math.abs(s.x - p.x) < 135)
    if (danger && this.random() < [0.18, 0.44, 0.73][level]) {
      held.push(back)
      if (target.low) held.push('down')
    } else if (canSpend && this.random() < [0.2, 0.5, 0.78][level]) {
      // Use the same directional commands and jump timing as a human.
      if (p.style.kind === 'spam') pressed.push('up')
      for (const key of comboButtons[follow]!) {
        if (key === 'right') held.push(forward)
        else pressed.push(key)
      }
    } else if (distance > 92) {
      held.push(forward)
      const roll = this.random()
      if (roll < 0.15) pressed.push('up')
      else if (roll < 0.38) {
        if (distance > 176 && !p.moves.slipper.reach) {
          held.pop()
          if (p.profile.ability === 'travel' && target.low) held.push(back)
        }
        pressed.push('special')
      }
    } else if (this.random() < [0.62, 0.81, 0.96][level]) {
      const options: Button[] = ['heavy', 'kick', 'punch', 'jab', 'special']
      const attack =
        p.energy >= R.maxEnergy
          ? 'super'
          : this.random() < 0.35
            ? (p.style.route[0] as 'kick' | 'jab')
            : options[Math.floor(this.random() * options.length)]
      if (attack === 'special') held.push('down')
      pressed.push(attack)
    } else held.push(back)
    this.ai = input(held, pressed)
    return this.ai
  }
  private emit(kind: Effect['kind'], p: Fighter, y = p.y - 80, attack?: Attack, force?: number) {
    this.events.push({ kind, x: p.x, y, player: p.id, attack, force })
  }
  private provoke(p: Fighter) {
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
      p.say(pair[0])
      this.comeback = { speaker: rival.id, line: pair[1], at: this.tick + Math.round(1.35 * R.hz) }
      return
    }
    const offset = p.profile.id === rival.profile.id && p.id === 1 ? Math.floor(lines.length / 2) : 0
    p.say(lines[(turn - (pair ? 1 : 0) + offset) % lines.length])
  }
  private begin(p: Fighter, pending: Pending) {
    const { key, low, next } = pending
    const air = p.height > 0 || p.vy > 0
    p.action = {
      key,
      fromStep: !!p.vx && !air,
      limited: pending.limited,
      diving: pending.diving,
      age: 0,
      lastHit: -1,
      low: low && !air && !specialKeys.includes(key) && key !== 'grab' && key !== 'taunt',
      air,
    }
    if (key === 'jab' && p.riposte) {
      p.action.age = p.moves.jab.start - 1
      p.riposte = 0
      p.announce('¡Turno de palabra!')
    }
    p.low = p.action.low
    p.pending = undefined
    if (next) queueAttack(p, next, this.tick)
    p.jumpUntil = p.dashUntil = -1
    p.backing = false
    p.dash = 0
    if (!p.action.air) p.vx = 0
    if (
      key === 'slipper' &&
      p.progress === p.style.route.length - 1 &&
      p.style.route[p.progress] === 'slipper'
    ) {
      const rival = this.players[1 - p.id]
      if (rival.stun) {
        const extra = Math.max(0, p.moves.slipper.start + 22 - rival.stun)
        rival.stun += extra
        if (rival.reaction) rival.reaction.duration += extra
      }
    }
    if (key === 'super') {
      if (p.profile.ability === 'patience') p.losePatience(outbursts[2])
      p.energy = 0
      this.freeze = R.freezeSuper
      this.emit('super', p)
    }
    if (key === 'taunt') this.provoke(p)
    if (specialKeys.includes(key) || key === 'grab')
      p.announce(
        p.profile.sprites ? p.moves[key].name : pending.diving
          ? lowFlight.name
          : pending.limited
            ? sideB.name
            : p.angry && key === 'super'
              ? 'La última croqueta'
              : p.moves[key].name,
        key === 'super' ? 90 : 68,
      )
  }
  private control(p: Fighter, other: Fighter, keys: Input) {
    if (p.flight?.landed !== undefined && this.tick - p.flight.landed >= 10) p.flight = undefined
    if (p.temper && !--p.temper) p.speechTime = 0
    if (p.signatureTime) p.signatureTime--
    if (p.payoffTime) p.payoffTime--
    if (p.riposte) p.riposte--
    if (p.sniff) p.sniff--
    if (p.cloud && !--p.cloud.life) p.cloud = undefined
    const state = p.condition
    if (state) {
      if (--state.left <= 0) p.condition = undefined
      else if (state.kind === 'cold' && (state.life - state.left) % (85 - state.level * 12) === 0) {
        p.sniff = 11
        this.emit('sniff', p)
      }
    }
    if (p.labelTime > 0) p.labelTime--
    if (p.speechTime > 0) p.speechTime--
    if (!p.action && !p.stun && !p.guard && p.x !== other.x) {
      const face = Math.sign(other.x - p.x)
      if (p.face !== face) p.turnedAt = this.tick
      p.face = face
    }
    if (p.stun || p.guard) {
      if (p.down && p.height && p.vy < 0)
        p.recoverDir = Number(keys.held.has('right')) - Number(keys.held.has('left'))
      // A relaunch can outlast the nominal stun. Get up only after ground contact.
      if (p.down && p.height && p.stun === 1) p.stun++
      if (p.stun && --p.stun === 0) {
        if (!p.reaction?.launch) p.reaction = undefined
        p.down = false
        other.combo = 0
        other.progress = 0
      }
      if (p.guard && --p.guard === 0) {
        p.guardReleasedAt = this.tick
        p.reaction = undefined
      }
      p.vx = 0
      return
    }
    if (p.action) {
      const a = p.action,
        m = p.moves[a.key]
      if (windUp(p, keys)) {
        if (a.charge === chargeReady) this.emit('charged', p)
        return
      }
      a.age++
      if (a.age >= m.start + m.active + m.recovery) {
        if (
          p.profile.ability === 'chamuyo' &&
          a.key === 'taunt' &&
          Math.abs(p.x - other.x) <= chamuyo.reach
        ) {
          const before = p.energy
          p.gain(chamuyo.energy)
          if (p.energy > before) {
            p.announce('¡Picó! +' + (p.energy - before), 62)
            this.emit('voiceNote', p)
          }
        }
        p.action = undefined
      }
    }
    if (
      p.pending?.link &&
      (!p.action ||
        (p.action.lastHit < 0 &&
          p.action.age >= p.moves[p.action.key].start + p.moves[p.action.key].active))
    ) {
      p.pending = undefined
    }
    const direction = Number(keys.held.has('right')) - Number(keys.held.has('left'))
    if (!p.action && !p.height) {
      p.low = keys.held.has('down')
      p.backing = direction === -p.face
      if (p.dashUntil >= this.tick) {
        if (direction === p.lastDir && p.condition?.kind !== 'spam') p.dash = R.dashTicks
        p.dashUntil = -1
      }
      const inCloud = other.cloud && Math.abs(other.cloud.x - p.x) < 65
      const speed =
        (p.profile.ability === 'rage' && !p.backing && !p.dash ? 0.9 : 1) *
        (p.backing && p.condition?.kind === 'butter' ? 0.7 : 1) *
        (!p.backing && p.condition?.kind === 'scalded' ? 0.75 : 1) *
        pace(p.condition) *
        (inCloud ? 0.64 : 1) *
        (p.sniff ? 0.24 : 1)
      p.vx = p.low
        ? 0
        : direction *
          (p.dash ? R.dashSpeed : p.backing ? R.retreat : R.walk) *
          (p.boosted ? pedometer.boost : 1) *
          speed
      if (p.dash) p.dash--
      // Ground-only moves and jumps cannot start on the same tick.
      const groundMove = p.pending && (specialKeys.includes(p.pending.key) || p.pending.key === 'grab')
      if (p.jumpUntil >= this.tick && !groundMove) {
        p.jumpUntil = -1
        p.dash = 0
        if (p.profile.ability === 'travel' && direction === p.face) p.takeoffSide = p.face
        p.vy = R.jump * (p.condition?.kind === 'rubble' ? Math.sqrt(0.75) : 1)
        p.flight = { start: this.tick, force: p.vy / R.jump }
        p.low = false
        p.backing = false
        p.vx = direction * (p.takeoffSide ? 4.25 : R.walk)
        this.emit('takeoff', p, p.y, undefined, p.flight.force)
      }
    }
    const pending = p.pending
    if (pending && !(pending.key === 'punch' && p.condition?.kind === 'detention')) {
      const cancel =
        p.action &&
        !p.action.blocked &&
        p.action.lastHit >= 0 &&
        canLink(p, p.action.key, pending.key, p.progress)
      const chase = launchFollow(p, other, pending.key)
      if (!p.action || cancel || chase) {
        if (chase && p.height) p.vx = p.face * 2.35
        this.begin(p, pending)
      }
    }
    if (!p.action) return
    const a = p.action,
      m = p.moves[a.key],
      frame = a.age - m.start
    if (frame === 0) {
      if (a.key === 'slipper' && !m.reach) {
        const speed = a.diving ? lowFlight.speed : m.speed
        this.shots.push({
          owner: p.id,
          x: p.x + p.face * (releaseX[m.pose] ?? 42),
          y:
            p.y -
            (m.pose === 'toaster' ? 104 : m.pose === 'finger' ? 103 : m.pose === 'smokeRing' ? 114 : 98),
          diveAge: a.diving ? 0 : undefined,
          sideBAge: a.limited ? 0 : undefined,
          dx: p.face * (a.limited ? sideB.slow : (speed ?? R.throwSpeed)),
          life: speed ? Math.ceil(R.width / speed) : R.throwLife,
        })
        this.emit(projectileSound[m.pose] ?? 'throw', p)
      } else if (m.power) this.emit('swing', p, p.y - 80, a.key, m.power / 135)
      if (p.profile.ability === 'diesel' && (a.key === 'upper' || m.pose === 'levers'))
        this.emit('hydraulic', p)
      if (a.key === 'upper') {
        p.vy = 6.8
        if (p.profile.ability === 'interest') this.emit('brew', p)
        if (p.profile.ability === 'afk') this.emit('level', p)
      }
    }
    if (frame >= 0 && frame < m.active) {
      if (m.pose === 'monologue' && m.beat && frame % m.beat === 0) this.emit('voiceNote', p)
      if (m.pose === 'mix' && m.beat && frame % m.beat === 0) this.emit('kickDrum', p)
      if (m.pose === 'doubleShot' && m.beat && frame % m.beat === 0) this.emit('snap', p)
      if (m.pose === 'code' && m.beat && frame % m.beat === 0)
        this.emit('cabaret', p, p.y - 94, a.key, frame / m.beat)
      if (m.pose === 'solo' && m.beat && frame % m.beat === 0) this.emit('guitar', p)
      if (m.pose === 'order' && m.beat && frame % m.beat === 0)
        this.emit(frame + m.beat >= m.active ? 'bell' : 'chalk', p)
      if (m.pose === 'headphones' && m.beat && frame % m.beat === 0)
        this.emit('groove', p, p.y - 94, a.key, frame / m.beat)
      if (m.pose === 'sip' && frame === 8) this.emit('sip', p)
      if (a.key === 'super' && p.profile.ability === 'afk' && m.beat && frame % m.beat === 0)
        this.emit('trip', p)
      if (a.key === 'grab' && p.profile.ability === 'rage' && p.progress === 2 && a.lastHit < 0)
        p.x += p.face * 8
      if (!a.air && a.lastHit < 0) p.x += m.advance * p.face
    }
  }
  private move(p: Fighter, dt = 1) {
    // The last get-up drawings are interruptible. They grant no extra stun
    // or invulnerability, and use the same slow-motion clock as a finishing KO.
    const r = p.reaction
    if (r?.launch) {
      r.step = dt
      if (r.grounded !== undefined) r.grounded += dt
      if (
        !p.stun &&
        (p.action || p.vx || p.low || p.flight || (r.grounded ?? 0) >= riseTicks[p.profile.rig])
      )
        p.reaction = undefined
    }
    p.x = clamp(p.x + (p.vx + p.recoil) * dt, R.edge, R.width - R.edge)
    p.recoil *= R.friction ** dt
    if (p.vy || p.height) {
      const verticalSpeed = p.vy
      p.height += verticalSpeed * dt
      p.vy -= R.gravity * dt
      if (this.phase === 'playing' && wall(p)) {
        this.emit('wall', p, p.y - 62)
        this.freeze = Math.max(this.freeze, 4)
        this.players[1 - p.id].announce('¡REBOTE!', 36)
      }
      if (p.height <= 0) {
        if (p.reaction?.launch) {
          p.reaction.grounded = 0
          if (p.hp) p.recoil = 0
          if (p.hp && p.recoverDir && this.phase === 'playing') {
            p.recoil = p.recoverDir * 5.7
            p.stun = Math.max(p.stun, 7)
            p.reaction.roll = p.recoverDir
          }
          clearFall(p)
        }
        const force = clamp(-verticalSpeed / R.jump, 0.25, 1.3)
        if (p.flight) {
          p.flight.landed = this.tick
          p.flight.force = force
        }
        p.height = 0
        p.vy = 0
        if (p.action?.air) {
          p.action = undefined
          if (p.pending?.link) p.pending = undefined
        }
        // Keep a single confirmed ground contact, even when the art rebounds.
        if (r?.launch) {
          const weight = clamp(0.38 + force * 0.62 + r.force * 0.32, 0.6, 1.35)
          this.emit('land', p, p.y, r.attack, weight)
        } else this.emit('land', p, p.y, undefined, force)
      }
    }
  }
  private separate() {
    const [a, b] = this.players
    if (Math.abs(a.height - b.height) > 84) return
    const [left, right] = a.x <= b.x ? [a, b] : [b, a]
    const diff = R.pushDistance - (right.x - left.x)
    if (diff <= 0) return
    left.x = clamp(left.x - diff / 2, R.edge, R.width - R.edge - R.pushDistance)
    right.x = left.x + R.pushDistance
  }
  // Collect both players' contacts before applying damage, including double KOs.
  private contacts() {
    const hits: Impact[] = []
    const record = (p: Fighter, t: Fighter, key: Attack, box: Box, last = false, shot?: Projectile) => {
      const blocked = key !== 'grab' && !t.height && !t.action && !t.stun && (t.backing || t.guard > 0)
      const hurt = t.hurtbox
      const direction = shot ? Math.sign(shot.dx) : p.face
      // Capture the overlap now. By the time a remote input is confirmed both
      // fighters may have moved or turned, and the projectile may be gone.
      const left = Math.max(box.x, hurt.x),
        right = Math.min(box.x + box.w, hurt.x + hurt.w)
      const top = Math.max(box.y, hurt.y),
        bottom = Math.min(box.y + box.h, hurt.y + hurt.h)
      const low = shot ? shot.diveAge !== undefined && shot.y >= R.ground - 50 : !!p.action?.low
      let height = (top + bottom) / 2
      if (shot) height = shot.y
      else if (key === 'upper') height = t.y - 111
      else if (p.action?.air && (key === 'jab' || key === 'punch')) height = top + 4
      else if (low && (key === 'jab' || key === 'punch')) height = top
      else if (!low && p.profile.ability === 'patience') height = t.y - 108
      else if (!low && (key === 'kick' || key === 'heavy')) height = top + (bottom - top) * 0.1
      // Resolve before either fighter changes stance in a simultaneous hit.
      const y = clamp(height, top, bottom)
      // Capture before resolving either side of a trade. Scale the entire
      // super once, without penalising longer cinematics for their own beats.
      if (key === 'super' && p.action && !blocked)
        p.action.superScale ??= Math.max(R.superFloor, R.comboScale ** p.combo)
      let response: ResponsePose = 'face'
      if (blocked) response = 'guard'
      else if (key === 'upper') response = 'upper'
      else if (t.juggle && !shot) response = 'face'
      else if (low && (shot || key === 'kick' || key === 'heavy')) response = 'leg'
      else if (low || key === 'ram' || key === 'grab' || t.y - y < hurt.h * 0.6) response = 'body'
      else if (key === 'punch' || (!p.moves[key].down && p.moves[key].push >= 4)) response = 'stagger'
      hits.push({
        response,
        x: direction > 0 ? left + (right - left) * 0.28 : right - (right - left) * 0.28,
        y,
        direction,
        air: !!p.action?.air && !shot,
        charged: !shot && (p.action?.charge ?? 0) >= chargeReady,
        superScale: key === 'super' ? p.action?.superScale : undefined,
        perfect:
          !blocked &&
          !shot &&
          normal(key) &&
          !!t.action &&
          normal(t.action.key) &&
          t.action.age < t.moves[t.action.key].start &&
          t.moves[t.action.key].start - t.action.age <= 3 &&
          !t.action.charge,
        projectile: !!shot,
        owner: p.id,
        key,
        last,
        blocked,
        low,
        rage: p.rage,
        counter: !!t.action && t.action.age < t.moves[t.action.key].start,
      })
    }
    for (const p of this.players) {
      const t = this.players[1 - p.id],
        a = p.action,
        box = p.hitbox
      if (!a || !box || (a.key === 'grab' && t.height)) continue
      if (t.down && !(t.height && t.juggle && normal(a.key) && (a.air || t.bounced))) continue
      const move = p.moves[a.key]
      const frame = a.age - move.start
      const segment = move.beat ? Math.floor(frame / move.beat) : 0
      if (segment === a.lastHit || !overlaps(box, t.hurtbox)) continue
      a.lastHit = segment
      record(p, t, a.key, box, !!move.beat && (segment + 1) * move.beat >= move.active)
    }
    if (this.shots.length) {
      let alive = 0
      for (const s of this.shots) {
        if (s.sideBAge !== undefined && s.sideBAge++ === sideB.leadIn)
          s.dx = Math.sign(s.dx) * sideB.fast
        if (s.diveAge !== undefined) s.y = R.ground - droneAltitude(++s.diveAge)
        s.x += s.dx
        const target = this.players[1 - s.owner]
        const box = { x: s.x - 11, y: s.y - 6, w: 22, h: 12 }
        if (!target.down && overlaps(box, target.hurtbox)) {
          record(this.players[s.owner], target, 'slipper', box, false, s)
          continue
        }
        if (--s.life > 0 && s.x > -15 && s.x < R.width + 15) this.shots[alive++] = s
      }
      this.shots.length = alive
    }
    return hits
  }
  private countSteps(p: Fighter, amount: number) {
    if (p.boosted) return
    p.steps = Math.min(pedometer.goal, p.steps + amount)
    if (p.boosted) {
      p.gain(pedometer.energy)
      p.announce('¡20.000! Me voy a casa.', 90)
      this.emit('goal', p)
    }
  }
  private apply(hit: Impact) {
    const p = this.players[hit.owner],
      t = this.players[1 - hit.owner],
      m = p.moves[hit.key]
    const dir = hit.direction
    const stop = m.hitstop ?? R.hitstop[hit.key]
    const pause = hit.blocked
      ? clamp(Math.round(stop / 2), 1, 4)
      : hit.last
        ? R.finisherStop
        : hit.counter && !m.beat
          ? R.counterStop
          : stop
    this.freeze = Math.max(this.freeze, pause)
    const contact = (force: number) => {
      const { x, y, low, counter, direction } = hit
      this.events.push({
        kind: hit.blocked ? 'block' : 'hit',
        player: t.id,
        attack: hit.key,
        force,
        x,
        y,
        direction,
        low,
        counter,
      })
      // Rebound the striking limb without pulling the fighter out of combo range.
      if (!hit.projectile && p.action && stop >= 5)
        p.action.kickback = { at: p.action.age, strength: hit.blocked ? 0.85 : force }
    }
    if (hit.blocked) {
      if (!hit.projectile && p.action) {
        p.action.blocked = true
        if (p.pending?.link) p.pending = undefined
      }
      t.recoil = dir * (1.3 + stop * 0.32)
      t.guard = 9
      const force = 0.13 + stop * 0.038
      t.reaction = { response: hit.response, low: hit.low, force, duration: t.guard, direction: dir }
      contact(force)
      if (t.profile.ability === 'discipline') t.riposte = 32
      else if (!t.labelTime && !t.speechTime) t.announce(blockLine(t), 65)
      if (t.profile.ability === 'discipline' && ++t.warnings === report.warnings) {
        t.warnings = 0
        t.gain(report.energy)
        t.announce(t.profile.sprites ? '¡Guardia activa!' : '¡Parte en iSéneca!', 70)
        this.emit('bell', t)
      }
      return
    }
    const factor = (hit.rage ? R.rageFactor : 1) * (hit.counter ? R.counterFactor : 1)
    const scaling = hit.charged ? 1.35 : 1
    const follow = t.down && t.height > 0 && t.juggle > 0
    const chain = hit.superScale ?? Math.max(0.55, R.comboScale ** p.combo) * (follow ? R.juggleScale : 1)
    const bonus = p.profile.ability === 'interest' ? interest(p.combo) : 1
    const style = p.style
    const payoff =
      t.condition?.kind === style.kind && style.follow === hit.key && (style.kind !== 'spam' || hit.air)
        ? style.kind
        : undefined
    // Spend the old status before a new combo can apply its own. Record the
    // airborne flag at contact, since a trade can already have cleared action.
    let extra = 0
    if (payoff) {
      t.condition = undefined
      p.payoffTime = 66
      switch (payoff) {
        case 'cold':
          if (p.boosted) p.gain(8)
          else this.countSteps(p, 4000)
          this.emit('sneeze', p)
          break
        case 'haze':
          p.cloud = undefined
          if (p.hp) p.hp = Math.min(R.life, p.hp + 36)
          this.emit('level', p)
          break
        case 'fine': {
          const tax = Math.min(t.energy, 10, R.maxEnergy - p.energy)
          const before = p.energy
          p.gain(tax)
          t.energy -= p.energy - before
          this.emit('profit', p)
          break
        }
        case 'detention':
          p.riposte = 120
          this.emit('bell', p)
          break
        case 'spam':
          extra = 30
          p.gain(travelBonus)
          this.emit('boarding', p)
          break
        case 'timeout':
          p.temper = Math.min(patience.duration, p.temper + 2 * R.hz)
          this.emit('snap', p)
          break
        case 'scalded':
          extra = 24
          p.gain(chamuyo.energy)
          this.emit('voiceNote', p)
          break
        case 'butter':
          this.emit('coin', p)
          break
        case 'rubble':
          this.emit('hydraulic', p)
          break
        case 'dazed':
          this.emit('snap', p)
          break
      }
    }
    const route = style.route
    p.progress = progressAfter(route, p.progress, hit.key)
    const complete = p.progress === route.length
    if (complete) {
      p.progress = 0
      p.signatureTime = 72
      this.emit('signature', p)
    }
    const damage =
      extra +
      Math.round(
        (hit.last ? (m.finisher ?? m.power) : m.power) *
          factor *
          scaling *
          chain *
          bonus *
          (complete ? 1.22 : 1),
      )
    p.combo++
    if (['jab', 'punch', 'kick', 'heavy'].includes(hit.key)) p.announce(m.name, 57)
    if (hit.charged) p.announce('¡A PLENA CARGA!')
    if (hit.perfect) {
      this.slow = 12
      this.emit('perfect', p, hit.y, hit.key)
      p.announce('¡CONTRA PERFECTA!', 65)
    } else if (hit.counter) p.announce('¡Contraataque!')
    t.hp = Math.max(0, t.hp - damage)
    if (t.hp && t.profile.ability === 'patience' && !t.angry && ++t.patienceHits === patience.hits)
      t.losePatience(outbursts[0])
    if (p.angry && (complete || hit.key === 'grab')) p.say(p.profile.sprites ? p.profile.taunts[0] : outbursts[1])
    if (hit.key !== 'super') p.gain(Math.ceil(damage / 5))
    if (p.profile.ability === 'diesel' && (hit.key === 'upper' || m.pose === 'levers'))
      p.gain(hydraulicBonus)
    if (p.profile.ability === 'patent') {
      const prototype = prototypes[hit.key]
      if (prototype) p.inventions.add(prototype)
      if (p.inventions.size === 3) {
        p.inventions.clear()
        p.gain(patentBonus)
        p.announce('¡Patentao! +' + patentBonus, 58)
        this.emit('coin', p)
      }
    }
    t.gain(Math.ceil(damage / 7))
    t.stun = m.stun
    t.recoil = dir * (hit.last ? 10 : m.push * (hit.counter ? 1.15 : 1))
    // Keep the intended follow-up in range. Only confirmed hits can open a route.
    if (p.progress) {
      t.recoil = dir * Math.min(m.push, 1.3)
      const next = p.moves[route[p.progress]]
      if (route[p.progress] !== 'slipper') t.stun = Math.max(m.stun, next.start + 6)
    }
    if (payoff === 'butter') t.recoil = -dir * 6
    if (payoff === 'rubble') {
      t.recoil = dir * 8
      t.stun = Math.max(t.stun, 32)
    }
    if (payoff === 'dazed') t.stun = Math.max(t.stun, 24)
    if (t.hp > 0 && (complete || hit.key === style.trigger || hit.last)) {
      t.condition = inflict(style, t.condition, complete || hit.last)
      if (style.kind === 'haze') p.cloud = { x: t.x, life: complete || hit.last ? 210 : 145 }
    }
    t.guard = 0
    t.takeoffSide = 0
    t.flight = undefined
    t.action = undefined
    t.pending = undefined
    t.jumpUntil = t.dashUntil = t.lastTap = -Infinity
    t.dash = 0
    t.backing = false
    t.low = false
    t.vx = 0
    t.down = follow || payoff === 'dazed' || !!m.down || hit.last || !t.hp
    if (t.down)
      t.vy = payoff === 'rubble' ? 6.3 : hit.key === 'upper' ? 5.6 : hit.low ? 2.8 : hit.last ? 5.1 : 4.2
    if (follow) {
      t.juggle--
      t.vy = t.juggle ? 4.1 : 2.4
      t.recoil = dir * (t.juggle ? 1.5 : 6)
      t.stun = Math.max(t.stun, 20)
      p.announce(t.bounced ? '¡CONTRA LA PARED!' : '¡COMBO AÉREO!', 48)
    } else {
      clearFall(t)
      if (t.hp && hit.key === 'upper') {
        t.juggle = 2
        t.recoil = dir * 2.15
      }
      if (hit.charged) t.recoil *= 1.45
      t.wallReady = !!t.hp && !hit.low && (hit.key === 'heavy' || hit.key === 'ram')
    }
    const force = !t.hp || hit.last ? 1.35 : clamp(damage / 135, hit.counter ? 1 : 0.32, 1.15)
    t.reaction = {
      response: hit.response,
      low: hit.low,
      force,
      duration: t.stun,
      direction: dir,
      launch: t.down ? t.vy : undefined,
      attack: hit.key,
    }
    contact(force)
    if (hit.key === 'super' && (hit.last || !t.hp)) {
      this.freeze = Math.max(this.freeze, R.finisherStop)
      const ko = !t.hp && this.mode !== 'training'
      // Hold the fare gag inside the existing KO outro, without delaying the next round.
      const length = ko ? (p.profile.ability === 'travel' ? 108 : R.finisherKO) : R.finisher
      this.finale = { owner: p.id, ko, age: 0, length }
    }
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
    if (!this.finale) this.emit('finish', a)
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
      if (++scene.age === 15) this.emit('climax', this.players[scene.owner])
      if (scene.ko && scene.age === 36) this.emit('finish', this.players[scene.owner])
      if (scene.age >= scene.length) this.finale = undefined
      else if (!scene.ko) return
    }
    if (this.phase === 'intro') {
      for (const p of this.players) if (this.age === 24 + p.id * 19) this.emit('arrival', p)
      if (++this.age === R.intro) {
        this.phase = 'playing'
        this.age = 0
        this.emit('start', this.players[0])
      }
      return
    }
    if (this.phase === 'outro') {
      // Slow the launch, then accelerate into the landing. Never delay a timeout.
      const slow = this.players.some((p) => !p.hp) && this.age < 32
      for (const p of this.players) this.move(p, slow ? 0.24 + 0.48 * (this.age / 32) ** 3 : 1)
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
    const inputs = this.mode === 'cpu' ? [keys[0], this.cpu()] : keys
    for (const p of this.players) {
      const keys = inputs[p.id]
      if (p.pending && p.pending.expires <= this.tick) p.pending = undefined
      if (!keys.pressed.size) continue
      const other = this.players[1 - p.id]
      if (p.stun && other.combo >= 2 && wantsBreak(keys)) {
        if (p.energy < breakCost) {
          p.announce('Falta energía · 50 %', 28)
          continue
        }
        escape(p, other)
        this.freeze = Math.max(this.freeze, 6)
        this.shots = this.shots.filter((s) => s.owner !== other.id)
        this.emit('break', p)
        continue
      }
      if (keys.pressed.has('taunt') && canCancel(p)) {
        if (p.energy < cancelCost) {
          p.announce('Falta energía · 25 %', 28)
          continue
        }
        p.energy -= cancelCost
        p.action = p.pending = undefined
        p.announce('¡CANCELADO!', 32)
        this.emit('cancel', p)
        continue
      }
      if (keys.pressed.has('up')) p.jumpUntil = this.tick + R.jumpBuffer
      const dir = Number(keys.pressed.has('right')) - Number(keys.pressed.has('left'))
      if (dir && !p.height && p.condition?.kind !== 'spam') {
        const double = p.lastDir === dir && this.tick - p.lastTap <= R.dashWindow
        p.dashUntil = double ? this.tick + R.jumpBuffer : -1
        p.lastDir = dir
        p.lastTap = this.tick
      }
      const key = selectAttack(p, keys)
      if (key) {
        // Remember the variation on the button edge, including queued cancels.
        const back = key === 'slipper' && keys.held.has(p.face > 0 ? 'left' : 'right')
        const limited = back && p.profile.ability === 'interest'
        const diving = back && p.profile.ability === 'travel'
        queueAttack(p, { key, low: keys.held.has('down'), limited, diving }, this.tick)
      }
    }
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
    const left = this.players[0].x,
      right = this.players[1].x
    for (const p of this.players) this.control(p, this.players[1 - p.id], inputs[p.id])
    // Dialogue only. Never lock the other fighter into a move or alter their inputs.
    if (this.comeback && this.tick >= this.comeback.at) {
      this.players[this.comeback.speaker].say(this.comeback.line)
      this.comeback = undefined
    }
    for (const p of this.players) this.move(p)
    this.separate()
    for (const p of this.players) {
      if (p.takeoffSide && !p.height) {
        if ((p.x - this.players[1 - p.id].x) * p.takeoffSide > 0) {
          p.trips++
          p.gain(travelBonus)
          p.announce('¡Cambio de aires! +' + travelBonus, 48)
          this.emit('boarding', p)
        }
        p.takeoffSide = 0
      }
      if (p.profile.ability !== 'steps' || p.boosted || p.height || p.stun || p.guard) continue
      const stride = p.action?.key === 'ram' ? p.moves.ram.advance * p.face : p.vx
      const distance = (p.x - (p.id === 0 ? left : right)) * Math.sign(stride)
      if (distance <= 0) continue
      this.countSteps(p, Math.round(Math.min(distance, Math.abs(stride)) * pedometer.perUnit))
    }
    for (const hit of this.contacts()) this.apply(hit)
    for (const p of this.players) {
      if (p.action || p.stun || p.guard || p.height || p.low) p.footwork.reset()
      else {
        const distance = p.vx ? (p.x - p.previousX) * p.face : 0
        const gait = gaits[p.angry ? 'fedUp' : p.profile.rig]
        p.footwork.travel(distance, gait, p.dash > 0)
      }
      if (p.profile.ability !== 'afk') continue
      const keys = inputs[p.id]
      const busy =
        p.action ||
        p.stun ||
        p.guard ||
        p.height ||
        p.dash ||
        p.vx ||
        p.low ||
        keys.held.size ||
        keys.pressed.size ||
        p.x !== (p.id === 0 ? left : right)
      p.idleTicks = busy ? 0 : p.idleTicks + 1
      const elapsed = p.idleTicks - beach.delay
      if (elapsed > 0 && elapsed % beach.interval === 0) p.gain(beach.energy)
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
