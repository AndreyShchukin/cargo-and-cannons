import {
  ACTIVE_MOST,
  CAPTAIN_SHOT,
  CRITICAL,
  HEAVY_LOSS,
  PROMOTE_KILLS,
  RANK_ORDER,
  RANKS,
  VOLLEY_SPREAD,
  BLOW_SPREAD,
  CARGO_PER_DECK,
  COVER,
  CREW_MAKE,
  DECK_COLS,
  DECK_ROWS,
  GUARD,
  MASTS,
  MORALE,
  NO_DECK_PERKS,
  type DeckPerks,
  MOVE_SQUARES,
  MUSKET,
  OUR_MIX,
  ROLE_MIX,
  ROLES,
  type Rank,
  type Role,
  OUR_COLS,
  PISTOL,
  RETALIATION,
  SAILOR,
  SAILOR_SPREAD,
  SURRENDER,
} from '../data/deckBattle.ts'
import type { NpcKind } from '../data/fleet.ts'
import { withRng, type Rng, type RngState } from './rng.ts'

/**
 * The boarding fought turn by turn on a board of squares laid over both
 * decks, after the manner of the old tactics games: each side sets out up to
 * twelve men, every man in turn (the quickest first) walks a few squares and
 * cuts at a foe beside him, or fires his one pistol shot, or stands on guard.
 * Barrels, sacks, crates and masts block the way; barrels and sacks spoil a
 * shot. Men who fall are replaced from the crew below at the start of each
 * round. Pure functions; chance comes from the battle's own seed.
 */

export type DeckSide = 'us' | 'them'

export type Square = { col: number; row: number }

export type PropKind = 'mast' | 'crate' | 'barrel' | 'sacks'

export type Prop = { at: Square; kind: PropKind }

/**
 * A band of men of one kind on one square, after the old tactics games: they
 * move and strike together, every man's blow adding to the band's. `hp` is the
 * health left to the foremost man, `maxHp` each man's whole health; wounds
 * beyond one man's health cut men down.
 */
export type Fighter = {
  id: number
  side: DeckSide
  at: Square
  /** Men still standing in the band. */
  men: number
  /** Men the band had when the fight began. */
  mustered: number
  /** How seasoned the band is; it may go up a rank in the fight. */
  rank: Rank
  /** Foes the band has cut down since its last rank. */
  kills: number
  hp: number
  maxHp: number
  strength: number
  agility: number
  /** What he is aboard: plain sailor, boarder, musketeer or gunner. */
  role: Role
  /** His shot, still in the barrel: a pistol's once, a musket's again after reloading. */
  loaded: boolean
  /** Rounds until a musketeer's gun is loaded again. */
  reloadIn?: number | undefined
  /** Shaken by a mate falling near him, or made bold by a foe falling; lasts through round `heartTill`. */
  heart?: 'shaken' | 'bold' | undefined
  heartTill?: number | undefined
  /** Lost his nerve: runs for his own stern and may be taken prisoner. */
  fleeing?: boolean | undefined
  /** On guard until his next turn. */
  guarding: boolean
  /** Has already struck back this round. */
  retaliated: boolean
}

/** What happened, in order, for the scene to show and sound. */
export type DeckEvent =
  | { kind: 'move'; id: number; path: Square[] }
  | { kind: 'strike'; id: number; target: number; damage: number; back?: boolean; crit?: boolean }
  | { kind: 'shoot'; id: number; target: number; hit: boolean; damage: number; crit?: boolean }
  /** The captain fires from the quarterdeck: `id` is 0, for no man on the board. */
  | { kind: 'captain'; target: number; hit: boolean; damage: number; crit?: boolean }
  | { kind: 'guard'; id: number }
  /** A foe loses his nerve and runs. */
  | { kind: 'panic'; id: number }
  /** A running foe reaches his stern and slips below, out of the fight. */
  | { kind: 'flee'; id: number; at: Square }
  /** Our man lays hold of a running foe: a prisoner. */
  | { kind: 'capture'; id: number; target: number; at: Square }
  /** A band has cut down enough foes to go up a rank. */
  | { kind: 'promote'; id: number; rank: Rank; at: Square }
  /** The ship's surgeon binds a band's wounds and gets `men` of its fallen back on their feet. */
  | { kind: 'heal'; id: number; amount: number; men: number }
  /** Men of a band cut down by a blow, a volley or the captain's shot. */
  | { kind: 'losses'; id: number; men: number; at: Square }
  /** A gunner's blow throws a man back a square. */
  | { kind: 'shove'; id: number; to: Square }
  | { kind: 'fall'; id: number; side: DeckSide; at: Square }
  | { kind: 'reinforce'; side: DeckSide; ids: number[] }
  | { kind: 'surrender'; side: DeckSide }
  | { kind: 'withdraw'; side: DeckSide }

/** How the fight for the decks ended. */
export type DeckEnd =
  /** We carried their ship. */
  | 'ours'
  /** They carried ours. */
  | 'theirs'
  /** The grapnels were cut: the ships part and the sea fight goes on. */
  | 'apart'

export type DeckBattle = {
  phase: 'deploy' | 'fight' | 'over'
  /** Who came over the rail. */
  by: DeckSide
  /** Which foe ship: 0 the lead, 1 and on her escorts. */
  with: number
  kind: NpcKind
  props: Prop[]
  fighters: Fighter[]
  /** Men still below, waiting to come up. */
  reserves: Record<DeckSide, number>
  /** Men each side has lost. */
  dead: Record<DeckSide, number>
  /** Men each side had when the fight began. */
  mustered: Record<DeckSide, number>
  round: number
  /** Ids still to act this round; the first acts now. */
  queue: number[]
  /** Events of the latest moves, for the scene. */
  events: DeckEvent[]
  /** What the captain's boarding skill makes of each of our men. */
  ourWeight: number
  /** How our crew is made up: shares of sailors, boarders, musketeers and gunners. */
  ourMix: Record<Role, number>
  /** What the captain's skills bring to our side of the fight. */
  perks: DeckPerks
  /** Share of its whole crew's health each side's surgeon mends as a round begins; 0 without one. */
  heal: Record<DeckSide, number>
  /** Rounds until the captain's pistols are loaded again; 0 when he may fire. */
  captainIn: number
  /** Foes taken prisoner. */
  prisoners: number
  /** Our bands still to set out, in the order the player places them. */
  ourBands: Band[]
  nextId: number
  end?: DeckEnd
  rngState: RngState
}

