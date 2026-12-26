import {
  CASKET_GOLD,
  JOURNAL_PAGE_IDS,
  PAGE_XP,
  type JournalPageId,
  type QuarterPlaceId,
} from '../data/oldQuarter.ts'
import { gainXp } from '../engine/career.ts'
import { giveWoodTo, isCleared, woodLacking, type OldQuarter } from '../engine/oldQuarter.ts'
import { daysToPage } from '../engine/saldana.ts'
import { endingOf, quarterOf, saldanaOf, withQuarter } from '../engine/village.ts'
import type { GameState } from './game.ts'
import { withoutGoods } from './island.ts'
import { hasBuilding, villageHere, withVillage } from './village.ts'

/** The first town as the captain goes through it: the wood for it, the lantern and the journal. */

export const quarterNow = ({ island }: GameState): OldQuarter | undefined =>
  island?.village && quarterOf(island.village)

const changed = (state: GameState, quarter: OldQuarter): GameState => {
  const village = state.island?.village
  return village ? withVillage(state, withQuarter(village, quarter)) : state
}

/** Wood aboard that can go to this house now. */
export const woodToGive = (state: GameState, place: QuarterPlaceId): number => {
  const quarter = quarterNow(state)
  return quarter ? Math.min(woodLacking(quarter, place), state.player.cargo.wood.quantity) : 0
}

export const giveQuarterWood = (state: GameState, place: QuarterPlaceId): GameState => {
  const quarter = quarterNow(state)
  const units = woodToGive(state, place)
  if (!quarter || !villageHere(state) || units <= 0) return state
  return changed(withoutGoods(state, 'wood', units), giveWoodTo(quarter, place, units))
}

/** Takes the page of the journal that lies in a cleared house. */
export const takePage = (state: GameState, place: QuarterPlaceId): GameState => {
  const quarter = quarterNow(state)
  if (!quarter || !villageHere(state)) return state
  if (!isCleared(quarter, place) || quarter.pages[place] !== undefined) return state
  return changed(state, { ...quarter, pages: { ...quarter.pages, [place]: state.day } })
}

/** Takes what is useful in a cleared house; the founder's casket holds gold. */
export const takeFind = (state: GameState, place: QuarterPlaceId): GameState => {
  const quarter = quarterNow(state)
  if (!quarter || !villageHere(state)) return state
  if (!isCleared(quarter, place) || quarter.finds[place] !== undefined) return state
  const { player } = state
  const paid =
    place === 'founder'
      ? { ...state, player: { ...player, gold: player.gold + CASKET_GOLD } }
      : state
  return changed(paid, { ...quarter, finds: { ...quarter.finds, [place]: state.day } })
}

/** Whether a page is in the captain's hands: found among the stones, or got from don Enrique's table. */
export const hasPage = (state: GameState, page: JournalPageId): boolean => {
  if (page !== 'deal') return quarterNow(state)?.pages[page] !== undefined
  const { village } = state.island ?? {}
  // When the story is over he keeps nothing back: the page comes with the first merchant.
  if (village && endingOf(village)) return true
  const saldana = village && saldanaOf(village)
  return saldana !== undefined && daysToPage(saldana, state.day) === 0
}

export const isPageRead = (state: GameState, page: JournalPageId): boolean =>
  quarterNow(state)?.read[page] !== undefined

/** Pages in hand that Beatris has not read out yet. */
export const pagesToRead = (state: GameState): JournalPageId[] =>
  JOURNAL_PAGE_IDS.filter((page) => hasPage(state, page) && !isPageRead(state, page))

/** Beatris reads a page out at school. */
export const readPage = (state: GameState, page: JournalPageId): GameState => {
  const quarter = quarterNow(state)
  if (!quarter || !villageHere(state) || !hasBuilding(state, 'school')) return state
  if (!pagesToRead(state).includes(page)) return state
  return changed(
    { ...state, career: gainXp(state.career, PAGE_XP) },
    { ...quarter, read: { ...quarter.read, [page]: state.day } },
  )
}
