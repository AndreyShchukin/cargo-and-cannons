import { useMemo } from 'react'
import { PORT_IDS, type PortId } from '../../data/ports.ts'
import { diverLook, keeperLook, lookOf, pilotLook, sailorLook } from '../people/cast.ts'
import type { FigureLook } from '../people/figure.ts'
import { Figure } from '../people/Person.tsx'
import type { BarGuest } from './barGuests.ts'

/** Each kind of business has its own coat. */
const DEALER_POSTS = { tip: 'steward', wager: 'captain', lot: 'merchant' } as const

const lookOfGuest = (guest: BarGuest, portId: PortId): FigureLook => {
  switch (guest.kind) {
    case 'keeper':
      return keeperLook(guest.name, portId)
    case 'pilot':
      return pilotLook(portId)
    case 'diver':
      return diverLook(portId)
    case 'dealer':
      return lookOf(DEALER_POSTS[guest.deal.kind], guest.name, portId)
    case 'sailor':
      // Every third look of a crowd is a stranger to the port: these men come from it.
      return sailorLook(guest.from, PORT_IDS.indexOf(guest.from) * 3 + 1)
  }
}

type BarFigureProps = {
  guest: BarGuest
  portId: PortId
  isSmall?: boolean
  className?: string
}

export const BarFigure = ({ guest, portId, ...rest }: BarFigureProps) => {
  const { id } = guest
  // A guest's terms change as the talk goes on, his face does not.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const look = useMemo(() => lookOfGuest(guest, portId), [id, portId])
  return <Figure look={look} {...rest} />
}

/** A round portrait for the list beside the scene. */
export const BarFace = ({ guest, portId }: { guest: BarGuest; portId: PortId }) => (
  <span className="relative block h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-[#8a6440] bg-[#d9c494] short:h-9 short:w-9">
    <BarFigure
      guest={guest}
      portId={portId}
      isSmall
      className="absolute top-[-25%] left-[-50%] w-[200%] max-w-none"
    />
  </span>
)
