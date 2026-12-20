import type { Style } from './styles.ts'
import original from '../content/paco/game.json' with { type: 'json' }
import kits from '../contracts/kits.json' with { type: 'json' }
import type { SpriteSpec, GameStage } from './pack-schema.ts'

export const rules = {
  width: 640,
  height: 360,
  ground: 313,
  edge: 35,
  hz: 60,
  buffer: 8,
  jumpBuffer: 5,
  pushDistance: 49,
  jump: 9.1,
  gravity: 0.44,
  walk: 2.55,
  retreat: 1.9,
  dashWindow: 12,
  dashSpeed: 5.7,
  dashTicks: 9,
  friction: 0.81,
  maxEnergy: 100,
  life: 1000,
  rageThreshold: 0.3,
  rageFactor: 1.15,
  intro: 126,
  outro: 132,
  hitstop: {
    jab: 2,
    kick: 3,
    punch: 5,
    heavy: 7,
    grab: 6,
    upper: 8,
    ram: 6,
    slipper: 4,
    super: 3,
    taunt: 0,
  },
  counterStop: 9,
  finisherStop: 12,
  freezeSuper: 40,
  finisher: 48,
  finisherKO: 78,
  throwSpeed: 5.6,
  throwLife: 110,
  counterFactor: 1.2,
  comboScale: 0.88,
  superFloor: 0.7,
  juggleScale: 0.78,
}
export const classicGame = original
export const arenas = original.stages as GameStage[]
export const poses = {
  kiss: 18,
  chat: 19,
  asado: 20,
  wink: 21,
  monologue: 22,
  argentina: 23,
  mate: 16,
  cigarette: 18,
  smokeRing: 19,
  levers: 20,
  peace: 21,
  mix: 22,
  drop: 23,
  loadToast: 18,
  toaster: 19,
  plunger: 20,
  fan: 21,
  springBox: 22,
  springOut: 23,
  idle: 0,
  walk: 1,
  low: 2,
  punch: 3,
  kick: 4,
  upper: 5,
  jump: 6,
  hurt: 7,
  guard: 8,
  ko: 9,
  victory: 10,
  ram: 11,
  lowPunch: 12,
  sweep: 13,
  windup: 14,
  knee: 15,
  cross: 16,
  flying: 17,
  inhale: 18,
  sneeze: 19,
  stride: 20,
  phone: 21,
  solo: 22,
  chord: 23,
  drag: 18,
  puff: 19,
  cooler: 20,
  chair: 21,
  laptop: 22,
  cast: 23,
  brew: 24,
  toss: 25,
  sip: 26,
  crate: 27,
  headphones: 28,
  pressing: 29,
  charge: 18,
  kanji: 19,
  suitcase: 20,
  portfolio: 21,
  trade: 22,
  rally: 23,
  fold: 18,
  paperPlane: 19,
  tablet: 20,
  marking: 21,
  order: 22,
  fail: 23,
  pilot: 18,
  launch: 19,
  notebook: 20,
  selfie: 21,
  code: 22,
  board: 23,
  slap: 3,
  backhand: 4,
  lunge: 11,
  lowSlap: 12,
  lowBackhand: 13,
  backWind: 15,
  smack: 16,
  fedUp: 18,
  stalk: 19,
  angryWind: 20,
  angrySlap: 21,
  angryBackhand: 22,
  doublePalm: 23,
  angryLow: 24,
  angryLowSlap: 25,
  angryGuard: 26,
  angryJump: 27,
  angryAir: 28,
  angryUpper: 29,
  aim: 18,
  finger: 19,
  recoil: 20,
  cheer: 21,
  cocked: 22,
  doubleShot: 23,
}
export type Pose = keyof typeof poses
export type Attack =
  | 'jab'
  | 'punch'
  | 'kick'
  | 'heavy'
  | 'grab'
  | 'slipper'
  | 'ram'
  | 'upper'
  | 'super'
  | 'taunt'
