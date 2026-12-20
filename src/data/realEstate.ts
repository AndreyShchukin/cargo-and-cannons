import { GOODS, type GoodId } from './goods.ts'
import type { PortId } from './ports.ts'

/** Most rented houses the player may own in one town. */
export const MAX_HOUSES_PER_PORT = 3

/**
 * A rented house in town: bought once, it brings rent every day. Prices follow
 * how rich and crowded the town was; the rent pays the house back in about
 * 200 days, a slow but safe income.
 */
export const HOUSE_PRICES = {
  lisbon: 1800,
  antwerp: 2000,
  genoa: 1800,
  gdansk: 1400,
  madeira: 1000,
  alexandria: 1200,
  amsterdam: 2200,
  london: 2200,
  seville: 1800,
  venice: 2200,
  marseille: 1500,
  lubeck: 1500,
  bergen: 1000,
  istanbul: 1600,
  angra: 1000,
  ribeiraGrande: 800,
  elmina: 600,
  arkhangelsk: 1000,
  havana: 1400,
  veracruz: 1200,
  cartagena: 1200,
  salvador: 1200,
  recife: 1000,
  mozambique: 600,
  mocha: 800,
  hormuz: 1000,
  surat: 1400,
  goa: 1600,
  cochin: 1000,
  colombo: 1000,
  malacca: 1000,
  bantam: 800,
  ambon: 600,
  macao: 1400,
  nagasaki: 1200,
  manila: 1400,
  acapulco: 800,
} as const satisfies Record<PortId, number>

/** Days of rent that pay a house back. */
export const HOUSE_PAYBACK_DAYS = 200

/** Ducats a day one rented house brings in this town; a bigger town pays more rent. */
export const houseRent = (portId: PortId, townSize = 1): number =>
  Math.round((HOUSE_PRICES[portId] * townSize) / HOUSE_PAYBACK_DAYS)

export type Manor = {
  /** What the land is called: a vineyard, a farmstead, fishing grounds. */
  name: string
  /** The raw good it sends to the player's warehouse in this port. */
  good: GoodId
}

/** Land near each port, and what it grows; only one per port. */
export const MANORS = {
  lisbon: { name: 'Виноградник', good: 'wine' },
  antwerp: { name: 'Вівчарня', good: 'cloth' },
  genoa: { name: 'Виноградник', good: 'wine' },
  gdansk: { name: 'Фільварок', good: 'grain' },
  madeira: { name: 'Плантація', good: 'sugar' },
  alexandria: { name: 'Сад прянощів', good: 'spices' },
  amsterdam: { name: 'Рибальська артіль', good: 'fish' },
  london: { name: 'Вівчарня', good: 'cloth' },
  seville: { name: 'Виноградник', good: 'wine' },
  venice: { name: 'Солеварня', good: 'salt' },
  marseille: { name: 'Виноградник', good: 'wine' },
  lubeck: { name: 'Солеварня', good: 'salt' },
  bergen: { name: 'Рибальська артіль', good: 'fish' },
  istanbul: { name: 'Мисливські угіддя', good: 'furs' },
  angra: { name: 'Хутір', good: 'grain' },
  ribeiraGrande: { name: 'Солеварня', good: 'salt' },
  elmina: { name: 'Факторія', good: 'ivory' },
  arkhangelsk: { name: 'Мисливська артіль', good: 'furs' },
  havana: { name: 'Тютюнова плантація', good: 'tobacco' },
  veracruz: { name: 'Какаовий сад', good: 'cocoa' },
  cartagena: { name: 'Гасієнда', good: 'cocoa' },
  salvador: { name: 'Цукровий млин', good: 'sugar' },
  recife: { name: 'Цукровий млин', good: 'sugar' },
  mozambique: { name: 'Факторія', good: 'ivory' },
  mocha: { name: 'Кавовий сад', good: 'coffee' },
  hormuz: { name: 'Соляний промисел', good: 'salt' },
  surat: { name: 'Індигова плантація', good: 'indigo' },
  goa: { name: 'Перцевий сад', good: 'spices' },
  cochin: { name: 'Перцевий сад', good: 'spices' },
  colombo: { name: 'Коричний гай', good: 'fineSpices' },
  malacca: { name: 'Перцевий сад', good: 'spices' },
  bantam: { name: 'Перцевий сад', good: 'spices' },
  ambon: { name: 'Гвоздиковий гай', good: 'fineSpices' },
  macao: { name: 'Шовкова майстерня', good: 'silk' },
  nagasaki: { name: 'Пай у копальні', good: 'silver' },
  manila: { name: 'Порцелянова крамниця', good: 'porcelain' },
  acapulco: { name: 'Какаовий сад', good: 'cocoa' },
} as const satisfies Record<PortId, Manor>

export const MANOR_PRICE = 8000

/** Worth of a day's harvest at base prices, the same for every manor. */
const MANOR_DAILY_WORTH = 150

/** Units a manor sends to the warehouse each day: more of a cheap good, less of a dear one. */
export const manorYield = (portId: PortId): number =>
  Math.max(1, Math.round(MANOR_DAILY_WORTH / GOODS[MANORS[portId].good].basePrice))
