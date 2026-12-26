import { CONVOY_PROFIT_SHARE } from '../../data/convoys.ts'
import { COOK_SAVING, NAVIGATOR_SPEED_BONUS, OFFICERS, SAILOR_WAGE } from '../../data/crew.ts'
import { GOODS } from '../../data/goods.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import { STEWARD_COMMISSION, STEWARD_SELL_LIMIT, STEWARDS } from '../../data/stewards.ts'
import { levelOf, wageFactorOf } from '../../engine/career.ts'
import {
  captainAdvance,
  convoyCaptainInTavern,
  convoyCrew,
  idleConvoyIn,
  SAILOR_HIRE_COST,
} from '../../engine/convoys.ts'
import { dailyWages, officerAdvance, officersInTavern } from '../../engine/crew.ts'
import {
  captainPace,
  captainSkim,
  captainWage,
  fleetMates,
  tavernCeiling,
} from '../../engine/fleetCaptains.ts'
import {
  hasSomethingToManage,
  stewardAdvance,
  stewardIn,
  stewardInTavern,
} from '../../engine/stewards.ts'
import { eventEffect, SHORTAGE_NAMES, shortagesNow } from '../../engine/towns.ts'
import type { GameState } from '../../state/game.ts'
import { fleetCaptainSkills, fleetCaptainTitle } from '../fleetCaptainText.ts'
import { formatAmount, formatDays, formatDucats } from '../format.ts'
import { matesLine } from '../matesText.ts'
import type { Post } from '../people/cast.ts'
import { greetingOf, pastOf } from './talkText.ts'

/** Someone at the hiring table, with everything the talk shows. */
export type Guest = {
  /** The post is enough to tell the guests apart: nobody shares one on the same day. */
  post: Post
  title: string
  /** A few words under the name. */
  about: string
  name: string
  greeting: string
  gives: string
  /** Ducats a day. */
  wage: number
  /** Ducats to pay on the spot. */
  price: number
  /** Terms beyond what the three facts say. */
  terms: readonly string[]
  questions: readonly Question[]
  isHired: boolean
  /** Why he cannot be hired now; absent when he can. */
  blocker?: string | undefined
}

export type Question = { ask: string; answer: string }

const percent = (share: number): string => `${Math.round(share * 100)}%`

/** The talk of the town: the same shortages the bar speaks of. */
const newsIn = (game: GameState): string => {
  const [first] = shortagesNow(game.towns, game.day)
  if (!first) return 'Тихо, капітане. Ніде нічого не бракує, і зайвого теж немає.'
  const { portId, shortage } = first
  return `${PORTS[portId].name}: ${SHORTAGE_NAMES[shortage.cause]}, ${eventEffect(shortage, GOODS[shortage.good].name)} ще ${formatDays(shortage.until - game.day)}.`
}

const questionsFor = (game: GameState, name: string, post: Post, skill: string): Question[] => [
  { ask: 'Що ти вмієш?', answer: skill },
  { ask: 'Де ти був до мене?', answer: pastOf(post, name) },
  { ask: 'Що чути в порту?', answer: newsIn(game) },
]

const shortOf = (game: GameState, price: number): string | undefined => {
  const missing = Math.ceil(price - game.player.gold)
  return missing > 0 ? `Бракує ${formatDucats(missing)} на завдаток.` : undefined
}

/** Short words for the talk's facts; the full effect is the answer to the first question. */
const GIVES = {
  navigator: `Корабель на ${percent(NAVIGATOR_SPEED_BONUS)} швидший`,
  merchant: 'Кращі ціни на ринку',
  cook: `Провізії йде на ${percent(COOK_SAVING)} менше`,
  surgeon: 'Менше смертей від хвороб',
  lieutenant: 'Влучніші гармати, жвавіше кермо',
} as const

