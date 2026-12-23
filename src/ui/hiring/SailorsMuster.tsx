import { useState } from 'react'
import { PORT_IDS, type PortId } from '../../data/ports.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { wageFactorOf } from '../../engine/career.ts'
import { dailyWages, maxHirable, sailorsLeft } from '../../engine/crew.ts'
import { sailorPriceFor, type GameState } from '../../state/game.ts'
import { formatAmount, formatPrice } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { Boatswain, Sailor } from '../people/Person.tsx'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { HireStage, TableTop } from './HireStage.tsx'
import { quoted } from './talkText.ts'
import { boatswainLine, musterCost, startingChoice } from './musterRules.ts'

type MusterProps = {
  game: GameState
  portId: PortId
  onHire: (quantity: number) => void
  onDismiss: (quantity: number) => void
}

/** Sailors who step forward, and those who wait behind them. */
const FRONT = 4
const BACK = 9
/** Ships with more berths show a plain bar instead of faces. */
const MOST_FACES = 16

/** The sailors' table: choose how many to take, then pay once. A new count or day starts afresh. */
export const SailorsMuster = (props: MusterProps) => {
  const { crew, day } = props.game
  return <Muster key={`${props.portId}:${day}:${crew.sailors}`} {...props} />
}

const Muster = ({ game, portId, onHire, onDismiss }: MusterProps) => {
  const { crew, ship, player, day } = game
  const { min, max } = SHIP_TYPES[ship.type].crew
  const aboard = crew.sailors
  const willing = sailorsLeft(crew, portId, day)
  const hirable = maxHirable(player, crew, ship.type, portId, day)
  const [chosen, setChosen] = useState(() => startingChoice({ aboard, min, hirable }))
  const after = aboard + chosen
  const price = sailorPriceFor(game)
  const factor = wageFactorOf(game.career)
  const wagesNow = dailyWages(crew, factor)
  const wagesAfter = dailyWages({ ...crew, sailors: after }, factor)
  // Each day and port brings its own faces.
  const firstFace = PORT_IDS.indexOf(portId) * 13 + day * 5
  const waiting = Math.min(BACK, Math.max(0, willing - FRONT))
  const line = boatswainLine({ aboard, min, max, willing, hirable, chosen })
  const step = (by: number) => setChosen((now) => Math.max(-aboard, Math.min(hirable, now + by)))

  return (
    <div className="flex flex-col gap-3 short:flex-row short:gap-3">
      <HireStage
        portId={portId}
        backdrop="tables"
        className="h-[250px] sm:h-[clamp(240px,100dvh-560px,400px)] short:sticky short:top-0 short:h-[calc(100dvh-5.5rem)]! short:min-h-[190px] short:w-[46%]!"
      >
        <div className="hire-crowd" aria-hidden="true">
          {Array.from({ length: waiting }, (_, i) => (
            <Sailor
              key={i}
              portId={portId}
              index={firstFace + FRONT + i}
              isSmall
              className={`hire-back hire-back-${i}`}
            />
          ))}
          {Array.from({ length: Math.min(FRONT, willing) }, (_, i) => (
            <Sailor
              key={i}
              portId={portId}
              index={firstFace + i}
              className={`hire-front hire-front-${i} ${i < chosen ? 'is-chosen' : ''}`}
            />
          ))}
        </div>
        <TableTop />
        <Boatswain className="hire-boatswain" />
        <p aria-live="polite" className="hire-speech hire-speech-over">
          {quoted(line)}
        </p>
      </HireStage>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 short:gap-1.5">
        <p aria-live="polite" className="hire-speech hire-speech-under">
          {quoted(line)}
        </p>
        <article className="flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm short:p-2">
          <header className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="font-serif text-lg font-semibold text-stone-900 short:text-base">
              Матроси на борту:{' '}
              <span className={after < min ? LOSS_TEXT : ''}>
                {after} з {max}
              </span>
            </h3>
            <p className="text-xs text-stone-500">
              охочих {willing} · по <Coin className="inline h-3.5 w-3.5 align-[-2px]" />{' '}
              {formatPrice(price)}
            </p>
          </header>
          <Berths portId={portId} firstFace={firstFace} {...{ aboard, chosen, min, max }} />
          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start sm:gap-3">
            <div className="flex items-center gap-1">
              <StepButton label="Менше на одного" onClick={() => step(-1)} isOff={after <= 0}>
                −
              </StepButton>
              <output className="min-w-14 text-center text-2xl font-bold text-stone-900 tabular-nums">
                {chosen > 0 ? `+${chosen}` : chosen < 0 ? `−${-chosen}` : 0}
              </output>
              <StepButton
                label="Більше на одного"
                onClick={() => step(1)}
                isOff={chosen >= hirable}
              >
                +
              </StepButton>
            </div>
            <button
              type="button"
              onClick={() => setChosen(hirable)}
              disabled={hirable === 0 || chosen === hirable}
              className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
            >
              {aboard + hirable >= max ? 'Повна команда' : `Усіх: ${hirable}`}
            </button>
            <p className="text-sm whitespace-nowrap text-stone-600 tabular-nums">
              Платня{' '}
              <b className="text-stone-900">
                {formatAmount(wagesNow)}
                {wagesAfter !== wagesNow && ` → ${formatAmount(wagesAfter)}`}
              </b>{' '}
              на день
            </p>
            <button
              type="button"
              disabled={chosen === 0}
              onClick={() => (chosen > 0 ? onHire(chosen) : onDismiss(-chosen))}
              className={`inline-flex min-h-12 flex-1 basis-full items-center justify-center gap-2 whitespace-nowrap sm:ml-auto sm:flex-none sm:basis-auto short:min-h-11 short:basis-full! ${SEAL_BUTTON}`}
            >
              {chosen > 0 ? (
                <>
                  Беру {chosen} на борт <Coin className="h-5 w-5" />{' '}
                  {formatAmount(musterCost(chosen, price))}
                </>
              ) : chosen < 0 ? (
                `Списати ${-chosen} на берег`
              ) : (
                'Обери, скільки взяти'
              )}
            </button>
          </div>
        </article>
      </div>
    </div>
  )
}

