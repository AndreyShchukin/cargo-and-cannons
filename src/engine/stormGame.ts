import { STORM_CREW_LOSS, STORM_CARGO_LOSS, STORM_HULL_DAMAGE } from '../data/events.ts'
import {
  BEAM_SEA,
  BREAKER,
  GIANT,
  HOLDING,
  STORM_COURSE,
  STORM_ROOM,
  STORM_SHIP,
  WAVE_KINDS,
  WAVE_WARNING,
  type WaveKind,
} from '../data/stormGame.ts'
import { createRng, type Rng } from './rng.ts'

/** The storm at the helm, played live: every wave is seen coming, and every one can be met unharmed. */

type Coming = { id: number; /** When it strikes, seconds into the storm. */ at: number }

export type Wave =
  | (Coming & { kind: 'breaker'; /** The middle of the opening and half its width. */ gap: number; half: number })
  | (Coming & { kind: 'beam'; /** -1 from port, 1 from starboard. */ side: -1 | 1 })
  | (Coming & { kind: 'giant' })

export type StormRun = {
  seed: number
  time: number
  waves: readonly Wave[]
  ship: {
    /** Yards run since the storm began. */
    run: number
    /** Yards off the middle, to starboard. */
    y: number
    /** Radians off her course, to starboard. */
    heading: number
    /** Seconds the crew has been holding fast. */
    held: number
  }
  /** Waves met so far, and whether they struck her. */
  met: readonly { id: number; kind: WaveKind; at: number; struck: boolean }[]
  end?: 'through'
}

export type StormHelm = {
  /** -1 hard to port, 1 hard to starboard. */
  steer: number
  hold: boolean
}

const mix = (range: { first: number; last: number }, t: number): number =>
  range.first + (range.last - range.first) * t

const shuffled = (rng: Rng, kinds: readonly WaveKind[]): WaveKind[] => {
  const left = [...kinds]
  const out: WaveKind[] = []
  while (left.length > 0) out.push(...left.splice(Math.floor(rng() * left.length), 1))
  return out
}

/** One wave of each kind in turn to learn them by, then rounds of all three in any order. */
const wavesOf = (seed: number): Wave[] => {
  const rng = createRng(seed + 31)
  const kinds: WaveKind[] = [...WAVE_KINDS]
  while (kinds.length < STORM_COURSE.waves) {
    const round = shuffled(rng, WAVE_KINDS)
    // Never two of a kind running.
    if (round[0] !== kinds.at(-1)) kinds.push(...round)
  }
  let at: number = STORM_COURSE.first
  return kinds.slice(0, STORM_COURSE.waves).map((kind, id): Wave => {
    const t = id / (STORM_COURSE.waves - 1)
    if (id > 0) at += mix(STORM_COURSE.gap, t)
    if (kind === 'giant') return { id, at, kind }
    const side = rng() < 0.5 ? -1 : 1
    if (kind === 'beam') return { id, at, kind, side }
    const half = mix(BREAKER.opening, t)
    const { min, max } = BREAKER.aside
    return { id, at, kind, half, gap: side * (min + rng() * (max - min)) }
  })
}

export const startStorm = (seed: number): StormRun => ({
  seed,
  time: 0,
  waves: wavesOf(seed),
  ship: { run: 0, y: 0, heading: 0, held: 0 },
  met: [],
})

/** The waves in sight that have not struck yet, the nearest first. */
export const wavesAhead = ({ waves, time }: StormRun): Wave[] =>
  waves.filter(({ at }) => at > time && at - time <= WAVE_WARNING)

export const isHoldingFast = ({ ship }: StormRun): boolean => ship.held >= HOLDING.seconds

/** Whether the ship as she lies now would come through this wave unharmed. */
export const isReadyFor = (run: StormRun, wave: Wave): boolean => {
  const { ship } = run
  if (wave.kind === 'breaker') return Math.abs(ship.y - wave.gap) <= wave.half
  if (wave.kind === 'beam')
    return Math.abs(ship.heading - wave.side * BEAM_SEA.bearing) <= BEAM_SEA.slack
  return Math.abs(ship.heading) <= GIANT.slack && isHoldingFast(run)
}