/** A band as it comes up from below: its kind and its men. */
export type Band = { role: Role; men: number; rank: Rank }

/** Shares of a crew that are seasoned and veteran; the rest are green. */
export type Drill = { seasoned: number; veteran: number }

/** A green crew. */
export const NO_DRILL: Drill = { seasoned: 0, veteran: 0 }

/** What the man whose turn it is does. */
export type DeckCommand =
  | { kind: 'move'; to: Square }
  /** Walk up to a foe (from this square, or the best one) and cut at him. */
  | { kind: 'strike'; target: number; from?: Square }
  | { kind: 'shoot'; target: number }
  | { kind: 'guard' }
  /** Walk up to a running foe and take him prisoner. */
  | { kind: 'capture'; target: number; from?: Square }
  /** A running foe at his own stern slips below. */
  | { kind: 'flee' }

const DIRS = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
] as const

const same = (a: Square, b: Square): boolean => a.col === b.col && a.row === b.row

const onBoard = (at: Square): boolean =>
  at.col >= 0 && at.col < DECK_COLS && at.row >= 0 && at.row < DECK_ROWS

/** Squares between two squares, king's moves. */
export const stepsBetween = (a: Square, b: Square): number =>
  Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row))

/** True for a square on this side's own deck. */
export const ownDeck = (side: DeckSide, at: Square): boolean =>
  side === 'us' ? at.col < OUR_COLS : at.col >= OUR_COLS

const propAt = (battle: DeckBattle, at: Square): Prop | undefined =>
  battle.props.find((prop) => same(prop.at, at))

export const fighterAt = (battle: DeckBattle, at: Square): Fighter | undefined =>
  battle.fighters.find((f) => same(f.at, at))

const free = (battle: DeckBattle, at: Square): boolean =>
  onBoard(at) && !propAt(battle, at) && !fighterAt(battle, at)

export const fighter = (battle: DeckBattle, id: number): Fighter | undefined =>
  battle.fighters.find((f) => f.id === id)

/** The man whose turn it is, if the fight is on. */
export const current = (battle: DeckBattle): Fighter | undefined =>
  battle.phase === 'fight' ? fighter(battle, battle.queue[0] ?? -1) : undefined

export const movesOf = (man: Fighter): number =>
  Math.max(MOVE_SQUARES.least, Math.min(MOVE_SQUARES.most, Math.round(man.agility))) + ROLES[man.role].move

/** The gun a man fires: a musketeer's musket, anyone else's pistol. */
export const gunOf = (man: Fighter) => (man.role === 'musketeer' ? MUSKET : PISTOL)

/**
 * Our crew's make-up: gunners from the guns she carries, boarders from the
 * captain's boarding edge, a fixed share of musketeers, sailors the rest.
 */
export const ourCrewMix = (cannons: number, sailors: number, boarding: number): Record<Role, number> => {
  const gunner = sailors > 0 ? Math.min(OUR_MIX.gunnersMost, (cannons * OUR_MIX.gunnersPerGun) / sailors) : 0
  const boarder = Math.min(OUR_MIX.boardersMost, OUR_MIX.boarder + Math.max(0, boarding - 1) * OUR_MIX.perEdge * 10)
  const musketeer = OUR_MIX.musketeer
  return { sailor: Math.max(0, 1 - gunner - boarder - musketeer), boarder, musketeer, gunner }
}

/**
 * A crew split into bands: each man's kind drawn by the crew's shares, his
 * rank by the crew's drill, then men of one kind and rank into bands of even
 * size, as few as fit in ACTIVE_MOST; the biggest bands first. Where kinds
 * and ranks make too many groups, the smallest group joins its kind's
 * nearest rank, taking the rank of the bigger of the two.
 */
export const formBands = (men: number, mix: Record<Role, number>, rng: Rng, drill: Drill = NO_DRILL): Band[] => {
  const roles = Object.keys(ROLES) as Role[]
  const total = roles.reduce((sum, role) => sum + mix[role], 0)
  let groups: Band[] = []
  const add = (role: Role, rank: Rank, count: number) => {
    const group = groups.find((g) => g.role === role && g.rank === rank)
    if (group) group.men += count
    else groups.push({ role, rank, men: count })
  }
  const veterans = Math.round(men * drill.veteran)
  const seasoned = Math.min(men - veterans, Math.round(men * drill.seasoned))
  for (let i = 0; i < men; i++) {
    let pick = rng() * total
    const role = roles.find((r) => (pick -= mix[r]) < 0) ?? 'sailor'
    add(role, i < veterans ? 'veteran' : i < veterans + seasoned ? 'seasoned' : 'novice', 1)
  }
  groups = groups.filter((g) => g.men > 0)
  while (groups.length > ACTIVE_MOST) {
    const mergeable = groups
      .filter((g) => groups.some((o) => o !== g && o.role === g.role))
      .sort((a, b) => a.men - b.men)
    const small = mergeable[0]
    if (!small) break
    const into = groups
      .filter((o) => o !== small && o.role === small.role)
      .sort((a, b) => rankGap(a.rank, small.rank) - rankGap(b.rank, small.rank))[0]!
    if (small.men > into.men) into.rank = small.rank
    into.men += small.men
    groups = groups.filter((g) => g !== small)
  }
  if (groups.length === 0) return []
  // The smallest band size that keeps every group within the board's bands.
  let size = Math.max(1, Math.ceil(men / ACTIVE_MOST))
  const bandsAt = (n: number) => groups.reduce((sum, g) => sum + Math.ceil(g.men / n), 0)
  while (bandsAt(size) > ACTIVE_MOST) size++
  const bands: Band[] = []
  for (const group of groups) {
    const parts = Math.ceil(group.men / size)
    for (let i = 0; i < parts; i++) {
      const share = Math.floor(group.men / parts) + (i < group.men % parts ? 1 : 0)
      bands.push({ role: group.role, rank: group.rank, men: share })
    }
  }
  return bands.sort((a, b) => b.men - a.men)
}

