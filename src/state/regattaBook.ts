import { RACE_TRIES } from '../data/regatta.ts'
import { GAME_STATE_VERSION, type GameState } from './game.ts'
import { wealthOf, type BestDeal, type RaceAction } from './regatta.ts'
import type { SaveStorage } from './save.ts'

/** Kept apart from the game's save: a race never touches the captain's own voyage. */
export const REGATTA_KEY = 'cargo-and-cannons/regatta'

/** A race sailed to its end. */
export type Attempt = {
  /** Which of the week's tries it was, from 1. */
  attempt: number
  score: number
  /** Wealth by day, the day of the start first. */
  wealth: readonly number[]
  best?: BestDeal
  /** Its commands, for the shared table to sail it again. */
  journal?: readonly RaceAction[]
  /** The shared table took it, or would not. */
  sent?: 'taken' | 'refused'
}

export type RegattaBook = {
  format: 1
  week: number
  attempts: readonly Attempt[]
  /** A race begun and not finished. */
  run?: GameState
  /** The best score of each earlier week, newest first. */
  past: readonly { week: number; score: number }[]
}

/** Earlier weeks kept in the book. */
const PAST_WEEKS = 12

const emptyBook = (week: number): RegattaBook => ({ format: 1, week, attempts: [], past: [] })

/** Best score first; of two alike, the earlier. */
export const ranked = (attempts: readonly Attempt[]): Attempt[] =>
  [...attempts].sort((a, b) => b.score - a.score || a.attempt - b.attempt)

const parse = (text: string | null): RegattaBook | undefined => {
  if (!text) return undefined
  try {
    const book = JSON.parse(text) as Partial<RegattaBook> | null
    const isWhole =
      book?.format === 1 &&
      Number.isInteger(book.week) &&
      Array.isArray(book.attempts) &&
      Array.isArray(book.past)
    return isWhole ? (book as RegattaBook) : undefined
  } catch {
    return undefined
  }
}

/** A race left from an older version of the rules cannot be carried on; its try is given back. */
const withoutStaleRun = (book: RegattaBook): RegattaBook => {
  if (!book.run || book.run.version === GAME_STATE_VERSION) return book
  const { run: _stale, ...rest } = book
  return rest
}

/** Turns the book to this week: last week's best goes among the old ones, its unfinished race is void. */
const turnedTo = (book: RegattaBook, week: number): RegattaBook => {
  if (book.week === week) return withoutStaleRun(book)
  const [best] = ranked(book.attempts)
  const past = best ? [{ week: book.week, score: best.score }, ...book.past] : book.past
  return { ...emptyBook(week), past: past.slice(0, PAST_WEEKS) }
}

const load = (storage: SaveStorage | undefined): RegattaBook | undefined => {
  try {
    return parse(storage?.getItem(REGATTA_KEY) ?? null)
  } catch {
    return undefined
  }
}

export const readBook = (storage: SaveStorage | undefined, week: number): RegattaBook =>
  turnedTo(load(storage) ?? emptyBook(week), week)

const attemptOf = (state: GameState): Attempt | undefined => {
  const { regatta } = state
  if (!regatta) return undefined
  const { attempt, wealth, best, journal } = regatta
  return { attempt, score: wealthOf(state), wealth, journal, ...(best && { best }) }
}

/** The book with this race in it: under way, or among the finished ones once it is over. */
export const enterRace = (book: RegattaBook, state: GameState): RegattaBook => {
  const { regatta } = state
  const done = attemptOf(state)
  if (!regatta || !done || regatta.week !== book.week) return book
  if (!regatta.isOver) return { ...book, run: state }
  const { run, ...rest } = book
  // Entering the same race twice changes nothing.
  const isKnown = book.attempts.some(({ attempt }) => attempt === done.attempt)
  return {
    ...rest,
    attempts: isKnown ? book.attempts : [...book.attempts, done],
    ...(run && run.regatta?.attempt !== done.attempt && { run }),
  }
}

/** Writes the race down; false when the browser would not keep it. */
export const saveRace = (storage: SaveStorage | undefined, state: GameState): boolean => {
  if (!storage || !state.regatta) return false
  try {
    // A newer week is already in the book, begun in another window: this race is void.
    if ((load(storage)?.week ?? 0) > state.regatta.week) return true
    // The race's own week, not today's: one begun on Sunday may end after midnight.
    const book = enterRace(readBook(storage, state.regatta.week), state)
    storage.setItem(REGATTA_KEY, JSON.stringify(book))
    return true
  } catch {
    return false
  }
}

const rewriteAttempts = (
  storage: SaveStorage | undefined,
  week: number,
  rewrite: (attempt: Attempt) => Attempt,
): void => {
  const book = load(storage)
  if (!storage || book?.week !== week) return
  try {
    storage.setItem(REGATTA_KEY, JSON.stringify({ ...book, attempts: book.attempts.map(rewrite) }))
  } catch {
    // Not noted: a race sent once more changes nothing.
  }
}

/** Notes what the shared table said to a race. */
export const markSent = (
  storage: SaveStorage | undefined,
  week: number,
  attempt: number,
  sent: 'taken' | 'refused',
): void =>
  rewriteAttempts(storage, week, (race) => (race.attempt === attempt ? { ...race, sent } : race))

/** The captain left the table and the races with them; joining again sends them anew. */
export const forgetSent = (storage: SaveStorage | undefined, week: number): void =>
  rewriteAttempts(storage, week, ({ sent, ...race }) =>
    sent === 'refused' ? { ...race, sent } : race,
  )

/** Finished races the shared table has not heard of yet. */
export const unsent = ({ attempts }: RegattaBook): Attempt[] =>
  attempts.filter(({ journal, sent }) => journal !== undefined && sent === undefined)

/** The number of the next try, or undefined when all are used up or one is still under way. */
export const nextAttempt = ({ attempts, run }: RegattaBook): number | undefined =>
  run || attempts.length >= RACE_TRIES ? undefined : attempts.length + 1

export const triesLeft = ({ attempts, run }: RegattaBook): number =>
  Math.max(0, RACE_TRIES - attempts.length - (run ? 1 : 0))
