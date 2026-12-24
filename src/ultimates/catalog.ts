import type { Move } from '../core/content.ts'

// Values are simulation ticks. Existing moves still inherit the base or kit overrides.
export const mechanics = {
  rush: {},
  wave: {
    start: 13,
    active: 55,
    beat: 11,
    advance: 0,
    reach: 181,
    power: 42,
    finisher: 150,
    recovery: 32,
  },
  barrage: { start: 9, active: 36, beat: 6, advance: 3, reach: 91, power: 38, finisher: 141 },
  beam: {
    start: 18,
    active: 36,
    beat: 6,
    advance: 0,
    reach: 250,
    power: 32,
    finisher: 136,
    recovery: 38,
  },
  meteor: {
    start: 17,
    active: 12,
    beat: 12,
    advance: 0,
    reach: 158,
    power: 310,
    finisher: 310,
    recovery: 34,
  },
  summon: {
    start: 15,
    active: 30,
    beat: 10,
    advance: 0,
    reach: 204,
    power: 79,
    finisher: 155,
    recovery: 33,
  },
  orbital: {
    start: 21,
    active: 36,
    beat: 12,
    advance: 0,
    reach: 298,
    power: 71,
    finisher: 147,
    recovery: 41,
  },
  vortex: {
    start: 14,
    active: 40,
    beat: 8,
    advance: 0,
    reach: 145,
    power: 45,
    finisher: 143,
    recovery: 31,
    push: -2.1,
  },
  execution: {
    start: 12,
    active: 5,
    beat: 5,
    advance: 1,
    reach: 52,
    power: 340,
    finisher: 340,
    recovery: 45,
  },
  transformation: {
    start: 12,
    active: 48,
    beat: 12,
    advance: 2,
    reach: 132,
    power: 57,
    finisher: 158,
    recovery: 33,
  },
  counter: {
    start: 5,
    active: 24,
    beat: 24,
    advance: 0,
    reach: 165,
    power: 328,
    finisher: 328,
    recovery: 36,
  },
  environment: {
    start: 16,
    active: 32,
    beat: 32,
    advance: 0,
    reach: 225,
    power: 287,
    finisher: 287,
    recovery: 34,
  },
} satisfies Record<string, Partial<Move>>
export type UltimateKind = keyof typeof mechanics
// Keep published balance 2 packs reproducible, including their online replays.
const balance3: Partial<Record<UltimateKind, Partial<Move>>> = {
  beam: { start: 15, recovery: 35 },
  orbital: { start: 16, recovery: 35, power: 77, finisher: 155 },
  execution: { start: 6, reach: 86, advance: 2, recovery: 31, power: 305, finisher: 305 },
  transformation: { start: 14, power: 53, finisher: 150 },
  counter: { active: 21, beat: 21, power: 287, finisher: 287, recovery: 38 },
  environment: { start: 11, active: 22, beat: 22, recovery: 30 },
}
export function ultimateMove(base: Move, kind: UltimateKind, balanceVersion: number): Move {
  return { ...base, ...mechanics[kind], ...(balanceVersion >= 3 && balance3[kind]) }
}
export type CueEvent =
  | 'activation'
  | 'charge'
  | 'attack'
  | 'hit'
  | 'block'
  | 'miss'
  | 'interrupted'
  | 'clash'
  | 'finisher'
  | 'knockout'
  | 'recovery'
export type VisualEffect =
  | 'speedLines'
  | 'afterimage'
  | 'starburst'
  | 'fracture'
  | 'electricAura'
  | 'sparks'
  | 'electricBurst'
  | 'powerFailure'
  | 'embers'
  | 'beam'
  | 'sunburst'
  | 'heatwave'
  | 'orbit'
  | 'vortex'
  | 'shockwave'
  | 'eclipse'
  | 'snow'
  | 'iceShards'
  | 'frostRing'
  | 'equalizer'
  | 'soundWave'
  | 'ring'
  | 'bassDrop'
  | 'rain'
  | 'wind'
  | 'slash'
  | 'lightning'
  | 'sigil'
  | 'stamp'
  | 'blackout'
  | 'fireTrail'
  | 'debris'
  | 'stars'
  | 'warp'
  | 'dust'
  | 'boulders'
  | 'streaks'
  | 'confetti'
  | 'meteor'
  | 'mist'
  | 'bubbles'
  | 'gears'
  | 'piston'
  | 'prism'
  | 'silhouette'
  | 'darken'
  | 'portraitCutIn'
  | 'cameraShake'
  | 'zoom'
  | 'shield'
  | 'smoke'