const rankGap = (a: Rank, b: Rank): number => Math.abs(RANK_ORDER.indexOf(a) - RANK_ORDER.indexOf(b))

/** The crew's drill after the fight: the shares of each rank among the men of ours still standing. */
export const drillAfter = (battle: DeckBattle): Drill | undefined => {
  const bands = [...battle.fighters.filter((f) => f.side === 'us'), ...battle.ourBands]
  const men = bands.reduce((sum, b) => sum + b.men, 0)
  if (men === 0) return undefined
  const of = (rank: Rank) => bands.filter((b) => b.rank === rank).reduce((sum, b) => sum + b.men, 0) / men
  return { seasoned: of('seasoned'), veteran: of('veteran') }
}

export type DeckSetup = {
  by: DeckSide
  with: number
  kind: NpcKind
  ourMen: number
  theirMen: number
  ourWeight: number
  /** Our crew's make-up; plain sailors with a few of each kind when left out. */
  ourMix?: Record<Role, number>
  /** The captain's skills on deck; none when left out. */
  perks?: DeckPerks
  /** How seasoned our men are; all green when left out. */
  ourDrill?: Drill
  /** What each side's surgeon mends a round; nobody's when left out. */
  heal?: Record<DeckSide, number>
  seed: RngState
}

/** The ships lashed together, the cargo where it lies, their men set out; ours still to place. */
export const startDeckBattle = (setup: DeckSetup): DeckBattle => {
  const [battle, rngState] = withRng(setup.seed, (rng): DeckBattle => {
    const props = scatterCargo(rng)
    const start: DeckBattle = {
      phase: 'deploy',
      by: setup.by,
      with: setup.with,
      kind: setup.kind,
      props,
      fighters: [],
      reserves: { us: setup.ourMen, them: setup.theirMen },
      dead: { us: 0, them: 0 },
      mustered: { us: setup.ourMen, them: setup.theirMen },
      round: 0,
      queue: [],
      events: [],
      ourWeight: setup.ourWeight,
      ourMix: setup.ourMix ?? ourCrewMix(0, setup.ourMen, setup.ourWeight),
      perks: setup.perks ?? NO_DECK_PERKS,
      heal: setup.heal ?? { us: 0, them: 0 },
      captainIn: 0,
      prisoners: 0,
      ourBands: [],
      nextId: 1,
      rngState: 0,
    }
    const ourBands = formBands(setup.ourMen, start.ourMix, rng, setup.ourDrill)
    const theirs = formBands(setup.theirMen, ROLE_MIX[setup.kind], rng)
    return bringUp({ ...start, ourBands }, 'them', theirs, foeDeployment(start, theirs.length), rng)
  })
  return { ...battle, rngState }
}

/** Masts in their places and a few barrels, sacks and crates on each deck, clear of the rail. */
const scatterCargo = (rng: Rng): Prop[] => {
  const props: Prop[] = MASTS.map((at) => ({ at, kind: 'mast' as const }))
  const kinds: PropKind[] = ['barrel', 'barrel', 'sacks', 'crate']
  for (const side of ['us', 'them'] as const) {
    const count =
      CARGO_PER_DECK.least + Math.floor(rng() * (CARGO_PER_DECK.most - CARGO_PER_DECK.least + 1))
    let placed = 0
    for (let tries = 0; placed < count && tries < 60; tries++) {
      // Never the two columns by the rail, so the crews can always meet.
      const across = Math.floor(rng() * (OUR_COLS - 2))
      const col = side === 'us' ? across : DECK_COLS - 1 - across
      const at = { col, row: Math.floor(rng() * DECK_ROWS) }
      // A clear square all round every piece, so no two of them ever make a wall.
      if (props.some((prop) => stepsBetween(prop.at, at) < 2)) continue
      const next = [...props, { at, kind: kinds[Math.floor(rng() * kinds.length)] ?? 'barrel' }]
      if (!allConnected(next)) continue
      props.push(next[next.length - 1]!)
      placed++
    }
  }
  return props
}

/** True when a man on any open square could walk to every other open square. */
export const allConnected = (props: readonly Prop[]): boolean => {
  const blocked = new Set(props.map((prop) => key(prop.at)))
  const open: Square[] = []
  for (let col = 0; col < DECK_COLS; col++)
    for (let row = 0; row < DECK_ROWS; row++) if (!blocked.has(key({ col, row }))) open.push({ col, row })
  const first = open[0]
  if (!first) return true
  const seen = new Set([key(first)])
  const edge = [first]
  while (edge.length > 0) {
    const at = edge.pop()!
    for (const [dc, dr] of DIRS) {
      const to = { col: at.col + dc, row: at.row + dr }
      if (!onBoard(to) || blocked.has(key(to)) || seen.has(key(to))) continue
      seen.add(key(to))
      edge.push(to)
    }
  }
  return seen.size === open.length
}

/** Squares of one side's deck from the rail backwards, row by row from midships out. */
const deckSquares = (side: DeckSide): Square[] => {
  const cols = Array.from({ length: OUR_COLS }, (_, i) => (side === 'us' ? OUR_COLS - 1 - i : OUR_COLS + i))
  const rows = Array.from({ length: DECK_ROWS }, (_, i) => i).sort(
    (a, b) => Math.abs(a - (DECK_ROWS - 1) / 2) - Math.abs(b - (DECK_ROWS - 1) / 2),
  )
  return cols.flatMap((col) => rows.map((row) => ({ col, row })))
}

