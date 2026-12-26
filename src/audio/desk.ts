import { isAway, onAwayChange } from '../platform/app.ts'
import { music } from './music.ts'

/**
 * The page's one sound desk: every sound but the music and the coins goes
 * through it. Browsers let it open only after the player has touched the
 * page, so it opens with the first tap or key.
 */

export type Desk = {
  audio: AudioContext
  /** Where sounds are plugged in; it holds a whole broadside back from crackling. */
  out: AudioNode
  /** White noise, for the sounds made on the spot. */
  noise: AudioBuffer
}

const NOISE_SECONDS = 1.5

let desk: Desk | undefined
let touched = false
const waiting = new Set<() => void>()

const noiseBuffer = (audio: AudioContext): AudioBuffer => {
  const length = Math.round(audio.sampleRate * NOISE_SECONDS)
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

const open = (): Desk | undefined => {
  if (desk) return desk
  if (!touched || typeof window.AudioContext === 'undefined') return undefined
  const audio = new window.AudioContext()
  const out = audio.createDynamicsCompressor()
  out.threshold.value = -14
  out.ratio.value = 5
  out.attack.value = 0.002
  out.release.value = 0.2
  out.connect(audio.destination)
  desk = { audio, out, noise: noiseBuffer(audio) }
  return desk
}

/** The desk, awake, or undefined while sound is muted or not allowed yet. */
export const soundDesk = (): Desk | undefined => {
  if (music.isMuted()) return undefined
  const ready = open()
  // A phone call or a locked screen puts it to sleep; Safari calls that "interrupted".
  if (ready && !isAway() && ready.audio.state !== 'running') void ready.audio.resume().catch(() => {})
  return ready
}

// The phone app falls silent when it is put away.
onAwayChange((away) => {
  if (away) void desk?.audio.suspend().catch(() => {})
  else if (desk) soundDesk()
})

/** Runs `then` as soon as sound may be made: at once, or with the first tap. */
export const whenAllowed = (then: () => void): void => {
  if (touched) then()
  else waiting.add(then)
}

if (typeof window !== 'undefined') {
  const touch = () => {
    // Every tap wakes a desk that fell asleep: only a tap may do it on a phone.
    const first = !touched
    touched = true
    soundDesk()
    if (!first) return
    waiting.forEach((then) => then())
    waiting.clear()
  }
  // A finger's press is not yet a permission on every browser; its lift is.
  window.addEventListener('pointerup', touch, true)
  window.addEventListener('keydown', touch, true)
}
