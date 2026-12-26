import { memo, useMemo } from 'react'
import type { PortId } from '../../data/ports.ts'
import { travellerLook } from '../people/cast.ts'
import { Figure } from '../people/Person.tsx'

/** One who speaks, and up to two of the others behind; the plate tells how many there are. */
const SHOWN = 3

type PartyFiguresProps = { portId: PortId; party: string; count: number; isSmall?: boolean }

/** A party of travellers, the same faces every time it is looked at. */
export const PartyFigures = memo(({ portId, party, count, isSmall = false }: PartyFiguresProps) => {
  // The port they were met in dresses them, wherever they are looked at later.
  const looks = useMemo(
    () => Array.from({ length: Math.min(count, SHOWN) }, (_, index) => travellerLook(portId, party, index)),
    [portId, party, count],
  )
  return (
    <span className="party" aria-hidden="true">
      {looks
        .map((look, index) => (
          <Figure
            key={index}
            look={look}
            isSmall={isSmall}
            className={index === 0 ? 'hire-guest-figure' : `party-behind party-behind-${index}`}
          />
        ))
        .reverse()}
    </span>
  )
})
