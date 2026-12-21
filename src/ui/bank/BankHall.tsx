import { useState, type CSSProperties } from 'react'
import { BANKS, type BankPortId } from '../../data/bank.ts'
import {
  contractsAllowed,
  DEPOSIT_DAYS,
  LOAN_DAYS,
  nextSeasonDay,
  offeredRate,
} from '../../engine/bank.ts'
import { levelOf } from '../../engine/career.ts'
import { customerOf, loanLimitOf, type GameState } from '../../state/game.ts'
import { formatRate } from '../bankText.ts'
import { spotNotes } from './spotNotes.ts'
import { formatDucats } from '../format.ts'
import { Ribbon } from '../PortScene.tsx'
import { MIN_RIBBON_SCALE, ribbonZoomFor, useStageScale } from '../useStageScale.ts'
import hallArt from '../bankScene/hall.svg?raw'
import {
  BANK_HEIGHT,
  BANK_SPOT_IDS,
  BANK_SPOT_LABELS,
  BANK_SPOTS,
  BANK_WIDTH,
  CHALK_COLUMNS,
  CHALK_ROWS,
  SIGN_AT,
  type BankSpotId,
} from './bankSpots.ts'

type HallProps = { game: GameState; portId: BankPortId; onPick: (spot: BankSpotId) => void }

/** The counting-house as one painted view, with its four places; on phones also as a list. */
export const BankHall = ({ game, portId, onPick }: HallProps) => {
  const notes = spotNotes(game, portId)
  const [pointed, setPointed] = useState<BankSpotId | undefined>(undefined)
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 short:flex-row short:items-start">
        <div className="mx-auto w-full max-w-[calc((100dvh-1.5rem)*2)] shrink-0 overflow-hidden rounded border-2 border-amber-900/50 shadow-inner short:mx-0 short:max-w-[calc((100dvh-13rem)*2)]">
          <HallScene game={game} portId={portId} onPick={onPick} onPoint={setPointed} />
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-1.5 font-sans sm:hidden short:flex! short:gap-1">
          {BANK_SPOT_IDS.map((spot) => (
            <li key={spot}>
              <button
                type="button"
                onClick={() => onPick(spot)}
                className="flex min-h-12 w-full items-center gap-3 rounded border border-amber-900/40 bg-[#efe1bd] px-3 py-1.5 text-left shadow-sm active:scale-[0.98] short:min-h-8 short:py-0.5"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-stone-900 short:text-sm">
                    {BANK_SPOT_LABELS[spot]}
                  </span>
                  <span className="block truncate text-xs text-stone-500 short:hidden">
                    {notes[spot]}
                  </span>
                </span>
                <span className="ml-auto shrink-0 text-xs text-stone-500 italic">›</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="hidden items-baseline justify-between gap-4 sm:flex short:hidden!">
        <p className="min-h-5 text-sm text-stone-700 italic">
          {pointed
            ? `${BANK_SPOT_LABELS[pointed]}: ${notes[pointed]}.`
            : `Клерк гортає гросбух, на терезах дзвенять дукати. Ставки цього сезону діють до дня ${nextSeasonDay(game.day)}.`}
        </p>
        <p className="shrink-0 font-sans text-xs whitespace-nowrap text-stone-500">
          Договорів {game.bank.contracts.length} з {contractsAllowed(levelOf(game.career))} ·
          позичать до {formatDucats(loanLimitOf(game))}
        </p>
      </div>
    </section>
  )
}

type SceneProps = HallProps & { onPoint: (spot: BankSpotId | undefined) => void }

const HallScene = ({ game, portId, onPick, onPoint }: SceneProps) => {
  const { frame, scale } = useStageScale(BANK_WIDTH)
  const ribbonZoom = scale >= MIN_RIBBON_SCALE ? ribbonZoomFor(scale) : undefined
  const customer = customerOf(game, portId)
  const stageStyle: CSSProperties = {
    width: BANK_WIDTH,
    height: BANK_HEIGHT,
    transform: `scale(${scale})`,
  }
  return (
    <div
      ref={frame}
      className="relative w-full overflow-hidden bg-[#1a0e06]"
      style={{ aspectRatio: `${BANK_WIDTH} / ${BANK_HEIGHT}` }}
    >
      <div
        role="group"
        aria-label="Банк: куди підійти"
        className="absolute top-0 left-0 origin-top-left select-none"
        style={stageStyle}
      >
        {/* Our own picture from the repository, drawn without scripts or links. */}
        <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: hallArt }} />
        <span
          className="absolute -translate-x-1/2 -translate-y-1/2 font-serif text-[14px] whitespace-nowrap text-[#e8c66e] italic"
          style={{ left: SIGN_AT.x, top: SIGN_AT.y }}
          aria-hidden="true"
        >
          {BANKS[portId].name}
        </span>
        {CHALK_ROWS.map((row) =>
          (row.kind === 'deposit' ? DEPOSIT_DAYS : LOAN_DAYS).map((days, column) => (
            <span
              key={`${row.kind}-${days}`}
              aria-hidden="true"
              className="absolute -translate-x-1/2 font-serif text-[15px] text-[#f4efe2]/90"
              style={{ left: CHALK_COLUMNS[column], top: row.y - 16 }}
            >
              {formatRate(offeredRate(game.bank, customer, row.kind, portId, days, game.day))}
            </span>
          )),
        )}
        {BANK_SPOT_IDS.map((spot) => {
          const box = BANK_SPOTS[spot]
          return (
            <button
              key={spot}
              type="button"
              aria-label={BANK_SPOT_LABELS[spot]}
              onClick={() => onPick(spot)}
              onPointerEnter={() => onPoint(spot)}
              onPointerLeave={() => onPoint(undefined)}
              onFocus={() => onPoint(spot)}
              onBlur={() => onPoint(undefined)}
              className="tavern-spot absolute rounded outline-none hover:bg-[#fff2cc]/10 focus-visible:ring-2 focus-visible:ring-[#e8c66e]"
              style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
            >
              {ribbonZoom !== undefined && (
                <Ribbon
                  label={BANK_SPOT_LABELS[spot]}
                  note={undefined}
                  style={{
                    left: `${box.tagX * 100}%`,
                    top: `${box.tagY * 100}%`,
                    ['--tag-zoom' as string]: ribbonZoom,
                  }}
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
