import { paintFighter } from '../animation/atlas.ts'
import { side } from './ringside.ts'
import { cab, machinery, rave } from './effects/excavator.ts'
import { sprite, visibleAction } from '../animation/animation.ts'
import { arcadeFrame, arcadeOffset, paintArcade } from '../animation/arcade.ts'
import { chamberOffset } from '../animation/strikes.ts'
import { drawCel, tile } from '../animation/sprites.ts'
import { drawStance, skinFor } from '../animation/stance.ts'
import { drawReaction, recoveryRow } from '../animation/reactions.ts'
import { drawJump, jumpFrame } from '../animation/jump.ts'
import { sneezeCel } from '../fighters/aj.ts'
import { steam, vinyl } from './effects/indie.ts'
import { arenas, palette, poses, rules as R, clamp } from '../core/content.ts'
import { chargeReady } from '../combat/techniques.ts'
import { Wardrobe } from '../animation/wear.ts'
import { stamp } from './effects/stickers.ts'
import { weight } from './effects/impact.ts'
import { stepSample } from '../animation/footwork.ts'
import type { Pose, Profile } from '../core/content.ts'
import type { Fighter, Match, Box } from '../combat/combat.ts'
import { CanvasPainter, gold, ink } from './canvas-painter.ts'
import { drawSignature } from './signature-painter.ts'

