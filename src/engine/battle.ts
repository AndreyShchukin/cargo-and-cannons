import {
  AIMED_FACTOR,
  BATTLE_ROUNDS,
  BOARDING_SURPRISE,
  DAMAGE_PER_SAILOR_KILLED,
  DEFEAT_CARGO_SHARE,
  DEFEAT_GOLD_SHARE,
  ENCOUNTER_CHANCE,
  ENCOUNTER_RANGE,
  FLEE_BASE,
  FLEE_BOUNDS,
  FLEE_NAVIGATOR,
  FLEE_PER_MILE,
  LOSE_FACTOR,
  PIRATE_ARMS,
  PIRATE_TACTICS,
  REPELLED_LOSS,
  SUNK_LOOT_SHARE,
  TRIBUTE_CAP,
  TRIBUTE_FLOOR,
  TRIBUTE_SHARE,
  VOLLEY_DAMAGE_PER_CANNON,
  WIN_FACTOR,
  type PirateId,
} from '../data/battle.ts'
import { NPCS } from '../data/fleet.ts'
import { GOOD_IDS } from '../data/goods.ts'
import type { GeoPoint } from '../data/map.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import type { Crew } from './crew.ts'
import type { Fleet } from './fleet.ts'
import { randomInt, type Rng } from './rng.ts'
import type { OwnedShip } from './shipyard.ts'
import { removeFromLot, type Cargo, type Player } from './trade.ts'
import { distanceBetween } from './travel.ts'

export const TACTICS = ['volley', 'boarding', 'manoeuvre'] as const

export type Tactic = (typeof TACTICS)[number]

/** One side of a fight: her hull, her guns and the men who work them. */
export type Side = { hull: number; cannons: number; sailors: number; aimed: boolean }

/** What happened in one round. */
export type RoundReport = {
  ours: Tactic
  theirs: Tactic
  /** Hull points each side lost. */
  hullDealt: number
  hullTaken: number
  /** Sailors each side lost. */
  killed: number
  lost: number
  /** Set when a boarding was tried this round: who tried, and whether it carried. */
  /** `melee` when both crews boarded at once and fought it out hand to hand. */
  boarding?: { by: 'us' | 'them'; carried: boolean; melee?: boolean }
}

export type BattleEnd = 'sunk' | 'captured' | 'beaten' | 'withdrew'

export type Battle = {
  pirate: PirateId
  round: number
  maxRounds: number
  enemy: Side
  /** The player's aim carries over from a manoeuvre; hull and crew live on the ship. */
  aimed: boolean
  log: readonly RoundReport[]
  end?: BattleEnd
}

/** A pirate has come alongside: the player must choose, then perhaps fight. */
export type Encounter = {
  pirate: PirateId
  /** Set once the player has chosen to fight, or failed to flee. */
  battle?: Battle
  /** Set when fleeing failed, for the card to say so. */
  fledFailed?: boolean
  /** Set when the battle is over: what was won or lost. */
  spoils?: Spoils
}

export const isPirate = (id: string): id is PirateId => id in PIRATE_ARMS

/** A pirate close enough to attack, if the dice say so: the nearest one in range, not resting. */
export const pirateNearby = (fleet: Fleet, at: GeoPoint, rng: Rng): PirateId | undefined => {
  const near = fleet
    .flatMap((ship) =>
      isPirate(ship.id) && ship.restDays === 0
        ? [{ id: ship.id, miles: distanceBetween(ship.at, at) }]
        : [],
    )
    .filter(({ miles }) => miles <= ENCOUNTER_RANGE)
    .sort((a, b) => a.miles - b.miles)[0]
  if (!near) return undefined
  return rng() < ENCOUNTER_CHANCE ? near.id : undefined
}

/** Chance of getting away: a faster ship and a navigator help. */
export const fleeChance = (pirate: PirateId, ourSpeed: number, crew: Crew): number => {
  const raw =
    FLEE_BASE +
    (ourSpeed - NPCS[pirate].speed) * FLEE_PER_MILE +
    (crew.navigator ? FLEE_NAVIGATOR : 0)
  return Math.min(FLEE_BOUNDS.max, Math.max(FLEE_BOUNDS.min, raw))
}

