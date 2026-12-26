/**
 * Background music and the clink of coins: calm tunes in harbour, dances at sea
 * and merrier ones in the tavern, one track at a time
 * and never the same twice in a row. The tracks are rendered by
 * scripts/build-music.ts into public/music.
 *
 * Browsers only let a page make sound after the player has touched it, so
 * the music waits for the first tap or key. The mute choice is remembered.
 */

import { isAway, onAwayChange } from '../platform/app.ts'

export type Mood = 'port' | 'sea' | 'tavern'

export type Track = { file: string; title: string; mood: Mood }

export const TRACKS: readonly Track[] = [
  { file: 'greensleeves', title: 'Greensleeves', mood: 'port' },
  { file: 'romanesca', title: 'Павана на романеску', mood: 'port' },
  { file: 'quiet-harbour', title: 'Павана «Тиха гавань»', mood: 'port' },
  { file: 'lagoon', title: 'Вілянела «Лагуна»', mood: 'port' },
  { file: 'morning-quay', title: 'Алеманда «Ранок на причалі»', mood: 'port' },
  { file: 'passacaglia', title: 'Пасакалія', mood: 'port' },
  { file: 'folia', title: 'Фолія', mood: 'sea' },
  { file: 'passamezzo-antico', title: 'Гальярда на пассамеццо антіко', mood: 'sea' },
  { file: 'passamezzo-moderno', title: 'Танець на пассамеццо модерно', mood: 'sea' },
  { file: 'mantovana', title: 'Ла Мантована', mood: 'sea' },
  { file: 'ciaccona', title: 'Чакона', mood: 'sea' },
  { file: 'canario', title: 'Канаріо', mood: 'sea' },
  { file: 'open-sea', title: 'Бранль «Відкрите море»', mood: 'sea' },
  { file: 'bergamasca', title: 'Бергамаска', mood: 'tavern' },
  { file: 'full-tankard', title: 'Джига «Повний кухоль»', mood: 'tavern' },
  { file: 'tavern-branle', title: 'Подвійний бранль', mood: 'tavern' },
]

/** At or above this many ducats the purse pours; below it, a few coins clink. */
export const BIG_SUM = 500

/** Which coin sound fits a sum moved in or out of the purse. */
export const coinSound = (amount: number): 'coins-few' | 'coins-many' =>
  Math.abs(amount) >= BIG_SUM ? 'coins-many' : 'coins-few'

const COINS_VOLUME = 0.5

export const MUTE_KEY = 'cargo-and-cannons/muted'

/** Quiet enough to talk over: music sits under the game, not on top of it. */
export const MUSIC_VOLUME = 0.35
/** In a battle the band plays this much softer, so the guns are heard. */
const QUIET_SHARE = 0.4

const FADE_MS = 1500
/** Silence between two tracks, like players turning a page. */
const GAP_MS = 3000

