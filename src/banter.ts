import { classicRoster } from './content.ts'

// Compatibility for callers looking up the original pack by ID.
export function exchange(speaker: string, rival: string) {
  return classicRoster.find(f => f.id === speaker)?.rivals?.[rival]
}