/** One moment of the storm. */
export const stepStorm = (run: StormRun, helm: StormHelm, dt: number): StormRun => {
  const time = run.time + dt
  const { ship } = run
  const answers = STORM_SHIP.answers * (helm.hold ? HOLDING.helm : 1)
  const wanted = Math.max(-1, Math.min(1, helm.steer)) * STORM_SHIP.turn
  const heading = ship.heading + (wanted - ship.heading) * Math.min(1, dt * answers)
  const y = ship.y + Math.sin(heading) * STORM_SHIP.speed * dt
  const next: StormRun = {
    ...run,
    time,
    ship: {
      run: ship.run + STORM_SHIP.speed * dt,
      y: Math.max(-STORM_ROOM, Math.min(STORM_ROOM, y)),
      heading,
      held: helm.hold ? ship.held + dt : 0,
    },
  }
  if (run.end) return next
  const striking = run.waves.filter(({ at }) => at > run.time && at <= time)
  const met = [
    ...run.met,
    ...striking.map((wave) => ({
      id: wave.id,
      kind: wave.kind,
      at: wave.at,
      struck: !isReadyFor(next, wave),
    })),
  ]
  const last = run.waves.at(-1)?.at ?? 0
  return { ...next, met, ...(time >= last + STORM_COURSE.calm && { end: 'through' as const }) }
}

/** What she has at stake in the storm. */
export type Stake = {
  /** Her hull when new, and as it is now. */
  hull: number
  hullNow: number
  sailors: number
  /** Units of the one good the sea can get at. */
  goods: number
  /** How hard storms fall on her hull and on her cargo: her build, wear, officers and the captain's skill. */
  hullFactor?: number
  goodsFactor?: number
}

export type StormToll = { hull: number; sailors: number; goods: number }

/**
 * What each of these waves takes as it strikes, in turn. The first beam sea
 * only batters her side, a warning; after it each one takes a man, while there
 * are men the sea may have. With nobody to lose or an empty hold, it is the hull.
 */
const takenInTurn = (kinds: readonly WaveKind[], stake: Stake): (keyof StormToll)[] => {
  const mostHands = Math.min(Math.ceil(stake.sailors / 10), STORM_CREW_LOSS.max)
  let beams = 0
  return kinds.map((kind) => {
    if (kind === 'giant' && stake.goods > 0) return 'goods'
    if (kind !== 'beam') return 'hull'
    beams += 1
    return beams > BEAM_SEA.warnings && beams <= BEAM_SEA.warnings + mostHands ? 'sailors' : 'hull'
  })
}

const struckBy = (run: StormRun): WaveKind[] =>
  run.met.filter(({ struck }) => struck).map(({ kind }) => kind)

/** What the last wave that struck her took. */
export const lastTaken = (run: StormRun, stake: Stake): keyof StormToll | undefined =>
  takenInTurn(struckBy(run), stake).at(-1)

/**
 * What the waves have taken so far: every one that strikes takes something, all
 * of them missed come to the worst a storm left to chance can do, and she
 * always stays afloat.
 */
export const tollOf = (run: StormRun, stake: Stake): StormToll => {
  const { hullFactor = 1, goodsFactor = 1 } = stake
  const taken = takenInTurn(struckBy(run), stake)
  const worst = takenInTurn(run.waves.map(({ kind }) => kind), stake)
  const strikes = (what: keyof StormToll) => taken.filter((each) => each === what).length
  /** So much of the worst, and never less than one for each wave. */
  const lost = (what: 'hull' | 'goods', most: number) => {
    const all = Math.max(1, worst.filter((each) => each === what).length)
    return Math.max(strikes(what), Math.round((most * strikes(what)) / all))
  }
  return {
    hull: Math.min(stake.hullNow - 1, lost('hull', stake.hull * STORM_HULL_DAMAGE.max * hullFactor)),
    sailors: strikes('sailors'),
    goods: Math.min(stake.goods, lost('goods', stake.goods * STORM_CARGO_LOSS.max * goodsFactor)),
  }
}
