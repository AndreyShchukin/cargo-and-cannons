import { useEffect, useMemo, useRef, useState } from 'react'
import { GOOD_IDS, GOODS, type GoodId } from '../../data/goods.ts'
import { PORT_FROM, PORTS } from '../../data/ports.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import {
  convoyDailyCost,
  convoyLoad,
  recentProfit,
  type Convoy,
} from '../../engine/convoys.ts'
import { fleetCaptainLevel, fleetMates, type ConvoyCaptain } from '../../engine/fleetCaptains.ts'
import { canSupplyIsland, cannonPriceFor, type GameState } from '../../state/game.ts'
import {
  fleetCaptainProgress,
  fleetCaptainSkills,
  fleetCaptainTitle,
} from '../fleetCaptainText.ts'
import { formatAmount, formatDucats, formatPrice, formatSignedDucats } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { Stack } from '../hold/Stack.tsx'
import '../hold/hold.css'
import { matesLine } from '../matesText.ts'
import { lookOf } from '../people/cast.ts'
import { Figure } from '../people/Person.tsx'
import { RouteWizard } from '../RouteWizard.tsx'
import { stopDuties } from '../routeText.ts'
import { SupplyDialog } from '../SupplyDialog.tsx'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT } from '../theme.ts'
import type { ConvoyActions } from './fleetActions.ts'
import { hullShareOf, isLyingIn, reportOf } from './fleetText.ts'
import { logLine } from './logText.ts'
import { OrderLetter, ShoreDeal } from './OrderLetter.tsx'
import { Horizon } from './Roadstead.tsx'
import { RouteChart } from './RouteChart.tsx'
import { ShipAfloat } from './ShipAfloat.tsx'

type ShipSideProps = {
  game: GameState
  convoy: Convoy
  actions: ConvoyActions
  onBack: () => void
  /** To the next ship or the one before; left out when there is only one. */
  onStep?: ((by: 1 | -1) => void) | undefined
}

/** Alongside one ship of the fleet: her captain, guns and hold, his chart, his letter and his log. */
export const ShipSide = ({ game, convoy, actions, onBack, onStep }: ShipSideProps) => {
  const portId = game.location.kind === 'port' ? game.location.portId : undefined
  const isHere = isLyingIn(convoy, portId)
  const [open, setOpen] = useState<'route' | 'supply' | undefined>(undefined)
  const close = () => setOpen(undefined)
  // The roads may have been scrolled far down: come alongside with the ship in sight.
  const view = useRef<HTMLDivElement>(null)
  useEffect(() => {
    view.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  return (
    <section className="shipside" aria-label={`Корабель «${convoy.name}»`}>
      <div ref={view} className="shipside-view">
        <Horizon portId={isHere ? portId : undefined} />
        <div className="shipside-sea" />
        <nav className="shipside-nav">
          <button type="button" className={INK_BUTTON} onClick={onBack}>
            ← До флоту
          </button>
          {onStep && (
            <span className="flex gap-1.5">
              <button type="button" className={INK_BUTTON} aria-label="Попередній корабель" onClick={() => onStep(-1)}>
                ‹
              </button>
              <button type="button" className={INK_BUTTON} aria-label="Наступний корабель" onClick={() => onStep(1)}>
                ›
              </button>
            </span>
          )}
        </nav>
        <div className="shipside-ship">
          <ShipAfloat type={convoy.ship.type} isSailing={convoy.course !== undefined} />
        </div>
        <CaptainOnDeck game={game} convoy={convoy} />
      </div>
      <Bulwark game={game} convoy={convoy} canArm={isHere} onArm={() => actions.arm(convoy.id)} />
      <div className="shipside-desk">
        {convoy.captain && (
          <div className="shipside-chart">
            <button
              type="button"
              className="shipside-chart-sheet"
              aria-label={convoy.route ? 'Змінити маршрут на карті' : 'Дати маршрут на карті'}
              onClick={() => setOpen(convoy.supply ? 'supply' : 'route')}
            >
              <RouteChart convoy={convoy} />
            </button>
            <RouteWords convoy={convoy} />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setOpen('route')} className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}>
                {convoy.route ? 'Змінити маршрут' : 'Дати маршрут'}
              </button>
              {canSupplyIsland(game) && (
                <button type="button" onClick={() => setOpen('supply')} className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}>
                  {convoy.supply ? 'Змінити рейс' : 'Припаси на острів'}
                </button>
              )}
            </div>
          </div>
        )}
        <div className="shipside-papers">
          {isHere ? (
            <ShoreDeal convoy={convoy} onSettle={(kind) => actions.settle(convoy.id, kind)} />
          ) : convoy.captain ? (
            <OrderLetter game={game} convoy={convoy} onSend={(order) => actions.order(convoy.id, order)} />
          ) : (
            <p className="letter">
              Без капітана корабель нікуди не піде. Продати його можна, коли сам прибудеш у{' '}
              {PORTS[convoy.port ?? 'lisbon'].name}, або найми там у таверні капітана.
            </p>
          )}
          <Logbook game={game} convoy={convoy} />
        </div>
      </div>
      {open === 'supply' && (
        <SupplyDialog
          game={game}
          convoy={convoy}
          onSave={(port) => {
            actions.supply(convoy.id, port)
            close()
          }}
          onStop={() => {
            actions.setRoute(convoy.id, undefined)
            close()
          }}
          onClose={close}
        />
      )}
      {open === 'route' && (
        <RouteWizard
          game={game}
          convoy={convoy}
          onSave={(route) => {
            actions.setRoute(convoy.id, route)
            close()
          }}
          onClose={close}
        />
      )}
    </section>
  )
}

