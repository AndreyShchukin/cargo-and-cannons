/**
 * Measures the sea miles between every two ports once, so the game need not
 * search the oceans for them while the player waits: a search across the
 * world takes a fifth of a second, and the tavern asks for dozens.
 *
 *   node scripts/build-port-miles.ts
 *
 * Rerun after adding a port or changing the sea grids or the way paths are found.
 */
import { writeFileSync } from 'node:fs'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { findSeaPath } from '../src/engine/navigation.ts'

const lines: string[] = []
for (const [i, from] of PORT_IDS.entries()) {
  for (const to of PORT_IDS.slice(i + 1)) {
    const [a, b] = [from, to].sort()
    if (!a || !b) continue
    const distance = findSeaPath(PORT_POSITIONS[a], PORT_POSITIONS[b])?.distance
    if (distance !== undefined) lines.push(`  '${a}>${b}': ${Math.round(distance * 10) / 10},`)
  }
}
lines.sort()
writeFileSync(
  new URL('../src/data/portMiles.ts', import.meta.url),
  `/**
 * Sea miles between every two ports, keyed by their ids in alphabetical
 * order. Built by scripts/build-port-miles.ts; do not edit by hand.
 */
export const PORT_MILES: Readonly<Record<string, number>> = {
${lines.join('\n')}
}
`,
)
console.log(`${lines.length} pairs`)
