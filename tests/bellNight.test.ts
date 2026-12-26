import { describe, expect, it } from 'vitest'
import {
  CITY_ALLIES,
  COAST,
  FALL_PEOPLE,
  KRUK_ALLY,
  NIGHT_LIGHTS,
  NIGHT_XP,
  PIETER_ALLY,
} from '../src/data/bellNight.ts'
import { SQUADRON_IDS } from '../src/data/fleet.ts'
import { CROWN_IDS, FREE_CITY_PEOPLE, SEAL_STANDING, SEALS_NEEDED } from '../src/data/freeCity.ts'
import { BUILDINGS, ISLAND_POSITION } from '../src/data/island.ts'
import { ALLIES_AFLOAT } from '../src/data/liveBattle.ts'
import type { Battle } from '../src/engine/battle.ts'
import {
  alliesOf,
  asEscort,
  coursesOf,
  nightSeaOf,
  squadronOf,
  type BellNight,
} from '../src/engine/bellNight.ts'
import { createIsland, newsOf, type Island } from '../src/engine/island.ts'
import { alliesFighting, foeShip, markOf, startLive, stepLive } from '../src/engine/liveBattle.ts'
import { withAnswer } from '../src/engine/raiders.ts'
import { createSaldana, type Saldana } from '../src/engine/saldana.ts'
import {
  cityOf,
  createFreePort,
  createTown,
  createVillage,
  type FreeCity,
  type Village,
} from '../src/engine/village.ts'
import {
  burnKingsLetter,
  canStrikeBell,
  lightFalseLights,
  meetSquadron,
  nightNow,
  nightView,
  raiseSeals,
  strikeBell,
} from '../src/state/bellNight.ts'
import { closeEncounter, createGame, fleeEncounter, type GameState } from '../src/state/game.ts'
import { islandTasks } from '../src/state/islandTask.ts'
import { loadGame, saveGame } from '../src/state/save.ts'

const built = { given: {}, builtOn: 5 }
const TODAY = 700

const seals = (count: number): FreeCity['letters'] =>
  Object.fromEntries(
    CROWN_IDS.slice(0, count).map((id) => [id, { writtenOn: 650, sealedOn: 660 }]),
  )

/** A captain ashore in the full city, with the council's works done. */
const inCity = (change: Partial<FreeCity> = {}, people = FREE_CITY_PEOPLE): GameState => {
  const start = createGame(5, { startPort: 'lisbon' })
  return {
    ...start,
    quietUntil: 1e9,
    day: TODAY,
    location: { kind: 'sea', at: ISLAND_POSITION },
    island: {
      ...createIsland(),
      landedOn: 3,
      visitedOn: 690,
      grain: 240,
      sites: { well: built, store: built, garden: built },
      winter: { endedOn: 93, hungryDays: 0 },
      village: {
        ...createVillage('Дзвін', 100, people),
        sites: { market: built, tavern: built, workshop: built },
        boat: { day: 130, choice: 'stay' },
        town: {
          ...createTown(300, 'stay'),
          sites: { hospital: built, shipyard: built, lighthouse: built },
          port: {
            ...createFreePort(500),
            sites: { school: built, bank: built, fort: built },
            city: {
              foundedOn: 600,
              sites: { hall: built, mint: built, guardship: built },
              letters: {},
              ...change,
            },
          },
        },
      },
    },
  }
}

const villageOf = (state: GameState): Village => (state.island as Island).village as Village
const cityIn = (state: GameState): FreeCity => cityOf(villageOf(state)) as FreeCity

/** The night with the letter burnt. */
const atNight = (change: Partial<BellNight> = {}, city: Partial<FreeCity> = {}): GameState =>
  inCity({
    ...city,
    night: { struckOn: TODAY, squadron: SQUADRON_IDS, isRefused: true, ...change },
  })

const withChart = (state: GameState): GameState => {
  const village = villageOf(state)
  const { town } = village
  if (!town?.port) throw new Error('No port')
  const site = { given: {} }
  const quarter = {
    sites: { belfry: site, bakery: site, pilot: built, dock: site, founder: site },
    finds: { pilot: 600 },
    pages: {},
    read: {},
  }
  return {
    ...state,
    island: {
      ...(state.island as Island),
      village: { ...village, town: { ...town, port: { ...town.port, quarter } } },
    },
  }
}

const saldana = (traces: number, deal?: Saldana['deal']): Saldana => ({
  ...createSaldana(500),
  traces: Array.from({ length: traces }, (_, i) => ({
    kind: 'merchant' as const,
    portId: 'seville' as const,
    day: 500 + i,
  })),
  ...(deal && { deal }),
})

const reloaded = (state: GameState): GameState | undefined => {
  const kept = new Map<string, string>()
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
  saveGame(storage, state)
  return loadGame(storage) ?? undefined
}

