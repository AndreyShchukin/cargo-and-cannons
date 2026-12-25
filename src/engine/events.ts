import {
  NAVIGATOR_STORM_CUT,
  COASTAL_SHIP_OCEAN_STORMS,
  FAIR_WIND_CHANCE,
  SCURVY_AFTER_DAYS,
  SCURVY_MAX_EXTRA,
  SCURVY_STEP,
  FAIR_WIND_RUN,
  SICKNESS_AFTER_DAYS,
  SICKNESS_MAX_CHANCE,
  SICKNESS_SHARE,
  SICKNESS_STEP,
  STORM_CARGO_CHANCE,
  STORM_CARGO_LOSS,
  STORM_CHANCE_NORTH,
  STORM_CHANCE_OCEAN,
  STORM_CHANCE_SOUTH,
  STORM_CREW_CHANCE,
  STORM_CREW_LOSS,
  STORM_FULL_HOLD,
  STORM_FULL_HOLD_CARGO_CHANCE,
  STORM_HULL_DAMAGE,
  STORM_RUN,
  STORM_STURDINESS,
  STORM_WORN_DAMAGE,
  STORM_WORN_HULL,
  STORMY_LATITUDE,
} from "../data/events.ts";
import { GOOD_IDS, type GoodId } from "../data/goods.ts";
import type { GeoPoint } from "../data/map.ts";
import { SHIP_TYPES, type ShipTypeId } from "../data/ships.ts";
import type { Spoils } from "./battle.ts";
import { helpOf, layUp, type Crew } from "./crew.ts";
import { isOpenOcean } from "./openSea.ts";
import { randomInt, type Rng } from "./rng.ts";
import type { OwnedShip } from "./shipyard.ts";
import { cargoLoad, removeFromLot, type Player } from "./trade.ts";

export type GoodsLot = { goodId: GoodId; quantity: number };

/** Something that happened at sea, with what it did to the ship. */
export type SeaEvent =
  | {
      kind: "storm";
      hullLost: number;
      washedOverboard?: GoodsLot;
      sailorsLost?: number;
      /** The captain stood at the helm: how many waves came, and how many struck. */
      helm?: { waves: number; struck: number };
    }
  /** Wreckage the ship sailed through and took aboard: what fitted in her hold and store room. */
  | { kind: "wreck"; spoils: Spoils }
  | {
      kind: "sickness";
      /** Sailors taken ill. */
      sick: number;
      /** Of them, those treated from the medicine chests, and the chests opened. */
      treated?: number;
      chestsUsed?: number;
      /** Of them, those who died. */
      died?: number;
      /** The ship's own surgeon had them in his care. */
      surgeon?: true;
      /** Days the survivors lie abed. */
      days?: number;
    }
  | { kind: "fair-wind" };

export type SeaEventKind = SeaEvent["kind"];

/** Good luck that only helps: shown in passing, without stopping the voyage. */
export const isLuckyEvent = (event: SeaEvent): boolean =>
  event.kind === "fair-wind" || event.kind === "wreck";

/** What the sea has to work with on a day: where the ship is, who is aboard, what she carries. */
export type Voyager = {
  at: GeoPoint;
  daysAtSea: number;
  player: Player;
  ship: OwnedShip;
  crew: Crew;
};

export const isStormyWaters = (at: GeoPoint): boolean =>
  at.lat >= STORMY_LATITUDE && at.lon <= 27;

/**
 * The day's odds of a storm where the ship is. On the open ocean storms come
 * more often, and far more often to a coastal ship that has no business there.
 */
export const stormChance = (at: GeoPoint, shipType?: ShipTypeId): number => {
  const local = isStormyWaters(at) ? STORM_CHANCE_NORTH : STORM_CHANCE_SOUTH;
  if (!isOpenOcean(at)) return local;
  const ocean = Math.max(local, STORM_CHANCE_OCEAN);
  return shipType && !SHIP_TYPES[shipType].oceanGoing
    ? ocean * COASTAL_SHIP_OCEAN_STORMS
    : ocean;
};

export const sicknessChance = (daysAtSea: number, scurvyDelay = 0): number => {
  const usual = Math.min(
    SICKNESS_MAX_CHANCE,
    Math.max(0, daysAtSea - SICKNESS_AFTER_DAYS) * SICKNESS_STEP,
  );
  const scurvy = Math.min(
    SCURVY_MAX_EXTRA,
    Math.max(0, daysAtSea - SCURVY_AFTER_DAYS - scurvyDelay) * SCURVY_STEP,
  );
  return usual + scurvy;
};

const between = (rng: Rng, range: { min: number; max: number }): number =>
  range.min + rng() * (range.max - range.min);

export const goodsAboard = (player: Player): GoodId[] =>
  GOOD_IDS.filter((goodId) => player.cargo[goodId].quantity > 0);

const pick = <T>(rng: Rng, items: readonly T[]): T | undefined =>
  items[Math.floor(rng() * items.length)];

/** How hard a storm falls on a ship of this build: above 1 for small ships, below 1 for great ones. */
export const stormFactor = (newHull: number): number => {
  const [small, middle, great] = STORM_STURDINESS;
  const along = (
    from: typeof small | typeof middle,
    to: typeof middle | typeof great,
  ) =>
    from.factor +
    ((newHull - from.hull) / (to.hull - from.hull)) * (to.factor - from.factor);
  if (newHull <= small.hull) return small.factor;
  if (newHull <= middle.hull) return along(small, middle);
  if (newHull <= great.hull) return along(middle, great);
  return great.factor;
};

