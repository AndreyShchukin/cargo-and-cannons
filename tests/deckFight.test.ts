import { describe, expect, it } from 'vitest'
import { CUT_FREE_AT, DECK_BEAT, MUSKET_RELOAD_BEATS, PISTOL_SECONDS } from '../src/data/liveBattle.ts'
import {
  canOrder,
  canWithdraw,
  firePistol,
  giveOrder,
  orderEdge,
  startDeck,
  stepDeck,
  type DeckFight,
} from '../src/engine/deckFight.ts'
import { createRng } from '../src/engine/rng.ts'

const fight = (over: Partial<DeckFight> = {}): DeckFight => ({
  ...startDeck({
    by: 'us',
    with: 0,
    surprised: false,
    party: 'all',
    ourSailors: 30,
    theirMen: 30,
    kind: 'pirate',
    rng: createRng(1),
  }),
  ...over,
})

const input = { theirMen: 30, ourSailors: 30, ourWeight: 1, kind: 'pirate' as const, time: 0 }

describe('the fight for the deck', () => {
  it('press beats volley, volley beats hold, hold beats press; going back loses to all', () => {
    expect(orderEdge('press', 'volley')).toBe(1)
    expect(orderEdge('volley', 'hold')).toBe(1)
    expect(orderEdge('hold', 'press')).toBe(1)
    expect(orderEdge('volley', 'press')).toBe(-1)
    expect(orderEdge('press', 'press')).toBe(0)
    expect(orderEdge('withdraw', 'hold')).toBe(-1)
  })

  it('boarders land on the other deck, further when they catch the crew at the guns', () => {
    const plain = fight()
    const surprise = startDeck({ ...plainInput, surprised: true })
    expect(plain.front).toBeGreaterThan(0)
    expect(surprise.front).toBeGreaterThan(plain.front)
    const theirs = startDeck({ ...plainInput, by: 'them' })
    expect(theirs.front).toBeLessThan(0)
    expect(theirs.order).toBe('hold')
  })

  it('nothing happens until the beat runs out, then the orders clash', () => {
    const rng = createRng(3)
    const waiting = stepDeck(fight(), DECK_BEAT / 2, input, rng)
    expect(waiting.fight.clashes).toBe(0)
    const clashed = stepDeck(waiting.fight, DECK_BEAT, input, rng)
    expect(clashed.fight.clashes).toBe(1)
    expect(clashed.fight.last).toBeDefined()
  })

  it('the order that wins the clash pushes the front its way', () => {
    const rng = createRng(4)
    const start = fight({ order: 'hold', theirOrder: 'press', front: 0 })
    const after = stepDeck({ ...start, beat: 0.01 }, 0.02, input, rng)
    expect(after.fight.front).toBeGreaterThan(0.15)
    expect(after.fight.last?.won).toBe('us')
    const lost = stepDeck({ ...start, order: 'volley', beat: 0.01 }, 0.02, input, createRng(4))
    expect(lost.fight.front).toBeLessThan(-0.15)
  })

  it('muskets must be loaded again after a volley', () => {
    const start = fight({ order: 'volley', theirOrder: 'hold', beat: 0.01 })
    const after = stepDeck(start, 0.02, input, createRng(5))
    expect(after.fight.muskets.us).toBe(MUSKET_RELOAD_BEATS)
    expect(canOrder(after.fight, 'us', 'volley')).toBe(false)
    expect(after.fight.order).not.toBe('volley')
    expect(giveOrder(after.fight, 'volley').order).not.toBe('volley')
  })

  it('defenders cut free only once the boarders are thrown back onto their own ship', () => {
    const boarded = fight({ by: 'them', front: -0.2 })
    expect(canWithdraw(boarded, 'us')).toBe(false)
    expect(canWithdraw({ ...boarded, front: CUT_FREE_AT }, 'us')).toBe(true)
    // The boarders themselves may go back while the fight is on our deck, not once pushed onto theirs.
    expect(canWithdraw(boarded, 'them')).toBe(true)
    expect(canWithdraw({ ...boarded, front: 0.3 }, 'them')).toBe(false)
  })

  it('driving the front to their stern carries the ship', () => {
    const start = fight({ front: 0.95, order: 'hold', theirOrder: 'press', beat: 0.01 })
    expect(stepDeck(start, 0.02, input, createRng(6)).end).toBe('ours')
    const back = fight({ front: -0.95, order: 'volley', theirOrder: 'press', beat: 0.01 })
    expect(stepDeck(back, 0.02, input, createRng(6)).end).toBe('theirs')
  })

  it('the lookout is right most of the time', () => {
    let right = 0
    const rng = createRng(9)
    for (let i = 0; i < 400; i++) {
      const f = startDeck({ ...plainInput, rng })
      if (f.hint === f.theirOrder) right++
    }
    expect(right / 400).toBeGreaterThan(0.6)
    expect(right / 400).toBeLessThan(0.85)
  })
})

const plainInput = {
  by: 'us' as const,
  with: 0,
  surprised: false,
  party: 'all' as const,
  ourSailors: 30,
  theirMen: 30,
  kind: 'pirate' as const,
  rng: createRng(2),
}

describe("the captain's pistol", () => {
  it('drops the man aimed at most of the time, then must be loaded again', () => {
    let hits = 0
    const rng = createRng(11)
    for (let i = 0; i < 200; i++) {
      const fired = firePistol(fight(), { x: 1, y: 2 }, 30, 5, rng)
      hits += fired.killed
      expect(fired.fight.pistol).toBe(PISTOL_SECONDS)
      expect(fired.fight.shot).toMatchObject({ at: 5, x: 1, y: 2 })
      expect(firePistol(fired.fight, { x: 0, y: 0 }, 30, 5, rng).killed).toBe(0)
    }
    expect(hits / 200).toBeGreaterThan(0.6)
    expect(hits / 200).toBeLessThan(0.8)
  })

  it('loads again while the fight goes on', () => {
    const loading = fight({ pistol: PISTOL_SECONDS })
    const later = stepDeck(loading, PISTOL_SECONDS / 2, input, createRng(1))
    expect(later.fight.pistol).toBeCloseTo(PISTOL_SECONDS / 2)
  })
})
