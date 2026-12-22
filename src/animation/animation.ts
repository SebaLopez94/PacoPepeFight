import { palmPose } from '../fighters/juan.ts'
import { strikePose } from './strikes.ts'
import type { Fighter, Match } from '../combat/combat.ts'
import type { Pose } from '../core/content.ts'

// Keep the exact contact frame during the slow-motion launch, without an active hitbox.
export function visibleAction(p: Fighter, m: Match) {
  if (m.phase !== 'outro' && m.phase !== 'finished') return p.action
  if (m.winner === p.id && (m.age < 18 || p.height)) return p.finishingAction
}

export function sprite(p: Fighter, m: Match): Pose {
  const a = visibleAction(p, m)
  if (m.phase === 'outro' || m.phase === 'finished') {
    if (m.winner !== p.id) return p.hp || p.height || p.vy > 0 ? 'hurt' : 'ko'
    if (!a) return p.height ? 'jump' : 'victory'
  } else if (p.stun) {
    if (p.down && p.vy < 0 && p.height <= 10) return 'ko'
    if (p.down && !p.height && p.vy <= 0) return p.stun < 4 ? 'low' : 'ko'
    if (p.reaction?.low && !p.height && p.stun > p.reaction.duration - 6) return 'low'
    return p.angry ? 'angryGuard' : 'hurt'
  }
  if (p.guard && p.angry) return p.low ? 'angryLow' : 'angryGuard'
  if (p.guard) return p.low ? 'low' : 'guard'
  if (p.profile.ability === 'patience') return palmPose(p, a)
  if (a) {
    const move = p.moves[a.key],
      frame = a.age - move.start
    if (p.profile.rig === 'seba' && a.key === 'upper' && frame < 0) return 'brew'
    const strike = strikePose(p, a)
    if (strike) return strike
    if (a.key === 'grab' && move.pose === 'ram') {
      if (frame < -3) return 'guard'
      if (frame < 0) return 'low'
      if (frame < move.active + 1) return 'ram'
      if (frame < move.active + 4) return 'low'
      return frame < move.active + 8 ? 'guard' : 'idle'
    }
    if (move.pose === 'toss') {
      if (frame < -12) return 'guard'
      if (frame < 0) return 'headphones'
      if (frame < 9) return 'toss'
      return frame < 14 ? 'guard' : 'idle'
    }
    if (move.pose === 'crate') {
      if (frame < -5) return 'guard'
      if (frame < 0) return 'low'
      if (frame < move.active + 2) return 'crate'
      return frame < move.active + 7 ? 'guard' : 'idle'
    }
    if (move.pose === 'sip') return frame < 4 || frame > 32 ? 'brew' : 'sip'
    if (move.pose === 'headphones') {
      if (frame < 0) return 'headphones'
      if (frame < move.active)
        return frame >= move.active - move.beat! || frame % move.beat! < 6 ? 'pressing' : 'headphones'
      return frame < move.active + 9 ? 'headphones' : 'idle'
    }
    if (move.pose === 'mate') {
      if (frame < 0) return frame < -9 ? 'guard' : 'windup'
      return frame < 8 ? 'mate' : frame < 15 ? 'chat' : 'idle'
    }
    if (move.pose === 'monologue') {
      if (frame < 0) return 'chat'
      if (frame >= move.active - move.beat!) return frame < move.active + 12 ? 'argentina' : 'idle'
      return frame % move.beat! < 8 ? 'monologue' : 'chat'
    }
    if (move.pose === 'wink') return frame < 11 ? 'wink' : frame < 29 ? 'kiss' : 'chat'
    if (move.pose === 'asado' && frame >= -3 && frame < move.active + 5) return 'asado'
    if (move.pose === 'toaster') {
      if (frame < 0) return 'loadToast'
      return frame < 13 ? 'toaster' : frame < 18 ? 'guard' : 'idle'
    }
    if (move.pose === 'springBox') {
      if (frame < 0) return 'springBox'
      if (frame >= move.active) return frame < move.active + 12 ? 'springBox' : 'idle'
      return frame % move.beat! < 7 ? 'springOut' : 'springBox'
    }
    if (p.profile.rig === 'paco' && frame < 0 && a.key === 'grab') return 'windup'
    if (move.pose === 'smokeRing') {
      if (frame < 0) return 'cigarette'
      return frame < 12 ? 'smokeRing' : frame < 18 ? 'peace' : 'idle'
    }
    if (move.pose === 'mix') {
      if (frame < 0) return 'mix'
      if (frame >= move.active) return frame < move.active + 9 ? 'drop' : 'idle'
      return frame % move.beat! < 7 || frame >= move.active - move.beat! ? 'drop' : 'mix'
    }
    if (move.pose === 'levers' && frame >= -6 && frame < move.active + 7) return 'levers'
    if (move.pose === 'finger') {
      if (frame < 0) return frame < -10 ? 'windup' : 'aim'
      if (frame < move.active) return 'finger'
      return frame < 14 ? 'recoil' : frame < 20 ? 'aim' : frame < 25 ? 'guard' : 'idle'
    }
    if (move.pose === 'doubleShot') {
      if (frame < 0) return 'cocked'
      if (frame >= move.active) return frame < move.active + 10 ? 'recoil' : 'idle'
      if (frame >= move.active - move.beat!) return 'doubleShot'
      return frame % move.beat! < 5 ? 'finger' : 'recoil'
    }
    if (move.pose === 'launch' && frame < 0) return 'pilot'
    if (a.key === 'taunt') {
      // Coca still brings his laptop to the beach. Keep these poses out of the smoke attack.
      if (move.pose === 'chair') {
        if (frame < 5 || frame >= move.active - 2) return 'chair'
        return frame < 16 || frame >= 30 ? 'laptop' : 'cast'
      }
      return move.pose
    }
    if (move.pose === 'code') {
      if (frame < 0) return 'pilot'
      if (frame < move.active) {
        const beat = Math.floor(frame / move.beat!)
        return beat < 2 ? 'launch' : beat === 2 ? 'code' : 'board'
      }
      return frame < move.active + 13 ? 'board' : 'idle'
    }
    if (move.pose === 'paperPlane' && frame < 0) return 'fold'
    if (move.pose === 'order') {
      if (frame < 0) return 'marking'
      if (frame >= move.active - move.beat!) return frame < move.active + 15 ? 'fail' : 'idle'
      return frame % move.beat! < 10 ? 'order' : 'marking'
    }
    if (p.profile.rig === 'coca' && a.key === 'super') {
      if (frame < 0) return 'drag'
      if (frame < move.active) return frame % move.beat! < 8 ? 'puff' : 'drag'
      return frame < move.active + 11 ? 'chair' : 'idle'
    }
    if (move.pose === 'puff' && frame < 0) return 'drag'
    if (move.pose === 'solo') {
      if (frame < 0) return 'solo'
      if (frame < move.active) return frame % (move.beat ?? 10) < 6 ? 'chord' : 'solo'
      return frame < move.active + 12 ? 'solo' : 'idle'
    }
    if (move.pose === 'sneeze' && frame < 0) return 'inhale'
    if (move.pose === 'stride' && frame >= 0 && frame < move.active)
      return frame % 8 < 5 ? 'stride' : 'walk'
    if (frame < 0) {
      if (a.key === 'ram') return frame < -5 ? 'guard' : 'low'
      if (a.key === 'slipper') return 'windup'
      return 'guard'
    }
    if (frame >= move.active + 2) {
      if (p.height) return 'jump'
      if (frame < move.active + 6) {
        if (a.key === 'grab') return 'low'
        if (a.key === 'ram') return 'walk'
      }
      if (frame < move.active + 10) return 'guard'
      return 'idle'
    }
    return move.pose
  }
  if (p.height) return 'jump'
  if (p.low) return 'low'
  if (p.resting) return 'chair'
  return 'idle'
}
