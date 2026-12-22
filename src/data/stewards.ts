import type { PortId } from './ports.ts'

export const STEWARD_SKILLS = [1, 2, 3] as const

export type StewardSkill = (typeof STEWARD_SKILLS)[number]

export type StewardSpec = {
  /** What a steward of this skill was called. */
  title: string
  /** Ducats a day. */
  wage: number
  /** Share of every deal that sticks to his fingers. */
  skim: number
}

/** A clerk is cheap and light-fingered; a factor costs more and is honest. */
export const STEWARDS = {
  1: { title: 'Писар', wage: 6, skim: 0.08 },
  2: { title: 'Прикажчик', wage: 10, skim: 0.03 },
  3: { title: 'Фактор', wage: 15, skim: 0 },
} as const satisfies Record<StewardSkill, StewardSpec>

/** A steward asks this many days' wages in advance to take the post. */
export const STEWARD_ADVANCE_DAYS = 10

/** Chance that a steward looking for a post sits in a given tavern on a given day. */
export const STEWARD_CHANCE = 0.45

/** Most units of one good a steward buys in a day, so a market is not emptied. */
export const STEWARD_DAILY_LIMIT = 60

/**
 * A steward told to sell a workshop's output stops buying its input once this
 * many days' output lies unsold: the town is full, and more would only pile up.
 */
export const STEWARD_HEAP_DAYS = 5

/** Most units of one good a steward sells in a day: buyers trust a captain more than a clerk. */
export const STEWARD_SELL_LIMIT = 15

/**
 * Share of every sale a steward keeps as his commission, on top of the wage,
 * so that a steward-run workshop pays well but never better than sailing.
 */
export const STEWARD_COMMISSION = 0.25

/** Share the bank keeps for each bill a steward sends to the player's account. */
export const STEWARD_BANK_FEE = 0.01

/** Names stewards go by, by the town they serve. */
export const STEWARD_NAMES = {
  lisbon: ['Фернан Лопеш', 'Гаспар Коррея', 'Сімау Діаш'],
  antwerp: ['Жиль Гофман', 'Адріан Мол', 'Франс Гелс'],
  genoa: ['Баттіста Лерчарі', 'Томмазо Негроне', 'Нікколо Паллавічіно'],
  gdansk: ['Даніель Шмідт', 'Павел Ковальський', 'Арнольд Бахман'],
  madeira: ['Жуан Гонсалвеш', 'Антоніу Фрейташ', 'Лопу Мендеш'],
  alexandria: ['Саліх аль-Хаддад', 'Омар Наккаш', 'Халіл Сабунджі'],
  amsterdam: ['Ісаак ле Мер', 'Дірк Фос', 'Пітер Гоофт'],
  london: ['Едвард Остін', 'Генрі Ньюмен', 'Роберт Сміт'],
  seville: ['Франсіско Вега', 'Гаспар Ортега', 'Мігель Салас'],
  venice: ['Бернардо Тьєполо', 'Андреа Градениго', 'Луїджі Фоскарі'],
  marseille: ['Гійом Барбе', 'Клод Фабр', 'Матьє Руссо'],
  lubeck: ['Йоахім Вікеде', 'Томас Бере', 'Гартвіг Стітен'],
  bergen: ['Нільс Ульсен', 'Тюге Йенсен', 'Гаральд Свенсен'],
  istanbul: ['Ахмед Кятіб', 'Мехмед Ефенді', 'Юсуф Бакал'],
  angra: ['Бартоломеу Борба', 'Матеуш Сарменту', 'Франсішку Ормонд'],
  ribeiraGrande: ['Лоуренсу Діаш', 'Жеронімо Лейте', 'Мігел Тейшейра'],
  elmina: ['Нуну Карвалью', 'Бенту Магальяйнш', 'Рафаел Нунеш'],
  arkhangelsk: ['Микита Бусов', 'Яків Соловйов', 'Петро Жуков'],
  havana: ['Хуан Мальдонадо', 'Ернандо Пуерта', 'Лопе Рекена'],
  veracruz: ['Крістобаль Ороско', 'Бальтасар Ердоса', 'Себастьян Ногера'],
  cartagena: ['Ніколас Ередія', 'Гонсало Хіменес', 'Франсіско Мендоса'],
  salvador: ['Жуан Рамалью', 'Мануел Діаш', 'Педру Боржеш'],
  recife: ['Жорже Албукерке', 'Дуарте Коелью', 'Фелісіану Коелью'],
  mozambique: ['Лоуренсу Маркеш', 'Діогу Сімойнш', 'Руй Лоуренсу'],
  mocha: ['Мухаммад аль-Мухаві', 'Абдаллах Ба-Шайбан', 'Хусейн ас-Сабрі'],
  hormuz: ['Ходжа Атар', 'Мірза Мухаммад', 'Бернарду Тавареш'],
  surat: ['Вірджі Вора', 'Харі Вайшья', 'Абдул Кадір'],
  goa: ['Гарсія да Орта', 'Кошма Анеш', 'Ранґа Шеной'],
  cochin: ['Еліягу Халегуа', 'Матеуш Пінту', 'Канджі Менон'],
  colombo: ['Мануел Фалкау', 'Тенекун Аппугамі', 'Жуан де Мелу'],
  malacca: ['Жорже Пінту', 'Ніна Чату', 'Франсішку Гоміш'],
  bantam: ['Ліє Ґуан', 'Кіяї Ранґа', 'Абдул Карім'],
  ambon: ['Жуан Велью', 'Лату Хітімау', 'Мануел Гарсія'],
  macao: ['Жуан Фернандеш', 'Хо Мін', 'Ліонел Перейра'],
  nagasaki: ['Суетсуґу Хейдзо', 'Мурайама Тоан', 'Ґото Содзюцу'],
  manila: ['Сантьяго де Віра', 'Ван Ло', 'Хуан Каррільйо'],
  acapulco: ['Алонсо Ортега', 'Ернан Руїс', 'Педро Віллалобос'],
} as const satisfies Record<PortId, readonly string[]>