/** Where the foe sets out his bands: the squares nearest the rail. */
const foeDeployment = (battle: DeckBattle, bands: number): Square[] =>
  deckSquares('them')
    .filter((at) => free(battle, at))
    .slice(0, bands)

/** Our bands' squares if the player takes the suggestion: along the rail. */
export const suggestedDeployment = (battle: DeckBattle): Square[] =>
  deckSquares('us')
    .filter((at) => free(battle, at))
    .slice(0, deployLimit(battle))

/** How many of our bands the player sets out: all of them. */
export const deployLimit = (battle: DeckBattle): number => battle.ourBands.length

/** True when we may put a man on this square as the fight begins. */
export const canDeploy = (battle: DeckBattle, at: Square): boolean =>
  battle.phase === 'deploy' && ownDeck('us', at) && free(battle, at)

/** Bands come up from below onto these squares, each a little different from the next. */
const bringUp = (
  battle: DeckBattle,
  side: DeckSide,
  bands: readonly Band[],
  squares: readonly Square[],
  rng: Rng,
): DeckBattle => {
  const taken = squares.filter((at) => free(battle, at)).slice(0, bands.length)
  if (taken.length === 0) return battle
  let nextId = battle.nextId
  // The captain's edge is spread over a man's health and his blows, and softened: a long fight of many men turns a small edge into a sure win.
  const edge = Math.sqrt(Math.sqrt(battle.ourWeight))
  const make = side === 'us' ? { hp: edge, strength: edge } : CREW_MAKE[battle.kind]
  const men = taken.map((at, i): Fighter => {
    const band = bands[i] ?? { role: 'sailor', men: 1, rank: 'novice' }
    const role = band.role
    const rank = RANKS[band.rank]
    const hp = Math.round((SAILOR.hp + (rng() * 2 - 1) * SAILOR_SPREAD.hp) * make.hp * ROLES[role].hp * rank.hp)
    return {
      id: nextId++,
      side,
      at,
      men: band.men,
      mustered: band.men,
      rank: band.rank,
      kills: 0,
      hp,
      maxHp: hp,
      strength: (SAILOR.strength + (rng() * 2 - 1) * SAILOR_SPREAD.strength) * make.strength * ROLES[role].strength * rank.power,
      agility: SAILOR.agility + Math.floor(rng() * 3) - 1,
      role,
      loaded: true,
      guarding: false,
      retaliated: false,
    }
  })
  return {
    ...battle,
    fighters: [...battle.fighters, ...men],
    reserves: { ...battle.reserves, [side]: Math.max(0, battle.reserves[side] - men.reduce((sum, m) => sum + m.men, 0)) },
    nextId,
    events: battle.phase === 'deploy' ? battle.events : [...battle.events, { kind: 'reinforce', side, ids: men.map((m) => m.id) }],
  }
}

/** Our men set out on the chosen squares: the fight begins. */
export const deploy = (battle: DeckBattle, squares: readonly Square[]): DeckBattle => {
  if (battle.phase !== 'deploy') return battle
  const unique = squares.filter(
    (at, i) => canDeploy(battle, at) && squares.findIndex((other) => same(other, at)) === i,
  )
  // Bands the player did not set out go to the free squares along the rail.
  const rest = suggestedDeployment(battle).filter((at) => !unique.some((sq) => same(sq, at)))
  const chosen = [...unique, ...rest].slice(0, deployLimit(battle))
  const [next, rngState] = withRng(battle.rngState, (rng) =>
    newRound(bringUp({ ...battle, ourBands: [] }, 'us', battle.ourBands, chosen, rng)),
  )
  return { ...next, rngState, phase: next.phase === 'over' ? 'over' : 'fight' }
}

/** A new round: every band takes its turn, the quickest first; on a tie the boarders go first. */
const newRound = (battle: DeckBattle): DeckBattle => {
  const turned: DeckBattle = {
    ...battle,
    round: battle.round + 1,
    captainIn: battle.round > 0 ? Math.max(0, battle.captainIn - 1) : battle.captainIn,
  }
  const next = battle.round > 0 ? tended(turned) : turned
  const order = [...next.fighters].sort(
    (a, b) =>
      b.agility - a.agility ||
      (a.side === next.by ? 0 : 1) - (b.side === next.by ? 0 : 1) ||
      a.id - b.id,
  )
  return {
    ...next,
    fighters: next.fighters.map((f) => calm(reload({ ...f, retaliated: false }), next.round)),
    queue: order.map((f) => f.id),
    phase: 'fight',
  }
}

/** Health a band has lost since it was mustered, its fallen counted. */
const hurtOf = (band: Fighter): number => (band.mustered - band.men + 1) * band.maxHp - band.hp

/**
 * As a round begins each side's surgeon tends the band that has lost the most:
 * the wounded man first, then its fallen come back into the ranks. A band that
 * runs he cannot catch, and one cut down to nobody he cannot raise.
 */
const tended = (battle: DeckBattle): DeckBattle => {
  let next = battle
  for (const side of ['us', 'them'] as const) {
    const heal = Math.round(next.heal[side] * next.mustered[side] * SAILOR.hp)
    const patient = next.fighters
      .filter((f) => f.side === side && !f.fleeing && hurtOf(f) > 0)
      .sort((a, b) => hurtOf(b) - hurtOf(a) || a.id - b.id)[0]
    if (heal <= 0 || !patient) continue
    const amount = Math.min(heal, hurtOf(patient))
    const health = (patient.men - 1) * patient.maxHp + patient.hp + amount
    const men = Math.ceil(health / patient.maxHp)
    const back = men - patient.men
    next = withMan(next, patient.id, (f) => ({ ...f, men, hp: health - (men - 1) * f.maxHp }))
    next = {
      ...next,
      dead: { ...next.dead, [side]: next.dead[side] - back },
      events: [...next.events, { kind: 'heal', id: patient.id, amount, men: back }],
    }
  }
  return next
}

/** A man's heart settles once the rounds it lasts have passed; a man running keeps running. */
const calm = (man: Fighter, round: number): Fighter =>
  man.heart && (man.heartTill ?? 0) < round ? { ...man, heart: undefined, heartTill: undefined } : man

