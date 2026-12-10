import { describe, expect, it } from 'vitest'
import { profitXp } from '../src/engine/career.ts'
import type { Consignment, Dispatch, Errand } from '../src/engine/errands.ts'
import {
  createGame,
  errandHere,
  sailTo,
  takeErrandHere,
  toPort,
  type GameState,
} from '../src/state/game.ts'
import { errandReport } from '../src/ui/errandReport.ts'

const dispatch: Dispatch = {
  kind: 'dispatch',
  id: 'd',
  from: 'lisbon',
  to: 'genoa',
  reward: 100,
  dueDay: 20,
}
const consignment: Consignment = {
  kind: 'cargo',
  id: 'c',
  from: 'genoa',
  to: 'antwerp',
  goodId: 'wine',
  quantity: 20,
  reward: 300,
  value: 480,
  dueDay: 10,
}

const withErrands = (game: GameState, errands: readonly Errand[]): GameState => ({
  ...game,
  player: { ...game.player, errands },
})

describe('errand report', () => {
  it('says nothing while the errands stay', () => {
    const game = withErrands(createGame(3), [dispatch])
    expect(errandReport(game, { ...game, day: game.day + 1 })).toBeUndefined()
  })

  it('tells a done errand from a failed one, with standing and experience', () => {
    const before = {
      ...withErrands(createGame(3), [dispatch, consignment]),
      day: 11,
    }
    const after = {
      ...withErrands(before, []),
      reputation: { spain: 4, genoa: -10 },
    }
    const report = errandReport(before, after)
    expect(report?.settled).toEqual([
      { errand: dispatch, outcome: 'done', gold: 100 },
      { errand: consignment, outcome: 'failed', gold: -480 },
    ])
    expect(report?.standings).toEqual([
      { stateId: 'spain', before: 0, after: 4 },
      { stateId: 'genoa', before: 0, after: -10 },
    ])
    expect(report?.xp).toBe(profitXp(100))
  })

  it('reports a letter delivered on arrival', () => {
    const game = { ...createGame(7), quietUntil: 1e9 }
    let day = game.day
    let offer = errandHere(game, 'lisbon')
    while (offer?.kind !== 'dispatch') offer = errandHere({ ...game, day: ++day }, 'lisbon')
    const taken = takeErrandHere({ ...game, day }, offer.id)
    if (!taken.ok) throw new Error(taken.error)
    const sailed = sailTo(taken.state, toPort(offer.to))
    if (!sailed.ok) throw new Error(sailed.error)
    if (sailed.state.encounter) return
    const report = errandReport(taken.state, sailed.state)
    expect(report?.settled[0]?.outcome).toBe('done')
    expect(report?.standings[0]?.after).toBeGreaterThan(0)
  })
})
