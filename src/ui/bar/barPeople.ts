import type { PortId } from '../../data/ports.ts'

type BarPeople = {
  /** Who keeps the tavern in this port. */
  keeper: string
  /** The sailor from this port one meets at bars abroad. */
  sailor: string
}

/** Invented people with names usual in their towns; none of them is a historical figure. */
export const BAR_PEOPLE = {
  lisbon: { keeper: 'Дуарте Фрейташ', sailor: 'Нуну' },
  antwerp: { keeper: 'Йоріс Пеетерс', sailor: 'Пітер' },
  genoa: { keeper: 'Баттіста Кавалло', sailor: 'Лоренцо' },
  gdansk: { keeper: 'Міхаель Крюґер', sailor: 'Мацей' },
  madeira: { keeper: 'Белшіор Нунеш', sailor: 'Тристан' },
  alexandria: { keeper: 'Махмуд аль-Кагваджі', sailor: 'Ібрагім' },
  amsterdam: { keeper: 'Дірк Класзон', sailor: 'Герріт' },
  london: { keeper: 'Нед Баркер', sailor: 'Том' },
  seville: { keeper: 'Ґонсало Ортега', sailor: 'Хуан' },
  venice: { keeper: 'Дзуане Боттер', sailor: 'Марко' },
  marseille: { keeper: 'Гонорат Бланк', sailor: 'Антуан' },
  lubeck: { keeper: 'Йоган Брауер', sailor: 'Клаус' },
  bergen: { keeper: 'Мортен Нільсен', sailor: 'Олав' },
  istanbul: { keeper: 'Бекір Кагведжі', sailor: 'Мурат' },
  angra: { keeper: 'Амару Сілвейра', sailor: 'Гаспар' },
  ribeiraGrande: { keeper: 'Бенту Рамуш', sailor: 'Андре' },
  elmina: { keeper: 'Домінґуш Паїш', sailor: 'Жорже' },
  arkhangelsk: { keeper: 'Савелій Попович', sailor: 'Тимофій' },
  havana: { keeper: 'Ромуло Веґа', sailor: 'Мігель' },
  veracruz: { keeper: 'Хасінто Саласар', sailor: 'Антоніо' },
  cartagena: { keeper: 'Факундо Ріос', sailor: 'Андрес' },
  salvador: { keeper: 'Зеферіну Лопеш', sailor: 'Ліонел' },
  recife: { keeper: 'Браж Монтейру', sailor: 'Ештеван' },
  mozambique: { keeper: 'Фаушту Діаш', sailor: 'Антоніу' },
  mocha: { keeper: 'Саїд аль-Банна', sailor: 'Салех' },
  hormuz: { keeper: 'Бахрам Саркар', sailor: 'Казем' },
  surat: { keeper: 'Ґопал Бхатт', sailor: 'Абдул' },
  goa: { keeper: 'Вітал Камат', sailor: 'Рама' },
  cochin: { keeper: 'Чакко Таракан', sailor: 'Іттіра' },
  colombo: { keeper: 'Аппу Сільва', sailor: 'Бандара' },
  malacca: { keeper: 'Аванґ Салех', sailor: 'Ахмад' },
  bantam: { keeper: 'Пак Сурья', sailor: 'Джая' },
  ambon: { keeper: 'Бапа Латуконсіна', sailor: 'Салаху' },
  macao: { keeper: 'А Фук', sailor: 'Вей' },
  nagasaki: { keeper: 'Йохей', sailor: 'Сабуро' },
  manila: { keeper: 'Маліксі', sailor: 'Матео' },
  acapulco: { keeper: 'Ніканор Пеня', sailor: 'Дієго' },
} as const satisfies Record<PortId, BarPeople>
