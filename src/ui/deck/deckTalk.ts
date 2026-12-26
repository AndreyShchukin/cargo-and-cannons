import {
  OFFICER_ROLES,
  OFFICERS,
  SAILOR_WAGE,
  TEAM_BONUS,
  type OfficerRole,
} from '../../data/crew.ts'
import { GOODS } from '../../data/goods.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { STEWARDS } from '../../data/stewards.ts'
import { wageFactorOf } from '../../engine/career.ts'
import { convoysOf, type Convoy } from '../../engine/convoys.ts'
import { dailyWages, isFullTeam, sickCount, type Crew } from '../../engine/crew.ts'
import type { Drill } from '../../engine/deckBattle.ts'
import { fleetMates, type ConvoyCaptain } from '../../engine/fleetCaptains.ts'
import type { Steward } from '../../engine/stewards.ts'
import { chargesOf, medicineOf } from '../../engine/supplies.ts'
import { eventEffect, SHORTAGE_NAMES, shortagesNow } from '../../engine/towns.ts'
import { daysToGo, type GameState } from '../../state/game.ts'
import { fleetCaptainTitle, fleetCaptainWages } from '../fleetCaptainText.ts'
import { foodDaysOf } from '../foodDays.ts'
import { formatAmount, formatDays, formatDucats, formatSailors } from '../format.ts'
import { destinationText } from '../map/hudModel.ts'
import { matesLine } from '../matesText.ts'

/** Whom, or what, the player has touched: someone aboard, the pay chest, a man ashore or at sea. */
export type DeckSpot =
  | { kind: 'officer'; role: OfficerRole }
  | { kind: 'sailors' | 'sick' | 'pay' }
  | { kind: 'steward'; portId: PortId }
  | { kind: 'captain'; convoyId: string }

export const isSameSpot = (a: DeckSpot | undefined, b: DeckSpot): boolean =>
  a !== undefined && JSON.stringify(a) === JSON.stringify(b)

export type StewardAshore = { portId: PortId; steward: Steward }

export const stewardsOf = ({ estate }: GameState): StewardAshore[] =>
  PORT_IDS.flatMap((portId) => {
    const steward = estate.stewards?.[portId]
    return steward ? [{ portId, steward }] : []
  })

export type LedConvoy = { convoy: Convoy; captain: ConvoyCaptain }

export const captainsOf = ({ convoys }: GameState): LedConvoy[] =>
  convoysOf(convoys).flatMap((convoy) =>
    convoy.captain ? [{ convoy, captain: convoy.captain }] : [],
  )

export type PayRoll = { crew: number; stewards: number; captains: number; total: number }

/** What a day of everyone's work costs, by who draws it. */
export const payRollOf = (game: GameState): PayRoll => {
  const crew = dailyWages(game.crew, wageFactorOf(game.career))
  const stewards = stewardsOf(game).reduce(
    (sum, { steward }) => sum + STEWARDS[steward.skill].wage,
    0,
  )
  const captains = captainsOf(game).reduce(
    (sum, { convoy, captain }) => sum + fleetCaptainWages(captain, convoy.sailors),
    0,
  )
  return { crew, stewards, captains, total: crew + stewards + captains }
}

const navigatorReport = (game: GameState): string => {
  const { voyage } = game
  if (voyage?.drifting) return 'Нас несе течія, капітане. Без рук біля вітрил курсу не втримаю.'
  if (voyage && game.chase) return 'Тримаюся за кормою втікача. Не загубимо.'
  if (voyage)
    return `Прямуємо ${destinationText(voyage.destination)}, ще ${formatDays(daysToGo(game))} ходу.`
  return `Стоїмо. Скажеш, куди, і я прокладу курс: робимо ${formatAmount(game.shipSpeed)} миль на день.`
}

/** The talk of the towns: the same shortages the taverns speak of. */
const merchantReport = ({ towns, day }: GameState): string => {
  const [first] = shortagesNow(towns, day)
  if (!first) return 'На ринках тихо: ніде нічого не бракує.'
  const { portId, shortage } = first
  return `Чув, ${PORTS[portId].name}: ${SHORTAGE_NAMES[shortage.cause]}, ${eventEffect(shortage, GOODS[shortage.good].name)} ще ${formatDays(shortage.until - day)}.`
}

const cookReport = (game: GameState): string => {
  const days = Math.floor(foodDaysOf(game))
  return days > 0
    ? `Провізії в коморі на ${formatDays(days)}.`
    : 'Комора порожня, капітане. Варити немає з чого.'
}

const chestsLine = ({ stores }: GameState): string =>
  medicineOf(stores) > 0
    ? `Скринь із ліками: ${medicineOf(stores)}.`
    : 'А ліків у нас немає, поповни в порту.'

