import { describe, expect, it } from 'vitest'
import { ACTIVE_MOST, OUR_COLS } from '../src/data/deckBattle.ts'
import {
  autoBattle,
  canDeploy,
  command,
  current,
  deploy,
  foeOrder,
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
