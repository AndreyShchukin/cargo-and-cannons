import type { NpcId } from './fleet.ts'

/** A pirate sees a sail this many nautical miles off and may give chase. */
export const PIRATE_SIGHT = 60

/** Chance a pirate who sees the player at dusk decides to give chase. */
export const SPOT_CHANCE = 0.6

/** A chaser this close at dusk has caught up: she comes alongside and the meeting begins. */
export const CATCH_RANGE = 10

/** Days a pirate keeps up a chase before giving up and going home to her station. */
export const CHASE_DAYS = 4

/** A chaser who falls this far behind loses sight of her prey and gives up. */
export const LOST_SIGHT = 80

/** No pirate attacks a new captain before this day: time to learn the trade first. */
export const NEWCOMER_QUIET_DAYS = 30

/** Days the seas stay quiet after any meeting with a pirate. */
export const QUIET_DAYS = 6

/** Days a pirate keeps away after being sunk or taken: a new crew must be found. */
export const BEATEN_PIRATE_REST_DAYS = 25

/** What the pirates sail with: guns run out and men aboard. Fewer than their ships could carry. */
export type PirateArms = { cannons: number; crew: number; purse: { min: number; max: number } }

export const PIRATE_ARMS = {
  'sale-rover': { cannons: 6, crew: 40, purse: { min: 300, max: 700 } },
  'algiers-corsair': { cannons: 8, crew: 50, purse: { min: 400, max: 900 } },
  dunkirker: { cannons: 14, crew: 70, purse: { min: 700, max: 1500 } },
} as const satisfies Partial<Record<NpcId, PirateArms>>

export type PirateId = keyof typeof PIRATE_ARMS

/** Rounds a battle lasts at most, before the pirate gives up and sheers off. */
export const BATTLE_ROUNDS = { min: 3, max: 5 } as const

/** Hull points one cannon knocks off in a plain volley. */
export const VOLLEY_DAMAGE_PER_CANNON = 4

/** A volley kills one sailor for this many points of damage. */
export const DAMAGE_PER_SAILOR_KILLED = 10

/** A tactic that wins the exchange hits harder; one that loses it hits softer. */
export const WIN_FACTOR = 1.5
export const LOSE_FACTOR = 0.5

/** A volley after a manoeuvre is aimed and hits this much harder. */
export const AIMED_FACTOR = 1.5

/** Boarders who catch the enemy at the guns fight this much better. */
export const BOARDING_SURPRISE = 1.25

/** Share of the boarders lost when a boarding is beaten off. */
export const REPELLED_LOSS = 0.25

/** How a pirate picks a tactic: boarding is what pirates live by. */
export const PIRATE_TACTICS = { volley: 0.35, boarding: 0.45, manoeuvre: 0.2 } as const

/** Fleeing: the base chance, how much each knot of speed (in nm/day) adds, and the bounds. */
export const FLEE_BASE = 0.5
export const FLEE_PER_MILE = 0.005
export const FLEE_NAVIGATOR = 0.15
export const FLEE_BOUNDS = { min: 0.1, max: 0.9 } as const

/** Tribute the pirates ask: this share of the player's gold and cargo, never less than the floor. */
export const TRIBUTE_SHARE = 0.25
export const TRIBUTE_FLOOR = 50
/** Pirates never ask more than this, however rich the ship: about what a corsair's purse holds. */
export const TRIBUTE_CAP = 1000

/** Taken when beaten: this share of each good in the hold, and of the gold. */
export const DEFEAT_CARGO_SHARE = 0.5
export const DEFEAT_GOLD_SHARE = 1 / 3

/** Gold fished from a sunk pirate's wreckage, as a share of her purse. */
export const SUNK_LOOT_SHARE = 0.25
