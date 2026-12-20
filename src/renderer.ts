import { paintFighter } from './atlas.ts'
import { FightHud, roundIntro } from './hud.ts'
import { side } from './ringside.ts'
import { cab, machinery, rave, rings, bassWave } from './excavator.ts'
import { toast } from './paco.ts'
import { boom } from './boom.ts'
import { sprite, visibleAction } from './animation.ts'
import { arcadeFrame, arcadeOffset, paintArcade } from './arcade.ts'
import { chamberOffset } from './strikes.ts'
import { drawCel, tile } from './sprites.ts'
import { drawStance, skinFor } from './stance.ts'
import { drawReaction, recoveryRow } from './reactions.ts'
import { drawJump, jumpFrame, drawDust } from './jump.ts'
import type { Landing } from './jump.ts'
import { atmosphere, smokeWave } from './trip.ts'
import { sneezeCel } from './aj.ts'
import { drone } from './drone.ts'
import { boarding, droneAltitude } from './lazaro.ts'
import { showBeat, travelStrike } from './cabaret.ts'
import { lesson } from './pilar.ts'
import { drawMarket } from './market.ts'
import { steam, espresso, soundWave, recordShot, vinyl } from './indie.ts'
import { arenas, palette, poses, rules as R, clamp } from './content.ts'
import { chargeReady } from './techniques.ts'
import { Wardrobe, Debris } from './wear.ts'
import { Venue } from './venue.ts'
import { scenery, Street } from './street.ts'
import { coast } from './islantilla.ts'
import { colombinas } from './colombinas.ts'
import { stamp } from './stickers.ts'
import { finale, intro, revealAmount } from './cinema.ts'
import { weight, ImpactFX } from './impact.ts'
import { Presentation } from './presentation.ts'
import { stepSample } from './footwork.ts'
import { entrance } from './entrances.ts'
import type { Settings, Pose, Profile } from './content.ts'
import type { Fighter, Match, Box } from './combat.ts'
type Art = Record<string, HTMLImageElement>
type Particle = { x: number; y: number; vx: number; vy: number; ttl: number; color: string }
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
const isCasting = (p: Fighter) => p.action?.key === 'super' && p.action.age === 0
const colors = ['#ff5039', '#42cdff']
const gold = '#ffda44',
  ink = '#08061d'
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
export class Renderer {
  arena: (typeof arenas)[number] = arenas[1]
  c: CanvasRenderingContext2D
  art: Art
  settings: Settings
  private particles: Particle[] = []
  private spare: Particle[] = []
  private step = stepSample()
  presentation = new Presentation()
  private landings: Landing[] = []
  debug = false
  private wardrobe = new Wardrobe()
  private debris = new Debris()
  private impact = new ImpactFX()
  private venue = new Venue()
  private street = new Street()
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private get shake() {
    return this.settings.shake && !this.reducedMotion.matches
  }
  private get flashes() {
    return this.settings.flashes && !this.reducedMotion.matches
  }
  private flash = 0
  private previous = 0
  private sceneTime = 0
  private width = R.width
  private left = 0
  private shade?: CanvasGradient
  private life = [R.life, R.life];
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
          skinFor(this.art.reactions, row * 3, 'reactions')
        } else skinFor(this.art[key], poses[pose], fighter.rig)
        yield
      }
    }
  }
  reset() {
    this.hud = new FightHud()
    this.debris = new Debris()
    this.impact = new ImpactFX()
    this.venue = new Venue()
    this.street = new Street()
    this.life = [R.life, R.life]
    this.presentation = new Presentation()
    this.spare.push(...this.particles)
    this.particles.length = 0
    this.landings = []
    this.flash = 0
    this.previous = 0
    this.sceneTime = 0
  }
  constructor(canvas: HTMLCanvasElement, art: Art, settings: Settings) {
    this.c = canvas.getContext('2d', { alpha: false })!
    this.art = art
    this.settings = settings
    this.c.scale(2, 2)
  }
  resize(wing: number) {
    if (this.width === R.width + wing) return false
    this.width = R.width + wing
    this.left = -wing / 2
    this.c.canvas.width = this.width * 2
    this.c.setTransform(2, 0, 0, 2, wing, 0)
    return true
  }
  redrawPaused(m: Match, fraction: number) {
    this.fight(m, this.previous, fraction)
  }
  private text(
    label: string,
    x: number,
    y: number,
    size: number,
    color = '#fff7e2',
    align: CanvasTextAlign = 'center',
  ) {
    const c = this.c
    c.save()
    c.translate(x, y)
    c.transform(1, 0, -0.09, 1, 0, 0)
    c.font = '900 ' + size + 'px Arial, sans-serif'
    c.textAlign = align
    c.lineJoin = 'round'
    c.lineWidth = Math.max(2, size * 0.14)
    c.strokeStyle = ink
    c.strokeText(label, 0, 0)
    c.fillStyle = color
    c.fillText(label, 0, 0)
    c.restore()
  }
  private rect(x: number, y: number, w: number, h: number, color: string) {
    this.c.fillStyle = color
    this.c.fillRect(x, y, w, h)
  }
  private glow(x: number, y: number, r: number, color: string) {
    const grad = this.c.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, color)
    grad.addColorStop(1, '#ff912500')
    this.c.fillStyle = grad
    this.c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  backdrop(time: number, arena: boolean, mix = 0) {
    const c = this.c
    const key = (arena ? this.arena.image : 'cover') + (this.left ? 'Wide' : '')
    if (arena) this.venue.paint(c, this.art[key], this.art[key + 'Late'], this.arena.image, mix)
    else c.drawImage(this.art[key], this.left ? -320 : 0, 0, this.left ? 1280 : 640, R.height)
    if (this.reducedMotion.matches) return
    if (arena && this.arena.event) {
      const { height, period, width } = this.arena.event
      const img = this.art[this.arena.image + '_event']
      const x = this.left - width + ((this.width + width) * ((time / 1000) % period)) / period
      c.drawImage(img, x, height, width, (width * img.naturalHeight) / img.naturalWidth)
    }
    if (arena && this.arena.ambient === false) return
    if (arena) scenery(c, this.arena.image, time)
    if (arena && this.arena.image === 'malpica') {
      if (this.flashes && mix < 1) {
        c.save()
        c.globalAlpha = 1 - mix
        c.globalCompositeOperation = 'lighter'
        for (const side of [-1, 1]) {
          const x = side < 0 ? 206 : 469
          const y = side < 0 ? 28 : 32
          const color = side < 0 ? '#99ff38' : '#ff39e6'
          this.glow(x, y, 15 + 5 * Math.cos(time / 68), color + '88')
          c.fillStyle = color + '45'
          const end = x + side * (106 + 100 * Math.sin(time / 730 + side))
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(end, 0)
          c.lineTo(end + 16, 0)
          c.fill()
        }
        c.restore()
      }
      return
    }
    if (arena && this.arena.image === 'islantilla') {
      coast(c, time, this.width)
      return
    }
    if (arena && this.arena.image === 'colombinas') {
      colombinas(c, time, this.flashes)
      return
    }
    if (arena) {
      this.glow(275, 70, 19 + 3 * Math.sin(time / 167), '#fffcae99')
      c.save()
      c.globalAlpha = 1 - mix
      this.glow(177, 134, 63 + 4 * Math.sin(time / 510), '#fff18b69')
      c.restore()
      this.glow(401, 162, 20 + 3 * Math.sin(time / 303), '#ffe877a8')
    } else {
      this.glow(403, this.left ? 207 : 191, 24 + 6 * Math.sin(time / 300), '#fff5898c')
      const fade = c.createLinearGradient(0, 296, 0, 360)
      fade.addColorStop(0, '#03031c00')
      fade.addColorStop(1, '#03031cdd')
      c.fillStyle = fade
      c.fillRect(this.left, 296, this.width, 64)
    }
    for (let i = 1; i <= (38 * this.width) / 640; i++) {
      const x = this.left + ((i * 239 + time * 0.009 + Math.cos(i + time / 1330) * 11) % this.width)
      const y = 360 - ((i * 79 + time * (0.01 + (i % 5) * 0.004)) % 360)
      if (!arena && x > 390 && y < 170) continue
      this.rect(x, y, i % 3 === 0 ? 2 : 1, 1, i % 2 ? '#ff8b38bc' : '#ffe58299')
    }
  }
  resultsBackdrop() {
    this.backdrop(this.sceneTime, true, this.venue.light)
  }
  effects(m: Match) {
    this.venue.confirm(m)
    this.impact.tick(m, sprite, this.shake, !this.reducedMotion.matches)
    if (!this.reducedMotion.matches) this.debris.hit(m)
    for (const ev of m.events) {
      if (ev.kind === 'land') {
        this.landings.push({ x: ev.x, force: ev.force ?? 1, age: 0, body: !!ev.attack })
        continue
      }
      if (ev.kind !== 'hit' && ev.kind !== 'block' && ev.kind !== 'super') continue
      if (ev.kind === 'super') this.flash = 5
      const owner = m.fighters[ev.kind === 'hit' || ev.kind === 'block' ? 1 - ev.player : ev.player]
      const accent = {
        chamuyo: '#78e1ff',
        diesel: '#ffc047',
        patent: '#ffe054',
        patience: '#ff9258',
        rage: '#ff7229',
        steps: '#79e6ff',
        interest: '#ff8bc8',
        travel: '#62ffeb',
        discipline: '#ff83b4',
        afk: '#63fa79',
      }[owner.ability]
      const force = ev.force ?? 1
      for (let j = 0; j < 4 + 13 * force; j++) {
        const directed = ev.direction && j % 3
        const angle = directed
          ? (ev.low ? 0.3 : ev.attack === 'upper' ? -1.32 : -0.3) + (Math.random() - 0.5) * 1.65
          : Math.random() * Math.PI * 2
        const v = Math.random() * (3 + force * 4) + 1
        const spark = this.spare.pop() ?? { x: 0, y: 0, vx: 0, vy: 0, ttl: 0, color: '' }
        spark.x = ev.x
        spark.y = ev.y
        spark.vx = Math.cos(angle) * v * (ev.direction ?? 1)
        spark.vy = Math.sin(angle) * v
        spark.ttl = Math.random() * 9 + 6
        spark.color = ev.kind === 'block' ? '#65ffff' : j % 2 ? accent : j % 4 ? gold : '#fff'
        this.particles.push(spark)
      }
    }
  }
  private drawBox(b: Box, color: string) {
    this.c.strokeStyle = color
    this.c.lineWidth = 1
    this.c.strokeRect(b.x, b.y, b.w, b.h)
  }
  // Reveal the headboard and the foot of the bed behind AJ while he bends his
  // knees. Both strips come from the sitting poses in the second atlas row.
  private bedside(img: HTMLImageElement, frame: number, size: number) {
    const c = this.c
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
    this.rect(-37 + inset, -41, 74 - 2 * inset, 18, '#e3c9b8')
    this.rect(-37 + inset, -27, 74 - 2 * inset, 13, '#451626')
    this.rect(-37 + inset, -25, 74 - 2 * inset, 8, '#b75f32')
    c.drawImage(img, 43, 352, 39, 87, -69 + inset, -96, 39, 87)
    c.drawImage(img, 372, 385, 33, 54, 36 - inset, -63, 33, 54)
    c.restore()
  }
  private drawPlayer(p: Fighter, m: Match, fraction: number) {
    const c = this.c
    if (p.profile.sprites) {
      paintFighter(c, this.art, m, p, m.freeze || m.finale ? 0 : fraction)
      return this.overlays(p, m, fraction)
    }
    const color = palette(m.fighters, p.id)
    const action = visibleAction(p, m)
    const sheet = this.art['arcade_' + p.profile.rig]
    const drawing = sheet && arcadeFrame(p, m, action)
    const pose = typeof drawing === 'string' ? drawing : sprite(p, m)
    const cel = typeof drawing === 'number' ? drawing : undefined
    const bed = p.profile.rig === 'aj' && action?.key === 'slipper'
    const progress = m.freeze || m.finale || this.debug ? 0 : fraction
    const age = action ? action.age + progress : 0
    const frame = (action?.age ?? 0) - p.moves.slipper.start
    const index = bed ? sneezeCel(frame) : poses[pose]
    const img = this.art[bed ? (color === 'aj' ? 'ajBed' : 'ajBedPurple') : color]
    const size = 170
    const charging = action?.charge && action.age < p.moves[action.key].start
    const shift = bed ? 0 : motion(p, action, charging ? 0 : progress)
    const base = pose === 'knee' ? chamberOffset(p.profile.rig) : (poseOffsets[pose] ?? 0)
    const offset =
      cel !== undefined ? arcadeOffset(p, cel) : bed ? 0 : pose === 'levers' ? -18 : base + shift
    if (p.action && ['super', 'grab', 'upper'].includes(p.action.key) && p.profile.rig === 'seba') {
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
      this.glow(x + width / 2, y + width / 2, width * 0.76, '#ff72ba99')
      c.imageSmoothingEnabled = false
      c.drawImage(this.art.broker, x, y, width, width)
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
    if (p.boosted && !p.down) this.glow(0, -54, 85, '#36ffbd88')
    if (p.rage && !p.down) this.glow(0, -65, 86, '#ff3e2570')
    if (p.resting && pose === 'chair') {
      this.glow(0, -36, 76, '#4affcb69')
      for (let j = 0; j < 5; j++) {
        const rise = (p.idleTicks + j * 17) % 80
        const x = -51 + j * 22 + Math.sin(rise / 10) * 4
        this.rect(x, -rise - 15, 3, 3, '#90ffd9')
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
    if (!bed && !machine && !this.debug) weight(c, p, pose, m.freeze ? 0 : fraction)
    const jumpTime = m.freeze || m.finale ? 1 : fraction
    const jump =
      !this.debug &&
      m.phase === 'playing' &&
      (pose === 'jump' || pose === 'angryJump' || pose === 'idle' || pose === 'fedUp')
        ? jumpFrame(p, m.tick, jumpTime)
        : undefined
    const body = this.debug ? c : this.wardrobe.begin()
    let skin
    if (cel !== undefined) {
      paintArcade(body, sheet, cel, color === p.profile.colors[1], size, offset)
    } else if (drawing === undefined && !this.debug && p.reaction && (m.phase === 'playing' || !p.hp)) {
      body.save()
      drawReaction(body, img, this.art, p, size, m.freeze ? 1 : fraction, color === p.profile.colors[1])
      body.restore()
    } else if (jump) {
      drawJump(body, img, p, jump, size, m.tick, jumpTime)
    } else if (!action && (pose === 'idle' || pose === 'fedUp' || pose === 'chair')) {
      const progress = m.freeze || this.debug || m.finale ? 1 : fraction
      const tick = m.phase === 'intro' ? m.age - R.intro : m.tick
      const step = p.footwork.sample(progress, this.step)
      body.save()
      body.translate(offset, 0)
      // Short ground streaks leave the moving legs visible during a dash.
      if (step.run && p.vx && !this.debug) {
        const direction = Math.sign(p.vx * p.face)
        c.save()
        c.scale(direction, 1)
        c.globalAlpha = 0.6 * step.run
        for (let j = 0; j < 3; j++) {
          const phase = ((tick + progress + j * 2) % 6) / 6
          this.rect(-39 - 29 * phase, -5 - j * 5, 6 + 17 * phase, 1.5, '#fff3ce')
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
        this.art.airStrike,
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
    if (!this.debug)
      this.wardrobe.paint(
        c,
        p,
        this.arena.image,
        this.venue.light,
        m.tick + progress,
        pose,
        offset,
        skin,
      )
    if (action?.charge && action.age < p.moves[action.key].start) {
      const wind = Math.min(1, action.charge / chargeReady)
      const x = action.key === 'punch' ? 5 : 16
      const y = action.key === 'punch' ? -92 : -52
      this.glow(x, y, 16 + 18 * wind, wind < 1 ? '#6dfaff75' : '#ffaf1bb0')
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
      this.glow(pose === 'springOut' ? 32 : 58, -61, 24, '#ffe43c88')
    }
    if (pose === 'kiss') {
      const elapsed = age - 14
      stamp(c, 'heart', 37 + elapsed * 1.8, -123 - elapsed, 1 + elapsed / 20)
    }
    if (pose === 'asado') {
      for (let j = 0; j < 8; j++) {
        const rise = (age * 2 + j * 7) % 33
        this.rect(48 + ((j * 17) % 32) - rise / 3, -96 - rise, 3, 4, j % 2 ? gold : '#ff6530')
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
        this.rect(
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
    this.signature(p, pose, progress, m)
    this.overlays(p, m, progress)
  }
  private overlays(p: Fighter, m: Match, progress: number) {
    const c = this.c
    if (m.phase === 'playing' && p.payoffTime > 30 && !p.speechTime) {
      const t = (66 - p.payoffTime + progress) / 36
      c.save()
      c.globalAlpha = clamp((1 - t) * 3, 0, 1)
      const badge = badges[p.profile.ability]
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
      if (state.kind === 'cold' && p.sniff) {
        this.text('¡ACHÍS!', x, top - 5, 13, '#c1fffd')
        for (let i = 0; i < 8; i++)
          this.rect(p.x + p.face * (29 + (12 - p.sniff) * 4), top + 20 + i * 4, 3, 2, '#bbffff')
      }
      if (state.kind === 'butter' && !p.height) {
        for (let j = 0; j < 7; j++) {
          const dx = ((j * 17 + state.left) % 86) - 43
          this.rect(p.x + dx, p.y - 2 - (j % 3), 6 + j, 3, j % 2 ? '#ffbf3f' : '#ffec81')
        }
      }
      if (state.kind === 'rubble' && !p.height) {
        for (let i = 0; i < 9; i++) {
          const dx = p.x - 40 + i * 10
          this.rect(dx, p.y - 4 - (i % 3) * 2, 8, 7, '#533125')
          this.rect(dx, p.y - 4 - (i % 3) * 2, 6, 3, '#ecad5c')
        }
      }
      if (state.kind === 'dazed') stamp(c, 'spark', x + 21 * Math.sin(state.left / 10), top, 1.8)
      if (state.kind === 'haze') stamp(c, 'leaf', x, top + 6 * Math.sin(state.left / 10), 1.6)
      if (state.kind === 'detention') stamp(c, 'grade', x, top, 1.7)
      if (state.kind === 'fine') this.text('−30 %', x, top, 14, '#5dffcf')
      if (state.kind === 'spam') {
        const i = Math.floor(state.left / 45) % 3
        this.rect(x - 48, top - 15, 96, 20, ink)
        this.rect(x - 47, top - 14, 4, 18, '#ffb355')
        this.text(['IA · 99+', '¿OTRO AGENTE?', 'IA · 8 AUDIOS'][i], x + 2, top - 1, 10, '#ffe7c0')
      }
    }
    if (this.debug) {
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
      this.text(
        side(m, p.id),
        p.x,
        p.y - (p.low ? 122 : p.profile.rig === 'lazaro' ? 175 : 162),
        11,
        colors[p.id],
      )
    }
  }
  private signature(p: Fighter, pose: Pose, progress: number, m: Match) {
    const action = p.action
    if (!action) return
    const move = p.moves[action.key],
      frame = action.age - move.start + progress
    if (move.pose === 'finger' && frame >= 0 && frame < 24) {
      const pop = Math.min(1, (frame + 1) / 3, (24 - frame) / 5)
      boom(this.c, clamp(p.x + p.face * 42, 81, 559), p.y - 181, 0.77 * pop)
    }
    if (frame < 0 || frame >= move.active) return
    const c = this.c
    c.save()
    c.translate(p.x, p.y)
    c.scale(p.face, 1)
    if (p.profile.rig === 'lazaro' && !action.low && !action.air)
      travelStrike(c, action.key, frame, move.active)
    if (p.profile.rig === 'seba' && !action.low && !action.air) {
      if (action.key === 'upper') espresso(c, frame, 30, -133, true)
      if (action.key === 'jab' || action.key === 'punch')
        espresso(c, frame, action.key === 'jab' ? 59 : 72, action.key === 'jab' ? -104 : -94, false)
    }
    if (move.pose === 'springBox') {
      const phase = (frame % move.beat!) / move.beat!
      const tip = move.reach - 12 * phase
      for (let j = 0; j < 5; j++) {
        const x = tip - j * 9
        this.rect(x, -94 - (j % 2) * 4, 6, 3, j % 2 ? '#ffc449' : '#fff3ae')
      }
      stamp(c, 'spark', tip, -92, 1.9 - phase)
    } else if (move.pose === 'monologue') {
      const beat = frame % move.beat!
      for (let j = 0; j < 16; j++) {
        const x = 49 + j * 6
        const height = 4 + 29 * Math.sin((j + 1) * 0.18) * Math.sin(beat * 0.42 - j) ** 2
        this.rect(x, -96 - height, 5, height * 2, ink)
        this.rect(x + 1, -94 - height, 3, height * 2 - 4, j < beat * 1.5 ? gold : '#87eaff')
      }
    } else if (move.pose === 'mix') {
      bassWave(c, frame, move.reach)
    } else if (move.pose === 'finger' || move.pose === 'doubleShot') {
      const pulse = frame % (move.beat ?? move.active)
      if (pulse < 5) {
        this.glow(88, -103, 29, '#ffb510b0')
        stamp(c, 'spark', 88, -103, 2.6 - pulse * 0.4)
        if (move.beat) {
          this.rect(96, -107, move.reach - 96, 7, '#ec5524')
          this.rect(96, -106, move.reach - 96, 3, '#fff193')
          stamp(c, 'spark', move.reach, -103, 1.8)
        }
      }
    } else if (move.pose === 'code') {
      showBeat(c, this.art.cabaret, frame, move.beat!, (m.players[1 - p.id].x - p.x) * p.face)
    } else if (move.pose === 'order') {
      const progress = (frame % move.beat!) / move.beat!
      const last = frame >= move.active - move.beat!
      const color = last ? '#ff3b4c' : '#6fffe0'
      this.glow(57, -95, 55, color + '88')
      for (let j = 0; j < 3; j++) {
        const x = 82 + (move.reach - 82) * ((progress + j / 3) % 1)
        c.beginPath()
        c.moveTo(x - 11, -124)
        c.lineTo(x, -99)
        c.lineTo(x - 11, -74)
        c.strokeStyle = ink
        c.lineWidth = 6
        c.stroke()
        c.strokeStyle = color
        c.lineWidth = 3
        c.stroke()
      }
    } else if (move.pose === 'headphones') {
      this.glow(58, -101, 48, '#ff884680')
      if (frame >= move.active - move.beat!) drawMarket(c, frame, move)
      else soundWave(c, frame, move.beat!, move.reach)
    } else if (move.pose === 'crate') {
      stamp(c, 'note', -42 - frame * 2, -95 - 12 * Math.sin(frame * 0.2), 1.6)
      for (let i = 0; i < 5; i++)
        this.rect(-94 + ((frame * 8 + i * 5) % 26), -19 - i * 12, 22, 2, i % 2 ? gold : '#fff')
    } else if (p.profile.rig === 'coca' && action.key === 'super') {
      smokeWave(c, frame, move.reach)
    } else if (move.pose === 'cooler') {
      for (let i = 0; i < 6; i++)
        this.rect(-80 + ((frame * 4 + i * 7) % 22), -9 - i * 9, 15, 2, i % 2 ? '#80edff' : '#fff8b6')
    } else if (move.pose === 'solo') {
      const phase = (frame % (move.beat ?? 10)) / (move.beat ?? 10)
      this.glow(30, -75, 100, '#fc1d5980')
      for (let j = 0; j < 3; j++) {
        const t = (phase + j / 3) % 1
        const x = 42 + t * (move.reach - 50)
        c.strokeStyle = ['#ffe636', '#1affd3', '#ff56a9'][j]
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(x - 16, -138)
        c.lineTo(x, -114)
        c.lineTo(x - 6, -100)
        c.lineTo(x + 7, -83)
        c.lineTo(x - 9, -57)
        c.stroke()
        const y = -142 + Math.sin(t * 7) * 19
        this.rect(x - 8, y, 9, 6, ink)
        this.rect(x - 1, y - 14, 4, 19, ink)
        this.rect(x - 7, y, 7, 5, gold)
        this.rect(x - 1, y - 13, 3, 14, gold)
        this.rect(x + 2, y - 13, 5, 4, gold)
      }
    } else if (pose === 'sneeze') {
      for (let i = 0; i < 8; i++) {
        const travel = i * 3 + frame * 3
        this.rect(19 + travel, -70 - Math.min(26, travel) + ((i % 3) - 1) * (frame + 2), 2, 2, '#dafff7')
      }
    } else if (move.pose === 'stride') {
      for (let i = 0; i < 4; i++)
        this.rect(-94 + (((frame + i) * 9) % 26), -30 - i * 17, 22, 2, '#83fed9')
    }
    c.restore()
    if (move.pose === 'code') {
      const i = Math.floor(frame / move.beat!)
      const x = clamp(p.x + 128 * p.face, 70, 570)
      this.rect(x - 69, p.y - 190, 138, 26, ink)
      this.rect(x - 67, p.y - 188, 134, 2, '#71fff2')
      this.text(boarding[i], x, p.y - 170, 15, i === boarding.length - 1 ? gold : '#fff')
    }
    if (move.pose === 'order') {
      const index = Math.floor(frame / move.beat!)
      const last = index === lesson.length - 1
      const x = clamp(p.x + p.face * 114, 85, 555)
      const y = p.y - 164 - Math.min(5, frame % move.beat!)
      const w = last ? 158 : 94
      c.save()
      c.translate(x, y)
      c.rotate(last ? -0.08 : 0.045)
      this.rect(-w / 2, -18, w, 36, ink)
      this.rect(-w / 2 + 2, -16, w - 4, 32, last ? '#ff3846' : '#dfa670')
      this.rect(-w / 2 + 5, -13, w - 10, 26, last ? '#871134' : '#104439')
      this.text(lesson[index], 0, 7, 19, last ? gold : '#fff')
      c.restore()
    }
    if (p.profile.rig === 'seba' && action.key === 'upper')
      this.text('¡93 GRADOS!', clamp(p.x, 70, 570), p.y - 158, 13, gold)
    if (move.pose === 'headphones') {
      const n = Math.min(10, 6 + Math.floor(frame / move.beat!))
      const x = clamp(p.x + p.face * 97, 90, 550)
      this.rect(x - 75, p.y - 198, 150, 25, ink)
      this.rect(x - 72, p.y - 196, 144, 2, n === 10 ? gold : '#77ffe2')
      this.text(n + ' OYENTES AL MES', x, p.y - 180, 14, n === 10 ? gold : '#fff')
    }
    if (p.profile.rig === 'coca' && action.key === 'upper')
      this.text('¡NIVEL 60!', clamp(p.x, 40, 600), p.y - 176, 13, gold)
    if (pose === 'sneeze')
      this.text('¡ACHÍS!', clamp(p.x + p.face * 47, 36, 604), p.y - 116, 14, '#cbfff8')
    if (p.profile.rig === 'aj' && action.key === 'upper') {
      stamp(c, 'fever', clamp(p.x - p.face * 39, 16, 624), p.y - 152, 2)
      this.text('37,1 °C', clamp(p.x, 32, 608), p.y - 150, 13, gold)
    }
  }
  practiceKeys: string[][] = []
  followKeys: string[] = []
  superKeys = ['T', 'I']
  pauseHint = 'ESC'
  energyScale = 1
  private hud = new FightHud()
  fight(m: Match, time: number, fraction: number) {
    if (!m.freeze && (m.halfStep || m.slow % 2 === 1)) fraction = (fraction + Number(m.halfStep)) * 0.5
    const elapsed = Math.max(0, time - this.previous)
    this.presentation.sample(m, fraction, elapsed, this.debug)
    const dt = clamp((elapsed * R.hz) / 1000, 0, 3)
    this.previous = time
    for (const p of m.players) this.life[p.id] = Math.max(this.life[p.id] - dt * 7, p.hp)
    const flashing = this.flash > 0 && this.flashes
    this.flash = Math.max(0, this.flash - dt)
    let alive = 0
    for (const p of this.particles) {
      p.ttl -= dt
      if (p.ttl <= 0) {
        this.spare.push(p)
        continue
      }
      p.x += p.vx * dt
      p.y += (p.vy + 0.09 * dt) * dt
      p.vy += 0.18 * dt
      this.particles[alive++] = p
    }
    this.particles.length = alive
    if (this.landings.length) {
      let count = 0
      for (const cloud of this.landings) if ((cloud.age += dt) < 18) this.landings[count++] = cloud
      this.landings.length = count
    }
    const c = this.c
    // Keep counters moving during the wipe, but skip the fully obscured fight.
    if (!this.debug && m.finale && revealAmount(m.finale.age + fraction, m.finale.length) === 1) {
      finale(c, this.art, m, m.finale, fraction, this.shake, this.flashes)
      return
    }
    c.save()
    if (!this.debug) this.impact.camera.apply(c, fraction)
    const mix = this.venue.update(m, dt)
    // Keep the preview's phase on entry and exclude pauses from the local clock.
    this.sceneTime = this.sceneTime ? this.sceneTime + (dt * 1000) / R.hz : time
    this.backdrop(this.sceneTime, true, mix)
    if (this.arena.ambient !== false && !this.reducedMotion.matches)
      this.venue.draw(c, this.arena.image, this.sceneTime, mix, this.flashes)
    if (this.arena.ambient !== false && this.arena.image === 'malpica') {
      // Separate the fighters from the crowd without dimming the dance floor.
      if (!this.shade) {
        const shade = c.createLinearGradient(0, 76, 0, 278)
        shade.addColorStop(0, '#10082500')
        shade.addColorStop(0.52, '#10082570')
        shade.addColorStop(0.82, '#10082570')
        shade.addColorStop(1, '#10082500')
        this.shade = shade
      }
      c.fillStyle = this.shade
      c.fillRect(this.left, 76, this.width, 202)
    }
    // The street actors have their own lighting, between the crowd and the fighters.
    if (this.arena.ambient !== false && !this.debug && !this.reducedMotion.matches && !m.finale) {
      this.street.advance(m.phase === 'playing' && !m.freeze ? dt / R.hz : 0, m.round)
      this.street.draw(c, this.art.street, this.arena.image, mix, this.flashes)
    }
    if (m.phase === 'intro' && m.age < 89 && !this.debug) {
      c.restore()
      this.rect(this.left, 0, this.width, 18, ink)
      this.rect(this.left, 317, this.width, 43, ink)
      roundIntro(c, m, this.arena)
      for (const p of m.players) {
        if (p.profile.sprites) paintFighter(c, this.art, m, p, fraction)
        else entrance(c, this.art, m, p, m.age + fraction)
      }
      for (const p of m.players) this.text(p.profile.name.toUpperCase(), p.x, 353, 10, p.style.color)
      return
    }
    if (!this.debug) atmosphere(c, m, time * 0.06, this.shake)
    if (m.slow && !this.debug && !this.reducedMotion.matches) {
      c.save()
      c.globalAlpha = 0.26 * Math.min(m.slow / 8, 1)
      this.rect(this.left, 0, this.width, R.height, '#200942')
      c.restore()
    }
    const casting = Number(isCasting(m.players[0])) + Number(isCasting(m.players[1]))
    if (casting) this.rect(this.left, 0, this.width, 360, '#140433ab')
    for (const p of m.players) {
      const visual = this.presentation.players[p.id]
      c.fillStyle = '#160f2799'
      c.beginPath()
      c.ellipse(visual.x, R.ground, 54 - (R.ground - visual.y) / 6, 7, 0, 0, Math.PI * 2)
      c.fill()
    }
    if (!this.debug) {
      for (const cloud of this.landings) drawDust(c, this.arena.image, cloud)
      this.impact.trails(c, this.art, fraction)
    }
    // Keep the attacking hand or bucket visible at contact.
    const lead = m.players[0]
    const front =
      (lead.profile.ability === 'patience' ||
        lead.profile.ability === 'diesel' ||
        (lead.action?.key === 'ram' && lead.profile.rig === 'fede') ||
        lead.profile.ability === 'patent') &&
      (lead.action?.lastHit ?? -1) >= 0
    for (let i = 0; i < 2; i++) {
      const p = m.players[front ? 1 - i : i]
      c.save()
      // Interpolate drawing only. Debug boxes stay at the simulated coordinates.
      const visual = this.presentation.players[p.id]
      c.translate(visual.x - p.x, visual.y - p.y)
      this.drawPlayer(p, m, fraction)
      c.restore()
    }
    for (const s of m.shots) {
      c.save()
      const lag = m.freeze || this.debug ? 0 : 1 - fraction
      const life = s.life + lag
      // The seated AJ launches from lower down. The tissue rises to its normal
      // flight path over the first few ticks, without changing collision timing.
      const projectile = m.players[s.owner].moves.slipper.pose
      const sneeze = projectile === 'sneeze'
      const lift = sneeze && !this.debug ? clamp(1 - (R.throwLife - s.life - lag) / 6, 0, 1) ** 2 : 0
      c.translate(s.x - lag * s.dx - Math.sign(s.dx) * 24 * lift, s.y + 31 * lift)
      const spec = m.fighters[s.owner].sprites
      if (spec) {
        c.scale(Math.sign(s.dx), 1)
        this.glow(0, 0, 22, spec.accent + 'b0')
        if (spec.projectile) c.drawImage(this.art[spec.projectile], -20, -20, 40, 40)
        else {
          this.rect(-18, -5, 26, 10, spec.accent)
          this.rect(-6, -8, 14, 16, '#fffada')
        }
        c.restore()
        continue
      }
      if (projectile === 'mate') {
        c.scale(Math.sign(s.dx), 1)
        const age = Math.ceil(R.width / Math.abs(s.dx)) - s.life - lag
        for (let j = 0; j < 6; j++) {
          const d = (age * 4 + j * 8) % 48
          if (d < age * 5)
            this.rect(-10 - d, -4 - 9 * Math.sin(d / 14) + j, 6, 2, j % 2 ? '#7dddff' : '#fff5db')
        }
        c.rotate(Math.sin(age * 0.22) * 0.25)
        stamp(c, 'mate', 0, -4, 2)
        c.restore()
        continue
      }
      if (projectile === 'toaster') {
        c.scale(Math.sign(s.dx), 1)
        this.glow(0, 0, 20, '#ffb31899')
        toast(c, Math.ceil(R.width / Math.abs(s.dx)) - s.life - lag)
        c.restore()
        continue
      }
      if (projectile === 'smokeRing') {
        c.scale(Math.sign(s.dx), 1)
        rings(c, life)
        c.restore()
        continue
      }
      if (projectile === 'finger') {
        c.scale(Math.sign(s.dx), 1)
        this.glow(0, 0, 22, '#ffb818bd')
        this.rect(-37, -2, 37, 5, '#ff6322')
        this.rect(-26, -1, 26, 2, '#fff5b6')
        this.rect(-22, -7, 14, 2, gold)
        this.rect(-28, 6, 16, 2, gold)
        stamp(c, 'spark', 0, 0, 1.8)
        c.restore()
        continue
      }
      if (projectile === 'launch') {
        c.scale(Math.sign(s.dx), 1)
        if (s.diveAge !== undefined) {
          const alt = droneAltitude(s.diveAge - lag)
          c.translate(0, R.ground - alt - s.y)
          if (alt < 40) {
            for (let j = 0; j < 4; j++) {
              const u = ((s.diveAge - lag + j * 3) % 12) / 12
              this.rect(-10 - u * 36, alt - 3 - 10 * u, 7 - u * 5, 2, '#ffc364')
            }
          }
          c.rotate(Math.atan2(droneAltitude(s.diveAge - 1) - droneAltitude(s.diveAge), Math.abs(s.dx)))
        }
        this.glow(0, 0, 23, s.diveAge !== undefined ? '#ff723dde' : '#4efdebaa')
        for (let i = 0; i < 3; i++) this.rect(-35 - ((life + i * 3) % 11), -6 + i * 5, 14, 1, '#eefffc')
        drone(c, life)
        c.restore()
        continue
      }
      if (projectile === 'paperPlane') {
        c.scale(Math.sign(s.dx), 1)
        this.glow(0, 0, 25, '#68ecff88')
        for (let i = 0; i < 3; i++) this.rect(-32 - ((life + 3 * i) % 9), -6 + i * 6, 12, 1.5, '#fff7de')
        c.beginPath()
        c.moveTo(-16, -7)
        c.lineTo(17, -3)
        c.lineTo(-12, 8)
        c.lineTo(-6, 0)
        c.closePath()
        c.lineJoin = 'round'
        c.lineWidth = 3
        c.strokeStyle = ink
        c.stroke()
        c.fillStyle = '#fff'
        c.fill()
        c.beginPath()
        c.moveTo(-6, 0)
        c.lineTo(15, -3)
        c.lineTo(-12, 8)
        c.fillStyle = '#9babe5'
        c.fill()
        this.rect(-5, -4, 5, 2, '#ed2441')
        c.restore()
        continue
      }
      if (projectile === 'toss') {
        const limited = s.sideBAge !== undefined
        const age = limited ? s.sideBAge! - lag : Math.ceil(R.width / Math.abs(s.dx)) - life
        c.scale(Math.sign(s.dx), 1)
        this.glow(0, 0, 26, limited ? '#ff8b267a' : '#48ffda77')
        recordShot(c, age, limited)
        c.restore()
        continue
      }
      if (projectile === 'puff') {
        c.scale(Math.sign(s.dx), 1)
        this.glow(0, 0, 23, '#6dff9dc9')
        for (let j = 5; j >= 0; j--) {
          const x = 4 - 6 * j
          const y = Math.round(Math.sin(life / 4 + j) * 4)
          const r = 9 - j
          c.globalAlpha = 1 - j * 0.15
          this.rect(x - r, y - r + 3, r * 2, r * 2 - 6, '#154636')
          this.rect(x - r + 3, y - r, r * 2 - 6, r * 2, '#154636')
          this.rect(x - r + 2, y - r + 4, r * 2 - 4, r * 2 - 8, '#62ed89')
          this.rect(x - r + 4, y - r + 2, r * 2 - 8, r * 2 - 4, '#aaffac')
          this.rect(x, y - r + 2, 3, 3, '#fff')
        }
        c.globalAlpha = 1
        stamp(c, 'leaf', 2, Math.sin(life / 4) * 2, 1.5)
        c.restore()
        continue
      }
      c.rotate(life * 0.42)
      if (sneeze) {
        this.glow(0, 0, 20, '#a8fffbc4')
        this.rect(-10, -8, 20, 16, ink)
        this.rect(-7, -11, 14, 22, ink)
        this.rect(-8, -6, 16, 12, 'white')
        this.rect(-5, -9, 10, 18, '#fffceb')
        this.rect(-4, -2, 6, 6, '#aebadd')
        this.rect(2, -5, 4, 4, '#accce9')
        c.restore()
        continue
      }
      c.restore()
    }
    for (const p of this.particles) this.rect(p.x, p.y, Math.max(1, p.ttl / 3), 2, p.color)
    if (!this.debug) this.debris.draw(c, dt)
    this.impact.draw(c, this.flashes, fraction)
    if (flashing) this.rect(this.left, 0, this.width, 360, '#fff6')
    c.restore()
    this.hud.draw(
      c,
      m,
      this.art,
      this.arena,
      this.life,
      this.practiceKeys,
      this.followKeys,
      this.superKeys,
      this.pauseHint,
      !!casting && !this.debug,
      fraction,
      this.energyScale,
    )
    if (!this.debug && casting)
      for (const p of m.players) {
        if (!isCasting(p)) continue
        c.save()
        if (casting === 2) {
          c.translate(p.face === 1 ? 0 : 160, p.id * 159 - 32)
          c.scale(0.75, 0.68)
        }
        intro(c, this.art, p, R.freezeSuper - m.freeze + fraction, casting === 2 ? 640 : this.width)
        c.restore()
      }
    if (!this.debug && m.finale && !m.freeze)
      finale(c, this.art, m, m.finale, fraction, this.shake, this.flashes)
  }
}