/** What the cargo cost the player, the measure the pirates use. */
export const cargoValue = (cargo: Cargo): number =>
  GOOD_IDS.reduce((sum, goodId) => sum + cargo[goodId].quantity * cargo[goodId].averageCost, 0)

/** The pirates' price for letting the ship pass. */
export const tribute = (player: Player): number =>
  Math.min(
    TRIBUTE_CAP,
    Math.max(TRIBUTE_FLOOR, Math.round(TRIBUTE_SHARE * (player.gold + cargoValue(player.cargo)))),
  )

/** Takes a share of every good in the hold. */
const takeCargo = (cargo: Cargo, share: number): Cargo =>
  Object.fromEntries(
    GOOD_IDS.map((goodId) => {
      const lot = cargo[goodId]
      const taken = Math.min(lot.quantity, Math.ceil(lot.quantity * share))
      return [goodId, taken > 0 ? removeFromLot(lot, taken) : lot]
    }),
  ) as Cargo

/** The tribute paid: gold first, then goods for whatever the purse cannot cover. */
export const payTribute = (player: Player): Player => {
  const due = tribute(player)
  if (player.gold >= due) return { ...player, gold: player.gold - due }
  const value = cargoValue(player.cargo)
  const share = value > 0 ? Math.min(1, (due - player.gold) / value) : 0
  return { ...player, gold: 0, cargo: takeCargo(player.cargo, share) }
}

export const startBattle = (pirate: PirateId, rng: Rng): Battle => {
  const arms = PIRATE_ARMS[pirate]
  return {
    pirate,
    round: 0,
    maxRounds: randomInt(rng, BATTLE_ROUNDS.min, BATTLE_ROUNDS.max),
    enemy: {
      hull: SHIP_TYPES[NPCS[pirate].type].hull,
      cannons: arms.cannons,
      sailors: arms.crew,
      aimed: false,
    },
    aimed: false,
    log: [],
  }
}

const BEATS = {
  volley: 'manoeuvre',
  boarding: 'volley',
  manoeuvre: 'boarding',
} as const satisfies Record<Tactic, Tactic>

const pirateTactic = (rng: Rng): Tactic => {
  const roll = rng()
  if (roll < PIRATE_TACTICS.volley) return 'volley'
  if (roll < PIRATE_TACTICS.volley + PIRATE_TACTICS.boarding) return 'boarding'
  return 'manoeuvre'
}

const exchangeFactor = (mine: Tactic, theirs: Tactic): number => {
  if (BEATS[mine] === theirs) return WIN_FACTOR
  if (BEATS[theirs] === mine) return LOSE_FACTOR
  return 1
}

/** Hull points a volley knocks off, or 0 if this side did not fire. */
const volley = (side: Side, mine: Tactic, theirs: Tactic): number =>
  mine === 'volley'
    ? Math.round(
        side.cannons *
          VOLLEY_DAMAGE_PER_CANNON *
          exchangeFactor(mine, theirs) *
          (side.aimed ? AIMED_FACTOR : 1),
      )
    : 0

/** Whether boarders get across: a manoeuvre slips away from them. */
const boards = (mine: Tactic, theirs: Tactic): boolean =>
  mine === 'boarding' && theirs !== 'manoeuvre'

/** Boarders carry the ship by numbers, better when they catch the enemy at the guns. */
const boardingCarries = (
  attackers: number,
  defenders: number,
  theirs: Tactic,
  rng: Rng,
): boolean => {
  const weight = attackers * (theirs === 'volley' ? BOARDING_SURPRISE : 1)
  return weight + defenders > 0 && rng() < weight / (weight + defenders)
}

/** Both sides board at once: each man counts the same, so the odds follow the crews. */
const meleeWon = (ours: number, theirs: number, rng: Rng): boolean =>
  ours + theirs > 0 && rng() < ours / (ours + theirs)

export type RoundInput = { battle: Battle; ship: OwnedShip; crew: Crew; tactic: Tactic }

