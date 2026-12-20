import { LOOKOUT_ACCURACY } from '../data/battle.ts'
import type { NpcKind } from '../data/fleet.ts'
import {
  BOARDERS_LAND,
  CUT_FREE_AT,
  DECK_BEAT,
  DECK_HABITS,
  DECK_KILL,
  DECK_LOSS_BEATEN,
  DECK_LOSS_WINNER,
  DECK_PUSH_EDGE,
  DECK_PUSH_ORDER,
  MUSKET_RELOAD_BEATS,
  PISTOL_HIT,
  PISTOL_SECONDS,
  SURPRISE_LAND,
  VOLLEY_KILLS,
} from '../data/liveBattle.ts'
import type { Rng } from './rng.ts'

/**
 * The fight for the deck once two ships are lashed together. Every beat both
 * captains give an order and the orders clash: a rush (press) overruns
 * muskets still being levelled, a volley mows down a crew standing in its
 * ranks, and the ranks (hold) break a rush. The bigger crew pushes harder all
 * the same. The front moves from one ship's stern to the other's; whoever
 * drives it all the way carries the ship. Pure functions only.
 */

/** What the men on deck are told to do this beat. */
export type DeckOrder = 'press' | 'hold' | 'volley' | 'withdraw'

/** The orders a crew can be given, in the order the buttons show them. */
export const DECK_ORDERS = ['press', 'hold', 'volley', 'withdraw'] as const satisfies readonly DeckOrder[]

/** The fighting orders a foe chooses among; withdrawing is a choice of its own. */
const FIGHTING = ['press', 'hold', 'volley'] as const satisfies readonly DeckOrder[]

/** How many of our men go across: all hands, or half, leaving the rest at the guns. */
export type Party = 'all' | 'half'

export type DeckSide = 'us' | 'them'

/** How one beat went, for the scene to tell. */
export type Clash = {
  ours: DeckOrder
  theirs: DeckOrder
  /** Whose order beat the other's; even when neither did. */
  won: DeckSide | 'even'
  lost: number
  killed: number
  at: number
}

export type DeckFight = {
  /** Who came over the rail. */
  by: DeckSide
  /** Which foe ship we are lashed to: 0 the lead, 1 and on her escorts. */
  with: number
  /** The boarders caught the other crew at the guns. */
  surprised: boolean
  /** From -1 (our deck carried) through 0 (the rail) to 1 (their deck carried). */
  front: number
  /** Seconds until the orders clash. */
  beat: number
  party: Party
  /** Our men in the fight: all hands when they board us, the party when we board. */
  ourMen: number
  /** Our order for the coming clash. */
  order: DeckOrder
  /** Their order for the coming clash, chosen as the beat began. */
  theirOrder: DeckOrder
  /** What our lookout thinks they are about to do: right most of the time. */
  hint: DeckOrder
  /** Beats until each side's muskets are loaded again. */
  muskets: Record<DeckSide, number>
  clashes: number
  last?: Clash
  /** Seconds until the captain's pistol is loaded again. */
  pistol: number
  /** The captain's last pistol shot: where it was aimed on the sea, and whether the man fell. */
  shot?: { at: number; hit: boolean; x: number; y: number }
}

/** How a beat can end the fight for the deck. */
export type DeckEnd =
  /** We carried their deck: the ship is ours. */
  | 'ours'
  /** They carried ours. */
  | 'theirs'
  /** The grapnels were cut or the boarders went back: the ships drift apart and fight on. */
  | 'apart'

const dirOf = (side: DeckSide): number => (side === 'us' ? 1 : -1)

/** The men of one side pour over the rail; the crew opposite meets them. */
export const startDeck = (input: {
  by: DeckSide
  with: number
  surprised: boolean
  party: Party
  ourSailors: number
  theirMen: number
  kind: NpcKind
  rng: Rng
}): DeckFight => {
  const ourMen =
    input.by === 'us' && input.party === 'half' ? Math.ceil(input.ourSailors / 2) : input.ourSailors
  const front = dirOf(input.by) * (BOARDERS_LAND + (input.surprised ? SURPRISE_LAND : 0))
  const fight: DeckFight = {
    by: input.by,
    with: input.with,
    surprised: input.surprised,
    front,
    beat: DECK_BEAT,
    party: input.by === 'us' ? input.party : 'all',
    ourMen,
    order: input.by === 'us' ? 'press' : 'hold',
    theirOrder: 'hold',
    hint: 'hold',
    muskets: { us: 0, them: 0 },
    clashes: 0,
    pistol: 0,
  }
  return planTheirs(fight, input.kind, input.theirMen, 1, input.rng)
}

