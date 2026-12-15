import { NPCS, type Escort, type NpcId } from "../data/fleet.ts";
import {
  ESCORT_GOLD_PER_GUN,
  PRIZE_REPAIR_SHARE,
  PRIZE_SALE_SHARE,
  SQUADRON_CHEST,
  TOW_SPEED,
} from "../data/prizes.ts";
import { SHIP_TYPES, type ShipTypeId } from "../data/ships.ts";
import type { EscortFate } from "./battle.ts";
import { randomInt, type Rng } from "./rng.ts";
import type { OwnedShip } from "./shipyard.ts";

/** A ship taken in battle: towed behind, or waiting to be. */
export type Prize = {
  /** «фрегат «Тигр»». */
  name: string;
  type: ShipTypeId;
  /** What is left of her hull. */
  hull: number;
};

/** Share of her speed a ship keeps with these prizes in tow. */
export const towFactor = (prizes: readonly Prize[] | undefined): number => {
  const count = prizes?.length ?? 0;
  return TOW_SPEED[Math.min(count, TOW_SPEED.length - 1)] ?? 1;
};

/** What the prize court pays for her: a share of her price, less for a battered hull. */
export const prizeValue = (prize: Prize): number => {
  const type = SHIP_TYPES[prize.type];
  return Math.round(
    type.price * PRIZE_SALE_SHARE * Math.min(1, prize.hull / type.hull),
  );
};

/** Hull points the carpenters can patch ours with from these prizes, no more than ours lacks. */
export const repairFromPrizes = (
  ship: OwnedShip,
  prizes: readonly Prize[],
): number => {
  const missing = Math.max(0, SHIP_TYPES[ship.type].hull - ship.hull);
  const timber = prizes.reduce(
    (sum, prize) => sum + prize.hull * PRIZE_REPAIR_SHARE,
    0,
  );
  return Math.round(Math.min(missing, timber));
};

/** What is left of a taken ship's hull: at least a plank, at most her whole hull. */
const hullLeft = (type: ShipTypeId, hull: number): number =>
  Math.max(1, Math.min(SHIP_TYPES[type].hull, Math.round(hull)));

/** The ships taken in this battle: the lead if she struck, and every escort carried by boarders. */
export const trophiesOf = (
  foe: NpcId,
  leadTaken: boolean,
  leadHull: number,
  escorts: readonly Escort[],
  fates: readonly EscortFate[],
  escortHulls: readonly number[],
): Prize[] => [
  ...(leadTaken
    ? [
        {
          name: NPCS[foe].name,
          type: NPCS[foe].type,
          hull: hullLeft(NPCS[foe].type, leadHull),
        },
      ]
    : []),
  ...escorts.flatMap((escort, i) =>
    fates[i] === "captured"
      ? [
          {
            name: escort.name,
            type: escort.type,
            hull: hullLeft(escort.type, escortHulls[i] ?? 1),
          },
        ]
      : [],
  ),
];

/**
 * Prize money for the escorts beaten, and the squadron's war chest once none
 * of its ships is left afloat: the lead sunk or taken and every escort with her.
 */
export const squadronPrizeMoney = (
  escorts: readonly Escort[],
  fates: readonly EscortFate[],
  leadBeaten: boolean,
  rng: Rng,
  plunder = 1,
): { escortGold: number; chest: number } => {
  const escortGold = escorts.reduce((sum, escort, i) => {
    const fate = fates[i];
    return fate === "sunk" || fate === "captured"
      ? sum + escort.cannons * ESCORT_GOLD_PER_GUN[fate]
      : sum;
  }, 0);
  const allBeaten =
    leadBeaten &&
    escorts.length > 0 &&
    escorts.every((_, i) => fates[i] === "sunk" || fates[i] === "captured");
  const chest = allBeaten
    ? randomInt(rng, SQUADRON_CHEST.min, SQUADRON_CHEST.max)
    : 0;
  return {
    escortGold: Math.round(escortGold * plunder),
    chest: Math.round(chest * plunder),
  };
};
