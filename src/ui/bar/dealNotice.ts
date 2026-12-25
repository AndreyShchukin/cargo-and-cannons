import { GOODS } from '../../data/goods.ts'
import { PORTS, portTo } from '../../data/ports.ts'
import type { BarOffer } from '../../state/bar.ts'

/** What the game says once the deal is done. */
export const dealNotice = (offer: BarOffer, received = 0): string => {
  switch (offer.kind) {
    case 'tip': {
      const { portId, goodId, from, until } = offer.tip
      return `${PORTS[portId].name}: з дня ${from} до дня ${until} бракуватиме товару «${GOODS[goodId].name}». Записано в «Дорученнях».`
    }
    case 'wager':
      return `Заклад прийнято: дістанься ${portTo(offer.wager.portId)} до дня ${offer.wager.by}.`
    case 'lot':
      return offer.isDamp
        ? `Частина товару підмокла. У трюм пішло ${received} з ${offer.units} од.: ${GOODS[offer.goodId].name}.`
        : `У трюмі ${received} од.: ${GOODS[offer.goodId].name}.`
  }
}