/**
 * The boarders may go back while the fight is still on the other deck or at
 * the rail; the defenders can cut the grapnels only once they have thrown the
 * boarders back onto their own ship.
 */
export const canWithdraw = (fight: DeckFight, side: DeckSide): boolean => {
  const ahead = fight.front * dirOf(side)
  return fight.by === side ? ahead >= 0 : ahead >= CUT_FREE_AT
}

/** True when this side may give this order now. */
export const canOrder = (fight: DeckFight, side: DeckSide, order: DeckOrder): boolean => {
  if (order === 'volley') return fight.muskets[side] === 0
  if (order === 'withdraw') return canWithdraw(fight, side)
  return true
}

/** The order a side really carries out: one it cannot give falls back to holding the line. */
const carriedOut = (fight: DeckFight, side: DeckSide, order: DeckOrder): DeckOrder =>
  canOrder(fight, side, order) ? order : 'hold'

/** 1 when `a` beats `b`, -1 when it is beaten, 0 when neither. Going back is beaten by anything. */
export const orderEdge = (a: DeckOrder, b: DeckOrder): number => {
  if (a === b) return 0
  if (a === 'withdraw') return -1
  if (b === 'withdraw') return 1
  const beats: Record<'press' | 'hold' | 'volley', DeckOrder> = {
    press: 'volley',
    volley: 'hold',
    hold: 'press',
  }
  return beats[a] === b ? 1 : -1
}

/** The foe captain picks the next order, and our lookout reads it, rightly most of the time. */
const planTheirs = (
  fight: DeckFight,
  kind: NpcKind,
  theirMen: number,
  ourWeight: number,
  rng: Rng,
): DeckFight => {
  const ours = fight.ourMen * ourWeight
  const boarder = fight.by === 'them'
  const losing = boarder ? theirMen < ours * 0.8 : kind === 'trader' || theirMen < ours
  let theirOrder: DeckOrder
  if (canWithdraw(fight, 'them') && losing && rng() < (boarder ? 0.5 : 0.8)) theirOrder = 'withdraw'
  else {
    const habits = DECK_HABITS[kind]
    const open = FIGHTING.filter((order) => canOrder(fight, 'them', order))
    const total = open.reduce((sum, order) => sum + habits[order], 0)
    let roll = rng() * total
    theirOrder = open[open.length - 1] ?? 'hold'
    for (const order of open) {
      roll -= habits[order]
      if (roll < 0) {
        theirOrder = order
        break
      }
    }
  }
  let hint = theirOrder
  if (theirOrder !== 'withdraw' && rng() >= LOOKOUT_ACCURACY) {
    const others = FIGHTING.filter((order) => order !== theirOrder)
    hint = others[Math.floor(rng() * others.length)] ?? theirOrder
  }
  return { ...fight, theirOrder, hint }
}

/** Men cut down this beat, a fraction rounded up or down by chance so small fights still bleed. */
const casualties = (enemies: number, share: number, rng: Rng): number =>
  Math.floor(enemies * DECK_KILL * share + rng())

/** Our order changes before the clash. */
export const giveOrder = (fight: DeckFight, order: DeckOrder): DeckFight =>
  canOrder(fight, 'us', order) ? { ...fight, order } : fight

/** True when the captain can fire his pistol into the fight. */
export const pistolReady = (fight: DeckFight): boolean => fight.pistol === 0

/**
 * The captain fires his pistol at a foe on deck, at the sea point the player
 * picked: most shots drop the man. Returns the men killed (0 or 1).
 */
export const firePistol = (
  fight: DeckFight,
  aim: { x: number; y: number },
  theirMen: number,
  time: number,
  rng: Rng,
): { fight: DeckFight; killed: number } => {
  if (!pistolReady(fight) || theirMen <= 0) return { fight, killed: 0 }
  const hit = rng() < PISTOL_HIT
  return {
    fight: { ...fight, pistol: PISTOL_SECONDS, shot: { at: time, hit, x: aim.x, y: aim.y } },
    killed: hit ? 1 : 0,
  }
}

