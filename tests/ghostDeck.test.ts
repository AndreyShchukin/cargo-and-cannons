import { describe, expect, it } from 'vitest'
import { workDeck } from '../sim/adventureBots.ts'
import {
  BELL,
  BOARDER,
  DECK,
  FADING,
  HELMSMAN,
  LAMP_REACH,
  LAMPS,
  LANTERN,
  LETTERS,
  LETTERS_TO_CAPTAIN,
  NIGHT,
  OBSTACLES,
  PLANK,
  SHADE,
  WARMTH,
} from '../src/data/dutchman.ts'
import {
  halfDeck,
  isInBeam,
  onDeck,
  startDeck,
  stepDeck,
  type DeckHelm,
  type DeckRun,
  type Shade,
} from '../src/engine/ghostDeck.ts'
import { distance } from '../src/engine/roam.ts'

const DT = 1 / 30
const IDLE: DeckHelm = { push: { x: 0, y: 0 } }
const LIT: DeckHelm = { ...IDLE, light: true }

const play = (run: DeckRun, helm: DeckHelm, seconds: number): DeckRun => {
  let now = run
  for (let i = 0; i < seconds / DT && !now.end; i++) now = stepDeck(now, helm, DT)
  return now
}

/** The captain alone at a spot on the open waist, the bell far off. */
const alone = (at: { x: number; y: number }, over: Partial<DeckRun> = {}): DeckRun => {
  const run = startDeck(1)
  return {
    ...run,
    senders: [],
    shades: [],
    bell: { at: 1000, count: 0 },
    captain: { ...run.captain, ...at, heading: 0, safeUntil: 0 },
    ...over,
  }
}

const shadeAt = (x: number, y: number): Shade => ({
  id: 0,
  x,
  y,
  heading: 0,
  speed: 0,
  mood: 'drifting',
  scorched: 0,
  backAt: 0,
  goal: { x: 0, y: 30 },
  turns: 2,
})

describe('the deck', () => {
  it('keeps everyone on the planks and out of the masts', () => {
    for (let x = -14; x <= 14; x += 0.7)
      for (let y = -44; y <= 44; y += 0.9) {
        const at = onDeck({ x, y })
        expect(Math.abs(at.x)).toBeLessThanOrEqual(halfDeck(at.y))
        expect(Math.abs(at.y)).toBeLessThan(DECK.long)
        for (const each of OBSTACLES)
          expect(distance(at, each)).toBeGreaterThanOrEqual(each.reach - 0.01)
      }
  })

  it('has every letter within reach', () => {
    for (let seed = 0; seed < 40; seed++) {
      const { senders } = startDeck(seed)
      expect(senders).toHaveLength(LETTERS)
      for (const each of senders) expect(distance(onDeck(each), each)).toBeLessThan(BOARDER.reach)
    }
  })
})

describe('letters', () => {
  const sender = { id: 0, x: 4, y: -9, heading: 0, isSeen: true }

  it('are given to a captain who stops, not to one who runs past', () => {
    const run = alone({ x: 4, y: -10 }, { senders: [sender] })
    expect(play(run, IDLE, BOARDER.seconds + 0.2).letters).toBe(1)
    expect(play(run, { push: { x: 0, y: -1 } }, 1).letters).toBe(0)
  })

  it('wake the old captain only when there are enough', () => {
    const near = { x: HELMSMAN.x + 2, y: HELMSMAN.y }
    const few = alone(near, { given: LETTERS_TO_CAPTAIN - 1 })
    expect(play(few, IDLE, 3).hasCaptainsLetter).toBe(false)
    expect(play({ ...few, given: LETTERS_TO_CAPTAIN }, IDLE, 3).hasCaptainsLetter).toBe(true)
  })
})

