import { hasBank } from '../data/bank.ts'
import type { PortId } from '../data/ports.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import {
  familyOf,
  FIRST_WIN_XP,
  PORT_GAME,
  PRICES_STAKE,
  RIVALS,
  STAKES,
  type TavernGameId,
} from '../data/tavernGames.ts'
import { noteRates } from '../engine/bank.ts'
import { gainXp } from '../engine/career.ts'
import { withDrill } from '../engine/crew.ts'
import { chooseShot, createAimGame, pushDisc, type Shot } from '../engine/games/aimGame.ts'
import { chooseMove, createAlquerque, playMove } from '../engine/games/alquerque.ts'
import { createBikkelen, endToss, reachOf, tossBall, type Grab } from '../engine/games/bikkelen.ts'
import { chooseKaruta, createKaruta, playKaruta } from '../engine/games/karuta.ts'
import { chooseMill, createMill, playMill } from '../engine/games/mill.ts'
import { createMorra, playMorra } from '../engine/games/morra.ts'
import { choosePachisi, createPachisi, playPachisi } from '../engine/games/pachisi.ts'
import { choosePatolli, createPatolli, playPatolli } from '../engine/games/patolli.ts'
import { chooseRimau, createRimau, playRimau } from '../engine/games/rimau.ts'
import { chooseSevens, createSevens, playSevens } from '../engine/games/sevens.ts'
import { chooseSowing, createSowing, playSowing } from '../engine/games/sowing.ts'
import { chooseTablut, createTablut, playTablut } from '../engine/games/tablut.ts'
import { chooseTrictrac, createTrictrac, playTrictrac } from '../engine/games/trictrac.ts'
import { chooseZara, createZara, playZara } from '../engine/games/zara.ts'
import { otherSide, type Side } from '../engine/games/side.ts'
import {
  matchSeed,
  NO_GAMES,
  purseIn,
  rivalAt,
  seatNow,
  tableWinner,
  withPurse,
  type TableMove,
  type Favour,
  type GameTable,
  type Rival,
  type TavernGames,
  type TavernMatch,
} from '../engine/games/tavernTable.ts'
import { RIVAL_EYES } from '../data/aimGames.ts'
import { RIVAL_BESIEGERS, RIVAL_KINGS, RIVAL_MILLERS, RIVAL_RACERS } from '../data/boardGames.ts'
import { RIVAL_FACES, RIVAL_HEADS } from '../data/chanceGames.ts'
import { RIVAL_RUNNERS, RIVAL_SOWERS, SOWING_IDS, type SowingId } from '../data/raceAndSowing.ts'
import {
  RIVAL_GAMBLERS,
  RIVAL_HUNTERS,
  RIVAL_SHARPS,
  RIVAL_TIGERS,
} from '../data/tigersCardsAndBeans.ts'
import { RIVAL_FINGERS, type BallPace } from '../data/bikkelen.ts'
import { withRng, type Rng } from '../engine/rng.ts'
import { dockedPort, withCrew, type AtSeaError, type GameState } from './game.ts'

export const gamesOf = (state: GameState): TavernGames => state.games ?? NO_GAMES

const withGames = (state: GameState, games: TavernGames): GameState => ({ ...state, games })

/** The match on the table in the port the ship lies in, played or just finished. */
export const matchHere = (state: GameState): TavernMatch | undefined => {
  const match = gamesOf(state).match
  return match && match.portId === dockedPort(state) ? match : undefined
}

/** The gaming table of this port as the player finds it; undefined where none is played. */
export type TableOffer = {
  gameId: TavernGameId
  rival: Rival
  purse: number
  /** The first match of a game new to the player is for nothing, with hints. */
  isLesson: boolean
  /** Who moves first: the two sides take turns from match to match, as moving first is a handicap. */
  opens: Side
}

