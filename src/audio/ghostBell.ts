import { soundDesk } from './desk.ts'

/** Partials of a cracked ship's bell: pitch beside the lowest, loudness, seconds it rings. */
const PARTIALS = [
  [1, 0.5, 2.8],
  [2.02, 0.34, 2],
  [2.43, 0.22, 1.6],
  [3.9, 0.14, 0.9],
] as const

/** One stroke of the Dutchman's bell. Silent while muted. */
export const playGhostBell = (loudness = 1): void => {
  const desk = soundDesk()
  if (!desk) return
  const { audio, out } = desk
  const now = audio.currentTime
  for (const [pitch, share, seconds] of PARTIALS) {
    const voice = audio.createOscillator()
    voice.frequency.value = 311 * pitch
    const gain = audio.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.3 * share * loudness, now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds)
    voice.connect(gain).connect(out)
    voice.start(now)
    voice.stop(now + seconds + 0.05)
  }
}