/** How hard a man hits for his heart; our captain's discipline takes the edge off a fright. */
const heartOf = (battle: DeckBattle, man: Fighter): number =>
  man.heart === 'shaken'
    ? Math.min(1, MORALE.shaken + (man.side === 'us' ? battle.perks.steady : 0))
    : man.heart === 'bold'
      ? MORALE.bold
      : 1

/** Men of a side within reach of a square, to be shaken or heartened. */
const near = (battle: DeckBattle, side: DeckSide, at: Square): Fighter[] =>
  battle.fighters.filter((f) => f.side === side && stepsBetween(f.at, at) <= MORALE.near)

/** These men take heart, or lose it, till the end of the next round; a shaken foe badly hurt runs. */
const hearten = (battle: DeckBattle, men: readonly Fighter[], heart: 'shaken' | 'bold'): DeckBattle => {
  if (men.length === 0) return battle
  const ids = new Set(men.map((m) => m.id))
  let next: DeckBattle = {
    ...battle,
    fighters: battle.fighters.map((f) => (ids.has(f.id) ? { ...f, heart, heartTill: battle.round + 1 } : f)),
  }
  for (const f of next.fighters) {
    if (!ids.has(f.id) || f.side !== 'them' || f.fleeing || heart !== 'shaken') continue
    if (f.men >= f.mustered * battle.perks.flee) continue
    next = withMan(next, f.id, (m) => ({ ...m, fleeing: true, guarding: false }))
    next = { ...next, events: [...next.events, { kind: 'panic', id: f.id }] }
  }
  return next
}

/** A musketeer's gun comes loaded again once enough rounds have passed. */
const reload = (man: Fighter): Fighter => {
  if (man.loaded || man.role !== 'musketeer') return man
  const left = (man.reloadIn ?? MUSKET.reload) - 1
  return left <= 0 ? { ...man, loaded: true, reloadIn: undefined } : { ...man, reloadIn: left }
}

type Gun = { range: number; hit: number; fallOff: number; damage: number; spread: number }

/** Squares this man can walk to this turn, round barrels and other men. */
export const reachable = (battle: DeckBattle, man: Fighter): Square[] => {
  const far = movesOf(man)
  const seen = new Map<string, number>([[key(man.at), 0]])
  const out: Square[] = []
  let edge: Square[] = [man.at]
  for (let step = 1; step <= far; step++) {
    const next: Square[] = []
    for (const at of edge) {
      for (const [dc, dr] of DIRS) {
        const to = { col: at.col + dc, row: at.row + dr }
        if (seen.has(key(to)) || !free(battle, to)) continue
        seen.set(key(to), step)
        out.push(to)
        next.push(to)
      }
    }
    edge = next
  }
  return out
}

/** The shortest walk to a square, or undefined when it cannot be reached this turn. */
export const pathTo = (battle: DeckBattle, man: Fighter, to: Square): Square[] | undefined => {
  if (same(man.at, to)) return []
  const far = movesOf(man)
  const back = new Map<string, Square>()
  let edge: Square[] = [man.at]
  const seen = new Set([key(man.at)])
  for (let step = 1; step <= far; step++) {
    const next: Square[] = []
    for (const at of edge) {
      for (const [dc, dr] of DIRS) {
        const sq = { col: at.col + dc, row: at.row + dr }
        if (seen.has(key(sq)) || !free(battle, sq)) continue
        seen.add(key(sq))
        back.set(key(sq), at)
        if (same(sq, to)) {
          const path = [sq]
          let from = at
          while (!same(from, man.at)) {
            path.unshift(from)
            from = back.get(key(from)) ?? man.at
          }
          return path
        }
        next.push(sq)
      }
    }
    edge = next
  }
  return undefined
}

const key = (at: Square): string => `${at.col},${at.row}`

const enemiesOf = (battle: DeckBattle, man: Fighter): Fighter[] =>
  battle.fighters.filter((f) => f.side !== man.side)

const nextTo = (a: Square, b: Square): boolean => stepsBetween(a, b) === 1

/** Foes this man can reach and cut at this turn, each with the square he would strike from. */
export const strikeTargets = (battle: DeckBattle, man: Fighter): { target: Fighter; from: Square }[] => {
  const stands = [man.at, ...reachable(battle, man)]
  const out: { target: Fighter; from: Square }[] = []
  for (const foe of enemiesOf(battle, man)) {
    // Strike from where he stands if he can; otherwise from the nearest square beside the foe.
    const from = stands
      .filter((at) => nextTo(at, foe.at))
      .sort((a, b) => stepsBetween(man.at, a) - stepsBetween(man.at, b))[0]
    if (from) out.push({ target: foe, from })
  }
  return out
}

/**
 * The chance a pistol shot from one square strikes a man on another: surer
 * close up, spoilt by barrels and sacks on the way, and none at all past a
 * mast, a crate or another man.
 */
export const shotChance = (battle: DeckBattle, from: Square, to: Square, gun: Gun = PISTOL): number => {
  const distance = stepsBetween(from, to)
  if (distance > gun.range) return 0
  let chance = gun.hit - Math.max(0, distance - 2) * gun.fallOff
  for (const at of lineBetween(from, to)) {
    const prop = propAt(battle, at)
    if (prop?.kind === 'mast' || prop?.kind === 'crate' || fighterAt(battle, at)) return 0
    if (prop) chance -= COVER
  }
  return Math.max(0, chance)
}

/** Squares a shot passes over between two squares, the ends left out. */
const lineBetween = (a: Square, b: Square): Square[] => {
  const n = stepsBetween(a, b)
  const out: Square[] = []
  for (let i = 1; i < n; i++) {
    const at = {
      col: Math.round(a.col + ((b.col - a.col) * i) / n),
      row: Math.round(a.row + ((b.row - a.row) * i) / n),
    }
    if (!out.some((sq) => same(sq, at))) out.push(at)
  }
  return out
}

