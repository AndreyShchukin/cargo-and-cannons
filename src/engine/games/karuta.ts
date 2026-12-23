import { KARUTA_DEALS, KARUTA_HAND, type Cardsharp } from '../../data/tigersCardsAndBeans.ts'
import type { Rng } from '../rng.ts'
import { leaderAfter, otherSide, type Side, type Winner } from './side.ts'

/** The four Portuguese suits, as the cards of Kyushu kept them. */
export const KARUTA_SUITS = ['swords', 'clubs', 'cups', 'coins'] as const

export type KarutaSuit = (typeof KARUTA_SUITS)[number]

/** Cards of one suit: the dragon (ace), 2 to 9, the page, the horseman and the king. */
export const KARUTA_RANKS = 12
export const KARUTA_CARDS = KARUTA_SUITS.length * KARUTA_RANKS

const PAGE = 10

/** A card is a number below 48: suit by suit, from the ace to the king. */
export const suitOf = (card: number): KarutaSuit =>
  KARUTA_SUITS[Math.floor(card / KARUTA_RANKS)] ?? 'swords'

/** From 1, the ace, through 9 to 10 the page, 11 the horseman and 12 the king. */
export const rankOfCard = (card: number): number => (card % KARUTA_RANKS) + 1

export const isDragon = (card: number): boolean => rankOfCard(card) === 1

/** In cups and coins the pips count backwards, as they did in Portugal: the two beats the nine. */
export const isReversed = (suit: KarutaSuit): boolean => suit === 'cups' || suit === 'coins'

/** How strong a card is within its suit. */
export const strengthOf = (card: number): number => {
  const rank = rankOfCard(card)
  if (isDragon(card)) return 20
  return rank < PAGE && isReversed(suitOf(card)) ? 11 - rank : rank
}

export type KarutaMove =
  /** How many tricks the player promises to take. */
  | { kind: 'bid'; tricks: number }
  | { kind: 'play'; card: number }
  /** The hand is over and counted: deal the next one. */
  | { kind: 'deal' }

export type Trick = { lead: Side; cards: Record<Side, number>; winner: Side }

export type Karuta = {
  turn: Side
  hands: Record<Side, readonly number[]>
  /** The card turned up: its suit is trumps. */
  trump: number
  /** Promised tricks; nobody's until both have spoken. */
  bids?: Record<Side, number>
  tricks: Record<Side, number>
  score: Record<Side, number>
  /** Hands counted so far. */
  deals: number
  /** Who leads to the first trick of this hand. */
  first: Side
  /** The card on the table waiting for an answer. */
  lead?: number
  /** Cards of this hand already played. */
  played: readonly number[]
  last?: { side: Side; move: KarutaMove; trick?: Trick }
}

const dealt = (random: Rng): Pick<Karuta, 'hands' | 'trump'> => {
  const pack = Array.from({ length: KARUTA_CARDS }, (_, card) => card)
  const taken = Array.from({ length: 2 * KARUTA_HAND + 1 }, () => {
    const [card] = pack.splice(Math.floor(random() * pack.length), 1)
    return card ?? 0
  })
  return {
    hands: { us: sorted(taken.slice(0, KARUTA_HAND)), them: taken.slice(KARUTA_HAND, -1) },
    trump: taken.at(-1) ?? 0,
  }
}

const sorted = (cards: readonly number[]): number[] =>
  [...cards].sort(
    (a, b) =>
      Math.floor(a / KARUTA_RANKS) - Math.floor(b / KARUTA_RANKS) || strengthOf(a) - strengthOf(b),
  )

/** Bidding belongs to both at once, so a hand always starts with the player. */
const newHand = (first: Side, random: Rng) => ({
  ...dealt(random),
  turn: 'us' as const,
  tricks: { us: 0, them: 0 },
  first,
  played: [],
})

export const createKaruta = (first: Side, random: Rng): Karuta => ({
  ...newHand(first, random),
  score: { us: 0, them: 0 },
  deals: 0,
})

/** All cards of the hand have been played and its points counted. */
export const isHandOver = ({ hands, lead }: Karuta): boolean =>
  hands.us.length === 0 && hands.them.length === 0 && lead === undefined

/** Points for a hand: a trick is a point, and a promise kept to the letter doubles them. */
export const handPoints = (tricks: number, bid: number): number =>
  tricks === bid ? 2 * tricks : tricks

/** Whether the answer takes the trick from the card that was led. */
export const takesOver = (lead: number, answer: number, trump: KarutaSuit): boolean => {
  if (isDragon(answer)) return true
  if (isDragon(lead)) return false
  if (suitOf(answer) === suitOf(lead)) return strengthOf(answer) > strengthOf(lead)
  return suitOf(answer) === trump
}

