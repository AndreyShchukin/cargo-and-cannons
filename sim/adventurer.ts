import type { RelicId } from '../src/data/relics.ts'
import { WRECK_SITES } from '../src/data/galleon.ts'
import { ALL_ARMFULS } from '../src/data/whale.ts'
import { GUNS_ADVISED } from '../src/data/kraken.ts'
import { levelOf } from '../src/engine/career.ts'
import { startDive, stepDive } from '../src/engine/diving.ts'
import { diveSetup, isDivingOver } from '../src/engine/galleon.ts'
import { startKraken } from '../src/engine/kraken.ts'
import { isDigOver } from '../src/engine/treasure.ts'
import { GOODS } from '../src/data/goods.ts'
import {
  boardDutchman,
  deliverLetters,
  dropLetters,
  finishBoarding,
  keepSeals,
  passDutchman,
  stowLetters,
} from '../src/state/dutchman.ts'
import {
  diveHere,
  diverHere,
  dropGalleon,
  finishDive,
  leaveGalleon,
  moorHere,
  payDiverHere,
} from '../src/state/galleon.ts'
import { dockedPort, planVoyage, toPort, type GameState } from '../src/state/game.ts'
import {
  finishKraken,
  holdCourse,
  krakenSetupHere,
  leaveKraken,
  turnFromKraken,
} from '../src/state/kraken.ts'
import {
  boardHere,
  digHere,
  dropMap,
  landHere,
  payPilotHere,
  pilotHere,
  sellRelicHere,
} from '../src/state/treasure.ts'
import { endWhale, finishLanding, landOnWhale, sellAmbergrisHere } from '../src/state/whale.ts'
import { diverHelm, workDeck, workWhale } from './adventureBots.ts'
import type { Adventurer } from './bot.ts'
import { play as fightKraken, steer } from './krakenBot.ts'

/** A captain who goes after every rare adventure and plays it decently well. */

export type WonderId = 'map' | 'kraken' | 'galleon' | 'whale' | 'dutchman'

/** One line of the adventurer's ledger. */
export type Venture = {
  day: number
  level: number
  what: WonderId | 'spare relic'
  /** Ducats it brought, goods at their base price; what was paid for the map or the word is taken off. */
  gold: number
  relic?: RelicId
  note?: string
}

/** What they put into a purchase at most: this share of the purse. */
const PURSE_SHARE = 0.4

const DECK_HAND = { shines: true, shelters: true, skill: 0.85, leavesAt: 80 }
const WHALE_HAND = { stopAt: 70, reacts: true, settles: true, skill: 0.85 }
const DIVER_HAND = { stopAt: 0.35, dodges: true, skill: 0.85 }

