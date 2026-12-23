import { describe, expect, it } from 'vitest'
import { COURSES, RIVAL_EYES, SHOTS_EACH, type AimGameId } from '../src/data/aimGames.ts'
import { BONES, RIVAL_FINGERS, SWEEP_POINTS, TOSSES_EACH } from '../src/data/bikkelen.ts'
import type { PortId } from '../src/data/ports.ts'
import { PORT_GAME, type TavernGameId } from '../src/data/tavernGames.ts'
import {
  aimWinner,
  bedPoints,
  chooseShot,
  createAimGame,
  pointsOf,
  pushDisc,
  runShot,
  shotsLeft,
  type AimGame,
} from '../src/engine/games/aimGame.ts'
import {
  bikkelenWinner,
  createBikkelen,
  endToss,
  grabPoints,
  leastBones,
  reachOf,
  tossBall,
} from '../src/engine/games/bikkelen.ts'
import { createRng } from '../src/engine/rng.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import { loadGame, SAVE_KEY, saveGame } from '../src/state/save.ts'
import {
  grabHere,
  leaveTableHere,
  matchHere,
  rivalPlaysHere,
  shootHere,
  sitDownHere,
  tossHere,
} from '../src/state/tavernGames.ts'

const AIM_GAMES: readonly AimGameId[] = ['shoveGroat', 'trouMadame']

const board = (id: AimGameId, rest: Partial<AimGame> = {}): AimGame => ({
  ...createAimGame(id, 'us'),
  ...rest,
})

/** The power that sends a coin this far on an empty board. */
const powerFor = (id: AimGameId, distance: number): number =>
  Math.sqrt(2 * COURSES[id].drag * distance) / COURSES[id].topSpeed

describe('shovegroat', () => {
  it('pays only for coins clear of the lines', () => {
    expect(bedPoints(0)).toBe(3)
    expect(bedPoints(0.3)).toBe(0)
    expect(bedPoints(-0.8)).toBe(2)
    expect(bedPoints(1.6)).toBe(1)
    expect(bedPoints(1.9)).toBe(0)
  })

  it('slides a coin as far as its push carries it, from either end', () => {
    const power = powerFor('shoveGroat', COURSES.shoveGroat.startZ)
    for (const side of ['us', 'them'] as const) {
      const [coin] = runShot('shoveGroat', board('shoveGroat'), side, { aim: 0, power }).discs
      expect(coin?.side).toBe(side)
      expect(Math.abs(coin?.z ?? 9)).toBeLessThan(0.05)
    }
  })

  it('takes a coin that fell short or went over the edge off the board', () => {
    expect(runShot('shoveGroat', board('shoveGroat'), 'us', { aim: 0, power: 0.1 }).discs).toEqual(
      [],
    )
    expect(runShot('shoveGroat', board('shoveGroat'), 'us', { aim: 0, power: 1 }).discs).toEqual([])
    expect(
      runShot('shoveGroat', board('shoveGroat'), 'us', { aim: 0.55, power: 0.8 }).discs,
    ).toEqual([])
  })

  it('lets one coin knock another out of its strip', () => {
    const before = board('shoveGroat', { discs: [{ x: 0, z: 0, side: 'them' }] })
    const after = runShot('shoveGroat', before, 'us', { aim: 0, power: 0.75 })
    expect(pointsOf('shoveGroat', before, 'them')).toBe(3)
    expect(after.discs.find(({ side }) => side === 'them')?.z ?? -9).toBeLessThan(-0.4)
  })
})

