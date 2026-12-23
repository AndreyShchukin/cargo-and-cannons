import { OFFICER_NAMES } from '../../data/crew.ts'
import { OPEN_PORT_IDS, PORT_IDS, type PortId } from '../../data/ports.ts'
import {
  COLLECTION,
  COLLECTOR_NICKNAME,
  familyOf,
  PURSE_PER_DAY,
  RIVAL_SKILLS,
  RIVALS,
  TABLE_PURSE,
  type RivalSkill,
  type TavernGameId,
} from '../../data/tavernGames.ts'
import { createRng, type RngState } from '../rng.ts'
import type { AimGameId } from '../../data/aimGames.ts'
import type { SowingId } from '../../data/raceAndSowing.ts'
import { aimWinner, type AimGame } from './aimGame.ts'
import { winnerOf, type Alquerque } from './alquerque.ts'
import { bikkelenWinner, type Bikkelen } from './bikkelen.ts'
import { karutaWinner, type Karuta, type KarutaMove } from './karuta.ts'
import { millWinner, type Mill, type MillMove } from './mill.ts'
import { morraWinner, type Morra, type Throw } from './morra.ts'
import { pachisiWinner, type Pachisi, type PachisiMove } from './pachisi.ts'
import { patolliWinner, type Patolli, type PatolliMove } from './patolli.ts'
import { rimauWinner, type Rimau, type RimauMove } from './rimau.ts'
import { sevensWinner, type Sevens, type SevensMove } from './sevens.ts'
import { sowingWinner, type Sowing } from './sowing.ts'
import { tablutWinner, type Tablut, type TablutMove } from './tablut.ts'
import { trictracWinner, type Trictrac, type TrictracMove } from './trictrac.ts'
import { zaraWinner, type Zara, type ZaraMove } from './zara.ts'
import type { Side, Winner } from './side.ts'

/** The sailor across the table: his name, the port he calls home, and how well he plays. */
export type Rival = { name: string; home: PortId; skill: RivalSkill }

/** What a beaten sailor may give instead of his money. */
export type Favour = 'prices' | 'sailor'

export type MatchEnd = {
  winner: Winner
  /** The first win at this game: its board joins the collection. */
  isFirstWin: boolean
  /** Taken in place of the money. */
  favour?: Favour
}

/** What lies on the table: each game has its own. */
export type GameTable =
  | { gameId: 'alquerque'; table: Alquerque }
  | { gameId: AimGameId; table: AimGame }
  | { gameId: 'bikkelen'; table: Bikkelen }
  | { gameId: 'morra'; table: Morra }
  | { gameId: 'zara'; table: Zara }
  | { gameId: 'sevens'; table: Sevens }
  | { gameId: 'mill'; table: Mill }
  | { gameId: 'tablut'; table: Tablut }
  | { gameId: 'trictrac'; table: Trictrac }
  | { gameId: SowingId; table: Sowing }
  | { gameId: 'pachisi'; table: Pachisi }
  | { gameId: 'rimau'; table: Rimau }
  | { gameId: 'karuta'; table: Karuta }
  | { gameId: 'patolli'; table: Patolli }

/** The player's move in a game played by moves alone, without a hand to be steady. */
export type TableMove =
  | { gameId: 'morra'; move: Throw }
  | { gameId: 'zara'; move: ZaraMove }
  | { gameId: 'sevens'; move: SevensMove }
  | { gameId: 'mill'; move: MillMove }
  | { gameId: 'tablut'; move: TablutMove }
  | { gameId: 'trictrac'; move: TrictracMove }
  /** The pit sown from. */
  | { gameId: SowingId; move: number }
  | { gameId: 'pachisi'; move: PachisiMove }
  | { gameId: 'rimau'; move: RimauMove }
  | { gameId: 'karuta'; move: KarutaMove }
  | { gameId: 'patolli'; move: PatolliMove }

/** A match on the table, kept in the save move by move. */
export type TavernMatch = GameTable & {
  portId: PortId
  rival: Rival
  /** Ducats each side has put down, doublings included; 0 in the free first match. */
  stake: number
  /** The luck of the match, the rival's and that of a trembling hand, so a reloaded match goes on exactly as it would have. */
  rngState: RngState
  /** Set once the match is over and until the player leaves the table. */
  end?: MatchEnd
}

