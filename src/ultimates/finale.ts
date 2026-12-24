import type { Template } from './catalog.ts'
import type { Match } from '../combat/combat.ts'
import type { Art } from '../render/canvas-painter.ts'
import { paint } from '../animation/atlas.ts'
import { clamp, palette } from '../core/content.ts'
import { finishCue } from './director.ts'
import { paintCue } from './effects.ts'
import { cameraZoom, drawObjects, transformActor } from './choreography.ts'

type Pen = CanvasRenderingContext2D
const ease = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3
const ink = '#100c22'

// Each family has a different silhouette even with the same fighter palette.
const sets: Record<Template, 'tunnel' | 'sky' | 'industrial' | 'equalizer' | 'rays'> = {
  gravityWell: 'tunnel',
  hyperdrive: 'tunnel',
  prismBreak: 'tunnel',
  phantomStrike: 'tunnel',
  cosmicFall: 'sky',
  supernova: 'sky',
  avalanche: 'sky',
  tempest: 'sky',
  mechanicalOverload: 'industrial',
  steelPress: 'industrial',
  shockCircuit: 'industrial',
  impactCrater: 'industrial',
  soundSystem: 'equalizer',
  neonBlitz: 'equalizer',
  toxicCloud: 'equalizer',
  inferno: 'equalizer',
  solarFlare: 'rays',
  overdrive: 'rays',
  judgment: 'rays',
  monsoon: 'rays',
}
function backdrop(
  c: Pen,
  template: Template,
  width: number,
  t: number,
  primary: string,
  secondary: string,
) {
  c.save()
  c.translate(397, 181)
  const scene = sets[template]
  c.strokeStyle = primary + '88'
  for (let i = 0; i < 32; i++) {
    c.fillStyle = i % 4 ? primary + '61' : secondary + 'a0'
    const x = (i * width) / 31 - width / 2 - 77
    if (scene === 'rays') {
      c.rotate(Math.PI / 16)
      const start = 75 + ((i * 73 + t * 6) % 117)
      c.beginPath()
      c.moveTo(start, 0)
      c.lineTo(width, 3)
      c.lineTo(width, i % 3 ? 16 : 56)
      c.fill()
    } else if (scene === 'industrial') {
      c.save()
      c.translate(x, 0)
      c.transform(1, 0, -0.38, 1, 0, 0)
      c.fillRect(0, -160, 12, 22)
      c.fillRect(0, 89, 12, 22)
      if (i % 4 === 0) c.fillRect(0, -126, 3, 200)
      c.restore()
    } else if (scene === 'equalizer') {
      const h = 14 + Math.abs(Math.sin(t * 0.21 + i * 35)) * 98
      c.fillRect(x, -h, width / 36, h * 2)
    } else if (scene === 'sky') {
      const y = ((i * 173 + t * 2) % 340) - 170
      c.fillRect(x - 5, y, 11, 2)
      c.fillRect(x, y - 5, 2, 12)
      c.fillRect(x + 8, y + 28, 3, 3)
    } else if (i < 10) {
      c.rotate(0.2)
      const r = 24 + ((i * 44 + t * 4) % 440)
      c.lineWidth = 1 + (i % 4)
      c.strokeRect(-r, -r, r * 2, r * 2)
    }
  }
  c.restore()
}

