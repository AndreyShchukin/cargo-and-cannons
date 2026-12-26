import { NO_PROWESS } from '../src/engine/battle.ts'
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
  stepLive,
  turnBetween,
  type Helm,
  type LiveBattle,
} from '../src/engine/liveBattle.ts'

// A middling captain at the helm in the harbour, for sim/harbour.sim.ts and sim/bellNight.sim.ts.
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

/** Fights the battle to its end, the boarding too. */
export const fight = (start: LiveBattle, isWary: boolean, isByFort: boolean): LiveBattle => {
  let battle = start
  for (let i = 0; i < 400 / STEP && !battle.end; i++)
    battle = battle.grapple
      ? onDeck(battle, autoBattle)
      : stepLive(battle, steer(battle, isWary, isByFort), STEP)
  return battle
}