describe('the bell', () => {
  it('waits for the works and for a full city', () => {
    expect(canStrikeBell(inCity())).toBe(true)
    expect(canStrikeBell(inCity({}, FREE_CITY_PEOPLE - 1))).toBe(false)
    const unbuilt = inCity({ sites: { hall: built, mint: { given: {} }, guardship: built } })
    expect(strikeBell(unbuilt)).toBe(unbuilt)
    expect(canStrikeBell(inCity({ held: { day: 690, way: 'seals' } }))).toBe(false)
  })

  it('calls the squadron, then asks for an answer to the king', () => {
    expect(islandTasks(inCity())).toContainEqual({ kind: 'bell' })
    const struck = strikeBell(inCity())
    expect(nightNow(struck)).toEqual({ struckOn: TODAY, squadron: SQUADRON_IDS.slice(0, 2) })
    expect(islandTasks(struck)).toContainEqual({ kind: 'answer' })
    expect(newsOf(struck.island as Island)).toContainEqual({ kind: 'bell', day: TODAY })
    // No way is open before the letter is burnt.
    expect(raiseSeals(struck)).toBe(struck)
    expect(meetSquadron(struck)).toBe(struck)
    const refused = burnKingsLetter(struck)
    expect(islandTasks(refused)).toContainEqual({ kind: 'squadron', ships: 2 })
  })
})

describe('the squadron', () => {
  it('comes in full only to an island known to all, whatever the map says', () => {
    expect(squadronOf(undefined, undefined, 0)).toHaveLength(2)
    expect(squadronOf('sought', saldana(5), 0)).toHaveLength(2)
    expect(squadronOf('known', saldana(0), 0)).toHaveLength(3)
  })

  it('is smaller for a false course and for each lost night, but always comes', () => {
    expect(squadronOf('known', saldana(5, { answer: 'false', day: 600 }), 0)).toHaveLength(2)
    expect(squadronOf('known', saldana(5, { answer: 'true', day: 600 }), 1)).toHaveLength(2)
    expect(squadronOf('known', saldana(5, { answer: 'false', day: 600 }), 7)).toEqual(['kings-flagship'])
  })
})

describe('the allies', () => {
  it('are those the captain stood by', () => {
    const met = { cameOn: 380, calmUntil: 1e6 }
    expect(alliesOf(undefined, () => 0)).toEqual(CITY_ALLIES)
    expect(alliesOf(withAnswer(met, 'harbour', 398), () => 0)).toContain(KRUK_ALLY)
    expect(alliesOf(withAnswer(met, 'tribute', 398), () => 0)).not.toContain(KRUK_ALLY)
    expect(alliesOf({ ...met, pieter: { state: 'repaid', day: 390 } }, () => 0)).toContain(
      PIETER_ALLY,
    )
    expect(alliesOf(undefined, () => SEAL_STANDING)).toHaveLength(CITY_ALLIES.length + 2)
    expect(alliesOf(undefined, () => SEAL_STANDING - 1)).toEqual(CITY_ALLIES)
  })
})

describe('three seals', () => {
  it('send the squadron home without a shot', () => {
    const short = atNight({}, { letters: seals(SEALS_NEEDED - 1) })
    expect(raiseSeals(short)).toBe(short)
    const before = atNight({}, { letters: seals(SEALS_NEEDED) })
    const dawn = raiseSeals(before)
    expect(cityIn(dawn)).toMatchObject({ held: { day: TODAY, way: 'seals' } })
    expect(cityIn(dawn).night).toBeUndefined()
    expect(dawn.career.xp - before.career.xp).toBe(NIGHT_XP)
    expect(canStrikeBell(dawn)).toBe(false)
  })
})

describe('false lights', () => {
  const grid = Array.from({ length: 25 }, (_, i) => COAST.lightsFrom + i * 29)

  /** The most ships that so many lights can wreck on that night. */
  const mostWrecked = (struckOn: number, count: number): number => {
    const sea = nightSeaOf({ struckOn })
    const wrecked = (lights: number[]) =>
      coursesOf(sea, 3, lights).filter(({ end }) => end === 'reef').length
    const pick = (chosen: number[], from: number): number =>
      chosen.length === count
        ? wrecked(chosen)
        : grid
            .slice(from)
            .reduce((most, x, i) => Math.max(most, pick([...chosen, x], from + i + 1)), 0)
    return pick([], 0)
  }

  it('can wreck a ship for each light, whatever the wind', () => {
    for (let night = 700; night < 712; night++) {
      expect(mostWrecked(night, 3)).toBe(3)
      expect(mostWrecked(night, 2)).toBe(2)
    }
  })

  it('leave the harbour alone when nobody sees them', () => {
    const courses = coursesOf(nightSeaOf({ struckOn: TODAY }), 3, [])
    expect(courses.map(({ end }) => end)).toEqual(['deep', 'deep', 'deep'])
  })

  it('need the chart, burn once and leave the rest to the battle', () => {
    const blind = atNight()
    expect(lightFalseLights(blind, [100])).toBe(blind)
    const night = withChart(atNight())
    const { count } = nightView(night)?.lights ?? { count: 0 }
    expect(Object.values(NIGHT_LIGHTS)).toContain(count)
    const lit = lightFalseLights(night, [])
    expect(nightNow(lit)).toMatchObject({ squadron: SQUADRON_IDS, areLightsSpent: true })
    expect(lightFalseLights(lit, [100, 400])).toBe(lit)
  })

  it('end the night when every ship has struck', () => {
    const night = withChart(atNight({ squadron: ['kings-flagship'] }))
    const x = grid.find(
      (light) => coursesOf(nightSeaOf({ struckOn: TODAY }), 1, [light])[0]?.end === 'reef',
    )
    expect(x).toBeDefined()
    const dawn = lightFalseLights(night, [x ?? 0])
    expect(cityIn(dawn).held).toEqual({ day: TODAY, way: 'lights' })
  })
})

