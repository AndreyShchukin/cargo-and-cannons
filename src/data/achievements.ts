import type { GoodId } from './goods.ts'
import type { SkillId } from './skills.ts'

/** How hard an achievement is, from the first hour to dozens of them. */
export const TIER_IDS = ['copper', 'bronze', 'silver', 'gold', 'legend'] as const

export type Tier = (typeof TIER_IDS)[number]

/** What a deed of each tier is worth, in ducats or in experience. All figures are provisional. */
const PURSE = {
  copper: 150,
  bronze: 600,
  silver: 2500,
  gold: 8000,
  legend: 20000,
} as const satisfies Record<Tier, number>

const LESSON = {
  copper: 200,
  bronze: 800,
  silver: 3000,
  gold: 8000,
  legend: 20000,
} as const satisfies Record<Tier, number>

export type Reward =
  | { kind: 'ducats'; ducats: number }
  /** `skillPoint`: one more skill point besides, for the hardest of all. */
  | { kind: 'xp'; xp: number; skillPoint?: true }
  | { kind: 'goods'; goodId: GoodId; units: number }
  | { kind: 'provisions'; barrels: number }
  | { kind: 'cannons'; cannons: number }

export const ACHIEVEMENT_CHAPTER_IDS = ['trade', 'ports', 'ships', 'estate'] as const

export type AchievementChapterId = (typeof ACHIEVEMENT_CHAPTER_IDS)[number]

export const ACHIEVEMENT_CHAPTERS: Record<
  AchievementChapterId,
  { name: string; emblem: SkillId }
> = {
  trade: { name: 'Торгівля', emblem: 'dealer' },
  ports: { name: 'Порти й моря', emblem: 'cartographer' },
  ships: { name: 'Кораблі й команда', emblem: 'sailMaster' },
  estate: { name: 'Майно й гроші', emblem: 'landlord' },
}

export type Achievement = {
  chapter: AchievementChapterId
  tier: Tier
  name: string
  /** What to do, for the captain who has not done it yet. */
  how: string
  /** How much of it is asked: a count, a sum, or 1 for a thing done once. */
  goal: number
  reward: Reward
  /** The drawing pressed into the seal. */
  emblem: SkillId
}

/** A hold this big makes sailing full to the hatches worth a word. */
export const GREAT_HOLD = 200

/** A loan paid back sooner proves nothing about the borrower. */
export const LOAN_KEPT_DAYS = 10

const ducats = (tier: Tier): Reward => ({ kind: 'ducats', ducats: PURSE[tier] })
const xp = (tier: Tier): Reward => ({ kind: 'xp', xp: LESSON[tier] })
const goods = (goodId: GoodId, units: number): Reward => ({ kind: 'goods', goodId, units })

