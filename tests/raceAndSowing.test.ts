import { describe, expect, it } from 'vitest'
import type { PortId } from '../src/data/ports.ts'
import {
  COWRIE_WORTH,
  PACHISI_GOAL,
  RIVAL_RUNNERS,
  RIVAL_SOWERS,
  SOWING_BOARDS,
  SOWING_IDS,
  type SowingId,
} from '../src/data/raceAndSowing.ts'
import { familyOf, PORT_GAME, type TavernGameId } from '../src/data/tavernGames.ts'
import {
  choosePachisi,
  createPachisi,
  dangerAt,
  HOME,
  isCastle,
  pachisiSquare,
  pachisiSteps,
  pachisiWinner,
  playPachisi,
  RING,
  WAITING,
  type Pachisi,
} from '../src/engine/games/pachisi.ts'
import {
  chooseSowing,
  createSowing,
  goalOf,
  playSowing,
  sowFrom,
  sowingMoves,
  sowingWinner,
  STORE,
  type Sowing,
} from '../src/engine/games/sowing.ts'
import { createRng, type Rng } from '../src/engine/rng.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import { loadGame, SAVE_KEY, saveGame } from '../src/state/save.ts'
import {
  leaveTableHere,
  matchHere,
  moveHere,
  rivalPlaysHere,
  sitDownHere,
} from '../src/state/tavernGames.ts'

const sum = (seeds: readonly number[]): number => seeds.reduce((all, each) => all + each, 0)

/** A board with these seeds and no others; ours to play. */
const laid = (id: SowingId, seeds: Record<number, number>, rest: Partial<Sowing> = {}): Sowing => ({
  ...createSowing(id, 'us'),
  pits: Array.from({ length: 2 * SOWING_BOARDS[id].pits }, (_, pit) => seeds[pit] ?? 0),
  ...rest,
})

describe('sowing', () => {
  it('drops one seed a pit, on round the rival’s side', () => {
    const next = playSowing('mangala', createSowing('mangala', 'us'), 4)
    expect(next?.pits.slice(4, 9)).toEqual([0, 5, 5, 5, 5])
    expect(next).toMatchObject({ turn: 'them', last: { side: 'us', from: 4, seeds: 4 } })
  })

  it('mangala takes a last pit of two or four with the like behind it, on either side', () => {
    const game = laid('mangala', { 3: 4, 4: 3, 5: 1, 6: 2, 7: 1, 9: 5 })
    // The pits after the sowing: 4, 2, 3, 2 — the three stops the run.
    expect(sowFrom('mangala', game, 'us', 3).won).toEqual([7])
    const run = laid('mangala', { 3: 4, 4: 3, 5: 1, 6: 3, 7: 1, 9: 5 })
    expect(sowFrom('mangala', run, 'us', 3).won).toEqual([7, 6, 5, 4])
    expect(playSowing('mangala', run, 3)?.stores.us).toBe(12)
  })

  it('oware takes twos and threes from the rival alone, and never all he has', () => {
    const game = laid('oware', { 4: 4, 5: 1, 6: 1, 7: 2, 8: 1, 10: 5 })
    expect(sowFrom('oware', game, 'us', 4).won).toEqual([8, 7, 6])
    const bare = laid('oware', { 0: 3, 4: 4, 5: 1, 6: 1, 7: 2, 8: 1 })
    expect(sowFrom('oware', bare, 'us', 4).won).toEqual([])
  })

  it('oware makes a player feed a rival who has nothing', () => {
    expect(sowingMoves('oware', laid('oware', { 0: 2, 3: 1, 5: 1, 4: 3 }))).toEqual([4, 5])
  })

  it('sungka sows into its own store alone, and once more after ending there', () => {
    const own = laid('sungka', { 4: 3, 8: 2 })
    const again = playSowing('sungka', own, 4)
    expect(again).toMatchObject({ turn: 'us', stores: { us: 1, them: 0 } })
    const { laps } = sowFrom('sungka', laid('sungka', { 6: 9, 13: 1 }), 'us', 6)
    expect(laps[0]?.falls).toEqual([STORE, 7, 8, 9, 10, 11, 12, 13, 0])
  })

  it('sungka goes on from a full pit, and takes what faces an empty one of its own', () => {
    const relay = laid('sungka', { 0: 1, 1: 1, 10: 5, 13: 2 })
    const sown = sowFrom('sungka', relay, 'us', 0)
    expect(sown.laps.map(({ from }) => from)).toEqual([0, 1])
    expect(sown.won).toEqual([10, 3])
    expect(sown.stores.us).toBe(6)
  })

  it('mpale keeps to its own rows and takes the two pits facing', () => {
    // From the outer row round the corner into the inner one, over against the rival's pits.
    const game = laid('mpale', { 7: 2, 30: 3, 17: 4, 20: 1 })
    const sown = sowFrom('mpale', game, 'us', 7)
    expect(sown.laps[0]?.falls).toEqual([8, 9])
    expect(sown.won).toEqual([30, 17])
    expect(sown.stores.us).toBe(7)
    const nearEmpty = laid('mpale', { 7: 2, 17: 4 })
    expect(sowFrom('mpale', nearEmpty, 'us', 7).won).toEqual([])
  })

  it('mpale moves single seeds only when there is nothing else, and into empty pits', () => {
    expect(sowingMoves('mpale', laid('mpale', { 0: 2, 5: 1 }))).toEqual([0])
    expect(sowingMoves('mpale', laid('mpale', { 4: 1, 5: 1 }))).toEqual([5])
  })

  it('counts each side its own seeds after a long quiet', () => {
    const { quiet } = SOWING_BOARDS.mangala
    const over = playSowing(
      'mangala',
      laid('mangala', { 0: 1, 4: 5, 8: 3 }, { quiet: quiet - 1 }),
      0,
    )
    expect(over).toMatchObject({ isOver: true, stores: { us: 6, them: 3 } })
    expect(over && sowingWinner('mangala', over)).toBe('us')
  })

  it.each(SOWING_IDS)('every sailor plays %s by the rules to an end, and no seed is lost', (id) => {
    const all = 2 * SOWING_BOARDS[id].pits * SOWING_BOARDS[id].seeds
    for (const habits of Object.values(RIVAL_SOWERS[id]))
      for (let seed = 1; seed < 9; seed++) {
        const random = createRng(seed)
        let game = createSowing(id, seed % 2 ? 'us' : 'them')
        while (!sowingWinner(id, game)) {
          const from = chooseSowing(id, game, habits, random)
          const next = from === undefined ? undefined : playSowing(id, game, from)
          if (!next) throw new Error('the sailor made a move the rules refuse')
          game = next
          expect(sum(game.pits) + game.stores.us + game.stores.them).toBe(all)
        }
        expect(sowingMoves(id, game)).toEqual([])
      }
  })

  it('settles a match at once when more than half is won', () => {
    const nearly = laid('mangala', { 0: 1, 1: 1, 8: 9 }, { stores: { us: 23, them: 14 } })
    expect(goalOf('mangala')).toBe(25)
    expect(playSowing('mangala', nearly, 0)).toMatchObject({ isOver: true, stores: { us: 25 } })
  })
})

