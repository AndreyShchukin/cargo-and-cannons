/**
 * A tiny offline synthesizer for the game's background music: a plucked lute,
 * a recorder, a fiddle, a bowed bass viol and a tabor, mixed in a small stone room.
 * It knows nothing about music; scripts/music/tunes.ts says what to play.
 */

export const SAMPLE_RATE = 32000

export type Instrument = 'lute' | 'recorder' | 'fiddle' | 'viol' | 'tabor'

/** One note: start and length in seconds, pitch as a MIDI number. */
export type Note = {
  time: number
  length: number
  midi: number
  instrument: Instrument
  velocity: number
}

/** A seeded random source, so every build of a track sounds the same. */
export const makeRandom = (seed: number) => {
  let state = seed >>> 0 || 1
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
}

const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/** A lute string: Karplus-Strong with a soft, thumb-like attack. */
const lute = (note: Note, random: () => number): Float32Array => {
  const ring = Math.min(note.length + 0.6, 3.2)
  const out = new Float32Array(Math.ceil(ring * SAMPLE_RATE))
  // The line reads one sample ahead of its averaging filter, so the loop is
  // half a sample short; an allpass adds the fraction a whole line cannot.
  const period = SAMPLE_RATE / frequency(note.midi) + 0.5
  const size = Math.max(2, Math.floor(period - 0.1))
  const fraction = period - size
  const tune = (1 - fraction) / (1 + fraction)
  let allpassIn = 0
  let allpassOut = 0
  const line = new Float32Array(size)
  for (let i = 0; i < size; i++) line[i] = random() * 2 - 1
  // Smooth the burst: a thumb, not a pick.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < size; i++) line[i] = 0.5 * (line[i]! + line[i - 1]!)
  }
  const lowNote = note.midi < 52
  const decay = lowNote ? 0.9965 : 0.9952
  let index = 0
  for (let i = 0; i < out.length; i++) {
    const next = (index + 1) % size
    const value = line[index]!
    const averaged = decay * 0.5 * (value + line[next]!)
    allpassOut = tune * averaged + allpassIn - tune * allpassOut
    allpassIn = averaged
    line[index] = allpassOut
    out[i] = value
    index = next
  }
  const fadeStart = out.length - Math.floor(0.08 * SAMPLE_RATE)
  for (let i = fadeStart; i < out.length; i++)
    out[i]! *= (out.length - i) / (out.length - fadeStart)
  return out
}

/** A wooden recorder: a near-sine with a breathy chiff and late vibrato. */
const recorder = (note: Note, random: () => number): Float32Array => {
  const tail = 0.06
  const out = new Float32Array(Math.ceil((note.length + tail) * SAMPLE_RATE))
  const base = frequency(note.midi)
  let phase = 0
  let noise = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE
    const vibrato = t > 0.25 ? 1 + 0.0035 * Math.sin(2 * Math.PI * 5.2 * t) : 1
    phase += (2 * Math.PI * base * vibrato) / SAMPLE_RATE
    const attack = Math.min(1, t / 0.035)
    const release = t > note.length ? Math.max(0, 1 - (t - note.length) / tail) : 1
    noise = 0.85 * noise + 0.15 * (random() * 2 - 1)
    const chiff = t < 0.03 ? (1 - t / 0.03) * 0.35 : 0
    const tone = Math.sin(phase) + 0.1 * Math.sin(2 * phase) + 0.04 * Math.sin(3 * phase)
    out[i] = (tone * (1 - chiff) + noise * (0.05 + chiff)) * attack * release
  }
  return out
}

/** A bass viol: a soft bowed saw, built from a handful of harmonics. */
const viol = (note: Note): Float32Array => {
  const tail = 0.12
  const out = new Float32Array(Math.ceil((note.length + tail) * SAMPLE_RATE))
  const base = frequency(note.midi)
  const harmonics = Math.min(10, Math.floor(SAMPLE_RATE / 2.5 / base))
  let phase = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE
    const vibrato = t > 0.3 ? 1 + 0.003 * Math.sin(2 * Math.PI * 4.8 * t) : 1
    phase += (2 * Math.PI * base * vibrato) / SAMPLE_RATE
    let tone = 0
    for (let h = 1; h <= harmonics; h++) tone += Math.sin(h * phase) / (h * h ** 0.4)
    const attack = Math.min(1, t / 0.09)
    const swell = 0.85 + 0.15 * Math.sin(Math.min(1, t / note.length) * Math.PI)
    const release = t > note.length ? Math.max(0, 1 - (t - note.length) / tail) : 1
    out[i] = tone * 0.6 * attack * swell * release
  }
  return out
}

