import type { EndingId } from '../../../data/endings.ts'

const WAVE = 'M0 0Q8 -3 15 0T30 0V17Q22 20 15 17T0 17Z'

/** Cloth of each flag, and its darker foot. */
const CLOTH: Record<Exclude<EndingId, 'ghost'>, { cloth: string; foot: string }> = {
  free: { cloth: '#3f5566', foot: '#2a3a48' },
  governor: { cloth: '#eee4cc', foot: '#d3c5a2' },
  pirate: { cloth: '#2b2526', foot: '#1d1819' },
}

/** A flag as it flies, thirty units wide; its corner at the pole is the origin. */
export const Flag = ({ kind }: { kind: Exclude<EndingId, 'ghost'> }) => {
  const { cloth, foot } = CLOTH[kind]
  return (
    <g>
      <path d={WAVE} fill={cloth} />
      <path d="M0 14Q8 11 15 14T30 14V17Q22 20 15 17T0 17Z" fill={foot} />
      {kind === 'free' && (
        <path
          d="M11.5 12.5Q12.8 10 13 7.5Q15 3.5 17 7.5Q17.2 10 18.5 12.5ZM15 12.6a1.1 1.1 0 1 0 .01 0Z"
          fill="#dcb45c"
        />
      )}
      {kind === 'governor' && <path d="M3 2L27 16M27 2L3 16" stroke="#8a3428" strokeWidth="2.6" />}
      {kind === 'pirate' && (
        <>
          <path d="M11 8l8 6M19 8l-8 6" stroke="#d8ccb0" strokeWidth="1.3" />
          <circle cx="15" cy="7" r="2.6" fill="#d8ccb0" />
        </>
      )}
    </g>
  )
}

/** The black flag, folded on the parapet. */
export const FoldedFlag = () => (
  <g>
    <path d="M-62 0L-56 -26Q0 -40 56 -26L62 0Q0 10 -62 0Z" fill="#2b2526" />
    <path d="M-56 -26Q0 -40 56 -26L50 -40Q0 -54 -50 -40Z" fill="#3f3738" />
    <path d="M-10 -20l20 14M10 -20l-20 14" stroke="#d8ccb0" strokeWidth="3" />
    <circle cy="-22" r="6" fill="#d8ccb0" />
  </g>
)

/** The free city's flag, folded and waiting beside the pole. */
export const FoldedBell = () => (
  <g>
    <path d="M-62 0L-56 -26Q0 -40 56 -26L62 0Q0 10 -62 0Z" fill="#3f5566" />
    <path d="M-56 -26Q0 -40 56 -26L50 -40Q0 -54 -50 -40Z" fill="#54697a" />
    <path d="M-9 -6Q-6 -11 -5 -18Q0 -28 5 -18Q6 -11 9 -6ZM0 -5a3 3 0 1 0 .01 0Z" fill="#dcb45c" />
  </g>
)

/** The lighthouse's own lantern, brought up to the tower: burning, or just put out. */
export const Lantern = ({ isOut }: { isOut: boolean }) => (
  <g transform="scale(1.5)">
    <path d="M-14 -44Q0 -72 14 -44" fill="none" stroke="#2a1c10" strokeWidth="4" />
    <path d="M-20 -44H20L14 -54H-14Z" fill="#4a3524" />
    <rect
      x="-16"
      y="-44"
      width="32"
      height="38"
      fill={isOut ? '#8fa0a0' : '#f2d694'}
      opacity=".85"
    />
    {isOut ? (
      <path d="M0 -14q-6 -10 2 -18q6 -8 0 -16" fill="none" stroke="#e8e2d4" strokeWidth="2.5" />
    ) : (
      <path d="M-6 -8Q-8 -20 0 -32Q8 -20 6 -8Z" fill="#e0912f" />
    )}
    <path d="M-16 -44V-6M16 -44V-6M0 -44V-6" stroke="#3a2818" strokeWidth="3" />
    <rect x="-21" y="-7" width="42" height="8" fill="#4a3524" />
  </g>
)
