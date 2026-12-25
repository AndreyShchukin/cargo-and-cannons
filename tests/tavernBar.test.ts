import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PORT_IDS, type PortId } from '../src/data/ports.ts'
import { QUIET_SEA_DAYS } from '../src/data/treasure.ts'
import { PORT_TALES } from '../src/data/portTales.ts'
import { sailorsIn } from '../src/engine/rumours.ts'
import { diverHere } from '../src/state/galleon.ts'
import { createGame, hearRumour, rumourPriceFor, type GameState } from '../src/state/game.ts'
import { pilotHere } from '../src/state/treasure.ts'
import { barGuestsAt } from '../src/ui/bar/barGuests.ts'
import { BAR_PEOPLE } from '../src/ui/bar/barPeople.ts'
import { BarScene } from '../src/ui/bar/BarScene.tsx'
import { PORT_STORIES } from '../src/ui/encyclopedia/portStories.ts'
import { diverLook, keeperLook, pilotLook } from '../src/ui/people/cast.ts'
import { figure } from '../src/ui/people/figure.ts'

// The sea has been quiet long enough for a pilot or a diver to turn up.
const NEW_GAME: GameState = { ...createGame(7, {}), wonders: { seaDays: QUIET_SEA_DAYS } }

const inPort = (portId: PortId, day: number): GameState => ({
  ...NEW_GAME,
  day,
  location: { kind: 'port', portId },
})

const findGame = (test: (game: GameState) => boolean): GameState => {
  for (let day = 2; day < 200; day++)
    for (const portId of PORT_IDS) {
      const game = inPort(portId, day)
      if (test(game)) return game
    }
  throw new Error('No such day')
}

describe('people at the bar', () => {
  it.each(PORT_IDS)('%s has its own keeper with a story, and the day’s sailors', (portId) => {
    const game = inPort(portId, 12)
    const [keeper, ...others] = barGuestsAt(game, portId)
    expect(keeper?.kind).toBe('keeper')
    expect(keeper?.questions.map(({ answer }) => answer)).toContain(PORT_TALES[portId])
    expect(others.flatMap((guest) => (guest.kind === 'sailor' ? [guest.from] : []))).toEqual(
      sailorsIn(portId, 12),
    )
    expect(figure('x', keeperLook(BAR_PEOPLE[portId].keeper, portId))).not.toMatch(/undefined|NaN/)
    expect(figure('x', pilotLook(portId))).not.toMatch(/undefined|NaN/)
    expect(figure('x', diverLook(portId))).not.toMatch(/undefined|NaN/)
  })

  it('gives every keeper his own name', () => {
    expect(new Set(PORT_IDS.map((id) => BAR_PEOPLE[id].keeper)).size).toBe(PORT_IDS.length)
  })

  it('tells short stories, other than the encyclopedia’s', () => {
    for (const portId of PORT_IDS) {
      const tale = PORT_TALES[portId]
      expect(tale.length).toBeLessThan(230)
      expect(tale).not.toMatch(/[«»]/)
      expect(JSON.stringify(PORT_STORIES[portId])).not.toContain(tale)
    }
  })

  it('asks a sailor’s price once a day', () => {
    const game = inPort('lisbon', 12)
    const [from] = sailorsIn('lisbon', 12)
    if (!from) throw new Error('No sailor')
    const sailor = (state: GameState) => barGuestsAt(state, 'lisbon').find(({ id }) => id === from)
    expect(sailor(game)?.price).toBe(rumourPriceFor(game))
    const heard = hearRumour(game, from)
    if (!heard.ok) throw new Error(heard.error)
    expect(sailor(heard.state)?.price).toBeUndefined()
  })

  it('seats the pilot and the diver on their days, at the engine’s price', () => {
    const withPilot = findGame((game) => pilotHere(game) !== undefined)
    const at = (game: GameState) =>
      game.location.kind === 'port' ? barGuestsAt(game, game.location.portId) : []
    expect(at(withPilot).find(({ id }) => id === 'pilot')?.price).toBe(pilotHere(withPilot)?.price)
    const withDiver = findGame((game) => diverHere(game) !== undefined)
    expect(at(withDiver).find(({ id }) => id === 'diver')?.price).toBe(diverHere(withDiver))
  })

  it('lists everyone in the scene', () => {
    const guests = barGuestsAt(inPort('nagasaki', 12), 'nagasaki')
    const html = renderToStaticMarkup(
      createElement(BarScene, { portId: 'nagasaki', guests, onTalk: () => {} }),
    )
    for (const { name, offer } of guests) {
      expect(html).toContain(name)
      expect(html).toContain(offer)
    }
  })
})
