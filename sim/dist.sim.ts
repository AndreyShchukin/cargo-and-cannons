import { it } from 'vitest'
import { PORT_IDS } from '../src/data/ports.ts'
import { createGame, planVoyage, toPort } from '../src/state/game.ts'
it('dist', () => {
  const g = createGame(1)
  const rows: string[] = []
  for (const a of PORT_IDS) {
    const s = { ...g, location: toPort(a) }
    rows.push(
      a.padEnd(11) +
        PORT_IDS.map((b) => {
          const p = planVoyage(s, toPort(b))
          return (p ? `${Math.round(p.path.distance)}nm/${p.days}d` : '-').padStart(13)
        }).join(''),
    )
  }
  console.log(''.padEnd(11) + PORT_IDS.map((p) => p.padStart(13)).join('') + '\n' + rows.join('\n'))
  console.log('speed', g.shipSpeed)
})
