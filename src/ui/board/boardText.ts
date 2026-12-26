import { NPCS } from '../../data/fleet.ts'
import { GOODS } from '../../data/goods.ts'
import { portOf, portTo, PORTS, type PortId } from '../../data/ports.ts'
import { SETTLER_KINDS } from '../../data/village.ts'
import {
  CONTRACT_MIN_HOLD,
  ERRAND_FAILURE_PENALTY,
  MAX_ERRANDS,
  type Errand,
} from '../../engine/errands.ts'
import { fareOn, LATE_FLOOR, standingFor, type Passage } from '../../engine/passengers.ts'
import type { Settlers } from '../../engine/settlers.ts'
import { freeHoldSpace } from '../../engine/trade.ts'
import type { GameState } from '../../state/game.ts'
import { nearestPort } from '../errandReport.ts'
import { formatAmount, formatDays, formatDucats, formatPeople } from '../format.ts'
import type { Question } from '../hiring/guests.ts'
import { canHandIn, isBagFull, isHandedInAt, type BoardView } from './boardSpots.ts'

const pick = <T>(list: readonly [T, ...T[]], key: number): T => list[key % list.length] ?? list[0]

const keyOf = (text: string): number =>
  [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)

/** «Морський яструб» out of «пінас «Морський яструб»». */
const shipName = (name: string): string => name.replace(/^[^«]*/, '')

/** The heading a paper carries, large enough to read from across the hall. */
export const headingOf = (errand: Errand): string => {
  switch (errand.kind) {
    case 'dispatch':
      return 'Лист'
    case 'cargo':
      return 'Казенний вантаж'
    case 'supply':
      return 'Місту потрібно'
    case 'contract':
      return 'Великий підряд'
    case 'hunt':
      return 'Розшук'
  }
}

/** The line under it: where to, what or whom. */
export const gistOf = (errand: Errand): string => {
  switch (errand.kind) {
    case 'dispatch':
      return portTo(errand.to)
    case 'cargo':
      return portTo(errand.to)
    case 'supply':
    case 'contract':
      return `${GOODS[errand.goodId].name}, ${errand.quantity}`
    case 'hunt':
      return shipName(NPCS[errand.target].name)
  }
}

/** What the paper says once it is taken down and read. */
export const wordingOf = (errand: Errand): string => {
  switch (errand.kind) {
    case 'dispatch':
      return `Відвезти запечатаний лист ${portTo(errand.to)}. Місця в трюмі він не займає.`
    case 'cargo':
      return `Доставити ${portTo(errand.to)} казенний вантаж: ${GOODS[errand.goodId].name.toLowerCase()}, ${errand.quantity} од. Вантажимо одразу. Не довезеш, заплатиш казні ${formatDucats(errand.value)}.`
    case 'supply':
      return `Привезти в ${PORTS[errand.from].name} ${errand.quantity} од. товару «${GOODS[errand.goodId].name}». Купуй де хочеш, але рахується лише привезене з рейсу.`
    case 'contract':
      return `Привезти в ${PORTS[errand.from].name} ${errand.quantity} од. товару «${GOODS[errand.goodId].name}» однією партією з рейсу. Ціна стала й при розвантаженні не падає. Лише для кораблів із трюмом від ${CONTRACT_MIN_HOLD}.`
    case 'hunt': {
      const { name, station } = NPCS[errand.target]
      return `Знайти й розбити: ${name}. Тримається біля ${portOf(nearestPort(station.centre))}. Потопити чи взяти в полон, однаково.`
    }
  }
}

/** Why the paper cannot be taken now. */
export const takeObstacle = (game: GameState, view: BoardView, errand: Errand): string | undefined => {
  if (isBagFull(view)) return `У сумці вже ${MAX_ERRANDS} доручення, більше не дають.`
  if (errand.kind === 'contract' && game.player.holdCapacity < CONTRACT_MIN_HOLD)
    return `Потрібен трюм від ${CONTRACT_MIN_HOLD}, а твій ${formatAmount(game.player.holdCapacity)}.`
  const free = freeHoldSpace(game.player)
  if (errand.kind === 'cargo' && errand.quantity > free)
    return `Потрібно ${errand.quantity} місць у трюмі, а вільних ${formatAmount(free)}.`
  return undefined
}

/** Why the goods cannot be handed in here yet. */
export const handInObstacle = (game: GameState, errand: Errand, portId: PortId): string | undefined => {
  if (!isHandedInAt(errand, portId)) return undefined
  if (!errand.voyaged) return 'Спершу вийди в море: рахується лише товар, привезений із рейсу.'
  const have = game.player.cargo[errand.goodId].quantity
  return have < errand.quantity ? `У трюмі ${formatAmount(have)} з ${errand.quantity}.` : undefined
}

