import { describe, expect, it } from 'vitest'
import type { PortId } from '../src/data/ports.ts'
import { PORT_GAME } from '../src/data/tavernGames.ts'
import {
  KARUTA_HAND,
  PATOLLI_MEN,
  PATOLLI_PURSE,
  RIMAU_FEWEST,
  RIMAU_HUNGER,
  RIMAU_MEN,
  RIVAL_GAMBLERS,
  RIVAL_HUNTERS,
  RIVAL_SHARPS,
  RIVAL_TIGERS,
} from '../src/data/tigersCardsAndBeans.ts'
import {
  chooseCard,
  chooseKaruta,
  createKaruta,
  handPoints,
  isDragon,
  isHandOver,
  KARUTA_CARDS,
  playable,
  playKaruta,
  takesOver,
  type Karuta,
  type KarutaMove,
} from '../src/engine/games/karuta.ts'
import {
  choosePatolli,
  createPatolli,
  isMiddle,
  isToll,
  PATOLLI_HOME,
  PATOLLI_RING,
  PATOLLI_WAITING,
  patolliDanger,
  patolliSquare,
  patolliSteps,
  patolliWinner,
  playPatolli,
  type Patolli,
} from '../src/engine/games/patolli.ts'
import {
  chooseRimau,
  createRimau,
  menInDanger,
  playRimau,
  RIMAU_LINES,
  RIMAU_POINTS,
  rimauMen,
  rimauMoves,
  rimauPlace,
  rimauWinner,
  type Rimau,
} from '../src/engine/games/rimau.ts'
import { otherSide, type Side } from '../src/engine/games/side.ts'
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

// --- Rimau

/** A board with tigers and men on these points; the tigers are ours and to move. */
const hunt = (
  tigers: readonly number[],
  men: readonly number[],
  rest: Partial<Rimau> = {},
): Rimau => ({
  ...createRimau('us'),
  board: Array.from({ length: RIMAU_POINTS }, (_, point) =>
    tigers.includes(point) ? 't' : men.includes(point) ? 'm' : '.',
  ).join(''),
  hand: RIMAU_MEN - men.length,
  isTaking: false,
  ...rest,
})

describe('rimau', () => {
  it('has straight lines only, each point on at least one', () => {
    expect(new Set(RIMAU_LINES.flat()).size).toBe(RIMAU_POINTS)
    for (const line of RIMAU_LINES) {
      const places = line.map(rimauPlace)
      const [first, second] = places
      if (!first || !second) throw new Error('a line has two ends')
      for (const { col, row } of places)
        expect(
          (col - first.col) * (second.row - first.row) -
            (row - first.row) * (second.col - first.col),
        ).toBe(0)
    }
  })

  it('starts with the tigers taking one man', () => {
    const game = createRimau('us')
    expect(rimauMoves(game)).toHaveLength(8)
    expect(playRimau(game, { kind: 'step', from: 2, to: 1 })).toBeUndefined()
    const next = playRimau(game, { kind: 'take', at: 7 })
    expect(next && rimauMen(next)).toBe(RIMAU_MEN - 1)
    expect(next?.turn).toBe('them')
  })

  it('lets a tiger over an odd row of men and never over an even one', () => {
    const goals = (men: readonly number[]) =>
      rimauMoves(hunt([2, 34], men)).flatMap((move) =>
        move.kind === 'step' && move.from === 2 ? [move.to] : [],
      )
    expect(goals([7])).toContain(12)
    expect(goals([7, 12])).not.toContain(17)
    expect(goals([7, 12, 17])).toContain(22)
    expect(goals([7, 12, 17, 22, 32])).toContain(35)
    expect(goals([7, 12, 17, 22, 32, 35])).not.toContain(35)
  })

  it('takes every man jumped over', () => {
    const next = playRimau(hunt([2, 34], [7, 12, 17, 0]), { kind: 'step', from: 2, to: 22 })
    expect([...(next?.board ?? '')].filter((mark) => mark === 'm')).toHaveLength(1)
    expect(menInDanger(hunt([2, 34], [7, 12, 17]).board).sort()).toEqual([12, 17, 7])
  })

  it('makes the men lay everybody out before anybody walks', () => {
    const game = hunt([2, 34], [12], { turn: 'them' })
    expect(rimauMoves(game).every(({ kind }) => kind === 'place')).toBe(true)
    expect(rimauMoves({ ...game, hand: 0 }).every(({ kind }) => kind === 'step')).toBe(true)
  })

  it('ends when the tigers are shut in, sated or starved', () => {
    // In the far corners of both mountains, with two men on every way out.
    const shut = hunt([28, 34], [25, 2, 29, 30, 31, 22, 35, 36])
    expect(rimauMoves(shut)).toEqual([])
    expect(rimauWinner(shut)).toBe('them')
    expect(rimauWinner(hunt([2, 34], [12], { hand: RIMAU_FEWEST - 2 }))).toBe('us')
    const crowd = Array.from({ length: 12 }, (_, i) => 5 + i)
    expect(rimauWinner(hunt([28, 34], crowd, { hand: 0 }))).toBeUndefined()
    expect(rimauWinner(hunt([28, 34], crowd, { hand: 0, hungry: RIMAU_HUNGER }))).toBe('them')
  })

  it('counts hunger only once all men are out', () => {
    const walk = { kind: 'step', from: 34, to: 35 } as const
    expect(playRimau(hunt([2, 34], [12]), walk)?.hungry).toBe(0)
    expect(playRimau(hunt([2, 34], [12, 13], { hand: 0 }), walk)).toBeUndefined()
    const crowd = Array.from({ length: 12 }, (_, i) => 5 + i)
    expect(playRimau(hunt([2, 34], crowd, { hand: 0 }), walk)?.hungry).toBe(1)
  })

  it('is played by a tiger who sees a meal and a man who sees the danger', () => {
    const random = createRng(3)
    const meal = chooseRimau(hunt([2, 34], [7, 20, 24]), { depth: 1, slip: 0 }, random)
    expect(meal).toEqual({ kind: 'step', from: 2, to: 12 })
    const guarded = chooseRimau(
      hunt([2, 34], [7, 20, 24], { turn: 'them' }),
      { depth: 2, slip: 0 },
      random,
    )
    const next = guarded && playRimau(hunt([2, 34], [7, 20, 24], { turn: 'them' }), guarded)
    expect(next && menInDanger(next.board)).toEqual([])
  })
})

