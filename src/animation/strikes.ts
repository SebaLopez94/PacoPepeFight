import type { Pose } from '../core/content.ts'
import type { Fighter } from '../combat/combat.ts'

// Align the supporting shoe in the knee and kick drawings (170-unit sprites).
// Seba, Lázaro and Fede step into the kick from a running knee, so their
// preparation stays over the rear foot and they land directly in stance.
const kneeOffset: Record<string, number> = {
  churumbel: 3,
  aj: 1,
  coca: 4,
  seba: -12,
  pilar: 1,
  lazaro: -4,
  emilio: -6,
  paco: -1,
  fede: -10,
}

export function chamberOffset(id: string) {
  return kneeOffset[id] ?? 0
}

// Play whole drawings. Only the simulation's active phase may introduce the
// extended pose. The recovery never passes through a second strike.
export function strikePose(p: Fighter, a: NonNullable<Fighter['action']>): Pose | undefined {
  const { key, air, low } = a
  const leg = key === 'kick' || key === 'heavy'
  if (!leg && key !== 'jab' && key !== 'punch' && key !== 'upper') return
  const move = p.moves[key]
  const frame = a.age - move.start
  const recovery = frame - move.active
  const id = p.profile.rig

  if (key === 'upper') {
    if (frame < 0) return frame < -5 ? 'guard' : 'low'
    if (recovery < 2) return 'upper'
    return p.height ? 'jump' : recovery < 7 ? 'guard' : 'idle'
  }
  if (low) return frame < 0 || recovery >= 2 ? 'low' : leg ? 'sweep' : 'lowPunch'
  if (air) {
    if (frame < 0 || recovery >= 2) return 'jump'
    return leg ? 'flying' : key === 'punch' ? 'cross' : 'punch'
  }
  if (leg) {
    const step = id === 'seba' || id === 'lazaro' || id === 'fede'
    const load = key === 'heavy' ? 6 : 4
    if (frame < -(step ? load - 1 : load)) return 'idle'
    if (frame < 0) return 'knee'
    if (recovery < 2) return 'kick'
    return !step && recovery < 6 ? 'knee' : 'idle'
  }
  if (key === 'jab') return frame >= 0 && recovery < 1 ? 'punch' : 'idle'
  // AJ and Fede have props in their windup cells.
  if (frame < 0) return id === 'aj' || id === 'fede' ? 'guard' : 'windup'
  return recovery < 2 ? 'cross' : 'idle'
}
