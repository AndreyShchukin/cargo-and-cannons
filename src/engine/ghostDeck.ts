import {
  ALL_LETTERS,
  BELL,
  BOARDER,
  CAPTAINS_LETTER,
  DAWN_WARNING,
  DECK,
  FADING,
  HELMSMAN,
  LAMP_REACH,
  LAMPS,
  LANTERN,
  LETTERS,
  LETTERS_TO_CAPTAIN,
  NIGHT,
  OBSTACLES,
  PLANK,
  SHADE,
  WARMTH,
} from '../data/dutchman.ts'
import { createRng, type Rng } from './rng.ts'
import { distance, led, strengthOf, towards, type Push, type Spot, type Walker } from './roam.ts'

/**
 * The hour aboard the Flying Dutchman, played live: take letters from the dead,
 * hold the shades off with a lantern, and be back over the plank by dawn.
 */

/** One of her dead, holding a letter out over the rail of years. */
export type Sender = Spot & { id: number; heading: number; isSeen: boolean }

export type ShadeMood = 'drifting' | 'hunting' | 'lit' | 'away'

export type Shade = Walker & {
  id: number
  mood: ShadeMood
  /** Seconds of light it has borne. */
  scorched: number
  /** When it comes back, while away. */
  backAt: number
  /** Where it drifts to. */
  goal: Spot
  /** How many times it has chosen a place, for its next choice. */
  turns: number
}

export type DeckNews =
  | 'letter'
  | 'called'
  | 'captain'
  | 'touched'
  | 'scattered'
  | 'bell'
  | 'gust'
  | 'dry'
  | 'more'
  | 'dawnNear'
  | 'dawn'

export type DeckEnd = 'left' | 'chilled' | 'faded'

export type DeckRun = {
  seed: number
  time: number
  captain: Walker & {
    /** Seconds into taking a letter. */
    working: number
    isLit: boolean
    /** No shade can touch again before this. */
    safeUntil: number
  }
  senders: readonly Sender[]
  /** Letters knocked out of hand, lying on the planks. */
  loose: readonly Spot[]
  shades: readonly Shade[]
  letters: number
  /** Letters the dead have given, lost or not. */
  given: number
  hasCaptainsLetter: boolean
  /** Of 1. */
  oil: number
  /** Burnt dry: it lights again only when some oil has gathered. */
  isDry: boolean
  warmth: number
  bell: { at: number; count: number }
  /** The gust keeps the lantern out until then. */
  darkUntil: number
  dawnAt?: number
  news: readonly { kind: DeckNews; at: number }[]
  end?: DeckEnd
}

export type DeckHelm = {
  push: Push
  /** The lantern held high. */
  light?: boolean
  /** Back over the plank, given beside it. */
  leave?: boolean
}

/** Half the width of the deck at this place along it: drawn in at the bow, broad at the stern. */
export const halfDeck = (y: number): number => {
  const along = Math.min(1, Math.abs(y) / DECK.long)
  return y > 0
    ? DECK.wide * Math.sqrt(Math.max(0, 1 - along ** 3.4))
    : DECK.wide * (1 - 0.28 * along ** 2)
}

/** How high the planks lie: the quarterdeck stands above the waist, up a few steps. */
export const deckHeight = (y: number): number =>
  DECK.rise * Math.min(1, Math.max(0, (DECK.aft + DECK.steps - y) / DECK.steps))

const MARGIN = 0.9
const FREE = { x: 1000, y: 1000 }

/** Kept on the planks and out of the masts. */
export const onDeck = (at: Spot): Spot => {
  let { x, y } = at
  for (const { x: ox, y: oy, reach } of OBSTACLES) {
    const off = Math.hypot(x - ox, y - oy)
    const least = reach + 0.6
    if (off >= least) continue
    // Met dead on, it is passed on the right hand.
    const way = off > 0.01 ? { x: (x - ox) / off, y: (y - oy) / off } : { x: 1, y: 0 }
    x = ox + way.x * least + (Math.abs(way.x) < 0.12 ? 0.12 : 0)
    y = oy + way.y * least
  }
  y = Math.min(DECK.long - 4, Math.max(MARGIN - DECK.long, y))
  const half = Math.max(0, halfDeck(y) - MARGIN)
  return { x: Math.min(half, Math.max(-half, x)), y }
}

