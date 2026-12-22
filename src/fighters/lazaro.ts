import { classicFighter } from '../core/content.ts'
import type { Profile } from '../core/content.ts'

export const travelBonus = 15
export const boarding = ['CHECK-IN', 'TURBULENCIAS', 'MALI', 'DAO', '¡BANGKOK!']
export const lowFlight = { name: '¡Tobillos low cost!', speed: 4.2, descent: 18 }
export function droneAltitude(age: number) {
  const u = Math.min(1, Math.max(0, age / lowFlight.descent))
  return 98 - 75 * u * u * (3 - 2 * u)
}
export const lazaro: Profile = classicFighter('lazaro')
