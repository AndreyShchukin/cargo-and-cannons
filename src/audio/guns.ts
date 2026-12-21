import { music } from './music.ts'

/**
 * The boom of a broadside, made on the spot from filtered noise and a low
 * thump, so no sound files are needed. Silent while the music is muted.
 */
let context: AudioContext | undefined
let noise: AudioBuffer | undefined

const NOISE_SECONDS = 1.5

const noiseBuffer = (audio: AudioContext): AudioBuffer => {
  const buffer = audio.createBuffer(
    1,
    Math.round(audio.sampleRate * NOISE_SECONDS),
    audio.sampleRate,
  )
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

/**
 * The battle's shared sound desk and a buffer of white noise, or undefined
 * when sound is muted or the browser has none. Other battle sounds use it too.
 */
export const battleAudio = (): { audio: AudioContext; noise: AudioBuffer } | undefined => {
  if (music.isMuted()) return undefined
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return undefined
  context ??= new window.AudioContext()
  if (context.state === 'suspended') void context.resume()
  noise ??= noiseBuffer(context)
  return { audio: context, noise }
}

/** A broadside going off: `loudness` 1 for our own guns, less for the foe's far off. */
export const playBoom = (loudness: number): void => {
  if (loudness <= 0.02) return
  const desk = battleAudio()
  if (!desk) return
  const { audio, noise } = desk
  const now = audio.currentTime
  const level = Math.min(1, loudness) * 0.5

  const crack = audio.createBufferSource()
  crack.buffer = noise
  const filter = audio.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(900 * loudness + 200, now)
  filter.frequency.exponentialRampToValueAtTime(120, now + 1.1)
  const crackGain = audio.createGain()
  crackGain.gain.setValueAtTime(0.0001, now)
  crackGain.gain.exponentialRampToValueAtTime(level, now + 0.015)
  crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.3)
  crack.connect(filter).connect(crackGain).connect(audio.destination)
  crack.start(now)
  crack.stop(now + NOISE_SECONDS)

  const thump = audio.createOscillator()
  thump.frequency.setValueAtTime(70, now)
  thump.frequency.exponentialRampToValueAtTime(35, now + 0.5)
  const thumpGain = audio.createGain()
  thumpGain.gain.setValueAtTime(level * 1.4, now)
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6)
  thump.connect(thumpGain).connect(audio.destination)
  thump.start(now)
  thump.stop(now + 0.65)
}
