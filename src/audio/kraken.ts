import { battleAudio } from './guns.ts'

/** The Kraken heard: the sea bursting open, a blow on the water, and the beast itself. Silent while muted. */

/** Water thrown up: a wide hiss falling away. */
export const playSurge = (loudness = 1, seconds = 1.2): void => {
  const desk = battleAudio()
  if (!desk) return
  const { audio, noise } = desk
  const now = audio.currentTime
  const source = audio.createBufferSource()
  source.buffer = noise
  source.loop = true
  const filter = audio.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(2600, now)
  filter.frequency.exponentialRampToValueAtTime(240, now + seconds)
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.4 * loudness, now + 0.06)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds)
  source.connect(filter).connect(gain).connect(audio.destination)
  source.start(now)
  source.stop(now + seconds + 0.05)
}

/** Its voice: two low tones grinding against each other, sliding down. */
export const playBellow = (loudness = 1): void => {
  const desk = battleAudio()
  if (!desk) return
  const { audio } = desk
  const now = audio.currentTime
  const filter = audio.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 420
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.4 * loudness, now + 0.35)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4)
  filter.connect(gain).connect(audio.destination)
  for (const [from, to] of [
    [92, 46],
    [97, 41],
    [184, 88],
  ] as const) {
    const voice = audio.createOscillator()
    voice.type = 'sawtooth'
    voice.frequency.setValueAtTime(from, now)
    voice.frequency.exponentialRampToValueAtTime(to, now + 2.2)
    voice.connect(filter)
    voice.start(now)
    voice.stop(now + 2.5)
  }
}
