import { useState, type ReactNode } from 'react'
import { OFFICER_ROLES, OFFICERS } from '../../data/crew.ts'
import type { PortId } from '../../data/ports.ts'
import { CANNON_BUYBACK_SHARE, CANNON_PRICE, SHIP_TYPES } from '../../data/ships.ts'
import { repairFactorOf, upkeepFactorOf } from '../../engine/career.ts'
import { dailyUpkeep, repairCostPerPoint, tradeInValue } from '../../engine/shipyard.ts'
import { cannonPriceFor, type GameState } from '../../state/game.ts'
import { Horizon } from '../fleet/Roadstead.tsx'
import { GunPort } from '../fleet/GunPort.tsx'
import { formatAmount } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { CaskIcon, CoinIcon, DividersIcon, SailorIcon } from '../map/HudIcons.tsx'
import { Shipwright } from '../people/Person.tsx'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { DockedShip } from './DockedShip.tsx'
import {
  FIRST_BREAKS,
  holedCount,
  mended,
  mendingCost,
  STRAKES,
  strakePoints,
} from './dockRules.ts'
import '../fleet/fleet.css'
import './dock.css'

type DryDockProps = {
  game: GameState
  portId: PortId
  onRepair: (points?: number) => void
  onBuyCannons: (quantity: number) => void
  onSellCannons: (quantity: number) => void
}

/** The player's ship in the dry dock: touch a hole to mend it, a gun port to arm it. */
export const DryDock = ({ game, portId, onRepair, onBuyCannons, onSellCannons }: DryDockProps) => {
  const { ship } = game
  const [breaks, setBreaks] = useState(FIRST_BREAKS)
  const holes = breaks.slice(0, holedCount(ship))
  const canMend = game.player.gold >= repairCostPerPoint(ship.type, repairFactorOf(game.career))
  const mend = (strake: number) => {
    setBreaks(mended(breaks, strake))
    onRepair(strakePoints(ship.type))
  }
  return (
    <section className="drydock" aria-label={`Твій корабель «${game.captain.shipName}» у доку`}>
      <div className="drydock-body">
        <div className="drydock-view">
          <Horizon portId={portId} />
          <div className="drydock-floor" />
          <div className="drydock-ship">
            <DockedShip type={ship.type} holes={holes} onMend={canMend ? mend : undefined} />
          </div>
          <h3 className="drydock-name">
            «{game.captain.shipName}» <small>{SHIP_TYPES[ship.type].name}</small>
          </h3>
          <Master game={game} holes={holes.length} />
        </div>
        <div className="drydock-side">
          <Hull
            game={game}
            holes={holes}
            onMend={mend}
            onMendAll={() => onRepair()}
          />
          {/* A race is sailed with the guns it began with. */}
          {!game.regatta && (
            <Guns game={game} onBuy={() => onBuyCannons(1)} onSell={() => onSellCannons(1)} />
          )}
          <Figures game={game} />
        </div>
      </div>
    </section>
  )
}

/** What the master says: how she is, then, asked again, what the yard would give for her. */
const Master = ({ game, holes }: { game: GameState; holes: number }) => {
  const [isAppraising, setAppraising] = useState(false)
  const { ship, player, career } = game
  const offer = game.regatta
    ? 'Поки триває регата, корабель не міняють.'
    : `Візьмеш у нас новий, то цей зарахую за ${formatAmount(tradeInValue(ship))} дукатів.`
  const perPoint = repairCostPerPoint(ship.type, repairFactorOf(career))
  const state =
    holes === 0
      ? 'Корпус цілий. Хоч зараз у море.'
      : player.gold < perPoint
        ? 'Дірки бачу, грошей не бачу. Без них ані латки.'
        : holes >= 7
          ? 'Як ти на ній доплив? Торкни пробоїну, і мої хлопці візьмуться.'
          : 'Є робота. Торкни пробоїну, і поставимо нову дошку.'
  return (
    <button
      type="button"
      className="drydock-master"
      onClick={() => setAppraising((now) => !now)}
      title={isAppraising ? 'Як мій корабель?' : 'Скільки даси за мій корабель?'}
    >
      <Shipwright className="drydock-figure" />
      <span className="shipside-speech" aria-live="polite">
        «
        {isAppraising ? offer : state}
        »
      </span>
    </button>
  )
}

type HullProps = {
  game: GameState
  holes: readonly number[]
  onMend: (strake: number) => void
  onMendAll: () => void
}

/** Her planking in ten strakes; the holed ones gape until they are touched. */
const Hull = ({ game, holes, onMend, onMendAll }: HullProps) => {
  const { ship, player, career } = game
  const { hull: max } = SHIP_TYPES[ship.type]
  const missing = max - ship.hull
  const factor = repairFactorOf(career)
  const affordable = Math.min(missing, Math.floor(player.gold / repairCostPerPoint(ship.type, factor)))
  const one = mendingCost(ship.type, Math.min(missing, strakePoints(ship.type)), factor)
  const all = mendingCost(ship.type, affordable > 0 ? affordable : missing, factor)
  return (
    <div className="drydock-part">
      <p className="drydock-words">
        <b>Корпус {Math.round((ship.hull / max) * 100)}%</b>
        <span>
          {formatAmount(ship.hull)} з {formatAmount(max)}
        </span>
        {missing > 0 && (
          <span>
            дошка <Coin className="inline h-4 w-4 align-[-3px]" /> {formatAmount(one)}
          </span>
        )}
      </p>
      <div className="strakes" role="group" aria-label="Обшивка">
        {Array.from({ length: STRAKES }, (_, strake) =>
          holes.includes(strake) ? (
            <button
              key={strake}
              type="button"
              className="strake is-holed"
              disabled={affordable <= 0}
              onClick={() => onMend(strake)}
              aria-label={`Залатати пробоїну за ${formatAmount(one)} дукатів`}
            >
              <Hole />
            </button>
          ) : (
            <span key={strake} className="strake" />
          ),
        )}
      </div>
      {/* Its room is kept, or a gun port would slip under the finger. */}
      {missing > 0 ? (
        <button
          type="button"
          onClick={onMendAll}
          disabled={affordable <= 0}
          className={`drydock-all ${SEAL_BUTTON}`}
        >
          {affordable > 0 && affordable < missing ? 'Залатати скільки можна' : 'Залатати все'}{' '}
          <Coin className="h-4 w-4" /> {formatAmount(all)}
        </button>
      ) : (
        <p className="drydock-sound">Обшивка ціла, течі немає.</p>
      )}
    </div>
  )
}

