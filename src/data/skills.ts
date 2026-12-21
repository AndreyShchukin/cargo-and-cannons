/** The three ways a captain can grow. */
export const BRANCH_IDS = ['merchant', 'sailor', 'warrior'] as const

export type BranchId = (typeof BRANCH_IDS)[number]

export const BRANCHES = {
  merchant: { name: 'Купець', isOpen: true },
  sailor: { name: 'Мореплавець', isOpen: true },
  warrior: { name: 'Воїн', isOpen: true },
} as const satisfies Record<BranchId, { name: string; isOpen: boolean }>

/**
 * Every skill, branch by branch. A branch has six rows; a row opens once the
 * captain has put 0, 5, 10, 15, 20 or 25 points into that branch. Most skills
 * take 3 or 5 points, each rank adding a share; the two crowning skills of a
 * branch take one point and do something strong. A line from another skill
 * means that one needs at least a rank first.
 */
export const SKILL_IDS = [
  'haggler',
  'dealer',
  'marketWise',
  'storekeeper',
  'masterCraft',
  'wellConnected',
  'customsFriend',
  'landlord',
  'priceSense',
  'creditworthy',
  'goodMaster',
  'wholesaler',
  'usurer',
  'insurer',
  'guild',
  'tradingHouse',
  'selfTaught',
  'sharpLookout',
  'recruiter',
  'boatswain',
  'windCatcher',
  'cartographer',
  'cleanHold',
  'roomyHold',
  'pursers',
  'oldSalt',
  'pilot',
  'thrifty',
  'oceanNavigator',
  'shipwright',
  'sailMaster',
  'fleetAdmiral',
  'gunner',
  'boarder',
  'founder',
  'slippery',
  'loader',
  'carpenter',
  'parley',
  'topmen',
  'privateer',
  'pardoned',
  'tactician',
  'bountyHunter',
  'ironDiscipline',
  'dreaded',
  'flagship',
] as const

export type SkillId = (typeof SKILL_IDS)[number]

export type Skill = {
  branch: BranchId
  name: string
  /** What every rank adds. */
  effect: string
  /**
   * The size of one rank, when every rank adds the same: the skill window
   * adds them up to show what the captain has now and what the next brings.
   */
  perRank?: { value: number; unit: '%' | 'дук.' | 'порт' }
  /** Points it takes to master: 1, 3 or 5. */
  ranks: 1 | 3 | 5
  /** Skills that need at least one rank first. */
  requires: readonly SkillId[]
  /** Where it sits in its branch's tree: column 0–2 (in steps of a third) and row 0–5. */
  place: { column: number; row: number }
}

/** Points a branch must hold before each of its rows opens. */
export const ROW_POINTS = [0, 5, 10, 15, 20, 25] as const