/** A fiddle: a brighter bow than the viol's, with a scrape at each stroke and a quicker vibrato. */
const fiddle = (note: Note, random: () => number): Float32Array => {
  const tail = 0.07
  const out = new Float32Array(Math.ceil((note.length + tail) * SAMPLE_RATE))
  const base = frequency(note.midi)
  const harmonics = Math.min(14, Math.floor(SAMPLE_RATE / 2.5 / base))
  // The wooden body favours some pitches: a broad hump near 500 Hz and another near 2800 Hz.
  const body = (hertz: number) =>
    0.45 + Math.exp(-(((hertz - 500) / 350) ** 2)) + 0.7 * Math.exp(-(((hertz - 2800) / 900) ** 2))
  const parts = Array.from({ length: harmonics }, (_, i) => body(base * (i + 1)) / (i + 1))
  let phase = 0
  let scrape = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE
    const vibrato = t > 0.18 ? 1 + 0.0045 * Math.sin(2 * Math.PI * 5.8 * t) : 1
    phase += (2 * Math.PI * base * vibrato) / SAMPLE_RATE
    let tone = 0
    for (let h = 1; h <= harmonics; h++) tone += Math.sin(h * phase) * parts[h - 1]!
    scrape = 0.5 * scrape + 0.5 * (random() * 2 - 1)
    const attack = Math.min(1, t / 0.03)
    const release = t > note.length ? Math.max(0, 1 - (t - note.length) / tail) : 1
    out[i] = (tone * 0.7 + scrape * (0.03 + 0.2 * Math.exp(-t * 45))) * attack * release
  }
  return out
}

/** A tabor: a small rope drum, a falling thump with a little skin noise. */
const tabor = (random: () => number): Float32Array => {
  const out = new Float32Array(Math.ceil(0.3 * SAMPLE_RATE))
  let phase = 0
  let noise = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE
    const pitch = 70 + 60 * Math.exp(-t * 30)
    phase += (2 * Math.PI * pitch) / SAMPLE_RATE
    noise = 0.6 * noise + 0.4 * (random() * 2 - 1)
    out[i] = Math.sin(phase) * Math.exp(-t * 14) + noise * 0.35 * Math.exp(-t * 40)
  }
  return out
}

const LEVEL: Record<Instrument, number> = { lute: 0.55, recorder: 0.34, fiddle: 0.24, viol: 0.2, tabor: 0.22 }

const voice = (note: Note, random: () => number): Float32Array => {
  switch (note.instrument) {
    case 'lute':
      return lute(note, random)
    case 'recorder':
      return recorder(note, random)
    case 'fiddle':
      return fiddle(note, random)
    case 'viol':
      return viol(note)
    case 'tabor':
      return tabor(random)
  }
}