/** Shells that fall just so: so many mouths up. */
const mouthsUp = (...throws: number[]): Rng => {
  const left = throws.flatMap((mouths) =>
    Array.from({ length: 6 }, (_, i) => (i < mouths ? 0 : 0.9)),
  )
  return () => left.shift() ?? 0.9
}

describe('pachisi', () => {
  const at = (
    us: readonly number[],
    them: readonly number[] = [WAITING, WAITING, WAITING, WAITING],
    rest: Partial<Pachisi> = {},
  ): Pachisi => ({ ...createPachisi('us'), men: { us, them }, ...rest })

  it('goes round the cross square by square, and both sides share the ring', () => {
    for (let step = 1; step < HOME; step++) {
      const a = pachisiSquare('us', step - 1)
      const b = pachisiSquare('us', step)
      expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z))).toBe(1)
    }
    const squares = Array.from({ length: RING }, (_, step) => pachisiSquare('us', step))
    expect(new Set(squares.map(({ x, z }) => `${x},${z}`)).size).toBe(RING)
    for (let step = 0; step < RING; step++) {
      expect(pachisiSquare('them', (step + RING / 2) % RING)).toEqual(squares[step])
      expect(isCastle((step + RING / 2) % RING)).toBe(isCastle(step))
    }
  })

  it('counts shells by their mouths, and gives another throw for a grace', () => {
    expect(COWRIE_WORTH).toEqual([25, 10, 2, 3, 4, 5, 6])
    const thrown = playPachisi(createPachisi('us'), { kind: 'throw' }, mouthsUp(1))
    expect(thrown).toMatchObject({ mouths: 1, isThrown: true, turn: 'us' })
    const run = thrown && playPachisi(thrown, { kind: 'step', man: 0 }, mouthsUp())
    expect(run?.men.us[0]).toBe(9)
    expect(run).toMatchObject({ turn: 'us', isThrown: false })
  })

  it('sends a man who is hit back to the start and throws again', () => {
    // Our square 4 is the rival's 22.
    const game = at([2, -1, -1, -1], [22, -1, -1, -1], { mouths: 2, isThrown: true })
    const hit = playPachisi(game, { kind: 'step', man: 0 }, mouthsUp())
    expect(hit?.men.them[0]).toBe(WAITING)
    expect(hit).toMatchObject({ turn: 'us', last: { isHit: true, isAgain: true } })
  })

  it('keeps a castle shut while the rival stands in it', () => {
    const game = at([4, -1, -1, -1], [24, -1, -1, -1], { mouths: 2, isThrown: true })
    expect(isCastle(6)).toBe(true)
    expect(pachisiSteps(game).map(({ man }) => man)).toEqual([1, 2, 3])
    expect(dangerAt(game.men, 'them', 24)).toBe(0)
  })

  it('lets a player wait, and ends when two men are home', () => {
    const game = at([HOME, 36, 3, 3], undefined, { mouths: 4, isThrown: true })
    expect(playPachisi(game, { kind: 'wait' }, mouthsUp())).toMatchObject({
      turn: 'them',
      men: game.men,
    })
    const won = playPachisi(game, { kind: 'step', man: 1 }, mouthsUp())
    expect(won && pachisiWinner(won)).toBe('us')
    expect(PACHISI_GOAL).toBe(2)
  })

  it('makes every sailor play by the rules to an end', () => {
    for (const habits of Object.values(RIVAL_RUNNERS))
      for (let seed = 1; seed < 12; seed++) {
        const random = createRng(seed)
        let game = createPachisi(seed % 2 ? 'us' : 'them')
        while (!pachisiWinner(game)) {
          const next = playPachisi(game, choosePachisi(game, habits, random), random)
          if (!next) throw new Error('the sailor made a move the rules refuse')
          game = next
        }
      }
  })
})

