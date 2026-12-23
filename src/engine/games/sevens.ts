import { SEVENS_COUNTERS, SEVENS_THROWS, SEVENS_TURNS } from '../../data/chanceGames.ts'
import { randomInt, type Rng } from '../rng.ts'
import { leaderAfter, otherSide, type Side, type Winner } from './side.ts'

export type Pair = readonly [number, number]

export type SevensMove =
  | { kind: 'throw' }
  /** Let the dice lie and do what their room says. */
  | { kind: 'accept' }
  /** Put a counter in the seven and throw one of the dice again. */
  | { kind: 'nudge'; die: 0 | 1 }
  | { kind: 'pass' }

export type Sevens = {
  turn: Side
  /** Turns finished, both sides together. */
  turns: number
  /** Throws made in this turn. */
  throws: number
  counters: Record<Side, number>
  /** Counters in each room; the index is the room's number. */
  rooms: readonly number[]
  /** Two dice as they lie. */
  dice?: Pair
  /** The dice have been thrown and their room has not yet had its say. */
  isOpen: boolean
  /** The last move; `gain` is what the room gave or, below zero, took. */
  last?: { side: Side; move: SevensMove; room?: number; gain?: number }
}

export const ROOMS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const

export const createSevens = (first: Side): Sevens => ({
  turn: first,
  turns: 0,
  throws: 0,
  counters: { us: SEVENS_COUNTERS, them: SEVENS_COUNTERS },
  rooms: Array.from({ length: 13 }, () => 0),
  isOpen: false,
})

export const sevensWinner = ({ turns, counters }: Sevens): Winner | undefined => {
  if (counters.us <= 0) return 'them'
  if (counters.them <= 0) return 'us'
  return leaderAfter(turns, SEVENS_TURNS, counters)
}

/** What a room gives, or takes when below zero. */
export const gainIn = (rooms: readonly number[], room: number): number => {
  const all = rooms.reduce((sum, each) => sum + each, 0)
  if (room === 12) return all
  if (room === 2) return all - (rooms[7] ?? 0)
  if (room === 4) return 0
  if (room === 7) return -1
  return rooms[room] ? 1 : -1
}

const roomsAfter = (rooms: readonly number[], room: number): readonly number[] => {
  if (room === 12) return rooms.map(() => 0)
  if (room === 2) return rooms.map((each, index) => (index === 7 ? each : 0))
  const gain = gainIn(rooms, room)
  return rooms.map((each, index) => (index === room ? each - gain : each))
}

const passed = (game: Sevens): Sevens => ({
  ...game,
  turn: otherSide(game.turn),
  turns: game.turns + 1,
  throws: 0,
  isOpen: false,
})

/** The room the dice point to has its say. */
const settled = (game: Sevens, move: SevensMove, dice: Pair): Sevens => {
  const { turn, counters, rooms } = game
  const room = dice[0] + dice[1]
  const gain = gainIn(rooms, room)
  const after: Sevens = {
    ...game,
    dice,
    isOpen: false,
    counters: { ...counters, [turn]: counters[turn] + gain },
    rooms: roomsAfter(rooms, room),
    last: { side: turn, move, room, gain },
  }
  return after.throws >= SEVENS_THROWS && !sevensWinner(after) ? passed(after) : after
}

export const playSevens = (game: Sevens, move: SevensMove, random: Rng): Sevens | undefined => {
  if (sevensWinner(game)) return undefined
  const { turn, throws, isOpen, dice, counters, rooms } = game
  const roll = () => randomInt(random, 1, 6)
  switch (move.kind) {
    case 'throw':
      return isOpen
        ? undefined
        : {
            ...game,
            throws: throws + 1,
            dice: [roll(), roll()],
            isOpen: true,
            last: { side: turn, move },
          }
    case 'accept':
      return isOpen && dice ? settled(game, move, dice) : undefined
    case 'nudge': {
      // The last counter cannot be spent on another try.
      if (!isOpen || !dice || counters[turn] < 2 || (move.die !== 0 && move.die !== 1))
        return undefined
      const paid: Sevens = {
        ...game,
        counters: { ...counters, [turn]: counters[turn] - 1 },
        rooms: rooms.map((each, index) => (index === 7 ? each + 1 : each)),
      }
      return settled(paid, move, move.die === 0 ? [roll(), dice[1]] : [dice[0], roll()])
    }
    case 'pass':
      return isOpen || throws === 0 ? undefined : { ...passed(game), last: { side: turn, move } }
  }
}

const FACES = [1, 2, 3, 4, 5, 6] as const

const average = (values: readonly number[]): number =>
  values.reduce((sum, each) => sum + each, 0) / values.length

/** What one more throw is worth on average. */
export const throwWorth = (rooms: readonly number[]): number =>
  average(FACES.flatMap((a) => FACES.map((b) => gainIn(rooms, a + b))))

/** What throwing one die again is worth on average, the counter paid for it included. */
export const nudgeWorth = (rooms: readonly number[], kept: number): number => {
  const paid = rooms.map((each, index) => (index === 7 ? each + 1 : each))
  return average(FACES.map((face) => gainIn(paid, face + kept))) - 1
}

/** A sailor's move; the better he is, the more seldom he acts on a whim. */
export const chooseSevens = (game: Sevens, { slip }: { slip: number }, random: Rng): SevensMove => {
  const { isOpen, dice, throws, rooms, counters, turn } = game
  const isWhim = random() < slip
  if (isOpen && dice) {
    const canNudge = counters[turn] >= 2
    if (isWhim)
      return canNudge && random() < 0.35
        ? { kind: 'nudge', die: random() < 0.5 ? 0 : 1 }
        : { kind: 'accept' }
    const now = gainIn(rooms, dice[0] + dice[1])
    const first = nudgeWorth(rooms, dice[1])
    const second = nudgeWorth(rooms, dice[0])
    if (!canNudge || Math.max(first, second) <= now) return { kind: 'accept' }
    return { kind: 'nudge', die: first >= second ? 0 : 1 }
  }
  if (throws === 0) return { kind: 'throw' }
  const isBold = isWhim ? random() < 0.6 : throwWorth(rooms) > 0
  return { kind: isBold ? 'throw' : 'pass' }
}
