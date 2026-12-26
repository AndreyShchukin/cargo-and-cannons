import { NPCS } from '../../data/fleet.ts'
import { PORT_STATE } from '../../data/states.ts'
import type { Errand } from '../../engine/errands.ts'
import { GoodDrawing } from '../GoodIcon.tsx'
import { CoatOfArms } from '../map/CoatOfArms.tsx'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { NPC_LOOKS } from '../ships/shipLooks.ts'

const INK = '#2a180c'

/** A folded letter under a wax seal. */
const Letter = () => (
  <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
    <path d="M16 14H84V60H16Z" fill="#fbf5e4" />
    <path d="M16 14L50 42L84 14M16 60L42 35M84 60L58 35" fill="none" />
    <path
      d="M50 28Q55 27 57 31Q62 32 61 37Q64 41 60 44Q59 49 54 48Q50 52 46 48Q41 49 40 44Q36 41 39 37Q38 32 43 31Q45 27 50 28Z"
      fill="#8a3a1e"
    />
    <path d="M50 33V43M45 40Q50 45 55 40" fill="none" stroke="#e2a98c" />
  </g>
)

/** What the paper is about, drawn small at its head. */
export const NoticeArt = ({ errand }: { errand: Errand }) => (
  <svg viewBox="0 0 100 72" aria-hidden="true" className="notice-art">
    {errand.kind === 'dispatch' && <Letter />}
    {errand.kind === 'hunt' && (
      <g transform="translate(50 62) scale(1.75)">
        <ShipFigure type={NPCS[errand.target].type} look={NPC_LOOKS.pirate} />
      </g>
    )}
    {(errand.kind === 'supply' || errand.kind === 'cargo') && (
      <>
        <GoodDrawing goodId={errand.goodId} transform="translate(8 20)" />
        <GoodDrawing goodId={errand.goodId} transform="translate(44 20)" />
        <GoodDrawing goodId={errand.goodId} transform="translate(26 2)" />
      </>
    )}
    {errand.kind === 'contract' && (
      <>
        {[0, 24, 48].map((x) => (
          <GoodDrawing key={x} goodId={errand.goodId} transform={`translate(${x + 2} 24)`} />
        ))}
        <CoatOfArms stateId={PORT_STATE[errand.from]} x={50} y={17} size={30} />
      </>
    )}
  </svg>
)
