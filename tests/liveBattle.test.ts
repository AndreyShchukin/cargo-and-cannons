import { describe, expect, it } from 'vitest'
import { GUN_RANGE, BATTLE_SECONDS } from '../src/data/liveBattle.ts'
import { startBattle } from '../src/engine/battle.ts'
import {
  aimOf,
  canBoard,
  gunsManned,
  repairsLeft,
  spreadOf,
  foeHelm,
  foeShot,
  gunsOn,
  sailingSpeed,
  inArc,
  pointOfSail,
  startLive,
  stepLive,
  type LiveBattle,
  type LiveSetup,
} from '../src/engine/liveBattle.ts'
import { DECK_ORDERS, canWithdraw, orderEdge, type DeckOrder } from '../src/engine/deckFight.ts'
import { createRng } from '../src/engine/rng.ts'
import { chargesOf } from '../src/engine/supplies.ts'
import { createGame, finishLiveBattle, type GameState } from '../src/state/game.ts'

const SETUP: LiveSetup = {
  foe: 'sale-rover',
  ship: { type: 'fluyt', hull: 110, cannons: 8 },
  sailors: 30,
  speed: 100,
  charges: 40,
  seed: 5,
}

/** Puts the foe at a point relative to us, both still, our bow to the east. */
const placed = (battle: LiveBattle, x: number, y: number, heading = 0): LiveBattle => ({
  ...battle,
  wind: Math.PI / 2,
  us: { ...battle.us, x: 0, y: 0, heading: 0, speed: 0 },
  them: { ...battle.them, x, y, heading, speed: 0 },
})

const run = (battle: LiveBattle, seconds: number, sails?: number): LiveBattle => {
  let state = battle
  for (let t = 0; t < seconds && !state.end; t += 1 / 30)
    state = stepLive(state, { rudder: 0, ...(sails !== undefined && { sails }) }, 1 / 30)
  return state
}

describe('sailing in battle', () => {
  it('barely moves into the wind and runs fastest with it on the beam or quarter', () => {
    const wind = 0
    // Heading straight into the wind (it blows towards the east, from the west).
    expect(pointOfSail(Math.PI, wind)).toBeLessThan(0.15)
    expect(pointOfSail(Math.PI / 2, wind)).toBeGreaterThan(0.9)
    expect(pointOfSail(0, wind)).toBeGreaterThan(0.7)
  })

  it('turns to starboard with the helm to starboard', () => {
    const battle = placed(startLive(SETUP), 2000, 0)
    const turned = stepLive(battle, { rudder: 1 }, 0.5)
    expect(turned.us.heading).toBeGreaterThan(0)
    const other = stepLive(battle, { rudder: -1 }, 0.5)
    expect(other.us.heading).toBeLessThan(0)
  })
})

describe('broadsides', () => {
  it('splits the guns between the sides, the odd one to port', () => {
    expect(gunsOn(7, 'port')).toBe(4)
    expect(gunsOn(7, 'starboard')).toBe(3)
  })

  it('knows when the foe lies in an arc', () => {
    // Our bow points east, so starboard looks south (down the screen).
    const battle = placed(startLive(SETUP), 0, 150)
    expect(inArc(battle.us, 'starboard', battle.them)).toBe(true)
    expect(inArc(battle.us, 'port', battle.them)).toBe(false)
    const far = placed(startLive(SETUP), 0, GUN_RANGE * 1.5)
    expect(inArc(far.us, 'starboard', far.them)).toBe(false)
  })

  it('spends a charge per gun, then waits to reload', () => {
    const battle = placed(startLive(SETUP), 0, 150, Math.PI / 2)
    const fired = stepLive(battle, { rudder: 0, fire: 'starboard' }, 1 / 60)
    expect(fired.chargesUsed).toBe(4)
    expect(fired.chargesLeft).toBe(36)
    expect(fired.us.reload.starboard).toBeGreaterThan(0)
    const again = stepLive(fired, { rudder: 0, fire: 'starboard' }, 1 / 60)
    expect(again.chargesUsed).toBe(4)
  })

  it('fires only as many guns as there are charges', () => {
    const battle = placed(startLive({ ...SETUP, charges: 2 }), 0, 150, Math.PI / 2)
    const fired = stepLive(battle, { rudder: 0, fire: 'port' }, 1 / 60)
    expect(fired.chargesUsed).toBe(2)
    const empty = stepLive(fired, { rudder: 0, fire: 'starboard' }, 1 / 60)
    expect(empty.chargesUsed).toBe(2)
    expect(empty.us.reload.starboard).toBe(0)
  })

  it('hurts the foe when she lies close in the arc', () => {
    const battle = placed(startLive(SETUP), 0, 90, 0)
    const fired = run(stepLive(battle, { rudder: 0, fire: 'starboard' }, 1 / 60), 1)
    expect(fired.them.hull).toBeLessThan(battle.them.hull)
  })
})