// --- Karuta: cards are numbered suit by suit, swords, clubs, cups, coins; ace 0, king 11.

const [SWORDS, CLUBS, CUPS] = [0, 12, 24] as const
const card = (suit: number, rank: number): number => suit + rank - 1

const table = (rest: Partial<Karuta>): Karuta => ({
  ...createKaruta('us', createRng(1)),
  trump: card(CLUBS, 5),
  ...rest,
})

const sharp = RIVAL_SHARPS.boatswain

describe('karuta', () => {
  it('deals two hands and a trump from one pack', () => {
    const { hands, trump } = createKaruta('us', createRng(9))
    const all = [...hands.us, ...hands.them, trump]
    expect(all).toHaveLength(2 * KARUTA_HAND + 1)
    expect(new Set(all).size).toBe(all.length)
    expect(all.every((each) => each >= 0 && each < KARUTA_CARDS)).toBe(true)
  })

  it('ranks pips upwards in swords and backwards in cups', () => {
    expect(takesOver(card(SWORDS, 3), card(SWORDS, 8), 'clubs')).toBe(true)
    expect(takesOver(card(CUPS, 3), card(CUPS, 8), 'clubs')).toBe(false)
    expect(takesOver(card(CUPS, 2), card(CUPS, 10), 'clubs')).toBe(true)
  })

  it('lets a trump beat a suit, and a dragon everything but a later dragon', () => {
    expect(takesOver(card(SWORDS, 12), card(CLUBS, 2), 'clubs')).toBe(true)
    expect(takesOver(card(SWORDS, 2), card(CUPS, 12), 'clubs')).toBe(false)
    expect(takesOver(card(CLUBS, 12), card(CUPS, 1), 'clubs')).toBe(true)
    expect(takesOver(card(CUPS, 1), card(CLUBS, 12), 'clubs')).toBe(false)
    expect(takesOver(card(CUPS, 1), card(SWORDS, 1), 'clubs')).toBe(true)
  })

  it('makes a player follow suit, dragons apart', () => {
    const hand = [card(SWORDS, 4), card(CUPS, 1), card(CLUBS, 9)]
    expect(playable(hand, card(SWORDS, 9))).toEqual([card(SWORDS, 4), card(CUPS, 1)])
    expect(playable(hand, card(CUPS, 9))).toEqual(hand)
    expect(playable(hand, card(SWORDS, 1))).toEqual(hand)
  })

  it('asks for a promise first and hears the rival’s with it', () => {
    const game = table({ first: 'them' })
    const random = createRng(2)
    const [first = 0] = game.hands.us
    expect(playKaruta(game, { kind: 'play', card: first }, sharp, random)).toBeUndefined()
    expect(playKaruta(game, { kind: 'bid', tricks: 8 }, sharp, random)).toBeUndefined()
    const next = playKaruta(game, { kind: 'bid', tricks: 3 }, sharp, random)
    expect(next?.bids?.us).toBe(3)
    expect(next?.turn).toBe('them')
  })

  it('doubles the points of a promise kept to the letter', () => {
    expect(handPoints(3, 3)).toBe(6)
    expect(handPoints(4, 3)).toBe(4)
    expect(handPoints(0, 0)).toBe(0)
    const last = table({
      bids: { us: 3, them: 3 },
      tricks: { us: 2, them: 4 },
      hands: { us: [card(SWORDS, 9)], them: [card(SWORDS, 4)] },
      turn: 'us',
    })
    const random = createRng(2)
    const led = playKaruta(last, { kind: 'play', card: card(SWORDS, 9) }, sharp, random)
    const done = led && playKaruta(led, { kind: 'play', card: card(SWORDS, 4) }, sharp, random)
    expect(done?.score).toEqual({ us: 6, them: 4 })
    expect(done && isHandOver(done)).toBe(true)
    expect(done?.turn).toBe('us')
    const dealt = done && playKaruta(done, { kind: 'deal' }, sharp, random)
    expect(dealt?.bids).toBeUndefined()
    expect(dealt?.first).toBe('them')
    expect(dealt?.hands.us).toHaveLength(KARUTA_HAND)
  })

  it('gives a rival who never looks into the other hand', () => {
    const game = table({ bids: { us: 3, them: 3 }, turn: 'them' })
    const others = Array.from({ length: KARUTA_CARDS }, (_, each) => each)
      .filter((each) => each !== game.trump && !game.hands.them.includes(each))
      .slice(0, KARUTA_HAND)
    const swapped = { ...game, hands: { ...game.hands, us: others } }
    for (let seed = 1; seed < 12; seed++)
      expect(chooseCard(swapped, sharp, createRng(seed))).toBe(
        chooseCard(game, sharp, createRng(seed)),
      )
  })
})

