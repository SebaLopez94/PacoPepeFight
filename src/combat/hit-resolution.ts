import { clearFall } from './techniques.ts'
import { chamuyo } from '../fighters/fede.ts'
import { prototypes, patentBonus } from '../fighters/paco.ts'
import { hydraulicBonus } from '../fighters/emilio.ts'
import { patience, outbursts } from '../fighters/juan.ts'
import { countSteps } from './passives.ts'
import { inflict } from './styles.ts'
import { blockLine } from '../render/ringside.ts'
import { interest } from '../fighters/seba.ts'
import { travelBonus } from '../fighters/lazaro.ts'
import { report } from '../fighters/pilar.ts'
import { rules as R, clamp } from '../core/content.ts'
import type { Impact } from './combat-types.ts'
import type { Match } from './combat.ts'
import { emit } from './combat-events.ts'
import { progressAfter } from './combat-input.ts'
import { guardLimit, wear } from './defense.ts'

export function applyHit(
  state: Pick<Match, 'players' | 'freeze' | 'events' | 'slow' | 'mode' | 'finale'>,
  hit: Impact,
) {
  const p = state.players[hit.owner],
    t = state.players[1 - hit.owner],
    m = p.moves[hit.key]
  const interrupted = !hit.blocked && t.action?.key === 'super'
  const dir = hit.direction
  const stop = m.hitstop ?? R.hitstop[hit.key]
  const pause = hit.blocked
    ? clamp(Math.round(stop / 2), 1, 4)
    : hit.last
      ? R.finisherStop
      : hit.counter && !m.beat
        ? R.counterStop
        : stop
  state.freeze = Math.max(state.freeze, pause)
  const contact = (force: number) => {
    const { x, y, low, counter, direction } = hit
    state.events.push({
      kind: hit.blocked ? 'block' : 'hit',
      player: t.id,
      ...(interrupted ? { interrupted: true } : {}),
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
    // Blocking a string keeps the defender safe, but rewards continued
    // pressure and leaves less time to punish between attacks.
    if (t.guardWear >= 23) {
      t.guard = 20
      t.reaction.duration = t.guard
    }
    t.guardWear += wear(p, hit)
    t.guardDelay = 125
    if (t.guardWear >= guardLimit) {
      t.guard = t.guardWear = t.riposte = 0
      t.guardBroken = true
      t.low = t.backing = false
      t.pending = undefined
      t.jumpUntil = t.dashUntil = -1
      t.recoil = dir * 0.9
      t.stun = 45
      // The shattering blow can hurt, but a blocked hit cannot finish the round.
      if (t.hp)
        t.hp = Math.max(1, t.hp - Math.round((hit.last ? (m.finisher ?? m.power) : m.power) * 0.75))
      t.reaction = { response: 'stagger', low: false, force: 1, duration: t.stun, direction: dir }
      t.announce('¡GUARDIA ROTA!', 48)
      state.freeze = Math.max(state.freeze, 7)
      emit(state, 'shatter', t, hit.y, hit.key)
      return
    }
    if (t.profile.ability === 'discipline') t.riposte = 32
    else if (!t.labelTime && !t.speechTime) t.announce(blockLine(t), 65)
    if (t.profile.ability === 'discipline' && ++t.warnings === report.warnings) {
      t.warnings = 0
      t.gain(report.energy)
      t.announce(t.profile.sprites ? '¡Guardia activa!' : '¡Parte en iSéneca!', 70)
      emit(state, 'bell', t)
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
        else countSteps(state, p, 4000)
        emit(state, 'sneeze', p)
        break
      case 'haze':
        p.cloud = undefined
        if (p.hp) p.hp = Math.min(R.life, p.hp + 36)
        emit(state, 'level', p)
        break
      case 'fine': {
        const tax = Math.min(t.energy, 10, R.maxEnergy - p.energy)
        const before = p.energy
        p.gain(tax)
        t.energy -= p.energy - before
        emit(state, 'profit', p)
        break
      }
      case 'detention':
        p.riposte = 120
        emit(state, 'bell', p)
        break
      case 'spam':
        extra = 30
        p.gain(travelBonus)
        emit(state, 'boarding', p)
        break
      case 'timeout':
        p.temper = Math.min(patience.duration, p.temper + 2 * R.hz)
        emit(state, 'snap', p)
        break
      case 'scalded':
        extra = 24
        p.gain(chamuyo.energy)
        emit(state, 'voiceNote', p)
        break
      case 'butter':
        emit(state, 'coin', p)
        break
      case 'rubble':
        emit(state, 'hydraulic', p)
        break
      case 'dazed':
        emit(state, 'snap', p)
        break
    }
  }
  const route = style.route
  p.progress = progressAfter(route, p.progress, hit.key)
  const complete = p.progress === route.length
  if (complete) {
    p.progress = 0
    p.signatureTime = 72
    emit(state, 'signature', p)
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
    state.slow = 12
    emit(state, 'perfect', p, hit.y, hit.key)
    p.announce('¡CONTRA PERFECTA!', 65)
  } else if (hit.counter) p.announce('¡Contraataque!')
  t.hp = Math.max(0, t.hp - damage)
  if (t.hp && t.profile.ability === 'patience' && !t.angry && ++t.patienceHits === patience.hits)
    t.losePatience(outbursts[0])
  if (p.angry && (complete || hit.key === 'grab'))
    p.say(p.profile.sprites ? p.profile.taunts[0] : outbursts[1])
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
      emit(state, 'coin', p)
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
  t.guardBroken = false
  t.evade = t.feint = 0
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
    state.freeze = Math.max(state.freeze, R.finisherStop)
    const ko = !t.hp && state.mode !== 'training'
    // Hold the fare gag inside the existing KO outro, without delaying the next round.
    const length = ko ? (p.profile.ability === 'travel' ? 108 : R.finisherKO) : R.finisher
    state.finale = { owner: p.id, ko, age: 0, length }
  }
}
