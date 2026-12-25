import { GOODS } from '../../data/goods.ts'
import { PORTS } from '../../data/ports.ts'
import type { BarOffer } from '../../state/bar.ts'
import { formatAmount, formatDays, formatDucats } from '../format.ts'

/** The terms of the guest's offer in plain figures, all of them known before paying. */
export const DealerNews = ({ offer, day }: { offer: BarOffer; day: number }) => (
  <div className="rounded border border-amber-900/25 bg-[#efe1bd]/60 px-3 py-2 text-sm text-stone-700">
    <Terms offer={offer} day={day} />
    <p className="mt-1 text-[13px] text-stone-600">
      {offer.until > day ? `Чекатиме ще ${formatDays(offer.until - day)}.` : 'Завтра його тут не буде.'}
    </p>
  </div>
)

const Terms = ({ offer, day }: { offer: BarOffer; day: number }) => {
  switch (offer.kind) {
    case 'tip':
      return (
        <>
          <p className="font-semibold text-stone-900">Де скоро злетить ціна</p>
          <p>
            Порт за {formatDays(offer.days)} ходу, почнеться за {formatDays(offer.tip.from - day)}.{' '}
            {offer.isSoldHere ? 'Потрібний товар продають тут.' : 'Потрібного товару тут немає.'}
          </p>
          <p>Звістка правдива і залишиться в «Дорученнях» на карті.</p>
        </>
      )
    case 'wager':
      return (
        <>
          <p className="font-semibold text-stone-900">
            {PORTS[offer.wager.portId].name} до дня {offer.wager.by}
          </p>
          <p>
            Прямий шлях {formatDays(offer.days)}, у тебе {formatDays(offer.wager.by - day)}.
          </p>
          <p>
            Встигнеш, забереш у тамтешнього господаря {formatDucats(offer.wager.win)}. Ні, застава
            пропала.
          </p>
        </>
      )
    case 'lot': {
      const { goodId, units, marketPrice, price, outlet } = offer
      return (
        <>
          <p className="font-semibold text-stone-900">
            {GOODS[goodId].name} × {formatAmount(units)}
          </p>
          <p>
            На ринку стільки коштує {formatDucats(marketPrice)}. Тут дешевше на{' '}
            {formatAmount(marketPrice - price)}.
          </p>
          {outlet && (
            <p>
              {PORTS[outlet.portId].name}, {formatDays(outlet.days)}: дадуть{' '}
              {formatDucats(outlet.revenue)}.
            </p>
          )}
        </>
      )
    }
  }
}
