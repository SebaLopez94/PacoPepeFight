import { actions, defaults, clamp } from './content.ts'
import type { Settings } from './content.ts'
const storageKey = 'paco-pepe:v1'
export const ranges = {
  sound: [0, 100, 5],
  music: [0, 100, 5],
  effects: [0, 100, 5],
  seconds: [30, 120, 1],
  wins: [1, 3, 1],
  difficulty: [0, 2, 1],
}
export function readSettings() {
  const s = defaults()
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    for (const key of Object.keys(ranges) as (keyof typeof ranges)[]) {
      const [lo, hi] = ranges[key]
      if (Number.isInteger(data[key])) s[key] = clamp(data[key], lo, hi)
    }
    for (const key of ['mute', 'shake', 'rumble', 'flashes', 'crt'] as const) {
      if (typeof data[key] === 'boolean') s[key] = data[key]
    }
    const codes = [0, 1].flatMap((i) => actions.map((a) => data.keys?.[i]?.[a]))
    if (
      codes.every((k) => typeof k === 'string' && /^[A-Za-z0-9]+$/.test(k)) &&
      new Set(codes).size === codes.length
    )
      s.keys = s.keys.map((bindings, i) => {
        for (const action of actions) bindings[action] = data.keys[i][action]
        return bindings
      })
  } catch {
    /* Storage may be disabled in local or private tabs. */
  }
  return s
}
export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(s))
    return true
  } catch {
    return false
  }
}
export const keyName = (code: string) =>
  (
    ({
      ArrowLeft: '←',
      ArrowRight: '→',
      ArrowUp: '↑',
      ArrowDown: '↓',
      Space: 'ESPACIO',
      ShiftLeft: 'SHIFT IZQ',
      ShiftRight: 'SHIFT DER',
    }) as Record<string, string>
  )[code] ?? code.replace(/^(Key|Digit)/, '').toUpperCase()
