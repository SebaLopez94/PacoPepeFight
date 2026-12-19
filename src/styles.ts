import type { Attack, Button } from './content.ts'

export type Affliction =
  | 'dazed'
  | 'cold'
  | 'haze'
  | 'fine'
  | 'detention'
  | 'spam'
  | 'timeout'
  | 'rubble'
  | 'butter'
  | 'scalded'
export type Condition = { kind: Affliction; left: number; life: number; level: number }
export type Style = {
  name: string
  route: Attack[]
  kind: Affliction
  trigger: Attack
  label: string
  color: string
  detail: string
}
export const styles: Record<string, Style> = {
  fede: {
    name: 'Ronda de mate',
    route: ['jab', 'jab', 'slipper'],
    kind: 'scalded',
    trigger: 'slipper',
    label: '¡QUEMA!',
    color: '#73d9ff',
    detail: 'El mate está hirviendo. El rival avanza un 25 % más despacio.',
  },
  paco: {
    name: 'Desayuno completo',
    route: ['jab', 'punch', 'slipper'],
    kind: 'butter',
    trigger: 'slipper',
    label: 'MANTECA',
    color: '#ffe054',
    detail: 'La tostá deja manteca en los zapatos. El rival retrocede un 30 % más lento.',
  },
  emilio: {
    name: 'Licencia de derribo',
    route: ['jab', 'punch', 'ram'],
    kind: 'rubble',
    trigger: 'ram',
    label: 'ESCOMBROS',
    color: '#ffc047',
    detail: 'La pala deja escombros. El rival salta un 25 % menos alto.',
  },
  juan: {
    name: 'Ni una papa más',
    route: ['jab', 'kick', 'heavy'],
    kind: 'timeout',
    trigger: 'slipper',
    label: 'SIN JUEGO',
    color: '#ff9258',
    detail: 'Todo son guantazos. La larga impide al rival ganar energía.',
  },
  churumbel: {
    name: 'Gamba partida',
    route: ['jab', 'punch', 'grab'],
    kind: 'dazed',
    trigger: 'grab',
    label: 'MAREO',
    color: '#ffbf52',
    detail: 'El agarre hace que el rival camine a trompicones.',
  },
  aj: {
    name: 'Paciente cero',
    route: ['kick', 'jab', 'slipper'],
    kind: 'cold',
    trigger: 'slipper',
    label: 'RESFRIADO',
    color: '#8fedff',
    detail: 'El pañuelo provoca estornudos. Cada contagio frena más.',
  },
  coca: {
    name: 'Pásalo, que se apaga',
    route: ['jab', 'kick', 'slipper'],
    kind: 'haze',
    trigger: 'slipper',
    label: 'COLOCÓN',
    color: '#abff59',
    detail: 'El humo ondula el fondo y deja una nube que frena al rival.',
  },
  seba: {
    name: 'Mano invisible',
    route: ['jab', 'jab', 'kick', 'punch'],
    kind: 'fine',
    trigger: 'upper',
    label: 'IRPF −30 %',
    color: '#54fadb',
    detail: 'El gancho retiene un 30 % de la energía que gane el rival.',
  },
  pilar: {
    name: 'Jefatura de estudios',
    route: ['jab', 'punch', 'heavy'],
    kind: 'detention',
    trigger: 'ram',
    label: 'SIN PUÑO FUERTE',
    color: '#ff95c6',
    detail: 'La tablet confisca el puño fuerte. Tras bloquear, el jab sale antes.',
  },
  lazaro: {
    name: 'Escala en Bangkok',
    route: ['kick', 'punch', 'ram'],
    kind: 'spam',
    trigger: 'slipper',
    label: 'SPAM DE IA',
    color: '#ffbd67',
    detail: 'El dron manda avisos de IA que anulan la carrera del rival.',
  },
}
export const comboButtons: Partial<Record<Attack, Button[]>> = {
  jab: ['jab'],
  punch: ['punch'],
  kick: ['kick'],
  heavy: ['heavy'],
  grab: ['jab', 'kick'],
  slipper: ['special'],
  ram: ['right', 'special'],
  upper: ['down', 'special'],
}
export const conditions = Object.fromEntries(Object.values(styles).map((s) => [s.kind, s])) as Record<
  Affliction,
  Style
>
export function inflict(style: Style, previous: Condition | undefined, finisher: boolean): Condition {
  const life = finisher ? 300 : 210
  const level = style.kind === 'cold' && previous?.kind === 'cold' ? Math.min(3, previous.level + 1) : 1
  return { kind: style.kind, level, left: life, life }
}
export function pace(s: Condition | undefined) {
  if (!s) return 1
  if (s.kind === 'dazed') return 0.77 + 0.21 * Math.sin(s.left * 0.19)
  if (s.kind === 'cold') return 1 - s.level * 0.07
  return 1
}
