import { describe, expect, it } from 'vitest'
import { labelBoxes, worldLabelBoxes, type Box } from '../src/ui/map/labels.ts'
import { MAP_HEIGHT, MAP_WIDTH } from '../src/ui/map/projection.ts'

/** Breathing room between any two labels, in map units. */
const GAP = 1

const overlaps = (a: Box, b: Box): boolean =>
  a.left < b.right + GAP &&
  b.left < a.right + GAP &&
  a.top < b.bottom + GAP &&
  b.top < a.bottom + GAP

/** A port's or capital's own name sits right next to its mark. */
const belongTogether = (a: Box, b: Box): boolean => {
  const name = (box: Box) => box.id.replace(/^(port-mark|capital-mark|port|capital)-/, '')
  return (
    name(a) === name(b) &&
    (a.id.startsWith('port') || a.id.startsWith('capital')) &&
    a.id.split('-')[0] === b.id.split('-')[0]
  )
}

describe.each([
  ['up close', labelBoxes()],
  ['from far out', worldLabelBoxes()],
])('map labels %s', (_, boxes) => {
  it('stay inside the map frame', () => {
    const outside = boxes.filter(
      (b) => b.left < 10 || b.top < 10 || b.right > MAP_WIDTH - 10 || b.bottom > MAP_HEIGHT - 10,
    )
    expect(outside.map((b) => b.id)).toEqual([])
  })

  it('never overlap each other or a mark', () => {
    const clashes = boxes.flatMap((a, i) =>
      boxes
        .slice(i + 1)
        .filter((b) => overlaps(a, b) && !belongTogether(a, b))
        .map((b) => `${a.id} × ${b.id}`),
    )
    expect(clashes).toEqual([])
  })
})
