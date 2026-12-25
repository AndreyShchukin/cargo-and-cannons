import {
  ALL_ARMFULS,
  BLOWHOLE,
  BOAT,
  DAYLIGHT,
  DUSK_WARNING,
  HEWING,
  LISTENING,
  LUMPS,
  MATES,
  SINKING,
  SPOUT,
  STIR,
  WALKER,
  WHALE_BACK,
  type LumpKind,
} from '../data/whale.ts'
import { distance, led, strengthOf, towards, type Push, type Spot, type Walker } from './roam.ts'
import { createRng, type Rng } from './rng.ts'

/**
 * The hours on the whale's back, played live: carry ambergris to the boat,
 * stand still while it listens, and be off before it dives.
 */

export type Lump = Spot & {
  id: number
  kind: LumpKind
  /** Strokes of the axe it still takes; 0 for one that can be picked up. */
  strokes: number
  /** The mate who has set out for it. */
  claimedBy?: number | undefined
}

export type Mate = Walker & { carrying: number; goal?: number | undefined; picking: number }

export type WhaleNews =
  | 'picked'
  | 'stroke'
  | 'hewn'
  | 'stowed'
  | 'full'
  | 'listens'
  | 'heard'
  | 'spout'
  | 'doused'
  | 'dusk'
  | 'wakes'

export type WhaleEnd = 'left' | 'swept'

export type WhaleRun = {
  seed: number
  time: number
  captain: Walker & {
    /** Armfuls carried. */
    carrying: number
    /** Seconds into picking up, or into the next stroke. */
    working: number
    isStill: boolean
  }
  mates: readonly Mate[]
  lumps: readonly Lump[]
  /** Armfuls in the boat. */
  stowed: number
  stir: number
  listening: { at: number; count: number }
  spout: { at: number; count: number }
  /** When it woke: from then on it is going under. */
  wokeAt?: number
  news: readonly { kind: WhaleNews; at: number }[]
  end?: WhaleEnd
}

export type WhaleHelm = {
  push: Push
  /** Everyone stands like stone. */
  still?: boolean
  /** Push the boat off, given beside it. */
  leave?: boolean
}

const within = (rng: Rng, { min, max }: { min: number; max: number }): number =>
  min + rng() * (max - min)

/** Lumps lie apart from one another, clear of the boat and the blowhole. */
const strewn = (seed: number): Lump[] => {
  const rng = createRng(seed + 11)
  const lumps: Lump[] = []
  const kinds: LumpKind[] = [
    ...Array.from({ length: LUMPS.great.count }, () => 'great' as const),
    ...Array.from({ length: LUMPS.small.count }, () => 'small' as const),
  ]
  for (const [id, kind] of kinds.entries()) {
    let best: Spot = { x: 0, y: 0 }
    let room = -1
    for (let i = 0; i < 12; i++) {
      const a = rng() * 2 * Math.PI
      const r = Math.sqrt(rng()) * 0.8
      const at = { x: Math.cos(a) * r * WHALE_BACK.x, y: Math.sin(a) * r * WHALE_BACK.y }
      const free = Math.min(
        distance(at, BOAT) - BOAT.reach,
        distance(at, BLOWHOLE) - 4,
        ...lumps.map((lump) => distance(at, lump)),
      )
      if (free > room) [best, room] = [at, free]
    }
    lumps.push({ ...best, id, kind, strokes: kind === 'great' ? HEWING.strokes : 0 })
  }
  return lumps
}

const listeningAfter = (seed: number, count: number, from: number): WhaleRun['listening'] => ({
  at: from + within(createRng(seed + 7919 * (count + 1)), LISTENING.every),
  count,
})

const spoutAfter = (seed: number, count: number, from: number): WhaleRun['spout'] => ({
  at: from + within(createRng(seed + 6007 * (count + 1)), SPOUT.every),
  count,
})

const ASHORE = { x: BOAT.x, y: BOAT.y - 3 }

