import { describe, expect, it } from 'vitest'
import { PORTS, type PortId } from '../src/data/ports.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import {
  COLLECTION,
  COLLECTOR_NICKNAME,
  FIRST_WIN_XP,
  PORT_GAME,
  RIVALS,
  TABLE_PURSE,
  type TavernGameId,
} from '../src/data/tavernGames.ts'
import {
  chooseMove,
  countOf,
  createAlquerque,
  movesIn,
  neighboursOf,
  playMove,
  POINTS,
  winnerOf,
  type Alquerque,
} from '../src/engine/games/alquerque.ts'
import type { Side } from '../src/engine/games/side.ts'
import {
  boardsMissing,
  NO_GAMES,
  nicknameOf,
  purseIn,
  rivalAt,
} from '../src/engine/games/tavernTable.ts'
import { createRng } from '../src/engine/rng.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import { loadGame, SAVE_KEY, saveGame } from '../src/state/save.ts'
import {
  favourBar,
  gamesOf,
  leaveTableHere,
  matchHere,
  playHere,
  rivalPlaysHere,
  sitDownHere,
  tableHere,
  takeFavourHere,
} from '../src/state/tavernGames.ts'

const on = (rows: string, rest: Partial<Alquerque> = {}): Alquerque => ({
  board: rows.replace(/\s/g, ''),
  turn: 'us',
  quiet: 0,
  ...rest,
})

describe('alquerque', () => {
  it('starts with twelve men a side and an empty middle', () => {
    const { board } = createAlquerque()
    expect(board).toHaveLength(POINTS)
    expect(countOf(board, 'us')).toBe(12)
    expect(countOf(board, 'them')).toBe(12)
    expect(board[12]).toBe('.')
  })

  it('joins every other point by diagonals', () => {
    expect(neighboursOf(12)).toHaveLength(8)
    expect(neighboursOf(7)).toHaveLength(4)
    expect(neighboursOf(0).sort((a, b) => a - b)).toEqual([1, 5, 6])
  })

  it('never steps back, but may capture backwards', () => {
    const steps = movesIn(on('..... ..... ..u.. ..... t....'))
    expect(steps.every(({ to }) => to < 15)).toBe(true)
    const [jump, ...others] = movesIn(on('..... ..... ..u.. ..t.. .....'))
    expect(jump).toEqual({ from: 12, over: 17, to: 22 })
    expect(others).toEqual([])
  })

  it('makes a capture compulsory and lets the same man jump on', () => {
    const start = on('..... .t... ..... .t... .u..u')
    expect(movesIn(start)).toEqual([{ from: 21, over: 16, to: 11 }])
    const midway = playMove(start, 21, 11)
    expect(midway).toMatchObject({ turn: 'us', jumping: 11 })
    const done = midway && playMove(midway, 11, 1)
    expect(done?.board).toBe('.u......................u')
    expect(done && winnerOf(done)).toBe('us')
  })

  it('refuses moves the rules forbid', () => {
    expect(playMove(createAlquerque(), 24, 12)).toBeUndefined()
    expect(playMove(createAlquerque(), 0, 5)).toBeUndefined()
  })

  it('is lost by whoever cannot move', () => {
    expect(winnerOf(on('u.... ..... ..... ..... ..tt.', { turn: 'us' }))).toBeUndefined()
    expect(winnerOf(on('utt.. ttt.. ttt.. ..... .....'))).toBe('them')
  })

  it('is counted after a long spell without captures', () => {
    const board = 'uu... ..... ..... ..... ....t'
    expect(winnerOf(on(board, { quiet: 20 }))).toBe('us')
    expect(winnerOf(on('u.... ..... ..... ..... ....t', { quiet: 20 }))).toBe('draw')
  })

  it('always ends, and the better player wins far more often', () => {
    let boatswain = 0
    const games = 12
    for (let seed = 0; seed < games; seed++) {
      const random = createRng(seed)
      let game = createAlquerque()
      let moves = 0
      while (!winnerOf(game)) {
        const habits = game.turn === 'us' ? RIVALS.boy : RIVALS.sailor
        const move = chooseMove(game, habits, random)
        const next = move && playMove(game, move.from, move.to)
        if (!next) throw new Error('the rival made a move the rules forbid')
        game = next
        expect(++moves).toBeLessThan(500)
      }
      if (winnerOf(game) === 'them') boatswain++
    }
    expect(boatswain).toBeGreaterThan(games * 0.7)
  })
})

