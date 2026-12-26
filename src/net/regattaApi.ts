/** What the game and the regatta's server say to each other. */

/** One captain's best race of the week. */
export type TableRow = { place: number; name: string; score: number; isMine?: true }

export type SharedTable = {
  week: number
  /** Captains with a race this week. */
  total: number
  /** The first three, then the captain who asks with the neighbours on either side. */
  rows: readonly TableRow[]
  /** The wealth of the first by day; how it was made is not told. */
  leader?: { name: string; wealth: readonly number[]; isMine?: true }
}

export type RaceEntry = { week: number; attempt: number; journal: readonly unknown[] }

export type Joined = { token: string; name: string }

export type RaceTaken = { score: number; table: SharedTable }

/** Why the server refused. */
export type ApiError =
  | 'bad-request'
  | 'bad-name'
  | 'not-joined'
  | 'too-many'
  /** The week is over, or has not begun. */
  | 'wrong-week'
  /** The race cannot be sailed again by today's rules. */
  | 'not-allowed'
  | 'not-found'
  | 'server'