export type RoundResult = { battle: Battle; ship: OwnedShip; crew: Crew }

/** One round: both sides choose, volleys fly, boarders cross, and maybe it is over. */
export const fightRound = ({ battle, ship, crew, tactic }: RoundInput, rng: Rng): RoundResult => {
  if (battle.end) return { battle, ship, crew }
  const theirs = pirateTactic(rng)
  const us: Side = {
    hull: ship.hull,
    cannons: ship.cannons,
    sailors: crew.sailors,
    aimed: battle.aimed,
  }
  const hullDealt = volley(us, tactic, theirs)
  const hullTaken = volley(battle.enemy, theirs, tactic)
  let killed = Math.round(hullDealt / DAMAGE_PER_SAILOR_KILLED)
  let lost = Math.round(hullTaken / DAMAGE_PER_SAILOR_KILLED)
  let boarding: RoundReport['boarding']
  let end: BattleEnd | undefined
  if (tactic === 'boarding' && theirs === 'boarding') {
    // Both crews swarm across at once: hand to hand, the bigger crew is likelier to win.
    const won = meleeWon(us.sailors, battle.enemy.sailors, rng)
    boarding = { by: won ? 'us' : 'them', carried: true, melee: true }
    end = won ? 'captured' : 'beaten'
  } else if (boards(tactic, theirs)) {
    const carried = boardingCarries(us.sailors, battle.enemy.sailors, theirs, rng)
    boarding = { by: 'us', carried }
    if (carried) end = 'captured'
    else lost += Math.ceil(us.sailors * REPELLED_LOSS)
  } else if (boards(theirs, tactic)) {
    const carried = boardingCarries(battle.enemy.sailors, us.sailors, tactic, rng)
    boarding = { by: 'them', carried }
    if (carried) end = 'beaten'
    else killed += Math.ceil(battle.enemy.sailors * REPELLED_LOSS)
  }
  const enemy: Side = {
    ...battle.enemy,
    hull: Math.max(0, battle.enemy.hull - hullDealt),
    sailors: Math.max(0, battle.enemy.sailors - killed),
    aimed: theirs === 'manoeuvre',
  }
  const hull = Math.max(1, ship.hull - hullTaken)
  const sailors = Math.max(0, crew.sailors - lost)
  const round = battle.round + 1
  if (!end && enemy.hull === 0) end = 'sunk'
  if (!end && hull === 1 && hullTaken > 0) end = 'beaten'
  if (!end && round >= battle.maxRounds) end = 'withdrew'
  const report: RoundReport = {
    ours: tactic,
    theirs,
    hullDealt,
    hullTaken,
    killed,
    lost,
    ...(boarding && { boarding }),
  }
  return {
    battle: {
      ...battle,
      round,
      enemy,
      aimed: tactic === 'manoeuvre',
      log: [...battle.log, report],
      ...(end && { end }),
    },
    ship: { ...ship, hull },
    crew: { ...crew, sailors },
  }
}

/** What the end of a battle does to the player's purse and hold. */
export type Spoils = { gold: number; cargoTaken: boolean }

export const battleSpoils = (battle: Battle, rng: Rng): Spoils => {
  const { purse } = PIRATE_ARMS[battle.pirate]
  if (battle.end === 'captured')
    return { gold: randomInt(rng, purse.min, purse.max), cargoTaken: false }
  if (battle.end === 'sunk')
    return {
      gold: Math.round(randomInt(rng, purse.min, purse.max) * SUNK_LOOT_SHARE),
      cargoTaken: false,
    }
  if (battle.end === 'beaten') return { gold: 0, cargoTaken: true }
  return { gold: 0, cargoTaken: false }
}

/** The purse and hold after the battle: plunder won, or half the cargo and a third of the gold lost. */
export const settleBattle = (player: Player, spoils: Spoils): Player =>
  spoils.cargoTaken
    ? {
        ...player,
        gold: Math.floor(player.gold * (1 - DEFEAT_GOLD_SHARE)),
        cargo: takeCargo(player.cargo, DEFEAT_CARGO_SHARE),
      }
    : { ...player, gold: player.gold + spoils.gold }
