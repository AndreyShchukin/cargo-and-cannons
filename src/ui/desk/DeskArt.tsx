import { memo } from 'react'
import { coinColumns } from './deskView.ts'

const INK = '#1d0f06'

/** The account book lying open, a quill across it. */
export const BookArt = () => (
  <svg viewBox="0 0 130 96" aria-hidden="true" className="desk-art">
    <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
      <path d="M6 20L64 26L124 20L128 84L65 91L2 84Z" fill="#6b3a1c" />
      <path d="M10 17Q38 10 64 22L65 85Q36 74 7 81Z" fill="#fbf3dc" />
      <path d="M120 17Q92 10 64 22L65 85Q94 74 123 81Z" fill="#f2e4bf" />
    </g>
    <g stroke="#8a6a44" strokeWidth="1.5" fill="none">
      {[0, 1, 2, 3, 4].map((line) => (
        <path
          key={line}
          d={`M16 ${28 + line * 10}Q36 ${23 + line * 10} 44 ${27 + line * 10}M50 ${29 + line * 10}l8 2M74 ${31 + line * 10}Q90 ${24 + line * 10} 100 ${27 + line * 10}M106 ${27 + line * 10}l9 0`}
        />
      ))}
    </g>
    <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
      <path d="M78 74Q92 40 122 6Q126 24 114 40Q100 58 82 68Z" fill="#d8d2c0" />
      <path d="M72 80Q92 44 120 10" fill="none" />
    </g>
  </svg>
)

/** Coins in columns; the more money, the more of them. */
const Columns = ({ amount, x, y }: { amount: number; x: number; y: number }) => {
  const columns = coinColumns(amount)
  return (
    <g stroke="#5a3d10" strokeWidth="1">
      {columns.flatMap((coins, column) =>
        Array.from({ length: coins }, (_, coin) => (
          <ellipse
            key={`${column}/${coin}`}
            cx={x + (column - (columns.length - 1) / 2) * 13}
            cy={y - coin * 3.4}
            rx="7"
            ry="2.8"
            fill={coin === coins - 1 ? '#f0cc74' : '#c99a3b'}
          />
        )),
      )}
    </g>
  )
}

/** A day's money weighed: what goes out on the left, what comes in on the right. */
export const ScalesArt = ({ lean, costs, income }: { lean: number; costs: number; income: number }) => {
  const drop = lean * 11
  const pans = [
    { x: 27, y: 58 - drop, amount: costs },
    { x: 103, y: 58 + drop, amount: income },
  ]
  return (
    <svg viewBox="0 0 130 96" aria-hidden="true" className="desk-art">
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
        <path d="M40 90Q65 78 90 90Z" fill="#8a6420" />
        <path d="M62 14H68V84H62Z" fill="#c99a3b" />
        <path d={`M27 ${20 - drop}Q65 10 103 ${20 + drop}`} fill="none" stroke="#5a3d10" strokeWidth="5" />
        <path d={`M27 ${20 - drop}Q65 10 103 ${20 + drop}`} fill="none" stroke="#d9a94a" strokeWidth="2.6" />
        <circle cx="65" cy="13" r="5" fill="#d9a94a" />
      </g>
      {pans.map(({ x, y, amount }) => (
        <g key={x} strokeLinejoin="round">
          <path
            d={`M${x} ${y - 38}L${x - 22} ${y}M${x} ${y - 38}L${x + 22} ${y}`}
            stroke={INK}
            strokeWidth="1.2"
          />
          <Columns amount={amount} x={x} y={y} />
          <path
            d={`M${x - 24} ${y}H${x + 24}Q${x + 14} ${y + 12} ${x} ${y + 12}Q${x - 14} ${y + 12} ${x - 24} ${y}Z`}
            fill="#c99a3b"
            stroke={INK}
            strokeWidth="1.8"
          />
        </g>
      ))}
    </svg>
  )
}

/** The money chest, its lid up. */
export const MoneyChestArt = ({ amount }: { amount: number }) => (
  <svg viewBox="0 0 130 96" aria-hidden="true" className="desk-art">
    <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
      <path d="M20 44Q18 8 38 6H92Q112 8 110 44Z" fill="#6b3a1c" />
      <path d="M28 44Q27 16 42 14H88Q103 16 102 44Z" fill="#3a2010" />
    </g>
    <g transform="translate(0 -2)">
      {[42, 65, 88].map((x) => (
        <Columns key={x} amount={amount / 3} x={x} y={54} />
      ))}
    </g>
    <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
      <path d="M16 46H114V88H16Z" fill="#8a5a2e" />
      <path d="M16 60H114M16 74H114" stroke="#55351b" strokeWidth="1.4" />
      <path d="M26 46H36V88H26ZM94 46H104V88H94Z" fill="#8a6420" />
      <path d="M56 46H74V66Q65 72 56 66Z" fill="#c99a3b" />
      <path d="M65 54V60" strokeWidth="3" />
    </g>
  </svg>
)

/** The leather bag the magistrates' papers travel in. */
export const BagArt = () => (
  <svg viewBox="0 0 130 96" aria-hidden="true" className="desk-art">
    <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
      <path d="M34 34Q36 6 65 6Q94 6 96 34" fill="none" stroke="#3a2010" strokeWidth="6" />
      <path d="M22 32H108L114 84Q65 96 16 84Z" fill="#7a4a26" />
      <path d="M22 32H108Q106 62 65 66Q24 62 22 32Z" fill="#96602f" />
      <path d="M58 56H72V74H58Z" fill="#c99a3b" />
      <path d="M65 62V68" strokeWidth="3" />
    </g>
    <path d="M28 37Q30 57 65 60Q100 57 102 37" fill="none" stroke="#e0b878" strokeWidth="1.3" strokeDasharray="4 3" />
  </svg>
)

/** What was agreed over the bar: a mug, and a note under it. */
export const MugArt = () => (
  <svg viewBox="0 0 130 96" aria-hidden="true" className="desk-art">
    <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
      <path d="M10 54L78 44L96 86L22 92Z" fill="#fbf3dc" />
      <path d="M24 62l40 -6M28 70l30 -4" stroke="#8a6a44" strokeWidth="1.6" />
      <path d="M96 34H112Q122 36 121 50Q120 66 104 66H96" fill="none" stroke="#3a2010" strokeWidth="6" />
      <path d="M58 22H100L97 78H62Z" fill="#a8743e" />
      <path d="M59 34H99M61 66H98" stroke="#33291f" strokeWidth="4" />
      <path d="M55 22Q58 10 70 14Q80 4 90 13Q104 12 103 23Q100 30 92 26Q86 32 78 27Q68 32 62 27Q54 28 55 22Z" fill="#fbf5e4" />
    </g>
  </svg>
)

/** A sum in coins, for a plate to stand under; a debt is a dark slip instead of money. */
export const CoinHeap = memo(({ amount, isDebt = false }: { amount: number; isDebt?: boolean }) => (
  <svg viewBox="0 0 48 30" aria-hidden="true" className="coin-heap">
    {isDebt ? (
      <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
        <path d="M9 4H39V28H9Z" fill="#fbf3dc" />
        <path d="M14 10H34M14 15H30" stroke="#8a6a44" />
        <circle cx="31" cy="22" r="4.5" fill="#8a3a1e" />
      </g>
    ) : (
      <Columns amount={amount} x={24} y={25} />
    )}
  </svg>
))