const helpersAt = (game: GameState, portId: PortId): Guest[] =>
  officersInTavern(portId, game.day).flatMap(({ role, name }) => {
    const aboard = game.crew[role]
    // Another man holds the post: this one has nothing to ask for.
    if (aboard && aboard.name !== name) return []
    const { title, wage, effect } = OFFICERS[role]
    const price = officerAdvance(role)
    const now = dailyWages(game.crew, wageFactorOf(game.career))
    return {
      post: role,
      title,
      about: aboard ? 'у твоїй команді' : 'шукає корабель',
      name,
      greeting: aboard ? 'Уже складаю речі, капітане. Коли відпливаємо?' : greetingOf(role, name),
      gives: GIVES[role],
      wage,
      price,
      terms: aboard
        ? []
        : [`Платня всій команді: ${formatAmount(now)} → ${formatAmount(now + wage)} на день.`],
      questions: questionsFor(game, name, role, `${effect}.`),
      isHired: aboard !== undefined,
      blocker: shortOf(game, price),
    }
  })

const stewardAt = (game: GameState, portId: PortId): Guest[] => {
  const candidate = stewardInTavern(portId, game.day)
  const serving = stewardIn(game.estate, portId)
  if (!candidate || (serving && serving.name !== candidate.name)) return []
  const { title, wage, skim } = STEWARDS[candidate.skill]
  const price = stewardAdvance(candidate.skill)
  const commission = percent(game.estate.perks?.commission ?? STEWARD_COMMISSION)
  return [
    {
      post: 'steward',
      title: 'Управитель',
      about: `${title.toLowerCase()} · вміння ${candidate.skill} з 3`,
      name: candidate.name,
      greeting: serving
        ? 'Ключі в мене, капітане. Пливи спокійно.'
        : greetingOf('steward', candidate.name),
      gives: 'Веде господарство без тебе',
      wage,
      price,
      terms: [
        `Продає до ${STEWARD_SELL_LIMIT} од. на день або скільки зробить майстерня. Бере ${commission} з продажів${skim > 0 ? `, і ще ${percent(skim)} прилипає до рук` : ', чесний'}.`,
      ],
      questions: questionsFor(
        game,
        candidate.name,
        'steward',
        'Сам куплю сировину, продам вироби, зберу оренду й відішлю гроші в банк, поки ти в морі.',
      ),
      isHired: serving !== undefined,
      blocker: hasSomethingToManage(game.estate, portId)
        ? shortOf(game, price)
        : 'Йому нічим керувати: купи тут склад або дім.',
    },
  ]
}

const captainAt = (game: GameState, portId: PortId): Guest[] => {
  const idle = idleConvoyIn(game.convoys, portId)
  if (!idle) return []
  const playerLevel = levelOf(game.career)
  const captain = convoyCaptainInTavern(portId, game.day, game.convoys, playerLevel)
  const crew = convoyCrew(idle.ship.type)
  const price = captainAdvance(captain) + crew * SAILOR_HIRE_COST
  const skim = captainSkim(captain)
  return [
    {
      post: 'captain',
      title: 'Капітан',
      about: fleetCaptainTitle(captain),
      name: captain.name,
      greeting: greetingOf('captain', captain.name),
      gives: `Поведе «${idle.name}»`,
      wage: captainWage(captain),
      price,
      terms: [
        `Сам набере ${crew} матросів по ${SAILOR_WAGE} на день. Завдаток покриває 5 днів платні й найм матросів.`,
        `Бере ${percent(CONVOY_PROFIT_SHARE)} прибутку з рейсу${skim > 0 ? `, ще ${percent(skim)} прилипає до рук` : ''}. Швидкість ${percent(captainPace(captain))} від найкращої. З кожним рейсом росте в рівні й просить більшу платню.`,
        `Сюди сідають капітани до рівня ${tavernCeiling(playerLevel)}: досвідченіші йдуть до славетніших господарів.`,
      ],
      questions: questionsFor(
        game,
        captain.name,
        'captain',
        [fleetCaptainSkills(captain), matesLine(fleetMates(captain))].filter(Boolean).join(' '),
      ),
      isHired: false,
      blocker: shortOf(game, price),
    },
  ]
}

/** Everyone at this port's hiring table today, those just hired included. */
export const guestsAt = (game: GameState, portId: PortId): Guest[] => [
  ...helpersAt(game, portId),
  // A race has neither a fleet nor holdings to be looked after.
  ...(game.regatta ? [] : [...captainAt(game, portId), ...stewardAt(game, portId)]),
]
