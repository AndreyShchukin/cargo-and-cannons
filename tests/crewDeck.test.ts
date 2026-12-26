import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { OFFICER_ROLES, OFFICERS } from '../src/data/crew.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { STEWARDS } from '../src/data/stewards.ts'
import { dailyWages, type Crew } from '../src/engine/crew.ts'
import { createGame, setCourse, type GameState } from '../src/state/game.ts'
import { CrewDeck } from '../src/ui/deck/CrewDeck.tsx'
import {
  boatswainWord,
  payRollOf,
  reportOf,
  sailorsReport,
  sickReport,
  stewardReport,
  type DeckSpot,
} from '../src/ui/deck/deckTalk.ts'

const noop = () => {}

const FULL: Crew = {
  sailors: 9,
  ...Object.fromEntries(OFFICER_ROLES.map((role) => [role, { role, name: `Імʼя ${role}` }])),
}

const withCrew = (crew: Crew): GameState => ({ ...createGame(1), crew })

const show = (game: GameState, initialSpot?: DeckSpot): string =>
  renderToStaticMarkup(
    createElement(CrewDeck, { game, initialSpot, onDismissOfficer: noop, onOpenFleet: noop }),
  )

const count = (text: string, part: string): number => text.split(part).length - 1

const atSea = (game: GameState): GameState => {
  const left = setCourse(game, { kind: 'port', portId: 'antwerp' })
  if (!left.ok) throw new Error(left.error)
  return left.state
}

describe('the crew on deck', () => {
  it('keeps a place for every helper, taken or vacant', () => {
    expect(count(show(withCrew({ sailors: 8 })), 'is-vacant')).toBe(OFFICER_ROLES.length)
    expect(count(show(withCrew(FULL)), 'is-vacant')).toBe(0)
  })

  it('puts a hammock up only for the sick', () => {
    expect(show(withCrew(FULL))).not.toContain('Хворі')
    const ill = { ...FULL, sick: { count: 2, days: 3 } }
    expect(show(withCrew(ill))).toContain('Хворі, 2')
    expect(sickReport(ill)).toContain('через 3 дні')
  })

  it('lets a helper go only in port', () => {
    const cook: DeckSpot = { kind: 'officer', role: 'cook' }
    const game = { ...withCrew(FULL), location: { kind: 'port', portId: 'lisbon' } as const }
    expect(show(game, cook)).toContain('Звільнити')
    expect(show(atSea(game), cook)).not.toContain('Звільнити')
  })

  it('says what a vacant place would give and cost', () => {
    const shown = show(withCrew({ sailors: 8 }), { kind: 'officer', role: 'surgeon' })
    expect(shown).toContain(OFFICERS.surgeon.effect)
    expect(shown).toContain(`Платня ${OFFICERS.surgeon.wage} на день`)
  })
})

describe('what they say', () => {
  it('has the helpers report on the ship as she is', () => {
    const game = { ...withCrew(FULL), location: { kind: 'port', portId: 'lisbon' } as const }
    expect(reportOf('navigator', game)).toContain('Стоїмо')
    expect(reportOf('navigator', atSea(game))).toContain('Прямуємо')
    expect(reportOf('cook', { ...game, stores: { ...game.stores, provisions: 0 } })).toContain(
      'порожня',
    )
    const armed = { ...game, ship: { ...game.ship, cannons: 4 } }
    expect(reportOf('lieutenant', { ...armed, stores: { ...game.stores, charges: 3 } })).toContain(
      'не стане',
    )
    expect(reportOf('lieutenant', { ...armed, stores: { ...game.stores, charges: 4 } })).toContain(
      'готові',
    )
  })

  it('warns of too few hands, and counts the free berths', () => {
    const game = createGame(1)
    const { min, max } = SHIP_TYPES[game.ship.type].crew
    expect(sailorsReport({ ...game, crew: { sailors: min - 1 } })).toContain(`треба ${min}`)
    expect(sailorsReport({ ...game, crew: { sailors: max } })).toContain('Усі місця зайняті')
  })

  it('names the helpers still missing', () => {
    expect(boatswainWord(FULL)).toContain('Усі п’ятеро')
    const { cook: _gone, ...rest } = FULL
    expect(boatswainWord(rest)).toContain('Бракує: кок.')
  })

  it('tells a new steward from one with a day behind him', () => {
    const steward = { name: 'Пітер', skill: 1, orders: {}, toBank: true } as const
    expect(stewardReport({ portId: 'lisbon', steward }, 5)).toContain('завтра')
    const last = { day: 5, sold: [], bought: [], sent: 0, wage: 5 }
    expect(stewardReport({ portId: 'lisbon', steward: { ...steward, last } }, 5)).toBe(
      'Сьогодні угод не було.',
    )
  })
})

describe('the pay chest', () => {
  it('adds up the crew, the stewards and the captains', () => {
    const game = withCrew(FULL)
    const steward = { name: 'Пітер', skill: 2, orders: {}, toBank: true } as const
    const roll = payRollOf({
      ...game,
      estate: { ...game.estate, stewards: { lisbon: steward } },
    })
    expect(roll.crew).toBe(dailyWages(FULL))
    expect(roll.stewards).toBe(STEWARDS[2].wage)
    expect(roll.total).toBe(roll.crew + roll.stewards + roll.captains)
  })
})
