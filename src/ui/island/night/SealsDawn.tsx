import { useState } from 'react'
import type { CrownId } from '../../../data/freeCity.ts'
import type { GameState } from '../../../state/game.ts'
import { nightView } from '../../../state/bellNight.ts'
import { CoatOfArms } from '../../map/CoatOfArms.tsx'
import { ShipFigure } from '../../ships/shipFigure.tsx'
import { NPC_LOOKS } from '../../ships/shipLooks.ts'
import { SEAL_BUTTON } from '../../theme.ts'
import dawnUrl from '../art/dawn.svg?url'
import { CROWN_NAME, CROWN_SHORT } from '../crownText.ts'
import { WaxSeal } from '../TownHall.tsx'
import { NIGHT_LINE } from './nightText.ts'
import { NIGHT_PICTURE, NIGHT_SCREEN, NIGHT_TEXT, NightPanel } from './NightPanel.tsx'
import './night.css'

/** The pier's painting reaches past what every screen shows. */
const PAINTING = { x: -300, y: -300, width: 1600, height: 1300 } as const

const POLES = [220, 500, 780] as const

/** Where a flag lies folded at the foot of its pole, and how far up it goes. */
const FOOT = 400
const TOP = 96

const SHIPS_AT = [
  { x: 420, scale: 2.6 },
  { x: 610, scale: 2.1 },
  { x: 300, scale: 1.9 },
] as const

type SealsDawnProps = { game: GameState; onRaised: () => void }

/** Dawn on the pier: three crowns' flags to raise one after another, and the squadron goes about. */
export const SealsDawn = ({ game, onRaised }: SealsDawnProps) => {
  const [raised, setRaised] = useState<readonly CrownId[]>([])
  const view = nightView(game)
  if (!view) return null
  const { crowns } = view.seals
  const isDone = raised.length === crowns.length
  return (
    <article className={NIGHT_SCREEN}>
      <div className={`relative overflow-hidden bg-[#7a5230] ${NIGHT_PICTURE}`}>
        <svg
          viewBox="0 0 1000 620"
          className="absolute inset-0 h-full w-full overflow-visible"
          role="group"
          aria-label="Причал на світанку: три щогли для прапорів"
        >
          <image href={dawnUrl} {...PAINTING} />
          {SHIPS_AT.slice(0, view.ships).map(({ x, scale }) => (
            <g
              key={x}
              className="night-sails"
              style={{
                transform: isDone ? `translate(${x + 330}px, 330px)` : `translate(${x}px, 352px)`,
                opacity: isDone ? 0.35 : 1,
              }}
            >
              <g transform={`scale(${isDone ? -scale * 0.6 : scale} ${isDone ? scale * 0.6 : scale})`}>
                <ShipFigure type="galleon" look={NPC_LOOKS.navy} />
              </g>
            </g>
          ))}
          {crowns.map((crown, index) => {
            const x = POLES[index] ?? POLES[0]
            const isUp = raised.includes(crown)
            return (
              <g key={crown}>
                <path d={`M${x} 540V56`} stroke="#3a2414" strokeWidth="13" strokeLinecap="round" />
                <path d={`M${x - 2} 540V60`} stroke="#8a6440" strokeWidth="5" />
                <circle cx={x} cy="52" r="9" fill="#dcb45c" stroke="#5a3a20" strokeWidth="2" />
                <g
                  className="night-flag"
                  style={{ transform: `translate(${x + 7}px, ${isUp ? TOP : FOOT}px)` }}
                >
                  <CrownFlag crown={crown} isUp={isUp} />
                </g>
                {isUp && (
                  <g transform={`translate(${x + 52} 516) scale(2.2)`}>
                    <path d="M-15 -8H15V9H-15Z" fill="#f1e4c0" stroke="#b89a62" strokeWidth=".8" />
                    <path d="M-11 -4H7M-11 0H5M-11 4H1" stroke="#6a4a28" strokeWidth=".9" />
                    <WaxSeal x={10} y={5} />
                  </g>
                )}
              </g>
            )
          })}
        </svg>
        <div className="absolute inset-x-1 bottom-2 flex justify-center gap-1.5 sm:gap-3 short:bottom-1">
          {crowns.map((crown) => {
            const isUp = raised.includes(crown)
            return (
              <button
                key={crown}
                type="button"
                disabled={isUp}
                aria-label={isUp ? `${CROWN_SHORT[crown]}: прапор піднято` : `Підняти прапор ${CROWN_NAME[crown]}`}
                onClick={() => setRaised([...raised, crown])}
                className={`min-h-11 min-w-0 flex-1 truncate border px-2 font-serif text-base font-bold shadow-md sm:max-w-52 short:text-sm ${
                  isUp
                    ? 'border-[#e2bd62] bg-[#5a3a20] text-[#f6ecd6]'
                    : 'border-[#b89a6a] bg-[#f6ecd6] text-[#3f2c1a] active:scale-95'
                }`}
              >
                {CROWN_SHORT[crown]}
              </button>
            )
          })}
        </div>
      </div>
      <NightPanel
        who={isDone ? 'ilse' : NIGHT_LINE.seals.who}
        line={
          isDone
            ? 'Розвертаються. Дивись, капітане, навіть не стрельнули. Ніно засмучений, але йому минеться.'
            : NIGHT_LINE.seals.text
        }
        action={
          isDone && (
            <button
              type="button"
              onClick={onRaised}
              className={`${SEAL_BUTTON} min-h-11 w-full whitespace-nowrap`}
            >
              Зустріти світанок
            </button>
          )
        }
      >
        <p className={NIGHT_TEXT}>
          <b>
            Прапорів {raised.length} з {crowns.length}.
          </b>{' '}
          {isDone
            ? 'Печатки лежать на причалі, і під ними розписалися три корони.'
            : 'Торкнися країни, щоб підняти її прапор і покласти печатку.'}
        </p>
      </NightPanel>
    </article>
  )
}

/** A flag with the country's own arms: rolled at the pole's foot, spread at its top. */
const CrownFlag = ({ crown, isUp }: { crown: CrownId; isUp: boolean }) => (
  <g transform={isUp ? undefined : 'scale(.62 .5)'} className="night-flag">
    <path
      d="M0 0Q42 -12 84 0T168 0V104Q126 116 84 104T0 104Z"
      fill="#f1e4c0"
      stroke="#7a5a30"
      strokeWidth="2"
    />
    <path d="M0 88Q42 76 84 88T168 88V104Q126 116 84 104T0 104Z" fill="#cdb98a" />
    <CoatOfArms stateId={crown} x={84} y={48} size={74} />
  </g>
)
