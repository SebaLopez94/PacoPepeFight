import schema from '../../contracts/game.schema.json' with { type: 'json' }
import type { UltimateKind, UltimateScene } from '../ultimates/catalog.ts'
import type { Ability } from '../core/content.ts'

export const gameIdPattern = new RegExp(schema.properties.gameId.pattern)
const patterns = new Map<string, RegExp>()
function matches(pattern: string, value: string) {
  let re = patterns.get(pattern)
  if (!re) {
    re = new RegExp(pattern)
    patterns.set(pattern, re)
  }
  return re.test(value)
}

type StageKey = 'bar' | 'islantilla' | 'malpica' | 'colombinas'
export type GameStage = {
  image: StageKey
  name: string
  place: string
  time: string
  line: string
  background?: string
  wide?: string
  late?: string
  wideLate?: string
  music?: StageKey
  ambient?: boolean
  event?: { sprite: string; height: number; period: number; width: number }
}
export type Clip = { frames: number[]; fps?: number; contactFrame?: number; x?: number; y?: number }
type EffectCue = { action: 'ring' | 'rain' | 'spark'; at: number; duration: number; color?: string }
export type SpriteSpec = {
  effects?: EffectCue[]
  block?: string
  clips: Record<string, Clip>
  accent: string
  projectile?: string
}
export type Exchange = { opening: string; reply: string }
export type AttackName =
  | 'jab'
  | 'punch'
  | 'kick'
  | 'heavy'
  | 'grab'
  | 'special'
  | 'dashAttack'
  | 'uppercut'
  | 'ultimate'
  | 'taunt'
export type PackFighter = {
  id: string
  identity: { name: string; shortName?: string; title: string }
  appearance: {
    portrait: string
    atlas: string
    alternate?: string
    projectile?: string
    layout: string
    accent: string
    effects?: EffectCue[]
  }
  presentation?: { ultimate: UltimateScene }
  combat: {
    ability: Ability
    ultimate?: UltimateKind
    passive?: string
    combo?: string
    payoff?: string
    block?: string
  }
  dialogue: {
    intro: string
    victory: string
    defeat?: string
    taunts: string[]
    rivals?: Record<string, Exchange>
  }
  attackNames: Partial<Record<AttackName, string>> & { special: string; ultimate: string }
}
type ArcadeLayout = { arcadeRows: 8 | 10 }
type Layout = SpriteSpec['clips'] | ArcadeLayout
export function isArcade(layout: Layout): layout is ArcadeLayout {
  return typeof layout.arcadeRows === 'number'
}
export type GamePack = {
  schemaVersion: 2
  engineVersion: string
  balanceVersion: number
  gameId: string
  contentVersion: number
  title: string
  accent: string
  online: boolean
  cover?: string
  coverWide?: string
  logo?: string
  layouts: Record<string, Layout>
  fighters: PackFighter[]
  stages: GameStage[]
}

// These are the only JSON Schema keywords used by our closed, engine-owned schema.
// The same check runs in the browser, offline builder and publishing CLI.
type Rule = {
  $ref?: string
  propertyNames?: Rule
  oneOf?: Rule[]
  type?: string
  const?: unknown
  enum?: unknown[]
  pattern?: string
  minLength?: number
  maxLength?: number
  minimum?: number
  maximum?: number
  minItems?: number
  maxItems?: number
  minProperties?: number
  maxProperties?: number
  items?: Rule
  properties?: Record<string, Rule>
  required?: string[]
  additionalProperties?: boolean | Rule
}
class InvalidContent extends Error {}
function invalid(path: string): never {
  throw new InvalidContent('Contenido no válido en ' + path)
}
function check(rule: Rule, value: unknown, path: string): void {
  if (rule.$ref) return check(schema.$defs[rule.$ref.slice(8) as keyof typeof schema.$defs], value, path)
  if (rule.oneOf) {
    let matches = 0
    for (const variant of rule.oneOf) {
      try {
        check(variant, value, path)
        matches++
      } catch (error) {
        if (!(error instanceof InvalidContent)) throw error
      }
    }
    if (matches !== 1) invalid(path)
  }
  if ('const' in rule && rule.const !== value) invalid(path)
  if (rule.enum && !rule.enum.includes(value)) invalid(path)
  switch (rule.type) {
    case 'string': {
      if (typeof value !== 'string' || !value.trim()) invalid(path)
      const length = Array.from(value).length
      if (
        length < (rule.minLength ?? 0) ||
        length > (rule.maxLength ?? 128) ||
        (rule.pattern && !matches(rule.pattern, value))
      )
        invalid(path)
      break
    }
    case 'integer':
      if (
        typeof value !== 'number' ||
        !Number.isSafeInteger(value) ||
        (rule.minimum !== undefined && value < rule.minimum) ||
        (rule.maximum !== undefined && value > rule.maximum)
      )
        invalid(path)
      break
    case 'boolean':
      if (typeof value !== 'boolean') invalid(path)
      break
    case 'array':
      if (!Array.isArray(value) || value.length < rule.minItems! || value.length > rule.maxItems!)
        invalid(path)
      value.forEach((v, i) => check(rule.items!, v, path + '[' + i + ']'))
      break
    case 'object':
      if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(path)
      if (rule.minProperties !== undefined || rule.maxProperties !== undefined) {
        const count = Object.keys(value).length
        if (count < (rule.minProperties ?? 0) || count > (rule.maxProperties ?? Infinity)) invalid(path)
      }
      for (const key of rule.required ?? []) if (!Object.hasOwn(value, key)) invalid(path + '.' + key)
      for (const [k, v] of Object.entries(value)) {
        const field = path + '.' + k
        if (
          !/^[a-zA-Z][a-zA-Z0-9-]{0,35}$/.test(k) ||
          Object.hasOwn(Object.prototype, k) ||
          k === 'prototype'
        )
          invalid(field)
        if (rule.propertyNames) check(rule.propertyNames, k, field)
        const child =
          rule.properties && Object.hasOwn(rule.properties, k)
            ? rule.properties[k]
            : rule.additionalProperties
        if (!child || typeof child !== 'object') invalid(field)
        check(child, v, field)
      }
  }
}

