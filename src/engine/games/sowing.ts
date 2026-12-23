import {
  MOST_LAPS,
  MPALE_GOAL,
  SOWING_BOARDS,
  type Sower,
  type SowingId,
} from '../../data/raceAndSowing.ts'
import type { Rng } from '../rng.ts'
import { otherSide, type Side, type Winner } from './side.ts'

/**
 * Games of sowing. Our pits come first and are numbered the way we sow, the
 * rival's follow. At mangala, oware and sungka the seeds run round both sides;
 * at mpale each player keeps to his own two rows, the outer one first.
 */
export type Sowing = {
  turn: Side
  pits: readonly number[]
  /** Seeds each side has won. */
  stores: Record<Side, number>
  /** Moves since the last capture. */
  quiet: number
  isOver: boolean
  /** `seeds`: how many were put down in all, lap after lap. */
  last?: { side: Side; from: number; seeds: number }
}

/** Stands for the mover's store in the way of the seeds. */
export const STORE = -1

/** One handful: where it was lifted and where its seeds fell, in order. */
export type Lap = { from: number; falls: readonly number[] }

/** Everything that happens in one move, step by step. */
export type Sown = {
  laps: readonly Lap[]
  /** Pits whose seeds the mover wins. */
  won: readonly number[]
  pits: readonly number[]
  stores: Record<Side, number>
  /** The last seed fell into the store: the same player sows again. */
  isAgain: boolean
}

export const createSowing = (id: SowingId, first: Side): Sowing => {
  const { pits, seeds } = SOWING_BOARDS[id]
  return {
    turn: first,
    pits: Array.from({ length: 2 * pits }, () => seeds),
    stores: { us: 0, them: 0 },
    quiet: 0,
    isOver: false,
  }
}

const startOf = (id: SowingId, side: Side): number => (side === 'us' ? 0 : SOWING_BOARDS[id].pits)

const isOwn = (id: SowingId, side: Side, pit: number): boolean =>
  side === 'us' ? pit < SOWING_BOARDS[id].pits : pit >= SOWING_BOARDS[id].pits

const ownPits = (id: SowingId, side: Side): number[] =>
  Array.from({ length: SOWING_BOARDS[id].pits }, (_, pit) => startOf(id, side) + pit)

const seedsOf = (id: SowingId, side: Side, pits: readonly number[]): number =>
  ownPits(id, side).reduce((sum, pit) => sum + (pits[pit] ?? 0), 0)

const pitAfter = (id: SowingId, side: Side, pit: number): number => {
  const { pits: each } = SOWING_BOARDS[id]
  if (id === 'mpale') return startOf(id, side) + ((pit - startOf(id, side) + 1) % each)
  if (id !== 'sungka') return (pit + 1) % (2 * each)
  if (pit === STORE) return startOf(id, otherSide(side))
  return pit === startOf(id, side) + each - 1 ? STORE : (pit + 1) % (2 * each)
}

/** The rival's two pits facing one of the mover's inner row at mpale: the nearer first. */
const facingAtMpale = (side: Side, pit: number): readonly number[] => {
  const { pits: each } = SOWING_BOARDS.mpale
  const place = pit - startOf('mpale', side)
  if (place < each / 2) return []
  const foe = startOf('mpale', otherSide(side))
  return [foe + (each * 3) / 2 - 1 - place, foe + place - each / 2]
}

/** Pits won at mangala and oware: the last one and an unbroken run of the like behind it. */
const runWon = (id: 'mangala' | 'oware', side: Side, pits: readonly number[], end: number) => {
  const isPrey = (pit: number): boolean => {
    const seeds = pits[pit]
    return id === 'mangala'
      ? seeds === 2 || seeds === 4
      : !isOwn(id, side, pit) && (seeds === 2 || seeds === 3)
  }
  const won: number[] = []
  for (let pit = end; isPrey(pit) && won.length < pits.length; ) {
    won.push(pit)
    pit = (pit + pits.length - 1) % pits.length
  }
  // Nobody may strip the other side bare at oware: such a move takes nothing.
  const foe = otherSide(side)
  const taken = won.reduce((sum, pit) => sum + (pits[pit] ?? 0), 0)
  return id === 'oware' && taken === seedsOf(id, foe, pits) ? [] : won
}

/** Sows from a pit to the very end, without asking whether the rules allow it. */
export const sowFrom = (
  id: SowingId,
  { pits: before, stores: held }: Pick<Sowing, 'pits' | 'stores'>,
  side: Side,
  from: number,
): Sown => {
  const pits = [...before]
  const stores = { ...held }
  const isRelay = id === 'sungka' || id === 'mpale'
  const laps: Lap[] = []
  let lifted = from
  let at = from
  while (true) {
    const falls: number[] = []
    let hand = pits[lifted] ?? 0
    pits[lifted] = 0
    while (hand > 0) {
      at = pitAfter(id, side, at)
      // A great heap that comes round again passes over the pit it was lifted from.
      if (!isRelay && at === lifted) continue
      if (at === STORE) stores[side] += 1
      else pits[at] = (pits[at] ?? 0) + 1
      falls.push(at)
      hand -= 1
    }
    laps.push({ from: lifted, falls })
    if (!isRelay || at === STORE || (pits[at] ?? 0) < 2 || laps.length >= MOST_LAPS) break
    lifted = at
  }
  const won = wonBy(id, side, pits, at)
  for (const pit of won) {
    stores[side] += pits[pit] ?? 0
    pits[pit] = 0
  }
  return { laps, won, pits, stores, isAgain: at === STORE }
}

