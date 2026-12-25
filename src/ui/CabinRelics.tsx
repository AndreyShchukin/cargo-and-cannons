import type { PointerEvent } from 'react'
import { RELICS, type RelicId } from '../data/relics.ts'
import type { CabinLayout } from './cabinLayout.ts'
import { INK_BUTTON } from './theme.ts'
import { RelicArt } from './treasure/RelicArt.tsx'
import { RelicNote } from './treasure/FindsDialog.tsx'
import { Overlay } from './treasure/Overlay.tsx'

/** Wide enough for a finger where the stage is shrunk to a phone. */
const REACH = 84

type Place = { left: number; top: number; size: number; turn: number; isUpright?: boolean }

/** Where each relic lies on the desk: its middle, its size and how it is turned. */
const PLACES: Record<CabinLayout, Record<RelicId, Place>> = {
  landscape: {
    icon: { left: 48, top: 472, size: 96, turn: -3, isUpright: true },
    bezoar: { left: 46, top: 566, size: 58, turn: 0, isUpright: true },
    whistle: { left: 112, top: 612, size: 74, turn: 14 },
    astrolabe: { left: 196, top: 604, size: 70, turn: -14 },
    lens: { left: 690, top: 536, size: 76, turn: 12 },
    compass: { left: 846, top: 634, size: 82, turn: 12 },
    pistol: { left: 740, top: 672, size: 118, turn: 6 },
    ring: { left: 1034, top: 588, size: 46, turn: 12 },
    quadrant: { left: 936, top: 690, size: 74, turn: 14 },
    mallet: { left: 1176, top: 690, size: 96, turn: 60 },
    krakenEye: { left: 746, top: 474, size: 72, turn: 0, isUpright: true },
    deadLantern: { left: 700, top: 398, size: 84, turn: 0, isUpright: true },
  },
  portrait: {
    icon: { left: 44, top: 742, size: 96, turn: -3, isUpright: true },
    astrolabe: { left: 178, top: 846, size: 78, turn: -12 },
    lens: { left: 560, top: 764, size: 78, turn: 10 },
    quadrant: { left: 326, top: 936, size: 74, turn: 8 },
    compass: { left: 668, top: 876, size: 86, turn: 9 },
    whistle: { left: 672, top: 776, size: 78, turn: -12 },
    bezoar: { left: 44, top: 960, size: 58, turn: 0, isUpright: true },
    ring: { left: 126, top: 968, size: 48, turn: -10 },
    pistol: { left: 382, top: 1204, size: 126, turn: 4 },
    mallet: { left: 120, top: 1214, size: 100, turn: 60 },
    krakenEye: { left: 620, top: 1200, size: 92, turn: 0, isUpright: true },
    deadLantern: { left: 196, top: 652, size: 96, turn: 0, isUpright: true },
  },
}

type CabinRelicsProps = {
  layout: CabinLayout
  relics: readonly RelicId[]
  hovered: RelicId | undefined
  onHover: (relic: RelicId | undefined) => void
  onPick: (relic: RelicId) => void
}

/** The relics of the saved game, laid out on the captain's desk; a touch tells about each. */
export const CabinRelics = ({ layout, relics, hovered, onHover, onPick }: CabinRelicsProps) =>
  relics.map((id) => {
    const { left, top, size, turn, isUpright } = PLACES[layout][id]
    return (
      <button
        key={id}
        type="button"
        onClick={() => onPick(id)}
        aria-label={`Реліквія: ${RELICS[id].name}`}
        className={`cabin-relic ${hovered === id ? 'is-hovered' : ''}`}
        style={{ left: left - REACH / 2, top: top - REACH / 2, width: REACH, height: REACH }}
        // Only a mouse lifts a thing: a finger would leave it lifted after the tap.
        onPointerEnter={(event: PointerEvent) => {
          if (event.pointerType === 'mouse') onHover(id)
        }}
        onPointerLeave={() => onHover(undefined)}
        onFocus={() => onHover(id)}
        onBlur={() => onHover(undefined)}
      >
        <span
          className="cabin-relic-thing"
          style={{
            width: size,
            height: size,
            transform: `translate(-50%, -50%) ${isUpright ? '' : 'perspective(700px) rotateX(38deg)'} rotate(${turn}deg)`,
          }}
        >
          <RelicArt id={id} className="block h-full w-full" />
        </span>
      </button>
    )
  })

/** One relic taken up from the desk: a closer look, what it does and its tale. */
export const RelicCard = ({ id, onClose }: { id: RelicId; onClose: () => void }) => (
  <Overlay titleId="relic-title" onClose={onClose} className="max-w-sm short:max-w-lg">
    <div className="flex flex-col items-center gap-3 text-center short:flex-row short:gap-5 short:text-left">
      <RelicArt id={id} className="h-36 w-36 shrink-0" />
      <div className="flex flex-col items-center gap-4 short:items-start">
        <RelicNote id={id} titleId="relic-title" />
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className={`${INK_BUTTON} min-h-11 px-6!`}
        >
          Покласти на стіл
        </button>
      </div>
    </div>
  </Overlay>
)
