import {
  BELL,
  BELL_AIR,
  CABIN_SPOT,
  CHAIN_CRACKS,
  CHAIN_WEAR,
  CHEST_SPOTS,
  DIVER,
  GUN_SPOTS,
  HAULED,
  LAST_BREATH,
  LOADS,
  REFILL_COST,
  SEA_FLOOR,
  SHARK,
  SPURT,
  SURGE,
  type LoadKind,
} from '../data/galleon.ts'
import { distance, keptIn, led, towards, type Push, type Spot, type Walker } from './roam.ts'
import { createRng } from './rng.ts'

/**
 * One dive to the galleon, played live: a diver swims from the bell to the
 * wreck and back on one breath, while the swell tears at the chain above.
 */

/** «chest-0»: a load keeps its name from dive to dive, so what has been raised is not found again. */
export type LoadId = `${LoadKind}-${number}`

export const kindOf = (id: LoadId): LoadKind => id.slice(0, id.indexOf('-')) as LoadKind

export type Load = Spot & { id: LoadId; kind: LoadKind }

type SharkMood = 'cruising' | 'turning' | 'charging' | 'leaving'

export type Shark = Walker & {
  mood: SharkMood
  /** When it took to this mood. */
  since: number
  /** Where along its round it cruises. */
  round: number
}

export type DiveNews =
  | 'grabbed'
  | 'stowed'
  | 'surge'
  | 'shark'
  | 'bitten'
  | 'fainted'
  | 'cracking'
  | 'airless'

export type DiveEnd = 'raised' | 'parted'

export type DiveRun = {
  seed: number
  /** Which dive of the day's work this is, from 0. */
  dive: number
  time: number
  diver: Walker & {
    breath: number
    carrying?: LoadId | undefined
    /** Out of breath and hauled in on the line. */
    isHauled?: boolean
    spurtUntil: number
    /** Seconds spent getting hold of the load at hand. */
    grabbing: number
  }
  loads: readonly Load[]
  /** What lies in the bell. */
  stowed: readonly LoadId[]
  bellAir: number
  /** 1 for a sound chain, 0 when it parts. */
  chain: number
  /** When the next surge strikes, how hard it tears, and which way it runs. */
  surge: { at: number; tear: number; way: number; count: number }
  sharks: readonly Shark[]
  news: readonly { kind: DiveNews; at: number }[]
  end?: DiveEnd
  /** The diver was caught outside with too little breath when the chain parted. */
  drowned?: boolean
}

export type DiveHelm = {
  push: Push
  spurt?: boolean
  /** The word to the men above, given from inside the bell. */
  raise?: boolean
}

export type DiveSetup = {
  seed: number
  dive: number
  chain: number
  /** Loads already on deck from the dives before. */
  raised: readonly LoadId[]
}