/** Our men shoot surer for the captain's drilling; a shot that cannot be made stays impossible. */
const aimed = (battle: DeckBattle, man: Fighter, chance: number): number =>
  chance > 0 && man.side === 'us' ? Math.min(0.95, chance + battle.perks.aim) : chance

/** Foes this man could shoot now, with his chance of hitting; none once a foe stands beside him. */
export const shotTargets = (battle: DeckBattle, man: Fighter): { target: Fighter; chance: number }[] => {
  if (!man.loaded) return []
  const foes = enemiesOf(battle, man)
  if (foes.some((foe) => nextTo(foe.at, man.at))) return []
  return foes
    .map((target) => ({ target, chance: aimed(battle, man, shotChance(battle, man.at, target.at, gunOf(man))) }))
    .filter(({ chance }) => chance > 0)
}

/** True when it is our turn to give an order. */
export const ourTurn = (battle: DeckBattle): boolean => current(battle)?.side === 'us'

/** True when the captain's pistols are loaded and it is our turn to act. */
export const captainReady = (battle: DeckBattle): boolean =>
  battle.phase === 'fight' && battle.captainIn === 0 && ourTurn(battle)

/**
 * The captain fires at a foe anywhere on the board. It takes no man's turn:
 * the man whose turn it is acts after. His pistols then need reloading.
 */
export const captainShot = (battle: DeckBattle, target: number): DeckBattle => {
  const foe = fighter(battle, target)
  if (!captainReady(battle) || !foe || foe.side !== 'them') return battle
  const [next, rngState] = withRng(battle.rngState, (rng) => {
    const hit = rng() < Math.min(0.95, CAPTAIN_SHOT.hit + battle.perks.aim)
    const { damage, crit } = hit ? critical(CAPTAIN_SHOT.damage, rng, battle.perks.crit) : { damage: 0, crit: false }
    let after: DeckBattle = {
      ...battle,
      captainIn: battle.perks.captainEvery,
      events: [{ kind: 'captain', target, hit, damage, crit }],
    }
    if (hit) after = wound(after, target, damage)
    if (hit) after = hearten(after, near(after, 'them', foe.at), 'shaken')
    return settle(after)
  })
  return { ...next, rngState }
}

/** Our man whose turn it is carries out the order; the turn passes on. */
export const command = (battle: DeckBattle, order: DeckCommand): DeckBattle => {
  const man = current(battle)
  if (!man || man.side !== 'us') return battle
  const [next, rngState] = withRng(battle.rngState, (rng) => act({ ...battle, events: [] }, man, order, rng))
  return next === undefined ? battle : { ...next, rngState }
}

/** The foe's man whose turn it is acts on his own sense: one at a time, so the scene can show each. */
export const foeTurn = (battle: DeckBattle): DeckBattle => {
  const man = current(battle)
  if (!man || man.side !== 'them') return battle
  const start = { ...battle, events: [] }
  const [next, rngState] = withRng(battle.rngState, (rng) => act(start, man, foeOrder(start, man), rng) ?? endTurn(start))
  return { ...next, rngState }
}

/** Only boarders can go back over the rail and cut free; men defending their own deck fight on. */
export const canWithdraw = (battle: DeckBattle): boolean => battle.phase === 'fight' && battle.by === 'us'

/** We cut the grapnels and haul off: the ships part. */
export const withdraw = (battle: DeckBattle): DeckBattle =>
  canWithdraw(battle)
    ? { ...battle, phase: 'over', end: 'apart', events: [{ kind: 'withdraw', side: 'us' }] }
    : battle

/** Plays the whole fight with both sides on the foe's sense: for battles without a player at the deck. */
export const autoBattle = (battle: DeckBattle): DeckBattle => {
  let next = battle.phase === 'deploy' ? deploy(battle, suggestedDeployment(battle)) : battle
  for (let guard = 0; guard < 4000 && next.phase === 'fight'; guard++) {
    const man = current(next)
    if (!man) break
    if (man.side === 'them') next = foeTurn(next)
    else {
      const after = command(next, foeOrder(next, man))
      next = after === next ? command(next, { kind: 'guard' }) : after
    }
  }
  return next
}

/**
 * What a man does when left to his own sense: run if his nerve has gone, lay
 * hold of a running foe he can reach, fire at a foe he can hit well while none is on him, cut at the weakest foe he can reach, or else
 * walk towards the nearest; a man badly hurt with no foe in reach stands on guard.
 */
export const foeOrder = (battle: DeckBattle, man: Fighter): DeckCommand => {
  if (man.fleeing) return fleeOrder(battle, man)
  const reach = strikeTargets(battle, man).sort((a, b) => a.target.hp - b.target.hp)
  const runner = reach.find(({ target }) => target.fleeing)
  if (runner) return { kind: 'capture', target: runner.target.id, from: runner.from }
  const shots = shotTargets(battle, man).sort((a, b) => b.chance - a.chance)
  const best = shots[0]
  if (best && best.chance >= 0.5 && reach.every(({ from }) => !same(from, man.at))) {
    return { kind: 'shoot', target: best.target.id }
  }
  const first = reach[0]
  if (first) return { kind: 'strike', target: first.target.id, from: first.from }
  if (man.hp < man.maxHp * 0.3 && battle.kind === 'trader') return { kind: 'guard' }
  const foes = enemiesOf(battle, man)
  const steps = reachable(battle, man)
  let to: Square | undefined
  let bestDistance = Number.POSITIVE_INFINITY
  for (const at of steps) {
    const d = Math.min(...foes.map((foe) => stepsBetween(at, foe.at)))
    if (d < bestDistance) {
      bestDistance = d
      to = at
    }
  }
  return to ? { kind: 'move', to } : { kind: 'guard' }
}

