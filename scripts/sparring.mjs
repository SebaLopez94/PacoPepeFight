import { input, rules } from '../src/core/content.ts'
import { comboButtons } from '../src/combat/styles.ts'
import { breakCost, cancelCost, chargeReady } from '../src/combat/techniques.ts'

export function bot(seed, style, classic = false, aware = false) {
  let wait = 0,
    clashTap = -1,
    held = input(),
    charging = false,
    retreat = false
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  return (m, i) => {
    const p = m.players[i],
      t = m.players[1 - i]
    const distance = Math.abs(p.x - t.x)
    const forward = p.face === 1 ? 'right' : 'left',
      back = p.face === 1 ? 'left' : 'right'
    const press = (key) => {
      const keys = (comboButtons[key] ?? [key]).map((k) => (k === 'right' ? forward : k))
      return input(keys, keys)
    }
    held.pressed.clear()
    if (!classic && m.clash) {
      if (!m.clash.age) clashTap = -1
      if (m.clash.age === 38 && random() < 0.9) clashTap = 39 + Math.floor(random() * 15)
      return m.clash.age === clashTap ? input([], ['super']) : input()
    }
    if (!classic && m.grip) {
      if (m.grip.owner !== i && m.grip.age === 6 && random() < [0.18, 0.3, 0.42][style])
        return press('grab')
      return input()
    }
    if (m.freeze || m.finale || m.slow % 2) return held
    const a = p.action
    if (!classic && retreat) {
      retreat = false
      return (held = input([back], [back]))
    }
    if (p.stun) {
      charging = false
      if (
        t.combo === 2 &&
        p.stun === p.reaction?.duration &&
        p.energy >= breakCost &&
        random() < [0.18, 0.35, 0.62][style]
      )
        return input([], ['heavy', 'punch'])
      if (p.down && p.vy < 0) return input([distance < 110 ? back : forward])
      return (held = input())
    }
    if (a) {
      if (!classic && !charging && a.key === 'heavy' && a.age === 4 && t.backing && random() < 0.24)
        return (held = press('taunt'))
      if (charging && (a.charge ?? 0) < chargeReady && a.age < p.moves[a.key].start) return held
      charging = false
      const connected = a.lastHit === 0 && t.stun && !p.pending
      if (connected && t.juggle && t.stun === t.reaction?.duration && random() < 0.8)
        return (held = press(t.juggle === 2 ? 'jab' : 'punch'))
      if (connected && p.progress && a.age === p.moves[a.key].start && random() < 0.83)
        return (held = press(p.style.route[p.progress]))
      if (
        a.key === 'ram' &&
        a.lastHit === 0 &&
        t.guard === 9 &&
        p.energy >= cancelCost &&
        random() < 0.5
      )
        return (held = press('taunt'))
      return (held = input())
    }
    charging = false
    if (wait-- > 0) return held
    wait = 5 + Math.floor(random() * 10)
    if (p.guard > 6) return (held = input(!classic && p.low ? [back, 'down'] : [back]))
    const r = random()
    if (p.height) return (held = distance < 108 ? press('heavy') : input())
    const kind = aware && p.profile.ultimate.kind
    const incoming = aware && t.action?.key === 'super' && t.profile.ultimate.kind
    const ready = p.energy === rules.maxEnergy
    const shot = m.shots.some((s) => s.owner !== i && Math.abs(s.x - p.x) < 120)
    if (ready && kind === 'counter' && distance < p.moves.super.reach + 12 && r < 0.83) {
      // React on the same decision cadence as guard, without reading future inputs.
      const attack = t.action
      if (
        shot ||
        (attack &&
          attack.key !== 'grab' &&
          attack.key !== 'super' &&
          attack.age < t.moves[attack.key].start)
      )
        return (held = press('super'))
    }
    if (
      ((t.action && distance < (incoming ? Math.max(134, t.moves.super.reach + 20) : 134)) || shot) &&
      random() < [0.25, 0.51, 0.78][style]
    ) {
      if (incoming === 'execution') return (held = input([], ['up']))
      if (incoming === 'environment') return (held = input([back, 'down']))
      if (!classic && !p.guard && !p.evadeCooldown && random() < 0.12) {
        retreat = true
        return (held = input([back], [back]))
      }
      const low =
        !classic &&
        (t.low || m.shots.some((s) => s.owner !== i && s.diveAge !== undefined)) &&
        random() < 0.65
      return (held = input(low ? [back, 'down'] : [back]))
    }
    const ultimate = p.moves.super
    if (
      ready &&
      distance < ultimate.reach + ultimate.advance * ultimate.beat + (kind === 'execution' ? 22 : 12) &&
      (kind === 'counter' ? distance < 105 && r < 0.24 : r < 0.83)
    )
      return (held = press('super'))
    if (ready && kind === 'execution' && distance <= 114 && r < 0.55) return (held = input([forward]))
    if (distance > 114) {
      const s = p.moves.slipper,
        ram = p.moves.ram
      if ((!s.reach || distance < s.reach + s.active * s.advance + 18) && r < [0.09, 0.49, 0.21][style])
        return (held = press('slipper'))
      if (r < 0.61 && distance < ram.reach + ram.active * ram.advance + 18) return (held = press('ram'))
      if (r > 0.88) return (held = input([forward], ['up']))
      return (held = input([forward], [forward]))
    }
    if (distance <= p.moves.grab.reach + 22 && r < (!classic && t.backing ? 0.48 : 0.12))
      return (held = press('grab'))
    if (!classic && !t.height && !t.down && random() < (t.backing && !t.low ? 0.56 : 0.19))
      return (held = input(['down'], [random() < 0.52 ? 'kick' : 'heavy']))
    if (t.down && r < 0.33) {
      charging = true
      return (held = press('heavy'))
    }
    if (distance <= p.moves[p.style.route[0]].reach + 18 && r < 0.42)
      return (held = press(p.style.route[0]))
    if (r > 0.93) return (held = input([back]))
    if (r > 0.87) return (held = input([forward], ['up']))
    const keys = ['kick', 'heavy', 'punch', 'upper', 'ram', 'jab', 'slipper', 'heavy']
    return (held = press(keys[Math.floor(random() * keys.length)]))
  }
}
