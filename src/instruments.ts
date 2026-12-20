// One short sample per instrument, rendered locally and reused at different
// pitches. The same bank works in the standalone file and in the web build.
const reference = {
  kick: 36,
  stomp: 36,
  snare: 38,
  clap: 39,
  hat: 42,
  conga: 48,
  bass: 36,
  acid: 36,
  keys: 60,
  nylon: 64,
  steel: 69,
  brass: 64,
  synth: 69,
  rave: 69,
  smack: 60,
  thud: 60,
  guard: 60,
  swish: 60,
}
export type Instrument = keyof typeof reference
const tau = 2 * Math.PI
const { sin, exp, tanh } = Math

function render(ctx: BaseAudioContext, voice: Instrument) {
  const rate = 32000
  const length = {
    kick: 0.43,
    stomp: 0.42,
    snare: 0.32,
    clap: 0.28,
    hat: 0.23,
    conga: 0.32,
    bass: 0.76,
    acid: 0.45,
    keys: 1.35,
    nylon: 1.1,
    steel: 1.2,
    brass: 1.1,
    synth: 1.05,
    rave: 0.78,
    smack: 0.17,
    thud: 0.36,
    guard: 0.29,
    swish: 0.21,
  }[voice]
  const buffer = ctx.createBuffer(1, Math.ceil(rate * length), rate)
  const samples = buffer.getChannelData(0)
  const omega = tau * 440 * 2 ** ((reference[voice] - 69) / 12)
  let low = 0,
    mid = 0,
    last = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate,
      p = omega * t
    const white = Math.random() * 2 - 1
    low += 0.061 * (white - low)
    mid += 0.38 * (white - mid)
    const band = mid - low,
      high = white - last
    last = white
    let value: number
    switch (voice) {
      case 'stomp': {
        const cycle = tau * (49 * t - 2.2 * exp(-68 * t))
        value =
          tanh(3.2 * sin(cycle) + 0.66 * sin(3 * cycle) + 1.1 * band * exp(-240 * t)) * exp(-7.3 * t)
        break
      }
      case 'kick':
        value =
          tanh(
            1.75 * sin(tau * (52 * t - 2.7 * exp(-54 * t) - 0.45 * exp(-430 * t))) +
              0.36 * high * exp(-410 * t),
          ) * exp(-10 * t)
        break
      case 'snare':
        value =
          (0.72 * sin(tau * (184 * t - 0.61 * exp(-95 * t))) + 0.34 * sin(2100 * t)) * exp(-29 * t) +
          (band * 1.22 + high * 0.24) * exp(-17 * t)
        break
      case 'clap': {
        const burst = t < 0.033 ? exp(-240 * (t % 0.011)) : exp(-22 * (t - 0.033)) * 0.64
        value = (band * 1.6 + high * 0.11) * burst
        break
      }
      case 'hat':
        value = (high * 0.61 + 0.13 * sin(43139 * t) * sin(16411 * t)) * exp(-26 * t)
        break
      case 'conga':
        value =
          (sin(p - 0.32 * exp(-130 * t)) + 0.29 * sin(1.61 * p) + band * exp(-100 * t)) * exp(-18 * t)
        break
      case 'bass':
        value =
          tanh(
            1.2 * sin(p + 0.53 * exp(-15 * t) * sin(p)) +
              0.23 * sin(2 * p) +
              0.22 * sin(3 * p) * exp(-9 * t),
          ) * exp(-2.6 * t)
        break
      case 'acid':
        value =
          tanh(
            1.95 * sin(p + (2.1 * exp(-24 * t) + 0.25) * sin(2 * p)) +
              0.69 * sin(2 * p + 2.9 * exp(-19 * t) * sin(2 * p)),
          ) * exp(-4 * t)
        break
      case 'keys':
        value =
          (0.61 * sin(p + 0.82 * sin(2.003 * p) * exp(-6 * t)) +
            0.34 * sin(0.997 * p) +
            0.16 * sin(3.99 * p) * exp(-12 * t)) *
          exp(-2.35 * t)
        break
      case 'nylon':
        value =
          (0.68 * sin(p) +
            0.38 * sin(2.001 * p) * exp(-3 * t) +
            0.22 * sin(3.006 * p) * exp(-6 * t) +
            0.34 * sin(5.012 * p) * exp(-17 * t) +
            0.49 * band * exp(-95 * t)) *
          exp(-3.3 * t)
        break
      case 'steel':
        value =
          (0.76 * sin(p + 0.84 * sin(2 * p) * exp(-21 * t)) +
            0.25 * sin(2.006 * p) +
            0.28 * sin(3.94 * p) * exp(-9 * t)) *
          exp(-4.9 * t)
        break
      case 'brass': {
        const shape = (1 - exp(-120 * t)) * exp(-3.8 * t)
        const bend = p + 0.42 * exp(-84 * t) + 0.15 * sin(32 * t)
        value =
          tanh(
            1.1 * sin(bend) +
              shape * (0.7 * sin(2.006 * bend) + 0.47 * sin(3 * bend) + 0.3 * sin(4 * bend)),
          ) * shape
        break
      }
      case 'rave': {
        // Detuned unison with a bright attack and a softer sustained centre.
        const edge = exp(-12 * t)
        value =
          tanh(
            0.59 * (sin(0.991 * p) + sin(p) + sin(1.008 * p)) +
              (0.23 + 0.48 * edge) * (sin(2.01 * p) + sin(3 * p) + 0.53 * sin(5.03 * p)),
          ) * exp(-3.3 * t)
        break
      }
      case 'synth': {
        const vibrato = 0.19 * sin(32 * t) * Math.min(1, t * 4)
        value =
          (0.55 * sin(p + vibrato) +
            0.33 * sin(1.005 * p + vibrato) +
            0.24 * sin(2 * p) +
            0.22 * sin(3 * p) * exp(-7 * t)) *
          exp(-2.9 * t)
        break
      }
      case 'smack':
        value =
          (high * 0.41 + band * 1.36) * exp(-74 * t) +
          (band * 1.18 + 0.3 * sin(2430 * t)) * exp(-44 * Math.abs(t - 0.012))
        break
      case 'thud':
        value =
          tanh(
            (low * 3.1 +
              0.68 * sin(tau * (73 * t - 1.7 * exp(-57 * t))) +
              0.35 * sin(1070 * t) * exp(-29 * t)) *
              1.45,
          ) * exp(-15 * t)
        break
      case 'guard':
        value =
          (band + 0.42 * sin(1910 * t)) * exp(-59 * t) +
          (0.34 * sin(4231 * t) + 0.18 * sin(7191 * t) + 0.13 * sin(11430 * t)) * exp(-21 * t)
        break
      case 'swish':
        value = (band * 1.18 + low * 1.8) * exp(-((t - 0.05) ** 2) / (t < 0.05 ? 0.00051 : 0.003))
        break
    }
    samples[i] = Math.min(1, t * 1500, (length - t) * 70) * value
  }
  return buffer
}

export class Instruments {
  private cache = new Map<Instrument, AudioBuffer>()
  play(
    bus: AudioNode,
    at: number,
    voice: Instrument,
    volume: number,
    note = reference[voice],
    duration = Infinity,
    pan = 0,
  ) {
    const ctx = bus.context
    let buffer = this.cache.get(voice)
    if (!buffer) {
      buffer = render(ctx, voice)
      this.cache.set(voice, buffer)
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buffer
    const rate = 2 ** ((note - reference[voice]) / 12)
    source.playbackRate.value = rate
    gain.gain.setValueAtTime(volume, at)
    if (duration < buffer.duration / rate) {
      gain.gain.setValueAtTime(volume, at + duration * 0.78)
      gain.gain.linearRampToValueAtTime(0, at + duration)
    }
    source.connect(gain)
    if (pan && ctx.createStereoPanner) {
      const position = ctx.createStereoPanner()
      position.pan.value = pan
      gain.connect(position).connect(bus)
    } else gain.connect(bus)
    source.start(at)
    if (duration < buffer.duration / rate) source.stop(at + duration)
  }
}