/** The captain at the rail: he reports where he is; touch him and he tells about himself. */
const CaptainOnDeck = ({ game, convoy }: { game: GameState; convoy: Convoy }) => {
  const [isAboutHim, setAboutHim] = useState(false)
  const { captain } = convoy
  if (!captain) {
    return (
      <div className="shipside-captain">
        <p className="shipside-speech is-board">
          На містку нікого. Корабель стоїть у порту {PORTS[convoy.port ?? 'lisbon'].name} і чекає
          капітана.
        </p>
      </div>
    )
  }
  return (
    <button
      type="button"
      className="shipside-captain"
      title={isAboutHim ? 'Де ви зараз?' : 'Розкажи про себе'}
      onClick={() => setAboutHim((now) => !now)}
    >
      <CaptainFigure captain={captain} />
      <span className="shipside-speech" aria-live="polite">
        {isAboutHim ? (
          <>
            {fleetCaptainSkills(captain)} {matesLine(fleetMates(captain))}
          </>
        ) : (
          `«${reportOf(convoy, game.island, game.estate.perks)}»`
        )}
        <span className="shipside-who">
          <b>{captain.name}</b> · {fleetCaptainTitle(captain)}
          <CaptainProgress captain={captain} />
        </span>
      </span>
    </button>
  )
}

const CaptainFigure = ({ captain }: { captain: ConvoyCaptain }) => {
  const look = useMemo(() => lookOf('captain', captain.name, 'lisbon'), [captain.name])
  return <Figure look={look} className="shipside-figure" />
}

