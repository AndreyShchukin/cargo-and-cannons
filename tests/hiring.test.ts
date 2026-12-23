import { describe, expect, it } from 'vitest'
import { CONVOY_CAPTAIN_NAMES } from '../src/data/convoys.ts'
import { OFFICER_NAMES, OFFICER_ROLES, SAILOR_HIRE_PRICE } from '../src/data/crew.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { SKILLS } from '../src/data/skills.ts'
import { STEWARD_NAMES } from '../src/data/stewards.ts'
import { officersInTavern } from '../src/engine/crew.ts'
import { stewardInTavern } from '../src/engine/stewards.ts'
import {
  createGame,
  hireOfficerHere,
  hireSailorsHere,
  sailorPriceFor,
  type GameState,
} from '../src/state/game.ts'
import { guestsAt } from '../src/ui/hiring/guests.ts'
import { boatswainLine, musterCost, startingChoice } from '../src/ui/hiring/musterRules.ts'
import { lookOf, sailorLook, type Post } from '../src/ui/people/cast.ts'
import { figure } from '../src/ui/people/figure.ts'
import { originOf } from '../src/ui/people/origins.ts'

const POSTS: readonly Post[] = [...OFFICER_ROLES, 'steward', 'captain']

const inPort = (portId: GameState['location'] & { kind: 'port' }, day: number, gold = 5000) => {
  const game = createGame(7, {})
  return { ...game, day, location: portId, player: { ...game.player, gold } }
}

const lisbon = (day: number, gold?: number): GameState =>
  inPort({ kind: 'port', portId: 'lisbon' }, day, gold)

const dayWith = (test: (day: number) => boolean): number => {
  for (let day = 1; day < 500; day++) if (test(day)) return day
  throw new Error('no such day')
}

describe('guests at the hiring table', () => {
  it('are the very people the engine seats, at the engine’s price', () => {
    for (let day = 1; day <= 60; day++) {
      const game = lisbon(day)
      const helpers = guestsAt(game, 'lisbon').filter((guest) => guest.post !== 'steward')
      expect(helpers.map(({ post, name }) => ({ role: post, name }))).toEqual(
        officersInTavern('lisbon', day),
      )
      for (const guest of helpers) {
        const hired = hireOfficerHere(game, guest.post as (typeof OFFICER_ROLES)[number])
        expect(hired.ok && game.player.gold - hired.state.player.gold).toBe(guest.price)
      }
    }
  })

  it('stay at the table once hired, and a rival for the same post does not come', () => {
    const day = dayWith((each) => officersInTavern('lisbon', each).length > 0)
    const [officer] = officersInTavern('lisbon', day)
    if (!officer) throw new Error('nobody')
    const hired = hireOfficerHere(lisbon(day), officer.role)
    if (!hired.ok) throw new Error(hired.error)
    const same = guestsAt(hired.state, 'lisbon').find(({ post }) => post === officer.role)
    expect(same?.isHired).toBe(true)
    const other = {
      ...hired.state,
      crew: { ...hired.state.crew, [officer.role]: { ...officer, name: 'Інший' } },
    }
    expect(guestsAt(other, 'lisbon').some(({ post }) => post === officer.role)).toBe(false)
  })

  it('say what stands in the way', () => {
    const day = dayWith((each) => officersInTavern('lisbon', each).length > 0)
    expect(guestsAt(lisbon(day, 5), 'lisbon')[0]?.blocker).toMatch(/Бракує/)
    expect(guestsAt(lisbon(day), 'lisbon')[0]?.blocker).toBeUndefined()
    const stewardDay = dayWith((each) => stewardInTavern('lisbon', each) !== undefined)
    const steward = guestsAt(lisbon(stewardDay), 'lisbon').find(({ post }) => post === 'steward')
    expect(steward?.blocker).toMatch(/нічим керувати/)
  })
})

describe('the sailors’ muster', () => {
  it('names the sum the engine charges, with and without a recruiter', () => {
    const ranks = SKILLS.recruiter.ranks
    for (let rank = 0; rank <= ranks; rank++) {
      const base = lisbon(3)
      const game: GameState = {
        ...base,
        crew: { sailors: 1 },
        career: {
          ...base.career,
          skills: Array.from({ length: rank }, () => 'recruiter' as const),
        },
      }
      const price = sailorPriceFor(game)
      expect(price).toBeLessThanOrEqual(SAILOR_HIRE_PRICE)
      for (const count of [1, 2, 3, 7]) {
        const hired = hireSailorsHere(game, count)
        expect(hired.ok && game.player.gold - hired.state.player.gold).toBe(
          musterCost(count, price),
        )
      }
    }
  })

  it('starts from the hands the ship cannot sail without', () => {
    expect(startingChoice({ aboard: 8, min: 6, hirable: 4 })).toBe(0)
    expect(startingChoice({ aboard: 2, min: 6, hirable: 10 })).toBe(4)
    expect(startingChoice({ aboard: 2, min: 6, hirable: 3 })).toBe(3)
  })

  it('warns before the crew falls under the minimum', () => {
    const muster = { aboard: 8, min: 6, max: 12, willing: 20, hirable: 4, chosen: 0 }
    expect(boatswainLine(muster)).toMatch(/20/)
    expect(boatswainLine({ ...muster, chosen: 4 })).toMatch(/місць більше немає/)
    expect(boatswainLine({ ...muster, chosen: -1 })).toMatch(/Списати/)
    expect(boatswainLine({ ...muster, chosen: -3 })).toMatch(/не вийде з порту/)
    expect(boatswainLine({ ...muster, aboard: 2, hirable: 0 })).toMatch(/взяти зараз нікого/)
    expect(boatswainLine({ ...muster, hirable: 0 })).toMatch(/грошей/)
  })
})

describe('painted people', () => {
  it('draws every post and sailor in every port without a gap in the drawing', () => {
    for (const portId of PORT_IDS) {
      const names = [
        ...OFFICER_NAMES[portId],
        ...STEWARD_NAMES[portId],
        ...CONVOY_CAPTAIN_NAMES[portId],
      ]
      for (const post of POSTS)
        for (const name of names)
          expect(figure('x', lookOf(post, name, portId))).not.toMatch(/undefined|NaN/)
      for (let i = 0; i < 40; i++)
        expect(figure('x', sailorLook(portId, i))).not.toMatch(/undefined|NaN/)
    }
  })

  it('gives the same man the same face, and different men different ones', () => {
    const draw = (name: string) => figure('x', lookOf('navigator', name, 'lisbon'))
    expect(draw('Жуан Перейра')).toBe(draw('Жуан Перейра'))
    expect(new Set(OFFICER_NAMES.lisbon.map(draw)).size).toBeGreaterThan(1)
  })

  it('dresses people by their name, not only by the port', () => {
    expect(originOf('Мурат Реїс', 'istanbul')).toBe('levant')
    expect(originOf('Танака Кісуке', 'nagasaki')).toBe('japan')
    expect(originOf('Гаспар Діаш', 'goa')).toBe('south')
    expect(originOf('Ян де Вос', 'antwerp')).toBe('north')
    for (const portId of ['istanbul', 'alexandria', 'mocha'] as const)
      for (const name of [
        ...OFFICER_NAMES[portId],
        ...STEWARD_NAMES[portId],
        ...CONVOY_CAPTAIN_NAMES[portId],
      ])
        expect(originOf(name, portId)).toBe('levant')
  })
})
