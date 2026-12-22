import type { PortId } from './ports.ts'

/** Ducats a sailor asks to sign on. */
export const SAILOR_HIRE_PRICE = 5

/**
 * A captain gone broke is never stranded: arriving in port with less than
 * this, short-handed sailors sign on for a share of future profit, and with
 * an empty hold the harbour's merchants stake him a small sum to start again.
 */
export const RESCUE_GOLD_BELOW = 100
export const RESCUE_STAKE = 150

/** Ducats a day per sailor. */
export const SAILOR_WAGE = 2

/**
 * Nautical miles a day a ship short of hands drifts: too few to work the
 * sails, she goes with wind and current towards the nearest harbour.
 */
export const DRIFT_SPEED = 15

/** Hands signed on beyond the least a new captain needs, so one storm does not leave her drifting. */
export const SPARE_SAILORS = 2

/** Each day the wages go unpaid in port, this share of the sailors walks off (at least one). */
export const DESERTION_SHARE = 0.2

/** Sailors looking for a berth in each port's tavern on a busy day; a quiet day has half. */
export const SAILOR_POOL = {
  lisbon: 40,
  antwerp: 40,
  genoa: 35,
  gdansk: 25,
  madeira: 12,
  alexandria: 25,
  amsterdam: 45,
  london: 40,
  seville: 35,
  venice: 35,
  marseille: 25,
  lubeck: 25,
  bergen: 15,
  istanbul: 30,
  angra: 15,
  ribeiraGrande: 10,
  elmina: 8,
  arkhangelsk: 15,
  havana: 25,
  veracruz: 20,
  cartagena: 20,
  salvador: 20,
  recife: 15,
  mozambique: 10,
  mocha: 15,
  hormuz: 15,
  surat: 25,
  goa: 30,
  cochin: 20,
  colombo: 15,
  malacca: 20,
  bantam: 15,
  ambon: 10,
  macao: 25,
  nagasaki: 20,
  manila: 25,
  acapulco: 15,
} as const satisfies Record<PortId, number>

/** The captain's helpers, one of each at most. */
export const OFFICER_ROLES = ['navigator', 'merchant', 'cook', 'surgeon', 'lieutenant'] as const

export type OfficerRole = (typeof OFFICER_ROLES)[number]

export type OfficerSpec = {
  title: string
  /** Ducats a day. */
  wage: number
  /** What the officer does for the ship, for the tavern card. */
  effect: string
}

export const OFFICERS = {
  navigator: { title: 'Штурман', wage: 8, effect: 'Корабель іде на 15% швидше' },
  merchant: {
    title: 'Купець',
    wage: 10,
    effect: 'Купує на 4% дешевше і продає з втратою 1% замість 5%',
  },
  cook: { title: 'Кок', wage: 4, effect: 'Провізії в морі йде на 20% менше' },
  surgeon: {
    title: 'Лікар',
    wage: 7,
    effect: 'Від хвороб гине вдвічі менше людей, хворі встають раніше, а на абордажі він лікує поранених',
  },
  lieutenant: {
    title: 'Офіцер',
    wage: 9,
    effect: 'Гармати заряджають на 15% швидше і б’ють влучніше, корабель на 15% жвавіше повертає',
  },
} as const satisfies Record<OfficerRole, OfficerSpec>

/** An officer asks this many days' wages in advance to sign on. */
export const OFFICER_ADVANCE_DAYS = 10

/** Chance that a navigator or a merchant looking for a ship sits in a given tavern on a given day. */
export const OFFICER_CHANCE = 0.5

/** Chance that a cook, a surgeon or a lieutenant sits there too, beside the other or alone. */
export const SHIPS_MATE_CHANCE = 0.6

/** With every helper aboard they work as one: each does this many times what he does alone. */
export const FULL_TEAM_FACTOR = 1.25

/** The same, as the player reads it: per cent more from each. */
export const TEAM_BONUS = Math.round((FULL_TEAM_FACTOR - 1) * 100)

/** Share of the provisions a cook saves. */
export const COOK_SAVING = 0.2

/** Share of those who would die of a sickness that a surgeon saves. */
export const SURGEON_DEATH_CUT = 0.5

/** Days sooner the sick get up under a surgeon: of the treated, and of those without medicine. */
export const SURGEON_DAYS_CUT = { treated: 1, untreated: 2 } as const

/** Share of the whole crew's health a surgeon mends each round of a fight on the decks, all in the worst hurt band. */
export const SURGEON_HEAL = 0.03

/** A lieutenant's gun drill and helm: reloading faster, balls straying less, the ship quicker to turn. */
export const LIEUTENANT_RELOAD_CUT = 0.15
export const LIEUTENANT_SPREAD_CUT = 0.25
export const LIEUTENANT_HELM_BONUS = 0.15

/** A navigator's share added to the ship's speed. */
export const NAVIGATOR_SPEED_BONUS = 0.15

/** A merchant buys this share cheaper. */
export const MERCHANT_BUY_DISCOUNT = 0.04

/** What a port keeps when it buys from a merchant, instead of the usual spread. */
export const MERCHANT_SPREAD = 0.01

