import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PORT_IDS, portTo } from '../src/data/ports.ts'
import { PORT_STATE } from '../src/data/states.ts'
import { errandIn, type Errand } from '../src/engine/errands.ts'
import { passengersIn } from '../src/engine/passengers.ts'
import { settlersIn } from '../src/engine/settlers.ts'
import { createGame, takeErrandHere, type GameState } from '../src/state/game.ts'
import { BoardCorner } from '../src/ui/board/BoardCorner.tsx'
import { boardAt, canHandIn, findAt, type BoardSpot } from '../src/ui/board/boardSpots.ts'
import { handInObstacle, roomObstacle, takeObstacle, wordingOf } from '../src/ui/board/boardText.ts'

const noop = () => {}

const show = (game: GameState, spot?: BoardSpot): string =>
  renderToStaticMarkup(
    createElement(BoardCorner, {
      game,
      portId: 'lisbon',
      spot,
      onSpot: noop,
      onTakeErrand: noop,
      onSupplyErrand: noop,
      onBoardPassengers: noop,
      onBoardSettlers: noop,
    }),
  )

/** Lisbon on the first day whose errand is of this kind. */
const dayOf = (kind: Errand['kind']): GameState => {
  const day = Array.from({ length: 200 }, (_, i) => i + 1).find(
    (each) => errandIn('lisbon', each)?.kind === kind,
  )
  return { ...createGame(7, { startPort: 'lisbon' }), day: day ?? 1 }
}

const supply: Errand = {
  kind: 'supply',
  id: 'lisbon-1',
  from: 'lisbon',
  goodId: 'grain',
  quantity: 15,
  reward: 300,
  dueDay: 400,
}

const carrying = (errand: Errand, quantity: number): GameState => {
  const game = createGame(7, { startPort: 'lisbon' })
  const cargo = { ...game.player.cargo, grain: { ...game.player.cargo.grain, quantity } }
  return { ...game, player: { ...game.player, cargo, errands: [errand] } }
}

describe('the notice board', () => {
  it('moves a paper from the board to the bag when it is taken', () => {
    const game = dayOf('dispatch')
    const [offer] = boardAt(game, 'lisbon').pinned
    expect(offer?.kind).toBe('dispatch')
    const result = takeErrandHere(game, offer?.id ?? '')
    expect(result.ok).toBe(true)
    if (!result.ok || !offer) return
    const after = boardAt(result.state, 'lisbon')
    expect(after.pinned).not.toContainEqual(offer)
    expect(findAt(after, { kind: 'notice', id: offer.id })).toMatchObject({ isTaken: true })
  })

  it.each(['dispatch', 'cargo', 'supply', 'hunt'] as const)('reads a %s paper out', (kind) => {
    const game = dayOf(kind)
    const [offer] = boardAt(game, 'lisbon').pinned
    if (!offer) throw new Error('no offer')
    const page = show(game, { kind: 'notice', id: offer.id })
    expect(page).toContain('Беруся')
    expect(page).toContain('Повісити назад')
    expect(wordingOf(offer).length).toBeGreaterThan(20)
  })

  it('keeps its papers from an enemy of the country', () => {
    const game = dayOf('dispatch')
    const hated = { ...game, reputation: { ...game.reputation, [PORT_STATE.lisbon]: -100 } }
    expect(boardAt(hated, 'lisbon').pinned).toEqual([])
    expect(show(hated)).toContain('не довіряє')
  })

  it('says why a paper cannot be taken', () => {
    const game = dayOf('cargo')
    const [offer] = boardAt(game, 'lisbon').pinned
    if (!offer) throw new Error('no offer')
    const view = boardAt(game, 'lisbon')
    const small = { ...game, player: { ...game.player, holdCapacity: 1 } }
    expect(takeObstacle(small, view, offer)).toContain('місць у трюмі')
    expect(takeObstacle(game, { ...view, carried: [supply, supply] }, offer)).toContain('У сумці')
  })

  it('takes goods only from a voyage and only the whole lot', () => {
    const fresh = carrying(supply, 20)
    expect(handInObstacle(fresh, supply, 'lisbon')).toContain('рейсу')
    const sailed = { ...supply, voyaged: true }
    expect(canHandIn(carrying(sailed, 14), sailed, 'lisbon')).toBe(false)
    expect(canHandIn(carrying(sailed, 15), sailed, 'lisbon')).toBe(true)
    expect(canHandIn(carrying(sailed, 15), sailed, 'genoa')).toBe(false)
    expect(show(carrying(sailed, 15))).toContain('можна здати')
  })
})

describe('travellers on the bench', () => {
  it('shows every party and leaves out those aboard', () => {
    const game = createGame(7, { startPort: 'lisbon' })
    const [first, ...rest] = passengersIn('lisbon', game.day)
    if (!first) throw new Error('no travellers')
    const sailing = { ...game, player: { ...game.player, passengers: [first] } }
    const view = boardAt(sailing, 'lisbon')
    expect(view.waiting).toEqual(rest)
    expect(findAt(view, { kind: 'party', id: first.id })).toMatchObject({ isAboard: true })
    expect(show(sailing, { kind: 'party', id: first.id })).not.toContain('Кличу на борт')
    expect(show(game, { kind: 'party', id: first.id })).toContain('Кличу на борт')
  })

  it('seats the homeless beside them once a village waits', () => {
    const game = createGame(7, { startPort: 'lisbon' })
    const day = Array.from({ length: 300 }, (_, i) => i + 1).find((each) => settlersIn('lisbon', each))
    const village = { name: 'Дзвін', foundedOn: 1, people: 40, sites: {}, met: [] }
    const island = { ...(game.island ?? {}), village } as unknown as NonNullable<GameState['island']>
    const here: GameState = { ...game, day: day ?? 1, island }
    const group = boardAt(here, 'lisbon').settlers
    expect(group).toBeDefined()
    const page = show(here, { kind: 'settlers', id: group?.id ?? '' })
    expect(page).toContain('шукають новий дім')
    expect(page).toContain('Кличу на борт')
  })

  it('will not call more people than there is room for', () => {
    const game = createGame(7, { startPort: 'lisbon' })
    expect(roomObstacle(game, 1)).toBeUndefined()
    expect(roomObstacle({ ...game, player: { ...game.player, holdCapacity: 3 } }, 8)).toContain('8')
  })
})

it('puts every port into the genitive without its preposition', () => {
  for (const id of PORT_IDS) expect(portTo(id)).not.toMatch(/^до (з|зі|із) /)
})
