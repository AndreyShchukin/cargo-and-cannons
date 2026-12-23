/**
 * A small mixing desk for the game's sounds: loads the sources, bends their
 * pitch and colour, and lays them on a tape. What to lay where is said in
 * scripts/sounds/ambience.ts and scripts/sounds/battle.ts.
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { reverb, SAMPLE_RATE } from '../music/synth.ts'

const SOURCES = join(import.meta.dirname, 'source')
const loaded = new Map<string, Float32Array>()

/** A source sound as mono samples, with the encoder's silence at its head cut off. */
export const source = (name: string): Float32Array => {
  const known = loaded.get(name)
  if (known) return known
  const bytes = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', join(SOURCES, `${name}.mp3`), '-ac', '1', '-ar', String(SAMPLE_RATE), '-f', 'f32le', '-'],
    { maxBuffer: 64 * 1024 * 1024 },
  )
  const all = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  const peak = all.reduce((max, value) => Math.max(max, Math.abs(value)), 0)
  const first = all.findIndex((value) => Math.abs(value) > peak * 0.01)
  const sound = all.slice(Math.max(0, first - 32))
  loaded.set(name, sound)
  return sound
}

/** Played faster (above 1: higher and shorter) or slower, like a tape. */
export const pitched = (sound: Float32Array, rate: number): Float32Array => {
  if (rate === 1) return sound
  const out = new Float32Array(Math.floor((sound.length - 1) / rate))
  for (let i = 0; i < out.length; i++) {
    const at = i * rate
    const left = Math.floor(at)
    const part = at - left
    out[i] = sound[left]! * (1 - part) + (sound[left + 1] ?? 0) * part
  }
  return out
}

type Filter = { below?: number | undefined; above?: number | undefined }

/** Keeps what lies `below` and `above` these pitches: far sounds lose their top, small ones their bottom. */
export const coloured = (sound: Float32Array, { below, above }: Filter): Float32Array => {
  let out = sound
  if (below) out = biquad(out, below, 'low')
  if (above) out = biquad(out, above, 'high')
  return out
}

const biquad = (sound: Float32Array, hertz: number, kind: 'low' | 'high'): Float32Array => {
  const w = (2 * Math.PI * hertz) / SAMPLE_RATE
  const cos = Math.cos(w)
  const alpha = Math.sin(w) / Math.SQRT2
  const a0 = 1 + alpha
  const edge = kind === 'low' ? 1 - cos : 1 + cos
  const b0 = edge / 2 / a0
  const b1 = (kind === 'low' ? edge : -edge) / a0
  const a1 = (-2 * cos) / a0
  const a2 = (1 - alpha) / a0
  const out = new Float32Array(sound.length)
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  for (let i = 0; i < sound.length; i++) {
    const x = sound[i]!
    const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    out[i] = y
  }
  return out
}

export type Shape = Filter & {
  gain?: number
  rate?: number
  /** Seconds cut from the head, and the seconds kept after that. */
  from?: number
  keep?: number
  /** Seconds the sound takes to swell and to die away at its ends. */
  fadeIn?: number
  fadeOut?: number
}

const shaped = (sound: Float32Array, shape: Shape): Float32Array => {
  const { gain = 1, rate = 1, from = 0, keep, fadeIn = 0, fadeOut = 0.02 } = shape
  const start = Math.round(from * SAMPLE_RATE)
  const cut = sound.slice(start, keep === undefined ? undefined : start + Math.round(keep * SAMPLE_RATE))
  const out = Float32Array.from(coloured(pitched(cut, rate), shape))
  const rise = fadeIn * SAMPLE_RATE
  const fall = fadeOut * SAMPLE_RATE
  for (let i = 0; i < out.length; i++) {
    const left = out.length - 1 - i
    const swell = Math.min(1, rise > 0 ? i / rise : 1, fall > 0 ? left / fall : 1)
    out[i]! *= gain * Math.sin((swell * Math.PI) / 2)
  }
  return out
}

export type Tape = {
  samples: Float32Array
  /** Lays a sound on the tape at a second; what runs over the end is cut. */
  add: (sound: string | Float32Array, at: number, shape?: Shape) => void
}

export const tape = (seconds: number): Tape => {
  const samples = new Float32Array(Math.ceil(seconds * SAMPLE_RATE))
  return {
    samples,
    add: (sound, at, shape = {}) => {
      const laid = shaped(typeof sound === 'string' ? source(sound) : sound, shape)
      const start = Math.round(at * SAMPLE_RATE)
      for (let i = 0; i < laid.length && start + i < samples.length; i++) {
        if (start + i >= 0) samples[start + i]! += laid[i]!
      }
    },
  }
}

/** How the finished tape is levelled: by its loudness for a background, by its peak for a blow. */
export type Level = { rms: number } | { peak: number }

/** Puts the tape in a room, levels it and rounds off anything too loud. */
export const finish = (samples: Float32Array, room: number, level: Level): Float32Array => {
  const wet = room > 0 ? reverb(samples, room) : Float32Array.from(samples)
  let peak = 0
  let power = 0
  for (const value of wet) {
    peak = Math.max(peak, Math.abs(value))
    power += value * value
  }
  const scale =
    'peak' in level ? level.peak / (peak || 1) : level.rms / (Math.sqrt(power / wet.length) || 1)
  // Straight up to the knee, then bending over: a blow never clips, a background never startles.
  const [knee, give] = 'peak' in level ? [0.6, 0.35] : [0.3, 0.2]
  return wet.map((value) => {
    const loud = value * scale
    const over = Math.abs(loud) - knee
    return over <= 0 ? loud : Math.sign(loud) * (knee + give * Math.tanh(over / give))
  })
}
