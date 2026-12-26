import { useMemo } from 'react'
import { PORT_POSITIONS } from '../../data/map.ts'
import { ISLAND_POSITION } from '../../data/island.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import type { Convoy } from '../../engine/convoys.ts'
import { courseFix } from '../../engine/voyage.ts'
import { SeaChart, type Stop } from '../SeaChart.tsx'

const ISLAND: Stop = { name: 'Острів', at: ISLAND_POSITION }

const stopOf = (port: PortId): Stop => ({ name: PORTS[port].name, at: PORT_POSITIONS[port] })

/** The places the ship goes round, in order. */
const stopsOf = ({ order, supply, route, port }: Convoy): Stop[] => {
  if (order) return [stopOf(order.port)]
  if (supply) return [stopOf(supply.port), ISLAND]
  if (route) return route.stops.map((stop) => stopOf(stop.port))
  return port ? [stopOf(port)] : []
}

/** A captain's chart: the ports of his route, the line he sails and where he is now. */
export const RouteChart = ({ convoy }: { convoy: Convoy }) => {
  const stops = useMemo(() => stopsOf(convoy), [convoy])
  return <SeaChart stops={stops} ship={convoy.course ? courseFix(convoy.course).at : convoy.at} />
}
