/**
 * Single sounds: the guns and blades of a battle, thunder, a door. Each is a
 * few sources laid over one another, several takes of the common ones so a
 * broadside or a melee never repeats itself.
 */
import { makeRandom } from '../music/synth.ts'
import { finish, tape, type Tape } from './mix.ts'

export type Effect = { file: string; seconds: number; room: number; play: (track: Tape) => void }

/** The report of a ship's gun: the crack of the powder, the body of the shot, the roll over the water. */
const cannon = (track: Tape, rate: number) => {
  track.add('gunshot-rifle', 0, { gain: 0.9, rate: 0.6 * rate, below: 3500, above: 120, keep: 0.8, fadeOut: 0.5 })
  track.add('explosion-near', 0, { gain: 2, rate: 0.8 * rate })
  track.add('shot-heavy', 0, { gain: 0.4, rate: 1.7 * rate })
  track.add('explosion-big', 0.01, { gain: 0.4, rate: 1.5 * rate })
  track.add('explosion-far', 0.12, { gain: 0.35, rate: 1.4 * rate, fadeIn: 0.15, fadeOut: 1, keep: 3 })
}

/** One firelock: the rifle's crack without its modern whip, and a puff of loose powder. */
const firelock = (track: Tape, rate: number, body: number) => {
  track.add('gunshot-rifle', 0, { gain: 1, rate, below: 5000, keep: 1.4, fadeOut: 0.6 })
  track.add('explosion-near', 0, { gain: body, rate: 1.7 * rate, above: 150, keep: 0.8, fadeOut: 0.4 })
}

const clang = (track: Tape, rate: number) => {
  track.add('clash-sword', 0, { gain: 1, rate, above: 300 })
  track.add('hit-metal', 0.01, { gain: 0.12, rate: 2.1 * rate, above: 600 })
}

const slash = (track: Tape, rate: number) => {
  track.add('sword-swing', 0, { gain: 0.7, rate })
  track.add('sword-cut', 0.14, { gain: 0.9, rate })
}

/** Many small things falling or striking one after another. */
const patter = (
  track: Tape,
  name: string,
  { count, over, from, gain, rate, seed }: { count: number; over: number; from: number; gain: number; rate: number; seed: number },
) => {
  const random = makeRandom(seed)
  for (let i = 0; i < count; i++)
    track.add(name, from + random() ** 1.6 * over, {
      gain: gain * (0.4 + random() * 0.6),
      rate: rate * (0.8 + random() * 0.5),
    })
}