export type Move = {
  name: string
  pose: Pose
  start: number
  active: number
  recovery: number
  power: number
  reach: number
  stun: number
  push: number
  advance: number
  down?: boolean
  chain?: Attack[]
  beat?: number
  hitstop?: number
  finisher?: number
  speed?: number
}
export const moves: Record<Attack, Move> = {
  jab: {
    name: 'Con la de los anillos',
    pose: 'punch',
    start: 4,
    active: 3,
    recovery: 9,
    power: 48,
    reach: 68,
    stun: 14,
    push: 1.2,
    advance: 1,
    chain: ['punch', 'kick', 'heavy', 'upper', 'ram', 'slipper', 'super'],
  },
  punch: {
    name: '¡La otra también lleva!',
    pose: 'punch',
    start: 9,
    active: 4,
    recovery: 18,
    power: 103,
    reach: 77,
    stun: 19,
    push: 4,
    advance: 2,
    chain: ['upper', 'ram', 'super'],
  },
  kick: {
    name: 'Pasito de feria',
    pose: 'kick',
    start: 6,
    active: 5,
    recovery: 13,
    power: 65,
    reach: 88,
    stun: 16,
    push: 2,
    advance: 0.8,
    chain: ['heavy', 'ram', 'super'],
  },
  heavy: {
    name: 'Hasta la Malagueta',
    pose: 'kick',
    start: 13,
    active: 5,
    recovery: 22,
    power: 138,
    reach: 97,
    stun: 24,
    push: 5.4,
    advance: 1,
    down: true,
  },
  grab: {
    name: '¡Te parto como una gamba!',
    pose: 'ram',
    start: 5,
    active: 4,
    recovery: 21,
    power: 120,
    reach: 39,
    stun: 30,
    push: 7,
    advance: 0,
    down: true,
  },
  slipper: {
    name: '¡BOOOOOM!',
    pose: 'punch',
    start: 14,
    active: 6,
    recovery: 24,
    power: 82,
    reach: 0,
    stun: 17,
    push: 3,
    advance: 0,
  },
  ram: {
    name: '¡Requetona!',
    pose: 'ram',
    start: 9,
    active: 17,
    recovery: 22,
    power: 119,
    reach: 63,
    stun: 22,
    push: 6,
    advance: 8,
    down: true,
  },
  upper: {
    name: '¡Arriba las caras!',
    pose: 'upper',
    start: 6,
    active: 10,
    recovery: 21,
    power: 130,
    reach: 58,
    stun: 28,
    push: 4,
    advance: 2.3,
    down: true,
  },
  super: {
    name: '¡BOOOOOM! A dos manos',
    beat: 8,
    finisher: 175,
    pose: 'punch',
    start: 7,
    active: 32,
    recovery: 30,
    power: 58,
    reach: 86,
    stun: 16,
    push: 0.6,
    advance: 6,
  },
  taunt: {
    name: '¡Que se vea esa cara!',
    pose: 'victory',
    start: 3,
    active: 38,
    recovery: 4,
    power: 0,
    reach: 0,
    stun: 0,
    push: 0,
    advance: 0,
  },
}
export type Profile = {
  id: string
  name: string
  title: string
  portrait: string
  colors: [string, string]
  rows: number
  win: string
  intro: string
  passive: string
  description: string
  taunts: string[]
  moves: Record<Attack, Move>
  ability: keyof typeof kits
  rig: string
  short?: string
  lose?: string
  rivals?: Record<string, readonly [string, string]>
  sprites?: SpriteSpec
  style?: Style
}

export type Ability = Profile['ability']
export const abilities = Object.keys(kits) as Ability[]
export type Definition = Omit<Profile, 'moves' | 'rig' | 'passive' | 'description'> & {
  attacks: Partial<Record<Attack, string>>
}

// Only engine-owned kits supply timings, hitboxes, special behaviours and combo chains.
export function createProfile(definition: Definition): Profile {
  const { attacks, ...identity } = definition
  const { rig, passive, description, overrides } = kits[definition.ability]
  const set = {} as Record<Attack, Move>
  for (const key of Object.keys(moves) as Attack[]) {
    const override = (overrides as Partial<Record<Attack, Partial<Move>>>)[key]
    set[key] = { ...moves[key], ...override, name: attacks[key] ?? moves[key].name }
  }
  return { ...identity, rig, passive, description, moves: set }
}
export const classicRoster = (original.fighters as unknown as Definition[]).map(createProfile)
export function classicFighter(id: string) {
  const profile = classicRoster.find(f => f.id === id)
  // The hosted build leaves these compatibility exports unused. It has no default fighters.
  if (!profile && classicRoster.length) throw new Error('Missing built-in profile: ' + id)
  return profile ?? classicRoster[0]
}
export const churumbel = classicFighter('churumbel')

export function palette(pair: Profile[], player: number) {
  return pair[player].colors[player === 1 && pair[0]?.id === pair[1]?.id ? 1 : 0]
}
export const buttons = {
  left: 'Izquierda',
  right: 'Derecha',
  up: 'Saltar',
  down: 'Agacharse',
  jab: 'Puño rápido',
  punch: 'Puño fuerte',
  kick: 'Patada rápida',
  heavy: 'Patada fuerte',
  special: 'Especial',
  super: 'Definitivo',
  taunt: 'Provocar',
}
export type Button = keyof typeof buttons
export const actions = Object.keys(buttons) as Button[]
export type Bindings = Record<Button, string>
const bind = (codes: string[]) => Object.fromEntries(actions.map((a, i) => [a, codes[i]])) as Bindings
export function defaults() {
  return {
    sound: 70,
    music: 40,
    effects: 80,
    mute: false,
    shake: true,
    rumble: true,
    flashes: true,
    crt: false,
    seconds: 99,
    wins: 2,
    difficulty: 1,
    keys: [
      bind('KeyA KeyD KeyW KeyS KeyF KeyG KeyV KeyB KeyR KeyT KeyQ'.split(' ')),
      bind('ArrowLeft ArrowRight ArrowUp ArrowDown KeyJ KeyK KeyN KeyM KeyU KeyI KeyO'.split(' ')),
    ],
  }
}
export type Settings = ReturnType<typeof defaults>
export type Mode = 'versus' | 'cpu' | 'training'
export type Input = { held: Set<Button>; pressed: Set<Button> }
export function input(held: Button[] = [], pressed: Button[] = []): Input {
  return { held: new Set(held), pressed: new Set(pressed) }
}
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
