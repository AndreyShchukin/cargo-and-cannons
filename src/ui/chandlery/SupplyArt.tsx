import type { ReactNode } from 'react'
import type { Sale } from './counterRules.ts'

type Kind = Sale['kind']

const INK = '#2a180c'

/** A small cask of ship's biscuit and salt meat. */
const Cask = () => (
  <g stroke={INK} strokeWidth="1.6">
    <path d="M9 7Q3 26 9 45H39Q45 26 39 7Z" fill="#a8703c" />
    <path d="M30 7Q35 26 30 45H39Q45 26 39 7Z" fill="#7d4d26" stroke="none" />
    <path d="M17 7Q13 26 17 45M24 7V45M31 7Q35 26 31 45" fill="none" strokeWidth="1" opacity=".55" />
    <path d="M7 14H41V19H6ZM6 33H42L41 38H7Z" fill="#4d4a45" strokeWidth="1.1" />
    <ellipse cx="24" cy="7.5" rx="15" ry="4.5" fill="#d2a066" />
    <path d="M13 24Q12 28 13 31" stroke="#e8bd84" strokeWidth="2" fill="none" />
  </g>
)

/** A surgeon's box, lid up, with stoppered flasks inside. */
const MedicineBox = () => (
  <g stroke={INK} strokeWidth="1.6">
    <path d="M6 22L9 6H39L42 22Z" fill="#6b4224" />
    <path d="M11 20L13 9H35L37 20Z" fill="#8f5a34" strokeWidth="1" />
    <path d="M12 25V16Q12 13 14 13V10H18V13Q20 13 20 16V25Z" fill="#8a3a1e" strokeWidth="1.2" />
    <path d="M21 25V14Q21 12 23 12V8H26V12Q28 12 28 14V25Z" fill="#6f7f4a" strokeWidth="1.2" />
    <path d="M29 25V17Q29 14 31 14V11H35V14Q37 14 37 17V25Z" fill="#c79a3e" strokeWidth="1.2" />
    <path d="M5 23H43V45H5Z" fill="#94602f" />
    <path d="M5 38H43V45H5Z" fill="#7a4a22" stroke="none" />
    <circle cx="24" cy="34" r="7" fill="#f0e4c4" strokeWidth="1.1" />
    <path d="M24 29.500V38.500M19.5 34H28.5" stroke="#8a3a1e" strokeWidth="2.6" />
  </g>
)

/** A ball with its linen bag of powder: one charge. */
const Charge = () => (
  <g stroke={INK} strokeWidth="1.6">
    <path d="M20 45Q16 28 24 21L22 14Q28 10 34 14L32 21Q42 28 39 45Z" fill="#dccba0" />
    <path d="M33 22Q38 32 34 45H39Q42 28 32 21Z" fill="#b89f6c" stroke="none" />
    <path d="M23 21Q28 24 33 21" fill="none" stroke="#7a4a22" strokeWidth="2.6" />
    <circle cx="16" cy="34" r="11" fill="#3b3a3a" />
    <path d="M9 32Q10 26 16 25" fill="none" stroke="#97938a" strokeWidth="2.4" strokeLinecap="round" />
  </g>
)

const PIECES = { provisions: Cask, medicine: MedicineBox, charges: Charge } as const satisfies Record<
  Kind,
  () => ReactNode
>

/** One piece of a supply, as it stands on the counter. */
export const PieceArt = ({ kind, className = '' }: { kind: Kind; className?: string }) => {
  const Piece = PIECES[kind]
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <Piece />
    </svg>
  )
}

/** A slatted crate of ten, the goods showing over its edge. */
export const CrateArt = ({ kind, className = '' }: { kind: Kind; className?: string }) => {
  const Piece = PIECES[kind]
  return (
    <svg viewBox="0 0 120 104" aria-hidden="true" className={className}>
      <TenCrate>
        <Piece />
      </TenCrate>
    </svg>
  )
}

/** The crate itself, 120 by 104; the one piece handed in shows three times over its edge. */
export const TenCrate = ({ children }: { children: ReactNode }) => (
  <>
      <path d="M12 34L20 24H100L108 34Z" fill="#3a2010" stroke={INK} strokeWidth="2" />
      {[10, 36, 62].map((x) => (
        <g key={x} transform={`translate(${x} 1)`}>
          {children}
        </g>
      ))}
      <g stroke={INK} strokeWidth="2">
        <path d="M8 34H112V100H8Z" fill="#4a2a14" />
        <path d="M8 34H112V53H8ZM8 57H112V77H8ZM8 81H112V100H8Z" fill="#b98247" />
        <path d="M8 34H22V100H8ZM98 34H112V100H98Z" fill="#cf9a5b" />
      </g>
      <path
        d="M28 41Q56 38 92 42M30 48Q60 46 90 48M28 88Q60 85 92 89M30 94Q64 92 88 94"
        fill="none"
        stroke="#7d4d26"
        strokeWidth="1.4"
        opacity=".7"
      />
      <g fill="#3a2010">
        {[43, 67, 91].map((y) => (
          <g key={y}>
            <circle cx="15" cy={y} r="2" />
            <circle cx="105" cy={y} r="2" />
          </g>
        ))}
      </g>
      <text
        x="60"
        y="79"
        textAnchor="middle"
        fontSize="34"
        fontWeight="700"
        fontFamily="Georgia, serif"
        fill="#2a180c"
        stroke="#cf9a5b"
        strokeWidth="5"
        paintOrder="stroke"
      >
        10
      </text>
  </>
)