export const tableHere = (state: GameState): TableOffer | undefined => {
  const portId = dockedPort(state)
  const gameId = portId && PORT_GAME[portId]
  if (!portId || !gameId) return undefined
  const games = gamesOf(state)
  const isLesson = !games.learned.includes(gameId)
  const rival = rivalAt(portId, state.day, seatNow(games, portId, state.day))
  return {
    gameId,
    // The rules are best learned from somebody who plays no better.
    rival: isLesson ? { ...rival, skill: 'boy' } : rival,
    purse: purseIn(games, portId, state.day),
    isLesson,
    opens: games.opens ?? 'them',
  }
}

export type SitDownError = 'no-game' | 'bad-stake' | 'not-enough-gold' | 'purse-empty'
export type SitDownOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: SitDownError | AtSeaError }

/** Why this stake cannot be played for now, if it cannot. */
export const stakeBar = (
  state: GameState,
  offer: TableOffer,
  stake: number,
): SitDownError | undefined => {
  if (offer.isLesson) return stake === 0 ? undefined : 'bad-stake'
  if (!STAKES.some((each) => each === stake)) return 'bad-stake'
  if (state.player.gold < stake) return 'not-enough-gold'
  return offer.purse < stake ? 'purse-empty' : undefined
}

const withGold = (state: GameState, change: number): GameState => ({
  ...state,
  player: { ...state.player, gold: state.player.gold + change },
})

const laidOut = ({ gameId, opens, rival }: TableOffer, lead: Side, random: Rng): GameTable => {
  switch (gameId) {
    case 'alquerque':
      return { gameId, table: createAlquerque(opens) }
    case 'bikkelen':
      return { gameId, table: createBikkelen(opens, random) }
    case 'morra':
      return { gameId, table: createMorra(RIVAL_FACES[rival.skill], random) }
    case 'zara':
      return { gameId, table: createZara(opens) }
    case 'sevens':
      return { gameId, table: createSevens(opens) }
    case 'mill':
      return { gameId, table: createMill(opens) }
    case 'tablut':
      return { gameId, table: createTablut(opens, lead) }
    case 'trictrac':
      return { gameId, table: createTrictrac(opens) }
    case 'mangala':
    case 'oware':
    case 'sungka':
    case 'mpale':
      return { gameId, table: createSowing(gameId, opens) }
    case 'pachisi':
      return { gameId, table: createPachisi(opens) }
    case 'rimau':
      return { gameId, table: createRimau(lead) }
    case 'karuta':
      return { gameId, table: createKaruta(opens, random) }
    case 'patolli':
      return { gameId, table: createPatolli(opens) }
    default:
      return { gameId, table: createAimGame(gameId, opens) }
  }
}

/** Put the stake down and start a match. `lead`: who has the king or the tigers, where there are any. */
export const sitDownHere = (state: GameState, stake: number, lead: Side = 'us'): SitDownOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const offer = tableHere(state)
  if (!offer) return { ok: false, error: 'no-game' }
  const bar = stakeBar(state, offer, stake)
  if (bar) return { ok: false, error: bar }
  const games = gamesOf(state)
  const seat = seatNow(games, portId, state.day)
  const [laid, rngState] = withRng(matchSeed(portId, state.day, seat) ^ 0x5bd1, (random) =>
    laidOut(offer, lead, random),
  )
  const match: TavernMatch = { ...laid, portId, rival: offer.rival, stake, rngState }
  return {
    ok: true,
    state: withGames(withGold(state, -stake), { ...games, opens: otherSide(offer.opens), match }),
  }
}

const added = (list: readonly TavernGameId[], id: TavernGameId): readonly TavernGameId[] =>
  list.includes(id) ? list : [...list, id]

/** Takes the match after a move and, if that ends it, settles it. */
const afterMove = (state: GameState, match: TavernMatch): GameState => {
  const games = gamesOf(state)
  const winner = tableWinner(match)
  if (!winner) return withGames(state, { ...games, match })
  const { gameId, portId, stake } = match
  const isWon = winner === 'us'
  const isFirstWin = isWon && !games.boards.some((id) => familyOf(id) === familyOf(gameId))
  const change = isWon ? -stake : winner === 'them' ? stake : 0
  const paid = isWon ? 2 * stake : winner === 'draw' ? stake : 0
  const settled = withPurse(games, portId, state.day, change)
  const rewarded = isFirstWin ? { ...state, career: gainXp(state.career, FIRST_WIN_XP) } : state
  return withGames(withGold(rewarded, paid), {
    ...settled,
    learned: added(games.learned, gameId),
    boards: isFirstWin ? added(games.boards, gameId) : games.boards,
    match: { ...match, end: { winner, isFirstWin } },
  })
}