describe('trou-madame', () => {
  it('has gates that fill the board from side to side', () => {
    const { arches, halfWidth } = COURSES.trouMadame
    expect(arches).toHaveLength(11)
    expect(arches[5]?.x).toBeCloseTo(0)
    expect(arches[0]?.x).toBeGreaterThan(-halfWidth)
    expect(new Set(arches.map(({ points }) => points)).size).toBe(6)
  })

  it('scores a ball in a gate once and shuts the gate behind it', () => {
    const first = runShot('trouMadame', board('trouMadame'), 'us', { aim: 0, power: 0.7 })
    expect(first.gates[5]).toBe('us')
    expect(pointsOf('trouMadame', first, 'us')).toBe(10)
    const second = runShot('trouMadame', first, 'them', { aim: 0, power: 0.7 })
    expect(second.gates[5]).toBe('us')
    expect(second.discs).toHaveLength(1)
  })

  it('gives the points to the owner of a ball knocked in', () => {
    const lying = board('trouMadame', { discs: [{ x: 0, z: -1.8, side: 'them' }] })
    const after = runShot('trouMadame', lying, 'us', { aim: 0, power: 0.75 })
    expect(after.gates[5]).toBe('them')
  })
})

describe('games of a steady hand', () => {
  it('films a shot that ends where the shot itself does', () => {
    for (const id of AIM_GAMES) {
      const shot = { aim: 0.1, power: 0.66 }
      const filmed = runShot(id, board(id), 'us', shot, true)
      expect(filmed.frames.length).toBeGreaterThan(30)
      expect(filmed.discs).toEqual(runShot(id, board(id), 'us', shot).discs)
    }
  })

  it('refuses a shot no hand could make', () => {
    const push = (aim: number, power: number) =>
      pushDisc('shoveGroat', board('shoveGroat'), { aim, power }, createRng(1))
    expect(push(2, 0.5)).toBeUndefined()
    expect(push(0, 1.5)).toBeUndefined()
    expect(push(Number.NaN, 0.5)).toBeUndefined()
  })

  it('ends when both have sent all they had', () => {
    for (const id of AIM_GAMES) {
      const random = createRng(3)
      let game = createAimGame(id, 'them')
      expect([shotsLeft(game, 'us'), shotsLeft(game, 'them')]).toEqual([SHOTS_EACH, SHOTS_EACH])
      for (let i = 0; i < 2 * SHOTS_EACH; i++) {
        expect(aimWinner(id, game)).toBeUndefined()
        const shot = chooseShot(id, game, RIVAL_EYES.boy, random)
        game = pushDisc(id, game, shot, random) ?? game
      }
      expect(aimWinner(id, game)).toBeDefined()
      expect(pushDisc(id, game, { aim: 0, power: 0.6 }, random)).toBeUndefined()
    }
  })

  it('pits the boy against the boatswain unequally', () => {
    let boatswain = 0
    for (let seed = 0; seed < 12; seed++) {
      const random = createRng(seed * 31 + 7)
      let game = createAimGame('shoveGroat', seed % 2 ? 'us' : 'them')
      while (!aimWinner('shoveGroat', game)) {
        const eyes = game.turn === 'us' ? RIVAL_EYES.boatswain : RIVAL_EYES.boy
        game =
          pushDisc('shoveGroat', game, chooseShot('shoveGroat', game, eyes, random), random) ?? game
      }
      if (aimWinner('shoveGroat', game) === 'us') boatswain += 1
    }
    expect(boatswain).toBeGreaterThanOrEqual(9)
  })
})

