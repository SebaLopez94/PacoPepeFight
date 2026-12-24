import { paintCue } from '../ultimates/effects.ts'
import { drawObjects, stageMoment, stageSpace, transformActor } from '../ultimates/choreography.ts'
import { UltimateDirector } from '../ultimates/director.ts'
import { paintFighter } from '../animation/atlas.ts'
import { FightHud, roundIntro } from './hud.ts'
import { sprite } from '../animation/animation.ts'
import { FightParticles } from './effects/fight-particles.ts'
import { atmosphere } from './effects/trip.ts'
import { arenas, rules as R, clamp } from '../core/content.ts'
import { Debris } from '../animation/wear.ts'
import { StagePainter } from './stages/stage-painter.ts'
import { finale, intro, revealAmount } from './effects/cinema.ts'
import { ImpactFX } from './effects/impact.ts'
import { Presentation, TouchCamera } from './presentation.ts'
import { entrance } from './effects/entrances.ts'
import type { Settings, Profile } from '../core/content.ts'
import type { Fighter, Match } from '../combat/combat.ts'
import { CanvasPainter, ink } from './canvas-painter.ts'
import type { Art } from './canvas-painter.ts'
import { FighterPainter } from './fighter-painter.ts'
import { drawProjectiles } from './projectile-painter.ts'
import { drawExchange } from './duel-painter.ts'

const isCasting = (p: Fighter) => p.action?.key === 'super' && p.action.age === 0
export class Renderer {
  arena: (typeof arenas)[number] = arenas[1]
  c: CanvasRenderingContext2D
  art: Art
  settings: Settings
  private ultimates = new UltimateDirector()
  private particles = new FightParticles()
  private paint: CanvasPainter
  private fighters: FighterPainter
  presentation = new Presentation()
  debug = false

  private debris = new Debris()
  private impact = new ImpactFX()
  private stage: StagePainter
  readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private get shake() {
    return this.settings.shake && !this.reducedMotion.matches
  }
  get flashes() {
    return this.settings.flashes && !this.reducedMotion.matches
  }
  private previous = 0
  get width() {
    return this.c.canvas.width / 2
  }
  get left() {
    return (R.width - this.width) / 2
  }
  private life = [R.life, R.life]

