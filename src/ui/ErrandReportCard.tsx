import { useEscape } from './useEscape.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { FRIEND_DISCOUNT, FRIENDLY_FROM, HOSTILE_BELOW } from '../engine/reputation.ts'
import type { ErrandReport, SettledErrand, StandingShift } from './errandReport.ts'
import { formatAmount } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { GAIN_TEXT, LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from './theme.ts'
import { errandName } from './useGame.ts'

type ErrandReportCardProps = { report: ErrandReport; onClose: () => void }

/** The pop-up once errands are done or failed: what was paid, and how each country now sees the player. */
export const ErrandReportCard = ({ report, onClose }: ErrandReportCardProps) => {
  useEscape(onClose)
  const isAllDone = report.settled.every(({ outcome }) => outcome === 'done')
  const isAllFailed = report.settled.every(({ outcome }) => outcome === 'failed')
  const isAllCancelled = report.settled.every(({ outcome }) => outcome === 'cancelled')
  const title = isAllDone
    ? 'Доручення виконано'
    : isAllFailed
      ? 'Доручення провалено'
      : isAllCancelled
        ? 'Доручення знято'
        : 'Доручення'
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-stone-900/30 safe-p-4">
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="errand-report-title"
        className={`${PARCHMENT_CARD} sea-event-in flex max-h-full w-full max-w-sm flex-col items-center gap-3 overflow-y-auto px-5 py-5 text-center font-serif`}
      >
        <Seal isBroken={isAllFailed} />
        <h2 id="errand-report-title" className="text-2xl font-bold text-stone-900">
          {title}
        </h2>
        <p className="text-stone-700 italic">
          {isAllCancelled ? CANCELLED_STORY : storyOf(isAllDone, isAllFailed)}
        </p>
        <ul className="flex w-full flex-col gap-2 text-left">
          {report.settled.map((each) => (
            <SettledRow key={each.errand.id} settled={each} />
          ))}
        </ul>
        <ul className="flex w-full flex-col gap-1 text-left font-sans text-sm">
          {report.standings.map((shift) => (
            <StandingRow key={shift.stateId} shift={shift} />
          ))}
          {report.xp > 0 && (
            <li className="font-semibold text-stone-800">
              Досвід капітана +{formatAmount(report.xp)}
            </li>
          )}
        </ul>
        <button type="button" onClick={onClose} autoFocus className={`${SEAL_BUTTON} mt-1 w-40`}>
          Добре
        </button>
      </article>
    </div>
  )
}

const CANCELLED_STORY = 'Пірата потопили без тебе. Магістрат знімає доручення без жодних докорів.'

const storyOf = (isAllDone: boolean, isAllFailed: boolean): string =>
  isAllDone
    ? 'Магістрат дякує за службу і відлічує обіцяне золото.'
    : isAllFailed
      ? 'Строк минув. Магістрат запам’ятає, що на тебе не можна покластися.'
      : 'Одне доручення виконано, а з іншим ти не встиг.'

const SettledRow = ({ settled: { errand, outcome, gold } }: { settled: SettledErrand }) => {
  const name = errandName(errand)
  const isDone = outcome === 'done'
  const isCancelled = outcome === 'cancelled'
  return (
    <li className="flex items-center gap-3 rounded border border-amber-900/20 bg-[#f4e9cc]/60 p-2">
      <svg viewBox="-14 -14 28 28" className="h-9 w-9 shrink-0" aria-hidden="true">
        <CoatOfArms stateId={PORT_STATE[errand.from]} x={0} y={0} size={24} />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-balance text-stone-900">
          {name.charAt(0).toUpperCase() + name.slice(1)}
        </p>
        <p className={`font-sans text-xs ${isDone || isCancelled ? 'text-stone-500' : LOSS_TEXT}`}>
          {isDone
            ? 'Виконано вчасно'
            : isCancelled
              ? 'Пірата потопили інші, без штрафу'
              : 'Строк вийшов'}
        </p>
      </div>
      {gold !== 0 && (
        <span
          className={`inline-flex shrink-0 items-center gap-1 font-sans text-sm font-semibold tabular-nums ${gold > 0 ? GAIN_TEXT : LOSS_TEXT}`}
        >
          <Coin className="h-4 w-4" />
          {gold > 0 ? '+' : '−'}
          {formatAmount(Math.abs(gold))}
        </span>
      )}
    </li>
  )
}

