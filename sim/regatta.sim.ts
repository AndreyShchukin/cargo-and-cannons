import { it } from 'vitest'
import { RACE_DAYS } from '../src/data/regatta.ts'
import { START_PORTS } from '../src/state/game.ts'
import { createRace, raceTerms, wealthOf } from '../src/state/regatta.ts'
import { play, type Policy } from './bot.ts'

/**
 * The weekly regatta: what three kinds of trader make of each week's terms, and
 * whether chance still decides anything. WEEKS (first,count) and LUCKS set the size.
 */
const [FIRST = 2950, COUNT = 6] = (process.env.WEEKS ?? '').split(',').filter(Boolean).map(Number)
const LUCKS = Number(process.env.LUCKS ?? 2)

const TRADER: Policy = {
  name: 'regatta',
  pirates: 'flee',
  tactic: 'gunner',
  upgrade: false,
  cannons: 0,
  officers: false,
  workshops: [],
  noPirates: true,
  ports: [...START_PORTS],
}
const TRADERS: Record<string, Policy> = {
  // Knows every price; knows only what he has seen; the same, and never looks past the next port.
  all: TRADER,
  seen: { ...TRADER, seen: true },
  short: { ...TRADER, seen: true, myopic: true },
}

it('sails the weeks', () => {
  for (let week = FIRST; week < FIRST + COUNT; week++) {
    const { startPort, ship, gold, news, startDay } = raceTerms(week)
    const scores = Object.entries(TRADERS).map(([name, policy]) => {
      const runs = Array.from({ length: LUCKS }, (_, luck) => {
        const start = createRace(week)
        const { state } = play(week, policy, startDay + RACE_DAYS, {
          ...start,
          rngState: (start.rngState + luck * 7919) >>> 0,
        })
        return `${wealthOf(state)}${state.day > startDay + RACE_DAYS ? `(+${state.day - startDay - RACE_DAYS}d)` : ''}`
      })
      return `${name} ${runs.join('/')}`
    })
    console.log(`${week} ${startPort} ${ship} ${gold} · ${news.goodId}→${news.portId} · ${scores.join(' · ')}`)
  }
})
