import { useEffect } from 'react'
import { playBellow } from '../../audio/kraken.ts'
import { BROKEN_MAST_SPEED, GUNS_ADVISED, GUNS_HOPELESS, KRAKEN_XP } from '../../data/kraken.ts'
import { KRAKEN_RELIC } from '../../data/relics.ts'
import type { KrakenEnd, KrakenFight } from '../../engine/kraken.ts'
import type { KrakenResult } from '../../engine/krakenMeeting.ts'
import { chargesOf } from '../../engine/supplies.ts'
import type { GameState } from '../../state/game.ts'
import { krakenSetupHere, type KrakenOutcome } from '../../state/kraken.ts'
import { KrakenScene } from '../battle/KrakenScene.tsx'
import { formatAmount, formatDucats, formatSailors } from '../format.ts'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { RelicNote } from '../treasure/FindsDialog.tsx'
import { Overlay } from '../treasure/Overlay.tsx'
import { RelicArt } from '../treasure/RelicArt.tsx'
import { KrakenView } from './KrakenView.tsx'

export type KrakenActions = {
  /** Sail on into the dark water. */
  hold: () => void
  /** Go round it, at no cost. */
  turn: () => void
  finish: (outcome: KrakenOutcome) => void
  /** The outcome is read: sail on. */
  leave: () => void
}

type KrakenMeetingProps = { game: GameState; actions: KrakenActions }

/** The Kraken on a voyage: the signs the day before, the fight at the helm, then what came of it. */
export const KrakenMeeting = ({ game, actions }: KrakenMeetingProps) => {
  const kraken = game.wonders?.kraken
  if (kraken?.stage === 'omen' && !kraken.held)
    return <OmenCard game={game} onHold={actions.hold} onTurn={actions.turn} />
  const setup = krakenSetupHere(game)
  if (setup)
    return (
      <KrakenScene
        setup={setup}
        opening="Вода навколо закипіла, і з неї здіймаються щупальця."
        onFinish={(fight) => actions.finish(outcomeOf(fight))}
        onCannotShow={actions.turn}
      />
    )
  if (kraken?.stage === 'over')
    return <ResultCard game={game} result={kraken.result} onClose={actions.leave} />
  return null
}

const outcomeOf = ({ end, us, chargesUsed }: KrakenFight): KrakenOutcome => ({
  end: end ?? 'escaped',
  hull: us.hull,
  sailors: us.sailors,
  chargesUsed,
})

type OmenCardProps = { game: GameState; onHold: () => void; onTurn: () => void }

const OmenCard = ({ game, onHold, onTurn }: OmenCardProps) => {
  useEffect(() => playBellow(0.35), [])
  const { cannons, type } = game.ship
  return (
    <Overlay titleId="omen-title" className="max-w-lg gap-3 short:max-w-4xl">
      <div className="flex flex-col gap-3 short:flex-row short:gap-4">
        <KrakenView shipType={type} moment="omen" className="shrink-0 self-start short:w-1/2" />
        <div className="flex min-w-0 flex-1 flex-col gap-3 text-center short:gap-2 short:text-left">
          <h2 id="omen-title" className="text-2xl font-bold text-stone-900">
            Вода темніє
          </h2>
          <p className="text-stone-700 italic">
            Риба вистрибує з хвиль, наче тікає. Під кілем ворухнулася тінь, більша за корабель.
            Старі матроси шепочуть: Кракен.
          </p>
          <p className="font-sans text-sm text-stone-800">
            Триматимеш курс, і завтра буде битва.{' '}
            <span className={cannons < GUNS_ADVISED ? `font-semibold ${LOSS_TEXT}` : ''}>
              {adviceFor(cannons)}
            </span>
          </p>
          <p className="font-sans text-sm text-stone-600">
            На борту: гармат {cannons}, зарядів {formatAmount(chargesOf(game.stores, cannons))},
            матросів {game.crew.sailors}.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 short:justify-start">
            <button
              type="button"
              onClick={onHold}
              className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
            >
              Тримати курс
            </button>
            <button
              type="button"
              onClick={onTurn}
              className={`${INK_BUTTON} min-h-11 whitespace-nowrap`}
            >
              Обійти стороною
            </button>
          </div>
          <p className="font-sans text-xs text-stone-600">Обійти можна без жодних втрат.</p>
        </div>
      </div>
    </Overlay>
  )
}