/** A hair-thin bar of how far the captain is toward his next level. */
const CaptainProgress = ({ captain }: { captain: ConvoyCaptain }) => {
  const percent = Math.round(fleetCaptainProgress(captain) * 100)
  return (
    <span
      className="mt-1 block h-1 overflow-hidden rounded-full bg-amber-900/15"
      role="progressbar"
      aria-label={`Досвід до рівня ${fleetCaptainLevel(captain) + 1}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <span className="block h-full rounded-full bg-amber-700/70" style={{ width: `${percent}%` }} />
    </span>
  )
}

/** Planks in the strip that shows how whole the hull is. */
const PLANKS = 10

type BulwarkProps = { game: GameState; convoy: Convoy; canArm: boolean; onArm: () => void }

/** Her side from close by: planks, gun ports and the open hold. */
const Bulwark = ({ game, convoy, canArm, onArm }: BulwarkProps) => {
  const [picked, setPicked] = useState<GoodId | undefined>(undefined)
  const spec = SHIP_TYPES[convoy.ship.type]
  const { cannons } = convoy.ship
  const hull = hullShareOf(convoy)
  const price = cannonPriceFor(game)
  const lots = GOOD_IDS.filter((goodId) => (convoy.cargo[goodId]?.quantity ?? 0) > 0)
  const lot = picked && convoy.cargo[picked]
  return (
    <div className="bulwark">
      <div className="bulwark-side">
        <div className="bulwark-guns" role="group" aria-label={`Гармат ${cannons} з ${spec.gunPorts}`}>
          {Array.from({ length: spec.gunPorts }, (_, index) =>
            index < cannons ? (
              <span key={index} className="gunport is-armed">
                <GunPort isArmed />
              </span>
            ) : canArm ? (
              <button
                key={index}
                type="button"
                className="gunport"
                disabled={game.player.gold < price}
                title={`Поставити гармату за ${formatAmount(price)}`}
                aria-label={`Поставити гармату за ${formatAmount(price)} дукатів`}
                onClick={onArm}
              >
                <GunPort />
              </button>
            ) : (
              <span key={index} className="gunport">
                <GunPort />
              </span>
            ),
          )}
        </div>
        <p className="bulwark-words">
          <span>
            Гармат {cannons} з {spec.gunPorts}
            {canArm && cannons < spec.gunPorts && (
              <>
                {' '}
                · торкни порт: <Coin className="inline h-4 w-4" /> {formatAmount(price)}
              </>
            )}
          </span>
          <span className="bulwark-hull">
            Корпус {Math.round(hull * 100)}%
            <span className="bulwark-planks" aria-hidden="true">
              {Array.from({ length: PLANKS }, (_, index) => (
                <i key={index} className={index < Math.round(hull * PLANKS) ? '' : 'is-broken'} />
              ))}
            </span>
          </span>
          <span>Матросів {convoy.sailors}</span>
        </p>
      </div>
      <div className="bulwark-hold">
        {lots.length === 0 ? (
          <p className="haggle-empty">Трюм порожній</p>
        ) : (
          lots.map((goodId) => (
            <Stack
              key={goodId}
              goodId={goodId}
              quantity={convoy.cargo[goodId]?.quantity ?? 0}
              smuggled={convoy.cargo[goodId]?.smuggled}
              isPicked={picked === goodId}
              onClick={() => setPicked(picked === goodId ? undefined : goodId)}
            />
          ))
        )}
        <p className="bulwark-room" aria-live="polite">
          {picked && lot
            ? `${GOODS[picked].name}: куплено по ${formatPrice(lot.averageCost)}`
            : `Трюм ${formatAmount(convoyLoad(convoy.cargo))} з ${formatAmount(spec.hold)}`}
        </p>
      </div>
    </div>
  )
}

const GunPort = ({ isArmed = false }: { isArmed?: boolean }) => (
  <svg viewBox="0 0 44 46" aria-hidden="true">
    <g stroke="#1d0f06" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M8 14L5 3H39L36 14Z" fill="#8a3a1e" />
      <path d="M8 14H36V40H8Z" fill="#1d0f06" />
      {isArmed && (
        <>
          <path d="M12 40Q22 32 32 40Z" fill="#7a4a22" />
          <circle cx="22" cy="28" r="9.5" fill="#4d4a45" />
          <circle cx="22" cy="28" r="4.6" fill="#15110d" />
          <path d="M15.5 23.5Q18 19.8 22 19.8" fill="none" stroke="#a5a096" strokeWidth="1.6" />
        </>
      )}
    </g>
  </svg>
)

/** What the captain does in each port, under his chart. */
const RouteWords = ({ convoy }: { convoy: Convoy }) => {
  const { route, supply } = convoy
  if (supply) return <p className="font-semibold">{`Припаси на острів ${PORT_FROM[supply.port]}`}</p>
  if (!route) return <p>Маршруту ще немає. Торкни карту й познач порти.</p>
  return (
    <details className="shipside-duties">
      <summary>{route.stops.map((stop) => PORTS[stop.port].name).join(' → ')} ↺</summary>
      <ul>
        {route.stops.map((stop, index) => (
          <li key={`${stop.port}-${index}`}>
            <b>{PORTS[stop.port].name}</b>: {stopDuties(stop)}
          </li>
        ))}
        <li>Продає, коли ціна на {Math.round(route.sellMargin * 100)}% вища за купівлю</li>
      </ul>
    </details>
  )
}

/** The ship's log with her accounts on the cover; open it to read the entries. */
const Logbook = ({ game, convoy }: { game: GameState; convoy: Convoy }) => {
  const [isOpen, setOpen] = useState(false)
  const month = recentProfit(convoy, game.day, 30)
  const earned = Math.round(convoy.earned)
  return (
    <div className="logbook">
      <button type="button" className="logbook-cover" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
        <b>Журнал</b>
        <span>
          за 30 днів <i className={month >= 0 ? 'is-gain' : 'is-loss'}>{formatSignedDucats(month)}</i>
        </span>
        <span>
          усього <i className={earned >= 0 ? 'is-gain' : 'is-loss'}>{formatSignedDucats(earned)}</i>
        </span>
        <span>утримання {formatDucats(convoyDailyCost(convoy, game.estate.perks))} на день</span>
      </button>
      {isOpen && (
        <ol className="logbook-pages">
          {convoy.log.length === 0 && <li>Сторінки ще чисті.</li>}
          {[...convoy.log].reverse().map((entry, index) => (
            <li key={`${entry.day}-${index}`}>
              <b>День {entry.day}.</b> {logLine(entry)}
              {entry.profit !== 0 && (
                <span className={entry.profit > 0 ? GAIN_TEXT : LOSS_TEXT}>
                  {' '}
                  ({formatSignedDucats(Math.round(entry.profit))})
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

