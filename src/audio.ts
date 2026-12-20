import { rules, type Settings } from './content.ts'
import type { Effect } from './combat.ts'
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
    if (name === 'move' || name === 'ok' || name === 'back') {
      if (name === 'move') {
        if (now - this.lastMove < 0.045) return
        this.lastMove = now
        this.instruments.play(bus, now, 'keys', 0.14, 79, 0.085)
        this.tone(bus, now, 1600, 620, 0.041, 0.11, 'noise')
      } else {
        const notes = name === 'ok' ? [69, 76, 81] : [74, 67]
        notes.forEach((note, i) => this.instruments.play(bus, now + i * 0.052, 'keys', 0.2, note, 0.26))
        this.instruments.play(bus, now, 'conga', 0.14, 57)
      }
      return
    }
    if (name === 'start' || name === 'finish') {
      const start = name === 'start'
      this.accent(now, start ? 0.58 : 0.3, start ? 0.13 : 0.55)
      this.instruments.play(bus, now, 'kick', 0.51, start ? 40 : 33)
      this.instruments.play(bus, now, 'guard', 0.33, start ? 72 : 54)
      const notes = start ? [57, 64, 69] : [62, 57, 53, 50]
      notes.forEach((note, i) => {
        const at = now + (start ? i * 0.062 : 0.09 + i * 0.129)
        this.instruments.play(bus, at, 'brass', 0.29, note, start ? 0.25 : 0.5)
        this.instruments.play(bus, at, 'keys', 0.17, note + 12, 0.5)
      })
      if (!start) this.instruments.play(bus, now + 0.48, 'bass', 0.47, 38)
      return
    }
    if (name === 'super' || name === 'climax') {
      this.accent(now, 0.34, 0.48)
      this.instruments.play(bus, now, 'swish', 0.29, name === 'super' ? 45 : 51)
    }
    if (name === 'record') {
      // Stylus drop and a short backspin.
      this.instruments.play(bus, now, 'swish', 0.26, 65)
      this.instruments.play(bus, now + 0.103, 'swish', 0.16, 56)
      this.tone(bus, now, 3600, 1100, 0.065, 0.22, 'noise')
      this.tone(bus, now + 0.03, 260, 1160, 0.115, 0.115, 'triangle')
      this.tone(bus, now + 0.115, 1300, 140, 0.18, 0.16, 'triangle')
      this.tone(bus, now + 0.045, 520, 5300, 0.22, 0.11, 'noise')
      return
    }
    if (name === 'groove') {
      // One picked bass note per confirmed beat, including on block.
      const hz = [110, 164.81, 196, 185, 82.41][force] ?? 110
      this.tone(bus, now, hz * 1.04, hz, 0.36, 0.33, 'triangle')
      this.tone(bus, now + 0.009, hz * 2, hz * 1.996, 0.27, 0.11, 'sawtooth')
      this.tone(bus, now + 0.01, 4900, 510, 0.09, 0.16, 'noise')
      this.tone(bus, now + 0.065, hz * 3, hz * 3.012, 0.32, 0.115, 'sine')
      if (force === 4) this.tone(bus, now, 196, 39, 0.32, 0.36, 'sine')
      return
    }
    if (name === 'brew' || name === 'sip') {
      const sip = name === 'sip'
      this.tone(bus, now, sip ? 860 : 5400, sip ? 2400 : 1450, 0.26, sip ? 0.15 : 0.31, 'noise')
      for (let j = 0; j < 3; j++)
        this.tone(bus, now + j * 0.046, 360 + j * 88, 660 + j * 150, 0.09, 0.12, 'sine')
      this.tone(bus, now + 0.18, 1920, 1910, 0.33, 0.09, 'sine')
      this.tone(bus, now + 0.182, 2750, 2745, 0.18, 0.05, 'sine')
      return
    }
    if (name === 'kickDrum') {
      this.tone(bus, now, 255, 42, 0.083, 0.46, 'sine')
      this.tone(bus, now + 0.03, 59, 46, 0.31, 0.36, 'sine')
      this.tone(bus, now + 0.035, 93, 48, 0.23, 0.14, 'sawtooth')
      this.tone(bus, now + 0.16, 8700, 4800, 0.095, 0.19, 'noise')
      this.tone(bus, now + 0.16, 100, 92, 0.14, 0.12, 'square')
      return
    }
    if (name === 'hydraulic') {
      this.tone(bus, now, 74, 128, 0.34, 0.12, 'sawtooth')
      this.tone(bus, now, 460, 3100, 0.24, 0.31, 'noise')
      this.tone(bus, now + 0.14, 115, 37, 0.25, 0.38, 'triangle')
      return
    }
    if (name === 'boom') return this.boom(bus, now, 0.48)
    if (name === 'snap') {
      this.tone(bus, now, 1680, 220, 0.11, 0.26, 'triangle')
      this.tone(bus, now, 3320, 710, 0.09, 0.38, 'noise')
      return
    }
    if (name === 'pour') {
      this.tone(bus, now, 2300, 820, 0.22, 0.15, 'noise')
      for (let i = 0; i < 4; i++)
        this.tone(bus, now + 0.043 * i, 350 + i * 87, 870 + i * 95, 0.066, 0.19, 'sine')
      return
    }
    if (name === 'voiceNote') {
      this.tone(bus, now, 830, 820, 0.11, 0.16, 'sine')
      this.tone(bus, now + 0.055, 1245, 1235, 0.15, 0.12, 'sine')
      return
    }
    if (name === 'arrival') {
      const motif: Record<string, number[]> = {
        fede: [392, 523, 659, 587, 523],
        emilio: [932, 932, 466],
        paco: [392, 659, 784, 1319],
        juan: [196, 147],
        aj: [784, 523, 659],
        coca: [330, 415, 494],
        seba: [554, 831, 1108],
        churumbel: [1047, 1568],
        pilar: [1319, 1319],
        lazaro: [165, 247, 330],
      }
      for (const [i, n] of (motif[fighter] ?? [440, 660]).entries())
        this.instruments.play(bus, now + i * 0.082, 'keys', 0.17, 69 + 12 * Math.log2(n / 440), 0.29)
      if (fighter === 'emilio') this.play('hydraulic')
      if (fighter === 'lazaro') this.play('drone')
      if (fighter === 'coca') this.tone(bus, now + 0.25, 340, 122, 0.24, 0.31, 'noise')
      if (fighter === 'pilar') this.play('chalk')
      return
    }
    if (name === 'super') {
      this.tone(bus, now, 80, 31, 0.54, 0.42, 'sine')
      this.tone(bus, now, 490, 7000, 0.3, 0.36, 'noise')
      const notes: Record<string, number[]> = {
        churumbel: [147, 196, 293],
        fede: [392, 523, 659, 784, 1047],
        emilio: [147, 294, 587, 1175],
        paco: [523, 784, 1047, 262],
        juan: [196, 233, 294, 392],
        aj: [780, 780, 988],
        coca: [185, 277, 370, 554],
        seba: [220, 330, 392, 370],
        lazaro: [659, 988, 1319, 988],
        pilar: [1175, 880, 1175],
      }
      for (const [i, n] of (notes[fighter] ?? [220, 330, 440]).entries())
        this.tone(bus, now + i * 0.104, n, n, 0.32, 0.14, fighter === 'aj' ? 'sine' : 'triangle')
    } else if (name === 'climax') {
      this.tone(bus, now, 151, 31, 0.52, 0.65, 'sine')
      this.tone(bus, now, 1950, 90, 0.29, 0.49, 'noise')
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
      if (fighter === 'lazaro') this.play('drone')
      if (fighter === 'pilar') this.play('bell')
      if (fighter === 'churumbel') this.boom(bus, now, 0.79)
    } else if (name === 'drone') {
      for (const hz of [145, 153, 295]) this.tone(bus, now, hz, hz * 2.7, 0.37, 0.056, 'triangle')
      this.tone(bus, now, 530, 1950, 0.3, 0.1, 'noise')
    } else if (name === 'boarding') {
      this.tone(bus, now, 990, 988, 0.175, 0.1, 'sine')
      this.tone(bus, now + 0.095, 742, 740, 0.25, 0.085, 'sine')
    } else if (name === 'bell') {
      for (const delay of [0, 0.15]) {
        this.tone(bus, now + delay, 1175, 1169, 0.45, 0.17, 'sine')
        this.tone(bus, now + delay, 2550, 2542, 0.22, 0.06, 'sine')
      }
    } else if (name === 'chalk') {
      this.tone(bus, now, 3500, 1, 0.09, 0.25, 'noise')
      this.tone(bus, now + 0.05, 1650, 1140, 0.07, 0.05, 'triangle')
    } else if (name === 'smoke') {
      this.tone(bus, now, 840, 1, 0.3, 0.55, 'noise')
      this.tone(bus, now + 0.07, 360, 92, 0.32, 0.18, 'sine')
    } else if (name === 'trip') {
      for (const [i, n] of [196, 294, 370, 587].entries())
        this.tone(bus, now + 0.062 * i, n * 0.67, n * 1.12, 0.43, 0.115, 'sine')
      this.tone(bus, now, 420, 1450, 0.28, 0.21, 'noise')
    } else if (name === 'sniff') {
      this.tone(bus, now, 1280, 3800, 0.14, 0.36, 'noise')
      this.tone(bus, now + 0.04, 306, 105, 0.17, 0.16, 'triangle')
    } else if (name === 'signature') {
      for (const [i, n] of [523, 784, 1046].entries())
        this.tone(bus, now + 0.052 * i, n, n, 0.25, 0.13, 'triangle')
    } else if (name === 'guitar') {
      const root = [110, 130.81, 146.83, 164.81, 220][this.riff++ % 5]
      for (const ratio of [1, 1.5, 2]) {
        this.tone(bus, now, root * ratio * 1.03, root * ratio, 0.43, 0.16, 'sawtooth')
      }
      this.tone(bus, now, 3400, 1, 0.058, 0.28, 'noise')
    } else if (name === 'sneeze') {
      this.tone(bus, now, 1150, 1, 0.12, 0.6, 'noise')
      this.tone(bus, now + 0.07, 3400, 1, 0.28, 0.75, 'noise')
      this.tone(bus, now, 470, 104, 0.25, 0.25, 'triangle')
    } else if (name === 'hit') {
      // Pitch follows the striking limb. A counter has a separate bright edge.
      const foot = attack === 'kick' || attack === 'heavy'
      const body = attack === 'ram' || attack === 'grab'
      const weight = Math.min(1.35, force)
      const pitch = 60 + Math.random() * 2 - 1 - (foot ? 3 : body ? 5 : 0) - (event?.low ? 2 : 0)
      this.instruments.play(bus, now, 'smack', (body ? 0.18 : 0.27) + 0.13 * weight, pitch)
      this.instruments.play(bus, now + 0.006, 'thud', 0.21 + 0.27 * weight, pitch + 5 - 6 * weight)
      if (weight > 0.68) {
        this.accent(now, weight > 1 ? 0.52 : 0.72, 0.085)
        this.tone(bus, now + 0.017, 100, 36, 0.25, 0.24 * weight, 'sine')
        this.instruments.play(bus, now + 0.031, 'smack', 0.115 * weight, pitch - 8)
      }
      if (event?.counter) {
        this.instruments.play(bus, now, 'guard', 0.34, 76)
        this.tone(bus, now + 0.012, 1750, 890, 0.18, 0.125, 'sine')
      }
      if (fighter === 'paco') {
        // A spring releases and bounces once before the ordinary impact fades.
        this.tone(bus, now, 680, 98, 0.15, 0.19, 'triangle')
        this.tone(bus, now + 0.095, 133, 460, 0.12, 0.12, 'sine')
      }
      if (fighter === 'juan') {
        this.tone(bus, now, 4800, 1700, 0.045, 0.6, 'noise')
        this.tone(bus, now + 0.017, 2300, 620, 0.08, 0.28 + 0.15 * force, 'noise')
        this.tone(bus, now, 320, 68, 0.09 + 0.07 * force, 0.26 + 0.24 * force, 'sine')
        return
      }
      if (attack === 'upper') this.tone(bus, now + 0.012, 600, 2400, 0.13, 0.18, 'noise')
    } else if (name === 'block') {
      this.instruments.play(bus, now, 'guard', 0.33 + force * 0.23, 60 + Math.random() * 2)
      this.instruments.play(bus, now + 0.009, 'thud', 0.12 + force * 0.17, 69, 0.1)
    } else if (name === 'takeoff') {
      this.tone(bus, now, 780, 2900, 0.11, 0.2 * force, 'noise')
      this.tone(bus, now + 0.018, 480, 1150, 0.13, 0.13 * force, 'noise')
    } else if (name === 'land' && attack) {
      // Body contact, fabric dragging, then the softer second tap of the heels.
      this.instruments.play(bus, now, 'thud', 0.52 * force, 54)
      this.instruments.play(bus, now + 0.036, 'swish', 0.12 * force, 57)
      this.tone(bus, now, 580, 94, 0.16, 0.63 * force, 'noise')
      this.tone(bus, now + 0.018, 1450, 330, attack === 'heavy' ? 0.26 : 0.16, 0.18 * force, 'noise')
      const heels = now + (attack === 'upper' ? 0.104 : 0.084)
      this.tone(bus, heels, 146, 60, 0.09, 0.19 * force, 'triangle')
      this.tone(bus, heels, 960, 270, 0.08, 0.24 * force, 'noise')
    } else if (name === 'land') {
      // Toe contact, heel thump and a short scrape as the weight settles.
      const heel = now + 0.022
      this.tone(bus, now, 2400, 580, 0.074, 0.29 * force, 'noise')
      this.tone(bus, heel, 135, 42, 0.12 + force * 0.1, 0.36 * force, 'sine')
      this.tone(bus, heel, 550, 170, 0.19, 0.55 * force, 'noise')
      this.tone(bus, heel + 0.035, 1620, 370, 0.16, 0.18 * force, 'noise')
    } else if (name === 'swing' || name === 'throw') {
      this.instruments.play(bus, now, 'swish', 0.105 + 0.11 * force, 73 - 16 * force)
      if (name === 'throw') this.tone(bus, now, 670, 140, 0.27, 0.13, 'triangle')
    } else {
      const notes: Record<string, number[]> = {
        goal: [659, 784, 1046],
        coin: [988, 1319],
        profit: [659, 831, 988, 1319, 1976],
        level: [523, 659, 784, 1046, 1568],
      }
      notes[name]?.forEach((f, i) =>
        this.instruments.play(bus, now + i * 0.077, 'steel', 0.21, 69 + 12 * Math.log2(f / 440), 0.33),
      )
    }
  }
  update(track: Track = 'menu', mix: Mix = 'normal') {
    const s = this.settings
    if (this.ctx?.state !== 'running' || this.suspended || s.mute || !s.music || !s.sound) return
    this.music?.update(track, mix)
  }
}