/** Cards that may be played: the suit led must be followed, but a dragon goes at any time. */
export const playable = (hand: readonly number[], lead: number | undefined): number[] => {
  if (lead === undefined || isDragon(lead)) return [...hand]
  const same = hand.filter((card) => suitOf(card) === suitOf(lead) && !isDragon(card))
  return same.length === 0 ? [...hand] : [...same, ...hand.filter(isDragon)]
}

export const karutaWinner = ({ deals, score }: Karuta): Winner | undefined =>
  leaderAfter(deals, KARUTA_DEALS / 2, score)

/** `rival`: how well the sailor bids, as he does it together with the player. */
export const playKaruta = (
  game: Karuta,
  move: KarutaMove,
  rival: Cardsharp,
  random: Rng,
): Karuta | undefined => {
  if (karutaWinner(game)) return undefined
  const { turn, hands, bids, trump } = game
  const foe = otherSide(turn)
  const last = { side: turn, move }
  if (isHandOver(game)) {
    if (move.kind !== 'deal') return undefined
    const { bids: _said, ...rest } = game
    return { ...rest, ...newHand(otherSide(game.first), random), last }
  }
  if (!bids) {
    if (move.kind !== 'bid' || turn !== 'us') return undefined
    const { tricks } = move
    if (!Number.isInteger(tricks) || tricks < 0 || tricks > KARUTA_HAND) return undefined
    const theirs = chooseBid(hands.them, trump, game.first === 'them', rival, random)
    return { ...game, bids: { us: tricks, them: theirs }, turn: game.first, last }
  }
  if (move.kind !== 'play' || !playable(hands[turn], game.lead).includes(move.card))
    return undefined
  const { lead, ...rest } = game
  const left = { ...hands, [turn]: hands[turn].filter((card) => card !== move.card) }
  const played = [...game.played, move.card]
  if (lead === undefined) return { ...rest, hands: left, played, lead: move.card, turn: foe, last }
  const winner = takesOver(lead, move.card, suitOf(trump)) ? turn : foe
  const trick: Trick = {
    lead: foe,
    cards: { us: lead, them: lead, [turn]: move.card },
    winner,
  }
  const after: Karuta = {
    ...rest,
    hands: left,
    played,
    turn: winner,
    tricks: { ...game.tricks, [winner]: game.tricks[winner] + 1 },
    last: { ...last, trick },
  }
  if (!isHandOver(after)) return after
  const pointsOf = (side: Side) => game.score[side] + handPoints(after.tricks[side], bids[side])
  return {
    ...after,
    deals: game.deals + 1,
    score: { us: pointsOf('us'), them: pointsOf('them') },
    // Whoever took the last trick, the player deals.
    turn: 'us',
  }
}

// --- How sailors play: they picture hands the other may hold and try their cards against them.

/** Lower is cheaper to part with. */
const priceOf = (card: number, trump: KarutaSuit): number =>
  strengthOf(card) +
  (suitOf(card) === trump && !isDragon(card) ? 13 : 0) +
  (isDragon(card) ? 10 : 0)

const cheapest = (cards: readonly number[], trump: KarutaSuit, sign: 1 | -1): number =>
  cards.reduce((best, card) =>
    sign * (priceOf(card, trump) - priceOf(best, trump)) < 0 ? card : best,
  )

/** A plain card for a plain purpose: take the trick as cheaply as may be, or get rid of a big card without taking it. */
const plainCard = (
  hand: readonly number[],
  lead: number | undefined,
  trump: KarutaSuit,
  isWanting: boolean,
): number => {
  const cards = playable(hand, lead)
  if (lead === undefined) return cheapest(cards, trump, isWanting ? -1 : 1)
  const winning = cards.filter((card) => takesOver(lead, card, trump))
  const losing = cards.filter((card) => !takesOver(lead, card, trump))
  if (isWanting)
    return winning.length > 0 ? cheapest(winning, trump, 1) : cheapest(losing, trump, 1)
  return losing.length > 0 ? cheapest(losing, trump, -1) : cheapest(winning, trump, -1)
}

type Imagined = {
  mine: readonly number[]
  theirs: readonly number[]
  lead?: number | undefined
  isMyTurn: boolean
  tricks: { mine: number; theirs: number }
  /** Promises to be kept; without them both simply take what they can. */
  bids?: { mine: number; theirs: number }
}

