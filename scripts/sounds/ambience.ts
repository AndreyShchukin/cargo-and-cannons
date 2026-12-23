/**
 * The background of each place: a bed that never stops (waves, a crowd, a
 * fire) and small things heard now and then over it. Every place is one
 * recording of a minute or so; the game lays its end over its beginning.
 */
import { makeRandom, SAMPLE_RATE } from '../music/synth.ts'
import { finish, source, tape, type Shape, type Tape } from './mix.ts'

const SECONDS = 54

type Random = () => number

const between = (random: Random, low: number, high: number) => low + random() * (high - low)

/**
 * A steady background out of a six-second source: overlapping pieces from
 * random places in it, each at its own pitch, so no loop can be made out.
 */
const bed = (track: Tape, name: string, random: Random, gain: number, shape: Shape = {}) => {
  const whole = source(name).length / SAMPLE_RATE
  const piece = 4
  const lap = 1.5
  const rate = shape.rate ?? 1
  for (let at = -lap; at < SECONDS; ) {
    const speed = rate * between(random, 0.94, 1.06)
    track.add(name, at, {
      ...shape,
      gain,
      rate: speed,
      from: between(random, 0, Math.max(0, whole - piece)),
      keep: piece,
      fadeIn: lap,
      fadeOut: lap,
    })
    at += piece / speed - lap
  }
}

type Heard = Shape & {
  /** The usual pause between one and the next, in seconds. */
  every: number
  /** How far its pitch wanders to either side. */
  wander?: number
}

/** Something heard now and then, never on the beat and never twice alike. */
const nowAndThen = (track: Tape, sounds: string | Float32Array | readonly (string | Float32Array)[], random: Random, heard: Heard) => {
  const { every, wander = 0.08, gain = 1, rate = 1, ...shape } = heard
  const choice = Array.isArray(sounds) ? sounds : [sounds]
  for (let at = every * random(); at < SECONDS - 3; at += every * between(random, 0.6, 1.4)) {
    track.add(choice[Math.floor(random() * choice.length)]!, at, {
      ...shape,
      gain: gain * between(random, 0.55, 1),
      rate: rate * between(random, 1 - wander, 1 + wander),
    })
  }
}

/** Blows of a craftsman: a few in a steady rhythm, then a rest. */
const blows = (track: Tape, name: string, random: Random, heard: Heard & { count: number; pace: number }) => {
  const { every, count, pace, gain = 1, rate = 1, wander = 0.03, ...shape } = heard
  for (let at = every * random() * 0.5; at < SECONDS - count * pace - 1; at += every * between(random, 0.7, 1.3)) {
    const hits = Math.max(2, Math.round(count * between(random, 0.7, 1.2)))
    for (let hit = 0; hit < hits; hit++)
      track.add(name, at + hit * pace + between(random, -0.02, 0.02), {
        ...shape,
        gain: gain * between(random, 0.7, 1),
        rate: rate * between(random, 1 - wander, 1 + wander),
      })
  }
}

/** A gull: a run of falling cries, each a bright reedy tone that breaks upward and slides down. */
const gull = (random: Random): Float32Array => {
  const cries = 2 + Math.floor(random() * 4)
  const track = tape(cries * 0.42 + 0.5)
  const pitch = between(random, 1050, 1350)
  let at = 0
  for (let cry = 0; cry < cries; cry++) {
    const length = between(random, 0.2, 0.34) * (cry === 0 ? 1.5 : 1)
    const sound = new Float32Array(Math.ceil(length * SAMPLE_RATE))
    let phase = 0
    for (let i = 0; i < sound.length; i++) {
      const part = i / sound.length
      const bend = part < 0.18 ? 0.8 + (part / 0.18) * 0.45 : 1.25 - ((part - 0.18) / 0.82) ** 0.8 * 0.5
      const rasp = 1 + 0.018 * Math.sin((2 * Math.PI * 62 * i) / SAMPLE_RATE)
      phase += (2 * Math.PI * pitch * bend * rasp) / SAMPLE_RATE
      const tone = Math.sin(phase) + 0.55 * Math.sin(2 * phase) + 0.3 * Math.sin(3 * phase) + 0.12 * Math.sin(4 * phase)
      sound[i] = tone * 0.3 * Math.sin(Math.PI * Math.min(1, part * 1.02)) ** 0.7
    }
    track.add(sound, at, { gain: 1 - cry * 0.1 })
    at += length + between(random, 0.05, 0.12)
  }
  return track.samples
}

const gulls = (random: Random) => Array.from({ length: 5 }, () => gull(random))

export type Ambience = { file: string; room: number; loudness: number; seed: number; play: (track: Tape, random: Random) => void }

