import { describe, expect, it } from 'vitest'
import { CLOSED_PORTS, OPEN_PORT_IDS, isPortOpen } from '../src/data/ports.ts'
import { MAPPED_STATE_IDS, PORT_STATE } from '../src/data/states.ts'
import { contractIn } from '../src/engine/errands.ts'
import { passengersIn } from '../src/engine/passengers.ts'
import { sailorsIn } from '../src/engine/rumours.ts'
import { START_PORTS, createGame, setCourse, toPort } from '../src/state/game.ts'
import { allLabels } from '../src/ui/map/labels.ts'

describe('Arkhangelsk under the plague', () => {
  it('is shut for good', () => {
    expect(CLOSED_PORTS.arkhangelsk).toBe('plague')
    expect(isPortOpen('arkhangelsk')).toBe(false)
    expect(OPEN_PORT_IDS).not.toContain('arkhangelsk')
  })

  it('turns every ship away', () => {
    expect(setCourse(createGame(1), toPort('arkhangelsk'))).toEqual({
      ok: false,
      error: 'port-closed',
    })
  })

  it('is never a start, a passage, a rumour or a contract', () => {
    expect(START_PORTS).not.toContain('arkhangelsk')
    for (let day = 0; day < 60; day++) {
      for (const portId of OPEN_PORT_IDS) {
        expect(passengersIn(portId, day).map((p) => p.to)).not.toContain('arkhangelsk')
        expect(sailorsIn(portId, day)).not.toContain('arkhangelsk')
      }
      expect(contractIn('arkhangelsk', day)).toBeUndefined()
    }
  }, 60_000)
})

describe('Muscovy', () => {
  it('is left off the map: no tint, arms or name', () => {
    expect(MAPPED_STATE_IDS).not.toContain('muscovy')
    const names = allLabels().flatMap((label) => label.lines.join(' '))
    expect(names.some((name) => /МОСКОВ/i.test(name))).toBe(false)
  })

  it('still owns its port in the rules', () => {
    expect(PORT_STATE.arkhangelsk).toBe('muscovy')
  })
})
