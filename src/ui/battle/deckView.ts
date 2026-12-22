import type { Square } from '../../engine/deckBattle.ts'

/**
 * What the deck board wants shown on the decks themselves, when the fight is
 * drawn in 3D: men being set out, where the man whose turn it is can walk,
 * whom he can cut at or shoot (with the chance), and which man is to move.
 */
export type DeckView = {
  /** Our men set out so far while the captain places them; they join the board at «До бою!». */
  placed: readonly Square[]
  /** Free squares where another man may still be set out. */
  free: readonly Square[]
  /** Squares the man whose turn it is can walk to. */
  steps: readonly Square[]
  /** Foes he can reach with his sabre. */
  cuts: readonly Square[]
  /** Running foes he can reach and take prisoner. */
  captures?: readonly Square[]
  /** Foes he can shoot, and his chance of hitting each. */
  shots: readonly { at: Square; chance: number }[]
  /** The man whose turn it is. */
  active?: number | undefined
  /** His square, lit so he stands out from across the board. */
  activeAt?: Square | undefined
  /** Wounds, misses and falls just dealt, to float up off the deck a moment. */
  floats?: readonly DeckFloat[]
}

/** A word or number floating up off a square: damage, a miss, a fall; a critical hit shows bigger. */
export type DeckFloat = { key: number; at: Square; text: string; tone: 'hurt' | 'miss' | 'fall' | 'guard' | 'heal'; crit?: boolean }