const Hole = () => (
  <svg viewBox="0 0 60 40" aria-hidden="true">
    <path
      d="M8 21L15 10L23 14L29 5L36 12L48 8L46 17L55 22L45 27L47 35L35 30L28 36L22 28L12 32L15 24Z"
      fill="#120905"
      stroke="#d9ac72"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M18 18L25 22M40 15L35 21M31 29L30 23" stroke="#a8743e" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

type GunsProps = { game: GameState; onBuy: () => void; onSell: () => void }

/** Her gun ports: an empty one takes a cannon, an armed one asks before it gives hers up. */
const Guns = ({ game, onBuy, onSell }: GunsProps) => {
  const [picked, setPicked] = useState<number | undefined>(undefined)
  const { ship, player } = game
  const { gunPorts } = SHIP_TYPES[ship.type]
  const price = cannonPriceFor(game)
  const refund = Math.round(CANNON_PRICE * CANNON_BUYBACK_SHARE)
  const chosen = picked !== undefined && picked < ship.cannons ? picked : undefined
  return (
    <div className="drydock-part">
      <p className="drydock-words">
        <b>
          Гармат {ship.cannons} з {gunPorts}
        </b>
        {ship.cannons < gunPorts && (
          <span>
            торкни порт <Coin className="inline h-4 w-4 align-[-3px]" /> {formatAmount(price)}
          </span>
        )}
      </p>
      <div className="bulwark-guns" role="group" aria-label={`Гармат ${ship.cannons} з ${gunPorts}`}>
        {Array.from({ length: gunPorts }, (_, index) =>
          index < ship.cannons ? (
            <button
              key={index}
              type="button"
              className="gunport is-armed"
              aria-pressed={chosen === index}
              aria-label={`Гармата ${index + 1}: викотити`}
              onClick={() => setPicked(chosen === index ? undefined : index)}
            >
              <GunPort isArmed />
            </button>
          ) : (
            <button
              key={index}
              type="button"
              className="gunport"
              disabled={player.gold < price}
              aria-label={`Поставити гармату за ${formatAmount(price)} дукатів`}
              onClick={() => {
                setPicked(undefined)
                onBuy()
              }}
            >
              <GunPort />
            </button>
          ),
        )}
      </div>
      {/* Its room is kept, so that nothing shifts under the finger. */}
      <div className="drydock-sale" aria-live="polite">
        {chosen !== undefined ? (
          <>
            <button type="button" className={`${INK_BUTTON} min-h-11`} onClick={() => setPicked(undefined)}>
              Лишити
            </button>
            <button
              type="button"
              className={`inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap ${SEAL_BUTTON}`}
              onClick={() => {
                // The next one along stays picked, to sell several in a row.
                setPicked(Math.min(chosen, ship.cannons - 2))
                onSell()
              }}
            >
              Продати гармату <Coin className="h-4 w-4" /> {formatAmount(refund)}
            </button>
          </>
        ) : (
          ship.cannons > 0 && <p>Торкни гармату, щоб продати. Трюму гармати не займають.</p>
        )}
      </div>
    </div>
  )
}

/** Hold, speed, crew, upkeep and who helps the captain: burnt into the dock's board. */
const Figures = ({ game }: { game: GameState }) => {
  const { ship, crew, player, career } = game
  const type = SHIP_TYPES[ship.type]
  const officers = OFFICER_ROLES.flatMap((role) => {
    const officer = crew[role]
    return officer ? [`${OFFICERS[role].title.toLowerCase()} ${officer.name}`] : []
  })
  return (
    <div className="drydock-board">
      <dl>
        <Sign icon={<CaskIcon className="h-5 w-5" />} label="трюм">
          {formatAmount(player.holdCapacity)}
        </Sign>
        <Sign icon={<DividersIcon className="h-5 w-5" />} label="миль/день">
          {formatAmount(game.shipSpeed)}
        </Sign>
        <Sign icon={<SailorIcon className="h-5 w-5" />} label={`з ${type.crew.min}–${type.crew.max}`}>
          <span className={crew.sailors < type.crew.min ? 'is-short' : ''}>{crew.sailors}</span>
        </Sign>
        <Sign icon={<CoinIcon className="h-5 w-5" />} label="на день">
          {formatAmount(dailyUpkeep(ship.type, upkeepFactorOf(career)))}
        </Sign>
      </dl>
      {officers.length > 0 && <p>Помічники: {officers.join(', ')}.</p>}
    </div>
  )
}

const Sign = ({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) => (
  <div>
    <dd>
      {icon}
      {children}
    </dd>
    <dt>{label}</dt>
  </div>
)