describe('bikkelen', () => {
  it('pays only when the ball is caught with enough bones in hand', () => {
    expect(grabPoints(2, { taken: [0, 1], isCaught: true })).toBe(2)
    expect(grabPoints(2, { taken: [0], isCaught: true })).toBe(0)
    expect(grabPoints(1, { taken: [0, 1, 2], isCaught: false })).toBe(0)
    expect(grabPoints(1, { taken: [0, 1, 2, 3, 4, 5], isCaught: true })).toBe(BONES + SWEEP_POINTS)
  })

  it('asks for one more bone each round and ends after five', () => {
    const random = createRng(5)
    let game = createBikkelen('us', random)
    const asked: number[] = []
    while (!bikkelenWinner(game)) {
      if (game.turn === 'us') asked.push(leastBones(game))
      const aloft = tossBall(game, 'usual')
      const next = aloft && endToss(aloft, reachOf(aloft, RIVAL_FINGERS.sailor, random), random)
      if (!next) throw new Error('the toss did not end')
      game = next
    }
    expect(asked).toEqual([1, 2, 3, 4, 5])
    expect(game.tosses).toBe(2 * TOSSES_EACH)
  })

  it('refuses a bone taken twice and a catch without a toss', () => {
    const random = createRng(5)
    const game = createBikkelen('us', random)
    expect(endToss(game, { taken: [0], isCaught: true }, random)).toBeUndefined()
    const aloft = tossBall(game, 'usual')
    expect(aloft && tossBall(aloft, 'usual')).toBeUndefined()
    expect(aloft && endToss(aloft, { taken: [1, 1], isCaught: true }, random)).toBeUndefined()
    expect(aloft && endToss(aloft, { taken: [6], isCaught: true }, random)).toBeUndefined()
  })
})

const seatedIn = (portId: PortId): GameState => {
  const game = createGame(7)
  const outcome = sitDownHere(
    {
      ...game,
      location: { kind: 'port', portId },
      player: { ...game.player, gold: 500 },
      games: {
        boards: [],
        learned: ['shoveGroat', 'trouMadame', 'bikkelen'],
        purses: {},
        opens: 'us',
      },
    },
    15,
  )
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome.state
}

const ourMove = (state: GameState): GameState =>
  matchHere(state)?.gameId === 'bikkelen'
    ? grabHere(tossHere(state, 'usual'), { taken: [2, 0, 1, 3, 4], isCaught: true })
    : shootHere(state, { aim: 0.02, power: 0.64 })

const storage = () => {
  const kept = new Map<string, string>()
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
}

const PORTS_OF_STAGE = [
  ['london', 'shoveGroat'],
  ['marseille', 'trouMadame'],
  ['antwerp', 'bikkelen'],
] as const satisfies readonly (readonly [PortId, TavernGameId])[]

describe.each(PORTS_OF_STAGE)('the table in %s', (portId, gameId) => {
  it('plays its own game to a settled end', () => {
    expect(PORT_GAME[portId]).toBe(gameId)
    let state = seatedIn(portId)
    for (let i = 0; i < 40 && !matchHere(state)?.end; i++)
      state = matchHere(state)?.table.turn === 'us' ? ourMove(state) : rivalPlaysHere(state)
    const end = matchHere(state)?.end
    expect(end).toBeDefined()
    expect(state.player.gold).toBe(end?.winner === 'us' ? 515 : end?.winner === 'draw' ? 500 : 485)
    expect(matchHere(leaveTableHere(state))).toBeUndefined()
  })

  it('goes on after a reload exactly as it would have', () => {
    const played = ourMove(seatedIn(portId))
    const box = storage()
    saveGame(box, played)
    const loaded = loadGame(box)
    expect(loaded?.games).toEqual(played.games)
    expect(loaded && rivalPlaysHere(loaded).games).toEqual(rivalPlaysHere(played).games)
  })

  it('clears away a damaged table, not the save', () => {
    const played = ourMove(seatedIn(portId))
    const text = JSON.stringify(played).replace(/"(discs|bones)":\[/, '"$1":[7,')
    const box = storage()
    box.setItem(SAVE_KEY, text)
    const loaded = loadGame(box)
    expect(loaded?.player.gold).toBe(played.player.gold)
    expect(loaded?.games?.match).toBeUndefined()
  })
})

it('counts a toss cut short by closing the page as lost', () => {
  const box = storage()
  saveGame(box, tossHere(seatedIn('antwerp'), 'slow'))
  const loaded = loadGame(box)
  const match = loaded && matchHere(loaded)
  expect(match?.gameId === 'bikkelen' && match.table.aloft).toBe('slow')
  const after = loaded && matchHere(grabHere(loaded, { taken: [], isCaught: false }))
  expect(after?.gameId === 'bikkelen' && after.table.points.us).toBe(0)
})
