import type { Fighter, Match } from '../combat/combat.ts'
import type { Clip, SpriteSpec } from '../packs/pack-schema.ts'
import type { Move } from '../core/content.ts'
import { palette, rules } from '../core/content.ts'
import { drawCel, tile } from './sprites.ts'

type Pen = CanvasRenderingContext2D
type Art = Record<string, HTMLImageElement>

// Contact always occurs on the simulation tick, even when artists add in-betweens.
export function clipFrame(clip: Clip, tick: number, move?: Move) {
  const { frames, contactFrame } = clip
  const last = frames.length - 1
  if (move) {
    const hit = contactFrame ?? Math.floor(frames.length / 2)
    if (tick < move.start) return frames[Math.floor((hit * tick) / Math.max(1, move.start))]
    const rest = tick - move.start - move.active
    if (rest < 0) return frames[hit]
    return frames[
      Math.min(last, hit + 1 + Math.floor((rest * (last - hit)) / Math.max(1, move.recovery)))
    ]
  }
  return frames[Math.floor((tick * (clip.fps ?? 8)) / rules.hz) % frames.length]
}
function paint(
  c: Pen,
  atlas: HTMLImageElement | undefined,
  portrait: HTMLImageElement,
  clip: Clip,
  size: number,
  tick: number,
  move?: Move,
) {
  if (!atlas) {
    c.drawImage(portrait, -size * 0.32, -size * 0.7, size * 0.64, size * 0.64)
    return
  }
  drawCel(
    c,
    atlas,
    clipFrame(clip, tick, move),
    -size / 2 + ((clip.x ?? 0) * size) / tile,
    -size + ((clip.y ?? 0) * size) / tile,
    size,
  )
}
export function previewAtlas(
  c: Pen,
  img: HTMLImageElement,
  portrait: HTMLImageElement,
  spec: SpriteSpec,
  size: number,
  seconds: number,
) {
  paint(c, img, portrait, spec.clips.idle, size, seconds * rules.hz)
}

function restingPose(p: Fighter) {
  if (p.down) return 'ko'
  if (p.stun) return 'hurt'
  if (p.feint || p.evade) return 'guard'
  if (p.guard) return 'guard'
  if (p.height) return 'jump'
  if (p.low) return 'low'
  return p.vx ? 'walk' : 'idle'
}

export function paintFighter(c: Pen, art: Art, m: Match, p: Fighter, progress: number) {
  const spec = p.profile.sprites!
  const clips = spec.clips
  const key = palette(m.fighters, p.id)
  const end = m.phase === 'outro' || m.phase === 'finished'
  const a = end || p.stun ? undefined : p.action
  const move = a && p.moves[a.key]
  let pose = end ? (m.winner === p.id ? 'victory' : 'ko') : restingPose(p)
  if (a) {
    const limb = a.key === 'heavy' || a.key === 'kick' ? 'Kick' : 'Punch'
    const variant = (a.air ? 'air' : a.low ? 'low' : '') + limb
    pose = ['jab', 'punch', 'kick', 'heavy'].includes(a.key) && clips[variant] ? variant : a.key
  }
  c.save()
  const t = m.tick + progress
  const entry = m.phase === 'intro' ? Math.min(1, (m.age + progress) / 42) : 1
  c.translate(p.x - p.face * 140 * (1 - entry) ** 2, p.y)
  c.scale(p.face, 1)
  if (m.grip && p.id !== m.grip.owner) pose = 'hurt'
  if (entry < 1) pose = 'walk'
  if (p.id === 1 && m.fighters[0].id === p.profile.id && p.profile.colors[0] === p.profile.colors[1])
    c.filter = 'hue-rotate(155deg)'
  if (a?.key === 'super' && move && spec.effects) {
    for (const cue of spec.effects) {
      const phase = (a.age + progress - move.start - cue.at) / cue.duration
      if (phase < 0 || phase >= 1) continue
      c.save()
      c.globalAlpha = 1 - phase
      c.fillStyle = c.strokeStyle = cue.color ?? spec.accent
      if (cue.action === 'ring') {
        c.lineWidth = 6 * (1 - phase) + 1
        c.beginPath()
        c.arc(42, -90, 20 + phase * move.reach, 0, Math.PI * 2)
        c.stroke()
      } else
        for (let i = 0; i < 16; i++) {
          const angle = (i * Math.PI) / 8
          const rain = cue.action === 'rain'
          const x = rain ? (i * 37) % 175 : 64 + Math.cos(angle) * phase * 94
          const y = rain ? -200 + ((phase * 200 + i * 51) % 200) : -90 + Math.sin(angle) * phase * 94
          c.fillRect(x, y, 5, rain ? 15 : 5)
        }
      c.restore()
    }
  } else if (a?.key === 'super' && move && a.age >= move.start && a.age < move.start + move.active) {
    const pulse = ((a.age - move.start + progress) % (move.beat ?? 8)) / (move.beat ?? 8)
    c.save()
    c.globalAlpha = 0.85 * (1 - pulse)
    c.strokeStyle = spec.accent
    c.lineWidth = 7 - 5 * pulse
    c.beginPath()
    c.ellipse(20, -84, move.reach * (0.35 + 0.65 * pulse), 40 + 48 * pulse, 0, -1.6, 1.6)
    c.stroke()
    c.restore()
  }
  paint(
    c,
    art[key],
    art[p.profile.portrait],
    clips[pose],
    170,
    (a?.age ?? (m.phase === 'intro' || end ? m.age : t)) + (a ? progress : 0),
    move,
  )
  c.restore()
}

export function atlasFinale(c: Pen, art: Art, m: Match, age: number, reveal: number) {
  const { owner } = m.finale!
  const p = m.players[owner]
  const accent = p.profile.sprites!.accent
  const width = c.canvas.width / 2
  c.save()
  c.beginPath()
  c.rect(320 - width / 2, 180 * (1 - reveal), width, 360 * reveal)
  c.clip()
  c.fillStyle = '#100c29'
  c.fillRect(320 - width / 2, 0, width, 360)
  c.fillStyle = accent
  for (let i = 0; i < 32; i++)
    c.fillRect(((age * 17 + i * 91) % width) + 320 - width / 2, 10 + i * 11, 60, 2)
  for (const player of m.players) {
    const hit = player !== p
    const clip = player.profile.sprites!.clips[hit ? 'hurt' : 'super']
    c.save()
    c.translate(hit ? 410 + Math.min(190, age * 4) : 220, 310)
    if (hit) c.rotate(Math.min(1.4, age / 22))
    c.scale(hit ? -1 : 1, 1)
    paint(
      c,
      art[palette(m.fighters, player.id)],
      art[player.profile.portrait],
      clip,
      280,
      hit ? age : p.moves.super.start,
      p === player ? p.moves.super : undefined,
    )
    c.restore()
  }
  c.fillStyle = 'white'
  c.font = 'italic 900 29px Arial'
  c.textAlign = 'center'
  c.fillText(p.moves.super.name.toUpperCase(), 320, 60, 550)
  c.restore()
}
