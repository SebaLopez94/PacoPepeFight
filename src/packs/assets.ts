import limits from '../../contracts/limits.json' with { type: 'json' }
import { gameIdPattern } from './pack-schema.ts'
import { palette } from '../core/content.ts'
import { hostPath } from '../core/host.ts'
import { compilePack, embeddedGame, packScope, parsePack, sharedArt } from './packs.ts'
import type { LoadedGame, GamePack } from './packs.ts'
import type { Profile } from '../core/content.ts'
import { tile, atlasColumns } from '../animation/sprites.ts'

export function project(
  pack: GamePack,
  shared: Record<string, string>,
  resolve: (p: string) => string,
): LoadedGame {
  const { fighters, sources } = compilePack(pack)
  const assets: Record<string, string> = {}
  for (const key of sharedArt(pack.stages)) assets[key] = shared[key]
  const backdrop = pack.stages[0].image
  for (const [key, path] of Object.entries(sources)) assets[key] = resolve(path)
  assets.cover ??= assets[backdrop]
  assets.coverWide ??= assets[backdrop + 'Wide']
  return {
    title: pack.title,
    balanceVersion: pack.balanceVersion,
    accent: pack.accent,
    online: pack.online,
    scope: packScope(pack),
    fighters,
    stages: pack.stages,
    sources: assets,
  }
}

// Stop on byte limits even if a reverse proxy omits the response length.
export async function readManifest(result: Response) {
  if (!result.ok || !result.body) throw Error('No se puede cargar el juego')
  const reader = result.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0,
    text = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > limits.manifestBytes) {
        void reader.cancel().catch(() => {})
        throw Error('Manifiesto demasiado grande')
      }
      text += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
  return parsePack(JSON.parse(text + decoder.decode()))
}

// An editor might accidentally reuse a published version. Compare the manifest
// before reserving a seat so two different rosters cannot start a simulation.
export async function onlineScope(pack: GamePack) {
  const bytes = new TextEncoder().encode(JSON.stringify(pack))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const fingerprint = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
  return packScope(pack) + ':' + fingerprint
}

type Bundle = { url: string; group: string; images: [string, number][] }
async function loadBundle({ url, images }: Bundle) {
  const response = await fetch(url, { signal: AbortSignal.timeout?.(45000) })
  if (!response.ok) throw Error('No se pudieron cargar los gráficos')
  const data = await response.blob()
  if (data.size !== images.reduce((total, [, size]) => total + size, 0))
    throw Error('Descarga de gráficos incompleta')
  let offset = 0
  return images.map(([name, size]) => {
    const image = data.slice(offset, offset + size, 'image/webp')
    offset += size
    return [name, image] as const
  })
}

type GameAssets = LoadedGame & { deferred?: Bundle[] }

async function loadSources(progressive: boolean) {
  const node = document.getElementById('assets')!
  const index: Record<string, string> | Bundle[] = JSON.parse(node.textContent!)
  const sources: Record<string, string> = {}
  let deferred: Bundle[] | undefined
  if (Array.isArray(index)) {
    if (progressive) deferred = index.filter((b) => b.group !== 'menu')
    const bundles = await Promise.all(
      index.filter((b) => !progressive || b.group === 'menu').map(loadBundle),
    )
    for (const images of bundles)
      for (const [name, image] of images) sources[name] = URL.createObjectURL(image)
  } else {
    for (const [name, source] of Object.entries(index)) sources[name] = imageURL(source)
  }
  // Keep the short URLs for reloading the same roster. The document owns
  // the blobs for its lifetime and can release the original base64 text now.
  if (!deferred) node.textContent = JSON.stringify(sources)
  return { sources, deferred }
}

export async function loadGame(progressive = false): Promise<GameAssets> {
  const { sources, deferred } = await loadSources(progressive)
  const manifest = document.getElementById('manifest')!
  if (manifest.dataset.mode === 'remote') {
    // Resolve only under the current origin. A VPS can map /packs/current to an
    // authorized, host-specific directory. The slug is never an access token.
    const slug = new URLSearchParams(location.search).get('pack') ?? 'current'
    if (!gameIdPattern.test(slug)) throw Error('Juego desconocido')
    const base = new URL(hostPath('/packs/' + slug + '/'), location.origin)
    const result = await fetch(new URL('game.json', base), {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    const pack = await readManifest(result)
    if (slug !== 'current' && pack.gameId !== slug) throw Error('El juego no corresponde al enlace')
    const game = project(pack, sources, (path) => new URL(path, base).href + '?v=' + pack.contentVersion)
    if (game.online && globalThis.crypto?.subtle) game.scope = await onlineScope(pack)
    else game.online = false
    return game
  }
  if (manifest.textContent?.trim()) {
    const pack = parsePack(JSON.parse(manifest.textContent))
    return project(pack, sources, (path) => sources[path])
  }
  return { ...embeddedGame(sources), deferred }
}

function decodeBase64(payload: string) {
  const codec = Uint8Array as typeof Uint8Array & { fromBase64?: (s: string) => Uint8Array }
  if (codec.fromBase64) return codec.fromBase64(payload)
  const binary = atob(payload)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function imageURL(source: string) {
  if (source.startsWith('/play/shared/')) return hostPath(source)
  if (!source.startsWith('data:')) return source
  const bytes = decodeBase64(source.slice(source.indexOf(',') + 1))
  const type = source.slice(5, source.indexOf(';'))
  return URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type }))
}