describe('the battle in the harbour', () => {
  const fought = (state: GameState, end: Battle['end']): GameState => {
    const out = meetSquadron(state)
    if (!out.encounter) throw new Error('No battle')
    const battle = { foe: out.encounter.foe, end } as Battle
    return closeEncounter({ ...out, encounter: { ...out.encounter, battle } })
  }

  it('is met with everybody who came, and can be put off', () => {
    const night = atNight()
    const out = meetSquadron(night)
    expect(out.encounter).toMatchObject({ foe: 'kings-flagship', harbour: true })
    expect(out.encounter?.escorts).toHaveLength(2)
    expect(out.encounter?.allies).toEqual(CITY_ALLIES)
    const back = fleeEncounter(out)
    expect(back.ok && back.state).toEqual(night)
  })

  it.each(['sunk', 'captured', 'withdrew'] as const)('is won when the flagship is %s', (end) => {
    const dawn = fought(atNight(), end)
    expect(cityIn(dawn).held).toEqual({ day: TODAY, way: 'battle' })
    expect(dawn.encounter).toBeUndefined()
  })

  it.each(['beaten', 'escaped'] as const)('burns the council’s houses when %s', (end) => {
    const after = fought(atNight(), end)
    const city = cityIn(after)
    expect(city.night).toBeUndefined()
    expect(city.lostOn).toEqual([TODAY])
    expect(city.sites.hall.builtOn).toBeUndefined()
    expect(city.sites.guardship).toEqual(built)
    const [first] = BUILDINGS.mint.needs
    expect(first && city.sites.mint.given[first.goodId]).toBe(Math.floor((first?.units ?? 0) / 2))
    expect(villageOf(after).people).toBe(FALL_PEOPLE)
    expect(after.island?.grain).toBe(120)
    expect(canStrikeBell(after)).toBe(false)
    expect(newsOf(after.island as Island)).toContainEqual({ kind: 'fallen', day: TODAY })
  })
})

describe('allies at sea', () => {
  const setup = {
    foe: 'kings-flagship',
    isHarbour: true,
    hasFort: false,
    ship: { type: 'frigate', hull: 170, cannons: 20 },
    sailors: 90,
    speed: 100,
    seed: 11,
    escorts: SQUADRON_IDS.slice(1).map(asEscort),
    allies: [...CITY_ALLIES, KRUK_ALLY, PIETER_ALLY],
  } as const

  it('come out three at a time and draw the foe’s fire', () => {
    let battle = startLive(setup)
    expect(battle.allies).toHaveLength(ALLIES_AFLOAT)
    expect(battle.reserves).toEqual([PIETER_ALLY])
    const [first] = alliesFighting(battle)
    if (!first) throw new Error('No ally')
    const foe = foeShip(battle, 0)
    const beside = { ...first, ship: { ...first.ship, x: foe.x + 60, y: foe.y } }
    battle = { ...battle, allies: [beside, ...(battle.allies ?? []).slice(1)] }
    expect(markOf(battle, 0)).toBe(beside.ship)
  })

  it('draw off when mauled, and the next one comes out', () => {
    let battle = startLive(setup)
    const [first, ...others] = battle.allies ?? []
    if (!first) throw new Error('No ally')
    battle = { ...battle, allies: [{ ...first, ship: { ...first.ship, hull: 1 } }, ...others] }
    battle = stepLive(battle, { rudder: 0 }, 1 / 30)
    expect(battle.allies?.[0]?.leftAt).toBeDefined()
    expect(alliesFighting(battle)).toHaveLength(ALLIES_AFLOAT - 1)
    for (let i = 0; i < 300 && !battle.end; i++) battle = stepLive(battle, { rudder: 0 }, 1 / 30)
    expect(battle.reserves).toEqual([])
    expect(battle.allies).toHaveLength(ALLIES_AFLOAT + 1)
  })
})

describe('the save', () => {
  it('keeps the night, the dawn and the lost nights', () => {
    const night = atNight({ areLightsSpent: true }, { lostOn: [650] })
    expect(cityIn(reloaded(night) as GameState)).toEqual(cityIn(night))
    const dawn = inCity({ held: { day: 690, way: 'lights' } })
    expect(cityIn(reloaded(dawn) as GameState)).toEqual(cityIn(dawn))
  })

  it('opens with a spoilt night as a port again', () => {
    const spoilt = atNight({ squadron: ['nobody'] as unknown as BellNight['squadron'] })
    const back = reloaded(spoilt)
    expect(back && villageOf(back).town?.port).toBeDefined()
    expect(back && cityOf(villageOf(back))).toBeUndefined()
  })
})
