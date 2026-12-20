import { moves } from './content.ts'
import type { Attack, Profile } from './content.ts'

export const patentBonus = 15
// The two strengths of a gadget count as one prototype.
export const prototypes: Partial<Record<Attack, string>> = {
  jab: 'ventosa',
  punch: 'ventosa',
  grab: 'ventosa',
  kick: 'zapato',
  heavy: 'zapato',
  slipper: 'tostadora',
  ram: 'aspiradora',
  upper: 'paraguas',
}
export const paco: Profile = {
  id: 'paco',
  name: 'Paco Pepe',
  title: 'El inventor de Sevilla',
  portrait: 'pacoPortrait',
  colors: ['paco', 'pacoPlum'],
  rows: 8,
  intro: 'Tú ponte ahí, que los de la ITV ya no se fían de mí.',
  win: '¡Funciona! Ahora me hace falta otro gilipollas pa la segunda prueba.',
  passive: 'Patente pendiente',
  ability: 'patent',
  description:
    'Acierta con tres inventos distintos y ganas 15 de energía extra. Repetir aparato no cuenta.',
  taunts: [
    'He inventao un detector de tontos.\nContigo se ha fundío.',
    'Tú aguanta ahí la ventosa.\n¡Con la cara, coño, con la cara!',
    '¿Hueles a quemao?\nPues deja de pensar, picha.',
    'Pa ser el tonto del pueblo\nte has movío media provincia.',
    'Pone «alejar de los niños».\nDe los cabrones no pone na.',
    'Tranquilo, que hay garantía.\nDe la máquina. Tú te jodes.',
  ],
  moves: {
    jab: { ...moves.jab, name: 'Desatascaorejas', reach: 71, start: 3, power: 44 },
    punch: { ...moves.punch, name: 'Ventosa de largo alcance', reach: 90, start: 9 },
    kick: { ...moves.kick, name: 'El guante de pie', reach: 91 },
    heavy: { ...moves.heavy, name: 'El muelle del Guadalquivir', reach: 102, start: 13, power: 134 },
    grab: { ...moves.grab, name: 'Sacacorchos de personas', pose: 'plunger', reach: 43 },
    slipper: {
      ...moves.slipper,
      name: 'Tostá a domicilio',
      pose: 'toaster',
      start: 16,
      speed: 6.4,
      power: 76,
    },
    ram: { ...moves.ram, name: 'Aspiradora sin frenos', advance: 7.5, reach: 72, start: 9, power: 114 },
    upper: { ...moves.upper, name: 'Paraguas de interior', start: 8, reach: 68 },
    super: {
      ...moves.super,
      name: 'El apagaluces',
      pose: 'springBox',
      start: 12,
      beat: 11,
      active: 44,
      advance: 4,
      reach: 148,
      power: 59,
      finisher: 175,
      push: 0.38,
      stun: 18,
    },
    taunt: { ...moves.taunt, name: 'Abanico pa ventiladores', pose: 'fan' },
  },
}

// A spinning slice with a melting pat of butter and a trail of crumbs.
export function toast(c: CanvasRenderingContext2D, age: number) {
  c.save()
  for (let j = 0; j < 8; j++) {
    const d = (age * 2 + j * 9) % 30
    c.fillStyle = j % 2 ? '#f69739' : '#ffeb91'
    c.fillRect(-10 - d, Math.round(((j % 3) - 1) * 4 + (d * d) / 85), (j % 3) + 1, 2)
  }
  c.rotate(age * 0.21)
  const block = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  for (const [i, tint] of ['#271329', '#b95420', '#ffd47d'].entries()) {
    const k = 2 * i
    block(-11 + k, -9 + k, 22 - 2 * k, 21 - 2 * k, tint)
    block(-14 + k, -10 + k, 28 - 2 * k, 10 - k, tint)
    block(-10 + k, -13 + k, 20 - 2 * k, 6, tint)
  }
  block(-6, 1, 11, 5, '#df8720')
  block(-5, -4, 10, 8, '#fff757')
  block(-4, -4, 8, 2, '#fffbe6')
  c.restore()
}
