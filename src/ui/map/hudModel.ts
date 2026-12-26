import { isWreckPoint } from '../../engine/galleon.ts'
import { isIslandPoint } from '../../engine/island.ts'
import { titleOf } from '../../engine/titles.ts'
/**
 * What the strip over the map shows, worked out apart from how it is drawn: the ship's
 * figures with their hints, the purse, and which arrangement fits the screen.
 */
import { PORTS, portTo } from '../../data/ports.ts'
import { OFFICER_ROLES, OFFICERS, TEAM_BONUS } from '../../data/crew.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { MAX_LEVEL } from '../../data/skills.ts'
import {
  barrelCapacity,
  chargeCapacity,
  FOOD_WARNING_DAYS,
  LOW_CHARGES_VOLLEYS,
  medicineCapacity,
  PATIENTS_PER_CHEST,
} from '../../data/supplies.ts'
import { dailyBudget } from '../../engine/budget.ts'
import { homeSavings, loanDue, lockedIn } from '../../engine/bank.ts'
import { freePoints, levelOf, rationFactorOf, xpForLevel } from '../../engine/career.ts'
import { convoysOf } from '../../engine/convoys.ts'
import { isFullTeam, sickCount } from '../../engine/crew.ts'
import { settlerCount } from '../../engine/settlers.ts'
import { MAX_ERRANDS } from '../../engine/errands.ts'
import { nicknameOf } from '../../engine/games/tavernTable.ts'
import {
  barrelsAboard,
  chargesOf,
  foodDays,
  medicineOf,
  mouthsOf,
  rationsADay,
} from '../../engine/supplies.ts'
import { cargoLoad, passengerCount } from '../../engine/trade.ts'
import { waitingRewards } from '../../state/achievements.ts'
import { fleetLimitOf, isWanted, type GameState, type Location } from '../../state/game.ts'
import { daysLeftText, URGENT_DAYS } from '../errandReport.ts'
import {
  formatAmount,
  formatDays,
  formatDucats,
  formatSignedDucats,
} from '../format.ts'

/** Below this share of her timbers the hull counts as damaged. */
export const WEAK_HULL = 0.5

export type Tone = 'plain' | 'gain' | 'loss' | 'muted'

export type HintRow = { label: string; value: string; tone?: Tone }

/** A hint in parts: a heading, figures in rows, and what a press does. */
export type Hint = { title: string; rows: readonly HintRow[]; note?: string }

/** The same hint as one sentence, for screen readers. */
export const hintText = ({ title, rows, note }: Hint): string =>
  [title, ...rows.map(({ label, value }) => `${label}: ${value}`), ...(note ? [note] : [])].join(
    '. ',
  )

export type VitalId = 'hold' | 'hull' | 'guns' | 'food' | 'medicine' | 'crew'

export type Vital = {
  id: VitalId
  label: string
  /** The number itself, shown everywhere. */
  value: string
  /** What follows it where there is room: «/ 770», «дн.», «720 зар.». */
  detail?: string | undefined
  /** How full the bar under it is, 0–1; absent when a bar would mean nothing. */
  share?: number | undefined
  /** A word for trouble, so the brick colour never stands alone. */
  alert?: string | undefined
  hint: Hint
}

