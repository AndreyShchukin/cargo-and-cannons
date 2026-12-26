import { useEffect, useState } from 'react'
import type { EndingId } from '../../data/endings.ts'
import type { QuarterPlaceId } from '../../data/oldQuarter.ts'
import type { BuildingId } from '../../data/island.ts'
import bell from './art/bell.svg?url'
import bank from './art/bank.svg?url'
import cityUrl from './art/city.svg?url'
import guardship from './art/guardship.svg?url'
import hall from './art/hall.svg?url'
import mint from './art/mint.svg?url'
import endFree from './art/end-free.svg?url'
import endGhost from './art/end-ghost.svg?url'
import endGovernor from './art/end-governor.svg?url'
import endPirate from './art/end-pirate.svg?url'
import fort from './art/fort.svg?url'
import garden from './art/garden.svg?url'
import villageUrl from './art/village.svg?url'
import hospital from './art/hospital.svg?url'
import lampDark from './art/lamp-dark.svg?url'
import lampLit from './art/lamp-lit.svg?url'
import lighthouse from './art/lighthouse.svg?url'
import market from './art/market.svg?url'
import portUrl from './art/port.svg?url'
import school from './art/school.svg?url'
import shipyard from './art/shipyard.svg?url'
import store from './art/store.svg?url'
import tavern from './art/tavern.svg?url'
import townUrl from './art/town.svg?url'
import veil from './art/veil.svg?url'
import kruk from './art/kruk.svg?url'
import roomBakery from './art/room-bakery.svg?url'
import roomBelfry from './art/room-belfry.svg?url'
import roomDock from './art/room-dock.svg?url'
import roomFounder from './art/room-founder.svg?url'
import roomPilot from './art/room-pilot.svg?url'
import well from './art/well.svg?url'
import workshop from './art/workshop.svg?url'

export const BUILDING_ART: Record<BuildingId, string> = {
  well,
  store,
  garden,
  market,
  tavern,
  workshop,
  hospital,
  shipyard,
  lighthouse,
  school,
  bank,
  fort,
  hall,
  mint,
  guardship,
}

/** The first town's houses from the inside, as the lantern finds them. */
export const ROOM_ART: Record<QuarterPlaceId, string> = {
  belfry: roomBelfry,
  bakery: roomBakery,
  pilot: roomPilot,
  dock: roomDock,
  founder: roomFounder,
}

/** The bell the people gather at. */
export const BELL_ART = bell

/** The tower by night: with its light over the sea, and without. */
export const LAMP_ART = { lit: lampLit, dark: lampDark } as const

/** The island from the sea, in its fog. */
export const VEIL_ART = veil

/** Kruk's frigate and xebec in the bay, under grey skies. */
export const KRUK_ART = kruk

/** The village's harbour as a picture, to show a corner of it. */
export const VILLAGE_ART = villageUrl

/** The small town's harbour, for the same use. */
export const TOWN_ART = townUrl

/** The port's harbour, likewise. */
export const PORT_ART = portUrl

/** What each end of the story lays over the city's harbour: flags, soldiers, fires or fog. */
export const END_ART: Record<EndingId, string> = {
  free: endFree,
  governor: endGovernor,
  pirate: endPirate,
  ghost: endGhost,
}

/** And the free city's. */
export const CITY_ART = cityUrl

/** The harbour in each age, and the old quarter over it, as markup: what is finished can be switched on in it. */
const HARBOURS = {
  camp: () => import('./art/camp.svg?raw'),
  village: () => import('./art/village.svg?raw'),
  town: () => import('./art/town.svg?raw'),
  port: () => import('./art/port.svg?raw'),
  city: () => import('./art/city.svg?raw'),
  quarter: () => import('./art/quarter.svg?raw'),
} as const

export type Harbour = keyof typeof HARBOURS

const seen: Partial<Record<Harbour, string>> = {}

/** A harbour comes in when it is first looked at and stays at hand. */
export const useHarbourArt = (harbour: Harbour): string | undefined => {
  const [, setLoaded] = useState<Harbour | undefined>(undefined)
  useEffect(() => {
    if (seen[harbour]) return
    let isWanted = true
    void HARBOURS[harbour]().then((file: { default: string }) => {
      seen[harbour] = file.default
      if (isWanted) setLoaded(harbour)
    })
    return () => {
      isWanted = false
    }
  }, [harbour])
  return seen[harbour]
}