/** Plays a pictured hand to its end and tells how many tricks each has. */
const playedOut = (start: Imagined, trump: KarutaSuit): Imagined['tricks'] => {
  let { lead, isMyTurn } = start
  let mine = [...start.mine]
  let theirs = [...start.theirs]
  const tricks = { ...start.tricks }
  const { bids } = start
  while (mine.length + theirs.length > 0) {
    const hand = isMyTurn ? mine : theirs
    if (hand.length === 0) break
    const who = isMyTurn ? 'mine' : 'theirs'
    const card = plainCard(hand, lead, trump, !bids || tricks[who] < bids[who])
    if (isMyTurn) mine = mine.filter((each) => each !== card)
    else theirs = theirs.filter((each) => each !== card)
    if (lead === undefined) {
      lead = card
      isMyTurn = !isMyTurn
      continue
    }
    if (!takesOver(lead, card, trump)) isMyTurn = !isMyTurn
    tricks[isMyTurn ? 'mine' : 'theirs'] += 1
    lead = undefined
  }
  return tricks
}

/** Cards the other may hold: all that this player has not seen. */
const unseenBy = (hand: readonly number[], trump: number, played: readonly number[]): number[] =>
  Array.from({ length: KARUTA_CARDS }, (_, card) => card).filter(
    (card) => card !== trump && !hand.includes(card) && !played.includes(card),
  )

const pictured = (unseen: readonly number[], count: number, random: Rng): number[] => {
  const pack = [...unseen]
  return Array.from({ length: count }, () => {
    const [card] = pack.splice(Math.floor(random() * pack.length), 1)
    return card ?? 0
  })
}

/** How many tricks a hand should bring, going by hands the other may hold. */
export const expectedTricks = (
  hand: readonly number[],
  trump: number,
  isLeading: boolean,
  guesses: number,
  random: Rng,
): number => {
  const unseen = unseenBy(hand, trump, [])
  let sum = 0
  for (let i = 0; i < guesses; i++)
    sum += playedOut(
      {
        mine: hand,
        theirs: pictured(unseen, hand.length, random),
        isMyTurn: isLeading,
        tricks: { mine: 0, theirs: 0 },
      },
      suitOf(trump),
    ).mine
  return sum / guesses
}

export const chooseBid = (
  hand: readonly number[],
  trump: number,
  isLeading: boolean,
  { guesses, slip }: Cardsharp,
  random: Rng,
): number => {
  const fair = expectedTricks(hand, trump, isLeading, guesses, random)
  // A careless man promises more than he has, or less.
  const off = random() < slip ? (random() < 0.5 ? -1 : 1) * (random() < 0.4 ? 2 : 1) : 0
  return Math.max(0, Math.min(hand.length, Math.round(fair) + off))
}

/** The card a player would put down. He knows his hand and what has been played, never the other's hand. */
export const chooseCard = (
  game: Karuta,
  { guesses, slip }: Cardsharp,
  random: Rng,
): number | undefined => {
  const { turn, hands, bids, lead, played, tricks } = game
  const foe = otherSide(turn)
  const hand = hands[turn]
  const cards = playable(hand, lead)
  const trump = suitOf(game.trump)
  const isCareless = random() < slip
  const pick = random()
  if (cards.length < 2 || isCareless || !bids) return cards[Math.floor(pick * cards.length)]
  const unseen = unseenBy(hand, game.trump, played)
  const worth = new Map(cards.map((card) => [card, 0]))
  for (let i = 0; i < guesses; i++) {
    const theirs = pictured(unseen, hands[foe].length, random)
    for (const card of cards) {
      const mine = hand.filter((each) => each !== card)
      const start: Imagined = {
        mine,
        theirs,
        lead: card,
        isMyTurn: false,
        tricks: { mine: tricks[turn], theirs: tricks[foe] },
        bids: { mine: bids[turn], theirs: bids[foe] },
      }
      if (lead !== undefined) {
        start.lead = undefined
        start.isMyTurn = takesOver(lead, card, trump)
        start.tricks[start.isMyTurn ? 'mine' : 'theirs'] += 1
      }
      const end = playedOut(start, trump)
      const gain = handPoints(end.mine, bids[turn]) - handPoints(end.theirs, bids[foe])
      worth.set(card, (worth.get(card) ?? 0) + gain)
    }
  }
  return cards.reduce((best, card) =>
    (worth.get(card) ?? 0) > (worth.get(best) ?? 0) ? card : best,
  )
}

/** The rival's move once the bids are made. */
export const chooseKaruta = (
  game: Karuta,
  sharp: Cardsharp,
  random: Rng,
): KarutaMove | undefined => {
  const card = chooseCard(game, sharp, random)
  return card === undefined ? undefined : { kind: 'play', card }
}