// --- Patolli

const mat = (us: readonly number[], them: readonly number[], rest: Partial<Patolli> = {}) => ({
  ...createPatolli('us'),
  men: { us, them },
  isThrown: true,
  ...rest,
})

const WAITING = PATOLLI_WAITING
/** Beans that fall with so many marks up. */
const falling = (marks: number): Rng => {
  let thrown = 0
  return () => (thrown++ < marks ? 0 : 0.9)
}

describe('patolli', () => {
  it('leads round every square of the mat, one beside another', () => {
    const way = Array.from({ length: PATOLLI_RING }, (_, step) => patolliSquare('us', step))
    expect(new Set(way.map(({ x, z }) => `${x},${z}`)).size).toBe(PATOLLI_RING)
    for (const [step, { x, z }] of way.entries()) {
      const next = way[(step + 1) % PATOLLI_RING]
      expect(next && Math.abs(next.x - x) + Math.abs(next.z - z)).toBe(1)
      const { x: hisX, z: hisZ } = patolliSquare('them', (step + PATOLLI_RING / 2) % PATOLLI_RING)
      expect([hisX, hisZ]).toEqual([x, z])
    }
  })

  it('pays the god for an empty throw', () => {
    const next = playPatolli(createPatolli('us'), { kind: 'throw' }, falling(0))
    expect(next?.purse.us).toBe(PATOLLI_PURSE - 1)
    expect(next?.offering).toBe(1)
    expect(next?.turn).toBe('them')
  })

  it('counts five marks double', () => {
    const next = playPatolli(createPatolli('us'), { kind: 'throw' }, falling(5))
    expect(next && patolliSteps(next)[0]?.to).toBe(9)
  })

  it('hits only in the middle and is shut out elsewhere', () => {
    const half = PATOLLI_RING / 2
    const hit = mat([7, WAITING, WAITING], [9 + half, WAITING, WAITING], { marks: 2 })
    expect(isMiddle(9)).toBe(true)
    const next = playPatolli(hit, { kind: 'step', man: 0 }, Math.random)
    expect(next?.men.them[0]).toBe(WAITING)
    expect(next?.purse).toEqual({ us: PATOLLI_PURSE + 1, them: PATOLLI_PURSE - 1 })
    const barred = mat([8, WAITING, WAITING], [10 + half, WAITING, WAITING], { marks: 2 })
    expect(patolliSteps(barred).some(({ man }) => man === 0)).toBe(false)
    expect(patolliDanger(hit.men, 'them', 9 + half)).toBeGreaterThan(0)
    expect(patolliDanger(hit.men, 'us', 7)).toBe(0)
  })

  it('takes a bean at the wedges and gives a throw at the round ends', () => {
    expect(isToll(3)).toBe(true)
    const toll = playPatolli(
      mat([1, 9, 9], [0, 0, 0], { marks: 2 }),
      { kind: 'step', man: 0 },
      Math.random,
    )
    expect(toll?.purse).toEqual({ us: PATOLLI_PURSE - 1, them: PATOLLI_PURSE + 1 })
    expect(toll?.turn).toBe('them')
    const again = playPatolli(
      mat([2, 9, 9], [0, 0, 0], { marks: 2 }),
      { kind: 'step', man: 0 },
      Math.random,
    )
    expect(again?.turn).toBe('us')
    expect(again?.isThrown).toBe(false)
  })

  it('gives the offering to whoever is round first, then counts the beans', () => {
    const near = mat([PATOLLI_RING - 1, PATOLLI_HOME, PATOLLI_HOME], [5, 6, 7], {
      marks: 2,
      purse: { us: 3, them: 6 },
      offering: 3,
    })
    const done = playPatolli(near, { kind: 'step', man: 0 }, Math.random)
    expect(done?.purse).toEqual({ us: 7, them: 5 })
    expect(done?.offering).toBe(0)
    expect(done && patolliWinner(done)).toBe('us')
    const poor = playPatolli(
      { ...near, offering: 0, purse: { us: 3, them: 9 } },
      { kind: 'step', man: 0 },
      Math.random,
    )
    expect(poor && patolliWinner(poor)).toBe('them')
    expect(patolliWinner(mat([0, 1, 2], [0, 1, 2], { purse: { us: 0, them: 9 } }))).toBe('them')
  })

  it('keeps every bean in the game', () => {
    const random = createRng(8)
    let game = createPatolli('us')
    for (let i = 0; i < 900 && !patolliWinner(game); i++) {
      game = playPatolli(game, choosePatolli(game, { slip: 0.3 }, random), random) ?? game
      expect(game.purse.us + game.purse.them + game.offering).toBe(2 * PATOLLI_PURSE)
      expect(game.men.us).toHaveLength(PATOLLI_MEN)
    }
    expect(patolliWinner(game)).toBeDefined()
  })
})

