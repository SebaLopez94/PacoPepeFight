import type { Fighter, Match } from '../combat/combat.ts'
import type { Art } from '../render/canvas-painter.ts'
import type { VisualAction, VisualPhase } from './catalog.ts'

type Pen = CanvasRenderingContext2D
type Graphic = Exclude<VisualAction, { action: 'camera' }>
export type Space = {
  x: number
  y: number
  face: number
  casterX: number
  casterY: number
  rivalX: number
  rivalY: number
}

export function stageSpace(m: Match, p: Fighter, x: number, y: number, face = p.face): Space {
  const rival = m.players[1 - p.id]
  return { x, y, face, casterX: p.x, casterY: p.y - 85, rivalX: rival.x, rivalY: rival.y - 85 }
}

// Actions sample a bounded interval in simulation ticks. Nothing is spawned into
// the match, so seeking backwards, rollback and hitstop need no cleanup.
function progress(step: VisualAction, t: number) {
  const age = t - (step.at ?? 0)
  return age < 0 || age >= step.duration ? -1 : Math.min(1, age / Math.max(1, step.duration - 1))
}

function draw(
  c: Pen,
  img: HTMLImageElement,
  step: Graphic,
  u: number,
  x: number,
  y: number,
  size: number,
  reduced: boolean,
) {
  const travel = step.move
  const k = reduced ? 0 : u
  const ratio =
    Math.min(360, size * (1 + ((step.scale ?? 100) / 100 - 1) * k)) /
    Math.max(img.naturalWidth, img.naturalHeight)
  const w = img.naturalWidth * ratio,
    h = img.naturalHeight * ratio
  c.save()
  c.translate(
    x + (step.x ?? 0) + (travel?.x ?? 0) * k,
    y + (step.y ?? 0) + (travel?.y ?? 0) * k - 4 * (travel?.arc ?? 0) * k * (1 - k),
  )
  if (step.rotate && !reduced) c.rotate((step.rotate * Math.PI * k) / 180)
  c.drawImage(img, -w / 2, -h / 2, w, h)
  c.restore()
}

export function drawObjects(
  c: Pen,
  art: Art,
  actions: VisualAction[] | undefined,
  t: number,
  space: Space,
  layer: 'back' | 'front',
  reduced: boolean,
) {
  if (!actions) return
  for (const step of actions) {
    if (step.action === 'camera' || step.action === 'transform' || (step.layer ?? 'front') !== layer)
      continue
    const u = progress(step, t)
    if (u < 0) continue
    const img = art[step.asset]
    if (!img) continue
    const attached = step.action === 'attach',
      rival = attached && step.target === 'rival'
    c.save()
    c.imageSmoothingEnabled = false
    c.translate(
      attached ? (rival ? space.rivalX : space.casterX) : space.x,
      attached ? (rival ? space.rivalY : space.casterY) : space.y,
    )
    c.scale(space.face, 1)
    if (step.action === 'rain' || step.action === 'explode') {
      const count = Math.min(step.count ?? 8, reduced ? 3 : 16)
      const rain = step.action === 'rain',
        spread = step.spread ?? (rain ? 440 : 100)
      const phase = reduced ? 0.48 : u
      c.globalAlpha *= Math.min(1, (1 - u) * 5) * (reduced ? 0.5 : 1)
      for (let i = 0; i < count; i++) {
        const angle = i * 2.39996
        const reach = spread * (1 - (1 - phase) ** 3) * (0.6 + ((i * 29) % 41) / 100)
        const x = rain ? ((i + 0.5) / count - 0.5) * spread : Math.cos(angle) * reach
        const y = rain
          ? (((phase + i * 0.618) % 1) - 0.5) * 416
          : Math.sin(angle) * reach + 45 * phase * phase
        draw(
          c,
          img,
          step,
          u,
          x,
          y,
          Math.min(step.size ?? 28, 96) * (0.78 + ((i * 19) % 23) / 100),
          reduced,
        )
      }
    } else draw(c, img, step, u, 0, 0, step.size ?? 72, reduced)
    c.restore()
  }
}

export function transformActor(
  c: Pen,
  art: Art,
  actions: VisualAction[] | undefined,
  t: number,
  x: number,
  y: number,
  face: number,
  size: number,
  reduced: boolean,
) {
  if (!actions) return false
  for (const step of actions) {
    if (step.action !== 'transform') continue
    const u = progress(step, t)
    const img = art[step.asset]
    if (u < 0 || !img) return false
    c.save()
    c.imageSmoothingEnabled = false
    c.translate(x, y)
    c.scale(face, 1)
    draw(c, img, step, u, 0, 0, step.size ?? size, reduced)
    c.restore()
    return true
  }
  return false
}

export function cameraZoom(c: Pen, actions: VisualAction[] | undefined, t: number, reduced: boolean) {
  if (reduced || !actions) return false
  for (const step of actions) {
    if (step.action !== 'camera') continue
    const u = progress(step, t)
    if (u >= 0) {
      const zoom = 1 + (step.zoom / 100 - 1) * Math.sin(Math.PI * u) ** 2
      const x = 320 + Math.max(-240, Math.min(240, step.x ?? 0))
      const y = 180 + Math.max(-120, Math.min(120, step.y ?? 0))
      c.translate(x * (1 - zoom), y * (1 - zoom))
      c.scale(zoom, zoom)
    }
    return true
  }
  return false
}

export function stageMoment(p: Fighter, fraction: number) {
  const a = p.action
  if (a?.key !== 'super' || !p.profile.ultimate.choreography || a.age === 0) return
  const move = p.moves.super,
    frame = a.age + fraction - move.start
  const phase: VisualPhase =
    frame < 0 ? 'charge' : frame < move.active ? 'attack' : a.lastHit < 0 ? 'miss' : 'recovery'
  const actions = p.profile.ultimate.choreography[phase]
  if (!actions) return
  const t = frame < 0 ? a.age - 1 + fraction : frame < move.active ? frame : frame - move.active
  return { actions, t }
}
