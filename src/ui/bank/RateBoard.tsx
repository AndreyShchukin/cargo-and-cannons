import { BANK_PORTS, type BankPortId } from '../../data/bank.ts'
import { PORTS } from '../../data/ports.ts'
import {
  DEPOSIT_DAYS,
  LOAN_DAYS,
  nextSeasonDay,
  offeredRate,
  seasonOf,
  seasonRates,
} from '../../engine/bank.ts'
import { customerOf, type GameState } from '../../state/game.ts'
import { formatRate, rateReasons } from '../bankText.ts'

type BoardProps = { game: GameState; portId: BankPortId }

const STAMP =
  'ml-1.5 inline-block -rotate-6 border-2 border-[#d27a5a] px-1.5 font-sans text-[11px] tracking-widest text-[#f0a080]'

/** The chalk board: this captain's rates here and why, and what is heard of other banks. */
export const RateBoard = ({ game, portId }: BoardProps) => {
  const customer = customerOf(game, portId)
  const rate = (kind: 'deposit' | 'loan', days: number) =>
    formatRate(offeredRate(game.bank, customer, kind, portId, days, game.day))
  const others = BANK_PORTS.filter((port) => port !== portId && game.bank.seen[port] !== undefined)
  const isShut = seasonRates(portId, game.day).isMoratorium
  return (
    <section className="grid gap-6 rounded border-[10px] border-[#5a3a20] bg-[#2e3631] px-5 py-4 font-serif text-[#ece6d6] md:grid-cols-[1.1fr_1fr] short:grid-cols-2 short:gap-3 short:px-3 short:py-2">
      <div>
        <h3 className="mb-2 border-b border-[#ece6d6]/45 pb-1.5 tracking-[.12em]">
          СТАВКИ ДЛЯ ТЕБЕ · ДО ДНЯ {nextSeasonDay(game.day)}
          {isShut && <span className={STAMP}>МОРАТОРІЙ</span>}
        </h3>
        <table className="w-full text-[19px] tabular-nums short:text-[15px]">
          <tbody>
            <Row label="вклад" terms={DEPOSIT_DAYS} rateOf={(days) => rate('deposit', days)} />
            <Row label="позика" terms={LOAN_DAYS} rateOf={(days) => rate('loan', days)} />
          </tbody>
        </table>
        <ul className="mt-3 flex flex-wrap gap-1.5 font-sans text-[13px]">
          {rateReasons(game.bank, customer, portId, game.day).map((reason) => (
            <li
              key={reason}
              className="rounded-full border border-dashed border-[#ece6d6]/50 px-2.5 py-0.5"
            >
              {reason}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="mb-2 border-b border-[#ece6d6]/45 pb-1.5 tracking-[.12em]">
          ЩО ЧУТИ ПРО ІНШІ БАНКИ
        </h3>
        {others.length === 0 ? (
          <p className="font-sans text-sm opacity-75">
            Поки нічого. Зайди в їхні порти або послухай у таверні моряків з тих міст.
          </p>
        ) : (
          <ul>
            {others.map((port) => {
              const seen = game.bank.seen[port] ?? game.day
              const heard = seasonRates(port, seen)
              const isOld = seasonOf(seen) !== seasonOf(game.day)
              return (
                <li
                  key={port}
                  className={`flex justify-between gap-2 border-b border-dashed border-[#ece6d6]/25 py-1 text-[17px] short:text-sm ${isOld ? 'opacity-45' : ''}`}
                >
                  <span>
                    {PORTS[port].name}
                    {heard.isMoratorium && <span className={STAMP}>МОРАТОРІЙ</span>}
                  </span>
                  <span className="tabular-nums">
                    {formatRate(heard.deposit)} / {formatRate(heard.loan)}{' '}
                    <small className="font-sans text-xs opacity-70">
                      день {seen}
                      {isOld ? ' · старе' : ''}
                    </small>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
        <p className="mt-2 font-sans text-xs opacity-70">
          Звичайні ставки сезону, без твоїх знижок: вклад / позика.
        </p>
      </div>
    </section>
  )
}

type RowProps = { label: string; terms: readonly number[]; rateOf: (days: number) => string }

const Row = ({ label, terms, rateOf }: RowProps) => (
  <>
    <tr className="font-sans text-xs opacity-70">
      <td />
      {terms.map((days) => (
        <td key={days} className="pt-2 text-right">
          {days} дн.
        </td>
      ))}
    </tr>
    <tr>
      <td className="text-base italic">{label}</td>
      {terms.map((days) => (
        <td key={days} className="text-right">
          {rateOf(days)}
        </td>
      ))}
    </tr>
  </>
)