/** A worn hull gives way more easily. */
export const wornFactor = (ship: OwnedShip): number =>
  ship.hull < SHIP_TYPES[ship.type].hull * STORM_WORN_HULL
    ? STORM_WORN_DAMAGE
    : 1;

/** Goods piled to the hatches are likelier to go over the side. */
export const stormCargoChance = (player: Player): number =>
  cargoLoad(player) > player.holdCapacity * STORM_FULL_HOLD
    ? STORM_FULL_HOLD_CARGO_CHANCE
    : STORM_CARGO_CHANCE;

const storm = (voyager: Voyager, rng: Rng): SeaEvent => {
  const { ship, crew, player } = voyager;
  const build = stormFactor(SHIP_TYPES[ship.type].hull);
  const share =
    between(rng, STORM_HULL_DAMAGE) *
    (1 - NAVIGATOR_STORM_CUT * helpOf(crew, 'navigator')) *
    build *
    wornFactor(ship);
  const hullLost = Math.min(
    ship.hull - 1,
    Math.round(SHIP_TYPES[ship.type].hull * share),
  );
  const crewCap = Math.ceil(crew.sailors / 10);
  const sailorsLost =
    crew.sailors > 0 && rng() < STORM_CREW_CHANCE * build
      ? Math.min(
          crewCap,
          randomInt(rng, STORM_CREW_LOSS.min, STORM_CREW_LOSS.max),
        )
      : 0;
  const lostHands = sailorsLost > 0 ? { sailorsLost } : {};
  const goodId =
    rng() < stormCargoChance(player)
      ? pick(rng, goodsAboard(player))
      : undefined;
  if (!goodId) return { kind: "storm", hullLost, ...lostHands };
  const held = player.cargo[goodId].quantity;
  const quantity = Math.max(
    1,
    Math.round(held * between(rng, STORM_CARGO_LOSS) * build),
  );
  return {
    kind: "storm",
    hullLost,
    washedOverboard: { goodId, quantity },
    ...lostHands,
  };
};

const sickness = (voyager: Voyager, rng: Rng): SeaEvent | undefined => {
  const { sailors } = voyager.crew;
  if (sailors === 0) return undefined;
  return {
    kind: "sickness",
    sick: Math.max(1, Math.round(sailors * between(rng, SICKNESS_SHARE))),
  };
};

/**
 * Odds of the kind events against the usual, raised by the captain's skills,
 * and days scurvy holds off longer.
 */
export type SeaLuck = { wreck: number; fairWind: number; scurvyDelay?: number };

const PLAIN_LUCK: SeaLuck = { wreck: 1, fairWind: 1 };

/** At most one thing happens at sea on a day; most days nothing does. */
export const rollSeaEvent = (
  voyager: Voyager,
  rng: Rng,
  luck: SeaLuck = PLAIN_LUCK,
): SeaEvent | undefined => {
  const chances: [number, () => SeaEvent | undefined][] = [
    [stormChance(voyager.at, voyager.ship.type), () => storm(voyager, rng)],
    [sicknessChance(voyager.daysAtSea, luck.scurvyDelay), () => sickness(voyager, rng)],
    [FAIR_WIND_CHANCE * luck.fairWind, () => ({ kind: "fair-wind" })],
  ];
  let roll = rng();
  for (const [chance, happen] of chances) {
    if (roll < chance) return happen();
    roll -= chance;
  }
  return undefined;
};

/** The share of a day's run the ship makes the day after an event. */
export const runAfter = (event: SeaEvent | undefined): number => {
  if (event?.kind === "storm") return STORM_RUN;
  if (event?.kind === "fair-wind") return FAIR_WIND_RUN;
  return 1;
};

export type Aftermath = { player: Player; ship: OwnedShip; crew: Crew };

/** What an event leaves behind: a battered hull, goods lost or found, sailors sick. */
export const applySeaEvent = (
  voyager: Aftermath,
  event: SeaEvent,
): Aftermath => {
  const { player, ship, crew } = voyager;
  switch (event.kind) {
    case "storm": {
      const battered = {
        ...ship,
        hull: Math.max(1, ship.hull - event.hullLost),
      };
      const thinned = {
        ...crew,
        sailors: Math.max(0, crew.sailors - (event.sailorsLost ?? 0)),
      };
      const lost = event.washedOverboard;
      if (!lost) return { player, ship: battered, crew: thinned };
      const lot = removeFromLot(player.cargo[lost.goodId], lost.quantity);
      return {
        player: { ...player, cargo: { ...player.cargo, [lost.goodId]: lot } },
        ship: battered,
        crew: thinned,
      };
    }
    case "wreck":
      // Wreckage lies on the map and is taken aboard as the ship passes, not rolled for here.
      return voyager;
    case "sickness": {
      const died = event.died ?? event.sick;
      const thinned = { ...crew, sailors: Math.max(0, crew.sailors - died) };
      return {
        player,
        ship,
        crew: layUp(
          thinned,
          Math.min(thinned.sailors, event.sick - died),
          event.days ?? 0,
        ),
      };
    }
    case "fair-wind":
      return voyager;
  }
};