// --- How hard the rivals are, for a beginner.

const wins = (matches: number, isWon: (seed: number) => boolean): number =>
  Array.from({ length: matches }, (_, seed) => isWon(seed + 1)).filter(Boolean).length / matches

const huntWon = (tigers: Side, skill: keyof typeof RIVAL_TIGERS) => (seed: number) => {
  const random = createRng(seed)
  const rival = (tigers === 'us' ? RIVAL_HUNTERS : RIVAL_TIGERS)[skill]
  let game = createRimau(tigers)
  for (let i = 0; i < 400 && !rimauWinner(game); i++) {
    const move = chooseRimau(game, game.turn === 'us' ? { depth: 2, slip: 0.5 } : rival, random)
    game = (move && playRimau(game, move)) ?? game
  }
  return rimauWinner(game) === 'us'
}

const cardsWon = (skill: keyof typeof RIVAL_SHARPS) => (seed: number) => {
  const random = createRng(seed)
  let game = createKaruta(seed % 2 ? 'us' : 'them', random)
  const state = { tricks: 3 }
  for (let i = 0; i < 400; i++) {
    const move: KarutaMove | undefined = isHandOver(game)
      ? { kind: 'deal' }
      : game.bids
        ? chooseKaruta(
            game,
            game.turn === 'us' ? { guesses: 8, slip: 0.5 } : RIVAL_SHARPS[skill],
            random,
          )
        : { kind: 'bid', ...state }
    const next = move && playKaruta(game, move, RIVAL_SHARPS[skill], random)
    if (!next) break
    game = next
  }
  return game.score.us > game.score.them
}

const raceWon = (skill: keyof typeof RIVAL_GAMBLERS) => (seed: number) => {
  const random = createRng(seed)
  let game = createPatolli(seed % 2 ? 'us' : 'them')
  for (let i = 0; i < 900 && !patolliWinner(game); i++) {
    const rival = game.turn === 'us' ? { slip: 0.5 } : RIVAL_GAMBLERS[skill]
    game = playPatolli(game, choosePatolli(game, rival, random), random) ?? game
  }
  return patolliWinner(game) === 'us'
}