/** Why the stake cannot be doubled now: either side must be able to pay it. */
export const raiseBar = (
  state: GameState,
  { portId, stake }: TavernMatch,
): 'not-enough-gold' | 'purse-empty' | undefined => {
  if (state.player.gold < stake) return 'not-enough-gold'
  return purseIn(gamesOf(state), portId, state.day) < 2 * stake ? 'purse-empty' : undefined
}

/** Takes the match after a move that may have doubled the stake: the player lays down as much again. */
const afterRace = (state: GameState, before: TavernMatch, after: TavernMatch): GameState => {
  const isRaised =
    before.gameId === 'trictrac' &&
    after.gameId === 'trictrac' &&
    after.table.doublings > before.table.doublings
  return isRaised
    ? afterMove(withGold(state, -before.stake), { ...after, stake: 2 * before.stake })
    : afterMove(state, after)
}

/** The match, if it is still on and `side` is to move. */
const matchAwaiting = (state: GameState, side: Side): TavernMatch | undefined => {
  const match = matchHere(state)
  return match && !match.end && match.table.turn === side ? match : undefined
}

/** The player's move at alquerque; a move the rules forbid changes nothing. */
export const playHere = (state: GameState, from: number, to: number): GameState => {
  const match = matchAwaiting(state, 'us')
  if (match?.gameId !== 'alquerque') return state
  const table = playMove(match.table, from, to)
  return table ? afterMove(state, { ...match, table }) : state
}

/** The player sends a coin or a ball. */
export const shootHere = (state: GameState, shot: Shot): GameState => {
  const match = matchAwaiting(state, 'us')
  if (match?.gameId !== 'shoveGroat' && match?.gameId !== 'trouMadame') return state
  const { gameId } = match
  const [table, rngState] = withRng(match.rngState, (random) =>
    pushDisc(gameId, match.table, shot, random),
  )
  return table ? afterMove(state, { ...match, table, rngState }) : state
}

/** The player tosses the ball. It is in the save at once, so a toss cannot be taken back. */
export const tossHere = (state: GameState, pace: BallPace): GameState => {
  const match = matchAwaiting(state, 'us')
  if (match?.gameId !== 'bikkelen') return state
  const table = tossBall(match.table, pace)
  return table ? afterMove(state, { ...match, table }) : state
}

/** The player's toss is over, the ball caught or on the floor. */
export const grabHere = (state: GameState, grab: Grab): GameState => {
  const match = matchAwaiting(state, 'us')
  if (match?.gameId !== 'bikkelen') return state
  const [table, rngState] = withRng(match.rngState, (random) => endToss(match.table, grab, random))
  return table ? afterMove(state, { ...match, table, rngState }) : state
}

type SowingMatch = Extract<TavernMatch, { gameId: SowingId }>

const isSowing = (match: TavernMatch): match is SowingMatch =>
  SOWING_IDS.some((id) => id === match.gameId)

