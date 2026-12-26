import { describe, expect, it } from 'vitest'
import { PORTS, type PortId } from '../src/data/ports.ts'
import { artPortOf } from '../src/ui/sceneStandIns.ts'
import {
  CORNER_IDS,
  TAVERN_HEIGHT,
  TAVERN_LOOKS,
  TAVERN_WIDTH,
  cornerLabels,
  cornersIn,
  cornerSpot,
} from '../src/ui/tavernLooks.ts'

const PORT_IDS = Object.keys(PORTS) as PortId[]
const ART = import.meta.glob<string>('../src/ui/tavernScenes/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const artOf = (portId: PortId) => ART[`../src/ui/tavernScenes/${artPortOf(portId)}.svg`] ?? ''

describe('tavern halls', () => {
  it.each(PORT_IDS)('%s has a hall with every corner drawn and nothing that runs', (portId) => {
    const art = artOf(portId)
    expect(art.startsWith('<svg')).toBe(true)
    for (const corner of CORNER_IDS) expect(art).toContain(`tv-z-${corner}`)
    expect(art).not.toMatch(/<script|javascript:|<foreignObject|\son[a-z]+=|href="http/i)
  })

  it.each(PORT_IDS)('%s keeps its ids apart from the port scene ids', (portId) => {
    const ids = [...artOf(portId).matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id)
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) expect(id?.startsWith('tv-')).toBe(true)
  })

  it.each(PORT_IDS)('%s has its own name and distinct corners', (portId) => {
    expect(TAVERN_LOOKS[portId].name.length).toBeGreaterThan(3)
    expect(new Set(Object.values(cornerLabels(portId))).size).toBe(6)
  })

  it('keeps every corner inside the picture', () => {
    const spots = PORT_IDS.flatMap((portId) =>
      cornersIn(portId, true).map((corner) => cornerSpot(portId, corner)),
    )
    for (const spot of spots) {
      expect(spot.x).toBeGreaterThanOrEqual(0)
      expect(spot.y).toBeGreaterThanOrEqual(0)
      expect(spot.x + spot.w).toBeLessThanOrEqual(TAVERN_WIDTH)
      expect(spot.y + spot.h).toBeLessThanOrEqual(TAVERN_HEIGHT)
    }
  })
})