const surgeonReport = (game: GameState): string => {
  const sick = sickCount(game.crew)
  return `${sick > 0 ? `Хворих ${sick}, доглядаю.` : 'Хворих немає.'} ${chestsLine(game)}`
}

const lieutenantReport = ({ ship, stores }: GameState): string => {
  if (ship.cannons === 0) return 'Гармат на борту немає. Боронитися нічим.'
  const charges = chargesOf(stores, ship.cannons)
  return `Гармат ${ship.cannons}, зарядів ${formatAmount(charges)}. ${
    charges >= ship.cannons ? 'До бою готові.' : 'Цього не стане й на один залп.'
  }`
}

const REPORTS = {
  navigator: navigatorReport,
  merchant: merchantReport,
  cook: cookReport,
  surgeon: surgeonReport,
  lieutenant: lieutenantReport,
} as const satisfies Record<OfficerRole, (game: GameState) => string>

/** What the helper has to say today about the work he does. */
export const reportOf = (role: OfficerRole, game: GameState): string => REPORTS[role](game)

export const dutyOf = (role: OfficerRole, crew: Crew): string =>
  `${OFFICERS[role].effect}.${isFullTeam(crew) ? ` А що нас усіх п’ятеро, то ще на ${TEAM_BONUS}% більше користі.` : ''}`

/** How many of the crew have come through boarding fights. */
const drillLine = (sailors: number, drill: Drill | undefined): string => {
  if (!drill) return ''
  const seasoned = Math.round(sailors * drill.seasoned)
  const veterans = Math.round(sailors * drill.veteran)
  const parts = [
    seasoned > 0 && `бувалих ${seasoned}`,
    veterans > 0 && `ветеранів ${veterans}`,
  ].filter(Boolean)
  return parts.length > 0 ? ` З них ${parts.join(', ')}.` : ''
}

/** The boatswain speaks for the sailors. */
export const sailorsReport = ({ crew, ship, career }: GameState): string => {
  const { min, max } = SHIP_TYPES[ship.type].crew
  const need =
    crew.sailors < min
      ? `Замало: щоб вийти з порту, треба ${min}.`
      : crew.sailors >= max
        ? 'Усі місця зайняті.'
        : `Є місце ще для ${max - crew.sailors}.`
  const wages = Math.round(crew.sailors * SAILOR_WAGE * wageFactorOf(career))
  return `Нас ${crew.sailors}. ${need}${drillLine(crew.sailors, crew.drill)} Платня всім ${formatDucats(wages)} на день.`
}

export const sickReport = ({ sick }: Crew): string =>
  sick
    ? `Лежать ${sick.count}, стануть на ноги через ${formatDays(sick.days)}. Їдять і беруть платню, але не працюють.`
    : 'Гамаки порожні.'

/** Before anyone is touched: how near the helpers are to a full set. */
export const boatswainWord = (crew: Crew): string => {
  if (isFullTeam(crew))
    return `Усі п’ятеро помічників на борту, і кожен дає на ${TEAM_BONUS}% більше користі.`
  const missing = OFFICER_ROLES.filter((role) => !crew[role])
  const names = missing.map((role) => OFFICERS[role].title.toLowerCase()).join(', ')
  return `Бракує: ${names}. Уп’ятьох кожен дає на ${TEAM_BONUS}% більше користі.`
}

/** What the steward did last, in his own words. */
export const stewardReport = ({ steward }: StewardAshore, today: number): string => {
  const { last } = steward
  if (!last) return 'Щойно взяв ключі. Почну завтра.'
  const total = (deals: readonly { ducats: number }[]) =>
    deals.reduce((sum, { ducats }) => sum + ducats, 0)
  const sold = total(last.sold)
  const bought = total(last.bought)
  const parts = [
    sold > 0 && `продав на ${formatDucats(sold)}`,
    bought > 0 && `купив на ${formatDucats(bought)}`,
    last.sent > 0 && `відіслав у банк ${formatDucats(last.sent)}`,
  ].filter(Boolean)
  const when = last.day === today ? 'Сьогодні' : `Дня ${last.day}`
  return `${when} ${parts.length > 0 ? parts.join(', ') : 'угод не було'}.`
}

export const captainReport = ({ convoy, captain }: LedConvoy): string =>
  [
    `Мій корабель «${convoy.name}», ${SHIP_TYPES[convoy.ship.type].name.toLowerCase()}, ${formatSailors(convoy.sailors)}.`,
    matesLine(fleetMates(captain)),
  ]
    .filter(Boolean)
    .join(' ')

export const captainTitle = ({ captain }: LedConvoy): string =>
  `Капітан, ${fleetCaptainTitle(captain)}`
