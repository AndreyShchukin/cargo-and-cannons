import { it } from 'vitest'
import { NPCS } from '../src/data/fleet.ts'
import { XEBEC_ESCORT } from '../src/data/raiders.ts'
import { BATTLE_SECONDS } from '../src/data/liveBattle.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { NO_PROWESS, type Prowess } from '../src/engine/battle.ts'
import { autoBattle } from '../src/engine/deckBattle.ts'
import {
  asSeenBy,
  bearingTo,
  boardTarget,
  canRepair,
  clamp,
  distance,
  foeHelm,
  foeShip,
  nearestFoe,
  onDeck,
  startLive,
  stepLive,
  turnBetween,
  type Helm,
  type LiveBattle,
} from '../src/engine/liveBattle.ts'
import { npcProwess } from '../src/engine/npcCaptains.ts'
import { createGame, foeOf } from '../src/state/game.ts'

// Whether a captain of the twentieth level can hold the harbour against Kruk.
// npx vitest run --config sim/vitest.config.ts sim/harbour.sim.ts --silent=false
// N=battles for each row; SHIPS=caravel,fluyt picks the rows; FORT=1 lets the island's fort fire.
const N = Number(process.env.N ?? 60)
const SHIPS = process.env.SHIPS?.split(',')
const HAS_FORT = process.env.FORT === '1'
const STEP = 1 / 30
/** Boarders cross within 80; a wary captain turns away well before. */
const WARY_OF = 260

/**
 * A middling captain: handles our ship as a pirate captain would handle his, against the
 * nearest foe, and boards only where the foe's crew is clearly the smaller. A wary one also
 * bears away, firing as she goes, whenever a stronger crew comes near enough to board.
 */
/** How a captain who trusts the fort keeps by it: ships sail round its rock this far off. */
const BY_THE_FORT = 110

const steer = (battle: LiveBattle, isWary: boolean, isByFort: boolean): Helm => {
  const nearest = nearestFoe(battle)
  if (nearest === undefined) return { rudder: 0 }
  const them = foeShip(battle, nearest)
  const isStronger = battle.us.sailors > them.sailors * 1.3
  const isTooNear = isWary && !isStronger && distance(battle.us, them) < WARY_OF
  const mirrored: LiveBattle = {
    ...asSeenBy(battle, nearest),
    kind: isTooNear ? 'trader' : 'navy',
    us: them,
    them: battle.us,
    prowess: NO_PROWESS,
    theirProwess: battle.prowess,
  }
  const helm = foeHelm(mirrored)
  const { fort, us } = battle
  if (isByFort && fort) {
    const away = distance(us, fort)
    const round = bearingTo(us, fort) + (away > BY_THE_FORT ? Math.PI / 6 : Math.PI / 2)
    const rudder = clamp(turnBetween(us.heading, round) * 3, -1, 1)
    return { ...helm, rudder, sails: 2 }
  }
  const isHurt = battle.us.hull < battle.us.maxHull * 0.5
  return {
    ...helm,
    sails: 2,
    ...(isStronger && boardTarget(battle) !== undefined && { board: true }),
    ...(isHurt && canRepair(battle) && distance(battle.us, them) > 250 && { repair: true }),
  }
}

const fight = (start: LiveBattle, isWary: boolean, isByFort: boolean): LiveBattle => {
  let battle = start
  for (let i = 0; i < 400 / STEP && !battle.end; i++)
    battle = battle.grapple
      ? onDeck(battle, autoBattle)
      : stepLive(battle, steer(battle, isWary, isByFort), STEP)
  return battle
}

/** Ships a captain may well have by then: guns in half her ports or all, a plain or a full crew. */
const ROWS: [ShipTypeId, 'trader' | 'armed'][] = [
  ['caravel', 'armed'],
  ['fluyt', 'trader'],
  ['fluyt', 'armed'],
  ['pinnace', 'armed'],
  ['galizabra', 'armed'],
  ['nava', 'armed'],
  ['xebec', 'armed'],
  ['frigate', 'armed'],
  ['galleon', 'armed'],
]

it('the battle in the harbour', () => {
  const kruk = npcProwess(foeOf(createGame(1), 'widows-lot'))
  const captains: [string, Prowess, boolean, boolean][] = [
    ['no skills', NO_PROWESS, false, false],
    ['skilled', kruk, false, false],
    ['skilled, wary', kruk, true, false],
    ...(HAS_FORT ? ([['skilled, by the fort', kruk, true, true]] satisfies [string, Prowess, boolean, boolean][]) : []),
  ]
  for (const [type, kind] of ROWS) {
    if (SHIPS && !SHIPS.includes(type)) continue
    const { gunPorts, crew, hull, speed } = SHIP_TYPES[type]
    const cannons = kind === 'armed' ? gunPorts : 0
    const sailors = kind === 'armed' ? crew.max : crew.min + 2
    const cells = captains.flatMap(([name, prowess, isWary, isByFort]) =>
      [true, false].map((hasXebec) => {
        const ends: Record<string, number> = {}
        let hurt = 0
        let held = 0
        let hullLeft = 0
        let men = 0
        for (let seed = 1; seed <= N; seed++) {
          const battle = fight(
            startLive({
              foe: 'widows-lot',
              isHarbour: true,
              hasFort: HAS_FORT,
              ship: { type, hull, cannons },
              sailors,
              speed,
              prowess,
              theirProwess: kruk,
              ...(hasXebec && { escorts: [XEBEC_ESCORT] }),
              seed: seed * 7919,
            }),
            isWary,
            isByFort,
          )
          // At the end of the clock a mauled frigate sails off, though nobody was beaten.
          const isTimeUp = battle.end === 'withdrew' && battle.time >= BATTLE_SECONDS
          const end = isTimeUp ? 'time up' : (battle.end ?? 'none')
          ends[end] = (ends[end] ?? 0) + 1
          if (battle.end && battle.end !== 'beaten' && battle.end !== 'escaped') held++
          // How often the frigate was at least a quarter worse for the meeting.
          const { them } = battle
          if (them.hull < them.maxHull * 0.75 || them.sailors < them.mustered * 0.75) hurt++
          hullLeft += battle.us.hull / hull
          men += battle.us.sailors / sailors
        }
        const share = (value: number) => `${Math.round((value / N) * 100)}%`
        return `${name}, ${hasXebec ? 'two ships' : 'frigate only'}: held ${share(held)} (hull left ${share(hullLeft)}, crew ${share(men)}, frigate hurt ${share(hurt)}) ${JSON.stringify(ends)}`
      }),
    )
    console.log(`${type} ${cannons} guns ${sailors} men\n  ${cells.join('\n  ')}`)
  }
  console.log(`Kruk: ${NPCS['widows-lot'].type}, ${JSON.stringify(kruk)}`)
})