/** The next track for the mood, never the one that just played (when there is a choice). */
export const pickTrack = (mood: Mood, last: string | undefined, random: () => number): Track => {
  const fitting = TRACKS.filter((t) => t.mood === mood)
  const fresh = fitting.filter((t) => t.file !== last)
  const pool = fresh.length > 0 ? fresh : fitting
  return pool[Math.floor(random() * pool.length)] ?? pool[0]!
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

export const readMuted = (storage: Storage | undefined): boolean => {
  try {
    return storage?.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

const writeMuted = (storage: Storage | undefined, muted: boolean) => {
  try {
    storage?.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    // A locked-down browser forgets the choice; the music still obeys it now.
  }
}

const storageOrUndefined = (): Storage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

type Listener = () => void

/** The one music player of the page. */
const createMusic = () => {
  const storage = storageOrUndefined()
  const listeners = new Set<Listener>()
  let muted = readMuted(storage)
  let mood: Mood | undefined
  let volume = MUSIC_VOLUME
  let unlocked = false
  let audio: HTMLAudioElement | undefined
  let playing: Track | undefined
  let fadeTimer: ReturnType<typeof setInterval> | undefined
  let gapTimer: ReturnType<typeof setTimeout> | undefined
  const effects = new Map<string, HTMLAudioElement>()

  const effect = (file: string): HTMLAudioElement => {
    const known = effects.get(file)
    if (known) return known
    const made = new Audio(`${import.meta.env.BASE_URL}sfx/${file}.mp3`)
    made.preload = 'auto'
    made.volume = COINS_VOLUME
    effects.set(file, made)
    return made
  }

  /** Safari lets an element sound later only if it played inside a tap once. */
  const wake = (player: HTMLAudioElement) => {
    player.muted = true
    player.play().then(
      () => {
        // Unless a real sound took it over meanwhile.
        if (!player.muted) return
        player.pause()
        player.currentTime = 0
        player.muted = false
      },
      () => (player.muted = false),
    )
  }

  const element = (): HTMLAudioElement => {
    if (audio) return audio
    audio = new Audio()
    audio.preload = 'auto'
    audio.volume = volume
    audio.addEventListener('ended', () => {
      gapTimer = setTimeout(startNext, GAP_MS)
    })
    return audio
  }

  const stopFade = () => {
    if (fadeTimer !== undefined) clearInterval(fadeTimer)
    fadeTimer = undefined
  }

  const fadeOut = (then: () => void) => {
    const player = element()
    stopFade()
    if (player.paused) return then()
    const step = MUSIC_VOLUME / (FADE_MS / 50)
    fadeTimer = setInterval(() => {
      player.volume = Math.max(0, player.volume - step)
      if (player.volume > 0) return
      stopFade()
      player.pause()
      then()
    }, 50)
  }

  const canPlay = () => unlocked && !muted && !isAway() && mood !== undefined

  function startNext() {
    if (gapTimer !== undefined) clearTimeout(gapTimer)
    gapTimer = undefined
    if (!canPlay() || !mood) return
    const track = pickTrack(mood, playing?.file, Math.random)
    const player = element()
    playing = track
    player.src = `${import.meta.env.BASE_URL}music/${track.file}.mp3`
    player.volume = volume
    player.play().catch(() => {
      // Refused (no tap yet on this browser): the next tap tries again.
    })
  }

  const resume = () => {
    if (!canPlay()) return
    const player = element()
    if (!playing || playing.mood !== mood) return startNext()
    if (player.ended) return
    stopFade()
    player.volume = volume
    player.play().catch(() => {})
  }

  const unlock = () => {
    if (unlocked) return
    unlocked = true
    window.removeEventListener('pointerdown', unlock, true)
    window.removeEventListener('keydown', unlock, true)
    // Called inside the tap itself, which is what Safari needs to allow sound later.
    wake(effect('coins-few'))
    wake(effect('coins-many'))
    if (muted) return wake(element())
    resume()
  }

  // The phone app falls silent when it is put away, and picks the tune up again after.
  onAwayChange((away) => {
    if (away) {
      stopFade()
      if (gapTimer !== undefined) clearTimeout(gapTimer)
      gapTimer = undefined
      audio?.pause()
    } else if (audio?.ended) startNext()
    else resume()
  })

  if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', unlock, true)
    window.addEventListener('keydown', unlock, true)
  }

  return {
    isMuted: () => muted,
    subscribe: (listener: Listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    toggleMuted: () => {
      muted = !muted
      writeMuted(storage, muted)
      listeners.forEach((l) => l())
      if (muted) fadeOut(() => {})
      else resume()
    },
    /** Coins clinking as ducats change hands. */
    playCoins: (amount: number) => {
      if (muted || !unlocked || amount === 0) return
      const player = effect(coinSound(amount))
      player.muted = false
      player.currentTime = 0
      player.play().catch(() => {})
    },
    /** Softer while something louder has the word; a tune fading out is left to it. */
    setQuiet: (quiet: boolean) => {
      volume = quiet ? MUSIC_VOLUME * QUIET_SHARE : MUSIC_VOLUME
      if (audio && fadeTimer === undefined) audio.volume = volume
    },
    /** Harbour, tavern or open sea; a change fades the old tune out and starts a fitting one. */
    setMood: (next: Mood | undefined) => {
      if (next === mood) return
      mood = next
      if (!unlocked || muted) return
      if (!next) return fadeOut(() => {})
      if (playing?.mood === next && audio && !audio.paused) return
      fadeOut(startNext)
    },
  }
}

export const music = createMusic()