type Art = Record<string, HTMLImageElement>
export class AssetStore {
  readonly images: Art = {}
  private sheets = new Map<string, Promise<void>>()
  private sources: Record<string, string>
  private lazy = new Set<string>()
  private rows = new Map<string, number>()
  private deferred?: Bundle[]
  private pending = new Map<string, Promise<void>>()
  private active = new Set<string>()
  constructor(game: GameAssets) {
    this.deferred = game.deferred
    this.sources = game.sources
    for (const f of game.fighters) {
      if (f.sprites)
        for (const key of f.colors) {
          this.lazy.add(key)
          this.rows.set(key, f.rows)
        }
      else this.lazy.add('arcade_' + f.rig)
    }
  }
  // Share in-flight requests across selection, map preview and versus.
  // A failed download can be retried without repeating successful ones.
  private fetchGroup(bundle: Bundle) {
    const pending = this.pending.get(bundle.url)
    if (pending) return pending
    const task = this.decodeGroup(bundle).finally(() => this.pending.delete(bundle.url))
    this.pending.set(bundle.url, task)
    return task
  }
  private async decodeGroup(bundle: Bundle) {
    if (!this.sources[bundle.images[0][0]]) {
      for (const [key, blob] of await loadBundle(bundle)) this.sources[key] = URL.createObjectURL(blob)
    }
    for (const [key] of bundle.images) {
      if (this.images[key]) continue
      const img = new Image()
      img.src = this.sources[key]
      await img.decode()
      if (bundle.group === 'combat' || bundle.group === 'stages' || this.active.has(key))
        this.images[key] = img
    }
  }
  stages() {
    if (!this.deferred) return
    return Promise.all(this.deferred.filter((b) => b.group === 'stages').map((b) => this.fetchGroup(b)))
  }
  battle(pair: Profile[]) {
    if (!this.deferred) return
    const wanted = new Set(pair.flatMap((f, i) => [palette(pair, i), 'arcade_' + f.rig]))
    for (const key of this.active) if (!wanted.has(key)) delete this.images[key]
    this.active = wanted
    const bundles = this.deferred.filter(
      (b) => b.group === 'combat' || b.group === 'stages' || wanted.has(b.group),
    )
    if (bundles.every((b) => b.images.every(([key]) => this.images[key]))) return
    return Promise.all(bundles.map((bundle) => this.fetchGroup(bundle)))
  }
  async preload() {
    const decoded = new Map<string, Promise<HTMLImageElement>>()
    await Promise.all(
      Object.entries(this.sources).map(async ([name, url]) => {
        if (!url) throw Error('Recurso ausente: ' + name)
        if (this.lazy.has(name)) return
        if (!decoded.has(url)) {
          const img = new Image()
          img.src = url
          decoded.set(
            url,
            img.decode().then(() => img),
          )
        }
        this.images[name] = await decoded.get(url)!
      }),
    )
  }
  // Release the previous pair and ignore late completions after a selection change.
  select(pair: Profile[]) {
    if (this.deferred) return
    const wanted = new Set(
      pair.flatMap((f, i) => (!f ? [] : [f.sprites ? palette(pair, i) : 'arcade_' + f.rig])),
    )
    for (const key of this.sheets.keys())
      if (!wanted.has(key)) {
        this.sheets.delete(key)
        delete this.images[key]
      }
    const pending: Promise<void>[] = []
    for (const key of wanted) {
      if (!this.sources[key] || this.images[key]) continue
      const existing = this.sheets.get(key)
      if (existing) {
        pending.push(existing)
        continue
      }
      const img = new Image()
      img.src = this.sources[key]
      const ready = img
        .decode()
        .then(() => {
          if (this.sheets.get(key) !== ready) return
          const rows = this.rows.get(key)
          if (rows && (img.naturalWidth !== atlasColumns * tile || img.naturalHeight !== rows * tile))
            throw Error('Atlas incorrecto')
          this.images[key] = img
        })
        .catch(() => {
          if (this.sheets.get(key) !== ready) return
          this.sheets.delete(key)
          if (this.rows.has(key))
            document.getElementById('notice')!.textContent =
              'No se pudo cargar el luchador. Revisa sus gráficos.'
        })
      this.sheets.set(key, ready)
      pending.push(ready)
    }
    if (pending.length) return Promise.all(pending)
  }
}