  prepare(pair: Profile[]) {
    return this.fighters.prepare(pair)
  }
  reset() {
    this.hud = new FightHud()
    this.debris = new Debris()
    this.impact = new ImpactFX()
    this.stage = new StagePainter(this.paint)
    this.life = [R.life, R.life]
    this.presentation = new Presentation()
    this.particles.reset()
    this.ultimates.reset()
    this.previous = 0
  }
  constructor(canvas: HTMLCanvasElement, art: Art, settings: Settings) {
    this.c = canvas.getContext('2d', { alpha: false })!
    this.art = art
    this.paint = new CanvasPainter(this.c, art)
    this.fighters = new FighterPainter(this.paint)
    this.stage = new StagePainter(this.paint)
    this.settings = settings
    this.c.scale(2, 2)
  }
  resize(wing: number) {
    if (this.width === R.width + wing) return false
    this.c.canvas.width = (R.width + wing) * 2
    this.c.setTransform(2, 0, 0, 2, wing, 0)
    return true
  }
  redrawPaused(m: Match, fraction: number) {
    this.fight(m, this.previous, fraction)
  }
  backdrop(time: number, arena: boolean, mix = 0) {
    this.stage.backdrop(this, time, arena, mix)
  }
  resultsBackdrop() {
    this.stage.results(this)
  }
  effects(m: Match) {
    this.ultimates.tick(m)
    this.stage.confirm(m)
    this.impact.tick(m, sprite, this.shake, !this.reducedMotion.matches)
    if (!this.reducedMotion.matches) this.debris.hit(m)
    this.particles.emit(m)
  }
  practiceKeys: string[][] = []
  followKeys: string[] = []
  superKeys = ['T', 'I']
  pauseHint = 'ESC'
  private energyScale = 1
  private touchHalf = 0
  private touchCamera = new TouchCamera()
  setTouchArea(half: number) {
    this.touchHalf = half
    this.energyScale = half > 0 ? Math.min(1, half / 320) : 1
    this.touchCamera = new TouchCamera()
  }
  private hud = new FightHud()
  fight(m: Match, time: number, fraction: number) {
    if (!m.freeze && (m.halfStep || m.slow % 2 === 1)) fraction = (fraction + Number(m.halfStep)) * 0.5
    const elapsed = Math.max(0, time - this.previous)
    this.presentation.sample(m, fraction, elapsed, this.debug)
    const dt = clamp((elapsed * R.hz) / 1000, 0, 3)
    this.previous = time
    for (const p of m.players) this.life[p.id] = Math.max(this.life[p.id] - dt * 7, p.hp)
    const flashing = this.particles.advance(dt) && this.flashes
    const c = this.c
    // Keep counters moving during the wipe, but skip the fully obscured fight.
    if (!this.debug && m.finale && revealAmount(m.finale.age + fraction, m.finale.length) === 1) {
      finale(c, this.art, m, m.finale, fraction, this.shake, this.flashes, this.reducedMotion.matches)
      return
    }
    c.save()
    let pullback = 1
    if (this.touchHalf > 0 && !this.debug && m.phase !== 'intro') {
      const [a, b] = this.presentation.players
      const { zoom, shift } = this.touchCamera.frame(
        a.x,
        b.x,
        this.touchHalf,
        this.width,
        elapsed,
        this.reducedMotion.matches,
      )
      c.translate(shift, 0)
      // The distant scenery stays full bleed when the fighters move apart.
      // Keep both layers anchored to the floor to avoid moving their feet.
      if (zoom < 1) pullback = zoom
      else {
        c.translate(320 * (1 - zoom), R.ground * (1 - zoom))
        c.scale(zoom, zoom)
      }
    }
    if (!this.debug) this.impact.camera.apply(c, fraction)
    this.stage.fight(this, m, time, dt)
    if (pullback < 1) {
      c.translate(320 * (1 - pullback), R.ground * (1 - pullback))
      c.scale(pullback, pullback)
    }
    if (m.phase === 'intro' && m.age < 89 && !this.debug) {
      c.restore()
      this.paint.rect(this.left, 0, this.width, 18, ink)
      this.paint.rect(this.left, 317, this.width, 43, ink)
      roundIntro(c, m, this.arena)
      for (const p of m.players) {
        if (p.profile.sprites) paintFighter(c, this.art, m, p, fraction)
        else entrance(c, this.art, m, p, m.age + fraction)
      }
      for (const p of m.players)
        this.paint.text(p.profile.name.toUpperCase(), p.x, 353, 10, p.style.color)
      return
    }
    if (!this.debug) atmosphere(c, m, time * 0.06, this.shake)
    if (m.slow && !this.debug && !this.reducedMotion.matches) {
      c.save()
      c.globalAlpha = 0.26 * Math.min(m.slow / 8, 1)
      this.paint.rect(this.left, 0, this.width, R.height, '#200942')
      c.restore()
    }
    const casting = Number(isCasting(m.players[0])) + Number(isCasting(m.players[1]))
    if (!this.debug)
      this.ultimates.stage(c, this.art, m, fraction, this.flashes, this.reducedMotion.matches)
    if (
      casting &&
      m.players.some((p) => isCasting(p) && p.profile.ultimate.cues.activation.includes('darken'))
    )
      this.paint.rect(this.left, 0, this.width, 360, '#140433ab')
    for (const p of m.players) {
      const visual = this.presentation.players[p.id]
      c.fillStyle = '#160f2799'
      c.beginPath()
      c.ellipse(visual.x, R.ground, 54 - (R.ground - visual.y) / 6, 7, 0, 0, Math.PI * 2)
      c.fill()
    }
    if (!this.debug) {
      this.particles.drawLandings(c, this.arena.image)
      this.impact.trails(c, this.art, fraction)
      this.ultimates.objects(c, this.art, m, fraction, this.reducedMotion.matches, 'back')
    }
    // Keep the attacking hand or bucket visible at contact.
    const lead = m.players[0]
    const front = m.grip
      ? m.grip.owner === 0
      : (lead.profile.ability === 'patience' ||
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
      const moment = !this.debug && !m.clash && !m.finale && stageMoment(p, m.freeze ? 0 : fraction)
      if (
        !moment ||
        !transformActor(
          c,
          this.art,
          moment.actions,
          moment.t,
          p.x,
          p.y - 85,
          p.face,
          170,
          this.reducedMotion.matches,
        )
      )
        this.fighters.draw(p, m, fraction, this.arena, this.stage.light, this.debug)
      c.restore()
    }
    if (!this.debug)
      this.ultimates.objects(c, this.art, m, fraction, this.reducedMotion.matches, 'front')
    drawProjectiles(this.paint, m, fraction, this.debug)
    this.particles.drawSparks(this.paint)
    if (!this.debug) this.debris.draw(c, dt)
    this.impact.draw(c, this.flashes, fraction)
    if (!this.debug && !this.reducedMotion.matches)
      this.ultimates.contacts(c, this.art, m, fraction, this.flashes)
    if (flashing) this.paint.rect(this.left, 0, this.width, 360, '#fff6')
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
        const t = R.freezeSuper - m.freeze + fraction
        const introObjects = p.profile.ultimate.choreography?.activation
        const space = introObjects && stageSpace(m, p, 320, 180)
        if (space) drawObjects(c, this.art, introObjects, t, space, 'back', this.reducedMotion.matches)
        if (p.profile.ultimate.cues.activation.includes('portraitCutIn'))
          intro(c, this.art, p, t, casting === 2 ? 640 : this.width)
        if (!this.reducedMotion.matches)
          paintCue(c, this.art, m, p, 'activation', 320, 180, t, this.flashes)
        if (space) drawObjects(c, this.art, introObjects, t, space, 'front', this.reducedMotion.matches)
        c.restore()
      }
    if (!this.debug && m.finale && !m.freeze)
      finale(c, this.art, m, m.finale, fraction, this.shake, this.flashes, this.reducedMotion.matches)
    if (!this.debug && (m.grip || m.clash))
      drawExchange(c, m, this.art, this.superKeys, this.width, fraction, this.reducedMotion.matches)
  }
}