export const EFFECTS: readonly Effect[] = [
  { file: 'cannon-1', seconds: 3, room: 0.12, play: (t) => cannon(t, 1) },
  { file: 'cannon-2', seconds: 3, room: 0.12, play: (t) => cannon(t, 0.9) },
  { file: 'cannon-3', seconds: 3, room: 0.12, play: (t) => cannon(t, 1.12) },
  {
    // The canister bursts and its musket balls tear the air like thrown gravel.
    file: 'grape-shot',
    seconds: 2.4,
    room: 0.1,
    play: (t) => {
      cannon(t, 1.2)
      t.add('hail-car', 0.05, { gain: 1.1, rate: 1.7, from: 3, keep: 1.5, above: 1500, fadeOut: 0.6 })
      patter(t, 'sword-swing', { count: 7, over: 0.5, from: 0.05, gain: 0.35, rate: 2.2, seed: 5 })
    },
  },
  {
    // Two half-balls whirling on their chain.
    file: 'chain-shot',
    seconds: 2.6,
    room: 0.1,
    play: (t) => {
      cannon(t, 1.05)
      t.add('chain-rattle', 0.08, { gain: 1.8, rate: 0.8, fadeOut: 0.4 })
      for (let turn = 0; turn < 6; turn++)
        t.add('sword-swing', 0.1 + turn * 0.13, { gain: 0.6 - turn * 0.08, rate: 1.2 })
    },
  },
  { file: 'musket-1', seconds: 1.4, room: 0.08, play: (t) => firelock(t, 0.8, 0.7) },
  { file: 'musket-2', seconds: 1.4, room: 0.08, play: (t) => firelock(t, 0.9, 0.6) },
  { file: 'pistol-1', seconds: 1.1, room: 0.06, play: (t) => firelock(t, 1.15, 0.4) },
  { file: 'pistol-2', seconds: 1.1, room: 0.06, play: (t) => firelock(t, 1.3, 0.35) },
  { file: 'clang-1', seconds: 0.9, room: 0.06, play: (t) => clang(t, 1) },
  { file: 'clang-2', seconds: 0.9, room: 0.06, play: (t) => clang(t, 0.86) },
  { file: 'clang-3', seconds: 0.9, room: 0.06, play: (t) => clang(t, 1.14) },
  { file: 'slash-1', seconds: 1, room: 0.04, play: (t) => slash(t, 1) },
  { file: 'slash-2', seconds: 1, room: 0.04, play: (t) => slash(t, 1.15) },
  { file: 'draw-sword', seconds: 1.6, room: 0.06, play: (t) => t.add('sword-draw', 0) },
  {
    // A ball through the planking: the blow, the oak giving way, splinters on the deck.
    file: 'hull-hit-1',
    seconds: 1.6,
    room: 0.08,
    play: (t) => {
      t.add('break-crate', 0, { gain: 1.2, rate: 0.75 })
      t.add('hit-wood', 0, { gain: 1, rate: 0.6 })
      patter(t, 'hit-wood', { count: 9, over: 0.9, from: 0.15, gain: 0.25, rate: 2, seed: 11 })
    },
  },
  {
    file: 'hull-hit-2',
    seconds: 1.6,
    room: 0.08,
    play: (t) => {
      t.add('break-crate', 0, { gain: 1.2, rate: 0.9 })
      t.add('drop-sack', 0, { gain: 1, rate: 0.7 })
      patter(t, 'hit-wood', { count: 7, over: 0.8, from: 0.1, gain: 0.3, rate: 2.3, seed: 12 })
    },
  },
  {
    file: 'sail-hit',
    seconds: 1.4,
    room: 0.05,
    play: (t) => {
      t.add('cloth-tear', 0, { gain: 0.8, rate: 0.8 })
      t.add('cloth-flag', 0.1, { gain: 0.6, rate: 0.8 })
    },
  },
  {
    // Grape sweeping the deck: small shot rattling on wood and iron.
    file: 'grape-hit',
    seconds: 1.2,
    room: 0.06,
    play: (t) => {
      patter(t, 'hit-wood', { count: 14, over: 0.6, from: 0, gain: 0.7, rate: 1.8, seed: 13 })
      patter(t, 'hit-metal', { count: 3, over: 0.4, from: 0.05, gain: 0.2, rate: 2.6, seed: 14 })
    },
  },
  {
    file: 'splash-1',
    seconds: 1.6,
    room: 0.05,
    play: (t) => {
      t.add('splash-big', 0, { gain: 0.8, above: 90 })
      t.add('splash-plunge', 0.05, { gain: 0.5, rate: 0.7 })
    },
  },
  {
    file: 'splash-2',
    seconds: 1.4,
    room: 0.05,
    play: (t) => {
      t.add('splash-big', 0, { gain: 0.6, rate: 1.2, above: 120 })
      t.add('splash-plunge', 0, { gain: 0.8, rate: 0.85 })
    },
  },
  { file: 'roar', seconds: 3, room: 0.08, play: (t) => {
    t.add('crowd-cheer', 0, { gain: 1, rate: 0.72, below: 3000, keep: 2.1, fadeIn: 0.12, fadeOut: 0.9 })
    t.add('crowd-cheer', 0.05, { gain: 0.7, rate: 0.6, from: 1, keep: 1.7, below: 2200, fadeIn: 0.2, fadeOut: 0.9 })
  } },
  { file: 'cheer', seconds: 5, room: 0.08, play: (t) => {
    t.add('crowd-cheer', 0, { gain: 1, rate: 0.88, below: 5000, fadeIn: 0.08, fadeOut: 1.2 })
    t.add('crowd-cheer', 0.1, { gain: 0.6, rate: 0.75, from: 0.6, keep: 3.4, below: 3000, fadeOut: 1.2 })
  } },
  { file: 'fall', seconds: 1, room: 0.05, play: (t) => {
    t.add('person-fall', 0, { from: 0.55, keep: 0.9, gain: 1, fadeOut: 0.2 })
    t.add('drop-sack', 0.02, { gain: 0.5, rate: 0.9 })
  } },
  {
    // Grapnels bite the rail and the hulls grind together.
    file: 'grapple',
    seconds: 3,
    room: 0.08,
    play: (t) => {
      t.add('chain-rattle', 0, { gain: 2, rate: 0.7 })
      t.add('hit-metal', 0.05, { gain: 0.3, rate: 1.4 })
      t.add('hit-wood', 0.5, { gain: 1, rate: 0.5 })
      t.add('door-creak', 0.6, { gain: 0.5, rate: 0.5, keep: 1.1, below: 1500, fadeOut: 0.5 })
    },
  },
  {
    file: 'patching',
    seconds: 4,
    room: 0.06,
    play: (t) => {
      t.add('hammer-nail', 0, { gain: 0.9, rate: 0.9 })
      t.add('saw-wood', 0.4, { gain: 0.35, rate: 0.85, below: 4500 })
      t.add('hammer-nail', 2.1, { gain: 1, rate: 1.05, fadeOut: 0.3 })
    },
  },
  {
    // The masts go over, then the sea closes in.
    file: 'sinking',
    seconds: 6,
    room: 0.12,
    play: (t) => {
      t.add('tree-fall', 0, { gain: 1, rate: 0.8, keep: 3.4, fadeOut: 1 })
      t.add('break-crate', 0.3, { gain: 1, rate: 0.6 })
      t.add('door-creak', 0.6, { gain: 0.6, rate: 0.4, below: 1200, keep: 1.4, fadeOut: 0.5 })
      t.add('splash-big', 2.2, { gain: 1.1, rate: 0.6 })
      t.add('splash-big', 2.9, { gain: 0.7, rate: 0.75 })
      t.add('waves-rocks', 2.4, { gain: 1, rate: 0.9, keep: 3.2, fadeIn: 0.4, fadeOut: 1.8 })
    },
  },
  {
    file: 'storm',
    seconds: 8,
    room: 0.05,
    play: (t) => {
      t.add('wind-gale', 0, { gain: 0.6, rate: 0.75, fadeIn: 0.5, fadeOut: 2 })
      t.add('waves-rocks', 0.2, { gain: 1, rate: 0.8, fadeIn: 0.3, fadeOut: 1.5 })
      t.add('thunder-roll', 0.4, { gain: 1.2, fadeOut: 1.5 })
      t.add('door-creak', 2, { gain: 0.3, rate: 0.5, below: 1200, keep: 1.4, fadeOut: 0.5 })
    },
  },
  { file: 'door', seconds: 2.2, room: 0.1, play: (t) => t.add('door-opening', 0, { rate: 0.92 }) },
]

export const renderEffect = ({ seconds, room, play }: Effect): Float32Array => {
  const track = tape(seconds)
  play(track)
  const { samples } = track
  // The room's tail never ends in a click.
  const finished = finish(samples, room, { peak: 0.9 })
  const fade = Math.min(finished.length, 6400)
  for (let i = 0; i < fade; i++) finished[finished.length - 1 - i]! *= i / fade
  return finished
}
