import type { PortId } from './ports.ts'

/** Ships the player may send out under hired captains at once, at the start. */
export const BASE_CONVOYS = 2

/** One more ship in the fleet for every title: every ten captain's levels. */
export const LEVELS_PER_CONVOY = 10

/** The branch a hired captain spends his skill points in, by his own bent. */
export const CAPTAIN_BENTS = ['merchant', 'sailor', 'warrior'] as const

export type CaptainBent = (typeof CAPTAIN_BENTS)[number]

/** What a captain of each bent is called in the tavern and on the fleet card. */
export const BENT_NAMES = {
  merchant: 'торговець',
  sailor: 'мореплавець',
  warrior: 'вояк',
} as const satisfies Record<CaptainBent, string>

/** Ducats a day a captain asks, on top of the sailors' pay: more for every level. */
export const FLEET_CAPTAIN_PAY = { base: 6, perLevel: 0.8 } as const

/**
 * Share of the ship's best speed his years get out of her: a novice 74%, a
 * little more each level up to 90%; the sailor's skills add to that.
 */
export const FLEET_CAPTAIN_PACE = { base: 0.74, perLevel: 0.006, most: 0.9 } as const

/** Share of every deal that sticks to his fingers: 6% at first, nothing from level 21. */
export const FLEET_CAPTAIN_SKIM = { base: 0.06, perLevel: 0.003 } as const

/** Experience a hired captain gathers: each day at sea, and for beating off pirates; trade teaches as the player's does. */
export const FLEET_CAPTAIN_XP = { seaDay: 6, beatPirates: 200 } as const

/** The highest level a hired captain climbs to. */
export const FLEET_CAPTAIN_MAX_LEVEL = 50

/**
 * The best captain a tavern may seat: a few levels above the player's own,
 * never below `least` and never above `most`. Seasoned men look for a ship
 * from a master they respect.
 */
export const TAVERN_CAPTAIN_LEVELS = { least: 6, ahead: 4, most: 40 } as const

/** A captain asks this many days' wages in advance to take the ship. */
export const CONVOY_ADVANCE_DAYS = 5

/**
 * Share of each leg's profit the captain keeps for himself and the crew, on
 * top of the wages: a ship sent out pays, but less than one the player sails.
 */
export const CONVOY_PROFIT_SHARE = 0.35

/** Goods a captain may buy in one port; the hold is shared out among them. */
export const BUYS_PER_STOP = 3

/** Days a convoy lies in each port to load and unload. */
export const CONVOY_PORT_DAYS = 1

/** Days without pay before the captain takes his men ashore and leaves the ship. */
export const CONVOY_UNPAID_DAYS = 3

/** Least margin over the price paid for which the captain sells, unless the player sets another. */
export const DEFAULT_SELL_MARGIN = 0.1

/** Entries kept in a convoy's log, newest last. */
export const CONVOY_LOG_LENGTH = 8

/** Names hired captains go by, by the town where they wait for a ship. */
export const CONVOY_CAPTAIN_NAMES = {
  lisbon: ['Дуарте Пашеку', 'Нуну Велью'],
  antwerp: ['Якоб ван Гелдер', 'Маартен Бос'],
  genoa: ['Джакомо Спінола', 'Лука Ґрімальді'],
  gdansk: ['Ганс Фербер', 'Мартін Кох'],
  madeira: ['Тристан Перештрелу', 'Діогу Тейшейра'],
  alexandria: ['Юсуф аль-Бахрі', 'Хасан Раїс'],
  amsterdam: ['Віллем Баренц', 'Корнеліс Гаутман'],
  london: ['Джон Девіс', 'Томас Кемпбелл'],
  seville: ['Алонсо Кінтеро', 'Педро Менендес'],
  venice: ['Марко Контаріні', 'Альвізе Мочені'],
  marseille: ['Жан Ембер', 'Оноре Лапорт'],
  lubeck: ['Клаус Бракель', 'Генрік Віттенборг'],
  bergen: ['Еспен Гансен', 'Улав Тордсен'],
  istanbul: ['Пірі Раїс', 'Мурат Раїс'],
  angra: ['Ціпріану де Фігейреду', 'Жуан де Бетанкур'],
  ribeiraGrande: ['Бранку Гонсалвеш', 'Жорже Барбоза'],
  elmina: ['Вашку Фернандеш', 'Дуарте Лобу'],
  arkhangelsk: ['Олексій Кологрив', 'Іван Строганов'],
  havana: ['Франсіско Діас Пимієнта', 'Хуан де Ес'],
  veracruz: ['Педро Менендес Маркес', 'Луїс Фахардо'],
  cartagena: ['Алонсо де Сотомайор', 'Мартін де Ваяс'],
  salvador: ['Гаспар Даш Віруш', 'Антоніу Кардозу'],
  recife: ['Жуан Паїш Баррету', 'Белшіор Мендеш'],
  mozambique: ['Франсішку Барету', 'Нуну Велью'],
  mocha: ['Хасан-раїс', 'Юсуф аль-Мухаві'],
  hormuz: ['Луїш де Бріту', 'Андре Фуртаду'],
  surat: ['Вірджі Вора', 'Шантідас Джавері'],
  goa: ['Андре Фуртаду де Мендоса', 'Матіаш де Албукерке'],
  cochin: ['Дієгу Лопеш', 'Ліонел де Сота'],
  colombo: ['Педру Лопеш де Соуза', 'Сімау Пінеру'],
  malacca: ['Фернау де Албукерке', 'Жуан Каейру'],
  bantam: ['Пангеран Арья', 'Кіяї Ґеде'],
  ambon: ['Санчу де Вашконселуш', 'Гаспар де Мелу'],
  macao: ['Лопу Сарменту', 'Орасіу Нереті'],
  nagasaki: ['Суейоші Мадзо', 'Аракі Сотаро'],
  manila: ['Хуан де Есківель', 'Педро де Акунья'],
  acapulco: ['Себастьян Віскаїно', 'Торібіо Гомес'],
} as const satisfies Record<PortId, readonly string[]>

/** Most ports on one convoy's round. */
export const MAX_ROUTE_STOPS = 4

/** Miles within which a pirate notices a convoy ship at sea. */
export const RAID_SIGHT = 60

/** Chance a pirate in sight goes after a convoy ship on a given day. */
export const RAID_CHANCE = 0.35

/** Days a convoy ship sails unmolested after a meeting with pirates. */
export const RAID_QUIET_DAYS = 20

/** Share of her timbers a ship loses in a fight she wins, and in one she loses. */
export const RAID_HULL_LOSS = { won: 0.1, lost: 0.25 } as const

/** The captain has the ship mended in port once her hull falls below this share. */
export const CONVOY_REPAIR_BELOW = 0.7

/** For supplies to the island the captain pays at most so many times the usual price. */
export const SUPPLY_PRICE_CAP = 2

/** Bread for so many days on the island comes before building goods; with less, no cargo is too small. */
export const SUPPLY_BREAD_DAYS = 30
