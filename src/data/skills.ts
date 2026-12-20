/** The three ways a captain can grow. */
export const BRANCH_IDS = ['merchant', 'sailor', 'warrior'] as const

export type BranchId = (typeof BRANCH_IDS)[number]

export const BRANCHES = {
  merchant: { name: 'Купець', isOpen: true },
  sailor: { name: 'Мореплавець', isOpen: true },
  warrior: { name: 'Воїн', isOpen: true },
} as const satisfies Record<BranchId, { name: string; isOpen: boolean }>

/**
 * Every skill, branch by branch. Each branch is a small tree: a first skill,
 * then two lines of four that grow from it, and a crowning skill that asks
 * for the end of both lines.
 */
export const SKILL_IDS = [
  'haggler',
  'dealer',
  'marketWise',
  'wellConnected',
  'creditworthy',
  'masterCraft',
  'storekeeper',
  'landlord',
  'goodMaster',
  'usurer',
  'selfTaught',
  'sharpLookout',
  'windCatcher',
  'pilot',
  'oldSalt',
  'recruiter',
  'cleanHold',
  'roomyHold',
  'thrifty',
  'sailMaster',
  'gunner',
  'founder',
  'boarder',
  'carpenter',
  'privateer',
  'slippery',
  'parley',
  'pardoned',
  'bountyHunter',
  'dreaded',
] as const

export type SkillId = (typeof SKILL_IDS)[number]

export type Skill = {
  branch: BranchId
  name: string
  effect: string
  /** Skills that must be learnt first; the first skill of a branch needs none. */
  requires: readonly SkillId[]
  /** Where it sits in its branch's tree: column 0–2 (1 is the middle) and row from the top. */
  place: { column: 0 | 1 | 2; row: number }
}