/** A man running: at his own stern-most column he slips below; else as far from his foes as he can. */
const fleeOrder = (battle: DeckBattle, man: Fighter): DeckCommand => {
  const home = man.side === 'them' ? DECK_COLS - 1 : 0
  if (man.at.col === home) return { kind: 'flee' }
  const foes = enemiesOf(battle, man)
  let to: Square | undefined
  let best = Number.NEGATIVE_INFINITY
  for (const at of reachable(battle, man)) {
    const away = Math.abs(at.col - home) * -2 + Math.min(...foes.map((foe) => stepsBetween(at, foe.at)), 9)
    if (away > best) {
      best = away
      to = at
    }
  }
  return to ? { kind: 'move', to } : { kind: 'guard' }
}

/** Carries out one man's order; undefined when it cannot be done. */
const act = (battle: DeckBattle, man: Fighter, order: DeckCommand, rng: Rng): DeckBattle | undefined => {
  let next: DeckBattle = {
    ...battle,
    fighters: battle.fighters.map((f) => (f.id === man.id ? { ...f, guarding: false } : f)),
  }
  if (order.kind === 'guard') {
    next = withMan(next, man.id, (f) => ({ ...f, guarding: true }))
    next = { ...next, events: [...next.events, { kind: 'guard', id: man.id }] }
    return endTurn(next)
  }
  if (order.kind === 'move') {
    const path = pathTo(next, man, order.to)
    if (!path || path.length === 0) return undefined
    next = withMan(next, man.id, (f) => ({ ...f, at: order.to }))
    next = { ...next, events: [...next.events, { kind: 'move', id: man.id, path }] }
    return endTurn(next)
  }
  if (order.kind === 'shoot') {
    const target = fighter(next, order.target)
    const chance = target ? (shotTargets(next, man).find((t) => t.target.id === target.id)?.chance ?? 0) : 0
    if (!target || chance <= 0) return undefined
    // A band's volley: every man fires, about `chance` of the balls find their mark.
    const share = chance * (1 + (rng() * 2 - 1) * VOLLEY_SPREAD)
    const raw = Math.round(gunOf(man).damage * man.men * share)
    const hit = raw > 0
    const { damage, crit } = hit ? critical(raw, rng, critBonus(next, man)) : { damage: 0, crit: false }
    next = withMan(next, man.id, (f) => ({ ...f, loaded: false, reloadIn: f.role === 'musketeer' ? MUSKET.reload : undefined }))
    next = { ...next, events: [...next.events, { kind: 'shoot', id: man.id, target: target.id, hit, damage, crit }] }
    if (hit) next = wound(next, target.id, damage, man.id)
    if (crit) next = hearten(next, near(next, man.side, man.at).filter((f) => f.id !== man.id), 'bold')
    return endTurn(next)
  }
  if (order.kind === 'flee') {
    if (!man.fleeing) return undefined
    const gone = leave(next, man)
    return endTurn({ ...gone, events: [...gone.events, { kind: 'flee', id: man.id, at: man.at }] })
  }
  if (order.kind === 'capture') {
    const target = fighter(next, order.target)
    if (!target?.fleeing) return undefined
    const options = strikeTargets(next, man).filter((t) => t.target.id === target.id)
    const from = options.find((t) => order.from && same(t.from, order.from))?.from ?? options[0]?.from
    if (!from) return undefined
    if (!same(from, man.at)) {
      const path = pathTo(next, man, from)
      if (!path) return undefined
      next = withMan(next, man.id, (f) => ({ ...f, at: from }))
      next = { ...next, events: [...next.events, { kind: 'move', id: man.id, path }] }
    }
    const gone = leave(next, target)
    return endTurn(
      {
        ...gone,
        prisoners: gone.prisoners + (target.side === 'them' ? target.men : 0),
        dead: { ...gone.dead, [target.side]: gone.dead[target.side] + target.men },
        events: [...gone.events, { kind: 'capture', id: man.id, target: target.id, at: target.at }],
      },
    )
  }
  // A cut: walk to the square beside him, then strike; a man left standing strikes back.
  const target = fighter(next, order.target)
  if (!target) return undefined
  const options = strikeTargets(next, man).filter((t) => t.target.id === target.id)
  const from = options.find((t) => order.from && same(t.from, order.from))?.from ?? options[0]?.from
  if (!from) return undefined
  if (!same(from, man.at)) {
    const path = pathTo(next, man, from)
    if (!path) return undefined
    next = withMan(next, man.id, (f) => ({ ...f, at: from }))
    next = { ...next, events: [...next.events, { kind: 'move', id: man.id, path }] }
  }
  const striker = fighter(next, man.id) ?? man
  const { damage, crit } = blow(striker.strength * striker.men * heartOf(next, striker), target.guarding, rng, critBonus(next, striker))
  next = { ...next, events: [...next.events, { kind: 'strike', id: man.id, target: target.id, damage, crit }] }
  next = wound(next, target.id, damage, man.id)
  if (crit) next = hearten(next, near(next, striker.side, striker.at).filter((f) => f.id !== striker.id), 'bold')
  if (striker.role === 'gunner') next = shove(next, striker, target.id)
  const standing = fighter(next, target.id)
  if (standing && !standing.retaliated && nextTo(standing.at, striker.at)) {
    const { damage: back, crit: backCrit } = blow(standing.strength * standing.men * heartOf(next, standing) * RETALIATION, false, rng, critBonus(next, standing))
    next = withMan(next, standing.id, (f) => ({ ...f, retaliated: true }))
    next = {
      ...next,
      events: [...next.events, { kind: 'strike', id: standing.id, target: man.id, damage: back, back: true, crit: backCrit }],
    }
    next = wound(next, man.id, back, standing.id)
  }
  return endTurn(next)
}

/** A gunner's blow throws a man still standing one square straight back, if it is free. */
const shove = (battle: DeckBattle, striker: Fighter, id: number): DeckBattle => {
  const man = fighter(battle, id)
  if (!man) return battle
  const to = {
    col: man.at.col + Math.sign(man.at.col - striker.at.col),
    row: man.at.row + Math.sign(man.at.row - striker.at.row),
  }
  if (!free(battle, to)) return battle
  const moved = withMan(battle, id, (f) => ({ ...f, at: to }))
  return { ...moved, events: [...moved.events, { kind: 'shove', id, to }] }
}

