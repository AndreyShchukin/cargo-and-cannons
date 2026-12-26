import { useState } from 'react'
import type { PortId } from '../../data/ports.ts'
import { convoysOf } from '../../engine/convoys.ts'
import type { GameState } from '../../state/game.ts'
import type { ConvoyActions } from './fleetActions.ts'
import { isLyingIn, troubleOf } from './fleetText.ts'
import { ShoreDeal } from './OrderLetter.tsx'
import { ShipAfloat } from './ShipAfloat.tsx'
import './fleet.css'

type HarbourFleetProps = { game: GameState; portId: PortId; actions: ConvoyActions }

/** In the yard: the player's other ships lying in this port, to sell or pay off on the spot. */
export const HarbourFleet = ({ game, portId, actions }: HarbourFleetProps) => {
  const [picked, setPicked] = useState<string | undefined>(undefined)
  const ships = convoysOf(game.convoys).filter((convoy) => isLyingIn(convoy, portId))
  if (ships.length === 0) return null
  const chosen = ships.find(({ id }) => id === picked)
  return (
    <section className="roads is-berths" aria-label="Твої кораблі в гавані">
      <div className="roads-water">
        <h3>Твої кораблі в гавані</h3>
        <ul className="roads-row is-near">
          {ships.map((convoy, index) => (
            <li key={convoy.id}>
              <button
                type="button"
                className="roads-ship"
                aria-pressed={convoy.id === picked}
                onClick={() => setPicked(convoy.id === picked ? undefined : convoy.id)}
              >
                <ShipAfloat type={convoy.ship.type} phase={index} />
                <span className="roads-plate">
                  <b>«{convoy.name}»</b>
                  <span>{convoy.captain?.name ?? 'чекає капітана'}</span>
                </span>
                {troubleOf(convoy) && <span className="roads-flag is-trouble">{troubleOf(convoy)}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {chosen ? (
        <ShoreDeal key={chosen.id} convoy={chosen} onSettle={(kind) => actions.settle(chosen.id, kind)} />
      ) : (
        <p className="roads-told">Торкни корабель, щоб продати його або розпустити команду.</p>
      )}
    </section>
  )
}
