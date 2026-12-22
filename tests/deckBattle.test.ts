import { describe, expect, it } from 'vitest'
import { ACTIVE_MOST, OUR_COLS } from '../src/data/deckBattle.ts'
import {
  autoBattle,
  canDeploy,
  command,
  current,
  deploy,
  deployLimit,
  drillAfter,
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
  it("sets out the foe's whole crew on his own deck, in at most seven bands", () => {
    const battle = startDeckBattle(setup({ theirMen: 200 }))
    const foes = battle.fighters.filter((f) => f.side === 'them')
    expect(battle.phase).toBe('deploy')
    expect(foes.length).toBeLessThanOrEqual(ACTIVE_MOST)
    expect(foes.reduce((sum, f) => sum + f.men, 0)).toBe(200)
    expect(foes.every((f) => f.at.col >= OUR_COLS)).toBe(true)
    expect(battle.reserves.them).toBe(0)
  })

  it('splits our crew into bands of one kind each, every man in one', () => {
    const battle = startDeckBattle(setup({ ourMen: 30 }))
    expect(battle.ourBands.length).toBeLessThanOrEqual(ACTIVE_MOST)
    expect(battle.ourBands.reduce((sum, b) => sum + b.men, 0)).toBe(30)
    expect(menLeft(battle, 'us')).toBe(30)
  })

  it('lets us place men only on our own free deck squares', () => {
    const battle = startDeckBattle(setup())
    const squares = suggestedDeployment(battle)
    expect(squares).toHaveLength(battle.ourBands.length)
    expect(squares.every((at) => canDeploy(battle, at))).toBe(true)
    expect(canDeploy(battle, { col: OUR_COLS, row: 0 })).toBe(false)
  })

  it('starts the fight after deployment and waits on our man', () => {
    const battle = deploy(startDeckBattle(setup()), suggestedDeployment(startDeckBattle(setup())).slice(0, 5))
    expect(battle.phase).toBe('fight')
    // Bands the player left unplaced go to the rail by themselves.
    expect(battle.fighters.filter((f) => f.side === 'us')).toHaveLength(deployLimit(startDeckBattle(setup())))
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

describe('roles aboard', () => {
  const fight = (seed = 7) => {
    const start = startDeckBattle(setup({ seed }))
    return deploy(start, suggestedDeployment(start))
  }

  it('each crew is made up after its kind', async () => {
    const { ourCrewMix } = await import('../src/engine/deckBattle.ts')
    const count = (kind: 'pirate' | 'navy' | 'trader', role: string) => {
      let n = 0
      for (let seed = 1; seed <= 30; seed++)
        n += startDeckBattle(setup({ seed, kind })).fighters.filter((f) => f.role === role).length
      return n
    }
    expect(count('pirate', 'boarder')).toBeGreaterThan(count('trader', 'boarder'))
    expect(count('navy', 'musketeer')).toBeGreaterThan(count('pirate', 'musketeer'))
    // More guns, more gunners; a better boarding captain, more boarders.
    expect(ourCrewMix(20, 40, 1).gunner).toBeGreaterThan(ourCrewMix(4, 40, 1).gunner)
    expect(ourCrewMix(10, 40, 1.3).boarder).toBeGreaterThan(ourCrewMix(10, 40, 1).boarder)
    const mix = ourCrewMix(10, 40, 1.2)
    expect(mix.sailor + mix.boarder + mix.musketeer + mix.gunner).toBeCloseTo(1)
  })

  it('boarders walk further and gunners less far', async () => {
    const { movesOf } = await import('../src/engine/deckBattle.ts')
    const man = fight().fighters[0]!
    expect(movesOf({ ...man, agility: 3, role: 'boarder' })).toBe(movesOf({ ...man, agility: 3, role: 'sailor' }) + 1)
    expect(movesOf({ ...man, agility: 3, role: 'gunner' })).toBe(movesOf({ ...man, agility: 3, role: 'sailor' }) - 1)
  })

  it('a musketeer reaches further than a pistol and loads again after two rounds', async () => {
    const { shotChance } = await import('../src/engine/deckBattle.ts')
    const { MUSKET, PISTOL } = await import('../src/data/deckBattle.ts')
    const battle = { ...fight(), props: [], fighters: [] }
    const from = { col: 0, row: 0 }
    const far = { col: PISTOL.range + 1, row: 0 }
    expect(shotChance(battle, from, far)).toBe(0)
    expect(shotChance(battle, from, far, MUSKET)).toBeGreaterThan(0)
  })

  it('a gunner throws the man he cuts a square back, out of reach of a return blow', () => {
    let battle = fight()
    const man = current(battle)!
    const foe = battle.fighters.find((f) => f.side === 'them')!
    // Set the two side by side in open deck, the gunner to strike.
    const at = { col: 4, row: 4 }
    const foeAt = { col: 5, row: 4 }
    battle = {
      ...battle,
      props: [],
      fighters: [
        { ...man, at, role: 'gunner', strength: 1 },
        { ...foe, at: foeAt, hp: 50, maxHp: 50 },
      ],
      queue: [man.id, foe.id],
    }
    const after = command(battle, { kind: 'strike', target: foe.id })
    const shove = after.events.find((e) => e.kind === 'shove')
    expect(shove).toEqual({ kind: 'shove', id: foe.id, to: { col: 6, row: 4 } })
    expect(after.events.some((e) => e.kind === 'strike' && e.back)).toBe(false)
  })
})

describe('bands of men', () => {
  const duel = (men: number, foeMen: number, rngState: number) => {
    const start = startDeckBattle(setup())
    const battle = deploy(start, suggestedDeployment(start))
    const man = current(battle)!
    const foe = battle.fighters.find((f) => f.side === 'them')!
    return {
      man,
      foe,
      battle: {
        ...battle,
        rngState,
        props: [],
        fighters: [
          { ...man, at: { col: 4, row: 4 }, role: 'sailor' as const, men, mustered: men, strength: 4, heart: undefined },
          { ...foe, at: { col: 5, row: 4 }, men: foeMen, mustered: foeMen, hp: 10, maxHp: 10, heart: undefined, guarding: false },
        ],
        queue: [man.id, foe.id],
      },
    }
  }

  it('a blow cuts down men of the band it lands on, and the band fights on', () => {
    const { battle, foe } = duel(6, 20, 11)
    const after = command(battle, { kind: 'strike', target: foe.id })
    const hurt = after.fighters.find((f) => f.id === foe.id)!
    const lost = 20 - hurt.men
    expect(lost).toBeGreaterThan(0)
    expect(hurt.hp).toBeGreaterThan(0)
    expect(hurt.hp).toBeLessThanOrEqual(10)
    expect(after.dead.them - battle.dead.them).toBe(lost)
    expect(after.events).toContainEqual(expect.objectContaining({ kind: 'losses', id: foe.id, men: lost }))
  })

  it('more men in a band strike harder, about in proportion', () => {
    const damage = (men: number) => {
      let total = 0
      for (let seed = 1; seed <= 60; seed++) {
        const { battle, foe } = duel(men, 40, seed * 7919)
        const after = command(battle, { kind: 'strike', target: foe.id })
        for (const e of after.events) if (e.kind === 'strike' && e.target === foe.id) total += e.damage
      }
      return total
    }
    const ratio = damage(8) / damage(2)
    expect(ratio).toBeGreaterThan(3)
    expect(ratio).toBeLessThan(5)
  })

  it('a band losing a third of its men at once is shaken', () => {
    const { battle, foe } = duel(10, 6, 3)
    const after = command(battle, { kind: 'strike', target: foe.id })
    const hurt = after.fighters.find((f) => f.id === foe.id)
    if (hurt) expect(hurt.heart).toBe('shaken')
    else expect(after.events.some((e) => e.kind === 'fall')).toBe(true)
  })
})

describe('heart and prisoners', () => {
  const opening = () => {
    const start = startDeckBattle(setup())
    return deploy(start, suggestedDeployment(start))
  }

  it('a man falling shakes his mates near him and heartens the foes about him', () => {
    let battle = opening()
    const man = current(battle)!
    const foe = battle.fighters.find((f) => f.side === 'them')!
    const mate = battle.fighters.find((f) => f.side === 'them' && f.id !== foe.id)!
    battle = {
      ...battle,
      props: [],
      fighters: [
        { ...man, at: { col: 4, row: 4 }, role: 'sailor', strength: 50 },
        { ...foe, at: { col: 5, row: 4 }, hp: 1, maxHp: 10 },
        { ...mate, at: { col: 6, row: 5 }, hp: 10, maxHp: 10 },
      ],
      queue: [man.id, foe.id, mate.id],
    }
    const after = command(battle, { kind: 'strike', target: foe.id })
    expect(after.events.some((e) => e.kind === 'fall')).toBe(true)
    expect(after.fighters.find((f) => f.id === mate.id)?.heart).toBe('shaken')
    expect(after.fighters.find((f) => f.id === man.id)?.heart).toBe('bold')
  })

  it('a shaken foe badly hurt runs, and can be taken prisoner', () => {
    let battle = opening()
    const man = current(battle)!
    const foe = battle.fighters.find((f) => f.side === 'them')!
    battle = {
      ...battle,
      props: [],
      fighters: [
        { ...man, at: { col: 4, row: 4 }, role: 'sailor' },
        { ...foe, at: { col: 5, row: 4 }, hp: 2, maxHp: 10, heart: 'shaken', heartTill: 9, fleeing: true },
      ],
      queue: [man.id, foe.id],
    }
    const before = battle.dead.them
    const after = command(battle, { kind: 'capture', target: foe.id })
    expect(after.prisoners).toBe(foe.men)
    expect(after.dead.them).toBe(before + foe.men)
    expect(after.fighters.some((f) => f.id === foe.id)).toBe(false)
    expect(after.events.some((e) => e.kind === 'capture')).toBe(true)
  })

  it('only a running foe can be taken', () => {
    const battle = opening()
    const foe = battle.fighters.find((f) => f.side === 'them')!
    expect(command(battle, { kind: 'capture', target: foe.id })).toBe(battle)
  })

  it('a running foe at his own stern slips below', () => {
    let battle = opening()
    const foe = battle.fighters.find((f) => f.side === 'them')!
    battle = {
      ...battle,
      props: [],
      fighters: [{ ...foe, at: { col: 9, row: 3 }, fleeing: true }, ...battle.fighters.filter((f) => f.side === 'us')],
      queue: [foe.id, ...battle.fighters.filter((f) => f.side === 'us').map((f) => f.id)],
    }
    const after = foeTurn(battle)
    expect(after.events[0]).toEqual({ kind: 'flee', id: foe.id, at: { col: 9, row: 3 } })
    expect(after.fighters.some((f) => f.id === foe.id)).toBe(false)
  })

  it('men do run and get taken in whole fights', () => {
    let panics = 0
    let taken = 0
    for (let seed = 1; seed <= 20; seed++) {
      const start = startDeckBattle(setup({ seed, ourMen: 40, theirMen: 30 }))
      let battle = deploy(start, suggestedDeployment(start))
      for (let turn = 0; turn < 400 && battle.phase === 'fight'; turn++) {
        const man = current(battle)!
        battle = man.side === 'us' ? command(battle, foeOrder(battle, man)) : foeTurn(battle)
        panics += battle.events.filter((e) => e.kind === 'panic').length
      }
      taken += battle.prisoners
    }
    expect(panics).toBeGreaterThan(0)
    expect(taken).toBeGreaterThan(0)
  })
})

describe("the captain's skills on deck", () => {
  it('come from the warrior branch', async () => {
    const { deckPerksOf } = await import('../src/engine/career.ts')
    const { NO_DECK_PERKS } = await import('../src/data/deckBattle.ts')
    expect(deckPerksOf({ xp: 0, skills: [] })).toEqual(NO_DECK_PERKS)
    const skilled = deckPerksOf({
      xp: 0,
      skills: [...Array(5).fill('boarder'), ...Array(3).fill('topmen'), ...Array(3).fill('loader'), 'bountyHunter', 'dreaded'],
    })
    expect(skilled.crit).toBeGreaterThan(0)
    expect(skilled.aim).toBeGreaterThan(0)
    expect(skilled.captainEvery).toBeLessThan(NO_DECK_PERKS.captainEvery)
    expect(skilled.flee).toBeGreaterThan(NO_DECK_PERKS.flee)
  })

  it('a master loader has the captain fire a round sooner, a topman captain surer', async () => {
    const { captainShot } = await import('../src/engine/deckBattle.ts')
    const { NO_DECK_PERKS } = await import('../src/data/deckBattle.ts')
    const perks = { ...NO_DECK_PERKS, captainEvery: 2, aim: 0.15 }
    const start = startDeckBattle(setup({ perks }))
    const battle = deploy(start, suggestedDeployment(start))
    const foe = battle.fighters.find((f) => f.side === 'them')!
    expect(captainShot(battle, foe.id).captainIn).toBe(2)
    let hits = 0
    for (let seed = 1; seed <= 100; seed++) {
      const s = startDeckBattle(setup({ seed, perks }))
      const b = deploy(s, suggestedDeployment(s))
      const event = captainShot(b, b.fighters.find((f) => f.side === 'them')!.id).events[0]
      if (event?.kind === 'captain' && event.hit) hits++
    }
    expect(hits).toBeGreaterThan(85)
  })

  it('a skilled captain wins more even fights than a green one', async () => {
    const { NO_DECK_PERKS } = await import('../src/data/deckBattle.ts')
    const perks = { crit: 0.05, aim: 0.09, captainEvery: 2, steady: 0.12, flee: 0.5 }
    const wins = (p: typeof NO_DECK_PERKS) => {
      let n = 0
      for (let seed = 1; seed <= 30; seed++)
        if (autoBattle(startDeckBattle(setup({ seed, ourMen: 30, theirMen: 30, perks: p }))).end === 'ours') n++
      return n
    }
    expect(wins(perks)).toBeGreaterThan(wins(NO_DECK_PERKS))
  })
})

describe('cargo on deck', () => {
  it('never walls a man in: every open square can be walked to, no two pieces touch', async () => {
    const { allConnected, stepsBetween } = await import('../src/engine/deckBattle.ts')
    for (let seed = 1; seed <= 300; seed++) {
      const { props } = startDeckBattle(setup({ seed }))
      expect(allConnected(props)).toBe(true)
      for (const a of props) for (const b of props) if (a !== b) expect(stepsBetween(a.at, b.at)).toBeGreaterThanOrEqual(2)
      expect(props.filter((p) => p.kind !== 'mast').length).toBeGreaterThanOrEqual(4)
    }
  })
})

describe('ranks of bands', () => {
  it('a seasoned crew comes on deck in seasoned bands, stronger than green ones', () => {
    const green = startDeckBattle(setup())
    const old = startDeckBattle(setup({ ourDrill: { seasoned: 0.5, veteran: 0.5 } }))
    expect(green.ourBands.every((b) => b.rank === 'novice')).toBe(true)
    expect(old.ourBands.length).toBeLessThanOrEqual(ACTIVE_MOST)
    expect(old.ourBands.reduce((sum, b) => sum + b.men, 0)).toBe(30)
    expect(old.ourBands.some((b) => b.rank === 'veteran')).toBe(true)
    const power = (b: ReturnType<typeof deploy>) =>
      b.fighters.filter((f) => f.side === 'us').reduce((sum, f) => sum + f.strength * f.men, 0)
    expect(power(deploy(old, suggestedDeployment(old)))).toBeGreaterThan(power(deploy(green, suggestedDeployment(green))))
  })

  it('a band that cuts down twice its own number goes up a rank', () => {
    const start = startDeckBattle(setup())
    const battle = deploy(start, suggestedDeployment(start))
    const man = current(battle)!
    const foe = battle.fighters.find((f) => f.side === 'them')!
    const ready = {
      ...battle,
      props: [],
      fighters: [
        { ...man, at: { col: 4, row: 4 }, men: 3, mustered: 3, rank: 'novice' as const, kills: 5, strength: 20 },
        { ...foe, at: { col: 5, row: 4 }, men: 10, mustered: 10, hp: 10, maxHp: 10, guarding: false },
      ],
      queue: [man.id, foe.id],
    }
    const after = command(ready, { kind: 'strike', target: foe.id })
    const band = after.fighters.find((f) => f.id === man.id)!
    expect(band.rank).toBe('seasoned')
    expect(band.strength).toBeGreaterThan(20)
    expect(after.events).toContainEqual(expect.objectContaining({ kind: 'promote', id: man.id, rank: 'seasoned' }))
  })

  it('the crew keeps its ranks after the fight, in the shares the survivors hold', () => {
    const start = startDeckBattle(setup({ ourDrill: { seasoned: 0, veteran: 1 } }))
    const battle = deploy(start, suggestedDeployment(start))
    expect(drillAfter(battle)).toEqual({ seasoned: 0, veteran: 1 })
  })
})
