import { NPCS } from '../../data/fleet.ts'
import { PORT_POSITIONS } from '../../data/map.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import type { Errand } from '../../engine/errands.ts'
import type { Stop } from '../SeaChart.tsx'

const stopAt = (port: PortId): Stop => ({ name: PORTS[port].name, at: PORT_POSITIONS[port] })

/** The course to draw: a letter's way, or the waters a pirate keeps to. */
export const courseOf = (errand: Errand): readonly Stop[] | undefined => {
  switch (errand.kind) {
    case 'dispatch':
    case 'cargo':
      return [stopAt(errand.from), stopAt(errand.to)]
    case 'hunt': {
      const { name, station } = NPCS[errand.target]
      return [stopAt(errand.from), { name: name.replace(/^[^«]*/, ''), at: station.centre }]
    }
    default:
      return undefined
  }
}
