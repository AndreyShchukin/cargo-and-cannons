import { PORTS, type PortId } from '../../data/ports.ts'
import { ambergrisPrice, bestAmbergrisPort } from '../../engine/whale.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { SEAL_BUTTON } from '../theme.ts'
import { AmbergrisArt } from './AmbergrisArt.tsx'

type AmbergrisSaleProps = { game: GameState; portId: PortId; onSell: () => void }

/** The apothecary at the market, who comes out only for a captain with ambergris. */
export const AmbergrisSale = ({ game, portId, onSell }: AmbergrisSaleProps) => {
  const pounds = game.ambergris ?? 0
  if (pounds === 0) return null
  const price = ambergrisPrice(portId)
  const best = bestAmbergrisPort(game.career.ports ?? [])
  return (
    <section
      aria-label={`Аптекар: ${PORTS[portId].name}`}
      className="flex gap-3 rounded-md border border-amber-900/30 bg-[#efe1bd]/60 p-3"
    >
      <AmbergrisArt className="h-16 w-16 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="font-serif text-lg font-semibold text-stone-900">Аптекар</h3>
        <p className="font-sans text-sm text-stone-700">
          Амбри в каюті: <strong className="text-stone-900">{formatAmount(pounds)}</strong> фунтів,
          тут дають {formatDucats(price)} за фунт.{' '}
          {best === portId && 'З відомих тобі портів тут платять найбільше.'}
          {best &&
            best !== portId &&
            ambergrisPrice(best) > price &&
            `Найдорожче з відомих портів: ${PORTS[best].name}, ${formatDucats(ambergrisPrice(best))}.`}
        </p>
        <button
          type="button"
          onClick={onSell}
          className={`${SEAL_BUTTON} min-h-11 self-start whitespace-nowrap`}
        >
          Продати за {formatDucats(pounds * price)}
        </button>
      </div>
    </section>
  )
}
