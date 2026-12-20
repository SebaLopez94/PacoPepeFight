import { compilePack, embeddedGame, packScope, parsePack } from './packs.ts'
import type { LoadedGame, GamePack } from './packs.ts'
import type { Profile } from './content.ts'
import { tile } from './sprites.ts'

export function project(
  pack: GamePack,
  shared: Record<string, string>,
  resolve: (p: string) => string,
): LoadedGame {
  const { fighters, sources } = compilePack(pack)
  const assets: Record<string, string> = {}
  for (const s of pack.stages) {
    for (const suffix of ['', 'Wide', 'Late', 'WideLate']) {
      const key = s.image + suffix
      assets[key] = shared[key]
    }
  }
  assets.street = shared.street
  const backdrop = pack.stages[0].image
  for (const [key, path] of Object.entries(sources)) assets[key] = resolve(path)
  assets.cover ??= assets[backdrop]
  assets.coverWide ??= assets[backdrop + 'Wide']
  return {
    title: pack.title,
    accent: pack.accent,
    online: pack.online,
    scope: packScope(pack),
    fighters,
    stages: pack.stages,
    sources: assets,
  }
}

export async function loadGame(): Promise<LoadedGame> {
  const node = document.getElementById('assets')!
  const sources: Record<string, string> = JSON.parse(node.textContent!)
  const manifest = document.getElementById('manifest')!
  if (manifest.dataset.mode === 'remote') {
    // Resolve only under the current origin. A VPS can map /packs/current to an
    // authorized, host-specific directory. The slug is never an access token.
    const slug = new URLSearchParams(location.search).get('pack') ?? 'current'
    if (!/^[a-z][a-z0-9-]{0,35}$/.test(slug)) throw Error('Juego desconocido')
    const base = new URL('/packs/' + slug + '/', location.origin)
    const result = await fetch(new URL('game.json', base), { cache: 'no-store', redirect: 'error' })
    if (!result.ok) throw Error('No se puede cargar el juego')
    const text = await result.text()
    if (text.length > 512000) throw Error('Manifiesto demasiado grande')
    const pack = parsePack(JSON.parse(text))
    if (slug !== 'current' && pack.gameId !== slug) throw Error('El juego no corresponde al enlace')
    return project(pack, sources, (path) => new URL(path, base).href + '?v=' + pack.contentVersion)
  }
  if (manifest.textContent?.trim()) {
    const pack = parsePack(JSON.parse(manifest.textContent))
    return project(pack, sources, (path) => sources[path])
  }
  return embeddedGame(sources)
}

function imageURL(source: string) {
  if (!source.startsWith('data:')) return source
  const codec = Uint8Array as typeof Uint8Array & { fromBase64?: (s: string) => Uint8Array }
  if (!codec.fromBase64) return source
  const bytes = codec.fromBase64(source.slice(source.indexOf(',') + 1))
  const type = source.slice(5, source.indexOf(';'))
  return URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type }))
}

type Art = Record<string, HTMLImageElement>
export class AssetStore {
  readonly images: Art = {}
  private sheets = new Map<string, HTMLImageElement>()
  private sources: Record<string, string>
  private lazy = new Set<string>()
  private rows = new Map<string, number>()
  constructor(game: LoadedGame) {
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
  async preload() {
    const decoded = new Map<string, Promise<HTMLImageElement>>()
    await Promise.all(
      Object.entries(this.sources).map(async ([name, source]) => {
        if (!source) throw Error('Recurso ausente: ' + name)
        const url = (this.sources[name] = imageURL(source))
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
    const wanted = new Set(pair.flatMap((f) => (!f ? [] : f.sprites ? f.colors : ['arcade_' + f.rig])))
    for (const key of this.sheets.keys())
      if (!wanted.has(key)) {
        this.sheets.delete(key)
        delete this.images[key]
      }
    for (const key of wanted) {
      if (!this.sources[key] || this.sheets.has(key)) continue
      const img = new Image()
      this.sheets.set(key, img)
      img.src = this.sources[key]
      img
        .decode()
        .then(() => {
          if (this.sheets.get(key) !== img) return
          const rows = this.rows.get(key)
          if (rows && (img.naturalWidth !== 3 * tile || img.naturalHeight !== rows * tile))
            throw Error('Atlas incorrecto')
          this.images[key] = img
        })
        .catch(() => {
          if (this.sheets.get(key) !== img) return
          this.sheets.delete(key)
          if (this.rows.has(key))
            document.getElementById('notice')!.textContent =
              'No se pudo cargar el luchador. Revisa sus gráficos.'
        })
    }
  }
}