const afterTableMove = (
  match: TavernMatch,
  { gameId, move }: TableMove,
  random: Rng,
): TavernMatch | undefined => {
  if (gameId === 'morra' && match.gameId === 'morra') {
    const table = playMorra(match.table, move, RIVAL_FACES[match.rival.skill], random)
    return table && { ...match, table }
  }
  if (gameId === 'zara' && match.gameId === 'zara') {
    const table = playZara(match.table, move, random)
    return table && { ...match, table }
  }
  if (gameId === 'sevens' && match.gameId === 'sevens') {
    const table = playSevens(match.table, move, random)
    return table && { ...match, table }
  }
  if (gameId === 'mill' && match.gameId === 'mill') {
    const table = playMill(match.table, move)
    return table && { ...match, table }
  }
  if (gameId === 'tablut' && match.gameId === 'tablut') {
    const table = playTablut(match.table, move)
    return table && { ...match, table }
  }
  if (gameId === 'trictrac' && match.gameId === 'trictrac') {
    const table = playTrictrac(match.table, move, random)
    return table && { ...match, table }
  }
  if (gameId === 'pachisi' && match.gameId === 'pachisi') {
    const table = playPachisi(match.table, move, random)
    return table && { ...match, table }
  }
  if (gameId === 'rimau' && match.gameId === 'rimau') {
    const table = playRimau(match.table, move)
    return table && { ...match, table }
  }
  if (gameId === 'karuta' && match.gameId === 'karuta') {
    const table = playKaruta(match.table, move, RIVAL_SHARPS[match.rival.skill], random)
    return table && { ...match, table }
  }
  if (gameId === 'patolli' && match.gameId === 'patolli') {
    const table = playPatolli(match.table, move, random)
    return table && { ...match, table }
  }
  if (isSowing(match) && match.gameId === gameId && typeof move === 'number') {
    const table = playSowing(match.gameId, match.table, move)
    return table && { ...match, table }
  }
  return undefined
}

/** The player's move at fingers, dice or a board; one the rules forbid changes nothing. */
export const moveHere = (state: GameState, move: TableMove): GameState => {
  const match = matchAwaiting(state, 'us')
  if (!match) return state
  const isDoubling = move.gameId === 'trictrac' && move.move.kind === 'double'
  if (isDoubling && raiseBar(state, match)) return state
  const [moved, rngState] = withRng(match.rngState, (random) => afterTableMove(match, move, random))
  return moved ? afterRace(state, match, { ...moved, rngState }) : state
}

/** One move of the rival's in whatever is being played, if he can make one. */
const rivalMove = (match: TavernMatch, random: Rng, canRaise: boolean): TavernMatch | undefined => {
  const { skill } = match.rival
  switch (match.gameId) {
    case 'alquerque': {
      const move = chooseMove(match.table, RIVALS[skill], random)
      const table = move && playMove(match.table, move.from, move.to)
      return table && { ...match, table }
    }
    case 'bikkelen': {
      const aloft = tossBall(match.table, 'usual')
      if (!aloft) return undefined
      const { times, ...grab } = reachOf(aloft, RIVAL_FINGERS[skill], random)
      const table = endToss(aloft, grab, random, times)
      return table && { ...match, table }
    }
    case 'morra':
      // Both throw at once: his fingers are part of the player's move.
      return undefined
    case 'zara': {
      const table = playZara(
        match.table,
        chooseZara(match.table, RIVAL_HEADS[skill], random),
        random,
      )
      return table && { ...match, table }
    }
    case 'sevens': {
      const table = playSevens(
        match.table,
        chooseSevens(match.table, RIVAL_HEADS[skill], random),
        random,
      )
      return table && { ...match, table }
    }
    case 'mill': {
      const move = chooseMill(match.table, RIVAL_MILLERS[skill], random)
      const table = move && playMill(match.table, move)
      return table && { ...match, table }
    }
    case 'tablut': {
      const thinker = (match.table.king === 'us' ? RIVAL_BESIEGERS : RIVAL_KINGS)[skill]
      const move = chooseTablut(match.table, thinker, random)
      const table = move && playTablut(match.table, move)
      return table && { ...match, table }
    }
    case 'trictrac': {
      const move = chooseTrictrac(match.table, RIVAL_RACERS[skill], random, canRaise)
      const table = playTrictrac(match.table, move, random)
      return table && { ...match, table }
    }
    case 'mangala':
    case 'oware':
    case 'sungka':
    case 'mpale': {
      const { gameId } = match
      const from = chooseSowing(gameId, match.table, RIVAL_SOWERS[gameId][skill], random)
      const table = from === undefined ? undefined : playSowing(gameId, match.table, from)
      return table && { ...match, table }
    }
    case 'pachisi': {
      const move = choosePachisi(match.table, RIVAL_RUNNERS[skill], random)
      const table = playPachisi(match.table, move, random)
      return table && { ...match, table }
    }
    case 'rimau': {
      const thinker = (match.table.tigers === 'us' ? RIVAL_HUNTERS : RIVAL_TIGERS)[skill]
      const move = chooseRimau(match.table, thinker, random)
      const table = move && playRimau(match.table, move)
      return table && { ...match, table }
    }
    case 'karuta': {
      const move = chooseKaruta(match.table, RIVAL_SHARPS[skill], random)
      const table = move && playKaruta(match.table, move, RIVAL_SHARPS[skill], random)
      return table && { ...match, table }
    }
    case 'patolli': {
      const move = choosePatolli(match.table, RIVAL_GAMBLERS[skill], random)
      const table = playPatolli(match.table, move, random)
      return table && { ...match, table }
    }
    default: {
      const shot = chooseShot(match.gameId, match.table, RIVAL_EYES[skill], random)
      const table = pushDisc(match.gameId, match.table, shot, random)
      return table && { ...match, table }
    }
  }
}

