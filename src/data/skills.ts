/** The three ways a captain can grow. */
export const BRANCH_IDS = ['merchant', 'sailor', 'warrior'] as const

export type BranchId = (typeof BRANCH_IDS)[number]

export const BRANCHES = {
  merchant: { name: 'Купець', isOpen: true },
  sailor: { name: 'Мореплавець', isOpen: true },
  warrior: { name: 'Воїн', isOpen: true },
} as const satisfies Record<BranchId, { name: string; isOpen: boolean }>

/** Every skill, in the order each branch opens them. */
export const SKILL_IDS = [
  'haggler',
  'marketWise',
  'dealer',
  'creditworthy',
  'usurer',
  'masterCraft',
  'selfTaught',
  'oldSalt',
  'cleanHold',
  'recruiter',
  'sharpLookout',
  'sailMaster',
  'gunner',
  'boarder',
  'slippery',
  'carpenter',
  'dreaded',
  'privateer',
] as const

export type SkillId = (typeof SKILL_IDS)[number]

export type Skill = { branch: BranchId; name: string; effect: string }

export const SKILLS = {
  haggler: { branch: 'merchant', name: 'Торгівець', effect: 'Товар дешевший на 2%' },
  marketWise: {
    branch: 'merchant',
    name: 'Знавець ринку',
    effect: 'У порту дізнаєшся ціни двох найближчих портів',
  },
  dealer: { branch: 'merchant', name: 'Перекупник', effect: 'Продаєш на 2% дорожче' },
  creditworthy: { branch: 'merchant', name: 'Довіра банкірів', effect: 'Позика до 75% майна' },
  usurer: { branch: 'merchant', name: 'Лихвар', effect: 'Вклад у банку росте вдвічі швидше' },
  masterCraft: {
    branch: 'merchant',
    name: 'Майстер цеху',
    effect: 'Майстерні роблять на 20% більше',
  },
  selfTaught: { branch: 'sailor', name: 'Штурман-самоук', effect: 'Корабель іде на 5% швидше' },
  oldSalt: { branch: 'sailor', name: 'Бувалий моряк', effect: 'Шторм б’є корпус удвічі слабше' },
  cleanHold: { branch: 'sailor', name: 'Чистий трюм', effect: 'Хворіє вдвічі менше матросів' },
  recruiter: { branch: 'sailor', name: 'Вербувальник', effect: 'Матрос коштує 3 дукати замість 5' },
  sharpLookout: { branch: 'sailor', name: 'Пильний марсовий', effect: 'Огляд на половину ширший' },
  sailMaster: { branch: 'sailor', name: 'Майстер вітрил', effect: 'Ще на 5% швидше' },
  gunner: { branch: 'warrior', name: 'Канонір', effect: 'Залпи б’ють на 15% сильніше' },
  boarder: { branch: 'warrior', name: 'Абордажник', effect: 'Абордажна команда сильніша на 25%' },
  slippery: { branch: 'warrior', name: 'Хитрий лис', effect: 'Утекти від ворога легше на 10%' },
  carpenter: {
    branch: 'warrior',
    name: 'Корабельний тесля',
    effect: 'Латання в бою дає в півтора раза більше, і можна на раз частіше',
  },
  dreaded: {
    branch: 'warrior',
    name: 'Грізна слава',
    effect: 'Пірати помічають тебе вдвічі рідше',
  },
  privateer: { branch: 'warrior', name: 'Призова команда', effect: 'Здобич з бою більша на 30%' },
} as const satisfies Record<SkillId, Skill>

/** The highest level a captain reaches. */
export const MAX_LEVEL = 15

/** Experience the second level asks for; each next one asks this much more than the last. */
export const LEVEL_STEP = 100

/** Ducats of trading profit worth one point of experience. */
export const DUCATS_PER_XP = 5

/** Experience for a ship beaten in battle. */
export const BATTLE_XP = 100
