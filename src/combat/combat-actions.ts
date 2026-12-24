import { chargeReady, windUp, launchFollow } from './techniques.ts'
import { chamuyo } from '../fighters/fede.ts'
import { outbursts } from '../fighters/juan.ts'
import { pedometer } from '../fighters/aj.ts'
import { pace } from './styles.ts'
import { sideB } from '../fighters/seba.ts'
import { lowFlight } from '../fighters/lazaro.ts'
import { rules as R } from '../core/content.ts'
import type { Attack, Input, Pose } from '../core/content.ts'
import type { Effect, Pending } from './combat-types.ts'
import type { Fighter } from './fighter.ts'
import type { Match } from './combat.ts'
import { emit } from './combat-events.ts'
import { canLink, queueAttack } from './combat-input.ts'
import { evadeFrames, recoverDefense } from './defense.ts'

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

type ActionContext = Pick<Match, 'players' | 'tick' | 'shots' | 'freeze' | 'events' | 'provoke'>
function begin(state: ActionContext, p: Fighter, pending: Pending) {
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
  if (next) queueAttack(p, next, state.tick)
  p.jumpUntil = p.dashUntil = -1
  p.backing = false
  p.dash = 0
  if (!p.action.air) p.vx = 0
  if (
    key === 'slipper' &&
    p.progress === p.style.route.length - 1 &&
    p.style.route[p.progress] === 'slipper'
  ) {
    const rival = state.players[1 - p.id]
    if (rival.stun) {
      const extra = Math.max(0, p.moves.slipper.start + 22 - rival.stun)
      rival.stun += extra
      if (rival.reaction) rival.reaction.duration += extra
    }
  }
  if (key === 'super') {
    if (p.profile.ability === 'patience') p.losePatience(outbursts[2])
    const kind = p.profile.ultimate.kind
    if (kind === 'orbital' || kind === 'summon') {
      const distance = (state.players[1 - p.id].x - p.x) * p.face
      const half = kind === 'orbital' ? 33 : 43
      p.action.targetX = p.x + p.face * Math.max(half, Math.min(distance, p.moves.super.reach - half))
    }
    p.energy = 0
    state.freeze = R.freezeSuper
    emit(state, 'super', p)
  }
  if (key === 'taunt') state.provoke(p)
  if (specialKeys.includes(key) || key === 'grab')
    p.announce(
      p.profile.sprites
        ? p.moves[key].name
        : pending.diving
          ? lowFlight.name
          : pending.limited
            ? sideB.name
            : p.angry && key === 'super'
              ? 'La última croqueta'
              : p.moves[key].name,
      key === 'super' ? 90 : 68,
    )
}
export function advanceAction(state: ActionContext, p: Fighter, other: Fighter, keys: Input) {
  recoverDefense(p)
  if (p.flight?.landed !== undefined && state.tick - p.flight.landed >= 10) p.flight = undefined
  if (p.temper && !--p.temper) p.speechTime = 0
  if (p.signatureTime) p.signatureTime--
  if (p.payoffTime) p.payoffTime--
  if (p.riposte) p.riposte--
  if (p.sniff) p.sniff--
  if (p.cloud && !--p.cloud.life) p.cloud = undefined
  const condition = p.condition
  if (condition) {
    if (--condition.left <= 0) p.condition = undefined
    else if (
      condition.kind === 'cold' &&
      (condition.life - condition.left) % (85 - condition.level * 12) === 0
    ) {
      p.sniff = 11
      emit(state, 'sniff', p)
    }
  }
  if (p.labelTime > 0) p.labelTime--
  if (p.speechTime > 0) p.speechTime--
  if (!p.action && !p.stun && !p.guard && p.x !== other.x) {
    const face = Math.sign(other.x - p.x)
    if (p.face !== face) p.turnedAt = state.tick
    p.face = face
  }
  if (p.stun || p.guard) {
    if (p.guard) {
      p.low = keys.held.has('down')
      p.backing = keys.held.has(p.face > 0 ? 'left' : 'right')
    }
    if (p.down && p.height && p.vy < 0)
      p.recoverDir = Number(keys.held.has('right')) - Number(keys.held.has('left'))
    // A relaunch can outlast the nominal stun. Get up only after ground contact.
    if (p.down && p.height && p.stun === 1) p.stun++
    if (p.stun && --p.stun === 0) {
      p.guardBroken = false
      if (!p.reaction?.launch) p.reaction = undefined
      p.down = false
      other.combo = 0
      other.progress = 0
    }
    if (p.guard && --p.guard === 0) {
      p.guardReleasedAt = state.tick
      p.reaction = undefined
    }
    p.vx = 0
    return
  }
  if (p.feint && --p.feint) return
  if (p.evade && --p.evade) {
    p.vx = -p.face * R.dashSpeed
    if (p.dash) p.dash--
    return
  }
  if (p.action) {
    const a = p.action,
      m = p.moves[a.key]
    if (windUp(p, keys)) {
      if (a.charge === chargeReady) emit(state, 'charged', p)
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
          emit(state, 'voiceNote', p)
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
    if (p.dashUntil >= state.tick) {
      if (direction === p.lastDir && p.condition?.kind !== 'spam' && !p.low) {
        if (!p.backing) p.dash = R.dashTicks
        else if (!p.evadeCooldown && !p.pending && p.jumpUntil < state.tick) {
          p.evade = evadeFrames
          p.evadeCooldown = 45
          p.dash = evadeFrames - 1
          p.backing = false
          p.lastTap = -Infinity
          p.dashUntil = -1
          p.vx = -p.face * R.dashSpeed
          emit(state, 'evade', p)
          return
        }
      }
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
    if (p.jumpUntil >= state.tick && !groundMove) {
      p.jumpUntil = -1
      p.dash = 0
      if (p.profile.ability === 'travel' && direction === p.face) p.takeoffSide = p.face
      p.vy = R.jump * (p.condition?.kind === 'rubble' ? Math.sqrt(0.75) : 1)
      p.flight = { start: state.tick, force: p.vy / R.jump }
      p.low = false
      p.backing = false
      p.vx = direction * (p.takeoffSide ? 4.25 : R.walk)
      emit(state, 'takeoff', p, p.y, undefined, p.flight.force)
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
      begin(state, p, pending)
    }
  }
  if (!p.action) return
  const a = p.action,
    m = p.moves[a.key],
    frame = a.age - m.start
  // Commit one short step into the clinch. A walking retreat can be
  // caught at close range, but a backstep or jump still gets out.
  if (a.key === 'grab' && frame >= -3 && frame < 0 && !a.air) p.x += p.face * 3
  if (frame === 0) {
    if (a.key === 'slipper' && !m.reach) {
      const speed = a.diving ? lowFlight.speed : m.speed
      state.shots.push({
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
      emit(state, projectileSound[m.pose] ?? 'throw', p)
    } else if (m.power) emit(state, 'swing', p, p.y - 80, a.key, m.power / 135)
    if (p.profile.ability === 'diesel' && (a.key === 'upper' || m.pose === 'levers'))
      emit(state, 'hydraulic', p)
    if (a.key === 'upper') {
      p.vy = 6.8
      if (p.profile.ability === 'interest') emit(state, 'brew', p)
      if (p.profile.ability === 'afk') emit(state, 'level', p)
    }
  }
  if (frame >= 0 && frame < m.active) {
    if (m.pose === 'monologue' && m.beat && frame % m.beat === 0) emit(state, 'voiceNote', p)
    if (m.pose === 'mix' && m.beat && frame % m.beat === 0) emit(state, 'kickDrum', p)
    if (m.pose === 'doubleShot' && m.beat && frame % m.beat === 0) emit(state, 'snap', p)
    if (m.pose === 'code' && m.beat && frame % m.beat === 0)
      emit(state, 'cabaret', p, p.y - 94, a.key, frame / m.beat)
    if (m.pose === 'solo' && m.beat && frame % m.beat === 0) emit(state, 'guitar', p)
    if (m.pose === 'order' && m.beat && frame % m.beat === 0)
      emit(state, frame + m.beat >= m.active ? 'bell' : 'chalk', p)
    if (m.pose === 'headphones' && m.beat && frame % m.beat === 0)
      emit(state, 'groove', p, p.y - 94, a.key, frame / m.beat)
    if (m.pose === 'sip' && frame === 8) emit(state, 'sip', p)
    if (a.key === 'super' && p.profile.ability === 'afk' && m.beat && frame % m.beat === 0)
      emit(state, 'trip', p)
    if (a.key === 'grab' && p.profile.ability === 'rage' && p.progress === 2 && a.lastHit < 0)
      p.x += p.face * 8
    if (!a.air && a.lastHit < 0) p.x += m.advance * p.face
  }
}