/** One move of the rival's, if it is his turn. A run of jumps takes several calls. */
export const rivalPlaysHere = (state: GameState): GameState => {
  const match = matchAwaiting(state, 'them')
  if (!match) return state
  const canRaise = raiseBar(state, match) === undefined
  const [moved, rngState] = withRng(match.rngState, (random) => rivalMove(match, random, canRaise))
  return moved ? afterRace(state, match, { ...moved, rngState }) : state
}

export type FavourError = 'nothing-won' | 'stake-too-small' | 'already-known' | 'no-berths'

/** Why the beaten sailor cannot give this favour in place of his money, if he cannot. */
export const favourBar = (state: GameState, favour: Favour): FavourError | undefined => {
  const match = matchHere(state)
  if (match?.end?.winner !== 'us' || match.end.favour || match.stake === 0) return 'nothing-won'
  if (favour === 'sailor')
    return state.crew.sailors < SHIP_TYPES[state.ship.type].crew.max ? undefined : 'no-berths'
  if (match.stake < PRICES_STAKE) return 'stake-too-small'
  return state.seenMarkets[match.rival.home]?.day === state.day ? 'already-known' : undefined
}

const hearPrices = (state: GameState, about: PortId): GameState => ({
  ...state,
  seenMarkets: { ...state.seenMarkets, [about]: { day: state.day, stocks: state.market[about] } },
  ...(hasBank(about) && { bank: noteRates(state.bank, [about], state.day) }),
})

const signOnRival = (state: GameState): GameState => {
  const { crew, player } = state
  const sailors = crew.sailors + 1
  const signed = withCrew(state, {
    ok: true,
    player,
    crew: withDrill(crew, sailors, crew.sailors, crew.drill),
  })
  return signed.ok ? signed.state : state
}

/** Hand the winnings back for a favour: his home port's prices, or the man himself for the crew. */
export const takeFavourHere = (state: GameState, favour: Favour): GameState => {
  const match = matchHere(state)
  if (!match?.end || favourBar(state, favour)) return state
  const returned = withPurse(gamesOf(state), match.portId, state.day, match.stake)
  const paid = withGames(withGold(state, -match.stake), {
    ...returned,
    match: { ...match, end: { ...match.end, favour } },
  })
  return favour === 'prices' ? hearPrices(paid, match.rival.home) : signOnRival(paid)
}

/** Get up from the table. A match left unfinished costs the stake; the next sailor sits down. */
export const leaveTableHere = (state: GameState): GameState => {
  const match = matchHere(state)
  if (!match) return state
  const { match: _over, ...games } = gamesOf(state)
  const { portId, stake, end } = match
  const settled = end ? games : withPurse(games, portId, state.day, stake)
  return withGames(state, {
    ...settled,
    evening: { portId, day: state.day, seat: seatNow(games, portId, state.day) + 1 },
  })
}
