import { useEffect, useState } from 'react'
import { OLD_HOY_FOOD_DAYS, OLD_HOY_HULL, PRISON_DAYS } from '../data/prison.ts'
import { PORTS } from '../data/ports.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { STATES } from '../data/states.ts'
import { standingWith } from '../engine/reputation.ts'
import { oldHoyPrice, type GameState, type Prison } from '../state/game.ts'
import { formatAmount, formatDucats } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from './theme.ts'

type PrisonCardProps = { game: GameState; prison: Prison; onLeave: () => void }

/** Milliseconds each day of the sentence takes to scratch on the wall. */
const DAY_MS = 90

/** The days already scratched on the wall: they run up to the full sentence, at once if motion is unwelcome. */
const useDaysServed = (): number => {
  const [days, setDays] = useState(() =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? PRISON_DAYS : 0,
  )
  useEffect(() => {
    if (days >= PRISON_DAYS) return
    const timer = window.setTimeout(() => setDays((served) => served + 1), DAY_MS)
    return () => window.clearTimeout(timer)
  }, [days])
  return days
}

/**
 * The month in the crown's gaol: the days scratched on the wall, what was
 * taken, and at the gate the old hoy for whatever he can pay.
 */
export const PrisonCard = ({ game, prison, onLeave }: PrisonCardProps) => {
  const days = useDaysServed()
  const served = days >= PRISON_DAYS
  const price = oldHoyPrice(game)
  const crown = STATES[prison.crown].name
  const hoy = SHIP_TYPES[game.ship.type]
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-stone-950/70 safe-p-3">
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="prison-title"
        className={`${PARCHMENT_CARD} sea-event-in flex max-h-full w-full max-w-md flex-col items-center gap-3 overflow-y-auto px-5 py-5 text-center font-serif`}
      >
        <h2 id="prison-title" className="text-2xl font-bold text-stone-900">
          В’язниця, {PORTS[prison.portId].name}
        </h2>
        <CellWall days={days} />
        <p className="font-sans text-sm font-semibold text-stone-800 tabular-nums" aria-live="polite">
          День {days} з {PRISON_DAYS}
        </p>
        <ul className="flex w-full flex-col gap-1 text-left font-sans text-sm text-stone-800">
          <li className={LOSS_TEXT}>
            Конфісковано: {SHIP_TYPES[prison.ship.type].name.toLowerCase()} «{game.captain.shipName}»
            {prison.ship.cannons > 0 && ` з ${formatAmount(prison.ship.cannons)} гарматами`}
          </li>
          {prison.goods > 0 && (
            <li className={LOSS_TEXT}>Вантаж у трюмі: {formatAmount(prison.goods)} од.</li>
          )}
          {prison.gold > 0 && <li className={LOSS_TEXT}>Золото: {formatDucats(prison.gold)}</li>}
          {prison.crewLost > 0 && (
            <li className="text-stone-600">Команда розійшлася: {formatAmount(prison.crewLost)} осіб</li>
          )}
          <li className="text-stone-600">
            Склади, майстерні, флот і гроші в банку ніхто не чіпав.
          </li>
        </ul>
        {served && (
          <div className="sea-event-in flex w-full flex-col items-center gap-3">
            <p className="text-stone-700 italic">
              Ворота відчиняються. Рахунок з короною закрито: репутація в країні {crown}{' '}
              {String(standingWith(game.reputation, prison.crown)).replace('-', '−')}. Біля воріт
              старий шкіпер продає свій {hoy.name.toLowerCase()}: корпус{' '}
              {Math.round(OLD_HOY_HULL * 100)}%, без гармат, кілька матросів і сухарів на{' '}
              {OLD_HOY_FOOD_DAYS} днів.
            </p>
            <button
              type="button"
              onClick={onLeave}
              autoFocus
              className={`${SEAL_BUTTON} inline-flex items-center justify-center gap-1 whitespace-nowrap`}
            >
              Купити {hoy.name.toLowerCase()} за <Coin className="h-4 w-4" />
              {formatAmount(price)}
            </button>
            {price === 0 && (
              <p className="text-xs text-stone-500">
                Грошей у тебе немає, тож шкіпер віддає його задарма.
              </p>
            )}
          </div>
        )}
      </article>
    </div>
  )
}

/** A barred window over the wall where the days are scratched in fives. */
const CellWall = ({ days }: { days: number }) => (
  <svg viewBox="0 0 220 90" className="h-24 w-full max-w-xs" aria-hidden="true">
    <rect x="0" y="0" width="220" height="90" rx="6" fill="#d9c9a3" stroke="#7a5a32" />
    <rect x="12" y="10" width="52" height="40" rx="3" fill="#3e4c4f" stroke="#5a3a1c" strokeWidth="2" />
    {[24, 38, 52].map((x) => (
      <line key={x} x1={x} y1="10" x2={x} y2="50" stroke="#2a2018" strokeWidth="3" />
    ))}
    {Array.from({ length: days }, (_, i) => {
      const group = Math.floor(i / 5)
      const inGroup = i % 5
      const gx = 78 + (group % 3) * 46
      const gy = 14 + Math.floor(group / 3) * 34
      // Every fifth stroke crosses the four before it.
      return inGroup === 4 ? (
        <line key={i} x1={gx - 3} y1={gy + 20} x2={gx + 28} y2={gy + 4} stroke="#4a3320" strokeWidth="2" />
      ) : (
        <line
          key={i}
          x1={gx + inGroup * 7}
          y1={gy}
          x2={gx + inGroup * 7}
          y2={gy + 24}
          stroke="#4a3320"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )
    })}
  </svg>
)
