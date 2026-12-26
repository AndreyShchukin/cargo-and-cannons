import type { GoodId } from './goods.ts'
import { GOOD_WINTER_HUNGRY_DAYS } from './island.ts'
import type { SkillId } from './skills.ts'

/** How hard an achievement is, from the first hour to dozens of them. */
export const TIER_IDS = ['copper', 'bronze', 'silver', 'gold', 'legend'] as const

export type Tier = (typeof TIER_IDS)[number]

/** What a deed of each tier is worth in ducats. */
const PURSE = {
  copper: 150,
  bronze: 600,
  silver: 2500,
  gold: 8000,
  legend: 20000,
} as const satisfies Record<Tier, number>

/**
 * The same in experience: kept low, so that the road to the great ships stays
 * long (sim/achievements.sim.ts).
 */
const LESSON = {
  copper: 100,
  bronze: 300,
  silver: 1000,
  gold: 4000,
  legend: 12000,
} as const satisfies Record<Tier, number>

export type Reward =
  | { kind: 'ducats'; ducats: number }
  /** `skillPoint`: one more skill point besides, for the hardest of all. */
  | { kind: 'xp'; xp: number; skillPoint?: true }
  | { kind: 'goods'; goodId: GoodId; units: number }
  | { kind: 'provisions'; barrels: number }
  | { kind: 'cannons'; cannons: number }

export const ACHIEVEMENT_CHAPTER_IDS = [
  'trade',
  'ports',
  'ships',
  'battle',
  'estate',
  'people',
  'wonders',
  'island',
  'hidden',
] as const

export type AchievementChapterId = (typeof ACHIEVEMENT_CHAPTER_IDS)[number]

export const ACHIEVEMENT_CHAPTERS: Record<
  AchievementChapterId,
  /** `tab`: the name in one word, for a phone. */
  { name: string; tab: string; emblem: SkillId }
