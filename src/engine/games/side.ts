/** The player and the sailor opposite. */
export type Side = 'us' | 'them'

export type Winner = Side | 'draw'

export const otherSide = (side: Side): Side => (side === 'us' ? 'them' : 'us')
