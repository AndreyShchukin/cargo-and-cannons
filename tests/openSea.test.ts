import { describe, expect, it } from 'vitest'
import { GOOD_IDS, GOODS } from '../src/data/goods.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { PORT_IDS, PORTS, tradedGoods } from '../src/data/ports.ts'
import { SHIP_TYPE_IDS, SHIP_TYPES } from '../src/data/ships.ts'
import { sicknessChance, stormChance } from '../src/engine/events.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { isOpenOcean, milesToLand, openOceanMiles } from '../src/engine/openSea.ts'
import { OCEAN_SPEED, speedsFor } from '../src/ui/useGame.ts'

/** Mid-Atlantic, west of Ireland and north of the Azores: hundreds of miles from any land. */
const MID_ATLANTIC = { lat: 48, lon: -22 }
const BISCAY = { lat: 45.5, lon: -5 }

describe('the open ocean', () => {
  it('lies far from every coast, never in the Bay of Biscay or the Mediterranean', () => {
    expect(milesToLand(MID_ATLANTIC)).toBeGreaterThan(300)
    expect(isOpenOcean(MID_ATLANTIC)).toBe(true)
    expect(isOpenOcean(BISCAY)).toBe(false)
    expect(isOpenOcean({ lat: 40, lon: 12 })).toBe(false)
  })

  it('spreads across every ocean of the world, never into the Caribbean islands', () => {
    expect(isOpenOcean({ lat: 20, lon: -40 })).toBe(true)
    expect(isOpenOcean({ lat: -25, lon: 85 })).toBe(true)
    expect(isOpenOcean({ lat: 10, lon: -140 })).toBe(true)
    expect(isOpenOcean({ lat: 22.5, lon: -80 })).toBe(false)
  })

  it('is crossed by no passage between the European ports, so their trade stays as it was', () => {
    // Arkhangelsk's way round the North Cape is open ocean, as it was for the Muscovy Company.
    const european = PORT_IDS.filter(
      (portId) => PORTS[portId].region === 'europe' && portId !== 'arkhangelsk',
    )
    for (const from of european) {
      for (const to of european) {
        if (from >= to) continue
        const path = findSeaPath(PORT_POSITIONS[from], PORT_POSITIONS[to])
        expect(path, `${from} → ${to}`).toBeDefined()
        if (path) expect(openOceanMiles(path), `${from} → ${to}`).toBe(0)
      }
    }
  }, 30_000)

  it('brings more storms, and far more to a coastal ship', () => {
    expect(stormChance(MID_ATLANTIC, 'galleon')).toBeGreaterThan(
      stormChance(BISCAY, 'galleon') - 0.02,
    )
    expect(stormChance(MID_ATLANTIC, 'hoy')).toBeGreaterThan(
      stormChance(MID_ATLANTIC, 'galleon') * 2,
    )
    expect(stormChance(BISCAY, 'hoy')).toBe(stormChance(BISCAY, 'galleon'))
  })

  it('knows which ships were built for it', () => {
    const coastal = SHIP_TYPE_IDS.filter((id) => !SHIP_TYPES[id].oceanGoing)
    expect(coastal).toEqual(['hoy', 'flyboat', 'xebec', 'galleass'])
  })

  it('opens the fastest speed of days only out there', () => {
    expect(speedsFor(true)).toContain(OCEAN_SPEED)
    expect(speedsFor(false)).not.toContain(OCEAN_SPEED)
  })
})

describe('scurvy on long passages', () => {
  it('raises sickness past its usual cap only after two months at sea', () => {
    expect(sicknessChance(59)).toBe(sicknessChance(40))
    expect(sicknessChance(80)).toBeGreaterThan(sicknessChance(59))
    expect(sicknessChance(500)).toBeLessThanOrEqual(0.18 + 1e-9)
  })
})

describe('the goods each market deals in', () => {
  it('are all the old goods in every European port', () => {
    const european = GOOD_IDS.filter((goodId) => GOODS[goodId].markets.some((region) => region === 'europe'))
    for (const portId of PORT_IDS.filter((port) => PORTS[port].region === 'europe'))
      expect(tradedGoods(portId)).toEqual(expect.arrayContaining(european))
  })

  it('show far goods only where they are made or wanted', () => {
    expect(tradedGoods('lisbon')).toContain('ivory')
    expect(tradedGoods('genoa')).not.toContain('ivory')
    expect(tradedGoods('elmina')).toEqual(['cloth', 'brandy', 'ivory', 'calico', 'biscuit'])
  })
})
