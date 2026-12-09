import { GAME_STATE_VERSION, type GameState } from './game.ts'

/** Where the game keeps its one save in the browser. */
export const SAVE_KEY = 'cargo-and-cannons/save'

/** The part of the browser's storage the save needs; tests hand in a plain object. */
export type SaveStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Turns saves written by older versions into the current shape. Each entry
 * lifts a save from its version to the next one; version 13 was the first saved.
 */
const MIGRATIONS: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {
  /** Version 14 opened the banks: an empty account. */
  13: (old) => ({ ...old, bank: { deposit: 0 } }),
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const upgrade = (saved: Record<string, unknown>): Record<string, unknown> | undefined => {
  let state = saved
  while (state.version !== GAME_STATE_VERSION) {
    const version = state.version
    if (typeof version !== 'number') return undefined
    const lift = MIGRATIONS[version]
    if (!lift) return undefined
    state = { ...lift(state), version: version + 1 }
  }
  return state
}

/** The few fields every screen reads first: a save without them is not a game. */
const looksLikeGame = (state: Record<string, unknown>): state is GameState =>
  typeof state.day === 'number' &&
  isRecord(state.captain) &&
  isRecord(state.bank) &&
  isRecord(state.player) &&
  isRecord(state.location) &&
  isRecord(state.ship)

/** The saved game, brought up to date, or undefined when there is none or it cannot be read. */
export const loadGame = (storage: SaveStorage | undefined): GameState | undefined => {
  try {
    const text = storage?.getItem(SAVE_KEY)
    if (!text) return undefined
    const saved: unknown = JSON.parse(text)
    if (!isRecord(saved)) return undefined
    const state = upgrade(saved)
    return state && looksLikeGame(state) ? state : undefined
  } catch {
    return undefined
  }
}

/** Writes the game over the old save; a full or blocked storage just leaves the old one. */
export const saveGame = (storage: SaveStorage | undefined, state: GameState): void => {
  try {
    storage?.setItem(SAVE_KEY, JSON.stringify(state))
  } catch {
    // Private windows and full disks refuse to store; the game goes on unsaved.
  }
}

export const deleteSave = (storage: SaveStorage | undefined): void => {
  try {
    storage?.removeItem(SAVE_KEY)
  } catch {
    // Nothing to do: the save could not be reached either way.
  }
}

/** The browser's storage, or undefined where there is none (tests, locked-down browsers). */
export const browserStorage = (): SaveStorage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}