describe('kinds of shot', () => {
  const volley = (battle: LiveBattle, shot: 'round' | 'chain' | 'grape'): LiveBattle =>
    run(stepLive(battle, { rudder: 0, fire: 'starboard', shot }, 1 / 60), 1)

  it('chain shot tears the rigging and slows the foe, hardly scratching the hull', () => {
    const battle = placed(startLive(SETUP), 0, 90)
    const round = volley(battle, 'round')
    const chain = volley(battle, 'chain')
    expect(chain.them.rigging).toBeLessThan(1)
    expect(round.them.rigging).toBe(1)
    expect(battle.them.hull - chain.them.hull).toBeLessThan(battle.them.hull - round.them.hull)
    expect(sailingSpeed(chain.them, chain.wind)).toBeLessThan(sailingSpeed(round.them, round.wind))
  })

  it('grape kills men but not the hull, and only at close range', () => {
    const close = placed(startLive(SETUP), 0, 90)
    const swept = volley(close, 'grape')
    expect(swept.them.sailors).toBeLessThan(close.them.sailors)
    expect(swept.them.hull).toBe(close.them.hull)
    const far = placed(startLive(SETUP), 0, GUN_RANGE * 0.8)
    expect(volley(far, 'grape').them.sailors).toBe(far.them.sailors)
  })
})

describe('how each kind of captain fights', () => {
  it('a pirate loads grape when close and a merchant chain to slow her pursuer', () => {
    const pirate = placed(startLive(SETUP), 0, 100)
    expect(foeShot(pirate)).toBe('grape')
    const merchant = placed(startLive({ ...SETUP, foe: 'anna', ourAttack: true }), 0, 180)
    expect(foeShot(merchant)).toBe('chain')
  })

  it('a merchant turns away to run; a pirate turns towards us', () => {
    // The foe lies to the south heading east; we are to the north of her.
    const merchant = placed(startLive({ ...SETUP, foe: 'anna', ourAttack: true }), 0, 250)
    expect(foeHelm(merchant).rudder).toBeGreaterThan(0)
    const pirate = placed(startLive(SETUP), 0, 250)
    expect(foeHelm(pirate).rudder).toBeLessThan(0)
  })
})

