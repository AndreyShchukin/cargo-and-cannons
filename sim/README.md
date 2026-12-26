# Balance simulations

Bots that play the real game engine (`src/state/game.ts`) headless, to check the economy and the battles.

```
npx vitest run --config sim/vitest.config.ts sim/run.sim.ts --silent=false     # whole games, several bot strategies
npx vitest run --config sim/vitest.config.ts sim/extra.sim.ts --silent=false   # ducats a day per ship type; idle workshops
npx vitest run --config sim/vitest.config.ts sim/battle.sim.ts --silent=false  # battle odds: ship x pirate x tactic
npx vitest run --config sim/vitest.config.ts sim/firstVoyage.sim.ts --silent=false  # first table, 100 seeds per starting port
npx vitest run --config sim/vitest.config.ts sim/legs.sim.ts --silent=false    # best cargo for every pair of ports
npx vitest run --config sim/vitest.config.ts sim/convoy.sim.ts --silent=false  # convoy income per route (TYPES=hoy,fluyt GUNS=0)
npx vitest run --config sim/vitest.config.ts sim/towns.sim.ts --silent=false   # how fast towns grow with deliveries
npx vitest run --config sim/vitest.config.ts sim/visits.sim.ts --silent=false  # which ports a trader calls at (SHIPS, SEEDS, DAYS, PORTS=genoa,...)
npx vitest run --config sim/vitest.config.ts sim/contracts.sim.ts --silent=false  # great contracts: net ducats a day per big ship
npx vitest run --config sim/vitest.config.ts sim/pace.sim.ts --silent=false        # days and est. real minutes to each ship and level (SEEDS=1 DAYS=500 PORT_SECONDS=45), ~2 min a seed
npx vitest run --config sim/vitest.config.ts sim/circuits.sim.ts --silent=false   # best 2-4 port circuit per ship and region, vs Europe ±20% (SHIPS, PORTS, LEGS, STORE_DAYS)
npx vitest run --config sim/vitest.config.ts sim/treasure.sim.ts --silent=false   # how often a treasure map turns up, and what a chest brings (SEEDS)
npx vitest run --config sim/vitest.config.ts sim/storm.sim.ts --silent=false     # the storm at the helm: players of four skills against leaving it to the crew
npx vitest run --config sim/vitest.config.ts sim/wonders.sim.ts --silent=false    # the same trader with and without the rare adventures (SEEDS, DAYS, PLAYER=slow, OCEAN=1, OUT), ~2 min a game
npx vitest run --config sim/vitest.config.ts sim/town.sim.ts --silent=false      # what the island's small town costs a level 20 captain (SEEDS, SHIP, LAMP, KRUK, TALES=1, GOLD, STAY=1, CACHE=dir), ~1 min a game after the first
npx vitest run --config sim/vitest.config.ts sim/harbour.sim.ts --silent=false   # the battle with Kruk in the harbour, by ship and captain (N, SHIPS)
npx vitest run --config sim/vitest.config.ts sim/bellNight.sim.ts --silent=false # the battle on the night of the bell, by ships, captain and allies (N, SHIPS)
npx vitest run --config sim/vitest.config.ts sim/city.sim.ts --silent=false      # what the free city costs a level 40 captain, and what each ending brings after it (SEEDS, SHIP, LAMP, FLEET=1, PIRATES=1, KINDS, AFTER, CACHE=dir), ~1 min a game
npx vitest run --config sim/vitest.config.ts sim/achievements.sim.ts --silent=false # what rewards for achievements do to the pace (SEEDS, DAYS, ARMS=none,own,all, PLAYER=slow, OUT), ~2 min a game
npx vitest run --config sim/vitest.config.ts sim/deeds.sim.ts --silent=false     # odds of the battles two achievements ask for (N, FOES)
npx vitest run --config sim/vitest.config.ts sim/regatta.sim.ts --silent=false   # what traders make of each week's regatta, and whether luck matters (WEEKS=first,count LUCKS)
```

`run.sim.ts` takes `SEEDS`, `DAYS` and `POL` (a JSON list of policies, see `Policy` in `bot.ts`) from the environment.
