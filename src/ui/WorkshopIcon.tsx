import type { ReactNode } from 'react'
import type { WorkshopId } from '../data/workshops.ts'

const INK = '#2f1e0f'
const COPPER = '#b8673a'
const COPPER_LIGHT = '#dc9a62'
const STONE = '#d8c39a'
const ROOF = '#9a5a32'
const WOOD = '#8a5a2e'

const DRAWINGS = {
  distillery: (
    <>
      {/* fire under the still */}
      <path
        className="workshop-flicker"
        d="M14 58 Q16 50 19 55 Q21 47 24 54 Q27 49 28 58 Z"
        fill="#d9822b"
      />
      <path d="M8 58 H36" fill="none" strokeWidth="2" />
      {/* copper pot and its head */}
      <path d="M8 46 Q8 32 22 32 Q36 32 36 46 Q36 52 22 52 Q8 52 8 46 Z" fill={COPPER} />
      <path d="M13 40 Q16 35 22 35" fill="none" stroke={COPPER_LIGHT} strokeWidth="2" />
      <path d="M16 32 Q16 22 22 22 Q28 22 28 32 Z" fill={COPPER} />
      {/* swan neck to the worm tub */}
      <path d="M24 23 Q36 12 46 22 L46 30" fill="none" stroke={COPPER} strokeWidth="3.4" />
      <path d="M24 23 Q36 12 46 22 L46 30" fill="none" strokeWidth="0.8" />
      <path d="M38 30 Q36 44 39 52 H55 Q58 44 56 30 Z" fill={WOOD} />
      <path d="M37.4 35 H56.6 M37.6 47 H56.4" fill="none" strokeWidth="2" />
      {/* spirit running into a cup */}
      <path d="M56 49 H60 V53" fill="none" stroke={COPPER} strokeWidth="2" />
      <path d="M57 55 H63 L62 60 H58 Z" fill="#e0b46a" />
      {/* while it works: drops of spirit and steam off the pot */}
      <circle className="workshop-drip" cx="60" cy="53" r="1.1" fill="#e0b46a" stroke="none" />
      <circle className="workshop-steam" cx="20" cy="18" r="3" fill="#efe6d4" strokeWidth="0.8" />
      <circle
        className="workshop-steam workshop-steam-late"
        cx="24"
        cy="16"
        r="2.4"
        fill="#efe6d4"
        strokeWidth="0.8"
      />
    </>
  ),
  sugarMill: (
    <>
      {/* mill house */}
      <path d="M4 30 L20 16 L36 30 Z" fill={ROOF} />
      <rect x="7" y="30" width="26" height="28" fill={STONE} />
      <path d="M17 58 V46 Q20 42 23 46 V58" fill={WOOD} />
      <rect x="11" y="35" width="5" height="5" fill="#6b4a2a" />
      <rect x="25" y="35" width="5" height="5" fill="#6b4a2a" />
      {/* water wheel */}
      <g className="workshop-wheel">
        <circle cx="46" cy="42" r="14" fill="none" strokeWidth="2.4" />
        <circle cx="46" cy="42" r="3" fill={WOOD} />
        <path d="M46 28 V56 M32 42 H60 M36 32 L56 52 M56 32 L36 52" fill="none" strokeWidth="1.2" />
        <g fill={WOOD} strokeWidth="0.8">
          <rect x="43" y="25" width="6" height="4" />
          <rect x="43" y="55" width="6" height="4" />
          <rect x="29" y="39" width="4" height="6" />
          <rect x="59" y="39" width="4" height="6" />
        </g>
      </g>
      {/* the race that turns it */}
      <path d="M40 14 H64 M40 18 H58 Q52 20 50 27" fill="none" stroke="#5f7d8c" strokeWidth="2" />
      <path d="M33 60 q4 -2 8 0 t8 0 t8 0 t8 0" fill="none" stroke="#5f7d8c" strokeWidth="1.6" />
    </>
  ),
} as const satisfies Record<WorkshopId, ReactNode>

type WorkshopIconProps = {
  workshopId: WorkshopId
  className?: string
  /** Fire, steam and the wheel move only while the player watches the workshop at work. */
  isRunning?: boolean
}

export const WorkshopIcon = ({
  workshopId,
  className = 'h-20 w-20',
  isRunning = false,
}: WorkshopIconProps) => (
  <svg
    viewBox="0 0 64 64"
    className={`${className} ${isRunning ? 'workshop-running' : 'workshop-idle'}`}
    aria-hidden="true"
  >
    <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
      {DRAWINGS[workshopId]}
    </g>
  </svg>
)
