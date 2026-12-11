import { describe, expect, it } from "vitest";
import { SHIP_TYPES } from "../src/data/ships.ts";
import {
  isLuckyEvent,
  applySeaEvent,
  isStormyWaters,
  rollSeaEvent,
  runAfter,
  sicknessChance,
  stormCargoChance,
  stormChance,
  stormFactor,
  wornFactor,
  type SeaEvent,
  type Voyager,
} from "../src/engine/events.ts";
import { createRng } from "../src/engine/rng.ts";
import { createShip } from "../src/engine/shipyard.ts";
import { addToLot, createPlayer } from "../src/engine/trade.ts";
import { createGame as newGame, sailTo, toPort } from "../src/state/game.ts";

/** A new game whose pirates leave the ship alone, for tests about other things. */
const createGame = (seed: number) => ({ ...newGame(seed), quietUntil: 1e9 });

const BISCAY = { lat: 45.5, lon: -5 };
const TYRRHENIAN = { lat: 40, lon: 12 };

const voyager = (overrides: Partial<Voyager> = {}): Voyager => {
  const player = createPlayer();
  return {
    at: BISCAY,
    daysAtSea: 3,
    player: {
      ...player,
      cargo: { ...player.cargo, wine: addToLot(player.cargo.wine, 50, 500) },
    },
    ship: createShip(),
    crew: { sailors: 10 },
    ...overrides,
  };
};

/** Every event the dice give over many days in the same waters. */
const rollMany = (base: Voyager, days = 4000): SeaEvent[] => {
  const rng = createRng(11);
  return Array.from({ length: days }, () => rollSeaEvent(base, rng)).filter(
    (event): event is SeaEvent => event !== undefined,
  );
};

describe("the odds at sea", () => {
  it("make the northern seas stormier than the Mediterranean", () => {
    expect(isStormyWaters(BISCAY)).toBe(true);
    expect(isStormyWaters(TYRRHENIAN)).toBe(false);
    expect(stormChance(BISCAY)).toBeGreaterThan(stormChance(TYRRHENIAN));
    const storms = (at: typeof BISCAY) =>
      rollMany(voyager({ at })).filter((event) => event.kind === "storm")
        .length;
    expect(storms(BISCAY)).toBeGreaterThan(storms(TYRRHENIAN) * 2);
  });

  it("bring sickness only on long voyages", () => {
    expect(sicknessChance(5)).toBe(0);
    expect(sicknessChance(14)).toBeGreaterThan(0);
    const short = rollMany(voyager({ daysAtSea: 4 }));
    expect(short.some((event) => event.kind === "sickness")).toBe(false);
    const long = rollMany(voyager({ daysAtSea: 25 }));
    expect(long.some((event) => event.kind === "sickness")).toBe(true);
  });

  it("give one or two events on a usual two-week voyage", () => {
    const perDay = rollMany(voyager()).length / 4000;
    expect(perDay * 13).toBeGreaterThan(0.8);
    expect(perDay * 13).toBeLessThan(2.5);
  });
});

