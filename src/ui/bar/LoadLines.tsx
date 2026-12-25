import { GOODS } from '../../data/goods.ts'
import type { Load } from '../../state/bar.ts'
import { formatAmount, formatDucats, formatSignedDucats } from '../format.ts'
import { GAIN_TEXT } from '../theme.ts'

/** A load's reckoning: what to buy, for how much, and what is left after wages and upkeep. */
export const LoadLines = ({ load }: { load: Load }) => (
  <>
    <p className="tabular-nums">
      <b className="font-semibold text-stone-900">
        {GOODS[load.goodId].name} × {formatAmount(load.units)}
      </b>
      : купити за {formatAmount(load.cost)}, продати за {formatDucats(load.revenue)}
    </p>
    <p className={`font-bold tabular-nums ${GAIN_TEXT}`}>
      ≈ {formatSignedDucats(load.net)} після витрат у дорозі
    </p>
  </>
)