const seatedIn = (portId: PortId, boards: readonly TavernGameId[] = []): GameState => {
  const game = createGame(7)
  const outcome = sitDownHere(
    {
      ...game,
      location: { kind: 'port', portId },
      player: { ...game.player, gold: 500 },
      games: {
        boards,
        learned: ['mangala', 'oware', 'sungka', 'mpale', 'pachisi'],
        purses: {},
        opens: 'us',
      },
    },
    15,
  )
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome.state
}

const ourMove = (state: GameState): GameState => {
  const match = matchHere(state)
  const random = createRng(1)
  if (match?.gameId === 'pachisi')
    return moveHere(state, {
      gameId: 'pachisi',
      move: choosePachisi(match.table, RIVAL_RUNNERS.boatswain, random),
    })
  const id = SOWING_IDS.find((each) => each === match?.gameId)
  if (!match || !id || match.gameId !== id) throw new Error('no board here')
  const from = chooseSowing(id, match.table, RIVAL_SOWERS[id].boatswain, random)
  return from === undefined ? state : moveHere(state, { gameId: id, move: from })
}

const goOn = (state: GameState): GameState =>
  matchHere(state)?.table.turn === 'us' ? ourMove(state) : rivalPlaysHere(state)

const playedOut = (start: GameState): GameState => {
  let state = start
  for (let i = 0; i < 900 && !matchHere(state)?.end; i++) state = goOn(state)
  return state
}

const storage = () => {
  const kept = new Map<string, string>()
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
}

describe.each([
  ['istanbul', 'mangala'],
  ['elmina', 'oware'],
  ['manila', 'sungka'],
  ['mozambique', 'mpale'],
  ['goa', 'pachisi'],
] as const)('the table in %s', (portId, gameId) => {
  it('plays its own game to a settled end', () => {
    expect(PORT_GAME[portId]).toBe(gameId)
    const state = playedOut(seatedIn(portId))
    const winner = matchHere(state)?.end?.winner
    expect(winner).toBeDefined()
    expect(state.player.gold).toBe(500 + (winner === 'us' ? 15 : winner === 'draw' ? 0 : -15))
    expect(matchHere(leaveTableHere(state))).toBeUndefined()
  })

  it('goes on after a reload exactly as it would have', () => {
    const played = goOn(goOn(seatedIn(portId)))
    const box = storage()
    saveGame(box, played)
    const loaded = loadGame(box)
    expect(loaded?.games).toEqual(played.games)
    expect(loaded && goOn(loaded).games).toEqual(goOn(played).games)
  })

  it('clears away a damaged table, not the save', () => {
    const played = goOn(seatedIn(portId))
    const text = JSON.stringify(played)
      .replace(/"pits":\[/, '"pits":[-3,')
      .replace(/"men":\{"us":\[/, '"men":{"us":[99,')
    expect(text).not.toBe(JSON.stringify(played))
    const box = storage()
    box.setItem(SAVE_KEY, text)
    const loaded = loadGame(box)
    expect(loaded?.player.gold).toBe(played.player.gold)
    expect(loaded?.games?.match).toBeUndefined()
  })
})

it('brings the board of a family to the collection once', () => {
  expect(familyOf('sungka')).toBe('mangala')
  const win = (boards: readonly TavernGameId[]): GameState => {
    const seated = seatedIn('istanbul', boards)
    const match = matchHere(seated)
    if (match?.gameId !== 'mangala' || !seated.games) throw new Error('no mangala here')
    const table = laid('mangala', { 0: 1, 1: 1, 8: 9 }, { stores: { us: 23, them: 14 } })
    const ready = { ...seated, games: { ...seated.games, match: { ...match, table } } }
    return moveHere(ready, { gameId: 'mangala', move: 0 })
  }
  expect(win([]).games?.boards).toEqual(['mangala'])
  expect(matchHere(win([]))?.end?.isFirstWin).toBe(true)
  expect(win(['oware']).games?.boards).toEqual(['oware'])
  expect(matchHere(win(['oware']))?.end?.isFirstWin).toBe(false)
})
