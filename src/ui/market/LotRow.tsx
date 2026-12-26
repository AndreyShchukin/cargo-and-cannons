import type { MouseEvent, PointerEvent } from 'react'
import type { GoodId } from '../../data/goods.ts'
import { formatAmount } from '../format.ts'
import { LotArt } from './LotArt.tsx'
import { LOT_NAMES } from './lotNames.ts'
import type { Lot } from './marketRules.ts'

export type LotHandlers = {
  onPointerDown: (event: PointerEvent) => void
  onClick: (event: MouseEvent) => void
}

type LotRowProps = {
  lots: readonly Lot[]
  goodId: GoodId
  verb: string
  /** What the lot adds to the sum; nothing when it only goes back where it came from. */
  priceOf?: (size: number) => number | undefined
  propsFor: (lot: Lot) => LotHandlers
  empty: string
}

/** The lots standing on one side, each to be tapped or dragged. */
export const LotRow = ({ lots, goodId, verb, priceOf, propsFor, empty }: LotRowProps) => (
  <div className="haggle-lots">
    {lots.length === 0 && <p className="haggle-empty">{empty}</p>}
    {lots.map((lot) => {
      const price = priceOf?.(lot.size)
      return (
        <button
          key={lot.kind}
          type="button"
          className={`haggle-lot is-${lot.kind}`}
          aria-label={`${verb}: ${LOT_NAMES[lot.kind](lot.size)}${price === undefined ? '' : `, ${formatAmount(price)} дукатів`}`}
          {...propsFor(lot)}
        >
          <LotArt kind={lot.kind} goodId={goodId} className={`lot-${lot.kind}`} />
          <span className="haggle-lot-tag">{lot.kind === 'all' ? `усе ${formatAmount(lot.size)}` : lot.size}</span>
        </button>
      )
    })}
  </div>
)
