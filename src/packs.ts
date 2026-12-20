import kits from '../contracts/kits.json' with { type: 'json' }
import { styles } from './styles.ts'
import schema from '../contracts/game.schema.json' with { type: 'json' }
import { arenas, classicGame, classicRoster, createProfile, moves } from './content.ts'
import type { Ability, Attack, Profile } from './content.ts'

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
        (rule.pattern && !new RegExp(rule.pattern).test(value))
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
  if (game.gameId === 'paco') invalid('gameId reservado')
  const ids = new Set(game.fighters.map((f) => f.id))
  if (ids.size !== game.fighters.length) invalid('fighters.id duplicado')
  if (new Set(game.stages.map((s) => s.image)).size !== game.stages.length)
    invalid('stages.image duplicado')
  for (const s of game.stages)
    if (!s.background && (s.wide || s.late || s.wideLate)) invalid(s.image + '.background')
  if (game.coverWide && !game.cover) invalid('cover')
  for (const f of game.fighters) {
    if (!Object.hasOwn(game.layouts, f.layout)) invalid(f.id + '.layout')
    for (const id of Object.keys(f.rivals ?? {})) if (!ids.has(id)) invalid(f.id + '.rivals.' + id)
  }
  for (const [name, layout] of Object.entries(game.layouts))
    for (const [key, clip] of Object.entries(layout))
      if ((clip.contactFrame ?? 0) >= clip.frames.length) invalid(name + '.' + key + '.contactFrame')
  return game
}

const generic: Record<Attack, string> = {
  jab: 'Directo',
  punch: 'Puño fuerte',
  kick: 'Patada',
  heavy: 'Patada fuerte',
  grab: 'Agarre',
  slipper: 'Especial',
  ram: 'Embestida',
  upper: 'Gancho',
  super: 'Definitiva',
  taunt: 'Provocar',
}

// Combinations change only by selecting reviewed engine presets. A pack cannot set damage.
const ultimates = {
  rush: { ...moves.super },
  wave: {
    ...moves.super,
    start: 13,
    active: 55,
    beat: 11,
    advance: 0,
    reach: 181,
    power: 42,
    finisher: 150,
    recovery: 32,
  },
  barrage: {
    ...moves.super,
    start: 9,
    active: 36,
    beat: 6,
    advance: 3,
    reach: 91,
    power: 38,
    finisher: 141,
  },
}
export function compilePack(game: GamePack) {
  const sources: Record<string, string> = Object.create(null)
  const fighters = game.fighters.map((f) => {
    const key = 'fighter_' + f.id
    const portrait = key + '_portrait'
    const clips = game.layouts[f.layout]
    const rows = 1 + Math.floor(Math.max(...Object.values(clips).flatMap((c) => c.frames)) / 3)
    const projectile = f.art.projectile ? key + '_shot' : undefined
    sources[portrait] = f.art.portrait
    sources[key] = f.art.atlas
    if (f.art.alternate) sources[key + '_alt'] = f.art.alternate
    if (projectile) sources[projectile] = f.art.projectile!
    const profile = createProfile({
      id: f.id,
      short: f.short ?? f.name.slice(0, 10),
      name: f.name,
      title: f.title,
      intro: f.intro,
      win: f.win,
      lose: f.lose,
      taunts: f.taunts,
      rivals: f.rivals,
      ability: f.ability,
      attacks: { ...generic, ...f.attacks },
      portrait,
      colors: [key, f.art.alternate ? key + '_alt' : key],
      rows,
      sprites: { clips, accent: f.art.accent, projectile, block: f.block, effects: f.effects },
    })
    const neutral = kits[f.ability].portable
    const base = styles[profile.rig]
    profile.passive = f.passive ?? neutral.passive
    profile.description = neutral.description
    profile.style = {
      ...base,
      color: f.art.accent,
      name: f.combo ?? 'Combo de ' + f.name,
      detail: neutral.detail,
      label: neutral.label.toUpperCase(),
      payoff: f.payoff ?? '¡Remate!',
      hint: f.ability === 'rage' ? 'El proyectil derriba.' : base.hint,
    }
    if (f.ultimate) profile.moves.super = { ...ultimates[f.ultimate], name: profile.moves.super.name }
    return profile
  })
  for (const stage of game.stages) {
    if (stage.event) sources[stage.image + '_event'] = stage.event.sprite
    if (!stage.background) continue
    const { image, background, wide, late, wideLate } = stage
    sources[image] = background
    sources[image + 'Wide'] = wide ?? background
    sources[image + 'Late'] = late ?? background
    sources[image + 'WideLate'] = wideLate ?? wide ?? late ?? background
  }
  if (game.logo) sources.logo = game.logo
  if (game.cover) {
    sources.cover = game.cover
    sources.coverWide = game.coverWide ?? game.cover
  }
  return { fighters, sources }
}

export type LoadedGame = {
  title: string
  accent: string
  scope: string
  online: boolean
  fighters: Profile[]
  stages: GameStage[]
  sources: Record<string, string>
}
export function embeddedGame(sources: Record<string, string>): LoadedGame {
  const { title, accent, online } = classicGame
  return {
    title,
    accent,
    scope: packScope(classicGame),
    online,
    fighters: classicRoster,
    stages: arenas,
    sources,
  }
}
export function packScope(
  game: Pick<GamePack, 'gameId' | 'engineVersion' | 'balanceVersion' | 'contentVersion'>,
) {
  return [game.gameId, game.engineVersion, game.balanceVersion, game.contentVersion].join(':')
}