describe('boarding', () => {
  const alongside = (sailors: number, foe: LiveSetup['foe'] = 'anna'): LiveBattle =>
    placed(startLive({ ...SETUP, foe, sailors, ourAttack: true }), 0, 40)

  it('is offered only when the ships lie close', () => {
    expect(canBoard(alongside(30))).toBe(true)
    expect(canBoard(placed(startLive(SETUP), 0, 200))).toBe(false)
  })

  /** Runs the fight for the deck until it is decided one way or the other. */
  const fightOut = (battle: LiveBattle, pick?: (battle: LiveBattle) => DeckOrder): LiveBattle => {
    let state = battle
    for (let t = 0; t < 180 && state.grapple && !state.end; t += 1 / 30) {
      const deck = pick?.(state)
      state = stepLive(state, { rudder: 0, ...(deck && { deck }) }, 1 / 30)
    }
    return state
  }

  it('locks the ships together, then the bigger crew usually carries the deck', () => {
    let carried = 0
    for (let seed = 0; seed < 20; seed++) {
      const start = { ...alongside(60), rngState: seed }
      const grappled = stepLive(start, { rudder: 0, board: true }, 1 / 60)
      expect(grappled.grapple?.by).toBe('us')
      const done = fightOut(grappled)
      expect(done.grapple).toBeUndefined()
      if (done.end === 'captured') carried++
      else expect(done.lastBoarding?.carried).toBe(false)
    }
    expect(carried).toBeGreaterThan(14)
  })

  it('thrown back, the boarders lose men and must wait to try again', () => {
    for (let seed = 0; seed < 20; seed++) {
      const start = { ...alongside(5), rngState: seed }
      const done = fightOut(stepLive(start, { rudder: 0, board: true }, 1 / 60))
      if (done.end) continue
      expect(done.us.sailors).toBeLessThan(5)
      expect(canBoard(done)).toBe(false)
      return
    }
    throw new Error('every tiny boarding party carried the deck')
  })

  it('a captain who reads the lookout and answers each order wins far more often', () => {
    const answer = (battle: LiveBattle): DeckOrder => {
      const hint = battle.grapple?.hint ?? 'hold'
      return DECK_ORDERS.find((order) => order !== 'withdraw' && orderEdge(order, hint) > 0) ?? 'hold'
    }
    const wins = (pick?: (battle: LiveBattle) => DeckOrder) => {
      let carried = 0
      for (let seed = 0; seed < 40; seed++) {
        const start = { ...placed(startLive({ ...SETUP, sailors: 30, ourAttack: true }), 0, 40), rngState: seed }
        const done = fightOut(stepLive(start, { rudder: 0, board: true }, 1 / 60), pick)
        if (done.end === 'captured') carried++
      }
      return carried
    }
    // Thirty against the rover's forty: rushing blindly loses, answering her orders mostly wins.
    expect(wins(answer)).toBeGreaterThan(wins() + 15)
  })

  it('half the crew boards and the other half keeps the guns firing', () => {
    const start = placed(startLive({ ...SETUP, sailors: 30, ourAttack: true }), 0, 40)
    const all = stepLive(start, { rudder: 0, board: true }, 1 / 60)
    expect(all.grapple?.ourMen).toBe(30)
    const half = stepLive(start, { rudder: 0, board: true, party: 'half' }, 1 / 60)
    expect(half.grapple?.ourMen).toBe(15)
    expect(gunsManned(half.grapple)).toBe(true)
    expect(gunsManned(all.grapple)).toBe(false)
  })

  it('lashed together, the crews haul the ships side by side', () => {
    const start = placed(startLive({ ...SETUP, sailors: 30, ourAttack: true }), 30, 60, 1)
    let battle = stepLive(start, { rudder: 0, board: true }, 1 / 60)
    for (let t = 0; t < 3 && battle.grapple; t += 1 / 30) battle = stepLive(battle, { rudder: 0, deck: 'hold' }, 1 / 30)
    const gap = Math.hypot(battle.them.x - battle.us.x, battle.them.y - battle.us.y)
    expect(gap).toBeLessThan((battle.us.beam + battle.them.beam) / 2 + 6)
    expect(Math.abs(Math.sin(battle.them.heading - battle.us.heading))).toBeLessThan(0.1)
  })

  it("the captain's pistol fired into the fight takes a foe", () => {
    const start = placed(startLive({ ...SETUP, sailors: 30, ourAttack: true }), 0, 40)
    let fired = 0
    for (let seed = 0; seed < 20; seed++) {
      const grappled = stepLive({ ...start, rngState: seed }, { rudder: 0, board: true }, 1 / 60)
      const shot = stepLive(grappled, { rudder: 0, pistol: { x: 0, y: 40 } }, 1 / 60)
      expect(shot.grapple?.pistol).toBeGreaterThan(0)
      fired += grappled.them.sailors - shot.them.sailors
    }
    expect(fired).toBeGreaterThan(10)
  })

  it('the boarders can go back while the fight is still on the other deck', () => {
    const start = placed(startLive({ ...SETUP, sailors: 30, ourAttack: true }), 0, 40)
    const grappled = stepLive(start, { rudder: 0, board: true }, 1 / 60)
    expect(grappled.grapple && canWithdraw(grappled.grapple, 'us')).toBe(true)
    const done = fightOut(grappled, () => 'withdraw')
    expect(done.end).toBeUndefined()
    expect(done.grapple).toBeUndefined()
    expect(done.lastBoarding?.carried).toBe(false)
    expect(done.us.sailors).toBeLessThan(30)
  })

  it('a pirate who outnumbers a battered ship boards her', () => {
    const battle = placed(startLive({ ...SETUP, foe: 'algiers-corsair', sailors: 20 }), 0, 50)
    const battered = { ...battle, us: { ...battle.us, hull: 40 } }
    expect(stepLive(battered, { rudder: 0 }, 1 / 60).grapple?.by).toBe('them')
    // A ship still sound is shot at first.
    expect(stepLive(battle, { rudder: 0 }, 1 / 60).grapple).toBeUndefined()
  })
})