// Charge, delivery, contact and signature finish. Reuse these layers across rigs.
export const templates = {
  overdrive: ['speedLines', 'afterimage', 'starburst', 'fracture'],
  mechanicalOverload: ['electricAura', 'sparks', 'electricBurst', 'powerFailure'],
  solarFlare: ['embers', 'beam', 'sunburst', 'heatwave'],
  gravityWell: ['orbit', 'vortex', 'shockwave', 'eclipse'],
  avalanche: ['snow', 'iceShards', 'frostRing', 'fracture'],
  soundSystem: ['equalizer', 'soundWave', 'ring', 'bassDrop'],
  monsoon: ['rain', 'wind', 'slash', 'lightning'],
  judgment: ['sigil', 'stamp', 'starburst', 'blackout'],
  shockCircuit: ['electricAura', 'lightning', 'sparks', 'shockwave'],
  inferno: ['embers', 'fireTrail', 'sunburst', 'debris'],
  hyperdrive: ['stars', 'speedLines', 'slash', 'warp'],
  impactCrater: ['dust', 'boulders', 'fracture', 'debris'],
  neonBlitz: ['streaks', 'afterimage', 'starburst', 'confetti'],
  cosmicFall: ['stars', 'meteor', 'shockwave', 'eclipse'],
  toxicCloud: ['mist', 'bubbles', 'sparks', 'vortex'],
  steelPress: ['gears', 'piston', 'sparks', 'fracture'],
  prismBreak: ['orbit', 'prism', 'iceShards', 'warp'],
  phantomStrike: ['mist', 'slash', 'ring', 'silhouette'],
  tempest: ['wind', 'rain', 'lightning', 'electricBurst'],
  supernova: ['orbit', 'beam', 'sunburst', 'stars'],
} as const satisfies Record<string, readonly [VisualEffect, VisualEffect, VisualEffect, VisualEffect]>
export type Template = keyof typeof templates
const defaults: Record<UltimateKind, Template> = {
  rush: 'overdrive',
  wave: 'soundSystem',
  barrage: 'neonBlitz',
  beam: 'solarFlare',
  meteor: 'cosmicFall',
  summon: 'steelPress',
  orbital: 'supernova',
  vortex: 'gravityWell',
  execution: 'judgment',
  transformation: 'inferno',
  counter: 'phantomStrike',
  environment: 'impactCrater',
}
type Palette = { primary: string; secondary: string }
export type VisualPhase = Exclude<CueEvent, 'finisher'> | 'finale'
type Graphic = {
  asset: string
  size?: number
  move?: { x: number; y: number; arc?: number }
  rotate?: number
  scale?: number
}
export type VisualAction = {
  at?: number
  duration: number
  x?: number
  y?: number
} & (
  | { action: 'camera'; zoom: number }
  | (Graphic & { action: 'transform' })
  | (Graphic & { layer?: 'back' | 'front' } & (
        | { action: 'spawn' }
        | { action: 'attach'; target?: 'caster' | 'rival' }
        | { action: 'rain' | 'explode'; count?: number; spread?: number }
      ))
)
export type Choreography = Partial<Record<VisualPhase, VisualAction[]>>
export type UltimateScene = {
  template: Template
  palette?: Palette
  assets?: { prop?: string; background?: string; objects?: Record<string, string> }
  choreography?: Choreography
  timeline?: { on: CueEvent; effects: VisualEffect[] }[]
}
export type UltimatePlan = {
  kind?: UltimateKind
  template: Template
  palette: Palette
  animated: boolean
  prop?: string
  background?: string
  choreography?: Choreography
  cues: Record<CueEvent, readonly VisualEffect[]>
}
export function compileScene(
  kind: UltimateKind | undefined,
  scene: UltimateScene | undefined,
  accent: string,
  key: string,
): UltimatePlan {
  const template = scene?.template ?? defaults[kind ?? 'rush']
  const [charge, attack, hit, finish] = templates[template]
  const cues: UltimatePlan['cues'] = {
    activation: ['darken', 'portraitCutIn'],
    charge: [charge],
    attack: [attack],
    hit: [hit, 'cameraShake'],
    block: ['shield'],
    miss: ['dust'],
    interrupted: ['smoke'],
    clash: ['electricBurst'],
    finisher: ['zoom', finish],
    knockout: ['starburst', 'debris'],
    recovery: ['streaks'],
  }
  for (const cue of scene?.timeline ?? []) cues[cue.on] = [...cue.effects]
  // Resolve once, outside the render loop. The original manifest keeps its short object names.
  const choreography = scene?.choreography && structuredClone(scene.choreography)
  if (choreography)
    for (const actions of Object.values(choreography))
      for (const action of actions)
        if (action.action !== 'camera') action.asset = objectKey(key, action.asset)
  return {
    kind,
    template,
    cues,
    choreography,
    animated: !!scene || !!(kind && !['rush', 'wave', 'barrage'].includes(kind)),
    palette: scene?.palette ?? { primary: accent, secondary: '#fff4bb' },
    prop: scene?.assets?.prop ? key + '_prop' : undefined,
    background: scene?.assets?.background ? key + '_background' : undefined,
  }
}
export function objectKey(fighter: string, name: string) {
  return 'scene:' + fighter + ':' + name
}
