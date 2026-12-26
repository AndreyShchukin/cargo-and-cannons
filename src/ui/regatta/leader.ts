import type { SharedTable } from '../../net/regattaApi.ts'

/** The first of the shared table: a name and the wealth by day. */
export type Leader = { name: string; wealth: readonly number[] }

/** The leader to measure against; nobody when the captain leads. */
export const leaderOf = (table: SharedTable | undefined): Leader | undefined =>
  table?.leader && !table.leader.isMine ? table.leader : undefined