export const ACHIEVEMENTS = {
  firstProfit: {
    chapter: 'trade',
    tier: 'copper',
    name: 'Перший бариш',
    how: 'Продати товар із прибутком',
    goal: 1,
    reward: ducats('copper'),
    emblem: 'haggler',
  },
  tenGoods: {
    chapter: 'trade',
    tier: 'copper',
    name: 'Знавець полиць',
    how: 'Торгувати 10 різними товарами',
    goal: 10,
    reward: xp('copper'),
    emblem: 'marketWise',
  },
  greatSale: {
    chapter: 'trade',
    tier: 'bronze',
    name: 'Вдалий рейс',
    how: 'Отримати 1\u00a0000 дукатів прибутку одним продажем',
    goal: 1000,
    reward: ducats('bronze'),
    emblem: 'dealer',
  },
  fullHold: {
    chapter: 'trade',
    tier: 'bronze',
    name: 'Під самі люки',
    how: `Вийти з порту з повним трюмом на кораблі від ${GREAT_HOLD} місць`,
    goal: 1,
    reward: goods('wine', 25),
    emblem: 'roomyHold',
  },
  licence: {
    chapter: 'trade',
    tier: 'silver',
    name: 'Королівська довіра',
    how: 'Купити ліцензію на торгівлю в іспанських колоніях',
    goal: 1,
    reward: xp('silver'),
    emblem: 'pardoned',
  },
  greatContracts: {
    chapter: 'trade',
    tier: 'silver',
    name: 'Людина слова',
    how: 'Виконати 3 великі контракти',
    goal: 3,
    reward: ducats('silver'),
    emblem: 'goodMaster',
  },
  hundredThousand: {
    chapter: 'trade',
    tier: 'gold',
    name: 'Сто тисяч',
    how: 'Заробити торгівлею 100\u00a0000 дукатів',
    goal: 100_000,
    reward: xp('gold'),
    emblem: 'usurer',
  },
  everyGood: {
    chapter: 'trade',
    tier: 'gold',
    name: 'Усе, що має ціну',
    how: 'Торгувати всіма 39 товарами',
    goal: 39,
    reward: goods('fineSpices', 50),
    emblem: 'storekeeper',
  },
  million: {
    chapter: 'trade',
    tier: 'legend',
    name: 'Торговий дім',
    how: 'Заробити торгівлею 1\u00a0000\u00a0000 дукатів',
    goal: 1_000_000,
    reward: xp('legend'),
    emblem: 'tradingHouse',
  },
  threePorts: {
    chapter: 'ports',
    tier: 'copper',
    name: 'Чужий берег',
    how: 'Побувати в 3 портах',
    goal: 3,
    reward: xp('copper'),
    emblem: 'cartographer',
  },
  fairWind: {
    chapter: 'ports',
    tier: 'copper',
    name: 'Під вітром',
    how: 'Уперше спіймати попутний вітер',
    goal: 1,
    reward: { kind: 'provisions', barrels: 50 },
    emblem: 'windCatcher',
  },
  atlantic: {
    chapter: 'ports',
    tier: 'bronze',
    name: 'За обрій',
    how: 'Зайти в порт островів чи узбережжя Атлантики',
    goal: 1,
    reward: ducats('bronze'),
    emblem: 'oldSalt',
  },
  allEurope: {
    chapter: 'ports',
    tier: 'silver',
    name: 'Уся Європа',
    how: 'Побувати в усіх 14 портах Європи',
    goal: 14,
    reward: xp('silver'),
    emblem: 'pilot',
  },
  newWorld: {
    chapter: 'ports',
    tier: 'silver',
    name: 'Новий Світ',
    how: 'Побувати в усіх 6 портах Америки',
    goal: 6,
    reward: goods('cocoa', 70),
    emblem: 'oceanNavigator',
  },
  spiceRoute: {
    chapter: 'ports',
    tier: 'silver',
    name: 'Дорога прянощів',
    how: 'Побувати в усіх 7 портах Індійського океану',
    goal: 7,
    reward: ducats('silver'),
    emblem: 'thrifty',
  },
  farEast: {
    chapter: 'ports',
    tier: 'gold',
    name: 'Край світу',
    how: 'Побувати в усіх 6 портах Далекого Сходу',
    goal: 6,
    reward: xp('gold'),
    emblem: 'sharpLookout',
  },
  quarterMillionMiles: {
    chapter: 'ports',
    tier: 'gold',
    name: 'Чверть мільйона миль',
    how: 'Пройти під вітрилами 250\u00a0000 миль',
    goal: 250_000,
    reward: ducats('gold'),
    emblem: 'sailMaster',
  },
  everyHarbour: {
    chapter: 'ports',
    tier: 'legend',
    name: 'Кожна гавань',
    how: 'Побувати в усіх 36 портах світу',
    goal: 36,
    reward: { kind: 'xp', xp: LESSON.legend, skillPoint: true },
    emblem: 'wellConnected',
  },
  fullCrew: {
    chapter: 'ships',
    tier: 'copper',
    name: 'Повна команда',
    how: 'Набрати матросів до повного складу',
    goal: 1,
    reward: ducats('copper'),
    emblem: 'recruiter',
  },
  newShip: {
    chapter: 'ships',
    tier: 'bronze',
    name: 'Прощавай, хою',
    how: 'Пересісти з хоя на інший корабель',
    goal: 1,
    reward: ducats('bronze'),
    emblem: 'shipwright',
  },
  captainsTable: {
    chapter: 'ships',
    tier: 'bronze',
    name: 'Капітанський стіл',
    how: 'Мати на борту 3 помічників водночас',
    goal: 3,
    reward: xp('bronze'),
    emblem: 'pursers',
  },
  gunDeck: {
    chapter: 'ships',
    tier: 'bronze',
    name: 'Гарматна палуба',
    how: 'Поставити на корабель 20 гармат',
    goal: 20,
    reward: { kind: 'cannons', cannons: 3 },
    emblem: 'gunner',
  },
  allFive: {
    chapter: 'ships',
    tier: 'silver',
    name: 'Усі п’ятеро',
    how: 'Мати на борту всіх 5 помічників водночас',
    goal: 5,
    reward: xp('silver'),
    emblem: 'boatswain',
  },
  flotilla: {
    chapter: 'ships',
    tier: 'silver',
    name: 'Своя флотилія',
    how: 'Мати у флоті 3 кораблі найманих капітанів',
    goal: 3,
    reward: ducats('silver'),
    emblem: 'fleetAdmiral',
  },
  pennant: {
    chapter: 'ships',
    tier: 'gold',
    name: 'Адміральський вимпел',
    how: 'Мати у флоті 5 кораблів найманих капітанів',
    goal: 5,
    reward: ducats('gold'),
    emblem: 'flagship',
  },
  royalPatent: {
    chapter: 'ships',
    tier: 'gold',
    name: 'Королівський патент',
    how: 'Стати капітаном галеона',
    goal: 1,
    reward: xp('gold'),
    emblem: 'topmen',
  },
  tenHelms: {
    chapter: 'ships',
    tier: 'legend',
    name: 'Десять штурвалів',
    how: 'Покомандувати кораблями 10 різних типів',
    goal: 10,
    reward: ducats('legend'),
    emblem: 'ironDiscipline',
  },
  warehouse: {
    chapter: 'estate',
    tier: 'copper',
    name: 'Свій замок на дверях',
    how: 'Купити склад',
    goal: 1,
    reward: ducats('copper'),
    emblem: 'storekeeper',
  },
  workshop: {
    chapter: 'estate',
    tier: 'bronze',
    name: 'Перша майстерня',
    how: 'Купити майстерню',
    goal: 1,
    reward: goods('grain', 60),
    emblem: 'masterCraft',
  },
  house: {
    chapter: 'estate',
    tier: 'bronze',
    name: 'Дах над головою',
    how: 'Купити будинок',
    goal: 1,
    reward: ducats('bronze'),
    emblem: 'landlord',
  },
  patientDepositor: {
    chapter: 'estate',
    tier: 'bronze',
    name: 'Терплячий вкладник',
    how: 'Дочекатися кінця строку банківського вкладу',
    goal: 1,
    reward: xp('bronze'),
    emblem: 'creditworthy',
  },
  masterOfCraft: {
    chapter: 'estate',
    tier: 'silver',
    name: 'Майстер своєї справи',
    how: 'Розбудувати майстерню до 3 рівня',
    goal: 3,
    reward: ducats('silver'),
    emblem: 'guild',
  },
  manor: {
    chapter: 'estate',
    tier: 'silver',
    name: 'Пан маєтку',
    how: 'Купити маєток',
    goal: 1,
    reward: xp('silver'),
    emblem: 'founder',
  },
  honestDebtor: {
    chapter: 'estate',
    tier: 'silver',
    name: 'Чесний боржник',
    how: `Вчасно повернути 5 позик, узятих щонайменше ${LOAN_KEPT_DAYS} днів тому`,
    goal: 5,
    reward: ducats('silver'),
    emblem: 'insurer',
  },
  fiveCrafts: {
    chapter: 'estate',
    tier: 'gold',
    name: 'П’ять ремесел',
    how: 'Володіти 5 різними майстернями',
    goal: 5,
    reward: xp('gold'),
    emblem: 'wholesaler',
  },
  halfMillion: {
    chapter: 'estate',
    tier: 'legend',
    name: 'Пів мільйона',
    how: 'Мати 500\u00a0000 дукатів у гаманці й банку без боргів',
    goal: 500_000,
    reward: xp('legend'),
    emblem: 'usurer',
  },
} as const satisfies Record<string, Achievement>

export type AchievementId = keyof typeof ACHIEVEMENTS

export const ACHIEVEMENT_IDS = Object.keys(ACHIEVEMENTS) as AchievementId[]

export const achievement = (id: AchievementId): Achievement => ACHIEVEMENTS[id]

export const achievementsIn = (chapter: AchievementChapterId): AchievementId[] =>
  ACHIEVEMENT_IDS.filter((id) => ACHIEVEMENTS[id].chapter === chapter)
