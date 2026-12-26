import type { Escort } from './fleet.ts'
import type { CrownId } from './freeCity.ts'
import type { SecrecyZone } from './secrecy.ts'

/** The night of the bell: the king's squadron comes to the free city, and three ways to meet it. */

/** From this many pins in don Enrique's map the king sends all three ships; before that, two. */
export const FULL_SQUADRON_TRACES = 3

/** Ships in the squadron while the map is still poor, and once it is good. */
export const SQUADRON_SIZE = { few: 2, many: 3 } as const

/** Experience for a city that saw the dawn. */
export const NIGHT_XP = 5000

/** What a lost night leaves: people who stay, and the shares of bread and of building goods that are saved. */
export const FALL_PEOPLE = 2500
export const FALL_GRAIN_SHARE = 0.5
export const FALL_GOODS_SHARE = 0.5

/** How the city can meet the squadron. */
export const NIGHT_WAYS = ['seals', 'lights', 'battle'] as const

export type NightWay = (typeof NIGHT_WAYS)[number]

/** False lights to set on the shore: the less the island is talked of, the thicker its fog. */
export const NIGHT_LIGHTS: Record<SecrecyZone, number> = {
  legend: 4,
  rumours: 3,
  sought: 2,
  known: 2,
}

/** The coast from above, in its own units: ships come from the top, the shore lies at the bottom. */
export const COAST = {
  width: 760,
  /** Where the squadron comes out of the fog. */
  startY: 34,
  starts: [150, 380, 610],
  /** How far to either side of that the wind of the night sets each ship. */
  jitter: 46,
  /** The harbour's mouth, for whoever sees no light. */
  harbour: { x: 380, y: 486 },
  /** The lights stand on the shore between these. */
  lightsFrom: 30,
  lightsTo: 730,
  /** A lantern shows as far as this through the fog. */
  sight: 500,
  /** Miles made good each step, and how much of a step the wind can push her aside. */
  step: 6,
  drift: 0.42,
} as const

/** The reefs off the shore, from the old pilot's chart. */
export const REEFS = [
  { x: 118, y: 336, rx: 58, ry: 24 },
  { x: 292, y: 300, rx: 50, ry: 22 },
  { x: 500, y: 352, rx: 60, ry: 25 },
  { x: 668, y: 306, rx: 52, ry: 23 },
] as const

/** Who fights beside the captain in the harbour. */
export type AllyColours = 'city' | 'kruk' | 'crown'

export type Ally = Escort & { colours: AllyColours }

const ally = (
  colours: AllyColours,
  name: string,
  type: Escort['type'],
  cannons: number,
  crew: number,
  speed: number,
): Ally => ({ colours, name, type, cannons, crew, speed })

/** Tomé's guard ship and the ship Nino was given come always. */
export const CITY_ALLIES: readonly Ally[] = [
  ally('city', 'галеон Томе «Сорок вогнищ»', 'galleon', 26, 130, 85),
  ally('city', 'пінас Ніно «Чайка»', 'pinnace', 10, 40, 110),
]

/** Kruk comes if the harbour is his too, Crooked Pieter if his debt was paid. */
export const KRUK_ALLY = ally('kruk', 'фрегат Крука «Вдовина доля»', 'frigate', 16, 85, 95)
export const PIETER_ALLY = ally('kruk', 'шебека Пітера «Мокрий цвях»', 'xebec', 8, 50, 110)

/** Ships of friendly countries at most, and what each of them sends. */
export const CROWN_ALLIES_MOST = 2

export const CROWN_ALLIES: Record<CrownId, Ally> = {
  england: ally('crown', 'англійський фрегат «Тигр»', 'frigate', 18, 100, 100),
  dutchRepublic: ally('crown', 'голландський фрегат «Гауден Леув»', 'frigate', 16, 90, 105),
  france: ally('crown', 'французький фрегат «Корона»', 'frigate', 16, 90, 100),
  denmark: ally('crown', 'данський фрегат «Три леви»', 'frigate', 16, 90, 100),
  empire: ally('crown', 'гамбурзька нава «Орел»', 'nava', 14, 70, 80),
  poland: ally('crown', 'гданський галеон «Водник»', 'galleon', 16, 90, 85),
  genoa: ally('crown', 'генуезький фрегат «Санта-Марія»', 'frigate', 14, 80, 100),
  venice: ally('crown', 'венеційський фрегат «Фенікс»', 'frigate', 14, 80, 100),
  ottoman: ally('crown', 'османська шебека «Шахін»', 'xebec', 12, 80, 110),
  mughal: ally('crown', 'суратський гураб «Фатх»', 'ghurab', 14, 80, 95),
  banten: ally('crown', 'бантенська джонка «Лада»', 'junk', 8, 50, 100),
  japan: ally('crown', 'японський сюінсен «Міцу»', 'shuinsen', 12, 60, 105),
}