export const SKILLS = {
  haggler: {
    branch: 'merchant',
    name: 'Торгівець',
    effect: 'Купівля дешевша на 0,6% за ранг',
    perRank: { value: 0.6, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 0, row: 0 },
  },
  dealer: {
    branch: 'merchant',
    name: 'Перекупник',
    effect: 'Продаєш на 0,6% дорожче за ранг',
    perRank: { value: 0.6, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 2, row: 0 },
  },
  marketWise: {
    branch: 'merchant',
    name: 'Знавець ринку',
    effect: 'У порту дізнаєшся ціни ще одного найближчого порту за ранг',
    perRank: { value: 1, unit: 'порт' },
    ranks: 3,
    requires: ['dealer'],
    place: { column: 2, row: 1 },
  },
  storekeeper: {
    branch: 'merchant',
    name: 'Комірник',
    effect: 'Склади вміщують на 10% більше за ранг',
    perRank: { value: 10, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 1, row: 1 },
  },
  masterCraft: {
    branch: 'merchant',
    name: 'Майстер цеху',
    effect: 'Майстерні роблять на 4% більше за ранг',
    perRank: { value: 4, unit: '%' },
    ranks: 5,
    requires: ['haggler'],
    place: { column: 0, row: 1 },
  },
  wellConnected: {
    branch: 'merchant',
    name: 'Друг магістрату',
    effect: 'Репутація за доручення росте на 15% швидше за ранг',
    perRank: { value: 15, unit: '%' },
    ranks: 3,
    requires: [],
    place: { column: 0, row: 2 },
  },
  customsFriend: {
    branch: 'merchant',
    name: 'Приятель митника',
    effect: 'Портові збори менші на 8% за ранг',
    perRank: { value: 8, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 1, row: 0 },
  },
  landlord: {
    branch: 'merchant',
    name: 'Домовласник',
    effect: 'Будинки дають на 5% більше оренди за ранг',
    perRank: { value: 5, unit: '%' },
    ranks: 5,
    requires: ['storekeeper'],
    place: { column: 1, row: 2 },
  },
  priceSense: {
    branch: 'merchant',
    name: 'Чуйка на ціни',
    effect: 'Столик моряків у таверні дешевший на 20% за ранг',
    perRank: { value: 20, unit: '%' },
    ranks: 3,
    requires: ['marketWise'],
    place: { column: 2, row: 2 },
  },
  creditworthy: {
    branch: 'merchant',
    name: 'Довіра банкірів',
    effect: 'Позика більша: до 50% майна і ще 8% за ранг',
    perRank: { value: 8, unit: '%' },
    ranks: 3,
    requires: ['wellConnected'],
    place: { column: 0, row: 3 },
  },
  goodMaster: {
    branch: 'merchant',
    name: 'Добрий господар',
    effect: 'Управителі беруть 22%, 19%, 15% з продажів замість 25%',
    ranks: 3,
    requires: ['landlord'],
    place: { column: 1, row: 3 },
  },
  wholesaler: {
    branch: 'merchant',
    name: 'Оптовик',
    effect: 'Ціна на 5% менше реагує на великі обсяги за ранг',
    perRank: { value: 5, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 2, row: 3 },
  },
  usurer: {
    branch: 'merchant',
    name: 'Лихвар',
    effect: 'Вклад у банку дає на третину більше відсотків за ранг',
    perRank: { value: 100 / 3, unit: '%' },
    ranks: 3,
    requires: ['creditworthy'],
    place: { column: 0, row: 4 },
  },
  insurer: {
    branch: 'merchant',
    name: 'Страхувальник',
    effect: 'Втрати вантажу від шторму й псування менші на 15% за ранг',
    perRank: { value: 15, unit: '%' },
    ranks: 3,
    requires: [],
    place: { column: 1, row: 4 },
  },
  guild: {
    branch: 'merchant',
    name: 'Купецька гільдія',
    effect: 'Великі контракти платять на 15% більше',
    ranks: 1,
    requires: ['wholesaler'],
    place: { column: 2, row: 4 },
  },
  tradingHouse: {
    branch: 'merchant',
    name: 'Торговий дім',
    effect: 'Конвої й управителі виручають з продажів на 10% більше',
    ranks: 1,
    requires: ['guild'],
    place: { column: 1, row: 5 },
  },
  selfTaught: {
    branch: 'sailor',
    name: 'Штурман-самоук',
    effect: 'Корабель іде на 1% швидше за ранг',
    perRank: { value: 1, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 0, row: 0 },
  },
  sharpLookout: {
    branch: 'sailor',
    name: 'Пильний марсовий',
    effect: 'Огляд ширший на 15% за ранг',
    perRank: { value: 15, unit: '%' },
    ranks: 3,
    requires: [],
    place: { column: 1, row: 0 },
  },
  recruiter: {
    branch: 'sailor',
    name: 'Вербувальник',
    effect: 'Матрос коштує на 0,4 дуката менше за ранг',
    perRank: { value: 0.4, unit: 'дук.' },
    ranks: 5,
    requires: [],
    place: { column: 2, row: 0 },
  },
  boatswain: {
    branch: 'sailor',
    name: 'Боцман',
    effect: 'Платня матросам менша на 4% за ранг',
    perRank: { value: 4, unit: '%' },
    ranks: 5,
    requires: ['recruiter'],
    place: { column: 2, row: 1 },
  },
  windCatcher: {
    branch: 'sailor',
    name: 'Ловець вітру',
    effect: 'Попутний вітер буває частіше: на третину за ранг',
    perRank: { value: 100 / 3, unit: '%' },
    ranks: 3,
    requires: ['sharpLookout'],
    place: { column: 1, row: 1 },
  },
  cartographer: {
    branch: 'sailor',
    name: 'Картограф',
    effect: 'Досвід за новий порт більший на 20% за ранг',
    perRank: { value: 20, unit: '%' },
    ranks: 3,
    requires: [],
    place: { column: 0, row: 1 },
  },
  cleanHold: {
    branch: 'sailor',
    name: 'Чистий трюм',
    effect: 'Хворіє на 15% менше матросів за ранг',
    perRank: { value: 15, unit: '%' },
    ranks: 3,
    requires: [],
    place: { column: 0, row: 2 },
  },
  roomyHold: {
    branch: 'sailor',
    name: 'Щільне укладання',
    effect: 'У трюм влазить на 2% більше за ранг',
    perRank: { value: 2, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 2, row: 2 },
  },
  pursers: {
    branch: 'sailor',
    name: 'Комірник на борту',
    effect: 'Провізії йде на 10% менше за ранг',
    perRank: { value: 10, unit: '%' },
    ranks: 3,
    requires: ['roomyHold'],
    place: { column: 2, row: 3 },
  },
  oldSalt: {
    branch: 'sailor',
    name: 'Бувалий моряк',
    effect: 'Шторм б’є корпус на 10% слабше за ранг',
    perRank: { value: 10, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 0, row: 3 },
  },
  pilot: {
    branch: 'sailor',
    name: 'Лоцман',
    effect: 'Уламки з добром трапляються частіше: на третину за ранг',
    perRank: { value: 100 / 3, unit: '%' },
    ranks: 3,
    requires: ['windCatcher'],
    place: { column: 1, row: 2 },
  },
  thrifty: {
    branch: 'sailor',
    name: 'Дбайливий шкіпер',
    effect: 'Утримання корабля дешевше на 8% за ранг',
    perRank: { value: 8, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 1, row: 3 },
  },
  oceanNavigator: {
    branch: 'sailor',
    name: 'Океанський штурман',
    effect: 'У відкритому океані на 3% швидше за ранг, цинга на 10 днів пізніше за ранг',
    perRank: { value: 3, unit: '%' },
    ranks: 3,
    requires: ['oldSalt'],
    place: { column: 0, row: 4 },
  },
  shipwright: {
    branch: 'sailor',
    name: 'Корабельний майстер',
    effect: 'Ремонт на верфі дешевший на 10% за ранг',
    perRank: { value: 10, unit: '%' },
    ranks: 3,
    requires: ['thrifty'],
    place: { column: 1, row: 4 },
  },
  sailMaster: {
    branch: 'sailor',
    name: 'Майстер вітрил',
    effect: 'Ще на 5% швидше',
    ranks: 1,
    requires: ['oceanNavigator'],
    place: { column: 1, row: 5 },
  },
  fleetAdmiral: {
    branch: 'sailor',
    name: 'Флотоводець',
    effect: 'Кораблі конвою ходять швидше й дешевші в утриманні на половину твоїх навичок',
    ranks: 1,
    requires: [],
    place: { column: 2, row: 4 },
  },
  gunner: {
    branch: 'warrior',
    name: 'Канонір',
    effect: 'Залпи б’ють на 3% сильніше за ранг',
    perRank: { value: 3, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 0, row: 0 },
  },
  boarder: {
    branch: 'warrior',
    name: 'Абордажник',
    effect: 'Абордажна команда сильніша на 5% за ранг, а на палубі твої моряки на 1% частіше б’ють критично',
    perRank: { value: 5, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 2, row: 0 },
  },
  founder: {
    branch: 'warrior',
    name: 'Знайомий ливарник',
    effect: 'Гармати дешевші на 8% за ранг',
    perRank: { value: 8, unit: '%' },
    ranks: 3,
    requires: [],
    place: { column: 2, row: 2 },
  },
  slippery: {
    branch: 'warrior',
    name: 'Хитрий лис',
    effect: 'Утекти від ворога легше на 2% за ранг',
    perRank: { value: 2, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 1, row: 0 },
  },
  loader: {
    branch: 'warrior',
    name: 'Заряджальник',
    effect: 'Перезарядка в бою швидша на 10% за ранг; на третьому ранзі капітан стріляє на палубі на раунд частіше',
    perRank: { value: 10, unit: '%' },
    ranks: 3,
    requires: ['gunner'],
    place: { column: 0, row: 1 },
  },
  carpenter: {
    branch: 'warrior',
    name: 'Корабельний тесля',
    effect: 'Латання в бою сильніше на 15% за ранг; на третьому ранзі можна латати на раз частіше',
    perRank: { value: 15, unit: '%' },
    ranks: 3,
    requires: [],
    place: { column: 0, row: 3 },
  },
  parley: {
    branch: 'warrior',
    name: 'Переговорник',
    effect: 'Данина піратам менша на 15% за ранг',
    perRank: { value: 15, unit: '%' },
    ranks: 3,
    requires: ['slippery'],
    place: { column: 1, row: 1 },
  },
  topmen: {
    branch: 'warrior',
    name: 'Стрільці на марсах',
    effect: 'Картеч б’є по команді на 10% сильніше за ранг, а постріли на палубі влучають на 3% частіше',
    perRank: { value: 10, unit: '%' },
    ranks: 3,
    requires: ['loader'],
    place: { column: 0, row: 2 },
  },
  privateer: {
    branch: 'warrior',
    name: 'Призова команда',
    effect: 'Здобич з бою більша на 6% за ранг',
    perRank: { value: 6, unit: '%' },
    ranks: 5,
    requires: ['boarder'],
    place: { column: 2, row: 1 },
  },
  pardoned: {
    branch: 'warrior',
    name: 'Друзі при дворі',
    effect: 'Флот шукає тебе на 15% коротше за ранг',
    perRank: { value: 15, unit: '%' },
    ranks: 3,
    requires: ['parley'],
    place: { column: 1, row: 2 },
  },
  tactician: {
    branch: 'warrior',
    name: 'Тактик',
    effect: 'Кермо в бою повертає корабель на 10% швидше за ранг',
    perRank: { value: 10, unit: '%' },
    ranks: 3,
    requires: [],
    place: { column: 1, row: 3 },
  },
  bountyHunter: {
    branch: 'warrior',
    name: 'Мисливець за головами',
    effect: 'Нагорода за полювання на піратів більша на 10% за ранг',
    perRank: { value: 10, unit: '%' },
    ranks: 5,
    requires: [],
    place: { column: 2, row: 3 },
  },
  ironDiscipline: {
    branch: 'warrior',
    name: 'Залізна дисципліна',
    effect: 'У бою гине на 10% менше команди за ранг, а на палубі моряки менше падають духом, коли гинуть товариші',
    perRank: { value: 10, unit: '%' },
    ranks: 3,
    requires: [],
    place: { column: 0, row: 4 },
  },
  dreaded: {
    branch: 'warrior',
    name: 'Грізна слава',
    effect: 'Пірати помічають тебе вдвічі рідше, а на палубі вороги раніше кидаються тікати',
    ranks: 1,
    requires: ['bountyHunter'],
    place: { column: 2, row: 4 },
  },
  flagship: {
    branch: 'warrior',
    name: 'Флагман',
    effect: 'Проти двох-трьох кораблів твої залпи б’ють на 15% сильніше',
    ranks: 1,
    requires: ['tactician'],
    place: { column: 1, row: 5 },
  },
} as const satisfies Record<SkillId, Skill>

/** The highest level a captain reaches. */
export const MAX_LEVEL = 60

/**
 * Experience a level asks for grows a little faster than its square:
 * LEVEL_SCALE * (level - 1) ^ LEVEL_POWER, rounded to tens. A good trader
 * reaches level 10 in two or three hours of play, 30 (the galleon's rank) in
 * well over ten, and 60 only after forty or more.
 */
export const LEVEL_SCALE = 320
export const LEVEL_POWER = 2.1

/** Ducats of trading profit worth one point of experience. */
export const DUCATS_PER_XP = 10

/** Experience for a ship beaten in battle. */
export const BATTLE_XP = 300

/** Experience for the first call at a port the captain has never been to. */
export const NEW_PORT_XP = 250

/** Experience for each piece of wreckage found and taken aboard. */
export const WRECK_XP = 100
