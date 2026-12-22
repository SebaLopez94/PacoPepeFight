import type { Button, Input } from '../core/content.ts'
import type { Effect } from '../combat/combat.ts'

type Command = Button | 'pause'
type Motor = {
  playEffect: (
    type: 'dual-rumble',
    params: {
      duration: number
      weakMagnitude: number
      strongMagnitude: number
    },
  ) => Promise<unknown>
}
type Device = Pick<Gamepad, 'index' | 'id' | 'mapping' | 'connected' | 'buttons' | 'axes'> & {
  vibrationActuator?: Motor | null
}
type Pad = {
  index: number
  name: string
  held: Set<Command>
  next: Set<Command>
  pending: Set<Button>
  grabbing: boolean
  motor?: Motor | null
}
export const padLabels = {
  play: {
    jab: '□',
    punch: '△',
    kick: '×',
    heavy: '○',
    taunt: 'L1',
    special: 'R1',
    grab: 'L2',
    super: 'R2',
    pause: 'Options',
  },
  xbox: {
    jab: 'X',
    punch: 'Y',
    kick: 'A',
    heavy: 'B',
    taunt: 'LB',
    special: 'RB',
    grab: 'LT',
    super: 'RT',
    pause: 'Menú',
  },
}
const standard = [
  'kick',
  'heavy',
  'jab',
  'punch',
  'taunt',
  'special',
  'grab',
  'super',
  null,
  'pause',
  null,
  null,
  'up',
  'down',
  'left',
  'right',
] as const
const playstation = /054c|sony|wireless controller|dualshock|dualsense|playstation/i
const xbox = /xbox|xinput|045e|microsoft/i
const enterZone = 0.55,
  exitZone = 0.36

function family(device: Device) {
  if (xbox.test(device.id)) return 'Xbox'
  if (playstation.test(device.id)) return 'PlayStation'
  return 'Mando'
}

function isPressed(device: Device, index: number) {
  const button = device.buttons[index]
  return !!button && (button.pressed || button.value >= 0.55)
}

function readButtons(device: Device, previous: Set<Command>, held: Set<Command>) {
  held.clear()
  // Some drivers expose the original Sony HID face order and a hat switch.
  const rawSony =
    device.mapping !== 'standard' && family(device) === 'PlayStation' && device.axes.length >= 10
  const rawFace = [1, 2, 0, 3]
  standard.forEach((action, i) => {
    if (!action || (rawSony && i >= 12)) return
    if (!isPressed(device, rawSony && i < 4 ? rawFace[i] : i)) return
    if (action === 'grab') {
      held.add('jab')
      held.add('kick')
    } else held.add(action)
  })
  const axis = (value: number, direction: Button) => {
    if (value >= (previous.has(direction) ? exitZone : enterZone)) held.add(direction)
  }
  const [x = 0, y = 0] = device.axes
  axis(x, 'right')
  axis(-x, 'left')
  axis(y, 'down')
  axis(-y, 'up')
  if (rawSony && Math.abs(device.axes[9]) <= 1.01) {
    const hat = Math.round((device.axes[9] + 1) * 3.5)
    if ([7, 0, 1].includes(hat)) held.add('up')
    if ([1, 2, 3].includes(hat)) held.add('right')
    if ([3, 4, 5].includes(hat)) held.add('down')
    if ([5, 6, 7].includes(hat)) held.add('left')
  }
  return held
}

export function browserPads() {
  try {
    return navigator.getGamepads?.() ?? []
  } catch {
    return []
  }
}

const noPads = Object.freeze({
  edges: Object.freeze([]),
  joined: Object.freeze([]),
  lost: Object.freeze([]),
})
const connected = (device: Device | null) => device?.connected

export class Controllers {
  private slots: (Pad | undefined)[] = [undefined, undefined]
  names() {
    return this.slots.map((p) => p?.name)
  }
  swap() {
    this.slots.reverse()
    this.clear()
  }
  preferFirst() {
    if (!this.slots[0] && this.slots[1]) this.swap()
  }
  clear() {
    for (const pad of this.slots) pad?.pending.clear()
  }

  // Never renumber a surviving pad mid-match. Retain edges until the next simulation tick.
  poll(devices: ReadonlyArray<Device | null>) {
    if (!this.slots[0] && !this.slots[1] && !devices.some(connected)) return noPads
    const lost: number[] = [],
      joined: number[] = []
    const edges: { player: number; command: Command }[] = []
    for (const [player, pad] of this.slots.entries()) {
      if (pad && !devices.some((d) => d?.connected && d.index === pad.index)) {
        this.slots[player] = undefined
        lost.push(player)
      }
    }
    for (const device of devices) {
      if (!device?.connected) continue
      let player = this.slots.findIndex((p) => p?.index === device.index)
      if (player < 0) {
        player = this.slots.indexOf(undefined)
        if (player < 0) continue
        this.slots[player] = {
          index: device.index,
          name: family(device),
          held: new Set(),
          next: new Set(),
          pending: new Set(),
          grabbing: false,
        }
        joined.push(player)
      }
      const pad = this.slots[player]!
      pad.motor = device.vibrationActuator
      const next = readButtons(device, pad.held, pad.next)
      // L2/LT must still send the chord if one face button is already down.
      const grab = isPressed(device, standard.indexOf('grab'))
      if (grab && !pad.grabbing) pad.pending.add('jab').add('kick')
      pad.grabbing = grab
      for (const command of next) {
        if (pad.held.has(command)) continue
        edges.push({ player, command })
        if (command !== 'pause') pad.pending.add(command)
      }
      pad.next = pad.held
      pad.held = next
    }
    return { edges, joined, lost }
  }
  // Only confirmed impacts arrive here. A trade or several packets arriving
  // together should play one pulse per pad, with priority to the harder hit.
  feedback(events: Effect[], localSeat?: number) {
    for (let slot = 0; slot < (localSeat === undefined ? 2 : 1); slot++) {
      const motor = this.slots[slot]?.motor
      if (!motor?.playEffect) continue
      let strength = 0
      for (const e of events) {
        if (e.kind !== 'hit' && e.kind !== 'block') continue
        const receiving = e.player === (localSeat ?? slot)
        strength = Math.max(strength, (e.force ?? 0.5) * (receiving ? 1 : 0.58))
      }
      if (!strength) continue
      try {
        void motor
          .playEffect('dual-rumble', {
            duration: Math.round(24 + strength * 68),
            weakMagnitude: Math.min(1, 0.15 + strength * 0.65),
            strongMagnitude: Math.min(1, strength ** 1.6 * 0.85),
          })
          .catch(() => {})
      } catch {
        // A driver may drop the actuator between polling and playback.
      }
    }
  }
  merge(player: number, keys: Input) {
    const pad = this.slots[player]
    if (!pad) return keys
    for (const key of pad.held) if (key !== 'pause') keys.held.add(key)
    for (const key of pad.pending) {
      keys.pressed.add(key)
      keys.held.add(key)
    }
    pad.pending.clear()
    return keys
  }
}
