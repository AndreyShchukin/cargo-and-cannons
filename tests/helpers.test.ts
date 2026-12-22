import { describe, expect, it } from 'vitest'
import {
  FULL_TEAM_FACTOR,
  OFFICER_ROLES,
  OFFICERS,
  SURGEON_HEAL,
  type OfficerRole,
} from '../src/data/crew.ts'
import { CAPTAIN_BENTS } from '../src/data/convoys.ts'
import { NPC_IDS } from '../src/data/fleet.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { NO_PROWESS } from '../src/engine/battle.ts'
import {
  crewSpeedFactor,
  dailyWages,
  helpOf,
  isFullTeam,
  officersInTavern,
  payWages,
  tradeTerms,
  withHelpers,
  type Crew,
} from '../src/engine/crew.ts'
import {
  command,
  current,
  deploy,
  foeOrder,
  foeTurn,
  menLeft,
  startDeckBattle,
  suggestedDeployment,
  type DeckBattle,
} from '../src/engine/deckBattle.ts'
import { SAILOR } from '../src/data/deckBattle.ts'
import {
  captainAt,
  captainFight,
  captainPace,
  captainTrade,
  captainWage,
  fleetMates,
} from '../src/engine/fleetCaptains.ts'
import { reloadTime, startLive, stepLive } from '../src/engine/liveBattle.ts'
import {
  captainLevel,
  freshCaptain,
  MATE_LEVELS,
  npcMates,
  npcProwess,
} from '../src/engine/npcCaptains.ts'
import { eatDay, foodDays, rationsADay, treatSick } from '../src/engine/supplies.ts'
import { createPlayer } from '../src/engine/trade.ts'
import { createGame, prowessHere } from '../src/state/game.ts'

const crewWith = (sailors: number, roles: readonly OfficerRole[]): Crew => ({
  sailors,
  ...Object.fromEntries(roles.map((role) => [role, { role, name: 'Ян' }])),
})

describe('helpers in the taverns', () => {
  it('seat every kind somewhere, at most one of each kind and name', () => {
    const seen = new Set<OfficerRole>()
    for (let day = 1; day < 60; day++)
      for (const portId of PORT_IDS) {
        const seated = officersInTavern(portId, day)
        for (const { role } of seated) seen.add(role)
        expect(new Set(seated.map(({ name }) => name)).size).toBe(seated.length)
      }
    expect([...seen].sort()).toEqual([...OFFICER_ROLES].sort())
  })
})

describe('a full team', () => {
  it('makes every helper worth a quarter more', () => {
    const full = crewWith(6, OFFICER_ROLES)
    expect(isFullTeam(full)).toBe(true)
    for (const role of OFFICER_ROLES) {
      expect(helpOf(full, role)).toBe(FULL_TEAM_FACTOR)
      expect(helpOf(crewWith(6, [role]), role)).toBe(1)
      expect(helpOf(crewWith(6, OFFICER_ROLES.filter((r) => r !== role)), role)).toBe(0)
    }
    expect(crewSpeedFactor(full, 'hoy')).toBeCloseTo(1.1875)
    expect(tradeTerms(full).buyDiscount).toBeCloseTo(0.05)
    expect(tradeTerms(full).spread).toBeCloseTo(0)
  })

  it('is paid every day and walks off unpaid in port, keeping the sick aboard', () => {
    const full = { ...crewWith(10, OFFICER_ROLES), sick: { count: 2, days: 3 } }
    const wages = OFFICER_ROLES.reduce((sum, role) => sum + OFFICERS[role].wage, 0)
    expect(dailyWages(full)).toBe(24 + wages)
    const broke = payWages({ ...createPlayer(), gold: 0 }, full, true)
    expect(broke.crew).toEqual({ sailors: 8, sick: { count: 2, days: 3 } })
  })
})

describe('the cook', () => {
  it('makes the same barrels last longer, and the days shown match the days eaten', () => {
    const plain = crewWith(29, ['navigator'])
    const cooked = crewWith(28, ['navigator', 'cook'])
    expect(rationsADay(plain)).toBe(30)
    expect(rationsADay(cooked)).toBe(24)
    const shown = foodDays({ provisions: 240 }, cooked)
    let stores = { provisions: 240 }
    let days = 0
    for (; eatDay(stores, cooked).starved === 0; days++) stores = eatDay(stores, cooked).stores
    expect(days).toBe(shown)
    expect(shown).toBeGreaterThan(foodDays({ provisions: 240 }, plain))
  })

  it('never feeds a crew on nothing', () => {
    expect(rationsADay(crewWith(0, ['cook']))).toBe(1)
    expect(rationsADay({ sailors: 0 })).toBe(0)
  })
})