/** A wound as it lands: now and then a critical one, doubled. */
type Wound = { damage: number; crit: boolean }

const critical = (damage: number, rng: Rng, bonus = 0): Wound =>
  rng() < CRITICAL.chance + bonus ? { damage: Math.round(damage * CRITICAL.factor), crit: true } : { damage, crit: false }

/** Our men's extra chance of a critical hit, from the captain's skill. */
const critBonus = (battle: DeckBattle, man: Fighter): number => (man.side === 'us' ? battle.perks.crit : 0)

const blow = (strength: number, guarded: boolean, rng: Rng, bonus = 0): Wound =>
  critical(Math.max(1, Math.round(strength * (1 + (rng() * 2 - 1) * BLOW_SPREAD) * (guarded ? GUARD : 1))), rng, bonus)

const withMan = (battle: DeckBattle, id: number, change: (f: Fighter) => Fighter): DeckBattle => ({
  ...battle,
  fighters: battle.fighters.map((f) => (f.id === id ? change(f) : f)),
})

/**
 * A band takes a wound: it cuts through the foremost man and on into the next,
 * man by man. A band cut down to nobody falls, and those about it lose or take
 * heart; a band losing a third of its men at once is shaken by it.
 */
const wound = (battle: DeckBattle, id: number, damage: number, by?: number): DeckBattle => {
  const band = fighter(battle, id)
  if (!band) return battle
  const before = band.men
  const after = cut(battle, band, damage)
  const lost = before - (fighter(after, id)?.men ?? 0)
  return by === undefined || lost <= 0 ? after : credit(after, by, lost)
}

/**
 * A band that cut men down counts them; once it has cut down as many as
 * PROMOTE_KILLS for each of its own men, it goes up a rank, and its men's
 * blows and health with it.
 */
const credit = (battle: DeckBattle, id: number, kills: number): DeckBattle => {
  const band = fighter(battle, id)
  if (!band) return battle
  const total = band.kills + kills
  const step = RANK_ORDER.indexOf(band.rank)
  const up = RANK_ORDER[step + 1]
  if (!up || total < band.men * PROMOTE_KILLS) return withMan(battle, id, (f) => ({ ...f, kills: total }))
  const power = RANKS[up].power / RANKS[band.rank].power
  const hardier = RANKS[up].hp / RANKS[band.rank].hp
  const promoted = withMan(battle, id, (f) => ({
    ...f,
    rank: up,
    kills: 0,
    strength: f.strength * power,
    maxHp: Math.round(f.maxHp * hardier),
    hp: Math.min(Math.round(f.maxHp * hardier), Math.round(f.hp * hardier)),
  }))
  return { ...promoted, events: [...promoted.events, { kind: 'promote', id, rank: up, at: band.at }] }
}

/** The wound itself, cutting through the band man by man. */
const cut = (battle: DeckBattle, band: Fighter, damage: number): DeckBattle => {
  const id = band.id
  const health = (band.men - 1) * band.maxHp + band.hp - damage
  if (health > 0) {
    const men = Math.ceil(health / band.maxHp)
    const hp = health - (men - 1) * band.maxHp
    const lost = band.men - men
    let hurt = withMan(battle, id, (f) => ({ ...f, men, hp }))
    if (lost > 0) {
      hurt = {
        ...hurt,
        dead: { ...hurt.dead, [band.side]: hurt.dead[band.side] + lost },
        events: [...hurt.events, { kind: 'losses', id, men: lost, at: band.at }],
      }
    }
    const after = { ...band, men, hp }
    // A heavy loss, or a fresh one while already shaken, may be what breaks them.
    return lost >= band.men * HEAVY_LOSS || (lost > 0 && band.heart === 'shaken') ? hearten(hurt, [after], 'shaken') : hurt
  }
  const gone = leave(battle, band)
  const fallen: DeckBattle = {
    ...gone,
    dead: { ...gone.dead, [band.side]: gone.dead[band.side] + band.men },
    events: [...gone.events, { kind: 'fall', id, side: band.side, at: band.at }],
  }
  const other = band.side === 'us' ? 'them' : 'us'
  return hearten(hearten(fallen, near(fallen, band.side, band.at), 'shaken'), near(fallen, other, band.at), 'bold')
}

/** A man leaves the board: fallen, taken or slipped below. */
const leave = (battle: DeckBattle, man: Fighter): DeckBattle => ({
  ...battle,
  fighters: battle.fighters.filter((f) => f.id !== man.id),
  queue: battle.queue.filter((q) => q !== man.id || q === battle.queue[0]),
})

/** Men of a side still able to fight: on the board and below. */
export const menLeft = (battle: DeckBattle, side: DeckSide): number =>
  battle.fighters.filter((f) => f.side === side).reduce((sum, f) => sum + f.men, 0) +
  (side === 'us' ? battle.ourBands.reduce((sum, b) => sum + b.men, 0) : 0)

/** The turn passes to the next man; a side with no one left, or no heart left, has lost. */
const endTurn = (battle: DeckBattle): DeckBattle => {
  const settled = settle(battle)
  if (settled.phase === 'over') return settled
  const queue = settled.queue.slice(1).filter((id) => fighter(settled, id))
  return queue.length > 0 ? { ...settled, queue } : newRound({ ...settled, queue: [] })
}

const settle = (battle: DeckBattle): DeckBattle => {
  for (const side of ['us', 'them'] as const) {
    const other = side === 'us' ? 'them' : 'us'
    const left = menLeft(battle, side)
    const lostHeart =
      battle.dead[side] >= battle.mustered[side] * SURRENDER.lost &&
      left < menLeft(battle, other) * SURRENDER.outnumbered
    if (left > 0 && !lostHeart) continue
    return {
      ...battle,
      phase: 'over',
      end: side === 'us' ? 'theirs' : 'ours',
      events: left > 0 ? [...battle.events, { kind: 'surrender', side }] : battle.events,
    }
  }
  return battle
}