/** Everything the player's evenings at the gaming tables leave behind. */
export type TavernGames = {
  /** Games won at least once, in the order their boards were won. */
  boards: readonly TavernGameId[]
  /** Games whose free first match has been played out. */
  learned: readonly TavernGameId[]
  /** What each table had left to lose on a day; it fills up again with time. */
  purses: Partial<Record<PortId, { day: number; gold: number }>>
  /** How many rivals have already left the table in this port today. */
  evening?: { portId: PortId; day: number; seat: number }
  /** Who moves first in the next match; the rival, until one has been played. */
  opens?: Side
  match?: TavernMatch
}

export const tableWinner = (on: GameTable): Winner | undefined => {
  switch (on.gameId) {
    case 'alquerque':
      return winnerOf(on.table)
    case 'bikkelen':
      return bikkelenWinner(on.table)
    case 'morra':
      return morraWinner(on.table)
    case 'zara':
      return zaraWinner(on.table)
    case 'sevens':
      return sevensWinner(on.table)
    case 'mill':
      return millWinner(on.table)
    case 'tablut':
      return tablutWinner(on.table)
    case 'trictrac':
      return trictracWinner(on.table)
    case 'mangala':
    case 'oware':
    case 'sungka':
    case 'mpale':
      return sowingWinner(on.gameId, on.table)
    case 'pachisi':
      return pachisiWinner(on.table)
    case 'rimau':
      return rimauWinner(on.table)
    case 'karuta':
      return karutaWinner(on.table)
    case 'patolli':
      return patolliWinner(on.table)
    default:
      return aimWinner(on.gameId, on.table)
  }
}

export const NO_GAMES: TavernGames = { boards: [], learned: [], purses: {} }

/** The game of this family that was won, if any was. */
export const boardWon = (games: TavernGames, family: TavernGameId): TavernGameId | undefined =>
  games.boards.find((id) => familyOf(id) === family)

/** The boards still to be won, one for each family. */
export const boardsMissing = (games: TavernGames): readonly TavernGameId[] =>
  COLLECTION.filter((family) => !boardWon(games, family))

/** The captain's nickname, once every board has been won. */
export const nicknameOf = (games: TavernGames = NO_GAMES): string | undefined =>
  boardsMissing(games).length === 0 ? COLLECTOR_NICKNAME : undefined

const RIVAL_SALT = 1283

export const matchSeed = (portId: PortId, day: number, seat: number): number =>
  day * 7919 + PORT_IDS.indexOf(portId) * 104_729 + seat * 15_485_863 + RIVAL_SALT

const skillFor = (draw: number): RivalSkill => {
  let left = draw
  for (const skill of RIVAL_SKILLS) {
    left -= RIVALS[skill].share
    if (left < 0) return skill
  }
  return 'sailor'
}

/** Who sits at the gaming table: fixed for the port, the day and how many have left before him. */
export const rivalAt = (portId: PortId, day: number, seat: number): Rival => {
  const random = createRng(matchSeed(portId, day, seat))
  const homes = OPEN_PORT_IDS.filter((each) => each !== portId)
  const home = homes[Math.floor(random() * homes.length)] ?? portId
  const names: readonly string[] = OFFICER_NAMES[home]
  const name = names[Math.floor(random() * names.length)] ?? 'Моряк'
  return { name, home, skill: skillFor(random()) }
}

/** How many rivals have come and gone here today. */
export const seatNow = (games: TavernGames, portId: PortId, day: number): number =>
  games.evening?.portId === portId && games.evening.day === day ? games.evening.seat : 0

/** Money the sailors here can still lose today. */
export const purseIn = (games: TavernGames, portId: PortId, day: number): number => {
  const purse = games.purses[portId]
  if (!purse) return TABLE_PURSE
  return Math.min(TABLE_PURSE, purse.gold + Math.max(0, day - purse.day) * PURSE_PER_DAY)
}

/** The table's purse after winning or losing `change` ducats; what does not fit is drunk. */
export const withPurse = (
  games: TavernGames,
  portId: PortId,
  day: number,
  change: number,
): TavernGames => ({
  ...games,
  purses: {
    ...games.purses,
    [portId]: {
      day,
      gold: Math.max(0, Math.min(TABLE_PURSE, purseIn(games, portId, day) + change)),
    },
  },
})
