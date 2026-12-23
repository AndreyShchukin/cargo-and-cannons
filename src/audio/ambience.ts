import { fetchSound } from './sounds.ts'
import { soundDesk, whenAllowed } from './desk.ts'
import { music } from './music.ts'

/**
 * The background of the place the player is in: the surf, a full tavern, a
 * counting house. One recording of public/ambience at a time, its end laid
 * over its beginning, and a change of place fades one into the other.
 */
export const AMBIENCE_FILES = ['sea', 'quay', 'tavern', 'market', 'bank', 'workshops', 'shipyard'] as const

export type AmbienceFile = (typeof AMBIENCE_FILES)[number]

/** Under the music, as the music is under the game. */
const VOLUME = 0.55
const CHANGE_SECONDS = 1.2
/** How long the end of the recording and its new beginning sound together. */
const LAP_SECONDS = 3
/** The next round is set up this long ahead: a hidden tab's timers run late. */
const AHEAD_SECONDS = 4

const createAmbience = () => {
  let wanted: { file: AmbienceFile; volume: number } | undefined
  let stop: (() => void) | undefined
  /** Only the last place is kept: a decoded minute takes ten megabytes. */
  let kept: { file: AmbienceFile; buffer: AudioBuffer } | undefined

  const start = (file: AmbienceFile, volume: number): (() => void) | undefined => {
    const desk = soundDesk()
    if (!desk) return undefined
    const { audio, out } = desk
    const level = audio.createGain()
    level.gain.value = 0
    level.connect(out)
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const players = new Set<AudioBufferSourceNode>()

    const round = (buffer: AudioBuffer, at: number, offset: number) => {
      const player = audio.createBufferSource()
      player.buffer = buffer
      const swell = audio.createGain()
      const end = at + buffer.duration - offset
      swell.gain.setValueAtTime(0, at)
      swell.gain.linearRampToValueAtTime(1, at + LAP_SECONDS)
      swell.gain.setValueAtTime(1, end - LAP_SECONDS)
      swell.gain.linearRampToValueAtTime(0, end)
      player.connect(swell).connect(level)
      player.start(at, offset)
      players.add(player)
      player.onended = () => players.delete(player)
      const next = end - LAP_SECONDS
      const wait = Math.max(0, next - AHEAD_SECONDS - audio.currentTime)
      timer = setTimeout(() => round(buffer, Math.max(next, audio.currentTime), 0), wait * 1000)
    }

    const begin = (buffer: AudioBuffer) => {
      const now = audio.currentTime
      level.gain.setValueAtTime(0, now)
      level.gain.linearRampToValueAtTime(VOLUME * volume, now + CHANGE_SECONDS)
      // Not always from the same bar of the same laugh.
      round(buffer, now, Math.random() * buffer.duration * 0.6)
    }

    if (kept?.file === file) begin(kept.buffer)
    else
      void fetchSound(audio, `ambience/${file}.mp3`).then((buffer) => {
        if (!buffer || stopped) return
        kept = { file, buffer }
        begin(buffer)
      })

    return () => {
      stopped = true
      clearTimeout(timer)
      const now = audio.currentTime
      level.gain.cancelScheduledValues(now)
      level.gain.setTargetAtTime(0, now, CHANGE_SECONDS / 4)
      players.forEach((player) => player.stop(now + CHANGE_SECONDS * 1.5))
      setTimeout(() => level.disconnect(), CHANGE_SECONDS * 2000)
    }
  }

  const refresh = () => {
    stop?.()
    stop = wanted && !music.isMuted() ? start(wanted.file, wanted.volume) : undefined
  }

  let waits = false
  music.subscribe(refresh)

  return {
    /** Where the player is now; undefined for silence. */
    set: (file: AmbienceFile | undefined, volume = 1) => {
      if (file === wanted?.file && volume === wanted?.volume) return
      wanted = file && { file, volume }
      if (waits) return
      waits = true
      whenAllowed(() => {
        waits = false
        refresh()
      })
    },
  }
}

export const ambience = createAmbience()
