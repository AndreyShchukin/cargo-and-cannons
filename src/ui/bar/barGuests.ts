import type { PortId } from '../../data/ports.ts'
import { PORT_FROM, PORTS } from '../../data/ports.ts'
import { PORT_TALES } from '../../data/portTales.ts'
import { sailorsIn } from '../../engine/rumours.ts'
import { shortagesNow } from '../../engine/towns.ts'
import { diverHere } from '../../state/galleon.ts'
import { rumourPriceFor, type GameState } from '../../state/game.ts'
import { secrecyNow } from '../../state/secrecy.ts'
import { tavernVoyage } from '../../state/tavern.ts'
import { pilotHere } from '../../state/treasure.ts'
import { formatDays } from '../format.ts'
import type { Question } from '../hiring/guests.ts'
import { TAVERN_LOOKS } from '../tavernLooks.ts'
import { BAR_PEOPLE } from './barPeople.ts'
import { keeperGreeting, sailorGreeting, sailorOnTown } from './barText.ts'

/** Whom one can talk to at the bar: a foreign sailor goes by the port he comes from. */
export type BarGuestId = 'keeper' | 'pilot' | 'diver' | PortId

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
}

export type BarGuest = Common &
  (
    | { kind: 'keeper' }
    | { kind: 'sailor'; from: PortId; isHeard: boolean }
    | { kind: 'pilot'; sells: 'map' | 'hint' }
    | { kind: 'diver' }
  )

const keeperAt = (game: GameState, portId: PortId, others: readonly BarGuest[]): BarGuest => {
  const news = shortagesNow(game.towns, game.day).length
  return {
    kind: 'keeper',
    id: 'keeper',
    name: BAR_PEOPLE[portId].keeper,
    about: `тримає заклад · ${TAVERN_LOOKS[portId].name}`,
    plate: { title: 'Господар', note: 'новини й історії' },
    offer: secrecyNow(game)
      ? 'Новини, історія міста, чутка про острів'
      : 'Новини порту, історія міста',
    greeting: keeperGreeting(game, portId),
    questions: [
      { ask: 'Розкажи про це місто', answer: PORT_TALES[portId] },
      {
        ask: 'Що чути в порту?',
        answer:
          news > 0
            ? 'Дещо чути. Слухай, де зараз торгують не як завжди.'
            : 'Тихо. Ніде нічого не бракує, і зайвого теж немає.',
      },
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

/** Everyone at this port's bar today: its keeper first, then those on the near side. */
export const barGuestsAt = (game: GameState, portId: PortId): BarGuest[] => {
  const others = [
    ...sailorsIn(portId, game.day).map((from) => sailorAt(game, portId, from)),
    ...pilotAt(game),
    ...diverAt(game),
  ]
  return [keeperAt(game, portId, others), ...others]
}
