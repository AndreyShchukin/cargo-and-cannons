import type { PortId } from './ports.ts'

/** Games played with sailors at the tavern table; each country will have its own. */
export const TAVERN_GAME_IDS = ['alquerque'] as const

export type TavernGameId = (typeof TAVERN_GAME_IDS)[number]

export type TavernGame = {
  name: string
  /** Whose game it is, for the card before a match. */
  origin: string
  /** The rules in a few short lines. */
  rules: readonly string[]
}

/** Moves in a row without a capture after which the pieces are counted (both players' together). */
export const QUIET_MOVES = 20

export const TAVERN_GAMES = {
  alquerque: {
    name: 'Алькерке',
    origin:
      'Предок шашок. Правила записано в книзі ігор кастильського короля Альфонсо X у XIII столітті.',
    rules: [
      'Перший хід по черзі: одну партію починає суперник, наступну ти.',
      'Ходи вздовж ліній на сусідню вільну точку: вперед або вбік, але не назад.',
      'Б’єш стрибком через чужу фішку на вільну точку за нею, у будь-який бік.',
      'Бити обов’язково. Якщо після стрибка можна бити далі, та сама фішка стрибає знову.',
      'Виграє той, хто забрав усі чужі фішки або не лишив супернику жодного ходу.',
      `Якщо ${QUIET_MOVES} ходів поспіль ніхто не бив, перемагає той, у кого більше фішок.`,
    ],
  },
} as const satisfies Record<TavernGameId, TavernGame>

/** What is played in each port; a port left out has no gaming table yet. */
export const PORT_GAME: Partial<Record<PortId, TavernGameId>> = {
  lisbon: 'alquerque',
  seville: 'alquerque',
  madeira: 'alquerque',
  angra: 'alquerque',
  ribeiraGrande: 'alquerque',
  havana: 'alquerque',
  cartagena: 'alquerque',
  salvador: 'alquerque',
  recife: 'alquerque',
  hormuz: 'alquerque',
  macao: 'alquerque',
}

/** What a captain can put on the table, in ducats: a sailor earns two a day. */
export const STAKES = [5, 15, 40] as const

export type Stake = (typeof STAKES)[number]

/** All the money the sailors at one table have to lose. */
export const TABLE_PURSE = 100

/** Ducats that come back to an emptied table each day. */
export const PURSE_PER_DAY = 10

/** The smallest stake for which a beaten sailor tells his home port's prices instead of paying. */
export const PRICES_STAKE: Stake = 15

/** Experience for the first win at a game, when its board joins the captain's collection. */
export const FIRST_WIN_XP = 100

export const RIVAL_SKILLS = ['boy', 'sailor', 'boatswain'] as const

export type RivalSkill = (typeof RIVAL_SKILLS)[number]

export type RivalHabits = {
  name: string
  /** How well he plays, for the card before a match. */
  note: string
  /** How many moves ahead he looks. */
  depth: number
  /** How often he moves without thinking. */
  slip: number
  /** His share of the evenings: how often he is the one at the table. */
  share: number
}

/**
 * Measured on 150 matches each: a beginner (two moves ahead, every other move
 * careless) beats the boy nine times in ten, the sailor in about half the
 * matches and the boatswain in one of five; a steady player beats the
 * boatswain in about half.
 */
export const RIVALS = {
  boy: { name: 'юнга', note: 'грає слабко', depth: 1, slip: 0.5, share: 0.4 },
  sailor: { name: 'матрос', note: 'грає посередньо', depth: 2, slip: 0.5, share: 0.4 },
  boatswain: { name: 'боцман', note: 'грає добре', depth: 3, slip: 0.3, share: 0.2 },
} as const satisfies Record<RivalSkill, RivalHabits>
