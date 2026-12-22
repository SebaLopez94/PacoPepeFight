import { rules, type Settings } from '../core/content.ts'
import type { Effect } from '../combat/combat.ts'
import { Instruments } from './instruments.ts'
import { Music, type Mix, type Track } from './music.ts'

export class Sound {
  private ctx?: AudioContext
  private fx?: GainNode
  private song?: GainNode
  private noise?: AudioBuffer
  private instruments = new Instruments()
  private music?: Music
  private duck?: GainNode
  private lastMove = -1
  private suspended = false
  private riff = 0
  private track: Track = 'menu'
  private surfAt = 0
  private ambience?: GainNode
  settings: Settings
  constructor(settings: Settings) {
    this.settings = settings
  }
  unlock() {
    if (!window.AudioContext) return
    this.suspended = false
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }))
      this.fx = ctx.createGain()
      this.song = ctx.createGain()
      this.duck = ctx.createGain()
      this.duck.connect(this.song)
      this.music = new Music(this.duck, this.instruments)
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -11
      limiter.knee.value = 6
      limiter.ratio.value = 12
      limiter.attack.value = 0.001
      limiter.release.value = 0.15
      this.fx.connect(limiter)
      this.song.connect(limiter)
      // Catch simultaneous transients at maximum volume without changing quieter samples.
      const peak = ctx.createWaveShaper()
      peak.curve = Float32Array.from({ length: 1025 }, (_, i) => {
        const x = i / 512 - 1
        return Math.abs(x) <= 0.74
          ? x
          : Math.sign(x) * (0.74 + 0.2 * Math.tanh((Math.abs(x) - 0.74) / 0.2))
      })
      limiter.connect(peak).connect(ctx.destination)
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const sample = this.noise.getChannelData(0)
      for (let i = 0; i < sample.length; i++) sample[i] = Math.random() * 2 - 1
      this.sync(true)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }
  sync(initial = false) {
    if (!this.fx || !this.song || !this.ctx) return
    const s = this.settings,
      master = s.mute ? 0 : s.sound / 100
    for (const [bus, level] of [
      [this.fx, s.effects],
      [this.song, s.music],
    ] as const) {
      const target = (master * level) / 100
      if (initial) bus.gain.value = target
      else bus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.008)
    }
  }
  suspend() {
    this.suspended = true
    void this.ctx?.suspend()
  }
  private tone(
    bus: AudioNode,
    at: number,
    pitch: number,
    end: number,
    length: number,
    volume: number,
    type: OscillatorType | 'noise',
  ) {
    const c = this.ctx!,
      amp = c.createGain()
    amp.gain.setValueAtTime(0.0001, at)
    amp.gain.linearRampToValueAtTime(volume, at + 0.006)
    amp.gain.exponentialRampToValueAtTime(0.0001, at + length)
    amp.connect(bus)
    if (type === 'noise') {
      const source = c.createBufferSource(),
        filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(pitch, at)
      if (end > 1) filter.frequency.exponentialRampToValueAtTime(end, at + length)
      source.buffer = this.noise!
      source.connect(filter)
      filter.connect(amp)
      source.start(at, Math.random() * 0.28)
      source.stop(at + length)
    } else {
      const osc = c.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(pitch, at)
      osc.frequency.exponentialRampToValueAtTime(end, at + length)
      osc.connect(amp)
      osc.start(at)
      osc.stop(at + length)
    }
  }
  // An arcade voice made from a lip closure, rounded vowel and nasal tail.
  private boom(bus: AudioNode, now: number, duration: number) {
    const ctx = this.ctx!
    const voice = ctx.createOscillator()
    voice.type = 'sawtooth'
    voice.frequency.setValueAtTime(116, now)
    voice.frequency.linearRampToValueAtTime(185, now + 0.048)
    voice.frequency.exponentialRampToValueAtTime(82, now + duration)
    for (const [vowel, nasal, level] of [
      [490, 260, 0.48],
      [920, 730, 0.28],
      [2600, 1600, 0.12],
    ]) {
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.Q.value = 4
      band.frequency.setValueAtTime(vowel, now)
      band.frequency.linearRampToValueAtTime(vowel * 0.85, now + duration * 0.67)
      band.frequency.linearRampToValueAtTime(nasal, now + duration * 0.78)
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(level, now + 0.037)
      gain.gain.linearRampToValueAtTime(level * 0.85, now + duration * 0.66)
      gain.gain.linearRampToValueAtTime(nasal === 260 ? 0.38 : 0.01, now + duration * 0.8)
      gain.gain.linearRampToValueAtTime(0, now + duration)
      voice.connect(band).connect(gain).connect(bus)
    }
    voice.start(now)
    voice.stop(now + duration)
    this.tone(bus, now, 690, 130, 0.071, 0.48, 'noise')
    this.tone(bus, now, 142, 39, 0.43, 0.44, 'sine')
  }
  private accent(now: number, gain: number, hold: number) {
    const level = this.duck!.gain
    level.cancelScheduledValues(now)
    level.setTargetAtTime(gain, now, 0.009)
    level.setTargetAtTime(1, now + hold, 0.13)
  }
  play(
    name: Effect['kind'] | 'move' | 'back' | 'ok',
    force = 0.7,
    attack = '',
    fighter = '',
    event?: Effect,
  ) {
    const s = this.settings
    if (
      !this.ctx ||
      !this.fx ||
      !s.effects ||
      !s.sound ||
      s.mute ||
      this.suspended ||
      this.ctx.state === 'closed'
    )
      return
    const now = this.ctx.currentTime
    let bus: AudioNode = this.fx
    if (event && name !== 'start' && name !== 'finish' && this.ctx.createStereoPanner) {
      const position = this.ctx.createStereoPanner()
      position.pan.value = Math.max(-0.55, Math.min(0.55, (event.x / rules.width - 0.5) * 1.1))
      position.connect(this.fx)
      bus = position
    }
    const fx = (sample: string, level: number, rate = 1, delay = 0, duration = Infinity) =>
      this.instruments.sample(bus, now + delay, sample, level, rate, duration)
    const take = (key: string, count = 3) => this.instruments.vary(key, count)
    const pitch = 0.964 + Math.random() * 0.072
    const step = () => take(this.track === 'islantilla' ? 'sand' : 'sole', 2)
    if (name === 'move' || name === 'ok' || name === 'back') {
      if (name === 'move') {
        if (now - this.lastMove < 0.045) return
        this.lastMove = now
        fx('move', 0.24, pitch)
      } else {
        fx(name === 'ok' ? 'select' : 'back', 0.29, name === 'ok' ? 1.08 : 0.79)
        if (name === 'ok') fx('coin', 0.18, 1.08, 0.034)
      }
      return
    }
    if (name === 'start' || name === 'finish') {
      const start = name === 'start'
      this.accent(now, start ? 0.44 : 0.27, start ? 0.44 : 0.69)
      fx('bell', start ? 0.32 : 0.41, start ? 1.45 : 1.14)
      if (start) fx('fight', 0.82, 1, 0.028)
      else {
        fx('bell', 0.28, 1.14, 0.176)
        fx('bell', 0.21, 1.14, 0.36)
        fx('cheer', 0.43, pitch, 0.095)
        if (this.track === 'colombinas') fx('firework', 0.29, 0.94, 0.33)
      }
      return
    }
    if (name === 'super' || name === 'climax') {
      this.accent(now, 0.34, 0.48)
      fx('swish', 0.38, name === 'super' ? 0.55 : 0.78)
    }
    if (name === 'record') {
      fx('page', 0.54, 1.3)
      fx('blade', 0.33, 0.79, 0.07)
      fx('swing1', 0.27, 0.85, 0.155)
      return
    }
    if (name === 'evade' || name === 'feint' || name === 'grip') {
      fx(name === 'grip' ? 'latch' : 'swish', .32, name === 'evade' ? 1.24 : .88)
      return
    }
    if (name === 'collide' || name === 'tech' || name === 'clash') {
      fx('clank', .46, name === 'collide' ? 1.4 : .82)
      fx('blade', .32, .9, .04)
      if (name === 'clash') this.accent(now, .65, .6)
      return
    }
    if (name === 'clashCue') {
      fx('bell', .55, 1.35)
      return
    }
    if (name === 'break' || name === 'wall' || name === 'shatter' || name === 'clashResult') {
      fx('heavy4',0.61,name==='wall' ? .74 : 1.12)
      fx('clank',0.33,.75,.03)
      fx('fall1',0.35,.8,.075)
      return
    }
    if (name === 'cancel' || name === 'charged' || name === 'perfect') {
      fx('blade',0.33,name==='cancel' ? 1.35 : .72)
      if (name==='perfect') {
        this.accent(now,0.52,0.34)
        fx('bell',0.45,0.79,.04)
      } else if(name==='charged') fx('latch',.4,1.12)
      return
    }
    if (name === 'cabaret') {
      const note = [62, 65, 69, 72, 74][force] ?? 62
      this.instruments.play(bus, now, 'brass', 0.37, note, force === 4 ? 0.36 : 0.14)
      fx(force % 2 ? 'tamb' : 'conga', 0.3, 0.9 + force * 0.06)
      if (force === 4) fx('snare', 0.35)
      return
    }
    if (name === 'groove') {
      const note = [45, 52, 55, 54, 40][force] ?? 45
      this.instruments.play(bus, now, 'bass', 0.58, note, 0.26)
      this.instruments.play(bus, now + 0.012, 'electric', 0.31, note + 12, 0.3)
      if (force === 4) this.instruments.play(bus, now, 'kick', 0.4, 34)
      return
    }
    if (name === 'brew' || name === 'sip' || name === 'pour') {
      fx(name === 'sip' ? 'gulp' : name, name === 'sip' ? 0.61 : 0.51, pitch)
      fx('cup', 0.16, pitch * 1.12, name === 'sip' ? 0.29 : 0.054)
      return
    }
    if (name === 'kickDrum') {
      this.instruments.play(bus, now, 'stomp', 0.58, 37)
      fx('tamb', 0.24, 1.1, 0.12, 0.17)
      return
    }
    if (name === 'hydraulic') {
      fx('clank', 0.42, 0.65)
      fx('latch', 0.29, 0.69, 0.08)
      fx('tin', 0.21, 0.66, 0.21)
      return
    }
    if (name === 'boom') return this.boom(bus, now, 0.48)
    if (name === 'snap') {
      fx('snap', 0.46, 1.18 * pitch)
      fx('move', 0.35, 0.86, 0.025)
      return
    }
    if (name === 'voiceNote') {
      this.tone(bus, now, 830, 820, 0.11, 0.16, 'sine')
      this.tone(bus, now + 0.055, 1245, 1235, 0.15, 0.12, 'sine')
      return
    }
    if (name === 'arrival') {
      fx(step(), 0.42, 0.9)
      fx('sleeve', 0.32, pitch, 0.04)
      fx(step(), 0.29, pitch, 0.16)
      const prop: Record<string, string> = {
        emilio: 'clank',
        aj: 'sniff',
        paco: 'back',
        seba: 'page',
        lazaro: 'select',
        pilar: 'snap',
        churumbel: 'coins',
        coca: 'breath',
        fede: 'cup',
        juan: 'drop',
      }
      fx(prop[fighter] ?? 'drop', 0.27, 1.13, 0.14)
      return
    }
    if (name === 'super') {
      fx('firework', 0.42, 0.81)
      fx('blade', 0.33, 0.58, 0.065)
      fx('body1', 0.42, 0.62, 0.04)
      if (fighter === 'seba') this.play('record', force, attack, fighter, event)
    } else if (name === 'climax') {
      fx('heavy4', 0.58, 0.67)
      fx('firework', 0.53, 0.81, 0.065)
      fx('body3', 0.51, 0.64, 0.018)
      if (fighter === 'emilio') {
        this.play('kickDrum')
        this.play('hydraulic')
      }
      if (fighter === 'aj') this.play('sneeze')
      if (fighter === 'seba') this.play('record')
      if (fighter === 'coca') {
        this.play('trip')
        this.tone(bus, now, 767, 54, 0.78, 0.26, 'triangle')
      }
      if (fighter === 'lazaro') {
        fx('cheer', 0.43, 1.07, 0.04, 1.1)
        fx('coins', 0.38, 1.26, 0.32)
        this.instruments.play(bus, now, 'brass', 0.32, 69, 0.39)
        this.instruments.play(bus, now, 'brass', 0.31, 74, 0.39)
      }
      if (fighter === 'pilar') this.play('bell')
      if (fighter === 'churumbel') this.boom(bus, now, 0.79)
    } else if (name === 'drone') {
      for (const hz of [145, 153, 295]) this.tone(bus, now, hz, hz * 2.7, 0.37, 0.056, 'triangle')
      this.tone(bus, now, 530, 1950, 0.3, 0.1, 'noise')
    } else if (name === 'boarding') {
      this.tone(bus, now, 990, 988, 0.175, 0.1, 'sine')
      this.tone(bus, now + 0.095, 742, 740, 0.25, 0.085, 'sine')
    } else if (name === 'bell') {
      fx('bell', 0.41, 1.78)
      fx('bell', 0.28, 1.78, 0.16)
    } else if (name === 'chalk') {
      fx('page', 0.35, 1.44)
      fx('move', 0.34, 1.7)
    } else if (name === 'smoke') {
      fx('breath', 0.55, 1.28)
      fx('sleeve', 0.22, 0.72)
    } else if (name === 'trip') {
      for (const [i, n] of [196, 294, 370, 587].entries())
        this.tone(bus, now + 0.062 * i, n * 0.67, n * 1.12, 0.43, 0.115, 'sine')
      this.tone(bus, now, 420, 1450, 0.28, 0.21, 'noise')
    } else if (name === 'sniff' || name === 'sneeze') {
      fx(name, name === 'sniff' ? 0.52 : 0.69, pitch)
    } else if (name === 'signature') {
      fx('coins', 0.42, 1.23)
    } else if (name === 'guitar') {
      const note = [45, 48, 50, 52, 57][this.riff++ % 5]
      for (const interval of [0, 7, 12])
        this.instruments.play(bus, now + interval * 0.0018, 'electric', 0.35, note + interval, 0.39)
    } else if (name === 'hit') {
      const weight = Math.min(force, 1.35)
      const body = attack === 'ram' || attack === 'grab'
      const foot = attack === 'kick' || attack === 'heavy'
      const rate = pitch * (body ? 0.87 : foot ? 0.91 : event?.low ? 0.95 : 1)
      const family = weight > 0.86 ? 'heavy' : weight > 0.48 ? 'punch' : 'jab'
      fx(take(family, 4), 0.46 + 0.13 * weight, rate * (family === 'jab' ? 1.13 : 1))
      fx(take('body'), (body ? 0.36 : 0.2) + weight * 0.18, rate * (1.12 - weight * 0.26), 0.003)
      if (weight > 0.68) this.accent(now, weight > 1 ? 0.49 : 0.71, 0.105)
      if (event?.counter) fx('snap', 0.39, 1.13, 0.008)
      if (fighter === 'paco') fx('clank', 0.18, 1.25, 0.04)
      if (fighter === 'juan') fx('snap', 0.27, 0.95)
      if (attack === 'upper') fx('swish', 0.26, 0.84, 0.03)
    } else if (name === 'block') {
      fx(take('block'), 0.44 + force * 0.23, pitch)
      fx('drop', 0.33, pitch * 1.12, 0.014)
      fx('sleeve', 0.26, pitch, 0.024)
    } else if (name === 'takeoff') {
      fx(step(), 0.39 * force, pitch)
      fx('sleeve', 0.3 * force, pitch, 0.027)
    } else if (name === 'land') {
      if (attack) {
        fx(take('fall'), 0.56 * force, pitch * 0.91)
        fx(take('body'), 0.49 * force, pitch * 0.76, 0.008)
        fx('scuff', 0.3 * force, pitch, attack === 'upper' ? 0.103 : 0.077)
      } else {
        fx(step(), 0.45 * force, pitch)
        fx('scuff', 0.34 * force, pitch * 0.94, 0.028)
      }
    } else if (name === 'swing' || name === 'throw') {
      fx(take('swing'), 0.21 + 0.15 * force, pitch * (1.19 - 0.38 * force))
      fx('sleeve', 0.17 + 0.12 * force, pitch, 0.012)
      if (name === 'throw') fx('swish', 0.27, 0.88, 0.04)
    } else if (name === 'coin' || name === 'profit') {
      fx(name === 'coin' ? 'coin' : 'coins', 0.51, pitch)
    } else {
      const notes: Record<string, number[]> = {
        goal: [659, 784, 1046],
        level: [523, 659, 784, 1046, 1568],
      }
      notes[name]?.forEach((f, i) =>
        this.instruments.play(bus, now + i * 0.077, 'steel', 0.21, 69 + 12 * Math.log2(f / 440), 0.33),
      )
    }
  }
  update(track: Track = 'menu', mix: Mix = 'normal') {
    const s = this.settings
    if (this.ctx?.state !== 'running' || this.suspended) return
    const now = this.ctx.currentTime
    if (track !== this.track) {
      this.ambience?.gain.setTargetAtTime(0, now, 0.07)
      this.ambience = undefined
      this.track = track
      this.surfAt = now
    }
    if (s.mute || !s.sound) return
    if (track === 'islantilla' && s.effects && mix !== 'pause' && now >= this.surfAt) {
      if (!this.ambience) {
        this.ambience = this.ctx.createGain()
        this.ambience.connect(this.fx!)
      }
      this.instruments.sample(
        this.ambience,
        now,
        'surf',
        0.115,
        0.88 + Math.random() * 0.16,
        Infinity,
        -0.23,
      )
      this.surfAt = now + 7 + Math.random() * 5
    }
    if (s.music) this.music?.update(track, mix)
  }
}
