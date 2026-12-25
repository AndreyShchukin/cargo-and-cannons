import { useMemo, type ReactNode } from 'react'
import type { PortId } from '../../data/ports.ts'
import { useSceneArt } from '../sceneArt.ts'

/** Parts of the painted hall that stand behind people, blurred: every hall is laid out alike. */
const BACKDROPS = {
  shelves: '520 40 500 260',
  counter: '560 40 300 300',
  tables: '20 60 480 250',
  bar: '500 50 460 210',
} as const

type HireStageProps = {
  portId: PortId
  backdrop: keyof typeof BACKDROPS
  className: string
  children: ReactNode
}

/** A close view inside this port's own tavern, with room for people and a table in front. */
export const HireStage = ({ portId, backdrop, className, children }: HireStageProps) => {
  const art = useSceneArt('tavern', portId)
  // The picture is our own file from the repository, drawn without scripts or links.
  const markup = useMemo(
    () => ({
      __html:
        art?.replace(
          /viewBox="[^"]*"/,
          `viewBox="${BACKDROPS[backdrop]}" preserveAspectRatio="xMidYMid slice"`,
        ) ?? '',
    }),
    [art, backdrop],
  )
  return (
    <div
      className={`hire-stage relative shrink-0 overflow-hidden rounded border-2 border-[#8a6440] bg-[#1a0e06] ${className}`}
    >
      <div className="hire-backdrop" aria-hidden="true" dangerouslySetInnerHTML={markup} />
      <div className="hire-shade" aria-hidden="true" />
      {children}
    </div>
  )
}

/** The table's edge along the bottom of the stage, with the muster roll on it or bare. */
export const TableTop = ({ isBare = false }: { isBare?: boolean }) => (
  <svg
    viewBox="0 0 1112 120"
    preserveAspectRatio="xMidYMax slice"
    aria-hidden="true"
    className="hire-table pointer-events-none absolute inset-x-0 bottom-0 w-full overflow-visible"
  >
    <defs>
      <linearGradient id="hire-wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#8a5a34" />
        <stop offset=".55" stopColor="#6b4224" />
        <stop offset="1" stopColor="#3a2010" />
      </linearGradient>
      <radialGradient id="hire-glow">
        <stop offset="0" stopColor="#ffd98a" stopOpacity=".75" />
        <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
      </radialGradient>
    </defs>
    <path d="M0 46Q556 26 1112 46V122H0Z" fill="url(#hire-wood)" />
    <path d="M0 46Q556 26 1112 46V53Q556 33 0 53Z" fill="#c08a54" opacity=".7" />
    <path
      d="M0 72Q500 58 1112 76M0 96Q600 84 1112 100M200 112Q500 104 800 112"
      stroke="#2e180a"
      strokeWidth="1.6"
      opacity=".45"
      fill="none"
    />
    {!isBare && (
      <>
        <ellipse cx="560" cy="80" rx="150" ry="16" fill="#1a0c04" opacity=".4" />
        <path
          d="M420 76L446 40Q500 34 556 46Q612 34 668 40L694 76Q620 68 557 80Q494 68 420 76Z"
          fill="#f0e4c4"
        />
        <path d="M556 46Q612 34 668 40L694 76Q620 68 557 80Z" fill="#d8c79c" />
        <path
          d="M456 50Q500 45 540 53M450 58Q498 52 542 61M444 66Q496 60 544 69M574 53Q614 45 658 50M572 61Q616 52 664 58"
          stroke="#5a4028"
          strokeWidth="1.8"
          fill="none"
          opacity=".7"
        />
        <path d="M726 66h28v-16q-14 -8 -28 0Z" fill="#2a2420" />
        <path d="M740 52Q754 14 790 0Q784 30 742 54Z" fill="#efe6d2" />
        <path d="M740 52Q760 24 786 4" stroke="#a89a7c" fill="none" />
        <circle cx="352" cy="6" r="54" fill="url(#hire-glow)" />
        <path d="M344 22h16v36h-16Z" fill="#efe2c0" />
        <path className="hire-flame" d="M352 22Q344 10 352 -4Q360 10 352 22Z" fill="#ffd272" />
        <ellipse cx="352" cy="60" rx="24" ry="7" fill="#a87a34" />
        <ellipse cx="352" cy="57" rx="18" ry="4" fill="#d9ab4c" />
        <g fill="#d9a93e" stroke="#7a5216">
          <ellipse cx="826" cy="74" rx="15" ry="5" />
          <ellipse cx="826" cy="69" rx="15" ry="5" />
          <ellipse cx="826" cy="64" rx="15" ry="5" />
          <ellipse cx="858" cy="78" rx="15" ry="5" />
          <ellipse cx="858" cy="73" rx="15" ry="5" />
        </g>
      </>
    )}
  </svg>
)