type StepButtonProps = { label: string; isOff: boolean; onClick: () => void; children: string }

const StepButton = ({ label, isOff, onClick, children }: StepButtonProps) => (
  <button
    type="button"
    aria-label={label}
    disabled={isOff}
    onClick={onClick}
    className={`h-11 w-12 text-2xl! leading-none ${INK_BUTTON}`}
  >
    {children}
  </button>
)

type BerthsProps = {
  portId: PortId
  firstFace: number
  aboard: number
  chosen: number
  min: number
  max: number
}

/** The ship's berths: who is aboard, who is new, who would leave, and the least she sails with. */
const Berths = ({ portId, firstFace, aboard, chosen, min, max }: BerthsProps) => {
  const after = aboard + chosen
  const kept = Math.min(aboard, after)
  return (
    <div>
      {max <= MOST_FACES ? (
        <ol className="flex gap-0.5 sm:gap-1" aria-hidden="true">
          {Array.from({ length: max }, (_, i) => (
            <li key={i} className={`hire-berth ${berthState(i, kept, after, aboard)}`}>
              {i < Math.max(after, aboard) && (
                <Sailor
                  portId={portId}
                  // The new men in the berths are the ones who stepped forward.
                  index={i < aboard ? i + 4 : firstFace + i - aboard}
                  isSmall
                />
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="hire-berth-bar" aria-hidden="true">
          <span className="is-kept" style={{ width: `${(kept / max) * 100}%` }} />
          <span
            className={chosen > 0 ? 'is-new' : 'is-leaving'}
            style={{ width: `${(Math.abs(chosen) / max) * 100}%` }}
          />
        </div>
      )}
      <p className="relative mt-0.5 h-4 text-xs text-stone-600">
        <span
          className="absolute whitespace-nowrap"
          style={
            min / max > 0.5
              ? { right: `calc(${(1 - min / max) * 100}% - 0.4rem)` }
              : { left: `calc(${(min / max) * 100}% - 0.4rem)` }
          }
        >
          {min / max > 0.5 ? `мінімум ${min} ▲` : `▲ мінімум ${min}`}
        </span>
      </p>
    </div>
  )
}

const berthState = (index: number, kept: number, after: number, aboard: number): string => {
  if (index < kept) return 'is-kept'
  if (index < after) return 'is-new'
  return index < aboard ? 'is-leaving' : ''
}