const adviceFor = (cannons: number): string => {
  if (cannons < GUNS_HOPELESS) return 'З такою кількістю гармат це майже певна поразка.'
  if (cannons < GUNS_ADVISED) return 'Гармат малувато, буде важко.'
  return 'Гармат досить, щоб дати відсіч.'
}

const TITLES: Record<KrakenEnd, string> = {
  slain: 'Кракена вбито!',
  beaten: 'Кракен відпустив корабель',
  escaped: 'Відірвалися!',
}

const STORIES: Record<KrakenEnd, string> = {
  slain:
    'Море почорніло від чорнила, а тоді почало віддавати проковтнуте: скрині з кораблів, яких давно ніхто не чекає.',
  beaten: 'Щупальця розтиснулися так само раптово, як схопили. Звір узяв своє й пішов на глибину.',
  escaped: 'Темна вода лишилася за кормою. Ще довго ніхто на палубі не каже ні слова.',
}

type ResultCardProps = { game: GameState; result: KrakenResult; onClose: () => void }

const ResultCard = ({ game, result, onClose }: ResultCardProps) => {
  const isSlain = result.end === 'slain'
  return (
    <Overlay titleId="kraken-title" className="max-w-lg gap-3 short:max-w-4xl">
      <div className="flex flex-col gap-3 short:flex-row short:gap-4">
        <KrakenView
          shipType={game.ship.type}
          moment={result.end}
          className="shrink-0 self-start short:w-1/2"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3 text-center short:gap-2 short:text-left">
          <h2 id="kraken-title" className="text-2xl font-bold text-stone-900">
            {TITLES[result.end]}
          </h2>
          <p className={`text-stone-700 italic ${isSlain ? 'short:hidden' : ''}`}>
            {STORIES[result.end]}
          </p>
          <ul className="flex flex-col gap-1 font-sans text-sm text-stone-800">
            {isSlain && (
              <li className={`font-semibold ${GAIN_TEXT}`}>
                Здобич: {formatDucats(result.gold)}. Досвід: {KRAKEN_XP}.
              </li>
            )}
            {result.end === 'beaten' && (
              <li className={LOSS_TEXT}>
                Щоглу зламано: хід {Math.round(BROKEN_MAST_SPEED * 100)}% від звичайного, доки не
                зайдеш у порт. Там поставлять нову.
              </li>
            )}
            {result.cargoLost > 0 && (
              <li className={LOSS_TEXT}>Пропало вантажу: {formatAmount(result.cargoLost)} од.</li>
            )}
            <li>{menText(result)}</li>
          </ul>
          {isSlain && (
            <div className="flex items-center gap-3 rounded border border-amber-900/40 bg-[#fbf5e4] p-3 text-left">
              <RelicArt id={KRAKEN_RELIC} className="h-20 w-20 shrink-0 short:h-14 short:w-14" />
              <div className="flex flex-col gap-1">
                <RelicNote id={KRAKEN_RELIC} isShort />
                {game.spareRelics?.includes(KRAKEN_RELIC) && (
                  <p className="font-sans text-sm text-stone-700">
                    Одне в тебе вже є. Це купить антиквар у порту.
                  </p>
                )}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className={`${SEAL_BUTTON} min-h-11 self-center short:self-start`}
          >
            Плисти далі
          </button>
        </div>
      </div>
    </Overlay>
  )
}

const menText = ({ drowned, pulledOut }: KrakenResult): string => {
  if (drowned + pulledOut === 0) return 'Уся команда ціла.'
  const saved = pulledOut > 0 ? ` Витягли з води: ${formatSailors(pulledOut)}.` : ''
  return drowned > 0 ? `Загинуло: ${formatSailors(drowned)}.${saved}` : `Усі живі.${saved}`
}