export const makeAdventurer = (): Adventurer & { ledger: Venture[] } => {
  const ledger: Venture[] = []
  /** Paid for the map or the word in hand. */
  let paid = 0
  const enter = (before: GameState, venture: Omit<Venture, 'day' | 'level'>) => {
    ledger.push({ day: before.day, level: levelOf(before.career), ...venture })
  }

  const meetKraken = (state: GameState): GameState => {
    const kraken = state.wonders?.kraken
    if (kraken?.stage === 'omen' && !kraken.held)
      return state.ship.cannons >= GUNS_ADVISED ? holdCourse(state) : turnFromKraken(state)
    const setup = krakenSetupHere(state)
    if (!setup) return state
    const fight = fightKraken(startKraken(setup), steer)
    const after = finishKraken(state, {
      end: fight.end ?? 'escaped',
      hull: fight.us.hull,
      sailors: fight.us.sailors,
      chargesUsed: fight.chargesUsed,
    })
    enter(state, {
      what: 'kraken',
      gold: after.player.gold - state.player.gold,
      note: fight.end,
      ...(fight.end === 'slain' && { relic: 'krakenEye' }),
    })
    return leaveKraken(after)
  }

  const meetWhale = (state: GameState): GameState => {
    const whale = state.wonders?.whale
    if (whale?.stage !== 'sighted') return state
    const run = workWhale(whale.seed, WHALE_HAND)
    const share = run.stowed / ALL_ARMFULS
    return endWhale(finishLanding(landOnWhale(state), { share, dived: run.end === 'swept' }))
  }

  const meetDutchman = (state: GameState): GameState => {
    const dutchman = state.wonders?.dutchman
    if (dutchman?.stage === 'carrying' && dutchman.whisper === 'now') return keepSeals(state)
    if (dutchman?.stage !== 'sighted') return state
    const { share, end = 'left', lantern } = workDeck(dutchman.seed, DECK_HAND)
    if (share === 0) return passDutchman(state)
    return stowLetters(finishBoarding(boardDutchman(state), { share, end, hasLantern: lantern }))
  }

  const hear = (state: GameState): GameState => {
    const purse = state.player.gold * PURSE_SHARE
    const pilot = pilotHere(state)
    const price = pilot?.price ?? diverHere(state)
    if (price === undefined || price > purse) return state
    const outcome = pilot ? payPilotHere(state) : payDiverHere(state)
    if (!outcome.ok) return state
    paid = pilot?.kind === 'hint' ? paid + price : price
    return outcome.state
  }

  const handOver = (state: GameState): GameState => {
    let after = state
    for (const relic of state.spareRelics ?? []) {
      const sale = sellRelicHere(after, relic)
      if (!sale.ok) continue
      enter(after, { what: 'spare relic', gold: sale.price, relic })
      after = sale.state
    }
    const ambergris = sellAmbergrisHere(after)
    if (ambergris.ok) {
      enter(after, { what: 'whale', gold: ambergris.total })
      after = ambergris.state
    }
    const delivered = deliverLetters(after)
    if (delivered !== after)
      enter(after, { what: 'dutchman', gold: delivered.player.gold - after.player.gold })
    return delivered
  }

  const dig = (state: GameState): GameState => {
    let after = landHere(state, 'many')
    if (!after.wonders?.dig) return state
    while (after.wonders?.dig && !isDigOver(after.wonders.dig)) {
      const day = digHere(after)
      if (!day) break
      after = day.state
    }
    const raised = after.wonders?.dig
    if (!raised) return after
    const goods = raised.goods.reduce(
      (sum, lot) => sum + lot.quantity * GOODS[lot.goodId].basePrice,
      0,
    )
    enter(state, {
      what: 'map',
      gold: raised.gold + goods - paid,
      ...(raised.relic && { relic: raised.relic }),
      ...(raised.ambush?.held === false && { note: 'driven off' }),
    })
    paid = 0
    return boardHere(after)
  }

  const dive = (state: GameState): GameState => {
    let after = moorHere(state)
    if (!after.wonders?.galleon?.isMoored) return state
    while (after.wonders?.galleon && !isDivingOver(after.wonders.galleon)) {
      if (after.wonders.galleon.chain < DIVER_HAND.stopAt) break
      const day = diveHere(after)
      const galleon = day?.state.wonders?.galleon
      if (!day || !galleon) break
      let run = startDive(diveSetup(galleon))
      while (!run.end) run = stepDive(run, diverHelm(run, DIVER_HAND), 1 / 30)
      after = finishDive(day.state, run)
    }
    const done = leaveGalleon(after)
    enter(state, { what: 'galleon', gold: done.player.gold - after.player.gold - paid })
    paid = 0
    return done
  }

  return {
    ledger,
    meet: (state) => meetDutchman(meetWhale(meetKraken(state))),
    call: (state) => hear(withoutLostPost(handOver(state))),
    goal: (state) => {
      const { map, galleon, dutchman } = state.wonders ?? {}
      if (dutchman?.stage === 'carrying') return toPort(dutchman.port)
      if (map) return { kind: 'sea', at: map.offing }
      if (galleon) return { kind: 'sea', at: WRECK_SITES[galleon.site].at }
      return undefined
    },
    work: (state) => {
      const after = dive(dig(state))
      return after === state ? giveUp(state) : after
    },
  }
}

/** Nothing could be done on the spot: rather than come back for ever, the captain gives it up. */
const giveUp = (state: GameState): GameState => dropGalleon(dropMap(state))

/** Letters for a port that cannot be reached from here go into the sea. */
const withoutLostPost = (state: GameState): GameState => {
  const dutchman = state.wonders?.dutchman
  if (dutchman?.stage !== 'carrying' || !dockedPort(state)) return state
  return planVoyage(state, toPort(dutchman.port)) || dockedPort(state) === dutchman.port
    ? state
    : dropLetters(state)
}