/** What the magistrate's man says beside the board; asked again, he tells the next rule. */
export const messengerLines = (
  game: GameState,
  view: BoardView,
  portId: PortId,
): readonly [string, ...string[]] => {
  if (view.isDistrusted) return ['Для тебе тут нічого немає. Влада цієї країни тобі не довіряє.']
  const first = view.carried.some((errand) => canHandIn(game, errand, portId))
    ? 'Бачу, замовлене в трюмі. Діставай папір із сумки, і здамо.'
    : view.pinned.length === 0
      ? 'На сьогодні все. Завтра повішу нове.'
      : isBagFull(view)
        ? 'Спершу впорайся з тим, що вже маєш у сумці.'
        : 'Зніми папір і читай. Підійде, то забирай.'
  return [
    first,
    'Зробиш вчасно, і в країні про тебе говоритимуть краще.',
    `Не встигнеш, і репутація впаде на ${ERRAND_FAILURE_PENALTY}.`,
    'Казенний вантаж бережи: за недовезене стягнуть повну ціну.',
    'Доручення щодня нове. Великі підряди висять тиждень, і лише на великих ринках.',
  ]
}

type Kind = { name: string; who: string; greeting: string }

const KINDS: readonly [Kind, ...Kind[]] = [
  {
    name: 'Прочани',
    who: 'Йдемо до святих місць. Обіцяли ще торік, та все не було корабля.',
    greeting: 'Мир тобі, капітане. Чи не туди пливеш, куди й ми?',
  },
  {
    name: 'Ремісники',
    who: 'Муляри й теслі. Нас кличуть будувати, а суходолом задовго.',
    greeting: 'Інструмент свій, місця багато не займемо. Візьмеш?',
  },
  {
    name: 'Крамарі',
    who: 'Торгуємо потроху. Товар уже поплив іншим кораблем, а ми за ним.',
    greeting: 'Капітане, час для нас гроші. Скоро відпливаєш?',
  },
  {
    name: 'Музики',
    who: 'Граємо на весіллях. Там одне велике намічається, і без нас не почнуть.',
    greeting: 'Візьми нас, і дорога буде веселіша!',
  },
  {
    name: 'Родичі',
    who: 'Їдемо до брата. Він там осів і пише, що роботи вистачить усім.',
    greeting: 'Ми вже третій день питаємо корабель. Може, ти?',
  },
  {
    name: 'Учні з наставником',
    who: 'Везу їх до доброї школи. Книжки самі понесуть, я простежу.',
    greeting: 'Добродію, чи знайдеться місце для тихих людей із книжками?',
  },
]

export const partyKind = (passage: Pick<Passage, 'id'>): Kind => pick(KINDS, keyOf(passage.id))

const lateTerms = `Кожен день запізнення знімає десяту частину. Та менше за ${Math.round(LATE_FLOOR * 100)}% не дамо, слово є слово.`

export const partyQuestions = (passage: Passage): Question[] => [
  { ask: 'Хто ви такі?', answer: partyKind(passage).who },
  {
    ask: 'Коли треба там бути?',
    answer: `До дня ${passage.dueDay}. Встигнеш, то й тамтешній владі скажемо про тебе добре: репутація +${standingFor(passage)}.`,
  },
  { ask: 'А якщо запізнимося?', answer: lateTerms },
]

export const partyGreeting = (passage: Passage, isAboard: boolean, day: number): string => {
  if (!isAboard) return partyKind(passage).greeting
  const daysLeft = passage.dueDay - day
  return daysLeft < 0
    ? `Ми вже спізнилися на ${formatDays(-daysLeft)}. Зараз заплатимо хіба ${formatDucats(fareOn(passage, day))}.`
    : `Ми влаштувалися. Лишилося ${formatDays(daysLeft)}, встигнемо?`
}

/** «6 людей, до Генуї». */
export const partyAbout = ({ count, to }: Passage): string => `${formatPeople(count)}, ${portTo(to)}`

export const roomObstacle = (game: GameState, count: number): string | undefined => {
  const free = freeHoldSpace(game.player)
  return count > free ? `Їм треба ${count} місць, а в трюмі вільно ${formatAmount(free)}.` : undefined
}

export const settlersName = ({ kind }: Settlers): string => SETTLER_KINDS[kind] ?? SETTLER_KINDS[0]

export const settlerQuestions = (village: string): Question[] => [
  { ask: 'Чим заплатите?', answer: 'Грошей не маємо. Маємо руки, і працювати вміємо.' },
  {
    ask: 'Куди вас везти?',
    answer: `Чули про «${village}». Зійдемо на берег, щойно ти висадишся на острові.`,
  },
]
