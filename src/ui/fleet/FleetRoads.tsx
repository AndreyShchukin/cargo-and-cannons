import { useState } from 'react'
import { SHIP_TYPES } from '../../data/ships.ts'
import { convoysOf, recentProfit, type Convoy } from '../../engine/convoys.ts'
import { cargoLoad } from '../../engine/trade.ts'
import { fleetLimitOf, type GameState } from '../../state/game.ts'
import { formatAmount, formatSignedDucats } from '../format.ts'
import type { ConvoyActions } from './fleetActions.ts'
import { isLyingIn, placeOf, troubleOf } from './fleetText.ts'
import { Horizon } from './Roadstead.tsx'
import { ShipAfloat } from './ShipAfloat.tsx'
import { ShipSide } from './ShipSide.tsx'
import './fleet.css'

type FleetRoadsProps = { game: GameState; actions: ConvoyActions }

/** Days the flag over a ship counts her profit for. */
const PROFIT_DAYS = 30

/**
 * The player's ships on the water: those in his port near by, the rest far out towards the horizon.
 * Tap one to come alongside and talk to her captain.
 */
export const FleetRoads = ({ game, actions }: FleetRoadsProps) => {
  const [aboard, setAboard] = useState<string | undefined>(undefined)
  const [told, setTold] = useState<'own' | 'berth' | undefined>(undefined)
  const convoys = convoysOf(game.convoys)
  const convoy = convoys.find(({ id }) => id === aboard)
  if (convoy) {
    const at = convoys.indexOf(convoy)
    const step = (by: number) => setAboard(convoys[(at + by + convoys.length) % convoys.length]?.id)
    return (
      <ShipSide
        // Each ship is a visit of its own: no half-written letter goes to the wrong captain.
        key={convoy.id}
        game={game}
        convoy={convoy}
        actions={actions}
        onBack={() => setAboard(undefined)}
        onStep={convoys.length > 1 ? step : undefined}
      />
    )
  }
  const portId = game.location.kind === 'port' ? game.location.portId : undefined
  const near = convoys.filter((each) => isLyingIn(each, portId))
  const far = convoys.filter((each) => !isLyingIn(each, portId))
  const limit = fleetLimitOf(game)
  const ship = (each: Convoy) => (
    <FleetShip
      key={each.id}
      game={game}
      convoy={each}
      phase={convoys.indexOf(each)}
      onPick={() => setAboard(each.id)}
    />
  )
  const own = SHIP_TYPES[game.ship.type]
  return (
    <section className="roads" aria-label="Флот на рейді">
      <Horizon portId={portId} />
      <div className="roads-water">
        {far.length > 0 && <ul className="roads-row is-far">{far.map(ship)}</ul>}
        <ul className="roads-row is-near">
          <li>
            <button
              type="button"
              className="roads-ship"
              aria-pressed={told === 'own'}
              onClick={() => setTold(told === 'own' ? undefined : 'own')}
            >
              <ShipAfloat type={game.ship.type} isOwn isSailing={portId === undefined} phase={2.5} />
              <span className="roads-plate is-own">
                <b>«{game.captain.shipName}»</b>
                <span>твій корабель</span>
              </span>
            </button>
          </li>
          {near.map(ship)}
          {convoys.length < limit && (
            <li>
              <button
                type="button"
                className="roads-ship is-berth"
                aria-pressed={told === 'berth'}
                onClick={() => setTold(told === 'berth' ? undefined : 'berth')}
              >
                <ShipAfloat type="fluyt" phase={4} />
                <span className="roads-plate">
                  <b>Вільне місце</b>
                  <span>
                    зайнято {convoys.length} з {limit}
                  </span>
                </span>
              </button>
            </li>
          )}
        </ul>
      </div>
      <p className="roads-told" aria-live="polite">
        {told === 'own'
          ? `${own.name} під твоєю командою. Трюм ${formatAmount(cargoLoad(game.player))} з ${formatAmount(game.player.holdCapacity)}, корпус ${Math.round((game.ship.hull / own.hull) * 100)}%, гармат ${game.ship.cannons} з ${own.gunPorts}.`
          : told === 'berth' || convoys.length === 0
            ? 'Купи на верфі ще один корабель «для конвою», найми в таверні капітана й дай йому маршрут: він возитиме товари сам.'
            : 'Торкни корабель, щоб підпливти до нього й дати наказ капітанові.'}
      </p>
    </section>
  )
}

const FleetShip = ({
  game,
  convoy,
  phase,
  onPick,
}: {
  game: GameState
  convoy: Convoy
  phase: number
  onPick: () => void
}) => {
  const trouble = troubleOf(convoy)
  const month = recentProfit(convoy, game.day, PROFIT_DAYS)
  return (
    <li>
      <button type="button" className="roads-ship" onClick={onPick}>
        <ShipAfloat type={convoy.ship.type} isSailing={convoy.course !== undefined} phase={phase} />
        <span className="roads-plate">
          <b>«{convoy.name}»</b>
          <span>{placeOf(convoy, game.estate.perks)}</span>
        </span>
        {trouble ? (
          <span className="roads-flag is-trouble">{trouble}</span>
        ) : (
          month !== 0 && (
            <span
              className={`roads-flag ${month > 0 ? 'is-gain' : 'is-loss'}`}
              title={`Прибуток за ${PROFIT_DAYS} днів`}
            >
              {formatSignedDucats(month)}
            </span>
          )
        )}
      </button>
    </li>
  )
}