/** The ship's six figures, in the order a captain checks them before sailing. */
export const shipVitals = (game: GameState): Vital[] => {
  const { player, ship, stores, crew } = game
  const shipType = SHIP_TYPES[ship.type]

  const load = cargoLoad(player)
  const smuggled = Object.values(player.cargo).reduce((n, lot) => n + (lot.smuggled ?? 0), 0)
  const people = passengerCount(player) + settlerCount(player.settlers)
  const hold: Vital = {
    id: 'hold',
    label: 'Трюм',
    value: formatAmount(load),
    detail: `/ ${formatAmount(player.holdCapacity)}`,
    share: load / Math.max(1, player.holdCapacity),
    alert: smuggled ? 'контрабанда' : undefined,
    hint: {
      title: 'Трюм',
      rows: [
        { label: 'Зайнято', value: `${formatAmount(load)} з ${formatAmount(player.holdCapacity)}` },
        { label: 'Вільно', value: formatAmount(Math.max(0, player.holdCapacity - load)) },
        ...(smuggled > 0
          ? [{ label: 'Контрабанда', value: formatAmount(smuggled), tone: 'loss' as const }]
          : []),
        ...(people > 0 ? [{ label: 'Пасажирів', value: formatAmount(people) }] : []),
      ],
      note: 'Натисни, щоб побачити вантаж',
    },
  }

  const hullShare = ship.hull / shipType.hull
  const hull: Vital = {
    id: 'hull',
    label: 'Корпус',
    value: `${Math.round(hullShare * 100)}%`,
    share: hullShare,
    alert: hullShare < WEAK_HULL ? 'пошкоджено' : undefined,
    hint: {
      title: 'Корпус',
      rows: [
        {
          label: 'Міцність',
          value: `${formatAmount(ship.hull)} з ${formatAmount(shipType.hull)}`,
          tone: hullShare < WEAK_HULL ? 'loss' : 'plain',
        },
      ],
      note: 'Лагодять на верфі',
    },
  }

  const charges = chargesOf(stores, ship.cannons)
  const volleys = ship.cannons > 0 ? Math.floor(charges / ship.cannons) : 0
  const isLowOnCharges = ship.cannons > 0 && charges < ship.cannons * LOW_CHARGES_VOLLEYS
  const guns: Vital = {
    id: 'guns',
    label: 'Гармати',
    value: formatAmount(ship.cannons),
    detail: ship.cannons > 0 ? `${formatAmount(charges)} зар.` : 'без гармат',
    share: ship.cannons > 0 ? charges / Math.max(1, chargeCapacity(ship.type)) : undefined,
    alert: isLowOnCharges ? 'мало зарядів' : undefined,
    hint: {
      title: 'Гармати',
      rows: [
        { label: 'Гармат', value: `${ship.cannons} з ${shipType.gunPorts} гнізд` },
        {
          label: 'Зарядів',
          value: `${formatAmount(charges)} з ${formatAmount(chargeCapacity(ship.type))}`,
          tone: isLowOnCharges ? 'loss' : 'plain',
        },
        ...(ship.cannons > 0 ? [{ label: 'Залпів', value: formatAmount(volleys) }] : []),
      ],
      note: 'Гармати й заряди — у порту',
    },
  }

  const rationFactor = rationFactorOf(game.career)
  const days = foodDays(stores, crew, rationFactor)
  const isHungry = days <= FOOD_WARNING_DAYS
  const food: Vital = {
    id: 'food',
    label: 'Провізія',
    value: Number.isFinite(days) ? formatAmount(days) : '∞',
    detail: 'дн.',
    share: barrelsAboard(stores) / Math.max(1, barrelCapacity(ship.type)),
    alert: isHungry ? 'закінчується' : undefined,
    hint: {
      title: 'Провізія',
      rows: [
        {
          label: 'Вистачить на',
          value: Number.isFinite(days) ? formatDays(days) : 'скільки завгодно',
          tone: isHungry ? 'loss' : 'plain',
        },
        {
          label: 'Бочок',
          value: `${formatAmount(barrelsAboard(stores))} з ${formatAmount(barrelCapacity(ship.type))}`,
        },
        { label: 'Їдців', value: formatAmount(mouthsOf(crew)) },
        { label: 'Їдять на день', value: `${formatAmount(rationsADay(crew, rationFactor))} пайків` },
      ],
      note: 'Поповнюють у порту',
    },
  }

  const chests = medicineOf(stores)
  const sick = sickCount(crew)
  const medicine: Vital = {
    id: 'medicine',
    label: 'Ліки',
    value: formatAmount(chests),
    detail: `/ ${medicineCapacity(ship.type)}`,
    share: chests / Math.max(1, medicineCapacity(ship.type)),
    alert: chests === 0 ? 'немає' : undefined,
    hint: {
      title: 'Ліки',
      rows: [
        {
          label: 'Скринь',
          value: `${chests} з ${medicineCapacity(ship.type)}`,
          tone: chests === 0 ? 'loss' : 'plain',
        },
        { label: 'Одна скриня лікує', value: `${PATIENTS_PER_CHEST} хворих` },
        ...(sick > 0 ? [{ label: 'Хворих зараз', value: formatAmount(sick), tone: 'loss' as const }] : []),
      ],
      note: 'Поповнюють у порту',
    },
  }

  const { min, max } = shipType.crew
  const isShortHanded = crew.sailors < min
  const officers = OFFICER_ROLES.flatMap((role) => {
    const officer = crew[role]
    return officer ? [{ label: OFFICERS[role].title, value: officer.name }] : []
  })
  const sailors: Vital = {
    id: 'crew',
    label: 'Команда',
    value: formatAmount(crew.sailors),
    detail: sick > 0 ? `+${sick} хв.` : `/ ${max}`,
    share: crew.sailors / Math.max(1, max),
    alert: isShortHanded ? 'замало рук' : undefined,
    hint: {
      title: 'Команда',
      rows: [
        {
          label: 'Матросів',
          value: `${crew.sailors} з ${min}–${max}`,
          tone: isShortHanded ? 'loss' : 'plain',
        },
        ...(crew.sick
          ? [
              {
                label: 'Хворих',
                value: `${crew.sick.count}, ще ${formatDays(crew.sick.days)}`,
                tone: 'loss' as const,
              },
            ]
          : []),
        ...officers,
        ...(isFullTeam(crew) ? [{ label: 'Повна команда', value: `+${TEAM_BONUS}% до користі кожного` }] : []),
      ],
      note: 'Натисни, щоб побачити всіх найнятих',
    },
  }

  return [hold, hull, guns, food, medicine, sailors]
}