> = {
  trade: { name: 'Торгівля', tab: 'Торгівля', emblem: 'dealer' },
  ports: { name: 'Порти й моря', tab: 'Моря', emblem: 'cartographer' },
  ships: { name: 'Кораблі й команда', tab: 'Кораблі', emblem: 'sailMaster' },
  battle: { name: 'Бій', tab: 'Бій', emblem: 'gunner' },
  estate: { name: 'Майно й гроші', tab: 'Майно', emblem: 'landlord' },
  people: { name: 'Люди й держави', tab: 'Люди', emblem: 'wellConnected' },
  wonders: { name: 'Пригоди', tab: 'Пригоди', emblem: 'pilot' },
  island: { name: 'Острів', tab: 'Острів', emblem: 'oldSalt' },
  hidden: { name: 'Приховані', tab: 'Приховані', emblem: 'parley' },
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

/** Nor does a loan or a deposit of less than this many ducats. */
export const SERIOUS_SUM = 1000

/** Hull left, as a share of a sound one, for a victory to count as without a scratch. */
export const SOUND_HULL = 0.9

/** A crew smaller than this wins its battles by daring alone. */
export const FEW_HANDS = 10

/** Days with bread on the island, one after another, that make up for a hungry first winter. */
export const FED_DAYS = 90

/** Days after which the first port is worth coming home to. */
export const LONG_AWAY_DAYS = 1000

const ducats = (tier: Tier): Reward => ({ kind: 'ducats', ducats: PURSE[tier] })
const xp = (tier: Tier): Reward => ({ kind: 'xp', xp: LESSON[tier] })
const goods = (goodId: GoodId, units: number): Reward => ({ kind: 'goods', goodId, units })

// The ids are kept in saves, so they stay as they are when a goal and its name change.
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
    name: 'Триста тисяч',
    how: 'Заробити торгівлею 300\u00a0000 дукатів',
    goal: 300_000,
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
    how: 'Заробити торгівлею 3\u00a0000\u00a0000 дукатів',
    goal: 3_000_000,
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
  firstVictory: {
    chapter: 'battle',
    tier: 'copper',
    name: 'Хрещення порохом',
    how: 'Виграти перший бій',
    goal: 1,
    reward: xp('copper'),
    emblem: 'gunner',
  },
  pirateHunter: {
    chapter: 'battle',
    tier: 'bronze',
    name: 'Мисливець на піратів',
    how: 'Потопити або захопити 10 піратських кораблів',
    goal: 10,
    reward: ducats('bronze'),
    emblem: 'flagship',
  },
  boardings: {
    chapter: 'battle',
    tier: 'bronze',
    name: 'Через борт',
    how: 'Узяти 5 кораблів абордажем',
    goal: 5,
    reward: xp('bronze'),
    emblem: 'boarder',
  },
  trophyInTow: {
    chapter: 'battle',
    tier: 'bronze',
    name: 'Трофей на буксирі',
    how: 'Привести захоплений корабель у порт і продати',
    goal: 1,
    reward: goods('wood', 40),
    emblem: 'thrifty',
  },
  oneAgainstThree: {
    chapter: 'battle',
    tier: 'silver',
    name: 'Один проти трьох',
    how: 'Перемогти ескадру з 3 кораблів в одному бою',
    goal: 1,
    reward: ducats('silver'),
    emblem: 'tactician',
  },
  notAPlank: {
    chapter: 'battle',
    tier: 'silver',
    name: 'Жодної дошки',
    how: 'Перемогти піратів або військових, зберігши щонайменше 90% корпусу',
    goal: 1,
    reward: xp('silver'),
    emblem: 'insurer',
  },
  nameFromLegends: {
    chapter: 'battle',
    tier: 'gold',
    name: 'Ім’я з легенд',
    how: 'Перемогти одного з 7 відомих піратських капітанів або його наступника',
    goal: 1,
    reward: ducats('gold'),
    emblem: 'bountyHunter',
  },
  hundredFlags: {
    chapter: 'battle',
    tier: 'gold',
    name: 'Сто прапорів',
    how: 'Виграти 100 боїв',
    goal: 100,
    reward: xp('gold'),
    emblem: 'fleetAdmiral',
  },
  terrorOfTheSeas: {
    chapter: 'battle',
    tier: 'legend',
    name: 'Гроза семи морів',
    how: 'Перемогти всіх 7 відомих піратських капітанів або їхніх наступників',
    goal: 7,
    reward: { kind: 'xp', xp: LESSON.legend, skillPoint: true },
    emblem: 'dreaded',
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
    how: 'Дочекатися кінця строку вкладу від 1\u00a0000 дукатів',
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
    how: `Вчасно повернути 5 позик від 1\u00a0000 дукатів, узятих щонайменше ${LOAN_KEPT_DAYS} днів тому`,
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
    name: 'Мільйон у скрині',
    how: 'Мати 1\u00a0000\u00a0000 дукатів у гаманці й банку без боргів',
    goal: 1_000_000,
    reward: xp('legend'),
    emblem: 'usurer',
  },
  firstErrand: {
    chapter: 'people',
    tier: 'copper',
    name: 'На службі магістрату',
    how: 'Виконати перше доручення',
    goal: 1,
    reward: ducats('copper'),
    emblem: 'parley',
  },
  firstBoard: {
    chapter: 'people',
    tier: 'copper',
    name: 'Перша дошка',
    how: 'Виграти партію в таверні',
    goal: 1,
    reward: xp('copper'),
    emblem: 'tactician',
  },
  fiftyPassengers: {
    chapter: 'people',
    tier: 'bronze',
    name: 'Щасливої дороги',
    how: 'Довезти 50 пасажирів',
    goal: 50,
    reward: xp('bronze'),
    emblem: 'recruiter',
  },
  friendOfTheCrown: {
    chapter: 'people',
    tier: 'bronze',
    name: 'Друг корони',
    how: 'Здобути дружбу однієї країни',
    goal: 1,
    reward: ducats('bronze'),
    emblem: 'wellConnected',
  },
  faithfulEnvoy: {
    chapter: 'people',
    tier: 'silver',
    name: 'Вірний посланець',
    how: 'Виконати 25 доручень',
    goal: 25,
    reward: ducats('silver'),
    emblem: 'pursers',
  },
  tenBoards: {
    chapter: 'people',
    tier: 'silver',
    name: 'Десять дощок',
    how: 'Зібрати 10 дощок із таверн',
    goal: 10,
    reward: xp('silver'),
    emblem: 'storekeeper',
  },
  sevenCapitals: {
    chapter: 'people',
    tier: 'gold',
    name: 'Сім столиць',
    how: 'Здобути дружбу 7 країн, байдуже коли',
    goal: 7,
    reward: ducats('gold'),
    emblem: 'customsFriend',
  },
  playerOfTheSeas: {
    chapter: 'people',
    tier: 'gold',
    name: 'Гравець семи морів',
    how: 'Зібрати всі 15 дощок із таверн',
    goal: 15,
    reward: xp('gold'),
    emblem: 'selfTaught',
  },
  welcomeEverywhere: {
    chapter: 'people',
    tier: 'legend',
    name: 'Свій у кожній гавані',
    how: 'Здобути дружбу 12 країн водночас',
    goal: 12,
    reward: ducats('legend'),
    emblem: 'guild',
  },
  steadyHelm: {
    chapter: 'wonders',
    tier: 'copper',
    name: 'Тримай стерно',
    how: 'Самому провести корабель крізь шторм',
    goal: 1,
    reward: xp('copper'),
    emblem: 'pilot',
  },
  scrapOfCoast: {
    chapter: 'wonders',
    tier: 'bronze',
    name: 'Клаптик берега',
    how: 'Знайти мапу скарбів',
    goal: 1,
    reward: ducats('bronze'),
    emblem: 'cartographer',
  },
  firstChest: {
    chapter: 'wonders',
    tier: 'bronze',
    name: 'Перша скриня',
    how: 'Викопати скарб до самого дна',
    goal: 1,
    reward: xp('bronze'),
    emblem: 'landlord',
  },
  whatTheSeaGave: {
    chapter: 'wonders',
    tier: 'bronze',
    name: 'Що море віддало',
    how: 'Підібрати 20 уламків',
    goal: 20,
    reward: goods('wood', 40),
    emblem: 'sharpLookout',
  },
  silverFromTheDeep: {
    chapter: 'wonders',
    tier: 'silver',
    name: 'Срібло з дна',
    how: 'Підняти срібло із затонулого галеона',
    goal: 1,
    reward: goods('silver', 28),
    emblem: 'roomyHold',
  },
  onTheWhale: {
    chapter: 'wonders',
    tier: 'silver',
    name: 'На спині кита',
    how: 'Висадитися на острів-кит і повернутися',
    goal: 1,
    reward: ducats('silver'),
    emblem: 'oldSalt',
  },
  lettersOfTheDead: {
    chapter: 'wonders',
    tier: 'silver',
    name: 'Листи мертвих',
    how: 'Доставити листи з «Летючого голландця»',
    goal: 1,
    reward: xp('silver'),
    emblem: 'privateer',
  },
  eightArms: {
    chapter: 'wonders',
    tier: 'gold',
    name: 'Вісім щупалець',
    how: 'Убити Кракена',
    goal: 1,
    reward: ducats('gold'),
    emblem: 'dreaded',
  },
  cabinOfWonders: {
    chapter: 'wonders',
    tier: 'legend',
    name: 'Каюта чудес',
    how: 'Зібрати всі 12 реліквій',
    goal: 12,
    reward: { kind: 'xp', xp: LESSON.legend, skillPoint: true },
    emblem: 'founder',
  },
  shoreUncharted: {
    chapter: 'island',
    tier: 'copper',
    name: 'Берег, якого нема',
    how: 'Уперше висадитися на острові',
    goal: 1,
    reward: xp('copper'),
    emblem: 'oldSalt',
  },
  roofBeforeWinter: {
    chapter: 'island',
    tier: 'bronze',
    name: 'Дах до зими',
    how: 'Звести всі 3 споруди табору',
    goal: 3,
    reward: goods('grain', 60),
    emblem: 'landlord',
  },
  fullWinter: {
    chapter: 'island',
    tier: 'bronze',
    name: 'Сита зима',
    how: `Прожити першу зиму, голодуючи не більш як ${GOOD_WINTER_HUNGRY_DAYS} днів, або згодом ${FED_DAYS} ситих днів поспіль`,
    goal: 1,
    reward: xp('bronze'),
    emblem: 'storekeeper',
  },
  giveItAName: {
    chapter: 'island',
    tier: 'bronze',
    name: 'Дай йому ім’я',
    how: 'Заснувати село',
    goal: 1,
    reward: ducats('bronze'),
    emblem: 'founder',
  },
  goodNeighbours: {
    chapter: 'island',
    tier: 'silver',
    name: 'Добрі сусіди',
    how: 'Виконати 5 прохань мешканців',
    goal: 5,
    reward: ducats('silver'),
    emblem: 'goodMaster',
  },
  threeHundredSouls: {
    chapter: 'island',
    tier: 'silver',
    name: 'Триста душ',
    how: 'Зібрати на острові 300 мешканців',
    goal: 300,
    reward: xp('silver'),
    emblem: 'recruiter',
  },
  smallTown: {
    chapter: 'island',
    tier: 'silver',
    name: 'Містечко',
    how: 'Заснувати містечко',
    goal: 1,
    reward: ducats('silver'),
    emblem: 'masterCraft',
  },
  lanternInTheFog: {
    chapter: 'island',
    tier: 'gold',
    name: 'Ліхтар у тумані',
    how: 'Звести всі 3 споруди містечка',
    goal: 3,
    reward: xp('gold'),
    emblem: 'sharpLookout',
  },
  freePort: {
    chapter: 'island',
    tier: 'legend',
    name: 'Вільний порт',
    how: 'Пройти історію острова до кінця. Фінал ще попереду',
    goal: 1,
    reward: ducats('legend'),
    emblem: 'flagship',
  },
  prisonFare: {
    chapter: 'hidden',
    tier: 'copper',
    name: 'Казенний харч',
    how: 'Відсидіти у в’язниці',
    goal: 1,
    reward: ducats('copper'),
    emblem: 'ironDiscipline',
  },
  emptyPockets: {
    chapter: 'hidden',
    tier: 'copper',
    name: 'З порожньою кишенею',
    how: 'Лишитися без грошей і товару та знову вийти в море',
    goal: 1,
    reward: xp('copper'),
    emblem: 'thrifty',
  },
  catchTheWind: {
    chapter: 'hidden',
    tier: 'bronze',
    name: 'Лови вітра',
    how: '10 разів утекти від піратів',
    goal: 10,
    reward: xp('bronze'),
    emblem: 'slippery',
  },
  krakenFed: {
    chapter: 'hidden',
    tier: 'bronze',
    name: 'Кракен ситий',
    how: 'Програти Кракену й лишитися на плаву',
    goal: 1,
    reward: ducats('bronze'),
    emblem: 'carpenter',
  },
  homeBerth: {
    chapter: 'hidden',
    tier: 'bronze',
    name: 'Рідний причал',
    how: 'Повернутися в порт, з якого все почалося, через 1\u00a0000 днів',
    goal: 1,
    reward: xp('bronze'),
    emblem: 'pilot',
  },
  handfulOfDaredevils: {
    chapter: 'hidden',
    tier: 'silver',
    name: 'Жменька відчайдухів',
    how: `Виграти бій, маючи менше ніж ${FEW_HANDS} матросів`,
    goal: 1,
    reward: xp('silver'),
    emblem: 'boatswain',
  },
} as const satisfies Record<string, Achievement>

export type AchievementId = keyof typeof ACHIEVEMENTS

export const ACHIEVEMENT_IDS = Object.keys(ACHIEVEMENTS) as AchievementId[]

export const achievement = (id: AchievementId): Achievement => ACHIEVEMENTS[id]

export const achievementsIn = (chapter: AchievementChapterId): AchievementId[] =>
  ACHIEVEMENT_IDS.filter((id) => ACHIEVEMENTS[id].chapter === chapter)

/** Kept secret until it is earned: neither its name nor what it asks may be shown before. */
export const isHidden = (id: AchievementId): boolean => ACHIEVEMENTS[id].chapter === 'hidden'
