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
  potashWorks: (
    <>
      {/* logs waiting to burn */}
      <circle cx="51" cy="54" r="5" fill={WOOD} />
      <circle cx="59" cy="54" r="4.6" fill="#b07a45" />
      <circle cx="55" cy="46" r="4.8" fill="#b07a45" />
      <path d="M51 52 a2 2 0 1 0 0.1 0 M55 44 a2 2 0 1 0 0.1 0" fill="none" strokeWidth="0.8" />
      {/* iron pan of lye on a stone hearth, fire below */}
      <path
        className="workshop-flicker"
        d="M17 57 q2 -8 5 -3 q2 -8 5 -1 q3 -5 4 4 Z"
        fill="#d9822b"
      />
      <path d="M6 59 V42 H13 V59 Z M35 59 V42 H42 V59 Z" fill={STONE} />
      <path d="M4 59 H46" fill="none" strokeWidth="2" />
      <path d="M5 32 H43 Q42 44 24 45 Q6 44 5 32 Z" fill="#4b4a48" />
      <ellipse cx="24" cy="32" rx="19" ry="4.4" fill="#ece8dc" />
      <path d="M12 38 Q16 42 22 42" fill="none" stroke="#8b8a86" strokeWidth="1.4" />
      {/* the stirring paddle */}
      <path d="M27 32 L41 9" fill="none" stroke={WOOD} strokeWidth="3" />
      {/* while it works: steam off the pan */}
      <circle className="workshop-steam" cx="15" cy="24" r="3" fill="#efe6d4" strokeWidth="0.8" />
      <circle
        className="workshop-steam workshop-steam-late"
        cx="20"
        cy="22"
        r="2.4"
        fill="#efe6d4"
        strokeWidth="0.8"
      />
    </>
  ),
  brewery: (
    <>
      {/* copper kettle bricked in over its fire */}
      <path d="M5 59 V40 H35 V59 Z" fill="#a8694a" />
      <path d="M5 46 H35 M5 52 H13 M27 52 H35 M12 40 V46 M28 40 V46" fill="none" strokeWidth="0.7" opacity="0.6" />
      <path d="M13 59 V52 Q20 46 27 52 V59 Z" fill="#3a2517" />
      <path
        className="workshop-flicker"
        d="M13 59 q2 -8 5 -3 q2 -8 5 -1 q3 -5 4 4 Z"
        fill="#d9822b"
      />
      <path d="M6 40 Q4 26 20 25 Q36 26 34 40 Z" fill={COPPER} />
      <path d="M11 34 Q14 29 19 28.5" fill="none" stroke={COPPER_LIGHT} strokeWidth="2" />
      <path d="M16 25 V17 H24 V25 Z" fill={COPPER} />
      {/* pipe to the open tun, foam on top */}
      <path d="M33 34 H42 V37" fill="none" stroke={COPPER} strokeWidth="3" />
      <path d="M39 40 L37 59 H61 L59 40 Z" fill={WOOD} />
      <path d="M38.6 45 H59.6 M37.6 54 H60.6" fill="none" strokeWidth="2" />
      <path d="M39 41 Q38 36 43 37 Q46 33 50 36 Q56 34 57 38 Q61 39 59 42 Q49 45 39 41 Z" fill="#fbf3dc" strokeWidth="1" />
      <circle className="workshop-steam" cx="19" cy="12" r="3" fill="#efe6d4" strokeWidth="0.8" />
      <circle
        className="workshop-steam workshop-steam-late"
        cx="24"
        cy="10"
        r="2.4"
        fill="#efe6d4"
        strokeWidth="0.8"
      />
    </>
  ),
  fishRacks: (
    <>
      {/* the rack: two trestles and three poles over a rocky shore */}
      <path d="M2 60 Q14 54 26 58 Q42 53 62 60 Z" fill="#9aa08e" />
      <path d="M6 58 L15 10 L24 57 M40 57 L49 10 L58 58" fill="none" stroke={WOOD} strokeWidth="3" />
      <path d="M5 14 H59 M9 34 H55" fill="none" stroke={WOOD} strokeWidth="2.6" />
      {/* split cod, hung in pairs */}
      {[
        [19, 15],
        [27, 15],
        [35, 15],
        [43, 15],
        [23, 35],
        [31, 35],
        [39, 35],
      ].map(([x = 0, y = 0]) => (
        <g key={`${x}-${y}`}>
          <path
            d={`M${x - 2} ${y - 2} H${x + 2} L${x + 1} ${y + 2} Q${x + 4.4} ${y + 8} ${x} ${y + 17} Q${x - 4.4} ${y + 8} ${x - 1} ${y + 2} Z`}
            fill="#d9c08c"
            strokeWidth="1"
          />
          <path d={`M${x} ${y + 3} V${y + 14}`} fill="none" strokeWidth="0.6" opacity="0.6" />
        </g>
      ))}
    </>
  ),
  bakery: (
    <>
      {/* chimney and domed brick oven */}
      <path d="M34 28 V8 H44 V32 Z" fill="#a8694a" />
      <path d="M32 8 H46" fill="none" strokeWidth="2.4" />
      <path d="M4 59 V42 Q4 22 27 22 Q50 22 50 42 V59 Z" fill={STONE} />
      <path d="M8 34 L14 37 M18 25 L20 31 M34 24 L33 30 M46 34 L40 37" fill="none" strokeWidth="0.8" opacity="0.6" />
      <path d="M14 53 V44 Q14 34 27 34 Q40 34 40 44 V53 Z" fill="#3a2517" />
      <path
        className="workshop-flicker"
        d="M16 53 q2 -8 5 -3 q2 -8 5 -1 q3 -5 4 4 Z"
        fill="#d9822b"
      />
      <path d="M10 53 H44" fill="none" strokeWidth="2.6" />
      {/* a peel with fresh biscuit */}
      <path d="M36 57 H61" fill="none" stroke={WOOD} strokeWidth="2.4" />
      <path d="M22 54 H39 V60 H22 Z" fill="#b07a45" />
      <ellipse cx="27" cy="53.4" rx="4.4" ry="2.4" fill="#e4c085" strokeWidth="1" />
      <ellipse cx="35" cy="53.4" rx="4.4" ry="2.4" fill="#e4c085" strokeWidth="1" />
      {/* while it works: smoke from the chimney */}
      <circle className="workshop-steam" cx="37" cy="5" r="3" fill="#efe6d4" strokeWidth="0.8" />
      <circle
        className="workshop-steam workshop-steam-late"
        cx="42"
        cy="3"
        r="2.4"
        fill="#efe6d4"
        strokeWidth="0.8"
      />
    </>
  ),
  bodega: (
    <>
      {/* the vault of the cellar */}
      <path d="M3 60 V30 Q3 6 32 6 Q61 6 61 30 V60 Z" fill={STONE} />
      <path d="M9 60 V32 Q9 13 32 13 Q55 13 55 32 V60 Z" fill="#5a4030" />
      <path d="M32 6 V13 M12 14 L17 20 M52 14 L47 20" fill="none" strokeWidth="0.9" />
      {/* three butts, one on two */}
      {[
        [21, 48],
        [43, 48],
        [32, 29.5],
      ].map(([x = 0, y = 0]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="10.4" fill={WOOD} />
          <circle cx={x} cy={y} r="7.6" fill="#b07a45" strokeWidth="1" />
          <path d={`M${x - 3} ${y - 7} V${y + 7} M${x + 3} ${y - 7} V${y + 7}`} fill="none" strokeWidth="0.7" />
        </g>
      ))}
      <path d="M4 60 H60" fill="none" strokeWidth="2" />
      {/* the tap, and wine running into a jug */}
      <path d="M43 52 H47 V54" fill="none" stroke="#c99a3b" strokeWidth="2" />
      <circle className="workshop-drip" cx="47" cy="54" r="1.1" fill="#e0b46a" stroke="none" />
    </>
  ),
  sugarRefinery: (
    <>
      {/* boiling pan over a brick furnace */}
      <path d="M3 59 V38 H33 V59 Z" fill="#a8694a" />
      <path d="M3 45 H33 M3 52 H11 M25 52 H33 M10 38 V45 M26 38 V45" fill="none" strokeWidth="0.7" opacity="0.6" />
      <path d="M11 59 V52 Q18 46 25 52 V59 Z" fill="#3a2517" />
      <path
        className="workshop-flicker"
        d="M11 59 q2 -8 5 -3 q2 -8 5 -1 q3 -5 4 4 Z"
        fill="#d9822b"
      />
      <path d="M1 28 H35 Q34 39 18 39 Q2 39 1 28 Z" fill={COPPER} />
      <ellipse cx="18" cy="28" rx="17" ry="4" fill="#f3e3bd" />
      <path d="M7 33 Q10 36 15 36.4" fill="none" stroke={COPPER_LIGHT} strokeWidth="1.8" />
      {/* clay moulds dripping into jars, and finished loaves on the shelf */}
      <path d="M38 24 H62" fill="none" stroke={WOOD} strokeWidth="2.6" />
      <path d="M40 23 Q41 8 44.5 7 Q48 8 49 23 Z M51 23 Q52 8 55.5 7 Q59 8 60 23 Z" fill="#fbf7ec" />
      <path d="M39 33 H49 L45.2 47 H42.8 Z M51 33 H61 L57.2 47 H54.8 Z" fill="#b5653a" />
      <path d="M39.5 50 H48.5 L47.5 59 H40.5 Z M51.5 50 H60.5 L59.5 59 H52.5 Z" fill={STONE} />
      <circle className="workshop-drip" cx="44" cy="48" r="1.1" fill="#8a5a2e" stroke="none" />
      <circle className="workshop-drip" cx="56" cy="48" r="1.1" fill="#8a5a2e" stroke="none" />
      <path d="M2 60 H62" fill="none" strokeWidth="2" />
      <circle className="workshop-steam" cx="13" cy="20" r="3" fill="#efe6d4" strokeWidth="0.8" />
      <circle
        className="workshop-steam workshop-steam-late"
        cx="18"
        cy="18"
        r="2.4"
        fill="#efe6d4"
        strokeWidth="0.8"
      />
    </>
  ),
  dyeWorks: (
    <>
      {/* cloth hung to dry from a beam, still white at one end */}
      <path d="M8 60 V7 M58 60 V7 M4 9 H62" fill="none" stroke={WOOD} strokeWidth="3" />
      <path d="M13 9 H25 V34 Q19 37 13 34 Z" fill="#f0e6cc" />
      <path d="M27 9 H39 V40 Q33 43 27 40 Z" fill="#4f6690" />
      <path d="M41 9 H53 V36 Q47 39 41 36 Z" fill="#2f3f5e" />
      <path d="M17 12 V32 M21 12 V33 M31 12 V38 M35 12 V39 M45 12 V34 M49 12 V35" fill="none" strokeWidth="0.7" opacity="0.5" />
      {/* the vat of indigo and its stirring pole */}
      <path d="M15 44 L18 60 H48 L51 44 Z" fill={WOOD} />
      <path d="M16 49 H50 M17.4 56 H48.6" fill="none" strokeWidth="2" />
      <ellipse cx="33" cy="44" rx="18" ry="4.4" fill="#26344e" />
      <path d="M24 44 Q30 41.6 37 43.6" fill="none" stroke="#7a8db0" strokeWidth="1.2" />
      <path d="M41 44 L57 26" fill="none" stroke="#b07a45" strokeWidth="3" />
      <circle className="workshop-drip" cx="33" cy="42" r="1.2" fill="#3b4d70" stroke="none" />
    </>
  ),
  tapestryWorks: (
    <>
      {/* upright loom */}
      <path d="M8 60 V6 M56 60 V6" fill="none" stroke={WOOD} strokeWidth="4" />
      <path d="M5 11 H59 M5 52 H59" fill="none" stroke={WOOD} strokeWidth="5" />
      {/* bare warp above, woven picture below */}
      <path d="M14 14 V50 M18 14 V50 M22 14 V50 M26 14 V50 M30 14 V50 M34 14 V50 M38 14 V50 M42 14 V50 M46 14 V50 M50 14 V50" fill="none" strokeWidth="0.8" opacity="0.7" />
      <path d="M12 29 H26 V26 H38 V30 H52 V50 H12 Z" fill="#8a3a2a" />
      <path d="M16 33 H48 V46 H16 Z" fill="#d9c08c" strokeWidth="1" />
      <path d="M16 42 Q26 38 34 42 Q42 44 48 40 V46 H16 Z" fill="#6d7a45" strokeWidth="0.8" />
      <path d="M25 42 V38" fill="none" stroke="#5a3a1c" strokeWidth="1.6" />
      <circle cx="25" cy="36.4" r="2.8" fill="#55683a" strokeWidth="0.8" />
      <circle cx="40" cy="37" r="2.2" fill="#c99a3b" strokeWidth="0.8" />
      {/* bobbins hanging from the weaver's side */}
      <path d="M22 26 V21 M32 23 V18 M43 27 V22" fill="none" strokeWidth="0.9" />
      <path d="M20.6 16 H23.4 V21 H20.6 Z" fill="#4f6690" strokeWidth="0.9" />
      <path d="M30.6 13.8 H33.4 V18.8 H30.6 Z" fill="#c99a3b" strokeWidth="0.9" />
      <path d="M41.6 17 H44.4 V22 H41.6 Z" fill="#6d7a45" strokeWidth="0.9" />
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