export const startWhale = (seed: number): WhaleRun => ({
  seed,
  time: 0,
  captain: { ...ASHORE, heading: -Math.PI / 2, speed: 0, carrying: 0, working: 0, isStill: false },
  mates: Array.from({ length: MATES.count }, (_, i) => ({
    x: ASHORE.x + (i - 1) * 4 - 3,
    y: ASHORE.y - 1.5,
    heading: -Math.PI / 2,
    speed: 0,
    carrying: 0,
    picking: 0,
  })),
  lumps: strewn(seed),
  stowed: 0,
  stir: 0,
  listening: listeningAfter(seed, 0, 0),
  spout: spoutAfter(seed, 0, 0),
  news: [],
})

export const isListening = ({ time, listening }: WhaleRun): boolean =>
  time >= listening.at && time < listening.at + LISTENING.seconds

export const isAboutToListen = ({ time, listening }: WhaleRun): boolean =>
  time < listening.at && time >= listening.at - LISTENING.warning

export const isSpouting = ({ time, spout }: WhaleRun): boolean =>
  time >= spout.at && time < spout.at + SPOUT.seconds

export const isSteaming = ({ time, spout }: WhaleRun): boolean =>
  time < spout.at && time >= spout.at - SPOUT.warning

export const isAtBoat = ({ captain }: WhaleRun): boolean => distance(captain, BOAT) <= BOAT.reach

/** How far it has gone under since it woke: 0 to 1. */
export const sunkOf = ({ time, wokeAt }: WhaleRun): number =>
  wokeAt === undefined ? 0 : Math.min(1, (time - wokeAt) / SINKING)

/** Share of all the ambergris that lies in the boat. */
export const shareOf = (run: WhaleRun): number => run.stowed / ALL_ARMFULS

const roomFor = (lump: Lump, carrying: number): boolean =>
  carrying + LUMPS[lump.kind].armfuls <= WALKER.carries

/** The lump the captain can work at from here. */
export const lumpAtHand = ({ lumps, captain }: WhaleRun): Lump | undefined =>
  lumps
    .filter((lump) => distance(lump, captain) <= WALKER.reach)
    .sort((a, b) => distance(a, captain) - distance(b, captain))
    .sort((a, b) => Number(roomFor(b, captain.carrying)) - Number(roomFor(a, captain.carrying)))[0]