export type DeckStep = {
  fight: DeckFight
  /** Our men and theirs lost this step. */
  lost: number
  killed: number
  end?: DeckEnd
}

/**
 * Time passes on deck; when the beat runs out the orders clash. `ourWeight`
 * is what the captain's boarding skill makes of each of our men; `theirMen`
 * is every man aboard the foe, for her whole crew fights.
 */
export const stepDeck = (
  fight: DeckFight,
  dt: number,
  input: { theirMen: number; ourSailors: number; ourWeight: number; kind: NpcKind; time: number },
  rng: Rng,
): DeckStep => {
  const beat = fight.beat - dt
  const loading = { ...fight, pistol: Math.max(0, fight.pistol - dt) }
  if (beat > 0) return { fight: { ...loading, beat }, lost: 0, killed: 0 }
  return clash(loading, input, rng)
}

const clash = (
  fight: DeckFight,
  input: { theirMen: number; ourSailors: number; ourWeight: number; kind: NpcKind; time: number },
  rng: Rng,
): DeckStep => {
  const ours = carriedOut(fight, 'us', fight.order)
  const theirs = carriedOut(fight, 'them', fight.theirOrder)
  const edge = orderEdge(ours, theirs)
  const ourStrength = (fight.ourMen * input.ourWeight) ** 2
  const theirStrength = input.theirMen ** 2
  const total = ourStrength + theirStrength
  const weight = total > 0 ? (ourStrength - theirStrength) / total : 0

  // What each side suffers: the beaten order bleeds, an unhurried volley bleeds the other more.
  const share = (mine: DeckOrder, other: DeckOrder, myEdge: number): number => {
    if (other === 'withdraw') return 0.3
    const base = myEdge < 0 ? DECK_LOSS_BEATEN : myEdge > 0 ? DECK_LOSS_WINNER : 1
    return base * (other === 'volley' && myEdge <= 0 && mine !== 'press' ? VOLLEY_KILLS : 1)
  }
  const ourEffective = fight.ourMen * input.ourWeight
  const lost = Math.min(fight.ourMen, casualties(input.theirMen, share(ours, theirs, edge), rng))
  const killed = Math.min(input.theirMen, casualties(ourEffective, share(theirs, ours, -edge), rng))
  const going = ours === 'withdraw' || theirs === 'withdraw'
  const jitter = (rng() - 0.5) * 0.06
  const front = going
    ? fight.front
    : Math.max(-1, Math.min(1, fight.front + DECK_PUSH_EDGE * weight + DECK_PUSH_ORDER * edge + jitter))

  const ourMen = fight.ourMen - lost
  const theirMen = input.theirMen - killed
  const ourSailors = input.ourSailors - lost
  const won: Clash['won'] = edge > 0 ? 'us' : edge < 0 ? 'them' : 'even'
  const last: Clash = { ours, theirs, won, lost, killed, at: input.time }
  const muskets = {
    us: ours === 'volley' ? MUSKET_RELOAD_BEATS : Math.max(0, fight.muskets.us - 1),
    them: theirs === 'volley' ? MUSKET_RELOAD_BEATS : Math.max(0, fight.muskets.them - 1),
  }
  const after: DeckFight = {
    ...fight,
    front,
    ourMen,
    muskets,
    clashes: fight.clashes + 1,
    last,
    beat: DECK_BEAT,
  }
  const end = endOf(after, { ours, theirs, theirMen, ourSailors })
  if (end) return { fight: after, lost, killed, end }
  // A spent volley leaves our men to their usual work until the muskets are loaded.
  const order = canOrder(after, 'us', after.order)
    ? after.order
    : after.by === 'us'
      ? 'press'
      : 'hold'
  return {
    fight: planTheirs({ ...after, order }, input.kind, theirMen, input.ourWeight, rng),
    lost,
    killed,
  }
}

const endOf = (
  fight: DeckFight,
  now: { ours: DeckOrder; theirs: DeckOrder; theirMen: number; ourSailors: number },
): DeckEnd | undefined => {
  if (now.ourSailors <= 0) return 'theirs'
  if (now.theirMen <= 0 || fight.front >= 1) return 'ours'
  if (fight.front <= -1) return 'theirs'
  // Our boarding party cut down to the last man: the rest of the crew cast off.
  if (fight.ourMen <= 0) return 'apart'
  if (now.ours === 'withdraw' || now.theirs === 'withdraw') return 'apart'
  return undefined
}