// The first 15 ticks stage the wind-up. The strike lands on the engine's
// climax event even when a KO cuts the original attack short.
export function portableFinale(
  c: Pen,
  art: Art,
  m: Match,
  t: number,
  reveal: number,
  shake: boolean,
  flash: boolean,
  reduced: boolean,
) {
  const { owner, ko } = m.finale!
  const p = m.players[owner],
    target = m.players[1 - owner]
  const plan = p.profile.ultimate,
    { primary, secondary } = plan.palette
  const width = c.canvas.width / 2,
    left = 320 - width / 2
  const build = ease(t / 15),
    flight = ease((t - 15) / 27),
    hit = 1 - ease((t - 15) / 10)
  const impact = t >= 15 ? hit : 0
  const scene = plan.choreography
  c.save()
  c.beginPath()
  c.rect(left, 180 * (1 - reveal), width, 360 * reveal)
  c.clip()
  c.fillStyle = ink
  c.fillRect(left, 0, width, 360)
  c.save()
  if (p.face < 0) {
    c.translate(640, 0)
    c.scale(-1, 1)
  }
  c.imageSmoothingEnabled = false
  const bg = plan.background && art[plan.background]
  if (bg) {
    const ratio = Math.max(width / bg.naturalWidth, 360 / bg.naturalHeight)
    c.globalAlpha = 0.48
    c.drawImage(
      bg,
      320 - (bg.naturalWidth * ratio) / 2,
      180 - (bg.naturalHeight * ratio) / 2,
      bg.naturalWidth * ratio,
      bg.naturalHeight * ratio,
    )
    c.globalAlpha = 1
  }
  c.translate(shake ? impact * Math.sin(t * 2) * 4 : 0, 0)
  if (!cameraZoom(c, scene?.finale, t, reduced) && !reduced && plan.cues.finisher.includes('zoom')) {
    const zoom = 1 + 0.09 * build + 0.065 * impact
    c.translate(320, 180)
    c.scale(zoom, zoom)
    c.translate(-320, -180)
  }
  const glow = c.createRadialGradient(397, 180, 4, 397, 180, 340)
  glow.addColorStop(0, secondary)
  glow.addColorStop(0.33, primary + 'bf')
  glow.addColorStop(1, primary + '00')
  c.fillStyle = glow
  c.fillRect(left, 0, width, 360)
  backdrop(c, plan.template, width, reduced ? 0 : t, primary, secondary)
  c.save()
  c.globalAlpha = 0.24
  c.beginPath()
  c.moveTo(left, 0)
  c.lineTo(281, 0)
  c.lineTo(128, 360)
  c.lineTo(left, 360)
  c.clip()
  c.drawImage(art[p.profile.portrait], -88, 4, 391, 391)
  c.restore()
  // Use the pack's own drawings for all three beats. Never borrow native poses.
  const move = p.moves.super
  const actorX = plan.kind === 'execution' ? 286 : 180 + 61 * ease((t - 9) / 6)
  const slam = plan.kind === 'execution' || plan.kind === 'meteor'
  const arc = Math.sin(flight * Math.PI)
  const rivalX = 393 + flight * (slam ? 46 : 102)
  const rivalY = 301 - arc * (reduced ? 14 : slam ? 132 : 79)
  const space = { x: 320, y: 180, face: 1, casterX: actorX, casterY: 176, rivalX, rivalY: rivalY - 109 }
  drawObjects(c, art, scene?.finale, t, space, 'back', reduced)
  if (ko && t >= 33) drawObjects(c, art, scene?.knockout, t - 33, space, 'back', reduced)
  const actorTick =
    t < 15
      ? (move.start * t) / 15
      : move.start + (t < 22 ? 0 : move.active + Math.min(move.recovery - 1, t - 22))
  c.save()
  c.translate(actorX, 313)
  if (!transformActor(c, art, scene?.finale, t, 0, -137, 1, 275, reduced))
    paint(
      c,
      art[palette(m.fighters, owner)],
      art[p.profile.portrait],
      p.profile.sprites!.clips.super,
      275,
      actorTick,
      move,
    )
  c.restore()
  c.save()
  c.translate(rivalX, rivalY)
  c.rotate(reduced ? 0 : flight * (slam ? Math.PI * 2 : ko ? 1.52 : 0.54))
  c.scale(-1, 1)
  if (
    target.profile.id === p.profile.id &&
    target.id === 1 &&
    target.profile.colors[0] === target.profile.colors[1]
  )
    c.filter = 'hue-rotate(155deg)'
  const clips = target.profile.sprites!.clips
  paint(
    c,
    art[palette(m.fighters, target.id)],
    art[target.profile.portrait],
    t < 15 ? clips.guard : ko && flight > 0.95 ? clips.ko : clips.hurt,
    218,
    t,
  )
  c.restore()
  if (plan.prop && art[plan.prop]) {
    const img = art[plan.prop],
      ratio = 140 / Math.max(img.naturalWidth, img.naturalHeight)
    c.drawImage(img, 245 + build * 57, 110, img.naturalWidth * ratio, img.naturalHeight * ratio)
  }
  if (!reduced && t < 15) paintCue(c, art, m, p, 'charge', actorX + 65, 168, t, flash, 1)
  if (flash && impact > 0.45) {
    c.fillStyle = secondary
    c.globalAlpha = impact * 0.6
    c.fillRect(left, 176, width, 8)
    c.globalAlpha = 1
  }
  finishCue(c, art, m, t, flash, reduced)
  drawObjects(c, art, scene?.finale, t, space, 'front', reduced)
  if (ko && t >= 33) drawObjects(c, art, scene?.knockout, t - 33, space, 'front', reduced)
  c.restore()
  c.fillStyle = ink
  c.fillRect(left, 0, width, 17)
  c.fillRect(left, 310, width, 50)
  c.fillStyle = primary
  c.fillRect(left, 309, width, 3)
  c.textAlign = 'center'
  c.font = 'italic 900 26px Arial'
  c.fillStyle = '#fff9ed'
  c.fillText(move.name.toUpperCase(), 320, 342, 556)
  if (ko && t >= 33) {
    c.translate(p.face < 0 ? 506 : 134, 118)
    c.rotate(-0.16)
    c.font = 'italic 1000 88px Arial'
    c.strokeStyle = ink
    c.lineWidth = 12
    c.strokeText('K.O.', 0, 0)
    c.fillStyle = secondary
    c.fillText('K.O.', 0, 0)
  }
  c.restore()
}
