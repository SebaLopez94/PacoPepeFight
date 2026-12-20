import schema from '../contracts/game.schema.json' with { type: 'json' }
import type { Ability, Attack, Profile } from './content.ts'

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
  line?: string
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
type PackFighter = {
  id: string
  name: string
  short?: string
  title: string
  intro: string
  win: string
  lose?: string
  taunts: string[]
  rivals?: Profile['rivals']
  attacks: Partial<Record<Attack, string>>
  ability: Ability
  passive?: string
  combo?: string
  payoff?: string
  block?: string
  effects?: EffectCue[]
  ultimate?: 'rush' | 'wave' | 'barrage'
  art: { portrait: string; atlas: string; alternate?: string; projectile?: string; accent: string }
  layout: string
}
export type GamePack = {
  schemaVersion: number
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
  layouts: Record<string, SpriteSpec['clips']>
  fighters: PackFighter[]
  stages: GameStage[]
}

// These are the only JSON Schema keywords used by our closed, engine-owned schema.
// The same check runs in the browser, offline builder and publishing CLI.
type Rule = {
  $ref?: string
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
  items?: Rule
  properties?: Record<string, Rule>
  required?: string[]
  additionalProperties?: boolean | Rule
}
function invalid(path: string): never {
  throw new Error('Contenido no válido en ' + path)
}
function check(rule: Rule, value: unknown, path: string): void {
  if (rule.$ref) return check(schema.$defs[rule.$ref.slice(8) as keyof typeof schema.$defs], value, path)
  if ('const' in rule && rule.const !== value) invalid(path)
  if (rule.enum && !rule.enum.includes(value)) invalid(path)
  switch (rule.type) {
    case 'string':
      if (
        typeof value !== 'string' ||
        !value.trim() ||
        value.length < (rule.minLength ?? 0) ||
        value.length > (rule.maxLength ?? 128) ||
        (rule.pattern && !matches(rule.pattern, value))
      )
        invalid(path)
      break
    case 'integer':
      if (
        typeof value !== 'number' ||
        !Number.isSafeInteger(value) ||
        value < rule.minimum! ||
        value > rule.maximum!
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
      for (const key of rule.required ?? []) if (!Object.hasOwn(value, key)) invalid(path + '.' + key)
      for (const [k, v] of Object.entries(value)) {
        const field = path + '.' + k
        if (
          !/^[a-zA-Z][a-zA-Z0-9-]{0,35}$/.test(k) ||
          Object.hasOwn(Object.prototype, k) ||
          k === 'prototype'
        )
          invalid(field)
        const child =
          rule.properties && Object.hasOwn(rule.properties, k)
            ? rule.properties[k]
            : rule.additionalProperties
        if (!child || typeof child !== 'object') invalid(field)
        check(child, v, field)
      }
  }
}

export function parsePack(data: unknown): GamePack {
  check(schema, data, 'game')
  const game = data as GamePack
  if (game.gameId === 'paco' || game.gameId === 'current') invalid('gameId reservado')
  const ids = new Set(game.fighters.map((f) => f.id))
  if (ids.size !== game.fighters.length) invalid('fighters.id duplicado')
  if (new Set(game.stages.map((s) => s.image)).size !== game.stages.length)
    invalid('stages.image duplicado')
  for (const s of game.stages)
    if (!s.background && (s.wide || s.late || s.wideLate)) invalid(s.image + '.background')
  if (game.coverWide && !game.cover) invalid('cover')
  for (const f of game.fighters) {
    if (Object.hasOwn(Object.prototype, f.id) || f.id === 'prototype') invalid(f.id + '.id')
    if (!Object.hasOwn(game.layouts, f.layout)) invalid(f.id + '.layout')
    for (const id of Object.keys(f.rivals ?? {})) if (!ids.has(id)) invalid(f.id + '.rivals.' + id)
  }
  for (const [name, layout] of Object.entries(game.layouts))
    for (const [key, clip] of Object.entries(layout))
      if ((clip.contactFrame ?? 0) >= clip.frames.length) invalid(name + '.' + key + '.contactFrame')
  return game
}