/** One moment on its back. */
export const stepWhale = (run: WhaleRun, helm: WhaleHelm, dt: number): WhaleRun => {
  if (run.end) return { ...run, time: run.time + dt }
  const time = run.time + dt
  const news = run.news.filter(({ at }) => time - at < 6)
  const tell = (kind: WhaleNews) => news.push({ kind, at: time })
  const awake = run.wokeAt !== undefined
  const still = helm.still === true && !awake
  let { lumps, stowed, stir, listening, spout } = run

  // The captain.
  const pace = WALKER.speed * (1 - WALKER.slowed * run.captain.carrying)
  const captain = {
    ...run.captain,
    ...led(run.captain, still ? { x: 0, y: 0 } : helm.push, pace, WHALE_BACK, dt),
    isStill: still,
  }
  const here = { ...run, captain }
  const lump = still ? undefined : lumpAtHand(here)
  let stroke = false
  if (lump && roomFor(lump, captain.carrying) && !awake) {
    captain.working += dt
    if (lump.strokes > 0) {
      if (captain.working >= HEWING.seconds) {
        captain.working = 0
        stroke = true
        const left = lump.strokes - 1
        lumps = lumps.map((each) => (each.id === lump.id ? { ...each, strokes: left } : each))
        tell(left === 0 ? 'hewn' : 'stroke')
      }
    } else if (captain.working >= WALKER.pick) {
      captain.working = 0
      captain.carrying += LUMPS[lump.kind].armfuls
      lumps = lumps.filter(({ id }) => id !== lump.id)
      tell('picked')
    }
  } else {
    if (lump && !roomFor(lump, captain.carrying) && lastOf(news, 'full') < time - 4) tell('full')
    captain.working = 0
  }
  if (captain.carrying > 0 && isAtBoat(here)) {
    stowed += captain.carrying
    captain.carrying = 0
    tell('stowed')
  }

  // The mates see to the small lumps by themselves.
  const mates = run.mates.map((mate, who): Mate => {
    if (still) return { ...mate, speed: 0 }
    if (awake) return { ...mate, ...led(mate, towards(mate, BOAT), WALKER.speed, WHALE_BACK, dt) }
    if (mate.carrying > 0) {
      if (distance(mate, BOAT) <= BOAT.reach) {
        stowed += mate.carrying
        return { ...mate, carrying: 0 }
      }
      return { ...mate, ...led(mate, towards(mate, BOAT), MATES.speed, WHALE_BACK, dt) }
    }
    const goal =
      lumps.find(({ id }) => id === mate.goal) ??
      lumps
        .filter(({ kind, claimedBy }) => kind === 'small' && claimedBy === undefined)
        .sort((a, b) => distance(a, mate) - distance(b, mate))[0]
    if (!goal) {
      const idle = distance(mate, BOAT) > BOAT.reach + who * 2
      const push = idle ? towards(mate, BOAT) : { x: 0, y: 0 }
      return { ...mate, goal: undefined, ...led(mate, push, MATES.speed, WHALE_BACK, dt) }
    }
    if (goal.claimedBy === undefined)
      lumps = lumps.map((each) => (each.id === goal.id ? { ...each, claimedBy: who } : each))
    if (distance(goal, mate) > 1.6)
      return {
        ...mate,
        goal: goal.id,
        picking: 0,
        ...led(mate, towards(mate, goal), MATES.speed, WHALE_BACK, dt),
      }
    if (mate.picking + dt < MATES.pick)
      return { ...mate, goal: goal.id, speed: 0, picking: mate.picking + dt }
    lumps = lumps.filter(({ id }) => id !== goal.id)
    return { ...mate, goal: undefined, picking: 0, speed: 0, carrying: LUMPS.small.armfuls }
  })

  // The whale.
  if (!awake) {
    if (still) stir -= STIR.settle * dt
    else {
      stir += STIR.walk * strengthOf(helm.push) * dt
      stir += STIR.mate * mates.filter(({ speed }) => speed > 0.5).length * dt
      if (stroke) stir += STIR.stroke
    }
    if (time >= listening.at - LISTENING.warning && run.time < listening.at - LISTENING.warning)
      tell('listens')
    if (isListening({ ...run, time }) && !still) {
      stir += LISTENING.noise * dt
      if (lastOf(news, 'heard') < listening.at) tell('heard')
    }
    if (time >= listening.at + LISTENING.seconds)
      listening = listeningAfter(run.seed, listening.count + 1, time)
  }
  if (time >= spout.at && run.time < spout.at) tell('spout')
  if (isSpouting({ ...run, time }) && distance(captain, BLOWHOLE) < BLOWHOLE.reach) {
    // Washed off its feet and out of the shower; whatever was in hand is gone with the water.
    const away = towards(BLOWHOLE, distance(captain, BLOWHOLE) > 0.1 ? captain : BOAT)
    captain.x = BLOWHOLE.x + away.x * (BLOWHOLE.reach + 1)
    captain.y = BLOWHOLE.y + away.y * (BLOWHOLE.reach + 1)
    captain.carrying = 0
    captain.working = 0
    stir += SPOUT.stir
    tell('doused')
  }
  if (time >= spout.at + SPOUT.seconds) spout = spoutAfter(run.seed, spout.count + 1, time)
  if (time >= DAYLIGHT - DUSK_WARNING && run.time < DAYLIGHT - DUSK_WARNING) tell('dusk')

  stir = Math.min(STIR.full, Math.max(0, stir))
  const wakes = !awake && (stir >= STIR.full || time >= DAYLIGHT)
  if (wakes) tell('wakes')
  const next: WhaleRun = {
    ...run,
    time,
    captain,
    mates,
    lumps,
    stowed,
    stir: wakes ? STIR.full : stir,
    listening,
    spout,
    news,
    ...(wakes && { wokeAt: time }),
  }
  if (isAtBoat(next) && (helm.leave || awake)) return { ...next, end: 'left' }
  return sunkOf(next) >= 1 ? { ...next, end: 'swept' } : next
}

const lastOf = (news: WhaleRun['news'], kind: WhaleNews): number =>
  news.findLast((each) => each.kind === kind)?.at ?? -Infinity