export const SKILLS = {
  haggler: {
    branch: 'merchant',
    name: 'Торгівець',
    effect: 'Товар дешевший на 2%',
    requires: [],
    place: { column: 1, row: 0 },
  },
  dealer: {
    branch: 'merchant',
    name: 'Перекупник',
    effect: 'Продаєш на 2% дорожче',
    requires: ['haggler'],
    place: { column: 0, row: 1 },
  },
  marketWise: {
    branch: 'merchant',
    name: 'Знавець ринку',
    effect: 'У порту дізнаєшся ціни двох найближчих портів',
    requires: ['dealer'],
    place: { column: 0, row: 2 },
  },
  wellConnected: {
    branch: 'merchant',
    name: 'Друг магістрату',
    effect: 'Репутація за доручення росте в півтора раза швидше',
    requires: ['marketWise'],
    place: { column: 0, row: 3 },
  },
  creditworthy: {
    branch: 'merchant',
    name: 'Довіра банкірів',
    effect: 'Позика до 75% майна',
    requires: ['wellConnected'],
    place: { column: 0, row: 4 },
  },
  masterCraft: {
    branch: 'merchant',
    name: 'Майстер цеху',
    effect: 'Майстерні роблять на 20% більше',
    requires: ['haggler'],
    place: { column: 2, row: 1 },
  },
  storekeeper: {
    branch: 'merchant',
    name: 'Комірник',
    effect: 'Склади вміщують на 50% більше',
    requires: ['masterCraft'],
    place: { column: 2, row: 2 },
  },
  landlord: {
    branch: 'merchant',
    name: 'Домовласник',
    effect: 'Будинки дають на 25% більше оренди',
    requires: ['storekeeper'],
    place: { column: 2, row: 3 },
  },
  goodMaster: {
    branch: 'merchant',
    name: 'Добрий господар',
    effect: 'Управителі беруть 15% з продажів замість 25%',
    requires: ['landlord'],
    place: { column: 2, row: 4 },
  },
  usurer: {
    branch: 'merchant',
    name: 'Лихвар',
    effect: 'Вклад у банку росте вдвічі швидше',
    requires: ['creditworthy', 'goodMaster'],
    place: { column: 1, row: 5 },
  },
  selfTaught: {
    branch: 'sailor',
    name: 'Штурман-самоук',
    effect: 'Корабель іде на 5% швидше',
    requires: [],
    place: { column: 1, row: 0 },
  },
  sharpLookout: {
    branch: 'sailor',
    name: 'Пильний марсовий',
    effect: 'Огляд на половину ширший',
    requires: ['selfTaught'],
    place: { column: 0, row: 1 },
  },
  windCatcher: {
    branch: 'sailor',
    name: 'Ловець вітру',
    effect: 'Попутний вітер буває вдвічі частіше',
    requires: ['sharpLookout'],
    place: { column: 0, row: 2 },
  },
  pilot: {
    branch: 'sailor',
    name: 'Лоцман',
    effect: 'Уламки з добром трапляються в морі вдвічі частіше',
    requires: ['windCatcher'],
    place: { column: 0, row: 3 },
  },
  oldSalt: {
    branch: 'sailor',
    name: 'Бувалий моряк',
    effect: 'Шторм б’є корпус удвічі слабше',
    requires: ['pilot'],
    place: { column: 0, row: 4 },
  },
  recruiter: {
    branch: 'sailor',
    name: 'Вербувальник',
    effect: 'Матрос коштує 3 дукати замість 5',
    requires: ['selfTaught'],
    place: { column: 2, row: 1 },
  },
  cleanHold: {
    branch: 'sailor',
    name: 'Чистий трюм',
    effect: 'Хворіє вдвічі менше матросів',
    requires: ['recruiter'],
    place: { column: 2, row: 2 },
  },
  roomyHold: {
    branch: 'sailor',
    name: 'Щільне укладання',
    effect: 'У трюм влазить на 10% більше',
    requires: ['cleanHold'],
    place: { column: 2, row: 3 },
  },
  thrifty: {
    branch: 'sailor',
    name: 'Дбайливий шкіпер',
    effect: 'Утримання корабля вдвічі дешевше',
    requires: ['roomyHold'],
    place: { column: 2, row: 4 },
  },
  sailMaster: {
    branch: 'sailor',
    name: 'Майстер вітрил',
    effect: 'Ще на 5% швидше',
    requires: ['oldSalt', 'thrifty'],
    place: { column: 1, row: 5 },
  },
  gunner: {
    branch: 'warrior',
    name: 'Канонір',
    effect: 'Залпи б’ють на 15% сильніше',
    requires: [],
    place: { column: 1, row: 0 },
  },
  founder: {
    branch: 'warrior',
    name: 'Знайомий ливарник',
    effect: 'Гармати на 25% дешевші',
    requires: ['gunner'],
    place: { column: 0, row: 1 },
  },
  boarder: {
    branch: 'warrior',
    name: 'Абордажник',
    effect: 'Абордажна команда сильніша на 25%',
    requires: ['founder'],
    place: { column: 0, row: 2 },
  },
  carpenter: {
    branch: 'warrior',
    name: 'Корабельний тесля',
    effect: 'Латання в бою дає в півтора раза більше, і можна на раз частіше',
    requires: ['boarder'],
    place: { column: 0, row: 3 },
  },
  privateer: {
    branch: 'warrior',
    name: 'Призова команда',
    effect: 'Здобич з бою більша на 30%',
    requires: ['carpenter'],
    place: { column: 0, row: 4 },
  },
  slippery: {
    branch: 'warrior',
    name: 'Хитрий лис',
    effect: 'Утекти від ворога легше на 10%',
    requires: ['gunner'],
    place: { column: 2, row: 1 },
  },
  parley: {
    branch: 'warrior',
    name: 'Переговорник',
    effect: 'Данина піратам удвічі менша',
    requires: ['slippery'],
    place: { column: 2, row: 2 },
  },
  pardoned: {
    branch: 'warrior',
    name: 'Друзі при дворі',
    effect: 'Флот шукає тебе вдвічі коротше',
    requires: ['parley'],
    place: { column: 2, row: 3 },
  },
  bountyHunter: {
    branch: 'warrior',
    name: 'Мисливець за головами',
    effect: 'Нагорода за полювання на піратів більша на 50%',
    requires: ['pardoned'],
    place: { column: 2, row: 4 },
  },
  dreaded: {
    branch: 'warrior',
    name: 'Грізна слава',
    effect: 'Пірати помічають тебе вдвічі рідше',
    requires: ['privateer', 'bountyHunter'],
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
