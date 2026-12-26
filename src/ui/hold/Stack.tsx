import { memo, type ButtonHTMLAttributes } from 'react'
import { GOODS, type GoodId } from '../../data/goods.ts'
import { formatAmount } from '../format.ts'
import { GoodDrawing } from '../GoodIcon.tsx'
import { heapOf } from './stackRules.ts'

/** The pile itself, without a button round it. */
export const HeapArt = memo(({ goodId, quantity }: { goodId: GoodId; quantity: number }) => {
  const { width, height, pieces } = heapOf(quantity)
  return (
    <svg
      viewBox={`-4 0 ${width + 8} ${height + 6}`}
      aria-hidden="true"
      className="stack-art"
      style={{ width: `${(width + 8) * 0.92}px` }}
    >
      <path d={`M-2 ${height - 2}H${width + 2}V${height + 5}H-2Z`} fill="#8d5829" stroke="#1d0f06" strokeWidth="1.6" />
      {pieces.map(({ x, y }) => (
        <GoodDrawing key={`${x}/${y}`} goodId={goodId} transform={`translate(${x} ${y})`} />
      ))}
    </svg>
  )
})

type StackProps = {
  goodId: GoodId
  quantity: number
  /** Units of it bought from smugglers. */
  smuggled?: number | undefined
  isPicked: boolean
} & Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'onPointerDown' | 'disabled'>

/** One good piled up in the hold or the storehouse; the more of it, the higher the pile. */
export const Stack = ({ goodId, quantity, smuggled = 0, isPicked, ...button }: StackProps) => {
  const { name } = GOODS[goodId]
  const contraband = smuggled > 0 ? `Контрабанда · ${formatAmount(smuggled)} од.` : undefined
  return (
    <button
      type="button"
      className={`stack ${quantity === 0 ? 'is-none' : ''}`}
      aria-pressed={isPicked}
      aria-label={[`${name}, ${formatAmount(quantity)} од.`, contraband].filter(Boolean).join('. ')}
      title={contraband}
      {...button}
    >
      {/* Drawn anew when the amount changes, so that the pile gives a jolt. */}
      <span key={quantity} className="stack-heap">
        <HeapArt goodId={goodId} quantity={quantity} />
      </span>
      {contraband && <span className="stack-smuggled" aria-hidden="true">контрабанда</span>}
      <span className="stack-plate">
        <b>{formatAmount(quantity)}</b>
        <span>{name}</span>
      </span>
    </button>
  )
}