export type Captain = {
  shipName: string
  level: number
  hasFreePoints: boolean
  /** Rewards for achievements still to be taken. */
  rewardsWaiting: number
  /** «Каравела · капітан Олекса». */
  subtitle: string
  /** Progress to the next level, 0–1; 1 at the top level. */
  xpShare: number
  hint: Hint
}

export const captainOf = (game: GameState): Captain => {
  const { captain, career, ship } = game
  const level = levelOf(career)
  const points = freePoints(career)
  const isTop = level >= MAX_LEVEL
  const from = xpForLevel(level)
  const to = xpForLevel(level + 1)
  const typeName = SHIP_TYPES[ship.type].name
  const title = titleOf(level).name
  const nickname = nicknameOf(game.games)
  const rewardsWaiting = waitingRewards(game).length
  return {
    shipName: captain.shipName,
    level,
    hasFreePoints: points > 0,
    rewardsWaiting,
    subtitle: `${typeName} · ${title.toLowerCase()} ${captain.name}`,
    xpShare: isTop ? 1 : Math.min(1, Math.max(0, (career.xp - from) / Math.max(1, to - from))),
    hint: {
      title: `Капітан ${captain.name}`,
      rows: [
        { label: 'Корабель', value: `${typeName.toLowerCase()} «${captain.shipName}»` },
        ...(game.regatta
          ? []
          : [
              { label: 'Рівень', value: String(level) },
              { label: 'Звання', value: title },
            ]),
        ...(nickname ? [{ label: 'Прізвисько', value: nickname }] : []),
        ...(game.regatta
          ? []
          : [
              {
                label: 'Досвід',
                value: isTop
                  ? `${formatAmount(career.xp)}, найвищий рівень`
                  : `${formatAmount(career.xp)} з ${formatAmount(to)}`,
              },
            ]),
        ...(points > 0 ? [{ label: 'Вільних очок', value: String(points), tone: 'gain' as const }] : []),
        ...(rewardsWaiting > 0
          ? [{ label: 'Нагород за досягнення', value: String(rewardsWaiting), tone: 'gain' as const }]
          : []),
      ],
      note: game.regatta
        ? 'У регаті всі капітани рівні: без навичок і реліквій'
        : 'Натисни: рівень, навички й досягнення',
    },
  }
}

export type PurseFigure = {
  value: string
  tone: Tone
  hint: Hint
}

export type Purse = {
  gold: PurseFigure
  net: PurseFigure
  errands: PurseFigure & { count: number }
  /** Ships under hired captains; absent with none. */
  fleet: PurseFigure
  /** Days the navy still hunts the player; absent when nobody does. */
  wanted?: PurseFigure | undefined
}