describe('a beginner', () => {
  it.each([
    ['tigers', 60, huntWon('us', 'boy'), huntWon('us', 'boatswain')],
    ['men', 60, huntWon('them', 'boy'), huntWon('them', 'boatswain')],
    ['karuta', 120, cardsWon('boy'), cardsWon('boatswain')],
    ['patolli', 200, raceWon('boy'), raceWon('boatswain')],
  ] as const)('beats the boy more often than not and the boatswain seldom: %s', (_, n, boy, bo) => {
    expect(wins(n, boy)).toBeGreaterThan(0.5)
    expect(wins(n, bo)).toBeLessThan(0.42)
  })
})

// --- At the table.

const seatedIn = (portId: PortId, lead: Side = 'us'): GameState => {
  const state: GameState = {
    ...createGame(5),
    location: { kind: 'port', portId },
    games: { boards: [], learned: ['rimau', 'karuta', 'patolli'], purses: {}, opens: 'us' },
  }
  const seated = sitDownHere({ ...state, player: { ...state.player, gold: 500 } }, 15, lead)
  if (!seated.ok) throw new Error(seated.error)
  return seated.state
}

const ourMove = (state: GameState): GameState => {
  const match = matchHere(state)
  if (!match) return state
  const random = createRng(match.rngState + 1)
  if (match.gameId === 'rimau') {
    const move = chooseRimau(match.table, RIVAL_TIGERS.boatswain, random)
    return move ? moveHere(state, { gameId: 'rimau', move }) : state
  }
  if (match.gameId === 'patolli')
    return moveHere(state, {
      gameId: 'patolli',
      move: choosePatolli(match.table, RIVAL_GAMBLERS.boatswain, random),
    })
  if (match.gameId !== 'karuta') return state
  const move: KarutaMove | undefined = isHandOver(match.table)
    ? { kind: 'deal' }
    : match.table.bids
      ? chooseKaruta(match.table, sharp, random)
      : { kind: 'bid', tricks: 3 }
  return move ? moveHere(state, { gameId: 'karuta', move }) : state
}

const goOn = (state: GameState): GameState =>
  matchHere(state)?.table.turn === 'us' ? ourMove(state) : rivalPlaysHere(state)

const storage = () => {
  const kept = new Map<string, string>()
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
}

describe.each([
  ['bantam', 'rimau'],
  ['nagasaki', 'karuta'],
  ['veracruz', 'patolli'],
] as const)('the table in %s', (portId, gameId) => {
  it('plays its own game to a settled end', () => {
    expect(PORT_GAME[portId]).toBe(gameId)
    let state = seatedIn(portId)
    for (let i = 0; i < 900 && !matchHere(state)?.end; i++) state = goOn(state)
    const winner = matchHere(state)?.end?.winner
    expect(winner).toBeDefined()
    expect(state.player.gold).toBe(500 + (winner === 'us' ? 15 : winner === 'draw' ? 0 : -15))
    expect(matchHere(leaveTableHere(state))).toBeUndefined()
  })

  it('goes on after a reload exactly as it would have', () => {
    const played = goOn(goOn(goOn(seatedIn(portId))))
    const box = storage()
    saveGame(box, played)
    const loaded = loadGame(box)
    expect(loaded?.games).toEqual(played.games)
    expect(loaded && goOn(loaded).games).toEqual(goOn(played).games)
  })

  it('clears away a damaged table, not the save', () => {
    const played = goOn(seatedIn(portId))
    const text = JSON.stringify(played)
      .replace(/"board":"t?/, '"board":"tt')
      .replace(/"hands":\{"us":\[/, '"hands":{"us":[99,')
      .replace(/"men":\{"us":\[/, '"men":{"us":[99,')
    expect(text).not.toBe(JSON.stringify(played))
    const box = storage()
    box.setItem(SAVE_KEY, text)
    const loaded = loadGame(box)
    expect(loaded?.player.gold).toBe(played.player.gold)
    expect(loaded?.games?.match).toBeUndefined()
  })
})

it('lets the player choose the tigers or the men, and the tigers begin', () => {
  for (const lead of ['us', 'them'] as const) {
    const match = matchHere(seatedIn('malacca', lead))
    expect(match?.gameId === 'rimau' && match.table.tigers).toBe(lead)
    expect(match?.table.turn).toBe(lead)
    const next = matchHere(goOn(seatedIn('malacca', lead)))
    expect(next?.table.turn).toBe(otherSide(lead))
  }
})

it('has only pips and dragons where they belong', () => {
  const dragons = Array.from({ length: KARUTA_CARDS }, (_, each) => each).filter(isDragon)
  expect(dragons).toEqual([0, 12, 24, 36])
})