const wonBy = (id: SowingId, side: Side, pits: readonly number[], end: number): number[] => {
  if (end === STORE) return []
  if (id === 'mangala' || id === 'oware') return runWon(id, side, pits, end)
  if (pits[end] !== 1 || !isOwn(id, side, end)) return []
  if (id === 'mpale') {
    const facing = facingAtMpale(side, end)
    const [near] = facing
    return near !== undefined && (pits[near] ?? 0) > 0
      ? facing.filter((pit) => (pits[pit] ?? 0) > 0)
      : []
  }
  const facing = pits.length - 1 - end
  return (pits[facing] ?? 0) > 0 ? [facing, end] : []
}

const movesOf = (id: SowingId, { pits, stores }: Pick<Sowing, 'pits' | 'stores'>, side: Side) => {
  const full = ownPits(id, side).filter((pit) => (pits[pit] ?? 0) > 0)
  if (id === 'mpale') {
    const pairs = full.filter((pit) => (pits[pit] ?? 0) > 1)
    return pairs.length > 0 ? pairs : full.filter((pit) => pits[pitAfter(id, side, pit)] === 0)
  }
  const foe = otherSide(side)
  // A rival left without seeds at oware must be given some.
  return id === 'oware' && seedsOf(id, foe, pits) === 0
    ? full.filter((pit) => seedsOf(id, foe, sowFrom(id, { pits, stores }, side, pit).pits) > 0)
    : full
}

/** Pits the side to play may sow from. */
export const sowingMoves = (id: SowingId, game: Sowing): number[] =>
  game.isOver ? [] : movesOf(id, game, game.turn)

/** Ends the match: what still lies in the pits goes to those who own them. */
const counted = (id: SowingId, game: Sowing): Sowing => ({
  ...game,
  isOver: true,
  ...(id !== 'mpale' && {
    pits: game.pits.map(() => 0),
    stores: {
      us: game.stores.us + seedsOf(id, 'us', game.pits),
      them: game.stores.them + seedsOf(id, 'them', game.pits),
    },
  }),
})

/** Seeds won that settle the match at once. */
export const goalOf = (id: SowingId): number =>
  id === 'mpale' ? MPALE_GOAL : SOWING_BOARDS[id].pits * SOWING_BOARDS[id].seeds + 1

export const playSowing = (id: SowingId, game: Sowing, from: number): Sowing | undefined => {
  if (!sowingMoves(id, game).includes(from)) return undefined
  const { turn } = game
  const foe = otherSide(turn)
  const { laps, pits, stores, won, isAgain } = sowFrom(id, game, turn, from)
  const quiet = won.length > 0 ? 0 : game.quiet + 1
  const next: Sowing = {
    pits,
    stores,
    quiet,
    turn: isAgain ? turn : foe,
    isOver: false,
    last: { side: turn, from, seeds: laps.reduce((sum, { falls }) => sum + falls.length, 0) },
  }
  if (stores[turn] >= goalOf(id)) return { ...next, isOver: true }
  if (quiet >= SOWING_BOARDS[id].quiet) return counted(id, next)
  if (movesOf(id, next, next.turn).length > 0) return next
  // At sungka a player without shells waits until he has some.
  const other = otherSide(next.turn)
  return id === 'sungka' && movesOf(id, next, other).length > 0
    ? { ...next, turn: other }
    : counted(id, next)
}

export const sowingWinner = (
  id: SowingId,
  { isOver, stores, pits }: Sowing,
): Winner | undefined => {
  if (!isOver) return undefined
  // At mpale the one with more seeds left on the board has taken more.
  const us = id === 'mpale' ? seedsOf(id, 'us', pits) : stores.us
  const them = id === 'mpale' ? seedsOf(id, 'them', pits) : stores.them
  return us === them ? 'draw' : us > them ? 'us' : 'them'
}

const WON = 1000

/** How the match stands for the side to play, looking so many moves ahead. */
const outlook = (id: SowingId, game: Sowing, depth: number): number => {
  const { turn, stores } = game
  const lead = stores[turn] - stores[otherSide(turn)]
  if (game.isOver) {
    const winner = sowingWinner(id, game)
    return winner === 'draw' ? 0 : winner === turn ? WON + lead : lead - WON
  }
  if (depth === 0) return lead
  let best = -Infinity
  for (const from of sowingMoves(id, game)) best = Math.max(best, worthOf(id, game, from, depth))
  return best
}

const worthOf = (id: SowingId, game: Sowing, from: number, depth: number): number => {
  const next = playSowing(id, game, from)
  if (!next) return -Infinity
  // Sowing again is worth a little even when he does not count what it brings.
  return next.turn === game.turn
    ? outlook(id, next, depth - 1) + 1.5
    : -outlook(id, next, depth - 1)
}

/** A sailor's move: the pit he sows from. */
export const chooseSowing = (
  id: SowingId,
  game: Sowing,
  { depth, slip }: Sower,
  random: Rng,
): number | undefined => {
  const moves = sowingMoves(id, game)
  const isCareless = random() < slip
  const pick = random()
  const scored = moves.map((from) => ({
    from,
    worth: isCareless ? 0 : worthOf(id, game, from, depth),
  }))
  const best = Math.max(...scored.map(({ worth }) => worth))
  const equals = scored.filter(({ worth }) => worth === best)
  return equals[Math.floor(pick * equals.length)]?.from
}
