import { EXTRA_TURNS } from '../../data/chanceGames.ts'

/** The player and the sailor opposite. */
export type Side = 'us' | 'them'

export type Winner = Side | 'draw'

export const otherSide = (side: Side): Side => (side === 'us' ? 'them' : 'us')

/**
 * Who has won a game of `turnsEach` turns, both sides having had the same number.
 * Level scores send it into extra turns; a draw is only called when those run out.
 */
export const leaderAfter = (
  turns: number,
  turnsEach: number,
  score: Readonly<Record<Side, number>>,
): Winner | undefined => {
  if (turns < 2 * turnsEach || turns % 2 === 1) return undefined
  if (score.us !== score.them) return score.us > score.them ? 'us' : 'them'
  return turns >= 2 * (turnsEach + EXTRA_TURNS) ? 'draw' : undefined
}
