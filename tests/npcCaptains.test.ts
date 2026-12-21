import { describe, expect, it } from 'vitest'
import { NPC_IDS, NPCS } from '../src/data/fleet.ts'
import { NO_PROWESS } from '../src/engine/battle.ts'
import { levelOf, pointsIn, xpForLevel } from '../src/engine/career.ts'
import { advanceFleet, sinkShip, type NpcShip } from '../src/engine/fleet.ts'
import {
  CAPTAIN_EDGE,
  CAPTAIN_LEVELS,
  NPC_MAX_LEVEL,
  bestSkills,
  captainEdge,
  captainLevel,
  captainOf,
  famousName,
  freshCaptain,
  levelAsSeen,
  npcProwess,
  seesSkills,
  victor,
} from '../src/engine/npcCaptains.ts'
import { createRng } from '../src/engine/rng.ts'
import { captainLine, captainSkillsLine, pirateGossip } from '../src/ui/map/captainText.ts'
import { stepLive, startLive } from '../src/engine/liveBattle.ts'
import { createGame, fleeOddsHere, foeOf } from '../src/state/game.ts'
import { loadGame, saveGame, SAVE_KEY } from '../src/state/save.ts'

const at = { lat: 50.4, lon: 0.2 }
const ship = (id: NpcShip['id'], level?: number, generation = 1): NpcShip => ({
  id,
  at,
  restDays: 0,
  ...(level !== undefined && {
    captain: { ...freshCaptain(id, generation), xp: xpForLevel(level) },
  }),
})

describe('captains of the world’s ships', () => {
  it('gives every ship a captain within her trade’s levels, the same one every time', () => {
    for (const id of NPC_IDS) {
      const captain = freshCaptain(id)
      expect(freshCaptain(id)).toEqual(captain)
      const level = levelOf(captain)
      const spec = NPCS[id]
      if ('captain' in spec && spec.captain) expect(level).toBe(spec.captain.level)
      else {
        expect(level).toBeGreaterThanOrEqual(CAPTAIN_LEVELS[spec.kind].min)
        expect(level).toBeLessThanOrEqual(CAPTAIN_LEVELS[spec.kind].max)
      }
      // every point he has is spent
      expect(captain.skills.length).toBe(level - 1 + (level >= 50 ? 1 : 0))
    }
  })

  it('trains each trade by its habits: corsairs fight, merchants sail and haggle', () => {
    const corsair = freshCaptain('dunkirker')
    expect(pointsIn(corsair, 'warrior')).toBeGreaterThan(pointsIn(corsair, 'merchant'))
    const merchant = freshCaptain('stella')
    expect(pointsIn(merchant, 'warrior')).toBeLessThanOrEqual(
      pointsIn(merchant, 'sailor') + pointsIn(merchant, 'merchant'),
    )
  })

  it('names the famous corsairs while they live, and forgets them with their ship', () => {
    const rover = ship('sale-rover')
    expect(famousName(rover)).toBe('Ян Янсзон, Мурат-реїс')
    expect(captainLevel(rover)).toBe(32)
    expect(famousName(ship('roebuck'))).toBeUndefined()
    const rng = createRng(4)
    let fleet: readonly NpcShip[] = [sinkShip(rover, rng)]
    for (let day = 0; day < 400 && fleet[0]?.gone; day++) fleet = advanceFleet(fleet, rng, day)
    const next = fleet[0]!
    expect(next.gone).toBeUndefined()
    expect(captainOf(next).generation).toBe(1)
    expect(famousName(next)).toBeUndefined()
  })

  it('grows a level with every victory, up to the highest a captain at sea reaches', () => {
    const corsair = ship('roebuck', 10)
    const won = victor(corsair)
    expect(levelOf(won)).toBe(11)
    expect(won.skills.length).toBe(10)
    expect(levelOf(victor(ship('roebuck', NPC_MAX_LEVEL)))).toBe(NPC_MAX_LEVEL)
  })

  it('gives at most a third more weight in a fight unseen, a little at the bottom', () => {
    expect(captainEdge(ship('roebuck', 1))).toBe(1)
    expect(captainEdge(ship('roebuck', 60))).toBeCloseTo(1 + CAPTAIN_EDGE)
    expect(captainEdge(ship('roebuck', 30))).toBeGreaterThan(1.1)
  })

  it('holds his battle skills within the edge a captain can give', () => {
    for (const level of [1, 20, 40, 50]) {
      const prowess = npcProwess(ship('dunkirker', level))
      expect(prowess.gunnery / prowess.reload).toBeLessThanOrEqual(1 + CAPTAIN_EDGE + 1e-9)
      expect(prowess.boarding).toBeLessThanOrEqual(1 + CAPTAIN_EDGE)
      expect(prowess.losses).toBeGreaterThanOrEqual(1 / (1 + CAPTAIN_EDGE))
    }
    const green: NpcShip = { ...ship('roebuck'), captain: { xp: 0, skills: [], generation: 1 } }
    expect(npcProwess(green)).toEqual(NO_PROWESS)
  })
})

