import type { PortId } from '../../data/ports.ts'

/** Where a man comes from, as far as his dress and looks go. */
export type Origin = 'north' | 'south' | 'levant' | 'india' | 'malay' | 'china' | 'japan'

const NORTH: readonly PortId[] = [
  'antwerp',
  'gdansk',
  'amsterdam',
  'london',
  'lubeck',
  'bergen',
  'arkhangelsk',
]

/**
 * Local people in the taverns outside Europe. Portuguese and Spanish names sit
 * in the same taverns, so it is the name, not the port, that tells who is who.
 */
const LOCALS: Partial<Record<Origin, readonly string[]>> = {
  levant: [
    'Юсуф ібн Алі',
    'Ахмед аль-Масрі',
    'Ібрагім Хасан',
    'Мустафа Реїс',
    'Мурат Реїс',
    'Хасан Челебі',
    'Пірі Мехмед',
    'Сінан Ага',
    'Алі ібн Салім',
    'Омар аль-Яфії',
    'Салех Ба-Рахма',
    'Ахмад аль-Хадрамі',
    'Мірза Казем',
    'Ґулям Алі',
    'Раїс Шараф',
    'Саліх аль-Хаддад',
    'Омар Наккаш',
    'Халіл Сабунджі',
    'Ахмед Кятіб',
    'Мехмед Ефенді',
    'Юсуф Бакал',
    'Мухаммад аль-Мухаві',
    'Абдаллах Ба-Шайбан',
    'Хусейн ас-Сабрі',
    'Ходжа Атар',
    'Мірза Мухаммад',
    'Юсуф аль-Бахрі',
    'Хасан Раїс',
    'Пірі Раїс',
    'Мурат Раїс',
    'Хасан-раїс',
    'Юсуф аль-Мухаві',
  ],
  india: [
    'Бхімджі Парекх',
    'Абдул Гафур',
    'Раджу Каннан',
    'Мулла Хасан',
    'Крішна Наїк',
    'Кунджалі Маракар',
    'Іттіра Мапіла',
    'Раджасінгха Мудаліяр',
    'Вірджі Вора',
    'Харі Вайшья',
    'Абдул Кадір',
    'Кошма Анеш',
    'Ранґа Шеной',
    'Канджі Менон',
    'Тенекун Аппугамі',
    'Ніна Чату',
    'Шантідас Джавері',
    'Маніка Мутапа',
  ],
  malay: [
    'Хан Ахмад',
    'Тун Срі Ланг',
    'Кіяї Мас',
    'Абдул Рахман',
    'Санта Маджа',
    'Ґусті Путу',
    'Капітан Хіту',
    'Салаху Тідоре',
    'Педро Лакандола',
    'Кіяї Ранґа',
    'Абдул Карім',
    'Лату Хітімау',
    'Пангеран Арья',
    'Кіяї Ґеде',
  ],
  china: ['Лі Чжи', 'Чен Вей', 'Сантьяго Ван', 'Ліє Ґуан', 'Хо Мін', 'Ван Ло'],
  japan: [
    'Танака Кісуке',
    'Морі Ґенсаку',
    'Лоренсу Ріо',
    'Ямада Сабуро',
    'Суетсуґу Хейдзо',
    'Мурайама Тоан',
    'Ґото Содзюцу',
    'Суейоші Мадзо',
    'Аракі Сотаро',
  ],
}

const ORIGIN_OF = new Map(
  (Object.entries(LOCALS) as [Origin, readonly string[]][]).flatMap(([origin, names]) =>
    names.map((name) => [name, origin] as const),
  ),
)

export const originOf = (name: string, portId: PortId): Origin =>
  ORIGIN_OF.get(name) ?? (NORTH.includes(portId) ? 'north' : 'south')

/** Whom a crowd of common sailors in this port is mostly made of. */
const CROWDS: Partial<Record<PortId, Origin>> = {
  alexandria: 'levant',
  istanbul: 'levant',
  mocha: 'levant',
  hormuz: 'levant',
  surat: 'india',
  goa: 'india',
  cochin: 'india',
  colombo: 'india',
  malacca: 'malay',
  bantam: 'malay',
  ambon: 'malay',
  manila: 'malay',
  macao: 'china',
  nagasaki: 'japan',
}

export const crowdOf = (portId: PortId): Origin =>
  CROWDS[portId] ?? (NORTH.includes(portId) ? 'north' : 'south')
