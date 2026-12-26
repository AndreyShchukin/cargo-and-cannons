import { PORTS, type PortId } from '../../data/ports.ts'
import { SHIP_TYPES, SHIPYARD_TYPES, type ShipTypeId } from '../../data/ships.ts'
import { buildDays } from '../../engine/shipyard.ts'
import type { GameState } from '../../state/game.ts'
import { ShipAfloat } from '../fleet/ShipAfloat.tsx'
import { formatAmount, formatDays } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { ActionButton, type Action } from '../ShipCatalog.tsx'
import { INK_BUTTON } from '../theme.ts'
import { DockedShip } from './DockedShip.tsx'
import './dock.css'

type ForSaleProps = {
  game: GameState
  portId: PortId
  /** Opens the yard's book of ships, at one kind if she was touched. */
  onOpen: (type?: ShipTypeId) => void
}

/** Ships the yard has ready, riding at its quay, and the book of those it builds. */
export const ForSale = ({ game, portId, onOpen }: ForSaleProps) => {
  const { stock } = game.yards[portId]
  const built: readonly ShipTypeId[] = SHIPYARD_TYPES[portId]
  return (
    <section className="roads is-berths" aria-label="Кораблі верфі">
      <div className="roads-water yard-quay">
        <h3>Кораблі верфі</h3>
        {stock.length > 0 ? (
          <ul className="roads-row is-near">
            {stock.map((type, index) => (
              <li key={`${type}-${index}`}>
                <button type="button" className="roads-ship" onClick={() => onOpen(type)}>
                  <ShipAfloat type={type} phase={index} />
                  <span className="roads-plate">
                    <b>{SHIP_TYPES[type].name}</b>
                    <span>
                      <Coin className="inline h-3.5 w-3.5 align-[-2px]" />{' '}
                      {formatAmount(SHIP_TYPES[type].price)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="yard-bare">
            {built.length > 0
              ? 'Готових зараз немає, але можна замовити.'
              : 'Тут лише лагодять кораблі: своїх стапелів ця верф не має.'}
          </p>
        )}
      </div>
      {built.length > 0 && (
        <div className="roads-told yard-book">
          <span>{stock.length > 0 ? 'Торкни корабель, щоб оглянути.' : 'Креслення в майстра.'}</span>
          <button type="button" className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`} onClick={() => onOpen()}>
            Креслення: {built.length}
          </button>
        </div>
      )}
    </section>
  )
}

type OnStocksProps = { game: GameState; portId: PortId; collect: Action; toFleet: Action }

/** The ship the player ordered, growing on the stocks from her keel up. */
export const OnStocks = ({ game, portId, collect, toFleet }: OnStocksProps) => {
  const { order } = game
  if (!order) return null
  const spec = SHIP_TYPES[order.type]
  const daysLeft = Math.max(0, order.readyDay - game.day)
  const isHere = order.portId === portId
  // A keel is laid the day she is ordered.
  const built = Math.max(0.12, 1 - daysLeft / buildDays(order.type))
  return (
    <section className="stocks" aria-label="Твоє замовлення">
      <div className="stocks-view">
        <DockedShip type={order.type} built={built} />
        <p className="roads-plate">
          <b>{spec.name}</b>
          <span>{daysLeft > 0 ? `ще ${formatDays(daysLeft)}` : 'готова'}</span>
        </p>
      </div>
      <div className="stocks-words">
        <p>
          <b>Твоє замовлення, верф {PORTS[order.portId].name}.</b>{' '}
          {daysLeft > 0 ? `Буде готова на день ${order.readyDay}.` : 'Готова й чекає на тебе.'} Сплачено{' '}
          {formatAmount(order.paid)} з {formatAmount(spec.price)}.
          {!isHere && ' Забрати можна лише там, де будують.'}
        </p>
        {isHere && daysLeft === 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ActionButton action={collect} />
            <ActionButton isSecondary action={toFleet} />
          </div>
        )}
      </div>
    </section>
  )
}
