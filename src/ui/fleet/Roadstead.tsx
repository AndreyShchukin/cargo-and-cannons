import { useMemo } from 'react'
import type { PortId } from '../../data/ports.ts'
import { useSceneArt } from '../sceneArt.ts'
import { townPaintOf, yardBackdrop } from '../yard/art/town.ts'
import { YARD_DEFS } from '../yard/art/things.ts'

const Town = ({ portId }: { portId: PortId }) => {
  const art = useSceneArt('port', portId)
  // Only the sky and the roofs above the street: below them the water begins. Our own markup.
  const markup = useMemo(
    () => (art ? { __html: YARD_DEFS + yardBackdrop(townPaintOf(art)) } : undefined),
    [art],
  )
  if (!markup) return null
  return (
    <svg
      viewBox="0 120 1112 308"
      preserveAspectRatio="xMidYMax slice"
      className="roads-town"
      dangerouslySetInnerHTML={markup}
    />
  )
}

/** The sky and the horizon behind ships at anchor: the port's own roofs, or the open sea. */
export const Horizon = ({ portId }: { portId: PortId | undefined }) => (
  <div className="roads-sky" aria-hidden="true">
    {portId ? (
      <Town portId={portId} />
    ) : (
      <svg viewBox="0 0 1112 232" preserveAspectRatio="xMidYMax slice" className="roads-town">
        <circle cx="860" cy="120" r="34" fill="#fbeec2" opacity=".9" />
        <g fill="#fbf5e4" opacity=".75">
          <path d="M120 96Q130 66 172 72Q196 46 236 64Q276 56 286 92Q300 108 270 110H138Q108 110 120 96Z" />
          <path d="M560 62Q570 40 604 46Q628 28 656 44Q688 40 694 66Q702 78 680 80H574Q550 80 560 62Z" />
        </g>
        <path d="M0 226Q120 214 250 220Q330 208 420 224V232H0Z" fill="#8fa3a0" opacity=".6" />
      </svg>
    )}
  </div>
)