/** Names officers go by, by the port they sign on in. */
export const OFFICER_NAMES = {
  lisbon: ['Жуан Перейра', 'Афонсу Кошта', 'Дієгу Сілва', 'Мануел Рібейру'],
  antwerp: ['Пітер ван Дейк', 'Ян де Вос', 'Віллем Янсен', 'Корнеліс Бос'],
  genoa: ['Джованні Доріа', 'Лука Спінола', 'Марко Гримальді', 'П’єтро Чентуріоне'],
  gdansk: ['Ганс Фербер', 'Якуб Ціммерман', 'Мартин Кениг', 'Георг Шульц'],
  madeira: ['Тристан Вас', 'Гонсалу Тейшейра', 'Руй Гомеш', 'Бартоломеу Перештрелу'],
  alexandria: ['Юсуф ібн Алі', 'Ахмед аль-Масрі', 'Ібрагім Хасан', 'Мустафа Реїс'],
  amsterdam: ['Гендрік Блок', 'Якоб ван Гемскерк', 'Корнеліс Гаутман', 'Олівер ван Ноорт'],
  london: ['Джон Девіс', 'Вільям Адамс', 'Томас Кавендіш', 'Річард Гокінс'],
  seville: ['Алонсо де Ульоа', 'Педро Менендес', 'Хуан де Ороско', 'Дієго Флорес'],
  venice: ['Альвізе Мочениго', 'Франческо Морозіні', 'Себастьяно Веньєр', 'Марко Контаріні'],
  marseille: ['Жан Ріке', 'П’єр Лабад', 'Антуан Віньяль', 'Оноре Гарньє'],
  lubeck: ['Клаус Вестфаль', 'Генріх Брокес', 'Ганс Кастроп', 'Бертольд Кербер'],
  bergen: ['Ейрік Ганссен', 'Олав Педерсен', 'Кнуд Гансен', 'Торстейн Ларсен'],
  istanbul: ['Мурат Реїс', 'Хасан Челебі', 'Пірі Мехмед', 'Сінан Ага'],
  angra: ['Гаспар Фруктуозу', 'Мануел Корте-Реал', 'Антау Мартінш', 'Бернарду Тавареш'],
  ribeiraGrande: ['Андре Алваріш', 'Жуан Барруш', 'Дієгу Афонсу', 'Педру Кардозу'],
  elmina: ['Жорже Мелу', 'Фернан Кабрал', 'Луїш Соареш', 'Сімау Роша'],
  arkhangelsk: ['Федір Баженін', 'Семен Дежньов', 'Григорій Окулов', 'Тимофій Попов'],
  havana: ['Хуан Гарсія', 'Педро Ортіс', 'Дієго Ромеро', 'Мігель Торрес'],
  veracruz: ['Франсіско Руїс', 'Хосе Морено', 'Антоніо Флорес', 'Луїс Варгас'],
  cartagena: ['Габріель Кастро', 'Мартін Санчес', 'Андрес Медіна', 'Томас Рейєс'],
  salvador: ['Жуан Нунеш', 'Бартоломеу Пінту', 'Ваш Перейра', 'Ліонел Вієйра'],
  recife: ['Дуарте Коелью', 'Афонсу Брандау', 'Гонсалу Фрейташ', 'Ештеван Мота'],
  mozambique: ['Антоніу Монтейру', 'Жуан Сардинья', 'Маніка Мутапа', 'Ліонел Гомеш'],
  mocha: ['Алі ібн Салім', 'Омар аль-Яфії', 'Салех Ба-Рахма', 'Ахмад аль-Хадрамі'],
  hormuz: ['Мірза Казем', 'Ґулям Алі', 'Раїс Шараф', 'Мануел Тейшейра'],
  surat: ['Бхімджі Парекх', 'Абдул Гафур', 'Раджу Каннан', 'Мулла Хасан'],
  goa: ['Франсішку Перейра', 'Афонсу Мендеш', 'Крішна Наїк', 'Гаспар Діаш'],
  cochin: ['Кунджалі Маракар', 'Іттіра Мапіла', 'Жуан да Кошта', 'Вашку Ріберу'],
  colombo: ['Дон Жуан Перера', 'Раджасінгха Мудаліяр', 'Мануел Діаш', 'Педру Фонсека'],
  malacca: ['Антоніу Пінту', 'Хан Ахмад', 'Жуан Лоуренсу', 'Тун Срі Ланг'],
  bantam: ['Кіяї Мас', 'Абдул Рахман', 'Санта Маджа', 'Ґусті Путу'],
  ambon: ['Педру Лопеш', 'Капітан Хіту', 'Мануел Рібейру', 'Салаху Тідоре'],
  macao: ['Ліонел де Соуза', 'Лі Чжи', 'Антоніу Фонсека', 'Чен Вей'],
  nagasaki: ['Танака Кісуке', 'Морі Ґенсаку', 'Лоренсу Ріо', 'Ямада Сабуро'],
  manila: ['Хуан де Сальседо', 'Сантьяго Ван', 'Педро Лакандола', 'Мартін Ріос'],
  acapulco: ['Хуан Родрігес', 'Діего Ортіс', 'Мігель Лопес', 'Франсіско Гальван'],
} as const satisfies Record<PortId, readonly string[]>