const badges: Record<Profile['ability'], Parameters<typeof stamp>[1]> = {
  rage: 'ring',
  steps: 'fever',
  afk: 'leaf',
  interest: 'yen',
  discipline: 'grade',
  travel: 'plane',
  patience: 'shrimp',
  diesel: 'note',
  patent: 'cog',
  chamuyo: 'mate',
}
const colors = ['#ff5039', '#42cdff']
const poseOffsets: Partial<Record<Pose, number>> = {
  asado: 14,
  chat: 12,
  springOut: 34,
  springBox: 14,
  plunger: 24,
  toaster: 10,
  angryLowSlap: 18,
  angryAir: 21,
  angryUpper: 7,
  slap: 14,
  backhand: 18,
  lunge: 19,
  lowSlap: 13,
  lowBackhand: 19,
  smack: 20,
  angrySlap: 19,
  angryBackhand: 18,
  doublePalm: 20,
  kick: 26,
  punch: 12,
  ram: 8,
  hurt: -9,
  cross: 16,
  lowPunch: 13,
  sweep: 24,
  flying: 21,
  cooler: 10,
  chair: 7,
  laptop: 7,
  cast: 7,
  suitcase: 6,
  toss: 6,
  crate: 8,
  pressing: 8,
  portfolio: 6,
  paperPlane: 13,
  tablet: 10,
  order: 12,
  fail: 8,
  notebook: 11,
  board: 14,
  launch: 12,
  selfie: 9,
  finger: 14,
  doubleShot: 14,
}
// Keep the movement of the drawing independent of reach and collision timing.
function motion(p: Fighter, action: Fighter['action'], fraction: number) {
  if (action) {
    const move = p.moves[action.key]
    const f = action.age - move.start + fraction
    const strike = action.key !== 'taunt' && action.key !== 'super'
    if (strike && f < 0) {
      const windup = Math.sin((Math.PI * (action.age + fraction)) / move.start)
      const reach = 1 - clamp(-f / 3, 0, 1)
      return -4 * windup + 5 * reach * reach
    }
    if (strike) {
      const t = clamp((f - move.active) / 7, 0, 1)
      return 5 * (1 - t * t * (3 - 2 * t))
    }
    if (move.beat && f >= 0 && f < move.active) {
      const beat = Math.sin((Math.PI * (f % move.beat)) / move.beat)
      return 4 * beat
    }
  }
  return 0
}
export class FighterPainter {
  private step = stepSample()
  private paint: CanvasPainter
  private wardrobe: Wardrobe
  constructor(paint: CanvasPainter, wardrobe = new Wardrobe()) {
    this.paint = paint
    this.wardrobe = wardrobe
  }
  // Reading pixels and binding the mesh can stall a first hit. Spread this
  // work across the versus screen, one drawing at a time for the chosen pair.
  *prepare(pair: Profile[]) {
    for (const pose of ['idle', 'hurt', 'jump', 'guard', 'low', 'body'] as const) {
      for (let i = 0; i < 2; i++) {
        const key = palette(pair, i)
        const fighter = pair[i]
        if (fighter.sprites) continue
        if (pose === 'body') {
          const row = recoveryRow(fighter.rig, key === fighter.colors[1])
          skinFor(this.paint.art.reactions, row * 3, 'reactions')
        } else skinFor(this.paint.art[key], poses[pose], fighter.rig)
        yield
      }
    }
  }
  private drawBox(b: Box, color: string) {
    this.paint.c.strokeStyle = color
    this.paint.c.lineWidth = 1
    this.paint.c.strokeRect(b.x, b.y, b.w, b.h)
  }
  // Reveal the headboard and the foot of the bed behind AJ while he bends his
  // knees. Both strips come from the sitting poses in the second atlas row.
  private bedside(img: HTMLImageElement, frame: number, size: number) {
    const c = this.paint.c
    const t = clamp(frame < 0 ? (frame + 20) / 5 : (31 - frame) / 4, 0, 1)
    if (!t) return
    const progress = t * t * (3 - 2 * t)
    c.save()
    c.scale(size / tile, size / tile)
    c.globalAlpha = progress
    const inset = Math.round(32 * (1 - progress))
    c.beginPath()
    c.rect(-69, -100, 138, 91)
    c.clip()
    c.translate(0, inset)
    this.paint.rect(-37 + inset, -41, 74 - 2 * inset, 18, '#e3c9b8')
    this.paint.rect(-37 + inset, -27, 74 - 2 * inset, 13, '#451626')
    this.paint.rect(-37 + inset, -25, 74 - 2 * inset, 8, '#b75f32')
    c.drawImage(img, 43, 352, 39, 87, -69 + inset, -96, 39, 87)
    c.drawImage(img, 372, 385, 33, 54, 36 - inset, -63, 33, 54)
    c.restore()
  }
  draw(
    p: Fighter,
    m: Match,
    fraction: number,
    arena: (typeof arenas)[number],
    light: number,
    debug: boolean,
  ) {
    const c = this.paint.c
    if (p.profile.sprites) {
      paintFighter(c, this.paint.art, m, p, m.freeze || m.finale ? 0 : fraction)
      return this.overlays(p, m, fraction, debug)
    }
    const color = palette(m.fighters, p.id)
    const action = visibleAction(p, m)
    const sheet = this.paint.art['arcade_' + p.profile.rig]
    const drawing = sheet && arcadeFrame(p, m, action)
    const pose = typeof drawing === 'string' ? drawing : sprite(p, m)
    const cel = typeof drawing === 'number' ? drawing : undefined
    const bed = p.profile.rig === 'aj' && action?.key === 'slipper'
    const progress = m.freeze || m.finale || debug ? 0 : fraction
    const age = action ? action.age + progress : 0
    const frame = (action?.age ?? 0) - p.moves.slipper.start
    const index = bed ? sneezeCel(frame) : poses[pose]
    const img = this.paint.art[bed ? (color === 'aj' ? 'ajBed' : 'ajBedPurple') : color]
    const size = 170
    const charging = action?.charge && action.age < p.moves[action.key].start
    const shift = bed ? 0 : motion(p, action, charging ? 0 : progress)
    const base = pose === 'knee' ? chamberOffset(p.profile.rig) : (poseOffsets[pose] ?? 0)
    const offset =
      cel !== undefined ? arcadeOffset(p, cel) : bed ? 0 : pose === 'levers' ? -18 : base + shift
    if (p.action && ['super', 'upper'].includes(p.action.key) && p.profile.rig === 'seba') {
      const big = p.action.key === 'super'
      const move = p.moves[p.action.key]
      const end = move.start + move.active
      const side = p.face === 1 ? p.x : R.width - p.x
      const width = big ? 124 : 68
      const x = Math.max(4 - side, -width - 16)
      const y = Math.max(67 - p.y, (big ? -216 : -165) + Math.sin(age / 7) * 4)
      c.save()
      c.translate(p.x, p.y)
      c.scale(p.face, 1)
      c.globalAlpha = clamp((end + 12 - age) / 12, 0, 1)
      this.paint.glow(x + width / 2, y + width / 2, width * 0.76, '#ff72ba99')
      c.imageSmoothingEnabled = false
      c.drawImage(this.paint.art.broker, x, y, width, width)
      for (let j = 0; j < (big ? 7 : 3); j++) {
        const rise = (age * 1.6 + j * 23) % 88
        stamp(
          c,
          j % 2 ? 'flower' : 'heart',
          x + (j % 2 ? width : 7) + 8 * Math.sin(rise / 15 + j),
          y + 82 - rise,
          j % 2 ? 1 : 1.5,
        )
      }
      c.restore()
      if (!big && age < end + 6) {
        stamp(c, 'doki', clamp(p.x, 36, 604), Math.max(87, p.y - 183), 1.5)
      }
    }
    c.save()
    c.translate(p.x, p.y)
    c.scale(p.face, 1)
    if (p.boosted && !p.down) this.paint.glow(0, -54, 85, '#36ffbd88')
    if (p.rage && !p.down) this.paint.glow(0, -65, 86, '#ff3e2570')
    if (p.resting && pose === 'chair') {
      this.paint.glow(0, -36, 76, '#4affcb69')
      for (let j = 0; j < 5; j++) {
        const rise = (p.idleTicks + j * 17) % 80
        const x = -51 + j * 22 + Math.sin(rise / 10) * 4
        this.paint.rect(x, -rise - 15, 3, 3, '#90ffd9')
      }
    }
    if (bed && index < 3) this.bedside(img, frame, size)
    if (bed && frame < 0 && index >= 3) {
      c.save()
      c.globalAlpha = clamp((age - 6) / 6, 0, 1)
      stamp(c, 'fever', 35, -92 - 5 * Math.sin(age / 4), 1.5)
      c.restore()
    }
    const machine =
      cel === undefined &&
      p.profile.rig === 'emilio' &&
      action &&
      (pose === 'levers' || pose === 'upper')
    if (machine && pose === 'levers') {
      cab(c, age, false)
      c.save()
      c.beginPath()
      c.rect(-40, -132, 75, 85)
      c.clip()
    }
    if (pose === 'mix' || pose === 'drop') rave(c, age - p.moves.super.start, false)
    if (pose === 'drag') stamp(c, 'leaf', 49, -126, 1.5)
    if (m.grip && m.grip.owner !== p.id) {
      // Rotate the whole captured drawing around the collar, leaving the
      // grip in place as the legs swing free of the floor.
      const age = m.grip.age + fraction
      c.translate(0, -91)
      c.rotate(
        0.035 * Math.sin(age * 0.85) +
          clamp((age - 13) / 6, 0, 1) * 0.28 -
          clamp((age - 19) / 3, 0, 1) * 0.49,
      )
      c.translate(0, 91)
    } else if (!m.grip && !bed && !machine && !debug) weight(c, p, pose, m.freeze ? 0 : fraction)
    const jumpTime = m.freeze || m.finale ? 1 : fraction
    const jump =
      !debug &&
      m.phase === 'playing' &&
      (pose === 'jump' || pose === 'angryJump' || pose === 'idle' || pose === 'fedUp')
        ? jumpFrame(p, m.tick, jumpTime)
        : undefined
    const body = debug ? c : this.wardrobe.begin()
    let skin
    if (cel !== undefined) {
      paintArcade(body, sheet, cel, color === p.profile.colors[1], size, offset)
    } else if (drawing === undefined && !debug && p.reaction && (m.phase === 'playing' || !p.hp)) {
      body.save()
      drawReaction(
        body,
        img,
        this.paint.art,
        p,
        size,
        m.freeze ? 1 : fraction,
        color === p.profile.colors[1],
      )
      body.restore()
    } else if (jump) {
      drawJump(body, img, p, jump, size, m.tick, jumpTime)
    } else if (!action && (pose === 'idle' || pose === 'fedUp' || pose === 'chair')) {
      const progress = m.freeze || debug || m.finale ? 1 : fraction
      const tick = m.phase === 'intro' ? m.age - R.intro : m.tick
      const step = p.footwork.sample(progress, this.step)
      body.save()
      body.translate(offset, 0)
      // Short ground streaks leave the moving legs visible during a dash.
      if (step.run && p.vx && !debug) {
        const direction = Math.sign(p.vx * p.face)
        c.save()
        c.scale(direction, 1)
        c.globalAlpha = 0.6 * step.run
        for (let j = 0; j < 3; j++) {
          const phase = ((tick + progress + j * 2) % 6) / 6
          this.paint.rect(-39 - 29 * phase, -5 - j * 5, 6 + 17 * phase, 1.5, '#fff3ce')
        }
        c.restore()
      }
      drawStance(
        body,
        img,
        p.profile.rig,
        pose,
        size,
        (tick + progress) / R.hz,
        p.id,
        step,
        undefined,
        p.hp / R.life,
      )
      if (pose === 'idle') skin = skinFor(img, index, p.profile.rig)
      body.restore()
    } else if (
      action?.air &&
      (action.key === 'jab' || action.key === 'punch') &&
      action.age >= p.moves[action.key].start &&
      action.age < p.moves[action.key].start + p.moves[action.key].active + 2
    ) {
      // Keep the tucked legs, hand and head on a single drawing in flight.
      const row = recoveryRow(p.profile.rig, false)
      const column = color === p.profile.colors[1] ? tile : 0
      const slide = action.key === 'jab' ? -4 : 3
      body.drawImage(
        this.paint.art.airStrike,
        column,
        row * tile,
        tile,
        tile,
        -size / 2 + slide,
        -size,
        size,
        size,
      )
    } else drawCel(body, img, index, -size / 2 + offset, -size, size, size, pose === 'fail')
    if (!debug) this.wardrobe.paint(c, p, arena.image, light, m.tick + progress, pose, offset, skin)
    if (action?.charge && action.age < p.moves[action.key].start) {
      const wind = Math.min(1, action.charge / chargeReady)
      const x = action.key === 'punch' ? 5 : 16
      const y = action.key === 'punch' ? -92 : -52
      this.paint.glow(x, y, 16 + 18 * wind, wind < 1 ? '#6dfaff75' : '#ffaf1bb0')
      c.lineWidth = 2
      c.strokeStyle = wind < 1 ? '#91f7ff' : '#ffe77a'
      c.beginPath()
      c.arc(x, y, 22, -Math.PI / 2, Math.PI * (2 * wind - 0.5))
      c.stroke()
      if (wind === 1) stamp(c, 'spark', x + 18, y - 12, 1.3 + 0.3 * Math.sin(m.tick * 0.4))
    }
    if (cel === undefined && pose === 'headphones' && action?.limited) {
      c.save()
      c.translate(offset + 29, -104)
      c.scale(1.13, 1.13)
      vinyl(c, age * 0.18, true)
      c.restore()
    }
    if (pose === 'brew') steam(c, age, offset + 11, -78)
    if (pose === 'sip') steam(c, age, offset + 11, -127)
    if (pose === 'springOut' || pose === 'springBox') {
      this.paint.glow(pose === 'springOut' ? 32 : 58, -61, 24, '#ffe43c88')
    }
    if (pose === 'kiss') {
      const elapsed = age - 14
      stamp(c, 'heart', 37 + elapsed * 1.8, -123 - elapsed, 1 + elapsed / 20)
    }
    if (pose === 'asado') {
      for (let j = 0; j < 8; j++) {
        const rise = (age * 2 + j * 7) % 33
        this.paint.rect(48 + ((j * 17) % 32) - rise / 3, -96 - rise, 3, 4, j % 2 ? gold : '#ff6530')
      }
    }
    if (machine && pose === 'levers') c.restore()
    if (machine) {
      const move = p.moves[action.key]
      machinery(c, action.key, age - move.start, move.active, move.reach)
    }
    if (pose === 'cigarette' || pose === 'peace') {
      const x = pose === 'peace' ? 21 : 18
      for (let j = 0; j < 10; j++) {
        const life = (age + 4 * j) % 40
        this.paint.rect(
          x + Math.sin(life * 0.22) * 4,
          (pose === 'peace' ? -98 : -132) - life,
          3,
          4,
          '#e1f4ff99',
        )
      }
    }
    c.restore()
    if (pose === 'tablet' && p.action?.key === 'ram')
      stamp(c, 'grade', clamp(p.x + p.face * 65, 18, 622), p.y - 140 - 5 * Math.sin(age / 3), 2.5)
    drawSignature(this.paint, p, pose, progress, m)
    this.overlays(p, m, progress, debug)
  }
  private overlays(p: Fighter, m: Match, progress: number, debug: boolean) {
    const c = this.paint.c
    if (m.phase === 'playing' && p.payoffTime > 30 && !p.speechTime) {
      const t = (66 - p.payoffTime + progress) / 36
      c.save()
      c.globalAlpha = clamp((1 - t) * 3, 0, 1)
      const badge = p.profile.sprites ? 'spark' : badges[p.profile.ability]
      for (let j = 0; j < 3; j++) {
        const d = (j - 1) * p.face
        const rise = (p.profile.rig === 'lazaro' ? 100 : 61) * (1 - (1 - t) ** 2)
        const x = p.x + d * (16 + t * 38)
        stamp(c, badge, x, p.y - 126 - rise + Math.abs(d) * 18, 1.5 + 0.6 * Math.sin(t * Math.PI))
      }
      c.restore()
    }
    if (m.phase === 'playing' && p.condition) {
      const state = p.condition,
        top = Math.max(102, p.y - (p.low ? 102 : 151))
      const x = clamp(p.x, 50, 590)
      // Leaves, school grades and AI messages belong to the original cast. A custom
      // fighter shares the rules of those kits, never their private jokes.
      const custom = !!m.players[1 - p.id].profile.sprites
      if (custom && ['cold', 'haze', 'detention', 'spam'].includes(state.kind))
        stamp(c, 'spark', x, top + 6 * Math.sin(state.left / 10), 1.6)
      if (!custom && state.kind === 'cold' && p.sniff) {
        this.paint.text('¡ACHÍS!', x, top - 5, 13, '#c1fffd')
        for (let i = 0; i < 8; i++)
          this.paint.rect(p.x + p.face * (29 + (12 - p.sniff) * 4), top + 20 + i * 4, 3, 2, '#bbffff')
      }
      if (state.kind === 'butter' && !p.height) {
        for (let j = 0; j < 7; j++) {
          const dx = ((j * 17 + state.left) % 86) - 43
          this.paint.rect(p.x + dx, p.y - 2 - (j % 3), 6 + j, 3, j % 2 ? '#ffbf3f' : '#ffec81')
        }
      }
      if (state.kind === 'rubble' && !p.height) {
        for (let i = 0; i < 9; i++) {
          const dx = p.x - 40 + i * 10
          this.paint.rect(dx, p.y - 4 - (i % 3) * 2, 8, 7, '#533125')
          this.paint.rect(dx, p.y - 4 - (i % 3) * 2, 6, 3, '#ecad5c')
        }
      }
      if (state.kind === 'dazed') stamp(c, 'spark', x + 21 * Math.sin(state.left / 10), top, 1.8)
      if (!custom && state.kind === 'haze') stamp(c, 'leaf', x, top + 6 * Math.sin(state.left / 10), 1.6)
      if (!custom && state.kind === 'detention') stamp(c, 'grade', x, top, 1.7)
      if (state.kind === 'fine') this.paint.text('−30 %', x, top, 14, '#5dffcf')
      if (!custom && state.kind === 'spam') {
        const i = Math.floor(state.left / 45) % 3
        this.paint.rect(x - 48, top - 15, 96, 20, ink)
        this.paint.rect(x - 47, top - 14, 4, 18, '#ffb355')
        this.paint.text(['IA · 99+', '¿OTRO AGENTE?', 'IA · 8 AUDIOS'][i], x + 2, top - 1, 10, '#ffe7c0')
      }
    }
    if (debug) {
      this.drawBox(p.hurtbox, '#36ff82')
      const attack = p.hitbox
      if (attack) this.drawBox(attack, '#ff274f')
    }
    if (
      m.phase === 'playing' &&
      m.tick < 120 &&
      !m.players.some((player) => player.speechTime) &&
      !p.action &&
      !p.stun &&
      !p.height
    ) {
      this.paint.text(
        side(m, p.id),
        p.x,
        p.y - (p.low ? 122 : p.profile.rig === 'lazaro' ? 175 : 162),
        11,
        colors[p.id],
      )
    }
  }
}
