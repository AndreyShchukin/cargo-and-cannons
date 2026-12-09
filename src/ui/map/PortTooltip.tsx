import { GOOD_IDS, GOODS } from '../../data/goods.ts'
import { workshopsIn } from '../../data/workshops.ts'
import { dailyOutput, daysOfInputLeft, ownsWorkshop, warehouseIn } from '../../engine/production.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import { dockedPort, planVoyage, toPort, type GameState } from '../../state/game.ts'
import { formatAmount, formatDays } from '../format.ts'

type PortTooltipProps = { game: GameState; portId: PortId }

const goodNames = (ids: readonly (keyof typeof GOODS)[]): string =>
  ids.map((id) => GOODS[id].name.toLowerCase()).join(', ')

/** Quick facts about a port, shown while the pointer is over it. */
export const PortTooltip = ({ game, portId }: PortTooltipProps) => {
  const port = PORTS[portId]
  const isHere = dockedPort(game) === portId
  const voyage = planVoyage(game, toPort(portId))
  const sighting = game.seenMarkets[portId]
  return (
    <div className="flex flex-col gap-1 font-serif">
      <p className="text-base font-bold text-stone-900">{port.name}</p>
      <p>
        {voyage
          ? `${formatDays(voyage.days)} у морі, ${formatAmount(voyage.path.distance)} миль`
          : isHere
            ? 'Твій корабель тут'
            : 'Шляху морем немає'}
      </p>
      <p>
        <span className="text-stone-500">Дешево: </span>
        {goodNames(port.produces)}
      </p>
      <p>
        <span className="text-stone-500">Дорого: </span>
        {goodNames(port.consumes)}
      </p>
      <WorkshopLines game={game} portId={portId} />
      {!isHere && (
        <p className="text-stone-500 italic">
          {sighting
            ? `Ціни бачив ${game.day === sighting.day ? 'сьогодні' : `${formatDays(game.day - sighting.day)} тому`}`
            : 'Ще не був тут'}
        </p>
      )}
    </div>
  )
}

/** The player's workshops in this port and what lies in their warehouse. */
const WorkshopLines = ({ game, portId }: PortTooltipProps) => {
  const warehouse = warehouseIn(game.estate, portId)
  if (!warehouse) return null
  const owned = workshopsIn(portId).filter((workshop) => ownsWorkshop(game.estate, workshop.id))
  const stored = GOOD_IDS.filter((goodId) => warehouse[goodId].quantity > 0)
  return (
    <div className="border-t border-amber-900/30 pt-1">
      {owned.map((workshop) => (
        <p key={workshop.id}>
          <span className="font-semibold">{workshop.name}</span>
          {dailyOutput(workshop, warehouse) > 0
            ? `: працює ще ${formatDays(daysOfInputLeft(workshop, warehouse))}`
            : ': простоює, немає сировини'}
        </p>
      ))}
      <p>
        <span className="text-stone-500">На складі: </span>
        {stored.length === 0
          ? 'порожньо'
          : stored
              .map(
                (goodId) =>
                  `${GOODS[goodId].name.toLowerCase()} ${formatAmount(warehouse[goodId].quantity)}`,
              )
              .join(', ')}
      </p>
    </div>
  )
}