describe('patching up', () => {
  it('mends the hull while the guns stand idle, a limited number of times', () => {
    const battle = placed(startLive(SETUP), 0, 700)
    const hurt = {
      ...battle,
      us: { ...battle.us, hull: 50, rigging: 0.5, reload: { port: 3, starboard: 0 } },
    }
    const started = stepLive(hurt, { rudder: 0, repair: true }, 1 / 60)
    expect(started.repairing).toBeGreaterThan(0)
    const busy = stepLive(started, { rudder: 0, fire: 'starboard' }, 1 / 60)
    expect(busy.chargesUsed).toBe(0)
    expect(busy.us.reload.port).toBe(started.us.reload.port)
    const done = run(started, 9)
    expect(done.repairing).toBeUndefined()
    expect(done.us.hull).toBeGreaterThan(55)
    expect(done.us.rigging).toBeGreaterThan(0.6)
    expect(repairsLeft(done)).toBe(1)
  })
})

describe('how a battle ends', () => {
  it('a foe left to fight a ship lying still wins in the end', () => {
    const battle = run(startLive({ ...SETUP, foe: 'dunkirker', seed: 3 }), BATTLE_SECONDS, 0)
    // Shot to pieces or boarded once battered: beaten either way.
    expect(battle.end).toBe('beaten')
  })

  it('sailing clear of a pirate is an escape; of a chased merchant, a prize lost', () => {
    const away = placed(startLive(SETUP), 900, 0)
    expect(stepLive(away, { rudder: 0 }, 1 / 60).end).toBe('escaped')
    const chased = placed(startLive({ ...SETUP, foe: 'anna', ourAttack: true }), 900, 0)
    expect(stepLive(chased, { rudder: 0 }, 1 / 60).end).toBe('withdrew')
  })

  it('a foe whose hull is gone is sunk', () => {
    const battle = placed(startLive(SETUP), 0, 90)
    const sinking = { ...battle, them: { ...battle.them, hull: 0.5 } }
    const fired = run(stepLive(sinking, { rudder: 0, fire: 'starboard' }, 1 / 60), 1)
    expect(fired.end).toBe('sunk')
  })
})

