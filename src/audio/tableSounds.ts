import { soundDesk } from './desk.ts'

/** A wooden man set down on the board: a short dry knock. Silent while sound is muted. */
export const playKnock = (loudness = 1): void => {
  const desk = soundDesk()
  if (!desk) return
  const { audio, noise, out } = desk
  const now = audio.currentTime
  const click = audio.createBufferSource()
  click.buffer = noise
  const band = audio.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 1500 + Math.random() * 500
  band.Q.value = 1.6
  const clickGain = audio.createGain()
  clickGain.gain.setValueAtTime(0.22 * loudness, now)
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045)
  click.connect(band).connect(clickGain).connect(out)
  click.start(now)
  click.stop(now + 0.06)
  const wood = audio.createOscillator()
  wood.type = 'triangle'
  wood.frequency.setValueAtTime(330 + Math.random() * 60, now)
  wood.frequency.exponentialRampToValueAtTime(170, now + 0.07)
  const woodGain = audio.createGain()
  woodGain.gain.setValueAtTime(0.16 * loudness, now)
  woodGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1)
  wood.connect(woodGain).connect(out)
  wood.start(now)
  wood.stop(now + 0.12)
}