describe('what the player learns of a captain', () => {
  it('reads the level as a span that narrows with the sharp lookout', () => {
    expect(levelAsSeen(28, 0)).toEqual({ from: 21, to: 30 })
    expect(levelAsSeen(28, 1)).toEqual({ from: 25, to: 30 })
    expect(levelAsSeen(28, 2)).toEqual({ from: 25, to: 28 })
    expect(levelAsSeen(28, 3)).toEqual({ from: 28, to: 28 })
    expect(seesSkills(1)).toBe(false)
    expect(seesSkills(2)).toBe(true)
  })

  it('says it in words, famous names included', () => {
    const dunkirker = ship('dunkirker')
    expect(captainLine(dunkirker, 0)).toBe('Капітан Ян Якобсен · рівень 21–30')
    expect(captainLine(dunkirker, 3)).toBe('Капітан Ян Якобсен · рівень 28')
    expect(captainSkillsLine(dunkirker, 1)).toBeUndefined()
    expect(captainSkillsLine(dunkirker, 2)).toMatch(/^Сильний у: Канонір 5\/5/)
    expect(bestSkills(captainOf(dunkirker))).toHaveLength(3)
  })

  it('hears of the nearest corsair at a tavern table', () => {
    const gossip = pirateGossip([ship('dunkirker'), ship('armada')], { lat: 51.2, lon: 2.9 })
    expect(gossip).toMatch(/фрегат «Чорний пес»: капітан Ян Якобсен, рівень 28/)
    expect(pirateGossip([ship('dunkirker')], { lat: 10, lon: 100 })).toBeUndefined()
  })
})

describe('captains in the player’s battles', () => {
  it('make a seasoned captain harder to run from', () => {
    const game = createGame(3)
    const fleet = game.fleet.map((npc) =>
      npc.id === 'dunkirker' ? { ...npc, captain: { xp: 0, skills: [], generation: 1 } } : npc,
    )
    const green = fleeOddsHere({ ...game, fleet }, 'dunkirker')
    const sailor = fleet.map((npc) =>
      npc.id === 'dunkirker'
        ? {
            ...npc,
            captain: { xp: xpForLevel(10), skills: Array(5).fill('selfTaught'), generation: 1 },
          }
        : npc,
    )
    expect(fleeOddsHere({ ...game, fleet: sailor }, 'dunkirker')).toBeLessThan(green)
    expect(foeOf(game, 'dunkirker').id).toBe('dunkirker')
  })

  it('let a gunner captain’s broadsides hurt more', () => {
    const setup = {
      foe: 'dunkirker' as const,
      ship: { type: 'caravel' as const, hull: 120, cannons: 0 },
      sailors: 30,
      speed: 100,
      alongside: true,
      seed: 7,
    }
    const firstBall = (theirProwess?: typeof NO_PROWESS) => {
      let battle = startLive({ ...setup, ...(theirProwess && { theirProwess }) })
      for (let i = 0; i < 2000; i++) {
        battle = stepLive(battle, { rudder: 0 }, 0.05)
        const ball = battle.balls.find(({ by }) => by === 'them')
        if (ball) return ball.damage
      }
      return 0
    }
    const strong = { ...NO_PROWESS, gunnery: 1.3 }
    expect(firstBall()).toBeGreaterThan(0)
    expect(firstBall(strong)).toBeCloseTo(firstBall() * 1.3)
  })
})

describe('saves', () => {
  it('keep each captain, and load old ones without', () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    }
    const game = createGame(3)
    const fleet = game.fleet.map((npc) =>
      npc.id === 'dunkirker' ? { ...npc, captain: victor(npc) } : npc,
    )
    saveGame(storage, { ...game, fleet })
    const loaded = loadGame(storage)
    expect(captainLevel(foeOf(loaded!, 'dunkirker'))).toBe(29)
    store.set(SAVE_KEY, JSON.stringify({ ...game }))
    expect(captainLevel(foeOf(loadGame(storage)!, 'dunkirker'))).toBe(28)
  })
})