/** A docked game whose lesson is behind the captain, with money to stake. */
const inPort = (learned = true): GameState => {
  const game = createGame(7)
  return {
    ...game,
    location: { kind: 'port', portId: 'lisbon' },
    player: { ...game.player, gold: 500 },
    ...(learned && { games: { boards: [], learned: ['alquerque'], purses: {} } }),
  }
}

const seated = (stake: number, learned = true, opens: Side = 'us'): GameState => {
  const game = inPort(learned)
  const outcome = sitDownHere({ ...game, games: { ...gamesOf(game), opens } }, stake)
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome.state
}

const withTable = (state: GameState, table: Alquerque): GameState => {
  const games = gamesOf(state)
  if (games.match?.gameId !== 'alquerque') throw new Error('no match')
  return { ...state, games: { ...games, match: { ...games.match, table } } }
}

const won = (stake: number, learned = true): GameState =>
  playHere(withTable(seated(stake, learned), on('..... ..... ..... .t... .u...')), 21, 11)

const lost = (stake: number): GameState =>
  rivalPlaysHere(withTable(seated(stake), on('..... ..... .t... .u... .....', { turn: 'them' })))

describe('the gaming table', () => {
  it('stands only in open ports whose game is ready', () => {
    for (const portId of Object.keys(PORT_GAME) as PortId[]) expect(PORTS[portId]).toBeDefined()
    expect(
      tableHere({ ...inPort(), location: { kind: 'port', portId: 'arkhangelsk' } }),
    ).toBeUndefined()
    expect(tableHere(inPort())?.gameId).toBe('alquerque')
  })

  it('seats the same sailor all day, never one from this very port', () => {
    for (let day = 1; day < 60; day++) {
      expect(rivalAt('lisbon', day, 0)).toEqual(rivalAt('lisbon', day, 0))
      expect(rivalAt('lisbon', day, 0).home).not.toBe('lisbon')
    }
  })

  it('takes the stake before the first move', () => {
    expect(seated(15).player.gold).toBe(485)
    const poor = inPort()
    expect(sitDownHere({ ...poor, player: { ...poor.player, gold: 4 } }, 5)).toEqual({
      ok: false,
      error: 'not-enough-gold',
    })
    expect(sitDownHere(inPort(), 1000)).toEqual({ ok: false, error: 'bad-stake' })
  })

  it('plays the first match for nothing', () => {
    expect(sitDownHere(inPort(false), 15).ok).toBe(false)
    const after = won(0, false)
    expect(after.player.gold).toBe(500)
    expect(favourBar(after, 'sailor')).toBe('nothing-won')
    expect(tableHere(leaveTableHere(after))?.isLesson).toBe(false)
  })

  it('pays a win from the purse and gives the board and experience once', () => {
    const before = inPort()
    const first = won(40)
    expect(first.player.gold).toBe(540)
    expect(purseIn(gamesOf(first), 'lisbon', first.day)).toBe(TABLE_PURSE - 40)
    expect(first.career.xp).toBe(before.career.xp + FIRST_WIN_XP)
    expect(gamesOf(first).boards).toEqual(['alquerque'])
    const again = sitDownHere(leaveTableHere(first), 40)
    if (!again.ok) throw new Error(again.error)
    const second = playHere(withTable(again.state, on('..... ..... ..... .t... .u...')), 21, 11)
    expect(second.player.gold).toBe(580)
    expect(second.career.xp).toBe(first.career.xp)
    // 20 ducats are left: too little for the big stake until the table has earned more.
    expect(sitDownHere(leaveTableHere(second), 40)).toEqual({ ok: false, error: 'purse-empty' })
    expect(purseIn(gamesOf(second), 'lisbon', second.day + 2)).toBe(40)
  })

  it('names the captain once every family has given its board', () => {
    const withBoards = (boards: readonly TavernGameId[]) => ({ ...NO_GAMES, boards })
    expect(nicknameOf(undefined)).toBeUndefined()
    expect(COLLECTION).toHaveLength(15)
    // Every board can be won in some open port.
    for (const family of COLLECTION) expect(Object.values(PORT_GAME)).toContain(family)
    const most = COLLECTION.filter((id) => id !== 'mangala')
    expect(boardsMissing(withBoards(most))).toEqual(['mangala'])
    expect(nicknameOf(withBoards(most))).toBeUndefined()
    // A kinsman of the mangala stands for the whole family.
    expect(nicknameOf(withBoards([...most, 'sungka']))).toBe(COLLECTOR_NICKNAME)
  })

  it('lets the rival open the first match and then takes turns', () => {
    const turns: Side[] = []
    let state = inPort(false)
    for (const stake of [0, 5, 5]) {
      const outcome = sitDownHere(state, stake)
      if (!outcome.ok) throw new Error(outcome.error)
      turns.push(matchHere(outcome.state)?.table.turn ?? 'us')
      const games = gamesOf(outcome.state)
      state = leaveTableHere({ ...outcome.state, games: { ...games, learned: ['alquerque'] } })
    }
    expect(turns).toEqual(['them', 'us', 'them'])
  })

  it('teaches the game with a ship’s boy across the table', () => {
    for (let day = 1; day < 20; day++)
      expect(tableHere({ ...inPort(false), day })?.rival.skill).toBe('boy')
  })

  it('gives a beginner a fair chance against a sailor', () => {
    const beginner = { depth: 2, slip: 0.5 }
    let wins = 0
    const games = 40
    for (let seed = 0; seed < games; seed++) {
      const random = createRng(seed * 97 + 3)
      let game = createAlquerque(seed % 2 ? 'us' : 'them')
      while (!winnerOf(game)) {
        const move = chooseMove(game, game.turn === 'us' ? beginner : RIVALS.sailor, random)
        const next = move && playMove(game, move.from, move.to)
        if (!next) throw new Error('no move')
        game = next
      }
      if (winnerOf(game) === 'us') wins++
    }
    expect(wins / games).toBeGreaterThan(0.3)
    expect(wins / games).toBeLessThan(0.7)
  })

  it('keeps the stake of a lost or abandoned match', () => {
    const beaten = lost(15)
    expect(matchHere(beaten)?.end?.winner).toBe('them')
    expect(beaten.player.gold).toBe(485)
    const left = leaveTableHere(seated(15))
    expect(left.player.gold).toBe(485)
    expect(matchHere(left)).toBeUndefined()
    expect(tableHere(left)?.rival).not.toEqual(tableHere(inPort())?.rival)
  })

  it('swaps the winnings for prices or for the man himself, once', () => {
    const game = won(15)
    const home = matchHere(game)?.rival.home
    if (!home) throw new Error('no rival')
    const told = takeFavourHere(game, 'prices')
    expect(told.player.gold).toBe(500)
    expect(told.seenMarkets[home]).toEqual({ day: game.day, stocks: game.market[home] })
    expect(purseIn(gamesOf(told), 'lisbon', told.day)).toBe(TABLE_PURSE)
    expect(takeFavourHere(told, 'sailor')).toBe(told)
    const joined = takeFavourHere(game, 'sailor')
    expect(joined.crew.sailors).toBe(game.crew.sailors + 1)
    expect(favourBar(won(5), 'prices')).toBe('stake-too-small')
    const { max } = SHIP_TYPES[game.ship.type].crew
    expect(favourBar({ ...game, crew: { ...game.crew, sailors: max } }, 'sailor')).toBe('no-berths')
  })

  it('goes on after a reload exactly as it would have', () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    }
    const state = seated(15)
    const move = movesIn(createAlquerque())[0]
    if (!move) throw new Error('no moves')
    const moved = playHere(state, move.from, move.to)
    saveGame(storage, moved)
    const loaded = loadGame(storage)
    if (!loaded) throw new Error('not loaded')
    expect(matchHere(loaded)).toEqual(matchHere(moved))
    expect(matchHere(rivalPlaysHere(loaded))).toEqual(matchHere(rivalPlaysHere(moved)))
    // A damaged table is cleared away; the rest of the save survives.
    const broken = JSON.parse(store.get(SAVE_KEY) ?? '{}')
    broken.games.match.table.board = 'x'
    store.set(SAVE_KEY, JSON.stringify(broken))
    const mended = loadGame(storage)
    expect(mended?.player.gold).toBe(485)
    expect(mended && matchHere(mended)).toBeUndefined()
  })
})
