import type { PortId } from './ports.ts'

/** Most ships the player may send out under hired captains at once. */
export const MAX_CONVOYS = 2

export const CONVOY_SKILLS = [1, 2, 3] as const

export type ConvoySkill = (typeof CONVOY_SKILLS)[number]

export type ConvoyCaptainSpec = {
  /** What such a captain was called. */
  title: string
  /** Ducats a day, on top of the sailors' pay. */
  wage: number
  /** Share of the ship's best speed he gets out of her. */
  pace: number
  /** Share of every deal that sticks to his fingers. */
  skim: number
}

/** A mate is cheap, slow and light-fingered; a master mariner costs more and sails hard. */
export const CONVOY_CAPTAINS = {
  1: { title: 'Боцман', wage: 8, pace: 0.75, skim: 0.06 },
  2: { title: 'Шкіпер', wage: 12, pace: 0.8, skim: 0.03 },
  3: { title: 'Капітан', wage: 18, pace: 0.85, skim: 0 },
} as const satisfies Record<ConvoySkill, ConvoyCaptainSpec>

/** A captain asks this many days' wages in advance to take the ship. */
export const CONVOY_ADVANCE_DAYS = 5

/**
 * Share of each leg's profit the captain keeps for himself and the crew, on
 * top of the wages: a ship sent out pays, but less than one the player sails.
 */
export const CONVOY_PROFIT_SHARE = 0.35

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
