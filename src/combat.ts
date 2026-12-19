import { chamuyo } from './fede.ts'
import { prototypes, patentBonus } from './paco.ts'
import { Footwork } from './footwork.ts'
import { hydraulicBonus } from './emilio.ts'
import { patience, outbursts } from './juan.ts'
import { pedometer } from './aj.ts'
import { exchange } from './banter.ts'
import { styles, comboButtons, inflict, pace } from './styles.ts'
import { blockLine } from './ringside.ts'
import type { Condition } from './styles.ts'
import { beach } from './coca.ts'
import { interest } from './seba.ts'
import { travelBonus } from './lazaro.ts'
import { report } from './pilar.ts'
import { rules as R, clamp, input, churumbel } from './content.ts'
import type { Attack, Button, Input, Mode, Settings, Profile, Pose } from './content.ts'

type Pending = { key: Attack; expires: number }
type Action = { key: Attack; age: number; lastHit: number; low: boolean; air: boolean }
export type Box = { x: number; y: number; w: number; h: number }
export type Effect = {
  kind:
    | 'hit'
    | 'block'
    | 'throw'
    | 'swing'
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
    | 'boom'
    | 'snap'
    | 'kickDrum'
    | 'hydraulic'
    | 'pour'
    | 'voiceNote'
  force?: number
  attack?: Attack
  x: number
  y: number
  player: number
}
type Projectile = { owner: number; x: number; y: number; dx: number; life: number }
type Impact = {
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
const releaseX: Partial<Record<Pose, number>> = { mate: 59, toaster: 58, finger: 68, paperPlane: 66 }
const projectileSound: Partial<Record<Pose, Effect['kind']>> = {
  mate: 'pour',
  toaster: 'bell',
  launch: 'drone',
  finger: 'boom',
  sneeze: 'sneeze',
  puff: 'smoke',
  smokeRing: 'smoke',
  kanji: 'coin',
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
  reaction?: { key: Attack; low: boolean; force: number; duration: number }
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
  combo = 0
  progress = 0
  condition?: Condition
  cloud?: { x: number; life: number }
  riposte = 0
  sniff = 0
  signatureTime = 0
  private taxRemainder = 0
  get style() {
    return styles[this.profile.id]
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
  trips = 0
  steps = 0
  readonly footwork = new Footwork()
  previousX: number
  previousY = R.ground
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
    this.say(line)
  }
  idleTicks = 0
  get resting() {
    return this.idleTicks >= beach.delay
  }
  constructor(id: number, profile: Profile = churumbel) {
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
        : this.profile.id === 'lazaro'
          ? 156
          : this.profile.id === 'pilar'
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
  // Allow the two light buttons to overlap during AJ and Coca's confirmed links.
  if (p.progress && p.action && p.action.lastHit >= 0) {
    const next = p.style.route[p.progress]
    if (
      (next === 'jab' || next === 'kick') &&
      pressed.has(next) &&
      !pressed.has(next === 'jab' ? 'kick' : 'jab')
    )
      return next
  }
  if (
    !p.height &&
    ((pressed.has('jab') && held.has('kick')) || (pressed.has('kick') && held.has('jab')))
  )
    return 'grab'
  for (const key of ['punch', 'heavy', 'jab', 'kick', 'taunt'] as const)
    if (pressed.has(key) && !(key === 'punch' && p.condition?.kind === 'detention')) return key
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
    const danger =
      (!!target.action && distance < 115) ||
      this.shots.some((s) => s.owner === 0 && Math.abs(s.x - p.x) < 135)
    if (danger && this.random() < [0.18, 0.44, 0.73][level]) {
      held.push(back)
      if (target.low) held.push('down')
    } else if (distance > 92) {
      held.push(forward)
      const roll = this.random()
      if (roll < 0.15) pressed.push('up')
      else if (roll < 0.38) {
        if (distance > 176 && !p.moves.slipper.reach) held.pop()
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
    const pair = exchange(p.profile.id, rival.profile.id)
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
  private begin(p: Fighter, key: Attack) {
    p.action = {
      key,
      age: 0,
      lastHit: -1,
      low: p.low && !specialKeys.includes(key) && key !== 'grab' && key !== 'taunt',
      air: p.height > 0 || p.vy > 0,
    }
    if (key === 'jab' && p.riposte) {
      p.action.age = p.moves.jab.start - 1
      p.riposte = 0
      p.announce('¡Turno de palabra!')
    }
    p.low = p.action.low
    p.pending = undefined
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
        p.angry && key === 'super' ? 'La última croqueta' : p.moves[key].name,
        key === 'super' ? 90 : 68,
      )
  }
  private control(p: Fighter, other: Fighter, keys: Input) {
    if (p.temper && !--p.temper) p.speechTime = 0
    if (p.signatureTime) p.signatureTime--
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
    if (!p.action && !p.stun && !p.guard && p.x !== other.x) p.face = Math.sign(other.x - p.x)
    if (p.stun || p.guard) {
      if (p.stun && --p.stun === 0) {
        p.reaction = undefined
        p.down = false
        other.combo = 0
        other.progress = 0
      }
      if (p.guard) p.guard--
      p.vx = 0
      return
    }
    if (p.action) {
      const a = p.action,
        m = p.moves[a.key]
      a.age++
      if (a.age >= m.start + m.active + m.recovery) {
        if (p.profile.ability === 'chamuyo' && a.key === 'taunt' && Math.abs(p.x - other.x) <= chamuyo.reach) {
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
    if (p.pending && p.pending.expires < this.tick) p.pending = undefined
    const direction = Number(keys.held.has('right')) - Number(keys.held.has('left'))
    if (!p.action && !p.height) {
      p.low = keys.held.has('down')
      p.backing = direction === -p.face
      if (direction && keys.pressed.has(direction > 0 ? 'right' : 'left')) {
        if (
          this.tick - p.lastTap <= R.dashWindow &&
          p.lastDir === direction &&
          p.condition?.kind !== 'spam'
        )
          p.dash = R.dashTicks
        p.lastTap = this.tick
        p.lastDir = direction
      }
      const inCloud = other.cloud && Math.abs(other.cloud.x - p.x) < 65
      const speed =
        (p.profile.id === 'churumbel' && !p.backing && !p.dash ? 0.9 : 1) *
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
      if (keys.pressed.has('up') && !groundMove) {
        p.dash = 0
        if (p.profile.ability === 'travel' && direction === p.face) p.takeoffSide = p.face
        p.vy = R.jump * (p.condition?.kind === 'rubble' ? Math.sqrt(0.75) : 1)
        p.low = false
        p.backing = false
        p.vx = direction * (p.takeoffSide ? 4.25 : R.walk)
        this.emit('land', p, p.y)
      }
    }
    const pending = p.pending
    if (pending && !(pending.key === 'punch' && p.condition?.kind === 'detention')) {
      const cancel =
        p.action &&
        p.action.lastHit >= 0 &&
        (p.moves[p.action.key].chain?.includes(pending.key) ||
          (p.progress > 0 && p.style.route[p.progress] === pending.key))
      if (!p.action || cancel) this.begin(p, pending.key)
    }
    if (!p.action) return
    const a = p.action,
      m = p.moves[a.key],
      frame = a.age - m.start
    if (frame === 0) {
      if (a.key === 'slipper' && !m.reach) {
        this.shots.push({
          owner: p.id,
          x: p.x + p.face * (releaseX[m.pose] ?? 42),
          y:
            p.y -
            (m.pose === 'toaster' ? 104 : m.pose === 'finger' ? 103 : m.pose === 'smokeRing' ? 114 : 98),
          dx: p.face * (m.speed ?? R.throwSpeed),
          life: m.speed ? Math.ceil(R.width / m.speed) : R.throwLife,
        })
        this.emit(projectileSound[m.pose] ?? 'throw', p)
      } else if (m.power) this.emit('swing', p, p.y - 80, a.key, m.power / 135)
      if (p.profile.ability === 'diesel' && (a.key === 'upper' || m.pose === 'levers'))
        this.emit('hydraulic', p)
      if (a.key === 'upper') {
        p.vy = 6.8
        if (p.profile.id === 'coca') this.emit('level', p)
      }
    }
    if (frame >= 0 && frame < m.active) {
      if (m.pose === 'monologue' && m.beat && frame % m.beat === 0) this.emit('voiceNote', p)
      if (m.pose === 'mix' && m.beat && frame % m.beat === 0) this.emit('kickDrum', p)
      if (m.pose === 'doubleShot' && m.beat && frame % m.beat === 0) this.emit('snap', p)
      if (m.pose === 'code' && m.beat && frame % m.beat === 0) this.emit('boarding', p)
      if (m.pose === 'solo' && m.beat && frame % m.beat === 0) this.emit('guitar', p)
      if (m.pose === 'order' && m.beat && frame % m.beat === 0)
        this.emit(frame + m.beat >= m.active ? 'bell' : 'chalk', p)
      if (m.pose === 'trade' && m.beat && frame % m.beat === 0)
        this.emit(frame + m.beat >= m.active ? 'profit' : 'coin', p)
      if (a.key === 'super' && p.profile.id === 'coca' && m.beat && frame % m.beat === 0)
        this.emit('trip', p)
      if (a.key === 'grab' && p.profile.id === 'churumbel' && p.progress === 2 && a.lastHit < 0)
        p.x += p.face * 5
      if (!a.air && a.lastHit < 0) p.x += m.advance * p.face
    }
  }
  private move(p: Fighter, dt = 1) {
    p.x = clamp(p.x + (p.vx + p.recoil) * dt, R.edge, R.width - R.edge)
    p.recoil *= R.friction ** dt
    if (p.vy || p.height) {
      p.height += p.vy * dt
      p.vy -= R.gravity * dt
      if (p.height <= 0) {
        p.height = 0
        p.vy = 0
        if (p.action?.air) p.action = undefined
        this.emit('land', p, p.y)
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
    const record = (p: Fighter, t: Fighter, key: Attack, last = false) => {
      const blocked = key !== 'grab' && !t.height && !t.action && !t.stun && (t.backing || t.guard > 0)
      hits.push({
        owner: p.id,
        key,
        last,
        blocked,
        low: key !== 'slipper' && !!p.action?.low,
        rage: p.rage,
        counter: !!t.action && t.action.age < t.moves[t.action.key].start,
      })
    }
    for (const p of this.players) {
      const t = this.players[1 - p.id],
        a = p.action,
        box = p.hitbox
      if (!a || !box || t.down || (a.key === 'grab' && t.height)) continue
      const move = p.moves[a.key]
      const frame = a.age - move.start
      const segment = move.beat ? Math.floor(frame / move.beat) : 0
      if (segment === a.lastHit || !overlaps(box, t.hurtbox)) continue
      a.lastHit = segment
      record(p, t, a.key, !!move.beat && (segment + 1) * move.beat >= move.active)
    }
    if (this.shots.length)
      this.shots = this.shots.filter((s) => {
        s.x += s.dx
        const target = this.players[1 - s.owner]
        if (!target.down && overlaps({ x: s.x - 11, y: s.y - 6, w: 22, h: 12 }, target.hurtbox)) {
          record(this.players[s.owner], target, 'slipper')
          return false
        }
        return --s.life > 0 && s.x > -15 && s.x < R.width + 15
      })
    return hits
  }
  private apply(hit: Impact) {
    const p = this.players[hit.owner],
      t = this.players[1 - hit.owner],
      m = p.moves[hit.key]
    const dir = Math.sign(t.x - p.x) || p.face
    this.freeze = Math.max(this.freeze, hit.blocked ? R.freezeBlock : R.freezeHit)
    t.recoil = dir * (hit.blocked ? 2.7 : hit.last ? 10 : m.push)
    if (hit.blocked) {
      t.guard = 9
      this.emit('block', t, t.y - (hit.low ? 42 : 86), hit.key, 0.26)
      if (t.profile.ability === 'discipline') t.riposte = 32
      else if (!t.labelTime && !t.speechTime) t.announce(blockLine(t), 65)
      if (t.profile.ability === 'discipline' && ++t.warnings === report.warnings) {
        t.warnings = 0
        t.gain(report.energy)
        t.announce('¡Parte en iSéneca!', 70)
        this.emit('bell', t)
      }
      return
    }
    const factor = (hit.rage ? R.rageFactor : 1) * (hit.counter ? R.counterFactor : 1)
    const chain = hit.key === 'super' ? 1 : Math.max(0.55, R.comboScale ** p.combo)
    const bonus = p.profile.ability === 'interest' ? interest(p.combo) : 1
    const style = p.style
    const route = style.route
    p.progress = route[p.progress] === hit.key ? p.progress + 1 : route[0] === hit.key ? 1 : 0
    const complete = p.progress === route.length
    if (complete) {
      p.progress = 0
      p.signatureTime = 72
      this.emit('signature', p)
    }
    const damage = Math.round(
      (hit.last ? (m.finisher ?? m.power) : m.power) * factor * chain * bonus * (complete ? 1.22 : 1),
    )
    p.combo++
    if (['jab', 'punch', 'kick', 'heavy'].includes(hit.key)) p.announce(m.name, 57)
    if (hit.counter) p.announce('¡Contraataque!')
    t.hp = Math.max(0, t.hp - damage)
    if (t.hp && t.profile.ability === 'patience' && !t.angry && ++t.patienceHits === patience.hits)
      t.losePatience(outbursts[0])
    if (p.angry && (complete || hit.key === 'grab')) p.say(outbursts[1])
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
    // Keep the intended follow-up in range. Only confirmed hits can open a route.
    if (p.progress) {
      t.recoil = dir * Math.min(m.push, 1.3)
      const next = p.moves[route[p.progress]]
      if (route[p.progress] !== 'slipper') t.stun = Math.max(m.stun, next.start + 6)
    }
    if (t.hp > 0 && (complete || hit.key === style.trigger || hit.last)) {
      t.condition = inflict(style, t.condition, complete || hit.last)
      if (style.kind === 'haze') p.cloud = { x: t.x, life: complete || hit.last ? 210 : 145 }
    }
    t.guard = 0
    t.takeoffSide = 0
    t.action = undefined
    t.dash = 0
    t.backing = false
    t.low = false
    t.vx = 0
    t.down = !!m.down || hit.last || !t.hp
    if (t.down) t.vy = 4.2
    const force = !t.hp || hit.last ? 1.35 : clamp(damage / 135, 0.35, 1.15)
    const low = hit.low
    t.reaction = { key: hit.key, low, force, duration: t.stun }
    this.emit(
      'hit',
      t,
      t.y -
        (low
          ? 40
          : p.profile.ability === 'patience'
            ? 108
            : hit.key === 'upper'
              ? 110
              : hit.key === 'grab'
                ? 70
                : 93),
      hit.key,
      force,
    )
    if (hit.key === 'super' && (hit.last || !t.hp)) {
      const ko = !t.hp && this.mode !== 'training'
      this.finale = { owner: p.id, ko, age: 0, length: ko ? R.finisherKO : R.finisher }
    }
  }
  private endRound() {
    this.comeback = undefined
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
    this.freeze = 0
    if (!this.finale) this.emit('finish', a)
  }
  step(keys: Input[]) {
    this.events.length = 0
    for (const p of this.players) {
      p.previousX = p.x
      p.previousY = p.y
    }
    if (this.phase === 'finished') return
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
      const key = selectAttack(p, inputs[p.id])
      if (key) p.pending = { key, expires: this.tick + R.buffer }
    }
    if (this.freeze) {
      this.freeze--
      return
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
      p.steps = Math.min(
        pedometer.goal,
        p.steps + Math.round(Math.min(distance, Math.abs(stride)) * pedometer.perUnit),
      )
      if (p.boosted) {
        p.gain(pedometer.energy)
        p.announce('¡20.000! Me voy a casa.', 90)
        this.emit('goal', p)
      }
    }
    for (const hit of this.contacts()) this.apply(hit)
    for (const p of this.players) {
      if (p.action || p.stun || p.guard || p.height || p.dash || p.low) p.footwork.reset()
      else {
        const distance = p.vx ? (p.x - p.previousX) * p.face : 0
        // Narrow stances open out when walking so the shoes never cross.
        if (p.profile.id === 'juan') p.footwork.update(distance, 8, 7)
        else if (p.profile.id === 'lazaro') p.footwork.update(distance, 9, 3)
        else p.footwork.update(distance)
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