export const purseOf = (game: GameState): Purse => {
  const { player, bank } = game
  const budget = dailyBudget(game)
  const errands = player.errands ?? []
  const people = passengerCount(player)
  const soonest = Math.min(...errands.map(({ dueDay }) => dueDay - game.day))
  const isUrgent = errands.some(({ dueDay }) => dueDay - game.day <= URGENT_DAYS)
  const convoys = convoysOf(game.convoys).length
  const wantedDays = game.wantedUntil - game.day

  return {
    gold: {
      value: formatAmount(player.gold),
      tone: 'plain',
      hint: {
        title: 'Гаманець',
        rows: [
          { label: 'Готівкою', value: formatDucats(player.gold) },
          ...(bank.deposit > 0
            ? [{ label: 'На зберіганні', value: formatDucats(bank.deposit) }]
            : []),
          ...(lockedIn(bank) > 0
            ? [{ label: 'За договорами', value: formatDucats(lockedIn(bank)) }]
            : []),
          ...(homeSavings(bank) > 0
            ? [{ label: 'Скриня на острові', value: formatDucats(homeSavings(bank)) }]
            : []),
          ...(loanDue(bank) > 0
            ? [{ label: 'Борг', value: formatDucats(loanDue(bank)), tone: 'loss' as const }]
            : []),
        ],
        note: 'Натисни, щоб відкрити рахункову книгу',
      },
    },
    net: {
      value: formatSignedAmount(budget.net),
      tone: budget.net < 0 ? 'loss' : budget.net > 0 ? 'gain' : 'muted',
      hint: {
        title: 'Володіння за день',
        rows: [
          ...budget.income.map(({ label, amount }) => ({
            label,
            value: formatSignedDucats(amount),
            tone: 'gain' as const,
          })),
          ...budget.costs.map(({ label, amount }) => ({
            label,
            value: formatSignedDucats(-amount),
            tone: 'loss' as const,
          })),
          {
            label: 'Разом',
            value: formatSignedDucats(budget.net),
            tone: budget.net < 0 ? ('loss' as const) : ('gain' as const),
          },
        ],
        note: 'Без твоєї торгівлі. Натисни, щоб побачити склади, майстерні й найнятих',
      },
    },
    errands: {
      count: errands.length,
      value: `${errands.length}/${MAX_ERRANDS}`,
      tone: errands.length === 0 ? 'muted' : isUrgent ? 'loss' : 'plain',
      hint: {
        title: 'Доручення',
        rows: [
          { label: 'Узято', value: `${errands.length} з ${MAX_ERRANDS}` },
          ...(errands.length > 0
            ? [
                {
                  label: 'Найближчий строк',
                  value: daysLeftText(soonest),
                  tone: isUrgent ? ('loss' as const) : ('plain' as const),
                },
              ]
            : []),
          ...(people > 0 ? [{ label: 'Пасажирів на борту', value: formatAmount(people) }] : []),
        ],
        note: 'Натисни, щоб побачити список',
      },
    },
    // Always on the plate, even before a second ship: it is where the fleet is found.
    fleet: {
      value: formatAmount(convoys),
      tone: convoys === 0 ? 'muted' : 'plain',
      hint: {
        title: 'Флот',
        rows: [{ label: 'Кораблів під капітанами', value: `${convoys} з ${fleetLimitOf(game)}` }],
        note:
          convoys === 0
            ? 'Натисни, щоб побачити, як завести другий корабель'
            : 'Натисни, щоб дати наказ, розформувати чи продати',
      },
    },
    wanted: isWanted(game)
      ? {
          value: formatAmount(wantedDays),
          tone: 'loss',
          hint: {
            title: 'Розшук',
            rows: [{ label: 'Флот шукає тебе ще', value: formatDays(wantedDays), tone: 'loss' }],
            note: 'За напад на купця. Штраф флоту знімає розшук',
          },
        }
      : undefined,
  }
}

/** «+362», «−11», «0». */
const formatSignedAmount = (value: number): string =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatAmount(Math.abs(value))}`

/** «до Генуї» for a port, «до острова Святого Брендана», «у відкрите море» for any other point at sea. */
export const destinationText = (destination: Location): string => {
  if (destination.kind === 'port') return portTo(destination.portId)
  if (isIslandPoint(destination.at)) return 'до острова Святого Брендана'
  return isWreckPoint(destination.at) ? 'до затонулого галеона' : 'у відкрите море'
}

/** «Зайти в порт Лісабон». */
export const portHint = (portId: keyof typeof PORTS): Hint => ({
  title: PORTS[portId].name,
  rows: [],
  note: 'Натисни, щоб зайти в порт: ринок, верф, таверна',
})

/**
 * How the strip is laid out:
 * - `wide`: three plates, ship on the left, time in the middle, purse on the right;
 * - `split`: ship on the left, time and purse together on the right;
 * - `strip`: one low row across a short screen (a phone on its side);
 * - `stacked`: one plate of three rows across a narrow screen (a phone held upright).
 */
export type HudLayout = 'wide' | 'split' | 'strip' | 'stacked'

export const hudLayoutFor = (width: number, height: number): HudLayout => {
  if (height < 480) return 'strip'
  if (width < 640) return 'stacked'
  if (height < 600) return 'strip'
  return width >= 1024 ? 'wide' : 'split'
}
