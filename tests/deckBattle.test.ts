import { describe, expect, it } from 'vitest'
import { ACTIVE_MOST, OUR_COLS } from '../src/data/deckBattle.ts'
import {
  autoBattle,
  canDeploy,
  command,
  current,
  deploy,
  foeOrder,
  foeTurn,
  menLeft,
  ourTurn,
  reachable,
  shotChance,
  startDeckBattle,
  suggestedDeployment,
  withdraw,
  type DeckSetup,
} from '../src/engine/deckBattle.ts'

const setup = (over: Partial<DeckSetup> = {}): DeckSetup => ({
  by: 'us',
  with: 0,
  kind: 'pirate',
  ourMen: 30,
  theirMen: 40,
  ourWeight: 1,
  seed: 7,
  ...over,
})

describe('turn-based deck battle', () => {
  it('sets out the foe on his own deck, at most twelve, the rest below', () => {
    const battle = startDeckBattle(setup({ theirMen: 200 }))
    const foes = battle.fighters.filter((f) => f.side === 'them')
    expect(battle.phase).toBe('deploy')
    expect(foes).toHaveLength(ACTIVE_MOST)
    expect(foes.every((f) => f.at.col >= OUR_COLS)).toBe(true)
    expect(battle.reserves.them).toBe(200 - ACTIVE_MOST)
  })

  it('lets us place men only on our own free deck squares', () => {
    const battle = startDeckBattle(setup())
    const squares = suggestedDeployment(battle)
    expect(squares).toHaveLength(ACTIVE_MOST)
    expect(squares.every((at) => canDeploy(battle, at))).toBe(true)
    expect(canDeploy(battle, { col: OUR_COLS, row: 0 })).toBe(false)
  })

  it('starts the fight after deployment and waits on our man', () => {
    const battle = deploy(startDeckBattle(setup()), suggestedDeployment(startDeckBattle(setup())).slice(0, 5))
    expect(battle.phase).toBe('fight')
    expect(battle.fighters.filter((f) => f.side === 'us')).toHaveLength(5)
    expect(ourTurn(battle)).toBe(true)
  })

  it('moves our man and hands the turn on', () => {
    const battle = deploy(startDeckBattle(setup()), suggestedDeployment(startDeckBattle(setup())).slice(0, 4))
    const man = current(battle)!
    const to = reachable(battle, man)[0]!
    const after = command(battle, { kind: 'move', to })
    expect(after.fighters.find((f) => f.id === man.id)?.at).toEqual(to)
    expect(current(after)?.id).not.toBe(man.id)
  })

  it('blocks a shot behind a mast', () => {
    const battle = startDeckBattle(setup())
    expect(shotChance(battle, { col: 2, row: 0 }, { col: 2, row: 4 })).toBe(0)
  })

  it('cutting the grapnels parts the ships', () => {
    const battle = deploy(startDeckBattle(setup()), [])
    const after = withdraw(battle)
    expect(after.end).toBe('apart')
  })

  it('fights to an end, and the bigger crew usually wins', () => {
    let ours = 0
    for (let seed = 1; seed <= 40; seed++) {
      const end = autoBattle(startDeckBattle(setup({ seed, ourMen: 60, theirMen: 20 })))
      expect(end.phase).toBe('over')
      if (end.end === 'ours') ours++
    }
    expect(ours).toBeGreaterThan(30)
  })

  it('is the same fight from the same seed', () => {
    const a = autoBattle(startDeckBattle(setup({ seed: 11 })))
    const b = autoBattle(startDeckBattle(setup({ seed: 11 })))
    expect(a).toEqual(b)
  })

  it('a better captain wins more of even fights', () => {
    const wins = (weight: number) => {
      let n = 0
      for (let seed = 1; seed <= 40; seed++) {
        if (autoBattle(startDeckBattle(setup({ seed, ourMen: 30, theirMen: 30, ourWeight: weight }))).end === 'ours') n++
      }
      return n
    }
    expect(wins(1.3)).toBeGreaterThan(wins(1))
  })

  it('foe order always names something doable', () => {
    const battle = deploy(startDeckBattle(setup()), [])
    for (const man of battle.fighters) expect(foeOrder(battle, man).kind).toBeTruthy()
    expect(menLeft(battle, 'us')).toBe(30)
  })
})

describe("the captain's pistols", () => {
  it('fire at any foe once, then need several rounds to load again', async () => {
    const { captainReady, captainShot } = await import('../src/engine/deckBattle.ts')
    const { CAPTAIN_SHOT } = await import('../src/data/deckBattle.ts')
    let battle = deploy(startDeckBattle(setup()), suggestedDeployment(startDeckBattle(setup())))
    expect(captainReady(battle)).toBe(true)
    const far = [...battle.fighters].filter((f) => f.side === 'them').sort((a, b) => b.at.col - a.at.col)[0]!
    const man = current(battle)!
    battle = captainShot(battle, far.id)
    expect(battle.captainIn).toBe(CAPTAIN_SHOT.every)
    expect(captainReady(battle)).toBe(false)
    // It took no man's turn.
    expect(current(battle)?.id).toBe(man.id)
    expect(battle.events[0]?.kind).toBe('captain')
  })

  it('hits about as often as it should', async () => {
    const { captainShot } = await import('../src/engine/deckBattle.ts')
    let hits = 0
    for (let seed = 1; seed <= 100; seed++) {
      const start = startDeckBattle(setup({ seed }))
      const battle = deploy(start, suggestedDeployment(start))
      const foe = battle.fighters.find((f) => f.side === 'them')!
      const event = captainShot(battle, foe.id).events[0]
      if (event?.kind === 'captain' && event.hit) hits++
    }
    expect(hits).toBeGreaterThan(65)
    expect(hits).toBeLessThan(92)
  })
})

describe('critical hits', () => {
  it('now and then a hit does double, never on a miss', async () => {
    const { captainShot } = await import('../src/engine/deckBattle.ts')
    const { CAPTAIN_SHOT, CRITICAL } = await import('../src/data/deckBattle.ts')
    let crits = 0
    let hits = 0
    for (let seed = 1; seed <= 300; seed++) {
      const start = startDeckBattle(setup({ seed }))
      const battle = deploy(start, suggestedDeployment(start))
      const foe = battle.fighters.find((f) => f.side === 'them')!
      const event = captainShot(battle, foe.id).events[0]
      if (event?.kind !== 'captain') continue
      if (!event.hit) {
        expect(event.crit).toBeFalsy()
        continue
      }
      hits++
      if (event.crit) {
        crits++
        expect(event.damage).toBe(CAPTAIN_SHOT.damage * CRITICAL.factor)
      } else expect(event.damage).toBe(CAPTAIN_SHOT.damage)
    }
    expect(crits / hits).toBeGreaterThan(CRITICAL.chance / 2)
    expect(crits / hits).toBeLessThan(CRITICAL.chance * 2)
  })

  it('turn up in whole fights, on cuts and shots alike', () => {
    let crits = 0
    for (let seed = 1; seed <= 5; seed++) {
      const start = startDeckBattle(setup({ seed }))
      let battle = deploy(start, suggestedDeployment(start))
      for (let turn = 0; turn < 200 && battle.phase === 'fight'; turn++) {
        const man = current(battle)!
        battle = man.side === 'us' ? command(battle, foeOrder(battle, man)) : foeTurn(battle)
        crits += battle.events.filter((e) => (e.kind === 'strike' || e.kind === 'shoot') && e.crit).length
      }
    }
    expect(crits).toBeGreaterThan(0)
  })
})