describe("what events do", () => {
  it("a storm batters the hull, never sinks her, and can wash goods overboard", () => {
    const base = voyager();
    const event: SeaEvent = {
      kind: "storm",
      hullLost: 10,
      washedOverboard: { goodId: "wine", quantity: 7 },
    };
    const after = applySeaEvent(base, event);
    expect(after.ship.hull).toBe(SHIP_TYPES.hoy.hull - 10);
    expect(after.player.cargo.wine.quantity).toBe(43);
    expect(
      applySeaEvent(base, { kind: "storm", hullLost: 999 }).ship.hull,
    ).toBe(1);
    expect(runAfter(event)).toBe(0.5);
    expect(
      applySeaEvent(base, { kind: "storm", hullLost: 1, sailorsLost: 2 }).crew
        .sailors,
    ).toBe(8);
  });

  it("a storm sometimes washes a few sailors overboard, never more than a tenth", () => {
    const lost = rollMany(voyager()).flatMap((event) =>
      event.kind === "storm" ? [event.sailorsLost ?? 0] : [],
    );
    expect(lost.some((n) => n > 0)).toBe(true);
    expect(lost.some((n) => n === 0)).toBe(true);
    expect(Math.max(...lost)).toBeLessThanOrEqual(1);
  });

  it("a navigator halves storm damage", () => {
    const storms = (base: Voyager) =>
      rollMany(base).flatMap((event) =>
        event.kind === "storm" ? [event.hullLost] : [],
      );
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const plain = mean(storms(voyager()));
    const guided = mean(
      storms(
        voyager({
          crew: { sailors: 10, navigator: { role: "navigator", name: "Ян" } },
        }),
      ),
    );
    expect(guided).toBeLessThan(plain * 0.7);
  });

  it("a great ship weathers a storm better than a small one", () => {
    expect(stormFactor(SHIP_TYPES.hoy.hull)).toBeCloseTo(1.3);
    expect(stormFactor(110)).toBeCloseTo(1);
    expect(stormFactor(SHIP_TYPES.galleon.hull)).toBeCloseTo(0.7);
    expect(stormFactor(SHIP_TYPES.galleass.hull)).toBeCloseTo(0.7);
    const share = (base: Voyager) => {
      const storms = rollMany(base).filter((event) => event.kind === "storm");
      const full = SHIP_TYPES[base.ship.type].hull;
      const hull = storms.reduce(
        (sum, e) => sum + (e.kind === "storm" ? e.hullLost : 0),
        0,
      );
      const goods = storms.reduce(
        (sum, e) =>
          sum + (e.kind === "storm" ? (e.washedOverboard?.quantity ?? 0) : 0),
        0,
      );
      const hands = storms.filter(
        (e) => e.kind === "storm" && e.sailorsLost,
      ).length;
      return {
        hull: hull / storms.length / full,
        goods: goods / storms.length,
        hands: hands / storms.length,
      };
    };
    const small = share(voyager());
    const great = share(
      voyager({ ship: createShip("galleon"), crew: { sailors: 10 } }),
    );
    expect(great.hull).toBeLessThan(small.hull * 0.7);
    expect(great.goods).toBeLessThan(small.goods * 0.8);
    expect(great.hands).toBeLessThan(small.hands * 0.8);
  });

  it("a worn hull takes a storm harder, a crammed hold loses goods more often", () => {
    const ship = createShip();
    expect(wornFactor(ship)).toBe(1);
    expect(
      wornFactor({ ...ship, hull: Math.floor(SHIP_TYPES.hoy.hull * 0.4) }),
    ).toBe(1.5);
    const { player } = voyager();
    expect(stormCargoChance(player)).toBe(0.5);
    const crammed = {
      ...player,
      cargo: { ...player.cargo, wine: addToLot(player.cargo.wine, 50, 500) },
    };
    expect(stormCargoChance(crammed)).toBe(0.7);
  });

  it("never rolls a wreck: wreckage lies on the map instead", () => {
    for (const event of rollMany(voyager()))
      expect(event.kind).not.toBe("wreck");
  });

  it("sickness takes sailors and a fair wind speeds the next day", () => {
    expect(
      applySeaEvent(voyager(), { kind: "sickness", sick: 3 }).crew.sailors,
    ).toBe(7);
    expect(runAfter({ kind: "fair-wind" })).toBe(1.5);
    expect(runAfter(undefined)).toBe(1);
  });
});

describe("events on a real voyage", () => {
  it("happen along the way and are reset on arrival", () => {
    const outcome = sailTo(createGame(5), toPort("gdansk"));
    if (!outcome.ok) throw new Error(outcome.error);
    expect(outcome.state.daysAtSea).toBe(0);
    expect(outcome.state.run).toBe(1);
  });
});

describe("lucky events", () => {
  it("shows only good luck in passing; storms and sickness still stop the voyage", () => {
    expect(isLuckyEvent({ kind: "fair-wind" })).toBe(true);
    expect(
      isLuckyEvent({ kind: "wreck", spoils: { gold: 40, cargoTaken: false } }),
    ).toBe(true);
    expect(isLuckyEvent({ kind: "storm", hullLost: 5 })).toBe(false);
    expect(isLuckyEvent({ kind: "sickness", sick: 2 })).toBe(false);
  });
});