describe('settling the battle at the helm', () => {
  const fighting = (): GameState => {
    const game = createGame(6)
    const battle = startBattle('sale-rover', createRng(1))
    return { ...game, encounter: { foe: 'sale-rover', battle } }
  }

  it('keeps the hull, crew and charges as they were left and pays the spoils', () => {
    const state = fighting()
    const before = chargesOf(state.stores, state.ship.cannons)
    const done = finishLiveBattle(state, {
      end: 'sunk',
      hull: state.ship.hull - 10,
      sailors: state.crew.sailors - 1,
      chargesUsed: Math.min(before, 4),
      enemy: { hull: 0, cannons: 6, sailors: 20, rigging: 1 },
      seconds: 95,
    })
    if (!done.ok) throw new Error(done.error)
    expect(done.state.ship.hull).toBe(state.ship.hull - 10)
    expect(done.state.crew.sailors).toBe(state.crew.sailors - 1)
    expect(chargesOf(done.state.stores, state.ship.cannons)).toBe(before - Math.min(before, 4))
    expect(done.state.encounter?.battle?.end).toBe('sunk')
    expect(done.state.encounter?.battle?.live).toEqual({ seconds: 95, lost: 1 })
    expect(done.state.encounter?.spoils?.gold).toBeGreaterThan(0)
    expect(done.state.player.gold).toBeGreaterThan(state.player.gold)
  })

  it('a lost battle costs a third of the gold', () => {
    const state = fighting()
    const done = finishLiveBattle(state, {
      end: 'beaten',
      hull: 1,
      sailors: state.crew.sailors,
      chargesUsed: 0,
      enemy: { hull: 50, cannons: 6, sailors: 40, rigging: 1 },
      seconds: 60,
    })
    if (!done.ok) throw new Error(done.error)
    expect(done.state.ship.hull).toBe(1)
    expect(done.state.encounter?.spoils?.cargoTaken).toBe(true)
    expect(done.state.player.gold).toBeLessThan(state.player.gold)
  })

  it('needs a battle under way', () => {
    const done = finishLiveBattle(createGame(6), {
      end: 'sunk',
      hull: 1,
      sailors: 1,
      chargesUsed: 0,
      enemy: { hull: 0, cannons: 0, sailors: 0, rigging: 1 },
      seconds: 1,
    })
    expect(done.ok).toBe(false)
  })
})

describe('aiming guides', () => {
  it('trains the guns square off the side when the foe is out of the arc', () => {
    const battle = placed(startLive(SETUP), 0, -2000)
    const aim = aimOf(battle.us, 'starboard', battle.them, 'round')
    expect(aim.angle).toBeCloseTo(Math.PI / 2)
    expect(aim.lead).toBeUndefined()
  })

  it('leads a foe in the arc, and the broadside flies the way the guide shows', () => {
    const battle = placed(startLive(SETUP), 30, 200, 0)
    const moving = { ...battle, them: { ...battle.them, speed: 20 } }
    const aim = aimOf(moving.us, 'starboard', moving.them, 'round')
    expect(aim.lead).toBeDefined()
    expect(aim.lead!.x).toBeGreaterThan(30)
    const fired = stepLive(moving, { rudder: 0, fire: 'starboard' }, 1 / 60)
    const ours = fired.balls.filter((ball) => ball.by === 'us')
    expect(ours.length).toBeGreaterThan(0)
    for (const ball of ours) {
      const flight = Math.atan2(ball.vy, ball.vx)
      // Each ball strays at most the spread off the guide's line (the ship's own way bends it a hair).
      expect(Math.abs(flight - aim.angle)).toBeLessThan((spreadOf('round') + 1) * (Math.PI / 180))
      expect(ball.range).toBeGreaterThanOrEqual(ball.left)
    }
  })

  it('marks a hit with the kind of shot that struck', () => {
    let battle = placed(startLive(SETUP), 0, 120, 0)
    battle = stepLive(battle, { rudder: 0, shot: 'chain', fire: 'starboard' }, 1 / 60)
    for (let t = 0; t < 1.5; t += 1 / 60) battle = stepLive(battle, { rudder: 0, shot: 'chain' }, 1 / 60)
    const hits = battle.flashes.filter((flash) => flash.kind === 'hit')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.some((flash) => flash.shot === 'chain')).toBe(true)
  })
})