/** The first `count` of the spots in an order of the seed's own. */
const drawn = <T>(spots: readonly T[], count: number, seed: number): T[] => {
  const rng = createRng(seed)
  return spots
    .map((spot) => ({ spot, order: rng() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, count)
    .map(({ spot }) => spot)
}

/** Everything the wreck holds, where it lies before anyone has touched it. */
export const loadsOf = (seed: number): Load[] => [
  ...drawn(CHEST_SPOTS, LOADS.chest.count, seed + 11).map(
    (at, i): Load => ({ ...at, id: `chest-${i}`, kind: 'chest' }),
  ),
  ...drawn(GUN_SPOTS, LOADS.guns.count, seed + 13).map(
    (at, i): Load => ({ ...at, id: `guns-${i}`, kind: 'guns' }),
  ),
  { ...CABIN_SPOT, id: 'cabin-0', kind: 'cabin' },
]

const surgeAfter = (seed: number, count: number, from: number): DiveRun['surge'] => {
  const rng = createRng(seed + 7919 * (count + 1))
  return {
    at: from + SURGE.every.min + rng() * (SURGE.every.max - SURGE.every.min),
    tear: SURGE.tear.min + rng() * (SURGE.tear.max - SURGE.tear.min),
    way: rng() < 0.5 ? 0 : Math.PI,
    count,
  }
}

/** The oval a shark cruises. */
const roundAt = (round: number): Spot => ({ x: Math.cos(round) * 33, y: Math.sin(round) * 21 - 2 })

export const startDive = ({ seed, dive, chain, raised }: DiveSetup): DiveRun => ({
  seed: seed + dive * 104_729,
  dive,
  time: 0,
  diver: {
    x: BELL.x,
    y: BELL.y,
    heading: -Math.PI / 2,
    speed: 0,
    breath: DIVER.breath,
    spurtUntil: -SPURT.rest,
    grabbing: 0,
  },
  loads: loadsOf(seed).filter(({ id }) => !raised.includes(id)),
  stowed: [],
  bellAir: BELL_AIR,
  chain,
  surge: surgeAfter(seed + dive * 104_729, 0, 0),
  sharks: Array.from({ length: SHARK.onDive[dive] ?? 1 }, (_, i): Shark => {
    const round = 3.6 + i * Math.PI
    return {
      ...roundAt(round),
      heading: round + Math.PI / 2,
      speed: SHARK.cruise,
      mood: 'cruising',
      since: 0,
      round,
    }
  }),
  news: [],
})

export const isInBell = (run: DiveRun): boolean => distance(run.diver, BELL) <= BELL.radius

export const isSurging = ({ time, surge }: DiveRun): boolean =>
  time >= surge.at && time < surge.at + SURGE.seconds

export const isSurgeNear = ({ time, surge }: DiveRun): boolean =>
  time < surge.at && time >= surge.at - SURGE.warning

/** The load within reach of a free hand, if any. */
export const loadAtHand = (run: DiveRun): Load | undefined =>
  run.diver.carrying || run.diver.isHauled
    ? undefined
    : run.loads
        .filter((load) => distance(load, run.diver) <= DIVER.reach)
        .sort((a, b) => distance(a, run.diver) - distance(b, run.diver))[0]

export const weightOf = (stowed: readonly LoadId[]): number =>
  stowed.reduce((sum, id) => sum + LOADS[kindOf(id)].weight, 0)

const sharkStep = (
  shark: Shark,
  prey: Spot | undefined,
  time: number,
  dt: number,
): { shark: Shark; turnedOn: boolean } => {
  const age = time - shark.since
  const mood = (next: SharkMood): Shark => ({ ...shark, mood: next, since: time })
  const swim = (to: Push, pace: number): Shark => ({
    ...shark,
    ...led(shark, to, pace, { x: SEA_FLOOR.x + 14, y: SEA_FLOOR.y + 14 }, dt),
  })
  if (shark.mood === 'turning') {
    if (!prey) return { shark: mood('leaving'), turnedOn: false }
    const heading = Math.atan2(prey.y - shark.y, prey.x - shark.x)
    return {
      shark: { ...(age >= SHARK.turning ? mood('charging') : shark), heading },
      turnedOn: false,
    }
  }
  if (shark.mood === 'charging') {
    if (age >= SHARK.chargeSeconds) return { shark: mood('leaving'), turnedOn: false }
    // It goes the way it faced when it set off: whoever swims aside is missed.
    const way = { x: Math.cos(shark.heading), y: Math.sin(shark.heading) }
    return { shark: swim(way, SHARK.charge), turnedOn: false }
  }
  const round = shark.round + (SHARK.cruise * dt) / 28
  const cruised = { ...swim(towards(shark, roundAt(round)), SHARK.cruise * 1.3), round }
  if (shark.mood === 'leaving' && age < SHARK.rest) return { shark: cruised, turnedOn: false }
  if (prey && distance(prey, shark) <= SHARK.sight)
    return { shark: { ...shark, mood: 'turning', since: time }, turnedOn: true }
  return { shark: { ...cruised, mood: 'cruising' }, turnedOn: false }
}

/** Yards a load rolls when it is let go: out of the hand's reach. */
const KNOCKED = 4

/** One moment of the dive. */
export const stepDive = (run: DiveRun, helm: DiveHelm, dt: number): DiveRun => {
  if (run.end) return { ...run, time: run.time + dt }
  const time = run.time + dt
  const news = run.news.filter(({ at }) => time - at < 6)
  const tell = (kind: DiveNews) => news.push({ kind, at: time })
  let { loads, stowed, bellAir, chain, surge } = run
  let diver = { ...run.diver }

  // The swell above.
  if (time >= surge.at && run.time < surge.at) tell('surge')
  const surging = isSurging({ ...run, time })
  const weight = weightOf(stowed)
  chain -= (CHAIN_WEAR.idle + CHAIN_WEAR.weight * weight) * dt
  if (surging) chain -= ((surge.tear + SURGE.weight * weight) / SURGE.seconds) * dt
  if (chain < CHAIN_CRACKS && run.chain >= CHAIN_CRACKS) tell('cracking')
  if (time >= surge.at + SURGE.seconds) surge = surgeAfter(run.seed, surge.count + 1, time)

  // The diver.
  const load = diver.carrying && LOADS[kindOf(diver.carrying)]
  if (helm.spurt && !diver.isHauled && time >= diver.spurtUntil + SPURT.rest && !isInBell(run)) {
    diver.spurtUntil = time + SPURT.seconds
    diver.breath -= SPURT.breath
  }
  const pace = DIVER.speed * (load ? load.pace : 1) * (time < diver.spurtUntil ? SPURT.pace : 1)
  const inBell = isInBell(run)
  const drift =
    surging && !inBell
      ? { x: Math.cos(surge.way) * SURGE.push, y: Math.sin(surge.way) * SURGE.push }
      : undefined
  diver = diver.isHauled
    ? { ...diver, ...led(diver, towards(diver, BELL), HAULED.speed, SEA_FLOOR, dt) }
    : { ...diver, ...led(diver, helm.push, pace, SEA_FLOOR, dt, drift) }

  if (isInBell({ ...run, diver })) {
    if (diver.isHauled) {
      diver.isHauled = false
      bellAir -= HAULED.air
    }
    const breathed = Math.min(DIVER.breath - diver.breath, DIVER.refill * dt)
    diver.breath += breathed
    bellAir -= breathed * REFILL_COST
    if (diver.carrying) {
      stowed = [...stowed, diver.carrying]
      diver.carrying = undefined
      tell('stowed')
    }
  } else if (!diver.isHauled) {
    diver.breath -= dt
    /** Lets the load fall; a blow knocks it some way off. */
    const drop = (blow = 0) => {
      if (!diver.carrying) return
      const at = keptIn(
        { x: diver.x + Math.cos(blow) * KNOCKED, y: diver.y + Math.sin(blow) * KNOCKED },
        SEA_FLOOR,
      )
      loads = [...loads, { ...at, id: diver.carrying, kind: kindOf(diver.carrying) }]
      diver.carrying = undefined
    }
    if (diver.breath <= 0) {
      drop()
      diver = { ...diver, breath: 0, isHauled: true }
      tell('fainted')
    }
    const hand = loadAtHand({ ...run, diver, loads })
    diver.grabbing = hand ? diver.grabbing + dt : 0
    if (hand && diver.grabbing >= LOADS[hand.kind].grab) {
      diver.carrying = hand.id
      diver.grabbing = 0
      loads = loads.filter(({ id }) => id !== hand.id)
      tell('grabbed')
    }
    // Sharks last: a bite undoes what the hand has just done.
    const biter = run.sharks.find(
      (shark) => shark.mood === 'charging' && distance(shark, diver) <= SHARK.bite,
    )
    if (biter) {
      drop(biter.heading)
      diver.breath = Math.max(0.01, diver.breath - SHARK.breath)
      diver.grabbing = 0
      tell('bitten')
    }
  }

  const bitten = news.some(({ kind, at }) => kind === 'bitten' && at === time)
  const prey = isInBell({ ...run, diver }) || diver.isHauled ? undefined : diver
  const sharks = run.sharks.map((shark) => {
    if (bitten && shark.mood === 'charging')
      return { ...shark, mood: 'leaving' as const, since: time }
    const next = sharkStep(shark, prey, time, dt)
    if (next.turnedOn) tell('shark')
    return next.shark
  })

  bellAir = Math.max(0, bellAir - dt)
  if (bellAir < 15 && run.bellAir >= 15) tell('airless')
  const next: DiveRun = {
    ...run,
    time,
    diver,
    loads,
    stowed,
    bellAir,
    chain: Math.max(0, chain),
    surge,
    sharks,
    news,
  }
  if (chain <= 0)
    return { ...next, end: 'parted', drowned: prey !== undefined && diver.breath < LAST_BREATH }
  // Out of air the men above wind the bell up by themselves; the diver holds on to its rim.
  if (bellAir <= 0 || (helm.raise && isInBell(next))) return { ...next, end: 'raised' }
  return next
}