const spotOnDeck = (rng: Rng): Spot => {
  const y = (rng() * 2 - 1) * (DECK.long - 6)
  return onDeck({ x: (rng() * 2 - 1) * (halfDeck(y) - 1), y })
}

const isClear = (at: Spot): boolean =>
  OBSTACLES.every((each) => distance(each, at) > each.reach + 1.2)

/** The dead stand apart from one another, away from the plank and the wheel. */
const gathered = (seed: number): Sender[] => {
  const rng = createRng(seed + 29)
  const senders: Sender[] = []
  for (let id = 0; id < LETTERS; id++) {
    let best: Spot = { x: -5, y: 10 }
    let room = -Infinity
    for (let i = 0; i < 16; i++) {
      const at = spotOnDeck(rng)
      if (!isClear(at)) continue
      const free = Math.min(
        distance(at, PLANK) - 5,
        distance(at, HELMSMAN) - 3,
        ...senders.map((each) => distance(at, each)),
      )
      if (free > room) [best, room] = [at, free]
    }
    senders.push({ ...best, id, heading: Math.atan2(-best.y / 4, -best.x), isSeen: false })
  }
  return senders
}

const bellAfter = (seed: number, count: number, from: number): DeckRun['bell'] => ({
  at:
    from +
    BELL.every.min +
    createRng(seed + 7919 * (count + 1))() * (BELL.every.max - BELL.every.min),
  count,
})

/** A place for a shade to rise, never close to the captain. */
const lairFor = (seed: number, shade: number, turns: number, captain: Spot): Spot => {
  const rng = createRng(seed + 6007 * (shade + 1) + 389 * (turns + 1))
  let best = spotOnDeck(rng)
  for (let i = 0; i < 6 && distance(best, captain) < 18; i++) {
    const at = spotOnDeck(rng)
    if (distance(at, captain) > distance(best, captain)) best = at
  }
  return best
}

const rise = (seed: number, id: number, captain: Spot): Shade => ({
  ...lairFor(seed, id, 0, captain),
  id,
  heading: 0,
  speed: 0,
  mood: 'drifting',
  scorched: 0,
  backAt: 0,
  goal: lairFor(seed, id, 1, captain),
  turns: 2,
})

const ABOARD = { x: PLANK.x - 2, y: PLANK.y }

export const startDeck = (seed: number): DeckRun => ({
  seed,
  time: 0,
  captain: { ...ABOARD, heading: Math.PI, speed: 0, working: 0, isLit: false, safeUntil: 3 },
  senders: gathered(seed),
  loose: [],
  shades: Array.from({ length: SHADE.first }, (_, id) => rise(seed, id, ABOARD)),
  letters: 0,
  given: 0,
  hasCaptainsLetter: false,
  oil: 1,
  isDry: false,
  warmth: WARMTH.full,
  bell: bellAfter(seed, 0, 0),
  darkUntil: 0,
  news: [],
})

export const isTolling = ({ time, bell }: DeckRun): boolean =>
  time < bell.at && time >= bell.at - BELL.warning

/** The gust after the bell: lanterns are out and the shades make haste. */
export const isGusting = ({ time, darkUntil }: DeckRun): boolean => time < darkUntil

export const lampAt = (at: Spot): (typeof LAMPS)[number] | undefined =>
  LAMPS.find((lamp) => distance(lamp, at) <= LAMP_REACH)

export const isAtPlank = ({ captain }: DeckRun): boolean => distance(captain, PLANK) <= PLANK.reach

/** Whether her old captain holds his own letter out. */
export const isCaptainCalling = (run: DeckRun): boolean =>
  run.given >= LETTERS_TO_CAPTAIN && !run.hasCaptainsLetter

/** How far she has faded since the dawn: 0 to 1. */
export const fadedOf = ({ time, dawnAt }: DeckRun): number =>
  dawnAt === undefined ? 0 : Math.min(1, (time - dawnAt) / FADING)

