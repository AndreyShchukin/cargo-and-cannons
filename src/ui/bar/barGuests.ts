import type { PortId } from '../../data/ports.ts'
import { PORT_FROM, PORTS } from '../../data/ports.ts'
import { PORT_TALES } from '../../data/portTales.ts'
import { sailorsIn } from '../../engine/rumours.ts'
import { freeHoldSpace } from '../../engine/trade.ts'
import { barOffer, newsHere, wagerWonHere, type BarOffer } from '../../state/bar.ts'
import { diverHere } from '../../state/galleon.ts'
import { rumourPriceFor, type GameState } from '../../state/game.ts'
import { secrecyNow } from '../../state/secrecy.ts'
import { tavernVoyage } from '../../state/tavern.ts'
import { pilotHere } from '../../state/treasure.ts'
import { formatDays, formatSignedDucats } from '../format.ts'
import type { Question } from '../hiring/guests.ts'
import { TAVERN_LOOKS } from '../tavernLooks.ts'
import { BAR_PEOPLE } from './barPeople.ts'
import { keeperGreeting, sailorGreeting, sailorOnTown } from './barText.ts'

/** Whom one can talk to at the bar: a foreign sailor goes by the port he comes from. */
export type BarGuestId = 'keeper' | 'pilot' | 'diver' | 'dealer' | PortId

type Common = {
  id: BarGuestId
  name: string
  /** A few words under the name in the talk. */
  about: string
  /** The plate under the figure: who it is and what for. */
  plate: { title: string; note: string }
  /** What the list says one gets here. */
  offer: string
  greeting: string
  questions: readonly Question[]
  /** Ducats the talk's one deed costs; absent when there is nothing left to pay for. */
  price?: number
  /** Why the deed can't be done now, gold aside. */
  obstacle?: string
}

export type BarGuest = Common &
  (
    | { kind: 'keeper' }
    | { kind: 'sailor'; from: PortId; isHeard: boolean }
    | { kind: 'pilot'; sells: 'map' | 'hint' }
    | { kind: 'diver' }
    | { kind: 'dealer'; deal: BarOffer }
  )

/** The keeper's best word in one line: the reason to walk up to him. */
export const bestAdvice = (game: GameState): string | undefined => {
  if (wagerWonHere(game)) return 'Заклад виграно, гроші в господаря'
  const best = newsHere(game)[0]
  return (
    best?.load && `Порада: ${PORTS[best.portId].name}, ≈ ${formatSignedDucats(best.load.net)}`
  )
}

const keeperAt = (game: GameState, portId: PortId, others: readonly BarGuest[]): BarGuest => {
  const advice = bestAdvice(game)
  return {
    kind: 'keeper',
    id: 'keeper',
    name: BAR_PEOPLE[portId].keeper,
    about: `тримає заклад · ${TAVERN_LOOKS[portId].name}`,
    plate: { title: 'Господар', note: 'поради й новини' },
    offer:
      advice ??
      (secrecyNow(game) && !secrecyNow(game)?.isOver
        ? 'Порада, новини, чутка про острів'
        : 'Порада, новини, історія міста'),
    greeting: keeperGreeting(game, portId),
    questions: [
      { ask: 'Розкажи про це місто', answer: PORT_TALES[portId] },
      {
        ask: 'Хто тут сьогодні?',
        answer: `${others.map(({ name, about }) => `${name}, ${about}`).join('. ')}. Завтра прийдуть інші.`,
      },
    ],
  }
}

const sailorAt = (game: GameState, portId: PortId, from: PortId): BarGuest => {
  const { sailor } = BAR_PEOPLE[from]
  const isHeard = game.seenMarkets[from]?.day === game.day
  const voyage = tavernVoyage(game, from)
  return {
    kind: 'sailor',
    id: from,
    from,
    isHeard,
    name: sailor,
    about: `моряк ${PORT_FROM[from]}`,
    plate: { title: PORTS[from].name, note: 'ціни' },
    offer: voyage?.first
      ? `Перший рейс туди: ${formatDays(voyage.days)}`
      : `Знає ціни: ${PORTS[from].name}`,
    greeting: isHeard
      ? 'Добре частуєш, капітане! Усе, що знаю про ціни вдома, тепер знаєш і ти.'
      : sailorGreeting(from),
    questions: [
      { ask: 'Звідки ти?', answer: `Мій корабель ${PORT_FROM[from]} розвантажується біля причалу. А в мене сухе горло.` },
      { ask: 'Як тобі тут?', answer: sailorOnTown(from, portId) },
    ],
    ...(!isHeard && { price: rumourPriceFor(game) }),
  }
}

