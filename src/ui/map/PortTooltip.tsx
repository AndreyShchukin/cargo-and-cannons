import { GOODS } from '../../data/goods.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import { planVoyage, type GameState } from '../../state/game.ts'
import { formatAmount, formatDays } from '../format.ts'

type PortTooltipProps = { game: GameState; portId: PortId }

const goodNames = (ids: readonly (keyof typeof GOODS)[]): string =>
  ids.map((id) => GOODS[id].name.toLowerCase()).join(', ')

/** Quick facts about a port, shown while the pointer is over it. */
export const PortTooltip = ({ game, portId }: PortTooltipProps) => {
  const port = PORTS[portId]
  const isHere = portId === game.portId
  const voyage = isHere ? undefined : planVoyage(game, portId)
  const sighting = game.seenMarkets[portId]
  return (
    <div className="flex flex-col gap-1 font-serif">
      <p className="text-base font-bold text-stone-900">{port.name}</p>
      <p>
        {voyage
          ? `${formatDays(voyage.days)} у морі, ${formatAmount(voyage.route.distance)} миль`
          : 'Твій корабель тут'}
      </p>
      <p>
        <span className="text-stone-500">Дешево: </span>
        {goodNames(port.produces)}
      </p>
      <p>
        <span className="text-stone-500">Дорого: </span>
        {goodNames(port.consumes)}
      </p>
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