/** Share of all there was to carry away, as it is in the captain's pouch. */
export const postOf = ({ letters, hasCaptainsLetter }: DeckRun): number =>
  (letters + (hasCaptainsLetter ? CAPTAINS_LETTER : 0)) / ALL_LETTERS

/** Whether the raised lantern falls on this place. */
export const isInBeam = ({ captain }: DeckRun, at: Spot): boolean => {
  if (!captain.isLit) return false
  const off = distance(captain, at)
  if (off > LANTERN.range) return false
  if (off < 1.5) return true
  const turn = Math.atan2(at.y - captain.y, at.x - captain.x) - captain.heading
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= LANTERN.half
}

/** Whoever holds a letter out to the captain here. */
export const senderAtHand = ({ senders, captain }: DeckRun): Sender | undefined =>
  senders
    .filter((each) => distance(each, captain) <= BOARDER.reach)
    .sort((a, b) => distance(a, captain) - distance(b, captain))[0]

export const isAtHelmsman = (run: DeckRun): boolean =>
  isCaptainCalling(run) && distance(run.captain, HELMSMAN) <= HELMSMAN.reach

const crossed = (before: number, now: number, mark: number): boolean => before < mark && now >= mark

/** One moment aboard her. */
export const stepDeck = (run: DeckRun, helm: DeckHelm, dt: number): DeckRun => {
  if (run.end) return { ...run, time: run.time + dt }
  const time = run.time + dt
  const news = run.news.filter(({ at }) => time - at < 6)
  const tell = (kind: DeckNews) => news.push({ kind, at: time })
  let { senders, loose, letters, given, hasCaptainsLetter, oil, isDry, warmth, bell, darkUntil } =
    run
  let { dawnAt } = run

  // The bell and the gust behind it.
  if (crossed(run.time, time, bell.at - BELL.warning)) tell('bell')
  const isSheltered = lampAt(run.captain) !== undefined
  if (time >= bell.at) {
    darkUntil = time + BELL.seconds
    bell = bellAfter(run.seed, bell.count + 1, time)
    tell('gust')
  }
  const isDark = time < darkUntil

  // The captain and the lantern.
  const isLit = helm.light === true && !isDry && oil > 0 && (!isDark || isSheltered)
  if (isLit) {
    oil = Math.max(0, oil - dt / LANTERN.oil)
    if (oil === 0) {
      isDry = true
      tell('dry')
    }
  } else {
    oil = Math.min(1, oil + dt / LANTERN.refill)
    if (oil >= LANTERN.relight) isDry = false
  }
  const pace = BOARDER.speed * (isLit ? BOARDER.lit : 1)
  const walked = led(run.captain, helm.push, pace, FREE, dt)
  const captain = { ...run.captain, ...walked, ...onDeck(walked), isLit }
  const here: DeckRun = { ...run, time, captain }

  // Letters.
  if (senders.some((each) => !each.isSeen && isShownBy(here, each)))
    senders = senders.map((each) =>
      each.isSeen || !isShownBy(here, each) ? each : { ...each, isSeen: true },
    )
  const lying = loose.filter((each) => distance(each, captain) > BOARDER.reach)
  // One just knocked away cannot be snatched back in the same breath.
  if (lying.length < loose.length && time >= captain.safeUntil) {
    letters += loose.length - lying.length
    loose = lying
    tell('letter')
  }
  const sender = senderAtHand(here)
  const isStanding = strengthOf(helm.push) < 0.35
  if (sender && isStanding) {
    captain.working += dt
    if (captain.working >= BOARDER.seconds) {
      captain.working = 0
      letters++
      given++
      senders = senders.filter(({ id }) => id !== sender.id)
      tell(given === LETTERS_TO_CAPTAIN ? 'called' : 'letter')
    }
  } else if (isAtHelmsman(here) && isStanding) {
    captain.working += dt
    if (captain.working >= HELMSMAN.seconds) {
      captain.working = 0
      hasCaptainsLetter = true
      tell('captain')
    }
  } else captain.working = 0

  // The shades.
  const isMore = SHADE.more.some((at) => crossed(run.time, time, at))
  if (isMore) tell('more')
  const shades = (
    isMore ? [...run.shades, rise(run.seed, run.shades.length, captain)] : run.shades
  ).map((shade): Shade => {
    if (shade.mood === 'away') {
      if (time < shade.backAt) return shade
      return {
        ...shade,
        ...lairFor(run.seed, shade.id, shade.turns, captain),
        turns: shade.turns + 1,
        mood: 'drifting',
        scorched: 0,
      }
    }
    if (isInBeam(here, shade)) {
      const scorched = shade.scorched + dt
      if (scorched < SHADE.bears) return { ...shade, mood: 'lit', scorched, speed: 0 }
      tell('scattered')
      return { ...shade, mood: 'away', backAt: time + SHADE.away, scorched: 0, speed: 0 }
    }
    const scorched = Math.max(0, shade.scorched - dt * 0.5)
    const haste = isDark ? BELL.haste : 1
    const isHunting = distance(shade, captain) < SHADE.sense && !lampAt(captain)
    let { goal, turns } = shade
    if (!isHunting && distance(shade, goal) < 2) {
      goal = lairFor(run.seed, shade.id, turns, { x: 0, y: 1000 })
      turns++
    }
    const speed = (isHunting ? SHADE.hunt : SHADE.drift) * haste
    const next = led(shade, towards(shade, isHunting ? captain : goal), speed, FREE, dt)
    const lamp = lampAt(next)
    const way = lamp && towards(lamp, next)
    // It passes through masts, but the light of a lamp turns it aside.
    const at = lamp && way ? edgeOf(lamp, way, next) : next
    return {
      ...shade,
      ...next,
      ...at,
      mood: isHunting ? 'hunting' : 'drifting',
      scorched,
      goal: lamp && !isHunting ? { x: -goal.x, y: goal.y } : goal,
      turns,
    }
  })
  if (time >= captain.safeUntil && !lampAt(captain)) {
    const near = shades.findIndex(
      (each) =>
        (each.mood === 'hunting' || each.mood === 'drifting') &&
        distance(each, captain) <= SHADE.touch,
    )
    const shade = shades[near]
    if (shade) {
      shades[near] = { ...shade, mood: 'away', backAt: time + SHADE.away, speed: 0 }
      warmth -= WARMTH.touch
      captain.safeUntil = time + WARMTH.grace
      captain.working = 0
      if (letters > 0) {
        letters--
        const away = towards(shade, captain)
        loose = [...loose, onDeck({ x: captain.x + away.x * 5, y: captain.y + away.y * 5 })]
      }
      tell('touched')
    }
  }
  warmth += (lampAt(captain) ? WARMTH.lamp : -WARMTH.fog) * dt
  warmth = Math.min(WARMTH.full, Math.max(0, warmth))

  if (crossed(run.time, time, NIGHT - DAWN_WARNING)) tell('dawnNear')
  if (dawnAt === undefined && time >= NIGHT) {
    dawnAt = time
    tell('dawn')
  }
  const next: DeckRun = {
    ...run,
    time,
    captain,
    senders,
    loose,
    shades,
    letters,
    given,
    hasCaptainsLetter,
    oil,
    isDry,
    warmth,
    bell,
    darkUntil,
    news,
    ...(dawnAt !== undefined && { dawnAt }),
  }
  if (isAtPlank(next) && (helm.leave || dawnAt !== undefined)) return { ...next, end: 'left' }
  if (warmth <= 0) return { ...next, end: 'chilled' }
  return fadedOf(next) >= 1 ? { ...next, end: 'faded' } : next
}

const isShownBy = (run: DeckRun, at: Spot): boolean =>
  isInBeam(run, at) || distance(run.captain, at) <= LANTERN.near

/** Just outside a lamp's light, slid along it so that the shade goes round. */
const edgeOf = (lamp: Spot, way: Spot, at: Spot): Spot => {
  const out = LAMP_REACH + 0.05
  const slip = 0.05 * (way.x * at.y - way.y * at.x > 0 ? 1 : -1)
  return { x: lamp.x + way.x * out - way.y * slip, y: lamp.y + way.y * out + way.x * slip }
}