const pilotAt = (game: GameState): BarGuest[] => {
  const offer = pilotHere(game)
  if (!offer) return []
  const isMap = offer.kind === 'map'
  return [
    {
      kind: 'pilot',
      sells: isMap ? 'map' : 'hint',
      id: 'pilot',
      name: 'Старий лоцман',
      about: isMap ? 'продає мапу з хрестом' : 'упізнає береги',
      plate: { title: 'Лоцман', note: isMap ? 'мапа' : 'порада' },
      offer: isMap ? 'Продає мапу скарбу' : 'Підкаже, де берег із твоєї мапи',
      greeting: isMap
        ? 'Капітане, є в мене одна мапа з хрестом. Сам уже не допливу, а тобі віддам недорого.'
        : 'Покажи-но свій клаптик. О, цей берег я знаю. Скажу, скільки до нього миль.',
      questions: [],
      price: offer.price,
    },
  ]
}

const diverAt = (game: GameState): BarGuest[] => {
  const price = diverHere(game)
  if (price === undefined) return []
  return [
    {
      kind: 'diver',
      id: 'diver',
      name: 'Старий нирець',
      about: 'знає, де лежить галеон',
      plate: { title: 'Нирець', note: 'галеон' },
      offer: 'Продає місце, де затонув галеон',
      greeting:
        'Корабель срібного флоту, на мілині, цілісінький. Я торкався його щогли. Місце покажу, а дзвін мій лежить у сараї, забирай і його.',
      questions: [],
      price,
    },
  ]
}

const DEALERS = {
  tip: {
    name: 'Портовий писар',
    about: 'читає чужі листи',
    plate: { title: 'Писар', note: 'наводка' },
    offer: 'Знає, де скоро злетить ціна',
    greeting:
      'Через мої руки йде вся пошта. Про одну нестачу ще ніхто не чув, а я вже знаю. Мовчу недорого.',
  },
  wager: {
    name: 'Капітан без корабля',
    about: 'б’ється об заклад',
    plate: { title: 'Капітан', note: 'заклад' },
    offer: 'Заклад на швидкий рейс',
    greeting: 'Гарний у тебе корабель. А чи швидкий? Закладаюся, що вчасно не дійдеш.',
  },
  lot: {
    name: 'Перекупник',
    about: 'продає повз ринок',
    plate: { title: 'Перекупник', note: 'товар' },
    offer: 'Товар, дешевший за ринок',
    greeting: 'Лишилася партія, а склад завтра віддавати. Бери все одразу, і поступлюся.',
  },
} as const

const dealQuestions = (deal: BarOffer): Question[] => {
  switch (deal.kind) {
    case 'tip':
      return [
        {
          ask: 'Чому не везеш сам?',
          answer: 'У мене є перо, а корабля немає. Ти маєш корабель, а пера не маєш. От і поділимо.',
        },
      ]
    case 'wager':
      return [
        {
          ask: 'Хто заплатить?',
          answer: 'Господар тамтешньої таверни. Наші застави лежатимуть у нього, усе чесно.',
        },
      ]
    case 'lot':
      return [
        {
          ask: 'Можна глянути?',
          answer: deal.isDamp
            ? 'Та що там дивитися… Ну добре. Знизу трохи підмокло, десь дві п’ятих уже ні на що.'
            : 'Дивись, мацай, нюхай. Сухе й ціле, соромитися нема чого.',
        },
        { ask: 'Чому так дешево?', answer: 'Бо завтра платити за склад, а кораблі всі повні.' },
      ]
  }
}

const dealerAt = (game: GameState): BarGuest[] => {
  const deal = barOffer(game)
  if (!deal) return []
  const isTight = deal.kind === 'lot' && freeHoldSpace(game.player) < deal.units
  return [
    {
      kind: 'dealer',
      id: 'dealer',
      deal,
      ...DEALERS[deal.kind],
      questions: dealQuestions(deal),
      price: deal.price,
      ...(isTight && { obstacle: `У трюмі треба місця на ${deal.units} од.` }),
    },
  ]
}

/** Everyone at this port's bar today: its keeper first, then those on the near side. */
export const barGuestsAt = (game: GameState, portId: PortId): BarGuest[] => {
  const rare = game.regatta ? [] : [...pilotAt(game), ...diverAt(game)]
  const others = [
    ...sailorsIn(portId, game.day).map((from) => sailorAt(game, portId, from)),
    // The counter has room for three: a rare guest takes the dealer's place.
    // A race leaves his kind out: what he offers is luck.
    ...(rare.length > 0 ? rare : game.regatta ? [] : dealerAt(game)),
  ]
  return [keeperAt(game, portId, others), ...others]
}