describe('the shades', () => {
  const spot = { x: 0, y: -9 }

  it('chill whoever they touch and knock a letter loose, which can be picked up', () => {
    const run = alone(spot, { shades: [shadeAt(3, -9)], letters: 2 })
    const hurt = play(run, IDLE, 1)
    expect(hurt.letters).toBe(1)
    expect(hurt.loose).toHaveLength(1)
    expect(hurt.warmth).toBeLessThanOrEqual(WARMTH.full - WARMTH.touch)
    const [lost] = hurt.loose
    if (!lost) throw new Error('no letter')
    const back = play({ ...hurt, shades: [], captain: { ...hurt.captain, ...lost } }, IDLE, 2)
    expect(back.letters).toBe(2)
  })

  it('stand still in the light and melt away', () => {
    const run = alone(spot, { shades: [shadeAt(8, -9)] })
    const held = play(run, LIT, SHADE.bears / 2)
    expect(held.shades[0]?.mood).toBe('lit')
    expect(distance(held.shades[0]!, spot)).toBeGreaterThan(7.5)
    expect(play(run, LIT, SHADE.bears + 0.2).shades[0]?.mood).toBe('away')
  })

  it('are not held by a light turned the other way', () => {
    const run = alone(spot, { shades: [shadeAt(-7, -9)] })
    expect(isInBeam({ ...run, captain: { ...run.captain, isLit: true } }, { x: -7, y: -9 })).toBe(
      false,
    )
    expect(play(run, LIT, 2).warmth).toBeLessThan(WARMTH.full - WARMTH.touch + 1)
  })

  it('never come into the light of a lamp', () => {
    for (const lamp of LAMPS) {
      let run = alone(lamp, { shades: [shadeAt(0, lamp.y + 9), shadeAt(0, lamp.y - 7)] })
      for (let i = 0; i < 20 / DT; i++) {
        run = stepDeck(run, IDLE, DT)
        for (const each of run.shades)
          expect(distance(each, lamp)).toBeGreaterThanOrEqual(LAMP_REACH - 0.01)
      }
      expect(run.warmth).toBe(WARMTH.full)
    }
  })
})

describe('the lantern', () => {
  it('burns dry and needs time before it lights again', () => {
    const dry = play(alone({ x: 0, y: -9 }), LIT, LANTERN.oil + 0.1)
    expect(dry.isDry).toBe(true)
    expect(stepDeck(dry, LIT, DT).captain.isLit).toBe(false)
    const ready = play(dry, IDLE, LANTERN.refill * LANTERN.relight + 0.2)
    expect(stepDeck(ready, LIT, DT).captain.isLit).toBe(true)
  })

  it('is blown out after the bell, but not by a lamp', () => {
    const bell = { at: 0.1, count: 0 }
    expect(play(alone({ x: 0, y: -9 }, { bell }), LIT, 0.5).captain.isLit).toBe(false)
    expect(play(alone(LAMPS[1], { bell }), LIT, 0.5).captain.isLit).toBe(true)
    expect(play(alone({ x: 0, y: -9 }, { bell }), LIT, BELL.seconds + 0.4).captain.isLit).toBe(true)
  })
})

describe('the end of the night', () => {
  it('lets the captain go at any time from beside the plank', () => {
    expect(play(startDeck(2), { ...IDLE, leave: true }, 1).end).toBe('left')
    expect(play(alone({ x: 0, y: -30 }), { ...IDLE, leave: true }, 1).end).toBeUndefined()
  })

  it('leaves time after dawn to run from the wheel, not to stand', () => {
    const late = alone({ x: 4, y: HELMSMAN.y }, { time: NIGHT - 0.1 })
    const way = PLANK.y - HELMSMAN.y
    const length = Math.hypot(way, PLANK.x - 4)
    const push = { x: (PLANK.x - 4) / length, y: way / length }
    expect(play(late, { push }, FADING + 1).end).toBe('left')
    expect(play(late, IDLE, FADING + 1).end).toBe('faded')
  })
})

describe('the whole hour', () => {
  const seeds = Array.from({ length: 24 }, (_, i) => i * 977 + 5)
  const meanOf = (bot: Parameters<typeof workDeck>[1]) =>
    seeds.reduce((sum, seed) => sum + workDeck(seed, bot).share, 0) / seeds.length

  it('rewards those who use the light', () => {
    const bright = meanOf({ shines: true, shelters: true, skill: 1, leavesAt: 84 })
    const dark = meanOf({ shines: false, shelters: true, skill: 1, leavesAt: 84 })
    expect(bright).toBeGreaterThan(0.7)
    expect(dark).toBeLessThan(bright * 0.6)
  })
})
