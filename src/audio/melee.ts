import { battleAudio } from './guns.ts'

/**
 * The sounds of the fight on deck, made on the spot like the guns: musket and
 * pistol cracks, steel on steel, the crews' roar, a man going down. Nothing
 * plays while the sound is muted.
 */

type Desk = { audio: AudioContext; noise: AudioBuffer }

/** A burst of filtered noise: the stuff of shots, shouts and thuds. */
const burst = (
  { audio, noise }: Desk,
  at: number,
  shape: {
    type: BiquadFilterType
    from: number
    to: number
    q?: number
    level: number
    attack: number
    decay: number
  },
): void => {
  const source = audio.createBufferSource()
  source.buffer = noise
  const filter = audio.createBiquadFilter()
  filter.type = shape.type
  filter.Q.value = shape.q ?? 1
  filter.frequency.setValueAtTime(shape.from, at)
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, shape.to), at + shape.attack + shape.decay)
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, shape.level), at + shape.attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + shape.attack + shape.decay)
  source.connect(filter).connect(gain).connect(audio.destination)
  // Start somewhere in the noise so no two bursts sound the same.
  const offset = Math.random() * Math.max(0, noise.duration - shape.attack - shape.decay - 0.05)
  source.start(at, offset)
  source.stop(at + shape.attack + shape.decay + 0.05)
}

/** One firelock going off: a sharp crack and a short bark of powder. */
const crack = (desk: Desk, at: number, level: number): void => {
  burst(desk, at, { type: 'highpass', from: 1800, to: 900, level: level * 0.55, attack: 0.003, decay: 0.12 })
  burst(desk, at, { type: 'lowpass', from: 1400, to: 160, level: level * 0.45, attack: 0.006, decay: 0.35 })
}

/** A ragged volley of muskets along a rank: `men` shots spread over a quarter second. */
export const playVolley = (men: number, loudness = 1): void => {
  const desk = battleAudio()
  if (!desk) return
  const now = desk.audio.currentTime
  const shots = Math.max(3, Math.min(9, men))
  for (let i = 0; i < shots; i++) crack(desk, now + Math.random() * 0.28, loudness * (0.55 + Math.random() * 0.35))
}

/** The captain's pistol: one crack, close by. */
export const playPistol = (): void => {
  const desk = battleAudio()
  if (!desk) return
  crack(desk, desk.audio.currentTime, 1.1)
}

/** Blade meets blade: a ring of a few clashing overtones over a click. */
export const playClang = (loudness = 1): void => {
  const desk = battleAudio()
  if (!desk) return
  const { audio } = desk
  const now = audio.currentTime
  const base = 1100 + Math.random() * 900
  const level = 0.09 * loudness
  // Inharmonic partials, as a struck bar rings, each dying away at its own pace.
  for (const [ratio, share, ring] of [
    [1, 1, 0.35],
    [2.76, 0.6, 0.22],
    [5.4, 0.35, 0.14],
    [8.9, 0.2, 0.09],
  ] as const) {
    const tone = audio.createOscillator()
    tone.type = 'sine'
    tone.frequency.setValueAtTime(base * ratio, now)
    const gain = audio.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(level * share, now + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + ring)
    tone.connect(gain).connect(audio.destination)
    tone.start(now)
    tone.stop(now + ring + 0.02)
  }
  burst(desk, now, { type: 'bandpass', from: 4000, to: 2500, q: 0.8, level: level * 1.6, attack: 0.001, decay: 0.04 })
}

/** The crews' roar as they close: a swelling, rough crowd of voices. `long` for a cheer. */
export const playRoar = (loudness = 1, long = false): void => {
  const desk = battleAudio()
  if (!desk) return
  const now = desk.audio.currentTime
  const length = long ? 1.8 : 0.9
  // A few voices pitched apart, each a band of noise swelling and falling.
  for (const centre of [380, 520, 700, 950]) {
    burst(desk, now + Math.random() * 0.12, {
      type: 'bandpass',
      from: centre * (0.9 + Math.random() * 0.2),
      to: centre * 0.8,
      q: 4,
      level: 0.11 * loudness,
      attack: length * 0.35,
      decay: length * 0.65,
    })
  }
}

/** A man going down on the planks: a dull thump. */
export const playFall = (loudness = 1, delay = 0): void => {
  const desk = battleAudio()
  if (!desk) return
  const { audio } = desk
  const at = audio.currentTime + delay
  burst(desk, at, { type: 'lowpass', from: 500, to: 80, level: 0.35 * loudness, attack: 0.004, decay: 0.18 })
  const thump = audio.createOscillator()
  thump.frequency.setValueAtTime(110, at)
  thump.frequency.exponentialRampToValueAtTime(55, at + 0.15)
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(0.25 * loudness, at + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2)
  thump.connect(gain).connect(audio.destination)
  thump.start(at)
  thump.stop(at + 0.22)
}
