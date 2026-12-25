import type { GoodId } from '../../data/goods.ts'
import { TenCrate } from '../chandlery/SupplyArt.tsx'
import { GoodDrawing } from '../GoodIcon.tsx'
import type { LotKind } from './marketRules.ts'

const INK = '#2a180c'

/** A two-wheeled cart loaded high: a hundred. */
const Cart = ({ goodId }: { goodId: GoodId }) => (
  <>
    <path d="M118 62L158 48" stroke={INK} strokeWidth="7" strokeLinecap="round" />
    <path d="M118 62L158 48" stroke="#a8743e" strokeWidth="4" strokeLinecap="round" />
    {[
      [14, 10],
      [46, 6],
      [78, 10],
      [30, -4],
      [62, -4],
    ].map(([x, y]) => (
      <GoodDrawing key={x} goodId={goodId} transform={`translate(${x} ${y}) scale(.9)`} />
    ))}
    <g stroke={INK} strokeWidth="2">
      <path d="M6 48H128L120 78H14Z" fill="#a8743e" />
      <path d="M10 62H124" fill="none" strokeWidth="1.4" />
      <path d="M12 46V78M122 46V78" fill="none" stroke="#5b3a1a" strokeWidth="5" />
      <circle cx="66" cy="82" r="23" fill="none" stroke="#5b3a1a" strokeWidth="6" />
      <path d="M66 60V104M44 82H88M50 66L82 98M82 66L50 98" stroke="#7a4a22" strokeWidth="3.4" />
      <circle cx="66" cy="82" r="6" fill="#4d4a45" />
    </g>
  </>
)

/** A cargo net on the crane's hook: all there is. */
const Net = ({ goodId }: { goodId: GoodId }) => (
  <>
    <path d="M60 0V14" stroke="#5b3a1a" strokeWidth="4" />
    <path d="M60 12Q70 16 64 24Q58 28 55 21" fill="none" stroke="#4d4a45" strokeWidth="4.5" strokeLinecap="round" />
    <path d="M60 22L18 56M60 22L102 56M60 22V44" stroke="#8a6a3c" strokeWidth="2.6" />
    {[
      [36, 26],
      [12, 48],
      [60, 48],
      [36, 54],
    ].map(([x, y]) => (
      <GoodDrawing key={`${x}`+`${y}`} goodId={goodId} transform={`translate(${x} ${y})`} />
    ))}
    <path
      d="M16 54Q10 104 60 104Q110 104 104 54M16 70Q60 92 104 70M20 86Q60 108 100 86M34 50Q30 88 48 103M86 50Q90 88 72 103M60 46V104"
      fill="none"
      stroke="#8a6a3c"
      strokeWidth="2.4"
    />
  </>
)

const BOXES = { piece: '0 0 48 48', crate: '0 0 120 104', cart: '0 -8 160 116', all: '0 0 120 108' } as const

/** One lot of a good: a piece, a crate of ten, a cart of a hundred, or a net with everything. */
export const LotArt = ({ kind, goodId, className = '' }: { kind: LotKind; goodId: GoodId; className?: string }) => (
  <svg viewBox={BOXES[kind]} aria-hidden="true" className={className}>
    {kind === 'piece' && <GoodDrawing goodId={goodId} />}
    {kind === 'crate' && (
      <TenCrate>
        <GoodDrawing goodId={goodId} />
      </TenCrate>
    )}
    {kind === 'cart' && <Cart goodId={goodId} />}
    {kind === 'all' && <Net goodId={goodId} />}
  </svg>
)
