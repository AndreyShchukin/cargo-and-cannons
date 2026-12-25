import { SUPPLY_BREAD_DAYS } from '../data/convoys.ts'
import type { GoodId } from '../data/goods.ts'
import { FLEET_LOSS } from '../data/secrecy.ts'
import type { Need } from '../data/island.ts'
import {
  buildingsNow,
  dailyGrain,
  giveToSite,
  grainRoom,
  grainWanted,
  lacking,
  siteOf,
  type Island,
} from './island.ts'
import { withChange } from './secrecy.ts'
import { removeFromLot, type CargoLot } from './trade.ts'
import { secrecyOf, withSecrecy } from './village.ts'

/** What the fleet's ships carry to the island: what it lacks, what a trip is worth, and the unloading. */

type Hold = Partial<Record<GoodId, CargoLot>>

const unitsOf = (hold: Hold, goodId: GoodId): number => hold[goodId]?.quantity ?? 0

/** Grain left in the store after so many days, with what other ships bring meanwhile. */
const grainAfter = (island: Island, days: number, coming: Hold): number =>
  Math.min(
    grainRoom(island),
    Math.max(0, island.grain - dailyGrain(island) * days) + unitsOf(coming, 'grain'),
  )

/** Goods the buildings not yet begun still lack, building by building. */
const buildingNeeds = (island: Island): Need[][] =>
  buildingsNow(island)
    .filter((id) => {
      const { daysLeft, builtOn } = siteOf(island, id)
      return daysLeft === undefined && builtOn === undefined
    })
    .map((id) => lacking(island, id))

/** Lowers the needs, first come first served, by what is on its way already. */
const lessComing = (needs: readonly Need[], coming: Hold): Need[] => {
  const left: Partial<Record<GoodId, number>> = {}
  return needs
    .map(({ goodId, units }) => {
      const spare = left[goodId] ?? unitsOf(coming, goodId)
      const covered = Math.min(spare, units)
      left[goodId] = spare - covered
      return { goodId, units: units - covered }
    })
    .filter(({ units }) => units > 0)
}

/**
 * What to load for the island, the most needed first: bread for a month, then goods for the
 * buildings, then bread for as long as there is room for it. `days` is how long the way takes.
 */
export const suppliesWanted = (island: Island, days: number, coming: Hold = {}): Need[] => {
  const grain = grainAfter(island, days, coming)
  const room = Math.max(0, Math.floor(grainRoom(island) - grain))
  const first = Math.min(
    room,
    Math.max(0, Math.ceil(dailyGrain(island) * SUPPLY_BREAD_DAYS - grain)),
  )
  const needs: Need[] = [
    { goodId: 'grain', units: first },
    ...lessComing(buildingNeeds(island).flat(), coming),
    { goodId: 'grain', units: room - first },
  ]
  return needs.filter(({ units }) => units > 0)
}

/** Whether the island will be short of bread by the time a ship gets there. */
export const isBreadShort = (island: Island, days: number, coming: Hold = {}): boolean =>
  grainAfter(island, days, coming) < dailyGrain(island) * SUPPLY_BREAD_DAYS

/**
 * Whether the cargo is worth a trip: half a hold of it, all that some building
 * still lacks, or any bread at all when the island runs short.
 */
export const isWorthTheTrip = (
  island: Island,
  cargo: Hold,
  hold: number,
  days: number,
  coming: Hold = {},
): boolean => {
  const wanted = suppliesWanted(island, days, coming)
  const useful = [...new Set(wanted.map(({ goodId }) => goodId))].reduce(
    (sum, goodId) => sum + unitsOf(cargo, goodId),
    0,
  )
  if (useful === 0) return false
  if (useful >= Math.min(hold, grainRoom(island)) / 2) return true
  if (isBreadShort(island, days, coming) && unitsOf(cargo, 'grain') > 0) return true
  return buildingNeeds(island).some((needs) => {
    const left = lessComing(needs, coming)
    return left.length > 0 && left.every(({ goodId, units }) => unitsOf(cargo, goodId) >= units)
  })
}

export type Given = { goodId: GoodId; units: number; ducats: number }

/** Puts ashore all the island lacks; what it has no room or use for stays aboard. */
export const deliver = (
  island: Island,
  cargo: Hold,
  day: number,
): { island: Island; cargo: Hold; given: Given[] } => {
  let next = island
  let left = cargo
  const given: Given[] = []
  const take = (goodId: GoodId, wanted: number): number => {
    const lot = left[goodId]
    const units = Math.min(wanted, lot?.quantity ?? 0)
    if (!lot || units === 0) return 0
    const ducats = Math.round(units * lot.averageCost)
    left = { ...left, [goodId]: removeFromLot(lot, units) }
    const same = given.find((each) => each.goodId === goodId)
    if (same) {
      same.units += units
      same.ducats += ducats
    } else given.push({ goodId, units, ducats })
    return units
  }
  const grain = take('grain', grainWanted(next))
  next = { ...next, grain: next.grain + grain }
  for (const id of buildingsNow(next)) {
    const { daysLeft, builtOn } = siteOf(next, id)
    if (daysLeft !== undefined || builtOn !== undefined) continue
    for (const { goodId, units } of lacking(next, id)) {
      const brought = take(goodId, units)
      if (brought > 0) next = giveToSite(next, id, goodId, brought)
    }
  }
  return { island: given.length > 0 ? talkedOf(next, day) : next, cargo: left, given }
}

/** The crew saw the harbour, and sailors talk. */
const talkedOf = (island: Island, day: number): Island => {
  const secrecy = island.village && secrecyOf(island.village)
  if (!island.village || !secrecy) return island
  const change = { day, reason: 'fleet', change: -FLEET_LOSS } as const
  return { ...island, village: withSecrecy(island.village, withChange(secrecy, change)) }
}