const StandingRow = ({ shift }: { shift: StandingShift }) => {
  const change = shift.after - shift.before
  return (
    <li className="flex items-start gap-2">
      <svg viewBox="-14 -14 28 28" className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true">
        <CoatOfArms stateId={shift.stateId} x={0} y={0} size={24} />
      </svg>
      <span className="min-w-0 flex-1 text-stone-700">
        <span className="font-semibold text-stone-900">{STATES[shift.stateId].name}</span>:
        репутація{' '}
        <span className={`font-semibold tabular-nums ${change >= 0 ? GAIN_TEXT : LOSS_TEXT}`}>
          {signed(change)}
        </span>
        , тепер <span className="tabular-nums">{signed(shift.after)}</span>.{' '}
        <span className="text-stone-500">{standingNote(shift)}</span>
      </span>
    </li>
  )
}

/** What the new standing means, or how far the next step is. */
const standingNote = ({ before, after }: StandingShift): string => {
  if (after >= FRIENDLY_FROM && before < FRIENDLY_FROM)
    return `Тепер ти друг країни: товари на ${Math.round(FRIEND_DISCOUNT * 100)}% дешевші, доручення багатші.`
  if (after >= FRIENDLY_FROM) return 'Ти друг країни.'
  if (after < HOSTILE_BELOW && before >= HOSTILE_BELOW)
    return 'Влада більше тобі не довіряє і доручень не дає.'
  if (after < HOSTILE_BELOW) return `Доручень не дадуть, доки не підніметься до ${HOSTILE_BELOW}.`
  if (after < before) return `Нижче ${signed(HOSTILE_BELOW)} доручень уже не дадуть.`
  return `До дружби ще ${FRIENDLY_FROM - after}.`
}

/** A wax seal on a ribbon; cracked in two when the errand failed. */
const Seal = ({ isBroken }: { isBroken: boolean }) => (
  <svg viewBox="-30 -30 60 60" className="h-16 w-16" aria-hidden="true">
    <path
      d="M-8 10 L-14 28 L-7 24 L-3 30 L0 12 Z"
      fill="#6b7a4a"
      stroke="#3f4a2a"
      strokeWidth="1"
    />
    <path d="M8 10 L14 28 L7 24 L3 30 L0 12 Z" fill="#6b7a4a" stroke="#3f4a2a" strokeWidth="1" />
    {isBroken ? (
      <>
        <path
          d="M-2 -18 Q-16 -20 -18 -4 Q-19 10 -4 14 L1 4 L-4 -2 L2 -10 Z"
          fill="#8a3a1e"
          stroke="#4a1e0e"
          strokeWidth="1.2"
          transform="translate(-3 0) rotate(-8)"
        />
        <path
          d="M-2 -18 Q14 -20 17 -4 Q18 10 2 14 L-2 4 L3 -2 L-3 -10 Z"
          fill="#8a3a1e"
          stroke="#4a1e0e"
          strokeWidth="1.2"
          transform="translate(4 2) rotate(10)"
        />
      </>
    ) : (
      <>
        <path
          d="M0 -19 Q8 -20 12 -14 Q19 -12 18 -4 Q21 3 16 9 Q14 17 6 17 Q0 21 -6 17 Q-14 17 -16 9 Q-21 3 -18 -4 Q-19 -12 -12 -14 Q-8 -20 0 -19 Z"
          fill="#8a3a1e"
          stroke="#4a1e0e"
          strokeWidth="1.2"
        />
        <circle r="10" fill="none" stroke="#f0c9a0" strokeOpacity="0.5" strokeWidth="1.2" />
        <path d="M-6 3 L-6 -4 L-3 -1 L0 -6 L3 -1 L6 -4 L6 3 Z" fill="#f0c9a0" fillOpacity="0.6" />
      </>
    )}
  </svg>
)

const signed = (value: number): string => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0')