/** A small room: four damped combs and two allpasses (Schroeder). */
export const reverb = (dry: Float32Array, wet: number): Float32Array => {
  const out = new Float32Array(dry.length)
  const combs = [1557, 1617, 1491, 1422].map((n) => Math.round((n * SAMPLE_RATE) / 44100))
  for (const size of combs) {
    const line = new Float32Array(size)
    let index = 0
    let filtered = 0
    for (let i = 0; i < dry.length; i++) {
      const delayed = line[index]!
      filtered = delayed * 0.7 + filtered * 0.3
      line[index] = dry[i]! + filtered * 0.8
      out[i]! += delayed / combs.length
      index = (index + 1) % size
    }
  }
  for (const n of [225, 556]) {
    const size = Math.round((n * SAMPLE_RATE) / 44100)
    const line = new Float32Array(size)
    let index = 0
    for (let i = 0; i < out.length; i++) {
      const delayed = line[index]!
      const input = out[i]!
      line[index] = input + delayed * 0.5
      out[i] = delayed - input * 0.5
      index = (index + 1) % size
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = dry[i]! * (1 - wet) + out[i]! * wet * 2.2
  return out
}

/** Renders the notes to one mono track, peak-normalized, with a fade at the end. */
export const render = (notes: Note[], seed: number): Float32Array => {
  const random = makeRandom(seed)
  const end = Math.max(...notes.map((n) => n.time + n.length)) + 2.5
  const mix = new Float32Array(Math.ceil(end * SAMPLE_RATE))
  for (const note of notes) {
    const sound = voice(note, random)
    // Players are human: a few milliseconds early or late.
    const start = Math.max(0, Math.round((note.time + (random() - 0.5) * 0.012) * SAMPLE_RATE))
    const gain = LEVEL[note.instrument] * note.velocity
    for (let i = 0; i < sound.length && start + i < mix.length; i++) {
      mix[start + i]! += sound[i]! * gain
    }
  }
  // Warm it a touch: a gentle one-pole low-pass.
  let lowPass = 0
  for (let i = 0; i < mix.length; i++) {
    lowPass += 0.55 * (mix[i]! - lowPass)
    mix[i] = lowPass
  }
  const room = reverb(mix, 0.22)
  let peak = 0
  for (const sample of room) peak = Math.max(peak, Math.abs(sample))
  const scale = 0.7 / (peak || 1)
  const fade = 2 * SAMPLE_RATE
  for (let i = 0; i < room.length; i++) {
    const tail = room.length - i < fade ? (room.length - i) / fade : 1
    room[i] = room[i]! * scale * tail
  }
  return room
}

/** 16-bit mono WAV bytes. */
export const toWav = (samples: Float32Array): Buffer => {
  const data = Buffer.alloc(44 + samples.length * 2)
  data.write('RIFF', 0)
  data.writeUInt32LE(36 + samples.length * 2, 4)
  data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(1, 22)
  data.writeUInt32LE(SAMPLE_RATE, 24)
  data.writeUInt32LE(SAMPLE_RATE * 2, 28)
  data.writeUInt16LE(2, 32)
  data.writeUInt16LE(16, 34)
  data.write('data', 36)
  data.writeUInt32LE(samples.length * 2, 40)
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]!))
    data.writeInt16LE(Math.round(value * 32767), 44 + i * 2)
  }
  return data
}

/**
 * Coins falling on a table: each coin rings with a few inharmonic partials,
 * as a thin metal disc does, and bounces a couple of times before it lies still.
 */
export const coins = (count: number, seed: number): Float32Array => {
  const random = makeRandom(seed)
  const length = 0.25 + count * 0.07 + 0.5
  const dry = new Float32Array(Math.ceil(length * SAMPLE_RATE))
  const ratios = [1, 1.47, 2.09, 2.56, 3.21]
  let time = 0.01
  for (let coin = 0; coin < count; coin++) {
    const base = 2600 + random() * 1800
    const loud = (0.6 + random() * 0.4) * (1 - (0.4 * coin) / Math.max(1, count))
    const bounces = 1 + Math.floor(random() * 3)
    let at = time
    let gap = 0.05 + random() * 0.04
    for (let bounce = 0; bounce < bounces; bounce++) {
      const start = Math.round(at * SAMPLE_RATE)
      const amplitude = loud * 0.55 ** bounce
      const ring = 0.06 + random() * 0.1
      for (let i = 0; start + i < dry.length && i < ring * 3 * SAMPLE_RATE; i++) {
        const t = i / SAMPLE_RATE
        let sample = 0
        ratios.forEach((ratio, k) => {
          const f = base * ratio
          if (f < SAMPLE_RATE / 2.2) {
            sample +=
              (Math.sin(2 * Math.PI * f * t) * Math.exp(-t / (ring / (1 + k * 0.6)))) / (1 + k)
          }
        })
        const click = t < 0.003 ? (random() * 2 - 1) * (1 - t / 0.003) * 0.6 : 0
        dry[start + i]! += (sample * 0.5 + click) * amplitude
      }
      at += gap
      gap *= 0.6
    }
    time += 0.025 + random() * 0.06
  }
  const room = reverb(dry, 0.12)
  let peak = 0
  for (const sample of room) peak = Math.max(peak, Math.abs(sample))
  const scale = 0.8 / (peak || 1)
  const fade = Math.floor(0.15 * SAMPLE_RATE)
  for (let i = 0; i < room.length; i++) {
    const tail = room.length - i < fade ? (room.length - i) / fade : 1
    room[i] = room[i]! * scale * tail
  }
  return room
}