// A shorter attack or a non-lethal finish can end these tracks earlier.
const phaseLimits = new Map([
  ['activation', 40],
  ['hit', 16],
  ['block', 16],
  ['interrupted', 16],
  ['clash', 77],
  ['finale', 78],
  ['knockout', 45],
])
function checkChoreography(scene: UltimateScene, id: string) {
  const objects = scene.assets?.objects ?? {}
  const used = new Set<string>()
  const root = id + '.presentation.ultimate'
  for (const [phase, actions] of Object.entries(scene.choreography ?? {})) {
    let draws = 0
    const exclusive = new Set<string>()
    for (const [i, step] of actions.entries()) {
      const path = root + '.choreography.' + phase + '[' + i + ']'
      const kind = step.action
      if ((step.at ?? 0) >= (phaseLimits.get(phase) ?? 180)) invalid(path + '.at')
      if (kind === 'camera' || kind === 'transform') {
        if (exclusive.has(kind) || 'layer' in step) invalid(path)
        exclusive.add(kind)
      }
      if ('target' in step && kind !== 'attach') invalid(path + '.target')
      if (('count' in step || 'spread' in step) && kind !== 'rain' && kind !== 'explode') invalid(path)
      if (kind === 'camera') {
        if (
          phase !== 'finale' ||
          step.zoom === undefined ||
          step.duration < 3 ||
          ['asset', 'move', 'size', 'rotate', 'scale'].some((k) => Object.hasOwn(step, k))
        )
          invalid(path)
        continue
      }
      if ('zoom' in step || (kind === 'transform' && !['charge', 'attack', 'finale'].includes(phase)))
        invalid(path)
      if (!step.asset || !Object.hasOwn(objects, step.asset)) invalid(path + '.asset')
      used.add(step.asset)
      draws += kind === 'rain' || kind === 'explode' ? (step.count ?? 8) : 1
      if (draws > 32) invalid(path + ' (32 sprites)')
    }
  }
  for (const name of Object.keys(objects)) if (!used.has(name)) invalid(root + '.assets.objects.' + name)
}

// Only the repository's built-in game can use engine-owned arcade animation sheets.
export function parsePack(data: unknown, source: 'portable' | 'builtin' = 'portable'): GamePack {
  const builtin = source === 'builtin'
  check(schema, data, 'game')
  const game = data as GamePack
  if ((game.gameId === 'paco') !== builtin || game.gameId === 'current') invalid('gameId reservado')
  const ids = new Set(game.fighters.map((f) => f.id))
  if (ids.size !== game.fighters.length) invalid('fighters.id duplicado')
  if (new Set(game.stages.map((s) => s.image)).size !== game.stages.length)
    invalid('stages.image duplicado')
  for (const s of game.stages)
    if (!s.background && (s.wide || s.late || s.wideLate)) invalid(s.image + '.background')
  if (game.coverWide && !game.cover) invalid('cover')
  for (const f of game.fighters) {
    if (Object.hasOwn(Object.prototype, f.id) || f.id === 'prototype') invalid(f.id + '.id')
    if (!Object.hasOwn(game.layouts, f.appearance.layout)) invalid(f.id + '.appearance.layout')
    if (
      game.balanceVersion === 1 &&
      f.combat.ultimate &&
      !['rush', 'wave', 'barrage'].includes(f.combat.ultimate)
    )
      invalid(f.id + '.combat.ultimate (balanceVersion 2)')
    const scene = f.presentation?.ultimate
    if (scene?.choreography || scene?.assets?.objects) {
      if (builtin) invalid(f.id + '.presentation.ultimate.choreography')
      checkChoreography(scene, f.id)
    }
    const events = new Set<string>()
    for (const cue of scene?.timeline ?? []) {
      if (events.has(cue.on) || new Set(cue.effects).size !== cue.effects.length)
        invalid(f.id + '.presentation.ultimate.timeline')
      for (const fx of cue.effects) {
        if (
          (['darken', 'portraitCutIn'].includes(fx) && cue.on !== 'activation') ||
          (fx === 'zoom' && cue.on !== 'finisher') ||
          (fx === 'cameraShake' && cue.on !== 'hit' && cue.on !== 'block')
        )
          invalid(f.id + '.presentation.ultimate.timeline.' + cue.on)
      }
      events.add(cue.on)
    }
    if (builtin) {
      if (scene?.assets) invalid(f.id + '.presentation.ultimate.assets')
      const art = f.appearance
      // The native renderer uses flat WebP keys and its own effect sheets.
      if (![art.portrait, art.atlas, art.alternate].every((file) => file && /^[\w-]+\.webp$/.test(file)))
        invalid(f.id + '.appearance')
      if (art.projectile || art.effects || f.combat.block) invalid(f.id + '.arcade')
    }
    for (const id of Object.keys(f.dialogue.rivals ?? {}))
      if (!ids.has(id)) invalid(f.id + '.dialogue.rivals.' + id)
  }
  for (const [name, layout] of Object.entries(game.layouts)) {
    if (isArcade(layout) !== builtin) invalid('layouts.' + name)
    if (isArcade(layout)) continue
    for (const [key, clip] of Object.entries(layout))
      if ((clip.contactFrame ?? 0) >= clip.frames.length) invalid(name + '.' + key + '.contactFrame')
  }
  return game
}
