import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { STATE_IDS } from '../src/data/states.ts'
import { CoatOfArms } from '../src/ui/map/CoatOfArms.tsx'

/** The drawing of a state's arms, without the state's own clip id. */
const drawingOf = (stateId: (typeof STATE_IDS)[number]) =>
  renderToStaticMarkup(createElement(CoatOfArms, { stateId, x: 0, y: 0, size: 24 })).replaceAll(
    `arms-${stateId}`,
    'arms',
  )

describe('coats of arms', () => {
  it('every state has arms', () => {
    for (const stateId of STATE_IDS) expect(drawingOf(stateId), stateId).toContain('<path')
  })

  it('no two states share the same arms', () => {
    const drawings = STATE_IDS.map(drawingOf)
    expect(new Set(drawings).size).toBe(STATE_IDS.length)
  })
})
