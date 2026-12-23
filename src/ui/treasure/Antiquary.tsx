import { PORTS, type PortId } from '../../data/ports.ts'
import { RELIC_IDS, RELICS, type RelicId } from '../../data/relics.ts'
import { bestRelicPort, relicPrice } from '../../engine/relics.ts'
import { dockedPort, type GameState } from '../../state/game.ts'
import { formatDucats } from '../format.ts'
import { SEAL_BUTTON } from '../theme.ts'
import { RelicArt } from './RelicArt.tsx'

type RelicSaleProps = { game: GameState; id: RelicId; onSell: () => void }

/** A spare relic: what it fetches here, and where the captain has seen it fetch more. */
export const RelicSale = ({ game, id, onSell }: RelicSaleProps) => {
  const count = (game.spareRelics ?? []).filter((each) => each === id).length
  if (count === 0) return null
  const here = dockedPort(game)
  const price = here && relicPrice(id, here)
  return (
    <div className="flex flex-col items-start gap-2 rounded border border-amber-900/30 bg-[#fbf5e4] p-3 font-sans text-sm text-stone-700">
      <p>
        Зайвих: <strong className="text-stone-900">{count}</strong>.{' '}
        {!price && 'Продати можна антиквару в будь-якому порту. '}
        <BestPort game={game} id={id} />
      </p>
      {price && (
        <button
          type="button"
          onClick={onSell}
          className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
        >
          Продати за {formatDucats(price)}
        </button>
      )}
    </div>
  )
}

/** Only the ports the captain has called at: how the others pay is for him to find out. */
const BestPort = ({ game, id }: { game: GameState; id: RelicId }) => {
  const here = dockedPort(game)
  const best = bestRelicPort(id, game.career.ports ?? [])
  if (!best) return null
  if (best.portId === here) return <>З відомих тобі портів тут платять найбільше.</>
  return (
    <>
      Найдорожче з відомих портів: {PORTS[best.portId].name}, {formatDucats(best.price)}.
    </>
  )
}

type AntiquaryProps = { game: GameState; portId: PortId; onSell: (relic: RelicId) => void }

/** The antiquary at the market, who comes out only for a captain with a relic to spare. */
export const Antiquary = ({ game, portId, onSell }: AntiquaryProps) => {
  const spares = RELIC_IDS.filter((id) => game.spareRelics?.includes(id))
  if (spares.length === 0) return null
  return (
    <section
      aria-label={`Антиквар: ${PORTS[portId].name}`}
      className="flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#efe1bd]/60 p-3"
    >
      <h3 className="font-serif text-lg font-semibold text-stone-900">Антиквар</h3>
      <ul className="grid gap-2 md:grid-cols-2 short:grid-cols-2">
        {spares.map((id) => (
          <li key={id} className="flex gap-3">
            <RelicArt id={id} className="h-16 w-16 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h4 className="font-serif font-semibold text-stone-900">{RELICS[id].name}</h4>
              <RelicSale game={game} id={id} onSell={() => onSell(id)} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