export const AMBIENCES: readonly Ambience[] = [
  {
    file: 'sea',
    room: 0,
    loudness: 0.09,
    seed: 101,
    play: (track, random) => {
      bed(track, 'waves-rocks', random, 1, { rate: 0.8, below: 2600 })
      bed(track, 'waves-sand', random, 0.6, { rate: 0.7, below: 3500 })
      bed(track, 'wind-open', random, 0.35, { below: 1400 })
      nowAndThen(track, 'door-creak', random, { every: 11, gain: 0.05, rate: 0.55, wander: 0.15, below: 900, fadeIn: 0.2, fadeOut: 0.4 })
      nowAndThen(track, 'cloth-flag', random, { every: 9, gain: 0.1, rate: 0.75, below: 2500 })
      nowAndThen(track, gulls(random), random, { every: 24, gain: 0.05, below: 3000 })
    },
  },
  {
    file: 'quay',
    room: 0.1,
    loudness: 0.09,
    seed: 102,
    play: (track, random) => {
      bed(track, 'waves-pebbles', random, 0.8, { rate: 0.8, below: 3000 })
      bed(track, 'cafe-busy', random, 0.22, { below: 1300, rate: 0.95 })
      nowAndThen(track, gulls(random), random, { every: 6, gain: 0.13, wander: 0.12, below: 4500 })
      nowAndThen(track, 'door-creak', random, { every: 8, gain: 0.08, rate: 0.55, wander: 0.15, below: 1200, fadeIn: 0.2, fadeOut: 0.4 })
      nowAndThen(track, ['drop-sack', 'hit-wood', 'step-wood'], random, { every: 5, gain: 0.25, below: 1500 })
      nowAndThen(track, 'horse-trot', random, { every: 22, gain: 0.1, below: 2200, fadeIn: 0.5, fadeOut: 0.8 })
      nowAndThen(track, 'chain-rattle', random, { every: 19, gain: 0.1, rate: 0.6, below: 4000 })
      nowAndThen(track, 'whistle-person', random, { every: 31, gain: 0.05, below: 3000 })
      nowAndThen(track, 'dog-bark', random, { every: 27, gain: 0.08, below: 2000 })
    },
  },
  {
    file: 'tavern',
    room: 0.16,
    loudness: 0.11,
    seed: 103,
    play: (track, random) => {
      bed(track, 'cafe-busy', random, 0.8, { below: 3500 })
      bed(track, 'cafe-busy', random, 0.5, { rate: 0.86, below: 2000 })
      bed(track, 'fire-camp', random, 0.35, { below: 6000 })
      nowAndThen(track, 'laugh-crowd', random, { every: 13, gain: 0.28, rate: 0.93, below: 3000 })
      nowAndThen(track, 'laugh-person', random, { every: 17, gain: 0.22, rate: 0.88, below: 3000 })
      nowAndThen(track, ['cup-set', 'bottle-clink'], random, { every: 3.2, gain: 0.2, rate: 0.8, wander: 0.15, below: 5000 })
      nowAndThen(track, ['hit-wood', 'step-wood'], random, { every: 5, gain: 0.3, wander: 0.12 })
      nowAndThen(track, 'drink-pour', random, { every: 21, gain: 0.12, rate: 0.85, keep: 2.6, fadeIn: 0.1, fadeOut: 0.5 })
      nowAndThen(track, 'cork-pop', random, { every: 26, gain: 0.2 })
      nowAndThen(track, 'cutlery-plate', random, { every: 9, gain: 0.12, rate: 0.9 })
      nowAndThen(track, 'dice-roll', random, { every: 15, gain: 0.25 })
      nowAndThen(track, 'floor-creak', random, { every: 12, gain: 0.15, rate: 0.7, below: 5000 })
    },
  },
  {
    file: 'market',
    room: 0.08,
    loudness: 0.1,
    seed: 104,
    play: (track, random) => {
      bed(track, 'cafe-busy', random, 0.7, { rate: 1.06, below: 4000, above: 180 })
      bed(track, 'cafe-busy', random, 0.5, { rate: 0.9, below: 1800 })
      nowAndThen(track, 'chicken-cluck', random, { every: 6, gain: 0.16, wander: 0.14 })
      nowAndThen(track, ['goat-bleat', 'sheep-bleat'], random, { every: 14, gain: 0.13, below: 4000 })
      nowAndThen(track, 'coins-handful', random, { every: 8, gain: 0.13, above: 1500 })
      nowAndThen(track, 'horse-trot', random, { every: 15, gain: 0.18, fadeIn: 0.4, fadeOut: 0.6, below: 3500 })
      nowAndThen(track, 'donkey-bray', random, { every: 40, gain: 0.07, keep: 4, fadeOut: 0.6, below: 2500 })
      nowAndThen(track, ['drop-sack', 'hit-wood', 'chest-open'], random, { every: 6, gain: 0.25 })
      nowAndThen(track, 'dog-bark', random, { every: 23, gain: 0.1, below: 2500 })
      nowAndThen(track, 'rooster-crow', random, { every: 45, gain: 0.1, below: 3000 })
      nowAndThen(track, 'laugh-person', random, { every: 24, gain: 0.12, below: 2500 })
      nowAndThen(track, 'wings-flap', random, { every: 28, gain: 0.08 })
    },
  },
  {
    file: 'bank',
    room: 0.3,
    loudness: 0.05,
    seed: 105,
    play: (track, random) => {
      bed(track, 'clock-ticktock', random, 0.35, { rate: 0.7, below: 3000 })
      bed(track, 'cafe-busy', random, 0.12, { rate: 0.85, below: 700 })
      nowAndThen(track, 'pencil-write', random, { every: 6, gain: 0.4, rate: 1.1, above: 1200, fadeIn: 0.1, fadeOut: 0.2 })
      nowAndThen(track, 'page-turn', random, { every: 9, gain: 0.3, rate: 0.9 })
      nowAndThen(track, ['coins-handful', 'coins-floor'], random, { every: 7, gain: 0.25, above: 900 })
      nowAndThen(track, 'stamp-press', random, { every: 15, gain: 0.3 })
      nowAndThen(track, 'keys-jingle', random, { every: 23, gain: 0.15, rate: 0.85 })
      nowAndThen(track, ['chest-open', 'lock-key'], random, { every: 21, gain: 0.25, rate: 0.85 })
      nowAndThen(track, 'floor-creak', random, { every: 18, gain: 0.15, rate: 0.7, below: 4000 })
    },
  },
  {
    file: 'workshops',
    room: 0.1,
    loudness: 0.08,
    seed: 106,
    play: (track, random) => {
      bed(track, 'fire-camp', random, 0.35, { below: 5000 })
      bed(track, 'cafe-busy', random, 0.12, { below: 900 })
      blows(track, 'anvil-strike', random, { every: 9, count: 5, pace: 0.62, gain: 0.12, rate: 0.8, below: 6000 })
      blows(track, 'hit-wood', random, { every: 12, count: 4, pace: 0.5, gain: 0.35 })
      nowAndThen(track, 'saw-wood', random, { every: 9, gain: 0.28, rate: 0.85, below: 4500, fadeIn: 0.1, fadeOut: 0.2 })
      nowAndThen(track, 'broom-sweep', random, { every: 13, gain: 0.12, rate: 0.8 })
      nowAndThen(track, 'chicken-cluck', random, { every: 11, gain: 0.12, wander: 0.14 })
      nowAndThen(track, 'drop-sack', random, { every: 8, gain: 0.35 })
      nowAndThen(track, 'horse-neigh', random, { every: 38, gain: 0.12, below: 3000 })
      nowAndThen(track, 'sheep-bleat', random, { every: 24, gain: 0.1, below: 3000 })
    },
  },
  {
    file: 'shipyard',
    room: 0.12,
    loudness: 0.08,
    seed: 107,
    play: (track, random) => {
      bed(track, 'waves-pebbles', random, 0.4, { rate: 0.8, below: 2200 })
      blows(track, 'hit-wood', random, { every: 6, count: 6, pace: 0.42, gain: 0.5, rate: 1.1 })
      nowAndThen(track, 'hammer-nail', random, { every: 8, gain: 0.35, rate: 0.85, below: 5000 })
      nowAndThen(track, 'saw-wood', random, { every: 6, gain: 0.4, rate: 0.75, below: 4000, fadeIn: 0.1, fadeOut: 0.2 })
      blows(track, 'anvil-strike', random, { every: 17, count: 4, pace: 0.7, gain: 0.05, rate: 0.75, below: 5000 })
      nowAndThen(track, 'door-creak', random, { every: 10, gain: 0.14, rate: 0.5, wander: 0.15, below: 1200, fadeIn: 0.2, fadeOut: 0.4 })
      nowAndThen(track, 'chain-rattle', random, { every: 16, gain: 0.14, rate: 0.6, below: 4500 })
      nowAndThen(track, gulls(random), random, { every: 13, gain: 0.07, wander: 0.12, below: 3500 })
    },
  },
]

export const renderAmbience = ({ room, loudness, seed, play }: Ambience): Float32Array => {
  const track = tape(SECONDS)
  play(track, makeRandom(seed))
  return finish(track.samples, room, { rms: loudness })
}
