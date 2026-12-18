import { SHIP_TYPES, STARTING_SHIP_TYPE } from '../data/ships.ts'
import { STARTING_GOLD } from '../data/player.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount, formatDucats } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { placeName } from './useGame.ts'
import stern from './cabinArt/stern.webp'
import tall from './cabinArt/tall.webp'
import chart from './cabinArt/chart.webp'
import log from './cabinArt/log.webp'
import '@fontsource/im-fell-english-sc/latin-400.css'
import '@fontsource/im-fell-english/latin-400-italic.css'
import './cabin.css'

type CabinProps = {
  saved: GameState | undefined
  onContinue: () => void
  onNewGame: () => void
  isSettingUp: boolean
}

/** A compass rose engraved into the masthead. */
const Rose = () => (
  <svg className="cabin-rose" viewBox="-40 -40 80 80" aria-hidden="true">
    <g fill="none" stroke="currentColor">
      <circle r="26" />
      <circle r="23" strokeDasharray="1 2" strokeWidth="3" />
      <circle r="18" />
    </g>
    {Array.from({ length: 8 }, (_, i) => (
      <g key={i} transform={`rotate(${45 * i}) scale(${i % 2 ? 0.7 : 1})`}>
        <path d="M0 -39 6 -6 0 0 -6 -6Z" fill="#8f5828" stroke="#f2c673" />
        <path d="M0 -39V0L-6 -6Z" fill="#ffe39f" />
      </g>
    ))}
    <circle r="5" fill="#742e18" stroke="#ffe39f" strokeWidth="1.6" />
  </svg>
)

const Masthead = () => (
  <header className="cabin-brand">
    <div className="cabin-crest" aria-hidden="true"><Rose /></div>
    <h1 aria-label="Cargo & Cannons">
      <span className="cabin-lettering">Cargo</span>
      <span className="cabin-amp">&amp;</span>
      <span className="cabin-lettering">Cannons</span>
    </h1>
    <p>Морська торгівля XVI–XVII ст.</p>
  </header>
)

/** The sea and lantern are at different points in the two paintings. Keep their light
 * anchored to the picture, separate from the live text and the hit areas on the desk. */
const Scenery = () => (
  <div className="cabin-scenery">
    <picture>
      <source media="(max-aspect-ratio: 2/3)" srcSet={tall} />
      <img className="cabin-room" src={stern} fetchPriority="high" alt="" />
    </picture>
    <span className="cabin-lamp" />
    <span className="cabin-sun" />
    <span className="cabin-waves">
      {Array.from({ length: 16 }, (_, i) => (
        <i
          key={i}
          style={{
            top: `${(i * 37) % 100}%`,
            left: `${(i * 53) % 76}%`,
            width: `${7 + (i * 17) % 22}%`,
            animationDelay: `${-i * 0.47}s`,
            animationDuration: `${2 + (i % 5) * 0.42}s`,
          }}
        />
      ))}
    </span>
    <svg
      aria-hidden="true"
      className="cabin-gulls"
      viewBox="0 0 100 42"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M4 20Q14 17 20 24Q23 15 34 13" />
      <path d="M43 6Q50 7 53 12Q57 6 64 6" />
      <path d="M68 34Q74 30 79 37Q83 32 91 33" />
    </svg>
    <Masthead />
  </div>
)

/** Only the right leaf is typeset. Let the painted ship show through on the left. */
const LogEntry = ({ saved }: { saved: GameState }) => (
  <span className="cabin-entry" aria-hidden="true">
    <span className="cabin-day">День {formatAmount(saved.day)}</span>
    <strong>{saved.captain.name}</strong>
    <em>«{saved.captain.shipName}»</em>
    <span className="cabin-rule" />
    <span className="cabin-location">{placeName(saved.location)}</span>
    <span className="cabin-gold"><Coin className="size-[1em]" /> {formatAmount(saved.player.gold)}</span>
  </span>
)

const Tag = ({ children }: { children: string }) => (
  <span className="cabin-tag"><span>{children}</span></span>
)

/** Keep both the object and its label inside one native keyboard and touch target. */
export const CabinScene = ({ saved, onContinue, onNewGame, isSettingUp }: CabinProps) => {
  const startingShip = SHIP_TYPES[STARTING_SHIP_TYPE].name.toLowerCase()
  return (
    <div className="cabin" hidden={isSettingUp}>
      <div className="cabin-stage">
        <Scenery />
        {!isSettingUp && (
          <>
            <div className={`cabin-desk${saved ? '' : ' cabin-desk-solo'}`}>
              {saved && (
                <button
                  type="button"
                  className="cabin-choice cabin-log"
                  onClick={onContinue}
                  aria-label={`Продовжити: капітан ${saved.captain.name}, день ${saved.day}`}
                  aria-describedby="log-hint"
                >
                  <span className="cabin-prop">
                    <img src={log} alt="" draggable={false} width="1120" height="560" />
                    <LogEntry saved={saved} />
                  </span>
                  <Tag>Продовжити</Tag>
                </button>
              )}
              <button
                type="button"
                className="cabin-choice cabin-chart"
                onClick={onNewGame}
                aria-label="Нове плавання: нова гра"
                aria-describedby="chart-hint"
              >
                <span className="cabin-prop">
                  <img src={chart} alt="" draggable={false} width="1120" height="560" />
                </span>
                <Tag>Нове плавання</Tag>
              </button>
            </div>
            <footer className="cabin-hints">
              <p className="cabin-idle">
                {saved ? 'Обери предмет на столі' : 'Відкрий карту, щоб вирушити в море'}
              </p>
              <p id="chart-hint">Нова гра · {startingShip} та {formatDucats(STARTING_GOLD)}</p>
              {saved && (
                <p id="log-hint">
                  {SHIP_TYPES[saved.ship.type].name} «{saved.captain.shipName}» ·{' '}
                  {placeName(saved.location)} · {formatDucats(saved.player.gold)}
                </p>
              )}
            </footer>
          </>
        )}
      </div>
    </div>
  )
}