describe('the surgeon', () => {
  it('halves the deaths and has the sick up sooner, with medicine and without', () => {
    const none = { provisions: 0 }
    const plenty = { provisions: 0, medicine: 10 }
    expect(treatSick(20, none)).toMatchObject({ died: 10, days: 7 })
    expect(treatSick(20, none, 1)).toMatchObject({ died: 5, days: 5 })
    expect(treatSick(20, plenty)).toMatchObject({ died: 2, days: 3 })
    expect(treatSick(20, plenty, 1)).toMatchObject({ died: 1, days: 2 })
  })

  const play = (heal: { us: number; them: number }) => {
    const men = { ourMen: 40, theirMen: 40, ourWeight: 1, seed: 5 }
    let battle: DeckBattle = startDeckBattle({ by: 'us', with: 0, kind: 'pirate', heal, ...men })
    battle = deploy(battle, suggestedDeployment(battle))
    const healed: { side: string; amount: number; men: number }[] = []
    for (let i = 0; i < 2000 && battle.phase === 'fight'; i++) {
      const man = current(battle)
      if (!man) break
      if (man.side === 'them') battle = foeTurn(battle)
      else {
        const next = command(battle, foeOrder(battle, man))
        battle = next === battle ? command(battle, { kind: 'guard' }) : next
      }
      for (const event of battle.events)
        if (event.kind === 'heal') {
          const patient = battle.fighters.find(({ id }) => id === event.id)
          healed.push({ side: patient?.side ?? '', amount: event.amount, men: event.men })
        }
      for (const f of battle.fighters) {
        expect(f.hp).toBeLessThanOrEqual(f.maxHp)
        expect(f.men).toBeLessThanOrEqual(f.mustered)
      }
      // Men back on their feet are no longer counted among the dead; the foe takes no prisoners.
      expect(battle.dead.us + menLeft(battle, 'us')).toBe(40)
    }
    return healed
  }

  it('binds wounds of his own side only in a fight on the decks', () => {
    expect(play({ us: 0, them: 0 })).toEqual([])
    const ours = play({ us: SURGEON_HEAL, them: 0 })
    expect(ours.length).toBeGreaterThan(0)
    expect(ours.every(({ side, amount }) => side === 'us' && amount > 0 && amount <= SURGEON_HEAL * 40 * SAILOR.hp)).toBe(true)
    expect(ours.some(({ men }) => men > 0)).toBe(true)
  })
})

describe('the lieutenant', () => {
  it('reloads faster, shoots straighter and turns quicker, in the player’s own battle', () => {
    const game = createGame(1)
    const plain = prowessHere(game)
    const drilled = prowessHere({ ...game, crew: crewWith(10, ['lieutenant']) })
    expect(drilled.reload).toBeCloseTo(plain.reload * 0.85)
    expect(drilled.spread).toBeCloseTo(0.75)
    expect(drilled.helm).toBeCloseTo(plain.helm * 1.15)
    expect(drilled.heal).toBe(0)
  })

  it('tells in the live battle: the broadside fired is loaded again sooner', () => {
    const setup = {
      foe: NPC_IDS[0],
      ship: { type: 'caravel', hull: 100, cannons: 8 },
      sailors: 40,
      speed: 90,
      seed: 3,
    } as const
    const fired = (lieutenant: number) => {
      const battle = startLive({ ...setup, prowess: withHelpers(NO_PROWESS, { lieutenant, surgeon: 0 }) })
      return stepLive(battle, { rudder: 0, fire: 'port' }, 0.1)
    }
    const plain = fired(0)
    expect(plain.us.reload.port).toBeCloseTo(reloadTime(plain.us))
    expect(fired(1).us.reload.port).toBeCloseTo(plain.us.reload.port * 0.85)
  })
})

describe('other captains’ helpers', () => {
  it('come aboard the world’s ships as their captains rise', () => {
    for (const id of NPC_IDS) {
      const ship = { id, captain: freshCaptain(id) }
      const level = captainLevel(ship)
      expect(npcMates(ship).length).toBe(MATE_LEVELS.filter((from) => level >= from).length)
      expect(npcProwess(ship).heal > 0).toBe(npcMates(ship).includes('surgeon'))
      expect(npcProwess(ship).spread < 1).toBe(npcMates(ship).includes('lieutenant'))
    }
    expect(NPC_IDS.some((id) => npcMates({ id }).length > 0)).toBe(true)
    expect(NPC_IDS.some((id) => npcMates({ id }).length === 0)).toBe(true)
  })

  it('serve the player’s fleet captains for their own pay', () => {
    for (const bent of CAPTAIN_BENTS) {
      const novice = captainAt('Ян', MATE_LEVELS[0] - 1, bent)
      const master = captainAt('Ян', MATE_LEVELS[2], bent)
      expect(fleetMates(novice)).toEqual([])
      expect(new Set(fleetMates(master))).toEqual(new Set(['navigator', 'merchant', 'lieutenant']))
      const pay = OFFICERS.navigator.wage + OFFICERS.merchant.wage + OFFICERS.lieutenant.wage
      expect(captainWage(master)).toBeGreaterThan(captainWage(novice) + pay)
      expect(captainPace(master)).toBeGreaterThan(captainPace(novice) * 1.15)
      expect(captainFight(master)).toBeGreaterThan(captainFight(novice))
      expect(captainTrade(master).buy).toBeLessThanOrEqual(0.95)
      expect(captainTrade(master).sell).toBeLessThanOrEqual(1.05)
    }
  })
})
